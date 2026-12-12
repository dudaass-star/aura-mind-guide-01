// A consulta reaproveita o código já enviado; nunca cria oferta ou expõe hash como código.
export async function currentWinbackOffer(db: any, userId: string, expected?: {plan: string; gateway: string; tier?: string}) {
  const { data: offers, error } = await db.from('retention_offers').select('id,public_code_hash,plan,gateway,tier,origin,expires_at').eq('profile_user_id',userId).in('status',['created','sent','delivered','opened','accepted','payment_pending']).gt('expires_at',new Date().toISOString()).order('created_at',{ascending:false}).limit(100);
  if (error) throw error;
  const { data: deliveries, error: deliveryError } = await db.from('notification_deliveries').select('path').eq('user_id',userId).like('notification_type','winback_%').order('created_at',{ascending:false}).limit(100);
  if (deliveryError) throw deliveryError;
  for (const o of offers || []) {
    if (expected && (o.plan !== expected.plan || o.gateway !== expected.gateway || (expected.tier && o.tier !== expected.tier))) continue;
    if (!o.origin.startsWith('winback_') && o.origin !== 'app_winback') continue;
    for (const d of deliveries || []) {
      const code = new URL(d.path,'https://olaaura.com.br').searchParams.get('r');
      if (!code) continue;
      const bytes = await crypto.subtle.digest('SHA-256',new TextEncoder().encode(code));
      const hash = Array.from(new Uint8Array(bytes)).map(b => b.toString(16).padStart(2,'0')).join('');
      if (hash === o.public_code_hash) return { ...o, code };
    }
  }
  return null;
}
