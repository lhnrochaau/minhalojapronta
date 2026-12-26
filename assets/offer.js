const paymentUrl = 'https://buy.stripe.com/7sYeVc3Oif4mgGc27K6Zy0C?prefilled_promo_code=DEZPRIMEIROS';
const checkoutLink = document.querySelector('#checkout-link');

if (checkoutLink && paymentUrl.startsWith('https://')) {
  checkoutLink.href = paymentUrl;
  checkoutLink.hidden = false;
  document.querySelector('#checkout-status').hidden = true;
}

const shopifyAffiliateUrl = 'https://shopify.pxf.io/6kjOAK';
const affiliateLink = document.querySelector('#shopify-affiliate-link');
if (affiliateLink && shopifyAffiliateUrl.startsWith('https://')) {
  affiliateLink.href = shopifyAffiliateUrl;
  affiliateLink.hidden = false;
  document.querySelector('#affiliate-disclosure').hidden = false;
}

const briefing = document.querySelector('#briefing');
// Google Form "Loja Pronta - Formulário de montagem", que grava na planilha lida pela equipe.
const formUrl = 'https://docs.google.com/forms/d/e/1FAIpQLSe3CjYiw9ACuq92XniD3iI4EFOnEWSSVi0ZxDFifO2QvC9yQQ/formResponse';
const formFields = {
  'Nome': 'entry.22443056',
  'E-mail usado na Shopify': 'entry.37639825',
  'WhatsApp': 'entry.1435093378',
  'Endereço da loja Shopify': 'entry.1740289734',
  'País': 'entry.1560966861',
  'Nicho': 'entry.309577351',
  'Produto': 'entry.1659526795',
  'Nome da loja': 'entry.1035438882',
  'Preferências': 'entry.732283164',
  'Observações': 'entry.140186496',
};
if (briefing) briefing.addEventListener('submit', async (event) => {
  event.preventDefault();
  const status = document.querySelector('#briefing-status');
  const body = new URLSearchParams();
  for (const [label, value] of new FormData(event.currentTarget)) {
    if (formFields[label]) body.append(formFields[label], value);
  }
  body.append('entry.1848600208', location.pathname);
  // Origem da venda vai dentro de Observações, para aparecer na planilha do pedido.
  let ad = '';
  try { ad = JSON.parse(localStorage.getItem('lp-anuncio') || 'null')?.ad || ''; } catch {}
  const seen = new FormData(event.currentTarget).get('Onde viu') || 'não respondeu';
  const note = body.get(formFields['Observações']) || '';
  body.set(formFields['Observações'], `${note}${note ? '\n' : ''}[origem] anúncio: ${ad || 'sem-anuncio'} | onde viu: ${seen}`);
  status.textContent = 'Enviando...';
  try {
    // no-cors: o navegador só acusa falha de rede, não a resposta do Google.
    await fetch(formUrl, { method: 'POST', mode: 'no-cors', body });
    status.textContent = '✓ Recebemos o seu formulário. A equipe vai falar com você pelo WhatsApp que você informou. Se não falar em 1 dia útil, chame o suporte no link abaixo.';
    status.style.cssText = 'margin:14px 0;padding:16px;border-radius:12px;background:#a6d96a;color:#082219;font-weight:700';
    const sent = briefing.querySelector('button[type=submit]');
    sent.disabled = true;
    sent.textContent = 'Formulário enviado';
  } catch (error) {
    status.textContent = 'Não foi possível enviar. Confira a internet e tente de novo.';
  }
});
