CREATE OR REPLACE FUNCTION public.enqueue_woovi_recovery(_user_id uuid,_subscription_id text,_execute_at timestamptz,_payload jsonb) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE m public.woovi_subscriptions%ROWTYPE; p public.profiles%ROWTYPE; boundary timestamptz; step integer; last_action text;
BEGIN
PERFORM pg_advisory_xact_lock(hashtextextended('woovi-recovery:'||_subscription_id,0));
SELECT * INTO m FROM public.woovi_subscriptions WHERE subscription_id=_subscription_id FOR UPDATE;
IF NOT FOUND OR m.replaced_by_subscription_id IS NOT NULL THEN RETURN false; END IF;
SELECT * INTO p FROM public.profiles WHERE id=m.user_id AND user_id=_user_id AND (card_gateway='woovi' OR card_gateway IS NULL);
IF NOT FOUND OR p.status IN ('canceling','canceled_by_user') THEN RETURN false; END IF;
SELECT action_taken INTO last_action FROM public.cancellation_feedback WHERE user_id=p.user_id AND created_at>=coalesce(p.converted_at,m.created_at) ORDER BY created_at DESC LIMIT 1;
IF last_action IN ('cancel','canceled','canceled_immediate_unpaid') THEN RETURN false; END IF;
SELECT max(paid_at) INTO boundary FROM public.woovi_charges WHERE subscription_id=_subscription_id AND paid_at IS NOT NULL;
boundary:=greatest(coalesce(boundary,m.created_at),coalesce(m.entry_paid_at,m.created_at));
step:=coalesce((_payload->>'offer_step')::integer,1);
IF EXISTS(SELECT 1 FROM public.scheduled_tasks WHERE task_type IN ('woovi_recovery_offer','woovi_recovery_final') AND payload->>'subscription_id'=_subscription_id AND created_at>boundary AND status IN ('pending','executing','completed','executed','canceled') AND (task_type='woovi_recovery_final' OR coalesce((payload->>'offer_step')::integer,1)=step)) THEN RETURN false; END IF;
IF step=1 AND m.reauth_notified_at>boundary THEN RETURN false; END IF;
INSERT INTO public.scheduled_tasks(user_id,task_type,execute_at,status,payload) VALUES(_user_id,'woovi_recovery_offer',_execute_at,'pending',_payload||jsonb_build_object('subscription_id',_subscription_id,'recovery_payment_boundary',boundary));
IF step=1 THEN UPDATE public.woovi_subscriptions SET reauth_notified_at=now() WHERE id=m.id; END IF;
RETURN true;
END $$;
REVOKE ALL ON FUNCTION public.enqueue_woovi_recovery(uuid,text,timestamptz,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.enqueue_woovi_recovery(uuid,text,timestamptz,jsonb) TO service_role;