import { ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import V6Media from '@/components/V6Media';

type DetailId = 'conversa' | 'voz' | 'encontro' | 'percurso' | 'autocuidado';
export type V6DetailMedia = Record<DetailId, { src: string; poster: string }>;

const details: { id: DetailId; kicker: string; title: string; text: string; note?: string }[] = [
  { id: 'conversa', kicker: 'Um lugar para se abrir.', title: 'Você não precisa fingir que está tudo bem.', text: 'A conversa que você evita. A dúvida que volta. O que ninguém percebe. Fale com a AURA por texto ou áudio e explore o que isso significa para você.' },
  { id: 'voz', kicker: 'Uma conversa que acompanha você.', title: 'Uma voz para ouvir. Palavras para reler.', text: 'Escute a resposta na voz da AURA ou abra “Ler mensagem” quando preferir silêncio. A mesma mensagem, sem precisar dar play.' },
  { id: 'encontro', kicker: '45 minutos para olhar com profundidade.', title: 'Não fica só no que aconteceu.', text: 'A AURA faz perguntas, conecta o que você conta e ajuda a investigar a origem de padrões. Uma sessão estruturada para explorar outras perspectivas e encontrar uma direção possível.', note: 'Acolhimento · Exploração · Origem · Aprofundamento · Ação e direção' },
  { id: 'percurso', kicker: 'Sua história tem continuidade.', title: 'Volte ao que fez sentido para você.', text: 'Revisite os resumos dos encontros e as reflexões que você escolheu guardar. Seu percurso reúne esses momentos para você reconhecer o que mudou e o que ainda quer explorar.' },
  { id: 'autocuidado', kicker: 'E mais um cuidado, além das conversas.', title: 'Renove suas forças. Reserve um momento só seu.', text: 'Orações e meditações guiadas na voz da AURA também fazem parte da Olá Aura. Um cuidado a mais para a sua rotina, com palavras que acompanham o áudio.', note: 'Em destaque: Deus, renova minhas forças.' },
];

export default function V6Brushstrokes({ media }: { media: V6DetailMedia }) {
  return <section id="recursos" className="v6-brushstrokes"><div className="v6-wrap">
    {details.map(detail => <article key={detail.id} id={`recorte-${detail.id}`} className={`v6-brushstroke ${detail.id === 'autocuidado' ? 'v6-brushstroke-plus' : ''}`}>
      <div className="v6-brushstroke-copy v6-reveal"><p className="v6-kicker">{detail.kicker}</p><h2>{detail.title}</h2>
        <p className="v6-lede">{detail.text}</p>
        {detail.note && <p className="v6-method-note">{detail.note}</p>}
        <Button asChild variant="link" className="p-0 h-auto text-base"><a href="#planos">Encontre seu ritmo<ArrowRight className="h-4 w-4" /></a></Button>
      </div>
      <V6Media src={media[detail.id].src} poster={media[detail.id].poster} label={detail.id === 'autocuidado' ? 'oração Deus, renova minhas forças' : `recorte de ${detail.id}`} />
    </article>)}
  </div></section>;
}