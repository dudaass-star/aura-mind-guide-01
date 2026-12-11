CREATE TABLE public.admin_forecast_business_assumptions (id boolean PRIMARY KEY DEFAULT true CHECK(id), pix_fee_percent numeric CHECK(pix_fee_percent BETWEEN 0 AND 1), pix_fee_fixed_cents bigint CHECK(pix_fee_fixed_cents>=0), card_fee_percent numeric CHECK(card_fee_percent BETWEEN 0 AND 1), card_fee_fixed_cents bigint CHECK(card_fee_fixed_cents>=0), tax_percent numeric CHECK(tax_percent BETWEEN 0 AND 1), fixed_costs_cents bigint CHECK(fixed_costs_cents>=0), updated_at timestamptz NOT NULL DEFAULT now());
REVOKE ALL ON public.admin_forecast_business_assumptions FROM PUBLIC,anon,authenticated;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.admin_forecast_business_assumptions TO authenticated;
GRANT ALL ON public.admin_forecast_business_assumptions TO service_role;
ALTER TABLE public.admin_forecast_business_assumptions ENABLE ROW LEVEL SECURITY;
CREATE POLICY forecast_business_admin ON public.admin_forecast_business_assumptions FOR ALL TO authenticated USING((SELECT public.has_role((SELECT auth.uid()),'admin'))) WITH CHECK((SELECT public.has_role((SELECT auth.uid()),'admin')));
CREATE TRIGGER forecast_business_updated BEFORE UPDATE ON public.admin_forecast_business_assumptions FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
COMMENT ON TABLE public.admin_forecast_business_assumptions IS 'Premissas agregadas do negócio para Previsão, exclusivas de admin, sem dados pessoais; guarda indefinida fora da limpeza pessoal.';
DO $tests$ DECLARE aid uuid; BEGIN
SELECT user_id INTO aid FROM public.user_roles WHERE role='admin' LIMIT 1;
EXECUTE 'SET LOCAL ROLE anon'; BEGIN PERFORM 1 FROM public.admin_forecast_business_assumptions; RAISE EXCEPTION 'Anon leu premissas'; EXCEPTION WHEN insufficient_privilege THEN NULL; END; EXECUTE 'RESET ROLE';
PERFORM set_config('request.jwt.claims','{"role":"authenticated","sub":"00000000-0000-0000-0000-000000000000"}',true); EXECUTE 'SET LOCAL ROLE authenticated';
IF EXISTS(SELECT 1 FROM public.admin_forecast_business_assumptions) THEN RAISE EXCEPTION 'Usuário comum leu premissas'; END IF;
BEGIN INSERT INTO public.admin_forecast_business_assumptions(id) VALUES(true); RAISE EXCEPTION 'Usuário comum gravou'; EXCEPTION WHEN insufficient_privilege THEN NULL; END; EXECUTE 'RESET ROLE';
PERFORM set_config('request.jwt.claims',jsonb_build_object('role','authenticated','sub',aid)::text,true); EXECUTE 'SET LOCAL ROLE authenticated';
BEGIN INSERT INTO public.admin_forecast_business_assumptions(id,tax_percent,fixed_costs_cents) VALUES(true,0.06,10000); UPDATE public.admin_forecast_business_assumptions SET fixed_costs_cents=20000 WHERE id=true; IF NOT EXISTS(SELECT 1 FROM public.admin_forecast_business_assumptions WHERE id=true AND fixed_costs_cents=20000) THEN RAISE EXCEPTION 'Admin não editou'; END IF; RAISE EXCEPTION USING ERRCODE='PT999',MESSAGE='Reverter fixture'; EXCEPTION WHEN SQLSTATE 'PT999' THEN NULL; END; EXECUTE 'RESET ROLE';
END $tests$;