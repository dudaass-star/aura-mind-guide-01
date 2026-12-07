import { useEffect, useRef, useState, type ElementType } from "react";
import { useSearchParams } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { ArrowLeft, ArrowRight, BookOpen, CalendarDays, CheckCheck, ChevronLeft, ChevronRight, Compass, Bell, Quote, Mail, Trophy, Headphones, HeartHandshake, Home, MessageCircle, Mic, Moon, MoreVertical, Play, Plus, Send, Sparkles, Sun, UserRound, X } from "lucide-react";
import aura from "@/assets/aura-fundo-lavanda.png.asset.json";
import prayer from "@/assets/prayer-night-painting.webp.asset.json";
import meditation from "@/assets/meditation-breath.jpg";
import meditationRest from "@/assets/meditation-rest.jpg";
import meditationClarity from "@/assets/meditation-clarity.jpg";
import prayerMorning from "@/assets/prayer-morning-presence-painting.webp.asset.json";
import prayerDirection from "@/assets/prayer-direction-painting.webp.asset.json";
import movement from "@/assets/movimento-grupo-abraco-logo-real.jpg";
import "@fontsource/figtree/400.css";
import "@fontsource/figtree/500.css";
import "@fontsource/figtree/600.css";

type Area = "inicio" | "conversar" | "sessoes" | "insights" | "hoje" | "oracoes" | "meditacoes" | "jornadas" | "sobre" | "movimento";
const areas: { id: Area; label: string; detail: string; icon: ElementType }[] = [
  { id: "hoje", label: "Hoje", detail: "O que te acompanha agora", icon: Sun },
  { id: "oracoes", label: "Orações", detail: "Um momento com Deus, na voz da AURA", icon: Moon },
  { id: "meditacoes", label: "Meditações", detail: "Pausas guiadas para respirar e voltar a si", icon: Headphones },
  { id: "jornadas", label: "Jornadas", detail: "Conteúdos para você", icon: BookOpen },
  { id: "movimento", label: "Movimento", detail: "Algo maior", icon: HeartHandshake },
  { id: "sobre", label: "Sobre você", detail: "Sua história reunida", icon: UserRound },
];
const navigation = [
  { id: "inicio", label: "Início", icon: Home },
  { id: "conversar", label: "Conversar", icon: MessageCircle },
  { id: "sessoes", label: "Sessões", icon: CalendarDays },
  { id: "insights", label: "Percurso", icon: Sparkles },
  { id: "explorar", label: "Explorar", icon: Compass },
] as const;
const initialMessages = [
  { mine: true, text: "Hoje consegui falar sobre aquela ideia no trabalho. Ainda fiquei nervosa, mas falei.", time: "17:24" },
  { mine: false, text: "Você foi mesmo com o nervosismo. O que te ajudou a não deixar a ideia só na sua cabeça?", time: "17:24" },
  { mine: true, text: "Pensei que não precisava estar perfeita. Podia só começar.", time: "17:25" },
  { mine: false, text: "Isso muda o lugar de onde você parte: de provar que está pronta para se permitir participar. Como foi ouvir sua própria ideia em voz alta?", time: "17:25" },
];
const practiceTracks = {
  oracoes: [
    { title: "Para começar o dia com Deus por perto", image: prayerMorning.url, detail: "Manhã · 2 min", category: "Manhã" },
    { title: "Quando não sei qual caminho seguir", image: prayerDirection.url, detail: "Direção · 2 min", category: "Direção" },
    { title: "Para entregar a Deus o que ficou sem resolver hoje", image: prayer.url, detail: "Noite · 2 min", category: "Noite" },
  ],
  meditacoes: [
    { title: "Respirar e voltar", image: meditation, detail: "Respiração · 5 min", category: "Acalmar a mente" },
    { title: "Um descanso possível", image: meditationRest, detail: "Sono · 8 min", category: "Quero descansar" },
    { title: "Presença no agora", image: meditationClarity, detail: "Foco · 6 min", category: "Encontrar foco" },
  ],
};
const titles: Record<Area, string> = { inicio: "Seu espaço", conversar: "AURA", sessoes: "Sessões", insights: "Seu Percurso", hoje: "Hoje", oracoes: "Orações", meditacoes: "Meditações", jornadas: "Jornadas", sobre: "Sobre você", movimento: "Movimento" };

/** Amostra visual com conteúdo fictício: nenhuma operação do App é chamada aqui. */
export default function AppVisualPreview() {
  const [params, setParams] = useSearchParams();
  const requested = params.get("tab") as Area;
  const area: Area = Object.prototype.hasOwnProperty.call(titles, requested) ? requested : "inicio";
  const sessionPreview = params.get("sessao") === "1";
  const [explore, setExplore] = useState(false);
  const [menu, setMenu] = useState(false);
  const [notice, setNotice] = useState("");
  const [draft, setDraft] = useState("");
  const [messages, setMessages] = useState(initialMessages);
  const [monthOffset, setMonthOffset] = useState(0);
  const [chosenDay, setChosenDay] = useState(9);
  const [schedule, setSchedule] = useState(false);
  const [time, setTime] = useState("19:00");
  const [category, setCategory] = useState("Todas");
  const [reading, setReading] = useState("");
  const [voiceReading, setVoiceReading] = useState(false);
  const contentRef = useRef<HTMLDivElement>(null);
  const month = new Date(Date.UTC(2026, 11 + monthOffset, 1));
  const monthLabel = new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric", timeZone: "UTC" }).format(month);
  const days = new Date(Date.UTC(month.getUTCFullYear(), month.getUTCMonth() + 1, 0)).getUTCDate();
  function open(next: Area) {
    setParams(previous => { const nextParams = new URLSearchParams(previous); nextParams.set("tab", next); return nextParams; });
    setExplore(false); setMenu(false); setNotice(""); setReading(""); setCategory("Todas");
  }
  useEffect(() => { if (contentRef.current) contentRef.current.scrollTop = 0; }, [area]);
  useEffect(() => {
    if (!explore && !schedule && !(area === "insights" && reading)) return;
    const previous = document.activeElement as HTMLElement | null;
    const dialog = document.querySelector<HTMLElement>(".app-preview .ap-sheet");
    if (!dialog) return;
    const controls = Array.from(dialog.querySelectorAll<HTMLElement>("button, input, [tabindex='0']"));
    controls[0]?.focus();
    function containFocus(event: KeyboardEvent) {
      if (event.key !== "Tab" || !controls.length) return;
      const first = controls[0];
      const last = controls[controls.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    }
    dialog.addEventListener("keydown", containFocus);
    return () => { dialog.removeEventListener("keydown", containFocus); previous?.focus(); };
  }, [explore, schedule, area, reading]);
  useEffect(() => {
    function close(event: KeyboardEvent) { if (event.key === "Escape") { setExplore(false); setMenu(false); setSchedule(false); setReading(""); } }
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, []);
  function sample(action: string) { setNotice(`${action} é apenas uma demonstração nesta prévia. Nada será alterado na sua conta.`); }
  const iconButton = (Icon: ElementType, label: string, action: () => void) => <button type="button" className="ap-icon-button" aria-label={label} onClick={action}><Icon size={20} strokeWidth={1.7} /></button>;
  const row = (id: Area, label: string, detail: string, Icon: ElementType) => <button type="button" className="ap-row" key={id} onClick={() => open(id)} aria-label={`Abrir ${label}`}><span className="ap-area-icon"><Icon size={19} strokeWidth={1.6} /></span><span><strong>{label}</strong><small>{detail}</small></span><ChevronRight size={17} /></button>;
  const sectionTitle = (Icon: ElementType, eyebrow: string, title: string) => <div className="ap-section-title"><Icon size={17} /><div><p className="ap-kicker">{eyebrow}</p><h2>{title}</h2></div></div>;
  const openChapter = (monthName: string) => setReading(`${monthName}: Marina foi reconhecendo quando deixava suas ideias em segundo plano. Nos encontros, começou a experimentar participar sem esperar a certeza. Esta história é fictícia e serve apenas à avaliação do visual.`);
  const calendar = <div className="ap-calendar"><div className="ap-month">{iconButton(ChevronLeft, "Mês anterior do calendário", () => setMonthOffset(monthOffset - 1))}<h2>{monthLabel}</h2>{iconButton(ChevronRight, "Próximo mês do calendário", () => setMonthOffset(monthOffset + 1))}</div><div className="ap-calendar-grid">{["D", "S", "T", "Q", "Q", "S", "S"].map((day, index) => <small key={`week-${index}`}>{day}</small>)}{Array.from({ length: month.getUTCDay() }, (_, index) => <span key={`blank-${index}`} />)}{Array.from({ length: days }, (_, index) => <button type="button" key={index} className={chosenDay === index + 1 ? "ap-selected-day" : ""} aria-label={`Selecionar dia ${index + 1}`} aria-pressed={chosenDay === index + 1} onClick={() => setChosenDay(index + 1)}>{index + 1}</button>)}</div></div>;
  const practices = <div className="ap-practices">{[{ id: "oracoes" as Area, label: "Orações", detail: "Um momento com Deus.", tag: "Voz da AURA", action: "Ouvir", image: prayer.url, Icon: Moon }, { id: "meditacoes" as Area, label: "Meditações", detail: "Pausas guiadas para você.", tag: "3 a 10 min", action: "Respirar", image: meditation, Icon: Headphones }].map(({ id, label, detail, tag, action, image, Icon }) => <button type="button" key={id} className="ap-practice" onClick={() => open(id)} aria-label={`Abrir ${label}`}><img src={image} alt={label === "Orações" ? "Pintura de paisagem noturna" : "Mulher respirando com calma"} /><span className="ap-practice-veil" /><span className="ap-tag">{tag}</span><span className="ap-practice-copy"><Icon size={22} /><strong>{label}</strong><small>{detail}</small><span>{action}<ArrowRight size={14} /></span></span></button>)}</div>;

  const entryHeader = <header className={`ap-header ${area === "inicio" ? "ap-home-header" : ""}`}>
        {area !== "inicio" && iconButton(ArrowLeft, "Voltar ao início", () => open("inicio"))}
        <div><p className={area === "inicio" ? "ap-home-greeting" : undefined}>{area === "inicio" ? "Olá, Marina" : area === "insights" ? "Sua evolução" : area === "sessoes" ? "Seus encontros" : "Seu espaço"}</p><h1>{titles[area]}</h1></div>
        <div className="ap-account">{iconButton(MoreVertical, "Abrir menu da conta", () => setMenu(!menu))}{menu && <div className="ap-account-menu"><strong>Marina · exemplo fictício</strong><button onClick={() => sample("A alteração de plano")}>Meu plano</button><button onClick={() => sample("A ajuda e suporte")}>Ajuda e suporte</button><button onClick={() => sample("O gerenciamento da assinatura")}>Pausar ou cancelar</button><small>Sem acesso a uma conta real.</small></div>}</div>
      </header>;

  return <div className="app-preview">
    <Helmet><title>Prévia visual do App · Olá Aura</title><meta name="robots" content="noindex,nofollow" /></Helmet>
    <div className="ap-preview-notice"><span className="ap-preview-dot" />Prévia visual · exemplos fictícios<span className="ap-preview-desktop"> · App oficial preservado</span></div>
    <div className={`ap-shell ${area === "conversar" ? `ap-shell-chat ${sessionPreview ? "ap-session-preview" : ""}` : ""}`}>
      {area === "conversar" ? <header className="ap-chat-header">{iconButton(ArrowLeft, "Voltar para conversas", () => open("inicio"))}<span className="ap-avatar-wrap"><img src={aura.url} alt="AURA" /><i /></span><div><h1>AURA</h1><p>{sessionPreview ? "Sessão ilustrativa" : "Conversa ilustrativa"}</p></div><button type="button" className="ap-mode-toggle" aria-pressed={sessionPreview} onClick={() => setParams(previous => { const next = new URLSearchParams(previous); if (sessionPreview) next.delete("sessao"); else next.set("sessao", "1"); return next; })}>{sessionPreview ? "Ver conversa" : "Ver sessão"}</button></header> : area !== "inicio" ? entryHeader : null}
      <div className={`ap-content ${area === "conversar" ? "ap-chat-canvas" : ""}`} ref={contentRef}>
        {area === "inicio" && entryHeader}
        {notice && <div className="ap-inline-notice" role="status"><span>{notice}</span>{iconButton(X, "Fechar aviso", () => setNotice(""))}</div>}
        {area === "inicio" && <div className="ap-home">
          <button type="button" className="ap-conversation-card" onClick={() => open("conversar")} aria-label="Abrir conversa com a AURA">
            <span className="ap-avatar-wrap"><img src={aura.url} alt="AURA" /><i aria-label="AURA disponível" /></span>
            <span className="ap-conversation-copy"><span className="ap-conversation-title"><strong>Converse com a AURA</strong><small>17:26</small></span><span className="ap-conversation-preview"><span>Como foi ouvir sua própria ideia em voz alta?</span><ChevronRight size={16} /></span></span>
          </button>
          <button type="button" className="ap-feature ap-home-today" onClick={() => open("hoje")} aria-label="Abrir Hoje"><span className="ap-area-icon"><Sun size={20} strokeWidth={1.6} /></span><span><small>Seu momento</small><strong>Hoje com a AURA</strong><p>O que te acompanha agora</p></span><ChevronRight size={16} /></button>
          <section><h2>Um momento para você</h2>{practices}</section>
          <section><h2>Para se aprofundar</h2><button type="button" className="ap-feature ap-home-journeys" onClick={() => open("jornadas")} aria-label="Abrir Jornadas"><span className="ap-area-icon"><BookOpen size={21} /></span><span><strong>Jornadas</strong><p>8 trilhas com 8 episódios: ansiedade, autoconfiança, relacionamentos e mais.</p></span><ChevronRight size={17} /></button></section>
          <section><h2>Faça parte de algo maior</h2><article className="ap-movement"><img src={movement} alt="Pessoas abraçadas no Movimento Olá Aura" /><div><p className="ap-kicker"><HeartHandshake size={16} />Movimento Olá Aura</p><h3>Lembrou de alguém que está passando por um momento difícil?</h3><p>Faça parte do Movimento e leve esse apoio para quem você ama. Ninguém deveria enfrentar tudo sozinho.</p><button type="button" className="ap-primary" onClick={() => open("movimento")}>Fazer parte do Movimento<ArrowRight size={17} /></button></div></article></section>
        </div>}
        {area === "conversar" && <>{sessionPreview && <div className="ap-session-status"><div><strong>Sessão com a AURA</strong><span>12:00 / 45:00 · exemplo</span></div><p>Presença <span>· Sentido · Movimento</span></p><div className="ap-session-progress" aria-hidden="true"><i /></div></div>}<div className="ap-day-label">Hoje · conversa fictícia</div><div className="ap-message-list">{messages.map((message, index) => <article key={index} className={`ap-bubble ${message.mine ? "ap-mine" : ""}`}><p>{message.text}</p><span>{message.time}{message.mine && <CheckCheck size={14} />}</span></article>)}<article className="ap-bubble ap-voice"><div className="ap-voice-line"><button type="button" className="ap-voice-play" aria-label="Testar player ilustrativo" onClick={() => sample("O player de voz")}><Play size={16} fill="currentColor" /></button><div className="ap-wave" aria-hidden="true">{[9, 16, 12, 7, 14, 20, 12, 6, 15, 10, 18, 8, 13, 20, 11, 6, 14, 9, 17, 8, 12, 6].map((height, i) => <i key={i} style={{ height }} />)}</div><span className="ap-voice-avatar"><img src={aura.url} alt="AURA na mensagem de voz" /><Mic size={12} /></span></div><div className="ap-voice-meta"><span>0:18</span><button type="button" aria-label={voiceReading ? "Ocultar texto" : "Ler mensagem"} aria-expanded={voiceReading} onClick={() => setVoiceReading(!voiceReading)}><BookOpen size={13} /></button><span className="ap-voice-receipt">17:26</span></div>{voiceReading && <p className="ap-voice-text">Você não precisou deixar de sentir nervosismo para participar. Hoje, encontrou uma forma de começar.</p>}</article></div><p className="ap-chat-disclaimer">Aqui você testa o visual. Não há conversa com a AURA real.</p></>}
        {area === "sessoes" && <div className="ap-stack">
          <div className="ap-month ap-agenda-month">{iconButton(ChevronLeft, "Mês anterior", () => setMonthOffset(monthOffset - 1))}<div><p className="ap-kicker">Sua agenda</p><h2>{monthLabel}</h2></div>{iconButton(ChevronRight, "Próximo mês", () => setMonthOffset(monthOffset + 1))}</div>
          <section><div className="ap-section-actions"><h2>Sessões marcadas</h2><button type="button" className="ap-small-action" onClick={() => setSchedule(true)}><Plus size={15} />Agendar</button></div><article className="ap-panel ap-next-session"><p className="ap-kicker">Próxima sessão</p><h3>Quarta-feira, 9 de dezembro</h3><p>19h · 45 minutos com a AURA</p><div className="ap-session-actions"><button type="button" className="ap-small-action" onClick={() => setSchedule(true)}>Reagendar</button><button type="button" onClick={() => sample("O cancelamento do encontro")}>Cancelar</button></div><button type="button" className="ap-secondary" onClick={() => sample("A preparação do encontro")}>Preparar meu encontro<ArrowRight size={16} /></button></article></section>
          <div className="ap-quota"><p>1 de 2 sessões em dezembro<span>1 disponível</span></p><div><i /></div></div>
          <div className="ap-reminders"><Bell size={20} /><div><strong>Lembretes 24h e 5 min antes</strong><p>Ativados neste aparelho · exemplo</p></div></div>
          <section><h2>Encontros anteriores</h2><div className="ap-list">{row("insights", "2 de dezembro", "Encontro concluído · 45 min", CheckCheck)}{row("insights", "18 de novembro", "Encontro concluído · 45 min", CheckCheck)}</div></section>
        </div>}
        {area === "insights" && <div className="ap-stack ap-percurso">
          <article className="ap-percurso-hero"><p className="ap-kicker">Seu Percurso</p><h2>Marina, o caminho que você vem construindo.</h2><p>O que você trouxe, o que guardou e o que começou a mudar — reunido com cuidado, nas suas palavras.</p><div className="ap-stats"><span><strong>6</strong>encontros</span><span><strong>2</strong>capítulos</span><span><strong>3</strong>viradas</span></div></article>
          <button type="button" className="ap-sealed" onClick={() => openChapter("Novembro")}><BookOpen size={23} /><span><small>Capítulo selado</small><strong>Seu capítulo de novembro está pronto.</strong><span>Abrir o capítulo <ArrowRight size={14} /></span></span></button>
          <section>{sectionTitle(Sparkles, "Quem você está se tornando", "Olha o caminho que você fez")}<article className="ap-evolution"><div><small>Em novembro, você trazia</small><p>“Eu esperava ter certeza antes de falar.”</p></div><div><small>Em dezembro, você chegou aqui</small><h3>Posso participar sem estar perfeita.</h3></div><p className="ap-evolution-note">Isso não aconteceu sozinho. Foi você, encontro após encontro.</p></article></section>
          <section>{sectionTitle(BookOpen, "Escolhido por você", "O que você levou dos encontros")}<article className="ap-relic"><Quote size={22} /><h3>Começar não exige certeza. Exige presença.</h3><p>Encontro de 2 de dezembro</p></article></section>
          <section>{sectionTitle(Mail, "Novembro", "Uma carta da AURA para você")}<article className="ap-letter"><p>Marina, nas nossas conversas você foi reconhecendo que suas ideias não precisavam esperar a aprovação de todos para encontrar espaço.</p><p>Você começou a participar de outro jeito: sem exigir certeza de si antes de começar.</p><span>— AURA</span></article></section>
          <section>{sectionTitle(Sparkles, "Agora", "Onde sua atenção tem estado")}<article className="ap-panel"><p>Pelo que você vem me trazendo, é aqui que sua atenção tem morado.</p><div className="ap-theme-pills"><span>Autoconfiança</span><span>Trabalho</span></div><button type="button" className="ap-text-action" onClick={() => open("conversar")}>Conversar sobre isso<ArrowRight size={14} /></button></article></section>
          <section>{sectionTitle(Quote, "Nas suas palavras", "O que vem mudando em você")}<article className="ap-panel ap-shift"><div><small>Antes</small><p>Eu ficava esperando a ideia perfeita.</p></div><div><small>Agora</small><p>Posso levar uma ideia e conversar sobre ela.</p></div></article></section>
          <section>{sectionTitle(MessageCircle, "Nossa conversa", "Do nosso último encontro")}<article className="ap-panel"><p>Você percebeu como a busca pela resposta perfeita vinha adiando sua participação. Hoje encontrou uma forma de começar.</p><p className="ap-kicker">2 de dezembro</p><button type="button" className="ap-secondary" onClick={() => open("conversar")}>Retomar com a AURA<ArrowRight size={16} /></button></article></section>
          <section>{sectionTitle(Trophy, "Reconhecer", "Viradas que você já viveu")}<div className="ap-turns">{["Levou sua ideia para a reunião", "Escolheu falar sem ensaiar tudo", "Reconheceu seu próprio espaço"].map((label, index) => <article key={label}><Trophy size={18} /><div><small>{2 + index} dez</small><p>{label}</p></div></article>)}</div></section>
          <section>{sectionTitle(BookOpen, "Seu livro", "A história que vocês vêm escrevendo")}<article className="ap-panel"><p className="ap-kicker">Esta semana · 1 a 7 de dezembro</p><h3>Participar também é uma escolha</h3><p>Uma semana em que suas ideias começaram a sair do ensaio e encontrar espaço nas conversas.</p></article><p className="ap-shelf-label">Capítulos · toque para abrir</p><div className="ap-books" role="tablist" aria-label="Capítulos do Percurso">{["Novembro", "Outubro"].map((label, index) => <button type="button" role="tab" aria-selected={reading.startsWith(label)} key={label} onClick={() => openChapter(label)}><small>Cap. {2 - index}</small><strong>{label}</strong><span>{index === 0 ? "Encontrando seu lugar" : "Um espaço para suas ideias"}</span><small>2026</small></button>)}</div></section>
          <p className="ap-footnote">Todo o percurso de Marina nesta prévia é fictício.</p>
        </div>}
        {area === "hoje" && <div className="ap-stack"><div><p className="ap-intro">Boa tarde, Marina</p><p>Um momento para olhar para o seu dia.</p></div><article className="ap-panel ap-today"><Sun size={30} strokeWidth={1.5} /><p className="ap-kicker">O que ficou do encontro</p><h2>Participar sem esperar estar perfeita.</h2><p>Se isso ainda te acompanha, você pode continuar essa conversa com a AURA.</p><button type="button" className="ap-primary" onClick={() => open("conversar")}>Retomar com a AURA<ArrowRight size={16} /></button></article></div>}
        {(area === "oracoes" || area === "meditacoes") && <div className={`ap-stack ap-library ap-library-${area}`}><div><p className="ap-kicker">Um momento para você</p><h2>{area === "oracoes" ? "Um momento com Deus" : "Respire. O resto pode esperar."}</h2><p>{area === "oracoes" ? "Orações na voz da AURA para acompanhar seu dia." : "Encontre uma pausa que combine com o seu momento."}</p></div><article className="ap-practice-feature"><img src={area === "oracoes" ? prayerMorning.url : meditationRest} alt={area === "oracoes" ? "Pintura da oração da manhã" : "Capa da meditação para descanso"} /><div><p className="ap-kicker">{area === "oracoes" ? "Para esta manhã" : "Sua pausa"}</p><h2>{area === "oracoes" ? "Para começar o dia com Deus por perto" : "Um descanso possível"}</h2><button type="button" className="ap-small-action" onClick={() => sample("A reprodução de áudio")}><Play size={14} />Ouvir {area === "oracoes" ? "oração" : "meditação"}</button></div></article><div className="ap-filters">{(area === "meditacoes" ? ["Todas", "Quero descansar", "Acalmar a mente", "Encontrar foco"] : ["Todas", "Manhã", "Direção", "Noite"]).map(item => <button type="button" key={item} aria-pressed={category === item} onClick={() => setCategory(item)}>{item}</button>)}</div><section><h2>{area === "oracoes" ? "Suas orações" : "Sua biblioteca"}</h2><div className={area === "oracoes" ? "ap-prayer-grid" : "ap-meditation-list"}>{practiceTracks[area].filter(track => category === "Todas" || track.category === category).map(track => <button type="button" className="ap-track" key={track.title} onClick={() => sample("A reprodução de áudio")} aria-label={`Ouvir ${track.title}`}><span className="ap-track-image"><img src={track.image} alt={`Capa de ${track.title}`} /><Play size={16} fill="currentColor" /></span><span className="ap-track-copy"><strong>{track.title}</strong><small>{track.detail} · exemplo</small></span></button>)}</div></section></div>}
        {area === "jornadas" && <div className="ap-stack"><p className="ap-intro">Conteúdos para acompanhar você.</p><div className="ap-filters">{["Todas", "Ansiedade", "Autoconfiança", "Relações", "Trabalho", "Mudanças", "Emoções"].map(item => <button type="button" key={item} aria-pressed={category === item} onClick={() => setCategory(item)}>{item}</button>)}</div><article className="ap-panel ap-lilac"><BookOpen size={28} /><p className="ap-kicker">{category === "Todas" ? "Autoconfiança" : category} · jornada ilustrativa</p><h2>O próximo passo pode ser seu</h2><p>Um capítulo por vez, no seu ritmo.</p></article><div className="ap-list">{["Reconhecer seu lugar", "O que você espera de si", "Entre certeza e escolha"].map((label, index) => <button type="button" className="ap-row" key={label} onClick={() => setReading(label)}><span className="ap-area-icon"><BookOpen size={18} /></span><span><strong>{label}</strong><small>Episódio {index + 1} · {index === 0 ? "Concluído" : "Próximo episódio"}</small></span><ChevronRight size={17} /></button>)}</div>{reading && <article className="ap-panel"><h3>{reading}</h3><p>Esta é uma amostra de leitura para avaliar fonte, contraste e acabamento. O conteúdo da sua conta não é carregado nesta prévia.</p></article>}</div>}
        {area === "sobre" && <div className="ap-stack"><p className="ap-intro">Marina, sua história reunida.</p><article className="ap-panel"><UserRound size={28} /><h2>O que importa para você</h2><p>Criar espaço para suas ideias, estar presente nas relações e construir escolhas próprias.</p></article><article className="ap-panel ap-lilac"><h2>Seu momento</h2><p>Explorando novas formas de participar no trabalho, sem exigir perfeição de si.</p></article><p className="ap-footnote">Retrato fictício. Nenhum dado pessoal foi consultado.</p></div>}
        {area === "movimento" && <div className="ap-stack"><article className="ap-movement"><img src={movement} alt="Grupo abraçado do Movimento Olá Aura" /><div><p className="ap-kicker">Movimento Olá Aura</p><h2>Faça parte de algo maior</h2><p>Leve esse apoio para quem você ama. Ninguém deveria enfrentar tudo sozinho.</p><button type="button" className="ap-primary" onClick={() => sample("A participação no Movimento")}>Fazer parte do Movimento<HeartHandshake size={18} /></button></div></article></div>}
      </div>
      {area === "conversar" && <form className="ap-composer" onSubmit={event => { event.preventDefault(); if (!draft.trim()) return; setMessages(previous => [...previous, { mine: true, text: draft.trim(), time: "Agora" }]); setDraft(""); setNotice("Mensagem exibida só nesta prévia. Não foi enviada à AURA e desaparecerá ao recarregar."); requestAnimationFrame(() => { if (contentRef.current) contentRef.current.scrollTop = contentRef.current.scrollHeight; }); }}><input aria-label="Mensagem de teste" placeholder={sessionPreview ? "Sua fala neste encontro…" : "Escreva uma mensagem de teste…"} value={draft} onChange={event => setDraft(event.target.value)} />{draft.trim() ? <button type="submit" className="ap-send" aria-label="Testar envio local"><Send size={20} /></button> : iconButton(Mic, "Testar microfone", () => sample("A gravação de voz"))}</form>}
      <nav className="ap-bottom-nav" aria-label="Navegação da prévia">{navigation.map(({ id, label, icon: Icon }) => <button key={id} type="button" aria-current={id === area || id === "explorar" && !navigation.some(item => item.id === area) ? "page" : undefined} onClick={() => id === "explorar" ? setExplore(true) : open(id)}><span><Icon size={21} strokeWidth={1.7} /></span>{label}</button>)}</nav>
    </div>
    {explore && <div className="ap-overlay" onClick={() => setExplore(false)}><section className="ap-sheet ap-explore-sheet" role="dialog" aria-modal="true" aria-label="Explorar" onClick={event => event.stopPropagation()}><div className="ap-sheet-heading"><h2>Explorar</h2>{iconButton(X, "Fechar Explorar", () => setExplore(false))}</div>{practices}<p className="ap-kicker">Outras áreas</p><div className="ap-explore-grid">{areas.filter(item => !["oracoes", "meditacoes"].includes(item.id)).map(({ id, label, detail, icon: Icon }) => <button type="button" key={id} onClick={() => open(id)}><Icon size={22} /><strong>{label}</strong><small>{detail}</small></button>)}</div></section></div>}
    {area === "insights" && reading && <div className="ap-overlay" onClick={() => setReading("")}><section className="ap-sheet ap-chapter-reading" role="dialog" aria-modal="true" aria-label="Capítulo do Percurso" onClick={event => event.stopPropagation()}><div className="ap-sheet-heading"><h2>{reading.split(":")[0]} de 2026</h2>{iconButton(X, "Fechar capítulo", () => setReading(""))}</div><p className="ap-kicker">Seu livro · capítulo fictício</p><h3>Encontrando seu lugar</h3><p>{reading.split(": ")[1]}</p><button type="button" className="ap-secondary" onClick={() => open("conversar")}>Continuar a partir daqui<ArrowRight size={16} /></button></section></div>}
    {schedule && <div className="ap-overlay" onClick={() => setSchedule(false)}><section className="ap-sheet" role="dialog" aria-modal="true" aria-label="Agendamento ilustrativo" onClick={event => event.stopPropagation()}><div className="ap-sheet-heading"><h2>Agendar sessão</h2>{iconButton(X, "Fechar agendamento", () => setSchedule(false))}</div><p>Este teste não cria um encontro real.</p>{calendar}<p>Dia {chosenDay} de {monthLabel}.</p><label className="ap-time-label" htmlFor="preview-time">Horário</label><input id="preview-time" type="time" value={time} onChange={event => setTime(event.target.value)} /><button type="button" className="ap-primary" onClick={() => { setSchedule(false); setNotice(`Exemplo: dia ${chosenDay} de ${monthLabel}, às ${time}. Nenhuma sessão foi criada.`); }}>Visualizar confirmação<ArrowRight size={17} /></button></section></div>}
  </div>;
}
