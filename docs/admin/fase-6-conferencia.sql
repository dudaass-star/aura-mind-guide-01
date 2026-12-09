WITH edges AS (
 SELECT 'dunning' flow,profile_user_id person,created_at t FROM retention_offers WHERE origin='dunning'
 UNION ALL SELECT 'dunning',profile_user_id,created_at FROM dunning_attempts
 UNION ALL SELECT 'cancel_flow',user_id,created_at FROM cancellation_feedback
 UNION ALL SELECT 'cancel_flow',user_id,created_at FROM retention_events WHERE origin='cancel_flow'
 UNION ALL SELECT 'winback',profile_user_id,created_at FROM retention_offers WHERE origin IN ('winback_d3','winback_d14','winback_d30','app_winback')
), cohort AS (
 SELECT flow,person,min(t) start_at FROM edges WHERE t>='2026-09-11T03:00Z' AND t<'2026-12-10T03:00Z' AND t<='2026-12-09T22:30:15.718862Z' AND person IS NOT NULL
 AND person NOT IN(SELECT user_id FROM profiles WHERE status='demo' AND user_id IS NOT NULL) GROUP BY flow,person
), payload AS (SELECT installments->0 j FROM admin_billing_provider_snapshots WHERE provider='stripe' ORDER BY fetched_at DESC LIMIT 1),
invoice_rows AS (SELECT i FROM payload,jsonb_array_elements(j->'invoices') i),
subscription_rows AS (SELECT s FROM payload,jsonb_array_elements(j->'subscriptions') s),
aliases AS (
 SELECT i->>'customer' customer,p.user_id person FROM invoice_rows JOIN profiles p ON lower(p.email)=lower(i->>'customer_email') AND p.email<>''
 UNION SELECT s->>'customer',p.user_id FROM subscription_rows JOIN profiles p ON p.user_id::text=s->'metadata'->>'user_id' OR (p.email<>'' AND lower(p.email)=lower(s->'metadata'->>'email'))
 UNION SELECT customer_id,profile_user_id FROM dunning_attempts WHERE provider='stripe' AND customer_id IS NOT NULL AND profile_user_id IS NOT NULL
 UNION SELECT i->>'customer',o.profile_user_id FROM invoice_rows JOIN retention_offers o ON o.gateway='stripe' AND o.email_normalized=lower(i->>'customer_email') AND o.email_normalized<>'' WHERE o.profile_user_id IS NOT NULL
), unique_alias AS (SELECT customer,min(person::text)::uuid person FROM aliases GROUP BY customer HAVING count(DISTINCT person)=1),
payments AS (
 SELECT p.user_id person,c.paid_at t FROM woovi_charges c LEFT JOIN woovi_subscriptions s ON s.subscription_id=c.subscription_id JOIN profiles p ON p.id=coalesce(c.user_id,s.user_id) WHERE c.value_cents>0 AND c.paid_at IS NOT NULL
 UNION SELECT p.user_id,c.paid_at FROM asaas_payments c JOIN profiles p ON p.id=c.user_id WHERE c.amount_cents>0 AND c.paid_at IS NOT NULL AND c.status IN ('RECEIVED','CONFIRMED','PAID')
 UNION SELECT a.person,to_timestamp((i->'status_transitions'->>'paid_at')::double precision) FROM invoice_rows JOIN unique_alias a ON a.customer=i->>'customer' WHERE i->>'status'='paid' AND (i->>'amount_paid')::numeric>0 AND nullif(i->'status_transitions'->>'paid_at','') IS NOT NULL
 UNION SELECT a.person,to_timestamp((w->>'created')::double precision) FROM payload,jsonb_array_elements(j->'weeklyPayments') w JOIN unique_alias a ON a.customer=w->>'customer' WHERE w->>'status'='succeeded' AND (w->>'amount_received')::numeric>0
), accepts AS (
 SELECT user_id person,created_at t FROM cancellation_feedback WHERE save_offer_accepted
 UNION SELECT user_id,created_at FROM retention_events WHERE origin='cancel_flow' AND action='accepted' AND tier<>'cancel'
 UNION SELECT profile_user_id,accepted_at FROM retention_offers WHERE origin='cancel_flow' AND accepted_at IS NOT NULL
), returned AS (
 SELECT DISTINCT c.flow,c.person FROM cohort c JOIN payments p ON p.person=c.person AND p.t>c.start_at AND p.t<=c.start_at+interval '30 days' AND p.t<='2026-12-09T22:30:15.718862Z'
), saved AS (
 SELECT DISTINCT c.person FROM cohort c JOIN accepts a ON a.person=c.person AND a.t>=c.start_at AND a.t<='2026-12-09T22:30:15.718862Z' WHERE c.flow='cancel_flow'
)
SELECT flow,count(*) approached,count(r.person) returned,count(*) FILTER(WHERE start_at+interval '30 days'<='2026-12-09T22:30:15.718862Z') mature,
 count(r.person) FILTER(WHERE start_at+interval '30 days'<='2026-12-09T22:30:15.718862Z') mature_returned,
 count(*) FILTER(WHERE start_at+interval '30 days'>'2026-12-09T22:30:15.718862Z') observing,count(a.person) accepted
FROM cohort c LEFT JOIN returned r USING(flow,person) LEFT JOIN saved a ON c.flow='cancel_flow' AND a.person=c.person GROUP BY flow ORDER BY flow;
