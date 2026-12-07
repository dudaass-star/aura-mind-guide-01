import { RetentionOfferDialog } from "./RetentionOfferDialog";
import { clearResumeIntent, consumeResumeIntent, readResumeIntent, readResumeLabel } from "@/lib/chat-resume-intent";
import { MovementGiftPrompt } from "@/components/movement/MovementGiftPrompt";
import { canOfferGift, readGiftState } from "@/lib/movement-gift-cadence";
import { FormEvent, memo, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AlertCircle, ArrowDown, ArrowLeft, ArrowRight, Bell, BookOpen, CalendarDays, Check, CheckCheck, CircleHelp, Gift, ChevronRight, CreditCard, Download, Headphones, HeartHandshake, Loader2, LogOut, Mic, Moon, MoreVertical, RefreshCw, RotateCcw, Send, Share2, Sparkles, Square, SquarePlus, Star, Sun, Bookmark, Trash2, UserRound, X } from "lucide-react";
import { trackMovement } from "@/lib/movement-analytics";
import { Button } from "@/components/ui/button";
import { SupportDialog } from "@/components/portal/SupportDialog";
import { isNativeApp } from "@/lib/native-platform";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { supabasePortal } from "@/integrations/supabase/portal-client";
import { canManageSubscription } from "@/lib/retention-flow";
import { cn } from "@/lib/utils";
import { pollChatIndependently } from "@/lib/chat-poll";
import avatarAuraFundoLavanda from "@/assets/aura-fundo-lavanda.png.asset.json";
import { InstallAppMenuItem, useInstallApp } from "@/components/portal/InstallAppMenuItem";
import { PushNotificationsDialog } from "@/components/portal/PushNotificationsDialog";
import { reportPushConversion } from "@/lib/push-notifications";
import { isPushReady, requestDegustacaoStart } from "@/lib/degustacao";
import { reportTodayDirectionProgress } from "@/lib/today-direction";
import { VoiceMessagePlayer } from "@/components/portal/VoiceMessagePlayer";
import { VoiceMessageText } from "@/components/portal/VoiceMessageText";
import type { Json } from "@/integrations/supabase/types";
import { readPortalCache, writePortalCache } from "@/lib/portal-cache";
import { MessageResponse } from "@/components/ai-elements/message";
import { sanitizePortalText } from "@/components/portal/sanitize";
import { PortalHomeAreas, type HomeArea } from "@/components/portal/PortalHomeAreas";
import { HomeMomentBar } from "@/components/portal/HomeMomentBar";
import { setResumeIntent } from "@/lib/chat-resume-intent";
import { takeawayFromClosure } from "@/lib/today-hero";
import { PostSessionScheduleDialog } from "@/components/portal/PostSessionScheduleDialog";
import { isWhatsAppOnlyNotice } from "@/lib/whatsapp-only-notice";
import { ManageSubscriptionDialog, type SubscriptionSummary } from "@/components/portal/ManageSubscriptionDialog";
import { Drawer, DrawerContent, DrawerDescription, DrawerTitle } from "@/components/ui/drawer";

type ChatMessage = {
  id: string;
  user_id: string;
  role: string;
  content: string;
  created_at: string | null;
  sequence_no: number | null;
  client_message_id: string | null;
  delivery_status: string;
  is_audio: boolean;
  audio_url: string | null;
  metadata?: unknown;
  optimistic?: boolean;
};

const PAGE_SIZE = 50;
const MAX_AUDIO_MS = 120_000;

function isAppleMobileDevice() {
  const platform = navigator.platform || "";
  const userAgent = navigator.userAgent || "";
  const touchMac = platform === "MacIntel" && navigator.maxTouchPoints > 1;
  return /iPhone|iPad|iPod/i.test(userAgent) || touchMac;
}

function selectRecordingMimeType() {
  const appleTypes = ["audio/mp4;codecs=mp4a.40.2", "audio/mp4"];
  const otherTypes = ["audio/webm;codecs=opus", "audio/ogg;codecs=opus", ...appleTypes];
  const candidates = isAppleMobileDevice() ? appleTypes : otherTypes;
  return candidates.find((type) => MediaRecorder.isTypeSupported(type)) || "";
}

type ReportCardMetadata = {
  kind: "report_card";
  report_type: "weekly" | "monthly";
  report_id?: string;
  path?: string;
  title?: string;
  cta?: string;
};

type JourneyEpisodeCardMetadata = {
  kind: "journey_episode_card";
  episode_id: string;
  path: string;
  journey_title: string;
  episode_number: number;
  total_episodes: number;
  title: string;
  reading_minutes?: number;
  cta?: string;
};

function getReportCard(metadata: unknown): ReportCardMetadata | null {
  if (!metadata || typeof metadata !== "object" || Array.isArray(metadata)) return null;
  const value = metadata as Record<string, unknown>;
  if (value.kind !== "report_card" || (value.report_type !== "weekly" && value.report_type !== "monthly")) return null;
  return value as ReportCardMetadata;
}

function getJourneyEpisodeCard(metadata: unknown): JourneyEpisodeCardMetadata | null {
  if (!metadata || typeof metadata !== "object" || Array.isArray(metadata)) return null;
  const value = metadata as Record<string, unknown>;
  if (
    value.kind !== "journey_episode_card"
    || typeof value.episode_id !== "string"
    || typeof value.path !== "string"
    || typeof value.journey_title !== "string"
    || typeof value.title !== "string"
    || typeof value.episode_number !== "number"
    || typeof value.total_episodes !== "number"
  ) return null;
  return value as JourneyEpisodeCardMetadata;
}

function isResponseFailure(message: ChatMessage) {
  if (!message.metadata || typeof message.metadata !== "object" || Array.isArray(message.metadata)) return false;
  return (message.metadata as Record<string, unknown>).kind === "response_failure";
}

type PendingMessage = {
  clientId: string;
  text?: string;
  audioBase64?: string;
  audioMime?: string;
  audioDurationMs?: number;
  journeyEpisodeId?: string;
  resumeSessionId?: string;
  createdAt: string;
};

type PendingSessionRating = {
  id: string;
  ended_at: string;
  continuity_thread: string | null;
  closure_text?: string | null;
  closure_type?: string | null;
};

type ActiveSession = {
  id: string;
  started_at: string;
  duration_minutes: number;
};

function readOutbox(key: string): PendingMessage[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(key) || "[]") as PendingMessage[] | PendingMessage;
    return Array.isArray(parsed) ? parsed : [parsed];
  } catch {
    return [];
  }
}

function orderMessages(messages: ChatMessage[]) {
  return [...messages].sort((a, b) => {
    if (a.sequence_no !== null && b.sequence_no !== null) return a.sequence_no - b.sequence_no;
    return new Date(a.created_at || 0).getTime() - new Date(b.created_at || 0).getTime();
  });
}

function mergeMessage(messages: ChatMessage[], incoming: ChatMessage) {
  const matchingLocalAudio = incoming.client_message_id
    ? messages.find((message) => (
      message.client_message_id === incoming.client_message_id
      && message.is_audio
      && message.audio_url?.startsWith("blob:")
    ))
    : undefined;
  const mergedIncoming = matchingLocalAudio
    ? { ...incoming, audio_url: matchingLocalAudio.audio_url }
    : incoming;
  const filtered = messages.filter((message) => {
    if (message.id === incoming.id) return false;
    return !(incoming.client_message_id && message.client_message_id === incoming.client_message_id);
  });
  return orderMessages([...filtered, mergedIncoming]);
}

function formatTime(value: string | null) {
  if (!value) return "";
  return new Intl.DateTimeFormat("pt-BR", { hour: "2-digit", minute: "2-digit" }).format(new Date(value));
}

function audioStoragePath(message: ChatMessage) {
  if (!message.metadata || typeof message.metadata !== "object" || Array.isArray(message.metadata)) return null;
  const path = (message.metadata as Record<string, unknown>).audio_storage_path;
  return typeof path === "string" ? path : null;
}

function audioDurationMs(message: ChatMessage) {
  if (!message.metadata || typeof message.metadata !== "object" || Array.isArray(message.metadata)) return null;
  const duration = (message.metadata as Record<string, unknown>).audio_duration_ms;
  return typeof duration === "number" && duration > 0 ? duration : null;
}

function audioMimeType(message: ChatMessage) {
  if (!message.metadata || typeof message.metadata !== "object" || Array.isArray(message.metadata)) return undefined;
  const mime = (message.metadata as Record<string, unknown>).audio_mime;
  return typeof mime === "string" && mime ? mime : undefined;
}

function replyTargetId(message: ChatMessage) {
  if (!message.metadata || typeof message.metadata !== "object" || Array.isArray(message.metadata)) return null;
  const value = (message.metadata as Record<string, unknown>).reply_to_message_id;
  return typeof value === "string" ? value : null;
}

function recordConversationEvent(userId: string, eventType: string, metadata: Record<string, unknown> = {}) {
  void supabasePortal.from("portal_value_events").insert([{
    user_id: userId,
    feature: "conversation",
    event_type: eventType,
    source: "app",
    metadata: metadata as Json,
  }]).then(({ error }) => {
    if (error && error.code !== "23505") console.warn("Não foi possível registrar a interação na conversa");
  });
}

function dayKeyBrt() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

// Pede ao servidor links renovados das falas em áudio da Aura (arquivos em área privada).
// regenerate=true regera a voz pelo texto original quando o arquivo já foi descartado.
async function requestAuraAudioUrls(messageIds: string[], regenerate = false) {
  if (!messageIds.length) return {} as Record<string, string | null>;
  const { data, error } = await supabasePortal.functions.invoke("aura-audio-url", { body: { messageIds, regenerate } });
  if (error || !data?.urls) return {} as Record<string, string | null>;
  return data.urls as Record<string, string | null>;
}

async function recoverAuraAudio(messageId: string) {
  const urls = await requestAuraAudioUrls([messageId], true);
  return urls[messageId] ?? null;
}

async function hydrateAudioUrls(messages: ChatMessage[]) {
  const paths = [...new Set(messages.map(audioStoragePath).filter((path): path is string => Boolean(path)))];
  const auraIds = messages
    .filter((message) => message.role === "assistant" && message.is_audio && message.audio_url && !message.audio_url.startsWith("blob:") && /^[0-9a-f-]{36}$/i.test(message.id))
    .map((message) => message.id)
    .slice(-60);
  const [signedAudios, auraUrls] = await Promise.all([
    paths.length ? supabasePortal.storage.from("chat-audios").createSignedUrls(paths, 3600).then(({ data }) => data) : Promise.resolve(null),
    requestAuraAudioUrls(auraIds).catch(() => ({} as Record<string, string | null>)),
  ]);
  const signedByPath = new Map<string, string>();
  signedAudios?.forEach((signed, index) => {
    const path = paths[index];
    if (path && signed.signedUrl) signedByPath.set(path, signed.signedUrl);
  });
  return messages.map((message) => {
    const path = audioStoragePath(message);
    const signedUrl = (path ? signedByPath.get(path) : null) ?? auraUrls[message.id] ?? null;
    return signedUrl ? { ...message, audio_url: signedUrl } : message;
  });
}

const MessageTimeline = memo(function MessageTimeline({
  messages,
  responding,
  onOpenReport,
  onOpenEpisode,
  onRetry,
  onDelete,
}: {
  messages: ChatMessage[];
  responding: boolean;
  onOpenReport: (report: ReportCardMetadata) => void;
  onOpenEpisode: (episode: JourneyEpisodeCardMetadata) => void;
  onRetry: (message: ChatMessage) => void;
  onDelete: (message: ChatMessage) => void;
}) {
  return (
    <div className="space-y-2.5">
      {messages.filter((message) => !isResponseFailure(message)).map((message) => {
        const mine = message.role === "user";
        const reportCard = getReportCard(message.metadata);
        const episodeCard = getJourneyEpisodeCard(message.metadata);
        const receipt = (
          <div className={cn("flex items-center justify-end gap-1 text-[10px] leading-none", mine ? "text-primary-foreground/70" : "text-muted-foreground")}>
            <span>{formatTime(message.created_at)}</span>
            {mine && message.delivery_status === "sending" && <Check className="h-3 w-3" />}
            {mine && message.delivery_status === "delivered" && <CheckCheck className="h-3 w-3" />}
            {mine && message.delivery_status === "failed" && <AlertCircle className="h-3 w-3" />}
          </div>
        );
        return (
          <div key={message.id} data-chat-message data-message-id={message.id} className={cn("flex flex-col", mine ? "items-end" : "items-start")}>
            <div className={cn(
              "min-w-0 max-w-[86%] text-[14px] leading-[1.5] md:max-w-[76%]",
              message.is_audio && message.audio_url ? "px-2.5 py-1.5" : "px-3 py-1.5",
              mine ? "rounded-2xl rounded-tr-sm border border-primary/80 bg-primary text-primary-foreground shadow-md" : "rounded-2xl rounded-tl-sm border border-border/70 bg-card text-foreground shadow-sm",
              message.delivery_status === "failed" && "border-destructive/60 bg-destructive/10 text-foreground",
            )} data-message-bubble>
              {episodeCard ? (
                <div className="portal-chat-report-card w-[min(19rem,76vw)] max-w-full space-y-3">
                  <div className="flex items-center justify-between gap-3 text-primary">
                    <span className="flex items-center gap-2"><BookOpen className="h-4 w-4" /><span className="text-[10px] font-bold uppercase">Novo episódio</span></span>
                    <span className="text-[10px] font-semibold">{episodeCard.episode_number} de {episodeCard.total_episodes}</span>
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-muted-foreground">{episodeCard.journey_title}</p>
                    <p className="mt-1 font-display text-lg font-semibold leading-snug text-foreground">{episodeCard.title}</p>
                    <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{message.content}</p>
                  </div>
                  <div className="flex items-center justify-between text-xs text-muted-foreground">
                    <span>{episodeCard.reading_minutes || 1} min de leitura</span>
                    <span>EP {episodeCard.episode_number}/{episodeCard.total_episodes}</span>
                  </div>
                  <Button type="button" size="sm" className="w-full justify-between" onClick={() => onOpenEpisode(episodeCard)}>{episodeCard.cta || "Abrir episódio"}<ArrowRight className="h-4 w-4" /></Button>
                </div>
              ) : reportCard ? (
                <div className="portal-chat-report-card w-[min(18rem,74vw)] max-w-full space-y-3">
                  <div className="flex items-center gap-2 text-primary"><Sparkles className="h-4 w-4" /><span className="text-[10px] font-bold uppercase">{reportCard.report_type === "weekly" ? "Resumo semanal" : "Relatório mensal"}</span></div>
                  <div><p className="font-display text-lg font-semibold text-foreground">{reportCard.title || (reportCard.report_type === "weekly" ? "Sua semana na Olá Aura" : "Seu mês em perspectiva")}</p><p className="mt-1 text-sm leading-relaxed text-muted-foreground">{message.content}</p></div>
                  <Button type="button" size="sm" className="w-full justify-between" onClick={() => onOpenReport(reportCard)}>{reportCard.cta || "Ver no Seu Percurso"}<ArrowRight className="h-4 w-4" /></Button>
                </div>
              ) : (!message.is_audio || !message.audio_url) && (mine
                ? <p className="whitespace-pre-wrap break-words">{message.content}</p>
                : <MessageResponse className="whitespace-pre-wrap break-words text-[14px] leading-[1.5]">{message.content}</MessageResponse>)}
              {message.is_audio && message.audio_url && (
                <VoiceMessageText content={message.content} mine={mine}>
                  {(readingToggle) => (
                    <VoiceMessagePlayer
                      src={message.audio_url ?? ""}
                      mine={mine}
                      durationMs={audioDurationMs(message)}
                      mimeType={audioMimeType(message)}
                      onRecover={!mine && message.role === "assistant" ? () => recoverAuraAudio(message.id) : undefined}
                      readingToggle={readingToggle}
                      receipt={receipt}
                    />
                  )}
                </VoiceMessageText>
              )}
              {(!message.is_audio || !message.audio_url) && <div className="mt-0.5">{receipt}</div>}
            </div>
            {mine && message.delivery_status === "failed" && (
              <div className="mt-1 flex items-center gap-1" aria-label="Mensagem não enviada">
                <span className="mr-1 text-xs font-semibold text-destructive">Não enviada</span>
                <Button type="button" variant="ghost" size="sm" className="h-7 gap-1 px-2 text-xs" onClick={() => onRetry(message)}>
                  <RotateCcw className="h-3.5 w-3.5" /> Tentar novamente
                </Button>
                <Button type="button" variant="ghost" size="icon" className="h-7 w-7 text-muted-foreground" onClick={() => onDelete(message)} aria-label="Excluir mensagem não enviada">
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            )}
          </div>
        );
      })}
      {responding && (
        <div className="flex scroll-mb-3 justify-start" aria-live="polite" data-typing-indicator>
          <div className="flex h-10 items-center gap-1.5 rounded-2xl rounded-tl-sm border border-border/70 bg-card px-4 shadow-sm" aria-label="AURA está respondendo">
            {[0, 1, 2].map((dot) => <span key={dot} className="h-1.5 w-1.5 animate-typing-dot rounded-full bg-muted-foreground" style={{ animationDelay: `${dot * 150}ms` }} />)}
          </div>
        </div>
      )}
    </div>
  );
});

export function ConversarTab({
  userId,
  firstName,
  onNavigate,
  onPrefetch,
  onOpenBilling,
  onChangePlan,
  onSignOut,
  billingLabel,
  accountLoading = false,
  isDemo = false,
  hasJoinedMovement = false,
  isActive = true,
  initialChatOpen = false,
  initialDraft,
  discussionEpisodeId,
  entryContext = "regular",
  degustacaoAwaitingSession = false,
  degustacaoInterrupted = false,
  profileStatus,
  fullName = "",
  degustacaoCard,
  subscriptionSummary,
}: {
  subscriptionSummary?: SubscriptionSummary;
  userId: string;
  firstName: string;
  degustacaoCard?: React.ReactNode;
  profileStatus?: string | null;
  fullName?: string;
  onNavigate?: (tab: "hoje" | "sessoes" | "jornadas" | "insights" | "sobre" | "meditacoes" | "oracoes" | "movimento") => void;
  onPrefetch?: (tab: "hoje" | "sessoes" | "jornadas" | "insights" | "sobre" | "meditacoes" | "oracoes" | "movimento") => void;
  onOpenBilling: () => void;
  onChangePlan: () => void;
  onSignOut: () => void;
  billingLabel: string;
  accountLoading?: boolean;
  isDemo?: boolean;
  hasJoinedMovement?: boolean;
  isActive?: boolean;
  initialChatOpen?: boolean;
  initialDraft?: string;
  discussionEpisodeId?: string;
  entryContext?: "new" | "migration" | "regular";
  degustacaoAwaitingSession?: boolean;
  degustacaoInterrupted?: boolean;
}) {
  const navigate = useNavigate();
  const [manageOpen, setManageOpen] = useState(false);
  const [supportOpen, setSupportOpen] = useState(false);
  const messageCacheKey = `aura-chat-messages:${userId}`;
  const cachedMessages = useMemo(
    () => readPortalCache<ChatMessage[]>(messageCacheKey, 7 * 24 * 60 * 60 * 1000)?.value ?? [],
    [messageCacheKey],
  );
  const [rawMessages, setMessages] = useState<ChatMessage[]>(cachedMessages);
  const messages = useMemo(() => rawMessages.filter((message) => !isWhatsAppOnlyNotice(message)), [rawMessages]);
  const [draft, setDraft] = useState("");
  const autoSendRef = useRef<string | null>(null);
  const [responseNotice, setResponseNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(cachedMessages.length === 0);
  const [sending, setSending] = useState(false);
  const canceledAccess = profileStatus === "canceled" && !isActive && !isDemo;
  const [retentionOpen, setRetentionOpen] = useState(false);
  const [accessBlocked, setAccessBlocked] = useState(canceledAccess);
  useEffect(() => { setAccessBlocked(canceledAccess); }, [canceledAccess]);
  const [responding, setResponding] = useState(false);
  const [connected, setConnected] = useState(true);
  const [hasOlder, setHasOlder] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [recording, setRecording] = useState(false);
  const [recordingMs, setRecordingMs] = useState(0);
  const [audioError, setAudioError] = useState("");
  const [pendingRating, setPendingRating] = useState<PendingSessionRating | null>(null);
  const [ratingSaving, setRatingSaving] = useState(false);
  const [ratingError, setRatingError] = useState("");
  // Folha de aterrissagem: some só quando a pessoa avalia ou toca "Agora não" (por sessão).
  const [landingDismissed, setLandingDismissed] = useState<string | null>(null);
  const [scheduleNextFor, setScheduleNextFor] = useState<string | null>(null);
  const [takeawaySaving, setTakeawaySaving] = useState(false);
  const [takeawaySaved, setTakeawaySaved] = useState<string | null>(null);
  const [takeawayError, setTakeawayError] = useState("");
  const [showGiftPrompt, setShowGiftPrompt] = useState(false);
  const [activeSession, setActiveSession] = useState<ActiveSession | null>(null);
  const [sessionClock, setSessionClock] = useState(Date.now());
  const [activeDiscussionEpisodeId, setActiveDiscussionEpisodeId] = useState(discussionEpisodeId);
  const [chatOpen, setChatOpen] = useState(() => initialChatOpen || localStorage.getItem(`aura-chat-open:${userId}`) === "true");
  // Aviso de retomada: mostra que a AURA já sabe de onde a conversa continua.
  const [resumeLabel, setResumeLabel] = useState<string | null>(() => readResumeLabel(userId));
  useEffect(() => {
    const sync = () => setResumeLabel(readResumeLabel(userId));
    sync();
    const onResume = () => { sync(); if (readResumeLabel(userId) !== null) setDraft(""); };
    window.addEventListener("aura:resume-intent", onResume);
    return () => window.removeEventListener("aura:resume-intent", onResume);
  }, [userId, chatOpen]);
  const [showIosInstallGuide, setShowIosInstallGuide] = useState(false);
  const [showInstallInvite, setShowInstallInvite] = useState(false);
  const [showPushDialog, setShowPushDialog] = useState(false);
  const [installInviteResolved, setInstallInviteResolved] = useState(() => {
    const dismissedUntil = Number(localStorage.getItem(`aura-install-dismissed-until:${userId}`) || 0);
    return dismissedUntil > Date.now();
  });
  const [installBannerHidden, setInstallBannerHidden] = useState(() => {
    const dismissedUntil = Number(localStorage.getItem(`aura-install-banner-dismissed-until:${userId}`) || 0);
    return dismissedUntil > Date.now();
  });
  const installApp = useInstallApp();
  const scrollRef = useRef<HTMLDivElement>(null);
  const composerRef = useRef<HTMLTextAreaElement>(null);
  const [mobileViewport, setMobileViewport] = useState<{ height: number; top: number } | null>(null);
  const nearBottomRef = useRef(true);
  const latestSequenceRef = useRef(0);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const recordingStartedRef = useRef(0);
  const recordingTimerRef = useRef<number | null>(null);
  const discardRecordingRef = useRef(false);
  const awaitingResponseRef = useRef<{ clientId: string; messageId: string; createdAt: number } | null>(null);
  const responseTraceRef = useRef<{ clientId: string; messageId: string | null; sentAt: string; receivedAt: string | null; transport: string | null; recorded: boolean; firstVisibleAt?: string; firstResponseId?: string; visibleBubbles?: Record<string, string>; completed?: boolean; completedAt?: string; interrupted?: boolean } | null>(null);
  const responseTimerRef = useRef<number | null>(null);
  const answeredMessageIdsRef = useRef(new Set<string>(cachedMessages.filter((message) => message.role === "assistant" && !isResponseFailure(message)).map(replyTargetId).filter((id): id is string => Boolean(id))));
  const appliedInitialDraftRef = useRef<string | null>(null);
  const outboxKey = `aura-chat-outbox:${userId}`;
  const noteResponseArrival = (message: ChatMessage, transport: string) => {
    const trace = responseTraceRef.current;
    if (!trace || trace.receivedAt || message.role !== "assistant" || isResponseFailure(message)) return;
    const target = replyTargetId(message);
    if (target && trace.messageId === target) {
      setResponseNotice(null);
      trace.receivedAt = new Date().toISOString();
      trace.transport = transport;
    }
  };
  const openReport = (report: ReportCardMetadata) => {
    const url = new URL(report.path || "/meu-espaco?tab=percurso", window.location.origin);
    if (report.report_id) url.searchParams.set("id", report.report_id);
    window.history.replaceState({}, "", `${url.pathname}${url.search}`);
    onNavigate?.("insights");
  };
  const openEpisode = (episode: JourneyEpisodeCardMetadata) => {
    void supabasePortal.from("portal_value_events").insert({ user_id: userId, feature: "journey", event_type: "journey_card_opened", source: "conversation", metadata: { episode_id: episode.episode_id } as Json });
    navigate(episode.path);
  };

  const refreshPendingRating = async () => {
    const cutoff = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
    const { data: completed } = await supabasePortal
      .from("sessions")
      .select("id,ended_at,continuity_thread,closure_text,closure_type")
      .eq("user_id", userId)
      .eq("status", "completed")
      .gte("ended_at", cutoff)
      .order("ended_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (!completed?.id || !completed.ended_at) {
      setPendingRating(null);
      return;
    }
    const { data: existing } = await supabasePortal
      .from("session_ratings")
      .select("session_id")
      .eq("session_id", completed.id)
      .maybeSingle();
    setPendingRating(existing ? null : completed as PendingSessionRating);
    const { data: saved } = await supabasePortal.from("user_milestones").select("id").eq("user_id", userId).eq("session_id", completed.id).eq("source", "user_saved").maybeSingle();
    setTakeawaySaved(saved?.id ? completed.id : null);
  };

  const saveTakeaway = async () => {
    if (!pendingRating || takeawaySaving) return;
    setTakeawaySaving(true);
    setTakeawayError("");
    const { data, error } = await supabasePortal.functions.invoke("manage-portal-session", { body: { action: "save_takeaway", sessionId: pendingRating.id } });
    setTakeawaySaving(false);
    if (error || data?.error || !data?.result?.id) { setTakeawayError("Não consegui guardar agora. Tente mais uma vez."); return; }
    setTakeawaySaved(pendingRating.id);
    window.dispatchEvent(new Event("aura:today-changed"));
    recordConversationEvent(userId, "takeaway_saved", { session_id: pendingRating.id, milestone_id: data.result.id });
  };

  const refreshActiveSession = async () => {
    const { data } = await supabasePortal
      .from("sessions")
      .select("id,started_at,duration_minutes")
      .eq("user_id", userId)
      .eq("status", "in_progress")
      .not("started_at", "is", null)
      .order("started_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    setActiveSession(data?.started_at ? data as ActiveSession : null);
    setSessionClock(Date.now());
  };

  const sessionElapsedMinutes = activeSession
    ? Math.max(0, Math.floor((sessionClock - new Date(activeSession.started_at).getTime()) / 60_000))
    : 0;
  const sessionDurationMinutes = activeSession?.duration_minutes || 45;
  const sessionProgress = activeSession
    ? Math.min(100, Math.max(2, (sessionElapsedMinutes / sessionDurationMinutes) * 100))
    : 0;
  const sessionClosing = Boolean(activeSession && sessionElapsedMinutes >= Math.max(0, sessionDurationMinutes - 5));

  const saveSessionRating = async (rating: number) => {
    if (!pendingRating || ratingSaving) return;
    setRatingSaving(true);
    setRatingError("");
    const { data, error } = await supabasePortal.functions.invoke("manage-portal-session", {
      body: { action: "rate", sessionId: pendingRating.id, rating },
    });
    if (error || data?.error) {
      setRatingError("Não consegui guardar sua nota. Tente mais uma vez.");
      setRatingSaving(false);
      return;
    }
    recordConversationEvent(userId, "rated", { session_id: pendingRating.id, rating, source: "conversation" });
    setPendingRating(null);
    if (!isDemo) setScheduleNextFor(pendingRating.id);
    setRatingSaving(false);
    if (canOfferGift({ status: profileStatus, isDemo, state: readGiftState(userId), now: Date.now(), trigger: "session", rating })) setShowGiftPrompt(true);
  };

  useEffect(() => {
    if (!installApp.available || installApp.installed || chatOpen || responding || draft.trim() || recording) return;
    if (!messages.some((message) => message.role === "assistant")) return;
    const dismissedUntil = Number(localStorage.getItem(`aura-install-dismissed-until:${userId}`) || 0);
    if (dismissedUntil > Date.now()) return;
    const timer = window.setTimeout(() => setShowInstallInvite(true), 10_000);
    return () => window.clearTimeout(timer);
  }, [chatOpen, draft, installApp.available, installApp.installed, messages, recording, responding, userId]);

  useEffect(() => {
    const openPush = () => setShowPushDialog(true);
    window.addEventListener("aura:open-push", openPush);
    return () => window.removeEventListener("aura:open-push", openPush);
  }, []);

  useEffect(() => {
    if (!isActive || chatOpen || recording || responding || draft.trim() || showInstallInvite || installApp.available || localStorage.getItem("aura-push-enabled") === "true") return;
    if (!messages.some((message) => message.role === "assistant")) return;
    const dismissedUntil = Number(localStorage.getItem(`aura-push-dismissed-until:${userId}`) || 0);
    if (dismissedUntil > Date.now()) return;
    const timer = window.setTimeout(() => setShowPushDialog(true), 10_000);
    return () => window.clearTimeout(timer);
  }, [chatOpen, draft, installApp.available, isActive, messages, recording, responding, showInstallInvite, userId]);

  useEffect(() => {
    if (initialChatOpen) setChatOpen(true);
  }, [initialChatOpen]);

  useEffect(() => {
    if (!activeSession) return;
    const timer = window.setInterval(() => setSessionClock(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, [activeSession]);

  useEffect(() => {
    if (!initialDraft || appliedInitialDraftRef.current === initialDraft) return;
    appliedInitialDraftRef.current = initialDraft;
    setActiveDiscussionEpisodeId(discussionEpisodeId);
    // Pedido de início de encontro é enviado automaticamente, sem rascunho.
    if (initialDraft === "Quero começar meu encontro agora" || initialDraft === "Quero recomeçar meu encontro agora") {
      autoSendRef.current = initialDraft;
      setChatOpen(true);
      return;
    }
    setDraft((current) => {
      if (!current.trim()) return initialDraft;
      if (current.includes(initialDraft)) return current;
      return `${initialDraft}\n\n${current}`;
    });
    setChatOpen(true);
    window.setTimeout(() => composerRef.current?.focus(), 0);
  }, [discussionEpisodeId, initialDraft]);

  useEffect(() => {
    const openChat = () => setChatOpen(true);
    window.addEventListener("aura:open-chat", openChat);
    return () => window.removeEventListener("aura:open-chat", openChat);
  }, []);

  // Barra do rodapé: sabe se a conversa está aberta e pode voltar ao Início.
  useEffect(() => {
    const closeChat = () => { clearResumeIntent(userId); setChatOpen(false); };
    window.addEventListener("aura:close-chat", closeChat);
    return () => window.removeEventListener("aura:close-chat", closeChat);
  }, [userId]);
  useEffect(() => {
    window.dispatchEvent(new CustomEvent("aura:chat-state", { detail: { open: chatOpen } }));
  }, [chatOpen]);

  // Reconsulta a sessão ativa ao abrir a conversa ou voltar para a aba.
  useEffect(() => {
    if (!isActive) return;
    void refreshActiveSession();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chatOpen, isActive, userId]);

  useEffect(() => {
    if (!chatOpen || !isActive) return;
    const key = `aura-conversation-opened:${userId}:${dayKeyBrt()}`;
    if (sessionStorage.getItem(key) === "true") return;
    sessionStorage.setItem(key, "true");
    recordConversationEvent(userId, "conversation_opened", { day_brt: dayKeyBrt() });
  }, [chatOpen, isActive, userId]);

  const postponeInstall = () => {
    localStorage.setItem(`aura-install-dismissed-until:${userId}`, String(Date.now() + 7 * 24 * 60 * 60 * 1000));
    setShowInstallInvite(false);
    setInstallInviteResolved(true);
  };

  const hideInstallBanner = () => {
    localStorage.setItem(`aura-install-banner-dismissed-until:${userId}`, String(Date.now() + 3 * 24 * 60 * 60 * 1000));
    setInstallBannerHidden(true);
  };

  const beginInstall = async () => {
    setShowInstallInvite(false);
    if (installApp.ios) setShowIosInstallGuide(true);
    else await installApp.install();
  };

  const latestSequence = useMemo(
    () => messages.reduce((latest, message) => Math.max(latest, message.sequence_no || 0), 0),
    [messages],
  );

  useEffect(() => {
    latestSequenceRef.current = latestSequence;
  }, [latestSequence]);

  const scrollToBottom = (behavior: ScrollBehavior = "smooth") => {
    requestAnimationFrame(() => scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior }));
    setShowNew(false);
  };

  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;

    let frame = 0;
    const syncViewport = () => {
      window.cancelAnimationFrame(frame);
      frame = window.requestAnimationFrame(() => {
        if (!window.matchMedia("(max-width: 767px)").matches) {
          setMobileViewport(null);
          return;
        }
        setMobileViewport({
          height: Math.round(viewport.height),
          top: Math.round(viewport.offsetTop),
        });
        if (document.activeElement === composerRef.current) {
          scrollToBottom("auto");
        }
      });
    };

    syncViewport();
    viewport.addEventListener("resize", syncViewport);
    viewport.addEventListener("scroll", syncViewport);
    window.addEventListener("orientationchange", syncViewport);
    return () => {
      window.cancelAnimationFrame(frame);
      viewport.removeEventListener("resize", syncViewport);
      viewport.removeEventListener("scroll", syncViewport);
      window.removeEventListener("orientationchange", syncViewport);
    };
  }, []);

  useEffect(() => {
    if (!chatOpen) return;

    nearBottomRef.current = true;
    setShowNew(false);
    let finalFrame = 0;
    const openingFrame = window.requestAnimationFrame(() => {
      finalFrame = window.requestAnimationFrame(() => {
        const conversation = scrollRef.current;
        if (conversation) conversation.scrollTo({ top: conversation.scrollHeight, behavior: "auto" });
      });
    });

    return () => {
      window.cancelAnimationFrame(openingFrame);
      window.cancelAnimationFrame(finalFrame);
    };
  }, [chatOpen]);

  useEffect(() => {
    if (!responding || !nearBottomRef.current) return;
    const timer = window.setTimeout(() => scrollToBottom("smooth"), 80);
    return () => window.clearTimeout(timer);
  }, [responding]);

  useEffect(() => {
    if (!pendingRating) return;
    nearBottomRef.current = true;
    const timer = window.setTimeout(() => scrollToBottom("auto"), 120);
    return () => window.clearTimeout(timer);
  }, [pendingRating]);

  useEffect(() => {
    localStorage.removeItem(`aura-chat-open:${userId}`);
    const saved = localStorage.getItem(`aura-chat-draft:${userId}`);
    if (saved) setDraft(saved);

    const load = async () => {
      const { data: initialization } = await supabasePortal.functions.invoke("app-chat", {
        body: { action: "initialize", entry_context: entryContext },
      });
      if (initialization?.message) setChatOpen(true);
      const [{ data, error }, { data: state }] = await Promise.all([
        supabasePortal
          .from("messages")
          .select("id,user_id,role,content,created_at,sequence_no,client_message_id,delivery_status,is_audio,audio_url,metadata")
          .eq("user_id", userId)
          .order("sequence_no", { ascending: false })
          .limit(PAGE_SIZE),
        supabasePortal
          .from("aura_response_state")
          .select("is_responding,response_started_at")
          .eq("user_id", userId)
          .maybeSingle(),
      ]);
      if (!error && data) {
        const hydrated = await hydrateAudioUrls(data as ChatMessage[]);
        const ordered = orderMessages(hydrated);
        ordered.forEach((message) => {
          if (message.role === "assistant" && !isResponseFailure(message)) {
            const target = replyTargetId(message);
            if (target) answeredMessageIdsRef.current.add(target);
          }
        });
        setMessages(ordered);
        writePortalCache(messageCacheKey, ordered.map((message) => ({
          ...message,
          audio_url: message.audio_url?.startsWith("blob:") ? null : message.audio_url,
          optimistic: false,
        })));
        setHasOlder(data.length === PAGE_SIZE);
        setTimeout(() => scrollToBottom("auto"), 0);
      }
      const responseStartedAt = state?.response_started_at ? new Date(state.response_started_at).getTime() : 0;
      const responseAge = responseStartedAt ? Date.now() - responseStartedAt : 0;
      const responseIsStale = Boolean(state?.is_responding && responseAge > 40_000);
      setResponding(Boolean(state?.is_responding && !responseIsStale));
      if (responseIsStale && data) {
        const latestUserMessage = (data as ChatMessage[]).find((message) => message.role === "user");
        if (latestUserMessage) {
          awaitingResponseRef.current = {
            clientId: latestUserMessage.client_message_id || latestUserMessage.id,
            messageId: latestUserMessage.id,
            createdAt: responseStartedAt,
          };
        }
      }
      setLoading(false);
      void refreshPendingRating();
      void refreshActiveSession();
    };
    void load();

    let reconnectTimer: number | null = null;
    const channel = supabasePortal
      .channel(`portal-chat:${userId}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "messages", filter: `user_id=eq.${userId}` },
        async (payload) => {
          const incoming = payload.new as ChatMessage;
          const [hydratedIncoming] = await hydrateAudioUrls([incoming]);
          if (hydratedIncoming) {
            noteResponseArrival(hydratedIncoming, "realtime");
            if (hydratedIncoming.role === "assistant" && !isResponseFailure(hydratedIncoming)) {
              const target = replyTargetId(hydratedIncoming);
              if (target) answeredMessageIdsRef.current.add(target);
            }
            setMessages((current) => mergeMessage(current, hydratedIncoming));
            if (hydratedIncoming.role === "assistant" && !isResponseFailure(hydratedIncoming)) {
              const awaiting = awaitingResponseRef.current;
              if (!awaiting || !replyTargetId(hydratedIncoming) || replyTargetId(hydratedIncoming) === awaiting.messageId) {
                awaitingResponseRef.current = null;
                if (responseTimerRef.current) window.clearTimeout(responseTimerRef.current);
                setResponding(false);
                recordConversationEvent(userId, "response_received", {
                  response_seconds: awaiting ? Math.round((Date.now() - awaiting.createdAt) / 100) / 10 : null,
                });
              }
              window.setTimeout(() => void refreshPendingRating(), 1200);
              // Sessão pode ter começado neste turno: reconsulta sem depender do Realtime.
              void refreshActiveSession();
            }
          }
          if (nearBottomRef.current) setTimeout(() => scrollToBottom(), 0);
          else setShowNew(true);
        },
      )
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "aura_response_state", filter: `user_id=eq.${userId}` },
        (payload) => {
          const isResponding = Boolean(payload.new.is_responding);
          setResponding(isResponding);
          if (responseTimerRef.current) window.clearTimeout(responseTimerRef.current);
          if (!isResponding) return;

          const startedAt = typeof payload.new.response_started_at === "string"
            ? new Date(payload.new.response_started_at).getTime()
            : Date.now();
          const remainingMs = Math.max(0, 40_000 - Math.max(0, Date.now() - startedAt));
          responseTimerRef.current = window.setTimeout(() => {
            setResponding(false);
            recordConversationEvent(userId, "response_timeout", { seconds: 40, source: "response_state" });
            setResponseNotice("A resposta está demorando. Sua mensagem está salva; estamos verificando a recuperação.");
          }, remainingMs);
        },
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "sessions", filter: `user_id=eq.${userId}` },
        () => {
          void refreshActiveSession();
          window.setTimeout(() => void refreshPendingRating(), 900);
        },
      )
      .subscribe((status) => {
        const subscribed = status === "SUBSCRIBED";
        setConnected(subscribed);
        if (subscribed) void reconcile();
        else if (["CHANNEL_ERROR", "TIMED_OUT", "CLOSED"].includes(status)) {
          if (reconnectTimer) window.clearTimeout(reconnectTimer);
          reconnectTimer = window.setTimeout(() => void reconcile(), 1500);
        }
      });

    const reconcile = async () => {
      const startedAt = performance.now();
      const controller = new AbortController();
      const deadline = window.setTimeout(() => controller.abort(), 6000);
      try {
      const { data, error } = await supabasePortal
        .from("messages")
        .select("id,user_id,role,content,created_at,sequence_no,client_message_id,delivery_status,is_audio,audio_url,metadata")
        .eq("user_id", userId)
        .gte("sequence_no", Math.max(0, latestSequenceRef.current - PAGE_SIZE))
        .order("sequence_no", { ascending: false })
        .limit(PAGE_SIZE)
        .abortSignal(controller.signal);
      if (error) throw error;
      if (data?.length) {
        const hydrated = await hydrateAudioUrls(data as ChatMessage[]);
        hydrated.forEach((message) => noteResponseArrival(message, "reconcile"));
        hydrated.forEach((message) => {
          if (message.role === "assistant" && !isResponseFailure(message)) {
            const target = replyTargetId(message);
            if (target) answeredMessageIdsRef.current.add(target);
          }
        });
        setMessages((current) => hydrated.reduce<ChatMessage[]>((acc, message) => mergeMessage(acc, message), current));
        const awaiting = awaitingResponseRef.current;
        if (awaiting && answeredMessageIdsRef.current.has(awaiting.messageId)) {
          awaitingResponseRef.current = null;
          if (responseTimerRef.current) window.clearTimeout(responseTimerRef.current);
          setResponding(false);
        }
      }
      } catch (error) {
        recordConversationEvent(userId, "response_poll_failed", { elapsed_ms: Math.round(performance.now() - startedAt), operation: "messages" });
      } finally { window.clearTimeout(deadline); }
    };
    // Enquanto há resposta pendente, confirma também pelo histórico: o canal ao vivo pode perder um evento.
    let checkingCompletion = false;
    const pendingPoll = window.setInterval(() => {
      if (document.visibilityState !== "visible" || checkingCompletion) return;
      const trace = responseTraceRef.current;
      const traceActive = Boolean(trace && !trace.completed && Date.now() - Date.parse(trace.sentAt) < 900_000);
      const awaiting = awaitingResponseRef.current;
      const awaitingActive = Boolean(awaiting && Date.now() - awaiting.createdAt < 900_000);
      if (!traceActive && !awaitingActive) return;
      checkingCompletion = true;
      void (async () => {
        try {
          // Sem rastreio do turno (ex.: após reabrir o App), basta buscar respostas novas pelo histórico.
          if (!trace || !traceActive || !trace.messageId) {
            await reconcile();
            return;
          }
          await pollChatIndependently(reconcile, async () => {
            const startedAt = performance.now();
            const controller = new AbortController();
            const deadline = window.setTimeout(() => controller.abort(), 6000);
            try {
              const { data: state, error } = await supabasePortal.from("aura_response_state")
                .select("is_responding,processed_user_message_id,last_user_message_id")
                .eq("user_id", userId).abortSignal(controller.signal).maybeSingle();
              if (error) throw error;
              return state;
            } catch {
              recordConversationEvent(userId, "response_poll_failed", { elapsed_ms: Math.round(performance.now() - startedAt), operation: "state" });
              return null;
            } finally { window.clearTimeout(deadline); }
          }, (state) => {
            if (responseTraceRef.current !== trace || !state || state.is_responding) return;
            if (state.processed_user_message_id === trace.clientId || state.processed_user_message_id === trace.messageId) {
              trace.completedAt = new Date().toISOString();
              trace.interrupted = state.last_user_message_id !== trace.clientId && state.last_user_message_id !== trace.messageId;
              setMessages((current) => [...current]);
            }
          });
        } finally {
          checkingCompletion = false;
        }
      })();
    }, 2000);
    const recoveryPoll = window.setInterval(() => {
      if (document.visibilityState !== "visible") return;
      const awaiting = awaitingResponseRef.current;
      if (!awaiting) return;
      void supabasePortal.from("chat_response_recovery").select("status").eq("user_id", userId)
        .eq("client_message_id", awaiting.clientId).maybeSingle().then(({ data }) => {
          if (awaitingResponseRef.current !== awaiting || answeredMessageIdsRef.current.has(awaiting.messageId)) return;
          if (data?.status === "exhausted") {
            setResponding(false);
            setResponseNotice("Não conseguimos concluir a resposta. Sua mensagem está salva; você pode tentar novamente.");
          }
        });
    }, 10_000);
    const onFocus = () => void reconcile();
    const onVisibility = () => document.visibilityState === "visible" && void reconcile();
    const onOnline = () => void reconcile();
    window.addEventListener("focus", onFocus);
    window.addEventListener("online", onOnline);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.clearInterval(pendingPoll);
      window.clearInterval(recoveryPoll);
      if (responseTimerRef.current) window.clearTimeout(responseTimerRef.current);
      if (reconnectTimer) window.clearTimeout(reconnectTimer);
      window.removeEventListener("focus", onFocus);
      window.removeEventListener("online", onOnline);
      document.removeEventListener("visibilitychange", onVisibility);
      void supabasePortal.removeChannel(channel);
    };
  }, [entryContext, messageCacheKey, userId]);

  useEffect(() => {
    const trace = responseTraceRef.current;
    if (!trace || trace.completed || !trace.messageId) return;
    const responses = messages.filter((message) => message.role === "assistant" && !isResponseFailure(message) && replyTargetId(message) === trace.messageId);
    if (!responses.length) return;
    const response = responses[0];
    let secondFrame = 0;
    const firstFrame = window.requestAnimationFrame(() => {
      secondFrame = window.requestAnimationFrame(() => {
        const current = responseTraceRef.current;
        if (!current || current !== trace || current.completed || document.visibilityState !== "visible") return;
        const renderedIds = new Set([...document.querySelectorAll("[data-chat-message]")].map((element) => element.getAttribute("data-message-id")));
        if (!renderedIds.has(response.id)) return;
        const visibleAt = new Date().toISOString();
        current.visibleBubbles ||= {};
        for (const bubble of responses) {
          if (renderedIds.has(bubble.id) && !current.visibleBubbles[bubble.id]) current.visibleBubbles[bubble.id] = visibleAt;
        }
        if (!current.recorded) {
          current.recorded = true;
          current.firstVisibleAt = visibleAt;
          current.firstResponseId = response.id;
          recordConversationEvent(userId, "response_visible", {
            client_message_id: current.clientId,
            response_message_id: response.id,
            sent_at: current.sentAt,
            persisted_at: response.created_at,
            received_at: current.receivedAt || visibleAt,
            visible_at: visibleAt,
            transport: current.transport || "rendered_after_reconcile",
            tab_visible: document.visibilityState === "visible",
            total_ms: Date.parse(visibleAt) - Date.parse(current.sentAt),
            after_persist_ms: response.created_at ? Date.parse(visibleAt) - Date.parse(response.created_at) : null,
          });
        }
        if (!current.completedAt) return;
        const last = responses[responses.length - 1];
        if (!renderedIds.has(last.id)) return;
        current.completed = true;
        const lastVisibleAt = current.visibleBubbles[last.id] || visibleAt;
        recordConversationEvent(userId, "response_complete_visible", {
          client_message_id: current.clientId,
          first_response_message_id: current.firstResponseId,
          last_response_message_id: last.id,
          bubble_count: responses.length,
          interrupted: Boolean(current.interrupted),
          sent_at: current.sentAt,
          first_visible_at: current.firstVisibleAt,
          last_persisted_at: last.created_at,
          last_visible_at: lastVisibleAt,
          processing_completed_at: current.completedAt,
          tab_visible: true,
          total_ms: Date.parse(lastVisibleAt) - Date.parse(current.sentAt),
          first_bubble_ms: current.firstVisibleAt ? Date.parse(current.firstVisibleAt) - Date.parse(current.sentAt) : null,
          delivery_cadence_ms: current.firstVisibleAt ? Date.parse(lastVisibleAt) - Date.parse(current.firstVisibleAt) : null,
          after_last_persist_ms: last.created_at ? Date.parse(lastVisibleAt) - Date.parse(last.created_at) : null,
        });
      });
    });
    return () => { window.cancelAnimationFrame(firstFrame); window.cancelAnimationFrame(secondFrame); };
  }, [messages, userId]);

  useEffect(() => {
    if (loading || messages.length === 0) return;
    const timer = window.setTimeout(() => {
      writePortalCache(messageCacheKey, messages.slice(-PAGE_SIZE).map((message) => ({
        ...message,
        audio_url: message.audio_url?.startsWith("blob:") ? null : message.audio_url,
        optimistic: false,
      })));
    }, 250);
    return () => window.clearTimeout(timer);
  }, [loading, messageCacheKey, messages]);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      const composer = composerRef.current;
      if (!composer) return;
      composer.style.height = "0px";
      composer.style.height = `${Math.min(composer.scrollHeight, 128)}px`;
    });
    return () => window.cancelAnimationFrame(frame);
  }, [draft]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (draft) localStorage.setItem(`aura-chat-draft:${userId}`, draft);
      else localStorage.removeItem(`aura-chat-draft:${userId}`);
    }, 400);
    return () => window.clearTimeout(timer);
  }, [draft, userId]);

  const loadOlder = async () => {
    const firstSequence = messages.find((message) => message.sequence_no !== null)?.sequence_no;
    if (!firstSequence || !scrollRef.current) return;
    const previousHeight = scrollRef.current.scrollHeight;
    const { data } = await supabasePortal
      .from("messages")
      .select("id,user_id,role,content,created_at,sequence_no,client_message_id,delivery_status,is_audio,audio_url,metadata")
      .eq("user_id", userId)
      .lt("sequence_no", firstSequence)
      .order("sequence_no", { ascending: false })
      .limit(PAGE_SIZE);
    if (!data) return;
    const hydrated = await hydrateAudioUrls(data as ChatMessage[]);
    setMessages((current) => orderMessages([...hydrated, ...current]));
    setHasOlder(data.length === PAGE_SIZE);
    requestAnimationFrame(() => {
      if (scrollRef.current) scrollRef.current.scrollTop += scrollRef.current.scrollHeight - previousHeight;
    });
  };

  const enqueueOutbox = (pending: PendingMessage) => {
    const queue = readOutbox(outboxKey).filter((item) => item.clientId !== pending.clientId);
    localStorage.setItem(outboxKey, JSON.stringify([...queue, pending]));
  };

  const removeFromOutbox = (clientId: string) => {
    const queue = readOutbox(outboxKey).filter((item) => item.clientId !== clientId);
    if (queue.length) localStorage.setItem(outboxKey, JSON.stringify(queue));
    else localStorage.removeItem(outboxKey);
  };

  const submitMessage = async (pending: PendingMessage) => {
    const { data, error } = await supabasePortal.functions.invoke("app-chat", {
      body: {
        text: pending.text,
        client_message_id: pending.clientId,
        audio_base64: pending.audioBase64,
        audio_mime: pending.audioMime,
        audio_duration_ms: pending.audioDurationMs,
        journey_episode_id: pending.journeyEpisodeId,
        resume_session_id: pending.resumeSessionId,
        client_sent_at: pending.createdAt,
      },
    });
    if ((error as { context?: { status?: number } } | null)?.context?.status === 403) {
      // Acesso expirado: não adianta tentar novamente, mostramos a renovação.
      setAccessBlocked(true);
      removeFromOutbox(pending.clientId);
    }
    if (error || !data?.accepted || !data?.message?.id) throw error || new Error(data?.error || "Falha no envio");
    if (responseTraceRef.current?.clientId === pending.clientId) responseTraceRef.current.messageId = data.message.id;
    void reportPushConversion("/meu-espaco?tab=conversar", "first14_conversation");
    reportTodayDirectionProgress(userId, "completed", "conversation");
    if (pending.journeyEpisodeId) setActiveDiscussionEpisodeId(undefined);
    removeFromOutbox(pending.clientId);
    if (pending.resumeSessionId) consumeResumeIntent(userId, pending.resumeSessionId);
    setMessages((current) => mergeMessage(current, {
      id: data.message.id,
      user_id: userId,
      role: "user",
      content: pending.text || "Áudio enviado",
      created_at: data.message.created_at,
      sequence_no: data.message.sequence_no,
      client_message_id: pending.clientId,
      delivery_status: "delivered",
      is_audio: Boolean(pending.audioBase64),
      audio_url: data.message.audio_url || null,
      metadata: data.message.metadata,
      optimistic: false,
    }));
    if (data.duplicate || answeredMessageIdsRef.current.has(data.message.id)) {
      if (awaitingResponseRef.current?.messageId === data.message.id) {
        if (answeredMessageIdsRef.current.has(data.message.id)) {
          awaitingResponseRef.current = null;
          if (responseTimerRef.current) window.clearTimeout(responseTimerRef.current);
          setResponding(false);
        }
      }
      return;
    }
    awaitingResponseRef.current = { clientId: pending.clientId, messageId: data.message.id, createdAt: Date.now() };
    setResponding(true);
    if (responseTimerRef.current) window.clearTimeout(responseTimerRef.current);
    responseTimerRef.current = window.setTimeout(() => {
      if (!awaitingResponseRef.current) return;
      setResponding(false);
      recordConversationEvent(userId, "response_timeout", { seconds: 40 });
      setResponseNotice("A resposta está demorando. Sua mensagem está salva; estamos verificando a recuperação.");
    }, 40_000);
  };

  const retryFailedMessage = async (message: ChatMessage) => {
    const clientId = message.client_message_id;
    if (!clientId || sending) return;
    const pending = readOutbox(outboxKey).find((item) => item.clientId === clientId);
    if (!pending) {
      setMessages((current) => current.filter((item) => item.id !== message.id));
      if (!message.is_audio) setDraft(message.content);
      return;
    }
    setMessages((current) => current.map((item) => item.client_message_id === clientId ? { ...item, delivery_status: "sending" } : item));
    setSending(true);
    recordConversationEvent(userId, "send_retry", { kind: message.is_audio ? "audio" : "text" });
    try {
      await submitMessage(pending);
    } catch {
      setMessages((current) => current.map((item) => item.client_message_id === clientId ? { ...item, delivery_status: "failed" } : item));
    } finally {
      setSending(false);
    }
  };

  const deleteFailedMessage = (message: ChatMessage) => {
    if (message.client_message_id) removeFromOutbox(message.client_message_id);
    if (message.audio_url?.startsWith("blob:")) URL.revokeObjectURL(message.audio_url);
    setMessages((current) => current.filter((item) => item.id !== message.id));
    recordConversationEvent(userId, "failed_message_deleted", { kind: message.is_audio ? "audio" : "text" });
  };

  const send = async (event?: FormEvent, overrideText?: string) => {
    event?.preventDefault();
    if (canceledAccess || accessBlocked) { setRetentionOpen(true); return; }
    const text = (overrideText ?? draft).trim();
    if (!text || sending) return;
    // Degustação: qualquer mensagem antes do encontro pode iniciá-lo no servidor
    // ("sim", "quero", horário agendado chegando). Sem avisos ativos, passa pelo gate.
    if (degustacaoAwaitingSession && !activeSession && !isPushReady()) {
      requestDegustacaoStart(text);
      if (!overrideText) setDraft("");
      return;
    }
    setResponseNotice(null);

    const clientId = crypto.randomUUID();
    const createdAt = new Date().toISOString();
    const pending: PendingMessage = { clientId, text, journeyEpisodeId: activeDiscussionEpisodeId, resumeSessionId: readResumeIntent(userId), createdAt };
    responseTraceRef.current = { clientId, messageId: null, sentAt: createdAt, receivedAt: null, transport: null, recorded: false };
    const optimistic: ChatMessage = {
      id: `local:${clientId}`,
      user_id: userId,
      role: "user",
      content: text,
      created_at: createdAt,
      sequence_no: null,
      client_message_id: clientId,
      delivery_status: "sending",
      is_audio: false,
      audio_url: null,
      optimistic: true,
    };
    setMessages((current) => [...current, optimistic]);
    setDraft("");
    localStorage.removeItem(`aura-chat-draft:${userId}`);
    setSending(true);
    setResponding(true);
    enqueueOutbox(pending);
    scrollToBottom();

    try {
      await submitMessage(pending);
    } catch {
      setResponding(false);
      setMessages((current) => current.map((message) =>
        message.client_message_id === clientId
          ? { ...message, delivery_status: "failed", optimistic: false }
          : message,
      ));
    }
    setSending(false);
    composerRef.current?.focus();
  };

  useEffect(() => {
    const flushOutbox = () => {
      const queue = readOutbox(outboxKey);
      if (!queue.length || !navigator.onLine) return;
      setSending(true);
      void queue.reduce(
        (chain, pending) => chain.then(() => submitMessage(pending)).catch(() => undefined),
        Promise.resolve(),
      ).finally(() => setSending(false));
    };

    flushOutbox();
    window.addEventListener("online", flushOutbox);
    return () => window.removeEventListener("online", flushOutbox);
  }, [outboxKey]);

  useEffect(() => {
    if (!autoSendRef.current || sending) return;
    const text = autoSendRef.current;
    autoSendRef.current = null;
    void send(undefined, text);
  });

  const blobToBase64 = (blob: Blob) => new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(",")[1] || "");
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });

  const stopRecording = (discard = false) => {
    const recorder = recorderRef.current;
    if (!recorder || recorder.state === "inactive") return;
    discardRecordingRef.current = discard;
    recorder.stop();
  };

  const startRecording = async () => {
    setAudioError("");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const supported = selectRecordingMimeType();
      const recorder = supported ? new MediaRecorder(stream, { mimeType: supported }) : new MediaRecorder(stream);
      streamRef.current = stream;
      recorderRef.current = recorder;
      discardRecordingRef.current = false;
      chunksRef.current = [];
      recordingStartedRef.current = Date.now();
      recorder.ondataavailable = (event) => event.data.size && chunksRef.current.push(event.data);
      recorder.onstop = async () => {
        if (recordingTimerRef.current) window.clearInterval(recordingTimerRef.current);
        streamRef.current?.getTracks().forEach((track) => track.stop());
        setRecording(false);
        const duration = Math.min(Date.now() - recordingStartedRef.current, MAX_AUDIO_MS);
        const chunks = chunksRef.current;
        chunksRef.current = [];
        if (discardRecordingRef.current) {
          discardRecordingRef.current = false;
          return;
        }
        if (!chunks.length) return;
        const recordedType = recorder.mimeType || chunks.find((chunk) => chunk.type)?.type || "audio/mp4";
        const blob = new Blob(chunks, { type: recordedType });
        if (blob.size > 10 * 1024 * 1024) return setAudioError("O áudio ficou grande demais. Grave até 2 minutos.");
        const clientId = crypto.randomUUID();
        const createdAt = new Date().toISOString();
        const pending: PendingMessage = {
          clientId,
          audioBase64: await blobToBase64(blob),
          audioMime: blob.type,
          audioDurationMs: duration,
          resumeSessionId: readResumeIntent(userId),
          createdAt,
        };
        responseTraceRef.current = { clientId, messageId: null, sentAt: createdAt, receivedAt: null, transport: null, recorded: false };
        const localUrl = URL.createObjectURL(blob);
        setMessages((current) => [...current, {
          id: `local:${clientId}`, user_id: userId, role: "user", content: "Áudio enviado",
          created_at: createdAt, sequence_no: null, client_message_id: clientId,
          delivery_status: "sending", is_audio: true, audio_url: localUrl, optimistic: true,
           metadata: { audio_duration_ms: duration, audio_mime: blob.type },
        }]);
        setSending(true);
        setResponding(true);
        enqueueOutbox(pending);
        scrollToBottom();
        try { await submitMessage(pending); }
        catch {
          setResponding(false);
          setMessages((current) => current.map((message) => message.client_message_id === clientId ? { ...message, delivery_status: "failed", optimistic: false } : message));
        } finally { setSending(false); }
      };
      recorder.start(250);
      setRecording(true);
      setRecordingMs(0);
      recordingTimerRef.current = window.setInterval(() => {
        const elapsed = Date.now() - recordingStartedRef.current;
        setRecordingMs(elapsed);
        if (elapsed >= MAX_AUDIO_MS) stopRecording();
      }, 250);
    } catch {
      setAudioError("Não consegui acessar o microfone. Confira a permissão do navegador.");
    }
  };

  if (loading) {
    return <div className="flex h-dvh items-center justify-center bg-background"><Loader2 className="h-5 w-5 animate-spin text-primary" /></div>;
  }

  const latestMessage = messages[messages.length - 1];
  const latestPreview = latestMessage?.is_audio
    ? "Áudio"
    : latestMessage?.content?.replace(/\s+/g, " ").trim() || "Sua conversa com a AURA começa aqui.";
  const navigateFromConversation = (tab: HomeArea) => {
    recordConversationEvent(userId, "area_opened_from_conversation", { destination: tab });
    onNavigate?.(tab);
  };
  const movementIsNew = Date.now() < new Date("2026-11-05T03:00:00.000Z").getTime();

  const conversationList = (
    <aside className={cn(
       "portal-home-surface flex h-full min-h-0 w-full flex-col overflow-y-auto md:h-[min(820px,calc(100dvh-3rem))] md:min-h-[36rem]",
       chatOpen && "hidden",
    )}>
      <header className="portal-home-header shrink-0 pb-5 pl-[max(1.25rem,env(safe-area-inset-left))] pr-[max(1.25rem,env(safe-area-inset-right))] pt-[max(1.25rem,env(safe-area-inset-top))] md:pt-6">
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="mb-1 text-[11px] font-bold uppercase tracking-[0.18em] text-primary">Olá, {firstName}</p>
            <h1 className="font-display text-[2rem] font-semibold leading-none text-foreground">Seu espaço</h1>
          </div>
          <div className="flex items-center gap-2">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button type="button" variant="ghost" size="icon" className="h-11 w-11 shrink-0 rounded-full border border-border bg-card shadow-sm" aria-label="Abrir menu da conta">
                <MoreVertical className="h-5 w-5" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" sideOffset={10} collisionPadding={16} className="portal-dialog z-[70] w-72 max-w-[calc(100vw-2rem)] rounded-3xl border-0 p-2 shadow-card">
              <div className="px-3 pb-2 pt-2">
                <p className="font-display text-base font-semibold text-foreground">{firstName}</p>
                {!isDemo && subscriptionSummary && <p className="text-xs text-muted-foreground">{subscriptionSummary.planName}</p>}
              </div>
              {!isDemo && <DropdownMenuItem onSelect={() => setManageOpen(true)} className="gap-3 rounded-xl px-3 py-3 font-body text-[15px] focus:bg-foreground/5">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/10 text-primary"><CreditCard className="h-4 w-4" /></span>
                <span>Gerenciar assinatura</span>
              </DropdownMenuItem>}
              {!isDemo && <DropdownMenuItem onSelect={() => setShowPushDialog(true)} className="gap-3 rounded-xl px-3 py-3 font-body text-[15px] focus:bg-foreground/5">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/10 text-primary"><Bell className="h-4 w-4" /></span>
                <span>Notificações e lembretes</span>
              </DropdownMenuItem>}
              {(!isDemo || isNativeApp()) && <DropdownMenuItem onSelect={() => setSupportOpen(true)} className="gap-3 rounded-xl px-3 py-3 font-body text-[15px] focus:bg-foreground/5">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/10 text-primary"><CircleHelp className="h-4 w-4" /></span>
                <span>Ajuda e suporte</span>
              </DropdownMenuItem>}
              {!isDemo && <DropdownMenuItem onSelect={() => navigateFromConversation("movimento")} className="gap-3 rounded-xl px-3 py-3 font-body text-[15px] focus:bg-foreground/5">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/10 text-primary"><Gift className="h-4 w-4" /></span>
                <span>Presentear alguém</span>
              </DropdownMenuItem>}
              <InstallAppMenuItem
                available={installApp.available}
                ios={installApp.ios}
                onInstall={installApp.install}
                onShowIosGuide={() => setShowIosInstallGuide(true)}
              />
              <DropdownMenuSeparator className="my-1.5 bg-border/50" />
              {(!isDemo || isNativeApp()) && <DropdownMenuItem onSelect={() => { window.location.href = "mailto:suporte@olaaura.com.br?subject=" + encodeURIComponent("Excluir minha conta e meus dados") + "&body=" + encodeURIComponent("Olá, quero excluir minha conta da Olá Aura e todos os meus dados."); }} className="gap-3 rounded-xl px-3 py-2.5 font-body text-sm text-muted-foreground focus:bg-foreground/5">
                <Trash2 className="ml-2 h-4 w-4" />
                <span>Excluir minha conta</span>
              </DropdownMenuItem>}
              <DropdownMenuItem onSelect={onSignOut} className="gap-3 rounded-xl px-3 py-2.5 font-body text-sm text-muted-foreground focus:bg-foreground/5">
                <LogOut className="ml-2 h-4 w-4" />
                <span>Sair da conta</span>
              </DropdownMenuItem>
              <div className="flex items-center justify-center gap-3 px-3 pb-1 pt-2 text-[11px] text-muted-foreground">
                <a href="/termos" target="_blank" rel="noopener noreferrer" className="hover:text-foreground">Termos de uso</a>
                <span aria-hidden>·</span>
                <a href="/privacidade" target="_blank" rel="noopener noreferrer" className="hover:text-foreground">Privacidade</a>
              </div>
            </DropdownMenuContent>
          </DropdownMenu>
          {(!isDemo || isNativeApp()) && <SupportDialog open={supportOpen} onOpenChange={setSupportOpen} onManageSubscription={() => setManageOpen(true)} onOpenSessions={() => { setChatOpen(false); onNavigate?.("sessoes"); }} />}
          {!isDemo && <ManageSubscriptionDialog
            open={manageOpen}
            onOpenChange={setManageOpen}
            summary={subscriptionSummary ?? { planName: "Seu plano", paymentLabel: "—" }}
            billingLabel={billingLabel}
            billingLoading={accountLoading}
            canCancel={canManageSubscription(profileStatus)}
            onOpenBilling={onOpenBilling}
            onChangePlan={onChangePlan}
            onCancel={() => { setManageOpen(false); navigate("/cancelar?from=app"); }}
          />}
          </div>
        </div>
      </header>

      {installApp.available && !installApp.installed && installInviteResolved && !installBannerHidden && (
        <div className="shrink-0 px-4 pt-4">
          <div className="portal-area-content flex items-center gap-3 rounded-2xl border border-current/15 px-3 py-3 shadow-sm">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-background/70" aria-hidden="true">
              <Download className="h-5 w-5" />
            </span>
            <Button type="button" variant="ghost" className="h-auto min-w-0 flex-1 justify-start p-0 text-left hover:bg-transparent" onClick={() => void beginInstall()}>
              <span className="min-w-0 whitespace-normal">
              <span className="block text-sm font-bold text-foreground">Tenha a Olá Aura sempre por perto</span>
              <span className="mt-0.5 block text-xs text-muted-foreground">Adicione à tela inicial para entrar com um toque.</span>
              </span>
            </Button>
            <Button type="button" size="sm" className="h-9 shrink-0 px-3 font-body" onClick={() => void beginInstall()}>
              Instalar
            </Button>
            <Button type="button" variant="ghost" size="icon" className="h-9 w-9 shrink-0" onClick={hideInstallBanner} aria-label="Ocultar convite para instalar">
              <X className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}

      <div className="shrink-0 px-4 pb-7">
        {degustacaoCard && <div className="mb-3">{degustacaoCard}</div>}
        {(() => {
          const conversationCard = (
        <Button
          type="button"
          variant="ghost"
          onClick={() => { clearResumeIntent(userId); setChatOpen(true); }}
          className="portal-primary-conversation group h-auto w-full justify-start gap-3 rounded-2xl border px-4 py-5 text-left transition-transform active:scale-[0.99]"
          aria-label="Abrir conversa com a AURA"
        >
          <div className="relative shrink-0">
            <img src={avatarAuraFundoLavanda.url} alt="AURA" className="portal-pc-avatar h-14 w-14 rounded-full object-cover" />
            <span className="portal-pc-dot absolute bottom-0 right-0 h-3.5 w-3.5 rounded-full border-2" aria-label="AURA disponível" />
          </div>
           <div className="min-w-0 flex-1 pt-0.5">
            <div className="flex items-baseline justify-between gap-3">
              <span className="portal-pc-title font-body text-base font-bold">Converse com a AURA</span>
              <span className="portal-pc-muted shrink-0 text-[11px] font-medium">{formatTime(latestMessage?.created_at || null)}</span>
            </div>
            <div className="mt-1 flex items-center gap-2">
              <p className="portal-pc-muted min-w-0 flex-1 truncate text-sm font-normal">{latestPreview}</p>
              <ChevronRight className="portal-pc-muted h-4 w-4 shrink-0 transition-transform group-hover:translate-x-0.5" />
            </div>
          </div>
        </Button>
          );
          return userId && !isDemo
            ? <HomeMomentBar userId={userId} onNavigate={navigateFromConversation} onResume={(id, label) => { setResumeIntent(userId, id, label); setChatOpen(true); }} fallback={conversationCard} />
            : conversationCard;
        })()}
      </div>

      <div className="shrink-0 px-4 pb-[calc(5.5rem+env(safe-area-inset-bottom))]">
        <PortalHomeAreas onNavigate={navigateFromConversation} onPrefetch={onPrefetch} hasJoinedMovement={hasJoinedMovement} movementIsNew={movementIsNew} isActive={isActive && !chatOpen} />
      </div>
    </aside>
  );

  const openConversation = (
    <section className={cn(
        "relative h-full min-h-0 flex-1 flex-col overflow-hidden bg-background transition-colors duration-500 md:h-[min(820px,calc(100dvh-3rem))] md:min-h-[36rem]",
      activeSession && "portal-session-mode",
      chatOpen ? "flex" : "hidden",
    )}>
      <header className={cn("portal-chat-header relative flex min-h-[calc(4.5rem+env(safe-area-inset-top))] shrink-0 items-center gap-3 border-b border-border/70 bg-card/90 pl-[max(0.75rem,env(safe-area-inset-left))] pr-[max(0.75rem,env(safe-area-inset-right))] pt-[env(safe-area-inset-top)] shadow-sm backdrop-blur-xl transition-colors duration-500 md:min-h-[4.5rem] md:px-5 md:pt-0", activeSession && "portal-session-header")}>
         <Button type="button" variant="ghost" size="icon" className="h-10 w-10 rounded-full" onClick={() => { clearResumeIntent(userId); setChatOpen(false); }} aria-label="Voltar para conversas">
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <div className="relative shrink-0">
          <img src={avatarAuraFundoLavanda.url} alt="AURA" className="h-11 w-11 rounded-full object-cover ring-2 ring-primary/20" />
          <span className="absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-card bg-primary" aria-hidden="true" />
        </div>
        <div className="min-w-0 flex-1">
          <h2 className="truncate font-body text-base font-bold text-foreground">AURA</h2>
          {activeSession ? (
            <div className="flex min-w-0 items-center gap-2 text-xs">
              <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-primary" aria-hidden="true" />
              <span className="truncate font-semibold text-foreground">{sessionClosing ? "Momento de fechamento" : "Sessão em andamento"}</span>
              <span className="shrink-0 text-muted-foreground">{Math.min(sessionElapsedMinutes, sessionDurationMinutes)} de {sessionDurationMinutes} min</span>
            </div>
          ) : (
            <p className="truncate text-xs text-muted-foreground">{responding ? "respondendo…" : connected ? "disponível" : "reconectando…"}</p>
          )}
        </div>
        {activeSession && (
          <div className="absolute inset-x-0 bottom-0 h-0.5 bg-border/50" aria-hidden="true">
            <div className="h-full bg-primary transition-[width] duration-700 ease-out" style={{ width: `${sessionProgress}%` }} />
          </div>
        )}
      </header>
      {resumeLabel !== null && !activeSession && (
        <div role="status" className="shrink-0 border-b border-primary/20 bg-primary/10 px-4 py-2.5 backdrop-blur-xl">
          <div className="flex items-center gap-3">
            <RotateCcw className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
            <p className="min-w-0 flex-1 text-xs leading-snug text-foreground">
              <span className="block font-semibold text-primary">Retomando</span>
              <span className="block line-clamp-1 text-muted-foreground">{resumeLabel ? `“${sanitizePortalText(resumeLabel)}”` : "o assunto do seu último encontro"}</span>
            </p>
            <Button type="button" variant="ghost" size="icon" className="h-8 w-8 shrink-0 rounded-full" aria-label="Não retomar este assunto" onClick={() => clearResumeIntent(userId)}>
              <X className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}
      {degustacaoAwaitingSession && !activeSession && (
        <div className="shrink-0 border-b border-border/70 bg-primary/5 px-4 py-3">
          <p className="text-sm text-foreground">{degustacaoInterrupted
            ? "Seu primeiro encontro foi interrompido antes do fim. Você pode começar de novo, com os 45 minutos completos."
            : "Seu primeiro encontro gratuito de 45 minutos está liberado. A conversa com a AURA acontece dentro dele."}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <Button type="button" size="sm" onClick={() => {
              const startMessage = degustacaoInterrupted ? "Quero recomeçar meu encontro agora" : "Quero começar meu encontro agora";
              if (isPushReady()) void send(undefined, startMessage);
              else requestDegustacaoStart(startMessage);
            }}>{degustacaoInterrupted ? "Recomeçar encontro agora" : "Iniciar encontro agora"}</Button>
            <Button type="button" size="sm" variant="outline" onClick={() => { setChatOpen(false); onNavigate?.("sessoes"); }}>Agendar horário</Button>
          </div>
        </div>
      )}

      <div
        ref={scrollRef}
        onScroll={(event) => {
          const target = event.currentTarget;
          nearBottomRef.current = target.scrollHeight - target.scrollTop - target.clientHeight < 150;
          if (nearBottomRef.current) setShowNew(false);
        }}
        className={cn("min-h-0 flex-1 overflow-y-auto overscroll-contain portal-chat-wallpaper bg-secondary/45 px-4 py-5 transition-colors duration-500 sm:px-5", activeSession && "portal-session-canvas")}
      >
        {hasOlder && (
          <Button type="button" variant="ghost" size="sm" className="mx-auto mb-5 flex" onClick={() => void loadOlder()}>
            Ver mensagens anteriores
          </Button>
        )}

        {messages.length === 0 && (
          <div className="mx-auto flex h-full max-w-sm flex-col items-center justify-center text-center">
            <img src={avatarAuraFundoLavanda.url} alt="AURA" className="mb-4 h-16 w-16 rounded-full object-cover ring-4 ring-card" />
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-primary">Sua conversa com a AURA</p>
            <p className="mt-2 font-display text-2xl text-foreground">Pode falar do seu jeito.</p>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">A AURA está disponível por texto ou áudio.</p>
          </div>
        )}

          <MessageTimeline messages={messages} responding={responding} onOpenReport={openReport} onOpenEpisode={openEpisode} onRetry={(message) => void retryFailedMessage(message)} onDelete={deleteFailedMessage} />
          {responseNotice && (
            <div role="status" className="mt-3 flex items-start gap-2 text-sm text-muted-foreground">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{responseNotice}</span>
              {awaitingResponseRef.current && !responding && (
                <Button variant="ghost" size="icon" aria-label="Tentar resposta novamente" onClick={() => {
                  const awaiting = awaitingResponseRef.current;
                  if (!awaiting) return;
                  setResponding(true);
                  setResponseNotice("Tentando recuperar sua resposta…");
                  void supabasePortal.functions.invoke("app-chat", { body: { action: "retry_response", source_message_id: awaiting.messageId } }).then(({ error }) => {
                    if (error) { setResponding(false); setResponseNotice("Não foi possível retomar agora. Sua mensagem continua salva."); }
                  });
                }}><RefreshCw className="h-4 w-4" /></Button>
              )}
            </div>
          )}
          {pendingRating?.continuity_thread && !responding && (
            <div className="mt-4 max-w-[86%] border-l-2 border-primary pl-4" aria-label="Para o próximo encontro">
              <p className="text-xs font-semibold text-primary">Para o próximo encontro</p>
              <p className="mt-1 text-sm leading-relaxed text-foreground">{sanitizePortalText(pendingRating.continuity_thread)}</p>
            </div>
          )}
          {pendingRating && !responding && landingDismissed === pendingRating.id && (
            <Button type="button" variant="outline" size="sm" className="mt-4 rounded-full" onClick={() => setLandingDismissed(null)}>
              <Star className="h-4 w-4" />Avaliar nosso encontro
            </Button>
          )}
          <Drawer open={Boolean(pendingRating && !responding && landingDismissed !== pendingRating.id)} onOpenChange={(open) => { if (!open && pendingRating) setLandingDismissed(pendingRating.id); }}>
            <DrawerContent className="portal-landing-sheet border-none pb-[max(1.25rem,env(safe-area-inset-bottom))]">
              {pendingRating && (
                <div className="mx-auto w-full max-w-md px-5 pt-2">
                  <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">Encontro concluído</p>
                  {pendingRating.closure_type && takeawayFromClosure(pendingRating.closure_text) && (
                    <section className="mt-3 rounded-2xl border border-primary/25 bg-primary/10 p-4" aria-label="Para você levar">
                      <p className="text-xs font-semibold uppercase tracking-wide text-primary">Para você levar</p>
                      <p className="mt-2 text-sm leading-relaxed">{takeawayFromClosure(pendingRating.closure_text)}</p>
                      {takeawaySaved === pendingRating.id ? (
                        <p className="mt-3 flex items-center gap-1.5 text-xs font-semibold text-primary"><Check className="h-4 w-4" />Guardado no seu Percurso</p>
                      ) : (
                        <Button type="button" size="sm" className="mt-3 rounded-full bg-primary font-semibold text-primary-foreground hover:bg-primary/90" disabled={takeawaySaving} onClick={() => void saveTakeaway()}>
                          <Bookmark className="h-4 w-4" />{takeawaySaving ? "Guardando…" : "Guardar no meu Percurso"}
                        </Button>
                      )}
                      {takeawayError && <p className="mt-2 text-xs text-destructive">{takeawayError}</p>}
                    </section>
                  )}
                  <DrawerTitle className="mt-5 font-display text-2xl leading-tight">Como foi nosso encontro hoje?</DrawerTitle>
                  <DrawerDescription className="mt-1 text-sm">Sua nota ajuda a AURA a preparar o próximo.</DrawerDescription>
                  <div className="mt-4 flex justify-between gap-1" role="group" aria-label="Nota da sessão">
                    {[1, 2, 3, 4, 5].map((rating) => (
                      <Button key={rating} type="button" variant="ghost" className="h-14 flex-1 rounded-2xl hover:bg-primary/15" disabled={ratingSaving} onClick={() => void saveSessionRating(rating)} aria-label={`Dar nota ${rating}`}>
                        <Star className="!h-8 !w-8 text-primary" />
                      </Button>
                    ))}
                  </div>
                  {ratingError && <p className="mt-2 text-xs text-destructive">{ratingError}</p>}
                  <Button type="button" variant="ghost" className="mt-3 w-full text-muted-foreground" onClick={() => setLandingDismissed(pendingRating.id)}>Agora não</Button>
                </div>
              )}
            </DrawerContent>
          </Drawer>
          {showGiftPrompt && !responding && (
            <div className="mt-4 max-w-[86%]"><MovementGiftPrompt userId={userId} fullName={fullName} trigger="session" onClose={() => setShowGiftPrompt(false)} /></div>
          )}
          {degustacaoCard && !responding && <div className="mt-4">{degustacaoCard}</div>}
          {scheduleNextFor && <PostSessionScheduleDialog userId={userId} sessionId={scheduleNextFor} onClose={() => setScheduleNextFor(null)} />}
      </div>

      {showNew && (
        <Button type="button" size="icon" className="absolute bottom-24 right-5 h-9 w-9 rounded-full" onClick={() => scrollToBottom()} aria-label="Ir para novas mensagens">
          <ArrowDown />
        </Button>
      )}

         {(accessBlocked || canceledAccess) && !isDemo ? (
         <div className="shrink-0 border-t border-border/60 bg-card/95 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-4 text-center" role="alert">
           <p className="font-body text-sm text-foreground">Seu acesso terminou. Confira as condições para retomar suas conversas com a AURA.</p>
           <Button type="button" className="mt-3 w-full rounded-full" onClick={() => canceledAccess ? setRetentionOpen(true) : onOpenBilling()}>Retomar meu plano</Button>
           <RetentionOfferDialog open={retentionOpen} onOpenChange={setRetentionOpen} />
         </div>
         ) : (
         <form onSubmit={send} className={cn("portal-chat-composer shrink-0 border-t border-border/30 bg-card/95 pb-[max(0.75rem,env(safe-area-inset-bottom))] pl-[max(0.75rem,env(safe-area-inset-left))] pr-[max(0.75rem,env(safe-area-inset-right))] pt-2.5 backdrop-blur-xl transition-colors duration-500", activeSession && "portal-session-composer")}>
         <div className="portal-composer-field flex items-end gap-1.5 rounded-[1.6rem] border border-border/50 bg-secondary/40 py-1 pl-2 pr-1 transition-colors duration-300 focus-within:border-primary/40 focus-within:bg-secondary/60">
          {recording ? (
            <>
              <Button type="button" size="icon" variant="ghost" className="h-10 w-10 shrink-0" onClick={() => stopRecording(true)} aria-label="Cancelar gravação"><X /></Button>
               <div className="flex min-h-10 flex-1 items-center gap-2 px-2 text-sm text-foreground" aria-live="polite">
                 <span className="flex h-5 items-center gap-0.5" aria-hidden="true">
                   {[0, 1, 2, 3].map((bar) => <span key={bar} className="w-0.5 animate-waveform rounded-full bg-destructive" style={{ animationDelay: `${bar * 90}ms` }} />)}
                 </span>
                Gravando {Math.floor(recordingMs / 60000)}:{String(Math.floor(recordingMs / 1000) % 60).padStart(2, "0")}
              </div>
              <Button type="button" size="icon" className="h-10 w-10 shrink-0" onClick={() => stopRecording()} aria-label="Enviar áudio"><Square /></Button>
            </>
          ) : (
          <>
          <textarea
            ref={composerRef}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault();
                void send();
              }
            }}
            rows={1}
            maxLength={8000}
             placeholder="Escreva para a Aura…"
            className="max-h-32 min-h-10 flex-1 resize-none bg-transparent px-2 py-2 text-base leading-snug text-foreground outline-none placeholder:text-muted-foreground/70"
            aria-label="Mensagem para a AURA"
            onFocus={() => {
              setTimeout(() => scrollToBottom("auto"), 120);
              setTimeout(() => scrollToBottom("auto"), 350);
            }}
          />
          {!draft.trim() && (
            <Button type="button" size="icon" className="h-10 w-10 shrink-0 rounded-full bg-primary text-primary-foreground shadow-none transition-transform hover:bg-primary/90 active:scale-95" disabled={sending} onClick={() => void startRecording()} aria-label="Gravar áudio"><Mic /></Button>
          )}
           {draft.trim() && <Button type="submit" size="icon" className="h-10 w-10 shrink-0 rounded-full shadow-none transition-transform active:scale-95" disabled={sending} aria-label="Enviar mensagem">
            {sending ? <Loader2 className="animate-spin" /> : <Send />}
          </Button>}
          </>
          )}
        </div>
        {audioError && <p className="mt-1.5 text-center text-xs text-destructive">{audioError}</p>}
        {!connected && <p className="mt-1.5 text-center text-xs text-muted-foreground">Reconectando. Sua mensagem não será perdida.</p>}
      </form>
         )}
     </section>
  );

  return (
    <main
      className="portal-chat-theme fixed inset-x-0 min-h-0 overflow-hidden bg-foreground/10 md:relative md:inset-auto md:min-h-dvh md:overflow-visible md:flex md:items-center md:justify-center md:p-6"
      style={mobileViewport ? { height: `calc(${mobileViewport.height}px - var(--portal-top-offset, 0px))`, top: `calc(${mobileViewport.top}px + var(--portal-top-offset, 0px))` } : { height: "calc(100dvh - var(--portal-top-offset, 0px))", top: "var(--portal-top-offset, 0px)" }}
    >
       <div className={cn("mx-auto flex h-full min-h-0 w-full overflow-hidden bg-background md:h-auto md:rounded-2xl md:border md:border-border/70 md:shadow-card", chatOpen ? "max-w-4xl" : "max-w-lg")}>
        {conversationList}
        {openConversation}
      </div>
      <Dialog open={showIosInstallGuide} onOpenChange={setShowIosInstallGuide}>
        <DialogContent className="w-[calc(100%-2rem)] max-w-sm rounded-lg border-border bg-background p-6 shadow-card">
          <DialogHeader className="text-left">
            <DialogTitle className="font-display text-xl text-foreground">Instalar o Olá Aura no iPhone</DialogTitle>
            <DialogDescription className="pt-1 font-body leading-relaxed">
              Faça isso no Safari para deixar o Olá Aura na sua tela inicial.
            </DialogDescription>
          </DialogHeader>
          <ol className="space-y-4 pt-2 font-body text-sm text-foreground">
            <li className="flex gap-3">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-secondary text-primary"><Share2 className="h-4 w-4" /></span>
              <span className="pt-1.5">Toque em <strong>Compartilhar</strong> na barra do Safari.</span>
            </li>
            <li className="flex gap-3">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-secondary text-primary"><SquarePlus className="h-4 w-4" /></span>
              <span className="pt-1.5">Escolha <strong>Adicionar à Tela de Início</strong> e confirme.</span>
            </li>
          </ol>
        </DialogContent>
      </Dialog>
      <Dialog open={showInstallInvite} onOpenChange={(open) => open ? setShowInstallInvite(true) : postponeInstall()}>
        <DialogContent className="w-[calc(100%-2rem)] max-w-sm rounded-lg border-border bg-background p-6 shadow-card">
          <DialogHeader className="text-left">
            <DialogTitle className="font-display text-2xl text-foreground">Deixe o Olá Aura mais perto</DialogTitle>
            <DialogDescription className="pt-1 font-body leading-relaxed">
              Adicione o Olá Aura à sua tela inicial. Depois, é só tocar no ícone para voltar às suas conversas com a AURA.
            </DialogDescription>
          </DialogHeader>
          <div className="mt-2 space-y-2">
            <Button type="button" className="h-11 w-full font-body" onClick={() => void beginInstall()}>
              <Download className="h-4 w-4" />
              {installApp.ios ? "Ver como adicionar" : "Instalar Olá Aura"}
            </Button>
            <Button type="button" variant="ghost" className="h-10 w-full font-body text-muted-foreground" onClick={postponeInstall}>
              Agora não
            </Button>
          </div>
        </DialogContent>
      </Dialog>
      <PushNotificationsDialog
        open={showPushDialog}
        onOpenChange={(open) => {
          setShowPushDialog(open);
          if (!open && localStorage.getItem("aura-push-enabled") !== "true") {
            localStorage.setItem(`aura-push-dismissed-until:${userId}`, String(Date.now() + 7 * 24 * 60 * 60 * 1000));
          }
        }}
        onInstallNeeded={() => {
          setShowPushDialog(false);
          setShowIosInstallGuide(true);
        }}
      />
    </main>
  );
}