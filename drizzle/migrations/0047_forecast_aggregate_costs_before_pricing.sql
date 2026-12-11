DO $patch$
DECLARE d text;old text;replacement text;
BEGIN
 SELECT pg_get_functiondef('public.admin_forecast_baseline()'::regprocedure) INTO d;
 old:=split_part(split_part(d,'), config AS MATERIALIZED (',2),'), sources AS (',1);
 IF old='' THEN RAISE EXCEPTION 'Definição inesperada'; END IF;
 replacement:=$body$
 SELECT (SELECT value FROM public.system_config WHERE key='ai_pricing') pricing,(SELECT value::text::numeric FROM public.system_config WHERE key='usd_to_brl') fx
 ), profile_keys AS MATERIALIZED (
 SELECT key,min(id::text)::uuid id FROM(SELECT id,id key FROM public.profiles UNION SELECT id,user_id FROM public.profiles WHERE user_id IS NOT NULL) a GROUP BY key HAVING count(DISTINCT id)=1
 ), coverage_by_profile AS MATERIALIZED (
 SELECT profile_id,range_agg(tstzrange(paid_at,covered_until,'[)')) coverage FROM ledger WHERE kind='cycle' AND profile_id IS NOT NULL GROUP BY profile_id
 ), logs AS MATERIALIZED (
 SELECT t.user_id,k.id pid,t.created_at,t.function_name,regexp_replace(lower(trim(t.model)),'^google/','') model_key,t.prompt_tokens,t.cached_tokens,t.completion_tokens
 FROM public.token_usage_logs t CROSS JOIN bounds b LEFT JOIN profile_keys k ON k.key=t.user_id LEFT JOIN public.profiles p ON p.id=k.id
 WHERE t.created_at>=(b.cost_month::timestamp AT TIME ZONE 'America/Sao_Paulo') AND t.created_at<(b.current_month::timestamp AT TIME ZONE 'America/Sao_Paulo') AND coalesce(p.status,'')<>'demo' AND coalesce(p.email,'')!~* '(@olaaura[.]com[.]br|e2e)'
 ), units AS MATERIALIZED (
 SELECT l.*,CASE WHEN c.pricing->'voice' ? model_key THEN 'voice' WHEN c.pricing->'image' ? model_key THEN 'image' ELSE 'text' END unit
 FROM logs l CROSS JOIN config c
 ), cost_groups AS MATERIALIZED (
 SELECT p.*,CASE WHEN unit='voice' AND user_id IS NULL THEN 'voice_allocation' WHEN unit<>'text' THEN unit
 WHEN user_id IS NULL THEN 'unattributed' WHEN pid IS NULL THEN 'unresolved_user'
 WHEN function_name NOT IN('aura-agent','aura-tts','conversation-followup','deliver-trial-insight','pattern-analysis','session-extractor','schedule-tag-extractor','analyze-session-coverage','extract-user-themes','generate-monthly-letter','generate-thematic-snapshots','generate-user-portrait','curate-monthly-milestones','weekly-report','monthly-report') THEN 'operations'
 WHEN c.coverage @> p.created_at THEN 'paying' WHEN c.profile_id IS NULL THEN 'never_converted' ELSE 'uncovered' END cost_group
 FROM units p LEFT JOIN coverage_by_profile c ON c.profile_id=p.pid
 ), grouped_cost AS MATERIALIZED (
 SELECT cost_group,model_key,unit,count(*) calls,sum(greatest(coalesce(prompt_tokens,0)-coalesce(cached_tokens,0),0)) noncached,sum(coalesce(prompt_tokens,0)) prompt,sum(coalesce(cached_tokens,0)) cached,sum(coalesce(completion_tokens,0)) completion
 FROM cost_groups GROUP BY cost_group,model_key,unit
 ), classified_cost AS MATERIALIZED (
 SELECT g.*,c.fx,CASE WHEN unit='voice' THEN prompt::numeric/1000000*(c.pricing->'voice'->model_key->>'perMillionCharacters')::numeric
 WHEN unit='image' THEN calls*(c.pricing->'image'->model_key->>'perImage')::numeric
 WHEN c.pricing->'text' ? model_key THEN(noncached::numeric*(c.pricing->'text'->model_key->>'input')::numeric+cached::numeric*(c.pricing->'text'->model_key->>'cachedInput')::numeric+completion::numeric*(c.pricing->'text'->model_key->>'output')::numeric)/1000000 END usd
 FROM grouped_cost g CROSS JOIN config c
 ), costs AS (
 SELECT cost_group,sum(calls) calls,coalesce(sum(calls) FILTER(WHERE usd IS NULL OR fx IS NULL),0) unpriced_calls,sum(usd*fx) brl FROM classified_cost GROUP BY cost_group
 $body$;
 d:=replace(d,old,replacement);
 EXECUTE d;
END $patch$;
ALTER FUNCTION public.admin_forecast_baseline() SET work_mem='32MB';