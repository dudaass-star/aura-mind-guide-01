DO $migration$
DECLARE definition text;
BEGIN
 SELECT pg_get_functiondef('public.manage_portal_journey_internal(uuid,text,text,uuid,integer,text,text)'::regprocedure) INTO definition;
 IF position('IF v_episode.episode_number >= v_total THEN' in definition)=0 OR position('VALUES (_user_id, _journey_id, v_episode.id, 1, ''released'', 0, now());' in definition)=0 THEN RAISE EXCEPTION 'Definição da jornada mudou; revisar antes de migrar'; END IF;
 definition := replace(definition,
 'SELECT COALESCE(max(episode_number), 0) INTO v_current_episode FROM public.journey_episode_progress WHERE user_id = _user_id AND journey_id = _journey_id;',
 'INSERT INTO public.journey_episode_progress (user_id,journey_id,episode_id,episode_number,status,progress_percent,released_at) SELECT _user_id,journey_id,id,episode_number,''released'',0,now() FROM public.journey_episodes WHERE journey_id=_journey_id ON CONFLICT (user_id,episode_id) DO NOTHING;
 SELECT COALESCE(max(episode_number), 0) INTO v_current_episode FROM public.journey_episodes WHERE journey_id = _journey_id;');
 definition := replace(definition,
 'SELECT * INTO v_episode FROM public.journey_episodes WHERE journey_id = _journey_id AND episode_number = 1;
    v_current_episode := 0;
    IF FOUND THEN
      INSERT INTO public.journey_episode_progress (user_id, journey_id, episode_id, episode_number, status, progress_percent, released_at)
      VALUES (_user_id, _journey_id, v_episode.id, 1, ''released'', 0, now());
      v_current_episode := 1;
    END IF;',
 'INSERT INTO public.journey_episode_progress (user_id,journey_id,episode_id,episode_number,status,progress_percent,released_at) SELECT _user_id,journey_id,id,episode_number,''released'',0,now() FROM public.journey_episodes WHERE journey_id=_journey_id;
    SELECT COALESCE(max(episode_number),0) INTO v_current_episode FROM public.journey_episodes WHERE journey_id=_journey_id;');
 definition := replace(definition,
 'IF NOT FOUND OR v_progress.journey_id <> v_episode.journey_id THEN RAISE EXCEPTION ''episode_not_released''; END IF;',
 'IF NOT FOUND THEN
      IF v_profile.current_journey_id IS DISTINCT FROM v_episode.journey_id THEN RAISE EXCEPTION ''episode_not_released''; END IF;
      INSERT INTO public.journey_episode_progress (user_id,journey_id,episode_id,episode_number,status,progress_percent,released_at) VALUES (_user_id,v_episode.journey_id,v_episode.id,v_episode.episode_number,''released'',0,now()) RETURNING * INTO v_progress;
    END IF;
    IF v_progress.journey_id <> v_episode.journey_id THEN RAISE EXCEPTION ''episode_not_released''; END IF;');
 definition := replace(definition,
 'SELECT total_episodes INTO v_total FROM public.content_journeys WHERE id = v_episode.journey_id;
    IF v_episode.episode_number >= v_total THEN',
 'SELECT count(*) INTO v_total FROM public.journey_episodes WHERE journey_id = v_episode.journey_id;
    IF v_profile.current_journey_id = v_episode.journey_id AND v_total > 0 AND NOT EXISTS (SELECT 1 FROM public.journey_episodes e WHERE e.journey_id=v_episode.journey_id AND NOT EXISTS (SELECT 1 FROM public.journey_episode_progress p WHERE p.user_id=_user_id AND p.episode_id=e.id AND p.status=''completed'')) THEN');
 definition := replace(definition,'episode_reached = v_episode.episode_number, confirmation_source','episode_reached = v_total, confirmation_source');
 definition := replace(definition,'BEGIN
  IF NOT public.has_portal_entitlement', 'BEGIN
  IF _action IS NULL OR _action NOT IN (''start'',''switch'',''pause'',''resume'',''open'',''progress'',''reflect'',''discuss'',''complete'') THEN RAISE EXCEPTION ''invalid_action''; END IF;
  IF NOT public.has_portal_entitlement');
 IF position('v_current_episode := 1;' in definition)>0 OR position('IF v_episode.episode_number >= v_total THEN' in definition)>0 OR position('IF NOT FOUND OR v_progress.journey_id' in definition)>0 THEN RAISE EXCEPTION 'Substituição incompleta da regra de jornada'; END IF;
 EXECUTE definition;
END;
$migration$;
REVOKE ALL ON FUNCTION public.manage_portal_journey_internal(uuid,text,text,uuid,integer,text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.manage_portal_journey_internal(uuid,text,text,uuid,integer,text,text) TO service_role;
CREATE OR REPLACE FUNCTION public.release_next_journey_episode(_user_id uuid)
RETURNS jsonb LANGUAGE sql SECURITY DEFINER SET search_path TO 'public' AS $function$
 SELECT jsonb_build_object('released',false,'reason','full_season_available');
$function$;
REVOKE ALL ON FUNCTION public.release_next_journey_episode(uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.release_next_journey_episode(uuid) TO service_role;
COMMENT ON FUNCTION public.release_next_journey_episode(uuid) IS 'DEPRECATED: episódios disponíveis integralmente ao escolher a jornada; não gera liberações nem notificações.';