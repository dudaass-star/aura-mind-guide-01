CREATE FUNCTION public.admin_forecast_baseline()
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public,pg_temp AS $fn$
DECLARE result jsonb; started timestamptz:=clock_timestamp();
BEGIN
 IF coalesce(auth.role(),'')<>'service_role' AND NOT coalesce(public.has_role((SELECT auth.uid()),'admin'),false) THEN RAISE EXCEPTION 'Acesso exclusivo de administrador' USING ERRCODE='42501'; END IF;
 WITH bounds AS (
 SELECT date_trunc('month',now() AT TIME ZONE 'America/Sao_Paulo')::date current_month,
 (date_trunc('month',now() AT TIME ZONE 'America/Sao_Paulo')-interval '1 month')::date cost_month,
 (date_trunc('month',now() AT TIME ZONE 'America/Sao_Paulo')-interval '3 months')::date acquisition_from
 ), ledger AS MATERIALIZED (SELECT * FROM public._forecast_payment_ledger()),
 origins AS MATERIALIZED (SELECT DISTINCT ON(person) * FROM ledger ORDER BY person,paid_at,reference),
 entries AS MATERIALIZED (SELECT * FROM origins WHERE kind='entry' AND value_cents IN(690,990,1990) AND paid_at>='2026-08-01 03:00Z'),
 events AS MATERIALIZED (
 SELECT e.*,date_trunc('month',e.created_at AT TIME ZONE 'America/Sao_Paulo')::date AS month FROM public.checkout_funnel_events e,bounds b
 WHERE e.created_at>=(b.acquisition_from::timestamp AT TIME ZONE 'America/Sao_Paulo') AND e.created_at<(b.current_month::timestamp AT TIME ZONE 'America/Sao_Paulo')
 AND nullif(e.anon_session_id,'') IS NOT NULL AND e.anon_session_id<>'s_unavailable' AND e.anon_session_id !~* '(test|e2e)'
 ), flags AS MATERIALIZED (
 SELECT month,anon_session_id sid,
 bool_or(step NOT IN('landing_view','ad_landing','landing_exit','warmup','prewarm_hit','prewarm_session')) interaction,
 bool_or(step='ad_landing' AND (coalesce(meta->>'has_fbclid','false')='true' OR coalesce(meta->>'has_gclid','false')='true' OR coalesce(meta->>'utm_medium','')~* '^(paid|cpc|ppc|paid_social|social_paid|display|cpm)$') OR coalesce(meta->>'search','')~* '(fbclid=|gclid=|utm_medium=(paid|cpc|ppc|display|cpm|social_paid))') ad,
 bool_or(step='page_view') checkout,bool_or(step='pix_modal_open') pix_modal,bool_or(step='embedded_mounted') card_mounted
 FROM events GROUP BY month,anon_session_id
 ), anchors AS MATERIALIZED (
 SELECT DISTINCT ON(month,anon_session_id) month,anon_session_id sid,meta FROM events WHERE step='landing_view' ORDER BY month,anon_session_id,created_at,id
 ), human AS MATERIALIZED (
 SELECT f.* FROM anchors a JOIN flags f USING(month,sid) WHERE NOT(coalesce(a.meta->>'viewport','')='1920x1080' AND NOT f.interaction)
 AND coalesce(a.meta->>'lp','') !~* '(degust|teste-gratis|movement|movimento|demo|taster)'
 ), pix_refs AS MATERIALIZED (
 SELECT DISTINCT e.anon_session_id sid,e.meta->>'authorizationId' subscription_id FROM events e WHERE step='pix_qr_generated' AND nullif(e.meta->>'authorizationId','') IS NOT NULL
 ), unique_pix AS MATERIALIZED (
 SELECT subscription_id,min(sid) sid FROM pix_refs GROUP BY subscription_id HAVING count(DISTINCT sid)=1
 ), linked_pix AS MATERIALIZED (
 SELECT DISTINCT u.sid,l.person FROM unique_pix u JOIN public.woovi_charges c USING(subscription_id) JOIN entries l ON l.reference='woovi:'||c.id::text
 WHERE c.kind='entry' AND c.status='COMPLETED'
 UNION
 SELECT DISTINCT e.anon_session_id,l.person FROM events e JOIN entries l ON l.reference='woovi:'||(e.meta->>'charge_id') WHERE e.step='purchase_confirmed'
 ), linked_card AS MATERIALIZED (
 SELECT DISTINCT e.anon_session_id sid,l.person FROM events e JOIN entries l ON l.reference='stripe:'||(e.meta->>'invoice') WHERE e.step='purchase_confirmed' AND e.payment_method='card'
 ), funnel AS (
 SELECT h.month,count(*) humans,count(*) FILTER(WHERE ad) ad_visits,count(*) FILTER(WHERE checkout) checkouts,
 count(*) FILTER(WHERE pix_modal) pix_open,count(*) FILTER(WHERE card_mounted) card_open,
 count(*) FILTER(WHERE checkout AND EXISTS(SELECT 1 FROM linked_pix p WHERE p.sid=h.sid)) pix_paid,
 count(*) FILTER(WHERE checkout AND EXISTS(SELECT 1 FROM linked_card p WHERE p.sid=h.sid)) card_paid_confirmed,
 count(*) FILTER(WHERE card_mounted AND EXISTS(SELECT 1 FROM events e WHERE e.anon_session_id=h.sid AND e.month=h.month AND step='return_view')) card_return_proxy
 FROM human h GROUP BY h.month
 ), entry_mix AS (
 SELECT provider,plan,value_cents,count(*) people,sum(value_cents) cents FROM entries e,bounds b
 WHERE e.paid_at>=(b.cost_month::timestamp AT TIME ZONE 'America/Sao_Paulo') AND e.paid_at<(b.current_month::timestamp AT TIME ZONE 'America/Sao_Paulo') GROUP BY provider,plan,value_cents
 ), ordered AS MATERIALIZED (
 SELECT l.*,max(covered_until) OVER(PARTITION BY person ORDER BY paid_at,reference ROWS BETWEEN UNBOUNDED PRECEDING AND 1 PRECEDING) previous_end FROM ledger l
 ), first_cycle AS MATERIALIZED (
 SELECT person,min(paid_at) at FROM ledger WHERE kind='cycle' GROUP BY person
 ), current_people AS MATERIALIZED (
 SELECT DISTINCT ON(l.person) l.*,1+floor(extract(epoch FROM(now()-f.at))/2592000)::int life FROM ledger l JOIN first_cycle f USING(person)
 WHERE l.kind='cycle' AND l.paid_at<=now() AND l.covered_until>now() ORDER BY l.person,l.paid_at DESC,l.reference
 ), base AS (
 SELECT life,plan,provider,count(*) people,sum(value_cents/nullif(months,0)) monthly_cents FROM current_people GROUP BY life,plan,provider
 ), days AS MATERIALIZED (
 SELECT d::date AS day,d AT TIME ZONE 'America/Sao_Paulo' at FROM bounds b,generate_series(b.cost_month::timestamp,(b.current_month-1)::timestamp,'1 day') d
 ), covered_days AS MATERIALIZED (
 SELECT DISTINCT ON(l.person,d.day) l.person,l.profile_id,d.day,l.value_cents/nullif(l.months,0) monthly_cents
 FROM days d JOIN ledger l ON l.kind='cycle' AND l.paid_at<d.at+interval '1 day' AND l.covered_until>d.at
 ORDER BY l.person,d.day,l.paid_at DESC,l.reference
 ), people_months AS (
 SELECT count(*)::numeric/(SELECT count(*) FROM days) n,sum(monthly_cents)/(SELECT count(*) FROM days) revenue_cents,count(DISTINCT person) people FROM covered_days
 ), config AS MATERIALIZED (
 SELECT (SELECT value FROM public.system_config WHERE key='ai_pricing') pricing,(SELECT value::text::numeric FROM public.system_config WHERE key='usd_to_brl') fx
 ), logs AS MATERIALIZED (
 SELECT t.*,p.id pid,regexp_replace(lower(trim(t.model)),'^google/','') model_key
 FROM public.token_usage_logs t CROSS JOIN bounds b LEFT JOIN public.profiles p ON p.user_id=t.user_id OR p.id=t.user_id
 WHERE t.created_at>=(b.cost_month::timestamp AT TIME ZONE 'America/Sao_Paulo') AND t.created_at<(b.current_month::timestamp AT TIME ZONE 'America/Sao_Paulo')
 AND coalesce(p.status,'')<>'demo' AND coalesce(p.email,'')!~* '(@olaaura[.]com[.]br|e2e)'
 ), priced AS MATERIALIZED (
 SELECT l.*,c.fx,
 CASE WHEN c.pricing->'voice' ? model_key THEN 'voice' WHEN c.pricing->'image' ? model_key THEN 'image' ELSE 'text' END unit,
 CASE WHEN c.pricing->'voice' ? model_key THEN coalesce(prompt_tokens,0)::numeric/1000000*(c.pricing->'voice'->model_key->>'perMillionCharacters')::numeric
 WHEN c.pricing->'image' ? model_key THEN (c.pricing->'image'->model_key->>'perImage')::numeric
 WHEN c.pricing->'text' ? model_key THEN (greatest(coalesce(prompt_tokens,0)-coalesce(cached_tokens,0),0)::numeric*(c.pricing->'text'->model_key->>'input')::numeric+coalesce(cached_tokens,0)::numeric*(c.pricing->'text'->model_key->>'cachedInput')::numeric+coalesce(completion_tokens,0)::numeric*(c.pricing->'text'->model_key->>'output')::numeric)/1000000 END usd
 FROM logs l CROSS JOIN config c
 ), classified_cost AS MATERIALIZED (
 SELECT *,CASE WHEN unit='voice' AND user_id IS NULL THEN 'voice_allocation'
 WHEN unit<>'text' THEN unit
 WHEN user_id IS NULL THEN 'unattributed'
 WHEN EXISTS(SELECT 1 FROM ledger l WHERE l.profile_id=p.pid AND l.kind='cycle' AND l.paid_at<=p.created_at AND l.covered_until>p.created_at) THEN 'paying'
 WHEN NOT EXISTS(SELECT 1 FROM ledger l WHERE l.profile_id=p.pid AND l.kind='cycle') THEN 'never_converted'
 ELSE 'uncovered' END cost_group FROM priced p
 ), costs AS (
 SELECT cost_group,count(*) calls,count(*) FILTER(WHERE usd IS NULL OR fx IS NULL) unpriced_calls,sum(usd*fx) brl FROM classified_cost GROUP BY cost_group
 ), sources AS (
 SELECT jsonb_build_object(
 'events',jsonb_build_object('latest_record_at',(SELECT max(created_at) FROM public.checkout_funnel_events),'meaning','data do evento; não existe updated_at'),
 'woovi_local',jsonb_build_object('updated_at',(SELECT max(updated_at) FROM public.woovi_charges)),
 'woovi_subscriptions',jsonb_build_object('updated_at',(SELECT max(updated_at) FROM public.woovi_subscriptions)),
 'woovi_snapshot',jsonb_build_object('oldest_fetched_at',(SELECT min(fetched_at) FROM public.admin_billing_provider_snapshots WHERE provider='woovi'),'latest_fetched_at',(SELECT max(fetched_at) FROM public.admin_billing_provider_snapshots WHERE provider='woovi')),
 'stripe_snapshot',jsonb_build_object('fetched_at',(SELECT max(fetched_at) FROM public.admin_billing_provider_snapshots WHERE provider='stripe')),
 'token_usage_logs',jsonb_build_object('latest_record_at',(SELECT max(created_at) FROM public.token_usage_logs),'meaning','data de registro; não existe updated_at'),
 'pricing',jsonb_build_object('updated_at',(SELECT max(updated_at) FROM public.system_config WHERE key IN('ai_pricing','usd_to_brl'))),
 'profiles',jsonb_build_object('updated_at',(SELECT max(updated_at) FROM public.profiles)),
 'ad_spend',jsonb_build_object('updated_at',(SELECT max(updated_at) FROM public.admin_forecast_ad_spend))) d
 )
 SELECT jsonb_build_object('version',1,'calculated_at',now(),'timezone','America/Sao_Paulo','sources',(SELECT d FROM sources),
 'periods',(SELECT jsonb_build_object('acquisition_from',acquisition_from,'acquisition_to',current_month-1,'cost_from',cost_month,'cost_to',current_month-1,'product_cutoff','2026-08-01') FROM bounds),
 'funnel',coalesce((SELECT jsonb_agg(to_jsonb(f) ORDER BY month) FROM funnel f),'[]'),
 'acquisition', (SELECT jsonb_build_object('humans',sum(humans),'monthly_humans',sum(humans)/3.0,'ad_share',sum(ad_visits)::numeric/nullif(sum(humans),0),'visit_checkout',sum(checkouts)::numeric/nullif(sum(humans),0),
 'pix_checkout_entry',sum(pix_paid)::numeric/nullif(sum(pix_open),0),'card_checkout_entry',CASE WHEN sum(card_paid_confirmed)>0 THEN sum(card_paid_confirmed)::numeric/nullif(sum(card_open),0) ELSE NULL END,
 'card_certified',false,'reason','Sem vínculo exato entre sessão anônima do cartão e PaymentIntent da entrada; retorno é apenas proxy, nunca pagamento certificado') FROM funnel),
 'entries',coalesce((SELECT jsonb_agg(to_jsonb(e) ORDER BY provider,plan,value_cents) FROM entry_mix e),'[]'),
 'entry_summary',(SELECT jsonb_build_object('people',sum(people),'value_cents',sum(cents),'average_cents',sum(cents)/nullif(sum(people),0)) FROM entry_mix),
 'renewal',public._forecast_retention_curve((SELECT jsonb_agg(to_jsonb(l)) FROM ledger l),now()),
 'renewal_by_provider',(SELECT jsonb_object_agg(p,public._forecast_retention_curve((SELECT jsonb_agg(to_jsonb(l)) FROM ledger l WHERE l.provider=p),now())) FROM (VALUES('pix'),('card')) v(p)),
 'overlap',(SELECT jsonb_build_object('all_people',count(*),'both_providers',count(*) FILTER(WHERE rails=2)) FROM (SELECT person,count(DISTINCT provider) rails FROM ledger GROUP BY person) a),
 'current_base',coalesce((SELECT jsonb_agg(to_jsonb(b) ORDER BY life,plan,provider) FROM base b),'[]'),
 'current_base_summary',(SELECT jsonb_build_object('people',count(*),'monthly_cents',sum(value_cents/nullif(months,0))) FROM current_people),
 'returns',(SELECT jsonb_build_object('people',count(DISTINCT person),'payments',count(*)) FROM ordered WHERE public._forecast_is_return(paid_at,previous_end)),
 'ticket',(SELECT jsonb_build_object('people_months',n,'people',people,'normalized_revenue_cents',revenue_cents,'average_cents',revenue_cents/nullif(n,0),'rule','dias BRT com cobertura recorrente, uma pessoa por dia; maior recência; valor pago/ciclo, incluindo descontos') FROM people_months),
 'ai_costs',coalesce((SELECT jsonb_agg(to_jsonb(c) ORDER BY cost_group) FROM costs c),'[]'),
 'ai_per_paying_person_month',(SELECT sum(usd*fx)/(SELECT n FROM people_months) FROM classified_cost WHERE cost_group='paying'),
 'ad_spend',coalesce((SELECT jsonb_agg(to_jsonb(a) ORDER BY month) FROM public.admin_forecast_ad_spend a),'[]'),
 'manual',jsonb_build_object('payment_fees',NULL,'taxes',NULL,'fixed_costs',NULL),
 'warnings',jsonb_build_array('Sessões humanas não são pessoas únicas. Regra de automação exclusiva da Previsão.','Cartão no funil sem ligação exata: taxa não certificada; retenção e custos incluem cartão.','Preço sem tarifa/câmbio é lacuna, não custo zero. Voz sem usuário é rateio.','Fotos Woovi possuem idades diferentes; mostrar a mais antiga e a mais recente.','Mensalidade de vida usa janela de 30 dias, a cauda tem amostra pequena.','Histórico anonimizado sem identidade comprovada não pode ser unido por pessoa.','Asaas e Inter históricos fora da base PIX Woovi + cartão desta versão.')) INTO result;
 RETURN result||jsonb_build_object('execution_ms',extract(epoch FROM(clock_timestamp()-started))*1000);
END $fn$;
REVOKE ALL ON FUNCTION public.admin_forecast_baseline() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.admin_forecast_baseline() TO authenticated,service_role;
COMMENT ON FUNCTION public.admin_forecast_baseline() IS 'Previsão exclusiva: recalcula fontes a cada chamada, somente agregados e leitura; não substitui churn nem indicadores existentes.';