CREATE OR REPLACE FUNCTION public.admin_recovery_conversion(_date_from timestamptz, _date_to timestamptz) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE result jsonb;
BEGIN
IF NOT (coalesce(auth.role(),'')='service_role' OR coalesce(public.has_role((select auth.uid()),'admin'),false)) THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
IF _date_from IS NULL OR _date_to IS NULL OR _date_to<=_date_from OR _date_to-_date_from>interval '366 days' THEN RAISE EXCEPTION 'Período inválido' USING ERRCODE='22023'; END IF;
WITH profiles_local AS MATERIALIZED (
 SELECT public.recovery_phone_key(phone) phone_key,lower(email) email,id,user_id,status FROM public.profiles WHERE status<>'demo'
), msgs AS MATERIALIZED (
 SELECT public.recovery_phone_key(phone) phone_key,created_at,direction,sent_by_admin FROM public.recovery_messages
), first_out AS MATERIALIZED (
 SELECT phone_key,min(created_at) first_contact FROM msgs WHERE direction='out' AND phone_key<>'' GROUP BY phone_key
), cohort AS MATERIALIZED (
 SELECT * FROM first_out WHERE first_contact>=_date_from AND first_contact<_date_to AND first_contact<=now()
), conversations AS MATERIALIZED (
 SELECT public.recovery_phone_key(phone) phone_key,checkout_session_id,human_takeover_at FROM public.recovery_conversations
), completed AS MATERIALIZED (
 SELECT id,public.recovery_phone_key(phone) phone_key,completed_at FROM public.checkout_sessions WHERE status='completed' AND completed_at<=now()
), stripe_snapshot AS MATERIALIZED (
 SELECT CASE WHEN jsonb_typeof(installments)='array' THEN installments->0 ELSE installments END payload FROM public.admin_billing_provider_snapshots WHERE provider='stripe' ORDER BY fetched_at DESC LIMIT 1
), invoices AS MATERIALIZED (
 SELECT i,i->>'customer' customer,lower(i->>'customer_email') email,public.recovery_phone_key(i->>'customer_phone') phone_key FROM stripe_snapshot CROSS JOIN LATERAL jsonb_array_elements(coalesce(payload->'invoices','[]'::jsonb)) i
), subscriptions AS MATERIALIZED (
 SELECT s,s->>'customer' customer FROM stripe_snapshot CROSS JOIN LATERAL jsonb_array_elements(coalesce(payload->'subscriptions','[]'::jsonb)) s
), stripe_identity_raw AS MATERIALIZED (
 SELECT customer,p.phone_key FROM invoices i JOIN profiles_local p ON (p.email=i.email OR (i.phone_key<>'' AND p.phone_key=i.phone_key))
 UNION SELECT customer,p.phone_key FROM subscriptions JOIN profiles_local p ON (p.user_id::text=s->'metadata'->>'user_id' OR p.email=lower(s->'metadata'->>'email'))
), stripe_identity AS MATERIALIZED (
 SELECT customer,min(phone_key) phone_key FROM stripe_identity_raw WHERE phone_key<>'' GROUP BY customer HAVING count(DISTINCT phone_key)=1
), stripe_paid AS MATERIALIZED (
 SELECT identity.phone_key,to_timestamp(coalesce(nullif(i->'status_transitions'->>'paid_at','')::double precision,(i->>'created')::double precision)) paid_at,
 (SELECT max(to_timestamp((l->'period'->>'end')::double precision)) FROM jsonb_array_elements(coalesce(i->'lines'->'data','[]'::jsonb)) l WHERE coalesce(l->>'proration',l->'parent'->'subscription_item_details'->>'proration','false')<>'true') covered_until
 FROM invoices JOIN stripe_identity identity USING(customer) WHERE i->>'status'='paid' AND coalesce((i->>'amount_paid')::numeric,0)>0
), stripe_week AS MATERIALIZED (
 SELECT identity.phone_key,to_timestamp((w->>'created')::double precision) paid_at,to_timestamp((w->>'created')::double precision)+interval '7 days' covered_until
 FROM stripe_snapshot CROSS JOIN LATERAL jsonb_array_elements(coalesce(payload->'weeklyPayments','[]'::jsonb)) w JOIN stripe_identity identity ON identity.customer=w->>'customer'
 WHERE w->>'status'='succeeded' AND coalesce((w->>'amount_received')::numeric,0)>0
), pix_rows AS MATERIALIZED (
 SELECT s.customer_phone phone,s.user_id,c.paid_at,c.status,s.billing_period,c.due_date::text due_day,(coalesce(s.is_trial,false) AND (c.kind='entry' OR c.cycle_index=0 OR c.value_cents=s.trial_value_cents)) is_week
 FROM public.woovi_charges c JOIN public.woovi_subscriptions s ON s.subscription_id=c.subscription_id WHERE c.value_cents>0
 UNION ALL SELECT coalesce(c.customer_phone,s.customer_phone),coalesce(c.user_id,s.user_id),c.paid_at,c.status,coalesce(c.billing_period,s.billing_period),coalesce(c.raw_payload->>'dueDate',c.raw_payload->'payment'->>'dueDate'),coalesce(c.is_trial,false)
 FROM public.asaas_payments c LEFT JOIN public.asaas_pix_authorizations s ON s.asaas_subscription_id=c.asaas_subscription_id WHERE c.amount_cents>0
 UNION ALL SELECT s.customer_phone,coalesce(c.user_id,s.user_id),c.paid_at,c.status,s.billing_period,c.due_date::text,(coalesce(s.is_trial,false) AND (c.cycle_index=0 OR c.value_cents=s.trial_value_cents))
 FROM public.inter_pix_charges c JOIN public.inter_pix_recurrences s ON s.id_rec=c.id_rec WHERE c.value_cents>0
), pix_paid AS MATERIALIZED (
 SELECT coalesce(nullif(public.recovery_phone_key(r.phone),''),p.phone_key) phone_key,r.paid_at,
 CASE WHEN is_week THEN r.paid_at+interval '7 days' WHEN r.billing_period IN ('monthly','mensal','quarterly','trimestral','semiannual','semestral','yearly','annual','anual') THEN
 ((CASE WHEN r.due_day ~ '^\d{4}-\d{2}-\d{2}' THEN left(r.due_day,10)::date ELSE (r.paid_at AT TIME ZONE 'America/Sao_Paulo')::date END)::timestamp AT TIME ZONE 'America/Sao_Paulo') +
 CASE r.billing_period WHEN 'monthly' THEN interval '1 month' WHEN 'mensal' THEN interval '1 month' WHEN 'quarterly' THEN interval '3 months' WHEN 'trimestral' THEN interval '3 months' WHEN 'semiannual' THEN interval '6 months' WHEN 'semestral' THEN interval '6 months' ELSE interval '12 months' END ELSE NULL END covered_until
 FROM pix_rows r LEFT JOIN profiles_local p ON p.user_id=r.user_id WHERE r.paid_at IS NOT NULL AND r.status IN ('COMPLETED','CONCLUIDA','CONFIRMED','RECEIVED','PAID') AND NOT EXISTS(SELECT 1 FROM public.profiles d WHERE d.user_id=r.user_id AND d.status='demo')
), paid AS MATERIALIZED (
 SELECT * FROM stripe_paid UNION ALL SELECT * FROM stripe_week UNION ALL SELECT * FROM pix_paid
), classified AS MATERIALIZED (
 SELECT c.*,
 EXISTS(SELECT 1 FROM paid p WHERE p.phone_key=c.phone_key AND p.paid_at<c.first_contact AND p.covered_until>c.first_contact) was_paying,
 EXISTS(SELECT 1 FROM profiles_local p WHERE p.phone_key=c.phone_key AND p.status IN ('active','trial','canceling','past_due')) support_now,
 EXISTS(SELECT 1 FROM paid p WHERE p.phone_key=c.phone_key AND p.paid_at<c.first_contact) prior_payment,
 EXISTS(SELECT 1 FROM msgs m WHERE m.phone_key=c.phone_key AND m.direction='in' AND m.created_at>c.first_contact AND m.created_at<=now()) replied,
 EXISTS(SELECT 1 FROM completed cs WHERE cs.completed_at>c.first_contact AND (cs.phone_key=c.phone_key OR cs.id IN (SELECT rc.checkout_session_id FROM conversations rc WHERE rc.phone_key=c.phone_key))) signed,
 (EXISTS(SELECT 1 FROM msgs m WHERE m.phone_key=c.phone_key AND m.sent_by_admin AND m.created_at>=c.first_contact AND m.created_at<=now()) OR EXISTS(SELECT 1 FROM conversations rc WHERE rc.phone_key=c.phone_key AND rc.human_takeover_at IS NOT NULL)) human FROM cohort c
), totals AS (
 SELECT count(*) FILTER(WHERE NOT was_paying) approached,count(*) FILTER(WHERE NOT was_paying AND replied) replied,count(*) FILTER(WHERE NOT was_paying AND signed) signed,count(*) FILTER(WHERE NOT was_paying AND human) human,count(*) FILTER(WHERE NOT was_paying AND human AND signed) human_signed,count(*) FILTER(WHERE was_paying) excluded_paying,count(*) FILTER(WHERE NOT was_paying AND support_now AND NOT prior_payment AND NOT signed) historical_uncertain FROM classified
)
SELECT to_jsonb(t)||jsonb_build_object('reply_rate',CASE WHEN approached>0 THEN round(100.0*replied/approached,1) ELSE 0 END,'sign_rate',CASE WHEN approached>0 THEN round(100.0*signed/approached,1) ELSE 0 END,'observed_at',now(),'date_from',_date_from,'date_to',_date_to) INTO result FROM totals t;
RETURN result;
END;
$$;