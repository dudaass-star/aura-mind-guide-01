import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { ArrowDown, ArrowRight, Check, Menu, X, MessageCircle, CalendarHeart, Heart, Volume2, VolumeX, RotateCcw, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { checkoutHref, trackLandingCta, useLandingEngagement, type CtaSource } from '@/lib/landing-analytics';
import { PLAN_LABELS, PLAN_MONTHLY_EQUIVALENT, annualPlanSavings, fmtBRL, type PlanId } from '@/lib/plan-pricing';
import { INITIAL_OFFER, offerForCheckout } from '@/lib/quiz/offer';
import { trackViewItem } from '@/lib/ga4';
import { trackMetaViewContent } from '@/lib/meta-pixel';
import { PRAYERS } from '@/lib/prayers';
import SessionSummarySlides from '@/components/v5/SessionSummarySlides';
import logo from '@/assets/logo-ola-aura-horizontal.png';
import portrait from '@/assets/aura-luz-natural.webp.asset.json';
import movement from '@/assets/movimento-ola-aura.jpg';
import tour from '@/assets/videos/tour_app_ola_aura.mp4.asset.json';
import '@fontsource/figtree/400.css';
import '@fontsource/figtree/500.css';
import '@fontsource/figtree/600.css';
import '@/styles/v6-theme.css';

const V = 'v6' as const;
const entry = offerForCheckout(INITIAL_OFFER.plan, INITIAL_OFFER.billing);
const examples = [
  { label: 'Minha cabeça não desliga', user: 'Quando deito, começo a pensar em tudo que tenho para resolver amanhã.', reply: 'Quando tudo aparece ao mesmo tempo, até descansar parece algo que você precisa resolver. O que, nessa lista de amanhã, realmente precisa de você — e o que você está tentando antecipar?' },
  { label: 'Quero aprender a dizer não', user: 'Digo sim para todo mundo. Depois fico irritada comigo por não ter tempo para mim.', reply: 'Você percebe o que acontece depois do sim. Vamos olhar para o instante antes dele: o que você teme que aconteça se disser não?' },
  { label: 'Não sei qual caminho seguir', user: 'Tenho uma decisão para tomar, mas cada pessoa me diz uma coisa e eu fico mais confusa.', reply: 'As opiniões podem ajudar, mas nenhuma dessas pessoas vai viver essa escolha no seu lugar. Se você deixasse essas vozes de lado por um instante, o que seria importante preservar nessa decisão?' },
];
const links = [{ href: '#conversa', label: 'A conversa' }, { href: '#encontros', label: 'Encontros' }, { href: '#oracoes', label: 'Orações' }, { href: '#planos', label: 'Planos' }];

function Cta({ source, label = `Começar por R$ ${entry.today}`, className = '' }: { source: CtaSource; label?: string; className?: string }) {
  return <Button asChild size="lg" className={`v6-cta ${className}`}><Link to={checkoutHref(source, V)} onClick={() => trackLandingCta(source, label, V)}>{label}<ArrowRight /></Link></Button>;
}

function Header() {
  const [open, setOpen] = useState(false);
  return <header className="sticky top-0 z-40 bg-background border-b border-border/50">
    <div className="v6-wrap flex h-20 items-center justify-between gap-3">
      <a href="#inicio" aria-label="Olá Aura — início"><img src={logo} alt="Olá Aura" className="w-36 h-auto" /></a>
      <nav aria-label="Principal" className="hidden md:flex items-center gap-6 text-sm text-muted-foreground">{links.map(l => <a key={l.href} href={l.href} className="hover:text-foreground">{l.label}</a>)}</nav>
      <div className="flex items-center gap-2 sm:gap-4">
        <Link to="/meu-espaco" className="text-sm text-foreground">Entrar</Link>
        <div className="hidden sm:block"><Cta source="header" label="Começar" /></div>
        <Button variant="ghost" size="icon" className="md:hidden" aria-label={open ? 'Fechar menu' : 'Abrir menu'} aria-expanded={open} aria-controls="v6-menu" onClick={() => setOpen(!open)}>{open ? <X /> : <Menu />}</Button>
      </div>
    </div>
    {open && <nav id="v6-menu" aria-label="Menu móvel" className="v6-wrap pb-5 flex flex-col gap-4 md:hidden">{links.map(l => <a key={l.href} href={l.href} onClick={() => setOpen(false)}>{l.label}</a>)}<Cta source="header" /></nav>}
  </header>;
}

function Conversation() {
  const [index, setIndex] = useState(0);
  const example = examples[index];
  return <section id="conversa" className="v6-conversation-band v6-section">
    <div className="v6-wrap">
      <div className="text-center max-w-2xl mx-auto"><p className="v6-kicker">Uma conversa pode abrir outra perspectiva.</p><h2>Não fica só no desabafo.</h2><p className="v6-lede mt-4">A AURA escuta, faz perguntas e ajuda você a enxergar o que pode estar passando despercebido.</p></div>
      <div role="group" aria-label="Escolha um exemplo de conversa" className="flex flex-wrap justify-center gap-2 mt-8">{examples.map((e, i) => <Button key={e.label} variant={i === index ? 'default' : 'outline'} className="rounded-full h-auto min-h-10 whitespace-normal text-sm px-4 py-2" aria-pressed={i === index} onClick={() => setIndex(i)}>{e.label}</Button>)}</div>
      <div className="max-w-2xl mx-auto mt-10">
        <div className="flex items-center gap-3 mb-7"><img src={portrait.url} alt="AURA" className="v6-portrait" /><div><p className="font-semibold">AURA</p><p className="text-sm text-muted-foreground">Presença, clareza e direção.</p></div></div>
        <div key={index} className="v6-response min-h-[270px] sm:min-h-[230px]" aria-live="polite">
          <p className="v6-user-bubble ml-auto max-w-[85%] px-5 py-4 text-base leading-relaxed">{example.user}</p>
          <p className="mt-6 max-w-[92%] text-lg sm:text-xl leading-relaxed">{example.reply}</p>
        </div>
        <p className="text-xs text-muted-foreground mt-5">Diálogo ilustrativo. Cada conversa segue a sua história.</p>
      </div>
    </div>
  </section>;
}

function AppFilm() {
  const video = useRef<HTMLVideoElement>(null);
  const [muted, setMuted] = useState(true);
  const [paused, setPaused] = useState(false);
  const toggleSound = () => { const v = video.current; if (!v) return; v.muted = !v.muted; setMuted(v.muted); if (!v.muted) { v.currentTime = 0; void v.play().catch(() => setPaused(true)); setPaused(false); } };
  return <section id="app" className="v6-film v6-section"><div className="v6-wrap grid md:grid-cols-2 gap-12 items-center">
    <div><p className="v6-kicker">No seu celular. Na sua vida.</p><h2>Um espaço que lembra de você.</h2><p className="v6-lede mt-6">Você não precisa recontar tudo a cada conversa. A AURA conecta o que você compartilha e acompanha o seu percurso.</p>
      <ul className="mt-8 space-y-6">{[{ Icon: MessageCircle, title: 'Converse quando precisar', text: 'Por texto ou áudio, 24 horas por dia.' }, { Icon: CalendarHeart, title: 'Aprofunde nos encontros', text: 'Um tema, 45 minutos e uma nova perspectiva.' }, { Icon: Heart, title: 'Encontre um momento para você', text: 'Orações e meditações na voz da AURA.' }].map(({ Icon, title, text }) => <li key={title} className="flex gap-4"><Icon className="h-5 w-5 text-primary shrink-0 mt-1" /><div><h3 className="text-lg">{title}</h3><p className="text-muted-foreground mt-1">{text}</p></div></li>)}</ul>
      <div className="mt-9"><Cta source="demo" /></div>
    </div>
    <div className="mx-auto w-full v6-video"><video ref={video} src={tour.url} autoPlay muted loop playsInline preload="metadata" aria-label="Tour do aplicativo Olá Aura" /><div className="flex items-center justify-between gap-2 pt-4">
      <Button variant="outline" size="icon" aria-label="Ver do início" title="Ver do início" onClick={() => { if (video.current) { video.current.currentTime = 0; void video.current.play().catch(() => setPaused(true)); setPaused(false); } }}><RotateCcw /></Button>
      <Button variant="outline" onClick={() => { const v = video.current; if (!v) return; if (v.paused) { void v.play().catch(() => setPaused(true)); setPaused(false); } else { v.pause(); setPaused(true); } }}>{paused ? 'Continuar' : 'Pausar'}</Button>
      <Button variant="outline" aria-label={muted ? 'Ativar som' : 'Desativar som'} onClick={toggleSound}>{muted ? <VolumeX /> : <Volume2 />}{muted ? 'Ouvir' : 'Som'}</Button>
    </div></div>
  </div></section>;
}

function Pricing() {
  const [cycle, setCycle] = useState<'monthly' | 'yearly'>('monthly');
  const plans: { id: PlanId; sessions: number; rhythm: string }[] = [{ id: 'essencial', sessions: 2, rhythm: 'Um encontro a cada duas semanas' }, { id: 'direcao', sessions: 4, rhythm: 'Um encontro por semana' }, { id: 'transformacao', sessions: 8, rhythm: 'Dois encontros por semana' }];
  return <section id="planos" className="v6-section bg-secondary"><div className="v6-wrap">
    <div className="max-w-2xl mx-auto text-center"><p className="v6-kicker">Cuidado que cabe na sua vida.</p><h2>Escolha o seu ritmo.</h2><p className="v6-lede mt-5">Conversas, encontros guiados, orações e meditações. A diferença é a frequência dos encontros.</p></div>
    <div role="group" aria-label="Ciclo de assinatura" className="flex justify-center gap-2 mt-8">{(['monthly', 'yearly'] as const).map(c => <Button key={c} variant={c === cycle ? 'default' : 'outline'} aria-pressed={c === cycle} className="rounded-full" onClick={() => setCycle(c)}>{c === 'monthly' ? 'Mensal' : 'Anual · mais economia'}</Button>)}</div>
    <div className="grid md:grid-cols-3 gap-5 mt-10">{plans.map(p => { const amount = PLAN_MONTHLY_EQUIVALENT[p.id][cycle]; const offer = offerForCheckout(p.id, cycle); return <article key={p.id} className={`bg-card rounded-lg border p-6 md:p-7 flex flex-col ${p.id === 'direcao' ? 'border-primary' : 'border-border'}`}>
      <p className="text-sm text-primary mb-3">{p.id === 'direcao' ? 'Para acompanhar de perto' : p.id === 'essencial' ? 'Para começar' : 'Para aprofundar'}</p><h3 className="text-2xl">{PLAN_LABELS[p.id]}</h3>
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
  const artworks = ['prayer-strength', 'prayer-night'].map(id => PRAYERS.find(p => p.id === id)).filter(p => p !== undefined);
  return <>
    <Helmet><title>Olá Aura — Entenda o que sente</title><meta name="description" content="Conversas por texto ou áudio, encontros guiados e orações na voz da AURA. Conheça seu espaço de acompanhamento emocional." /><meta name="robots" content="noindex, nofollow" /><meta property="og:title" content="Olá Aura — Entenda o que sente" /><meta property="og:description" content="Presença, clareza e direção. Conheça o aplicativo Olá Aura." /><meta property="og:type" content="website" /><meta name="twitter:card" content="summary" /></Helmet>
    <div className="theme-v6 min-h-screen antialiased pb-20 md:pb-0">
      <Header />
      <main>
        <section id="inicio" className="pt-12 pb-12 md:pt-16 md:pb-14 text-center"><div className="v6-wrap">
          <p className="v6-kicker">Seu espaço de cuidado e descoberta.</p><h1>Olá Aura.</h1>
          <p className="text-2xl md:text-4xl leading-tight mt-6 font-medium">Entenda o que sente.<br className="sm:hidden" /> Mude sua vida.</p>
          <p className="v6-lede max-w-xl mx-auto mt-5">Conversas que vão além do desabafo, encontros guiados e momentos para cuidar de você. Tudo em um só lugar.</p>
          <div className="mt-7"><Cta source="hero" /></div>
          <p className="mt-3 text-xs text-muted-foreground">7 dias no Essencial · depois R$ {entry.renewal}/mês · cancele quando quiser</p>
          <a href="#conversa" className="inline-flex items-center gap-2 mt-7 text-sm text-muted-foreground">Conheça a conversa<ArrowDown className="w-4 h-4" /></a>
        </div></section>
        <Conversation />
        <section className="border-b border-border"><div className="v6-wrap grid grid-cols-2 md:grid-cols-4 gap-6 py-10">{[['4,6★', 'nota média dos encontros'], ['91%', 'avaliam com 4 ou 5 estrelas'], ['45 min', 'para aprofundar um tema'], ['24h', 'para conversar no seu ritmo']].map(([value, label]) => <div key={value} className="text-center"><p className="text-3xl font-medium">{value}</p><p className="text-sm text-muted-foreground mt-2">{label}</p></div>)}</div></section>
        <section id="como-funciona" className="v6-section"><div className="v6-wrap"><div className="max-w-2xl"><p className="v6-kicker">Simples para começar. Profundo para continuar.</p><h2>Traga o que acontece.<br />Descubra o que significa.</h2></div><div className="grid md:grid-cols-3 gap-8 mt-12">{[['01', 'Você conta.', 'Uma decisão, uma relação, um pensamento que se repete. Comece pelo que importa para você hoje.'], ['02', 'A AURA conecta.', 'Ela faz perguntas, percebe relações entre acontecimentos e oferece hipóteses para vocês explorarem.'], ['03', 'Você encontra direção.', 'A conversa abre possibilidades. Nos encontros, você aprofunda e leva um resumo para reler.']].map(([n, title, text]) => <div key={n} className="border-t border-border pt-5"><p className="text-sm text-primary">{n}</p><h3 className="text-2xl mt-4">{title}</h3><p className="v6-lede mt-3">{text}</p></div>)}</div></div></section>
        <AppFilm />
        <section id="encontros" className="v6-section bg-accent"><div className="v6-wrap grid md:grid-cols-2 gap-12 items-center"><div><p className="v6-kicker">Encontros guiados.</p><h2>45 minutos.<br />Um novo olhar.</h2><p className="v6-lede mt-6">Não fica só no que aconteceu. Vai para o que aquilo significa para você — e quais caminhos existem dali para frente.</p><p className="v6-lede mt-4">A AURA conduz com método. Ao final, o resumo fica no seu App para você voltar ao que fez sentido.</p><a href="#planos" className="inline-flex items-center gap-2 text-primary mt-6 font-medium">Encontre seu ritmo<ArrowRight className="h-4 w-4" /></a></div><SessionSummarySlides /></div></section>
        <section id="oracoes" className="v6-section"><div className="v6-wrap"><div className="max-w-2xl mb-10"><p className="v6-kicker">Na voz da AURA.</p><h2>Para começar o dia.<br />Ou encontrar descanso.</h2><p className="v6-lede mt-5">Orações e meditações guiadas, com palavras que acompanham o áudio na tela.</p></div><div className="grid md:grid-cols-2 gap-5">{artworks.map(p => <div key={p.id} className="v6-artwork rounded-lg"><img src={p.image} alt={p.imageAlt} loading="lazy" /><div className="v6-artwork-copy"><p className="text-sm mb-2">{p.moment}</p><h3 className="text-3xl">{p.title}</h3></div></div>)}</div><div className="mt-8 text-center"><Cta source="demo" label="Conhecer a Olá Aura" /></div></div></section>
        <section className="v6-section border-t border-border"><div className="v6-wrap grid md:grid-cols-2 gap-10 items-center"><img src={movement} alt="Pessoas reunidas pelo Movimento Olá Aura" loading="lazy" className="w-full aspect-[4/3] object-cover rounded-lg" /><div><p className="v6-kicker">Movimento Olá Aura.</p><h2>Cuidar de si.<br />Fazer parte de algo maior.</h2><p className="v6-lede mt-5">Uma comunidade que acredita que apoio, compreensão e direção precisam chegar a mais gente.</p><Button asChild variant="outline" className="rounded-full mt-6"><Link to="/movimento">Conhecer o Movimento<ArrowRight /></Link></Button></div></div></section>
        <Pricing />
        <Questions />
        <section className="v6-section bg-accent text-center"><div className="v6-wrap max-w-3xl"><p className="v6-kicker">Você também merece esse espaço.</p><h2>Dê o primeiro passo por você.</h2><div className="mt-8"><Cta source="final" /></div><p className="text-sm text-muted-foreground mt-4">Comece com 7 dias no Essencial por R$ {entry.today}.</p></div></section>
      </main>
      <footer className="py-12 border-t border-border"><div className="v6-wrap"><div className="flex flex-col md:flex-row gap-8 justify-between items-start"><img src={logo} alt="Olá Aura" className="w-36" /><nav aria-label="Rodapé" className="flex flex-wrap gap-x-6 gap-y-3 text-sm text-muted-foreground"><Link to="/privacidade">Privacidade</Link><Link to="/termos">Termos</Link><Link to="/cancelar">Cancelar assinatura</Link><a href="mailto:suporte@olaaura.com.br">Fale conosco</a></nav></div><div className="mt-10 border-t border-border pt-6 flex flex-col md:flex-row justify-between gap-4 text-xs text-muted-foreground"><p>© {new Date().getFullYear()} Olá Aura.</p><p className="flex items-start gap-2 max-w-xl"><ShieldCheck className="w-4 h-4 shrink-0" />A AURA é uma inteligência artificial de acompanhamento emocional e não substitui atendimento psicológico profissional.</p></div></div></footer>
      {sticky && <div className="v6-sticky fixed bottom-0 inset-x-0 z-40 bg-background border-t border-border px-5 pt-3 md:hidden"><Cta source="sticky" className="w-full" /></div>}
    </div>
  </>;
}