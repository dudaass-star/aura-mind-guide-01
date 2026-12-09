ALTER FUNCTION public.admin_billing_retention_conversion(timestamptz,timestamptz) SET search_path TO public,pg_temp;
ALTER FUNCTION public.admin_checkout_recovery_summary(integer) SET search_path TO public,pg_temp;
COMMENT ON FUNCTION public.admin_billing_retention_conversion(timestamptz,timestamptz) IS 'Admin-only: first contact within BRT period; real local payment within 30 days; rate uses mature cohorts only; historical coverage may be partial.';
COMMENT ON FUNCTION public.admin_checkout_recovery_summary(integer) IS 'Admin-only historical recovery totals; original sent/skipped/failed and attribution rules; bounded list, unlimited aggregate.';
DO $$
DECLARE test_uid uuid := '00000000-0000-4000-8000-000000000006';
BEGIN
IF public.has_role(test_uid,'admin') THEN RAISE EXCEPTION 'Identidade de teste possui papel administrador'; END IF;
PERFORM set_config('request.jwt.claim.sub',test_uid::text,true);
BEGIN
 PERFORM public.admin_billing_retention_conversion('2026-09-11T03:00Z','2026-12-10T03:00Z');
 RAISE EXCEPTION 'Falha: conversão aceitou não-admin';
EXCEPTION WHEN insufficient_privilege THEN IF SQLERRM<>'Forbidden' THEN RAISE; END IF;
END;
BEGIN
 PERFORM public.admin_checkout_recovery_summary(100);
 RAISE EXCEPTION 'Falha: recuperação aceitou não-admin';
EXCEPTION WHEN insufficient_privilege THEN IF SQLERRM<>'Forbidden' THEN RAISE; END IF;
END;
END $$;