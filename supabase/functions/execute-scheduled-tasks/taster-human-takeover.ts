import { readHumanTakeover, shouldPauseRecovery } from '../_shared/recovery-human-takeover.ts';

// Falha de leitura não interrompe o lembrete; a tomada confirmada cancela o toque.
export async function shouldSkipTasterForHuman(client: any, phones: string[]): Promise<boolean> {
  try {
    return shouldPauseRecovery(await readHumanTakeover(client, phones));
  } catch (error) {
    console.warn('[TASTER] falha ao ler tomada humana; seguindo fluxo atual:', error instanceof Error ? error.message : String(error));
    return false;
  }
}
