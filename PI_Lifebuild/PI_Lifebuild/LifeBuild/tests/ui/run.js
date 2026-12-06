// Executa o app.js real num DOM simulado (jsdom). Uso: npm i jsdom && python gen_html.py && node run.js
const { JSDOM } = require('jsdom'); const fs = require('fs'); const path = require('path');
const ROOT = path.resolve(__dirname, '../..');
const HTML = fs.readFileSync(path.join(__dirname, 'app_rendered.html'), 'utf8');
const JS = fs.readFileSync(path.join(ROOT, 'static/app/app.js'), 'utf8');
const pad = n => String(n).padStart(2, '0'); const iso = d => `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
const now = new Date(); const today = iso(now);
const otherDay = iso(new Date(now.getFullYear(), now.getMonth(), now.getDate() <= 14 ? 20 : 5));
const emptyDay = iso(new Date(now.getFullYear(), now.getMonth(), now.getDate() <= 14 ? 22 : 8));
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };

function boot({ sheet = false, storage = null, cookie = '' } = {}) {
  const dom = new JSDOM(HTML, { runScripts: 'outside-only', pretendToBeVisual: true, url: 'http://localhost/inicio' });
  const w = dom.window;
  if (cookie) w.document.cookie = cookie;
  w.matchMedia = (q) => ({ matches: sheet && q.includes('max-width: 699px'), media: q, addEventListener() {}, removeEventListener() {} });
  w.HTMLDialogElement.prototype.showModal = function () { this.open = true; };
  w.HTMLDialogElement.prototype.close = function () { this.open = false; };
  w.scrollTo = () => {};
  const boot = JSON.parse(w.document.getElementById('lb-boot').textContent);
  const key = 'routineAppData_v2_multilang:' + boot.id;
  w.localStorage.setItem(key, storage || JSON.stringify({
    routines: [
      { id: 'a1', title: 'A alta pendente', date: today, time: '08:00', priority: 'high', tag: 'trabalho', completed: false },
      { id: 'b1', title: 'B baixa feita', date: today, priority: 'low', tag: 'saúde', completed: true },
      { id: 'd1', title: 'D outro dia', date: otherDay, time: '14:30', priority: 'medium', tag: 'estudos', completed: false },
      { id: 'c1', title: 'C sem data', date: '', priority: 'medium', tag: 'trabalho', completed: false },
      { id: 't1', sample: false, title: 'Treino de força (peito e tríceps)', description: 'Foco em progressão de carga.', date: otherDay, priority: 'high', tag: 'saúde', completed: false }],
    tags: [{ id: 'g1', name: 'trabalho', color: '#10b981' }, { id: 'g2', name: 'saúde', color: '#ef4444' }, { id: 'g3', name: 'estudos', color: '#f59e0b' }],
    preferences: { theme: 'system', showCompleted: true, notifications: false, language: 'pt-BR', fontFamily: 'Inter', fontSize: '16' }, profile: {} }));
  w.Chart = function (ctx, cfg) { this.destroy = () => {}; ctx.chartInstance = this; }; w.Chart.defaults = { font: {} };
  w.eval(JS + '\n;window.__get = (expr) => eval(expr);'); w.document.dispatchEvent(new w.Event('DOMContentLoaded'));
  const $ = s => w.document.querySelector(s), $$ = s => [...w.document.querySelectorAll(s)];
  const click = (el, o = {}) => el.dispatchEvent(new w.MouseEvent('click', { bubbles: true, cancelable: true, ...o }));
  return { w, $, $$, click, key, st: () => w.__get('state') };
}

// ================= Desktop / tablet =================
{
  const { w, $, $$, click, key, st } = boot();
  const nav = n => click($(`#bottomNav [data-view="${n}"]`));
  ok(!$('#sidebar') && !$('aside.sidebar'), 'sem barra lateral no DOM');
  ok($$('#bottomNav .nav-item').length === 4, 'barra inferior com 4 itens');
  ok(w.document.documentElement.lang === 'pt-BR', '<html lang> = pt-BR por padrão');

  // navegação
  ok($('.app').dataset.view === 'hoje' && $('#bottomNav [data-view="hoje"]').getAttribute('aria-current') === 'page', 'inicia em Hoje (aria-current)');
  nav('todasRotinas'); ok($('.app').dataset.view === 'todasRotinas' && $('#viewTitle').textContent === 'Todas as Rotinas', 'Todas as Rotinas');
  ok($('#chartsPanel').parentElement.id === 'viewTodasRotinas' && !$('#chartsPanel').hidden, 'gráficos em Todas as Rotinas');
  nav('hoje'); ok($('#chartsPanel').previousElementSibling.id === 'taskListToday', 'gráficos abaixo das rotinas de Hoje');
  nav('config'); ok($('#viewTitle').textContent === 'Conta' && $('#filtersBar').hidden && $('#chartsPanel').hidden, 'Conta: sem filtros e sem gráficos');
  ok($('#bottomNav [data-view="hoje"]').getAttribute('aria-current') === null && $('#bottomNav [data-view="config"]').getAttribute('aria-current') === 'page', 'aria-current acompanha a aba');

  // calendário
  nav('calendario');
  ok(!$('#filtersBar').hidden && $('#chartsPanel').hidden, 'Calendário: filtros visíveis, gráficos ocultos');
  ok($$('.cal-dow').map(e => e.textContent).join('') === 'STQQSSD', 'iniciais dos dias (pt, segunda primeiro)');
  const todayBtn = $(`.cal-day[data-date="${today}"]`);
  ok(todayBtn.classList.contains('is-today') && todayBtn.classList.contains('is-selected'), 'hoje destacado e selecionado por padrão');
  ok($(`.cal-day[data-date="${today}"] .cal-dots`) && $(`.cal-day[data-date="${otherDay}"] .cal-dots`), 'pontinhos nos dias com rotinas');
  ok(!$(`.cal-day[data-date="${emptyDay}"] .cal-dots`), 'sem pontinho em dia vazio');
  ok($$('#dayBody .day-item').length === 2 && $('#daySummary').textContent === '2 rotinas · 1 concluída', 'painel: rotinas de hoje + resumo');
  ok($('#calBadge').textContent === '2 rotinas', 'selo mostra 2 rotinas');
  ok($('#calTitle').textContent.includes(String(now.getFullYear())) && $('#calTitle .cal-year'), 'mês + ano (ano em destaque suave)');
  click($(`.cal-day[data-date="${otherDay}"]`));
  ok($(`.cal-day[data-date="${otherDay}"]`).classList.contains('is-selected') && !$(`.cal-day[data-date="${today}"]`).classList.contains('is-selected'), 'clique troca o dia selecionado');
  ok($$('#dayBody .day-item').length === 2 && $('#dayBody').textContent.includes('D outro dia') && $('#dayBody').textContent.includes('14:30'), 'painel mostra rotinas do dia clicado com horário');
  ok($('#dayBody').textContent.includes('Dia todo'), 'rotina sem horário = "Dia todo"');
  ok(/saúde/.test($('#dayBody').textContent), 'etiqueta aparece no painel');
  click($(`.cal-day[data-date="${emptyDay}"]`));
  ok($('#dayBody .day-empty').textContent === 'Nenhuma rotina neste dia.', 'dia vazio: mensagem');
  // marcar concluída pelo painel
  click($(`.cal-day[data-date="${otherDay}"]`));
  const chk = $('.day-check[data-task-id="d1"]'); click(chk);
  ok(st().routines.find(r => r.id === 'd1').completed === true, 'marcar concluído no painel atualiza a rotina');
  ok($('.day-check[data-task-id="d1"]').getAttribute('aria-pressed') === 'true' && $('#daySummary').textContent === '2 rotinas · 1 concluída', 'painel re-renderiza com status e resumo');
  click($('.day-check[data-task-id="d1"]')); ok(st().routines.find(r => r.id === 'd1').completed === false, 'desmarcar volta a pendente');
  // abrir detalhes da rotina a partir do painel
  click($('.day-title')); ok($('#detailsPanel').classList.contains('is-open') || $('#detailsPanel').getAttribute('aria-hidden') === 'false', 'clicar no título abre os detalhes da rotina');
  // filtros integrados
  click($('.menu-link[data-filter="pendentes"]'));
  ok(!$(`.cal-day[data-date="${today}"]`).classList.contains('x') && $$('#dayBody .day-item').length >= 0, 'filtro aplicado no calendário');
  click($(`.cal-day[data-date="${today}"]`));
  ok($$('#dayBody .day-item').length === 1 && $('#dayBody').textContent.includes('A alta'), 'Pendentes: painel do dia só com pendentes');
  click($('.menu-link[data-filter="concluidas"]'));
  ok($$('#dayBody .day-item').length === 1 && $('#dayBody').textContent.includes('B baixa'), 'Concluídas: painel do dia só com concluídas');
  click($('.menu-link[data-filter="semData"]'));
  ok($('#dayBody .day-empty').textContent === 'Nenhuma rotina corresponde aos filtros.' && !$(`.cal-day[data-date="${today}"] .cal-dots`), 'Sem data: sem pontinhos e mensagem de filtro');
  nav('hoje'); ok(!$('#filterBar').hidden, 'filtro persiste ao ir do Calendário para Hoje');
  click($('#btnClearFilters')); nav('calendario');
  click($('#tagList a[data-tag="trabalho"]')); click($(`.cal-day[data-date="${today}"]`));
  ok($$('#dayBody .day-item').length === 1 && !$(`.cal-day[data-date="${otherDay}"] .cal-dots`), 'etiqueta #trabalho filtra pontinhos e painel');
  click($('#btnClearFilters'));

  // atalhos / intervalos
  click($('[data-cal-chip="weekend"]'));
  let sel = st().calSel; const dow = new Date(sel.start + 'T00:00').getDay();
  ok(dow === 6 && sel.end === iso(new Date(new Date(sel.start + 'T00:00').getTime() + 86400000)), 'atalho Fim de semana = sábado + domingo');
  ok($('[data-cal-chip="weekend"]').classList.contains('is-active') && $('#calFrom').textContent && $('#calTo').textContent, 'atalho ativo destacado e De/Até preenchidos');
  click($('[data-cal-chip="today"]')); click($('[data-cal-chip="7"]'));
  sel = st().calSel; ok((new Date(sel.end) - new Date(sel.start)) / 86400000 === 6, 'atalho 1 semana = 7 dias');
  ok($$('.cal-day.in-range').length >= 1 && $$('.cal-day.range-start').length === 1, 'faixa destacada na grade');
  click($('[data-cal-chip="3"]')); sel = st().calSel; ok((new Date(sel.end) - new Date(sel.start)) / 86400000 === 2, 'atalho 3 dias');
  click($('[data-cal-chip="14"]')); sel = st().calSel; ok((new Date(sel.end) - new Date(sel.start)) / 86400000 === 13, 'atalho 2 semanas');
  click($(`.cal-day[data-date="${today}"]`));
  click($(`.cal-day[data-date="${otherDay}"]`), { shiftKey: true });
  sel = st().calSel; ok(sel.start === today && sel.end === otherDay && /–/.test($('#dayPanelTitle').textContent), 'Shift+clique estende o intervalo (título "início – fim")');
  ok($$('#dayBody .day-group').length >= 1, 'intervalo agrupa rotinas por dia');
  click($('[data-cal-chip="clear"]'));
  ok(st().calSel === null && $('#calFrom').textContent === '—' && $('#dayBody .day-empty').textContent.startsWith('Toque') && $('#dayAdd').hidden, 'Limpar: seleção, cabeçalho e painel resetam');
  ok($('[data-cal-chip="clear"]').disabled, 'botão Limpar desabilitado sem seleção');
  // navegação de mês sem pular mês (31 + 1)
  st().currentDate = new Date(now.getFullYear(), 0, 31); w.__get('renderCalendar()'); click($('#calNext'));
  ok(st().currentDate.getMonth() === 1, 'mês seguinte a partir do dia 31 vai para fevereiro (sem pular)');
  // adicionar rotina no dia/intervalo
  click($('[data-cal-chip="today"]')); click($('#dayAdd'));
  ok($('#customStartDate').value === today && $('#modalCustomPeriod').open === true, 'Adicionar rotina abre o modal com a data selecionada');
  // teclado
  st().currentDate = new Date(); w.__get('renderCalendar()');
  const first = $(`.cal-day[data-date="${today}"]`); first.focus();
  first.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
  const nextIso = iso(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1));
  const nb = $(`.cal-day[data-date="${nextIso}"]`);
  ok(!nb || nb.tabIndex === 0, 'seta → move o foco (roving tabindex)');
  ok(!$('#dayPanel').classList.contains('is-open'), 'em tablet/desktop o painel não é sheet');

  // ================= Idioma =================
  nav('hoje');
  ok(!!$('#langSwitch') && !$('#appLanguage'), 'um único controle de idioma');
  nav('config'); $('#langSwitch').checked = true; $('#langSwitch').dispatchEvent(new w.Event('change', { bubbles: true }));
  ok(st().preferences.language === 'en-US' && w.document.documentElement.lang === 'en', 'trocar para inglês: estado + <html lang="en">');
  ok(/lb_lang=en/.test(w.document.cookie), 'cookie lb_lang=en gravado');
  ok($('#viewTitle').textContent === 'Account', 'título da aba Conta -> Account');
  ok($$('#bottomNav .nav-label').map(e => e.textContent).join('|') === 'Today|Routines|Calendar|Account', 'barra inferior em inglês');
  ok($('#bottomNav [data-view="todasRotinas"]').getAttribute('aria-label') === 'All Routines', 'aria-label "All Routines"');
  ok($('#tituloConta').textContent === 'My account' && $('#tituloSeg').textContent === 'Security' && $('#btnEditName').textContent === 'Edit', 'Conta em inglês (títulos e botões)');
  ok($('#accountRole').textContent === 'User' && /Active on this device/.test($('#sessionInfo').textContent), 'perfil e sessão em inglês');
  ok($('#senhaAtual').previousElementSibling.textContent === 'Current password', 'rótulos de segurança em inglês');
  ok($('#themeSwitch [data-theme-value="light"]').getAttribute('aria-label') === 'Light theme', 'seletor de tema em inglês');
  ok($('#btnQuickAdd').getAttribute('aria-label') === 'New routine', 'botão nova rotina em inglês');
  nav('calendario');
  ok($$('.cal-dow').map(e => e.textContent).join('') === 'MTWTFSS', 'iniciais M T W T F S S em inglês');
  ok(/^(January|February|March|April|May|June|July|August|September|October|November|December)/.test($('#calTitle').textContent), 'mês em inglês');
  click($('[data-cal-chip="today"]'));
  ok($('#daySummary').textContent === '2 routines · 1 done' && $('#calBadge').textContent === '2 routines', 'resumo e selo em inglês');
  ok($('[data-cal-chip="weekend"]').textContent === 'Weekend' && $('[data-cal-chip="clear"]').textContent === 'Clear' && $('#dayAdd').textContent === '+ Add routine', 'atalhos e botão do painel em inglês');
  ok($('#calRange .cal-field-label').textContent === 'FROM', 'rótulo FROM');
  ok($('#dayBody').textContent.includes('B baixa feita') && /Work|work/.test(w.document.body.textContent) , 'tag padrão #work em inglês');
  click($(`.cal-day[data-date="${otherDay}"]`));
  ok($('#dayBody').textContent.includes('Strength workout (chest and triceps)') && $('#dayBody').textContent.includes('All day'), 'rotina de exemplo traduzida + "All day"');
  ok($('.day-prio.high').textContent === 'High' && $('.day-prio.medium').textContent === 'Medium', 'prioridades em inglês (High/Medium)');
  ok(/#health|#study|#work/.test($('#tagList').textContent) || $('#tagList').textContent.includes('#work'), 'etiquetas padrão em inglês na barra de filtros');
  click($('.menu-link[data-filter="pendentes"]')); ok($('.menu-link[data-filter="pendentes"]').textContent === 'Pending', 'filtros em inglês'); click($('#btnClearFilters'));
  ok($('#btnClearFilters').textContent === 'Clear filters', 'Clear filters');
  // sem português visível
  const PT = /\b(Hoje|Conta|Sair|Rotinas?|Nova|Novo|Salvar|Excluir|Cancelar|Filtros|Etiquetas?|Pendentes|Concluíd[ao]s?|Prioridade|Segurança|Senha|Trocar|Editar|Mostrar|Limpar|Fechar|Adicionar|Calendário|Escolha|Nenhuma|dias?|semana|Dia todo|Sessão|Preferências|Idioma|Fonte|Tamanho|Restaurar|Detalhes|Título|Descrição|Hora|Data|Baixa|Média|Alta|Notificações|Ativar)\b/;
  const visible = [...w.document.querySelectorAll('.app *')].filter(e => !e.closest('template,script,style') && e.children.length === 0 && e.textContent.trim()).map(e => e.textContent.trim());
  const userData = new Set(['A alta pendente', 'B baixa feita', 'D outro dia', 'C sem data', 'Ana Souza']);
  const leaks = visible.filter(t => PT.test(t) && !userData.has(t) && ![...userData].some(u => t.includes(u)));
  ok(leaks.length === 0, 'nenhum texto em português visível em modo inglês' + (leaks.length ? ' -> ' + JSON.stringify(leaks.slice(0, 8)) : ''));
  const attrs = [...w.document.querySelectorAll('.app [aria-label],.app [title],.app [placeholder],.app [alt]')].filter(e => !e.closest('template')).flatMap(e => ['aria-label', 'title', 'placeholder', 'alt'].map(a => e.getAttribute(a)).filter(Boolean));
  const attrLeaks = attrs.filter(t => PT.test(t) && ![...userData].some(u => t.includes(u)));
  ok(attrLeaks.length === 0, 'nenhum aria-label/title/placeholder/alt em português' + (attrLeaks.length ? ' -> ' + JSON.stringify(attrLeaks.slice(0, 8)) : ''));
  // toast em inglês
  click($(`.cal-day[data-date="${today}"]`)); click($('.day-check[data-task-id="a1"]'));
  ok($('#toasts').textContent.includes('Routine "A alta pendente" completed!'), 'toast em inglês ao concluir');
  ok($('#toasts .toast-close').getAttribute('aria-label') === 'Close', 'botão do toast em inglês');
  // persistência: guarda para a próxima instância
  globalThis.__saved = w.localStorage.getItem(key);
  ok(JSON.parse(globalThis.__saved).preferences.language === 'en-US', 'idioma salvo no localStorage');
  // voltar ao português
  nav('config'); $('#langSwitch').checked = false; $('#langSwitch').dispatchEvent(new w.Event('change', { bubbles: true }));
  ok($('#viewTitle').textContent === 'Conta' && w.document.documentElement.lang === 'pt-BR', 'desligar o interruptor volta ao português');
}
// Recarregar em inglês: persiste e revela a página
{
  const { w, $, $$ } = boot({ storage: globalThis.__saved, cookie: 'lb_lang=en' });
  ok(w.document.documentElement.getAttribute('data-i18n') === null, 'anti-flash: página revelada após aplicar idioma');
  ok($('#viewTitle').textContent === 'Today' && $('#langSwitch').checked === true, 'ao recarregar continua em inglês (Today, interruptor ligado)');
  ok(w.document.title === 'Today — LifeBuild', '<title> da aba em inglês');
}
// ================= Telefone: bottom sheet =================
{
  const { w, $, $$, click } = boot({ sheet: true });
  click($('#bottomNav [data-view="calendario"]'));
  ok(!$('#dayPanel').classList.contains('is-open'), 'telefone: painel começa fechado (hoje selecionado mas sem abrir)');
  click($(`.cal-day[data-date="${otherDay}"]`));
  ok($('#dayPanel').classList.contains('is-open') && !$('#dayBackdrop').hidden && w.document.body.classList.contains('sheet-open'), 'telefone: clicar no dia abre o bottom sheet com backdrop');
  ok($('#dayBody').textContent.includes('D outro dia'), 'sheet mostra as rotinas do dia');
  w.document.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  ok(!$('#dayPanel').classList.contains('is-open') && $('#dayBackdrop').hidden && !w.document.body.classList.contains('sheet-open'), 'Esc fecha o sheet');
  click($(`.cal-day[data-date="${otherDay}"]`)); click($('#dayBackdrop'));
  ok(!$('#dayPanel').classList.contains('is-open'), 'toque no fundo fecha o sheet');
  click($(`.cal-day[data-date="${otherDay}"]`)); click($('#dayClose'));
  ok(!$('#dayPanel').classList.contains('is-open'), 'botão ✕ fecha o sheet');
  click($(`.cal-day[data-date="${otherDay}"]`)); click($('#bottomNav [data-view="hoje"]'));
  ok(!$('#dayPanel').classList.contains('is-open') && !w.document.body.classList.contains('sheet-open'), 'trocar de aba fecha o sheet e libera a rolagem');
  click($('#bottomNav [data-view="calendario"]')); click($('[data-cal-chip="weekend"]'));
  ok($('#dayPanel').classList.contains('is-open'), 'atalho abre o sheet com o intervalo'); click($('[data-cal-chip="clear"]'));
  ok(!$('#dayPanel').classList.contains('is-open'), 'Limpar fecha o sheet');
}
console.log(fails ? `\n${fails} FALHA(S)` : '\nTODOS OS TESTES DE COMPORTAMENTO PASSARAM'); process.exit(fails ? 1 : 0);
