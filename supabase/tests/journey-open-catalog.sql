DO $test$
DECLARE reader uuid:=gen_random_uuid(); other_reader uuid:=gen_random_uuid(); a record; b record; ep record; result jsonb; available integer;
BEGIN
 BEGIN
  SELECT e.* INTO a FROM public.journey_episodes e JOIN public.content_journeys j ON j.id=e.journey_id WHERE j.is_active ORDER BY j.id,e.episode_number DESC LIMIT 1;
  SELECT e.* INTO b FROM public.journey_episodes e JOIN public.content_journeys j ON j.id=e.journey_id WHERE j.is_active AND j.id<>a.journey_id ORDER BY j.id,e.episode_number DESC LIMIT 1;
  IF a.id IS NULL OR b.id IS NULL THEN RAISE EXCEPTION 'Precisa de duas jornadas'; END IF;
  INSERT INTO public.profiles(user_id,status,name) VALUES(reader,'demo','Teste isolado catálogo livre'),(other_reader,'expired','Teste sem acesso');
  result:=public.manage_portal_journey_internal(reader,'open',NULL,a.id);
  IF result->>'status'<>'in_progress' THEN RAISE EXCEPTION 'Sem seleção não abriu'; END IF;
  PERFORM public.manage_portal_journey_internal(reader,'reflect',NULL,a.id,NULL,'Reflexão preservada');
  PERFORM public.manage_portal_journey_internal(reader,'progress',NULL,a.id,75);
  result:=public.manage_portal_journey_internal(reader,'complete',NULL,a.id);
  IF result->>'status'<>'completed' THEN RAISE EXCEPTION 'Último episódio concluiu temporada'; END IF;
  PERFORM public.manage_portal_journey_internal(reader,'open',NULL,b.id);
  IF NOT EXISTS(SELECT 1 FROM public.profiles WHERE user_id=reader AND current_journey_id=b.journey_id) THEN RAISE EXCEPTION 'Continuar não seguiu última leitura'; END IF;
  PERFORM public.manage_portal_journey_internal(reader,'open',NULL,a.id);
  IF NOT EXISTS(SELECT 1 FROM public.journey_episode_progress WHERE user_id=reader AND episode_id=a.id AND status='completed' AND progress_percent=100 AND reflection_text='Reflexão preservada') THEN RAISE EXCEPTION 'Alternância apagou progresso/reflexão'; END IF;
  PERFORM public.manage_portal_journey_internal(reader,'open',NULL,b.id);
  FOR ep IN SELECT * FROM public.journey_episodes WHERE journey_id=a.journey_id LOOP result:=public.manage_portal_journey_internal(reader,'complete',NULL,ep.id); END LOOP;
  IF NOT EXISTS(SELECT 1 FROM public.profiles WHERE user_id=reader AND current_journey_id=b.journey_id AND journeys_completed=1) THEN RAISE EXCEPTION 'Conclusão cruzada perdeu continuidade'; END IF;
  PERFORM public.manage_portal_journey_internal(reader,'open',NULL,a.id);
  PERFORM public.manage_portal_journey_internal(reader,'complete',NULL,a.id);
  IF (SELECT journeys_completed FROM public.profiles WHERE user_id=reader)<>1 THEN RAISE EXCEPTION 'Releitura duplicou conclusão'; END IF;
  IF EXISTS(SELECT 1 FROM public.journey_episode_progress WHERE user_id=other_reader) THEN RAISE EXCEPTION 'Progresso vazou'; END IF;
  BEGIN PERFORM public.manage_portal_journey_internal(other_reader,'open',NULL,b.id); RAISE EXCEPTION 'Usuário sem acesso abriu'; EXCEPTION WHEN OTHERS THEN IF SQLERRM<>'access_not_available' THEN RAISE; END IF; END;
  RAISE EXCEPTION USING ERRCODE='ZX001', MESSAGE='Desfazer teste isolado';
 EXCEPTION WHEN SQLSTATE 'ZX001' THEN RAISE NOTICE 'PASS: catálogo livre, última leitura, alternância, reflexões, conclusão integral cruzada, idempotência e acesso'; END;
END;
$test$;
