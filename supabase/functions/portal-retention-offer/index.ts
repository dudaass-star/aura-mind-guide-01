import { currentWinbackOffer } from '../_shared/current-winback-offer.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.4';
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { z } from 'npm:zod@3';
import { readWinbackContext } from '../_shared/winback-context.ts';
import { createRetentionOffer, findRetentionOfferByCode, recordRetentionOfferEvent } from '../_shared/retention-offers.ts';
import { PIX_PLAN_PRICES } from '../_shared/pix-plan-prices.ts';
import { offerValueCents, retentionBillingCycle, reactivationDiscountDuration } from '../_shared/retention-prices.ts';
const input = z.object({ action: z.enum(['current', 'stop', 'existing']).default('current'), code: z.string().min(20).max(200).optional() }).strict();
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Método inválido' }, 405);
  try {
    const parsed = input.safeParse(await req.json());
    if (!parsed.success) return json({ error: 'Dados inválidos' }, 400);
    const url = Deno.env.get('SUPABASE_URL'); const service = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    if (!url || !service) return json({ error: 'Serviço indisponível' }, 503);
    const db = createClient(url, service);
    if (parsed.data.action === 'existing') {
      const jwt = req.headers.get('Authorization')?.replace(/^Bearer\s+/i,'') || '';
      const { data, error } = await db.auth.getClaims(jwt);
      if (error || typeof data?.claims?.sub !== 'string' || data.claims.role !== 'authenticated') return json({ error: 'Entre no App para continuar.' },401);
      const userId = data.claims.sub;
      const context = await readWinbackContext(db,userId);
      if (!context) return json({ offer: null });
      const offer = await currentWinbackOffer(db,userId,{plan:context.profile.plan,gateway:context.profile.card_gateway});
      if (!offer || offer.plan !== context.profile.plan || offer.gateway !== context.profile.card_gateway) return json({ offer: null });
      return json({ offer: { code: offer.code, origin: offer.origin } });
    }
    let offer = parsed.data.code ? await findRetentionOfferByCode(db, parsed.data.code) : null;
    if (parsed.data.code && !offer) return json({ error: 'Este convite expirou. Entre no App para conferir suas opções.' }, 410);
    let userId = offer?.profile_user_id;
    if (!userId) {
      const jwt = req.headers.get('Authorization')?.replace(/^Bearer\s+/i, '') || '';
      const { data, error } = await db.auth.getClaims(jwt);
      if (error || typeof data?.claims?.sub !== 'string' || data.claims.role !== 'authenticated') return json({ error: 'Entre no App para continuar.' }, 401);
      userId = data.claims.sub;
    }
    if (parsed.data.action === 'stop') {
      const { error } = await db.from('profiles').update({ winback_opted_out_at: new Date().toISOString() }).eq('user_id', userId);
      if (error) throw error;
      return json({ stopped: true });
    }
    const context = await readWinbackContext(db, userId);
    if (!context) return json({ eligible: false });
    const { profile, tier } = context;
    if (!['essencial', 'direcao', 'transformacao'].includes(profile.plan) || !['woovi', 'stripe'].includes(profile.card_gateway)) return json({ error: 'Seu plano precisa de uma conferência da equipe. Abra Ajuda e suporte no App.' }, 409);
    const billing = retentionBillingCycle(tier, profile.card_gateway === 'stripe' ? 'monthly' : profile.billing_cycle || 'monthly');
    const full = PIX_PLAN_PRICES[profile.plan]?.[billing];
    if (!full) return json({ error: 'Ciclo indisponível.' }, 409);
    const amount = offer ? offer.amount_cents ?? offerValueCents(offer.tier, full) : offerValueCents(tier, full);
    if (offer && ['paid', 'applied', 'declined', 'failed'].includes(offer.status)) return json({ eligible: false });
    let code = parsed.data.code;
    if (!offer) { const reusable = await currentWinbackOffer(db,userId,{plan:profile.plan,gateway:profile.card_gateway}); if (reusable && reusable.plan === profile.plan && reusable.gateway === profile.card_gateway) { offer = await findRetentionOfferByCode(db,reusable.code); code = reusable.code; } }
    if (!offer) {
      const created = await createRetentionOffer(db, { profileUserId: userId, profileId: profile.id, phone: profile.phone, email: profile.email, gateway: profile.card_gateway, tier, plan: profile.plan, billingCycle: billing, amountCents: amount, origin: 'app_winback', channel: 'app', metadata: tier === 'discount_30' ? { discount_duration: 'permanent' } : {}, expiresInHours: 168 });
      code = created.code;
    } else await recordRetentionOfferEvent(db, offer.id, 'opened', 'reactivation_page');
    return json({ eligible: true, tier: offer?.tier || tier, amountCents: amount, billing: offer?.billing_cycle || billing, code, discountDuration: offer ? reactivationDiscountDuration(offer) : 'permanent', gateway: profile.card_gateway, plan: profile.plan });
  } catch { return json({ error: 'Não conseguimos carregar sua opção de retorno. Tente novamente.' }, 500); }
});
