// Repassa apenas avisos de negócio revisados, nunca detalhes internos do provedor.
const notices = new Map([
  ["Já existe uma autorização válida para outra escolha. Aguarde a expiração antes de gerar uma nova.", 409],
  ["Sua assinatura mudou. Atualize a tela antes de tentar a troca novamente.", 409],
  ["Sua autorização ainda está sendo preparada. Tente novamente em alguns segundos.", 409],
  ["Esta autorização já foi aprovada ou paga. Atualize seu plano antes de tentar novamente.", 409],
  ["Sua autorização está sendo atualizada. Tente novamente em alguns segundos.", 409],
  ["Link inválido ou expirado", 400],
  ["CPF do cadastro não encontrado — fale com o suporte", 400],
]);

export async function pixPlanChangeError(data: unknown, error: unknown) {
  let body = data as { error?: unknown } | null;
  const context = (error as { context?: Response } | null)?.context;
  if (context instanceof Response) {
    try { body = await context.clone().json(); } catch { /* Resposta sem JSON usa aviso seguro. */ }
  }
  const message = body?.error;
  if (typeof message === "string" && notices.has(message)) return { message, status: notices.get(message)! };
  return { message: "Não foi possível gerar a autorização de PIX agora. Tente novamente em instantes. Se continuar, abra o suporte no App.", status: 502 };
}