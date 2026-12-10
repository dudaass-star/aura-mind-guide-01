import {
  activeContract,
  automaticCase,
  beforeMonths,
  type Case,
  digest,
  email,
  hasPayment,
  latest,
  disputeClosedAt,
  openDispute,
  patchFor,
  phone,
  type Row,
  shouldDelete,
  uniqueContact,
} from "./policy.ts";
import {
  checked,
  contactsMatch,
  contactTables,
  financialTables,
  type Store,
  tableKeys,
  userTables,
} from "./store.ts";
import {
  hmacHex,
  identifierValues,
  REDACTION_PREFIX,
  redactionKey,
  stripTree,
} from "./redaction.ts";
export type Operation = {
  table: string;
  key: string;
  value: string;
  action: "delete" | "update";
  before: Row;
  patch?: Row;
};
export type Plan = {
  kind: Case;
  profile: Row | null;
  contact: Row;
  operations: Operation[];
  files: { bucket: string; name: string }[];
  queues: Row[];
  counts: Row;
  blocked: string[];
  fingerprint: string;
  // Identificadores normalizados, só no manifesto privado; gravados como HMAC antes da mutação.
  identifiers: string[];
  // Disputas guardadas como defesa jurídica na exclusão a pedido, até os 5 anos do marco R2.
  deferred: Row[];
  notes: string[];
};
export const DISPUTE_PREFIX = "dispute:";
const BRT = 10800000;
const fiveYearsAfter = (marker: string) => {
  const d = new Date(Date.parse(marker) - BRT);
  return `${String(d.getUTCDate()).padStart(2, "0")}/${
    String(d.getUTCMonth() + 1).padStart(2, "0")
  }/${d.getUTCFullYear() + 5}`;
};
const evidenceName = (d: Row) => `dispute-${d.dispute_id}.pdf`;
const dedup = (rows: Row[]) =>
  Array.from(new Map(rows.map((r) => [JSON.stringify(r), r])).values());
export async function buildPlan(
  store: Store,
  p: Row,
  kind: Case,
  profiles: Row[],
  schema: Row,
): Promise<Plan> {
  const profile = p.id ? p : null;
  const plan: Plan = {
    kind,
    profile,
    contact: p,
    operations: [],
    files: [],
    queues: [],
    counts: {},
    blocked: [],
    fingerprint: "",
    identifiers: [],
    deferred: [],
    notes: [],
  };
  if (!uniqueContact(p, profiles)) {
    plan.blocked.push("Identidade ausente ou ambígua; preservar");
  }
  if (p.status === "demo") {
    plan.blocked.push("Conta de demonstração preservada");
  }
  if (
    kind === "requested" &&
    !["canceled", "inactive", "trial", "degustacao"].includes(p.status)
  ) plan.blocked.push("Relação ativa ou situação incerta");
  if (plan.blocked.length) {
    plan.fingerprint = await digest(JSON.stringify(plan.blocked));
    return plan;
  }
  const gathered: Record<string, Row[]> = {};
  const add = (table: string, rows: Row[]) =>
    gathered[table] = dedup([...(gathered[table] || []), ...rows]);
  if (profile?.user_id) {
    for (const table of userTables) {
      add(table, await store.read(table, "user_id", profile.user_id));
    }
  }
  if (profile) {
    for (const table of financialTables) {
      add(table, await store.read(table, "user_id", profile.id));
    }
  }
  if (profile) {
    add(
      "retention_offers",
      await store.read("retention_offers", "profile_id", profile.id),
    );
    add(
      "retention_offers",
      await store.read("retention_offers", "profile_user_id", profile.user_id),
    );
    add(
      "dunning_attempts",
      await store.read("dunning_attempts", "profile_user_id", profile.user_id),
    );
    add(
      "support_tickets",
      await store.read("support_tickets", "profile_user_id", profile.user_id),
    );
    add(
      "checkout_access_claims",
      await store.read("checkout_access_claims", "profile_id", profile.id),
    );
    add(
      "portal_access_requests",
      await store.read("portal_access_requests", "profile_id", profile.id),
    );
    add(
      "demo_access_invites",
      await store.read("demo_access_invites", "profile_id", profile.id),
    );
    add(
      "failed_message_log",
      await store.read("failed_message_log", "user_id", profile.user_id),
    );
  }
  // Colisões não autorizam busca destrutiva por contato. O bloqueio vale para o plano inteiro.
  if (!plan.blocked.length) {
    for (const table of contactTables) {
      const rows = store.contact
        ? await store.contact(table, p, schema[table] || {})
        : await store.read(table);
      add(table, rows.filter((r) => contactsMatch(r, p)));
    }
  }
  if (!plan.blocked.length) {
    for (const table of financialTables) {
      add(
        table,
        (store.contact
          ? await store.contact(table, p, schema[table] || {})
          : await store.read(table)).filter((r) => contactsMatch(r, p)),
      );
    }
  }
  const finance = financialTables.flatMap((t) => gathered[t] || []);
  if (profile && finance.some((r) => r.user_id && r.user_id !== profile.id)) {
    plan.blocked.push("Pagamento pertence a outra identidade; preservar");
  }
  for (
    const table of [
      "woovi_subscriptions",
      "asaas_pix_authorizations",
      "inter_pix_recurrences",
    ]
  ) {
    if ((gathered[table] || []).some(activeContract)) {
      plan.blocked.push("Mandato ativo ou não comprovadamente encerrado");
    }
  }
  const disputes = await store.read("woovi_disputes");
  const owned = disputes.filter((r) =>
    profile &&
    (r.profile_id === profile.id || r.user_id === profile.user_id ||
      finance.some((f) => f.id === r.charge_id))
  );
  if (owned.some(openDispute)) {
    plan.blocked.push("Disputa aberta ou encerramento não comprovado");
  }
  // Disputas seguem os 5 anos contados do mais recente entre o marco R2 (pagamento ou
  // cancelamento) e o encerramento da disputa; nunca antes. Vencidas, em R2 são anonimizadas e
  // as evidências apagadas; antes disso ficam guardadas como defesa jurídica.
  const paidDates = finance.flatMap((r) => [r.paid_at, r.entry_paid_at]);
  if (["identity_5y", "requested"].includes(kind) && owned.length) {
    const base = latest([
      p.canceled_at || (kind === "requested" ? new Date().toISOString() : null),
      ...paidDates,
    ]);
    const now = new Date();
    const files = kind === "identity_5y"
      ? await store.storage("dispute-evidence", "")
      : [];
    const due: Row[] = [];
    for (const d of owned) {
      const marker = latest([base, disputeClosedAt(d)])!;
      if (kind === "identity_5y" && beforeMonths(marker, now, 60)) due.push(d);
      else plan.deferred.push({ id: d.id, marker });
    }
    if (due.length) {
      add("woovi_disputes", due);
      for (const d of due) {
        if (files.some((f) => f.name === evidenceName(d))) {
          plan.files.push({ bucket: "dispute-evidence", name: evidenceName(d) });
        }
      }
    }
    if (plan.deferred.length) {
      const until = latest(plan.deferred.map((d) => d.marker))!;
      plan.counts["woovi_disputes:preserved"] = plan.deferred.length;
      plan.notes.push(
        `${plan.deferred.length} disputa(s) encerrada(s) e evidências guardadas como defesa jurídica até ${
          fiveYearsAfter(until)
        }; depois seguem a anonimização de 5 anos.`,
      );
    }
  }
  const snapshots = await store.read("admin_billing_provider_snapshots");
  const references = new Set(
    finance.flatMap(
      (r) => [
        r.subscription_id,
        r.asaas_customer_id,
        r.id_rec,
        r.txid,
        r.asaas_payment_id,
      ],
    ).filter(Boolean),
  );
  function matches(value: unknown): boolean {
    if (!value || typeof value !== "object") return false;
    if (Array.isArray(value)) return value.some(matches);
    const r = value as Row;
    return (profile &&
      [r.user_id, r.profile_user_id, r.profile_id].some((v) =>
        v && [profile.user_id, profile.id].includes(v)
      )) ||
      contactsMatch(r, p) ||
      Object.values(r).some((v) =>
        typeof v === "string" && references.has(v)
      ) || Object.values(r).some(matches);
  }
  const stripeRelated = snapshots.some((r) => matches(r.installments));
  if (
    kind === "unpaid_12m" &&
    (finance.length || stripeRelated ||
      hasPayment([p, ...(gathered.taster_offers || [])]) ||
      (gathered.dunning_attempts || []).length ||
      (gathered.retention_offers || []).length || p.asaas_customer_id)
  ) {
    plan.blocked.push(
      "Pagamento ou vínculo financeiro; não é lead comprovadamente nunca pagante",
    );
  }
  if (
    ["requested", "identity_5y", "content_12m"].includes(kind) && stripeRelated
  ) {
    // Cobertura local parcial: assinatura sem estado final comprovado bloqueia o pedido.
    const scan = (v: unknown): Row[] =>
      Array.isArray(v)
        ? v.flatMap(scan)
        : v && typeof v === "object"
        ? [v as Row, ...Object.values(v).flatMap(scan)]
        : [];
    const subscriptions = snapshots.flatMap((r) => scan(r.installments)).filter(
      (r) => String(r.id || "").startsWith("sub_") && matches(r),
    );
    if (!subscriptions.length || subscriptions.some(activeContract)) {
      plan.blocked.push(
        "Assinatura de cartão ativa ou cobertura local insuficiente",
      );
    }
  }
  const checkouts = gathered.checkout_sessions || [];
  for (const c of checkouts) {
    add(
      "checkout_recovery_attempts",
      await store.read(
        "checkout_recovery_attempts",
        "checkout_session_id",
        c.id,
      ),
    );
    add(
      "checkout_access_claims",
      await store.read("checkout_access_claims", "checkout_session_id", c.id),
    );
    add(
      "taster_offers",
      await store.read("taster_offers", "checkout_session_id", c.id),
    );
  }
  for (const t of gathered.support_tickets || []) {
    for (
      const child of [
        "support_ticket_messages",
        "support_ticket_drafts",
        "support_ticket_actions",
      ]
    ) add(child, await store.read(child, "ticket_id", t.id));
    add(
      "support_kb_gaps",
      await store.read("support_kb_gaps", "source_ticket_id", t.id),
    );
  }
  for (const s of gathered.sessions || []) {
    add(
      "session_coverage_analyses",
      await store.read("session_coverage_analyses", "session_id", s.id),
    );
  }
  for (const o of gathered.retention_offers || []) {
    add(
      "retention_offer_events",
      await store.read("retention_offer_events", "offer_id", o.id),
    );
  }
  for (const m of gathered.movement_members || []) {
    add(
      "movement_recognitions",
      await store.read("movement_recognitions", "member_id", m.id),
    );
    add(
      "movement_referrals",
      await store.read("movement_referrals", "member_id", m.id),
    );
  }
  if (profile) {
    add(
      "movement_referrals",
      await store.read(
        "movement_referrals",
        "referred_user_id",
        profile.user_id,
      ),
    );
  }
  const snapshotIdentifiers: string[] = [];
  if (kind !== "content_12m") {
    for (
      const table of [
        "woovi_webhook_events",
        "inter_webhook_events",
        "checkout_funnel_events",
      ]
    ) add(table, (await store.read(table)).filter(matches));
    for (const s of snapshots) {
      if (!matches(s.installments)) continue;
      // Retira apenas objetos relativos ao titular; fatos não pessoais continuam no snapshot.
      const direct = (r: Row) => {
        const hit = contactsMatch(r, p) ||
          Boolean(
            profile && [r.user_id, r.profile_user_id, r.profile_id].some((v) =>
              v && [profile.user_id, profile.id].includes(v)
            ),
          ) ||
          Boolean(
            profile && r.metadata && typeof r.metadata === "object" &&
              [r.metadata.user_id, r.metadata.profile_id].some((v) =>
                v && [profile.user_id, profile.id].includes(v)
              ),
          );
        if (hit) {
          snapshotIdentifiers.push(...identifierValues(r));
          if (String(r.id || "").startsWith("cus_")) {
            snapshotIdentifiers.push(`r:${r.id}`);
          }
        }
        return hit;
      };
      if (references.has(s.id)) snapshotIdentifiers.push(`r:${s.id}`);
      plan.operations.push({
        table: "admin_billing_provider_snapshots",
        key: "id",
        value: s.id,
        action: "update",
        before: s,
        patch: {
          installments: await stripTree(
            s.installments,
            direct,
            references.has(s.id),
          ),
        },
      });
    }
  }
  const interaction = latest([
    p.created_at,
    p.last_user_message_at,
    p.last_message_date ? `${p.last_message_date}T00:00:00-03:00` : null,
    ...Object.values(gathered).flatMap((rows) =>
      rows.filter((r) => r.role === "user" || r.direction === "inbound").map(
        (r) => r.created_at,
      )
    ),
    ...[
      ...(gathered.recovery_conversations || []),
      ...(gathered.support_tickets || []),
    ].map((r) => r.last_inbound_at),
  ]);
  if (kind === "unpaid_12m" && !beforeMonths(interaction, new Date(), 12)) {
    plan.blocked.push("Interação recente; preservar");
  }
  for (const [table, rows] of Object.entries(gathered)) {
    if (
      kind === "content_12m" && !userTables.includes(table) &&
      table !== "session_coverage_analyses" && table !== "failed_message_log"
    ) continue;
    for (const row of rows) {
      const key = tableKeys[table] || "id";
      const patch = patchFor(table, row, schema[table] || {}, kind);
      if (
        shouldDelete(table, kind) ||
        (kind === "requested" && schema[table]?.user_id?.nullable === false &&
          !financialTables.includes(table))
      ) {
        plan.operations.push({
          table,
          key,
          value: String(row[key]),
          action: "delete",
          before: row,
        });
      } else if (Object.keys(patch).length) {
        plan.operations.push({
          table,
          key,
          value: String(row[key]),
          action: "update",
          before: row,
          patch,
        });
      }
    }
  }
  if (profile) {
    if (["requested", "unpaid_12m"].includes(kind)) {
      plan.operations.push({
        table: "profiles",
        key: "id",
        value: profile.id,
        action: "delete",
        before: profile,
      });
    } else {plan.operations.push({
        table: "profiles",
        key: "id",
        value: profile.id,
        action: "update",
        before: profile,
        patch: patchFor("profiles", profile, schema.profiles, kind),
      });}
  }
  if (profile?.user_id) {
    for (const bucket of ["chat-audios", "aura-tts-audios"]) {
      for (const file of await store.storage(bucket, profile.user_id)) {
        if (!file.id) {
          plan.blocked.push("Pasta de áudio inesperada; preservar");
          continue;
        }
        plan.files.push({ bucket, name: `${profile.user_id}/${file.name}` });
      }
    }
  }
  if (kind !== "content_12m") {
    for (const t of gathered.support_tickets || []) {
      for (const file of await store.storage("support-attachments", t.id)) {
        if (!file.id) {
          plan.blocked.push("Pasta de anexo inesperada; preservar");
          continue;
        }
        plan.files.push({
          bucket: "support-attachments",
          name: `${t.id}/${file.name}`,
        });
      }
    }
  }
  if (kind !== "content_12m") {
    plan.queues = checked(
      await store.db.rpc("data_retention_queue_items", {
        _uid: profile?.user_id || null,
        _email: email(p.email) || null,
        _phone: phone(p.phone) || null,
      }),
    ) || [];
  }
  if (["identity_5y", "requested"].includes(kind)) {
    plan.identifiers = Array.from(
      new Set([
        ...identifierValues({
          email: p.email,
          phone: p.phone,
          cpf: p.cpf,
          stripe_customer_id: p.stripe_customer_id,
          asaas_customer_id: p.asaas_customer_id,
        }),
        ...(profile ? [`r:${profile.id}`] : []),
        ...(profile?.user_id ? [`r:${profile.user_id}`] : []),
        ...[
          ...financialTables,
          "checkout_sessions",
          "taster_offers",
          "dunning_attempts",
          "retention_offers",
          "woovi_disputes",
        ].flatMap((t) => (gathered[t] || []).flatMap(identifierValues)),
        ...owned.flatMap(identifierValues),
        ...snapshotIdentifiers,
      ]),
    ).sort();
  }
  for (const op of plan.operations) {
    const k = `${op.table}:${op.action}`;
    plan.counts[k] = (plan.counts[k] || 0) + 1;
  }
  for (const file of plan.files) {
    const k = `${file.bucket}:files`;
    plan.counts[k] = (plan.counts[k] || 0) + 1;
  }
  plan.counts.queue_items = plan.queues.length;
  // Filhos antes dos pais evitam dependência em cascatas e contagens duplicadas.
  const parents = [
    "retention_offers",
    "checkout_sessions",
    "support_tickets",
    "movement_members",
    "sessions",
    "profiles",
  ];
  plan.operations.sort((a, b) =>
    (parents.indexOf(a.table) + 1) - (parents.indexOf(b.table) + 1)
  );
  if (plan.operations.length > 10000) {
    plan.blocked.push(
      "Volume acima do limite transacional; preservar para processamento específico",
    );
  }
  plan.fingerprint = await digest(
    JSON.stringify({
      kind,
      profile,
      operations: plan.operations,
      files: plan.files,
      queues: plan.queues,
      blocked: plan.blocked,
      identifiers: plan.identifiers,
      deferred: plan.deferred.map((d) => d.id),
    }),
  );
  return plan;
}
export async function executePlan(
  store: Store,
  plan: Plan,
  adminId: string | null,
): Promise<void> {
  if (plan.blocked.length) throw Error("Plano bloqueado; preservar");
  const key = await digest(
    JSON.stringify([
      plan.profile?.id,
      email(plan.contact.email),
      phone(plan.contact.phone),
      plan.kind,
    ]),
  );
  const existing = await store.state(key);
  if (
    existing?.manifest?.fingerprint &&
    existing.manifest.fingerprint !== plan.fingerprint
  ) throw Error("Manifesto mudou; revisão necessária");
  checked(
    await store.db.from("data_retention_states").upsert({
      subject_key: key,
      profile_id: plan.profile?.id || null,
      manifest: { ...plan, adminId },
    }, { onConflict: "subject_key" }),
  );
  await rememberRedaction(store, plan);
  // Cada operação de banco compara a imagem anterior e o perfil sob bloqueio na mesma transação.
  checked(
    await store.db.rpc("data_retention_apply", {
      _profile_id: plan.profile?.id || null,
      _expected_profile: plan.profile,
      _operations: plan.operations,
    }),
  );
  await finishManifest(store, key, { ...plan, adminId, database_done: true });
}
/** Registra os HMACs e as disputas guardadas antes da mutação; sem chave, nada é alterado. */
export async function rememberRedaction(store: Store, plan: Plan) {
  const now = new Date().toISOString();
  if (plan.identifiers.length) {
    const secret = redactionKey();
    if (!secret) throw Error("Chave de proteção ausente; preservar");
    const rows = [];
    for (const v of plan.identifiers) {
      rows.push({
        subject_key: REDACTION_PREFIX + await hmacHex(secret, v),
        profile_id: null,
        first_observed_at: now,
        manifest: {},
      });
    }
    checked(
      await store.db.from("data_retention_states").upsert(rows, {
        onConflict: "subject_key",
      }),
    );
  }
  if (plan.deferred.length) {
    checked(
      await store.db.from("data_retention_states").upsert(
        plan.deferred.map((d) => ({
          subject_key: DISPUTE_PREFIX + d.id,
          profile_id: null,
          manifest: { marker: d.marker },
        })),
        { onConflict: "subject_key" },
      ),
    );
  }
}
export async function finishManifest(
  store: Store,
  key: string,
  manifest: Row,
): Promise<void> {
  if (!manifest.database_done) {
    throw Error("Manifesto requer nova validação de banco");
  }
  // Conferir antes de cada efeito externo: a pessoa pode voltar durante a reconciliação.
  const revalidate = async () => {
    if (
      manifest.profile?.id &&
      !["requested", "unpaid_12m"].includes(manifest.kind)
    ) {
      const current =
        (await store.read("profiles", "id", manifest.profile.id))[0];
      if (current?.status !== "canceled") {
        throw Error("Cliente voltou; preservar arquivos");
      }
    }
  };
  await revalidate();
  for (const file of manifest.files || []) {
    await revalidate();
    checked(await store.db.storage.from(file.bucket).remove([file.name]));
  }
  for (const item of manifest.queues || []) {
    checked(
      await store.db.rpc("data_retention_delete_queue_item", {
        _queue: item.queue,
        _archive: item.archive,
        _id: item.msg_id,
        _before: item.message,
      }),
    );
  }
  const uid = manifest.profile?.user_id;
  if (
    uid && ["requested", "unpaid_12m", "identity_5y"].includes(manifest.kind)
  ) {
    await revalidate();
    // Remover o login elimina também identidades OAuth e metadata; update parcial não garante isso.
    const result = await store.db.auth.admin.deleteUser(uid);
    if (
      result.error &&
      !["user_not_found", "404"].includes(
        String(result.error.code || result.error.status),
      )
    ) throw Error("Falha ao remover login; manifesto preservado");
  }
  checked(
    await store.db.from("data_erasure_audits").insert({
      admin_id: manifest.adminId || null,
      counts: manifest.counts,
    }),
  );
  checked(
    await store.db.from("data_retention_states").delete().eq(
      "subject_key",
      key,
    ),
  );
}
export async function runRetention(
  store: Store,
  dryRun: boolean,
  now = new Date(),
) {
  const profiles = await store.profiles();
  const result: Row = {
    success: true,
    dry_run: dryRun,
    ran_at: now.toISOString(),
    deleted: 0,
    candidates: 0,
    breakdown: {
      content_12m: 0,
      identity_5y: 0,
      unpaid_12m: 0,
      requested: 0,
      ghost_trials: 0,
      expired_trials: 0,
      old_canceled: 0,
      disputes_5y: 0,
    },
    deferred_disputes: 0,
    records: {},
    canceled_without_date:
      profiles.filter((p) => p.status === "canceled" && !p.canceled_at).length,
    preserved: 0,
    errors: [],
    pending_manifests: 0,
  };
  let schema: Row | null = null;
  for (const p of profiles) {
    try {
      const state = p.status === "canceled" && !p.canceled_at
        ? await store.state(`clock:${p.id}`)
        : null;
      const interaction = latest([
        p.created_at,
        p.last_user_message_at,
        p.last_message_date ? `${p.last_message_date}T00:00:00-03:00` : null,
      ]);
      let kind = automaticCase(
        p,
        now,
        state?.first_observed_at || null,
        null,
        interaction,
      );
      if (!kind) {
        if (!dryRun && p.status === "canceled" && !p.canceled_at && !state) {
          checked(
            await store.db.from("data_retention_states").insert({
              subject_key: `clock:${p.id}`,
              profile_id: p.id,
            }),
          );
        }
        continue;
      }
      const inbound = p.user_id ? await store.inbound(p.user_id) : [];
      kind = automaticCase(
        p,
        now,
        state?.first_observed_at || null,
        null,
        latest([interaction, ...inbound.map((r) => r.created_at)]),
      );
      if (!kind) continue;
      schema ||= await store.schema();
      const plan = await buildPlan(store, p, kind, profiles, schema);
      if (kind === "identity_5y") {
        const paid = plan.operations.flatMap(
          (op) => [op.before.paid_at, op.before.entry_paid_at],
        );
        if (
          !beforeMonths(
            latest([p.canceled_at, state?.first_observed_at, ...paid]),
            now,
            60,
          )
        ) {
          result.preserved++;
          continue;
        }
      }
      if (plan.blocked.length) {
        result.preserved++;
        continue;
      }
      result.breakdown[kind]++;
      result.candidates++;
      if (kind === "unpaid_12m") {
        result.breakdown[
          p.last_user_message_at || inbound.length
            ? "expired_trials"
            : "ghost_trials"
        ]++;
      }
      for (const [k, v] of Object.entries(plan.counts)) {
        result.records[k] = (result.records[k] || 0) + Number(v);
      }
      if (!dryRun) {
        await executePlan(store, plan, null);
        result.deleted += ["unpaid_12m"].includes(kind) ? 1 : 0;
      }
    } catch {
      result.success = false;
      result.errors.push(
        "Falha de leitura ou revalidação; candidato preservado",
      );
    }
  }
  // Contatos externos: primeiro filtrar por idade; depois conferir toda a identidade e a última interação.
  const cutoff = new Date(now);
  cutoff.setUTCFullYear(cutoff.getUTCFullYear() - 1);
  const seen = new Set<string>();
  for (
    const table of Array.from(
      new Set([...contactTables, "meta_identity_cache"]),
    )
  ) {
    try {
      for (const row of await store.older(table, cutoff.toISOString())) {
        const target = {
          email: row.email || row.email_normalized || row.customer_email ||
            row.recipient_email,
          phone: row.phone || row.phone_normalized || row.phone_raw ||
            row.phone_resolved,
          created_at: row.created_at,
          last_user_message_at: row.last_inbound_at,
        };
        const id = email(target.email) || phone(target.phone);
        if (!id || seen.has(id)) continue;
        seen.add(id);
        if (profiles.some((p) => contactsMatchLocal(p, target))) continue;
        schema ||= await store.schema();
        const plan = await buildPlan(
          store,
          target,
          "unpaid_12m",
          profiles,
          schema,
        );
        if (plan.blocked.length) {
          result.preserved++;
          continue;
        }
        result.breakdown.unpaid_12m++;
        result.candidates++;
        for (const [k, v] of Object.entries(plan.counts)) {
          result.records[k] = (result.records[k] || 0) + Number(v);
        }
        if (!dryRun) await executePlan(store, plan, null);
      }
    } catch {
      result.success = false;
      result.errors.push("Falha ao conferir contato externo; preservado");
    }
  }
  const pending = await store.read("data_retention_states");
  result.unresolved_social =
    (await store.older("instagram_interactions", cutoff.toISOString())).length;
  for (
    const state of pending.filter((s) =>
      String(s.subject_key).startsWith(DISPUTE_PREFIX)
    )
  ) {
    result.deferred_disputes++;
    try {
      if (!beforeMonths(state.manifest?.marker, now, 60)) continue;
      const id = String(state.subject_key).slice(DISPUTE_PREFIX.length);
      const row = (await store.read("woovi_disputes", "id", id))[0];
      if (row && openDispute(row)) {
        result.preserved++;
        continue;
      }
      // Encerramento registrado depois do marco guardado adia o prazo; nunca antecipa.
      if (
        row &&
        !beforeMonths(latest([state.manifest?.marker, disputeClosedAt(row)]), now, 60)
      ) continue;
      result.breakdown.disputes_5y++;
      result.candidates++;
      if (dryRun) continue;
      schema ||= await store.schema();
      if (row) {
        const patch = patchFor(
          "woovi_disputes",
          row,
          schema.woovi_disputes || {},
          "identity_5y",
        );
        if (Object.keys(patch).length) {
          checked(
            await store.db.rpc("data_retention_apply", {
              _profile_id: null,
              _expected_profile: null,
              _operations: [{
                table: "woovi_disputes",
                key: "id",
                value: id,
                action: "update",
                before: row,
                patch,
              }],
            }),
          );
        }
        checked(
          await store.db.storage.from("dispute-evidence").remove([
            evidenceName(row),
          ]),
        );
      }
      checked(
        await store.db.from("data_retention_states").delete().eq(
          "subject_key",
          state.subject_key,
        ),
      );
    } catch {
      result.success = false;
      result.errors.push("Disputa guardada não concluída; preservada");
    }
  }
  for (const state of pending.filter((s) => s.manifest?.fingerprint)) {
    result.pending_manifests++;
    if (!state.manifest.database_done) {
      result.success = false;
      result.errors.push(
        "Manifesto exige revalidação; nenhuma etapa externa autorizada",
      );
      continue;
    }
    if (!dryRun) {
      try {
        await finishManifest(store, state.subject_key, state.manifest);
      } catch {
        result.success = false;
        result.errors.push("Manifesto pendente; reconciliação não concluída");
      }
    }
  }
  return result;
}
const contactsMatchLocal = (p: Row, t: Row) =>
  Boolean(
    (email(t.email) && email(p.email) === email(t.email)) ||
      (phone(t.phone) && phone(p.phone) === phone(t.phone)),
  );
