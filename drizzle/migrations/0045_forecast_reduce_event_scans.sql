DO $patch$
DECLARE d text;
BEGIN
 SELECT pg_get_functiondef('public.admin_forecast_baseline()'::regprocedure) INTO d;
 IF strpos(d,'SELECT e.*,date_trunc')=0 THEN RAISE EXCEPTION 'Definição inesperada'; END IF;
 d:=replace(d,'SELECT e.*,date_trunc','SELECT e.id,e.anon_session_id,e.step,e.payment_method,e.created_at,jsonb_build_object(''search'',e.meta->''search'',''has_fbclid'',e.meta->''has_fbclid'',''has_gclid'',e.meta->''has_gclid'',''utm_medium'',e.meta->''utm_medium'',''lp'',e.meta->''lp'',''viewport'',e.meta->''viewport'',''authorizationId'',e.meta->''authorizationId'',''charge_id'',e.meta->''charge_id'',''invoice'',e.meta->''invoice'') meta,date_trunc');
 d:=replace(d,'), linked_pix AS MATERIALIZED (', '), purchase_refs AS MATERIALIZED (SELECT anon_session_id sid,''woovi:''||(meta->>''charge_id'') reference FROM events WHERE step=''purchase_confirmed'' AND nullif(meta->>''charge_id'','''') IS NOT NULL), card_refs AS MATERIALIZED (SELECT anon_session_id sid,''stripe:''||(meta->>''invoice'') reference FROM events WHERE step=''purchase_confirmed'' AND payment_method=''card''), linked_pix AS MATERIALIZED (');
 d:=replace(d,'SELECT DISTINCT e.anon_session_id,l.person FROM events e JOIN entries l ON l.reference=''woovi:''||(e.meta->>''charge_id'') WHERE e.step=''purchase_confirmed''','SELECT DISTINCT e.sid,l.person FROM purchase_refs e JOIN entries l USING(reference)');
 d:=replace(d,'SELECT DISTINCT e.anon_session_id sid,l.person FROM events e JOIN entries l ON l.reference=''stripe:''||(e.meta->>''invoice'') WHERE e.step=''purchase_confirmed'' AND e.payment_method=''card''','SELECT DISTINCT e.sid,l.person FROM card_refs e JOIN entries l USING(reference)');
 d:=replace(d,'EXISTS(SELECT 1 FROM linked_pix p WHERE p.sid=h.sid)','p.sid IS NOT NULL');
 d:=replace(d,'EXISTS(SELECT 1 FROM linked_card p WHERE p.sid=h.sid)','c.sid IS NOT NULL');
 d:=replace(d,'FROM human h GROUP BY h.month','FROM human h LEFT JOIN (SELECT DISTINCT sid FROM linked_pix) p USING(sid) LEFT JOIN (SELECT DISTINCT sid FROM linked_card) c USING(sid) GROUP BY h.month');
 EXECUTE d;
END $patch$;