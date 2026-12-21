// Teste local, sem rede e sem segredos reais: node --test test/
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import handler, { verifyStripeSignature, buildPurchaseEvent } from '../api/stripe-webhook.js';

const SECRET = 'whsec_teste_local';
const LINKS = ['plink_1Un6P3ASLs2su5ChSoEZLkiO', 'plink_1Un6dsASLs2su5ChTTiWSSiq'];
const env = { STRIPE_WEBHOOK_SECRET: SECRET, META_CAPI_TOKEN: 'TOKEN_FALSO', META_PIXEL_ID: '1111355598055209', LOJA_PRONTA_LINKS: LINKS.join(',') };
const NOW = 1797900000000;
const sign = (raw, t = Math.floor(NOW / 1000), secret = SECRET) =>
  `t=${t},v1=${crypto.createHmac('sha256', secret).update(`${t}.${raw}`).digest('hex')}`;
const evento = (over = {}) => ({
  id: 'evt_1', type: 'checkout.session.completed', created: 1797899990,
  data: { object: { id: 'cs_live_a1', created: 1797899990, payment_status: 'paid', payment_link: LINKS[0], amount_total: 9700, currency: 'aud',
    customer_details: { email: ' Maria@Exemplo.com ', name: 'Maria da Silva', address: { country: 'AU' } }, ...over } },
});
const req = (raw, sig) => ({ method: 'POST', headers: { 'stripe-signature': sig }, body: raw });
const res = () => ({ statusCode: 0, out: '', end(s) { this.out = s; } });

test('assinatura válida passa, adulterada e vencida falham', () => {
  const raw = JSON.stringify(evento());
  assert.equal(verifyStripeSignature(raw, sign(raw), SECRET, NOW), true);
  assert.equal(verifyStripeSignature(raw + ' ', sign(raw), SECRET, NOW), false);
  assert.equal(verifyStripeSignature(raw, sign(raw, 1797900000 - 1000), SECRET, NOW), false);
  assert.equal(verifyStripeSignature(raw, sign(raw, undefined, 'outro'), SECRET, NOW), false);
  assert.equal(verifyStripeSignature(raw, undefined, SECRET, NOW), false);
});

test('compra A$97 paga vira Purchase com e-mail em hash e event_id da sessão', () => {
  const e = buildPurchaseEvent(evento(), LINKS);
  assert.equal(e.event_name, 'Purchase');
  assert.equal(e.event_id, 'cs_live_a1');
  assert.equal(e.custom_data.value, 97);
  assert.equal(e.custom_data.currency, 'AUD');
  assert.equal(e.user_data.em[0], crypto.createHash('sha256').update('maria@exemplo.com').digest('hex'));
  assert.equal(JSON.stringify(e).includes('Maria@Exemplo'), false);
});

test('ignora: não pago, outro link (assinaturas da conta), outro tipo de evento', () => {
  assert.equal(buildPurchaseEvent(evento({ payment_status: 'unpaid' }), LINKS), null);
  assert.equal(buildPurchaseEvent(evento({ payment_link: 'plink_outro' }), LINKS), null);
  assert.equal(buildPurchaseEvent(evento({ payment_link: null }), LINKS), null);
  assert.equal(buildPurchaseEvent({ ...evento(), type: 'invoice.paid' }, LINKS), null);
});

test('handler: assinatura inválida = 400 e nada vai à Meta', async () => {
  let calls = 0;
  const raw = JSON.stringify(evento()); const r = res();
  await handler(req(raw, 'v1=00'), r, { env, now: NOW, fetch: async () => { calls++; } });
  assert.equal(r.statusCode, 400); assert.equal(calls, 0);
});

test('handler: evento válido envia 1 Purchase à CAPI do pixel certo', async () => {
  const sent = [];
  const raw = JSON.stringify(evento()); const r = res();
  await handler(req(raw, sign(raw)), r, { env, now: NOW, fetch: async (url, o) => { sent.push({ url, body: JSON.parse(o.body) }); return { ok: true, status: 200, text: async () => '{}' }; } });
  assert.equal(r.statusCode, 200); assert.equal(r.out, 'sent');
  assert.equal(sent.length, 1);
  assert.match(sent[0].url, /graph\.facebook\.com\/v21\.0\/1111355598055209\/events$/);
  assert.equal(sent[0].body.data[0].custom_data.value, 97);
});

test('handler: erro da Meta devolve 502 para o Stripe tentar de novo', async () => {
  const raw = JSON.stringify(evento({ payment_link: LINKS[1], amount_total: 49700 })); const r = res();
  await handler(req(raw, sign(raw)), r, { env, now: NOW, fetch: async () => ({ ok: false, status: 500, text: async () => 'x' }) });
  assert.equal(r.statusCode, 502);
});

test('handler: evento fora do escopo responde 200 sem chamar a Meta', async () => {
  let calls = 0; const raw = JSON.stringify(evento({ payment_link: 'plink_outro' })); const r = res();
  await handler(req(raw, sign(raw)), r, { env, now: NOW, fetch: async () => { calls++; } });
  assert.equal(r.statusCode, 200); assert.equal(calls, 0);
});
