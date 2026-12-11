CREATE TABLE public.annual_upgrade_states (
 user_id uuid PRIMARY KEY REFERENCES public.profiles(user_id) ON DELETE CASCADE,
 last_offered_at timestamptz, last_push_at timestamptz, last_push_cycle text,
 dismissed_count integer NOT NULL DEFAULT 0, suppressed_until timestamptz
);
GRANT ALL ON public.annual_upgrade_states TO service_role;
ALTER TABLE public.annual_upgrade_states ENABLE ROW LEVEL SECURITY;
CREATE TABLE public.annual_upgrade_offers (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id uuid NOT NULL REFERENCES public.profiles(user_id) ON DELETE CASCADE,
 plan text NOT NULL CHECK (plan IN ('essencial','direcao','transformacao')),
 trigger_kind text NOT NULL CHECK (trigger_kind IN ('session','practice','journey','calendar')),
 cycle_key text NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(), expires_at timestamptz NOT NULL,
 dismissed_at timestamptz, viewed_at timestamptz,
 push_due_at timestamptz NOT NULL,
 push_status text NOT NULL DEFAULT 'pending' CHECK (push_status IN ('pending','sending','sent','suppressed','failed'))
);
CREATE INDEX annual_upgrade_offers_user_created_idx ON public.annual_upgrade_offers(user_id,created_at DESC);
CREATE INDEX annual_upgrade_offers_pending_idx ON public.annual_upgrade_offers(push_due_at) WHERE push_status='pending';
GRANT ALL ON public.annual_upgrade_offers TO service_role;
ALTER TABLE public.annual_upgrade_offers ENABLE ROW LEVEL SECURITY;
CREATE OR REPLACE FUNCTION public.annual_upgrade_context(_user_id uuid) RETURNS jsonb
LANGUAGE sql STABLE SET search_path=public,pg_temp AS $fn$
WITH p AS MATERIALIZED (SELECT * FROM public.profiles WHERE user_id=_user_id),
ledger AS MATERIALIZED (SELECT l.* FROM public._forecast_payment_ledger() l JOIN p ON p.id=l.profile_id WHERE l.kind='cycle' AND l.months=1 AND l.plan=p.plan AND l.provider=CASE WHEN p.card_gateway='woovi' THEN 'pix' ELSE 'card' END AND l.value_cents>=CASE p.plan WHEN 'essencial' THEN 2990 WHEN 'direcao' THEN 4990 WHEN 'transformacao' THEN 7990 ELSE 999999 END),
paid AS (SELECT min(paid_at) first_full_paid_at,count(DISTINCT reference) full_paid_count,max(paid_at) latest_paid_at,(array_agg(reference ORDER BY paid_at DESC))[1] cycle_key FROM ledger),
snapshot AS (SELECT CASE WHEN jsonb_typeof(installments)='array' THEN installments->0 ELSE installments END d,fetched_at FROM public.admin_billing_provider_snapshots WHERE provider='stripe' ORDER BY fetched_at DESC LIMIT 1),
contract AS (SELECT EXISTS(SELECT 1 FROM public.woovi_subscriptions w,p WHERE w.user_id=p.id AND w.status IN ('ATIVA','APROVADA') AND w.billing_period='monthly' AND w.replaced_by_subscription_id IS NULL AND NOT w.is_trial) woovi_alive,
 EXISTS(SELECT 1 FROM snapshot,p,jsonb_array_elements(coalesce(d->'subscriptions','[]')) s WHERE snapshot.fetched_at>now()-interval '48 hours' AND (s->>'status')='active' AND coalesce(s->>'cancel_at_period_end','false')='false' AND nullif(s->>'cancel_at','') IS NULL AND (s->'metadata'->>'user_id' IN (p.id::text,p.user_id::text) OR (nullif(p.email,'') IS NOT NULL AND lower(s->'metadata'->>'email')=lower(p.email))) AND s->'items'->'data'->0->'price'->'recurring'->>'interval'='month' AND coalesce(s->'items'->'data'->0->'price'->'recurring'->>'interval_count','1')='1') stripe_alive),
activity AS (SELECT max(at) last_activity_at FROM (SELECT created_at at FROM public.messages WHERE user_id=_user_id AND role='user' UNION ALL SELECT created_at FROM public.portal_value_events WHERE user_id=_user_id AND feature IN ('app','practice','journey','session') AND event_type NOT LIKE 'upgrade_%' UNION ALL SELECT ended_at FROM public.sessions WHERE user_id=_user_id AND status='completed') a),
hot AS (SELECT 'session' kind,created_at at FROM public.session_ratings WHERE user_id=_user_id AND rating>=4 AND created_at>now()-interval '1 hour' UNION ALL SELECT 'practice',max(created_at) FROM public.portal_value_events WHERE user_id=_user_id AND feature='practice' AND event_type='audio_completed' AND created_at>now()-interval '30 days' HAVING count(*)>=3 AND max(created_at)>now()-interval '1 hour' UNION ALL SELECT 'journey',max(created_at) FROM public.portal_value_events WHERE user_id=_user_id AND feature='journey' AND event_type='journey_complete' AND created_at>now()-interval '1 hour' HAVING count(*)>0),
latest_hot AS (SELECT * FROM hot ORDER BY at DESC LIMIT 1)
SELECT jsonb_build_object('status',p.status,'plan',p.plan,'tier',p.plan_tier,'billing_cycle',p.billing_cycle,'gateway',p.card_gateway,'coverage_until',p.plan_expires_at,'contract_active',CASE WHEN p.card_gateway='woovi' THEN contract.woovi_alive WHEN coalesce(p.card_gateway,'stripe')='stripe' THEN contract.stripe_alive ELSE false END,'first_full_paid_at',paid.first_full_paid_at,'full_paid_count',paid.full_paid_count,'cycle_key',paid.cycle_key,'last_activity_at',activity.last_activity_at,'session_in_cycle',EXISTS(SELECT 1 FROM public.sessions s WHERE s.user_id=_user_id AND s.status='completed' AND s.ended_at>=paid.latest_paid_at),'retention_recent',EXISTS(SELECT 1 FROM public.retention_offers r WHERE r.profile_user_id=_user_id AND r.created_at>now()-interval '30 days'),'hot_kind',(SELECT kind FROM latest_hot),'hot_at',(SELECT at FROM latest_hot),'active_session',EXISTS(SELECT 1 FROM public.sessions WHERE user_id=_user_id AND status='in_progress'),'dnd_until',p.do_not_disturb_until) FROM p CROSS JOIN paid CROSS JOIN contract CROSS JOIN activity;
$fn$;
REVOKE ALL ON FUNCTION public.annual_upgrade_context(uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.annual_upgrade_context(uuid) TO service_role;
CREATE OR REPLACE FUNCTION public.manage_annual_upgrade(_user_id uuid,_action text,_offer_id uuid DEFAULT NULL,_plan text DEFAULT NULL,_trigger text DEFAULT NULL,_cycle text DEFAULT NULL,_hot_at timestamptz DEFAULT NULL) RETURNS jsonb
LANGUAGE plpgsql SET search_path=public,pg_temp AS $fn$
DECLARE st public.annual_upgrade_states; off public.annual_upgrade_offers; blocked boolean; n integer;
BEGIN
 INSERT INTO public.annual_upgrade_states(user_id) VALUES(_user_id) ON CONFLICT DO NOTHING;
 SELECT * INTO st FROM public.annual_upgrade_states WHERE user_id=_user_id FOR UPDATE;
 blocked:=coalesce(st.suppressed_until>now(),false);
 IF _action='dismiss' THEN
  UPDATE public.annual_upgrade_offers SET dismissed_at=now(),push_status=CASE WHEN push_status='pending' THEN 'suppressed' ELSE push_status END WHERE id=_offer_id AND user_id=_user_id AND dismissed_at IS NULL AND expires_at>now() RETURNING * INTO off;
  IF FOUND THEN
   n:=CASE WHEN st.dismissed_count>=2 AND st.suppressed_until<=now() THEN 1 ELSE st.dismissed_count+1 END;
   UPDATE public.annual_upgrade_states SET dismissed_count=n,suppressed_until=now()+CASE WHEN n>=2 THEN interval '90 days' ELSE interval '21 days' END WHERE user_id=_user_id;
  END IF;
  RETURN jsonb_build_object('dismissed',off.id IS NOT NULL);
 ELSIF _action='claim_push' THEN
  IF blocked OR st.last_push_at>now()-interval '21 days' OR st.last_push_cycle=_cycle THEN RETURN NULL; END IF;
  UPDATE public.annual_upgrade_offers SET push_status='sending' WHERE id=_offer_id AND user_id=_user_id AND push_status='pending' AND dismissed_at IS NULL AND expires_at>now() AND push_due_at<=now() RETURNING * INTO off;
  IF NOT FOUND THEN RETURN NULL; END IF;
  UPDATE public.annual_upgrade_states SET last_push_at=now(),last_push_cycle=_cycle WHERE user_id=_user_id;
  RETURN to_jsonb(off);
 ELSIF _action='view' THEN
  UPDATE public.annual_upgrade_offers SET viewed_at=coalesce(viewed_at,now()) WHERE id=_offer_id AND user_id=_user_id AND dismissed_at IS NULL;
  RETURN jsonb_build_object('ok',true);
 ELSIF _action<>'get' THEN RAISE EXCEPTION 'invalid_annual_action'; END IF;
 IF blocked THEN RETURN jsonb_build_object('suppressed',true,'offer',NULL); END IF;
 SELECT * INTO off FROM public.annual_upgrade_offers WHERE user_id=_user_id AND dismissed_at IS NULL AND expires_at>now() ORDER BY created_at DESC LIMIT 1;
 IF off.id IS NULL AND _trigger IS NOT NULL AND _cycle IS NOT NULL AND (st.last_offered_at IS NULL OR st.last_offered_at<=now()-interval '21 days') THEN
  INSERT INTO public.annual_upgrade_offers(user_id,plan,trigger_kind,cycle_key,expires_at,push_due_at) VALUES(_user_id,_plan,_trigger,_cycle,now()+interval '48 hours',CASE WHEN _trigger='session' THEN greatest(now(),coalesce(_hot_at,now())+interval '45 minutes') ELSE now()+interval '45 minutes' END) RETURNING * INTO off;
  UPDATE public.annual_upgrade_states SET last_offered_at=now() WHERE user_id=_user_id;
  INSERT INTO public.scheduled_tasks(user_id,task_type,execute_at,status,payload) VALUES(_user_id,'annual_upgrade_push',off.push_due_at,'pending',jsonb_build_object('offer_id',off.id));
 END IF;
 RETURN jsonb_build_object('suppressed',false,'offer',CASE WHEN off.id IS NOT NULL THEN to_jsonb(off) ELSE NULL END);
END;
$fn$;
REVOKE ALL ON FUNCTION public.manage_annual_upgrade(uuid,text,uuid,text,text,text,timestamptz) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.manage_annual_upgrade(uuid,text,uuid,text,text,text,timestamptz) TO service_role;