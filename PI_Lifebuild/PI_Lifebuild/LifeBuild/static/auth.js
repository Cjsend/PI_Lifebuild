// Validação de cadastro no navegador (a regra oficial é a do servidor).
(function () {
  const form = document.querySelector('form[data-validate]');
  if (!form) return;
  const en = (document.documentElement.lang || '').toLowerCase().startsWith('en');
  const msg = en
    ? { nome: 'Use between 2 and 60 characters.', email: 'Enter a valid email address.', senha: 'Password must be at least 8 characters.' }
    : { nome: 'Use entre 2 e 60 caracteres.', email: 'Informe um e-mail válido.', senha: 'A senha precisa ter pelo menos 8 caracteres.' };
  const rules = {
    nome: v => (v.trim().length >= 2 && v.trim().length <= 60) || msg.nome,
    email: v => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) || msg.email,
    senha: v => (v.length >= 8 && v.length <= 128) || msg.senha
  };
  const ids = { nome: 'e-nome', email: 'e-email', senha: 'e-senha' };

  function check(input) {
    const rule = rules[input.name];
    if (!rule) return true;
    const res = rule(input.value);
    const msg = document.getElementById(ids[input.name]);
    const ok = res === true;
    msg.textContent = ok ? '' : res;
    input.classList.toggle('invalid', !ok);
    input.classList.toggle('valid', ok);
    input.setAttribute('aria-invalid', String(!ok));
    return ok;
  }
  form.querySelectorAll('input').forEach(i => {
    i.addEventListener('blur', () => check(i));
    i.addEventListener('input', () => i.classList.contains('invalid') && check(i));
  });
  form.addEventListener('submit', e => {
    const bad = [...form.querySelectorAll('input')].filter(i => !check(i));
    if (bad.length) { e.preventDefault(); bad[0].focus(); }
  });
})();
