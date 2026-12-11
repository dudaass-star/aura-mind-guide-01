DO $patch$ DECLARE d text;BEGIN
SELECT pg_get_functiondef('public.admin_forecast_baseline()'::regprocedure) INTO d;
IF strpos(d,'latest_woovi_status AS MATERIALIZED')=0 THEN RAISE EXCEPTION 'Classificação anterior ausente';END IF;
d:=replace(d,'latest_woovi_status AS MATERIALIZED','overview_due_coverage AS MATERIALIZED (SELECT s.pid,max(q.due_date+make_interval(months=>CASE s.billing_period WHEN ''yearly'' THEN 12 WHEN ''quarterly'' THEN 3 WHEN ''semestral'' THEN 6 ELSE 1 END)) paid_until FROM authorization_woovi s JOIN public.woovi_charges q USING(subscription_id) WHERE s.status IN(''ATIVA'',''APROVADA'') AND s.pix_status=''APPROVED'' AND s.replaced_by_subscription_id IS NULL AND q.paid_at IS NOT NULL AND q.status=''COMPLETED'' AND NOT(s.is_trial AND (q.kind=''entry'' OR q.cycle_index=0 OR q.value_cents=s.trial_value_cents)) GROUP BY s.pid), latest_woovi_status AS MATERIALIZED');
d:=replace(d,'(p.pid IS NOT NULL) paid_after_due','(p.pid IS NOT NULL) paid_after_due,(o.paid_until <= date_trunc(''day'',now() AT TIME ZONE ''America/Sao_Paulo'')) overview_due_ended');
d:=replace(d,'WHERE c.profile_id IS NOT NULL),','LEFT JOIN overview_due_coverage o ON o.pid=c.profile_id WHERE c.profile_id IS NOT NULL),');
d:=replace(d,'''multiple_live_contracts'',count(*) FILTER','''due_coverage_ended'',count(*) FILTER(WHERE authorization_class=''normal'' AND provider=''pix'' AND overview_due_ended),''multiple_live_contracts'',count(*) FILTER');
EXECUTE d;
END $patch$;