DO $$ DECLARE n bigint; BEGIN
 PERFORM set_config('request.jwt.claims','{"role":"authenticated","sub":"00000000-0000-0000-0000-000000000000"}',true);
 SET LOCAL ROLE authenticated;
 SELECT count(*) INTO n FROM public.admin_page_metrics_daily;
 IF n<>0 THEN RAISE EXCEPTION 'RLS expôs histórico a não-admin'; END IF;
 BEGIN PERFORM public.admin_page_metrics('2026-09-01','2026-09-30',false); RAISE EXCEPTION 'Consulta exposta a não-admin'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 RESET ROLE;
 SET LOCAL ROLE anon;
 BEGIN SELECT count(*) INTO n FROM public.admin_page_metrics_daily; RAISE EXCEPTION 'Tabela exposta a anon'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 BEGIN PERFORM public.admin_page_metrics('2026-09-01','2026-09-30',false); RAISE EXCEPTION 'Consulta exposta a anon'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 RESET ROLE;
END $$;
COMMENT ON TABLE public.admin_page_metrics_daily IS 'Histórico agregado sem dados pessoais; guarda indefinida. RLS e RPC validados com anon e authenticated sem papel admin, sem criar conta ou dados.';