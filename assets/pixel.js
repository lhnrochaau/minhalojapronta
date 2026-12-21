/* Pixel Meta da Loja Pronta. Dispara sempre, com ou sem consentimento (decisão do Henrique, 21/12/2026).
   O banner #meg-pixel-choice só registra a escolha da pessoa (parâmetro consent_choice nos eventos).
   Uso: <script src="assets/pixel.js" data-stage="landing|obrigado|curso|montagem"></script> */
(() => {
  const PIXEL_ID = '1111355598055209';
  const KEY = 'meg-loja-pronta-meta-consent';
  const me = document.currentScript;
  const stage = (me && me.dataset.stage) || 'landing';
  const CUR = 'AUD';
  // Separação por oferta no mesmo pixel (decisão 22/12): content_category = oferta, content_ids = produto. Implementação usará content_category 'implementacao'.
  const CAT = 'loja-pronta';
  const ID97 = ['loja-pronta-97'], ID497 = ['plano-90-dias-497'];

  let choice = 'pending';
  try { choice = localStorage.getItem(KEY) || 'pending'; } catch {}
  const base = () => ({ consent_choice: choice, funnel_stage: stage });

  if (!window.fbq) {
    const q = function () { q.callMethod ? q.callMethod.apply(q, arguments) : q.queue.push(arguments); };
    window.fbq = window._fbq = q; q.push = q; q.loaded = true; q.version = '2.0'; q.queue = [];
    const s = document.createElement('script'); s.async = true;
    s.src = 'https://connect.facebook.net/en_US/fbevents.js';
    document.head.appendChild(s);
  }
  fbq('init', PIXEL_ID);
  fbq('track', 'PageView', base());

  const once = (name, fn) => {
    const k = 'lp-evt-' + name;
    try { if (localStorage.getItem(k)) return; localStorage.setItem(k, String(Date.now())); } catch {}
    fn();
  };
  const track = (ev, data, opts) => fbq('track', ev, Object.assign(base(), data), opts);

  if (stage === 'landing') {
    track('ViewContent', { content_name: 'Loja Pronta', content_category: CAT, content_ids: ID97, content_type: 'product', value: 97, currency: CUR });
    document.addEventListener('click', (e) => {
      const a = e.target.closest && e.target.closest('a[href*="buy.stripe.com"]');
      if (a) track('InitiateCheckout', { content_name: 'Loja Pronta', content_category: CAT, content_ids: ID97, value: 97, currency: CUR, num_items: 1 });
    }, true);
  }
  if (stage === 'obrigado') {
    // Purchase NÃO dispara no navegador (22/12): esta página abre sem pagamento. Purchase só virá do servidor (CAPI + webhook do Stripe).
    track('ViewContent', { content_name: 'Plano 90 dias (upsell)', content_category: CAT, content_ids: ID497, content_type: 'product', value: 497, currency: CUR });
    document.addEventListener('click', (e) => {
      const a = e.target.closest && e.target.closest('a[href*="buy.stripe.com"]');
      if (a) track('InitiateCheckout', { content_name: 'Plano 90 dias', content_category: CAT, content_ids: ID497, value: 497, currency: CUR, num_items: 1 });
    }, true);
  }
  if (stage === 'curso') {
    // Purchase NÃO dispara no navegador: só virá do servidor (CAPI + webhook do Stripe).
  }
  if (stage === 'montagem') {
    track('ViewContent', { content_name: 'Formulário de montagem', content_category: CAT });
    const f = document.getElementById('briefing');
    if (f) f.addEventListener('submit', () => once('montagem-enviada', () => track('CompleteRegistration', { content_name: 'Formulário de montagem', content_category: CAT, status: true })));
  }

  // Banner: só registra a escolha, não liga nem desliga o rastreio.
  const banner = document.getElementById('meg-pixel-choice');
  if (banner) {
    if (choice === 'pending') banner.hidden = false;
    banner.querySelectorAll('[data-pixel-choice]').forEach((b) => b.addEventListener('click', () => {
      choice = b.dataset.pixelChoice;
      try { localStorage.setItem(KEY, choice); } catch {}
      banner.hidden = true;
      if (choice === 'accepted') track('Lead', { content_name: 'Consentimento aceito' });
    }));
  }
})();
