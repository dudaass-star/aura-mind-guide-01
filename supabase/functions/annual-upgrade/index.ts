import { createClient } from 'npm:@supabase/supabase-js@2';
import { corsHeaders } from 'npm:@supabase/supabase-js@2.120.0/cors';
import { z } from 'npm:zod@3.25.76';
import { authenticateCronRequest } from '../_shared/cron-auth.ts';
import { readAnnualOffer, readAnnualContext, scanAnnualOffers } from '../_shared/annual-upgrade.ts';
import { annualEligible } from '../_shared/annual-upgrade-rules.ts';

const Body = z.object({ action: z.enum(['get', 'check', 'dismiss', 'view', 'campaign']), offerId: z.string().uuid().optional() }).strict();
const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);
  try {
    const parsed = Body.safeParse(await req.json().catch(() => ({})));
    if (!parsed.success) return json({ error: 'invalid_request' }, 400);
    const { action, offerId } = parsed.data;
    const url = Deno.env.get('SUPABASE_URL')!;
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
    const authHeader = req.headers.get('Authorization') || '';
    if (action === 'campaign') {
      const failure = authenticateCronRequest(req);
      if (failure) return json({ error: 'auth_required' }, failure.status);
    } else if (!authHeader.startsWith('Bearer ')) return json({ error: 'auth_required' }, 401);
    const auth = createClient(url, anonKey, { auth: { persistSession: false } });
    const claims = action !== 'campaign' ? await auth.auth.getClaims(authHeader.slice(7)) : null;
    const userId = claims?.data?.claims?.sub;
    if (action !== 'campaign' && (claims?.error || typeof userId !== 'string')) return json({ error: 'auth_required' }, 401);
    const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
    if (action === 'campaign') {
      return json({ examined: await scanAnnualOffers(admin) });
    }
    if (action === 'get') return json(await readAnnualOffer(admin, userId as string));
    if (action === 'check') return json({ eligible: annualEligible(await readAnnualContext(admin, userId as string)) });
    if (!offerId) return json({ error: 'offer_required' }, 400);
    const { data, error } = await admin.rpc('manage_annual_upgrade', { _user_id: userId, _action: action, _offer_id: offerId });
    if (error) throw error;
    return json(data);
  } catch (error) {
    console.error('Falha no convite anual:', error instanceof Error ? error.message : 'erro interno');
    return json({ error: 'annual_offer_unavailable' }, 500);
  }
});