CREATE OR REPLACE FUNCTION public.manage_portal_journey_internal(_user_id uuid, _action text, _journey_id text DEFAULT NULL, _episode_id uuid DEFAULT NULL, _progress_percent integer DEFAULT NULL, _reflection_text text DEFAULT NULL, _goal text DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path TO public AS $function$
DECLARE
 v_profile public.profiles%ROWTYPE;
 v_episode public.journey_episodes%ROWTYPE;
 v_progress public.journey_episode_progress%ROWTYPE;
 v_journey text;
 v_total integer;
BEGIN
 IF _action IS NULL OR _action NOT IN ('start','switch','pause','resume','open','progress','reflect','discuss','complete') THEN RAISE EXCEPTION 'invalid_action'; END IF;
 IF NOT public.has_portal_entitlement(_user_id) THEN RAISE EXCEPTION 'access_not_available'; END IF;
 SELECT * INTO v_profile FROM public.profiles WHERE user_id=_user_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'profile_not_found'; END IF;
 IF _action IN ('pause','resume') THEN
  IF v_profile.current_journey_id IS NULL THEN RAISE EXCEPTION 'journey_not_available'; END IF;
  UPDATE public.profiles SET journey_paused=(_action='pause') WHERE user_id=_user_id;
  RETURN jsonb_build_object('status',CASE WHEN _action='pause' THEN 'paused' ELSE 'active' END);
 END IF;
 IF _action IN ('start','switch') THEN v_journey:=_journey_id;
 ELSE
  SELECT * INTO v_episode FROM public.journey_episodes WHERE id=_episode_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'episode_not_available'; END IF;
  v_journey:=v_episode.journey_id;
 END IF;
 IF v_journey IS NULL OR NOT EXISTS (SELECT 1 FROM public.content_journeys WHERE id=v_journey AND is_active) THEN RAISE EXCEPTION 'journey_not_available'; END IF;
 -- Alternar temas nunca apaga leituras ou reflexões.
 INSERT INTO public.journey_episode_progress (user_id,journey_id,episode_id,episode_number,status,progress_percent,released_at)
 SELECT _user_id,journey_id,id,episode_number,'released',0,now() FROM public.journey_episodes WHERE journey_id=v_journey ON CONFLICT (user_id,episode_id) DO NOTHING;
 IF _action IN ('start','switch','open') THEN
  UPDATE public.user_journey_history SET status='switched',completed_at=now() WHERE user_id=_user_id AND status='active' AND journey_id<>v_journey;
  IF NOT EXISTS (SELECT 1 FROM public.user_journey_history WHERE user_id=_user_id AND journey_id=v_journey AND status IN ('active','completed')) THEN
   INSERT INTO public.user_journey_history (user_id,journey_id,completed_at,status,confirmation_source,episode_reached) VALUES (_user_id,v_journey,now(),'active','customer_action',0);
  END IF;
  SELECT count(*) INTO v_total FROM public.journey_episodes WHERE journey_id=v_journey;
  UPDATE public.profiles SET current_journey_id=v_journey,current_episode=v_total,journey_paused=false,journey_selected_goal=COALESCE(NULLIF(btrim(_goal),''),journey_selected_goal) WHERE user_id=_user_id;
 END IF;
 IF _action IN ('start','switch') THEN RETURN jsonb_build_object('status','active','journey_id',v_journey); END IF;
 SELECT * INTO v_progress FROM public.journey_episode_progress WHERE user_id=_user_id AND episode_id=_episode_id FOR UPDATE;
 IF _action='open' THEN
  UPDATE public.journey_episode_progress SET status=CASE WHEN status='completed' THEN status ELSE 'in_progress' END,opened_at=COALESCE(opened_at,now()),last_read_at=now(),progress_percent=GREATEST(progress_percent,1),updated_at=now() WHERE id=v_progress.id;
 ELSIF _action='progress' THEN
  IF v_progress.status<>'completed' THEN UPDATE public.journey_episode_progress SET status='in_progress',opened_at=COALESCE(opened_at,now()),last_read_at=now(),progress_percent=GREATEST(progress_percent,LEAST(99,GREATEST(1,COALESCE(_progress_percent,1)))),updated_at=now() WHERE id=v_progress.id; END IF;
 ELSIF _action='reflect' THEN
  IF _reflection_text IS NULL OR char_length(btrim(_reflection_text))<1 OR char_length(_reflection_text)>2000 THEN RAISE EXCEPTION 'reflection_required'; END IF;
  UPDATE public.journey_episode_progress SET reflection_text=btrim(_reflection_text),reflection_saved_at=now(),updated_at=now() WHERE id=v_progress.id;
  RETURN jsonb_build_object('status','reflected');
 ELSIF _action='discuss' THEN
  UPDATE public.journey_episode_progress SET discussed_at=COALESCE(discussed_at,now()),updated_at=now() WHERE id=v_progress.id;
  RETURN jsonb_build_object('status','discussed');
 ELSIF _action='complete' THEN
  UPDATE public.journey_episode_progress SET status='completed',progress_percent=100,opened_at=COALESCE(opened_at,now()),last_read_at=now(),completed_at=COALESCE(completed_at,now()),updated_at=now() WHERE id=v_progress.id;
  IF NOT EXISTS (SELECT 1 FROM public.journey_episodes e WHERE e.journey_id=v_journey AND NOT EXISTS (SELECT 1 FROM public.journey_episode_progress p WHERE p.user_id=_user_id AND p.episode_id=e.id AND p.status='completed')) THEN
   IF NOT EXISTS (SELECT 1 FROM public.user_journey_history WHERE user_id=_user_id AND journey_id=v_journey AND status='completed') THEN
    SELECT count(*) INTO v_total FROM public.journey_episodes WHERE journey_id=v_journey;
    INSERT INTO public.user_journey_history (user_id,journey_id,completed_at,status,confirmation_source,episode_reached) VALUES (_user_id,v_journey,now(),'completed','customer_confirmation',v_total);
    UPDATE public.user_journey_history SET status='switched' WHERE user_id=_user_id AND journey_id=v_journey AND status='active';
    UPDATE public.profiles SET journeys_completed=COALESCE(journeys_completed,0)+1 WHERE user_id=_user_id;
   END IF;
   UPDATE public.profiles SET current_journey_id=NULL,current_episode=0,journey_paused=false WHERE user_id=_user_id AND current_journey_id=v_journey;
   RETURN jsonb_build_object('status','journey_completed','journey_id',v_journey);
  END IF;
 END IF;
 RETURN jsonb_build_object('status',CASE WHEN _action='complete' OR v_progress.status='completed' THEN 'completed' ELSE 'in_progress' END,'journey_id',v_journey);
END;
$function$;
REVOKE ALL ON FUNCTION public.manage_portal_journey_internal(uuid,text,text,uuid,integer,text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.manage_portal_journey_internal(uuid,text,text,uuid,integer,text,text) TO service_role;