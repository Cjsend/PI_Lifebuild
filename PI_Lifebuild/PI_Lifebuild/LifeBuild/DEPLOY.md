# Publicar o LifeBuild na Vercel

O app é Flask (Python). A Vercel detecta o `app.py` sozinha. O SQLite NÃO funciona lá
(o disco é temporário), então usamos Postgres (Neon) e Redis (Upstash).

## 1. Subir o código no GitHub
Envie esta pasta (o `.gitignore` já impede subir `.env`, `.venv` e `*.db`).

## 2. Criar o projeto na Vercel
Add New > Project > escolha o repositório.
Framework Preset: **Flask** (ou Other). Root Directory: a pasta que contém o `app.py`.

## 3. Criar os bancos (Vercel > Storage ou Marketplace)
- **Neon (Postgres)** -> copie a string de conexão para `DATABASE_URL`.
- **Upstash (Redis)** -> copie a URL `rediss://...` para `RATELIMIT_STORAGE_URI`.

## 4. Variáveis de ambiente
Settings > Environment Variables: copie as de `.env.vercel.example`.
Gere a SECRET_KEY com: python -c "import secrets;print(secrets.token_hex(32))"

## 5. Deploy
Clique em Deploy (ou faça um novo push). As tabelas e o usuário ADM são criados
automaticamente no primeiro acesso, a partir de ADMIN_EMAIL e ADMIN_PASSWORD.

## Problemas comuns
- Erro "Defina SECRET_KEY" ou "Configure RATELIMIT_STORAGE_URI": faltou variável (passo 4).
- 404 de novo: Root Directory errado (precisa ser a pasta do `app.py`).
- Veja o erro real em Deployments > (deploy) > Logs.
