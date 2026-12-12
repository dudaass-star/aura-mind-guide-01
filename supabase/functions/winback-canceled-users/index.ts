import { weeklyCadence, post30Kind, winbackWhatsappAllowed } from '../_shared/winback-cadence.ts';
import { currentWinbackOffer } from '../_shared/current-winback-offer.ts';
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
  if (mode === 'weekly' && !dry_run && (brt.getUTCDay() !== 0 || (brt.getUTCHours() !== 20 || brt.getUTCMinutes() < 30))) return json({ skipped: 'outside_weekly_window' });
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
    for (let offset = 0; offset < 10000; offset += 200) {
      const { data: candidates, error } = await query.range(offset, offset + 199);
      if (error) throw error;
      if (!candidates?.length) break;
      for (const c of candidates) {
        if (!c.user_id) continue;
        const ctx = await readWinbackContext(db, c.user_id, mode === 'daily');
        if (!ctx || ctx.end === null) continue;
        const p = ctx.profile; const age = (now.getTime() - ctx.end) / 86400000;
        if (!['essencial', 'direcao', 'transformacao'].includes(p.plan) || !['woovi', 'stripe'].includes(p.card_gateway)) continue;
        const { data: history, error: historyError } = await db.from('notification_deliveries').select('id,status,notification_type,created_at,metadata,path').eq('user_id',p.user_id).gte('created_at',new Date(ctx.end).toISOString()).like('notification_type','winback_%').order('created_at',{ascending:false}).limit(200);
        if (historyError) throw historyError;
        const rows = history || [];
        const dayKey = brt.toISOString().slice(0,10);
        let stage: string;
        let copy: { title: string; body: string } | undefined;
        let tier = ctx.tier;
        if (ctx.segment === 'excluded') {
          if (mode !== 'daily' || age < 30 || age > 60) continue;
          stage = 'product_news';
          copy = { title: 'Novidades na Olá Aura', body: 'Conheça as novas orações na voz da AURA. Toque para explorar.' };
        } else if (mode === 'weekly') {
          if (age < 31) continue;
          const {count: weeklyCount,error: weeklyError} = await db.from('notification_deliveries').select('id',{count:'exact',head:true}).eq('user_id',p.user_id).eq('notification_type','winback_weekly').gte('created_at',new Date(ctx.end).toISOString()).in('status',['sent','opened','converted']);
          if(weeklyError) throw weeklyError;
          const cadence = weeklyCadence(rows.filter((r: any) => r.notification_type === 'winback_weekly'),now.getTime(),weeklyCount ?? undefined);
          if (!cadence.due || rows.some((r:any) => ['sent','opened','converted'].includes(r.status) && new Date(Date.parse(r.created_at)-10800000).toISOString().slice(0,10) === dayKey)) continue;
          stage = 'weekly'; copy = { title: 'Um convite para você', body: cadence.copy };
        } else {
          const special = post30Kind(age,now,rows.some((r:any)=>r.notification_type==='winback_d60'),rows.some((r:any)=>r.notification_type==='winback_january' && new Date(Date.parse(r.created_at)-10800000).getUTCFullYear()===brt.getUTCFullYear()));
          if (special) { stage = special; tier = special === 'd60' ? 'lite' : ctx.tier; }
          else { if (age < 3 || age > 35) continue; stage = ctx.stage; }
        }
        if (stage !== 'd60' && p.last_user_message_at && now.getTime()-Date.parse(p.last_user_message_at)<86400000) continue;
        if (['d60','january'].includes(stage) && rows.some((r:any)=>['sent','opened','converted','scheduled'].includes(r.status) && new Date(Date.parse(r.created_at)-10800000).toISOString().slice(0,10)===dayKey)) continue;
        const keySuffix = stage === 'weekly' ? ':'+dayKey : stage === 'january' ? ':'+brt.getUTCFullYear() : '';
        const idempotencyKey = `winback:${ctx.end}:${stage}${keySuffix}`;
        const { data: existing, error: deliveryError } = await db.from('notification_deliveries').select('id,status').eq('idempotency_key',`${p.user_id}:${idempotencyKey}`).maybeSingle();
        if (deliveryError) throw deliveryError;
        // Novidades e marcos novos não repetem falhas; régua antiga mantém sua retentativa.
        if (existing && (existing.status !== 'failed' || ['weekly','product_news','d60','january'].includes(stage))) continue;
        if (['d3','d14','d30'].includes(stage) && p[`winback_${stage}_sent_at`] && !existing) continue;
        if (dry_run) { results.push({ stage, outcome: 'eligible_dry_run' }); continue; }
        let path = stage === 'product_news' ? '/meu-espaco?tab=oracoes' : '/meu-espaco?tab=conversar&open=1';
        let msg = ''; let offerId: string | null = null;
        if (!['weekly','product_news'].includes(stage)) {
          const billing = retentionBillingCycle(tier,p.card_gateway === 'stripe' ? 'monthly' : p.billing_cycle || 'monthly');
          const full = PIX_PLAN_PRICES[p.plan]?.[billing]; if (!full) continue;
          const reusable = await currentWinbackOffer(db,p.user_id,{plan:p.plan,gateway:p.card_gateway,...(stage==='d60'?{tier:'lite'}:{})});
          const offer = reusable && reusable.plan === p.plan && reusable.gateway === p.card_gateway && (stage !== 'd60' || reusable.tier === 'lite') ? reusable : await createRetentionOffer(db,{profileUserId:p.user_id,profileId:p.id,phone:p.phone,email:p.email,gateway:p.card_gateway,tier,plan:p.plan,billingCycle:billing,amountCents:offerValueCents(tier,full),origin:`winback_${stage}`,reason:ctx.segment,channel:'app',metadata:tier==='discount_30'?{discount_duration:'permanent'}:{},expiresInHours:168});
          offerId = offer.id; path = `/reativar?r=${offer.code}`;
          msg = winbackMessage(stage === 'd60' ? 'd30' : ctx.stage,ctx.segment,tier,p.name||'',`https://olaaura.com.br${path}`,offerValueCents(tier,full),full);
          if (stage === 'd60') copy = { title: 'Um convite para voltar', body: 'Conheça o Plano Lite por R$ 19,90/mês. Toque para conferir.' };
          if (stage === 'january') copy = { title: 'Um novo ano, no seu ritmo', body: 'Confira seu convite de volta à Olá Aura.' };
        }
        const result = await routeNotification(db,{userId:p.user_id,phone:p.phone||undefined,idempotencyKey,category:'engagement',type:`winback_${stage}` as any,firstName:p.name||undefined,path,whatsappText:msg,whatsappCategory:'reconnect',pushCopy:copy,noPushOnlyWhatsapp:stage==='d60',fallback:['weekly','product_news','january'].includes(stage)?'none':'whatsapp',expiresAt:new Date(stage==='weekly' ? Date.parse(dayKey+'T23:59:59-03:00') : stage==='january' ? Date.parse(brt.getUTCFullYear()+'-01-08T00:00:00-03:00') : now.getTime()+7*86400000).toISOString()});
        if (result.success && ['push','whatsapp'].includes(result.channel)) {
          if (offerId) await recordRetentionOfferEvent(db,offerId,'sent',`winback_${stage}`);
          if (['d3','d14','d30'].includes(stage)) await db.from('profiles').update({[`winback_${stage}_sent_at`]:now.toISOString()}).eq('id',p.id);
        }
        results.push({ stage,outcome:result.reason||result.channel });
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
        if (!ctx || !winbackWhatsappAllowed((now.getTime()-(ctx.end || now.getTime()))/86400000,'d30',false) || !ctx.profile.phone || !canFallback(m.offer_sent_at, false, ctx.profile.last_user_message_at, now.getTime())) continue;
        if (now.getTime() - Date.parse(m.offer_sent_at) >= 7 * 86400000) continue;
        const { count, error: eventError } = await db.from('push_notification_events').select('id', { count: 'exact', head: true }).eq('delivery_id', d.id).eq('event_type', 'opened');
        if (eventError) throw eventError;
        if (count) continue;
        if (dry_run) { results.push({ outcome: 'fallback_dry_run' }); continue; }
        const claimedMetadata = { ...m, fallback_sent_at: now.toISOString(), fallback_kind: 'after_48h' };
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
