-- Limites da atividade no ciclo pago, sem consultar conteúdo da conversa.
WITH cases(last_activity_at,latest_paid_at,expected) AS (VALUES
 (now()-interval '1 day',now()-interval '2 days',true),
 (now()-interval '2 days',now()-interval '2 days',true),
 (now()-interval '3 days',now()-interval '2 days',false),
 (NULL::timestamptz,now()-interval '2 days',false),
 (now()-interval '1 day',NULL::timestamptz,false),
 (now()+interval '1 minute',now()-interval '2 days',false),
 (now(),now()-interval '2 days',true))
SELECT bool_and(coalesce(last_activity_at>=latest_paid_at AND last_activity_at<=now(),false)=expected) AS all_passed,count(*) AS cases FROM cases;