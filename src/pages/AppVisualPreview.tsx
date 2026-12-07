import { useEffect, useRef, useState, type ElementType } from "react";
import { useSearchParams } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { ArrowLeft, ArrowRight, BookOpen, CalendarDays, CheckCheck, ChevronLeft, ChevronRight, Compass, Headphones, HeartHandshake, Home, MessageCircle, Mic, Moon, MoreVertical, Play, Plus, Send, Sparkles, Sun, UserRound, X } from "lucide-react";
import aura from "@/assets/aura-fundo-lavanda.png.asset.json";
import prayer from "@/assets/prayer-night-painting.webp.asset.json";
import meditation from "@/assets/meditation-breath.jpg";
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
const titles: Record<Area, string> = { inicio: "Seu espaço", conversar: "AURA", sessoes: "Sessões", insights: "Seu Percurso", hoje: "Hoje", oracoes: "Orações", meditacoes: "Meditações", jornadas: "Jornadas", sobre: "Sobre você", movimento: "Movimento" };

/** Amostra visual com conteúdo fictício: nenhuma operação do App é chamada aqui. */
export default function AppVisualPreview() {
  const [params, setParams] = useSearchParams();
  const requested = params.get("tab") as Area;
  const area: Area = Object.prototype.hasOwnProperty.call(titles, requested) ? requested : "inicio";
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
    if (!explore && !schedule) return;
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
  }, [explore, schedule]);
  useEffect(() => {
    function close(event: KeyboardEvent) { if (event.key === "Escape") { setExplore(false); setMenu(false); setSchedule(false); } }
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, []);
  function sample(action: string) { setNotice(`${action} é apenas uma demonstração nesta prévia. Nada será alterado na sua conta.`); }
  const iconButton = (Icon: ElementType, label: string, action: () => void) => <button type="button" className="ap-icon-button" aria-label={label} onClick={action}><Icon size={20} strokeWidth={1.7} /></button>;
  const row = (id: Area, label: string, detail: string, Icon: ElementType) => <button type="button" className="ap-row" key={id} onClick={() => open(id)} aria-label={`Abrir ${label}`}><span className="ap-area-icon"><Icon size={19} strokeWidth={1.6} /></span><span><strong>{label}</strong><small>{detail}</small></span><ChevronRight size={17} /></button>;
  const practices = <div className="ap-practices">{[{ id: "oracoes" as Area, label: "Orações", detail: "Um momento com Deus.", tag: "Voz da AURA", action: "Ouvir", image: prayer.url, Icon: Moon }, { id: "meditacoes" as Area, label: "Meditações", detail: "Pausas guiadas para você.", tag: "3 a 10 min", action: "Respirar", image: meditation, Icon: Headphones }].map(({ id, label, detail, tag, action, image, Icon }) => <button type="button" key={id} className="ap-practice" onClick={() => open(id)} aria-label={`Abrir ${label}`}><img src={image} alt={label === "Orações" ? "Pintura de paisagem noturna" : "Mulher respirando com calma"} /><span className="ap-practice-veil" /><span className="ap-tag">{tag}</span><span className="ap-practice-copy"><Icon size={22} /><strong>{label}</strong><small>{detail}</small><span>{action}<ArrowRight size={14} /></span></span></button>)}</div>;

  return <div className="app-preview">
    <Helmet><title>Prévia visual do App · Olá Aura</title><meta name="robots" content="noindex,nofollow" /></Helmet>
    <div className="ap-preview-notice"><span className="ap-preview-dot" />Prévia visual · exemplos fictícios<span className="ap-preview-desktop"> · App oficial preservado</span></div>
    <div className={`ap-shell ${area === "conversar" ? "ap-shell-chat" : ""}`}>
      {area === "conversar" ? <header className="ap-chat-header">{iconButton(ArrowLeft, "Voltar para conversas", () => open("inicio"))}<span className="ap-avatar-wrap"><img src={aura.url} alt="AURA" /><i /></span><div><h1>AURA</h1><p>Conversa ilustrativa</p></div></header> : <header className="ap-header">
        {area !== "inicio" && iconButton(ArrowLeft, "Voltar ao início", () => open("inicio"))}
        <div><p>{area === "inicio" ? "Seu espaço" : area === "insights" ? "Sua evolução" : area === "sessoes" ? "Seus encontros" : "Seu espaço"}</p><h1>{area === "inicio" ? "Olá, Marina." : titles[area]}</h1></div>
        <div className="ap-account">{iconButton(MoreVertical, "Abrir menu da conta", () => setMenu(!menu))}{menu && <div className="ap-account-menu"><strong>Marina · exemplo fictício</strong><button onClick={() => sample("A alteração de plano")}>Meu plano</button><button onClick={() => sample("A ajuda e suporte")}>Ajuda e suporte</button><button onClick={() => sample("O gerenciamento da assinatura")}>Pausar ou cancelar</button><small>Sem acesso a uma conta real.</small></div>}</div>
      </header>}
      <div className={`ap-content ${area === "conversar" ? "ap-chat-canvas" : ""}`} ref={contentRef}>
        {notice && <div className="ap-inline-notice" role="status"><span>{notice}</span>{iconButton(X, "Fechar aviso", () => setNotice(""))}</div>}
        {area === "inicio" && <div className="ap-home">
          <button type="button" className="ap-conversation-card" onClick={() => open("conversar")} aria-label="Abrir conversa com a AURA">
            <span className="ap-conversation-presence"><span className="ap-avatar-wrap"><img src={aura.url} alt="AURA" /><i /></span><span><small>AURA · por aqui</small><strong>Continuar com a AURA</strong></span></span>
            <span className="ap-conversation-subtitle">Como foi ouvir sua própria ideia em voz alta?</span>
            <span className="ap-conversation-cta">Vamos conversar<ArrowRight size={18} strokeWidth={1.6} /></span>
          </button>
          <section><h2>Seu acompanhamento</h2><div className="ap-list">{row("hoje", "Hoje", "O que te acompanha agora", Sun)}{row("sessoes", "Sessões", "Seus encontros com a AURA", CalendarDays)}{row("insights", "Seu Percurso", "Rever o que fez sentido", Sparkles)}{row("sobre", "Sobre você", "Sua história reunida", UserRound)}</div></section>
          <section><h2>Um momento para você</h2>{practices}</section>
          <section><h2>Para se aprofundar</h2><button type="button" className="ap-feature ap-lilac" onClick={() => open("jornadas")} aria-label="Abrir Jornadas"><span className="ap-area-icon"><BookOpen size={21} /></span><span><strong>Jornadas</strong><p>8 trilhas com 8 episódios: ansiedade, autoconfiança, relacionamentos e mais.</p></span><ChevronRight size={17} /></button></section>
          <section><h2>Faça parte de algo maior</h2><article className="ap-movement"><img src={movement} alt="Pessoas abraçadas no Movimento Olá Aura" /><div><p className="ap-kicker"><HeartHandshake size={16} />Movimento Olá Aura</p><h3>Lembrou de alguém que está passando por um momento difícil?</h3><p>Faça parte do Movimento e leve esse apoio para quem você ama. Ninguém deveria enfrentar tudo sozinho.</p><button type="button" className="ap-primary" onClick={() => open("movimento")}>Fazer parte do Movimento<ArrowRight size={17} /></button></div></article></section>
        </div>}
        {area === "conversar" && <><div className="ap-day-label">Hoje · conversa fictícia</div><div className="ap-message-list">{messages.map((message, index) => <article key={index} className={`ap-bubble ${message.mine ? "ap-mine" : ""}`}><p>{message.text}</p><span>{message.time}{message.mine && <CheckCheck size={14} />}</span></article>)}<article className="ap-bubble ap-voice"><div className="ap-voice-line"><button type="button" className="ap-voice-play" aria-label="Testar player ilustrativo" onClick={() => sample("O player de voz")}><Play size={18} fill="currentColor" /></button><div className="ap-wave" aria-hidden="true">{[9, 16, 24, 13, 20, 30, 18, 10, 23, 16, 27, 12, 19, 31, 17, 10, 22, 15, 26, 12, 18, 9].map((height, i) => <i key={i} style={{ height }} />)}</div></div><div className="ap-voice-meta"><span>0:18 · voz ilustrativa</span><button type="button" aria-expanded={voiceReading} onClick={() => setVoiceReading(!voiceReading)}>{voiceReading ? "Ocultar texto" : "Ler mensagem"}<BookOpen size={14} /></button></div>{voiceReading && <p className="ap-voice-text">Você não precisou deixar de sentir nervosismo para participar. Hoje, encontrou uma forma de começar.</p>}</article></div><p className="ap-chat-disclaimer">Aqui você testa o visual. Não há conversa com a AURA real.</p></>}
        {area === "sessoes" && <div className="ap-stack">
          <div className="ap-calendar"><div className="ap-month">{iconButton(ChevronLeft, "Mês anterior", () => setMonthOffset(monthOffset - 1))}<div><p className="ap-kicker">Sua agenda</p><h2>{monthLabel}</h2></div>{iconButton(ChevronRight, "Próximo mês", () => setMonthOffset(monthOffset + 1))}</div><div className="ap-calendar-grid">{["D", "S", "T", "Q", "Q", "S", "S"].map((day, index) => <small key={`week-${index}`}>{day}</small>)}{Array.from({ length: month.getUTCDay() }, (_, index) => <span key={`blank-${index}`} />)}{Array.from({ length: days }, (_, index) => <button type="button" key={index} className={chosenDay === index + 1 ? "ap-selected-day" : ""} aria-label={`Selecionar dia ${index + 1}`} aria-pressed={chosenDay === index + 1} onClick={() => setChosenDay(index + 1)}>{index + 1}{monthOffset === 0 && [2, 9, 23].includes(index + 1) && <i />}</button>)}</div></div>
          <button type="button" className="ap-primary" onClick={() => setSchedule(true)}><Plus size={18} />Agendar sessão</button>
          <div><h2>Próximo encontro</h2><article className="ap-panel"><span className="ap-chip"><CalendarDays size={14} />Agendado · exemplo</span><h3>Quarta-feira, 9 de dezembro</h3><p>19h · 45 minutos com a AURA</p><p className="ap-preparation">Um espaço para continuar de onde você parou.</p><button type="button" className="ap-secondary" onClick={() => sample("A preparação do encontro")}>Preparar meu encontro<ArrowRight size={16} /></button></article></div>
          <section><h2>Encontros anteriores</h2><div className="ap-list">{row("insights", "2 de dezembro", "Encontro concluído · 45 min", CheckCheck)}{row("insights", "18 de novembro", "Encontro concluído · 45 min", CheckCheck)}</div></section>
        </div>}
        {area === "insights" && <div className="ap-stack ap-percurso">
          <div><p className="ap-intro">Marina, o caminho que você vem construindo.</p><p>Suas conversas, escolhas e encontros. Um lugar para voltar ao que fez sentido.</p></div>
          <div className="ap-stats"><span><strong>6</strong>encontros</span><span><strong>2</strong>capítulos</span><span><strong>3</strong>viradas</span></div>
          <section><h2>O que começou a mudar</h2><article className="ap-evolution"><div><small>Em novembro, você trazia</small><p>Eu esperava ter certeza antes de falar.</p></div><div><small>No seu último encontro</small><h3>Posso participar sem estar perfeita.</h3></div></article></section>
          <section><h2>O que você escolheu guardar</h2><article className="ap-memory-note"><p className="ap-kicker">Do encontro de 2 de dezembro</p><h3>Começar não exige certeza. Exige presença.</h3><p>Uma reflexão sobre ocupar seu lugar.</p></article></section>
          <section><h2>Seu último encontro</h2><article className="ap-panel"><p className="ap-kicker">2 de dezembro de 2026 · 45 min</p><h3>Participar também é uma escolha</h3><p>Você percebeu como a busca pela resposta perfeita vinha adiando sua participação.</p><button type="button" className="ap-secondary" onClick={() => open("conversar")}>Retomar com a AURA<ArrowRight size={16} /></button></article></section>
          <section><h2>Seus capítulos</h2><p>Um mês de cada vez, a história ganha continuidade.</p><button type="button" className="ap-chapter-row" aria-expanded={!!reading} onClick={() => setReading(reading ? "" : "Em novembro, Marina começou a distinguir cuidado de aprovação. Nos encontros, foi experimentando participar sem esperar a certeza. Este texto é fictício e serve apenas à avaliação do visual.")}><span className="ap-chapter-number">02</span><span><small>Novembro de 2026 · capítulo concluído</small><strong>Encontrando seu lugar</strong></span><ChevronRight size={18} /></button>{reading && <article className="ap-chapter-reading"><p className="ap-kicker">Novembro · Encontrando seu lugar</p><p>{reading}</p></article>}<button type="button" className="ap-chapter-row" onClick={() => setReading("Em outubro, Marina começou a reconhecer quando deixava suas ideias em segundo plano. Este capítulo é uma amostra fictícia, sem dados de clientes.")}><span className="ap-chapter-number">01</span><span><small>Outubro de 2026 · capítulo concluído</small><strong>Um espaço para suas ideias</strong></span><ChevronRight size={18} /></button></section>
          <p className="ap-footnote">Todo o percurso de Marina nesta prévia é fictício.</p>
        </div>}
        {area === "hoje" && <div className="ap-stack"><div><p className="ap-intro">Boa tarde, Marina</p><p>Um momento para olhar para o seu dia.</p></div><article className="ap-panel ap-today"><Sun size={30} strokeWidth={1.5} /><p className="ap-kicker">O que ficou do encontro</p><h2>Participar sem esperar estar perfeita.</h2><p>Se isso ainda te acompanha, você pode continuar essa conversa com a AURA.</p><button type="button" className="ap-primary" onClick={() => open("conversar")}>Retomar com a AURA<ArrowRight size={16} /></button></article><section><h2>Um momento para você</h2>{practices}</section></div>}
        {(area === "oracoes" || area === "meditacoes") && <div className="ap-stack"><article className="ap-practice-feature"><img src={area === "oracoes" ? prayer.url : meditation} alt={area === "oracoes" ? "Paisagem noturna pintada" : "Mulher respirando"} /><div><p className="ap-kicker">{area === "oracoes" ? "Voz da AURA" : "Sua pausa"}</p><h2>{area === "oracoes" ? "Um momento com Deus" : "Uma pausa para voltar a si"}</h2><p>{area === "oracoes" ? "Uma oração para acompanhar seu dia." : "Escolha pelo que você precisa agora."}</p></div></article><div className="ap-filters">{(area === "meditacoes" ? ["Todas", "Quero descansar", "Acalmar a mente", "Encontrar foco"] : ["Todas", "Manhã", "Dia", "Noite"]).map(item => <button type="button" key={item} aria-pressed={category === item} onClick={() => setCategory(item)}>{item}</button>)}</div><section><h2>{area === "oracoes" ? "Suas orações" : "Sua biblioteca"}</h2><div className="ap-list">{(area === "oracoes" ? ["Para começar o dia", "Presença no caminho", "Descansar em Deus"] : category === "Quero descansar" ? ["Um descanso possível"] : category === "Acalmar a mente" ? ["Respirar e voltar"] : category === "Encontrar foco" ? ["Presença no agora"] : ["Respirar e voltar", "Um descanso possível", "Presença no agora"]).map(label => <button type="button" className="ap-row" key={label} onClick={() => sample("A reprodução de áudio")}><span className="ap-area-icon"><Headphones size={20} /></span><span><strong>{label}</strong><small>Faixa ilustrativa · sem reprodução nesta prévia</small></span><ChevronRight size={17} /></button>)}</div></section></div>}
        {area === "jornadas" && <div className="ap-stack"><p className="ap-intro">Conteúdos para acompanhar você.</p><div className="ap-filters">{["Todas", "Ansiedade", "Autoconfiança", "Relações", "Trabalho", "Mudanças", "Emoções"].map(item => <button type="button" key={item} aria-pressed={category === item} onClick={() => setCategory(item)}>{item}</button>)}</div><article className="ap-panel ap-lilac"><BookOpen size={28} /><p className="ap-kicker">{category === "Todas" ? "Autoconfiança" : category} · jornada ilustrativa</p><h2>O próximo passo pode ser seu</h2><p>Um capítulo por vez, no seu ritmo.</p></article><div className="ap-list">{["Reconhecer seu lugar", "O que você espera de si", "Entre certeza e escolha"].map((label, index) => <button type="button" className="ap-row" key={label} onClick={() => setReading(label)}><span className="ap-area-icon"><BookOpen size={18} /></span><span><strong>{label}</strong><small>Episódio {index + 1} · {index === 0 ? "Concluído" : "Próximo episódio"}</small></span><ChevronRight size={17} /></button>)}</div>{reading && <article className="ap-panel"><h3>{reading}</h3><p>Esta é uma amostra de leitura para avaliar fonte, contraste e acabamento. O conteúdo da sua conta não é carregado nesta prévia.</p></article>}</div>}
        {area === "sobre" && <div className="ap-stack"><p className="ap-intro">Marina, sua história reunida.</p><article className="ap-panel"><UserRound size={28} /><h2>O que importa para você</h2><p>Criar espaço para suas ideias, estar presente nas relações e construir escolhas próprias.</p></article><article className="ap-panel ap-lilac"><h2>Seu momento</h2><p>Explorando novas formas de participar no trabalho, sem exigir perfeição de si.</p></article><p className="ap-footnote">Retrato fictício. Nenhum dado pessoal foi consultado.</p></div>}
        {area === "movimento" && <div className="ap-stack"><article className="ap-movement"><img src={movement} alt="Grupo abraçado do Movimento Olá Aura" /><div><p className="ap-kicker">Movimento Olá Aura</p><h2>Faça parte de algo maior</h2><p>Leve esse apoio para quem você ama. Ninguém deveria enfrentar tudo sozinho.</p><button type="button" className="ap-primary" onClick={() => sample("A participação no Movimento")}>Fazer parte do Movimento<HeartHandshake size={18} /></button></div></article></div>}
      </div>
      {area === "conversar" && <form className="ap-composer" onSubmit={event => { event.preventDefault(); if (!draft.trim()) return; setMessages(previous => [...previous, { mine: true, text: draft.trim(), time: "Agora" }]); setDraft(""); setNotice("Mensagem exibida só nesta prévia. Não foi enviada à AURA e desaparecerá ao recarregar."); requestAnimationFrame(() => { if (contentRef.current) contentRef.current.scrollTop = contentRef.current.scrollHeight; }); }}><input aria-label="Mensagem de teste" placeholder="Escreva uma mensagem de teste…" value={draft} onChange={event => setDraft(event.target.value)} />{draft.trim() ? <button type="submit" className="ap-send" aria-label="Testar envio local"><Send size={20} /></button> : iconButton(Mic, "Testar microfone", () => sample("A gravação de voz"))}</form>}
      <nav className="ap-bottom-nav" aria-label="Navegação da prévia">{navigation.map(({ id, label, icon: Icon }) => <button key={id} type="button" aria-current={id === area || id === "explorar" && !navigation.some(item => item.id === area) ? "page" : undefined} onClick={() => id === "explorar" ? setExplore(true) : open(id)}><span><Icon size={21} strokeWidth={1.7} /></span>{label}</button>)}</nav>
    </div>
    {explore && <div className="ap-overlay" onClick={() => setExplore(false)}><section className="ap-sheet" role="dialog" aria-modal="true" aria-label="Explorar" onClick={event => event.stopPropagation()}><div className="ap-sheet-heading"><h2>Explorar</h2>{iconButton(X, "Fechar Explorar", () => setExplore(false))}</div>{practices}<p className="ap-kicker">Outras áreas</p><div className="ap-explore-grid">{areas.filter(item => !["oracoes", "meditacoes"].includes(item.id)).map(({ id, label, detail, icon: Icon }) => <button type="button" key={id} onClick={() => open(id)}><Icon size={22} /><strong>{label}</strong><small>{detail}</small></button>)}</div></section></div>}
    {schedule && <div className="ap-overlay" onClick={() => setSchedule(false)}><section className="ap-sheet" role="dialog" aria-modal="true" aria-label="Agendamento ilustrativo" onClick={event => event.stopPropagation()}><div className="ap-sheet-heading"><h2>Agendar sessão</h2>{iconButton(X, "Fechar agendamento", () => setSchedule(false))}</div><p>Dia {chosenDay} de {monthLabel}. Este teste não cria um encontro real.</p><label className="ap-time-label" htmlFor="preview-time">Horário</label><input id="preview-time" type="time" value={time} onChange={event => setTime(event.target.value)} /><button type="button" className="ap-primary" onClick={() => { setSchedule(false); setNotice(`Exemplo: dia ${chosenDay} de ${monthLabel}, às ${time}. Nenhuma sessão foi criada.`); }}>Visualizar confirmação<ArrowRight size={17} /></button></section></div>}
  </div>;
}
