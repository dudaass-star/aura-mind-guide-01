DO $patch$
DECLARE d text;
BEGIN
 SELECT pg_get_functiondef('public._forecast_payment_ledger()'::regprocedure) INTO d;
 IF strpos(d,'ss AS MATERIALIZED (SELECT s FROM snapshot')=0 THEN RAISE EXCEPTION 'Definição inesperada'; END IF;
 d:=replace(d,'ss AS MATERIALIZED (SELECT s FROM snapshot','ss AS MATERIALIZED (SELECT jsonb_build_object(''id'',s->''id'',''customer'',CASE WHEN jsonb_typeof(s->''customer'')=''object'' THEN s->''customer''->''id'' ELSE s->''customer'' END,''created'',s->''created'',''metadata'',s->''metadata'',''items'',jsonb_build_object(''data'',jsonb_build_array(jsonb_build_object(''price'',jsonb_build_object(''recurring'',s->''items''->''data''->0->''price''->''recurring''))))) s FROM snapshot');
 EXECUTE d;
 SELECT pg_get_functiondef('public._forecast_retention_curve(jsonb,timestamptz)'::regprocedure) INTO d;
 d:=replace(d,'AND NOT EXISTS(SELECT 1 FROM payments p WHERE p.person=o.person AND p.kind=''cycle'' AND p.months<>1)','AND coalesce((SELECT p.months FROM payments p WHERE p.person=o.person AND p.kind=''cycle'' ORDER BY p.paid_at,p.reference LIMIT 1),1)=1');
 EXECUTE d;
 SELECT pg_get_functiondef('public.admin_forecast_baseline()'::regprocedure) INTO d;
 d:=replace(d,'), logs AS MATERIALIZED (', '), profile_keys AS MATERIALIZED (SELECT key,min(id::text)::uuid id FROM (SELECT id,id key FROM public.profiles UNION SELECT id,user_id FROM public.profiles WHERE user_id IS NOT NULL) a GROUP BY key HAVING count(DISTINCT id)=1), logs AS MATERIALIZED (');
 d:=replace(d,'LEFT JOIN public.profiles p ON p.user_id=t.user_id OR p.id=t.user_id','LEFT JOIN profile_keys k ON k.key=t.user_id LEFT JOIN public.profiles p ON p.id=k.id');
 EXECUTE d;
END $patch$;