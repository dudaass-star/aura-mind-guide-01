-- Testes de integração PostgreSQL da Previsão. Executados pela ferramenta de migração em 11/12/2026.
-- Não usar a conexão restrita de leitura do sandbox. Nenhum cliente é alterado; a linha de anúncio é revertida.
DO $tests$
DECLARE aid uuid;b jsonb;r jsonb;fixture jsonb;before_rows bigint;
BEGIN
 IF public._forecast_is_return('2026-10-08','2026-09-01') THEN RAISE EXCEPTION '37 dias ainda não são retorno'; END IF;
 IF NOT public._forecast_is_return('2026-10-09','2026-09-01') THEN RAISE EXCEPTION '38 dias devem ser retorno'; END IF;
 IF public._forecast_is_return('2026-10-09',NULL) THEN RAISE EXCEPTION 'Primeiro pagamento não é retorno'; END IF;
 IF public._forecast_human_session('1920x1080',false,'v6','s_valido') THEN RAISE EXCEPTION 'Automação sem interação'; END IF;
 IF NOT public._forecast_human_session('1920x1080',true,'v6','s_valido') THEN RAISE EXCEPTION 'Desktop interativo foi excluído'; END IF;
 IF NOT public._forecast_human_session('393x852',false,'v6','s_valido') THEN RAISE EXCEPTION 'Celular foi excluído'; END IF;
 IF public._forecast_human_session('393x852',true,'degustacao','s_valido') THEN RAISE EXCEPTION 'Campanha grátis incluída'; END IF;
 IF public._forecast_human_session('393x852',true,'v6','s_unavailable') THEN RAISE EXCEPTION 'Sessão inválida incluída'; END IF;
 IF (SELECT public._forecast_human_session('1920x1080',bool_or(step NOT IN('landing_view','ad_landing','landing_exit','warmup','prewarm_hit','prewarm_session')),'v6','s_valido') FROM unnest(ARRAY['landing_view','ad_landing','landing_exit']) step) THEN RAISE EXCEPTION 'Saída virou interação'; END IF;
 fixture:='[{"person":"a","provider":"pix","kind":"entry","reference":"a0","paid_at":"2026-08-01T03:00Z","covered_until":"2026-08-08T03:00Z","value_cents":690,"months":1},{"person":"a","provider":"card","kind":"entry","reference":"a0b","paid_at":"2026-08-02T03:00Z","covered_until":"2026-08-09T03:00Z","value_cents":690,"months":1},{"person":"a","provider":"pix","kind":"cycle","reference":"a1","paid_at":"2026-08-08T03:00Z","covered_until":"2026-09-08T03:00Z","value_cents":2990,"months":1},{"person":"a","provider":"card","kind":"cycle","reference":"a1b","paid_at":"2026-08-10T03:00Z","covered_until":"2026-09-10T03:00Z","value_cents":1990,"months":1},{"person":"a","provider":"card","kind":"cycle","reference":"a2","paid_at":"2026-09-08T03:00Z","covered_until":"2026-10-08T03:00Z","value_cents":1990,"months":1},{"person":"a","provider":"pix","kind":"cycle","reference":"return","paid_at":"2026-11-25T03:00Z","covered_until":"2026-12-25T03:00Z","value_cents":2093,"months":1},{"person":"b","provider":"pix","kind":"entry","reference":"b0","paid_at":"2026-08-05T03:00Z","covered_until":"2026-08-12T03:00Z","value_cents":990,"months":1},{"person":"old","provider":"pix","kind":"cycle","reference":"old1","paid_at":"2026-07-01T03:00Z","covered_until":"2026-08-01T03:00Z","value_cents":2990,"months":1},{"person":"old","provider":"pix","kind":"entry","reference":"old2","paid_at":"2026-08-15T03:00Z","covered_until":"2026-08-22T03:00Z","value_cents":690,"months":1}]';
 r:=public._forecast_retention_curve(fixture,'2026-12-11T03:00Z');
 IF(r->>'cohort_people')::int<>2 THEN RAISE EXCEPTION 'Pessoa/contratos/legado: %',r; END IF;
 IF(r->'transitions'->0->>'numerator')::int<>1 OR(r->'transitions'->0->>'denominator')::int<>2 THEN RAISE EXCEPTION 'Entrada: %',r; END IF;
 IF(r->'transitions'->1->>'numerator')::int<>1 OR(r->'transitions'->1->>'denominator')::int<>1 THEN RAISE EXCEPTION 'Troca de contrato: %',r; END IF;
 IF(r->'transitions'->2->>'numerator')::int<>0 OR(r->>'returned_people')::int<>1 THEN RAISE EXCEPTION 'Retorno contado como renovação: %',r; END IF;
 SELECT user_id INTO aid FROM public.user_roles WHERE role='admin' LIMIT 1;
 IF aid IS NULL THEN RAISE EXCEPTION 'Administrador necessário'; END IF;
 SELECT count(*) INTO before_rows FROM public.admin_forecast_ad_spend;
 EXECUTE 'SET LOCAL ROLE anon';
 BEGIN PERFORM public.admin_forecast_baseline(); RAISE EXCEPTION 'Anon recebeu acesso'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 BEGIN PERFORM 1 FROM public.admin_forecast_ad_spend; RAISE EXCEPTION 'Anon leu gastos'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 EXECUTE 'RESET ROLE';
 PERFORM set_config('request.jwt.claims','{"role":"authenticated","sub":"00000000-0000-0000-0000-000000000000"}',true);
 EXECUTE 'SET LOCAL ROLE authenticated';
 BEGIN PERFORM public.admin_forecast_baseline(); RAISE EXCEPTION 'Usuário comum recebeu acesso'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 IF EXISTS(SELECT 1 FROM public.admin_forecast_ad_spend) THEN RAISE EXCEPTION 'Usuário comum leu gastos'; END IF;
 BEGIN INSERT INTO public.admin_forecast_ad_spend(month) VALUES('2099-01-01'); RAISE EXCEPTION 'Usuário comum gravou gastos'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 EXECUTE 'RESET ROLE';
 PERFORM set_config('request.jwt.claims',jsonb_build_object('role','authenticated','sub',aid)::text,true);
 EXECUTE 'SET LOCAL ROLE authenticated';
 b:=public.admin_forecast_baseline();
 IF b->'renewal' IS NULL OR jsonb_typeof(b->'current_base')<>'array' OR (b->'sources'->'stripe_snapshot'->>'fetched_at') IS NULL THEN RAISE EXCEPTION 'Leitura administrativa incompleta'; END IF;
 BEGIN
 INSERT INTO public.admin_forecast_ad_spend(month,amount_cents,non_sales_cents,observation,updated_at) VALUES('2099-01-01',10000,2000,'Teste revertido','2000-01-01');
 UPDATE public.admin_forecast_ad_spend SET amount_cents=12000 WHERE month='2099-01-01';
 IF NOT EXISTS(SELECT 1 FROM public.admin_forecast_ad_spend WHERE month='2099-01-01' AND amount_cents=12000 AND updated_at>'2000-01-01') THEN RAISE EXCEPTION 'Administrador não editou gasto'; END IF;
 BEGIN UPDATE public.admin_forecast_ad_spend SET non_sales_cents=13000 WHERE month='2099-01-01'; RAISE EXCEPTION 'Parcela maior que total'; EXCEPTION WHEN check_violation THEN NULL; END;
 BEGIN INSERT INTO public.admin_forecast_ad_spend(month) VALUES('2099-02-02'); RAISE EXCEPTION 'Mês não normalizado'; EXCEPTION WHEN check_violation THEN NULL; END;
 DELETE FROM public.admin_forecast_ad_spend WHERE month='2099-01-01';
 RAISE EXCEPTION USING ERRCODE='PT999',MESSAGE='Reverter todas as linhas do teste';
 EXCEPTION WHEN SQLSTATE 'PT999' THEN NULL;
 END;
 EXECUTE 'RESET ROLE';
 IF(SELECT count(*) FROM public.admin_forecast_ad_spend)<>before_rows THEN RAISE EXCEPTION 'Teste deixou gasto fictício'; END IF;
 PERFORM set_config('request.jwt.claims','{"role":"service_role"}',true);
 EXECUTE 'SET LOCAL ROLE service_role';
 b:=public.admin_forecast_baseline();
 IF b->'ticket' IS NULL THEN RAISE EXCEPTION 'Serviço autorizado não consultou'; END IF;
 EXECUTE 'RESET ROLE';
END $tests$;