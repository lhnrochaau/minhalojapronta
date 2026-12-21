// Receptor do webhook do Stripe -> Meta Conversions API (Purchase) da Loja Pronta.
// Função serverless (Vercel/Netlify/Cloudflare-style: export default (req,res)). SEM dependências, Node 18+.
// NÃO está publicada e nenhum endpoint foi criado no Stripe (22/12/2026).
//
// Variáveis de ambiente (nenhuma vai para o git):
//   STRIPE_WEBHOOK_SECRET   whsec_... do endpoint criado no Stripe
//   META_CAPI_TOKEN         token de Conversions API gerado para a Loja Pronta (NÃO usar o do Júlio Victor)
//   META_PIXEL_ID           1111355598055209
//   LOJA_PRONTA_LINKS       plink_1Un6P3ASLs2su5ChSoEZLkiO,plink_1Un6dsASLs2su5ChTTiWSSiq  (só estes Payment Links geram Purchase)
//   META_TEST_EVENT_CODE    opcional, para testar no Events Manager sem sujar os números
//   META_GRAPH_VERSION      opcional (padrão v21.0)
import crypto from 'node:crypto';

const TOLERANCE_S = 300;

export function verifyStripeSignature(rawBody, header, secret, now = Date.now()) {
  if (!header || !secret) return false;
  const parts = Object.fromEntries(
    header.split(',').map((p) => { const i = p.indexOf('='); return [p.slice(0, i).trim(), p.slice(i + 1)]; })
  );
  const t = parts.t;
  const sigs = header.split(',').filter((p) => p.trim().startsWith('v1=')).map((p) => p.trim().slice(3));
  if (!t || !sigs.length) return false;
  if (Math.abs(now / 1000 - Number(t)) > TOLERANCE_S) return false;
  const expected = crypto.createHmac('sha256', secret).update(`${t}.${rawBody}`, 'utf8').digest('hex');
  const eb = Buffer.from(expected, 'hex');
  return sigs.some((s) => {
    const sb = Buffer.from(s, 'hex');
    return sb.length === eb.length && crypto.timingSafeEqual(sb, eb);
  });
}

const sha256 = (v) => crypto.createHash('sha256').update(String(v).trim().toLowerCase()).digest('hex');

// Converte checkout.session.completed em evento da CAPI. Devolve null se não for compra da Loja Pronta.
export function buildPurchaseEvent(event, links) {
  if (event.type !== 'checkout.session.completed' && event.type !== 'checkout.session.async_payment_succeeded') return null;
  const s = event.data.object;
  if (s.payment_status !== 'paid') return null;
  if (!s.payment_link || !links.includes(s.payment_link)) return null;
  const email = s.customer_details && s.customer_details.email;
  const name = ((s.customer_details && s.customer_details.name) || '').trim().split(/\s+/);
  const ud = {};
  if (email) ud.em = [sha256(email)];
  if (name[0]) ud.fn = [sha256(name[0])];
  if (name.length > 1) ud.ln = [sha256(name[name.length - 1])];
  const cc = s.customer_details && s.customer_details.address && s.customer_details.address.country;
  if (cc) ud.country = [sha256(cc)];
  return {
    event_name: 'Purchase',
    event_time: s.created || event.created,
    event_id: s.id, // idempotente: o Stripe reenvia o mesmo evento e a Meta deduplica por event_id
    action_source: 'website',
    event_source_url: 'https://minhalojapronta.com/obrigado/',
    user_data: ud,
    custom_data: {
      value: s.amount_total / 100,
      currency: String(s.currency).toUpperCase(),
      content_name: s.payment_link === links[0] ? 'Loja Pronta' : 'Plano 90 dias + Comunidade',
      content_category: 'loja-pronta',
      content_ids: [s.payment_link === links[0] ? 'loja-pronta-97' : 'plano-90-dias-497'],
      content_type: 'product',
      num_items: 1,
    },
  };
}

export async function sendToMeta(evt, env, fetchImpl = fetch) {
  const url = `https://graph.facebook.com/${env.META_GRAPH_VERSION || 'v21.0'}/${env.META_PIXEL_ID}/events`;
  const body = { data: [evt], access_token: env.META_CAPI_TOKEN };
  if (env.META_TEST_EVENT_CODE) body.test_event_code = env.META_TEST_EVENT_CODE;
  const r = await fetchImpl(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  return { ok: r.ok, status: r.status, body: await r.text() };
}

async function readRaw(req) {
  if (typeof req.body === 'string') return req.body;
  if (Buffer.isBuffer(req.body)) return req.body.toString('utf8');
  const chunks = [];
  for await (const c of req) chunks.push(c);
  return Buffer.concat(chunks).toString('utf8');
}

export default async function handler(req, res, deps = {}) {
  const env = deps.env || process.env;
  if (req.method !== 'POST') { res.statusCode = 405; return res.end('method not allowed'); }
  const raw = await readRaw(req); // assinatura exige o corpo cru, sem JSON.parse antes
  if (!verifyStripeSignature(raw, req.headers['stripe-signature'], env.STRIPE_WEBHOOK_SECRET, deps.now)) {
    res.statusCode = 400; return res.end('invalid signature');
  }
  let event;
  try { event = JSON.parse(raw); } catch { res.statusCode = 400; return res.end('invalid json'); }
  const links = (env.LOJA_PRONTA_LINKS || '').split(',').map((x) => x.trim()).filter(Boolean);
  const evt = buildPurchaseEvent(event, links);
  if (!evt) { res.statusCode = 200; return res.end('ignored'); }
  const r = await sendToMeta(evt, env, deps.fetch || fetch);
  // 5xx faz o Stripe tentar de novo; event_id evita duplicar na Meta.
  res.statusCode = r.ok ? 200 : 502;
  return res.end(r.ok ? 'sent' : `meta error ${r.status}`);
}

// Vercel: precisa do corpo cru.
export const config = { api: { bodyParser: false } };
