-- Testes sem gravação: erro de divisão por zero significa regra quebrada.
WITH contacts(line,uid,at,demo) AS (VALUES
 ('dunning','a','2026-10-01T03:00Z'::timestamptz,false),('dunning','a','2026-10-02T03:00Z',false),
 ('dunning','a','2026-09-01T03:00Z',false),('dunning','b','2026-12-01T03:00Z',false),
 ('dunning','demo','2026-10-01T03:00Z',true),('dunning','history','2026-10-01T03:00Z',false),
 ('cancel_flow','a','2026-10-01T03:00Z',false)),
cohort AS (SELECT line,uid,min(at) at FROM contacts WHERE NOT demo AND at>='2026-10-01T03:00Z' AND at<'2026-12-10T03:00Z' GROUP BY line,uid),
payments(uid,at) AS (VALUES ('a','2026-10-01T03:00Z'::timestamptz),('a','2026-10-31T03:00Z'),('a','2026-10-31T03:00Z'),('b','2026-12-02T03:00Z'),('history','2026-10-31T03:00:01Z')),
x AS (SELECT c.*,at+interval '30 days'<='2026-12-09T22:00Z' mature,EXISTS(SELECT 1 FROM payments p WHERE p.uid=c.uid AND p.at>c.at AND p.at<=c.at+interval '30 days' AND p.at<='2026-12-09T22:00Z') paid FROM cohort c),
d AS (SELECT count(*) n,count(*) FILTER(WHERE paid) paid,count(*) FILTER(WHERE mature) mature,count(*) FILTER(WHERE mature AND paid) mp,count(*) FILTER(WHERE NOT mature) observing FROM x WHERE line='dunning'),
profile_ids(id,user_id) AS (VALUES ('profile-id','auth-id')),
charges(user_id,paid_at) AS (VALUES ('profile-id','2026-12-02T03:00Z'::timestamptz)),
identity AS (SELECT p.user_id FROM charges c JOIN profile_ids p ON p.id=c.user_id),
attempts AS (SELECT 'session-'||(i%101) sid,'stage_1_sent' status FROM generate_series(1,50001) i),
sets AS (SELECT sid,array_agg(DISTINCT status) st FROM attempts GROUP BY sid)
SELECT 1/CASE WHEN n=3 AND paid=2 AND mature=2 AND mp=1 AND observing=1 AND round(100.0*mp/mature,1)=50 THEN 1 ELSE 0 END cohort_test,
 1/CASE WHEN (SELECT count(*) FROM identity WHERE user_id='auth-id')=1 THEN 1 ELSE 0 END profile_identity_test,
 1/CASE WHEN (SELECT count(*) FROM sets WHERE st=ARRAY['stage_1_sent'])=101 THEN 1 ELSE 0 END over_40000_test,
 1/CASE WHEN (SELECT count(*) FROM x WHERE line='cancel_flow')=1 THEN 1 ELSE 0 END separate_lines_test,
 1/CASE WHEN (SELECT min(at) FROM x WHERE uid='a' AND line='dunning')='2026-10-01T03:00Z' THEN 1 ELSE 0 END first_in_period_test
FROM d;

WITH cases(id,statuses,expected_email,expected_wa) AS (VALUES
 ('legacy',ARRAY[]::text[],2,1),
 ('skipped',ARRAY['stage_1_skipped','wa_stage_1_skipped'],0,0),
 ('failed_and_sent',ARRAY['stage_1_failed','stage_1_sent','wa_stage_1_sent'],0,1),
 ('accepted',ARRAY['api_accepted','wa_stage_1_sent'],2,1),
 ('excluded_wa_failure',ARRAY['wa_stage_2_failed'],2,1),
 ('stage_specific',ARRAY['stage_1_sent','stage_2_skipped'],1,1)),
filtered AS (SELECT *,ARRAY(SELECT x FROM unnest(statuses) x WHERE x IN ('stage_1_sent','stage_2_sent','stage_1_failed','stage_1_skipped','stage_2_skipped','api_accepted','wa_stage_1_sent','wa_stage_1_skipped')) st FROM cases),
flags AS (SELECT *,st && ARRAY['stage_1_sent','stage_2_sent','stage_1_failed','stage_1_skipped','stage_2_skipped','api_accepted'] has_email,st && ARRAY['stage_1_skipped','stage_2_skipped'] email_skip,st && ARRAY['wa_stage_1_sent','wa_stage_1_skipped'] has_wa,'wa_stage_1_skipped'=ANY(st) wa_skip FROM filtered),
actual AS (SELECT *, (SELECT count(*) FROM generate_series(1,2) g WHERE (('stage_'||g||'_sent')=ANY(st) OR 'api_accepted'=ANY(st) OR (NOT has_email AND NOT email_skip)) AND NOT (('stage_'||g||'_skipped')=ANY(st) OR ('stage_'||g||'_failed')=ANY(st))) email_count,CASE WHEN ('wa_stage_1_sent'=ANY(st) OR (NOT has_wa AND NOT wa_skip)) AND NOT wa_skip THEN 1 ELSE 0 END wa_count FROM flags)
SELECT id,1/CASE WHEN email_count=expected_email AND wa_count=expected_wa THEN 1 ELSE 0 END status_test FROM actual;
