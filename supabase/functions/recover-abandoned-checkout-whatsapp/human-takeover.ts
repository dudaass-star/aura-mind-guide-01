import { readHumanTakeover, shouldPauseRecovery } from '../_shared/recovery-human-takeover.ts';

// Pulo temporário: nunca fecha uma etapa nem marca contato como enviado.
export async function skipHumanTakeover(client: any, phones: string[], stage: number, sessionId: string | null, dryRun = false, report: any[] = [], label = ''): Promise<boolean> {
  if (!shouldPauseRecovery(await readHumanTakeover(client, phones))) return false;
  if (dryRun) {
    report.push({ stage: label, session_id: sessionId, would_send: false, skip_reason: 'human_takeover' });
  } else {
    console.log(`[WA-RECOVERY ${label}] skipped: human_takeover`);
    const { error } = await client.from('checkout_recovery_attempts').insert({
      checkout_session_id: sessionId,
      phone_raw: phones[0] || null,
      phone_normalized: phones[0] || null,
      status: `wa_stage_${stage}_skipped`,
      error_message: 'human_takeover',
    });
    if (error) console.warn('[WA-RECOVERY] registro do pulo humano falhou:', error.message);
  }
  return true;
}
