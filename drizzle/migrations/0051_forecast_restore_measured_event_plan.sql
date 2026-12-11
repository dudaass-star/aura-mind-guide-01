DO $patch$
DECLARE d text;old text;
BEGIN
 SELECT pg_get_functiondef('public.admin_forecast_baseline()'::regprocedure) INTO d;
 old:='SELECT e.id'||split_part(split_part(d,'SELECT e.id',2),',date_trunc',1);
 d:=replace(d,old,'SELECT_FORECAST_EVENTS');
 d:=replace(d,'coalesce(has_fbclid,','coalesce(meta->>''has_fbclid'',');
 d:=replace(d,'coalesce(has_gclid,','coalesce(meta->>''has_gclid'',');
 d:=replace(d,'coalesce(utm_medium,','coalesce(meta->>''utm_medium'',');
 d:=replace(d,'coalesce(search,','coalesce(meta->>''search'',');
 d:=replace(d,'a.viewport','a.meta->>''viewport''');
 d:=replace(d,'a.lp','a.meta->>''lp''');
 d:=replace(d,'e."authorizationId"','e.meta->>''authorizationId''');
 d:=replace(d,'(charge_id)','(meta->>''charge_id'')');
 d:=replace(d,'nullif(charge_id,','nullif(meta->>''charge_id'',');
 d:=replace(d,'(invoice)','(meta->>''invoice'')');
 d:=replace(d,'month,anon_session_id sid,viewport,lp FROM events','month,anon_session_id sid,meta FROM events');
 d:=replace(d,'SELECT_FORECAST_EVENTS','SELECT e.id,e.anon_session_id,e.step,e.payment_method,e.created_at,jsonb_build_object(''search'',e.meta->''search'',''has_fbclid'',e.meta->''has_fbclid'',''has_gclid'',e.meta->''has_gclid'',''utm_medium'',e.meta->''utm_medium'',''lp'',e.meta->''lp'',''viewport'',e.meta->''viewport'',''authorizationId'',e.meta->''authorizationId'',''charge_id'',e.meta->''charge_id'',''invoice'',e.meta->''invoice'') meta');
 EXECUTE d;
END $patch$;
ALTER FUNCTION public.admin_forecast_baseline() RESET enable_nestloop;
ALTER FUNCTION public._forecast_payment_ledger() RESET enable_nestloop;
ALTER FUNCTION public._forecast_retention_curve(jsonb,timestamptz) RESET enable_nestloop;