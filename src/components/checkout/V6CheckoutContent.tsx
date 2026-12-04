import { Link } from "react-router-dom";
import { Check, Lock, ShieldCheck } from "lucide-react";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { V6_QUESTIONS, V6_STORIES } from "@/lib/v6-public-content";

export function V6CheckoutContent() {
  return <div className="ck-v6-content">
    <section aria-labelledby="ck-v6-stories-title">
      <h2 id="ck-v6-stories-title">Quem já começou.</h2>
      <div className="ck-v6-stories" role="region" aria-label="Depoimentos de quem já começou" tabIndex={0}>
        {V6_STORIES.map(story => <figure className="v6-story" key={story.name}>
          <blockquote><h3>“{story.title}”</h3><p>{story.text}</p></blockquote>
          <figcaption>{story.name}</figcaption>
        </figure>)}
      </div>
    </section>
    <section className="ck-v6-questions" aria-labelledby="ck-v6-questions-title">
      <p className="v6-kicker">Antes de começar.</p>
      <h2 id="ck-v6-questions-title">Vamos tirar suas dúvidas.</h2>
      <Accordion type="single" collapsible>
        {V6_QUESTIONS.map(([q, a], i) => <AccordionItem key={q} value={`checkout-v6-${i}`} className="border-border">
          <AccordionTrigger className="text-left text-base py-5 hover:no-underline">{q}</AccordionTrigger>
          <AccordionContent className="text-sm text-muted-foreground leading-relaxed pb-5">
            {a}{i === V6_QUESTIONS.length - 1 && <Link to="/privacidade" className="mt-3 block text-foreground underline underline-offset-4">Leia a política de privacidade</Link>}
          </AccordionContent>
        </AccordionItem>)}
      </Accordion>
    </section>
  </div>;
}

interface SummaryProps {
  planName: string;
  cycleLabel: string;
  todayAmount: string;
  nextChargeLabel: string;
  benefits: string[];
}

export function V6CheckoutSummary({ planName, cycleLabel, todayAmount, nextChargeLabel, benefits }: SummaryProps) {
  return <aside className="ck-v6-summary lg:sticky lg:top-8" aria-label="Seu pedido">
    <p className="v6-kicker">Seu espaço começa aqui.</p>
    <h2>{planName}</h2>
    <p className="text-sm text-muted-foreground mt-2">{cycleLabel}</p>
    <div className="ck-v6-summary-price"><span className="text-sm">Cobrado hoje</span><strong>R$ {todayAmount}</strong></div>
    <p className="text-sm leading-relaxed text-muted-foreground">{nextChargeLabel}</p>
    <ul className="my-6 space-y-3">{benefits.map(b => <li key={b} className="flex items-start gap-2 text-sm leading-relaxed"><Check className="h-4 w-4 shrink-0 text-primary mt-1" /><span>{b}</span></li>)}</ul>
    <p className="ck-v6-summary-note"><ShieldCheck className="h-5 w-5 shrink-0" />Gerencie e cancele a assinatura pelo aplicativo. Seu acesso continua até o fim do período pago.</p>
    <Link to="/privacidade" className="mt-5 flex items-center gap-2 text-sm text-muted-foreground underline underline-offset-4"><Lock className="h-4 w-4" />Conversas com acesso restrito</Link>
  </aside>;
}