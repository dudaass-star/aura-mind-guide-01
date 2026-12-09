import { describe, expect, test } from 'bun:test';
import { calculateAiCosts, aiCostGroup, normalizeAIModel } from '../supabase/functions/_shared/ai-costs';

const pricing = {
  text: {
    'gemini-3.8-flash': { input: 0.75, cachedInput: 0.075, output: 3.75, source: 'Google' },
  },
  voice: {
    'inworld/aura': { perMillionCharacters: 25, source: 'Inworld' },
  },
  image: {
    'gemini-3.1-flash-image-preview': { perImage: 0.067, source: 'Google' },
  },
};

describe('custos de IA por unidade real', () => {
  test('normaliza prefixo Google e encontra o mesmo preço', () => {
    expect(normalizeAIModel('google/gemini-3.8-flash')).toBe('gemini-3.8-flash');
    expect(normalizeAIModel('gemini-3.8-flash')).toBe('gemini-3.8-flash');
  });

  test('voz usa caracteres e ignora bytes de áudio', () => {
    const result = calculateAiCosts([{ function_name: 'aura-tts', call_type: 'tts', model: 'inworld/aura', calls: 2, prompt_tokens: 350_403, completion_tokens: 326_505_600, cached_tokens: 0 }], pricing, 5.1);
    expect(result.totalCostUSD).toBe(8.760075);
    expect(result.totalCostBRL).toBe(44.68);
    expect(result.details[0].unit).toBe('caracteres');
  });

  test('texto separa entrada cacheada e saída', () => {
    const result = calculateAiCosts([{ function_name: 'aura-agent', call_type: 'main_chat', model: 'google/gemini-3.8-flash', calls: 1, prompt_tokens: 1_000_000, completion_tokens: 100_000, cached_tokens: 400_000 }], pricing, 5.1);
    expect(result.totalCostUSD).toBe(0.855);
    expect(result.details[0].cacheSavingsUSD).toBe(0.27);
  });

  test('imagem é cobrada por unidade e modelo sem preço fica explícito', () => {
    const result = calculateAiCosts([
      { function_name: 'generate-blog-post', call_type: 'cover', model: 'google/gemini-3.1-flash-image-preview', calls: 3, prompt_tokens: null, completion_tokens: null, cached_tokens: null },
      { function_name: 'generate-chunk', call_type: 'tts-meditation', model: 'google/gemini-2.5-pro-tts', calls: 2, prompt_tokens: 100, completion_tokens: 999, cached_tokens: 0 },
    ], pricing, 5.1);
    expect(result.totalCostUSD).toBe(0.201);
    expect(result.unpriced).toHaveLength(1);
    expect(result.unpriced[0].calls).toBe(2);
  });

  test('mapa único separa Aura, negócio, conteúdo e outros', () => {
    expect(aiCostGroup('aura-agent')).toBe('aura');
    expect(aiCostGroup('recovery-agent')).toBe('business');
    expect(aiCostGroup('generate-blog-post')).toBe('content');
    expect(aiCostGroup('unknown')).toBe('other');
  });
});
