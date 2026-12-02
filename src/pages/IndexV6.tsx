import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { ArrowRight, Check, Menu, X, MessageCircle, CalendarHeart, Heart, Volume2, VolumeX, RotateCcw, ShieldCheck, Play, Pause, ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { checkoutHref, trackLandingCta, useLandingEngagement, type CtaSource } from '@/lib/landing-analytics';
import { PLAN_LABELS, PLAN_MONTHLY_EQUIVALENT, annualPlanSavings, fmtBRL, type PlanId } from '@/lib/plan-pricing';
import { INITIAL_OFFER, offerForCheckout } from '@/lib/quiz/offer';
import { trackViewItem } from '@/lib/ga4';
import { trackMetaViewContent } from '@/lib/meta-pixel';
import { PRAYERS } from '@/lib/prayers';
import logo from '@/assets/logo-ola-aura-horizontal.png';
import heroImage from '@/assets/v6-hero.jpg.asset.json';
import silenceImage from '@/assets/v6-silencio.webp.asset.json';
import courageImage from '@/assets/v6-coragem.webp.asset.json';
import limitsImage from '@/assets/v6-limites.webp.asset.json';
import cyclesImage from '@/assets/v6-ciclos.webp.asset.json';
import confidenceImage from '@/assets/v6-confianca.webp.asset.json';
import pastImage from '@/assets/v6-passado.webp.asset.json';
import movement from '@/assets/movimento-ola-aura.jpg';
import tour from '@/assets/videos/tour_app_ola_aura.mp4.asset.json';
import '@fontsource/figtree/400.css';
import '@fontsource/figtree/500.css';
import '@fontsource/figtree/600.css';
import '@/styles/v6-theme.css';

const V = 'v6' as const;
const entry = offerForCheckout(INITIAL_OFFER.plan, INITIAL_OFFER.billing);
const situations = [
  { title: 'Você não precisa sofrer em silêncio.', text: 'Quando todo mundo acha que você está bem, mas você precisa de um lugar para falar de verdade.', image: silenceImage, tone: 'mint', label: 'Um lugar para se abrir' },
  { title: 'Dê o passo que o medo adia.', text: 'A conversa que você evita. A decisão que fica para depois. Entenda o que trava e encontre por onde começar.', image: courageImage, tone: 'blue', label: 'Coragem para escolher' },
  { title: 'Diga não. Sem se abandonar.', text: 'Chega de dizer sim para agradar e terminar sem tempo para você. Coloque limites sem transformar tudo em culpa.', image: limitsImage, tone: 'rose', label: 'Limites que respeitam você' },
  { title: 'Quebre o ciclo.', text: 'A mesma briga, a mesma reação, o mesmo arrependimento. Reconheça o padrão e explore outra resposta.', image: cyclesImage, tone: 'green', label: 'Uma resposta diferente' },
  { title: 'Volte a confiar em você.', text: 'Você pede opinião para todo mundo e fica ainda mais em dúvida. Reencontre a sua voz no meio de tantas outras.', image: confidenceImage, tone: 'lilac', label: 'Sua voz também importa' },
  { title: 'Faça as pazes com o passado.', text: 'Uma história que acabou ou uma escolha que ainda dói. Olhe para o que ficou e encontre espaço para seguir.', image: pastImage, tone: 'pink', label: 'Espaço para seguir em frente' },
];
const links = [{ href: '#mudancas', label: 'Para o seu momento' }, { href: '#app', label: 'Conheça o App' }, { href: '#planos', label: 'Planos' }];

function Cta({ source, label = `Começar por R$ ${entry.today}`, className = '' }: { source: CtaSource; label?: string; className?: string }) {
  return <Button asChild size="lg" className={`v6-cta ${className}`}><Link to={checkoutHref(source, V)} onClick={() => trackLandingCta(source, label, V)}>{label}<ArrowRight /></Link></Button>;
}

function Header() {
  const [open, setOpen] = useState(false);
  const [compact, setCompact] = useState(false);
  useEffect(() => {
    const update = () => setCompact(window.scrollY > 40);
    update(); window.addEventListener('scroll', update, { passive: true });
    return () => window.removeEventListener('scroll', update);
  }, []);
  return <header className={`sticky top-0 z-40 bg-background v6-header ${compact ? 'v6-header-compact' : ''}`}>
    <div className="v6-wrap flex items-center justify-between gap-3">
      <a href="#inicio" aria-label="Olá Aura — início"><img src={logo} alt="Olá Aura" className="v6-logo" /></a>
      <nav aria-label="Principal" className="hidden md:flex items-center gap-8 text-sm">{links.map(l => <a key={l.href} href={l.href}>{l.label}</a>)}</nav>
      <div className="flex items-center gap-3">
        <Link to="/meu-espaco" className="text-sm">Entrar</Link>
        <div className="hidden sm:block"><Cta source="header" label="Começar" /></div>
        <Button variant="ghost" size="icon" className="md:hidden" aria-label={open ? 'Fechar menu' : 'Abrir menu'} aria-expanded={open} aria-controls="v6-menu" onClick={() => setOpen(!open)}>{open ? <X /> : <Menu />}</Button>
      </div>
    </div>
    {open && <nav id="v6-menu" aria-label="Menu móvel" className="v6-wrap pb-5 flex flex-col gap-4 md:hidden">{links.map(l => <a key={l.href} href={l.href} onClick={() => setOpen(false)}>{l.label}</a>)}<Cta source="header" /></nav>}
  </header>;
}

function Changes() {
  const rail = useRef<HTMLDivElement>(null);
  return <section id="mudancas" className="v6-section v6-changes">
    <div className="v6-wrap"><div className="v6-section-heading"><div><p className="v6-kicker">É sobre a sua vida.</p><h2>O que pode mudar<br />na sua vida.</h2></div><p className="v6-lede">Se você se reconhece em uma dessas situações, a Aura foi feita para o seu momento.</p></div>
      <div className="v6-situation-rail" ref={rail}>{situations.map((s, i) => <article key={s.title} className={`v6-situation v6-tone-${s.tone} v6-reveal`}>
        <div className="v6-situation-photo"><img src={s.image.url} alt="" loading="lazy" /><span className="v6-situation-number">0{i + 1}</span></div>
        <div className="v6-situation-copy"><p className="v6-situation-label">{s.label}</p><h3>{s.title}</h3><p>{s.text}</p><Button asChild variant="ghost" size="icon" className="v6-situation-arrow" aria-label={`Conhecer a Aura: ${s.label}`}><a href="#app"><ArrowRight /></a></Button></div>
      </article>)}</div>
      <div className="v6-rail-controls"><p>Novas perspectivas. Possibilidades reais.</p><div className="flex gap-2"><Button variant="outline" size="icon" aria-label="Situação anterior" onClick={() => rail.current?.scrollBy({ left: -(rail.current.clientWidth * .9), behavior: 'smooth' })}><ChevronLeft /></Button><Button variant="outline" size="icon" aria-label="Próxima situação" onClick={() => rail.current?.scrollBy({ left: rail.current.clientWidth * .9, behavior: 'smooth' })}><ChevronRight /></Button></div></div>
    </div>
  </section>;
}

function AppFilm() {
  const video = useRef<HTMLVideoElement>(null);
  const [muted, setMuted] = useState(true);
  const [paused, setPaused] = useState(true);
  useEffect(() => {
    const v = video.current; if (!v) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const observer = new IntersectionObserver(([e]) => {
      if (e.isIntersecting && !reduced) void v.play().catch(() => setPaused(true));
      else v.pause();
    }, { threshold: .35 });
    observer.observe(v); return () => { observer.disconnect(); v.pause(); };
  }, []);
  const toggleSound = () => { const v = video.current; if (!v) return; v.muted = !v.muted; setMuted(v.muted); if (!v.muted) { v.currentTime = 0; void v.play().catch(() => setPaused(true)); } };
  return <section id="app" className="v6-section v6-film"><div className="v6-wrap">
    <div className="v6-section-heading"><div><p className="v6-kicker">Conheça a Olá Aura.</p><h2>Não é só falar.<br />É se enxergar diferente.</h2></div><p className="v6-lede">A AURA aprofunda, conecta o que você conta e ajuda a perceber o que pode estar passando despercebido.</p></div>
    <div className="v6-product-film v6-reveal"><video ref={video} src={tour.url} muted loop playsInline preload="metadata" onPlay={() => setPaused(false)} onPause={() => setPaused(true)} aria-label="Apresentação do aplicativo Olá Aura" /><div className="v6-film-controls">
      <Button variant="secondary" size="icon" aria-label="Ver do início" title="Ver do início" onClick={() => { const v = video.current; if (v) { v.currentTime = 0; void v.play().catch(() => setPaused(true)); } }}><RotateCcw /></Button>
      <Button variant="secondary" size="icon" aria-label={paused ? 'Reproduzir apresentação' : 'Pausar apresentação'} title={paused ? 'Reproduzir' : 'Pausar'} onClick={() => { const v = video.current; if (!v) return; if (v.paused) void v.play().catch(() => setPaused(true)); else v.pause(); }}>{paused ? <Play /> : <Pause />}</Button>
      <Button variant="secondary" aria-label={muted ? 'Ativar som' : 'Desativar som'} onClick={toggleSound}>{muted ? <VolumeX /> : <Volume2 />}{muted ? 'Ouvir a apresentação' : 'Som ativado'}</Button>
    </div></div>
    <div className="v6-delivery-grid">{[{ Icon: MessageCircle, title: 'Fale de verdade.', text: 'Converse por texto ou áudio quando precisar. Sem ter que fingir que está tudo bem.' }, { Icon: CalendarHeart, title: 'Vá além da superfície.', text: 'Encontros guiados de 45 minutos para olhar com profundidade para o que importa.' }, { Icon: Heart, title: 'Volte para você.', text: 'Orações e meditações na voz da AURA. Um momento de presença no meio do seu dia.' }].map(({ Icon, title, text }) => <div key={title}><Icon aria-hidden="true" /><h3>{title}</h3><p>{text}</p></div>)}</div>
    <div className="text-center mt-10"><Cta source="demo" label="Dê o primeiro passo por você" /></div>
  </div></section>;
}

function Pricing() {
  const [cycle, setCycle] = useState<'monthly' | 'yearly'>('monthly');
  const plans: { id: PlanId; sessions: number; rhythm: string }[] = [{ id: 'essencial', sessions: 2, rhythm: 'Um encontro a cada duas semanas' }, { id: 'direcao', sessions: 4, rhythm: 'Um encontro por semana' }, { id: 'transformacao', sessions: 8, rhythm: 'Dois encontros por semana' }];
  return <section id="planos" className="v6-section"><div className="v6-wrap">
    <div className="max-w-2xl mx-auto text-center"><p className="v6-kicker">Cuidado que cabe na sua vida.</p><h2>Escolha o seu ritmo.</h2><p className="v6-lede mt-5">Conversas, encontros guiados, orações e meditações. A diferença é a frequência dos encontros.</p></div>
    <div role="group" aria-label="Ciclo de assinatura" className="v6-cycle">{(['monthly', 'yearly'] as const).map(c => <Button key={c} variant={c === cycle ? 'default' : 'outline'} aria-pressed={c === cycle} className="rounded-full" onClick={() => setCycle(c)}>{c === 'monthly' ? 'Mensal' : 'Anual · mais economia'}</Button>)}</div>
    <div className="grid md:grid-cols-3 gap-5 mt-10">{plans.map(p => { const amount = PLAN_MONTHLY_EQUIVALENT[p.id][cycle]; const offer = offerForCheckout(p.id, cycle); return <article key={p.id} className={`v6-plan flex flex-col ${p.id === 'direcao' ? 'v6-plan-featured' : ''}`}>
      <p className="v6-plan-label">{p.id === 'direcao' ? 'Para acompanhar de perto' : p.id === 'essencial' ? 'Para começar' : 'Para aprofundar'}</p><h3 className="text-2xl">{PLAN_LABELS[p.id]}</h3>
      <p className="mt-6"><span className="text-4xl font-medium">{fmtBRL(amount)}</span><span className="text-muted-foreground"> /mês</span></p>
      <p className="text-sm text-muted-foreground mt-2 min-h-10">{cycle === 'yearly' ? `${fmtBRL(annualPlanSavings(p.id).total)} cobrado anualmente` : `Primeiros 7 dias por R$ ${offer.today}`}</p>
      <ul className="space-y-3 mt-6 mb-8 flex-1">{[`${p.sessions} encontros guiados por mês (45 min)`, p.rhythm, 'Conversas por texto e áudio, 24h', 'Orações e meditações guiadas', 'Memória e resumos do seu percurso'].map(f => <li key={f} className="flex gap-2 text-sm leading-relaxed"><Check className="w-4 h-4 text-primary shrink-0 mt-1" />{f}</li>)}</ul>
      <Button asChild variant={p.id === 'direcao' ? 'default' : 'outline'} className="rounded-full"><Link to={checkoutHref('pricing', V)} state={{ plan: p.id, billing: cycle }} onClick={() => trackLandingCta('pricing', `${PLAN_LABELS[p.id]} ${cycle}`, V)}>Escolher {PLAN_LABELS[p.id]}<ArrowRight /></Link></Button>
    </article>; })}</div>
    <p className="text-sm text-muted-foreground text-center mt-6">{cycle === 'monthly' ? 'Após os primeiros 7 dias, a assinatura continua no valor mensal do plano escolhido.' : 'O plano anual é pago integralmente na contratação, sem semana inicial.'}</p>
  </div></section>;
}

function Questions() {
  const questions = [
    ['O que é a AURA?', 'A AURA é uma inteligência artificial de acompanhamento emocional. Você conversa por texto ou áudio, aprofunda temas em encontros guiados e acompanha seu percurso no aplicativo Olá Aura.'],
    ['Como funcionam os encontros guiados?', 'São 45 minutos para aprofundar um tema importante. A AURA faz perguntas, conecta o que você conta e ajuda a construir uma nova perspectiva. No final, o resumo fica disponível no aplicativo.'],
    ['A AURA substitui atendimento psicológico?', 'Não. A AURA não realiza diagnóstico nem substitui atendimento psicológico profissional. É uma experiência de acompanhamento emocional, reflexão e direção. Em uma emergência, procure ajuda especializada.'],
    ['Posso cancelar quando quiser?', 'Você pode gerenciar e cancelar a assinatura pelo menu da sua conta no aplicativo. O cancelamento interrompe as próximas renovações; o acesso continua até o fim do período já pago.'],
    ['Posso conversar por áudio?', 'Sim. Você pode enviar mensagens de áudio e receber respostas na voz da AURA. Também pode ler as mensagens de voz sem precisar ouvi-las.'],
  ];
  return <section id="duvidas" className="v6-section"><div className="v6-wrap max-w-3xl"><p className="v6-kicker text-center">Antes de começar.</p><h2 className="text-center mb-10">Vamos tirar suas dúvidas.</h2><Accordion type="single" collapsible>{questions.map(([q, a], i) => <AccordionItem key={q} value={`v6-${i}`} className="border-border"><AccordionTrigger className="text-left text-lg py-6 hover:no-underline">{q}</AccordionTrigger><AccordionContent className="text-base text-muted-foreground leading-relaxed pb-6">{a}</AccordionContent></AccordionItem>)}</Accordion></div></section>;
}

export default function IndexV6() {
  useLandingEngagement(V);
  const [sticky, setSticky] = useState(false);
  useEffect(() => {
    trackViewItem({ item_id: 'landing_v6', item_name: 'Landing V6' });
    trackMetaViewContent({ content_name: 'Landing V6', content_category: 'homepage_v6' });
    const hero = document.getElementById('inicio');
    if (!hero) return;
    const observer = new IntersectionObserver(([e]) => setSticky(!e.isIntersecting));
    observer.observe(hero);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    const elements = document.querySelectorAll('.theme-v6 .v6-reveal');
    const observer = new IntersectionObserver(entries => entries.forEach(e => { if (e.isIntersecting) { e.target.classList.add('v6-visible'); observer.unobserve(e.target); } }), { threshold: .12 });
    elements.forEach(e => observer.observe(e));
    return () => observer.disconnect();
  }, []);
  const artworks = ['prayer-strength', 'prayer-night'].map(id => PRAYERS.find(p => p.id === id)).filter(p => p !== undefined);
  return <>
    <Helmet><title>Olá Aura — Entenda o que sente</title><meta name="description" content="Conversas por texto ou áudio, encontros guiados e orações na voz da AURA. Conheça seu espaço de acompanhamento emocional." /><meta name="robots" content="noindex, nofollow" /><meta property="og:title" content="Olá Aura — Entenda o que sente" /><meta property="og:description" content="Presença, clareza e direção. Conheça o aplicativo Olá Aura." /><meta property="og:type" content="website" /><meta name="twitter:card" content="summary" /></Helmet>
    <div className="theme-v6 min-h-screen antialiased pb-20 md:pb-0">
      <Header />
      <main>
        <section id="inicio" className="v6-hero">
          <img src={heroImage.url} alt="Mulher em um momento de confiança e tranquilidade" className="v6-hero-image" fetchPriority="high" />
          <div className="v6-wrap v6-hero-content"><p className="v6-kicker">Olá Aura · Seu espaço de cuidado</p><h1>Entenda o que sente.<br /><span>Mude sua vida.</span></h1>
            <p className="v6-hero-lede">Você não precisa ter todas as respostas.<br />Mas merece um espaço para encontrá-las.</p>
            <div className="v6-hero-actions"><Cta source="hero" label="Dê o primeiro passo" /><Button asChild variant="ghost" className="v6-watch"><a href="#app"><Play className="h-4 w-4" />Conheça o App</a></Button></div>
            <p className="v6-hero-terms">7 dias por R$ {entry.today} · depois R$ {entry.renewal}/mês<br />Cancele quando quiser.</p>
          </div>
        </section>
        <div className="v6-intro-strip"><div className="v6-wrap"><p>Um novo olhar começa em você.</p><a href="#mudancas" aria-label="Ver o que pode mudar na sua vida"><ArrowRight /></a></div></div>
        <Changes />
        <AppFilm />
        <section id="encontros" className="v6-section v6-perspective"><div className="v6-wrap"><p className="v6-kicker">Profundidade, não respostas prontas.</p><h2>O que aconteceu é só o começo.<br /><span>O que isso significa para você?</span></h2><div className="v6-perspective-bottom"><p className="v6-lede">Nos encontros, a AURA ajuda a conectar sua história, reconhecer padrões e explorar caminhos. O que fez sentido fica no seu percurso, para você revisitar.</p><a href="#planos" className="inline-flex items-center gap-2 font-medium">Encontre seu ritmo<ArrowRight className="h-4 w-4" /></a></div></div></section>
        <section id="oracoes" className="v6-section"><div className="v6-wrap"><div className="max-w-2xl mb-10"><p className="v6-kicker">Na voz da AURA.</p><h2>Para começar o dia.<br />Ou encontrar descanso.</h2><p className="v6-lede mt-5">Orações e meditações guiadas, com palavras que acompanham o áudio na tela.</p></div><div className="grid md:grid-cols-2 gap-5">{artworks.map(p => <div key={p.id} className="v6-artwork"><img src={p.image} alt={p.imageAlt} loading="lazy" /><div className="v6-artwork-copy"><p className="text-sm mb-2">{p.moment}</p><h3 className="text-3xl">{p.title}</h3></div></div>)}</div><div className="mt-8 text-center"><Cta source="demo" label="Conhecer a Olá Aura" /></div></div></section>
        <section className="v6-section v6-movement"><div className="v6-wrap grid md:grid-cols-2 gap-10 items-center"><img src={movement} alt="Pessoas reunidas pelo Movimento Olá Aura" loading="lazy" className="w-full aspect-[4/3] object-cover rounded-lg" /><div><p className="v6-kicker">Movimento Olá Aura.</p><h2>Cuidar de si.<br />Fazer parte de algo maior.</h2><p className="v6-lede mt-5">Uma comunidade que acredita que apoio, compreensão e direção precisam chegar a mais gente.</p><Button asChild variant="outline" className="rounded-full mt-6"><Link to="/movimento">Conhecer o Movimento<ArrowRight /></Link></Button></div></div></section>
        <Pricing />
        <Questions />
        <section className="v6-section v6-final text-center"><div className="v6-wrap max-w-3xl"><p className="v6-kicker">Você também merece esse espaço.</p><h2>Dê o primeiro passo por você.</h2><div className="mt-8"><Cta source="final" label="Começar por mim" /></div><p className="text-sm text-muted-foreground mt-4">Comece com 7 dias no Essencial por R$ {entry.today}.</p></div></section>
      </main>
      <footer className="v6-footer"><div className="v6-wrap"><div className="flex flex-col md:flex-row gap-8 justify-between items-start"><img src={logo} alt="Olá Aura" className="w-36" /><nav aria-label="Rodapé" className="flex flex-wrap gap-x-6 gap-y-3 text-sm text-muted-foreground"><Link to="/privacidade">Privacidade</Link><Link to="/termos">Termos</Link><Link to="/cancelar">Cancelar assinatura</Link><a href="mailto:suporte@olaaura.com.br">Fale conosco</a></nav></div><div className="mt-10 pt-6 flex flex-col md:flex-row justify-between gap-4 text-xs text-muted-foreground"><p>© {new Date().getFullYear()} Olá Aura.</p><p className="flex items-start gap-2 max-w-xl"><ShieldCheck className="w-4 h-4 shrink-0" />A AURA é uma inteligência artificial de acompanhamento emocional e não substitui atendimento psicológico profissional.</p></div></div></footer>
      {sticky && <div className="v6-sticky fixed bottom-0 inset-x-0 z-40 bg-background border-t border-border px-5 pt-3 md:hidden"><Cta source="sticky" className="w-full" /></div>}
    </div>
  </>;
}