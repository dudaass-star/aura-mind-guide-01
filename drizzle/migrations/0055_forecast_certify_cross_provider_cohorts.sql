DO $patch$
DECLARE d text;
BEGIN
 SELECT pg_get_functiondef('public.admin_forecast_baseline()'::regprocedure) INTO d;
 d:=replace(d,'count(*) known_entry_people,count(*) FILTER','count(*) known_entry_people,count(*) FILTER(WHERE EXISTS(SELECT 1 FROM origins o WHERE o.person=c.person AND o.reference<>c.reference)) earlier_acquisition_people,count(*) FILTER');
 d:=replace(d,'''both_providers'',(SELECT count(*) FROM(SELECT person FROM raw_cohorts GROUP BY person HAVING count(DISTINCT provider)=2) a)', '''both_providers_in_paid_history'',(SELECT count(*) FROM(SELECT r.person FROM (SELECT DISTINCT person FROM raw_cohorts) r JOIN ledger l USING(person) GROUP BY r.person HAVING count(DISTINCT l.provider)=2) a),''both_entry_providers'',(SELECT count(*) FROM(SELECT person FROM raw_cohorts GROUP BY person HAVING count(DISTINCT provider)=2) a)');
 EXECUTE d;
END $patch$;