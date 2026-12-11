CREATE TABLE public.admin_forecast_ad_spend (month date PRIMARY KEY CHECK(extract(day FROM month)=1),amount_cents bigint NOT NULL DEFAULT 0 CHECK(amount_cents>=0),non_sales_cents bigint NOT NULL DEFAULT 0 CHECK(non_sales_cents>=0 AND non_sales_cents<=amount_cents),observation text CHECK(char_length(observation)<=500),updated_at timestamptz NOT NULL DEFAULT now());
REVOKE ALL ON public.admin_forecast_ad_spend FROM PUBLIC,anon,authenticated;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.admin_forecast_ad_spend TO authenticated;
GRANT ALL ON public.admin_forecast_ad_spend TO service_role;
ALTER TABLE public.admin_forecast_ad_spend ENABLE ROW LEVEL SECURITY;
CREATE POLICY forecast_ad_spend_admin ON public.admin_forecast_ad_spend FOR ALL TO authenticated USING((SELECT public.has_role((SELECT auth.uid()),'admin'))) WITH CHECK((SELECT public.has_role((SELECT auth.uid()),'admin')));
CREATE TRIGGER forecast_ad_spend_updated BEFORE UPDATE ON public.admin_forecast_ad_spend FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
COMMENT ON TABLE public.admin_forecast_ad_spend IS 'Registro agregado mensal BRT exclusivo de admin, sem dados de clientes; parcela sem vendas excluída da calibração mas incluída no resultado global. Guarda indefinida, fora da limpeza pessoal.';
CREATE FUNCTION public._forecast_payment_ledger()
RETURNS TABLE(person text,profile_id uuid,provider text,plan text,kind text,reference text,paid_at timestamptz,covered_until timestamptz,value_cents numeric,months integer)
LANGUAGE sql STABLE SET search_path=public,pg_temp AS $fn$
WITH profiles_map AS MATERIALIZED (SELECT id,user_id,lower(trim(email)) email,status FROM public.profiles),
email_map AS MATERIALIZED (SELECT email,min(id::text)::uuid id FROM profiles_map WHERE nullif(email,'') IS NOT NULL GROUP BY email HAVING count(*)=1),
ws AS MATERIALIZED (SELECT s.*,coalesce(p.id,e.id) pid FROM public.woovi_subscriptions s LEFT JOIN profiles_map p ON p.id=s.user_id LEFT JOIN email_map e ON e.email=lower(trim(s.customer_email))),
snapshot AS MATERIALIZED (SELECT CASE WHEN jsonb_typeof(installments)='array' THEN installments->0 ELSE installments END d FROM public.admin_billing_provider_snapshots WHERE provider='stripe' ORDER BY fetched_at DESC LIMIT 1),
invoices AS MATERIALIZED (SELECT i FROM snapshot,jsonb_array_elements(coalesce(d->'invoices','[]')) i),
ss AS MATERIALIZED (SELECT s FROM snapshot,jsonb_array_elements(coalesce(d->'subscriptions','[]')) s),
identity_raw AS MATERIALIZED (
SELECT i->>'customer' customer,p.id FROM invoices JOIN profiles_map p ON p.email=lower(trim(i->>'customer_email')) WHERE nullif(p.email,'') IS NOT NULL
UNION SELECT s->>'customer',p.id FROM ss JOIN profiles_map p ON p.user_id::text=s->'metadata'->>'user_id' OR p.id::text=s->'metadata'->>'user_id' OR (nullif(p.email,'') IS NOT NULL AND p.email=lower(trim(s->'metadata'->>'email')))
UNION SELECT customer_id,p.id FROM public.dunning_attempts d JOIN profiles_map p ON p.user_id=d.profile_user_id WHERE d.provider='stripe' AND customer_id IS NOT NULL),
si AS MATERIALIZED (SELECT customer,min(id::text)::uuid id FROM identity_raw GROUP BY customer HAVING count(DISTINCT id)=1),
wo AS MATERIALIZED (
SELECT b.id subscription_id,i->>'globalID' ref,nullif(i->'cobr'->>'paymentDate','')::timestamptz paid,(i->>'value')::numeric cents,
array_remove(array[i->>'globalID',i->'cobr'->>'identifierId',i->'cobr'->>'endToEndId']||coalesce((SELECT array_agg(t->>'endToEndId') FROM jsonb_array_elements(coalesce(i->'cobr'->'tries','[]')) t WHERE t->>'tryStatus'='PAID'),'{}'),NULL) aliases
FROM public.admin_billing_provider_snapshots b,jsonb_array_elements(CASE WHEN jsonb_typeof(b.installments)='array' THEN b.installments ELSE '[]' END) i WHERE b.provider='woovi' AND (i->>'status'='COMPLETED' OR i->'cobr'->>'status'='CONCLUDED')),
wl AS MATERIALIZED (
SELECT c.*,array_remove(array[c.installment_id,c.cobr_id,c.raw_payload->>'endToEndId',c.raw_payload->'pix'->>'endToEndId',c.raw_payload->'cobr'->>'endToEndId',c.raw_payload->'cobr'->>'identifierId',c.raw_payload->>'globalID',c.raw_payload->'installment'->>'globalID',c.raw_payload->'charge'->>'correlationID'],NULL) aliases FROM public.woovi_charges c WHERE kind='cycle' AND status='COMPLETED' AND paid_at IS NOT NULL AND value_cents>0),
wc AS MATERIALIZED (
SELECT o.subscription_id,o.ref,o.paid,greatest(o.cents,coalesce((SELECT max(l.value_cents) FROM wl l WHERE l.subscription_id=o.subscription_id AND l.aliases&&o.aliases),0)) cents FROM wo o
UNION ALL SELECT l.subscription_id,l.id::text,l.paid_at,l.value_cents FROM wl l WHERE NOT EXISTS(SELECT 1 FROM wo o WHERE o.subscription_id=l.subscription_id AND o.aliases&&l.aliases) AND NOT EXISTS(SELECT 1 FROM wl b WHERE b.subscription_id=l.subscription_id AND b.aliases&&l.aliases AND b.id<l.id)),
wp AS MATERIALIZED (
SELECT s.pid,coalesce(s.pid::text,'email:'||nullif(lower(trim(s.customer_email)),''),'woovi:'||s.subscription_id) who,'pix'::text rail,s.plan,'entry'::text k,'woovi:'||c.id::text ref,c.paid_at paid,c.paid_at+interval '7 days' until,c.value_cents::numeric cents,0 m FROM public.woovi_charges c JOIN ws s USING(subscription_id) WHERE c.kind='entry' AND c.status='COMPLETED' AND c.paid_at IS NOT NULL AND c.value_cents>0
UNION ALL SELECT s.pid,coalesce(s.pid::text,'email:'||nullif(lower(trim(s.customer_email)),''),'woovi:'||s.subscription_id),'pix',s.plan,'cycle','woovi:'||c.ref,c.paid,c.paid+make_interval(months=>CASE s.billing_period WHEN 'yearly' THEN 12 WHEN 'quarterly' THEN 3 WHEN 'semestral' THEN 6 ELSE 1 END),c.cents,CASE s.billing_period WHEN 'yearly' THEN 12 WHEN 'quarterly' THEN 3 WHEN 'semestral' THEN 6 ELSE 1 END FROM wc c JOIN ws s USING(subscription_id)),
stripe_cycles AS MATERIALIZED (
SELECT i,coalesce(i->>'subscription',i->'parent'->'subscription_details'->>'subscription') sub,to_timestamp(coalesce(nullif(i->'status_transitions'->>'paid_at',''),i->>'created')::double precision) paid,(SELECT max(to_timestamp((l->'period'->>'end')::double precision)) FROM jsonb_array_elements(coalesce(i->'lines'->'data','[]')) l WHERE coalesce(l->>'proration',l->'parent'->'subscription_item_details'->>'proration','false')='false') until
FROM invoices WHERE i->>'status'='paid' AND (i->>'amount_paid')::numeric>0 AND NOT EXISTS(SELECT 1 FROM jsonb_array_elements(coalesce(i->'lines'->'data','[]')) l WHERE coalesce(l->>'proration',l->'parent'->'subscription_item_details'->>'proration','false')='true')),
sp AS MATERIALIZED (
SELECT si.id pid,coalesce(si.id::text,'stripe:'||(w->>'customer')) who,'card' rail,coalesce(w->'metadata'->>'plan',(SELECT s->'metadata'->>'plan' FROM ss WHERE s->>'customer'=w->>'customer' ORDER BY (s->>'created')::numeric DESC LIMIT 1),'unknown') plan,'entry' k,'stripe:'||(w->>'id') ref,to_timestamp((w->>'created')::double precision) paid,to_timestamp((w->>'created')::double precision)+interval '7 days' until,(w->>'amount_received')::numeric cents,0 m
FROM snapshot,jsonb_array_elements(coalesce(d->'weeklyPayments','[]')) w LEFT JOIN si ON si.customer=w->>'customer' WHERE w->>'status'='succeeded' AND (w->>'amount_received')::numeric>0
UNION ALL SELECT si.id,coalesce(si.id::text,'stripe:'||(c.i->>'customer')),'card',coalesce(s->'metadata'->>'plan',c.i->'parent'->'subscription_details'->'metadata'->>'plan','unknown'),'cycle','stripe:'||(c.i->>'id'),c.paid,c.until,(c.i->>'amount_paid')::numeric,greatest(1,coalesce(CASE s->'items'->'data'->0->'price'->'recurring'->>'interval' WHEN 'year' THEN 12 ELSE 1 END*(s->'items'->'data'->0->'price'->'recurring'->>'interval_count')::integer,round(extract(epoch FROM(c.until-c.paid))/86400/30)::integer,1)) FROM stripe_cycles c LEFT JOIN si ON si.customer=c.i->>'customer' LEFT JOIN ss ON s->>'id'=c.sub WHERE c.until>c.paid),
all_payments AS (SELECT * FROM wp UNION ALL SELECT * FROM sp)
SELECT DISTINCT ON(a.ref) a.who,a.pid,a.rail,a.plan,a.k,a.ref,a.paid,a.until,a.cents,a.m FROM all_payments a LEFT JOIN profiles_map p ON p.id=a.pid WHERE a.paid<=now() AND a.cents>0 AND coalesce(p.status,'')<>'demo' AND coalesce(p.email,a.who,'')!~* '(@olaaura[.]com[.]br|e2e)' ORDER BY a.ref,a.cents DESC;
$fn$;
REVOKE ALL ON FUNCTION public._forecast_payment_ledger() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public._forecast_payment_ledger() TO service_role;
CREATE FUNCTION public._forecast_is_return(_paid timestamptz,_coverage timestamptz) RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path=public,pg_temp AS $$ SELECT _coverage IS NOT NULL AND _paid>_coverage+interval '37 days' $$;
REVOKE ALL ON FUNCTION public._forecast_is_return(timestamptz,timestamptz) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public._forecast_is_return(timestamptz,timestamptz) TO service_role;
CREATE FUNCTION public._forecast_retention_curve(_payments jsonb,_now timestamptz)
RETURNS jsonb LANGUAGE sql STABLE SET search_path=public,pg_temp AS $fn$
WITH payments AS MATERIALIZED (SELECT * FROM jsonb_to_recordset(_payments) AS p(person text,provider text,kind text,reference text,paid_at timestamptz,covered_until timestamptz,value_cents numeric,months integer)),
origins AS (SELECT DISTINCT ON(person) * FROM payments ORDER BY person,paid_at,reference),
cohorts AS (
SELECT o.* FROM origins o WHERE kind='entry' AND value_cents IN(690,990,1990) AND paid_at>=((date_trunc('month',_now AT TIME ZONE 'America/Sao_Paulo')-interval '4 months') AT TIME ZONE 'America/Sao_Paulo') AND paid_at<((date_trunc('month',_now AT TIME ZONE 'America/Sao_Paulo')-interval '1 month') AT TIME ZONE 'America/Sao_Paulo') AND NOT EXISTS(SELECT 1 FROM payments p WHERE p.person=o.person AND p.kind='cycle' AND p.months<>1)),
ordered AS (SELECT p.*,max(p.covered_until) OVER(PARTITION BY p.person ORDER BY p.paid_at,p.reference ROWS BETWEEN UNBOUNDED PRECEDING AND 1 PRECEDING) prev_end FROM payments p JOIN cohorts c USING(person)),
segmented AS (SELECT *,sum(CASE WHEN public._forecast_is_return(paid_at,prev_end) THEN 1 ELSE 0 END) OVER(PARTITION BY person ORDER BY paid_at,reference) spell FROM ordered),
first_cycle AS (SELECT person,min(paid_at) first_at FROM segmented WHERE kind='cycle' AND spell=0 GROUP BY person),
life AS (
SELECT p.person,CASE WHEN p.reference=c.reference THEN 0 ELSE 1+round(extract(epoch FROM(p.paid_at-f.first_at))/2592000)::int END life,min(p.paid_at) paid_at,max(p.covered_until) covered_until FROM segmented p JOIN cohorts c USING(person) LEFT JOIN first_cycle f USING(person) WHERE p.spell=0 AND (p.reference=c.reference OR p.kind='cycle') GROUP BY p.person,CASE WHEN p.reference=c.reference THEN 0 ELSE 1+round(extract(epoch FROM(p.paid_at-f.first_at))/2592000)::int END),
transitions AS (SELECT g stage,count(*) denominator,count(*) FILTER(WHERE n.person IS NOT NULL) numerator FROM generate_series(0,3) g JOIN life l ON l.life=g LEFT JOIN life n ON n.person=l.person AND n.life=g+1 WHERE greatest(l.paid_at+interval '37 days',l.covered_until+interval '7 days')<=_now GROUP BY g),
rates AS (
SELECT stage,numerator,denominator,numerator::numeric/nullif(denominator,0) rate,CASE WHEN denominator>0 THEN(numerator::numeric/denominator+3.8416/(2*denominator)-1.96*sqrt((numerator::numeric/denominator*(1-numerator::numeric/denominator)+3.8416/(4*denominator))/denominator))/(1+3.8416/denominator) END low,CASE WHEN denominator>0 THEN(numerator::numeric/denominator+3.8416/(2*denominator)+1.96*sqrt((numerator::numeric/denominator*(1-numerator::numeric/denominator)+3.8416/(4*denominator))/denominator))/(1+3.8416/denominator) END high FROM transitions)
SELECT jsonb_build_object('cohort_people',(SELECT count(*) FROM cohorts),'transitions',coalesce((SELECT jsonb_agg(to_jsonb(r) ORDER BY stage) FROM rates r),'[]'),'returned_people',(SELECT count(DISTINCT person) FROM segmented WHERE spell>0),'maturity','máximo de pagamento+37 dias e fim da cobertura+7 dias','life_rule','entrada=0; mensalidades agrupadas em mês de 30 dias arredondado (tolerância de 15 dias para datas de cobrança) desde a primeira mensalidade, sem contar trocas no mesmo mês duas vezes')
$fn$;
REVOKE ALL ON FUNCTION public._forecast_retention_curve(jsonb,timestamptz) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public._forecast_retention_curve(jsonb,timestamptz) TO service_role;