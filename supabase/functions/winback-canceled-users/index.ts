// Recuperação somente após o cancelamento definitivo e o fim do acesso pago.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.4';
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { z } from 'npm:zod@3';
import { routeNotification } from '../_shared/notification-router.ts';
import { sendProactive } from '../_shared/whatsapp-provider.ts';
import { readWinbackContext } from '../_shared/winback-context.ts';
import { canFallback, winbackMessage } from '../_shared/winback-policy.ts';
import { createRetentionOffer, recordRetentionOfferEvent } from '../_shared/retention-offers.ts';
import { PIX_PLAN_PRICES } from '../_shared/pix-plan-prices.ts';
import { offerValueCents, retentionBillingCycle } from '../_shared/retention-prices.ts';
import { isTrustedWinbackRequest } from './auth.ts';
const input = z.object({ mode: z.enum(['daily', 'weekly']).default('daily'), dry_run: z.boolean().default(false), only_user_id: z.string().uuid().optional(), triggered_at: z.string().optional() }).strict();
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  const url = Deno.env.get('SUPABASE_URL'); const service = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!url || !service) return json({ error: 'Serviço indisponível' }, 503);
  const parsed = input.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return json({ error: 'Dados inválidos' }, 400);
  const { mode, dry_run, only_user_id } = parsed.data;
  if (!isTrustedWinbackRequest(req, service)) {
    const authDb = createClient(url, service);
    const jwt = req.headers.get('Authorization')?.replace(/^Bearer\s+/i, '') || '';
    const { data: claims, error: claimsError } = await authDb.auth.getClaims(jwt);
    const sub = claims?.claims?.sub;
    if (claimsError || typeof sub !== 'string' || !dry_run) return json({ error: 'Acesso não autorizado' }, 401);
    const { data: admin, error } = await authDb.rpc('has_role', { _user_id: sub, _role: 'admin' });
    if (error || !admin) return json({ error: 'Acesso não autorizado' }, 403);
  }
  const now = new Date(); const brt = new Date(now.getTime() - 3 * 3600000);
  if (!dry_run && (brt.getUTCHours() < 8 || brt.getUTCHours() >= 22)) return json({ skipped: 'quiet_hours' });
  if (mode === 'weekly' && !dry_run && (brt.getUTCDay() !== 0 || brt.getUTCHours() !== 20)) return json({ skipped: 'outside_weekly_window' });
  const db = createClient(url, service);
  const results: { stage?: string; outcome: string }[] = [];
  try {
    // Preserva a conclusão de cancelamentos pedidos com período pago encerrado.
    if (!dry_run && mode === 'daily') {
      const { data: expired, error } = await db.from('profiles').select('id,canceled_at,plan_expires_at').eq('status', 'canceling').lte('plan_expires_at', now.toISOString()).limit(500);
      if (error) throw error;
      for (const p of expired || []) await db.from('profiles').update({ status: 'canceled', canceled_at: p.canceled_at || p.plan_expires_at }).eq('id', p.id).eq('status', 'canceling');
    }
    let query = db.from('profiles').select('user_id').eq('status', 'canceled').is('winback_opted_out_at', null).order('id');
    if (only_user_id) query = query.eq('user_id', only_user_id);
    // Paginação explícita: não perde clientes após o limite padrão da API.
    for (let offset = 0; offset < 10000; offset += 200) {
      const { data: candidates, error } = await query.range(offset, offset + 199);
      if (error) throw error;
      if (!candidates?.length) break;
      for (const c of candidates) {
        if (!c.user_id) continue;
        const ctx = await readWinbackContext(db, c.user_id);
        if (!ctx || ctx.end === null) continue;
        const p = ctx.profile; const age = (now.getTime() - ctx.end) / 86400000;
        if (p.last_user_message_at && now.getTime() - Date.parse(p.last_user_message_at) < 86400000) continue;
        if (!['essencial', 'direcao', 'transformacao'].includes(p.plan) || !['woovi', 'stripe'].includes(p.card_gateway)) continue;
        if (mode === 'weekly' ? age < 31 : age < 3 || age > 35) continue;
        const stage = mode === 'weekly' ? 'weekly' : ctx.stage;
        const dayKey = brt.toISOString().slice(0, 10);
        const idempotencyKey = `winback:${ctx.end}:${stage}${mode === 'weekly' ? ':' + dayKey : ''}`;
        const { data: existing, error: deliveryError } = await db.from('notification_deliveries').select('id,status,selected_channel,metadata,updated_at').eq('idempotency_key', `${p.user_id}:${idempotencyKey}`).maybeSingle();
        if (deliveryError) throw deliveryError;
        if (existing && existing.status !== 'failed') continue;
        if (mode === 'daily' && p[`winback_${stage}_sent_at`] && !existing) continue;
        if (dry_run) { results.push({ stage, outcome: 'eligible_dry_run' }); continue; }
        const billing = retentionBillingCycle(ctx.tier, p.card_gateway === 'stripe' ? 'monthly' : p.billing_cycle || 'monthly');
        const full = PIX_PLAN_PRICES[p.plan]?.[billing];
        if (!full) continue;
        const offer = await createRetentionOffer(db, { profileUserId: p.user_id, profileId: p.id, phone: p.phone, email: p.email, gateway: p.card_gateway, tier: ctx.tier, plan: p.plan, billingCycle: billing, amountCents: offerValueCents(ctx.tier, full), origin: `winback_${stage}`, reason: ctx.segment, channel: 'app', metadata: ctx.tier === 'discount_30' ? { discount_duration: 'permanent' } : {}, expiresInHours: 168 });
        const msg = winbackMessage(ctx.stage, ctx.segment, ctx.tier, p.name || '', `https://olaaura.com.br/reativar?r=${offer.code}`, offerValueCents(ctx.tier, full), full);
        const result = await routeNotification(db, { userId: p.user_id, phone: p.phone || undefined, idempotencyKey, category: 'engagement', type: `winback_${stage}` as 'winback_d3' | 'winback_d14' | 'winback_d30' | 'winback_weekly', firstName: p.name || undefined, path: mode === 'weekly' ? '/meu-espaco?tab=conversar&open=1' : `/reativar?r=${offer.code}`, whatsappText: msg, whatsappCategory: 'reconnect', fallback: mode === 'weekly' ? 'none' : 'whatsapp', expiresAt: new Date(now.getTime() + 7 * 86400000).toISOString() });
        if (result.success && ['push', 'whatsapp'].includes(result.channel)) {
          await recordRetentionOfferEvent(db, offer.id, 'sent', `winback_${stage}`);
          if (mode === 'daily') await db.from('profiles').update({ [`winback_${stage}_sent_at`]: now.toISOString() }).eq('id', p.id);
        }
        results.push({ stage, outcome: result.reason || result.channel });
      }
      if (candidates.length < 200) break;
    }
    // A alternativa usa a mesma oferta, apenas após 48h e sem abertura/interação.
    if (mode === 'daily') {
      const { data: deliveries, error } = await db.from('notification_deliveries').select('id,user_id,metadata,status,updated_at').eq('selected_channel', 'push').eq('status', 'sent').in('notification_type', ['winback_d3', 'winback_d14', 'winback_d30']).lte('updated_at', new Date(now.getTime() - 48 * 3600000).toISOString()).limit(500);
      if (error) throw error;
      for (const d of deliveries || []) {
        if (only_user_id && d.user_id !== only_user_id) continue;
        const m = d.metadata as Record<string, string> | null;
        if (!m?.fallback_text || m.fallback_sent_at || !m.offer_sent_at) continue;
        const ctx = await readWinbackContext(db, d.user_id);
        if (!ctx || !ctx.profile.phone || !canFallback(m.offer_sent_at, false, ctx.profile.last_user_message_at, now.getTime())) continue;
        if (now.getTime() - Date.parse(m.offer_sent_at) >= 7 * 86400000) continue;
        const { count, error: eventError } = await db.from('push_notification_events').select('id', { count: 'exact', head: true }).eq('delivery_id', d.id).eq('event_type', 'opened');
        if (eventError) throw eventError;
        if (count) continue;
        if (dry_run) { results.push({ outcome: 'fallback_dry_run' }); continue; }
        const claimedMetadata = { ...m, fallback_sent_at: now.toISOString() };
        const { data: claimed } = await db.from('notification_deliveries').update({ metadata: claimedMetadata }).eq('id', d.id).eq('status', 'sent').eq('updated_at', d.updated_at).select('id').maybeSingle();
        if (!claimed) continue;
        const result = await sendProactive(ctx.profile.phone, m.fallback_text, 'reconnect', d.user_id);
        if (!result.success) await db.from('notification_deliveries').update({ metadata: { ...m, fallback_error: true } }).eq('id', d.id);
        results.push({ outcome: result.success ? 'fallback_sent' : 'fallback_failed' });
      }
    }
    return json({ dry_run, processed: results.length, results });
  } catch { return json({ error: 'Falha ao verificar recuperação. Nenhum acesso foi ampliado.' }, 500); }
});
