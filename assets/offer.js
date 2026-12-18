const paymentUrl = 'https://buy.stripe.com/7sYeVc3Oif4mgGc27K6Zy0C';
const checkoutLink = document.querySelector('#checkout-link');

if (checkoutLink && paymentUrl.startsWith('https://')) {
  checkoutLink.href = paymentUrl;
  checkoutLink.hidden = false;
  document.querySelector('#checkout-status').hidden = true;
}

const shopifyAffiliateUrl = '';
const affiliateLink = document.querySelector('#shopify-affiliate-link');
if (affiliateLink && shopifyAffiliateUrl.startsWith('https://')) {
  affiliateLink.href = shopifyAffiliateUrl;
  affiliateLink.hidden = false;
  document.querySelector('#affiliate-disclosure').hidden = false;
}

const briefing = document.querySelector('#briefing');
if (briefing) briefing.addEventListener('submit', (event) => {
  event.preventDefault();
  const answers = Array.from(new FormData(event.currentTarget), ([label, value]) => `${label}: ${value || 'Em aberto'}`);
  const file = new Blob(['Formulário de montagem da Loja Pronta\n\n', answers.join('\n')], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'formulario-loja-pronta.txt';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  document.querySelector('#briefing-status').textContent = 'Suas respostas foram baixadas neste aparelho. Elas ainda não são enviadas automaticamente: mande o arquivo para a equipe.';
});
