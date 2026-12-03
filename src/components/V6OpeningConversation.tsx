import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { checkoutHref, trackLandingCta } from '@/lib/landing-analytics';
import portrait from '@/assets/aura-fundo-lavanda.png.asset.json';

const identifications = [
  'Cuidar de tudo e se deixar sempre por último',
  'Dizer sim pra agradar e acabar se anulando',
  'Saber que algo precisa mudar, mas se sentir sem saída',
  'Por fora parecer bem, mas por dentro estar no limite',
];

export default function V6OpeningConversation() {
  return <div className="v6-product-stage">
    <div className="v6-stage-lines" aria-hidden="true" />
    <div className="v6-opening-interface">
      <div className="v6-opening-intro"><img src={portrait.url} alt="Aura" /><p>Um novo olhar começa<br />com uma conversa.</p></div>
      <p className="v6-opening-bridge">Pessoas que também cansaram de carregar tudo sozinhas:</p>
      <ul className="v6-identifications">
        {identifications.map(text => <li key={text}>{text}</li>)}
      </ul>
      <div className="v6-opening-actions">
        <Button asChild className="v6-cta v6-opening-start"><Link to={checkoutHref('hero', 'v6')} onClick={() => trackLandingCta('hero', 'Dê o primeiro passo por você', 'v6')}>Dê o primeiro passo por você<ArrowRight /></Link></Button>
      </div>
    </div>
  </div>;
}
