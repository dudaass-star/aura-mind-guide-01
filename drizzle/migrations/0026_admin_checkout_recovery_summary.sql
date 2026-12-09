CREATE OR REPLACE FUNCTION public.admin_checkout_recovery_summary(_limit integer DEFAULT 100)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE result jsonb;
BEGIN
IF NOT coalesce(public.has_role((SELECT auth.uid()),'admin'),false) THEN RAISE EXCEPTION 'Forbidden' USING ERRCODE='42501'; END IF;
IF _limit IS NULL OR _limit<1 OR _limit>100 THEN RAISE EXCEPTION 'Limite inválido' USING ERRCODE='22023'; END IF;
WITH universe AS MATERIALIZED (
 SELECT id,name,phone,email,plan,created_at,status,recovery_last_error,recovery_stage1_sent_at,recovery_stage2_sent_at,recovery_stage3_sent_at,whatsapp_recovery_15min_sent_at,whatsapp_recovery_24h_sent_at,whatsapp_recovery_last_error
 FROM checkout_sessions WHERE recovery_stage1_sent_at IS NOT NULL OR recovery_stage2_sent_at IS NOT NULL OR recovery_stage3_sent_at IS NOT NULL OR whatsapp_recovery_15min_sent_at IS NOT NULL OR whatsapp_recovery_24h_sent_at IS NOT NULL OR whatsapp_recovery_last_error IS NOT NULL
), dedup AS MATERIALIZED (
 SELECT DISTINCT ON (coalesce(nullif(lower(email),''),nullif(phone,''),id::text)) * FROM universe ORDER BY coalesce(nullif(lower(email),''),nullif(phone,''),id::text),date_trunc('milliseconds',created_at) DESC,id
), attempts AS MATERIALIZED (
 SELECT checkout_session_id,array_agg(DISTINCT status) st FROM checkout_recovery_attempts WHERE status IN ('stage_1_sent','stage_2_sent','stage_3_sent','stage_1_failed','stage_2_failed','stage_3_failed','stage_1_skipped','stage_2_skipped','stage_3_skipped','api_accepted','failed','skipped','skipped_active_customer','skipped_duplicate','wa_stage_1_sent','wa_stage_2_sent','wa_stage_1_skipped','wa_stage_2_skipped')
 AND checkout_session_id IN(SELECT id FROM dedup) GROUP BY checkout_session_id
), states AS MATERIALIZED (
 SELECT d.*,to_jsonb(d) base,coalesce(a.st,ARRAY[]::text[]) st FROM dedup d LEFT JOIN attempts a ON a.checkout_session_id=d.id
), flags AS MATERIALIZED (
 SELECT s.*,
 st && ARRAY['stage_1_sent','stage_2_sent','stage_3_sent','stage_1_failed','stage_2_failed','stage_3_failed','stage_1_skipped','stage_2_skipped','stage_3_skipped','api_accepted','failed','skipped','skipped_active_customer','skipped_duplicate'] has_email,
 st && ARRAY['wa_stage_1_sent','wa_stage_2_sent','wa_stage_1_skipped','wa_stage_2_skipped'] has_wa,
 CASE WHEN st && ARRAY['stage_1_skipped','stage_2_skipped','stage_3_skipped','skipped','skipped_active_customer','skipped_duplicate'] OR left(coalesce(recovery_last_error,''),8)='skipped:' THEN coalesce(nullif(recovery_last_error,''),'skipped: —') END email_skip,
 CASE WHEN st && ARRAY['wa_stage_1_skipped','wa_stage_2_skipped'] OR left(coalesce(whatsapp_recovery_last_error,''),8)='skipped:' THEN coalesce(nullif(whatsapp_recovery_last_error,''),'skipped: —') END wa_skip,
 CASE WHEN nullif(whatsapp_recovery_last_error,'') IS NOT NULL AND left(whatsapp_recovery_last_error,8)<>'skipped:' THEN whatsapp_recovery_last_error END wa_error
 FROM states s
), email_touches AS MATERIALIZED (
 SELECT f.id,g.stage,date_trunc('milliseconds',g.at) at FROM flags f CROSS JOIN LATERAL unnest(ARRAY[recovery_stage1_sent_at,recovery_stage2_sent_at,recovery_stage3_sent_at]) WITH ORDINALITY g(at,stage)
 WHERE g.at IS NOT NULL AND (('stage_'||g.stage||'_sent')=ANY(st) OR 'api_accepted'=ANY(st) OR (NOT has_email AND email_skip IS NULL)) AND NOT (('stage_'||g.stage||'_skipped')=ANY(st) OR ('stage_'||g.stage||'_failed')=ANY(st))
), completed AS MATERIALIZED (SELECT email,phone,date_trunc('milliseconds',coalesce(completed_at,created_at)) at FROM checkout_sessions WHERE status='completed'),
completed_email AS MATERIALIZED (SELECT lower(email) email,max(at) at FROM completed WHERE nullif(email,'') IS NOT NULL GROUP BY lower(email)),
completed_phone AS MATERIALIZED (SELECT phone,max(at) at FROM completed WHERE nullif(phone,'') IS NOT NULL GROUP BY phone),
qualified AS MATERIALIZED (
 SELECT f.*,
 CASE WHEN whatsapp_recovery_15min_sent_at IS NOT NULL AND ('wa_stage_1_sent'=ANY(st) OR (NOT has_wa AND wa_skip IS NULL)) AND NOT 'wa_stage_1_skipped'=ANY(st) THEN date_trunc('milliseconds',whatsapp_recovery_15min_sent_at) END wa15,
 CASE WHEN whatsapp_recovery_24h_sent_at IS NOT NULL AND ('wa_stage_2_sent'=ANY(st) OR (NOT has_wa AND wa_skip IS NULL)) AND NOT 'wa_stage_2_skipped'=ANY(st) THEN date_trunc('milliseconds',whatsapp_recovery_24h_sent_at) END wa24,
 greatest(coalesce(e.at,to_timestamp(0)),coalesce(p.at,to_timestamp(0))) paid,
 (SELECT max(stage)::integer FROM email_touches t WHERE t.id=f.id) email_stage,
 (SELECT count(*) FROM email_touches t WHERE t.id=f.id) email_sends,
 (SELECT max(g)::integer FROM generate_series(1,3) g WHERE ('stage_'||g||'_failed')=ANY(st)) failed_stage
 FROM flags f LEFT JOIN completed_email e ON e.email=lower(f.email) LEFT JOIN completed_phone p ON p.phone=f.phone
), representatives AS MATERIALIZED (
 SELECT q.*,paid>date_trunc('milliseconds',created_at) converted,et.at email_at,et.stage email_at_stage,wt.at wa_at,wt.stage wa_at_stage
 FROM qualified q LEFT JOIN LATERAL (SELECT at,stage FROM email_touches WHERE id=q.id AND at>to_timestamp(0) AND at<q.paid ORDER BY stage DESC LIMIT 1) et ON true
 LEFT JOIN LATERAL (SELECT * FROM (VALUES (15,q.wa15),(24,q.wa24)) v(stage,at) WHERE at>to_timestamp(0) AND at<q.paid ORDER BY stage DESC LIMIT 1) wt ON true
), classified AS MATERIALIZED (
 SELECT r.*,CASE WHEN NOT converted THEN NULL WHEN email_at IS NULL AND wa_at IS NULL THEN 'organic' WHEN wa_at IS NOT NULL AND (email_at IS NULL OR wa_at>=email_at) THEN 'whatsapp' ELSE 'email' END attributed,
 CASE WHEN email_stage IS NULL THEN email_skip END final_email_skip,
 CASE WHEN email_stage IS NULL THEN failed_stage END final_email_failed,
 CASE WHEN wa15 IS NULL AND wa24 IS NULL THEN wa_skip END final_wa_skip FROM representatives r
), enriched AS MATERIALIZED (
 SELECT c.*,base||jsonb_build_object('converted',converted,'paid_at',CASE WHEN converted THEN extract(epoch FROM paid)*1000 END,
 'attributed_to',attributed,'attributed_stage',CASE attributed WHEN 'whatsapp' THEN wa_at_stage WHEN 'email' THEN email_at_stage END,
 'attribution_note',CASE WHEN attributed='whatsapp' AND email_at IS NOT NULL THEN 'E-mail '||email_at_stage||'/3 também saiu antes do pagamento' WHEN attributed='email' AND wa_at IS NOT NULL THEN 'WhatsApp '||CASE WHEN wa_at_stage=15 THEN '15min' ELSE '24h' END||' também saiu antes do pagamento' END,
 'email_sent_stage',email_stage,'email_failed_stage',final_email_failed,'email_skip_reason',final_email_skip,'wa_sent_15min_at',wa15,'wa_sent_24h_at',wa24,'wa_skip_reason',final_wa_skip,'wa_error',wa_error) row FROM classified c
), totals AS (
 SELECT count(*) total,
 jsonb_build_object('emailsSent',coalesce(sum(email_sends),0),'emailPeople',count(*) FILTER(WHERE email_stage IS NOT NULL),'emailSkipped',count(*) FILTER(WHERE final_email_skip IS NOT NULL),'emailFailed',count(*) FILTER(WHERE final_email_failed IS NOT NULL)) recovery_stats,
 jsonb_build_object('stage1',count(*) FILTER(WHERE wa15 IS NOT NULL),'stage2',count(*) FILTER(WHERE wa24 IS NOT NULL),'skipped',count(*) FILTER(WHERE final_wa_skip IS NOT NULL),'errors',count(*) FILTER(WHERE wa_error IS NOT NULL),'unique',count(*) FILTER(WHERE wa15 IS NOT NULL OR wa24 IS NOT NULL),'converted',count(*) FILTER(WHERE attributed='whatsapp')) whatsapp_stats,
 jsonb_build_object('recovered',count(*) FILTER(WHERE attributed IN ('email','whatsapp')),'byEmail',count(*) FILTER(WHERE attributed='email'),'byWhatsapp',count(*) FILTER(WHERE attributed='whatsapp'),'organic',count(*) FILTER(WHERE attributed='organic'),'notReturned',count(*) FILTER(WHERE NOT converted)) result_stats FROM enriched
), recent AS (SELECT row,created_at,id FROM enriched ORDER BY created_at DESC,id LIMIT _limit)
SELECT jsonb_build_object('total',total,'recoveryStats',recovery_stats,'whatsappStats',whatsapp_stats,'resultStats',result_stats,'sessions',coalesce((SELECT jsonb_agg(row ORDER BY created_at DESC,id) FROM recent),'[]')) INTO result FROM totals;
RETURN result;
END; $$;
REVOKE ALL ON FUNCTION public.admin_checkout_recovery_summary(integer) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.admin_checkout_recovery_summary(integer) TO authenticated;