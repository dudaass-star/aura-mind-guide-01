DO $patch$
DECLARE d text;
BEGIN
 SELECT pg_get_functiondef('public.admin_forecast_baseline()'::regprocedure) INTO d;
 IF strpos(d,'raw_first_entries AS')>0 THEN RAISE EXCEPTION 'Auditoria já conectada'; END IF;
 d:=replace(d,'events AS MATERIALIZED (','raw_first_entries AS MATERIALIZED (SELECT DISTINCT ON(provider,person) * FROM ledger WHERE kind=''entry'' AND value_cents IN(690,990,1990) ORDER BY provider,person,paid_at,reference), raw_cohorts AS MATERIALIZED (SELECT * FROM raw_first_entries WHERE paid_at>=((date_trunc(''month'',now() AT TIME ZONE ''America/Sao_Paulo'')-interval ''4 months'') AT TIME ZONE ''America/Sao_Paulo'') AND paid_at<((date_trunc(''month'',now() AT TIME ZONE ''America/Sao_Paulo'')-interval ''1 month'') AT TIME ZONE ''America/Sao_Paulo'')), events AS MATERIALIZED (');
 EXECUTE d;
END $patch$;