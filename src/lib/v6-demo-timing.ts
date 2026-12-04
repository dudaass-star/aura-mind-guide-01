// Entradas rápidas; a cena concluída permanece disponível para leitura.
export function v6DemoPhase(scene: string, elapsedMs: number): number {
  const thresholds = scene === 'naturalidade'
    ? [250, 800, 1250, 1900, 2250, 3000]
    : scene === 'encontros'
      ? [350, 950, 1550, 2150, 2750]
      : [800, 1600, 2800];
  return thresholds.filter(threshold => elapsedMs >= threshold).length;
}