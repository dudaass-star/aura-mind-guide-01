DO $patch$
DECLARE definition text;
BEGIN
 SELECT pg_get_functiondef('public.admin_forecast_baseline()'::regprocedure) INTO definition;
 IF strpos(definition,'bool_or(step=''page_view'') checkout')=0 THEN RAISE EXCEPTION 'Definição inesperada'; END IF;
 definition:=replace(definition,'bool_or(step=''page_view'') checkout','bool_or(step=''return_view'') returned, bool_or(step=''page_view'') checkout');
 definition:=replace(definition,'EXISTS(SELECT 1 FROM events e WHERE e.anon_session_id=h.sid AND e.month=h.month AND step=''return_view'')','returned');
 definition:=replace(definition,'), classified_cost AS MATERIALIZED (', '), coverage_by_profile AS MATERIALIZED (SELECT profile_id,range_agg(tstzrange(paid_at,covered_until,''[)'')) coverage FROM ledger WHERE kind=''cycle'' AND profile_id IS NOT NULL GROUP BY profile_id), classified_cost AS MATERIALIZED (');
 definition:=replace(definition,'SELECT *,CASE WHEN unit=''voice'' AND user_id IS NULL','SELECT p.*,CASE WHEN unit=''voice'' AND user_id IS NULL');
 definition:=replace(definition,'EXISTS(SELECT 1 FROM ledger l WHERE l.profile_id=p.pid AND l.kind=''cycle'' AND l.paid_at<=p.created_at AND l.covered_until>p.created_at)','(c.coverage @> p.created_at)');
 definition:=replace(definition,'NOT EXISTS(SELECT 1 FROM ledger l WHERE l.profile_id=p.pid AND l.kind=''cycle'')','c.profile_id IS NULL');
 definition:=replace(definition,'END cost_group FROM priced p','END cost_group FROM priced p LEFT JOIN coverage_by_profile c ON c.profile_id=p.pid');
 EXECUTE definition;
END $patch$;
ALTER FUNCTION public.admin_forecast_baseline() SET jit=off;