DO $patch$
DECLARE d text;
BEGIN
 SELECT pg_get_functiondef('public._forecast_payment_ledger()'::regprocedure) INTO d;
 d:=replace(d,'identity_raw AS MATERIALIZED (','stripe_emails AS MATERIALIZED (SELECT customer,min(email) email FROM (SELECT i->>''customer'' customer,lower(trim(i->>''customer_email'')) email FROM invoices UNION SELECT s->>''customer'',lower(trim(s->''metadata''->>''email'')) FROM ss) a WHERE nullif(email,'''') IS NOT NULL GROUP BY customer HAVING count(DISTINCT email)=1 AND (SELECT count(*) FROM profiles_map p WHERE p.email=min(a.email))<=1), identity_raw AS MATERIALIZED (');
 d:=replace(d,'coalesce(si.id::text,''stripe:''||(w->>''customer''))','coalesce(si.id::text,''email:''||se.email,''stripe:''||(w->>''customer''))');
 d:=replace(d,'coalesce(si.id::text,''stripe:''||(c.i->>''customer''))','coalesce(si.id::text,''email:''||se.email,''stripe:''||(c.i->>''customer''))');
 d:=replace(d,'LEFT JOIN si ON si.customer=w->>''customer'' WHERE','LEFT JOIN si ON si.customer=w->>''customer'' LEFT JOIN stripe_emails se ON se.customer=w->>''customer'' WHERE');
 d:=replace(d,'LEFT JOIN si ON si.customer=c.i->>''customer'' LEFT JOIN ss','LEFT JOIN si ON si.customer=c.i->>''customer'' LEFT JOIN stripe_emails se ON se.customer=c.i->>''customer'' LEFT JOIN ss');
 EXECUTE d;
END $patch$;