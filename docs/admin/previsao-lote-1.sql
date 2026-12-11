-- Previsão — lote 1: livro-razão canônico de pagamentos Woovi por pessoa (somente leitura).
-- Regra: um pagamento = uma parcela; aliases exatos (globalID, identifierId, E2E); nunca por valor/data.
with snap as (
  select b.id as subscription_id,
         i->>'globalID' as inst_gid,
         (i->'cobr'->>'paymentDate')::timestamptz as paid_at,
         (i->>'value')::int as value_cents,
         array_remove(array[i->>'globalID', i->'cobr'->>'identifierId', i->'cobr'->>'endToEndId']
           || coalesce((select array_agg(t->>'endToEndId') from jsonb_array_elements(coalesce(i->'cobr'->'tries','[]')) t where t->>'tryStatus'='PAID'), '{}'), null) as aliases
  from admin_billing_provider_snapshots b,
       jsonb_array_elements(case when jsonb_typeof(b.installments)='array' then b.installments else '[]' end) i
  where b.provider='woovi' and (i->>'status'='COMPLETED' or i->'cobr'->>'status'='CONCLUDED')
),
loc as (
  select c.id, c.subscription_id, c.paid_at, c.value_cents,
         array_remove(array[c.installment_id, c.cobr_id, c.raw_payload->>'endToEndId', c.raw_payload->'pix'->>'endToEndId',
           c.raw_payload->'cobr'->>'endToEndId', c.raw_payload->'cobr'->>'identifierId', c.raw_payload->>'globalID',
           c.raw_payload->'installment'->>'globalID', c.raw_payload->'charge'->>'correlationID'], null) as aliases
  from woovi_charges c where c.kind='cycle' and c.status='COMPLETED'
),
loc_only as (
  select l.* from loc l where not exists (select 1 from snap s where s.subscription_id=l.subscription_id and s.aliases && l.aliases)
),
-- mesmo pagamento local duplicado por aliases entre si: mantém o primeiro
loc_dedup as (
  select * from loc_only a where not exists (select 1 from loc_only b where b.subscription_id=a.subscription_id and b.aliases && a.aliases and b.id < a.id)
),
cycles as (
  select subscription_id, paid_at, value_cents, 'oficial' src from snap
  union all select subscription_id, paid_at, value_cents, 'local' from loc_dedup
),
subs as (
  select s.subscription_id, s.billing_period, s.creation_mode,
         coalesce(s.user_id::text, nullif(lower(trim(s.customer_email)),''), nullif(regexp_replace(coalesce(s.customer_cpf,''),'\D','','g'),''), s.subscription_id) as person
  from woovi_subscriptions s
),
entries as (
  select su.person, c.paid_at, c.value_cents from woovi_charges c join subs su using (subscription_id)
  where c.kind='entry' and c.status='COMPLETED'
),
pays as (
  select su.person, c.paid_at, c.value_cents, c.src, su.billing_period from cycles c join subs su using (subscription_id)
)
select 1;
