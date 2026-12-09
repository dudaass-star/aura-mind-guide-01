CREATE OR REPLACE FUNCTION public.admin_billing_retention_conversion(_date_from timestamptz, _date_to timestamptz)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE result jsonb;
BEGIN
IF NOT coalesce(public.has_role((SELECT auth.uid()),'admin'),false) THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
IF _date_from IS NULL OR _date_to IS NULL OR _date_to<=_date_from OR _date_to-_date_from>interval '366 days' THEN RAISE EXCEPTION 'Período inválido' USING ERRCODE='22023'; END IF;
WITH local_profiles AS MATERIALIZED (SELECT id,user_id,status,lower(email) email FROM profiles),
contacts AS MATERIALIZED (
 SELECT 'dunning' line,profile_user_id uid,created_at at FROM retention_offers WHERE origin='dunning'
 UNION ALL SELECT 'dunning',profile_user_id,created_at FROM dunning_attempts
 UNION ALL SELECT 'cancel_flow',user_id,created_at FROM cancellation_feedback
 UNION ALL SELECT 'cancel_flow',user_id,created_at FROM retention_events WHERE origin='cancel_flow'
 UNION ALL SELECT 'winback',profile_user_id,created_at FROM retention_offers WHERE origin IN ('winback_d3','winback_d14','winback_d30','app_winback')
), cohort AS MATERIALIZED (
 SELECT line,uid,min(at) first_contact FROM contacts c WHERE uid IS NOT NULL AND at>=_date_from AND at<_date_to AND at<=now()
 AND NOT EXISTS(SELECT 1 FROM local_profiles p WHERE p.user_id=c.uid AND p.status='demo') GROUP BY line,uid
), snapshot AS MATERIALIZED (
 SELECT CASE WHEN jsonb_typeof(installments)='array' THEN installments->0 ELSE installments END payload,fetched_at
 FROM admin_billing_provider_snapshots WHERE provider='stripe' ORDER BY fetched_at DESC LIMIT 1
), invoices AS MATERIALIZED (SELECT i FROM snapshot CROSS JOIN LATERAL jsonb_array_elements(coalesce(payload->'invoices','[]')) i),
subscriptions AS MATERIALIZED (SELECT s FROM snapshot CROSS JOIN LATERAL jsonb_array_elements(coalesce(payload->'subscriptions','[]')) s),
identity_raw AS MATERIALIZED (
 SELECT i->>'customer' customer,p.user_id uid FROM invoices JOIN local_profiles p ON p.email=lower(i->>'customer_email') WHERE p.email<>''
 UNION SELECT s->>'customer',p.user_id FROM subscriptions JOIN local_profiles p ON p.user_id::text=s->'metadata'->>'user_id' OR (p.email<>'' AND p.email=lower(s->'metadata'->>'email'))
 UNION SELECT customer_id,profile_user_id FROM dunning_attempts WHERE provider='stripe' AND customer_id IS NOT NULL AND profile_user_id IS NOT NULL
 UNION SELECT i->>'customer',o.profile_user_id FROM invoices JOIN retention_offers o ON o.gateway='stripe' AND o.email_normalized=lower(i->>'customer_email') WHERE o.email_normalized<>'' AND o.profile_user_id IS NOT NULL
), stripe_identity AS MATERIALIZED (
 SELECT customer,min(uid::text)::uuid uid FROM identity_raw WHERE customer IS NOT NULL GROUP BY customer HAVING count(DISTINCT uid)=1
), payments AS MATERIALIZED (
 SELECT p.user_id uid,c.paid_at,'woovi:'||c.id::text reference FROM woovi_charges c LEFT JOIN woovi_subscriptions s ON s.subscription_id=c.subscription_id JOIN local_profiles p ON p.id=coalesce(c.user_id,s.user_id) WHERE c.paid_at IS NOT NULL AND c.value_cents>0
 UNION SELECT p.user_id,c.paid_at,'asaas:'||c.asaas_payment_id FROM asaas_payments c JOIN local_profiles p ON p.id=c.user_id WHERE c.paid_at IS NOT NULL AND c.amount_cents>0 AND c.status IN ('RECEIVED','CONFIRMED','PAID')
 UNION SELECT si.uid,to_timestamp((i->'status_transitions'->>'paid_at')::double precision),'stripe:'||(i->>'id') FROM invoices JOIN stripe_identity si ON si.customer=i->>'customer' WHERE i->>'status'='paid' AND coalesce((i->>'amount_paid')::numeric,0)>0 AND nullif(i->'status_transitions'->>'paid_at','') IS NOT NULL
 UNION SELECT si.uid,to_timestamp((w->>'created')::double precision),'stripe:'||(w->>'id') FROM snapshot CROSS JOIN LATERAL jsonb_array_elements(coalesce(payload->'weeklyPayments','[]')) w JOIN stripe_identity si ON si.customer=w->>'customer' WHERE w->>'status'='succeeded' AND coalesce((w->>'amount_received')::numeric,0)>0
), accepted AS MATERIALIZED (
 SELECT user_id uid,created_at at FROM cancellation_feedback WHERE save_offer_accepted
 UNION ALL SELECT user_id,created_at FROM retention_events WHERE origin='cancel_flow' AND action='accepted' AND tier<>'cancel'
 UNION ALL SELECT profile_user_id,accepted_at FROM retention_offers WHERE origin='cancel_flow' AND accepted_at IS NOT NULL
), classified AS MATERIALIZED (
 SELECT c.*,first_contact+interval '30 days'<=now() mature,
 EXISTS(SELECT 1 FROM payments p WHERE p.uid=c.uid AND p.paid_at>c.first_contact AND p.paid_at<=c.first_contact+interval '30 days' AND p.paid_at<=now()) returned,
 EXISTS(SELECT 1 FROM accepted a WHERE c.line='cancel_flow' AND a.uid=c.uid AND a.at>=c.first_contact AND a.at<=now()) accepted,
 NOT EXISTS(SELECT 1 FROM local_profiles p WHERE p.user_id=c.uid) missing_profile FROM cohort c
), lines AS (SELECT * FROM (VALUES ('dunning',1),('cancel_flow',2),('winback',3)) v(line,position)), totals AS (
 SELECT l.line,l.position,count(c.uid) approached,count(c.uid) FILTER(WHERE returned) returned,
 count(c.uid) FILTER(WHERE mature) mature,count(c.uid) FILTER(WHERE mature AND returned) mature_returned,
 count(c.uid) FILTER(WHERE NOT mature) observing,count(c.uid) FILTER(WHERE accepted) accepted,
 count(c.uid) FILTER(WHERE missing_profile) missing_profile FROM lines l LEFT JOIN classified c USING(line) GROUP BY l.line,l.position
)
SELECT jsonb_build_object('rows',jsonb_agg(to_jsonb(t)-'position'||jsonb_build_object('rate',CASE WHEN mature>0 THEN round(100.0*mature_returned/mature,1) ELSE NULL END) ORDER BY position),
 'date_from',_date_from,'date_to',_date_to,'observed_at',now(),'stripe_snapshot_at',(SELECT fetched_at FROM snapshot),
 'coverage_partial',true,'unresolved_contacts',(SELECT count(*) FROM contacts WHERE uid IS NULL AND at>=_date_from AND at<_date_to AND at<=now())) INTO result FROM totals t;
RETURN result;
END; $$;
REVOKE ALL ON FUNCTION public.admin_billing_retention_conversion(timestamptz,timestamptz) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.admin_billing_retention_conversion(timestamptz,timestamptz) TO authenticated;