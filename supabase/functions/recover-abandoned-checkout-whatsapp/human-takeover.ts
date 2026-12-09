import { readHumanTakeover, shouldPauseRecovery } from '../_shared/recovery-human-takeover.ts';
import { normalizeBrazilianPhone } from '../_shared/zapi-client.ts';

// Pulo temporário: nunca fecha uma etapa nem marca contato como enviado.
export async function skipHumanTakeover(client: any, phones: string[], stage: number, sessionId: string | null, dryRun = false, report: any[] = [], label = ''): Promise<boolean> {
  let state;
  try {
    state = await readHumanTakeover(client, phones);
  } catch (error) {
    console.warn(`[WA-RECOVERY ${label}] falha ao ler tomada humana; seguindo fluxo atual:`, error instanceof Error ? error.message : String(error));
    return false;
  }
  const takeoverAt = state?.human_takeover_at;
  if (!takeoverAt || !shouldPauseRecovery(state)) return false;
  if (dryRun) {
    report.push({ stage: label, session_id: sessionId, would_send: false, skip_reason: 'human_takeover' });
    return true;
  }

  console.log(`[WA-RECOVERY ${label}] skipped: human_takeover`);
  const status = `wa_stage_${stage}_skipped`;
  const phoneNormalized = normalizeBrazilianPhone(phones[0] || '');
  try {
    let existingQuery = client.from('checkout_recovery_attempts')
      .select('id')
      .eq('status', status)
      .eq('error_message', 'human_takeover')
      .gt('created_at', takeoverAt);
    if (sessionId) {
      existingQuery = existingQuery.eq('checkout_session_id', sessionId);
    } else {
      existingQuery = existingQuery
        .is('checkout_session_id', null)
        .eq('phone_normalized', phoneNormalized);
    }
    const { data: existing, error: readError } = await existingQuery.limit(1).maybeSingle();
    if (readError) {
      console.warn('[WA-RECOVERY] leitura do pulo humano anterior falhou:', readError.message);
      return true;
    }
    if (existing) return true;

    const { error } = await client.from('checkout_recovery_attempts').insert({
      checkout_session_id: sessionId,
      phone_raw: phones[0] || null,
      phone_normalized: phoneNormalized,
      status,
      error_message: 'human_takeover',
    });
    if (error) console.warn('[WA-RECOVERY] registro do pulo humano falhou:', error.message);
  } catch (error) {
    console.warn('[WA-RECOVERY] falha ao conferir ou registrar pulo humano:', error instanceof Error ? error.message : String(error));
  }
  return true;
}
