CREATE OR REPLACE FUNCTION public.recovery_phone_key(_phone text) RETURNS text LANGUAGE sql IMMUTABLE SET search_path=public AS $$
WITH digits AS (SELECT regexp_replace(coalesce(_phone,''),'[^0-9]','','g') p), local AS (SELECT CASE WHEN length(p) IN (12,13) AND left(p,2)='55' THEN substr(p,3) ELSE p END p FROM digits)
SELECT CASE WHEN length(p)=11 AND substr(p,3,1)='9' THEN '55'||substr(p,1,2)||substr(p,4) WHEN length(p)=10 THEN '55'||p ELSE p END FROM local;
$$;
REVOKE ALL ON FUNCTION public.recovery_phone_key(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.recovery_phone_key(text) TO authenticated, service_role;
CREATE OR REPLACE FUNCTION public.admin_recovery_conversion(_date_from timestamptz, _date_to timestamptz) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE result jsonb;
BEGIN
IF NOT (coalesce(auth.role(),'')='service_role' OR coalesce(public.has_role((select auth.uid()),'admin'),false)) THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
IF _date_from IS NULL OR _date_to IS NULL OR _date_to <= _date_from OR _date_to-_date_from > interval '366 days' THEN RAISE EXCEPTION 'Período inválido' USING ERRCODE='22023'; END IF;
WITH msgs AS (
 SELECT public.recovery_phone_key(phone) phone_key, created_at, direction, sent_by_admin FROM public.recovery_messages
), first_out AS (
 SELECT phone_key,min(created_at) first_contact FROM msgs WHERE direction='out' AND phone_key<>'' GROUP BY phone_key
), cohort AS (
 SELECT * FROM first_out WHERE first_contact>=_date_from AND first_contact<_date_to AND first_contact<=now()
), stripe_snapshot AS (
 SELECT CASE WHEN jsonb_typeof(installments)='array' THEN installments->0 ELSE installments END payload FROM public.admin_billing_provider_snapshots WHERE provider='stripe' ORDER BY fetched_at DESC LIMIT 1
), invoices AS (
 SELECT i FROM stripe_snapshot CROSS JOIN LATERAL jsonb_array_elements(coalesce(payload->'invoices','[]'::jsonb)) i
), subscriptions AS (
 SELECT s FROM stripe_snapshot CROSS JOIN LATERAL jsonb_array_elements(coalesce(payload->'subscriptions','[]'::jsonb)) s
), stripe_paid AS (
 SELECT DISTINCT public.recovery_phone_key(p.phone) phone_key,
 to_timestamp(coalesce(nullif(i->'status_transitions'->>'paid_at','')::double precision,(i->>'created')::double precision)) paid_at,
 (SELECT max(to_timestamp((l->'period'->>'end')::double precision)) FROM jsonb_array_elements(coalesce(i->'lines'->'data','[]'::jsonb)) l WHERE coalesce(l->>'proration',l->'parent'->'subscription_item_details'->>'proration','false')<>'true') covered_until
 FROM invoices JOIN public.profiles p ON (lower(p.email)=lower(i->>'customer_email') OR public.recovery_phone_key(p.phone)=public.recovery_phone_key(i->>'customer_phone'))
 WHERE i->>'status'='paid' AND coalesce((i->>'amount_paid')::numeric,0)>0 AND p.status<>'demo'
), stripe_week AS (
 SELECT DISTINCT public.recovery_phone_key(p.phone) phone_key,to_timestamp((w->>'created')::double precision) paid_at,to_timestamp((w->>'created')::double precision)+interval '7 days' covered_until
 FROM stripe_snapshot CROSS JOIN LATERAL jsonb_array_elements(coalesce(payload->'weeklyPayments','[]'::jsonb)) w
 JOIN subscriptions ON s->>'customer'=w->>'customer'
 JOIN public.profiles p ON (p.user_id::text=s->'metadata'->>'user_id' OR lower(p.email)=lower(s->'metadata'->>'email') OR EXISTS (SELECT 1 FROM invoices WHERE i->>'customer'=w->>'customer' AND lower(i->>'customer_email')=lower(p.email)))
 WHERE w->>'status'='succeeded' AND coalesce((w->>'amount_received')::numeric,0)>0 AND p.status<>'demo'
), pix_rows AS (
 SELECT s.customer_phone phone,s.user_id,c.paid_at,c.status,s.billing_period,c.due_date::text due_day,
 (coalesce(s.is_trial,false) AND (c.kind='entry' OR c.cycle_index=0 OR c.value_cents=s.trial_value_cents)) is_week
 FROM public.woovi_charges c JOIN public.woovi_subscriptions s ON s.subscription_id=c.subscription_id WHERE c.value_cents>0
 UNION ALL
 SELECT coalesce(c.customer_phone,s.customer_phone),coalesce(c.user_id,s.user_id),c.paid_at,c.status,coalesce(c.billing_period,s.billing_period),coalesce(c.raw_payload->>'dueDate',c.raw_payload->'payment'->>'dueDate'),coalesce(c.is_trial,false)
 FROM public.asaas_payments c LEFT JOIN public.asaas_pix_authorizations s ON s.asaas_subscription_id=c.asaas_subscription_id WHERE c.amount_cents>0
 UNION ALL
 SELECT s.customer_phone,coalesce(c.user_id,s.user_id),c.paid_at,c.status,s.billing_period,c.due_date::text,(coalesce(s.is_trial,false) AND (c.cycle_index=0 OR c.value_cents=s.trial_value_cents))
 FROM public.inter_pix_charges c JOIN public.inter_pix_recurrences s ON s.id_rec=c.id_rec WHERE c.value_cents>0
), pix_paid AS (
 SELECT public.recovery_phone_key(coalesce(r.phone,p.phone)) phone_key,r.paid_at,
 CASE WHEN is_week THEN r.paid_at+interval '7 days'
 WHEN r.billing_period IN ('monthly','mensal','quarterly','trimestral','semiannual','semestral','yearly','annual','anual') THEN
 ((CASE WHEN r.due_day ~ '^\d{4}-\d{2}-\d{2}' THEN left(r.due_day,10)::date ELSE (r.paid_at AT TIME ZONE 'America/Sao_Paulo')::date END)::timestamp AT TIME ZONE 'America/Sao_Paulo') +
 CASE r.billing_period WHEN 'monthly' THEN interval '1 month' WHEN 'mensal' THEN interval '1 month' WHEN 'quarterly' THEN interval '3 months' WHEN 'trimestral' THEN interval '3 months' WHEN 'semiannual' THEN interval '6 months' WHEN 'semestral' THEN interval '6 months' ELSE interval '12 months' END
 ELSE NULL END covered_until
 FROM pix_rows r LEFT JOIN public.profiles p ON p.user_id=r.user_id
 WHERE r.paid_at IS NOT NULL AND r.status IN ('COMPLETED','CONCLUIDA','CONFIRMED','RECEIVED','PAID') AND coalesce(p.status,'')<>'demo'
), paid AS (
 SELECT * FROM stripe_paid UNION ALL SELECT * FROM stripe_week UNION ALL SELECT * FROM pix_paid
), classified AS (
 SELECT c.*,
 EXISTS(SELECT 1 FROM paid p WHERE p.phone_key=c.phone_key AND p.paid_at<c.first_contact AND p.covered_until>c.first_contact) was_paying,
 EXISTS(SELECT 1 FROM public.profiles p WHERE public.recovery_phone_key(p.phone)=c.phone_key AND p.status IN ('active','trial','canceling','past_due')) support_now,
 EXISTS(SELECT 1 FROM paid p WHERE p.phone_key=c.phone_key AND p.paid_at<c.first_contact) prior_payment,
 EXISTS(SELECT 1 FROM msgs m WHERE m.phone_key=c.phone_key AND m.direction='in' AND m.created_at>c.first_contact AND m.created_at<=now()) replied,
 EXISTS(SELECT 1 FROM public.checkout_sessions cs WHERE cs.status='completed' AND cs.completed_at>c.first_contact AND cs.completed_at<=now() AND (public.recovery_phone_key(cs.phone)=c.phone_key OR cs.id IN (SELECT rc.checkout_session_id FROM public.recovery_conversations rc WHERE public.recovery_phone_key(rc.phone)=c.phone_key))) signed,
 (EXISTS(SELECT 1 FROM msgs m WHERE m.phone_key=c.phone_key AND m.sent_by_admin AND m.created_at>=c.first_contact AND m.created_at<=now()) OR EXISTS(SELECT 1 FROM public.recovery_conversations rc WHERE public.recovery_phone_key(rc.phone)=c.phone_key AND rc.human_takeover_at IS NOT NULL)) human
 FROM cohort c
), totals AS (
 SELECT count(*) FILTER(WHERE NOT was_paying) approached,
 count(*) FILTER(WHERE NOT was_paying AND replied) replied,
 count(*) FILTER(WHERE NOT was_paying AND signed) signed,
 count(*) FILTER(WHERE NOT was_paying AND human) human,
 count(*) FILTER(WHERE NOT was_paying AND human AND signed) human_signed,
 count(*) FILTER(WHERE was_paying) excluded_paying,
 count(*) FILTER(WHERE NOT was_paying AND support_now AND NOT prior_payment) historical_uncertain
 FROM classified
)
SELECT to_jsonb(t)||jsonb_build_object('reply_rate',CASE WHEN approached>0 THEN round(100.0*replied/approached,1) ELSE 0 END,'sign_rate',CASE WHEN approached>0 THEN round(100.0*signed/approached,1) ELSE 0 END,'observed_at',now(),'date_from',_date_from,'date_to',_date_to) INTO result FROM totals t;
RETURN result;
END;
$$;
REVOKE ALL ON FUNCTION public.admin_recovery_conversion(timestamptz,timestamptz) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_recovery_conversion(timestamptz,timestamptz) TO authenticated, service_role;
CREATE INDEX IF NOT EXISTS recovery_messages_first_out_idx ON public.recovery_messages(public.recovery_phone_key(phone),created_at) WHERE direction='out';
CREATE INDEX IF NOT EXISTS checkout_sessions_recovery_completed_idx ON public.checkout_sessions(public.recovery_phone_key(phone),completed_at) WHERE status='completed';