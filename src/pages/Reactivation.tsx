import { useSearchParams, Link } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { ReactivationContent } from '@/components/portal/RetentionOfferDialog';
export default function Reactivation() {
  const [params] = useSearchParams();
  return <main className="portal-area-page min-h-screen bg-background text-foreground"><Helmet><title>Retomar seu plano | Olá Aura</title><meta name="robots" content="noindex,nofollow" /></Helmet><section className="mx-auto max-w-md px-5 py-10"><Link className="font-display text-xl text-primary" to="/meu-espaco">Olá Aura</Link><h1 className="mt-8 font-display text-3xl">Que bom ter você de volta</h1><p className="mt-3 mb-8 text-muted-foreground">Confira seu plano e as condições para continuar suas conversas e encontros com a AURA.</p><ReactivationContent code={params.get('r') || undefined} /></section></main>;
}
