import { eligibility, cutoff12Months, type Profile } from './policy.ts';
export interface Store {
  trials(): Promise<Profile[]>;
  inbound(userId: string): Promise<string | null>;
  financiallyProtected(p: Profile): Promise<boolean>;
  fresh(id: string): Promise<Profile | null>;
  remove(p: Profile): Promise<boolean>;
}
export async function cleanup(store: Store, dryRun: boolean, now = new Date()) {
  const breakdown = { ghost_trials: 0, expired_trials: 0, old_canceled: 0 };
  let deleted = 0, preserved = 0, changed = 0;
  const errors: string[] = [];
  const profiles = await store.trials();
  for (const p of profiles) {
    try {
      if (p.status !== 'trial' || !p.user_id) continue;
      const group = eligibility(p, await store.inbound(p.user_id), now);
      if (!group) continue;
      if (await store.financiallyProtected(p)) { preserved++; continue; }
      breakdown[group]++;
      if (dryRun) continue;
      const current = await store.fresh(p.id);
      if (!current?.user_id || current.updated_at !== p.updated_at ||
        eligibility(current, await store.inbound(current.user_id), now) !== group ||
        await store.financiallyProtected(current)) { changed++; continue; }
      if (await store.remove(current)) deleted++; else changed++;
    } catch {
      // Não apagar quando a leitura ou a revalidação falha; sem dados pessoais no log.
      errors.push('Falha ao conferir candidato; perfil preservado');
    }
  }
  return { success: errors.length === 0, dry_run: dryRun, deleted, breakdown,
    candidates: breakdown.ghost_trials + breakdown.expired_trials,
    preserved_financial_or_uncertain: preserved, changed_before_delete: changed,
    errors, cutoff: cutoff12Months(now).toISOString(), ran_at: now.toISOString() };
}
