/* Pixel Meta da Loja Pronta. Dispara sempre, com ou sem consentimento (decisão do Henrique, 21/12/2026).
   O banner #meg-pixel-choice só registra a escolha da pessoa (parâmetro consent_choice nos eventos).
   Uso: <script src="assets/pixel.js" data-stage="landing|obrigado|curso|montagem"></script> */
(() => {
  const PIXEL_ID = '1111355598055209';
  const KEY = 'meg-loja-pronta-meta-consent';
  const me = document.currentScript;
  const stage = (me && me.dataset.stage) || 'landing';
  const CUR = 'AUD';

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
    track('ViewContent', { content_name: 'Loja Pronta', content_type: 'product', value: 97, currency: CUR });
    document.addEventListener('click', (e) => {
      const a = e.target.closest && e.target.closest('a[href*="buy.stripe.com"]');
      if (a) track('InitiateCheckout', { content_name: 'Loja Pronta', value: 97, currency: CUR, num_items: 1 });
    }, true);
  }
  if (stage === 'obrigado') {
    // Quem chega aqui veio do Stripe depois de pagar A$97. Purchase uma vez por navegador.
    once('purchase-loja', () => track('Purchase', { content_name: 'Loja Pronta', content_type: 'product', value: 97, currency: CUR, num_items: 1 }, { eventID: 'purchase-loja-' + Date.now() }));
    track('ViewContent', { content_name: 'Plano 90 dias (upsell)', content_type: 'product', value: 497, currency: CUR });
    document.addEventListener('click', (e) => {
      const a = e.target.closest && e.target.closest('a[href*="buy.stripe.com"]');
      if (a) track('InitiateCheckout', { content_name: 'Plano 90 dias', value: 497, currency: CUR, num_items: 1 });
    }, true);
  }
  if (stage === 'curso') {
    once('purchase-curso', () => track('Purchase', { content_name: 'Plano 90 dias + Comunidade', content_type: 'product', value: 497, currency: CUR, num_items: 1 }, { eventID: 'purchase-curso-' + Date.now() }));
  }
  if (stage === 'montagem') {
    track('ViewContent', { content_name: 'Formulário de montagem' });
    const f = document.getElementById('briefing');
    if (f) f.addEventListener('submit', () => once('montagem-enviada', () => track('CompleteRegistration', { content_name: 'Formulário de montagem', status: true })));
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
