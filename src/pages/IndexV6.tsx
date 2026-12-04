import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { ArrowRight, Check, Menu, X, ShieldCheck, Compass, Moon, AudioLines, CalendarDays } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { checkoutHref, trackLandingCta, useLandingEngagement, type CtaSource } from '@/lib/landing-analytics';
import { PLAN_LABELS, PLAN_MONTHLY_EQUIVALENT, annualPlanSavings, fmtBRL, type PlanId } from '@/lib/plan-pricing';
import { INITIAL_OFFER, offerForCheckout } from '@/lib/quiz/offer';
import { trackViewItem } from '@/lib/ga4';
import { trackMetaViewContent } from '@/lib/meta-pixel';
import V6ProductMotion from '@/components/V6ProductMotion';
import V6OpeningConversation from '@/components/V6OpeningConversation';
import logo from '@/assets/logo-ola-aura-horizontal.png';
import lifeSpace from '@/assets/v6-life-space-warm.webp.asset.json';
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
      <div className="v6-header-actions flex items-center gap-3">
        <Link to="/meu-espaco" className="hidden md:block text-sm">Entrar</Link>
        <Cta source="header" label="Começar" />
        <Button variant="ghost" size="icon" className="v6-menu-toggle md:hidden" aria-label={open ? 'Fechar menu' : 'Abrir menu'} aria-expanded={open} aria-controls="v6-menu" onClick={() => setOpen(!open)}>{open ? <X /> : <Menu />}</Button>
      </div>
    </div>
    {open && <nav id="v6-menu" aria-label="Menu móvel" className="v6-wrap pb-5 flex flex-col gap-4 md:hidden">{links.map(l => <a key={l.href} href={l.href} onClick={() => setOpen(false)}>{l.label}</a>)}<Link to="/meu-espaco" onClick={() => setOpen(false)}>Entrar</Link></nav>}
  </header>;
}

function LifeChanges() {
  return <section id="transformacao" className="v6-section v6-transformation" aria-labelledby="v6-transformation-title">
    <div className="v6-wrap">
      <div className="v6-transformation-heading">
        <p className="v6-kicker">Não é só sobre conversar.</p>
        <h2 id="v6-transformation-title">Mais clareza nas escolhas.<br /><span>Mais espaço para você.</span></h2>
        <p className="v6-lede">O que você entende na conversa pode mudar a forma como vive fora dela.</p>
      </div>
      <figure className="v6-life-scene">
        <img src={lifeSpace.url} alt="Mulher deitada de bruços no sofá verde sálvia, pés levantados, rindo à vontade com o celular nas mãos, na luz dourada do fim de tarde." loading="lazy" width="1792" height="1008" />
        <ul className="v6-life-moments" aria-label="Possibilidades para a sua vida">
          <li className="v6-life-limit"><ShieldCheck aria-hidden="true" /><span>Dizer não.<small>Sem se deixar de lado.</small></span></li>
          <li className="v6-life-choice"><Compass aria-hidden="true" /><span>Enxergar uma saída.<small>Onde só parecia haver dúvida.</small></span></li>
          <li className="v6-life-self"><Moon aria-hidden="true" /><span>Ter um momento seu.<small>Sem ficar sempre por último.</small></span></li>
        </ul>
      </figure>
      <p className="v6-life-caption">Cada pessoa tem seu caminho. Cena ilustrativa, não um relato de cliente.</p>
    </div>
  </section>;
}

function ProductBenefits() {
  const benefits = [
    { id: 'encontros', icon: Compass, title: '45 minutos para ir além da superfície.', text: 'Um início, espaço para acolher, perguntas para aprofundar e direção para seguir. A AURA conduz com metodologia, conecta encontros anteriores e ajuda você a revisitar suas escolhas. Não é uma conversa que começa do zero toda vez.', note: 'Profundidade, método e continuidade', tone: 'green' },
    { id: 'naturalidade', icon: AudioLines, title: 'Escuta real, não conselhos prontos.', text: 'A diferença entre uma IA comum que entrega dicas instantâneas e a Olá Aura, que escuta o que você sente, no seu ritmo e na própria voz.', note: 'Texto, voz e ritmo natural', tone: 'lilac' },
    { id: 'praticidade', icon: CalendarDays, title: 'O seu tempo. A sua escolha.', text: 'Converse a qualquer hora. Escolha quando fazer seu encontro, no ritmo do seu plano. Agende pelo aplicativo e gerencie sua assinatura sem burocracia. Um cuidado acessível, que cabe na sua rotina e no seu bolso.', note: 'Flexibilidade para cuidar de você', tone: 'green' },
    { id: 'oracoes', icon: Moon, title: 'E um momento só seu. Todos os dias.', text: 'Orações e meditações guiadas na voz da AURA para começar o dia, fazer uma pausa ou desacelerar à noite. Escolha pelo seu momento e acompanhe cada palavra.', note: 'Orações e meditações para o dia a dia', tone: 'rose' },
  ] as const;
  return <section id="recursos" className="v6-benefits"><div className="v6-wrap"><div className="v6-benefits-heading"><p className="v6-kicker">Simples para começar. Profundo para continuar.</p><h2>Profundidade para mudar o olhar.<br />Leveza para fazer parte da vida.</h2></div>{benefits.map(item => <article className={`v6-benefit v6-benefit-${item.tone}`} key={item.id} id={item.id}><div className="v6-benefit-art"><V6ProductMotion scene={item.id} label={item.note} /></div><div className="v6-benefit-copy v6-reveal"><div className="v6-benefit-symbol"><item.icon strokeWidth={1.3} /></div><h3>{item.title}</h3><p>{item.text}</p><span className="v6-channel"><item.icon />{item.note}</span></div></article>)}</div></section>;
}

function EverydayStories() {
  const stories = [
    { name: 'Carol', title: 'Finalmente tenho um espaço só meu.', text: 'Sempre fui aquela pessoa que escuta todo mundo, mas nunca tinha com quem falar sobre o que eu sentia. Na Aura, consigo falar sobre coisas que normalmente guardo para mim, sem medo de ser julgada. Ter esse espaço na minha rotina faz muita diferença.' },
    { name: 'Luíza', title: 'Achei que seria só mais uma inteligência artificial.', text: 'Confesso que assinei desconfiada. Mas a experiência me surpreendeu. A Aura retoma assuntos que já conversamos, faz perguntas que me ajudam a refletir e conduz os encontros de uma forma muito diferente de uma conversa comum com uma IA.' },
    { name: 'Clara', title: 'Comecei a entender melhor o que eu sentia.', text: 'Muitas vezes eu nem sabia explicar por que estava me sentindo mal. As conversas com a Aura me ajudaram a organizar meus pensamentos, perceber comportamentos que eu repetia e refletir sobre situações que antes eu simplesmente aceitava.' },
    { name: 'Camila', title: 'Virou um dos meus momentos favoritos do dia.', text: 'Tem dias em que quero conversar, outros em que só preciso desacelerar. Gosto de ter os encontros, as meditações e as orações em um mesmo lugar. Principalmente à noite, quando finalmente tenho um tempo para mim.' },
    { name: 'Raquel', title: 'Percebi que também precisava investir em mim.', text: 'Sempre gastava com tantas coisas e deixava o meu bem-estar para depois. Pensei bastante antes de assinar, mas hoje vejo o quanto gosto de ter esse momento reservado para mim. É uma assinatura que realmente faz sentido na minha rotina.' },
  ];
  return <section id="historias" className="v6-section v6-stories" aria-labelledby="v6-stories-title">
    <div className="v6-wrap">
      <h2 id="v6-stories-title">Quem já começou.</h2>
      <div className="v6-stories-grid" role="region" aria-label="Depoimentos de quem já começou" tabIndex={0}>
        {stories.map(story => <figure key={story.name} className="v6-story">
          <blockquote>
            <h3>“{story.title}”</h3>
            <p>{story.text}</p>
          </blockquote>
          <figcaption>{story.name}</figcaption>
        </figure>)}
      </div>
    </div>
  </section>;
}

function Pricing() {
  const [cycle, setCycle] = useState<'monthly' | 'yearly'>('monthly');
  const plans: { id: PlanId; sessions: number; rhythm: string }[] = [{ id: 'essencial', sessions: 2, rhythm: 'Um encontro a cada duas semanas' }, { id: 'direcao', sessions: 4, rhythm: 'Um encontro por semana' }, { id: 'transformacao', sessions: 8, rhythm: 'Dois encontros por semana' }];
  return <section id="planos" className="v6-section"><div className="v6-wrap">
    <div className="max-w-2xl mx-auto text-center"><p className="v6-kicker">Cuidado que cabe na sua vida.</p><h2>Escolha o seu ritmo.</h2><p className="v6-lede mt-5">Conversas, encontros guiados, orações e meditações. A diferença é a frequência dos encontros.</p></div>
    <div role="group" aria-label="Ciclo de assinatura" className="v6-cycle">{(['monthly', 'yearly'] as const).map(c => <Button key={c} variant={c === cycle ? 'default' : 'outline'} aria-pressed={c === cycle} className="rounded-full" onClick={() => setCycle(c)}>{c === 'monthly' ? 'Mensal' : 'Anual · mais economia'}</Button>)}</div>
    <div className="grid md:grid-cols-3 gap-5 mt-10">{plans.map(p => { const amount = PLAN_MONTHLY_EQUIVALENT[p.id][cycle]; const offer = offerForCheckout(p.id, cycle); const annual = annualPlanSavings(p.id); return <article key={p.id} className={`v6-plan flex flex-col ${p.id === 'direcao' ? 'v6-plan-featured' : ''}`}>
      <p className="v6-plan-label">{p.id === 'direcao' ? 'Para acompanhar de perto' : p.id === 'essencial' ? 'Para começar' : 'Para aprofundar'}</p><h3 className="text-2xl">{PLAN_LABELS[p.id]}</h3>
      <div className="mt-6">
        {cycle === 'yearly' && <p className="flex flex-wrap items-baseline gap-x-2 text-sm text-muted-foreground mb-2"><span>No mensal</span><span className="text-xl line-through decoration-1">{fmtBRL(PLAN_MONTHLY_EQUIVALENT[p.id].monthly)}</span><span>/mês</span></p>}
        <p className="flex flex-wrap items-baseline gap-x-2 gap-y-1"><span className="text-4xl font-medium">{cycle === 'monthly' ? `R$ ${offer.today}` : fmtBRL(amount)}</span><span className="text-sm text-foreground">{cycle === 'monthly' ? 'nos primeiros 7 dias' : '/mês'}</span></p>
      </div>
      {cycle === 'yearly' && <p className="mt-3 self-start rounded-full bg-background px-3 py-2 text-sm font-medium text-foreground leading-snug">Economize {fmtBRL(annual.savings)}/ano · {annual.percent}%</p>}
      <p className="text-sm text-foreground mt-2 min-h-10">{cycle === 'yearly' ? `${fmtBRL(annual.total)} à vista, cobrado anualmente` : `Depois ${fmtBRL(amount)}/mês · cancele quando quiser.`}</p>
      <ul className="space-y-3 mt-6 mb-8 flex-1">{[`${p.sessions} encontros guiados por mês (45 min)`, p.rhythm, 'Conversas por texto e áudio, 24h', 'Orações e meditações guiadas', 'Memória e resumos do seu percurso'].map(f => <li key={f} className="flex gap-2 text-sm leading-relaxed"><Check className="w-4 h-4 text-primary shrink-0 mt-1" />{f}</li>)}</ul>
      <Button asChild variant={p.id === 'direcao' ? 'default' : 'outline'} className="rounded-full"><Link to={checkoutHref('pricing', V)} state={{ plan: p.id, billing: cycle }} onClick={() => trackLandingCta('pricing', `${PLAN_LABELS[p.id]} ${cycle}`, V)}>{cycle === 'monthly' ? `Começar por R$ ${offer.today}` : `Escolher ${PLAN_LABELS[p.id]}`}<ArrowRight /></Link></Button>
    </article>; })}</div>
    <p className="text-sm text-muted-foreground text-center mt-6">{cycle === 'monthly' ? 'Após os primeiros 7 dias, a assinatura continua no valor mensal do plano escolhido.' : 'O plano anual é pago integralmente na contratação, sem semana inicial. Economia comparada a 12 mensalidades regulares, sem a oferta dos primeiros 7 dias.'}</p>
    <div className="mt-6 flex flex-col items-center gap-2 text-center text-sm text-muted-foreground">
      <p className="flex items-center justify-center gap-2"><ShieldCheck className="h-4 w-4 shrink-0 text-foreground" aria-hidden="true" />Conversas com acesso restrito.</p>
      <p>Gerencie e cancele a assinatura pelo aplicativo.</p>
      <Link to="/privacidade" className="text-foreground underline underline-offset-4">Conheça nossa política de privacidade</Link>
    </div>
  </div></section>;
}

function Questions() {
  const questions = [
    ['O que é a AURA?', 'A AURA é uma experiência de acompanhamento emocional, clareza e direção. Você conversa por texto ou áudio, aprofunda temas em encontros guiados e acompanha seu percurso no aplicativo Olá Aura.'],
    ['Como funcionam os encontros guiados?', 'São 45 minutos para aprofundar um tema importante. A AURA faz perguntas, conecta o que você conta e ajuda a construir uma nova perspectiva. No final, o resumo fica disponível no aplicativo.'],
    ['A AURA substitui atendimento psicológico?', 'Não. A AURA não realiza diagnóstico nem substitui atendimento psicológico profissional. É uma experiência de acompanhamento emocional, reflexão e direção. Em uma emergência, procure ajuda especializada.'],
    ['Posso cancelar quando quiser?', 'Você pode gerenciar e cancelar a assinatura pelo menu da sua conta no aplicativo. O cancelamento interrompe as próximas renovações; o acesso continua até o fim do período já pago.'],
    ['Posso conversar por áudio?', 'Sim. Você pode enviar mensagens de áudio e receber respostas na voz da AURA. Também pode ler as mensagens de voz sem precisar ouvi-las.'],
    ['Minhas conversas são privadas?', 'Sim. Seus dados são protegidos por criptografia e suas conversas têm acesso restrito. A Aura usa seu histórico para lembrar do que você compartilha e dar continuidade ao acompanhamento. Os demais usos necessários ao serviço e seus direitos previstos na LGPD estão descritos na nossa política de privacidade.'],
  ];
  return <section id="duvidas" className="v6-section"><div className="v6-wrap max-w-3xl"><p className="v6-kicker text-center">Antes de começar.</p><h2 className="text-center mb-10">Vamos tirar suas dúvidas.</h2><Accordion type="single" collapsible>{questions.map(([q, a], i) => <AccordionItem key={q} value={`v6-${i}`} className="border-border"><AccordionTrigger className="text-left text-lg py-6 hover:no-underline">{q}</AccordionTrigger><AccordionContent className="text-base text-muted-foreground leading-relaxed pb-6">{a}{i === questions.length - 1 && <Link to="/privacidade" className="mt-3 block text-foreground underline underline-offset-4">Leia a política de privacidade</Link>}</AccordionContent></AccordionItem>)}</Accordion></div></section>;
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
          <V6OpeningConversation />
          <div className="v6-hero-bottom"><p>Texto e áudio, 24h.<br />No seu tempo. Na sua vida.</p><p>7 dias por R$ {entry.today}<br />Depois R$ {entry.renewal}/mês · cancele quando quiser.</p></div>
        </div></section>
        <LifeChanges />
        <ProductBenefits />
        <EverydayStories />
        <Pricing />
        <Questions />
        <section className="v6-section v6-final text-center"><div className="v6-wrap max-w-3xl"><p className="v6-kicker">Você também merece esse espaço.</p><h2>Dê o primeiro passo por você.</h2><div className="mt-8"><Cta source="final" label="Começar por mim" /></div><p className="text-sm text-muted-foreground mt-4">Comece com 7 dias no Essencial por R$ {entry.today}.</p></div></section>
      </main>
      <footer className="v6-footer"><div className="v6-wrap"><div className="flex flex-col md:flex-row gap-8 justify-between items-start"><img src={logo} alt="Olá Aura" className="w-36" /><nav aria-label="Rodapé" className="flex flex-wrap gap-x-6 gap-y-3 text-sm text-muted-foreground"><Link to="/privacidade">Privacidade</Link><Link to="/termos">Termos</Link><Link to="/cancelar">Cancelar assinatura</Link><a href="mailto:suporte@olaaura.com.br">Fale conosco</a></nav></div><div className="mt-10 pt-6 flex flex-col md:flex-row justify-between gap-4 text-xs text-muted-foreground"><p>© {new Date().getFullYear()} Olá Aura.</p><p className="flex items-start gap-2 max-w-xl"><ShieldCheck className="w-4 h-4 shrink-0" />A AURA é acompanhamento emocional e não substitui atendimento psicológico profissional.</p></div></div></footer>
      {sticky && <div className="v6-sticky fixed bottom-0 inset-x-0 z-40 bg-background border-t border-border px-5 pt-3 md:hidden"><Cta source="sticky" className="w-full" /></div>}
    </div>
  </>;
}