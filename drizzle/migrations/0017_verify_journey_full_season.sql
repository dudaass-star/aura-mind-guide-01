COMMENT ON FUNCTION public.manage_portal_journey_internal(uuid,text,text,uuid,integer,text,text) IS 'Temporada completa da jornada escolhida; conclusão exige todos os episódios, preservando acesso autenticado e progresso.';
DO $test$
DECLARE
 reader uuid := gen_random_uuid(); journey text; episode record; result jsonb; total integer; available integer;
BEGIN
 BEGIN
  SELECT j.id INTO journey FROM public.content_journeys j WHERE j.is_active AND EXISTS (SELECT 1 FROM public.journey_episodes e WHERE e.journey_id=j.id) ORDER BY j.id LIMIT 1;
  IF journey IS NULL THEN RAISE EXCEPTION 'Catálogo vazio'; END IF;
  INSERT INTO public.profiles (user_id,status,name) VALUES (reader,'demo','Teste transacional de jornada');
  result := public.manage_portal_journey_internal(reader,'start',journey);
  SELECT count(*) INTO total FROM public.journey_episodes WHERE journey_id=journey;
  SELECT count(*) INTO available FROM public.journey_episode_progress WHERE user_id=reader AND journey_id=journey;
  IF total <> available THEN RAISE EXCEPTION 'Não liberou a temporada completa'; END IF;
  SELECT * INTO episode FROM public.journey_episodes WHERE journey_id=journey ORDER BY episode_number DESC LIMIT 1;
  result := public.manage_portal_journey_internal(reader,'open',NULL,episode.id);
  IF result->>'status' <> 'in_progress' THEN RAISE EXCEPTION 'Último episódio não abriu'; END IF;
  result := public.manage_portal_journey_internal(reader,'complete',NULL,episode.id);
  IF total>1 AND result->>'status' <> 'completed' THEN RAISE EXCEPTION 'Último episódio concluiu a jornada prematuramente'; END IF;
  IF total>1 AND NOT EXISTS (SELECT 1 FROM public.profiles WHERE user_id=reader AND current_journey_id=journey) THEN RAISE EXCEPTION 'Perdeu jornada após conclusão fora de ordem'; END IF;
  FOR episode IN SELECT e.* FROM public.journey_episodes e JOIN public.journey_episode_progress p ON p.episode_id=e.id AND p.user_id=reader WHERE e.journey_id=journey AND p.status<>'completed' ORDER BY e.episode_number DESC LOOP
   result := public.manage_portal_journey_internal(reader,'complete',NULL,episode.id);
  END LOOP;
  IF result->>'status' <> 'journey_completed' THEN RAISE EXCEPTION 'Todos concluídos não encerraram jornada'; END IF;
  IF EXISTS (SELECT 1 FROM public.profiles WHERE user_id=reader AND current_journey_id IS NOT NULL) THEN RAISE EXCEPTION 'Jornada completa continuou ativa'; END IF;
  result := public.manage_portal_journey_internal(reader,'complete',NULL,episode.id);
  IF (SELECT journeys_completed FROM public.profiles WHERE user_id=reader) <> 1 THEN RAISE EXCEPTION 'Contagem duplicada'; END IF;
  IF public.release_next_journey_episode(reader)->>'released' <> 'false' THEN RAISE EXCEPTION 'Liberação periódica continuou'; END IF;
  RAISE EXCEPTION USING ERRCODE='ZX001', MESSAGE='Regressão passou; desfazer leitor isolado';
 EXCEPTION WHEN SQLSTATE 'ZX001' THEN
  RAISE NOTICE 'PASS: temporada completa, abertura fora de ordem, conclusão integral e idempotência';
 END;
END;
$test$;