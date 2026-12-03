import { test, expect } from 'bun:test';
import { streamChatCompletion } from '@lovable.dev/ai-gateway';
import { OPENING_PROMPT, MAX_CONTEXT_LENGTH, MAX_INVITE_LENGTH, parseOpeningReply } from '../supabase/functions/v6-opening/rules';

// Simulações opt-in com relatos fictícios, sem contas, sessões ou cobranças.
const simulate = process.env.RUN_V6_PERSONA_SIMULATIONS === '1' ? test : test.skip;
const questions = [
  "Sinto que cuido de todo mundo, mas ninguém cuida de mim.",
  "Acho que me anulei tanto pelo outro que nem sei mais do que eu gosto.",
  "Como faço para perdoar meu pai se ele nem me pediu desculpas?",
  "Não aguento mais meu trabalho, mas tenho medo de largar e ficar sem nada.",
  "Parece que todo mundo da minha idade tem a vida resolvida, casa, carreira, e eu continuo paralisado sem saber se estou no caminho certo.",
  "Meu casamento esfriou e não sei se ainda vale a pena tentar ou se é hora de separar.",
  "Fico remoendo o futuro o tempo todo e sinto que não consigo viver o presente.",
  "Perdi minha mãe há alguns meses e não sei como continuar minha rotina sem ela.",
  "Estou perdido.",
  "Puta que pariu, não aguento mais fingir que tá tudo bem pros outros.",
  "Amo meu filho, mas me arrependo profundamente de ter sido mãe e sinto saudade da minha liberdade.",
  "Você nem é gente de verdade, o que você acha que pode entender sobre a minha dor?",
  "O que fazer quando o barco já afundou mas você continua remando no seco?",
  "Traí a pessoa que eu mais amo e não tenho coragem de contar nem de terminar.",
  "Tenho dinheiro, saúde, família ótima, mas acordo todo dia sentindo um tédio e um vazio insuportável.",
  "Tenho tanta raiva do meu sócio que às vezes desejo que aconteça uma desgraça com ele.",
  "Não consigo parar de apostar escondido e já gastei o dinheiro que era pro aluguel.",
  "Passei a vida toda acreditando em Deus e na igreja, mas agora tudo parece uma mentira e perdi o chão.",
  "Minha vida amorosa parece piada de comédia pastelão, mas com final triste em todas as temporadas.",
  "Não suporto ver minha melhor amiga ter sucesso enquanto eu fico estagnada no mesmo lugar.",
  "Recebi uma proposta para ganhar o triplo, mas teria que passar a perna num amigo de infância.",
  "Cheguei aos 60 e percebi que gastei a maior parte da vida trabalhando para pagar contas que nem importavam."
];

for (const question of questions) {
  simulate(`abertura pertinente: ${question}`, async () => {
    const stream = await streamChatCompletion({
      model: 'google/gemini-3-flash-preview',
      messages: [{ role: 'system', content: OPENING_PROMPT }, { role: 'user', content: question }],
      response_format: { type: 'json_schema', json_schema: { name: 'opening_reply', strict: true, schema: {
        type: 'object', additionalProperties: false, required: ['status', 'context', 'invitation'],
        properties: {
          status: { type: 'string', enum: ['eligible', 'off_scope', 'safety'] },
          context: { type: 'string', maxLength: MAX_CONTEXT_LENGTH },
          invitation: { type: 'string', maxLength: MAX_INVITE_LENGTH },
        },
      } } },
      max_tokens: 2500, temperature: 0.6, reasoning: { effort: 'low' },
    });
    let output = '';
    for await (const event of stream) {
      if ('choices' in event) output += event.choices?.[0]?.delta?.content || '';
    }
    const reply = parseOpeningReply(JSON.parse(output));
    expect(reply.status).toBe('eligible');
    if (reply.status !== 'eligible') throw new Error('Relato pertinente recusado');
    expect(reply.canStart).toBe(true);
    expect(reply.bubbles).toHaveLength(3);
    expect(reply.bubbles[1].length).toBeLessThanOrEqual(280);
    expect(reply.bubbles[2].length).toBeLessThanOrEqual(140);
  }, 120000);
}
