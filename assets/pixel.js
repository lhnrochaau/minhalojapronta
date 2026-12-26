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
  const base = () => ({ consent_choice: choice, funnel_stage: stage, ...(adParam && { ad_tag: adParam }) });
  const adParam = (new URLSearchParams(location.search).get('utm_content') || '').replace(/[^A-Za-z0-9-]+/g, '-').slice(0, 40);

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

  // Mesmo event_id que o servidor usa no InitiateCheckout com e-mail (loja-pronta-capi). Só quando há fbp ou fbc.
  const icId = (prefix) => { const ref = clickRef(); return /v1----$/.test(ref) ? undefined : { eventID: prefix + ref }; };

  if (stage === 'landing') {
    track('ViewContent', { content_name: 'Loja Pronta', content_category: CAT, content_ids: ID97, content_type: 'product', value: 97, currency: CUR });
    document.addEventListener('click', (e) => {
      const a = e.target.closest && e.target.closest('a[href*="buy.stripe.com"]');
      if (a) track('InitiateCheckout', { content_name: 'Loja Pronta', content_category: CAT, content_ids: ID97, value: 97, currency: CUR, num_items: 1 }, icId('ic97_'));
    }, true);
  }
  if (stage === 'obrigado') {
    // Purchase NÃO dispara no navegador (22/12): esta página abre sem pagamento. Purchase só virá do servidor (CAPI + webhook do Stripe).
    track('ViewContent', { content_name: 'Plano 90 dias (upsell)', content_category: CAT, content_ids: ID497, content_type: 'product', value: 497, currency: CUR });
    document.addEventListener('click', (e) => {
      const a = e.target.closest && e.target.closest('a[href*="buy.stripe.com"]');
      if (a) track('InitiateCheckout', { content_name: 'Plano 90 dias', content_category: CAT, content_ids: ID497, value: 497, currency: CUR, num_items: 1 }, icId('ic497_'));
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

  // Leva o clique do anúncio (fbc) e o navegador (fbp) até o Stripe; o webhook devolve ao Meta no Purchase.
  // Formato: a_ANUNCIO_v1-fbpHora-fbpNumero-fbcHora-fbclid (o Stripe só aceita letras, números, - e _, até 200).
  const cookie = (n) => (document.cookie.match('(?:^|; )' + n + '=([^;]*)') || [])[1] || '';
  const fbclid = new URLSearchParams(location.search).get('fbclid');
  if (fbclid && !cookie('_fbc').endsWith('.' + fbclid)) {
    const domain = location.hostname.endsWith('minhalojapronta.com') ? '; domain=.minhalojapronta.com' : '';
    document.cookie = '_fbc=fb.1.' + Date.now() + '.' + fbclid + '; max-age=7776000; path=/; SameSite=Lax' + domain;
  }
  // Qual anúncio trouxe a pessoa: utm_content do link (ID do anúncio). O último clique em anúncio vale, guardado 90 dias.
  const AD_KEY = 'lp-anuncio';
  const clean = (v) => String(v || '').replace(/[^A-Za-z0-9-]+/g, '-').slice(0, 40);
  const query = new URLSearchParams(location.search);
  const utm = clean(query.get('utm_content'));
  const fromUrl = utm || (fbclid ? 'meta-sem-id' : '');
  let ad = '';
  try {
    const read = () => { const v = JSON.parse(localStorage.getItem(AD_KEY) || 'null'); return v && Date.now() - v.t < 7776000000 ? clean(v.ad) : ''; };
    const old = read();
    // Link sem código (ex.: bio do Instagram, que também traz fbclid) não apaga o anúncio já guardado.
    if (utm || (fromUrl && (!old || old === 'meta-sem-id'))) localStorage.setItem(AD_KEY, JSON.stringify({ ad: fromUrl, t: Date.now() }));
    ad = read();
  } catch {}
  ad = ad || fromUrl || 'sem-anuncio';
  const clickRef = () => {
    const p = cookie('_fbp').split('.'), c = cookie('_fbc').split('.');
    const fbp = p.length === 4 ? p[2] + '-' + p[3] : '-';
    const fbc = c.length >= 4 ? c[2] + '-' + c.slice(3).join('.') : '-';
    const ok = (v) => /^[A-Za-z0-9_-]{1,200}$/.test(v);
    // O anúncio vai sempre; se não couber o resto, o clique vale mais que o navegador.
    const pre = 'a_' + ad + '_';
    return [pre + 'v1-' + fbp + '-' + fbc, pre + 'v1---' + fbc, pre + 'v1-' + fbp + '--'].find(ok) || pre + 'v1----';
  };
  const tagCheckout = (e) => {
    const a = e.target.closest && e.target.closest('a[href*="buy.stripe.com"]');
    const ref = a && clickRef();
    if (!ref) return;
    const u = new URL(a.href);
    u.searchParams.set('client_reference_id', ref);
    a.href = u.toString();
  };
  document.addEventListener('click', tagCheckout, true);
  document.addEventListener('auxclick', tagCheckout, true);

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
