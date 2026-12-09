// Gera o "retrato" curado do usuário para a aba Sobre você do /meu-espaco.
// Lê user_insights + session_themes + profiles, manda pro Gemini Flash com
// schema estruturado e grava em user_portraits. Reaproveita cache via hash.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.4";
import { z } from "npm:zod@3.25.76";
import { recordAIUsage } from "../_shared/ai-usage.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_ROLE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY")!;

const PORTRAIT_CACHE_HOURS = 24 * 7;
// Bump quando mudar prompt/normalize pra invalidar caches antigos.
const PROMPT_VERSION = "v4-2026-11-12";

type Insight = {
  category: string;
  key: string | null;
  value: string | null;
  importance: number | null;
  last_mentioned_at: string | null;
};

async function md5(text: string): Promise<string> {
  const buf = new TextEncoder().encode(text);
  const hash = await crypto.subtle.digest("SHA-256", buf);
  return Array.from(new Uint8Array(hash)).slice(0, 12)
    .map((b) => b.toString(16).padStart(2, "0")).join("");
}

function buildPrompt(name: string | null, insights: Insight[], themes: any[], corrections: string[]): string {
  const insightLines = insights
    .map((i) => `- [${i.category}] ${i.key ?? "—"}: ${i.value ?? ""} (importância ${i.importance ?? 0})`)
    .join("\n");
  const themeLines = themes
    .map((t) => `- ${t.theme_name} (${t.status}, ${t.session_count}x)`)
    .join("\n");

  const correctionLines = corrections.map((text) => `- ${text}`).join("\n");
  return `Você é a Aura escrevendo um RETRATO pessoal do usuário ${name ?? "(sem nome)"} pra ele mesmo ler no aplicativo.

REGRAS DUROS:
- Português Brasil, informal, voz da Aura ("eu percebi", "você costuma")
- Só use o que está nos dados abaixo. NUNCA invente fato, nome ou evento.
- Toda leitura de padrão é uma HIPÓTESE a ser confirmada pelo usuário. Escreva padrões com linguagem aberta, como "Talvez você..." ou "Parece que...", nunca como diagnóstico ou verdade fechada.
- CORREÇÕES DO USUÁRIO têm prioridade absoluta. Não repita conteúdo removido e use a versão corrigida no lugar da leitura anterior.
- AGRUPE entradas semanticamente parecidas em UM item (ex: "Padrão de comportamento: adiamento" + "Comportamento: adiamento" viram um só)
- DESCARTE entradas operacionais, fragmentos sem sentido ("Comida: felicidade", "Sorvete: resolveu conflito" só entra se virar uma frase real), keys soltas como "fazer"/"sentir"/"acao"
- Cada item de o_que_te_move/padroes/preferencias deve ser UMA FRASE inteira humana, sem rótulo-chave artificial
- Máx 4 itens por seção. Menos é mais.
- Se não tem sinal pra uma seção, devolve array vazio. Não invente.
- NUNCA copie falas do usuário. Tudo é escrito pela Aura em 2ª pessoa ("você"); jamais em 1ª pessoa do usuário ("eu", "meu", "minha", "estou", "sinto").
- "names" só recebe nomes próprios reais. Papéis (mãe, esposa), sinônimos e pronomes ("ele") ficam fora; se não houver nome, devolve [].
- "intro": 1 frase curta (até 140 char) sintetizando quem é a pessoa hoje, usando somente fatos presentes nos dados recebidos.
- "pessoas": SÓ relações humanas reais da vida do usuário (família, parceira, filhos, amigos, colegas, terapeuta humano).
  * NUNCA inclua: "Aura", "aura", "mentor" (referência à própria IA), "terapeuta" (quando se referir à Aura), "coach", "assistente", "IA", "bot".
  * A "nota" deve ser um TRAÇO RELACIONAL ESTÁVEL (papel, dinâmica recorrente, característica duradoura). Ex bom: "parceira de longa data, com quem ele evita falar de planos". Ex RUIM: "ficou brava com o débito automático" (evento isolado, fofoca de um dia).
  * Se a pessoa não tem nome próprio E não tem nota relacional estável válida, DESCARTE a entrada inteira.
- "padroes": SÓ padrões da VIDA do usuário (relacionamentos, trabalho, emoções, hábitos, corpo). NUNCA padrões sobre a própria conversa com a Aura: não cite preferência por áudio vs texto, frequência de uso do app, "muda de assunto no chat", "recusa ajuda da Aura", "insiste em pedir X pra Aura". Esses são meta-conversa e devem ser DESCARTADOS.
- "sensiveis": frases curtas e respeitosas; só temas de trauma/medo/dor reais.
- "conquistas": cada item é UMA frase curta autônoma, máx 80 caracteres, terminando em ponto final. Sem emendar duas conquistas no mesmo item.

SCHEMA (retorne SÓ JSON válido):
{
  "intro": "string",
  "pessoas": [{"label":"string","names":["string"],"nota":"string opcional"}],
  "o_que_te_move": ["frase 1", "frase 2"],
  "padroes": ["frase 1"],
  "preferencias": ["frase 1"],
  "conquistas": ["frase curta"],
  "sensiveis": ["frase curta"]
}

DADOS BRUTOS (user_insights):
${insightLines || "(nenhum)"}

TEMAS DE SESSÃO:
${themeLines || "(nenhum)"}

CORREÇÕES E EXCLUSÕES DEFINIDAS PELO USUÁRIO:
${correctionLines || "(nenhuma)"}
`;
}

async function callGemini(prompt: string, userId: string): Promise<any> {
  const res = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${LOVABLE_API_KEY}`,
    },
    body: JSON.stringify({
      model: "google/gemini-2.5-flash",
      messages: [{ role: "user", content: prompt }],
      response_format: { type: "json_object" },
      temperature: 0.4,
    }),
  });
  if (!res.ok) {
    const t = await res.text();
    throw new Error(`gemini ${res.status}: ${t.slice(0, 200)}`);
  }
  const data = await res.json();
  recordAIUsage({ functionName: "generate-user-portrait", callType: "user_portrait", model: "google/gemini-2.5-flash", userId }, data);
  const content = data.choices?.[0]?.message?.content ?? "{}";
  return JSON.parse(content);
}

export function normalize(parsed: any) {
  const arr = (v: any) => (Array.isArray(v) ? v : []);
  const cleanStr = (s: any) => (typeof s === "string" ? s.trim() : "");
  const cleanList = (v: any, max: number) =>
    arr(v).map(cleanStr).filter((s: string) => s.length > 0).slice(0, max);
  const FORBIDDEN_PERSON = /^(aura|mentor|terapeuta|coach|assistente|ia|bot|chatbot)$/i;
  const isEpisodicNota = (s: string) =>
    /\b(ficou|ficaram|disse|falou|mandou|escreveu|ontem|hoje|agora|esse dia|nesse dia|naquele dia)\b/i.test(s);
  // Descarta trechos colados do chat em 1ª pessoa do usuário.
  const firstPerson = (s: string) => /(^|[\s,.;])(eu|meu|minha|meus|minhas|estou|sinto|comigo|me sinto|tenho)\b/i.test(s);
  const voiced = (list: string[]) => list.filter((s) => !firstPerson(s));
  const GENERIC = /^(ele|ela|eles|elas|m[aã]e|pai|irm[aã]o?|filh[oa]s?|esposo|esposa|marido|mulher|companheir[oa]|parceir[oa]|namorad[oa]|cunhad[oa]|ti[oa]|gerente|patr[oõ]es|chefe|amig[oa]s?|colegas?)$/i;
  const introRaw = cleanStr(parsed.intro);
  return {
    intro: introRaw && !firstPerson(introRaw) ? introRaw : null,
    pessoas: arr(parsed.pessoas)
      .filter((p: any) => p && typeof p.label === "string")
      .map((p: any) => {
        const label = String(p.label).trim();
        const names = Array.isArray(p.names)
          ? p.names
              .filter((n: any) => typeof n === "string")
              .map((n: string) => n.trim())
              .filter((n: string) => n.length > 0 && !FORBIDDEN_PERSON.test(n) && !GENERIC.test(n))
          : [];
        let nota = cleanStr(p.nota);
        if (nota && isEpisodicNota(nota)) nota = ""; // descarta nota episódica
        return { label, names, nota: nota || null };
      })
      .filter((p: any) => {
        if (FORBIDDEN_PERSON.test(p.label)) return false;
        // precisa ter pelo menos nome real OU nota relacional estável
        return p.names.length > 0 || (p.nota && p.nota.length > 0);
      }),
    o_que_te_move: voiced(cleanList(parsed.o_que_te_move, 4)),
    padroes: voiced(cleanList(parsed.padroes, 4)),
    preferencias: voiced(cleanList(parsed.preferencias, 4)),
    conquistas: cleanList(parsed.conquistas, 6).map((s: string) =>
      s.length > 0 && !/[.!?]$/.test(s) ? s + "." : s,
    ),
    sensiveis: voiced(cleanList(parsed.sensiveis, 4)),
  };
}

function normalizedText(value: unknown): string {
  return typeof value === "string"
    ? value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9\s]/g, " ").replace(/\s+/g, " ").trim()
    : "";
}

function feedbackReference(item: any): string {
  if (item == null) return "";
  if (item.section === "pessoas") {
    return [item.label, ...(Array.isArray(item.names) ? item.names : []), item.nota]
      .filter(Boolean).join(" · ");
  }
  return typeof item === "string" ? item : "";
}

export function applyFeedback(portrait: ReturnType<typeof normalize>, feedback: any[]) {
  const active = feedback.filter((entry) => entry?.status === "removed" || entry?.status === "corrected");
  const similar = (left: unknown, right: unknown) => {
    const ignored = new Set(["a", "as", "o", "os", "de", "da", "das", "do", "dos", "e", "em", "um", "uma", "que", "voce", "seu", "sua", "parece", "parecer", "talvez"]);
    const tokens = (value: unknown) => new Set(normalizedText(value).split(" ").filter((token) => token.length > 2 && !ignored.has(token)));
    const a = tokens(left);
    const b = tokens(right);
    if (!a.size || !b.size) return normalizedText(left) === normalizedText(right);
    const overlap = [...a].filter((token) => b.has(token)).length;
    return overlap / Math.min(a.size, b.size) >= 0.7;
  };
  const resolve = (section: string, value: any) => {
    const reference = feedbackReference(value);
    const match = active.find((entry) => entry.section === section && similar(entry.original_text, reference));
    if (!match) return value;
    if (match.status === "removed") return null;
    if (section === "pessoas") return null; // a versão corrigida volta como fato explícito, sem reconstruir uma pessoa por heurística
    return match.corrected_text || null;
  };
  const result = {
    ...portrait,
    intro: resolve("intro", portrait.intro),
    pessoas: portrait.pessoas.map((item: any) => resolve("pessoas", item)).filter(Boolean),
    o_que_te_move: portrait.o_que_te_move.map((item: string) => resolve("o_que_te_move", item)).filter(Boolean),
    padroes: portrait.padroes.map((item: string) => resolve("padroes", item)).filter(Boolean),
    preferencias: portrait.preferencias.map((item: string) => resolve("preferencias", item)).filter(Boolean),
    sensiveis: portrait.sensiveis.map((item: string) => resolve("sensiveis", item)).filter(Boolean),
  };
  // Correções do usuário são fonte de verdade: mesmo que o modelo omita ou
  // reformule o item, a versão corrigida continua presente deterministicamente.
  for (const entry of active.filter((item) => item.status === "corrected" && item.corrected_text)) {
    if (entry.section === "intro") result.intro = entry.corrected_text;
    else if (entry.section !== "pessoas") {
      const list = result[entry.section as keyof typeof result];
      if (Array.isArray(list) && !list.some((item) => similar(item, entry.corrected_text))) list.unshift(entry.corrected_text);
    }
  }
  return result;
}

if (import.meta.main) Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    if (req.method !== "POST") return new Response(JSON.stringify({ error: "Método não permitido" }), { status: 405, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) return new Response(JSON.stringify({ error: "Sessão necessária" }), { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
    if (!anonKey) throw new Error("Configuração interna incompleta");
    const authClient = createClient(SUPABASE_URL, anonKey, { global: { headers: { Authorization: authHeader } } });
    const { data: claimsData, error: claimsError } = await authClient.auth.getClaims(authHeader.slice(7));
    const authenticatedUserId = claimsData?.claims?.sub as string | undefined;
    if (claimsError || !authenticatedUserId) return new Response(JSON.stringify({ error: "Sessão inválida" }), { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    const parsedBody = z.object({ force: z.boolean().optional() }).safeParse(await req.json().catch(() => ({})));
    if (!parsedBody.success) return new Response(JSON.stringify({ error: "Dados inválidos" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    const user_id = authenticatedUserId;
    const force = parsedBody.data.force;
    const supa = createClient(SUPABASE_URL, SERVICE_ROLE);

    // 1. Carrega dados brutos
    const [{ data: insights }, { data: themes }, { data: profile }, { data: corrections }, { data: feedback }] = await Promise.all([
      supa.from("user_insights")
        .select("category, key, value, importance, last_mentioned_at")
        .eq("user_id", user_id)
        .order("importance", { ascending: false })
        .limit(200),
      supa.from("session_themes")
        .select("theme_name, status, session_count")
        .eq("user_id", user_id)
        .order("session_count", { ascending: false })
        .limit(40),
      supa.from("profiles").select("name").eq("user_id", user_id).maybeSingle(),
      supa.from("user_memory_corrections").select("correction_text").eq("user_id", user_id).order("created_at", { ascending: false }).limit(80),
      supa.from("user_portrait_feedback").select("section,original_text,status,corrected_text").eq("user_id", user_id),
    ]);

    const insightsArr = (insights || []) as Insight[];
    const themesArr = themes || [];

    // 2. Hash de versão pra cache
    const versionInput = JSON.stringify({
      pv: PROMPT_VERSION,
      i: insightsArr.map((x) => [x.category, x.key, x.value, x.importance]),
      t: themesArr.map((x: any) => [x.theme_name, x.status, x.session_count]),
      c: (corrections || []).map((x: any) => x.correction_text),
      f: (feedback || []).map((x: any) => [x.section, x.original_text, x.status, x.corrected_text]),
    });
    const version = await md5(versionInput);

    // 3. Cache hit?
    if (!force) {
      const { data: existing } = await supa
        .from("user_portraits")
        .select("*")
        .eq("user_id", user_id)
        .maybeSingle();
      if (existing) {
        const ageHours = (Date.now() - new Date(existing.generated_at).getTime()) / 36e5;
        if (existing.insights_version === version && ageHours < PORTRAIT_CACHE_HOURS) {
          return new Response(JSON.stringify({ portrait: existing, cached: true }), {
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          });
        }
      }
    }

    // 4. Sem dados? grava retrato vazio
    if (insightsArr.length === 0 && themesArr.length === 0) {
      const empty = {
        user_id, intro: null, pessoas: [], o_que_te_move: [], padroes: [],
        preferencias: [], conquistas: [], sensiveis: [], insights_version: version,
        generated_at: new Date().toISOString(),
      };
      await supa.from("user_portraits").upsert(empty);
      return new Response(JSON.stringify({ portrait: empty, cached: false }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // 5. Gera via LLM
    const prompt = buildPrompt(profile?.name ?? null, insightsArr, themesArr, (corrections || []).map((x: any) => x.correction_text));
    const parsed = await callGemini(prompt, user_id);
    const norm = applyFeedback(normalize(parsed), feedback || []);

    const row = {
      user_id,
      ...norm,
      insights_version: version,
      generated_at: new Date().toISOString(),
    };
    const { error: upErr } = await supa.from("user_portraits").upsert(row);
    if (upErr) throw upErr;

    return new Response(JSON.stringify({ portrait: row, cached: false }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e: unknown) {
    console.error("generate-user-portrait error", e);
    const message = e instanceof Error ? e.message : String(e);
    return new Response(JSON.stringify({ error: message }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});