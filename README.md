# LifeBuild

Organize sua rotina diária em um só lugar: tarefas, hábitos, calendário e gráficos de produtividade.

O LifeBuild é um aplicativo web para planejar o dia a dia. Você cria rotinas e tarefas, define prioridade, data e etiquetas, e acompanha tudo em lista, calendário e gráficos. Roda direto no navegador (computador, tablet ou celular), sem instalar nada: basta criar uma conta e fazer login.

Funcionalidades
Visão Hoje: veja só o que importa agora e conclua tarefas com um toque.
Prioridades e etiquetas: prioridade alta, média ou baixa, e agrupamento por #pessoal, #trabalho, #saúde e #estudos.
Calendário: planeje o mês e toque em qualquer dia para ver o que está programado.
Gráficos de progresso: acompanhe a produtividade semanal e a evolução dos hábitos.
Lembretes: notificações do navegador para tarefas com horário.
Personalização: tema claro, escuro ou automático, escolha de fonte e tamanho do texto.
Português e inglês: interface disponível nos dois idiomas.
Painel de administração: área restrita para o administrador gerenciar usuários.
Tecnologias
Camada    Tecnologia
Back-end    Python, Flask, Flask-SQLAlchemy
Banco de dados    SQLite (desenvolvimento) e PostgreSQL (produção)
Limite de requisições    Flask-Limiter com Redis
Front-end    HTML, CSS e JavaScript, com Chart.js para os gráficos
Servidor    Gunicorn
Segurança
Senhas armazenadas com hash (scrypt), nunca em texto puro.
Proteção CSRF, cookies de sessão HttpOnly, SameSite e Secure em produção.
Papel do usuário (usuário ou admin) decidido sempre no servidor.
Limite de tentativas em login e cadastro.
Possibilidade de encerrar as outras sessões da conta.
Como rodar localmente
bash
# 1. Clone o repositório e entre na pasta
git clone https://github.com/SEU-USUARIO/LifeBuild.git
cd LifeBuild

# 2. Crie o ambiente virtual e instale as dependências
python -m venv .venv
source .venv/bin/activate        # Windows: .venv\Scripts\activate
pip install -r requirements.txt
# 3. Configure o ambiente
cp .env.example .env             # Windows: copy .env.example .env
Edite o .env e defina ADMIN_EMAIL e ADMIN_PASSWORD (12+ caracteres)
# 4. Inicie o app
python app.py

Acesse em http://localhost:5000/. O usuário administrador é criado automaticamente no primeiro start, a partir do .env.

Variáveis de ambiente
Variável    Descrição
APP_ENV    development ou production
SECRET_KEY    Chave da sessão (obrigatória em produção)
SITE_URL    URL pública do site
DATABASE_URL    Conexão do banco (padrão: SQLite local)
RATELIMIT_STORAGE_URI    URL do Redis (obrigatória em produção)
ADMIN_EMAIL / ADMIN_PASSWORD    Credenciais do administrador

Veja .env.example e .env.vercel.example para a lista completa.

# Publicação

O passo a passo para colocar o site no ar na Vercel, com Neon (Postgres) e Upstash (Redis), está em DEPLOY.md.

Testes
bash
python tests/test_backend.py
python tests/test_admin.py
Estrutura do projeto
LifeBuild/
├── app.py            # aplicação Flask (rotas, modelo e configuração)
├── templates/        # páginas HTML (landing, login, cadastro, app, admin)
├── static/           # CSS, JavaScript, imagens e Chart.js
├── tests/            # testes automáticos
├── docs/             # checklists e calendário do projeto
└── requirements.txt  # dependências Python
Licença
