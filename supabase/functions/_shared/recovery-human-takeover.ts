export interface RecoveryHumanState {
  human_takeover_at?: string | null;
}

export interface RecoverySignals {
  preview?: boolean;
  lite?: boolean;
  taster?: boolean;
  reopen?: boolean;
  escalatedExpired?: boolean;
}

// A tomada explícita independe dos caminhos automáticos; prévia não envia.
export function shouldPauseRecovery(state: RecoveryHumanState | null, signals: RecoverySignals = {}): boolean {
  return signals.preview !== true && Boolean(state?.human_takeover_at);
}

export async function readHumanTakeover(client: any, phones: string[]): Promise<RecoveryHumanState | null> {
  const { data, error } = await client.from('recovery_conversations')
    .select('human_takeover_at').in('phone', phones)
    .not('human_takeover_at', 'is', null).limit(1).maybeSingle();
  if (error) throw error;
  return data;
}

// A gravação precede o envio; tomada existente preserva seu autor e horário.
export async function takeOverBeforeReply(client: any, phone: string, adminId: string, now: string): Promise<void> {
  const { error } = await client.from('recovery_conversations')
    .update({ human_takeover_at: now, human_takeover_by: adminId })
    .eq('phone', phone).is('human_takeover_at', null);
  if (error) throw error;
}
