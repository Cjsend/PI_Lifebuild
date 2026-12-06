# Checklist de verificação

## Local
1. `python -m venv .venv && .venv\Scripts\activate` (Windows) · `pip install -r requirements.txt`
2. `python app.py` → http://localhost:5000
3. `/robots.txt` → deve mostrar `Disallow: /` (modo dev protege o ambiente de teste).
4. Cadastro com e-mail repetido → mensagem amigável (sem erro 500). Senha < 8 caracteres → bloqueada.
5. Login → `/inicio`. Abra `/Home/inicio.html` deslogado → 404. `/usuarios` → 404.
6. Configurações: e-mail mascarado; "Mostrar" revela; "Editar" altera o nome; encerrar sessões pedem a senha atual.
7. Abra 2 navegadores logados na mesma conta → "Encerrar outras sessões" derruba o outro.
8. DevTools → Network: nenhuma resposta de `/api/me` contém senha, hash ou id numérico.
9. Teste mobile (DevTools 375 px) e navegação por teclado (Tab) nas telas.

## Produção (defina as variáveis do `.env.example`)
1. `APP_ENV=production`, `SECRET_KEY`, `SITE_URL=https://www.seudominio.com.br`, `TRUST_PROXY=1`; rode com `gunicorn app:app`.
2. `curl -I http://seudominio.com.br/cadastro/` → `301` para `https://www.seudominio.com.br/cadastro`.
3. `curl -s https://www.seudominio.com.br/robots.txt` → Googlebot, OAI-SearchBot, PerplexityBot liberados, áreas privadas bloqueadas, linha `Sitemap:`.
4. `https://www.seudominio.com.br/sitemap.xml` → só `/` e `/cadastro`.
5. `curl -I https://www.seudominio.com.br/` → **sem** `X-Robots-Tag`; `curl -I .../inicio` → `noindex` + `no-store`.
6. `curl -s URL | grep -i "<h1\|canonical\|ld+json"` → texto e JSON-LD já no HTML (sem JS).
7. Rich Results Test (search.google.com/test/rich-results) na home → FAQ/Organization válidos.
8. Search Console: enviar o sitemap e inspecionar a URL da home.
9. Compare NAP (nome, endereço, telefone) com o Google Meu Negócio; preencha `NAP_*` e `SAME_AS`.
10. securityheaders.com e PageSpeed Insights (mobile).

---
# Checklist da rodada 2 (ADM, filtros, gráficos, tema, Conta)

Pré-requisito local: `copy .env.example .env` (cria o ADM no 1º start). Rode `python app.py`.
Testes automáticos: `python tests/test_backend.py` e `python tests/test_admin.py`.

## Login de ADM
1. Entre com `carlosjosuesdo07@gmail.com` / `carlossdo07` → vai para `/inicio`; o topo mostra seu nome + selo **ADM**.
2. Em **Conta** → linha "Perfil: Administrador" e botão "Abrir painel"; na lateral aparece "Painel ADM".
3. `/admin` lista usuários (sem senha/hash). Faça logout e abra `/admin` → vai ao login.
4. Entre com um usuário comum e abra `/admin` → **403**; ele não vê selo nem link de ADM.
5. Senha errada no ADM → "E-mail ou senha inválidos"; 5 erros seguidos → bloqueio temporário.
6. Confirme no banco que `usuario.senha` começa com `scrypt:` e que a senha não aparece em nenhum arquivo do projeto (exceto `.env.example`).
7. **Troque a senha de exemplo** (Conta → Segurança) antes de publicar.

## Filtros (Hoje, Todas as Rotinas, Calendário)
1. Crie rotinas com datas/prioridades/etiquetas variadas, inclusive uma sem data.
2. Em cada uma das 3 abas, aplique "Pendentes", "Concluídas", cada prioridade e uma etiqueta: a lista/calendário muda e a barra no topo mostra o filtro ativo.
3. O filtro persiste ao trocar entre as 3 abas; "Limpar filtros" restaura tudo.
4. "Sem data" no Calendário/Hoje fica vazio (rotina sem data não tem dia) — comportamento esperado.
5. Clicar de novo numa etiqueta ativa remove o filtro; etiqueta e filtro rápido não se acumulam.

## Gráficos
1. **Hoje**: os gráficos aparecem logo abaixo das rotinas do dia.
2. **Todas as Rotinas**: aparecem abaixo da lista.
3. **Calendário** e **Conta**: não aparecem. Não existe mais a aba "Gráficos".
4. Marque uma rotina como concluída → os gráficos atualizam (agora usam dados reais das rotinas).

## Conta
1. A aba/título se chama **Conta** (e, em outros idiomas, Account/Cuenta/Compte); `/conta` e `/configuracoes` abrem direto nela.
2. Nome (editar), e-mail mascarado (Mostrar/Ocultar), ID, data de criação, perfil e status da sessão; troca de senha e "encerrar outras sessões" pedem a senha atual.

## Tema na barra superior
1. Seletor segmentado Sol | Sistema | Lua à esquerda do avatar; o indicador desliza ao trocar.
2. Teclado: Tab até o seletor e setas ←/→ trocam o tema. Recarregue: a escolha persiste.
3. Em "Sistema", mude o tema do sistema operacional → a interface acompanha na hora.
4. O antigo botão "Modo escuro" da tela de configuração foi removido.
5. Confira contraste e legibilidade em claro e escuro (lista, calendário, gráficos, modais, Conta, painel ADM).

---
# Checklist da rodada 3 (calendário, barra inferior, responsivo, inglês)

Testes automáticos: `python tests/test_backend.py`, `python tests/test_admin.py`, `python tests/test_round3.py`
e, para o comportamento do front, `cd tests/ui && npm i jsdom && python gen_html.py && node run.js`.

## Calendário
1. Abra a aba **Calendário**: hoje já vem selecionado (círculo laranja) e o painel mostra as rotinas de hoje.
2. Clique em vários dias: o painel mostra data, horário/"Dia todo", etiqueta, prioridade e status; dias vazios mostram mensagem.
3. Dias com rotinas têm pontinhos (até 3); dias sem rotina não têm; dia 100% concluído tem pontinho cinza.
4. Marque/desmarque pelo círculo no painel: o resumo ("2 rotinas · 1 concluída"), os pontinhos e os gráficos atualizam.
5. Atalhos: Hoje · Fim de semana · 3 dias · 1 semana · 2 semanas (o ativo fica destacado); **Limpar** zera tudo.
6. Shift+clique (notebook) cria um intervalo; o painel agrupa por dia. Setas do teclado percorrem os dias.
7. "+ Adicionar rotina" abre o modal com a data (ou o intervalo) escolhida.
8. Filtros (Pendentes, Concluídas, prioridades, Sem data) e etiquetas afetam pontinhos, selo e painel; "Limpar filtros" restaura.
9. Gráficos NÃO aparecem no calendário; seguem em Hoje (abaixo das rotinas) e em Todas as Rotinas.

## Barra inferior Liquid Glass
1. Sem barra lateral em nenhuma tela. A barra flutua no centro, com 4 ícones: Hoje, Rotinas, Calendário, Conta.
2. O indicador de vidro desliza ao trocar de aba; o item ativo tem ícone/texto em destaque; toque tem feedback (leve "afundar").
3. Teste claro e escuro (borda luminosa, blur, contraste do texto); com "Reduzir transparência" do sistema a barra fica opaca.
4. Último conteúdo e rodapé não ficam atrás da barra (role até o fim). No iPhone, a barra respeita a área segura inferior.

## Telefone / tablet / notebook (DevTools: 375×812, 768×1024, 1280×800)
1. Telefone: sem rolagem horizontal; filtros e etiquetas rolam em linha; "+ Nova rotina" vira botão "+"; "Sair" fica na aba Conta;
   clicar num dia abre o painel como bottom sheet (fecha com ✕, toque fora ou Esc).
2. Tablet: calendário centralizado com o painel logo abaixo. Notebook: calendário e painel lado a lado, conteúdo centralizado.
3. Gire o aparelho/redimensione com o sheet aberto: ele se acomoda sem travar a rolagem.

## Inglês
1. Conta → interruptor "Usar o aplicativo em inglês (English)": tudo muda na hora (menus, barra inferior, filtros, calendário com
   meses/iniciais, painel do dia, gráficos, Conta, modais, toasts, confirmações). É a única opção de idioma.
2. Recarregue (F5) e feche/reabra o navegador: continua em inglês, sem "piscar" em português.
3. Mensagens do servidor (senha incorreta, sessões encerradas) também vêm em inglês; páginas de login/cadastro/erro, o painel ADM
   e a landing seguem o idioma escolhido. Rotinas de exemplo e etiquetas padrão são traduzidas; o que VOCÊ digitou não é alterado.
4. Desligue o interruptor: volta ao português.

## Não consigo entrar como ADM
1. `flask --app app admin-diagnose` mostra o banco em uso, se o ADM existe, o papel e se a senha do `.env` confere (sem imprimir senhas).
2. `flask --app app admin-reset` cria/conserta o ADM com o `.env` (e-mail, senha e papel admin).
3. Em desenvolvimento, o start já sincroniza a senha do banco com o `.env` e avisa no terminal. Em produção só com `ADMIN_RESET_PASSWORD=1` (remova depois).
4. Limpe os cookies de localhost e use sempre o mesmo endereço (`localhost` OU `127.0.0.1`). Após 5 erros, o login fica bloqueado por 15 min (reiniciar o servidor zera).
