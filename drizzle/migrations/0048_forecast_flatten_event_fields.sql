DO $patch$
DECLARE d text;old text;k text;
BEGIN
 SELECT pg_get_functiondef('public.admin_forecast_baseline()'::regprocedure) INTO d;
 old:='SELECT e.id'||split_part(split_part(d,'SELECT e.id',2),',date_trunc',1);
 IF old='' THEN RAISE EXCEPTION 'Definição inesperada'; END IF;
 d:=replace(d,old,'SELECT_FORECAST_EVENTS');
 FOREACH k IN ARRAY ARRAY['search','has_fbclid','has_gclid','utm_medium','lp','viewport','authorizationId','charge_id','invoice'] LOOP
 d:=replace(d,'meta->>'''||k||'''',quote_ident(k));
 END LOOP;
 d:=replace(d,'month,anon_session_id sid,meta FROM events','month,anon_session_id sid,viewport,lp FROM events');
 d:=replace(d,'SELECT_FORECAST_EVENTS','SELECT e.id,e.anon_session_id,e.step,e.payment_method,e.created_at,e.meta->>''search'' search,e.meta->>''has_fbclid'' has_fbclid,e.meta->>''has_gclid'' has_gclid,e.meta->>''utm_medium'' utm_medium,e.meta->>''lp'' lp,e.meta->>''viewport'' viewport,e.meta->>''authorizationId'' AS "authorizationId",e.meta->>''charge_id'' charge_id,e.meta->>''invoice'' invoice');
 EXECUTE d;
END $patch$;