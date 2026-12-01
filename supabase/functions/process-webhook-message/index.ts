import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import {
  cleanPhoneNumber,
  getPhoneVariations,
} from "../_shared/zapi-client.ts";
import { sendMessage, sendAudio, sendAudioUrl, type SendResult } from "../_shared/whatsapp-provider.ts";
import { getInstanceConfigForUser } from "../_shared/instance-helper.ts";
import { CLICK_DELIVERY_TITLES, prefixWithTitle } from "../_shared/whatsapp-official.ts";
import { routeNotification } from "../_shared/notification-router.ts";
import { describeChatError, shouldRecoverChatTurn } from "../_shared/chat-error.ts";
import {
  getOperationalWhatsAppResponse,
  isImmediateRisk,
  isPortalAccessIntent,
  wantsSessionArea,
} from "./whatsapp-migration-policy.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// ============================================================================
// HELPER FUNCTIONS
// ============================================================================

async function logFailedMessage(
  supabase: any,
  userId: string | undefined,
  phone: string | undefined,
  content: string,
  error: string | undefined,
  functionName: string = 'process-webhook-message',
) {
  try {
    await supabase.from('failed_message_log').insert({
      user_id: userId,
      phone,
      content: content.substring(0, 2000),
      error,
      function_name: functionName,
    });
  } catch (e) {
    console.error('❌ Failed to log failed message:', e);
  }
}

type MensagemRecebidaPersistida = {
  id: string;
  created_at: string;
};

async function persistirMensagemRecebidaWhatsapp(
  supabase: any,
  userId: string,
  content: string,
  sourceMessageId: string | null,
): Promise<{ mensagem: MensagemRecebidaPersistida; criada: boolean }> {
  if (!sourceMessageId) {
    throw new Error('Mensagem recebida sem identificador de origem');
  }

  const buscarExistente = async (): Promise<MensagemRecebidaPersistida | null> => {
    const { data, error } = await supabase
      .from('messages')
      .select('id, created_at')
      .eq('user_id', userId)
      .eq('channel', 'whatsapp')
      .eq('source_message_id', sourceMessageId)
      .maybeSingle();

    if (error) throw error;
    return data ?? null;
  };

  const existente = await buscarExistente();
  if (existente) return { mensagem: existente, criada: false };

  const { data: inserida, error: insertError } = await supabase
    .from('messages')
    .insert({
      user_id: userId,
      role: 'user',
      content,
      channel: 'whatsapp',
      source_message_id: sourceMessageId,
    })
    .select('id, created_at')
    .maybeSingle();

  if (!insertError && inserida) return { mensagem: inserida, criada: true };

  // Dois workers podem consultar antes de qualquer um inserir. Nesse caso, o
  // índice único mantém a deduplicação e recuperamos a linha criada pelo vencedor.
  if (insertError?.code === '23505') {
    const criadaPorOutroWorker = await buscarExistente();
    if (criadaPorOutroWorker) return { mensagem: criadaPorOutroWorker, criada: false };
  }

  throw insertError || new Error('A mensagem recebida não foi gravada');
}

// ============================================================================
// PREFERÊNCIA DE CANAL — detecta pedido explícito de áudio ou texto
// ----------------------------------------------------------------------------
// Espelha os detectores do aura-agent (userWantsAudio / userWantsText) para que
// a preferência possa ser persistida no perfil ANTES de qualquer handler que
// encerre o turno (ex.: Cápsula do Tempo).
// ============================================================================
function detectChannelPreference(message: string): 'audio' | 'texto' | null {
  const lower = (message || '').toLowerCase();
  if (!lower.trim()) return null;

  const textPhrases = [
    'responde por texto', 'responder por texto', 'em texto', 'por texto',
    'escreve', 'escrito', 'não manda áudio', 'nao manda audio',
    'não mande áudio', 'nao mande audio', 'não envia áudio', 'nao envia audio',
    'não envie áudio', 'nao envie audio',
    'sem áudio', 'sem audio', 'prefiro texto', 'para de mandar áudio',
    'para de mandar audio', 'não quero áudio', 'nao quero audio',
    'não quero ouvir áudio', 'nao quero ouvir audio', 'prefiro ler',
    'por mensagem', 'por mensagens',
  ];
  if (textPhrases.some(p => lower.includes(p))) return 'texto';
  if (/(fala|fale|responde|responder|manda|mande|escreve|escreva)\s+(em|por|no|na|de)\s+texto/i.test(lower)) return 'texto';

  const persistentAudioPhrases = [
    'prefiro áudio', 'prefiro audio', 'sempre por áudio', 'sempre por audio',
    'sempre em áudio', 'sempre em audio', 'só por áudio', 'so por audio',
    'só em áudio', 'so em audio', 'de agora em diante por áudio',
    'de agora em diante por audio', 'continue mandando áudio',
    'continue mandando audio', 'continua mandando áudio', 'continua mandando audio',
    'quero receber suas respostas em áudio', 'quero receber suas respostas em audio',
  ];
  if (persistentAudioPhrases.some(p => lower.includes(p))) return 'audio';

  return null;
}


async function createShortLink(url: string, phone: string): Promise<string | null> {
  const SUPABASE_URL = Deno.env.get('SUPABASE_URL');
  const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  try {
    const response = await fetch(`${SUPABASE_URL}/functions/v1/create-short-link`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${SUPABASE_SERVICE_ROLE_KEY}` },
      body: JSON.stringify({ url, phone }),
    });
    const data = await response.json();
    if (response.ok && data.shortUrl) return data.shortUrl;
    return null;
  } catch { return null; }
}

async function transcribeAudio(audioUrl: string, onTiming?: (timing: { audio_total_ms: number; audio_download_ms: number; audio_transcription_ms: number; audio_other_ms: number; audio_success: boolean }) => void): Promise<string | null> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 25_000);
  const audioStartedMs = performance.now();
  let downloadStartedMs = 0;
  let downloadFinishedMs = 0;
  let transcriptionStartedMs = 0;
  let transcriptionFinishedMs = 0;
  let audioSuccess = false;
  try {
    console.log('🎙️ Downloading audio from:', audioUrl);
    let audioBlob: Blob | null = null;

    // Branch Meta Cloud API: prefixo "meta-media:<media_id>" enviado pelo webhook-meta
    const metaMatch = audioUrl.match(/^meta-media:(.+)$/);
    if (metaMatch) {
      downloadStartedMs = performance.now();
      const mediaId = metaMatch[1];
      console.log(`🔐 Using Meta Graph API for media download (media_id=${mediaId})`);
      const { downloadMetaMedia } = await import("../_shared/meta-whatsapp-client.ts");
      audioBlob = await downloadMetaMedia(mediaId, controller.signal);
      if (!audioBlob) {
        console.error('❌ Meta media download failed');
        return null;
      }
      downloadFinishedMs = performance.now();
      console.log('📦 Audio downloaded via Meta, size:', audioBlob.size, 'bytes');
    } else {
      // Branch Twilio (legado): URLs api.twilio.com via gateway autenticado
    // Twilio media URLs (api.twilio.com) são privadas e exigem autenticação.
    // Roteamos via connector gateway, que injeta as credenciais automaticamente
    // e prepende /2010-04-01/Accounts/{AccountSid}.
    let fetchUrl = audioUrl;
    let fetchHeaders: Record<string, string> = {};
    const twilioMatch = audioUrl.match(/api\.twilio\.com\/2010-04-01\/Accounts\/[^/]+(\/.+)$/);
    if (twilioMatch) {
      const lovableKey = Deno.env.get('LOVABLE_API_KEY');
      const twilioKey = Deno.env.get('TWILIO_API_KEY');
      if (lovableKey && twilioKey) {
        fetchUrl = `https://connector-gateway.lovable.dev/twilio${twilioMatch[1]}`;
        fetchHeaders = {
          'Authorization': `Bearer ${lovableKey}`,
          'X-Connection-Api-Key': twilioKey,
        };
        console.log('🔐 Using Twilio gateway for media download');
      } else {
        console.warn('⚠️ Twilio media URL detected but credentials missing');
      }
    }
    downloadStartedMs = performance.now();
    const audioResponse = await fetch(fetchUrl, { headers: fetchHeaders, redirect: 'follow', signal: controller.signal });
    if (!audioResponse.ok) {
      console.error('❌ Failed to download audio:', audioResponse.status);
      return null;
    }
      audioBlob = await audioResponse.blob();
    downloadFinishedMs = performance.now();
    console.log('📦 Audio downloaded, size:', audioBlob.size, 'bytes');
    }

    const formData = new FormData();
    formData.append('file', audioBlob!, 'audio.ogg');
    formData.append('model', 'whisper-1');
    formData.append('language', 'pt');

    const OPENAI_API_KEY = Deno.env.get('OPENAI_API_KEY');
    if (!OPENAI_API_KEY) {
      console.error('❌ OPENAI_API_KEY not configured');
      return null;
    }

    console.log('🔄 Sending to Whisper API...');
    transcriptionStartedMs = performance.now();
    const whisperResponse = await fetch('https://api.openai.com/v1/audio/transcriptions', {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${OPENAI_API_KEY}` },
      body: formData,
      signal: controller.signal,
    });

    if (!whisperResponse.ok) {
      const errorText = await whisperResponse.text();
      console.error('❌ Whisper API error:', errorText);
      return null;
    }

    const result = await whisperResponse.json();
    transcriptionFinishedMs = performance.now();
    audioSuccess = typeof result.text === 'string' && result.text.length > 0;
    console.log('✅ Transcription result:', result.text);
    return result.text;
  } catch (error) {
    console.error('❌ Error transcribing audio:', error);
    return null;
  } finally {
    clearTimeout(timeoutId);
    if (onTiming) {
      const finishedMs = performance.now();
      const downloadMs = downloadStartedMs ? Math.max(0, (downloadFinishedMs || finishedMs) - downloadStartedMs) : 0;
      const transcriptionMs = transcriptionStartedMs ? Math.max(0, (transcriptionFinishedMs || finishedMs) - transcriptionStartedMs) : 0;
      onTiming({
        audio_total_ms: Math.round(finishedMs - audioStartedMs),
        audio_download_ms: Math.round(downloadMs),
        audio_transcription_ms: Math.round(transcriptionMs),
        audio_other_ms: Math.round(Math.max(0, finishedMs - audioStartedMs - downloadMs - transcriptionMs)),
        audio_success: audioSuccess,
      });
    }
  }
}

async function generateTTS(text: string, userId?: string): Promise<{ audioUrl: string | null; audioContent: string | null; storagePath: string | null }> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 25_000);
  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const response = await fetch(`${supabaseUrl}/functions/v1/aura-tts`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${supabaseServiceKey}` },
      body: JSON.stringify({ text, userId, voice: 'shimmer' }),
      signal: controller.signal,
    });
    if (!response.ok) {
      console.error('❌ TTS error:', await response.text());
      return { audioUrl: null, audioContent: null, storagePath: null };
    }
    const data = await response.json();
    return { audioUrl: data.audioUrl ?? null, audioContent: data.audioContent ?? null, storagePath: data.storagePath ?? null };
  } catch (error) {
    console.error('❌ TTS exception:', error);
    return { audioUrl: null, audioContent: null, storagePath: null };
  } finally {
    clearTimeout(timeoutId);
  }
}

// ============================================================================
// QUOTED MESSAGE — Busca o conteúdo da mensagem citada (reply nativo do WhatsApp)
// ----------------------------------------------------------------------------
// Quando o usuário usa o "Responder" do WhatsApp citando uma mensagem anterior
// da AURA, o Twilio envia o SID em `OriginalRepliedMessageSid`. O body da
// mensagem citada não vem no webhook, então precisamos buscá-lo via Twilio API.
// ============================================================================
async function fetchTwilioQuotedBody(messageSid: string): Promise<string | null> {
  try {
    const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY');
    const TWILIO_API_KEY = Deno.env.get('TWILIO_API_KEY');
    if (!LOVABLE_API_KEY || !TWILIO_API_KEY) {
      console.warn('⚠️ [QUOTED] Twilio gateway credentials missing, cannot fetch quoted body');
      return null;
    }
    const GATEWAY_URL = 'https://connector-gateway.lovable.dev/twilio';
    const resp = await fetch(`${GATEWAY_URL}/Messages/${messageSid}.json`, {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${LOVABLE_API_KEY}`,
        'X-Connection-Api-Key': TWILIO_API_KEY,
      },
    });
    if (!resp.ok) {
      console.warn(`⚠️ [QUOTED] Twilio API ${resp.status} for SID ${messageSid}`);
      return null;
    }
    const data = await resp.json();
    const body: string | undefined = data?.body;
    if (!body) return null;
    return body.trim();
  } catch (err) {
    console.warn('⚠️ [QUOTED] fetchTwilioQuotedBody failed:', err);
    return null;
  }
}

async function handleSessionConfirmation(
  supabase: any, userId: string, message: string
): Promise<{ handled: boolean; response?: string }> {
  const { data: pendingSession } = await supabase
    .from('sessions')
    .select('*')
    .eq('user_id', userId)
    .eq('status', 'scheduled')
    .eq('confirmation_requested', true)
    .is('user_confirmed', null)
    .order('scheduled_at', { ascending: true })
    .limit(1)
    .maybeSingle();

  if (!pendingSession) return { handled: false };

  const lowerMessage = message.toLowerCase().trim();

  if (/^(sim|confirmo|confirmado|ok|pode ser|tá bom|ta bom|certo|fechado|confirma|confirmei)$/i.test(lowerMessage)) {
    await supabase.from('sessions').update({ user_confirmed: true }).eq('id', pendingSession.id);

    // PRÉ-ARME: marca pending_insight com [SESSION_PREARM] para que QUALQUER mensagem
    // do usuário próxima ao horário agendado dispare o início imediato da sessão,
    // mesmo que o cron de T-5min atrase ou falhe ao enviar o template.
    // Só sobrescreve pending_insight se ele estiver vazio (não atropela INSIGHT/WELCOME pendente).
    try {
      const { data: prof } = await supabase
        .from('profiles')
        .select('pending_insight')
        .eq('user_id', userId)
        .maybeSingle();
      if (!prof?.pending_insight) {
        await supabase
          .from('profiles')
          .update({ pending_insight: `[SESSION_PREARM]${pendingSession.id}` })
          .eq('user_id', userId);
        console.log(`🎯 [SESSION_PREARM] Sessão ${pendingSession.id} pré-armada via confirmação T-24h`);
      } else {
        console.log(`⏭️ [SESSION_PREARM] Pulado — pending_insight já preenchido (${prof.pending_insight.substring(0, 30)}...)`);
      }
    } catch (e) {
      console.error('⚠️ [SESSION_PREARM] Falha ao pré-armar sessão:', e);
    }

    const sessionDate = new Date(pendingSession.scheduled_at);
    const sessionTime = sessionDate.toLocaleString('pt-BR', {
      day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo'
    });
    return { handled: true, response: `Perfeito! Sessão confirmada para ${sessionTime}. Mal posso esperar! 💜` };
  }

  if (/reagendar|remarcar|outro|mudar|não (posso|consigo|dá)|nao (posso|consigo|da)|cancelar/i.test(lowerMessage)) {
    return { handled: false };
  }

  return { handled: false };
}

async function handleSessionRating(
  supabase: any, userId: string, message: string
): Promise<{ handled: boolean; response?: string }> {
  const lowerMessage = message.toLowerCase().trim();
  // Aceita escala 1-5 (avaliação da sessão).
  // Padrões aceitos: "5", "5!", "nota 4", "5 obrigada", "5/5", "dou 4"
  // Rejeita números soltos no meio de frases longas (>40 chars sem contexto de nota)
  let rating: number | null = null;
  // Aceita "5", "5 ⭐", "⭐ 5", "5/5", "nota 4", "dou 4 estrelas", etc.
  const standalone = lowerMessage.match(/^[⭐\s]*([1-5])\b/);
  const withContext = lowerMessage.match(/\b(?:nota|dou|seria|acho|talvez|uns?|daria|dei)\s+([1-5])\b/);
  const slashFormat = lowerMessage.match(/^[⭐\s]*([1-5])\s*\/\s*5\b/);
  const starSuffix = lowerMessage.match(/^([1-5])\s*⭐/);
  if (standalone && lowerMessage.length <= 80) rating = parseInt(standalone[1]);
  else if (slashFormat) rating = parseInt(slashFormat[1]);
  else if (starSuffix) rating = parseInt(starSuffix[1]);
  else if (withContext) rating = parseInt(withContext[1]);
  if (rating === null || rating < 1 || rating > 5) return { handled: false };

  const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();

  const { data: ratedSession } = await supabase
    .from('sessions')
    .select('id')
    .eq('user_id', userId)
    .eq('status', 'completed')
    .eq('rating_requested', true)
    .gte('ended_at', oneDayAgo)
    .order('ended_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!ratedSession) return { handled: false };

  const { data: existingRating } = await supabase
    .from('session_ratings').select('id').eq('session_id', ratedSession.id).maybeSingle();
  if (existingRating) return { handled: false };

  const { error: insertError } = await supabase
    .from('session_ratings').insert({ session_id: ratedSession.id, user_id: userId, rating });
  if (insertError) { console.error('❌ Error saving session rating:', insertError); return { handled: false }; }

  // Resposta proporcional à avaliação da sessão (1-5)
  let response: string;
  if (rating >= 5) response = `Que bom saber! 💜 Fico feliz que a sessão tenha feito sentido pra você.`;
  else if (rating >= 4) response = `Obrigada pela nota! 💜 Se tiver algo que poderia ter sido melhor, me conta — eu escuto.`;
  else if (rating >= 3) response = `Recebido, obrigada pela honestidade. 💜 Me conta o que faltou — quero melhorar pra você.`;
  else response = `Obrigada por me dizer. 💜 Quero entender o que não funcionou — me conta com suas palavras quando puder.`;

  console.log(`✅ Session rating saved: ${rating}/5 for session ${ratedSession.id}`);
  return { handled: true, response };
}

// ============================================================================
// MAIN WORKER
// ============================================================================

Deno.serve(async (req) => {
  const workerEnteredAt = performance.now();
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  // ========================================================================
  // AUTHENTICATION — Only accept internal calls
  // ========================================================================
  const internalSecret = req.headers.get('x-internal-secret');
  const expectedSecret = Deno.env.get('INTERNAL_WEBHOOK_SECRET');

  if (!internalSecret || !expectedSecret || internalSecret !== expectedSecret) {
    console.warn('🚫 Unauthorized request to process-webhook-message');
    return new Response(JSON.stringify({ error: 'Unauthorized' }), {
      status: 401,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  // Track phone for contingency — no longer sends fallback messages
  let contingencyPhone: string | null = null;
  let sentAnyResponse = false;
  let supabase: ReturnType<typeof createClient> | null = null;
  let profile: any = null;
  let wasInterrupted = false;
  let interruptedAtIndex = -1;
  let agentData: any = null;
  let turnOwnerToken: string | null = null;
  let currentMessageId: string | null = null;
  let originatingMessageId: string | null = null;
  let currentInboundMessageDbId: string | null = null;
  let isInApp = false;
  let shouldResumeInterruptedTurn = false;
  let firstResponseRecorded = false;
  let lockHeartbeatId: number | null = null;
  let automaticRecoveryAttempt = 0;
  let simulateTransientFailure = false;
  let processingStartedMs = 0;
  let agentInvokeStartedMs = 0;
  let agentReturnedMs = 0;
  let audioTiming: { audio_total_ms: number; audio_download_ms: number; audio_transcription_ms: number; audio_other_ms: number; audio_success: boolean } | null = null;

  try {
    const workerPayload = await req.json();
    automaticRecoveryAttempt = typeof workerPayload.automaticRecoveryAttempt === 'number'
      ? Math.min(Math.max(Math.floor(workerPayload.automaticRecoveryAttempt), 0), 2) : 0;
    const {
      phone, cleanPhone, messageId, text,
      hasAudio, audioUrl, hasImage, imageCaption,
      // Metadados de clique de botão (Twilio Quick Reply)
      messageType, buttonText, buttonPayload, originalRepliedMessageSid,
      // Identificador da mensagem citada via "Responder" nativo do WhatsApp (Meta)
      quotedMessageId,
      channel = 'whatsapp', userId, inboundMessageDbId, journeyEpisodeId, resumeSessionId,
    } = workerPayload;

    isInApp = channel === 'in_app';
    currentInboundMessageDbId = typeof inboundMessageDbId === 'string' ? inboundMessageDbId : null;
    // Somente uma chamada interna explícita para uma conta de demonstração pode provocar a falha de teste.
    simulateTransientFailure = isInApp && automaticRecoveryAttempt === 0
      && req.headers.get('x-demo-transient-test') === expectedSecret;

    contingencyPhone = cleanPhone;

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    supabase = createClient(supabaseUrl, supabaseServiceKey);

    // ========================================================================
    // PROCESS MESSAGE CONTENT
    // ========================================================================
    let messageText = text;
    let isAudioMessage = false;

    if (hasAudio && !messageText) {
      console.log('🎤 Audio message detected, transcribing...');
      const transcription = await transcribeAudio(audioUrl, (timing) => {
        audioTiming = timing;
        console.log('⏱️ [CHAT-AUDIO]', JSON.stringify({ client_message_id: messageId, channel, ...timing }));
      });
      if (transcription) {
        messageText = transcription;
        isAudioMessage = true;
        console.log('✅ Audio transcribed:', messageText);
        if (isInApp && inboundMessageDbId) {
          const { data: inboundAudio } = await supabase.from('messages')
            .select('metadata').eq('id', inboundMessageDbId).eq('user_id', userId).maybeSingle();
          await supabase.from('messages').update({
            content: messageText,
            metadata: { ...(inboundAudio?.metadata || {}), audio_transcribed_at: new Date().toISOString() },
          }).eq('id', inboundMessageDbId).eq('user_id', userId);
        }
      }
    }

    if (hasImage && imageCaption) {
      messageText = imageCaption;
      console.log('🖼️ Image with caption:', messageText);
    }

    const hasWhatsappContent = !isInApp && (Boolean(messageText?.trim()) || Boolean(hasAudio) || Boolean(hasImage));
    const whatsappContentText = messageText?.trim()
      || (hasAudio ? '[Áudio recebido no WhatsApp]' : '[Imagem recebida no WhatsApp]');

    // ========================================================================
    // USER LOOKUP
    // ========================================================================
    const phoneVariations = isInApp ? [] : getPhoneVariations(cleanPhone);
    console.log(isInApp ? `🔍 Searching profile by authenticated user` : `🔍 Searching for phone variations: ${phoneVariations.join(', ')}`);

    let profileQuery = supabase.from('profiles').select('*');
    profileQuery = isInApp
      ? profileQuery.eq('user_id', userId)
      : profileQuery.in('phone', phoneVariations);
    const { data: profileResults, error: profileError } = await profileQuery
      .order('status', { ascending: true })
      .order('updated_at', { ascending: false })
      .limit(1);

    if (profileError) {
      console.error('❌ Error looking up profile:', profileError);
      return new Response(JSON.stringify({ status: 'profile_lookup_error' }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    profile = profileResults?.[0];
    if (!profile) {
      console.log('⚠️ User not found for phone variations:', phoneVariations.join(', '));
      return new Response(JSON.stringify({ status: 'user_not_found' }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }
    simulateTransientFailure = simulateTransientFailure && profile.status === 'demo';

    // A configuração legada da instância só é necessária no canal WhatsApp.
    // Evita consultas remotas inúteis antes de iniciar a conversa no App.
    if (!isInApp) {
      try {
        await getInstanceConfigForUser(supabase, profile.user_id);
      } catch {}
    }

    // Auto-correção de telefone
    if (!isInApp && profile.phone !== cleanPhone) {
      console.log(`📱 Auto-correcting phone: ${profile.phone} -> ${cleanPhone}`);
      await supabase.from('profiles').update({ phone: cleanPhone }).eq('id', profile.id);
      profile.phone = cleanPhone;
    }

    console.log(`👤 Found user: ${profile.name} (${profile.user_id}), status: ${profile.status}, instance: ${profile.whatsapp_instance_id || 'env-default'}`);

    // Recuperação determinística do Meu Espaço. O próprio inbound confirma o número
    // cadastrado e abre a janela necessária para responder com o link de uso único.
    // Opt-out explícito, antes do rate-limit reativo e sem oferta de retenção.
    if (profile.status === 'canceled' && /^(parar|pare|stop|sair|não quero receber (mais )?(mensagens|avisos|convites)|nao quero receber (mais )?(mensagens|avisos|convites))[.!\s]*$/i.test((messageText || '').trim())) {
      const { error } = await supabase.from('profiles').update({ winback_opted_out_at: new Date().toISOString() }).eq('user_id', profile.user_id);
      if (error) throw error;
      await sendMessage(cleanPhone, 'Tudo certo. Você não receberá mais os convites de retorno da Olá Aura.', undefined, profile.user_id);
      return new Response(JSON.stringify({ success: true, action: 'winback_opted_out' }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }
    const portalAccessIntent = isPortalAccessIntent(messageText || '');
    if (portalAccessIntent) {
      const internalSecret = Deno.env.get('INTERNAL_WEBHOOK_SECRET');
      if (!internalSecret) throw new Error('INTERNAL_WEBHOOK_SECRET ausente');
      const response = await fetch(`${supabaseUrl}/functions/v1/portal-whatsapp-access`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${supabaseServiceKey}`,
          'x-internal-secret': internalSecret,
        },
        body: JSON.stringify({ action: 'request', phone: cleanPhone, destination: 'conversar' }),
      });
      if (!response.ok) {
        console.error('❌ Falha ao gerar acesso do portal:', response.status, await response.text());
        const fallback = 'Não consegui gerar seu link agora. Tenta novamente em alguns minutos, por favor.';
        await sendMessage(cleanPhone, fallback, undefined, profile.user_id);
      }
      return new Response(JSON.stringify({ success: true, action: 'portal_access_requested' }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // ========================================================================
    // TRIAL EXPIRATION — handled by Stripe webhook, NOT inline.
    //
    // Bug fixed 2026-04-22: previous inline rule expired ANY profile with
    // status='trial' and trial_started_at older than 5 days. This wrongly
    // affected paid users (paid trials, monthly subs whose status='trial' had
    // never been promoted to 'active' due to webhook race conditions, etc.),
    // mass-expiring 15 paying customers on 2026-04-22.
    //
    // Source of truth for paid users: stripe-webhook (sub.status →
    // active/past_due/canceled). Inline expiration removed entirely.
    // ========================================================================

    // ========================================================================
    // SUBSCRIPTION STATUS CHECK
    // ========================================================================
    // trial_expired with trial_started_at = Stripe trial user, do NOT block (webhook will convert them)
    const isLegitTrial = profile.status === 'trial_expired' && !!profile.trial_started_at;
    const blockedStatuses = ['canceled', 'inactive', 'paused', 'trial_expired'];
    if (blockedStatuses.includes(profile.status || '') && !isLegitTrial) {
      console.log(`🚫 User ${profile.user_id} blocked: status is '${profile.status}'`);

      try {
        // Persiste a mensagem do usuário no histórico ANTES de qualquer envio
        if (messageText) {
          await supabase.from('messages').insert({
            user_id: profile.user_id,
            role: 'user',
            content: messageText,
          });
        }

        // Rate-limit reativo: 1 winback a cada 7 dias por usuário
        // (evita spam se o cliente cancelado mandar várias mensagens seguidas)
        const lastReactive = (profile as any).last_winback_reactive_sent_at
          ? new Date((profile as any).last_winback_reactive_sent_at).getTime()
          : 0;
        const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;
        const withinRateLimit = lastReactive > 0 && (Date.now() - lastReactive) < sevenDaysMs;

        if (withinRateLimit) {
          console.log(`⏸️ Skipping reactive winback for ${profile.user_id}: sent ${Math.round((Date.now() - lastReactive) / 1000 / 3600)}h ago`);
          return new Response(JSON.stringify({ success: true, action: 'subscription_blocked_rate_limited', status: profile.status }), {
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          });
        }

        let blockMessage: string;
        if (profile.status === 'trial_expired') {
          blockMessage = `Oi, ${profile.name || 'querido(a)'}! 💜\n\nSeu período de experiência terminou, mas não precisa ser um adeus.\n\nPra continuar conversando comigo, é só escolher o plano que faz sentido pra você:\n👉 https://olaaura.com.br/checkout\n\nTô aqui te esperando. ✨`;
        } else {
          // Tenta short link com try/catch e fallback para o link canônico
          let checkoutLink = 'https://olaaura.com.br/checkout';
          try {
            console.log(`🔗 [winback-reactive] creating short link for ${cleanPhone}`);
            const short = await createShortLink('https://olaaura.com.br/checkout', cleanPhone || '');
            if (short) checkoutLink = short;
            console.log(`🔗 [winback-reactive] link resolved: ${checkoutLink}`);
          } catch (linkErr) {
            console.error(`⚠️ [winback-reactive] createShortLink threw, using fallback:`, linkErr);
          }

          if (profile.status === 'canceled' || profile.status === 'inactive') {
            // Resposta acolhedora: primeiro nome, sem falar de pagamento, e o
            // link do próprio espaço (lá o banner "Reativar agora" oferece PIX
            // ou cartão sem passar pelo checkout de novos clientes).
            const primeiroNome = (profile.name || '').trim().split(/\s+/)[0] || '';
            blockMessage = `Oi${primeiroNome ? `, ${primeiroNome}` : ''}! 💜 Que bom ter notícias suas.\n\nSeu espaço continua aqui, com tudo o que a gente já viveu junto: nossas conversas, sessões e orações.\n\nQuando quiser retomar, é só entrar e tocar em "Reativar":\n👉 https://olaaura.com.br/meu-espaco\n\nTô aqui. ✨`;
          } else {
            blockMessage = `Oi, ${profile.name || 'querido(a)'}! 💜\n\nSua assinatura tá pausada no momento.\n\nQuando estiver pronto(a) pra voltar, é só reativar:\n👉 ${checkoutLink}\n\nEstarei aqui quando você precisar! ✨`;
          }
        }

        console.log(`📤 [winback-reactive] sending message to ${cleanPhone}`);
        const blockResult = await sendMessage(cleanPhone!, blockMessage);
        console.log(`📤 [winback-reactive] sendMessage result: success=${blockResult.success}`);

        if (!blockResult.success) {
          console.error(`❌ Failed to send block message: ${blockResult.error}`);
          await logFailedMessage(supabase, profile.user_id, cleanPhone, blockMessage, blockResult.error, 'process-webhook-message:subscription_blocked');
        } else {
          // Persiste resposta da Aura no histórico
          await supabase.from('messages').insert({
            user_id: profile.user_id,
            role: 'assistant',
            content: blockMessage,
            channel: 'whatsapp',
            metadata: { kind: 'whatsapp_access_notice' },
          });
          // Marca rate-limit
          await supabase
            .from('profiles')
            .update({ last_winback_reactive_sent_at: new Date().toISOString() })
            .eq('id', profile.id);
        }

        return new Response(JSON.stringify({ success: true, action: 'subscription_blocked', status: profile.status }), {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      } catch (blockErr) {
        console.error(`❌ [winback-reactive] uncaught error in subscription_blocked branch:`, blockErr);
        await logFailedMessage(
          supabase,
          profile.user_id,
          cleanPhone,
          `[uncaught] ${messageText || ''}`,
          (blockErr as Error)?.message || String(blockErr),
          'process-webhook-message:subscription_blocked',
        );
        return new Response(JSON.stringify({ success: false, action: 'subscription_blocked_error', status: profile.status }), {
          status: 200,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
    }

    // O WhatsApp permanece como porta de entrada, segurança e suporte operacional.
    // Conversa livre e sessões acontecem somente no App; a fala recebida fica no
    // histórico para a pessoa continuar sem precisar repetir o que escreveu.
    const activeForApp = ['active', 'trial', 'past_due', 'payment_failed', 'canceling', 'taster', 'degustacao'].includes(profile.status || '');
    if (hasWhatsappContent && activeForApp && !isImmediateRisk(messageText || '')) {
      const persisted = await persistirMensagemRecebidaWhatsapp(
        supabase,
        profile.user_id,
        whatsappContentText,
        messageId || `msg_${Date.now()}`,
      );

      const ratingResult = messageText
        ? await handleSessionRating(supabase, profile.user_id, messageText)
        : { handled: false as const };
      const confirmationResult = ratingResult.handled
        ? { handled: false as const }
        : messageText
          ? await handleSessionConfirmation(supabase, profile.user_id, messageText)
          : { handled: false as const };
      const deterministicResponse = ratingResult.handled ? ratingResult.response : confirmationResult.response;
      if (deterministicResponse) {
        await sendMessage(cleanPhone, deterministicResponse, undefined, profile.user_id);
        await supabase.from('messages').insert({
          user_id: profile.user_id,
          role: 'assistant',
          content: deterministicResponse,
          channel: 'whatsapp',
        });
        return new Response(JSON.stringify({ success: true, action: ratingResult.handled ? 'rating_handled' : 'confirmation_handled' }), {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      const operational = messageText ? getOperationalWhatsAppResponse(messageText) : null;
      if (operational) {
        const sendResult = await sendMessage(cleanPhone, operational.text, undefined, profile.user_id);
        if (sendResult.success) {
          await supabase.from('messages').insert({
            user_id: profile.user_id,
            role: 'assistant',
            content: operational.text,
            channel: 'whatsapp',
            metadata: { kind: 'operational_support', level: operational.level },
          });
        }
        return new Response(JSON.stringify({ success: sendResult.success, action: `operational_support_level_${operational.level}` }), {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      const now = Date.now();
      const lastRedirectAt = (profile as any).whatsapp_app_redirect_last_sent_at
        ? new Date((profile as any).whatsapp_app_redirect_last_sent_at).getTime()
        : 0;
      // Degustação nunca fica no silêncio: quem responde no WhatsApp quer continuar.
      // Recebe o link direto para a ativação do plano (limite curto só contra repetição em rajada).
      const isDegustacaoLead = String(profile.status || '').toLowerCase() === 'degustacao';
      const redirectWindowMs = isDegustacaoLead ? 10 * 60 * 1000 : 24 * 60 * 60 * 1000;
      // Pedido de ajuda/desabafo nunca fica sem resposta: acolhe antes do link, mesmo dentro da trava.
      const asksForSupport = /\b(precis(o|ando|ava)|ajuda|socorro|conversar|falar com (vc|voc[eê])|n[aã]o (estou|t[oô]) bem|t[oô] mal|estou mal|ansios|triste|sozinh)/i.test(messageText || '');
      let recentAck = false;
      if (asksForSupport) {
        const { data: ackRows } = await supabase.from('messages').select('id')
          .eq('user_id', profile.user_id).eq('role', 'assistant').eq('channel', 'whatsapp')
          .contains('metadata', { kind: 'support_acknowledgement' })
          .gte('created_at', new Date(now - 10 * 60 * 1000).toISOString()).limit(1);
        recentAck = !!ackRows?.length;
      }
      const withinRedirectLimit = lastRedirectAt > 0 && now - lastRedirectAt < redirectWindowMs;
      if (withinRedirectLimit && (!asksForSupport || recentAck)) {
        return new Response(JSON.stringify({ success: true, action: 'app_redirect_rate_limited', message_id: persisted.mensagem.id }), {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
      if (asksForSupport && !recentAck) {
        const firstName = String(profile.name || '').trim().split(/\s+/)[0];
        const ack = `${firstName ? firstName + ', ' : ''}eu tô aqui com você. 💛 Que bom que você me chamou.\nVamos conversar com calma no App — lá eu consigo te acompanhar de verdade. Vou te mandar o acesso agora.`;
        const ackResult = await sendMessage(cleanPhone, ack, undefined, profile.user_id);
        if (ackResult.success) {
          await supabase.from('messages').insert({
            user_id: profile.user_id, role: 'assistant', content: ack, channel: 'whatsapp',
            metadata: { kind: 'support_acknowledgement' },
          });
        }
      }

      const firstMigration = !(profile as any).whatsapp_app_migration_sent_at;
      const destination = isDegustacaoLead && !firstMigration ? 'planos' : wantsSessionArea(messageText || '') ? 'sessoes' : 'conversar';
      const internalSecret = Deno.env.get('INTERNAL_WEBHOOK_SECRET');
      if (!internalSecret) throw new Error('INTERNAL_WEBHOOK_SECRET ausente');
      const accessResponse = await fetch(`${supabaseUrl}/functions/v1/portal-whatsapp-access`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${supabaseServiceKey}`,
          'x-internal-secret': internalSecret,
        },
        body: JSON.stringify({
          action: 'request',
          phone: cleanPhone,
          destination,
          message_variant: destination === 'planos' ? 'degustacao_plans' : firstMigration ? 'app_migration' : 'app_redirect',
        }),
      });
      const accessResult = await accessResponse.json().catch(() => ({}));
      if (!accessResponse.ok || !accessResult?.sent) throw new Error(`Redirecionamento ao App não enviado (${accessResponse.status})`);

      const sentAt = new Date().toISOString();
      await Promise.all([
        accessResult.sent_text ? supabase.from('messages').insert({
          user_id: profile.user_id,
          role: 'assistant',
          content: accessResult.sent_text,
          channel: 'whatsapp',
          metadata: { kind: 'app_migration_redirect', destination },
        }) : Promise.resolve(),
        supabase.from('profiles').update({
          whatsapp_app_migration_sent_at: firstMigration ? sentAt : (profile as any).whatsapp_app_migration_sent_at,
          whatsapp_app_redirect_last_sent_at: sentAt,
          whatsapp_app_redirect_count: Number((profile as any).whatsapp_app_redirect_count || 0) + 1,
          last_app_invite_sent_at: (profile as any).last_app_invite_sent_at || sentAt,
        }).eq('id', profile.id),
        supabase.from('portal_value_events').insert({
          user_id: profile.user_id,
          feature: destination === 'sessoes' ? 'session' : 'conversation',
          event_type: firstMigration ? 'whatsapp_migration_presented' : 'whatsapp_redirect_presented',
          source: 'whatsapp',
          metadata: { destination, inbound_message_id: persisted.mensagem.id },
        }),
      ]);

      return new Response(JSON.stringify({ success: true, action: firstMigration ? 'app_migration_sent' : 'app_redirect_sent' }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // ========================================================================
    // INTERRUPTION SYSTEM
    // ========================================================================
    currentMessageId = messageId || `msg_${Date.now()}`;
    originatingMessageId = currentMessageId;
    turnOwnerToken = crypto.randomUUID();

    // ========================================================================
    // ENTREGA DETERMINÍSTICA DE CONTEÚDO RICO (clique em template Quick Reply)
    //
    // Twilio envia em cada clique de botão:
    //   MessageType = "button"
    //   ButtonText  = texto exato do botão clicado (ex: "Ver pergunta", "Acessar")
    //   OriginalRepliedMessageSid = SID da mensagem-template clicada
    //
    // Fluxo:
    //   1. Se MessageType !== 'button' → segue fluxo normal (aura-agent).
    //   2. Se for botão:
    //      a) Lookup em template_definitions por button_text (case-insensitive)
    //         para descobrir delivers_content_type ('weekly_question' | 'monthly_letter').
    //      b) Lookup do registro em weekly_questions / monthly_letters cujo
    //         trigger_message_sid == OriginalRepliedMessageSid.
    //         Fallback: registro mais recente do usuário ainda não entregue
    //         (≤ 24h) — cobre cliques em templates antigos sem trigger_message_sid.
    //      c) Entrega o conteúdo (texto livre), marca delivered_at, libera lock,
    //         e RETORNA — não chamamos o aura-agent porque clique é comando, não conversa.
    //      d) Se algo falhar (template_definitions sem match, registro inexistente),
    //         cai pro fluxo normal — a Aura responde como se fosse texto.
    // ========================================================================
    const isButtonClick = messageType === 'button' && buttonText && originalRepliedMessageSid;
    if (isButtonClick) {
      try {
        console.log(`🔘 [BUTTON] Click detectado — text="${buttonText}" originalSid="${originalRepliedMessageSid}"`);

        // a) Resolver o tipo de conteúdo via template_definitions
        const { data: templateDef } = await supabase
          .from('template_definitions')
          .select('template_name, delivers_content_type, button_text')
          .ilike('button_text', buttonText.trim())
          .eq('is_active', true)
          .maybeSingle();

        if (!templateDef) {
          console.warn(`⚠️ [BUTTON] Sem template_definition para button_text="${buttonText}". Caindo no fluxo normal.`);
        } else {
          const contentType = templateDef.delivers_content_type;
          console.log(`🎯 [BUTTON] Template "${templateDef.template_name}" entrega "${contentType}"`);

          // b) Buscar o registro pendente. Match primário por trigger_message_sid;
          //    fallback por janela de 24h se SID não bater (templates legados).
          const ONE_DAY_AGO = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
          let deliveryDone = false;

          if (contentType === 'monthly_letter') {
            let { data: rec } = await supabase
              .from('monthly_letters')
              .select('id, preview_text')
              .eq('user_id', profile.user_id)
              .eq('trigger_message_sid', originalRepliedMessageSid)
              .is('delivered_at', null)
              .maybeSingle();

            if (!rec) {
              const { data: fb } = await supabase
                .from('monthly_letters')
                .select('id, preview_text')
                .eq('user_id', profile.user_id)
                .is('delivered_at', null)
                .not('trigger_sent_at', 'is', null)
                .gte('trigger_sent_at', ONE_DAY_AGO)
                .order('trigger_sent_at', { ascending: false })
                .limit(1)
                .maybeSingle();
              if (fb) {
                console.log(`↪️ [BUTTON] Fallback monthly_letter por janela (id=${fb.id}) — SID não casou`);
                rec = fb;
              }
            }

            if (rec?.id && rec.preview_text) {
              const { data: claimed } = await supabase
                .from('monthly_letters')
                .update({ delivered_at: new Date().toISOString() })
                .eq('id', rec.id)
                .is('delivered_at', null)
                .select('id')
                .maybeSingle();

              if (claimed) {
                const titledLetter = prefixWithTitle(CLICK_DELIVERY_TITLES.monthly_letter, rec.preview_text);
                const sendResult = await sendMessage(cleanPhone, titledLetter, profile.user_id);
                if (!sendResult.success) {
                  await supabase.from('monthly_letters').update({ delivered_at: null }).eq('id', rec.id);
                  console.warn(`⚠️ [BUTTON] Falha envio Carta Mensal (${rec.id}): ${sendResult.error}`);
                } else {
                  // Persiste como mensagem assistant pra Aura ter o contexto
                  // da carta ao processar a próxima resposta livre do usuário.
                  await supabase.from('messages').insert({
                    user_id: profile.user_id,
                    role: 'assistant',
                    content: titledLetter,
                  });
                  console.log(`💌 [BUTTON] Preview Carta Mensal entregue (id=${rec.id})`);
                  deliveryDone = true;
                }
              }
            } else {
              console.warn(`⚠️ [BUTTON] Nenhuma monthly_letter pendente encontrada para user ${profile.user_id}`);
            }
          } else {
            console.warn(`⚠️ [BUTTON] delivers_content_type desconhecido: "${contentType}"`);
          }

          // d) Se entregou, encerra aqui — clique de botão é comando, não conversa.
          if (deliveryDone) {
            return new Response(
              JSON.stringify({ status: 'delivered', content_type: contentType }),
              { headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
            );
          }
          // Se não entregou, cai pro fluxo normal (Aura responde como se fosse texto).
        }

        // ====================================================================
        // FALLBACK DETERMINÍSTICO POR pending_insight
        // --------------------------------------------------------------------
        // Cobre Jornadas (`[CONTENT]<teaser+link>`) e Resumo Semanal
        // (`[WEEKLY_REPORT]<teaser+link>`). Esses fluxos disparam um template
        // (jornada_disponivel / aura_weekly_report_v2) e gravam o teaser em
        // profiles.pending_insight. Quando o usuário clica no botão do
        // template, MessageType === 'button' chega aqui — entregamos o
        // conteúdo gravado direto, sem chamar o aura-agent.
        //
        // Não precisamos de template_definitions porque o vínculo é o próprio
        // pending_insight: se ele existe + houve clique de botão, é entrega.
        // ====================================================================
        try {
          const pi = (profile as { pending_insight?: string | null }).pending_insight;
          if (pi && typeof pi === 'string') {
            let marker: '[CONTENT]' | '[WEEKLY_REPORT]' | null = null;
            if (pi.startsWith('[CONTENT]')) marker = '[CONTENT]';
            else if (pi.startsWith('[WEEKLY_REPORT]')) marker = '[WEEKLY_REPORT]';

            if (marker) {
              const directContent = pi.replace(marker, '').trim();
              if (directContent.length > 0) {
                const title = marker === '[CONTENT]'
                  ? CLICK_DELIVERY_TITLES.content
                  : CLICK_DELIVERY_TITLES.weekly_report;
                const titledContent = prefixWithTitle(title, directContent);
                const sendResult = await sendMessage(cleanPhone, titledContent, profile.user_id);
                if (sendResult.success) {
                  await Promise.all([
                    supabase.from('messages').insert({
                      user_id: profile.user_id,
                      role: 'assistant',
                      content: titledContent,
                    }),
                    supabase.from('profiles').update({
                      pending_insight: null,
                      last_content_sent_at: new Date().toISOString(),
                    }).eq('id', profile.id),
                    supabase.from('aura_response_state').update({
                      is_responding: false,
                      pending_content: null,
                      pending_context: null,
                    }).eq('user_id', profile.user_id),
                  ]);
                  console.log(`⚡ [BUTTON-FALLBACK] Entregou ${marker} via pending_insight (${directContent.length} chars) — pulando aura-agent`);
                  return new Response(
                    JSON.stringify({ status: 'delivered', content_type: marker, source: 'pending_insight' }),
                    { headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
                  );
                } else {
                  console.warn(`⚠️ [BUTTON-FALLBACK] Falha enviando ${marker}: ${sendResult.error} — caindo no fluxo normal`);
                }
              }
            }
          }
        } catch (fbErr) {
          console.error('❌ [BUTTON-FALLBACK] Erro entregando pending_insight:', fbErr);
        }
      } catch (btnErr) {
        console.error('❌ [BUTTON] Erro no handler determinístico (caindo no fluxo normal):', btnErr);
      }
    }

    // Ensure row exists for atomic lock
    const { error: upsertError } = await supabase
      .from('aura_response_state')
      .upsert({ user_id: profile.user_id, updated_at: new Date().toISOString() }, { onConflict: 'user_id', ignoreDuplicates: true });

    if (upsertError) {
      console.error(`❌ Lock upsert FAILED for user ${profile.user_id}:`, upsertError.message);
    } else {
      console.log(`🔒 Lock upsert OK for user ${profile.user_id}`);
    }

    // ATOMIC LOCK: single UPDATE that only succeeds if is_responding = false
    const responseStartedAt = new Date().toISOString();
    const { data: lockResult } = await supabase
      .from('aura_response_state')
      .update({
        is_responding: true,
        response_started_at: responseStartedAt,
        last_user_message_id: currentMessageId,
        owner_token: turnOwnerToken,
      })
      .eq('user_id', profile.user_id)
      .eq('is_responding', false)
      .select();

    if (!lockResult || lockResult.length === 0) {
      // Lock não adquirido: sinaliza a nova fala ao turno ativo e só toma posse
      // se o dono anterior estiver realmente vencido.
      const { data: currentState } = await supabase
        .from('aura_response_state')
        .select('response_started_at, owner_token')
        .eq('user_id', profile.user_id)
        .maybeSingle();

      const respondingAge = Date.now() - new Date(currentState?.response_started_at || 0).getTime();

      if (respondingAge < 240000) {
        // PERSIST message BEFORE aborting so the winning worker can accumulate it
        if (!isInApp && messageText) {
          await persistirMensagemRecebidaWhatsapp(
            supabase,
            profile.user_id,
            messageText,
            currentMessageId,
          );
          console.log(`💾 Pre-lock: persisted message for accumulation by winning worker`);
        }
        await supabase.from('aura_response_state')
          .update({ last_user_message_id: currentMessageId, updated_at: new Date().toISOString() })
          .eq('user_id', profile.user_id);
        if (isInApp && currentMessageId) {
          await supabase.from('chat_turn_metrics').update({
            completed_at: new Date().toISOString(),
            status: 'interrupted',
            error_code: 'coalesced_with_active_turn',
          }).eq('user_id', profile.user_id).eq('client_message_id', currentMessageId);
        }
        console.log(`🛑 ABORT: Lock atômico — outro worker respondendo (age: ${Math.round(respondingAge / 1000)}s). Mensagem será acumulada.`);
        return new Response(JSON.stringify({ status: 'debounced_concurrent', reason: 'another_worker_responding' }), {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      // Trava vencida: aquisição comparando o dono lido para impedir dois vencedores.
      console.log(`⚠️ Lock stale (${Math.round(respondingAge / 1000)}s), forçando aquisição`);
      const { data: forcedLock } = await supabase.from('aura_response_state')
        .update({ is_responding: true, response_started_at: responseStartedAt, last_user_message_id: currentMessageId, owner_token: turnOwnerToken })
        .eq('user_id', profile.user_id)
        .eq('response_started_at', currentState?.response_started_at)
        .select();
      if (!forcedLock?.length) {
        if (isInApp && currentMessageId) {
          await supabase.from('chat_turn_metrics').update({
            completed_at: new Date().toISOString(),
            status: 'interrupted',
            error_code: 'stale_lock_race_lost',
          }).eq('user_id', profile.user_id).eq('client_message_id', currentMessageId);
        }
        return new Response(JSON.stringify({ status: 'debounced_concurrent', reason: 'stale_lock_race_lost' }), {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
    }

    // Helper to release lock on early returns
    const releaseLock = async () => {
      try {
        await supabase
          .from('aura_response_state')
          .update({ is_responding: false })
          .eq('user_id', profile.user_id)
          .eq('owner_token', turnOwnerToken);
      } catch (e) {
        console.error(`⚠️ Erro ao liberar lock para user ${profile.user_id}:`, e);
      }
    };
    const completeInAppTurn = async (status: 'completed' | 'interrupted' | 'failed' = 'completed', errorCode?: string) => {
      if (!isInApp || !currentMessageId) return;
      await supabase.from('chat_turn_metrics').update({
        completed_at: new Date().toISOString(),
        status,
        error_code: errorCode || null,
      }).eq('user_id', profile.user_id).eq('client_message_id', currentMessageId);
    };
    lockHeartbeatId = setInterval(() => {
      void supabase.from('aura_response_state')
        .update({ response_started_at: new Date().toISOString() })
        .eq('user_id', profile.user_id)
        .eq('owner_token', turnOwnerToken)
        .eq('is_responding', true);
    }, 30_000);

    try { // try/finally covers ALL code after lock acquisition to guarantee lock release

    // Read pending content from lock result or fresh query
    const responseState = lockResult?.[0] || (await supabase.from('aura_response_state').select('*').eq('user_id', profile.user_id).maybeSingle()).data;
    if (responseState?.processed_user_message_id === currentMessageId) {
      await completeInAppTurn('interrupted', 'source_duplicate');
      await releaseLock();
      return new Response(JSON.stringify({ status: 'ignored', reason: 'source_duplicate' }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }
    if (isInApp && currentMessageId) {
      processingStartedMs = performance.now();
      console.log('⏱️ [CHAT-START]', JSON.stringify({
        client_message_id: currentMessageId,
        worker_before_processing_ms: Math.round(processingStartedMs - workerEnteredAt),
      }));
      await supabase.from('chat_turn_metrics').update({
        processing_started_at: new Date().toISOString(),
        status: 'processing',
      }).eq('user_id', profile.user_id).eq('client_message_id', currentMessageId);
    }

    const pendingIsValid = responseState?.pending_expires_at && new Date(responseState.pending_expires_at).getTime() > Date.now();
    const pendingContent = pendingIsValid ? responseState?.pending_content || null : null;
    const pendingContext = pendingIsValid ? responseState?.pending_context || null : null;
    const lastUserContext = responseState?.last_user_context || null;

    if (pendingContent) {
      console.log(`📦 Found pending content from interrupted response: ${pendingContent.substring(0, 100)}...`);
    }

    // ========================================================================
    // PERSIST INBOUND MESSAGE (after lock — prevents duplicates from competing workers)
    // ========================================================================
    let inboundSaved = Boolean(isInApp && inboundMessageDbId);
    let inboundMessageCreatedAt: string | null = null;
    if (isInApp && inboundMessageDbId) {
      const { data: persistedInbound } = await supabase
        .from('messages')
        .select('created_at')
        .eq('id', inboundMessageDbId)
        .eq('user_id', profile.user_id)
        .maybeSingle();
      inboundMessageCreatedAt = persistedInbound?.created_at ?? null;
      currentInboundMessageDbId = inboundMessageDbId;
    } else if (messageText) {
      try {
        const resultadoPersistencia = await persistirMensagemRecebidaWhatsapp(
          supabase,
          profile.user_id,
          messageText,
          currentMessageId,
        );
        const insertedMsg = resultadoPersistencia.mensagem;
        inboundSaved = true;
        inboundMessageCreatedAt = insertedMsg.created_at;
        currentInboundMessageDbId = insertedMsg.id;
        console.log(`💾 Inbound message persisted for user ${profile.user_id} (id: ${insertedMsg.id}, criada: ${resultadoPersistencia.criada})`);
      } catch (persistErr) {
        const persistMessage = persistErr instanceof Error ? persistErr.message : String(persistErr);
        console.error('❌ Failed to persist inbound message:', persistErr);
        await logFailedMessage(
          supabase,
          profile.user_id,
          cleanPhone,
          messageText,
          `Falha ao gravar mensagem recebida: ${persistMessage}`,
        );
        throw persistErr;
      }
    }

    // Incrementa trial_conversations_count para usuários que entraram no funil
    // (qualquer um com trial_started_at): cobre trial Stripe + ativos PIX,
    // que entram já como 'active' mas precisam aparecer em "Responderam".
    if (inboundSaved && profile.trial_started_at && ['trial', 'active'].includes(profile.status)) {
      try {
        await supabase
          .from('profiles')
          .update({ trial_conversations_count: (profile.trial_conversations_count || 0) + 1 })
          .eq('id', profile.id);
        console.log(`📊 Funnel reply counter incremented for ${profile.user_id} (${profile.status}): ${(profile.trial_conversations_count || 0) + 1}`);
      } catch (e) {
        console.warn('⚠️ Failed to increment funnel reply counter:', e);
      }
    }

    // ========================================================================
    // RESET FOLLOW-UP COUNT
    // ========================================================================
    await supabase
      .from('conversation_followups')
      .update({ followup_count: 0, last_user_message_at: new Date().toISOString() })
      .eq('user_id', profile.user_id);
    console.log(`🔄 Follow-up count reset for user ${profile.user_id}`);

    // ========================================================================
    // HANDLE FAILED AUDIO TRANSCRIPTION
    // ========================================================================
    if (hasAudio && !messageText) {
      console.log(`🎤 Audio transcription failed for user ${profile.user_id} — sending fallback and releasing lock`);
      
      const audioErrorText = "Desculpa, não consegui ouvir seu áudio direito. Pode me mandar por texto ou tentar gravar de novo?";
      if (isInApp) {
        await supabase.from('messages').insert({
          user_id: profile.user_id,
          role: 'assistant',
          content: audioErrorText,
          channel: 'in_app',
          delivery_status: 'delivered',
        });
      } else {
        await sendMessage(cleanPhone, audioErrorText);
      }
      await completeInAppTurn('failed', 'audio_transcription_failed');
      await releaseLock();
      return new Response(JSON.stringify({ status: 'audio_transcription_failed' }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // ========================================================================
    // PREFERÊNCIA DE CANAL (voz/texto) — detectada ANTES de qualquer handler
    // ------------------------------------------------------------------------
    // Motivo: o pedido "me responde por áudio" chegava e podia ser engolido por
    // outro estado (ex.: Cápsula do Tempo), fazendo a AURA prometer áudio e
    // entregar texto. Agora a preferência é persistida no perfil sempre, mesmo
    // que o turno seja encerrado por outro fluxo.
    // ========================================================================
    const channelPref = detectChannelPreference(messageText || '');
    if (channelPref) {
      await supabase.from('profiles').update({
        voice_mode: channelPref,
        voice_mode_set_at: new Date().toISOString(),
      }).eq('user_id', profile.user_id);
      profile.voice_mode = channelPref;
      profile.voice_mode_set_at = new Date().toISOString();
      console.log(`🎚️ voice_mode persistido: ${channelPref}`);
    }

    // ========================================================================
    // TIME CAPSULE HANDLING
    // ========================================================================
    let capsuleState = profile.awaiting_time_capsule;

    // Expiração determinística + saídas de segurança (roda ANTES dos handlers,
    // senão o bloco de timeout nunca é alcançado para os estados que prendem).
    if (capsuleState === 'awaiting_audio' || capsuleState === 'awaiting_confirmation') {
      const setAtRaw = profile.capsule_state_set_at;
      const setAt = setAtRaw ? new Date(setAtRaw).getTime() : null;
      const expired = setAt === null || (Date.now() - setAt) > 60 * 60 * 1000; // 1h
      const overCap = (profile.capsule_prompt_count || 0) >= 2;
      const escapeIntent = channelPref !== null;

      if (expired || overCap || escapeIntent) {
        console.log(`🚪 Cápsula abandonada (expired=${expired}, overCap=${overCap}, escapeIntent=${escapeIntent}) — seguindo fluxo normal`);
        await supabase.from('profiles').update({
          awaiting_time_capsule: null,
          pending_capsule_audio_url: null,
          capsule_state_set_at: null,
          capsule_prompt_count: 0,
        }).eq('user_id', profile.user_id);
        capsuleState = null;
      }
    }

    if (capsuleState === 'awaiting_audio' || capsuleState === 'awaiting_confirmation') {
      await supabase.from('profiles').update({
        capsule_prompt_count: (profile.capsule_prompt_count || 0) + 1,
      }).eq('user_id', profile.user_id);

      if (capsuleState === 'awaiting_audio') {
        if (hasAudio && audioUrl) {
          await supabase.from('profiles').update({
            awaiting_time_capsule: 'awaiting_confirmation',
            pending_capsule_audio_url: audioUrl,
            capsule_state_set_at: new Date().toISOString(),
            capsule_prompt_count: 0,
          }).eq('user_id', profile.user_id);

          const confirmMsg = `Recebi seu áudio! 🎙️ Ficou do jeito que você queria?\n\nSe quiser regravar, manda outro áudio. Se tiver bom, me diz "pode guardar" 💜`;
          await sendMessage(cleanPhone, confirmMsg);
          await supabase.from('messages').insert([
            ...(!inboundSaved ? [{ user_id: profile.user_id, role: 'user', content: messageText || '[áudio para cápsula do tempo]' }] : []),
            { user_id: profile.user_id, role: 'assistant', content: confirmMsg },
          ]);
          inboundSaved = true;
          await completeInAppTurn();
          await releaseLock();
          return new Response(JSON.stringify({ status: 'capsule_audio_received' }), {
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          });
        }

        // Check for cancellation intent before sending reminder
        const lowerMsgAudio = (messageText || '').toLowerCase().trim();
        if (/deixa|cancela|desist|não quero|nao quero|esquece|para|parar/i.test(lowerMsgAudio)) {
          await supabase.from('profiles').update({ awaiting_time_capsule: null, pending_capsule_audio_url: null, capsule_state_set_at: null, capsule_prompt_count: 0 }).eq('user_id', profile.user_id);
          const cancelMsg = `Tudo bem! Quando quiser gravar uma cápsula do tempo, é só falar 💜`;
          await sendMessage(cleanPhone, cancelMsg);
          await supabase.from('messages').insert([
            ...(!inboundSaved ? [{ user_id: profile.user_id, role: 'user', content: messageText }] : []),
            { user_id: profile.user_id, role: 'assistant', content: cancelMsg },
          ]);
          inboundSaved = true;
          await completeInAppTurn();
          await releaseLock();
          return new Response(JSON.stringify({ status: 'capsule_cancelled' }), {
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          });
        }

        const reminderMsg = `Manda um áudio pra eu guardar sua voz! 🎙️ Quando quiser desistir, é só dizer "deixa pra lá" 💜`;
        await sendMessage(cleanPhone, reminderMsg);
        await supabase.from('messages').insert([
          ...(!inboundSaved ? [{ user_id: profile.user_id, role: 'user', content: messageText }] : []),
          { user_id: profile.user_id, role: 'assistant', content: reminderMsg },
        ]);
        inboundSaved = true;
        await completeInAppTurn();
        await releaseLock();
        return new Response(JSON.stringify({ status: 'capsule_awaiting_audio_reminder' }), {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      if (capsuleState === 'awaiting_confirmation') {
        if (hasAudio && audioUrl) {
          await supabase.from('profiles').update({ pending_capsule_audio_url: audioUrl }).eq('user_id', profile.user_id);
          const replaceMsg = `Troquei o áudio! 🎙️ Esse ficou bom? Me diz "pode guardar" quando tiver certeza 💜`;
          await sendMessage(cleanPhone, replaceMsg);
          await supabase.from('messages').insert([
            ...(!inboundSaved ? [{ user_id: profile.user_id, role: 'user', content: messageText || '[novo áudio para cápsula]' }] : []),
            { user_id: profile.user_id, role: 'assistant', content: replaceMsg },
          ]);
          inboundSaved = true;
          await completeInAppTurn();
          await releaseLock();
          return new Response(JSON.stringify({ status: 'capsule_audio_replaced' }), {
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          });
        }

        const lowerMsg = (messageText || '').toLowerCase().trim();

        if (/deixa|cancela|desist|não quero|nao quero|esquece|para|parar/i.test(lowerMsg)) {
          await supabase.from('profiles').update({ awaiting_time_capsule: null, pending_capsule_audio_url: null, capsule_state_set_at: null, capsule_prompt_count: 0 }).eq('user_id', profile.user_id);
          const cancelMsg = `Tudo bem! Quando quiser gravar uma cápsula do tempo, é só falar 💜`;
          await sendMessage(cleanPhone, cancelMsg);
          await supabase.from('messages').insert([
            ...(!inboundSaved ? [{ user_id: profile.user_id, role: 'user', content: messageText }] : []),
            { user_id: profile.user_id, role: 'assistant', content: cancelMsg },
          ]);
          inboundSaved = true;
          await completeInAppTurn();
          await releaseLock();
          return new Response(JSON.stringify({ status: 'capsule_cancelled' }), {
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          });
        }

        if (/sim|pode|guard|confirm|ficou|bom|bora|manda|salv|tá (bom|ótimo|perfeito)|ta (bom|otimo|perfeito)|perfeito|certeza|isso/i.test(lowerMsg)) {
          const pendingUrl = profile.pending_capsule_audio_url;
          if (!pendingUrl) {
            await supabase.from('profiles').update({ awaiting_time_capsule: null, pending_capsule_audio_url: null, capsule_state_set_at: null, capsule_prompt_count: 0 }).eq('user_id', profile.user_id);
          } else {
            const deliverAt = new Date(Date.now() + 90 * 24 * 60 * 60 * 1000);
            let transcription: string | null = null;
            try { transcription = await transcribeAudio(pendingUrl); } catch (e) { console.warn('⚠️ Could not transcribe capsule audio:', e); }

            await supabase.from('time_capsules').insert({
              user_id: profile.user_id, audio_url: pendingUrl, transcription,
              deliver_at: deliverAt.toISOString(),
              context_message: `Cápsula gravada em ${new Date().toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' })}`,
            });
            await supabase.from('profiles').update({ awaiting_time_capsule: null, pending_capsule_audio_url: null, capsule_state_set_at: null, capsule_prompt_count: 0 }).eq('user_id', profile.user_id);

            const deliverDateStr = deliverAt.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'America/Sao_Paulo' });
            const savedMsg = `Guardei sua mensagem com carinho! 💜✨\n\nVou te enviar de volta no dia ${deliverDateStr}. Vai ser uma surpresa especial do seu eu de hoje pro seu eu do futuro 🫶`;
            await sendMessage(cleanPhone, savedMsg);
            await supabase.from('messages').insert([
              ...(!inboundSaved ? [{ user_id: profile.user_id, role: 'user', content: messageText }] : []),
              { user_id: profile.user_id, role: 'assistant', content: savedMsg },
            ]);
            inboundSaved = true;
            console.log(`✅ Time capsule saved for user ${profile.user_id}, deliver_at: ${deliverDateStr}`);
            await completeInAppTurn();
            await releaseLock();
            return new Response(JSON.stringify({ status: 'capsule_saved' }), {
              headers: { ...corsHeaders, 'Content-Type': 'application/json' },
            });
          }
        }

        // Unrecognized response — clear capsule state, continue normal flow
        await supabase.from('profiles').update({ awaiting_time_capsule: null, pending_capsule_audio_url: null, capsule_state_set_at: null, capsule_prompt_count: 0 }).eq('user_id', profile.user_id);
        console.log('⚠️ Capsule confirmation state cleared - unrecognized response, continuing normal flow');
      }
    }

    // (O antigo timeout de 24h baseado em profile.updated_at foi removido:
    //  ficava DEPOIS dos returns dos estados que prendiam o usuário — código
    //  morto — e o campo era resetado por qualquer escrita no perfil.
    //  A expiração real de 1h agora roda ANTES dos handlers, acima.)

    // ========================================================================
    // SESSION RATING
    // ========================================================================
    const ratingResult = await handleSessionRating(supabase, profile.user_id, messageText);
    if (ratingResult.handled && ratingResult.response) {
      console.log(`✅ Session rating handled for user ${profile.user_id}`);
      
      await sendMessage(cleanPhone, ratingResult.response);
      if (!inboundSaved) {
        await supabase.from('messages').insert({ user_id: profile.user_id, role: 'user', content: messageText });
        inboundSaved = true;
      }
      await supabase.from('messages').insert({ user_id: profile.user_id, role: 'assistant', content: ratingResult.response });
      await completeInAppTurn();
      await releaseLock();
      return new Response(JSON.stringify({ status: 'rating_handled' }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // ========================================================================
    // SESSION CONFIRMATION
    // ========================================================================
    const confirmationResult = await handleSessionConfirmation(supabase, profile.user_id, messageText);
    if (confirmationResult.handled && confirmationResult.response) {
      console.log(`✅ Session confirmation handled for user ${profile.user_id}`);
      
      await sendMessage(cleanPhone, confirmationResult.response);
      if (!inboundSaved) {
        await supabase.from('messages').insert({ user_id: profile.user_id, role: 'user', content: messageText });
        inboundSaved = true;
      }
      await supabase.from('messages').insert({ user_id: profile.user_id, role: 'assistant', content: confirmationResult.response });
      await completeInAppTurn();
      await releaseLock();
      return new Response(JSON.stringify({ status: 'confirmation_handled' }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // ========================================================================
    // INITIAL DELAY — Simulates "reading" the message
    // ========================================================================
    const initialDelay = isInApp ? 0 : 1500 + Math.random() * 2000;
    console.log(`⏳ Initial thinking delay: ${Math.round(initialDelay)}ms`);
    await new Promise(resolve => setTimeout(resolve, initialDelay));

    // ========================================================================
    // DEBOUNCE REMOVIDO
    // ========================================================================
    // O bloco de debounce foi removido porque causava deadlock:
    // o Worker 1 (com lock) via a msg do Worker 2 no banco e se auto-abortava,
    // enquanto o Worker 2 já tinha abortado por não ter o lock.
    // A lógica de acumulação abaixo já resolve o caso de msgs sequenciais —
    // ela junta todas as msgs do usuário desde a última resposta da Aura.
    // O lock atômico garante que apenas 1 worker processa por vez.
    // ========================================================================

    // --- ACCUMULATE sequential user messages since last assistant response ---
    const { data: lastAssistantCandidates } = await supabase
      .from('messages')
      .select('created_at, metadata')
      .eq('user_id', profile.user_id)
      .eq('role', 'assistant')
      .order('created_at', { ascending: false })
      .limit(40);
    const lastAssistantMsg = lastAssistantCandidates?.find((entry) => entry.metadata?.kind !== 'response_failure');

    // Uma falha terminal encerra aquele lote. Sem este limite, uma mensagem nova
    // podia puxar novamente falas antigas sem resposta e repetir indefinidamente
    // o mesmo erro.
    const { data: latestFailedTurn } = isInApp ? await supabase
      .from('chat_turn_metrics')
      .select('server_received_at')
      .eq('user_id', profile.user_id)
      .eq('channel', 'in_app')
      .eq('status', 'failed')
      .order('server_received_at', { ascending: false })
      .limit(1)
      .maybeSingle() : { data: null };

    const accumulationBoundary = [lastAssistantMsg?.created_at, latestFailedTurn?.server_received_at]
      .filter((value): value is string => typeof value === 'string')
      .sort()
      .at(-1);

    let accumulatedQuery = supabase
      .from('messages')
      .select('id, content, created_at, client_message_id, source_message_id')
      .eq('user_id', profile.user_id)
      .eq('role', 'user')
      .order('created_at', { ascending: true });

    if (accumulationBoundary) {
      accumulatedQuery = accumulatedQuery.gt('created_at', accumulationBoundary);
    }

    const { data: recentUserMsgs } = await accumulatedQuery;

    if (recentUserMsgs && recentUserMsgs.length > 1) {
      messageText = recentUserMsgs.map(m => m.content).join('\n');
      const latestAccumulatedMessage = recentUserMsgs[recentUserMsgs.length - 1];
      inboundMessageCreatedAt = latestAccumulatedMessage?.created_at ?? inboundMessageCreatedAt;
      currentMessageId = latestAccumulatedMessage?.client_message_id
        || latestAccumulatedMessage?.source_message_id
        || latestAccumulatedMessage?.id
        || currentMessageId;
      await supabase.from('aura_response_state')
        .update({ last_user_message_id: currentMessageId })
        .eq('user_id', profile.user_id)
        .eq('owner_token', turnOwnerToken);
      console.log(`📦 Accumulated ${recentUserMsgs.length} sequential messages into one`);
    }

    // ========================================================================
    // CALL AURA AGENT
    // ========================================================================
    console.log(`📱 Processing message from: ${cleanPhone?.substring(0, 4) ?? 'in_app'}***`);
    console.log(`💬 Message length: ${messageText.length} chars`);
    console.log(`🎤 Is audio message: ${isAudioMessage}`);

    // Lock already acquired atomically at line ~338

    // wasInterrupted, interruptedAtIndex, agentData declared at outer scope (line ~200)

    // ========================================================================
    // QUOTED MESSAGE — resolve o conteúdo da mensagem citada (reply nativo)
    // ------------------------------------------------------------------------
    // Quando o usuário usa "Responder" no WhatsApp citando uma mensagem da AURA,
    // o webhook recebe o SID (Twilio) ou wamid (Meta) da mensagem original. Aqui
    // buscamos o body via Twilio API e injetamos como `quoted_message` no
    // payload do aura-agent. Isso evita que a Aura assuma que o usuário está
    // respondendo à última mensagem dela quando, na verdade, está respondendo
    // a uma mensagem mais antiga.
    //
    // Pulamos esta resolução em cliques de botão (Quick Reply) — esses já têm
    // fast-path determinístico tratado antes deste ponto.
    // ========================================================================
    let quotedMessageBody: string | null = null;
    const isButtonClickReply = messageType === 'button';
    if (!isButtonClickReply && originalRepliedMessageSid) {
      console.log(`💬 [QUOTED] Twilio reply detected — fetching SID ${originalRepliedMessageSid}`);
      quotedMessageBody = await fetchTwilioQuotedBody(originalRepliedMessageSid);
      if (quotedMessageBody) {
        console.log(`💬 [QUOTED] Resolved body (${quotedMessageBody.length} chars): "${quotedMessageBody.substring(0, 80)}..."`);
      } else {
        console.log(`💬 [QUOTED] Could not resolve body for SID ${originalRepliedMessageSid}`);
      }
    }

    // ========================================================================
    // CONTEXTO PROATIVO desativado — Pergunta da Semana removida do produto.
    // ========================================================================
    const proactiveContext: { kind: string; question: string; minutesAgo: number } | null = null;

    // Helper: call aura-agent with timeout and optional minimal context
    async function callAuraAgent(useMinimalContext = false): Promise<any> {
      const controller = new AbortController();
      const timeoutMs = isInApp ? (useMinimalContext ? 15_000 : 22_000) : 50_000;
      const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
      try {
        const body: any = {
          message: messageText,
          user_id: profile.user_id,
          phone: cleanPhone,
          is_audio_message: isAudioMessage,
          pending_content: pendingContent,
          pending_context: pendingContext,
          last_user_context: lastUserContext,
          inbound_message_created_at: inboundMessageCreatedAt,
          // Conteúdo da mensagem citada via "Responder" nativo do WhatsApp
          quoted_message: quotedMessageBody,
          // Contexto de mensagem proativa recente (Pergunta da Semana, etc.)
          proactive_context: proactiveContext,
          journey_episode_id: typeof journeyEpisodeId === 'string' ? journeyEpisodeId : null,
          resume_session_id: typeof resumeSessionId === 'string' ? resumeSessionId : null,
          client_message_id: typeof currentMessageId === 'string' ? currentMessageId : null,
        };
        if (useMinimalContext) {
          body.minimal_context = true;
        }
        const resp = await fetch(`${supabaseUrl}/functions/v1/aura-agent`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${supabaseServiceKey}`,
            'X-Internal-Auth': Deno.env.get('INTERNAL_WEBHOOK_SECRET') ?? '',
          },
          body: JSON.stringify(body),
          signal: controller.signal,
        });
        clearTimeout(timeoutId);
        if (!resp.ok) {
          const errorText = await resp.text();
          throw new Error(`Agent HTTP ${resp.status}: ${errorText}`);
        }
        return await resp.json();
      } catch (err) {
        clearTimeout(timeoutId);
        throw err;
      }
    }

    // No aplicativo, uma tentativa normal e uma enxuta evitam espera prolongada.
    // No WhatsApp mantemos a tolerância histórica de três tentativas.
    if (simulateTransientFailure) {
      // A retomada interna não encaminha o cabeçalho, portanto esta falha acontece uma única vez.
      throw new Error('Teste interno: falha transitória 503 antes da chamada ao agente (Agent HTTP 503)');
    }
    let lastError: any = null;
    agentInvokeStartedMs = performance.now();
    console.log(`🚀 [INVOKE] aura-agent for user=${profile.user_id} phone=${cleanPhone?.substring(0, 4) ?? 'in_app'}*** msgLen=${messageText.length} pending_insight=${profile.pending_insight ? 'YES' : 'no'}`);
    const maxAttempts = isInApp ? 2 : 3;
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        const useMinimal = attempt === maxAttempts;
        console.log(`🔄 aura-agent attempt ${attempt}/${maxAttempts}${useMinimal ? ' (minimal_context)' : ''}...`);
        agentData = await callAuraAgent(useMinimal);
        agentReturnedMs = performance.now();
        lastError = null;
        break;
      } catch (err: any) {
        lastError = err;
        const isTimeout = err.name === 'AbortError';
        console.error(`❌ aura-agent attempt ${attempt} failed (${isTimeout ? 'TIMEOUT' : err.message})`);
        if (attempt < maxAttempts) {
          const retryDelay = isInApp ? 150 : 2000;
          console.log(`⏳ Waiting ${retryDelay}ms before retry...`);
          await new Promise(r => setTimeout(r, retryDelay));
        }
      }
    }

    if (lastError || !agentData) {
      // Log estruturado para debug futuro de invocações que falham silenciosamente
      try {
        await supabase.from('failed_message_log').insert({
          user_id: profile.user_id,
          phone: cleanPhone,
          content: messageText.substring(0, 500),
          error: `aura-agent invoke failed after ${maxAttempts} attempts: ${lastError?.message || 'no agentData'}`,
          function_name: 'process-webhook-message',
        });
      } catch (logErr) {
        console.error('⚠️ Failed to write failed_message_log:', logErr);
      }
      throw lastError || new Error(`All ${maxAttempts} aura-agent attempts failed`);
    }

    // Clear pending content after passing to agent
    if (pendingContent) {
      await supabase.from('aura_response_state')
        .update({ pending_content: null, pending_context: null, pending_expires_at: null })
        .eq('user_id', profile.user_id)
        .eq('owner_token', turnOwnerToken);
    }

    console.log('🤖 Agent response:', JSON.stringify(agentData, null, 2));

    // ========================================================================
    // RE-ACUMULAÇÃO PÓS-AGENTE
    // ========================================================================
    // Verifica se novas msgs do usuário chegaram enquanto o agente processava.
    // Se sim, re-acumula e re-chama o agente com o texto completo.
    // ========================================================================
    const { data: postAgentMsgs } = await supabase
      .from('messages')
      .select('id, content, created_at, client_message_id, source_message_id')
      .eq('user_id', profile.user_id)
      .eq('role', 'user')
      .gt('created_at', lastAssistantMsg?.created_at || '1970-01-01')
      .order('created_at', { ascending: true });

    if (postAgentMsgs && postAgentMsgs.length > (recentUserMsgs?.length || 1)) {
      const newAccumulatedText = postAgentMsgs.map(m => m.content).join('\n');
      if (newAccumulatedText !== messageText) {
        console.log(`📦 Re-acumulação: ${postAgentMsgs.length} msgs (antes: ${recentUserMsgs?.length || 1}). Re-chamando agente...`);
        messageText = newAccumulatedText;
        const latestPostAgentMessage = postAgentMsgs[postAgentMsgs.length - 1];
        currentMessageId = latestPostAgentMessage?.client_message_id || latestPostAgentMessage?.source_message_id || latestPostAgentMessage?.id || currentMessageId;
        await supabase.from('aura_response_state')
          .update({ last_user_message_id: currentMessageId })
          .eq('user_id', profile.user_id)
          .eq('owner_token', turnOwnerToken);
        // A mensagem mais nova já está no histórico. Se a segunda geração falhar,
        // não derrubamos a resposta inteira: o turno é retomado pelo mecanismo
        // abaixo usando somente a fala mais recente.
        try {
          agentData = await callAuraAgent(false);
          console.log('🤖 Agent re-response:', JSON.stringify(agentData, null, 2));
        } catch (reaccumulationError) {
          console.error('Falha na re-acumulação; preservando resposta pronta e retomando a fala mais recente:', reaccumulationError);
          shouldResumeInterruptedTurn = true;
        }
      }
    }


    // ========================================================================
    // UPDATE CONVERSATION TRACKING
    // ========================================================================
    const now = new Date().toISOString();
    const conversationStatus = agentData.conversation_status || 'neutral';
    const isSessionActive = agentData.session_active === true;
    // Follow-ups automáticos de conversa comum foram desativados — soavam forçados.
    // Mantemos APENAS quando há sessão formal ativa (45 min), pra retomar interrupções.
    const shouldEnableFollowup = isSessionActive;

    // Context is always cleared so conversation-followup regenerates it fresh
    // from the current messages via AI — prevents old topics leaking across sessions.
    await supabase
      .from('conversation_followups')
      .upsert({
        user_id: profile.user_id,
        last_user_message_at: shouldEnableFollowup ? now : null,
        followup_count: shouldEnableFollowup ? 0 : 99,
        conversation_context: null,
      }, { onConflict: 'user_id' });
    console.log(`📍 Conversation tracking updated - status: ${conversationStatus}, sessionActive: ${isSessionActive}, followup: ${shouldEnableFollowup}`);

    // ========================================================================
    // SEND RESPONSE MESSAGES (with interruption check)
    // ========================================================================

    // TRAVA 2 (sessão Simone, 22/08): quando a sessão está encerrando, a despedida
    // NÃO pode ser cortada por mensagem nova — senão a fala final sai pela metade
    // e o resumo/nota chega em cima de um turno truncado.
    const isClosingDelivery = agentData?.session_ended === true;
    if (isClosingDelivery) {
      console.log('🔒 Entrega de despedida — checagem de interrupção desativada para este envio');
    }

    for (let i = 0; i < (agentData.messages || []).length; i++) {
      const msg = agentData.messages[i];

      // Check for interruption before each bubble (except first)
      if (i > 0 && !isClosingDelivery) {
        const { data: currentState } = await supabase
          .from('aura_response_state')
          .select('last_user_message_id')
          .eq('user_id', profile.user_id)
          .maybeSingle();

        const hasNewMessage = currentState?.last_user_message_id &&
                              currentState.last_user_message_id !== currentMessageId;

        console.log(`🔍 Interruption check [${i}/${agentData.messages.length}]: local=${currentMessageId}, db=${currentState?.last_user_message_id}, match=${!hasNewMessage}`);

        if (hasNewMessage) {
          console.log(`🛑 INTERRUPÇÃO DETECTADA! Parando envio de ${agentData.messages.length - i} bubbles restantes.`);
          wasInterrupted = true;
          interruptedAtIndex = i;
          break;
        }
      }

      // Delay between bubbles
      if (i > 0 && msg.delay) {
        const actualDelay = isInApp ? Math.min(Math.max(msg.delay, 180), 550) : Math.min(msg.delay, 5000);
        console.log(`⏱️ Waiting ${actualDelay}ms before next message...`);
        await new Promise(resolve => setTimeout(resolve, actualDelay));
      }

      let responseText = (msg.text || msg.content || '').replace(/\|\|\|/g, '').trim();




      // Clean all known internal tags
      responseText = responseText
        .replace(/\[AGUARDANDO_RESPOSTA\]/gi, '')
        .replace(/\[CONVERSA_CONCLUIDA\]/gi, '')
        .replace(/\[MODO_AUDIO\]/gi, '')
        .replace(/\[VALOR_ENTREGUE\]/gi, '')
        .replace(/\[ENCERRAR_SESSAO\]/gi, '')
        .replace(/\[INICIAR_SESSAO\]/gi, '')
        .replace(/\[INSIGHTS\].*?\[\/INSIGHTS\]/gis, '')
        .replace(/\[AGENDAR_TAREFA:.*?\]/gi, '')
        .replace(/\[CANCELAR_TAREFA:\w+\]/gi, '')
        .trim();

      // Safety net: remove remaining [UPPERCASE_TAG] patterns
      responseText = responseText
        .replace(/\[\s*[A-Z_]{3,}(?::[^\]]*)?\s*\]/g, '')
        .replace(/\[\s*\/[A-Z_]{3,}\s*\]/g, '')
        .trim();


      if (!responseText) {
        console.log('⏭️ Skipping empty message');
        continue;
      }

      // Audio messages
      if (msg.isAudio) {
        console.log(`🎙️ Generating audio for: ${responseText.substring(0, 50)}...`);
        const { audioUrl, audioContent, storagePath: ttsStoragePath } = await generateTTS(responseText, profile.user_id);
        if (!audioUrl && !audioContent) {
          // Antes isso caía pra texto com apenas um console.log — falha invisível.
          console.error('❌ TTS retornou vazio; registrando falha e caindo pra texto');
          await logFailedMessage(supabase, profile.user_id, cleanPhone, responseText, 'tts_failed', 'process-webhook-message:audio');
        }
        if (audioUrl || audioContent) {
          if (isInApp && (audioUrl || audioContent)) {
            const { error: audioPersistError } = await supabase.from('messages').insert({
              user_id: profile.user_id,
              role: 'assistant',
              content: responseText,
              is_audio: true,
              audio_url: audioUrl,
              channel: 'in_app',
              delivery_status: 'delivered',
              metadata: { reply_to_message_id: inboundMessageDbId || null, assistant_persisted_at: new Date().toISOString(), tts_storage_path: ttsStoragePath },
            });
            if (audioPersistError) throw audioPersistError;
            sentAnyResponse = true;
            if (!firstResponseRecorded && currentMessageId) {
              firstResponseRecorded = true;
              await supabase.from('chat_turn_metrics').update({ first_response_at: new Date().toISOString() })
                .eq('user_id', profile.user_id).eq('client_message_id', currentMessageId);
            }
            continue;
          }

          let audioResult: SendResult;
          if (audioUrl) {
            console.log(`🔗 Sending audio via public URL: ${audioUrl}`);
            audioResult = await sendAudioUrl(cleanPhone, audioUrl);
          } else if (audioContent) {
            console.log(`📦 No audioUrl available, attempting base64 fallback (Z-API only)`);
            audioResult = await sendAudio(cleanPhone, audioContent);
          } else {
            continue;
          }
          if (audioResult.success) {
            sentAnyResponse = true;
            try {
              const { data: existingAssistant } = await supabase
                .from('messages').select('id')
                .eq('user_id', profile.user_id).eq('role', 'assistant').eq('content', responseText)
                .gte('created_at', new Date(Date.now() - 30000).toISOString())
                .limit(1).maybeSingle();
              if (!existingAssistant) {
                await supabase.from('messages').insert({ user_id: profile.user_id, role: 'assistant', content: responseText, is_audio: true });
              } else {
                console.log('⏭️ DEDUP: Assistant audio message already exists, skipping persist');
              }
            } catch {}
            continue;
          }
          console.error(`❌ Audio send failed (provider=${audioResult.provider}, error=${audioResult.error}), falling back to text`);
          await logFailedMessage(
            supabase, profile.user_id, cleanPhone, responseText,
            `audio_send_failed:${audioResult.provider || 'unknown'}:${audioResult.error || 'no_error'}`,
            'process-webhook-message:audio',
          );
        }
      }

      // Typing delay
      let typingSeconds: number;
      if (responseText.length < 50) typingSeconds = Math.max(1, Math.ceil(responseText.length / 30));
      else if (responseText.length < 100) typingSeconds = Math.ceil(responseText.length / 40);
      else typingSeconds = Math.min(Math.ceil(responseText.length / 35), 6);

      console.log(`📤 Sending text (${responseText.length} chars, ${typingSeconds}s typing): ${responseText.substring(0, 50)}...`);
      
      const sendResult: { success: boolean; provider: string; error?: string } = isInApp
        ? { success: true, provider: 'in_app' }
        : await sendMessage(cleanPhone, responseText);
      if (!sendResult.success) {
        console.error(`❌ CRITICAL: Failed to send main response to ${cleanPhone?.substring(0, 4)}***: ${sendResult.error}`);
        await logFailedMessage(supabase, profile.user_id, cleanPhone, responseText, sendResult.error);
        // Still persist to DB so context is not lost, but log the failure
      }
      if (!isInApp) sentAnyResponse = sendResult.success;
      if (!isInApp && !firstResponseRecorded && currentMessageId) {
        firstResponseRecorded = true;
        await supabase.from('chat_turn_metrics').update({ first_response_at: new Date().toISOString() })
          .eq('user_id', profile.user_id).eq('client_message_id', currentMessageId);
      }

      // Persist assistant message to DB (with dedup check)
      try {
        const { data: existingAssistant2 } = await supabase
          .from('messages').select('id')
          .eq('user_id', profile.user_id).eq('role', 'assistant').eq('content', responseText)
          .gte('created_at', new Date(Date.now() - 30000).toISOString())
          .limit(1).maybeSingle();
        if (!existingAssistant2) {
          const { error: persistError } = await supabase.from('messages').insert({
            user_id: profile.user_id,
            role: 'assistant',
            content: responseText,
            channel: isInApp ? 'in_app' : 'whatsapp',
            delivery_status: 'delivered',
            metadata: { reply_to_message_id: inboundMessageDbId || null, assistant_persisted_at: new Date().toISOString() },
          });
          if (persistError) throw persistError;
        } else {
          console.log('⏭️ DEDUP: Assistant text message already exists, skipping persist');
        }
      } catch (persistErr) {
        if (isInApp) throw persistErr;
        console.warn('⚠️ Failed to persist assistant message:', persistErr);
      }
      if (isInApp) {
        sentAnyResponse = true;
        if (!firstResponseRecorded && currentMessageId) {
          firstResponseRecorded = true;
          const firstPersistedMs = performance.now();
          const performanceBreakdown = {
            worker_before_processing_ms: Math.round(processingStartedMs - workerEnteredAt),
            ...(audioTiming || {}),
            worker_before_agent_ms: Math.round(agentInvokeStartedMs - processingStartedMs),
            agent_http_ms: Math.round(agentReturnedMs - agentInvokeStartedMs),
            worker_after_agent_ms: Math.round(firstPersistedMs - agentReturnedMs),
            ...(agentData?.performance || {}),
          };
          console.log('⏱️ [CHAT-PERFORMANCE]', JSON.stringify({ client_message_id: currentMessageId, model: agentData?.model || null, ...performanceBreakdown }));
          await supabase.from('chat_turn_metrics').update({
            first_response_at: new Date().toISOString(),
            model: agentData?.model || null,
            performance_breakdown: performanceBreakdown,
          })
            .eq('user_id', profile.user_id).eq('client_message_id', currentMessageId);
        }
      }
    }

    // ========================================================================
    // GUARD: If no response was sent and no interruption, RETRY the agent once
    // ========================================================================
    if (!sentAnyResponse && !wasInterrupted && agentData) {
      console.warn(`⚠️ EMPTY RESPONSE GUARD: Agent returned but 0 messages sent. Retrying once...`);
      try {
        const retryData = await callAuraAgent(true); // minimal context for speed
        if (retryData?.messages?.length) {
          for (const msg of retryData.messages) {
            let retryText = (msg.text || msg.content || '').replace(/\|\|\|/g, '').trim();
            retryText = retryText.replace(/\[\s*[A-Z_]{3,}(?::[^\]]*)?\s*\]/g, '').replace(/\[\s*\/[A-Z_]{3,}\s*\]/g, '').trim();
            if (!retryText) continue;
            
            if (!isInApp) await sendMessage(cleanPhone, retryText);
            sentAnyResponse = true;
            try {
              const { data: retryDedupCheck } = await supabase
                .from('messages').select('id').eq('user_id', profile.user_id).eq('role', 'assistant')
                .eq('content', retryText).gte('created_at', new Date(Date.now() - 30000).toISOString())
                .limit(1).maybeSingle();
              if (!retryDedupCheck) {
                await supabase.from('messages').insert({
                  user_id: profile.user_id,
                  role: 'assistant',
                  content: retryText,
                  channel: isInApp ? 'in_app' : 'whatsapp',
                  delivery_status: 'delivered',
                });
              } else {
                console.log('⚠️ Retry dedup: skipped duplicate assistant message');
              }
            } catch {}
            break; // send at least one message
          }
        }
        if (!sentAnyResponse) {
          console.error(`🚨 CRITICAL: Agent returned empty on retry too. User ${profile.user_id} got no response. conversation-followup will handle.`);
        }
      } catch (retryErr) {
        console.error(`🚨 CRITICAL: Empty response retry failed:`, retryErr);
      }
    }

    // ========================================================================
    // FINALIZATION
    // ========================================================================
    if (wasInterrupted && interruptedAtIndex > 0) {
      const pendingMessages = agentData.messages
        .slice(interruptedAtIndex)
        .map((m: any) => m.text || m.content || '')
        .filter((t: string) => t.trim())
        .join('\n\n');

      if (pendingMessages) {
        console.log(`📦 Salvando ${agentData.messages.length - interruptedAtIndex} bubbles pendentes para avaliação posterior`);
        await supabase
          .from('aura_response_state')
          .update({
            is_responding: false,
            pending_content: pendingMessages,
            pending_context: messageText.substring(0, 200),
            pending_expires_at: new Date(Date.now() + 15 * 60 * 1000).toISOString(),
            processed_user_message_id: currentMessageId,
          })
          .eq('user_id', profile.user_id)
          .eq('owner_token', turnOwnerToken);
      }
      shouldResumeInterruptedTurn = true;
      if (!pendingMessages) {
        await supabase.from('aura_response_state')
          .update({ is_responding: false, processed_user_message_id: currentMessageId })
          .eq('user_id', profile.user_id)
          .eq('owner_token', turnOwnerToken);
      }
    } else {
      await supabase
        .from('aura_response_state')
        .update({ is_responding: false, pending_content: null, pending_context: null, pending_expires_at: null, processed_user_message_id: currentMessageId })
        .eq('user_id', profile.user_id)
        .eq('owner_token', turnOwnerToken);
    }

    } finally {
      // Safety net: garante liberação do lock mesmo em caso de erro
      if (lockHeartbeatId !== null) clearInterval(lockHeartbeatId);
      try {
        await supabase
          .from('aura_response_state')
          .update({ is_responding: false })
          .eq('user_id', profile.user_id)
          .eq('owner_token', turnOwnerToken)
          .eq('is_responding', true);
      } catch (cleanupError) {
        console.error(`⚠️ Erro silencioso ao liberar lock para user ${profile.user_id}:`, cleanupError);
      }
    }

    const { data: finalTurnState } = await supabase.from('aura_response_state')
      .select('last_user_message_id')
      .eq('user_id', profile.user_id)
      .maybeSingle();
    shouldResumeInterruptedTurn = shouldResumeInterruptedTurn || Boolean(
      finalTurnState?.last_user_message_id && finalTurnState.last_user_message_id !== currentMessageId,
    );

    if (shouldResumeInterruptedTurn) {
      const { data: latestInbound } = await supabase.from('messages')
        .select('id, content, channel, client_message_id, source_message_id')
        .eq('user_id', profile.user_id)
        .eq('role', 'user')
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();
      const resumeMessageId = latestInbound?.client_message_id || latestInbound?.source_message_id || latestInbound?.id;
      if (latestInbound && resumeMessageId && resumeMessageId !== currentMessageId) {
        const resumePromise = fetch(`${Deno.env.get('SUPABASE_URL')}/functions/v1/process-webhook-message`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')}`,
            'x-internal-secret': Deno.env.get('INTERNAL_WEBHOOK_SECRET') || '',
          },
          body: JSON.stringify({
            channel: latestInbound.channel || channel,
            userId: profile.user_id,
            cleanPhone: profile.phone,
            phone: profile.phone,
            messageId: resumeMessageId,
            inboundMessageDbId: latestInbound.id,
            text: latestInbound.content,
            hasAudio: false,
            hasImage: false,
          }),
        });
        (globalThis as any).EdgeRuntime.waitUntil(resumePromise);
      }
    }

    if (isInApp && currentMessageId) {
      const completedAt = new Date().toISOString();
      await supabase.from('chat_turn_metrics').update({
        completed_at: completedAt,
        status: wasInterrupted ? 'interrupted' : 'completed',
      }).eq('user_id', profile.user_id).eq('client_message_id', currentMessageId);
      if (originatingMessageId && originatingMessageId !== currentMessageId) {
        await supabase.from('chat_turn_metrics').update({
          completed_at: completedAt,
          status: 'interrupted',
          error_code: 'superseded_by_newer_message',
        }).eq('user_id', profile.user_id).eq('client_message_id', originatingMessageId);
      }
    }

    if (isInApp && sentAnyResponse && !wasInterrupted && currentMessageId) {
      const pushPromise = routeNotification(supabase, {
        userId: profile.user_id,
        phone: profile.phone || '',
        idempotencyKey: `response:${currentMessageId}`,
        category: 'response',
        type: 'new_reply',
        path: '/meu-espaco?tab=conversar&open=1',
        whatsappText: '',
        whatsappCategory: 'checkin',
        priority: 'normal',
        fallback: 'none',
        expiresAt: new Date(Date.now() + 6 * 60 * 60_000).toISOString(),
      }).catch((pushError) => console.error('Falha não bloqueante no aviso do aplicativo:', pushError));
      (globalThis as any).EdgeRuntime.waitUntil(pushPromise);
    }

    return new Response(JSON.stringify({
      status: wasInterrupted ? 'interrupted' : 'success',
      messagesCount: wasInterrupted ? interruptedAtIndex : (agentData.messages?.length || 0),
      wasAudioMessage: isAudioMessage,
      wasInterrupted
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });

  } catch (error: unknown) {
    if (lockHeartbeatId !== null) clearInterval(lockHeartbeatId);
    const describedError = describeChatError(error);
    console.error('❌ Worker processing error:', {
      message: describedError.message,
      code: describedError.code,
      status: describedError.status,
      stack: describedError.stack?.slice(0, 500),
      phone: contingencyPhone,
      hasProfile: !!profile,
      hasSupabase: !!supabase,
    });

    // Release lock in outer catch (covers errors between lock acquisition and inner try)
    if (supabase && profile?.user_id) {
      try {
        await supabase.from('aura_response_state')
          .update({
            is_responding: false,
            pending_content: null,
            pending_context: null,
            pending_expires_at: null,
          })
          .eq('user_id', profile.user_id)
          .eq('owner_token', turnOwnerToken)
          .eq('is_responding', true);
      } catch (lockErr) {
        console.error('⚠️ Failed to release lock in outer catch:', lockErr);
      }
    }
    if (supabase && isInApp && profile?.user_id && currentMessageId) {
      try {
        await supabase.from('chat_turn_metrics').update({
          completed_at: new Date().toISOString(),
          status: 'failed',
          error_code: describedError.code || (error instanceof Error ? error.name : 'unknown'),
        }).eq('user_id', profile.user_id).eq('client_message_id', currentMessageId);
        // Erros definitivos não devem alimentar a fila de retomada.
        if (!shouldRecoverChatTurn(error, 0, false)) {
          await supabase.from('chat_response_recovery').update({ status: 'exhausted', last_error: describedError.message.slice(0, 200), updated_at: new Date().toISOString() })
            .eq('user_id', profile.user_id).eq('client_message_id', currentMessageId).in('status', ['pending', 'running']);
        }
      } catch (metricsError) {
        console.error('⚠️ Falha não bloqueante na telemetria do chat:', metricsError);
      }
    }

    if (supabase && isInApp && profile?.user_id && !sentAnyResponse) {
      try {
        const { data: latestInbound } = await supabase.from('messages')
          .select('id, content, channel, client_message_id, source_message_id, is_audio, audio_url, metadata, created_at')
          .eq('user_id', profile.user_id)
          .eq('role', 'user')
          .eq('channel', 'in_app')
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle();
        if (latestInbound) {
          const { data: newerAssistant } = await supabase.from('messages')
            .select('id, metadata')
            .eq('user_id', profile.user_id)
            .eq('role', 'assistant')
            .gt('created_at', latestInbound.created_at)
            .order('created_at', { ascending: false })
            .limit(20);
          const alreadyAnswered = newerAssistant?.some((entry) => entry.metadata?.kind !== 'response_failure');
          if (shouldRecoverChatTurn(error, automaticRecoveryAttempt, Boolean(alreadyAnswered))) {
            const nextAttempt = automaticRecoveryAttempt + 1;
            const recoveryPromise = (async () => {
              await new Promise((resolve) => setTimeout(resolve, nextAttempt * 3000));
              let recoveryAudioUrl = latestInbound.audio_url;
              const storagePath = latestInbound.metadata?.audio_storage_path;
              if (latestInbound.is_audio && typeof storagePath === 'string') {
                const { data: signed } = await supabase.storage.from('chat-audios').createSignedUrl(storagePath, 900);
                recoveryAudioUrl = signed?.signedUrl || recoveryAudioUrl;
              }
              const response = await fetch(`${Deno.env.get('SUPABASE_URL')}/functions/v1/process-webhook-message`, {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                  'Authorization': `Bearer ${Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')}`,
                  'x-internal-secret': Deno.env.get('INTERNAL_WEBHOOK_SECRET') || '',
                },
                body: JSON.stringify({
                  channel: 'in_app', userId: profile.user_id, cleanPhone: profile.phone, phone: profile.phone,
                  messageId: latestInbound.client_message_id || latestInbound.source_message_id || latestInbound.id,
                  inboundMessageDbId: latestInbound.id, text: latestInbound.is_audio ? '' : latestInbound.content,
                  hasAudio: latestInbound.is_audio, audioUrl: recoveryAudioUrl, hasImage: false,
                  automaticRecoveryAttempt: nextAttempt,
                }),
              });
              if (!response.ok) console.error('Falha na retomada automática:', response.status);
            })().catch((recoveryError) => console.error('Falha na retomada automática:', recoveryError));
            (globalThis as any).EdgeRuntime.waitUntil(recoveryPromise);
          } else if (!alreadyAnswered) {
            console.error('Resposta indisponível após tentativas automáticas; conversa preservada para recuperação operacional.');
          }
        }
      } catch (recoveryError) {
        console.error('⚠️ Falha na recuperação automática do aplicativo:', recoveryError);
      }
    }

    if (!sentAnyResponse) {
      console.error('🚨 CRITICAL: Resposta não entregue; retomada automática ou acompanhamento operacional necessário.');
    } else {
      console.log('ℹ️ Error after response already sent — no action needed');
    }

    return new Response(JSON.stringify({ error: 'processing_failed' }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
