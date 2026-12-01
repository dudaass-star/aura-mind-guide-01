import { Link } from 'react-router-dom';
import type { ReactNode } from 'react';
import logoOlaAura from '@/assets/logo-ola-aura-horizontal.png';
import '@fontsource/nunito/400.css';
import '@fontsource/nunito/600.css';
import '@fontsource/nunito/700.css';
import '@fontsource/nunito/800.css';
import '@/styles/reactivation-theme.css';

export function ReactivationPageShell({ children }: { children: ReactNode }) {
  return <div className="reactivation-page min-h-screen">
    <header className="flex justify-center border-b border-border bg-card px-5 py-5">
      <Link to="/meu-espaco" aria-label="Olá Aura — voltar ao App">
        <img src={logoOlaAura} alt="Olá Aura" className="return-logo" />
      </Link>
    </header>
    <main className="mx-auto w-full max-w-lg px-5 pb-10 pt-8 sm:pt-12">{children}</main>
  </div>;
}