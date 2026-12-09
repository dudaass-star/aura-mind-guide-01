DO $migration$
DECLARE original text; optimized text;
BEGIN
SELECT pg_get_functiondef('public.admin_checkout_recovery_summary(integer)'::regprocedure) INTO original;
IF position('), completed AS MATERIALIZED' IN original)=0 OR position('(SELECT max(stage)::integer FROM email_touches t WHERE t.id=f.id)' IN original)=0 OR position('FROM qualified q LEFT JOIN LATERAL (SELECT at,stage FROM email_touches' IN original)=0 THEN RAISE EXCEPTION 'Definição da recuperação mudou; otimização não aplicada'; END IF;
optimized:=replace(original,'), completed AS MATERIALIZED', '), email_summary AS MATERIALIZED (SELECT id,max(stage)::integer stage,count(*) sends FROM email_touches GROUP BY id
), completed AS MATERIALIZED');
optimized:=replace(optimized,'(SELECT max(stage)::integer FROM email_touches t WHERE t.id=f.id) email_stage,
 (SELECT count(*) FROM email_touches t WHERE t.id=f.id) email_sends,
 (SELECT max(g)::integer FROM generate_series(1,3) g WHERE (''stage_''||g||''_failed'')=ANY(st)) failed_stage','es.stage email_stage,coalesce(es.sends,0) email_sends,
 CASE WHEN ''stage_3_failed''=ANY(st) THEN 3 WHEN ''stage_2_failed''=ANY(st) THEN 2 WHEN ''stage_1_failed''=ANY(st) THEN 1 END failed_stage');
optimized:=replace(optimized,'FROM flags f LEFT JOIN completed_email','FROM flags f LEFT JOIN email_summary es ON es.id=f.id LEFT JOIN completed_email');
optimized:=replace(optimized,'), representatives AS MATERIALIZED (',') , email_representatives AS MATERIALIZED (
 SELECT DISTINCT ON(t.id) t.id,t.at,t.stage FROM email_touches t JOIN qualified q ON q.id=t.id WHERE t.at>to_timestamp(0) AND t.at<q.paid ORDER BY t.id,t.stage DESC
), representatives AS MATERIALIZED (');
optimized:=replace(optimized,'FROM qualified q LEFT JOIN LATERAL (SELECT at,stage FROM email_touches WHERE id=q.id AND at>to_timestamp(0) AND at<q.paid ORDER BY stage DESC LIMIT 1) et ON true','FROM qualified q LEFT JOIN email_representatives et ON et.id=q.id');
IF optimized=original OR position('es.stage email_stage' IN optimized)=0 OR position('LEFT JOIN email_representatives' IN optimized)=0 THEN RAISE EXCEPTION 'Falha na otimização da consulta'; END IF;
EXECUTE optimized;
END $migration$;