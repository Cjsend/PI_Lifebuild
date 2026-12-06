// Carrega ANTES do CSS/JS do app: se o idioma salvo é inglês, esconde a página até o app.js
// aplicar as traduções (evita "piscar" em português). Fallback: revela sozinho após 1,5 s.
(function () {
  if (/(?:^|;\s*)lb_lang=en(?:;|$)/.test(document.cookie)) {
    document.documentElement.setAttribute('data-i18n', 'pending');
  }
})();
