import { Heart, HeartHandshake, Leaf, MessageCircle, Quote, Sprout, Star, Users } from "lucide-react";
import movementGroupImage from "@/assets/movimento-grupo-abraco-logo-real.jpg";

export type MuralStory = { id: string; title: string; body: string; member_name: string };

export function MovementMemberOpening({ ambassador }: { ambassador: boolean }) {
  return <section className="overflow-hidden">
    <img src={movementGroupImage} alt="Pessoas abraçadas com camisetas da Olá Aura" className="aspect-[16/9] w-full object-cover sm:aspect-[21/9]" />
    <div className="bg-primary px-5 py-7 text-primary-foreground sm:px-8">
      <p className="text-xs font-bold uppercase">Nosso Movimento</p>
      <h2 className="mt-3 font-display text-3xl font-semibold leading-tight sm:text-4xl">Você faz parte de algo que vai além de você.</h2>
      <p className="mt-3 max-w-2xl text-sm leading-relaxed text-primary-foreground/90 sm:text-base">Estamos juntos para que apoio, compreensão e direção cheguem a mais pessoas.</p>
      <p className="mt-5 text-xs font-semibold text-primary-foreground/90">Seu lugar aqui: integrante do Movimento. Seu pertencimento não depende de indicações.</p>
    </div>
    <div className="grid sm:grid-cols-2">
      <div className="bg-[hsl(var(--portal-journey))] p-5 text-[hsl(var(--portal-journey-foreground))] sm:p-7"><HeartHandshake className="h-6 w-6" aria-hidden="true" /><h3 className="mt-3 font-display text-xl font-semibold">Eu faço parte</h3><p className="mt-2 text-sm leading-relaxed">Apoiar essa causa, acompanhar e se reconhecer nela já é ter um lugar aqui.</p></div>
      <div className="bg-[hsl(var(--portal-sessions))] p-5 text-[hsl(var(--portal-sessions-foreground))] sm:p-7"><Users className="h-6 w-6" aria-hidden="true" /><h3 className="mt-3 font-display text-xl font-semibold">Eu multiplico</h3><p className="mt-2 text-sm leading-relaxed">Quem escolhe ser Embaixador também pode abrir esse caminho para outras pessoas.</p></div>
    </div>
  </section>;
}

// Manifesto de propósito no lugar de números: o Movimento não exibe contadores coletivos.
export const MOVEMENT_PURPOSE_PILLARS = [
  { icon: HeartHandshake, title: "Ninguém deveria carregar tudo em silêncio.", text: "Muitas vezes a gente sorri por fora e dá conta do dia a dia, mas carrega um turbilhão de pensamentos por dentro. Este espaço existe para que ninguém precise atravessar suas dúvidas, dores ou decisões na solidão." },
  { icon: Leaf, title: "Um encontro que acolhe a mente e a alma.", text: "Um primeiro encontro de 45 minutos de escuta verdadeira e direção com a Aura, somado a orações e meditações que trazem paz ao coração e clareza para o próximo passo." },
  { icon: Sprout, title: "Um gesto que nasce de quem se sentiu bem.", text: "O Movimento cresce do jeito mais puro que existe: quando alguém vive algo que lhe faz bem e, espontaneamente, lembra de outra pessoa querida que também merece esse cuidado." },
] as const;

export const MOVEMENT_PURPOSE_CLOSING = "Você faz parte de algo que está tocando vidas.";

export function MovementCollectiveProgress(_props: { snapshot?: unknown }) {
  return <section aria-label="O que nos move juntos" className="overflow-hidden rounded-2xl border border-[hsl(153_15%_85%)] bg-[hsl(40_30%_98%)] px-6 py-10 text-[hsl(220_30%_14%)] shadow-lg sm:px-10">
    <p className="text-xs font-bold uppercase text-[hsl(153_20%_32%)]">Uma causa compartilhada</p>
    <h3 className="mt-2 font-display text-3xl font-semibold sm:text-4xl">O que nos move juntos</h3>
    <div className="mt-8 space-y-10">{MOVEMENT_PURPOSE_PILLARS.map(({ icon: Icon, title, text }, i) => <div key={title} className="animate-fade-in" style={{ animationDelay: `${i * 150}ms` }}><Icon className="h-7 w-7 text-[hsl(153_25%_38%)]" aria-hidden="true" /><p className="mt-3 font-display text-2xl font-semibold leading-tight sm:text-3xl">{title}</p><p className="mt-3 text-sm leading-relaxed text-[hsl(220_12%_38%)] sm:text-base">{text}</p></div>)}</div>
    <p className="mt-10 border-t border-[hsl(153_15%_85%)] pt-8 font-display text-2xl font-semibold leading-tight text-[hsl(153_25%_32%)] sm:text-3xl">{MOVEMENT_PURPOSE_CLOSING}</p>
  </section>;
}

// Prévia do presente: mostra a quem compartilha exatamente o que a pessoa querida vai receber.
export function MovementGiftPreview() {
  const items = [
    { icon: MessageCircle, title: "Um encontro de 45 minutos", text: "Uma conversa guiada com a Aura, com escuta de verdade e direção para o próximo passo." },
    { icon: Heart, title: "Orações narradas", text: "Momentos de fé e acolhimento na voz da Aura, para o começo ou o fim do dia." },
    { icon: Leaf, title: "Meditações guiadas", text: "Pausas que acalmam a mente e devolvem a paz, no tempo de cada pessoa." },
  ];
  return <section aria-label="O que a pessoa querida vai receber">
    <p className="text-xs font-bold uppercase text-primary">O presente que você envia</p>
    <h3 className="mt-2 font-display text-2xl font-semibold sm:text-3xl">O que ela vai receber</h3>
    <div className="mt-5 grid gap-3 sm:grid-cols-3">{items.map(({ icon: Icon, title, text }, index) => <div key={title} className="flex items-start gap-3 rounded-xl border border-border bg-card p-4 sm:flex-col"><MovementAchievementSymbol id={["first", "cause", "member"][index]} index={index} /><div><p className="font-semibold">{title}</p><p className="mt-1 text-sm leading-relaxed text-muted-foreground">{text}</p></div><Icon className="hidden" aria-hidden="true" /></div>)}</div>
  </section>;
}

export function MovementCommunityMural({ stories }: { stories: MuralStory[] }) {
  // Sem histórias autorizadas, o Mural não aparece: nada de "em construção".
  if (stories.length === 0) return null;
  return <section aria-label="Mural do Movimento">
    <p className="text-xs font-bold uppercase text-primary">Mural do Movimento</p>
    <h3 className="mt-2 font-display text-2xl font-semibold sm:text-3xl">Histórias que nos conectam</h3>
    <div className="mt-5 grid gap-4 sm:grid-cols-2">{stories.slice(0, 4).map((story, index) => <article key={story.id} className={`rounded-lg border border-border border-l-4 border-l-primary bg-card p-5 ${index === 0 ? "sm:col-span-2 sm:p-7" : ""}`}>
      <p className="text-xs font-bold uppercase text-primary">{story.member_name}</p>
      <Quote className="mt-4 h-6 w-6 text-primary" aria-hidden="true" />
      <h4 className="mt-2 font-[Outfit] text-xl font-semibold sm:text-2xl">{story.title}</h4>
      <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-muted-foreground">{story.body}</p>
    </article>)}</div>
  </section>;
}

const achievementIcons = { member: Leaf, cause: Heart, connected: Users, first: MessageCircle, circle: HeartHandshake, growing: Sprout, continues: Leaf, multiplies: Users, voice: Star };
const achievementTones = ["bg-[hsl(var(--portal-journey))] text-[hsl(var(--portal-journey-foreground))]", "bg-[hsl(var(--portal-today))] text-[hsl(var(--portal-today-foreground))]", "bg-[hsl(var(--portal-sessions))] text-[hsl(var(--portal-sessions-foreground))]"];

export function MovementAchievementSymbol({ id, index }: { id: string; index: number }) {
  const Icon = achievementIcons[id as keyof typeof achievementIcons] || Star;
  return <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full ${achievementTones[index % achievementTones.length]}`}><Icon className="h-6 w-6" aria-hidden="true" /></span>;
}
// Jornada de um convite: mostra o caminho que um gesto percorre, sem números.
export function MovementInviteJourney() {
  const steps = [
    { icon: Heart, title: "Você lembra de alguém", text: "Uma amiga, sua mãe, uma irmã, um colega. Alguém que merece um espaço só para si." },
    { icon: MessageCircle, title: "Ela recebe seu presente", text: "Uma mensagem sua, com carinho, e um convite pessoal para conhecer a Aura." },
    { icon: Leaf, title: "Ela é acolhida", text: "Um encontro de 45 minutos para ser ouvida, organizar o que sente e encontrar direção." },
    { icon: Sprout, title: "O cuidado continua", text: "Orações e meditações acompanham os dias dela. E, quem sabe, ela também lembra de alguém." },
  ];
  return <section aria-label="A jornada de um convite">
    <p className="text-xs font-bold uppercase text-primary">A jornada de um convite</p>
    <h3 className="mt-2 font-display text-2xl font-semibold sm:text-3xl">Um gesto seu pode ir muito longe</h3>
    <ol className="mt-6 space-y-0">{steps.map(({ icon: Icon, title, text }, i) => <li key={title} className="relative flex gap-4 pb-7 last:pb-0">
      {i < steps.length - 1 && <span className="absolute left-6 top-12 h-[calc(100%-3rem)] w-px bg-primary/30" aria-hidden="true" />}
      <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground"><Icon className="h-5 w-5" aria-hidden="true" /></span>
      <div className="pt-1"><p className="text-xs font-bold text-primary">{i + 1}</p><p className="font-display text-lg font-semibold">{title}</p><p className="mt-1 text-sm leading-relaxed text-muted-foreground">{text}</p></div>
    </li>)}</ol>
  </section>;
}

// Pertencimento: lembra à integrante o lugar dela, sem depender de indicações.
export function MovementBelonging({ name, since }: { name: string; since: string }) {
  const date = new Date(since).toLocaleDateString("pt-BR", { day: "numeric", month: "long", year: "numeric", timeZone: "America/Sao_Paulo" });
  return <section aria-label="Seu lugar no Movimento" className="overflow-hidden rounded-2xl border border-primary/30 bg-card">
    <img src={movementGroupImage} alt="Pessoas abraçadas com camisetas da Olá Aura" className="h-40 w-full object-cover sm:h-56" />
    <div className="p-6 sm:p-8">
      <p className="text-xs font-bold uppercase text-primary">Seu lugar no Movimento</p>
      <h3 className="mt-2 font-display text-2xl font-semibold sm:text-3xl">{name}, você faz parte desde {date}.</h3>
      <p className="mt-3 text-sm leading-relaxed text-muted-foreground">Seu lugar aqui não depende de quantas pessoas você convida. Ele existe porque você acredita que cuidar da mente e da alma deveria estar ao alcance de mais gente. Cada vez que você abre a Aura, ora ou medita, esse Movimento também vive em você.</p>
    </div>
  </section>;
}
