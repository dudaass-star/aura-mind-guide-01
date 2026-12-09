CREATE TABLE public.data_retention_states (subject_key text PRIMARY KEY, profile_id uuid, first_observed_at timestamptz NOT NULL DEFAULT now(), manifest jsonb NOT NULL DEFAULT '{}'::jsonb);
CREATE INDEX data_retention_states_profile_idx ON public.data_retention_states(profile_id);
GRANT ALL ON public.data_retention_states TO service_role;
REVOKE ALL ON public.data_retention_states FROM anon, authenticated;
ALTER TABLE public.data_retention_states ENABLE ROW LEVEL SECURITY;
CREATE TABLE public.data_erasure_audits (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), performed_at timestamptz NOT NULL DEFAULT now(), admin_id uuid, counts jsonb NOT NULL DEFAULT '{}'::jsonb);
GRANT ALL ON public.data_erasure_audits TO service_role;
GRANT SELECT ON public.data_erasure_audits TO authenticated;
REVOKE ALL ON public.data_erasure_audits FROM anon;
ALTER TABLE public.data_erasure_audits ENABLE ROW LEVEL SECURITY;
CREATE POLICY data_erasure_audits_admin_read ON public.data_erasure_audits FOR SELECT TO authenticated USING ((SELECT public.has_role((SELECT auth.uid()),'admin')));
CREATE INDEX data_erasure_audits_date_idx ON public.data_erasure_audits(performed_at DESC);
COMMENT ON TABLE public.data_retention_states IS 'Estado operacional privado e temporário; não é chave de métricas. Manifesto removido após reconciliação.';
COMMENT ON TABLE public.data_erasure_audits IS 'Somente data, administrador e contagens; sem identidade do titular.';
CREATE FUNCTION public.data_retention_schema() RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public,pg_temp AS $$ SELECT jsonb_object_agg(table_name,cols) FROM (SELECT table_name,jsonb_object_agg(column_name,jsonb_build_object('type',data_type,'nullable',is_nullable='YES')) cols FROM information_schema.columns WHERE table_schema='public' GROUP BY table_name) s $$;
REVOKE ALL ON FUNCTION public.data_retention_schema() FROM public,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.data_retention_schema() TO service_role;
CREATE FUNCTION public.data_retention_apply(_profile_id uuid,_expected_profile jsonb,_operations jsonb) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE current_profile jsonb; op jsonb; tab text; keycol text; assignments text; col text; allowed text[]:=ARRAY['messages','user_insights','checkins','commitments','weekly_reports','time_capsules','user_meditation_history','monthly_reports','monthly_letters','weekly_plans','user_evolution_summary','user_memory_corrections','user_milestones','user_portraits','user_portrait_feedback','session_themes','thematic_snapshots','sessions','session_coverage_analyses','session_ratings','journey_episode_progress','journey_reflection_feedback','user_journey_history','profiles','aura_response_state','conversation_followups','chat_response_recovery','scheduled_tasks','notification_deliveries','asaas_payments','asaas_pix_authorizations','woovi_charges','woovi_subscriptions','inter_pix_charges','inter_pix_recurrences','admin_billing_provider_snapshots','inter_webhook_events','woovi_webhook_events','checkout_sessions','checkout_access_claims','checkout_recovery_attempts','checkout_funnel_events','recovery_conversations','recovery_messages','taster_offers','dunning_attempts','retention_offers','retention_events','retention_offer_events','retention_tokens','cancellation_feedback','support_tickets','support_ticket_messages','support_ticket_drafts','support_ticket_actions','support_kb_gaps','email_send_log','failed_message_log','meta_identity_cache','short_links','zapi_message_dedup','movement_members','movement_recognitions','movement_referrals','movement_usage_events','portal_access_requests','user_portal_tokens','push_devices','push_notification_events','portal_value_events','demo_access_invites','chat_turn_metrics','token_usage_logs','instagram_interactions'];
BEGIN
IF jsonb_typeof(_operations)<>'array' OR jsonb_array_length(_operations)>10000 THEN RAISE EXCEPTION 'Operação inválida'; END IF;
IF _profile_id IS NOT NULL THEN SELECT to_jsonb(p) INTO current_profile FROM public.profiles p WHERE id=_profile_id FOR UPDATE; IF current_profile IS DISTINCT FROM _expected_profile THEN RAISE EXCEPTION 'Perfil mudou; preservar'; END IF; END IF;
FOR op IN SELECT value FROM jsonb_array_elements(_operations) LOOP
 tab:=op->>'table'; keycol:=op->>'key';
 IF NOT tab=ANY(allowed) OR keycol NOT IN ('id','user_id','phone','message_id','window_key') OR op->>'value' IS NULL THEN RAISE EXCEPTION 'Alvo inválido'; END IF;
 IF op->>'action'='delete' THEN EXECUTE format('DELETE FROM public.%I WHERE %I::text=$1 AND to_jsonb(%I)=$2',tab,keycol,tab) USING op->>'value',op->'before';
 ELSIF op->>'action'='update' AND jsonb_typeof(op->'patch')='object' THEN
 assignments:='';
 FOR col IN SELECT jsonb_object_keys(op->'patch') LOOP
 IF col IN ('id',keycol) OR NOT EXISTS(SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name=tab AND column_name=col) THEN RAISE EXCEPTION 'Campo inválido'; END IF;
 assignments:=assignments||CASE WHEN assignments='' THEN '' ELSE ',' END||format('%I=(jsonb_populate_record(NULL::public.%I,$1)).%I',col,tab,col);
 END LOOP;
 IF assignments='' THEN RAISE EXCEPTION 'Atualização vazia'; END IF;
 EXECUTE format('UPDATE public.%I SET %s WHERE %I::text=$2 AND to_jsonb(%I)=$3',tab,assignments,keycol,tab) USING op->'patch',op->>'value',op->'before';
 ELSE RAISE EXCEPTION 'Ação inválida'; END IF;
 IF NOT FOUND THEN RAISE EXCEPTION 'Registro mudou; preservar'; END IF;
END LOOP;
END $$;
REVOKE ALL ON FUNCTION public.data_retention_apply(uuid,jsonb,jsonb) FROM public,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.data_retention_apply(uuid,jsonb,jsonb) TO service_role;