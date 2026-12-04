// Entradas rápidas; a cena concluída permanece disponível para leitura.
export function v6DemoPhase(scene: string, elapsedMs: number): number {
  const thresholds = scene === 'naturalidade'
    ? [350, 950, 1550, 2200, 2800]
    : scene === 'encontros'
      ? [350, 950, 1550, 2150, 2750]
      : scene === 'praticidade'
        ? [350, 950, 1550, 2200]
      : [350, 950, 1550, 2200, 2800];
  return thresholds.filter(threshold => elapsedMs >= threshold).length;
}