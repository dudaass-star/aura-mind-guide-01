-- Expressão da função privada verificada em pg_proc; leitura não amplia permissões.
WITH cases(n,age_minutes,expected) AS (VALUES (1,20,false),(2,20,false),(3,20,true),(4,59,true),(3,61,false),(3,-1,false),(0,0,false))
SELECT bool_and(coalesce(n>=3 AND now()-age_minutes*interval '1 minute'>now()-interval '1 hour' AND now()-age_minutes*interval '1 minute'<=now(),false)=expected) AS all_passed,count(*) AS cases FROM cases;

WITH cases(task_status,task_type,task_sub,current_sub,replaced,mandate_status,expected) AS (VALUES
 ('pending','woovi_recovery_offer','live','live',NULL::text,'ATIVA',true),
 ('pending','woovi_recovery_final','live','live',NULL,'APROVADA',true),
 ('executed','woovi_recovery_offer','live','live',NULL,'ATIVA',false),
 ('pending','woovi_recovery_offer','old','live',NULL,'ATIVA',false),
 ('pending','woovi_recovery_offer','live','live','new','ATIVA',false),
 ('pending','woovi_next_cycle_cobr','live','live',NULL,'ATIVA',false),
 ('pending','woovi_recovery_final','live','live',NULL,'CANCELADA',false))
SELECT bool_and((task_status='pending' AND task_type IN ('woovi_recovery_offer','woovi_recovery_final') AND task_sub=current_sub AND replaced IS NULL AND mandate_status IN ('ATIVA','APROVADA'))=expected) AS all_passed,count(*) AS cases FROM cases;
