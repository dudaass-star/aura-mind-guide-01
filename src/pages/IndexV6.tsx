import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { ArrowRight, Check, Menu, X, ShieldCheck, Mic, MessageCircle, Compass, Moon, Plus, AudioLines, Route } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { checkoutHref, trackLandingCta, useLandingEngagement, type CtaSource } from '@/lib/landing-analytics';
import { PLAN_LABELS, PLAN_MONTHLY_EQUIVALENT, annualPlanSavings, fmtBRL, type PlanId } from '@/lib/plan-pricing';
import { INITIAL_OFFER, offerForCheckout } from '@/lib/quiz/offer';
import { trackViewItem } from '@/lib/ga4';
import { trackMetaViewContent } from '@/lib/meta-pixel';
import V6Media from '@/components/V6Media';
import logo from '@/assets/logo-ola-aura-horizontal.png';
import conversationClip from '@/assets/videos/v6-conversa-real.mp4.asset.json';
import conversationPoster from '@/assets/videos/v6-conversa-real.jpg.asset.json';
import sessionClip from '@/assets/videos/v6-sessoes-real.mp4.asset.json';
import sessionPoster from '@/assets/videos/v6-sessoes-real.jpg.asset.json';
import prayerClip from '@/assets/videos/v6-oracao-real.mp4.asset.json';
import prayerPoster from '@/assets/videos/v6-oracao-real.jpg.asset.json';
import voiceClip from '@/assets/videos/v6-voz-real.mp4.asset.json';
import voicePoster from '@/assets/videos/v6-voz-real.jpg.asset.json';
import journeyClip from '@/assets/videos/v6-percurso-real.mp4.asset.json';
import journeyPoster from '@/assets/videos/v6-percurso-real.jpg.asset.json';
import portrait from '@/assets/aura-fundo-lavanda.png.asset.json';
import '@fontsource/figtree/400.css';
import '@fontsource/figtree/500.css';
import '@fontsource/figtree/600.css';
import '@/styles/v6-theme.css';

const V = 'v6' as const;
const entry = offerForCheckout(INITIAL_OFFER.plan, INITIAL_OFFER.billing);
const links = [{ href: '#recursos', label: 'Conheça a Aura' }, { href: '#planos', label: 'Planos' }];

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

const examples = [
  { label: 'Organizar pensamentos', message: 'Hoje todo mundo me pediu ajuda. Quando vi, não fiz nada por mim.', response: 'Quando você diz “sim” para todo mundo por medo de decepcionar, o “não” acaba caindo em você. O que você queria ter escolhido hoje?' },
  { label: 'Uma decisão difícil', message: 'Tenho uma decisão para tomar, mas continuo adiando.', response: 'Vamos olhar para essa escolha com calma. O que você quer preservar — e o que teme perder se decidir?' },
  { label: 'Entender o que sinto', message: 'Não sei explicar direito o que estou sentindo.', response: 'Não precisa chegar com tudo organizado. Me conta uma situação recente em que isso apareceu. Podemos começar por ela.' },
];
function ProductOpening() {
  const [chosen, setChosen] = useState<number | null>(null);
  const example = chosen === null ? null : examples[chosen];
  return <div className="v6-product-stage">
    <div className="v6-stage-lines" aria-hidden="true" />
    <div className="v6-opening-interface">
      {example ? <div className="v6-opening-dialog" aria-live="polite"><div className="v6-example-user">{example.message}</div><div className="v6-example-aura"><img src={portrait.url} alt="AURA" /><p>{example.response}</p></div><p className="v6-example-disclosure">Conversa ilustrativa · AURA é uma inteligência artificial</p></div> : <div className="v6-opening-intro"><img src={portrait.url} alt="AURA" /><p>Um novo olhar começa<br />com uma conversa.</p></div>}
      <Button asChild variant="secondary" className="v6-prompt"><Link to={checkoutHref('demo', V)} onClick={() => trackLandingCta('demo', 'Começar uma conversa', V)}><Plus /><span>O que você quer conversar hoje?</span><Mic /><span className="v6-prompt-send"><ArrowRight /></span></Link></Button>
      <div className="v6-prompts" role="group" aria-label="Assuntos para conhecer a conversa">{examples.map((e, i) => <Button key={e.label} variant="secondary" aria-pressed={chosen === i} onClick={() => setChosen(i)}>{e.label}</Button>)}</div>
    </div>
  </div>;
}
function ProductBenefits() {
  const benefits = [
    { id: 'conversa', icon: MessageCircle, title: 'Não fica só no desabafo.', text: 'A AURA faz perguntas, conecta o que você conta e ajuda a olhar para o que pode estar passando despercebido. Por texto ou áudio, a conversa vai além do que aconteceu.', note: 'Conversas por texto e áudio', src: conversationClip.url, poster: conversationPoster.url, tone: 'green' },
    { id: 'voz', icon: AudioLines, title: 'Uma voz para ouvir. Palavras para reler.', text: 'Envie áudio e escute a resposta na voz da AURA. Quando preferir silêncio, abra “Ler mensagem”. A conversa continua com você, sem precisar dar play.', note: 'Voz e leitura na mesma conversa', src: voiceClip.url, poster: voicePoster.url, tone: 'lilac' },
    { id: 'encontros', icon: Compass, title: 'Um encontro com você. E com o que importa.', text: 'Reserve 45 minutos para aprofundar uma questão. A AURA conduz o encontro, explora padrões e ajuda a encontrar caminhos possíveis. Você escolhe o horário que cabe na sua vida.', note: 'Encontros guiados de 45 minutos', src: sessionClip.url, poster: sessionPoster.url, tone: 'lilac' },
    { id: 'percurso', icon: Route, title: 'Sua história não começa do zero.', text: 'Revisite seus encontros, as reflexões que guardou e o caminho que vem construindo. Seu Percurso reúne esses momentos para você reconhecer mudanças e retomar o que importa.', note: 'Seu Percurso', src: journeyClip.url, poster: journeyPoster.url, tone: 'green' },
    { id: 'oracoes', icon: Moon, title: 'Desacelere. Esse momento é seu.', text: 'Além das conversas, orações e meditações guiadas na voz da AURA. Escolha pelo seu momento, escute e acompanhe cada palavra no seu tempo.', note: 'Orações e meditações', src: prayerClip.url, poster: prayerPoster.url, tone: 'rose' },
  ];
  return <section id="recursos" className="v6-benefits"><div className="v6-wrap"><div className="v6-benefits-heading"><p className="v6-kicker">Simples para começar. Profundo para continuar.</p><h2>Você conversa.<br />Novas perspectivas aparecem.</h2></div>{benefits.map(item => <article className={`v6-benefit v6-benefit-${item.tone}`} key={item.id} id={item.id}><div className="v6-benefit-art"><V6Media src={item.src} poster={item.poster} label={item.note} /><span className="v6-recording-label">{item.id === 'voz' || item.id === 'percurso' ? 'Tela capturada · personagem fictícia' : 'App real · personagem fictícia'}</span></div><div className="v6-benefit-copy v6-reveal"><div className="v6-benefit-symbol"><item.icon strokeWidth={1.3} /></div><h3>{item.title}</h3><p>{item.text}</p><span className="v6-channel"><item.icon />{item.note}</span></div></article>)}</div></section>;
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
  return <>
    <Helmet><title>Olá Aura — Entenda o que sente</title><meta name="description" content="Conversas por texto ou áudio, encontros guiados e orações na voz da AURA. Conheça seu espaço de acompanhamento emocional." /><meta name="robots" content="noindex, nofollow" /><meta property="og:title" content="Olá Aura — Entenda o que sente" /><meta property="og:description" content="Presença, clareza e direção. Conheça o aplicativo Olá Aura." /><meta property="og:type" content="website" /><meta name="twitter:card" content="summary" /></Helmet>
    <div className="theme-v6 min-h-screen antialiased pb-20 md:pb-0">
      <Header />
      <main>
        <section id="inicio" className="v6-hero"><div className="v6-wrap">
          <div className="v6-hero-content"><h1>Entenda o que sente.<br /><span>Mude sua vida.</span></h1><p className="v6-hero-lede">Conversas que aprofundam. Encontros que dão perspectiva.<br className="hidden md:block" /> Um espaço para cuidar de você, com a AURA.</p></div>
          <ProductOpening />
          <div className="v6-hero-bottom"><p>Texto e áudio, 24h.<br />No seu tempo. Na sua vida.</p><Cta source="hero" label="Dê o primeiro passo por você" /><p>7 dias por R$ {entry.today}<br />Depois R$ {entry.renewal}/mês · cancele quando quiser.</p></div>
        </div></section>
        <ProductBenefits />
        <Pricing />
        <Questions />
        <section className="v6-section v6-final text-center"><div className="v6-wrap max-w-3xl"><p className="v6-kicker">Você também merece esse espaço.</p><h2>Dê o primeiro passo por você.</h2><div className="mt-8"><Cta source="final" label="Começar por mim" /></div><p className="text-sm text-muted-foreground mt-4">Comece com 7 dias no Essencial por R$ {entry.today}.</p></div></section>
      </main>
      <footer className="v6-footer"><div className="v6-wrap"><div className="flex flex-col md:flex-row gap-8 justify-between items-start"><img src={logo} alt="Olá Aura" className="w-36" /><nav aria-label="Rodapé" className="flex flex-wrap gap-x-6 gap-y-3 text-sm text-muted-foreground"><Link to="/privacidade">Privacidade</Link><Link to="/termos">Termos</Link><Link to="/cancelar">Cancelar assinatura</Link><a href="mailto:suporte@olaaura.com.br">Fale conosco</a></nav></div><div className="mt-10 pt-6 flex flex-col md:flex-row justify-between gap-4 text-xs text-muted-foreground"><p>© {new Date().getFullYear()} Olá Aura.</p><p className="flex items-start gap-2 max-w-xl"><ShieldCheck className="w-4 h-4 shrink-0" />A AURA é uma inteligência artificial de acompanhamento emocional e não substitui atendimento psicológico profissional.</p></div></div></footer>
      {sticky && <div className="v6-sticky fixed bottom-0 inset-x-0 z-40 bg-background border-t border-border px-5 pt-3 md:hidden"><Cta source="sticky" className="w-full" /></div>}
    </div>
  </>;
}