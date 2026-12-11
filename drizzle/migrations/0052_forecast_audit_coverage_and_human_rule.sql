CREATE FUNCTION public._forecast_human_session(_viewport text,_interaction boolean,_lp text,_sid text) RETURNS boolean LANGUAGE sql IMMUTABLE AS $$
 SELECT nullif(_sid,'') IS NOT NULL AND _sid<>'s_unavailable' AND _sid!~* '(test|e2e)' AND NOT(coalesce(_viewport,'')='1920x1080' AND NOT coalesce(_interaction,false)) AND coalesce(_lp,'')!~* '(degust|teste-gratis|movement|movimento|demo|taster)' $$;
REVOKE ALL ON FUNCTION public._forecast_human_session(text,boolean,text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public._forecast_human_session(text,boolean,text,text) TO service_role;
DO $patch$
DECLARE d text;
BEGIN
 SELECT pg_get_functiondef('public.admin_forecast_baseline()'::regprocedure) INTO d;
 d:=replace(d,'WHERE NOT(coalesce(a.meta->>''viewport'','''')=''1920x1080'' AND NOT f.interaction)
 AND coalesce(a.meta->>''lp'','''') !~* ''(degust|teste-gratis|movement|movimento|demo|taster)''','WHERE public._forecast_human_session(a.meta->>''viewport'',f.interaction,a.meta->>''lp'',f.sid)');
 d:=replace(d,'), events AS MATERIALIZED (', '), raw_first_entries AS MATERIALIZED (SELECT DISTINCT ON(provider,person) * FROM ledger WHERE kind=''entry'' AND value_cents IN(690,990,1990) ORDER BY provider,person,paid_at,reference), raw_cohorts AS MATERIALIZED (SELECT * FROM raw_first_entries WHERE paid_at>=((date_trunc(''month'',now() AT TIME ZONE ''America/Sao_Paulo'')-interval ''4 months'') AT TIME ZONE ''America/Sao_Paulo'') AND paid_at<((date_trunc(''month'',now() AT TIME ZONE ''America/Sao_Paulo'')-interval ''1 month'') AT TIME ZONE ''America/Sao_Paulo'')), events AS MATERIALIZED (');
 d:=replace(d,'''periods'',(SELECT', $fields$
 'identity_resolution',(SELECT jsonb_build_object('payments',count(*),'people',count(DISTINCT person),'unresolved_people',count(DISTINCT person) FILTER(WHERE profile_id IS NULL)) FROM ledger),
 'cohort_audit',jsonb_build_object('raw_by_provider',(SELECT jsonb_agg(to_jsonb(a)) FROM (SELECT c.provider,count(*) known_entry_people,count(*) FILTER(WHERE EXISTS(SELECT 1 FROM ledger l WHERE l.person=c.person AND l.provider=c.provider AND l.paid_at<c.paid_at)) prior_payment_people FROM raw_cohorts c GROUP BY c.provider) a),'both_providers',(SELECT count(*) FROM(SELECT person FROM raw_cohorts GROUP BY person HAVING count(DISTINCT provider)=2) a)),
 'current_profile_status',(SELECT jsonb_agg(to_jsonb(a)) FROM(SELECT coalesce(p.status,'unresolved') status,count(*) people FROM current_people c LEFT JOIN public.profiles p ON p.id=c.profile_id GROUP BY p.status) a),
 'admin_daily_reference',(SELECT to_jsonb(a) FROM public.admin_metrics_daily a ORDER BY day DESC LIMIT 1),
 'periods',(SELECT
 $fields$);
 d:=replace(d,'''pix_checkout_entry'',sum(pix_paid)', '''checkout_entry_certified'',NULL,''checkout_entry_lower_bound'',sum(pix_paid)::numeric/nullif(sum(checkouts),0),''pix_checkout_entry'',sum(pix_paid)');
 EXECUTE d;
END $patch$;