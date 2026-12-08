import nightImage from "@/assets/prayer-night-universe.webp.asset.json";
import nightAudio from "@/assets/prayer-night-audio.asset.json";
import nightCues from "@/lib/prayer-night-cues.json";
import directionImage from "@/assets/prayer-direction-universe.webp.asset.json";
import directionAudio from "@/assets/prayer-direction-audio.asset.json";
import directionCues from "@/lib/prayer-direction-cues.json";
import restlessMindImage from "@/assets/prayer-restless-universe.webp.asset.json";
import restlessMindAudio from "@/assets/prayer-restless-mind-audio.asset.json";
import restlessMindCues from "@/lib/prayer-restless-mind-cues.json";
import lovedOnesImage from "@/assets/prayer-love-cinema.webp.asset.json";
import lovedOnesAudio from "@/assets/prayer-loved-ones-audio.asset.json";
import lovedOnesCues from "@/lib/prayer-loved-ones-cues.json";
import strengthImage from "@/assets/prayer-strength-universe.webp.asset.json";
import strengthAudio from "@/assets/prayer-strength-audio.asset.json";
import strengthCues from "@/lib/prayer-strength-cues.json";
import stepsImage from "@/assets/prayer-steps-universe.webp.asset.json";
import stepsAudio from "@/assets/prayer-steps-audio.asset.json";
import stepsCues from "@/lib/prayer-steps-cues.json";
import courageImage from "@/assets/prayer-courage-universe.webp.asset.json";
import courageAudio from "@/assets/prayer-courage-audio.asset.json";
import courageCues from "@/lib/prayer-courage-cues.json";
import authenticityImage from "@/assets/prayer-authenticity-universe.webp.asset.json";
import authenticityAudio from "@/assets/prayer-authenticity-audio.asset.json";
import authenticityCues from "@/lib/prayer-authenticity-cues.json";
import gratitudeImage from "@/assets/prayer-gratitude-universe.webp.asset.json";
import gratitudeAudio from "@/assets/prayer-gratitude-audio.asset.json";
import gratitudeCues from "@/lib/prayer-gratitude-cues.json";
import lifeCompanionsImage from "@/assets/prayer-life-companions-universe.webp.asset.json";
import lifeCompanionsAudio from "@/assets/prayer-life-companions-audio.asset.json";
import lifeCompanionsCues from "@/lib/prayer-life-companions-cues.json";
import morningPresenceImage from "@/assets/prayer-morning-presence-universe.webp.asset.json";
import morningPresenceAudio from "@/assets/prayer-morning-presence-audio.asset.json";
import morningPresenceCues from "@/lib/prayer-morning-presence-cues.json";
import morningGuidanceImage from "@/assets/prayer-morning-guidance-universe.webp.asset.json";
import morningGuidanceAudio from "@/assets/prayer-morning-guidance-audio.asset.json";
import morningGuidanceCues from "@/lib/prayer-morning-guidance-cues.json";
import hopeImage from "@/assets/prayer-hope-universe.webp.asset.json";
import hopeAudio from "@/assets/prayer-hope-audio.asset.json";
import hopeCues from "@/lib/prayer-hope-cues.json";
import flourishImage from "@/assets/prayer-flourish-universe.webp.asset.json";
import flourishAudio from "@/assets/prayer-flourish-audio.asset.json";
import flourishCues from "@/lib/prayer-flourish-cues.json";
import closenessImage from "@/assets/prayer-closeness-universe.webp.asset.json";
import closenessAudio from "@/assets/prayer-closeness-audio.asset.json";
import closenessCues from "@/lib/prayer-closeness-cues.json";
import trustImage from "@/assets/prayer-trust-universe.webp.asset.json";
import trustAudio from "@/assets/prayer-trust-audio.asset.json";
import trustCues from "@/lib/prayer-trust-cues.json";

export const PRAYER_CATEGORIES = ["Manhã", "Noite", "Força", "Coragem", "Gratidão", "Esperança", "Direção", "Amor", "Fé"] as const;
export type PrayerCategory = typeof PRAYER_CATEGORIES[number];

export interface PrayerTrack {
  id: string;
  category: PrayerCategory;
  title: string;
  moment: string;
  theme: string;
  description: string;
  image: string;
  imageAlt: string;
  artworkFormat?: "portrait";
  audioUrl: string;
  duration: number;
  cues: { start: number; end: number; text: string }[];
}

export const PRAYERS: PrayerTrack[] = [
  {
    id: "prayer-night",
    category: "Noite",
    title: "Para entregar a Deus o que ficou sem resolver hoje",
    moment: "Para esta noite",
    theme: "Entrega e descanso",
    description: "Uma conversa inacabada. Uma preocupação que ficou. Uma oração para entregar o dia inteiro.",
    image: nightImage.url,
    imageAlt: "Caderno fechado sobre madeira, iluminado por um abajur âmbar em um quarto noturno",
    artworkFormat: "portrait",
    audioUrl: nightAudio.url,
    duration: 108.228,
    cues: nightCues,
  },
  {
    id: "prayer-direction",
    category: "Direção",
    title: "Quando não sei qual caminho seguir",
    moment: "Diante de uma decisão",
    theme: "Discernimento e coragem",
    description: "Entre seguir e esperar, uma oração por clareza para escolher e coragem para dar o próximo passo.",
    image: directionImage.url,
    imageAlt: "Bifurcação de ruas de pedra sob névoa azulada, com uma placa de ferro sem inscrições",
    artworkFormat: "portrait",
    audioUrl: directionAudio.url,
    duration: 107.606,
    cues: directionCues,
  },
  {
    id: "prayer-restless-mind",
    category: "Noite",
    title: "Quando a mente não desliga",
    moment: "Quando os pensamentos continuam",
    theme: "Presença e descanso",
    description: "O corpo parou, mas a cabeça continua cheia. Uma oração para entregar o que não precisa ser carregado agora.",
    image: restlessMindImage.url,
    imageAlt: "Gotas de chuva em uma janela noturna com reflexos azuis e dourados da cidade",
    artworkFormat: "portrait",
    audioUrl: restlessMindAudio.url,
    duration: 104.571,
    cues: restlessMindCues,
  },
  {
    id: "prayer-loved-ones",
    category: "Amor",
    title: "Por quem eu amo",
    moment: "Por pessoas queridas",
    theme: "Amor e cuidado",
    description: "Perto ou longe, cada pessoa tem um lugar em nós. Uma oração de gratidão e cuidado por quem queremos ver bem.",
    image: lovedOnesImage.url,
    imageAlt: "Mãos entrelaçadas em dupla exposição com duas pessoas diante de um vale ao entardecer",
    artworkFormat: "portrait",
    audioUrl: lovedOnesAudio.url,
    duration: 121.854,
    cues: lovedOnesCues,
  },
  {
    id: "prayer-strength",
    category: "Força",
    title: "Deus, renova minhas forças",
    moment: "Para renovar as forças",
    theme: "Força e amparo",
    description: "Entregar o cansaço, acolher os próprios limites e encontrar em Deus sustento para continuar sem se abandonar.",
    image: strengthImage.url,
    imageAlt: "Mulher sentada em degraus de pedra, respirando serenamente na luz dourada",
    artworkFormat: "portrait",
    audioUrl: strengthAudio.url,
    duration: 120.740,
    cues: strengthCues,
  },
  {
    id: "prayer-steps",
    category: "Força",
    title: "Deus, sustenta meus passos",
    moment: "Para caminhar com Deus",
    theme: "Força e amparo",
    description: "Encontrar firmeza, reconhecer a beleza da vida e seguir com o coração aberto ao cuidado de Deus.",
    image: stepsImage.url,
    imageAlt: "Bota apoiada firmemente sobre pedras úmidas, em um enquadramento próximo ao chão",
    artworkFormat: "portrait",
    audioUrl: stepsAudio.url,
    duration: 143.505,
    cues: stepsCues,
  },
  {
    id: "prayer-courage",
    category: "Coragem",
    title: "Coragem para viver a vida",
    moment: "Para viver com coragem",
    theme: "Coragem e presença",
    description: "Abrir o coração à vida, escolher com consciência e encontrar em Deus coragem para amar, aprender e participar.",
    image: courageImage.url,
    imageAlt: "Pessoa atravessando um arco urbano, com a roupa ao vento e luz aberta à frente",
    artworkFormat: "portrait",
    audioUrl: courageAudio.url,
    duration: 145.729,
    cues: courageCues,
  },
  {
    id: "prayer-authenticity",
    category: "Coragem",
    title: "Coragem para ser quem sou",
    moment: "Para ser quem sou",
    theme: "Coragem e presença",
    description: "Reconhecer o próprio valor, viver com verdade e crescer com Deus sem se abandonar para caber na vida dos outros.",
    image: authenticityImage.url,
    imageAlt: "Mulher contemplando o próprio reflexo, com o rosto iluminado lateralmente",
    artworkFormat: "portrait",
    audioUrl: authenticityAudio.url,
    duration: 155.260,
    cues: authenticityCues,
  },
  {
    id: "prayer-gratitude",
    category: "Gratidão",
    title: "Obrigado pelo cuidado de cada dia",
    moment: "Para agradecer pela vida",
    theme: "Gratidão e cuidado",
    description: "Reconhecer a beleza do cotidiano, receber o cuidado com alegria e levar a gratidão para a maneira de viver.",
    image: gratitudeImage.url,
    imageAlt: "Caneca de cerâmica com vapor e pão partido sobre uma mesa iluminada pela manhã",
    artworkFormat: "portrait",
    audioUrl: gratitudeAudio.url,
    duration: 120.798,
    cues: gratitudeCues,
  },
  {
    id: "prayer-life-companions",
    category: "Gratidão",
    title: "Pela vida e por quem caminha comigo",
    moment: "Pela vida e pelos encontros",
    theme: "Gratidão e cuidado",
    description: "Agradecer pela vida, reconhecer o amor nos encontros e demonstrar hoje o carinho que podemos oferecer.",
    image: lifeCompanionsImage.url,
    imageAlt: "Três pessoas conversando e sorrindo ao redor de uma pequena fogueira ao anoitecer",
    artworkFormat: "portrait",
    audioUrl: lifeCompanionsAudio.url,
    duration: 141.411,
    cues: lifeCompanionsCues,
  },
  {
    id: "prayer-morning-presence",
    category: "Manhã",
    title: "Antes de começar, estou aqui",
    moment: "Para começar o dia com Deus",
    theme: "Manhã e presença",
    description: "Abrir o coração à presença de Deus e atravessar o dia com atenção, liberdade e amor nas pequenas escolhas.",
    image: morningPresenceImage.url,
    imageAlt: "Mãos em repouso sobre o peito junto a uma cortina clara iluminada pela manhã",
    artworkFormat: "portrait",
    audioUrl: morningPresenceAudio.url,
    duration: 149.918,
    cues: morningPresenceCues,
  },
  {
    id: "prayer-morning-guidance",
    category: "Manhã",
    title: "Guia meus passos hoje",
    moment: "Para levar Deus comigo pelo dia",
    theme: "Manhã e presença",
    description: "Caminhar com Deus nas escolhas, nos encontros e no cotidiano, com discernimento, atenção e liberdade para escolher o bem.",
    image: morningGuidanceImage.url,
    imageAlt: "Porta aberta para uma calçada arborizada, com luz dourada entrando pela casa",
    artworkFormat: "portrait",
    audioUrl: morningGuidanceAudio.url,
    duration: 155.532,
    cues: morningGuidanceCues,
  },
  {
    id: "prayer-hope",
    category: "Esperança",
    title: "Deus, renova minha esperança",
    moment: "Para renovar a esperança",
    theme: "Esperança e vida",
    description: "Manter o coração aberto à vida, reconhecer o bem presente e encontrar em Deus esperança para amar, aprender e seguir.",
    image: hopeImage.url,
    imageAlt: "Raios de luz atravessando nuvens após a chuva, vistos de uma varanda",
    artworkFormat: "portrait",
    audioUrl: hopeAudio.url,
    duration: 133.322,
    cues: hopeCues,
  },
  {
    id: "prayer-flourish",
    category: "Esperança",
    title: "Que eu possa florescer de novo",
    moment: "Para continuar florescendo",
    theme: "Esperança e vida",
    description: "Cuidar das próprias raízes, acolher o tempo de crescer e abrir espaço para a vida com liberdade, ternura e Deus por perto.",
    image: flourishImage.url,
    imageAlt: "Mãos cuidando da terra em torno de um broto verde iluminado",
    artworkFormat: "portrait",
    audioUrl: flourishAudio.url,
    duration: 171.776,
    cues: flourishCues,
  },
  {
    id: "prayer-closeness",
    category: "Fé",
    title: "Deus, quero estar mais perto de Ti",
    moment: "Para me aproximar de Deus",
    theme: "Fé e presença de Deus",
    description: "Estar com Deus pelo amor de quem Ele é. Um encontro de confiança, entrega e gratidão pela Sua presença.",
    image: closenessImage.url,
    imageAlt: "Uma vela acesa em um recanto de pedra e madeira escura",
    artworkFormat: "portrait",
    audioUrl: closenessAudio.url,
    duration: 142.885,
    cues: closenessCues,
  },
  {
    id: "prayer-trust",
    category: "Fé",
    title: "Deus, em Ti eu confio",
    moment: "Para confiar e entregar a Deus",
    theme: "Fé e confiança",
    description: "Deus é fiel. Entregar o coração, cuidar do que nos cabe e aprender a confiar sem ter todas as respostas.",
    image: trustImage.url,
    imageAlt: "Duas mãos abertas em repouso sobre o colo, com tecido claro e luz suave",
    artworkFormat: "portrait",
    audioUrl: trustAudio.url,
    duration: 166.860,
    cues: trustCues,
  },
];

export function getPrayerHighlight(now = new Date()) {
  // Brasília (UTC-3), independentemente do fuso do aparelho.
  const brt = new Date(now.getTime() - 3 * 60 * 60 * 1000);
  const hour = brt.getUTCHours();
  const morning = hour >= 5 && hour < 12;
  const night = hour >= 18 || hour < 5;
  const candidates = PRAYERS.filter((prayer) => morning
    ? prayer.category === "Manhã"
    : night ? prayer.category === "Noite" : prayer.category !== "Manhã" && prayer.category !== "Noite");
  // A madrugada mantém a oração da noite anterior até às 5h.
  const day = Math.floor((brt.getTime() - (hour < 5 ? 86400000 : 0)) / 86400000);
  const index = candidates.length ? ((day % candidates.length) + candidates.length) % candidates.length : 0;
  return {
    prayer: candidates[index] ?? PRAYERS[0],
    label: morning ? "Para começar o dia com Deus" : night ? "Para esta noite" : "Um respiro de fé",
  };
}

// Pedido de reprodução vindo de outra área (ex.: Hoje); Orações consome ao montar ou ao receber o evento.
let pendingPrayerId: string | null = null;
export function requestPrayerPlayback(id: string) {
  pendingPrayerId = id;
  window.dispatchEvent(new Event("aura:play-prayer"));
}
export function takeRequestedPrayer(): string | null {
  const id = pendingPrayerId;
  pendingPrayerId = null;
  return id;
}
// Oração da noite com áudio reproduzível, estável durante a noite (inclui madrugada).
export function getNightPrayer(now = new Date()) {
  const candidates = PRAYERS.filter((p) => p.category === "Noite" && Boolean(p.audioUrl));
  if (!candidates.length) return null;
  const brt = new Date(now.getTime() - 3 * 3600000);
  const day = Math.floor((brt.getTime() - (brt.getUTCHours() < 12 ? 86400000 : 0)) / 86400000);
  return candidates[((day % candidates.length) + candidates.length) % candidates.length];
}
