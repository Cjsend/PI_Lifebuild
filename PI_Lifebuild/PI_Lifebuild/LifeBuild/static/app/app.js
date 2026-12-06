/*
   1) CONSTANTES E CONFIGURAÇÕES
*/

// Chave usada no localStorage para persistir os dados da aplicação
// Dados do servidor injetados na página (id público, nome, e-mail MASCARADO, sessão)
const BOOT = (() => {
  try { return JSON.parse(document.getElementById('lb-boot').textContent); } catch (e) { return {}; }
})();
const CSRF = document.querySelector('meta[name="csrf-token"]')?.content || '';

// Chave por usuário: antes era global e contas diferentes no mesmo navegador viam os mesmos dados
const LEGACY_STORAGE_KEY = 'routineAppData_v2_multilang';
const STORAGE_KEY = LEGACY_STORAGE_KEY + ':' + (BOOT.id || 'anon');

// Wrapper de API com CSRF e tratamento de sessão expirada
async function api(path, options = {}) {
  const res = await fetch(path, {
    credentials: 'same-origin',
    ...options,
    headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': CSRF,
               'X-App-Lang': isEnglish() ? 'en' : 'pt', ...(options.headers || {}) }
  });
  if (res.status === 401) { window.location.assign('/login'); throw new Error(t('err.session')); }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.erro || t('err.generic'));
  return data;
}

// Dados padrão usados na primeira execução (apenas exemplo/teste)
const DEFAULT_DATA = {
  // Rotinas iniciais de exemplo (ajuste como quiser)
  routines: [
    {
      id: 't1',
      sample: true,
      title: 'Treino de força (peito e tríceps)',
      description: 'Foco em progressão de carga.',
      date: new Date().toISOString().split('T')[0], // data de hoje no formato YYYY-MM-DD
      time: '08:00',
      priority: 'high',
      tag: 'saúde',
      completed: false,
      status: 'doing'
    },
    {
      id: 't2',
      sample: true,
      title: 'Reunião de planejamento semanal',
      description: 'Revisar metas e definir prioridades.',
      date: new Date().toISOString().split('T')[0],
      time: '10:30',
      priority: 'medium',
      tag: 'trabalho',
      completed: false,
      status: 'todo'
    },
    {
      id: 't3',
      sample: true,
      title: 'Ler 50 páginas do livro "Atomic Habits"',
      description: 'Hábito de leitura diário.',
      date: new Date(Date.now() + 86400000).toISOString().split('T')[0], // amanhã
      time: undefined,
      priority: 'low',
      tag: 'estudos',
      completed: false,
      status: 'todo'
    },
    {
      id: 't4',
      sample: true,
      title: 'Pagar contas mensais',
      description: 'Água, luz, internet.',
      date: new Date().toISOString().split('T')[0],
      time: undefined,
      priority: 'high',
      tag: 'pessoal',
      completed: true,
      status: 'done'
    }
  ],
  // Etiquetas iniciais
  tags: [
    { id: 'tag1', name: 'pessoal', color: '#4f46e5' },
    { id: 'tag2', name: 'trabalho', color: '#10b981' },
    { id: 'tag3', name: 'saúde', color: '#ef4444' },
    { id: 'tag4', name: 'estudos', color: '#f59e0b' }
  ],
  // Preferências iniciais
  preferences: {
    theme: 'system',            // 'light' | 'dark' | 'system'
    language: 'pt-BR'
  },
  // Perfil do usuário
  // Nome e e-mail vêm do servidor; nada de dados fictícios nem e-mail em localStorage
  profile: {}
};

/* ===========================
   1.1) TRADUÇÕES MULTILÍNGUE (PT / EN / ES / FR) - VERSÃO COMPLETA
   =========================== */

const I18N = {
  'view.hoje': {
    'pt-BR': 'Hoje',
    'en-US': 'Today',
  },
  'view.todasRotinas': {
    'pt-BR': 'Todas as Rotinas',
    'en-US': 'All Routines',
  },
  'view.calendario': {
    'pt-BR': 'Calendário',
    'en-US': 'Calendar',
  },
  'view.graficos': {
    'pt-BR': 'Gráficos',
    'en-US': 'Charts',
  },
  'view.config': {
    'pt-BR': 'Conta',
    'en-US': 'Account',
  },
  'chart.panelTitle': {
    'pt-BR': 'Seu progresso',
    'en-US': 'Your progress',
  },
  'filter.limpar': {
    'pt-BR': 'Limpar filtros',
    'en-US': 'Clear filters',
  },

  // Menu principal
  'menu.visaoGeral': {
    'pt-BR': 'Visão Geral',
    'en-US': 'Overview',
  },
  'menu.etiquetas': {
    'pt-BR': 'Etiquetas',
    'en-US': 'Tags',
  },
  'menu.filtros': {
    'pt-BR': 'Filtros',
    'en-US': 'Filters',
  },

  // Filtros
  'filter.pendentes': {
    'pt-BR': 'Pendentes',
    'en-US': 'Pending',
  },
  'filter.concluidas': {
    'pt-BR': 'Concluídas',
    'en-US': 'Completed',
  },
  'filter.alta': {
    'pt-BR': 'Prioridade alta',
    'en-US': 'High Priority',
  },
  'filter.media': {
    'pt-BR': 'Prioridade média',
    'en-US': 'Medium Priority',
  },
  'filter.baixa': {
    'pt-BR': 'Prioridade baixa',
    'en-US': 'Low Priority',
  },
  'filter.semData': {
    'pt-BR': 'Sem data',
    'en-US': 'No Date',
  },

  // Botões
  'button.novaRotina': {
    'pt-BR': '+ Nova rotina',
    'en-US': '+ New routine',
  },
  'button.novaEtiqueta': {
    'pt-BR': '+ Nova etiqueta',
    'en-US': '+ New tag',
  },
  'button.salvar': {
    'pt-BR': 'Salvar',
    'en-US': 'Save',
  },
  'button.cancelar': {
    'pt-BR': 'Cancelar',
    'en-US': 'Cancel',
  },
  'button.adicionar': {
    'pt-BR': 'Adicionar',
    'en-US': 'Add',
  },
  'button.excluir': {
    'pt-BR': 'Excluir',
    'en-US': 'Delete',
  },
  'button.duplicar': {
    'pt-BR': 'Duplicar',
    'en-US': 'Duplicate',
  },
  'button.editarPerfil': {
    'pt-BR': 'Editar perfil de usuário',
    'en-US': 'Edit user profile',
  },
  'button.adicionarTarefa': {
    'pt-BR': '+ Adicionar',
    'en-US': '+ Add',
  },

  // Configurações
  'label.darkMode': {
    'pt-BR': 'Modo escuro',
    'en-US': 'Dark Mode',
  },
  'label.appLanguage': {
    'pt-BR': 'Idioma do aplicativo',
    'en-US': 'App Language',
  },

  // Perfil
  'profile.meuPerfil': {
    'pt-BR': 'Meu perfil',
    'en-US': 'My profile',
  },
  'profile.nomeExibido': {
    'pt-BR': 'Nome exibido',
    'en-US': 'Display name',
  },
  'profile.nomeUsuario': {
    'pt-BR': 'Nome de usuário',
    'en-US': 'Username',
  },
  'profile.email': {
    'pt-BR': 'E-mail',
    'en-US': 'Email',
  },
  'profile.mostrar': {
    'pt-BR': 'Mostrar',
    'en-US': 'Show',
  },
  'profile.ocultar': {
    'pt-BR': 'Ocultar',
    'en-US': 'Hide',
  },
  'profile.editar': {
    'pt-BR': 'Editar',
    'en-US': 'Edit',
  },

  // Painel de detalhes
  'details.titulo': {
    'pt-BR': 'Título',
    'en-US': 'Title',
  },
  'details.descricao': {
    'pt-BR': 'Descrição',
    'en-US': 'Description',
  },
  'details.data': {
    'pt-BR': 'Data',
    'en-US': 'Date',
  },
  'details.hora': {
    'pt-BR': 'Hora',
    'en-US': 'Time',
  },
  'details.prioridade': {
    'pt-BR': 'Prioridade',
    'en-US': 'Priority',
  },
  'details.etiqueta': {
    'pt-BR': 'Etiqueta',
    'en-US': 'Tag',
  },

  // Prioridades
  'priority.alta': {
    'pt-BR': 'Alta',
    'en-US': 'High',
  },
  'priority.media': {
    'pt-BR': 'Média',
    'en-US': 'Medium',
  },
  'priority.baixa': {
    'pt-BR': 'Baixa',
    'en-US': 'Low',
  },

  // Estados
  'status.todo': {
    'pt-BR': 'A fazer',
    'en-US': 'To do',
  },
  'status.doing': {
    'pt-BR': 'Em progresso',
    'en-US': 'In progress',
  },
  'status.done': {
    'pt-BR': 'Concluído',
    'en-US': 'Done',
  },

  // Modal período personalizado
  'modal.periodoPersonalizado': {
    'pt-BR': 'Adicionar rotina com período personalizado',
    'en-US': 'Add routine with custom period',
  },
  'modal.tipoPeriodo': {
    'pt-BR': 'Tipo de período',
    'en-US': 'Period type',
  },
  'modal.periodo': {
    'pt-BR': 'Período (início e fim)',
    'en-US': 'Range (start and end)',
  },
  'modal.diasEspecificos': {
    'pt-BR': 'Dias específicos',
    'en-US': 'Specific days',
  },
  'modal.recorrente': {
    'pt-BR': 'Recorrente (semanal/mensal)',
    'en-US': 'Recurring (weekly/monthly)',
  },
  'modal.dataInicio': {
    'pt-BR': 'Data de início',
    'en-US': 'Start date',
  },
  'modal.dataTermino': {
    'pt-BR': 'Data de término',
    'en-US': 'End date',
  },
  'modal.repetirDias': {
    'pt-BR': 'Repetir nos dias da semana',
    'en-US': 'Repeat on weekdays',
  },
  'modal.selecionarDatas': {
    'pt-BR': 'Selecionar datas',
    'en-US': 'Select dates',
  },
  'modal.adicionarData': {
    'pt-BR': '+ Adicionar data',
    'en-US': '+ Add date',
  },
  'modal.inicio': {
    'pt-BR': 'Início',
    'en-US': 'Start',
  },
  'modal.frequencia': {
    'pt-BR': 'Frequência',
    'en-US': 'Frequency',
  },
  'modal.repetirCada': {
    'pt-BR': 'Repetir a cada',
    'en-US': 'Repeat every',
  },
  'modal.terminar': {
    'pt-BR': 'Terminar',
    'en-US': 'End',
  },
  'modal.nunca': {
    'pt-BR': 'Nunca',
    'en-US': 'Never',
  },
  'modal.aposOcorrencias': {
    'pt-BR': 'Após ocorrências',
    'en-US': 'After occurrences',
  },
  'modal.emData': {
    'pt-BR': 'Em data',
    'en-US': 'On date',
  },
  'modal.criarRotina': {
    'pt-BR': 'Criar rotina',
    'en-US': 'Create routine',
  },

  // Dias da semana
  'weekday.dom': {
    'pt-BR': 'Dom',
    'en-US': 'Sun',
  },
  'weekday.seg': {
    'pt-BR': 'Seg',
    'en-US': 'Mon',
  },
  'weekday.ter': {
    'pt-BR': 'Ter',
    'en-US': 'Tue',
  },
  'weekday.qua': {
    'pt-BR': 'Qua',
    'en-US': 'Wed',
  },
  'weekday.qui': {
    'pt-BR': 'Qui',
    'en-US': 'Thu',
  },
  'weekday.sex': {
    'pt-BR': 'Sex',
    'en-US': 'Fri',
  },
  'weekday.sab': {
    'pt-BR': 'Sáb',
    'en-US': 'Sat',
  },

  // Frequências
  'frequency.daily': {
    'pt-BR': 'Diária',
    'en-US': 'Daily',
  },
  'frequency.weekly': {
    'pt-BR': 'Semanal',
    'en-US': 'Weekly',
  },
  'frequency.monthly': {
    'pt-BR': 'Mensal',
    'en-US': 'Monthly',
  },

  // Etiquetas existentes
  'tag.pessoal': {
    'pt-BR': '#pessoal',
    'en-US': '#personal',
  },
  'tag.trabalho': {
    'pt-BR': '#trabalho',
    'en-US': '#work',
  },
  'tag.saude': {
    'pt-BR': '#saúde',
    'en-US': '#health',
  },
  'tag.estudos': {
    'pt-BR': '#estudos',
    'en-US': '#studies',
  },
  'tag.geral': {
    'pt-BR': '#geral',
    'en-US': '#general',
  },

  // Estados vazios
  'empty.none': {
    'pt-BR': 'Nenhuma rotina encontrada',
    'en-US': 'No routines found',
  },
  'empty.addRoutines': {
    'pt-BR': 'Adicione rotinas para ver os gráficos',
    'en-US': 'Add routines to see charts',
  },

  // Toasts
  'account.appearance': {
    'pt-BR': 'Idioma e tema',
    'en-US': 'Language and theme'
  },
  'account.theme': {
    'pt-BR': 'Tema',
    'en-US': 'Theme'
  },
  'account.language': {
    'pt-BR': 'Idioma',
    'en-US': 'Language'
  },
  'lang.group': {
    'pt-BR': 'Idioma',
    'en-US': 'Language'
  },
  'form.interval': {
    'pt-BR': 'O intervalo deve ser pelo menos 1.',
    'en-US': 'The interval must be at least 1.'
  },
  'toast.added': {
    'pt-BR': 'Rotina adicionada com sucesso!',
    'en-US': 'Routine added successfully!',
  },
  'toast.saved': {
    'pt-BR': 'Foto do perfil atualizada com sucesso!',
    'en-US': 'Profile photo updated successfully!',
  },
  'toast.deleted': {
    'pt-BR': 'Rotina excluída com sucesso!',
    'en-US': 'Routine deleted successfully!',
  },
  'toast.copied': {
    'pt-BR': 'Rotina duplicada com sucesso!',
    'en-US': 'Routine duplicated successfully!',
  },
  'toast.requiredTitle': {
    'pt-BR': 'O título é obrigatório!',
    'en-US': 'Title is required!',
  },

  // Gráficos
  'chart.weeklyProgress': {
    'pt-BR': 'Progresso Semanal de Tarefas',
    'en-US': 'Weekly Task Progress',
  },
  'chart.timeDistribution': {
    'pt-BR': 'Distribuição do Tempo',
    'en-US': 'Time Distribution',
  },
  'chart.habitsOverTime': {
    'pt-BR': 'Evolução de Hábitos',
    'en-US': 'Habits Over Time',
  },
  'chart.infoWeekly': {
    'pt-BR': 'Acompanhe sua produtividade ao longo da semana',
    'en-US': 'Track your productivity throughout the week',
  },
  'chart.infoTime': {
    'pt-BR': 'Veja como você distribui seu tempo entre diferentes atividades',
    'en-US': 'See how you distribute your time between different activities',
  },
  'chart.infoHabits': {
    'pt-BR': 'Monitore a consistência dos seus hábitos ao longo do tempo',
    'en-US': 'Monitor the consistency of your habits over time',
  },

  // Modal nova etiqueta
  'modal.novaEtiqueta': {
    'pt-BR': 'Nova etiqueta',
    'en-US': 'New tag',
  },
  'modal.nomeEtiqueta': {
    'pt-BR': 'Nome da etiqueta',
    'en-US': 'Tag name',
  },
  'modal.cor': {
    'pt-BR': 'Cor',
    'en-US': 'Color',
  },

  // Calendário
  'calendar.mesAnterior': {
    'pt-BR': 'Mês anterior',
    'en-US': 'Previous month',
  },
  'calendar.proximoMes': {
    'pt-BR': 'Próximo mês',
    'en-US': 'Next month',
  },

  // Notificações

  // Meses e dias da semana
  'nav.aria': {
    'pt-BR': 'Navegação principal',
    'en-US': 'Main navigation'
  },
  'nav.hoje': {
    'pt-BR': 'Hoje',
    'en-US': 'Today'
  },
  'nav.todas': {
    'pt-BR': 'Rotinas',
    'en-US': 'Routines'
  },
  'nav.calendario': {
    'pt-BR': 'Calendário',
    'en-US': 'Calendar'
  },
  'nav.conta': {
    'pt-BR': 'Conta',
    'en-US': 'Account'
  },
  'topbar.home': {
    'pt-BR': 'Página inicial',
    'en-US': 'Home'
  },
  'topbar.quick': {
    'pt-BR': 'Ações rápidas',
    'en-US': 'Quick actions'
  },
  'topbar.theme': {
    'pt-BR': 'Tema da interface',
    'en-US': 'Interface theme'
  },
  'topbar.session': {
    'pt-BR': 'Sessão ativa',
    'en-US': 'Active session'
  },
  'topbar.logout': {
    'pt-BR': 'Sair',
    'en-US': 'Sign out'
  },
  'topbar.openAccount': {
    'pt-BR': 'Abrir conta de {name}',
    'en-US': 'Open {name}\'s account'
  },
  'theme.light': {
    'pt-BR': 'Claro',
    'en-US': 'Light'
  },
  'theme.system': {
    'pt-BR': 'Sistema',
    'en-US': 'System'
  },
  'theme.dark': {
    'pt-BR': 'Escuro',
    'en-US': 'Dark'
  },
  'theme.lightLabel': {
    'pt-BR': 'Tema claro',
    'en-US': 'Light theme'
  },
  'theme.systemLabel': {
    'pt-BR': 'Seguir o sistema',
    'en-US': 'Follow system'
  },
  'theme.darkLabel': {
    'pt-BR': 'Tema escuro',
    'en-US': 'Dark theme'
  },
  'button.novaRotinaLabel': {
    'pt-BR': 'Nova rotina',
    'en-US': 'New routine'
  },
  'button.detalhes': {
    'pt-BR': 'Detalhes',
    'en-US': 'Details'
  },
  'button.concluir': {
    'pt-BR': 'Concluir',
    'en-US': 'Complete'
  },
  'button.openDetails': {
    'pt-BR': 'Abrir detalhes',
    'en-US': 'Open details'
  },
  'board.aria': {
    'pt-BR': 'Quadro de tarefas',
    'en-US': 'Task board'
  },
  'count.one': {
    'pt-BR': '{n} item',
    'en-US': '{n} item'
  },
  'count.many': {
    'pt-BR': '{n} itens',
    'en-US': '{n} items'
  },
  'cal.from': {
    'pt-BR': 'DE',
    'en-US': 'FROM'
  },
  'cal.to': {
    'pt-BR': 'ATÉ',
    'en-US': 'TO'
  },
  'cal.shortcuts': {
    'pt-BR': 'Atalhos do calendário',
    'en-US': 'Calendar shortcuts'
  },
  'cal.chip.today': {
    'pt-BR': 'Hoje',
    'en-US': 'Today'
  },
  'cal.chip.weekend': {
    'pt-BR': 'Fim de semana',
    'en-US': 'Weekend'
  },
  'cal.chip.3d': {
    'pt-BR': '3 dias',
    'en-US': '3 days'
  },
  'cal.chip.1w': {
    'pt-BR': '1 semana',
    'en-US': '1 week'
  },
  'cal.chip.2w': {
    'pt-BR': '2 semanas',
    'en-US': '2 weeks'
  },
  'cal.clear': {
    'pt-BR': 'Limpar',
    'en-US': 'Clear'
  },
  'cal.badge.none': {
    'pt-BR': 'Nenhuma rotina',
    'en-US': 'No routines'
  },
  'cal.badge.one': {
    'pt-BR': '{n} rotina',
    'en-US': '{n} routine'
  },
  'cal.badge.many': {
    'pt-BR': '{n} rotinas',
    'en-US': '{n} routines'
  },
  'cal.dayAria.none': {
    'pt-BR': '{date}',
    'en-US': '{date}'
  },
  'cal.dayAria.one': {
    'pt-BR': '{date}: {n} rotina',
    'en-US': '{date}: {n} routine'
  },
  'cal.dayAria.many': {
    'pt-BR': '{date}: {n} rotinas',
    'en-US': '{date}: {n} routines'
  },
  'day.pick': {
    'pt-BR': 'Escolha um dia',
    'en-US': 'Pick a day'
  },
  'day.pickHint': {
    'pt-BR': 'Toque em um dia do calendário para ver suas rotinas.',
    'en-US': 'Tap a day on the calendar to see your routines.'
  },
  'day.none': {
    'pt-BR': 'Nenhuma rotina neste dia.',
    'en-US': 'No routines on this day.'
  },
  'day.noneRange': {
    'pt-BR': 'Nenhuma rotina neste período.',
    'en-US': 'No routines in this period.'
  },
  'day.noneFiltered': {
    'pt-BR': 'Nenhuma rotina corresponde aos filtros.',
    'en-US': 'No routines match your filters.'
  },
  'day.add': {
    'pt-BR': '+ Adicionar rotina',
    'en-US': '+ Add routine'
  },
  'day.close': {
    'pt-BR': 'Fechar',
    'en-US': 'Close'
  },
  'day.allDay': {
    'pt-BR': 'Dia todo',
    'en-US': 'All day'
  },
  'day.markDone': {
    'pt-BR': 'Marcar como concluída',
    'en-US': 'Mark as done'
  },
  'day.markPending': {
    'pt-BR': 'Marcar como pendente',
    'en-US': 'Mark as pending'
  },
  'details.title': {
    'pt-BR': 'Detalhes',
    'en-US': 'Details'
  },
  'details.aria': {
    'pt-BR': 'Detalhes da rotina',
    'en-US': 'Routine details'
  },
  'modal.removeDate': {
    'pt-BR': 'Remover data',
    'en-US': 'Remove date'
  },
  'unit.weeks': {
    'pt-BR': 'semana(s)',
    'en-US': 'week(s)'
  },
  'tpl.newTask': {
    'pt-BR': 'Nova tarefa',
    'en-US': 'New task'
  },
  'tpl.newRoutine': {
    'pt-BR': 'Nova rotina',
    'en-US': 'New routine'
  },
  'ph.routineName': {
    'pt-BR': 'Nome da rotina',
    'en-US': 'Routine name'
  },
  'account.title': {
    'pt-BR': 'Minha conta',
    'en-US': 'My account'
  },
  'account.name': {
    'pt-BR': 'Nome exibido',
    'en-US': 'Display name'
  },
  'account.edit': {
    'pt-BR': 'Editar',
    'en-US': 'Edit'
  },
  'account.email': {
    'pt-BR': 'E-mail',
    'en-US': 'Email'
  },
  'account.role': {
    'pt-BR': 'Perfil',
    'en-US': 'Role'
  },
  'account.roleAdmin': {
    'pt-BR': 'Administrador',
    'en-US': 'Administrator'
  },
  'account.roleUser': {
    'pt-BR': 'Usuário',
    'en-US': 'User'
  },
  'account.openPanel': {
    'pt-BR': 'Abrir painel',
    'en-US': 'Open panel'
  },
  'account.id': {
    'pt-BR': 'ID da conta',
    'en-US': 'Account ID'
  },
  'account.created': {
    'pt-BR': 'Conta criada em',
    'en-US': 'Account created on'
  },
  'account.session': {
    'pt-BR': 'Sessão',
    'en-US': 'Session'
  },
  'account.sessionActive': {
    'pt-BR': 'Ativa neste dispositivo',
    'en-US': 'Active on this device'
  },
  'account.sessionPersist': {
    'pt-BR': 'mantida por até 30 dias',
    'en-US': 'kept for up to 30 days'
  },
  'account.sessionTemp': {
    'pt-BR': 'encerra ao fechar o navegador',
    'en-US': 'ends when the browser closes'
  },
  'account.editName': {
    'pt-BR': 'Editar nome exibido',
    'en-US': 'Edit display name'
  },
  'account.nameLabel': {
    'pt-BR': 'Nome',
    'en-US': 'Name'
  },
  'account.nameUpdated': {
    'pt-BR': 'Nome atualizado com sucesso!',
    'en-US': 'Name updated successfully!'
  },
  'account.photoAlt': {
    'pt-BR': 'Foto do perfil',
    'en-US': 'Profile photo'
  },
  'security.title': {
    'pt-BR': 'Segurança',
    'en-US': 'Security'
  },
  'security.note': {
    'pt-BR': 'Ações críticas pedem sua senha atual.',
    'en-US': 'Critical actions require your current password.'
  },
  'security.current': {
    'pt-BR': 'Senha atual',
    'en-US': 'Current password'
  },
  'security.endSessions': {
    'pt-BR': 'Encerrar outras sessões',
    'en-US': 'Sign out other sessions'
  },
  'security.processing': {
    'pt-BR': 'Processando…',
    'en-US': 'Processing…'
  },
  'toast.routineSaved': {
    'pt-BR': 'Rotina salva com sucesso!',
    'en-US': 'Routine saved successfully!'
  },
  'err.session': {
    'pt-BR': 'Sessão expirada',
    'en-US': 'Session expired'
  },
  'err.generic': {
    'pt-BR': 'Erro inesperado. Tente novamente.',
    'en-US': 'Unexpected error. Please try again.'
  },
  'toast.completed': {
    'pt-BR': 'Rotina "{title}" concluída!',
    'en-US': 'Routine "{title}" completed!'
  },
  'toast.pending': {
    'pt-BR': 'Rotina "{title}" marcada como pendente.',
    'en-US': 'Routine "{title}" marked as pending.'
  },
  'confirm.delete': {
    'pt-BR': 'Deseja realmente excluir a rotina "{title}"?',
    'en-US': 'Do you really want to delete the routine "{title}"?'
  },
  'copy.prefix': {
    'pt-BR': 'Cópia de {title}',
    'en-US': 'Copy of {title}'
  },
  'tag.required': {
    'pt-BR': 'O nome da etiqueta é obrigatório.',
    'en-US': 'The tag name is required.'
  },
  'tag.exists': {
    'pt-BR': 'Esta etiqueta já existe!',
    'en-US': 'This tag already exists!'
  },
  'tag.added': {
    'pt-BR': 'Etiqueta #{name} adicionada!',
    'en-US': 'Tag #{name} added!'
  },
  'tag.none': {
    'pt-BR': 'Nenhuma etiqueta criada',
    'en-US': 'No tags yet'
  },
  'toast.moved': {
    'pt-BR': 'Rotina movida para: {status}',
    'en-US': 'Routine moved to: {status}'
  },
  'perr.datesRequired': {
    'pt-BR': 'Datas de início e término são obrigatórias',
    'en-US': 'Start and end dates are required'
  },
  'perr.startAfterEnd': {
    'pt-BR': 'Data de início não pode ser posterior à data de término',
    'en-US': 'Start date cannot be after the end date'
  },
  'perr.specificRequired': {
    'pt-BR': 'Pelo menos uma data específica é obrigatória',
    'en-US': 'At least one specific date is required'
  },
  'perr.invalidDate': {
    'pt-BR': 'Data inválida: {date}',
    'en-US': 'Invalid date: {date}'
  },
  'perr.unknownType': {
    'pt-BR': 'Tipo de período desconhecido',
    'en-US': 'Unknown period type'
  },
  'perr.startRequired': {
    'pt-BR': 'Data de início é obrigatória',
    'en-US': 'Start date is required'
  },
  'perr.noValidDates': {
    'pt-BR': 'Nenhuma data válida foi gerada para esta rotina.',
    'en-US': 'No valid dates were generated for this routine.'
  },
  'confirm.bulk': {
    'pt-BR': 'Esta ação criará {n} rotinas. Isso pode afetar o desempenho. Deseja continuar?',
    'en-US': 'This will create {n} routines and may affect performance. Continue?'
  },
  'perr.onDate': {
    'pt-BR': 'Erro na data {date}: {msg}',
    'en-US': 'Error on date {date}: {msg}'
  },
  'created.partial': {
    'pt-BR': '{n} rotina(s) criada(s), {e} com erro.',
    'en-US': '{n} routine(s) created, {e} with errors.'
  },
  'created.ok': {
    'pt-BR': '{n} rotina(s) criada(s) com sucesso!',
    'en-US': '{n} routine(s) created successfully!'
  },
  'created.fail': {
    'pt-BR': 'Erro ao criar rotinas: {msg}',
    'en-US': 'Error creating routines: {msg}'
  },
  'form.selectType': {
    'pt-BR': 'Selecione um tipo de período.',
    'en-US': 'Select a period type.'
  },
  'form.datesRequired': {
    'pt-BR': 'As datas de início e término são obrigatórias.',
    'en-US': 'Start and end dates are required.'
  },
  'form.specificRequired': {
    'pt-BR': 'Pelo menos uma data específica deve ser fornecida.',
    'en-US': 'Provide at least one specific date.'
  },
  'form.endOption': {
    'pt-BR': 'Selecione uma opção de término.',
    'en-US': 'Select an end option.'
  },
  'form.recurStart': {
    'pt-BR': 'A data de início é obrigatória para rotinas recorrentes.',
    'en-US': 'A start date is required for recurring routines.'
  },
  'form.occurrences': {
    'pt-BR': 'O número de ocorrências deve ser pelo menos 1.',
    'en-US': 'The number of occurrences must be at least 1.'
  },
  'form.endDate': {
    'pt-BR': 'A data de término é obrigatória quando selecionada.',
    'en-US': 'The end date is required when selected.'
  },
  'form.error': {
    'pt-BR': 'Erro: {msg}',
    'en-US': 'Error: {msg}'
  },
  'photo.invalid': {
    'pt-BR': 'Por favor, selecione uma imagem válida.',
    'en-US': 'Please select a valid image.'
  },
  'photo.size': {
    'pt-BR': 'A imagem deve ter no máximo 5MB.',
    'en-US': 'The image must be 5MB or smaller.'
  },
  'photo.error': {
    'pt-BR': 'Erro ao carregar a imagem.',
    'en-US': 'Error loading the image.'
  },
  'sample.t1.title': {
    'pt-BR': 'Treino de força (peito e tríceps)',
    'en-US': 'Strength workout (chest and triceps)'
  },
  'sample.t1.desc': {
    'pt-BR': 'Foco em progressão de carga.',
    'en-US': 'Focus on progressive overload.'
  },
  'sample.t2.title': {
    'pt-BR': 'Reunião de planejamento semanal',
    'en-US': 'Weekly planning meeting'
  },
  'sample.t2.desc': {
    'pt-BR': 'Revisar metas e definir prioridades.',
    'en-US': 'Review goals and set priorities.'
  },
  'sample.t3.title': {
    'pt-BR': 'Ler 50 páginas do livro "Atomic Habits"',
    'en-US': 'Read 50 pages of "Atomic Habits"'
  },
  'sample.t3.desc': {
    'pt-BR': 'Hábito de leitura diário.',
    'en-US': 'Daily reading habit.'
  },
  'sample.t4.title': {
    'pt-BR': 'Pagar contas mensais',
    'en-US': 'Pay monthly bills'
  },
  'sample.t4.desc': {
    'pt-BR': 'Água, luz, internet.',
    'en-US': 'Water, electricity, internet.'
  },
  'button.desfazer': {
    'pt-BR': 'Desfazer',
    'en-US': 'Undo'
  },
  'unit.days': {
    'pt-BR': 'dia(s)',
    'en-US': 'day(s)'
  },
  'unit.months': {
    'pt-BR': 'mês(es)',
    'en-US': 'month(s)'
  },
  'word.routine': {
    'pt-BR': 'rotina',
    'en-US': 'routine'
  },
  'word.routines': {
    'pt-BR': 'rotinas',
    'en-US': 'routines'
  },
  'word.done.one': {
    'pt-BR': 'concluída',
    'en-US': 'done'
  },
  'word.done.many': {
    'pt-BR': 'concluídas',
    'en-US': 'done'
  },
  'months': {
    'pt-BR': ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julio', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'],
    'en-US': ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
  },
  'weekdays': {
    'pt-BR': ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'],
    'en-US': ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
  }

};

/*
   2) ESTADO DA APLICAÇÃO
*/

// Estado global que guarda a informação atual do app (não persistida diretamente)
let state = {
  currentView: 'hoje',          // 'hoje' | 'todasRotinas' | 'calendario' | 'config'
  currentViewMode: 'lista',     // 'lista' | 'quadro' | 'calendario' | 'config'
  selectedTask: null,           // referência ao objeto de tarefa selecionado no painel de detalhes
  currentDate: new Date(),      // data usada pelo calendário (mês/ano)
  calSel: undefined,            // seleção do calendário {start,end} | null (limpo) | undefined (1ª vez = hoje)
  dayPanelOpen: false,          // bottom sheet do dia aberto (somente telefone)
  routines: [],                 // array de rotinas (será carregado do localStorage)
  activeTag: null,              // etiqueta usada como filtro (null = nenhuma)
  tags: [],                     // array de tags
  preferences: {},              // preferências do usuário (tema, mostrar concluídas, etc.)
  profile: {}                   // perfil do usuário
};

// Contador simples para gerar IDs únicos (inicia em 1000 para evitar colisão com IDs de exemplo)
let nextId = 1000;

/*
   3) SELETORES DO DOM
*/

// Guardamos referências a elementos do DOM para evitar querySelector repetido
const DOM = {
  app: document.querySelector('.app'),
  filtersBar: document.getElementById('filtersBar'),
  bottomNav: document.getElementById('bottomNav'),
  btnQuickAdd: document.getElementById('btnQuickAdd'),
  todayDate: document.getElementById('todayDate'),
  nowTime: document.getElementById('nowTime'),
  menuLinks: document.querySelectorAll('.menu-link[data-view]'),
  filterLinks: document.querySelectorAll('.menu-link[data-filter]'),
  tagList: document.getElementById('tagList'),
  btnAddTag: document.getElementById('btnAddTag'),
  viewTitle: document.getElementById('viewTitle'),
  viewHoje: document.getElementById('viewHoje'),
  viewTodasRotinas: document.getElementById('viewTodasRotinas'),
  viewQuadro: document.getElementById('viewQuadro'),
  viewCalendario: document.getElementById('viewCalendario'),
  viewConfig: document.getElementById('viewConfig'),
  viewGraficos: document.getElementById('viewGraficos'),
  taskListToday: document.getElementById('taskListToday'),
  todoList: document.querySelector('[data-col="todo"] .card-list'),
  doingList: document.querySelector('[data-col="doing"] .card-list'),
  doneList: document.querySelector('[data-col="done"] .card-list'),
  detailsPanel: document.getElementById('detailsPanel'),
  detailsClose: document.getElementById('detailsClose'),
  detailsForm: document.getElementById('detailsForm'),
  taskTitle: document.getElementById('taskTitle'),
  taskDesc: document.getElementById('taskDesc'),
  taskDate: document.getElementById('taskDate'),
  taskTime: document.getElementById('taskTime'),
  taskPriority: document.getElementById('taskPriority'),
  taskTag: document.getElementById('taskTag'),
  btnSaveTask: document.getElementById('btnSaveTask'),
  btnDeleteTask: document.getElementById('btnDeleteTask'),
  btnDuplicateTask: document.getElementById('btnDuplicateTask'),
  toastsContainer: document.getElementById('toasts'),
  // Configurações
  btnOpenConfig: document.getElementById('btnOpenConfig'),
  themeSwitch: document.getElementById('themeSwitch'),
  chartsPanel: document.getElementById('chartsPanel'),
  filterBar: document.getElementById('filterBar'),
  filterChip: document.getElementById('filterChip'),
  btnClearFilters: document.getElementById('btnClearFilters'),
  btnEditProfile: document.getElementById('btnEditProfile'),
  displayName: document.getElementById('displayName'),
  userName: document.getElementById('userName'),
  userEmail: document.getElementById('userEmail'),
  showEmail: document.getElementById('showEmail'),
  // Calendário
  calTitle: document.getElementById('calTitle'),
  calendarGrid: document.querySelector('.calendar-grid'),
  calBadge: document.getElementById('calBadge'),
  calFrom: document.getElementById('calFrom'),
  calTo: document.getElementById('calTo'),
  dayPanel: document.getElementById('dayPanel'),
  dayPanelTitle: document.getElementById('dayPanelTitle'),
  daySummary: document.getElementById('daySummary'),
  dayBody: document.getElementById('dayBody'),
  dayAdd: document.getElementById('dayAdd'),
  dayClose: document.getElementById('dayClose'),
  dayBackdrop: document.getElementById('dayBackdrop'),
  calPrev: document.getElementById('calPrev'),
  calNext: document.getElementById('calNext'),
  // Período personalizado
  modalCustomPeriod: document.getElementById('modalCustomPeriod'),
  customPeriodForm: document.getElementById('customPeriodForm'),
  customTitle: document.getElementById('customTitle'),
  customDesc: document.getElementById('customDesc'),
  customStartDate: document.getElementById('customStartDate'),
  customEndDate: document.getElementById('customEndDate'),
  customTime: document.getElementById('customTime'),
  customPriority: document.getElementById('customPriority'),
  customTag: document.getElementById('customTag'),
  periodTypeRadios: document.querySelectorAll('input[name="periodType"]'),
  periodRangeSection: document.getElementById('periodRangeSection'),
  periodSpecificSection: document.getElementById('periodSpecificSection'),
  periodRecurringSection: document.getElementById('periodRecurringSection'),
  addDateBtn: document.getElementById('addDateBtn'),
  specificDatesContainer: document.getElementById('specificDatesContainer'),
  recurringFrequency: document.getElementById('recurringFrequency'),
  recurringInterval: document.getElementById('recurringInterval'),
  intervalUnit: document.getElementById('intervalUnit'),
  recurringEndRadios: document.querySelectorAll('input[name="recurringEnd"]'),
  recurringOccurrences: document.getElementById('recurringOccurrences'),
  recurringEndDate: document.getElementById('recurringEndDate'),
  recurringStartDate: document.getElementById('recurringStartDate')
};

// Templates <template> do HTML (clonamos estes quando precisamos criar elementos)
const templates = {
  taskItem: document.getElementById('tplTaskItem'),
  boardCard: document.getElementById('tplBoardCard'),
  toast: document.getElementById('tplToast')
};

/*
   4) SISTEMA DE TRADUÇÃO
*/

// Obtém idioma atual (padrão pt-BR)
function getLang() {
  return (state.preferences.language || 'pt-BR');
}

// Traduz chave (key) com fallback
function t(key) {
  const lang = getLang();
  const entry = I18N[key];
  if (!entry) return key;
  return entry[lang] || entry['pt-BR'] || key;
}

// t() com variáveis: tf('toast.moved', { status: 'Done' })
function tf(key, vars = {}) {
  return t(key).replace(/\{(\w+)\}/g, (_, k) => (vars[k] !== undefined ? vars[k] : `{${k}}`));
}
function isEnglish() { return getLang() === 'en-US'; }

// Etiquetas padrão são traduzidas só na exibição (o nome salvo não muda, então filtros seguem funcionando)
const DEFAULT_TAG_KEYS = { pessoal: 'tag.pessoal', trabalho: 'tag.trabalho', 'saúde': 'tag.saude', saude: 'tag.saude', estudos: 'tag.estudos', geral: 'tag.geral' };
function tagText(name) {
  const key = DEFAULT_TAG_KEYS[String(name || '').toLowerCase()];
  return key ? t(key) : `#${name}`;
}

// Rotinas de exemplo acompanham o idioma enquanto o usuário não as editar
const SAMPLE_IDS = ['t1', 't2', 't3', 't4'];
function markSamples() {
  state.routines.forEach(r => {
    if (r.sample || !SAMPLE_IDS.includes(r.id)) return;
    const e = I18N['sample.' + r.id + '.title'];
    if (e && (r.title === e['pt-BR'] || r.title === e['en-US'])) r.sample = true;
  });
}
function localizeSamples() {
  state.routines.forEach(r => {
    if (!r.sample || !I18N['sample.' + r.id + '.title']) return;
    r.title = t('sample.' + r.id + '.title');
    r.description = t('sample.' + r.id + '.desc');
  });
}

// Guarda o idioma em cookie (o servidor usa para mensagens/telas) e ajusta <html lang>
function syncLangCookie() {
  const v = isEnglish() ? 'en' : 'pt';
  document.cookie = `lb_lang=${v}; path=/; max-age=31536000; SameSite=Lax${location.protocol === 'https:' ? '; Secure' : ''}`;
  document.documentElement.lang = isEnglish() ? 'en' : 'pt-BR';
}

// Aplica tradução nos elementos com data-i18n (texto, placeholder, aria-label, title e alt)
function applyLanguageToDOM() {
  const lang = getLang();
  syncLangCookie();
  syncLangSwitch();
  markSamples();
  localizeSamples();

  document.querySelectorAll('[data-i18n]').forEach(el => {
    const entry = I18N[el.getAttribute('data-i18n')];
    if (entry && entry[lang]) el.textContent = entry[lang];
  });
  ['placeholder', 'aria-label', 'title', 'alt'].forEach(attr => {
    document.querySelectorAll(`[data-i18n-${attr}]`).forEach(el => {
      const entry = I18N[el.getAttribute(`data-i18n-${attr}`)];
      if (entry && entry[lang]) el.setAttribute(attr, entry[lang]);
    });
  });

  updateDynamicTexts();
  updateSpecificTexts();
  render();   // título, calendário, painel do dia, contagens e gráficos no novo idioma

  // Revela a página (boot.js a esconde enquanto o idioma inglês é aplicado, evitando "piscar" em português)
  document.documentElement.removeAttribute('data-i18n');
}

// Textos montados com dados (não são estáticos no HTML)
function updateDynamicTexts() {
  const role = document.getElementById('accountRole');
  if (role) role.textContent = t(role.dataset.role === 'admin' ? 'account.roleAdmin' : 'account.roleUser');

  const sess = document.getElementById('sessionInfo');
  if (sess) {
    sess.textContent = t('account.sessionActive') + ' · ' +
      t(sess.dataset.persistent === 'true' ? 'account.sessionPersist' : 'account.sessionTemp');
  }
  const avatar = document.getElementById('btnOpenConfig');
  if (avatar) avatar.setAttribute('aria-label', tf('topbar.openAccount', { name: BOOT.nome || '' }));
}

function updateSpecificTexts() {
  const lang = getLang();

  // Atualiza dias da semana no modal de período personalizado
  const weekdayLabels = {
    0: 'weekday.dom', 1: 'weekday.seg', 2: 'weekday.ter',
    3: 'weekday.qua', 4: 'weekday.qui', 5: 'weekday.sex', 6: 'weekday.sab'
  };

  document.querySelectorAll('.weekday-option').forEach((option, index) => {
    const span = option.querySelector('span');
    const key = weekdayLabels[index];
    if (span && key && I18N[key] && I18N[key][lang]) {
      span.textContent = I18N[key][lang];
    }
  });

  // Atualiza opções de frequência
  const frequencyOptions = document.querySelectorAll('#recurringFrequency option');
  if (frequencyOptions.length >= 3) {
    frequencyOptions[0].textContent = I18N['frequency.daily'][lang];
    frequencyOptions[1].textContent = I18N['frequency.weekly'][lang];
    frequencyOptions[2].textContent = I18N['frequency.monthly'][lang];
  }

  // Atualiza opções de prioridade e unidade do intervalo
  updatePriorityOptions();
  updateIntervalUnit();
}

function updatePriorityOptions() {
  const lang = getLang();

  // Atualiza no painel de detalhes
  const priorityOptions = document.querySelectorAll('#taskPriority option');
  if (priorityOptions.length >= 3) {
    priorityOptions[0].textContent = I18N['priority.baixa'][lang];
    priorityOptions[1].textContent = I18N['priority.media'][lang];
    priorityOptions[2].textContent = I18N['priority.alta'][lang];
  }

  // Atualiza no modal personalizado
  const customPriorityOptions = document.querySelectorAll('#customPriority option');
  if (customPriorityOptions.length >= 3) {
    customPriorityOptions[0].textContent = I18N['priority.baixa'][lang];
    customPriorityOptions[1].textContent = I18N['priority.media'][lang];
    customPriorityOptions[2].textContent = I18N['priority.alta'][lang];
  }
}

// Toast multilíngue
function showToastTranslation(key, type = 'info') {
  const msg = t(key);
  showToast(msg, type);
}

// Seletor de idioma PT | EN (radiogroup com setas, estado ativo e indicador deslizante)
function syncLangSwitch() {
  const lang = getLang();
  if (DOM.app) DOM.app.setAttribute('data-lang-pref', lang);
  document.querySelectorAll('#langToggle [data-lang]').forEach(b => {
    const on = b.dataset.lang === lang;
    b.setAttribute('aria-checked', String(on));
    b.tabIndex = on ? 0 : -1;
  });
}
function setupLangSwitch() {
  const btns = [...document.querySelectorAll('#langToggle [data-lang]')];
  btns.forEach((b, i) => {
    b.addEventListener('click', () => { if (b.dataset.lang !== getLang()) changeLanguage(b.dataset.lang); });
    b.addEventListener('keydown', e => {
      const dir = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
      if (!dir) return;
      e.preventDefault();
      const next = btns[(i + dir + btns.length) % btns.length];
      next.focus();
      changeLanguage(next.dataset.lang);
    });
  });
}

// Troca o idioma sem recarregar a página
function changeLanguage(newLang) {
  state.preferences.language = newLang === 'en-US' ? 'en-US' : 'pt-BR';
  saveData();
  applyLanguageToDOM();
}

/*
   5) INICIALIZAÇÃO
*/

// Função de inicialização que configura tudo e renderiza o estado inicial
function init() {
  // Migra (uma única vez) os dados da chave antiga, que era compartilhada entre contas
  try {
    const legacy = localStorage.getItem(LEGACY_STORAGE_KEY);
    if (legacy && !localStorage.getItem(STORAGE_KEY)) {
      const old = JSON.parse(legacy);
      delete old.profile;   // perfil agora vem do servidor
      localStorage.setItem(STORAGE_KEY, JSON.stringify(old));
    }
    if (legacy) localStorage.removeItem(LEGACY_STORAGE_KEY);
  } catch (err) { console.warn('Migração de dados locais ignorada:', err); }

  // Carrega dados do localStorage (ou DEFAULT_DATA)
  loadData();

  // Perfil vem do servidor (fonte da verdade); remove resíduos sensíveis do storage
  state.profile = Object.assign({}, state.profile, { displayName: BOOT.nome });
  delete state.profile.email;
  delete state.profile.userName;

  // Garante que nextId seja maior que quaisquer IDs existentes (evita colisão)
  state.routines.forEach(t => {
    // tenta extrair número do id (assumindo formato 'tN')
    const match = String(t.id).replace(/^t/, '');
    const idNum = parseInt(match, 10);
    if (!isNaN(idNum) && idNum >= nextId) nextId = idNum + 1;
  });

  // Configura listeners de eventos (interações do usuário)
  setupEventListeners();

  // Configurar troca de foto do perfil
  setupProfilePhotoChange();

  // Carregar foto do perfil salva
  loadProfilePhoto();

  // Atualiza relógio e agenda de atualização periódica
  updateClock();
  setInterval(updateClock, 60000); // atualiza a hora a cada minuto

  // Inicializa drag & drop do Kanban
  setupDragAndDrop();

  // Carrega configurações
  loadSettings();

  // Aplica traduções
  applyLanguageToDOM();

  // Renderiza etiquetas - IMPORTANTE: Adicionar esta linha
  renderTags();

  // Renderiza a interface inicial de acordo com a view selecionada
  render();
}

/*
   6) PERSISTÊNCIA (localStorage)
*/

// Carrega os dados salvos no localStorage. Se não existir, usa DEFAULT_DATA
function loadData() {
  try {
    const savedData = localStorage.getItem(STORAGE_KEY);
    if (savedData) {
      const parsedData = JSON.parse(savedData);
      // Usa fallback para cada parte caso esteja indefinida
      state.routines = parsedData.routines || DEFAULT_DATA.routines;
      state.tags = parsedData.tags || DEFAULT_DATA.tags;
      state.preferences = parsedData.preferences || DEFAULT_DATA.preferences;
      state.profile = parsedData.profile || DEFAULT_DATA.profile;
    } else {
      // Primeiro uso — carrega os dados padrão
      state.routines = DEFAULT_DATA.routines.slice();
      state.tags = DEFAULT_DATA.tags.slice();
      state.preferences = Object.assign({}, DEFAULT_DATA.preferences);
      state.profile = Object.assign({}, DEFAULT_DATA.profile);
      // Salva imediatamente para criar a chave no localStorage
      saveData();
    }

    // Aplica preferências visuais (tema)
    if (DOM.app) applyTheme(state.preferences.theme || 'system');
  } catch (err) {
    // Em caso de erro de parsing, restauramos o padrão para evitar travar a app
    console.error('Erro ao carregar dados do storage:', err);
    state.routines = DEFAULT_DATA.routines.slice();
    state.tags = DEFAULT_DATA.tags.slice();
    state.preferences = Object.assign({}, DEFAULT_DATA.preferences);
    state.profile = Object.assign({}, DEFAULT_DATA.profile);
    saveData();
  }
}

// Salva o estado relevante no localStorage
function saveData() {
  try {
    const dataToSave = {
      routines: state.routines,
      tags: state.tags,
      preferences: state.preferences,
      profile: state.profile
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(dataToSave));

    // Se estiver na view de gráficos, atualizar os gráficos
    refreshCharts();
  } catch (err) {
    console.error('Erro ao salvar dados no storage:', err);
  }
}

/*
   7) UTILITÁRIOS (helpers)
*/

// Gera um ID único simples para novas rotinas (prefixo 't' + contador)
function generateId() {
  return 't' + (nextId++);
}

// Mostrar um toast (notificação temporária)
// message: texto, type: 'info'|'success'|'error' (usado apenas para classes)
function showToast(message, type = 'info', duration = 3000) {
  // Sem avisos a cada ação comum: só erros e alertas (algo falhou) aparecem.
  if (type === 'success' || type === 'info') return;
  if (!templates.toast || !DOM.toastsContainer) {
    // fallback console se os elementos não existirem
    console.log(`[${type}] ${message}`);
    return;
  }

  // Clona o template do toast
  const toastElement = templates.toast.content.cloneNode(true);
  const toast = toastElement.querySelector('.toast');
  // Insere o conteúdo e a classe de tipo
  toast.querySelector('.toast-content').textContent = message;
  toast.classList.add(type);

  // Adiciona o toast ao container (prepend para mostrar em cima)
  DOM.toastsContainer.prepend(toast);

  // Fecha ao clicar no botão 'close' interno
  const closeBtn = toast.querySelector('.toast-close');
  if (closeBtn) {
    closeBtn.setAttribute('aria-label', t('day.close'));
    closeBtn.addEventListener('click', () => toast.remove());
  }

  // Auto-destrói após 'duration' ms (aplica uma classe para animação, se existir)
  setTimeout(() => {
    toast.classList.add('fade-out');
    // remove depois da transição (evita remoção imediata cortando animação)
    toast.addEventListener('transitionend', () => {
      try { toast.remove(); } catch (e) { }
    });
  }, duration);
}

// Converte um objeto Date em string 'YYYY-MM-DD' para inputs do tipo date
function formatDateForInput(date) {
  if (!date) return '';
  // Se for string já no formato ISO, tenta apenas retornar a parte de data
  if (typeof date === 'string' && /^\d{4}-\d{2}-\d{2}/.test(date)) {
    return date.split('T')[0];
  }
  // Se for Date
  if (date instanceof Date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
  return '';
}

// Normaliza string de tag removendo '#' e espaços
function normalizeTag(tagStr) {
  if (!tagStr) return undefined;
  return tagStr.replace('#', '').trim();
}

/*
   8) CRUD DE ROTINAS (Add / Toggle / Open / Save / Delete / Duplicate)
*/

// Adiciona uma nova rotina ao estado e salva
function addNewRoutine({ title, description, date, time, priority, tag, status = 'todo', completed = false }) {
  // Validação mínima
  if (!title || !title.trim()) {
    showToastTranslation('toast.requiredTitle', 'error');
    return null;
  }

  // Normalizar etiqueta e verificar se existe
  let normalizedTag = tag ? normalizeTag(tag) : undefined;
  if (normalizedTag && !getTagByName(normalizedTag)) {
    // Se a etiqueta não existe, criar automaticamente
    addNewTag({
      name: normalizedTag,
      color: '#888' // Cor padrão
    });
  }

  const newRoutine = {
    id: generateId(),
    title: title.trim(),
    description: description || '',
    date: date || undefined,
    time: time || undefined,
    priority: priority || 'medium',
    tag: normalizedTag,
    status: status,
    completed: !!completed
  };

  state.routines.push(newRoutine);
  saveData();
  render();
  showToastTranslation('toast.added', 'success');

  return newRoutine;
}

// Alterna marcação de concluída/pendente para uma rotina pelo ID
function toggleTaskCompletion(taskId) {
  const task = state.routines.find(t => t.id === taskId);
  if (!task) return;

  // Inverte o booleano completed
  task.completed = !task.completed;

  // Ajuste do status se necessário
  if (task.completed) {
    task.status = 'done';
    showToast(tf('toast.completed', { title: task.title }), 'success');
  } else {
    // se estava 'done' e foi desmarcada, movemos para 'todo' por padrão
    if (task.status === 'done') task.status = 'todo';
    showToast(tf('toast.pending', { title: task.title }), 'info');
  }

  saveData();
  render();
}

// Abre painel de detalhes com o conteúdo da tarefa
function openTaskDetails(taskId) {
  const task = state.routines.find(t => t.id === taskId);
  if (!task || !DOM.detailsPanel) return;

  state.selectedTask = task;

  // Preenche o formulário com os dados da tarefa
  if (DOM.taskTitle) DOM.taskTitle.value = task.title || '';
  if (DOM.taskDesc) DOM.taskDesc.value = task.description || '';
  if (DOM.taskPriority) DOM.taskPriority.value = task.priority || 'medium';
  if (DOM.taskTag) DOM.taskTag.value = task.tag ? `#${task.tag}` : '';

  // Ajuste de data para input evitando problemas de timezone
  if (task.date) {
    // cria um objeto Date a partir do string 'YYYY-MM-DD'
    const d = new Date(task.date + 'T00:00:00');
    DOM.taskDate.value = formatDateForInput(d);
  } else {
    if (DOM.taskDate) DOM.taskDate.value = '';
  }

  if (DOM.taskTime) DOM.taskTime.value = task.time || '';

  // Atualiza título do painel
  const detailsTitle = document.getElementById('detailsTitle');
  if (detailsTitle) detailsTitle.textContent = task.title;

  // Exibe painel de detalhes (aria-hidden e classes para animação)
  DOM.detailsPanel.setAttribute('aria-hidden', 'false');
  DOM.detailsPanel.classList.add('is-open');
}

// Fecha painel de detalhes e limpa seleção
function closeDetails() {
  state.selectedTask = null;
  if (!DOM.detailsPanel) return;
  DOM.detailsPanel.setAttribute('aria-hidden', 'true');
  DOM.detailsPanel.classList.remove('is-open');
  // Reseta o formulário visualmente (não altera dados não salvos)
  if (DOM.detailsForm) DOM.detailsForm.reset();
}

// Salva as alterações feitas no painel de detalhes
function saveTaskDetails(e) {
  // This function intended to be attached to detailsForm submit
  if (e && e.preventDefault) e.preventDefault();
  if (!state.selectedTask) return;

  // Recupera os valores do formulário
  const title = DOM.taskTitle ? DOM.taskTitle.value.trim() : '';
  const description = DOM.taskDesc ? DOM.taskDesc.value : '';
  const date = DOM.taskDate ? DOM.taskDate.value || undefined : undefined;
  const time = DOM.taskTime ? DOM.taskTime.value || undefined : undefined;
  const priority = DOM.taskPriority ? DOM.taskPriority.value : 'medium';
  const tag = DOM.taskTag ? normalizeTag(DOM.taskTag.value) : undefined;

  if (!title) {
    showToastTranslation('toast.requiredTitle', 'error');
    return;
  }

  // Atualiza o objeto no estado
  const task = state.selectedTask;
  task.title = title;
  task.description = description;
  task.date = date;
  task.time = time;
  task.priority = priority;
  task.tag = tag;
  delete task.sample;   // editada pelo usuário: deixa de acompanhar a tradução do exemplo

  // Persistência e re-render
  saveData();
  render();
  closeDetails();
  showToastTranslation('toast.routineSaved', 'success');
}

// Exclui a tarefa selecionada
function deleteCurrentTask() {
  if (!state.selectedTask) return;

  const confirmed = confirm(tf('confirm.delete', { title: state.selectedTask.title }));
  if (!confirmed) return;

  state.routines = state.routines.filter(t => t.id !== state.selectedTask.id);
  saveData();
  render();
  closeDetails();
  showToastTranslation('toast.deleted', 'info');
}

// Duplica a tarefa selecionada
function duplicateCurrentTask() {
  if (!state.selectedTask) return;

  const original = state.selectedTask;
  const copy = Object.assign({}, original, {
    id: generateId(),
    title: tf('copy.prefix', { title: original.title }),
    sample: false,
    completed: false,
    status: 'todo'
  });

  state.routines.push(copy);
  saveData();
  render();
  closeDetails();
  showToastTranslation('toast.copied', 'success');
}

/*
   9) GESTÃO DE ETIQUETAS (TAGS)
*/

// Função para abrir o modal de nova etiqueta
function openAddTagModal() {
  const modal = document.getElementById('modalAddTag');
  if (!modal) return;

  // Limpar formulário
  const form = document.getElementById('addTagForm');
  if (form) form.reset();

  // Definir cor padrão
  const colorInput = document.getElementById('tagColor');
  if (colorInput) colorInput.value = '#4f46e5';

  // Focar no campo de nome
  const nameInput = document.getElementById('tagName');
  if (nameInput) nameInput.focus();

  // Abrir modal
  if (modal.showModal) {
    modal.showModal();
  }
}

// Função para processar o formulário de nova etiqueta
function processAddTagForm(e) {
  if (e && e.preventDefault) e.preventDefault();

  // Verificar se é o botão cancelar
  const submitter = e.submitter;
  if (submitter && submitter.value === 'cancel') {
    closeAddTagModal();
    return;
  }

  // Coletar dados do formulário
  const nameInput = document.getElementById('tagName');
  const colorInput = document.getElementById('tagColor');

  if (!nameInput || !colorInput) return;

  const name = nameInput.value.trim();
  const color = colorInput.value;

  // Validação
  if (!name) {
    showToastTranslation('toast.requiredTitle', 'error');
    return;
  }

  // Adicionar etiqueta
  addNewTag({ name, color });

  // Fechar modal
  closeAddTagModal();
}

// Função para fechar o modal de etiqueta
function closeAddTagModal() {
  const modal = document.getElementById('modalAddTag');
  if (!modal) return;

  // Limpar formulário
  const form = document.getElementById('addTagForm');
  if (form) form.reset();

  // Fechar modal
  if (modal.close) modal.close();
}

// Adiciona nova etiqueta ao estado (verifica duplicidade por nome)
function addNewTag({ name, color }) {
  if (!name || !name.trim()) {
    showToast(t('tag.required'), 'error');
    return null;
  }

  const normalized = name.trim().toLowerCase();

  // Verificar se já existe (case insensitive)
  if (state.tags.some(t => t.name.toLowerCase() === normalized)) {
    showToast(t('tag.exists'), 'error');
    return null;
  }

  const newTag = {
    id: `tag${Date.now()}`, // ID único baseado no timestamp
    name: normalized,
    color: color || '#888'
  };

  state.tags.push(newTag);
  saveData();
  renderTags();

  showToast(tf('tag.added', { name: newTag.name }), 'success');
  return newTag;
}

// Renderiza as tags na sidebar e no datalist do formulário
function renderTags() {
  if (!DOM.tagList) return;

  // Limpar lista atual
  DOM.tagList.innerHTML = '';

  // Atualizar datalist para sugestões
  const datalist = document.getElementById('datalistTags');
  if (datalist) {
    datalist.innerHTML = '';

    state.tags.forEach(tag => {
      const option = document.createElement('option');
      option.value = `#${tag.name}`;
      datalist.appendChild(option);
    });
  }

  // Se não houver etiquetas, mostrar mensagem
  if (state.tags.length === 0) {
    const emptyMsg = document.createElement('li');
    emptyMsg.className = 'empty-state';
    emptyMsg.textContent = t('tag.none');
    emptyMsg.style.padding = '8px';
    emptyMsg.style.color = 'var(--color-text-secondary)';
    emptyMsg.style.fontStyle = 'italic';
    DOM.tagList.appendChild(emptyMsg);
    return;
  }

  // Renderizar cada etiqueta
  state.tags.forEach(tag => {
    const li = document.createElement('li');
    const a = document.createElement('a');
    a.className = 'tag chip';
    a.href = '#';
    a.dataset.tag = tag.name;
    const isActiveTag = !!state.activeTag && state.activeTag.toLowerCase() === tag.name.toLowerCase();
    a.classList.toggle('is-active', isActiveTag);
    a.setAttribute('aria-pressed', String(isActiveTag));
    a.textContent = tagText(tag.name);

    // Aplicar cor da etiqueta
    a.style.borderColor = tag.color;
    a.style.color = tag.color;
    a.style.backgroundColor = tag.color + '20'; // Adiciona transparência

    // Evento de clique para filtrar por etiqueta
    a.addEventListener('click', (e) => {
      e.preventDefault();
      filterByTag(tag.name);
    });

    li.appendChild(a);
    DOM.tagList.appendChild(li);
  });
}

// Função para filtrar por etiqueta
function filterByTag(tagName) {
  // Clicar de novo na etiqueta ativa remove o filtro; senão ativa (e desliga o filtro rápido)
  const same = state.activeTag && state.activeTag.toLowerCase() === tagName.toLowerCase();
  state.activeTag = same ? null : tagName;
  if (DOM.filterLinks && DOM.filterLinks.length) {
    DOM.filterLinks.forEach(l => l.classList.remove('is-active'));
  }
  // Se estiver em Conta, volta para Hoje para o filtro ter efeito visível
  if (!['hoje', 'todasRotinas', 'calendario'].includes(state.currentView)) {
    setCurrentView('hoje');
  } else {
    render();
  }
}

function clearAllFilters() {
  state.activeTag = null;
  if (DOM.filterLinks) DOM.filterLinks.forEach(l => l.classList.remove('is-active'));
  render();
}

// Mostra o filtro ativo ("#trabalho", "Pendentes"...) com botão de limpar
function updateFilterBar() {
  if (!DOM.filterBar || !DOM.filterChip) return;
  const link = document.querySelector('.menu-link[data-filter].is-active');
  const label = state.activeTag ? '#' + state.activeTag : (link ? link.textContent.trim() : '');
  const visible = !!label && ['hoje', 'todasRotinas', 'calendario'].includes(state.currentView);
  DOM.filterBar.hidden = !visible;
  if (visible) DOM.filterChip.textContent = label;
}

// Função para obter etiqueta por nome
function getTagByName(tagName) {
  return state.tags.find(tag => tag.name.toLowerCase() === tagName.toLowerCase());
}

/* 
   10) FILTRAGEM E LISTAGEM DE TAREFAS
*/

// Retorna um array de tarefas filtradas de acordo com a view atual e filtros rápidos
function getFilteredTasks() {
  // Começa com uma cópia de todas as tasks
  let tasks = state.routines.slice();

  // Constroi data de referência para hoje (00:00)
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  // Filtra conforme state.currentView
  switch (state.currentView) {
    case 'hoje':
      tasks = tasks.filter(task => {
        if (!task.date) return false;
        const td = new Date(task.date + 'T00:00:00');
        td.setHours(0, 0, 0, 0);
        return td.getTime() === today.getTime();
      });
      break;
    case 'todasRotinas':
      // sem filtro por data
      break;
    case 'calendario':
      // Apenas tarefas com data aparecem no calendário
      tasks = tasks.filter(task => task.date);
      break;
    default:
      break;
  }

  // Filtro por etiqueta (vale para Hoje, Todas as Rotinas e Calendário)
  if (state.activeTag) {
    const wanted = state.activeTag.toLowerCase();
    tasks = tasks.filter(t => t.tag && t.tag.toLowerCase() === wanted);
  }

  // Filtros rápidos ativos na sidebar (um por vez)
  const activeFilterLink = document.querySelector('.menu-link[data-filter].is-active');
  if (activeFilterLink) {
    const filter = activeFilterLink.dataset.filter;
    switch (filter) {
      case 'pendentes':
        tasks = tasks.filter(t => !t.completed);
        break;
      case 'concluidas':
        tasks = tasks.filter(t => t.completed);
        break;
      case 'alta':
        tasks = tasks.filter(t => t.priority === 'high');
        break;
      case 'media':
        tasks = tasks.filter(t => t.priority === 'medium');
        break;
      case 'baixa':
        tasks = tasks.filter(t => t.priority === 'low');
        break;
      case 'semData':
        tasks = tasks.filter(t => !t.date);
        break;
      default:
        break;
    }
  }

  return tasks;
}

/*
   11) RENDERIZAÇÃO (Lista / Quadro / Calendário / Config)
*/

// Atualiza título da view (ex.: Hoje, Calendário)
function updateViewTitle() {
  const titles = {
    'hoje': t('view.hoje'),
    'todasRotinas': t('view.todasRotinas'),
    'calendario': t('view.calendario'),
    'config': t('view.config')
  };
  if (DOM.viewTitle) DOM.viewTitle.textContent = titles[state.currentView] || 'Rotinas';
  document.title = (DOM.viewTitle ? DOM.viewTitle.textContent : 'LifeBuild') + ' — LifeBuild';
}

// Renderiza a lista principal (usada no modo 'lista')
function renderTaskList() {
  // Decide qual container usar dependendo da view ativa.
  // Por padrão tentamos usar a .task-list dentro da view ativa.
  let targetList = null;
  const activeViewId = `view${state.currentView.charAt(0).toUpperCase()}${state.currentView.slice(1)}`; // ex: 'todasRotinas' -> 'viewTodasRotinas'
  const activeView = document.getElementById(activeViewId);
  if (activeView) {
    targetList = activeView.querySelector('.task-list');
  }
  // fallback para o container padrão (hoje)
  if (!targetList) targetList = DOM.taskListToday;
  if (!targetList) return;
  targetList.innerHTML = '';
  const tasks = getFilteredTasks();
  if (!tasks || tasks.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'empty-state';
    empty.textContent = t('empty.none');
    targetList.appendChild(empty);
    return;
  }
  tasks.forEach(task => targetList.appendChild(createTaskElement(task)));
}

// Renderiza lista específica (usada quando filtramos por tag, por exemplo)
function renderTaskListWithTasks(tasks) {
  // Reusa a lógica de escolher o container correto (view-aware)
  let targetList = null;
  const activeViewId = `view${state.currentView.charAt(0).toUpperCase()}${state.currentView.slice(1)}`;
  const activeView = document.getElementById(activeViewId);
  if (activeView) targetList = activeView.querySelector('.task-list');
  if (!targetList) targetList = DOM.taskListToday;
  if (!targetList) return;
  targetList.innerHTML = '';

  if (!tasks || tasks.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'empty-state';
    empty.textContent = t('empty.none');
    DOM.taskListToday.appendChild(empty);
    return;
  }
  tasks.forEach(task => {
    const el = createTaskElement(task);
    DOM.taskListToday.appendChild(el);
  });
}

// Render principal que decide qual modo desenhar
function render() {
  if (DOM.app) DOM.app.setAttribute('data-view', state.currentView);   // posiciona o indicador da barra inferior
  if (DOM.filtersBar) DOM.filtersBar.hidden = !['hoje', 'todasRotinas', 'calendario'].includes(state.currentView);
  if (state.currentView !== 'calendario') closeSheet(false);
  updateViewTitle();
  renderTags(); // garante que as tags estejam atualizadas

  // Oculta todas as views primeiro
  const views = document.querySelectorAll('.view');
  views.forEach(view => view.classList.remove('is-active'));

  // Mostra a view ativa baseada no currentView
  switch (state.currentView) {
    case 'hoje':
      if (DOM.viewHoje) DOM.viewHoje.classList.add('is-active');
      renderTaskList();
      break;
    case 'todasRotinas':
      if (DOM.viewTodasRotinas) DOM.viewTodasRotinas.classList.add('is-active');
      renderTaskList();
      break;
    case 'calendario':
      if (DOM.viewCalendario) DOM.viewCalendario.classList.add('is-active');
      renderCalendar();
      break;
    case 'config':
      if (DOM.viewConfig) DOM.viewConfig.classList.add('is-active');
      renderProfile();
      break;
    default:
      if (DOM.viewHoje) DOM.viewHoje.classList.add('is-active');
      renderTaskList();
  }

  updateFilterBar();
  placeChartsPanel();
}

/*
  11.1) Render - Quadro Kanban
*/

function countText(n) { return tf(n === 1 ? 'count.one' : 'count.many', { n }); }

// Renderiza o quadro Kanban preenchendo as colunas por status
function renderBoard() {
  if (!DOM.todoList || !DOM.doingList || !DOM.doneList) return;
  DOM.todoList.innerHTML = '';
  DOM.doingList.innerHTML = '';
  DOM.doneList.innerHTML = '';

  // Usa getFilteredTasks para respeitar filtros
  const tasks = getFilteredTasks();

  // Para cada tarefa, cria um card e o coloca na coluna correta
  tasks.forEach(task => {
    const card = createBoardCard(task);
    if (task.status === 'done') DOM.doneList.appendChild(card);
    else if (task.status === 'doing') DOM.doingList.appendChild(card);
    else DOM.todoList.appendChild(card);
  });

  // Atualiza contadores (se existirem no DOM)
  const todoCount = document.getElementById('todoCount');
  const doingCount = document.getElementById('doingCount');
  const doneCount = document.getElementById('doneCount');
  if (todoCount) todoCount.textContent = countText(DOM.todoList.children.length);
  if (doingCount) doingCount.textContent = countText(DOM.doingList.children.length);
  if (doneCount) doneCount.textContent = countText(DOM.doneList.children.length);
}

/*
  11.2) Render - Calendário
*/

// Renderiza o calendário do mês atual (state.currentDate)
/* ===========================================================
   CALENDÁRIO — card (cabeçalho De/Até, mês, grade, atalhos) + painel do dia
   - state.calSel = { start, end } em 'YYYY-MM-DD' (um dia = start === end)
   - Clique = escolhe o dia; Shift+clique ou atalhos (fim de semana, 3 dias, 1/2 semanas) = intervalo
   - Usa o MESMO getFilteredTasks() de Hoje / Todas as Rotinas (filtros e etiquetas valem aqui)
   =========================================================== */
let calendarByDate = {};
const SHEET_MQ = window.matchMedia ? window.matchMedia('(max-width: 699px)') : { matches: false, addEventListener() {} };

const isoOf = (d) => formatDateForInput(d);
const parseISO = (iso) => { const [y, m, d] = iso.split('-').map(Number); return new Date(y, m - 1, d); };
const addDaysISO = (iso, n) => { const d = parseISO(iso); d.setDate(d.getDate() + n); return isoOf(d); };
const todayISO = () => isoOf(new Date());
const fmtShort = (iso) => parseISO(iso).toLocaleDateString(getLang(), { month: 'short', day: 'numeric' });
const fmtLong = (iso) => parseISO(iso).toLocaleDateString(getLang(), { weekday: 'long', month: 'long', day: 'numeric' });
const cap = (str) => str.charAt(0).toUpperCase() + str.slice(1);

function selRange() {
  const r = state.calSel;
  if (!r) return null;
  return r.start <= r.end ? r : { start: r.end, end: r.start };
}

// Intervalo que cada atalho produziria (também usado para destacar o atalho ativo)
function chipRange(kind) {
  const today = todayISO();
  if (kind === 'today') return { start: today, end: today };
  if (kind === 'weekend') {
    const toSat = (6 - new Date().getDay() + 7) % 7;       // próximo sábado (hoje, se for sábado)
    const start = addDaysISO(today, toSat);
    return { start, end: addDaysISO(start, 1) };
  }
  const n = Number(kind);                                    // 3, 7 ou 14 dias a partir do início da seleção
  const r = selRange();
  const start = r ? r.start : today;
  return { start, end: addDaysISO(start, n - 1) };
}

function renderCalendar() {
  if (!DOM.calendarGrid || !DOM.calTitle) return;

  if (state.calSel === undefined) { const t0 = todayISO(); state.calSel = { start: t0, end: t0 }; }

  // Mesmo pipeline de filtros das outras abas; indexa por data para o desenho ser barato
  const tasks = getFilteredTasks();
  calendarByDate = {};
  tasks.forEach(task => { (calendarByDate[String(task.date).slice(0, 10)] ||= []).push(task); });

  const lang = getLang();
  const year = state.currentDate.getFullYear();
  const month = state.currentDate.getMonth();

  // Título: mês forte + ano suave
  DOM.calTitle.textContent = '';
  const mEl = document.createElement('span'); mEl.textContent = I18N.months[lang][month];
  const yEl = document.createElement('span'); yEl.className = 'cal-year'; yEl.textContent = ' ' + year;
  DOM.calTitle.append(mEl, yEl);

  const grid = DOM.calendarGrid;
  grid.textContent = '';

  // Iniciais dos dias (segunda primeiro): M T W T F S S
  for (let i = 0; i < 7; i++) {
    const h = document.createElement('div');
    h.className = 'cal-dow';
    h.setAttribute('aria-hidden', 'true');
    h.textContent = new Date(2024, 0, 1 + i).toLocaleDateString(lang, { weekday: 'narrow' }).toUpperCase();
    grid.appendChild(h);
  }

  const lead = (new Date(year, month, 1).getDay() + 6) % 7;  // células vazias antes do dia 1
  for (let i = 0; i < lead; i++) {
    const blank = document.createElement('div');
    blank.className = 'cal-blank';
    grid.appendChild(blank);
  }

  const r = selRange();
  const today = todayISO();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  // Só um botão da grade fica no Tab (roving tabindex): início da seleção, hoje ou dia 1
  const inMonth = (iso) => iso && iso.slice(0, 7) === `${year}-${String(month + 1).padStart(2, '0')}`;
  const anchor = r && inMonth(r.start) ? r.start : (inMonth(today) ? today : isoOf(new Date(year, month, 1)));

  for (let d = 1; d <= daysInMonth; d++) {
    const iso = isoOf(new Date(year, month, d));
    const list = calendarByDate[iso] || [];
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'cal-day';
    btn.dataset.date = iso;
    btn.tabIndex = iso === anchor ? 0 : -1;

    if (iso === today) btn.classList.add('is-today');
    if (r && iso >= r.start && iso <= r.end) {
      btn.classList.add('in-range');
      if (iso === r.start) btn.classList.add('range-start');
      if (iso === r.end) btn.classList.add('range-end');
      if (r.start === r.end) btn.classList.add('range-single');
      if (iso === r.start || iso === r.end) btn.classList.add('is-selected');
    }
    btn.setAttribute('aria-pressed', String(btn.classList.contains('in-range')));

    const num = document.createElement('span');
    num.className = 'cal-num';
    num.textContent = d;
    btn.appendChild(num);

    if (list.length) {   // indicador discreto: até 3 pontinhos; esmaecido se tudo estiver concluído
      const dots = document.createElement('span');
      dots.className = 'cal-dots' + (list.every(x => x.completed) ? ' is-done' : '');
      dots.setAttribute('aria-hidden', 'true');
      for (let k = 0; k < Math.min(list.length, 3); k++) dots.appendChild(document.createElement('i'));
      btn.appendChild(dots);
    }

    const n = list.length;
    btn.setAttribute('aria-label', tf(n === 0 ? 'cal.dayAria.none' : n === 1 ? 'cal.dayAria.one' : 'cal.dayAria.many', { date: fmtLong(iso), n }));
    grid.appendChild(btn);
  }

  updateCalHeader(tasks);
  updateCalChips();
  renderDayPanel();
}

// Cabeçalho "DE / ATÉ" e selo com o total de rotinas (da seleção ou do mês)
function updateCalHeader(monthTasks) {
  const r = selRange();
  if (DOM.calFrom) DOM.calFrom.textContent = r ? fmtShort(r.start) : '—';
  if (DOM.calTo) DOM.calTo.textContent = r ? fmtShort(r.end) : '—';

  let count;
  if (r) {
    count = 0;
    for (let iso = r.start, guard = 0; iso <= r.end && guard < 400; iso = addDaysISO(iso, 1), guard++) {
      count += (calendarByDate[iso] || []).length;
    }
  } else {
    const prefix = `${state.currentDate.getFullYear()}-${String(state.currentDate.getMonth() + 1).padStart(2, '0')}`;
    count = monthTasks.filter(x => String(x.date).startsWith(prefix)).length;
  }
  if (DOM.calBadge) {
    DOM.calBadge.textContent = count === 0 ? t('cal.badge.none') : tf(count === 1 ? 'cal.badge.one' : 'cal.badge.many', { n: count });
  }
}

function updateCalChips() {
  const r = selRange();
  document.querySelectorAll('[data-cal-chip]').forEach(chip => {
    const kind = chip.dataset.calChip;
    if (kind === 'clear') { chip.disabled = !r; return; }
    const want = chipRange(kind);
    const on = !!r && r.start === want.start && r.end === want.end;
    chip.classList.toggle('is-active', on);
    chip.setAttribute('aria-pressed', String(on));
  });
}

function activeFilterCount() {
  return (state.activeTag ? 1 : 0) + (document.querySelector('.menu-link[data-filter].is-active') ? 1 : 0);
}

function makeDayItem(task) {
  const li = document.createElement('li');
  li.className = 'day-item' + (task.completed ? ' is-done' : '');

  const check = document.createElement('button');
  check.type = 'button';
  check.className = 'day-check';
  check.dataset.taskId = task.id;
  check.setAttribute('aria-pressed', String(!!task.completed));
  check.setAttribute('aria-label', `${t(task.completed ? 'day.markPending' : 'day.markDone')}: ${task.title}`);
  check.addEventListener('click', () => {
    toggleTaskCompletion(task.id);   // salva e re-renderiza (calendário, painel e gráficos)
    requestAnimationFrame(() => document.querySelector(`.day-check[data-task-id="${task.id}"]`)?.focus());
  });

  const main = document.createElement('div');
  main.className = 'day-main';
  const title = document.createElement('button');
  title.type = 'button';
  title.className = 'day-title';
  title.textContent = task.title;
  title.addEventListener('click', () => openTaskDetails(task.id));

  const meta = document.createElement('div');
  meta.className = 'day-meta';
  const time = document.createElement('span');
  time.className = 'day-time';
  time.textContent = task.time || t('day.allDay');
  meta.appendChild(time);

  if (task.tag) {
    const tag = document.createElement('span');
    tag.className = 'tag';
    tag.textContent = tagText(task.tag);
    const info = state.tags.find(x => x.name === task.tag);
    if (info) { tag.style.color = info.color; tag.style.borderColor = info.color; tag.style.backgroundColor = info.color + '20'; }
    meta.appendChild(tag);
  }
  const prio = document.createElement('span');
  const p = task.priority || 'medium';
  prio.className = `day-prio ${p}`;
  prio.textContent = t({ high: 'priority.alta', medium: 'priority.media', low: 'priority.baixa' }[p]);
  meta.appendChild(prio);

  main.append(title, meta);
  li.append(check, main);
  return li;
}

// Painel "o que você vai fazer neste dia" (abaixo/ao lado do calendário; bottom sheet no telefone)
function renderDayPanel() {
  if (!DOM.dayPanel) return;
  const r = selRange();
  DOM.dayBody.textContent = '';

  if (!r) {
    DOM.dayPanelTitle.textContent = t('day.pick');
    DOM.daySummary.textContent = '';
    const hint = document.createElement('p');
    hint.className = 'day-empty';
    hint.textContent = t('day.pickHint');
    DOM.dayBody.appendChild(hint);
    DOM.dayAdd.hidden = true;
    return;
  }
  DOM.dayAdd.hidden = false;

  const single = r.start === r.end;
  DOM.dayPanelTitle.textContent = single ? cap(fmtLong(r.start)) : `${fmtShort(r.start)} – ${fmtShort(r.end)}`;

  const groups = [];
  let total = 0, done = 0;
  for (let iso = r.start, guard = 0; iso <= r.end && guard < 400; iso = addDaysISO(iso, 1), guard++) {
    const list = (calendarByDate[iso] || []).slice().sort((a, b) => (a.time || '99:99').localeCompare(b.time || '99:99'));
    if (list.length) { groups.push([iso, list]); total += list.length; done += list.filter(x => x.completed).length; }
  }
  DOM.daySummary.textContent = total
    ? `${total} ${t(total === 1 ? 'word.routine' : 'word.routines')} · ${done} ${t(done === 1 ? 'word.done.one' : 'word.done.many')}`
    : '';

  if (!total) {
    const empty = document.createElement('p');
    empty.className = 'day-empty';
    empty.textContent = activeFilterCount() ? t('day.noneFiltered') : t(single ? 'day.none' : 'day.noneRange');
    DOM.dayBody.appendChild(empty);
    return;
  }
  groups.forEach(([iso, list]) => {
    if (!single) {
      const h = document.createElement('h4');
      h.className = 'day-group';
      h.textContent = cap(fmtLong(iso));
      DOM.dayBody.appendChild(h);
    }
    const ul = document.createElement('ul');
    ul.className = 'day-list';
    list.forEach(task => ul.appendChild(makeDayItem(task)));
    DOM.dayBody.appendChild(ul);
  });
}

function selectDay(iso, { extend = false } = {}) {
  if (extend && state.calSel) state.calSel = { start: state.calSel.start, end: iso };
  else state.calSel = { start: iso, end: iso };
  renderCalendar();
  openSheet();
  document.querySelector(`.cal-day[data-date="${iso}"]`)?.focus({ preventScroll: true });
}

function applyCalChip(kind) {
  if (kind === 'clear') {
    state.calSel = null;
    closeSheet(false);
  } else {
    const r = chipRange(kind);
    state.calSel = r;
    const d = parseISO(r.start);
    state.currentDate = new Date(d.getFullYear(), d.getMonth(), 1);   // mostra o mês do início
  }
  renderCalendar();
  if (kind !== 'clear') openSheet();
}

function openSheet() {
  if (!SHEET_MQ.matches || !DOM.dayPanel || !state.calSel) return;
  state.dayPanelOpen = true;
  DOM.dayPanel.classList.add('is-open');
  DOM.dayBackdrop.hidden = false;
  document.body.classList.add('sheet-open');
  DOM.dayPanel.focus({ preventScroll: true });
}

function closeSheet(restoreFocus = true) {
  if (!DOM.dayPanel) return;
  const wasOpen = DOM.dayPanel.classList.contains('is-open');
  state.dayPanelOpen = false;
  DOM.dayPanel.classList.remove('is-open');
  if (DOM.dayBackdrop) DOM.dayBackdrop.hidden = true;
  document.body.classList.remove('sheet-open');
  if (wasOpen && restoreFocus) document.querySelector('.cal-day.range-start')?.focus({ preventScroll: true });
}

function openAddForSelection() {
  if (!DOM.modalCustomPeriod) return;
  const r = selRange();
  const start = r ? r.start : todayISO();
  const end = r ? r.end : start;
  if (DOM.customStartDate) DOM.customStartDate.value = start;
  if (DOM.customEndDate) DOM.customEndDate.value = end;
  if (DOM.recurringStartDate) DOM.recurringStartDate.value = start;
  closeSheet(false);
  openCustomPeriodModal();
}

// Setas navegam pela grade (roving tabindex)
function onCalendarKeydown(e) {
  const btn = e.target.closest('.cal-day');
  if (!btn) return;
  const delta = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key];
  if (!delta) return;
  e.preventDefault();
  const next = DOM.calendarGrid.querySelector(`.cal-day[data-date="${addDaysISO(btn.dataset.date, delta)}"]`);
  if (!next) return;
  DOM.calendarGrid.querySelectorAll('.cal-day').forEach(b => { b.tabIndex = -1; });
  next.tabIndex = 0;
  next.focus();
}

function setupCalendarUI() {
  if (DOM.calendarGrid) {
    DOM.calendarGrid.addEventListener('click', (e) => {
      const btn = e.target.closest('.cal-day');
      if (btn) selectDay(btn.dataset.date, { extend: e.shiftKey });
    });
    DOM.calendarGrid.addEventListener('keydown', onCalendarKeydown);
  }
  document.querySelectorAll('[data-cal-chip]').forEach(chip => {
    chip.addEventListener('click', () => applyCalChip(chip.dataset.calChip));
  });
  if (DOM.dayAdd) DOM.dayAdd.addEventListener('click', openAddForSelection);
  if (DOM.dayClose) DOM.dayClose.addEventListener('click', () => closeSheet());
  if (DOM.dayBackdrop) DOM.dayBackdrop.addEventListener('click', () => closeSheet());
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && DOM.dayPanel && DOM.dayPanel.classList.contains('is-open')) closeSheet();
  });
  // Ao sair do modo telefone (girar/redimensionar), o painel volta a ser um bloco normal
  SHEET_MQ.addEventListener('change', () => { if (!SHEET_MQ.matches) closeSheet(false); });
}


/*
  12) CRIAÇÃO DE ELEMENTOS (task item e board card)
*/

// Cria e retorna um elemento li.populado para a lista usando o template tplTaskItem
function createTaskElement(task) {
  if (!templates.taskItem) {
    // fallback simples
    const li = document.createElement('li');
    li.textContent = task.title;
    return li;
  }

  // Clona o template
  const clone = templates.taskItem.content.cloneNode(true);
  const li = clone.querySelector('li');
  // Marca ID no dataset para referência
  li.dataset.taskId = task.id;
  // Adiciona classe visual se concluída
  if (task.completed) li.classList.add('is-completed');
  // Adicionar classe se a tarefa faz parte de uma rotina com múltiplas datas
  if (task.isRecurring || task.parentRoutineId) {
    li.classList.add('has-multiple-dates');
  }

  // Checkbox para concluir/toggle
  const checkbox = clone.querySelector('.checkbox input');
  if (checkbox) {
    checkbox.checked = !!task.completed;
    checkbox.addEventListener('change', () => toggleTaskCompletion(task.id));
  }

  // Título
  const titleEl = clone.querySelector('.task-title');
  if (titleEl) titleEl.textContent = task.title || '';

  // Due / data
  const dueEl = clone.querySelector('.due');
  if (dueEl) {
    if (task.date) {
      const d = new Date(task.date + 'T00:00:00');
      dueEl.textContent = d.toLocaleDateString(getLang());
      // marca atraso se não concluída e data passada
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      if (!task.completed && d < today) dueEl.classList.add('overdue');
      else dueEl.classList.remove('overdue');
    } else {
      dueEl.textContent = t('filter.semData');
    }
  }

  // Priority
  const prioEl = clone.querySelector('.priority');
  if (prioEl) {
    prioEl.className = 'priority'; // reset classes
    const priorityText = {
      'high': t('filter.alta'),
      'medium': t('filter.media'),
      'low': t('filter.baixa')
    };
    prioEl.textContent = priorityText[task.priority] || t('filter.media');
    prioEl.classList.add(task.priority || 'medium'); // adiciona classe 'high'|'medium'|'low' para estilo
  }

  // Tag
  const tagEl = clone.querySelector('.tag');
  if (tagEl) {
    if (task.tag) {
      tagEl.textContent = tagText(task.tag);
      const tagInfo = state.tags.find(t => t.name === task.tag);
      if (tagInfo) {
        // define cor de fundo levemente translúcida e cor do texto
        tagEl.style.backgroundColor = tagInfo.color + '20'; // adiciona transparência simples
        tagEl.style.color = tagInfo.color;
      }
    } else {
      tagEl.textContent = t('tag.geral');
    }
  }

  // Botão abrir detalhes
  const openBtn = clone.querySelector('.task-open');
  if (openBtn) { openBtn.setAttribute('aria-label', t('button.openDetails')); openBtn.addEventListener('click', () => openTaskDetails(task.id)); }

  // Drag start (para Kanban)
  li.addEventListener('dragstart', (e) => {
    e.dataTransfer.setData('text/plain', task.id);
  });

  // Retorna o fragmento (elemento li)
  return clone;
}

// Cria e retorna um card para o quadro a partir do template tplBoardCard
function createBoardCard(task) {
  if (!templates.boardCard) {
    const div = document.createElement('div');
    div.textContent = task.title;
    return div;
  }

  const clone = templates.boardCard.content.cloneNode(true);
  const card = clone.querySelector('.card');
  card.dataset.taskId = task.id;
  card.draggable = true;
  if (task.completed) card.classList.add('is-completed');
  // Adicionar classe se a tarefa faz parte de uma rotina com múltiplas datas
  if (task.isRecurring || task.parentRoutineId) {
    card.classList.add('has-multiple-dates');
  }

  // Título
  const title = clone.querySelector('.card-title');
  if (title) title.textContent = task.title;

  // Due date
  const dueEl = clone.querySelector('.due');
  if (dueEl) {
    if (task.date) {
      const d = new Date(task.date + 'T00:00:00');
      dueEl.textContent = d.toLocaleDateString(getLang());
      const today = new Date(); today.setHours(0, 0, 0, 0);
      if (!task.completed && d < today) dueEl.classList.add('overdue');
      else dueEl.classList.remove('overdue');
    } else {
      dueEl.textContent = t('filter.semData');
    }
  }

  // Priority
  const prioEl = clone.querySelector('.priority');
  if (prioEl) {
    prioEl.className = 'priority';
    const priorityText = {
      'high': t('filter.alta'),
      'medium': t('filter.media'),
      'low': t('filter.baixa')
    };
    prioEl.textContent = priorityText[task.priority] || t('filter.media');
    prioEl.classList.add(task.priority || 'medium');
  }

  // Tag
  const tagEl = clone.querySelector('.tag');
  if (tagEl) {
    if (task.tag) {
      tagEl.textContent = tagText(task.tag);
      const tagInfo = state.tags.find(t => t.name === task.tag);
      if (tagInfo) {
        tagEl.style.backgroundColor = tagInfo.color + '20';
        tagEl.style.color = tagInfo.color;
      }
    } else {
      tagEl.textContent = t('tag.geral');
    }
  }

  // Status visual
  const statusEl = clone.querySelector('.status');
  if (statusEl) {
    if (task.status === 'done') statusEl.style.backgroundColor = '#10b981';
    else if (task.status === 'doing') statusEl.style.backgroundColor = '#f59e0b';
    else statusEl.style.backgroundColor = '#e5e7eb';
  }

  // Ações (detalhes e concluir/desfazer)
  const actionButtons = clone.querySelectorAll('.card-actions button');
  if (actionButtons.length >= 2) {
    actionButtons[0].textContent = t('button.detalhes');
    actionButtons[0].addEventListener('click', () => openTaskDetails(task.id)); // Detalhes
    // Botão concluir / desfazer
    actionButtons[1].textContent = task.completed ? t('button.desfazer') : t('button.concluir');
    actionButtons[1].addEventListener('click', () => toggleTaskCompletion(task.id));
  }

  // Drag start
  card.addEventListener('dragstart', (e) => {
    e.dataTransfer.setData('text/plain', task.id);
  });

  return clone;
}

/*
  13) DRAG & DROP (Kanban)
*/

// Configura eventos de drag & drop nas colunas
function setupDragAndDrop() {
  // Seleciona colunas .column
  const columns = document.querySelectorAll('.column');
  if (!columns || columns.length === 0) return;

  columns.forEach(col => {
    // Quando um item é arrastado por cima de uma coluna
    col.addEventListener('dragenter', (e) => {
      e.preventDefault();
      col.classList.add('drag-over');
    });
    col.addEventListener('dragover', (e) => {
      e.preventDefault(); // necessário para permitir drop
    });
    col.addEventListener('dragleave', () => {
      col.classList.remove('drag-over');
    });
    // Evento drop final que move a tarefa entre status
    col.addEventListener('drop', handleDrop);
  });

  // Garante que o documento permita drops (evita abrir arquivos arrastados)
  document.addEventListener('dragover', (e) => { e.preventDefault(); });
}

// Handler quando um item é dropado em uma coluna
function handleDrop(e) {
  e.preventDefault();
  const col = e.currentTarget;
  col.classList.remove('drag-over');

  // Recupera o taskId do dataTransfer
  const taskId = e.dataTransfer.getData('text/plain');
  if (!taskId) return;

  const newStatus = col.dataset.col; // espera 'todo' | 'doing' | 'done'
  const task = state.routines.find(t => t.id === taskId);
  if (!task) return;

  // Atualiza status e completed de acordo
  task.status = newStatus || 'todo';
  task.completed = newStatus === 'done';

  // Persistência e render
  saveData();
  render(); // chama render (ou renderBoard para menor custo)

  const statusText = { todo: t('status.todo'), doing: t('status.doing'), done: t('status.done') };
  showToast(tf('toast.moved', { status: statusText[newStatus] || statusText.todo }), 'info');
}

/*
  14) CONFIGURAÇÕES E PREFERÊNCIAS
*/

// Carrega o tema salvo (o idioma é aplicado por applyLanguageToDOM)
function loadSettings() {
  applyTheme((state.preferences && state.preferences.theme) || 'system');
  loadProfilePhoto();
}

// ---- Tema: claro | escuro | sistema (seletor segmentado na barra superior) ----
const THEME_MQ = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;

function resolveTheme(pref) {
  if (pref === 'dark' || pref === 'light') return pref;
  return THEME_MQ && THEME_MQ.matches ? 'dark' : 'light';
}

// Aplica a preferência: data-theme recebe o tema efetivo; data-theme-pref posiciona o indicador animado
function applyTheme(pref) {
  const valid = ['light', 'dark', 'system'].includes(pref) ? pref : 'system';
  state.preferences.theme = valid;
  if (DOM.app) {
    DOM.app.setAttribute('data-theme-pref', valid);
    DOM.app.setAttribute('data-theme', resolveTheme(valid));
  }
  if (DOM.themeSwitch) {
    DOM.themeSwitch.querySelectorAll('[role="radio"]').forEach(btn => {
      const on = btn.dataset.themeValue === valid;
      btn.setAttribute('aria-checked', String(on));
      btn.tabIndex = on ? 0 : -1;
    });
  }
  refreshCharts();   // cores dos gráficos acompanham o tema
}

function setupThemeSwitch() {
  if (!DOM.themeSwitch) return;
  const buttons = [...DOM.themeSwitch.querySelectorAll('[role="radio"]')];
  const choose = (value) => { applyTheme(value); saveData(); };
  buttons.forEach((btn, i) => {
    btn.addEventListener('click', () => choose(btn.dataset.themeValue));
    btn.addEventListener('keydown', (e) => {          // setas movem a seleção (padrão radiogroup)
      const dir = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
      if (!dir) return;
      e.preventDefault();
      const next = buttons[(i + dir + buttons.length) % buttons.length];
      next.focus();
      choose(next.dataset.themeValue);
    });
  });
  // No modo "sistema", acompanha mudanças do sistema operacional em tempo real
  if (THEME_MQ) THEME_MQ.addEventListener('change', () => {
    if (state.preferences.theme === 'system') applyTheme('system');
  });
}

// Renderiza o perfil do usuário
function renderProfile() {
  if (DOM.displayName && state.profile.displayName) {
    DOM.displayName.textContent = state.profile.displayName;
  }
  if (DOM.userName && state.profile.userName) {
    DOM.userName.textContent = state.profile.userName;
  }
  if (DOM.userEmail && state.profile.email) {
    DOM.userEmail.textContent = state.profile.email;
  }
}

/*
  15) SISTEMA DE PERÍODO PERSONALIZADO - VERSÃO CORRIGIDA
*/

// Abrir modal de período personalizado - VERSÃO CORRIGIDA
function openCustomPeriodModal() {
  if (!DOM.modalCustomPeriod) return;

  // Definir data mínima como hoje
  const today = new Date().toISOString().split('T')[0];
  if (DOM.customStartDate) DOM.customStartDate.min = today;
  if (DOM.customEndDate) DOM.customEndDate.min = today;
  if (DOM.recurringStartDate) DOM.recurringStartDate.min = today;
  if (DOM.recurringEndDate) DOM.recurringEndDate.min = today;

  // Limpar formulário
  DOM.customPeriodForm.reset();

  // Inicializar valores padrão
  if (DOM.customStartDate) DOM.customStartDate.value = today;
  if (DOM.customEndDate) DOM.customEndDate.value = today;
  if (DOM.recurringStartDate) DOM.recurringStartDate.value = today;
  
  // Inicializar dias da semana (segunda a sexta selecionados por padrão)
  const weekdayCheckboxes = document.querySelectorAll('.weekday-option input[type="checkbox"]');
  weekdayCheckboxes.forEach((checkbox, index) => {
    checkbox.checked = index >= 1 && index <= 5; // Segunda a sexta
  });

  // Mostrar seção padrão (intervalo)
  showPeriodSection('range');

  // Inicializar estados dos campos
  updateIntervalUnit();
  toggleRecurringEndFields();

  // Abrir modal
  if (DOM.modalCustomPeriod.showModal) DOM.modalCustomPeriod.showModal();
  if (DOM.customTitle) DOM.customTitle.focus();
}

// Função para fechar o modal de período personalizado
function closeCustomPeriodModal() {
  if (!DOM.modalCustomPeriod) return;

  // Limpar formulário
  if (DOM.customPeriodForm) DOM.customPeriodForm.reset();

  // Limpar campos de datas específicas
  if (DOM.specificDatesContainer) {
    DOM.specificDatesContainer.innerHTML = '';
  }

  // Fechar modal
  if (DOM.modalCustomPeriod.close) DOM.modalCustomPeriod.close();
}

// Mostrar seção específica baseada no tipo de período selecionado - VERSÃO CORRIGIDA
function showPeriodSection(type) {
  // Esconder todas as seções
  if (DOM.periodRangeSection) DOM.periodRangeSection.style.display = 'none';
  if (DOM.periodSpecificSection) DOM.periodSpecificSection.style.display = 'none';
  if (DOM.periodRecurringSection) DOM.periodRecurringSection.style.display = 'none';

  // Mostrar a seção selecionada
  switch (type) {
    case 'range':
      if (DOM.periodRangeSection) DOM.periodRangeSection.style.display = 'block';
      break;
    case 'specific':
      if (DOM.periodSpecificSection) {
        DOM.periodSpecificSection.style.display = 'block';
        // Garantir que há pelo menos um campo de data
        if (!DOM.specificDatesContainer.querySelector('.specific-date')) {
          addSpecificDateField();
        }
      }
      break;
    case 'recurring':
      if (DOM.periodRecurringSection) {
        DOM.periodRecurringSection.style.display = 'block';
        // Definir data mínima para hoje
        const today = new Date().toISOString().split('T')[0];
        if (DOM.recurringStartDate) DOM.recurringStartDate.min = today;
        if (DOM.recurringEndDate) DOM.recurringEndDate.min = today;
      }
      break;
  }
}

// Adicionar campo de data para dias específicos - VERSÃO CORRIGIDA
function addSpecificDateField() {
  if (!DOM.specificDatesContainer) return;

  const dateRow = document.createElement('div');
  dateRow.className = 'date-input-row';

  const dateInput = document.createElement('input');
  dateInput.type = 'date';
  dateInput.className = 'specific-date';
  dateInput.required = true;
  
  // Definir data mínima como hoje
  const today = new Date().toISOString().split('T')[0];
  dateInput.min = today;

  const removeBtn = document.createElement('button');
  removeBtn.type = 'button';
  removeBtn.className = 'btn icon only remove-date';
  removeBtn.setAttribute('aria-label', 'Remover data');
  removeBtn.textContent = '✕';

  removeBtn.addEventListener('click', function () {
    dateRow.remove();
    // Se não houver mais campos, adicionar um vazio
    if (DOM.specificDatesContainer.children.length === 0) {
      addSpecificDateField();
    }
  });

  dateRow.appendChild(dateInput);
  dateRow.appendChild(removeBtn);
  DOM.specificDatesContainer.appendChild(dateRow);
  
  // Focar no novo campo
  setTimeout(() => dateInput.focus(), 100);
}

// Atualizar unidade de intervalo baseada na frequência - VERSÃO CORRIGIDA
function updateIntervalUnit() {
  if (!DOM.recurringFrequency || !DOM.intervalUnit) return;

  const frequency = DOM.recurringFrequency.value;
  const unit = t({ weekly: 'unit.weeks', monthly: 'unit.months' }[frequency] || 'unit.days');
  DOM.intervalUnit.textContent = unit;
}

// Habilitar/desabilitar campos de término baseado na seleção - VERSÃO CORRIGIDA
function toggleRecurringEndFields() {
  const selectedRadio = document.querySelector('input[name="recurringEnd"]:checked');
  if (!selectedRadio) return;
  
  const selectedValue = selectedRadio.value;

  if (DOM.recurringOccurrences) {
    DOM.recurringOccurrences.disabled = selectedValue !== 'after';
    if (!DOM.recurringOccurrences.value) {
      DOM.recurringOccurrences.value = '10';
    }
  }

  if (DOM.recurringEndDate) {
    DOM.recurringEndDate.disabled = selectedValue !== 'on';
    if (!DOM.recurringEndDate.value && selectedValue === 'on') {
      const today = new Date();
      today.setMonth(today.getMonth() + 1); // 1 mês a partir de hoje
      DOM.recurringEndDate.value = today.toISOString().split('T')[0];
    }
  }
}

// Gerar todas as datas para uma rotina baseada no tipo de período - VERSÃO CORRIGIDA
function generateRoutineDates(periodType, formData) {
  let dates = [];

  try {
    switch (periodType) {
      case 'range':
        if (!formData.startDate || !formData.endDate) {
          throw new Error(t('perr.datesRequired'));
        }

        const start = new Date(formData.startDate + 'T00:00:00');
        const end = new Date(formData.endDate + 'T00:00:00');
        
        if (start > end) {
          throw new Error(t('perr.startAfterEnd'));
        }

        const selectedDays = formData.selectedDays && formData.selectedDays.length > 0 
          ? formData.selectedDays 
          : [1, 2, 3, 4, 5]; // Padrão: dias de semana

        let current = new Date(start);
        while (current <= end) {
          if (selectedDays.includes(current.getDay())) {
            dates.push(formatDateForInput(current));
          }
          current.setDate(current.getDate() + 1);
          
          // Limite de segurança
          if (dates.length > 365) break;
        }
        break;

      case 'specific':
        if (!formData.specificDates || formData.specificDates.length === 0) {
          throw new Error(t('perr.specificRequired'));
        }

        dates = formData.specificDates
          .filter(date => date && date.trim() !== '')
          .map(date => {
            const dateObj = new Date(date + 'T00:00:00');
            if (isNaN(dateObj.getTime())) {
              throw new Error(tf('perr.invalidDate', { date }));
            }
            return formatDateForInput(dateObj);
          })
          .filter((date, index, self) => self.indexOf(date) === index); // Remover duplicatas
        break;

      case 'recurring':
        dates = generateRecurringDates(formData);
        break;

      default:
        throw new Error(t('perr.unknownType'));
    }
  } catch (error) {
    console.error('Erro ao gerar datas:', error);
    showToast(error.message, 'error');
    return [];
  }

  return dates;
}

// Gerar datas para rotinas recorrentes - VERSÃO CORRIGIDA
function generateRecurringDates(formData) {
  const dates = [];
  
  if (!formData.startDate) {
    throw new Error(t('perr.startRequired'));
  }

  const startDate = new Date(formData.startDate + 'T00:00:00');
  const frequency = formData.frequency || 'weekly';
  const interval = parseInt(formData.interval) || 1;

  if (interval < 1) {
    throw new Error('Intervalo deve ser pelo menos 1');
  }

  let currentDate = new Date(startDate);
  let occurrenceCount = 0;
  
  const maxOccurrences = formData.endType === 'after' ? parseInt(formData.occurrences) || 10 : Infinity;
  const endDate = formData.endType === 'on' && formData.endDate 
    ? new Date(formData.endDate + 'T00:00:00') 
    : null;

  // Validar datas
  if (endDate && startDate > endDate) {
    throw new Error(t('perr.startAfterEnd'));
  }

  while (occurrenceCount < 365) { // Limite de segurança
    // Verificar condições de término
    if (formData.endType === 'after' && occurrenceCount >= maxOccurrences) {
      break;
    }
    if (formData.endType === 'on' && currentDate > endDate) {
      break;
    }

    dates.push(formatDateForInput(currentDate));
    occurrenceCount++;

    // Avançar para a próxima data baseada na frequência
    switch (frequency) {
      case 'daily':
        currentDate.setDate(currentDate.getDate() + interval);
        break;
      case 'weekly':
        currentDate.setDate(currentDate.getDate() + (7 * interval));
        break;
      case 'monthly':
        currentDate.setMonth(currentDate.getMonth() + interval);
        // Ajustar para o último dia do mês se necessário
        const nextMonth = new Date(currentDate);
        nextMonth.setMonth(nextMonth.getMonth() + 1);
        nextMonth.setDate(0);
        if (currentDate.getDate() > nextMonth.getDate()) {
          currentDate.setDate(nextMonth.getDate());
        }
        break;
    }

    // Parar se exceder um limite razoável
    if (occurrenceCount >= 365) break;
  }

  return dates;
}

// Adicionar múltiplas rotinas baseadas nas datas geradas - VERSÃO CORRIGIDA
function addRoutinesWithCustomPeriod(formData) {
  try {
    const dates = generateRoutineDates(formData.periodType, formData);

    if (dates.length === 0) {
      showToast(t('perr.noValidDates'), 'error');
      return;
    }

    // Aviso para muitas rotinas
    if (dates.length > 50) {
      const confirmed = confirm(tf('confirm.bulk', { n: dates.length }));
      if (!confirmed) return;
    }

    let createdCount = 0;
    const errors = [];

    dates.forEach((date, index) => {
      try {
        const routineData = {
          title: formData.title + (dates.length > 1 ? ` (${index + 1}/${dates.length})` : ''),
          description: formData.description,
          date: date,
          time: formData.time,
          priority: formData.priority,
          tag: formData.tag,
          status: 'todo',
          completed: false,
          isRecurring: formData.periodType === 'recurring'
        };

        const result = addNewRoutine(routineData);
        if (result) createdCount++;
      } catch (error) {
        errors.push(tf('perr.onDate', { date, msg: error.message }));
      }
    });

    if (errors.length > 0) {
      console.error('Erros ao criar rotinas:', errors);
      showToast(tf('created.partial', { n: createdCount, e: errors.length }), 'warning');
    } else {
      showToast(tf('created.ok', { n: createdCount }), 'success');
    }
  } catch (error) {
    console.error('Erro ao adicionar rotinas:', error);
    showToast(tf('created.fail', { msg: error.message }), 'error');
  }
}

// Processar formulário de período personalizado - VERSÃO COMPLETAMENTE CORRIGIDA
function processCustomPeriodForm(e) {
  if (e && e.preventDefault) e.preventDefault();

  // Verificar se é o botão cancelar
  const submitter = e.submitter;
  if (submitter && submitter.value === 'cancel') {
    closeCustomPeriodModal();
    return;
  }

  // Coletar dados básicos do formulário
  const title = DOM.customTitle ? DOM.customTitle.value.trim() : '';
  const description = DOM.customDesc ? DOM.customDesc.value : '';
  const time = DOM.customTime ? DOM.customTime.value || undefined : undefined;
  const priority = DOM.customPriority ? DOM.customPriority.value : 'medium';
  const tag = DOM.customTag ? normalizeTag(DOM.customTag.value) : undefined;

  if (!title) {
    showToastTranslation('toast.requiredTitle', 'error');
    return;
  }

  // Determinar tipo de período selecionado
  const periodTypeRadio = document.querySelector('input[name="periodType"]:checked');
  if (!periodTypeRadio) {
    showToast(t('form.selectType'), 'error');
    return;
  }

  const periodType = periodTypeRadio.value;
  let formData = {
    title,
    description,
    time,
    priority,
    tag,
    periodType
  };

  // Coletar dados específicos do tipo de período
  try {
    switch (periodType) {
      case 'range':
        const startDate = DOM.customStartDate ? DOM.customStartDate.value : '';
        const endDate = DOM.customEndDate ? DOM.customEndDate.value : '';

        if (!startDate || !endDate) {
          showToast(t('form.datesRequired'), 'error');
          return;
        }

        // Coletar dias da semana selecionados
        const selectedDays = [];
        document.querySelectorAll('.weekday-option input[type="checkbox"]:checked').forEach(cb => {
          selectedDays.push(parseInt(cb.value));
        });

        formData.startDate = startDate;
        formData.endDate = endDate;
        formData.selectedDays = selectedDays;
        break;

      case 'specific':
        const specificDates = [];
        document.querySelectorAll('.specific-date').forEach(input => {
          if (input.value) specificDates.push(input.value);
        });

        if (specificDates.length === 0) {
          showToast(t('form.specificRequired'), 'error');
          return;
        }

        formData.specificDates = specificDates;
        break;

      case 'recurring':
        const recurringStartDate = DOM.recurringStartDate ? DOM.recurringStartDate.value : '';
        const frequency = DOM.recurringFrequency ? DOM.recurringFrequency.value : 'weekly';
        const interval = DOM.recurringInterval ? parseInt(DOM.recurringInterval.value) : 1;
        const endTypeRadio = document.querySelector('input[name="recurringEnd"]:checked');
        
        if (!endTypeRadio) {
          showToast(t('form.endOption'), 'error');
          return;
        }

        const endType = endTypeRadio.value;

        if (!recurringStartDate) {
          showToast(t('form.recurStart'), 'error');
          return;
        }

        if (interval < 1) {
          showToast(t('form.interval'), 'error');
          return;
        }

        formData.startDate = recurringStartDate;
        formData.frequency = frequency;
        formData.interval = interval;
        formData.endType = endType;

        if (endType === 'after') {
          const occurrences = DOM.recurringOccurrences ? parseInt(DOM.recurringOccurrences.value) : 10;
          if (occurrences < 1) {
            showToast(t('form.occurrences'), 'error');
            return;
          }
          formData.occurrences = occurrences;
        } else if (endType === 'on') {
          const endDate = DOM.recurringEndDate ? DOM.recurringEndDate.value : '';
          if (!endDate) {
            showToast(t('form.endDate'), 'error');
            return;
          }
          formData.endDate = endDate;
        }
        break;
    }

    // Criar as rotinas
    addRoutinesWithCustomPeriod(formData);

    // Fechar modal apenas se não houver erros
    closeCustomPeriodModal();

  } catch (error) {
    console.error('Erro no processamento do formulário:', error);
    showToast(tf('form.error', { msg: error.message }), 'error');
  }
}

/*
  16) SISTEMA DE NOTIFICAÇÕES
*/

/*
   17) EVENTOS GERAIS E LIGAÇÕES
*/

// Configura todos os listeners de UI (botões, formulários, links, etc.)
function setupEventListeners() {
  setupCalendarUI();

  // Botão de adicionar rápida
  if (DOM.btnQuickAdd && DOM.modalCustomPeriod) {
    DOM.btnQuickAdd.addEventListener('click', openCustomPeriodModal);
  }

  // Navegação principal (links com data-view)
  if (DOM.menuLinks && DOM.menuLinks.length) {
    DOM.menuLinks.forEach(link => {
      link.addEventListener('click', (e) => {
        e.preventDefault();
        const view = link.dataset.view;
        setCurrentView(view);
      });
    });
  }

  // Filtros rápidos (data-filter)
  if (DOM.filterLinks && DOM.filterLinks.length) {
    DOM.filterLinks.forEach(link => {
      link.addEventListener('click', (e) => {
        e.preventDefault();
        const wasActive = link.classList.contains('is-active');
        // limpa todos
        DOM.filterLinks.forEach(l => l.classList.remove('is-active'));
        // alterna
        if (!wasActive) link.classList.add('is-active');
        state.activeTag = null;   // filtro rápido e etiqueta não se acumulam
        if (!['hoje', 'todasRotinas', 'calendario'].includes(state.currentView)) { setCurrentView('hoje'); return; }
        render();
      });
    });
  }

  // Modal adicionar tag - CORREÇÃO COMPLETA
  if (DOM.btnAddTag) {
    DOM.btnAddTag.addEventListener('click', openAddTagModal);
  }

  // Formulário de adicionar tag
  const addTagForm = document.getElementById('addTagForm');
  if (addTagForm) {
    addTagForm.addEventListener('submit', processAddTagForm);

    // Botão cancelar no modal de etiqueta
    const cancelBtn = addTagForm.querySelector('button[value="cancel"]');
    if (cancelBtn) {
      cancelBtn.addEventListener('click', (e) => {
        e.preventDefault();
        closeAddTagModal();
      });
    }
  }

  // Fechar painel detalhes
  if (DOM.detailsClose) DOM.detailsClose.addEventListener('click', closeDetails);

  // Submit do formulário de detalhes (salvar)
  if (DOM.detailsForm) DOM.detailsForm.addEventListener('submit', saveTaskDetails);

  // Botões excluir e duplicar no painel de detalhes
  if (DOM.btnDeleteTask) DOM.btnDeleteTask.addEventListener('click', deleteCurrentTask);
  if (DOM.btnDuplicateTask) DOM.btnDuplicateTask.addEventListener('click', duplicateCurrentTask);

  // Event listeners para o modal de período personalizado
  if (DOM.periodTypeRadios) {
    DOM.periodTypeRadios.forEach(radio => {
      radio.addEventListener('change', function () {
        showPeriodSection(this.value);
      });
    });
  }

  if (DOM.addDateBtn) {
    DOM.addDateBtn.addEventListener('click', addSpecificDateField);
  }

  if (DOM.recurringFrequency) {
    DOM.recurringFrequency.addEventListener('change', updateIntervalUnit);
  }

  if (DOM.recurringEndRadios) {
    DOM.recurringEndRadios.forEach(radio => {
      radio.addEventListener('change', toggleRecurringEndFields);
    });
  }

  if (DOM.customPeriodForm) {
    DOM.customPeriodForm.addEventListener('submit', processCustomPeriodForm);

    // Botão cancelar
    const cancelBtn = DOM.customPeriodForm.querySelector('button[value="cancel"]');
    if (cancelBtn) {
      cancelBtn.addEventListener('click', () => {
        closeCustomPeriodModal();
      });
    }
  }

  // Navegação do calendário (mudar mês)
  if (DOM.calPrev) DOM.calPrev.addEventListener('click', () => {
    state.currentDate = new Date(state.currentDate.getFullYear(), state.currentDate.getMonth() - 1, 1);
    renderCalendar();
  });
  if (DOM.calNext) DOM.calNext.addEventListener('click', () => {
    state.currentDate = new Date(state.currentDate.getFullYear(), state.currentDate.getMonth() + 1, 1);
    renderCalendar();
  });

  // Configurações
  setupThemeSwitch();
  if (DOM.btnClearFilters) DOM.btnClearFilters.addEventListener('click', clearAllFilters);

  if (DOM.btnOpenConfig) {
    DOM.btnOpenConfig.addEventListener('click', (e) => {
      e.preventDefault();
      setCurrentView('config');
    });
  }

  // Controle de idioma
  setupLangSwitch();

  // Perfil: e-mail completo só é pedido ao servidor sob demanda (dono da conta)
  if (DOM.showEmail) {
    DOM.showEmail.addEventListener('click', async () => {
      const revealed = DOM.showEmail.getAttribute('aria-pressed') === 'true';
      if (revealed) {
        DOM.userEmail.textContent = BOOT.emailMascarado;
        DOM.showEmail.textContent = t('profile.mostrar');
        DOM.showEmail.setAttribute('aria-pressed', 'false');
        return;
      }
      try {
        const { email } = await api('/api/me/email');
        DOM.userEmail.textContent = email;
        DOM.showEmail.textContent = t('profile.ocultar');
        DOM.showEmail.setAttribute('aria-pressed', 'true');
      } catch (err) { showToast(err.message, 'error'); }
    });
  }

  // Editar nome exibido (salvo no servidor; substitui o prompt() do navegador)
  const dlgName = document.getElementById('dlgName');
  const inputName = document.getElementById('inputName');
  document.getElementById('btnEditName')?.addEventListener('click', () => {
    inputName.value = state.profile.displayName || '';
    dlgName.showModal();
    inputName.focus();
  });
  document.getElementById('formName')?.addEventListener('submit', async (e) => {
    if (e.submitter?.value !== 'ok') return;   // cancelar
    try {
      const conta = await api('/api/me', { method: 'PATCH', body: JSON.stringify({ nome: inputName.value }) });
      state.profile.displayName = conta.nome;
      renderProfile();
      showToast(t('account.nameUpdated'), 'success');
    } catch (err) { e.preventDefault(); showToast(err.message, 'error'); }
  });

  // Segurança: ações críticas exigem a senha atual (validada no servidor)
  const feedback = document.getElementById('segFeedback');
  async function acaoSegura(formId, path, payload) {
    const form = document.getElementById(formId);
    form?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const btn = form.querySelector('button[type=submit]');
      btn.disabled = true; feedback.textContent = t('security.processing');
      try {
        const r = await api(path, { method: 'POST', body: JSON.stringify(payload(form)) });
        feedback.textContent = r.mensagem;
        form.reset();
      } catch (err) { feedback.textContent = err.message; }
      finally { btn.disabled = false; }
    });
  }
  acaoSegura('formSessoes', '/api/me/sessoes/encerrar', () => ({
    senhaAtual: document.getElementById('senhaSessoes').value }));

  // Fechar modal de etiqueta com ESC
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      const tagModal = document.getElementById('modalAddTag');
      if (tagModal && tagModal.open) {
        closeAddTagModal();
      }
    }
  });
}

/*
   18) FUNÇÕES AUXILIARES (UI/Helpers)
*/


// Muda a view principal (Hoje / Semana / Calendário / Todas / Config)
function setCurrentView(view) {
  // Ajusta estado
  // normalize view to string and lower-case for safety
  const v = (view || 'hoje').toString();
  state.currentView = v;

  // Atualiza classes ativas nos links do menu
  if (DOM.menuLinks && DOM.menuLinks.length) {
    DOM.menuLinks.forEach(link => {
      // compare case-insensitive to avoid mismatch between html/data-view and state
      const linkView = (link.dataset.view || '').toString();
      const active = linkView.toLowerCase() === String(state.currentView).toLowerCase();
      link.classList.toggle('is-active', active);
      if (active) link.setAttribute('aria-current', 'page'); else link.removeAttribute('aria-current');
    });
  }
  if (window.scrollTo) window.scrollTo({ top: 0 });

  // Os filtros persistem entre Hoje / Todas as Rotinas / Calendário; só são limpos ao sair para outra área
  if (!['hoje', 'todasRotinas', 'calendario'].includes(v)) {
    state.activeTag = null;
    if (DOM.filterLinks) DOM.filterLinks.forEach(l => l.classList.remove('is-active'));
  }

  render();
}

// Atualiza relógio e data na UI
function updateClock() {
  const now = new Date();
  const lang = getLang();
  if (DOM.todayDate) DOM.todayDate.textContent = now.toLocaleDateString(lang, { day: '2-digit', month: '2-digit', year: 'numeric' });
  if (DOM.nowTime) DOM.nowTime.textContent = now.toLocaleTimeString(lang, { hour: '2-digit', minute: '2-digit' });
}

/*
   19) SISTEMA DE GRÁFICOS
*/

// Gráficos aparecem SOMENTE em Hoje (logo abaixo das rotinas do dia) e em Todas as Rotinas.
// Um único painel é movido para a view ativa; nas demais views ele fica oculto.
function placeChartsPanel() {
  const panel = DOM.chartsPanel;
  if (!panel) return;
  const host = state.currentView === 'hoje' ? DOM.viewHoje
    : state.currentView === 'todasRotinas' ? DOM.viewTodasRotinas : null;
  if (!host) { panel.hidden = true; return; }
  if (panel.parentElement !== host) host.appendChild(panel);   // sempre após a lista de rotinas
  panel.hidden = false;
  initCharts();
}

let chartsFrame = 0;
function refreshCharts() {   // agrupa várias chamadas seguidas em uma única atualização
  if (chartsFrame) return;
  chartsFrame = requestAnimationFrame(() => {
    chartsFrame = 0;
    if (DOM.chartsPanel && !DOM.chartsPanel.hidden) initCharts();
  });
}

function chartColors() {
  const cs = getComputedStyle(DOM.app);
  const v = (n, f) => (cs.getPropertyValue(n) || f).trim() || f;
  return { text: v('--color-text-secondary', '#6b7280'), grid: v('--color-border', '#e5e7eb'),
           strong: v('--color-text-default', '#111'), accent: v('--color-primary', '#ff5454') };
}

function lastDays(n) {   // n dias terminando hoje, como chaves YYYY-MM-DD
  const out = [];
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - i);
    out.push(d);
  }
  return out;
}

// Inicializar todos os gráficos (dados reais, calculados a partir das rotinas)
function initCharts() {
  if (typeof Chart === 'undefined' || !DOM.chartsPanel || DOM.chartsPanel.hidden) return;
  const c = chartColors();
  Chart.defaults.color = c.text;
  Chart.defaults.borderColor = c.grid;
  Chart.defaults.font.family = "'Inter', sans-serif";

  if (!state.routines || state.routines.length === 0) {
    renderEmptyCharts();
    return;
  }
  try {
    renderWeeklyProgressChart();
    renderTimeDistributionChart();
    renderHabitsOverTimeChart();
  } catch (error) {
    console.error('Erro ao inicializar gráficos:', error);
    renderEmptyCharts();
  }
}

function setChartInfo(ctx, key) {
  const infoText = ctx.closest('.chart-container')?.querySelector('.info-text');
  if (infoText) infoText.textContent = t(key);
}

// Barras: tarefas concluídas x pendentes em cada dia da semana atual (domingo a sábado)
function renderWeeklyProgressChart() {
  const ctx = document.getElementById('weeklyProgressChart');
  if (!ctx) return;
  if (ctx.chartInstance) ctx.chartInstance.destroy();
  const c = chartColors();
  const start = new Date(); start.setHours(0, 0, 0, 0); start.setDate(start.getDate() - start.getDay());
  const keys = [...Array(7)].map((_, i) => { const d = new Date(start); d.setDate(start.getDate() + i); return formatDateForInput(d); });
  const done = keys.map(k => state.routines.filter(r => r.date === k && r.completed).length);
  const pending = keys.map(k => state.routines.filter(r => r.date === k && !r.completed).length);
  ctx.chartInstance = new Chart(ctx, {
    type: 'bar',
    data: { labels: I18N.weekdays[getLang()],
      datasets: [
        { label: t('status.done'), data: done, backgroundColor: c.strong, borderRadius: 6 },
        { label: t('status.todo'), data: pending, backgroundColor: c.grid, borderRadius: 6 }] },
    options: { responsive: true, maintainAspectRatio: false,
      scales: { y: { beginAtZero: true, ticks: { precision: 0 } }, x: { grid: { display: false } } },
      plugins: { legend: { position: 'bottom', labels: { usePointStyle: true, boxWidth: 8 } } } }
  });
  setChartInfo(ctx, 'chart.infoWeekly');
}

// Rosca: quantidade de rotinas por etiqueta
function renderTimeDistributionChart() {
  const ctx = document.getElementById('timeDistributionChart');
  if (!ctx) return;
  if (ctx.chartInstance) ctx.chartInstance.destroy();
  const palette = ['#ff5454', '#4f46e5', '#10b981', '#f59e0b', '#06b6d4', '#a855f7'];
  const counts = {};
  state.routines.forEach(r => { const k = (r.tag || 'geral').toLowerCase(); counts[k] = (counts[k] || 0) + 1; });
  const names = Object.keys(counts);
  const colors = names.map((n, i) => (getTagByName(n) || {}).color || palette[i % palette.length]);
  ctx.chartInstance = new Chart(ctx, {
    type: 'doughnut',
    data: { labels: names.map(n => tagText(n)),
      datasets: [{ data: names.map(n => counts[n]), backgroundColor: colors, borderWidth: 0 }] },
    options: { responsive: true, maintainAspectRatio: false, cutout: '68%',
      plugins: { legend: { position: 'bottom', labels: { usePointStyle: true, boxWidth: 8 } } } }
  });
  setChartInfo(ctx, 'chart.infoTime');
}

// Linha: concluídas por dia nos últimos 7 dias
function renderHabitsOverTimeChart() {
  const ctx = document.getElementById('habitsOverTimeChart');
  if (!ctx) return;
  if (ctx.chartInstance) ctx.chartInstance.destroy();
  const c = chartColors();
  const days = lastDays(7);
  const labels = days.map(d => String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0'));
  const data = days.map(d => { const k = formatDateForInput(d); return state.routines.filter(r => r.date === k && r.completed).length; });
  ctx.chartInstance = new Chart(ctx, {
    type: 'line',
    data: { labels, datasets: [{ label: t('chart.habitsOverTime'), data, borderColor: c.accent,
      backgroundColor: 'rgba(255,84,84,.12)', borderWidth: 2, fill: true, tension: .35, pointRadius: 3 }] },
    options: { responsive: true, maintainAspectRatio: false,
      scales: { y: { beginAtZero: true, ticks: { precision: 0 } }, x: { grid: { display: false } } },
      plugins: { legend: { display: false } } }
  });
  setChartInfo(ctx, 'chart.infoHabits');
}

function renderEmptyCharts() {
  const chartIds = [
    'weeklyProgressChart',
    'timeDistributionChart',
    'habitsOverTimeChart'
  ];

  chartIds.forEach(chartId => {
    const ctx = document.getElementById(chartId);
    if (ctx) {
      if (ctx.chartInstance) {
        ctx.chartInstance.destroy();
      }

      const lang = getLang();

      // Criar gráfico vazio
      ctx.chartInstance = new Chart(ctx, {
        type: 'bar',
        data: {
          labels: [t('empty.none')],
          datasets: [{
            label: t('empty.addRoutines'),
            data: [1],
            backgroundColor: chartColors().grid
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false
        }
      });

      // Atualiza texto informativo
      const infoText = ctx.closest('.chart-container').querySelector('.info-text');
      if (infoText) {
        infoText.textContent = t('empty.addRoutines');
      }
    }
  });
}

/*
   20) SISTEMA DE TROCA DE FOTO DO PERFIL
*/

// Configurar evento para trocar foto do perfil
function setupProfilePhotoChange() {
  const profilePhoto = document.querySelector('.profile-photo');
  const profilePhotoInput = document.getElementById('profilePhotoInput');
  
  if (profilePhoto && profilePhotoInput) {
    // Clicar na foto abre o seletor de arquivos
    profilePhoto.addEventListener('click', () => {
      profilePhotoInput.click();
    });
    
    // Quando um arquivo é selecionado
    profilePhotoInput.addEventListener('change', handleProfilePhotoChange);
  }
}

// Processar a troca da foto do perfil
function handleProfilePhotoChange(event) {
  const file = event.target.files[0];
  if (!file) return;
  
  // Validar tipo de arquivo
  if (!file.type.startsWith('image/')) {
    showToast(t('photo.invalid'), 'error');
    return;
  }
  
  // Validar tamanho do arquivo (máximo 5MB)
  if (file.size > 5 * 1024 * 1024) {
    showToast(t('photo.size'), 'error');
    return;
  }
  
  // Ler a imagem e atualizar o perfil
  const reader = new FileReader();
  
  reader.onload = function(e) {
    updateProfilePhoto(e.target.result);
  };
  
  reader.onerror = function() {
    showToast(t('photo.error'), 'error');
  };
  
  reader.readAsDataURL(file);
}

// Atualizar a foto do perfil no estado e na interface
function updateProfilePhoto(imageData) {
  // Atualizar no estado
  if (!state.profile) state.profile = {};
  state.profile.photo = imageData;
  
  // Atualizar na interface
  const profilePhoto = document.querySelector('.profile-photo');
  const topbarAvatar = document.querySelector('.topbar .avatar img');
  
  if (profilePhoto) {
    profilePhoto.src = imageData;
  }
  
  if (topbarAvatar) {
    topbarAvatar.src = imageData;
  }
  
  // Salvar no localStorage
  saveData();
  
  showToastTranslation('toast.saved', 'success');
}

// Carregar foto do perfil salva
function loadProfilePhoto() {
  if (state.profile && state.profile.photo) {
    const profilePhoto = document.querySelector('.profile-photo');
    const topbarAvatar = document.querySelector('.topbar .avatar img');
    
    if (profilePhoto) {
      profilePhoto.src = state.profile.photo;
    }
    
    if (topbarAvatar) {
      topbarAvatar.src = state.profile.photo;
    }
  }
}

/*
   21) INICIALIZAÇÃO DA APLICAÇÃO
*/

// Inicializar a aplicação
document.addEventListener('DOMContentLoaded', init);
