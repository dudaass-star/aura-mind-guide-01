export const AI_FUNCTION_GROUPS = {
  aura: [
    'aura-agent', 'aura-tts', 'conversation-followup', 'deliver-trial-insight',
    'pattern-analysis', 'session-extractor', 'schedule-tag-extractor',
    'analyze-session-coverage', 'extract-user-themes', 'generate-monthly-letter',
    'generate-thematic-snapshots', 'generate-user-portrait', 'curate-monthly-milestones',
    'weekly-report', 'monthly-report',
  ],
  business: [
    'recovery-agent', 'support-agent', 'support-kb-embed', 'support-kb-search',
    'portal-support-chat', 'recover-stuck-users', 'execute-scheduled-tasks', 'instagram-agent',
  ],
  content: ['generate-blog-post', 'generate-chunk', 'generate-meditation-audio'],
} as const;

export type AICostGroupKey = keyof typeof AI_FUNCTION_GROUPS | 'other';
export type TextPrice = { input: number; cachedInput: number; output: number; source: string };
export type VoicePrice = { perMillionCharacters: number; source: string };
export type ImagePrice = { perImage: number; source: string };
export type AIPricingConfig = {
  text: Record<string, TextPrice>;
  voice: Record<string, VoicePrice>;
  image: Record<string, ImagePrice>;
};

export type AIUsageAggregate = {
  function_name: string;
  call_type: string;
  model: string;
  calls: number;
  prompt_tokens: number | null;
  completion_tokens: number | null;
  cached_tokens: number | null;
};

export function normalizeAIModel(model: string) {
  const normalized = model.trim().toLowerCase();
  return normalized.startsWith('google/') ? normalized.slice('google/'.length) : normalized;
}

export function aiCostGroup(functionName: string): AICostGroupKey {
  for (const [group, functions] of Object.entries(AI_FUNCTION_GROUPS)) {
    if ((functions as readonly string[]).includes(functionName)) return group as AICostGroupKey;
  }
  return 'other';
}

const round = (value: number, digits = 6) => {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
};

export function calculateAiCosts(rows: AIUsageAggregate[], pricing: AIPricingConfig, usdToBrl: number) {
  const details = rows.map((row) => {
    const model = normalizeAIModel(row.model || '');
    const group = aiCostGroup(row.function_name);
    const calls = Number(row.calls) || 0;
    const prompt = Number(row.prompt_tokens) || 0;
    const completion = Number(row.completion_tokens) || 0;
    const cached = Number(row.cached_tokens) || 0;
    const textPrice = pricing.text?.[model];
    const voicePrice = pricing.voice?.[model];
    const imagePrice = pricing.image?.[model];
    let costUSD = 0;
    let cacheSavingsUSD = 0;
    let unit = 'tokens';
    let priceUsed: string | null = null;

    if (voicePrice) {
      unit = 'caracteres';
      costUSD = prompt / 1_000_000 * voicePrice.perMillionCharacters;
      priceUsed = `US$ ${voicePrice.perMillionCharacters}/1M caracteres`;
    } else if (imagePrice) {
      unit = 'imagens';
      costUSD = calls * imagePrice.perImage;
      priceUsed = `US$ ${imagePrice.perImage}/imagem`;
    } else if (textPrice) {
      const nonCached = Math.max(0, prompt - cached);
      const inputCost = nonCached / 1_000_000 * textPrice.input + cached / 1_000_000 * textPrice.cachedInput;
      costUSD = inputCost + completion / 1_000_000 * textPrice.output;
      cacheSavingsUSD = prompt / 1_000_000 * textPrice.input - inputCost;
      priceUsed = `US$ ${textPrice.input}/${textPrice.cachedInput}/${textPrice.output} por 1M tokens (entrada/cache/saída)`;
    }

    return {
      ...row,
      model,
      group,
      unit,
      priceUsed,
      priced: Boolean(priceUsed),
      costUSD: round(costUSD),
      costBRL: round(costUSD * usdToBrl, 2),
      cacheSavingsUSD: round(cacheSavingsUSD),
      source: voicePrice?.source ?? imagePrice?.source ?? textPrice?.source ?? null,
    };
  });

  const groups = (['aura', 'business', 'content', 'other'] as AICostGroupKey[]).map((key) => {
    const items = details.filter((detail) => detail.group === key);
    return {
      key,
      costUSD: round(items.reduce((sum, item) => sum + item.costUSD, 0)),
      costBRL: round(items.reduce((sum, item) => sum + item.costUSD * usdToBrl, 0), 2),
      calls: items.reduce((sum, item) => sum + item.calls, 0),
      details: items,
    };
  });
  const totalCostUSD = round(details.reduce((sum, item) => sum + item.costUSD, 0));
  return {
    groups,
    details,
    unpriced: details.filter((item) => !item.priced),
    totalCostUSD,
    totalCostBRL: round(totalCostUSD * usdToBrl, 2),
    totalCacheSavingsUSD: round(details.reduce((sum, item) => sum + item.cacheSavingsUSD, 0)),
  };
}
