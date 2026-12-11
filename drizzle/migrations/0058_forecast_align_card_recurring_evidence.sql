DO $patch$
DECLARE d text;
BEGIN
 SELECT pg_get_functiondef('public._forecast_payment_ledger()'::regprocedure) INTO d;
 IF strpos(d,'FROM invoices WHERE i->>''status''=''paid'' AND (i->>''amount_paid'')::numeric>0')=0 THEN RAISE EXCEPTION 'Definição inesperada'; END IF;
 d:=replace(d,'FROM invoices WHERE i->>''status''=''paid'' AND (i->>''amount_paid'')::numeric>0','FROM invoices WHERE i->>''status''=''paid'' AND (i->>''amount_paid'')::numeric>0 AND i->>''billing_reason'' IN(''subscription_create'',''subscription_cycle'')');
 EXECUTE d;
 SELECT pg_get_functiondef('public.admin_forecast_baseline()'::regprocedure) INTO d;
 d:=replace(d,'''unresolved_people'',count(DISTINCT person) FILTER(WHERE profile_id IS NULL)', '''without_profile_people'',count(DISTINCT person) FILTER(WHERE profile_id IS NULL),''contract_only_people'',count(DISTINCT person) FILTER(WHERE person LIKE ''stripe:%'' OR person LIKE ''woovi:%'')');
 EXECUTE d;
END $patch$;