import { useSearchParams } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { ReactivationContent } from '@/components/portal/RetentionOfferDialog';
import { ReactivationPageShell } from '@/components/portal/ReactivationPageShell';
export default function Reactivation() {
  const [params] = useSearchParams();
  return <ReactivationPageShell><Helmet><title>Retomar seu plano | Olá Aura</title><meta name="robots" content="noindex,nofollow" /></Helmet>
    <h1 className="text-3xl font-extrabold leading-tight">Que bom ter você de volta</h1>
    <p className="mb-7 mt-3 text-base leading-relaxed text-muted-foreground">Confira seu plano e as condições para continuar suas conversas e encontros com a AURA.</p>
    <ReactivationContent code={params.get('r') || undefined} appearance="page" />
  </ReactivationPageShell>;
}
