"""LifeBuild - backend Flask.

Variáveis de ambiente (ver .env.example):
  APP_ENV        production | development (padrão: development)
  SECRET_KEY     obrigatória em produção
  SITE_URL       URL canônica pública, ex.: https://www.seudominio.com.br
  DATABASE_URL   padrão: sqlite:///banco.db
  RATELIMIT_STORAGE_URI Redis compartilhado obrigatório em produção
  TRUST_PROXY    "1" quando atrás de um proxy confiável
  TRUSTED_PROXY_CIDRS e TRUSTED_PROXY_HOPS ao habilitar TRUST_PROXY
"""
import hashlib
import hmac
import ipaddress
import logging
import os
import re
import secrets
from datetime import datetime, timedelta, timezone
from functools import wraps
from urllib.parse import urlsplit

from flask import (Flask, Response, abort, flash, g, jsonify, redirect,
                   render_template, request, session, url_for)
from flask_limiter import Limiter
from flask_limiter.util import get_remote_address
from flask_sqlalchemy import SQLAlchemy
from sqlalchemy import func, inspect, text
from sqlalchemy.exc import IntegrityError
from werkzeug.middleware.proxy_fix import ProxyFix
from werkzeug.security import check_password_hash, generate_password_hash

# --------------------------------------------------------------------------
# Configuração
# --------------------------------------------------------------------------
try:  # carrega .env em desenvolvimento, se python-dotenv estiver instalado
    from dotenv import load_dotenv
    load_dotenv()
except ImportError:
    pass

BASE_DIR = os.path.abspath(os.path.dirname(__file__))
IS_PROD = os.environ.get("APP_ENV", "development").lower() == "production"
SITE_URL = os.environ.get("SITE_URL", "http://localhost:5000").rstrip("/")


class TrustedProxyHeaders:
    _FORWARDED_HEADERS = (
        "HTTP_X_FORWARDED_FOR",
        "HTTP_X_FORWARDED_HOST",
        "HTTP_X_FORWARDED_PORT",
        "HTTP_X_FORWARDED_PREFIX",
        "HTTP_X_FORWARDED_PROTO",
    )

    def __init__(self, app, trusted_networks):
        self.app = app
        self.trusted_networks = tuple(trusted_networks)

    def __call__(self, environ, start_response):
        try:
            peer = ipaddress.ip_address(environ.get("REMOTE_ADDR", ""))
        except ValueError:
            peer = None
        if isinstance(peer, ipaddress.IPv6Address) and peer.ipv4_mapped:
            peer = peer.ipv4_mapped
        trusted = peer is not None and any(
            peer in network for network in self.trusted_networks)
        if not trusted:
            for header in self._FORWARDED_HEADERS:
                environ.pop(header, None)
        return self.app(environ, start_response)


def _dev_secret():
    """Chave de sessão do DESENVOLVIMENTO, guardada em instance/.dev_secret_key.

    Antes ela era sorteada a cada start. Com `python app.py` (debug) o servidor reinicia a
    cada arquivo salvo: a chave mudava, o cookie antigo ficava inválido e o login/CSRF
    falhava ("Sessão expirada") mesmo com a senha certa. Em produção use SECRET_KEY.
    """
    path = os.path.join(BASE_DIR, "instance", ".dev_secret_key")
    try:
        with open(path, encoding="utf-8") as f:
            valor = f.read().strip()
        if len(valor) >= 32:
            return valor
    except OSError:
        pass
    valor = secrets.token_hex(32)
    try:
        os.makedirs(os.path.dirname(path), exist_ok=True)
        with open(path, "w", encoding="utf-8") as f:
            f.write(valor)
        os.chmod(path, 0o600)
    except OSError:
        pass  # sem permissão de escrita: cai na chave só desta execução
    return valor

app = Flask(__name__)

# Neon/Supabase/Vercel às vezes entregam "postgres://", que o SQLAlchemy 2 não aceita.
DATABASE_URL = os.environ.get("DATABASE_URL", "sqlite:///banco.db").strip()
if DATABASE_URL.startswith("postgres://"):
    DATABASE_URL = "postgresql://" + DATABASE_URL[len("postgres://"):]

secret = os.environ.get("SECRET_KEY")
if not secret:
    if IS_PROD:
        raise RuntimeError("Defina SECRET_KEY em produção.")
    secret = _dev_secret()
app.config.update(
    SECRET_KEY=secret,
    SQLALCHEMY_DATABASE_URI=DATABASE_URL,
    # Serverless/Postgres: testa a conexão antes de usar e recicla conexões antigas
    SQLALCHEMY_ENGINE_OPTIONS={"pool_pre_ping": True, "pool_recycle": 300},
    SQLALCHEMY_TRACK_MODIFICATIONS=False,
    SESSION_COOKIE_HTTPONLY=True,
    SESSION_COOKIE_SAMESITE="Lax",
    SESSION_COOKIE_SECURE=IS_PROD,
    PERMANENT_SESSION_LIFETIME=timedelta(days=30),
    MAX_CONTENT_LENGTH=64 * 1024,  # formulários pequenos; barra payloads gigantes
)
trust_proxy = os.environ.get("TRUST_PROXY", "0").strip()
if trust_proxy not in ("0", "1"):
    raise RuntimeError("TRUST_PROXY deve ser 0 ou 1.")
if trust_proxy == "1":
    trusted_proxy_cidrs = os.environ.get("TRUSTED_PROXY_CIDRS", "").strip()
    if not trusted_proxy_cidrs:
        raise RuntimeError("Defina TRUSTED_PROXY_CIDRS ao habilitar TRUST_PROXY.")
    try:
        trusted_proxy_networks = [
            ipaddress.ip_network(cidr.strip(), strict=False)
            for cidr in trusted_proxy_cidrs.split(",")
            if cidr.strip()
        ]
        trusted_proxy_hops = int(os.environ.get("TRUSTED_PROXY_HOPS", ""))
    except ValueError as exc:
        raise RuntimeError("TRUSTED_PROXY_CIDRS ou TRUSTED_PROXY_HOPS inválido.") from exc
    if not trusted_proxy_networks or trusted_proxy_hops < 1:
        raise RuntimeError("Configure CIDRs e ao menos um salto de proxy confiável.")
    app.wsgi_app = TrustedProxyHeaders(
        ProxyFix(app.wsgi_app, x_for=trusted_proxy_hops,
                x_proto=trusted_proxy_hops, x_host=trusted_proxy_hops),
        trusted_proxy_networks,
    )

rate_limit_storage_uri = os.environ.get("RATELIMIT_STORAGE_URI", "").strip()
if IS_PROD:
    if not rate_limit_storage_uri.startswith(("redis://", "rediss://")):
        raise RuntimeError(
            "Configure RATELIMIT_STORAGE_URI com Redis compartilhado em produção.")
elif not rate_limit_storage_uri:
    rate_limit_storage_uri = "memory://"

limiter = Limiter(
    key_func=get_remote_address,
    app=app,
    storage_uri=rate_limit_storage_uri,
    strategy="fixed-window",
    headers_enabled=True,
)

db = SQLAlchemy(app)

# Dados institucionais (NAP). Só são exibidos / entram no JSON-LD se definidos,
# para nunca publicar informação inventada. Devem ser IDÊNTICOS ao Google Meu Negócio.
SITE_DESC_EN = ("LifeBuild is a daily routine web app: organize tasks, habits and priorities "
                "in lists, board, calendar and charts.")

SITE = {
    "name": "LifeBuild",
    "url": SITE_URL,
    "description": ("LifeBuild é um app web de rotina diária: organize tarefas, "
                    "hábitos e prioridades em listas, quadro, calendário e gráficos."),
    "email": os.environ.get("NAP_EMAIL", ""),
    "phone": os.environ.get("NAP_PHONE", ""),
    "address": os.environ.get("NAP_ADDRESS", ""),
    "same_as": [u.strip() for u in os.environ.get("SAME_AS", "").split(",") if u.strip()],
}


# --------------------------------------------------------------------------
# Modelo
# --------------------------------------------------------------------------
class Usuario(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    # Identificador exposto na interface (o id sequencial nunca sai do servidor)
    public_id = db.Column(db.String(16), unique=True, nullable=False,
                          default=lambda: secrets.token_hex(6))
    nome = db.Column(db.String(100), nullable=False)
    email = db.Column(db.String(130), unique=True, nullable=False)
    # scrypt gera ~160 caracteres: 100 era pequeno demais para bancos que validam tamanho
    senha = db.Column(db.String(255), nullable=False)
    # Mudar este valor invalida todas as outras sessões do usuário
    session_nonce = db.Column(db.String(32), nullable=False,
                              default=lambda: secrets.token_hex(8))
    # Papel decidido SEMPRE no servidor (lido do banco a cada requisição): "user" | "admin"
    role = db.Column(db.String(16), nullable=False, default="user")
    criado_em = db.Column(db.DateTime, default=lambda: datetime.now(timezone.utc))

    def __repr__(self):
        return f"<Usuario {self.public_id}>"


def ensure_schema():
    """Cria tabelas e migra bancos antigos (colunas novas) sem perder usuários."""
    db.create_all()
    cols = {c["name"] for c in inspect(db.engine).get_columns("usuario")}
    with db.engine.begin() as conn:
        if "public_id" not in cols:
            conn.execute(text("ALTER TABLE usuario ADD COLUMN public_id VARCHAR(16)"))
        if "session_nonce" not in cols:
            conn.execute(text("ALTER TABLE usuario ADD COLUMN session_nonce VARCHAR(32)"))
        if "role" not in cols:
            conn.execute(text("ALTER TABLE usuario ADD COLUMN role VARCHAR(16) DEFAULT 'user'"))
        if "criado_em" not in cols:
            conn.execute(text("ALTER TABLE usuario ADD COLUMN criado_em DATETIME"))
    for u in Usuario.query.filter(
            (Usuario.public_id.is_(None)) | (Usuario.session_nonce.is_(None))).all():
        u.public_id = u.public_id or secrets.token_hex(6)
        u.session_nonce = u.session_nonce or secrets.token_hex(8)
    Usuario.query.filter(Usuario.role.is_(None)).update({"role": "user"})
    db.session.commit()


def _hash_confere(hash_salvo, senha):
    """Compara senha com o valor gravado (hash scrypt/pbkdf2/argon2 ou, no legado, texto puro)."""
    if not hash_salvo:
        return False
    if hash_salvo.startswith(("scrypt:", "pbkdf2:", "argon2:")):
        return check_password_hash(hash_salvo, senha)
    return hmac.compare_digest(hash_salvo.encode(), senha.encode())


def garantir_admin(sincronizar_senha):
    """Cria/promove o ADM a partir do .env e devolve o que aconteceu:
    sem_env | criado | ok | senha_sincronizada | senha_diferente."""
    email = os.environ.get("ADMIN_EMAIL", "").strip().lower()
    senha = os.environ.get("ADMIN_PASSWORD", "")
    if not email or not senha:
        return "sem_env"
    u = Usuario.query.filter(func.lower(Usuario.email) == email).first()
    if u is None:
        db.session.add(Usuario(nome=os.environ.get("ADMIN_NAME", "Administrador"), email=email,
                               role="admin", senha=generate_password_hash(senha)))
        db.session.commit()
        return "criado"
    status = "ok"
    u.role = "admin"
    if not _hash_confere(u.senha, senha):
        if sincronizar_senha:
            u.senha = generate_password_hash(senha)
            u.session_nonce = secrets.token_hex(8)
            status = "senha_sincronizada"
        else:
            status = "senha_diferente"
    db.session.commit()
    return status


def seed_admin():
    """Garante o ADM no start e AVISA no terminal quando algo não bate (antes falhava em silêncio).

    A senha do ADM nunca vai no código/cliente: vem de ADMIN_EMAIL/ADMIN_PASSWORD (.env).
    Desenvolvimento: se a senha do banco difere da do .env, o banco é sincronizado com o .env.
    Produção: só troca a senha com ADMIN_RESET_PASSWORD=1 (ou `flask --app app admin-reset`).
    """
    log = logging.getLogger("lifebuild")
    reset = os.environ.get("ADMIN_RESET_PASSWORD") == "1"
    status = garantir_admin(sincronizar_senha=(not IS_PROD) or reset)
    senha = os.environ.get("ADMIN_PASSWORD", "")
    if status == "sem_env":
        log.warning("ADM NÃO criado: ADMIN_EMAIL/ADMIN_PASSWORD ausentes. Copie .env.example para .env.")
    elif status == "criado":
        log.warning("ADM criado a partir do .env.")
    elif status == "senha_sincronizada":
        log.warning("Senha do ADM no banco diferia do .env e foi sincronizada com ADMIN_PASSWORD.")
        if IS_PROD:
            log.warning("Remova ADMIN_RESET_PASSWORD=1 do ambiente para não trocar a senha a cada start.")
    elif status == "senha_diferente":
        log.warning("A senha do ADM no banco difere de ADMIN_PASSWORD. Rode: flask --app app admin-reset")
    if senha and len(senha) < 12:
        log.warning("ADMIN_PASSWORD tem menos de 12 caracteres: troque por uma senha forte antes de ir ao ar.")


with app.app_context():  # também roda sob gunicorn/uwsgi (antes só rodava em __main__)
    ensure_schema()
    seed_admin()


@app.cli.command("admin-diagnose")
def cli_admin_diagnose():
    """Mostra por que o login do ADM falha (não imprime senhas): flask --app app admin-diagnose"""
    import click
    email = os.environ.get("ADMIN_EMAIL", "").strip().lower()
    senha = os.environ.get("ADMIN_PASSWORD", "")
    click.echo(f"Modo ............ {'PRODUÇÃO' if IS_PROD else 'desenvolvimento'}")
    click.echo(f"Banco em uso .... {db.engine.url.render_as_string(hide_password=True)}")
    click.echo(f"Usuários ........ {Usuario.query.count()} (admins: {Usuario.query.filter_by(role='admin').count()})")
    problemas = []
    if not email or not senha:
        problemas.append("ADMIN_EMAIL/ADMIN_PASSWORD não chegaram ao app: o arquivo .env existe na pasta do app.py?")
    else:
        click.echo(f"ADMIN_EMAIL ..... {mask_email(email)} (senha no .env: {len(senha)} caracteres)")
        u = Usuario.query.filter(func.lower(Usuario.email) == email).first()
        if u is None:
            problemas.append("Não existe usuário com o e-mail do .env neste banco.")
        else:
            confere = _hash_confere(u.senha, senha)
            click.echo(f"Usuário ADM ..... id {u.id} | papel: {u.role} | senha gravada como: {u.senha.split('$')[0][:10] or 'VAZIA'}")
            if u.role != "admin":
                problemas.append(f"Papel é '{u.role}', não 'admin'.")
            if not confere:
                problemas.append("A senha gravada no banco NÃO confere com ADMIN_PASSWORD do .env.")
            if not u.session_nonce:
                problemas.append("Usuário sem session_nonce (sessão nunca valida).")
    if problemas:
        for x in problemas:
            click.echo(f"PROBLEMA: {x}")
        click.echo("Correção: ajuste o .env e rode  flask --app app admin-reset")
    else:
        click.echo("OK: o ADM existe, tem papel admin e a senha do .env confere. Se ainda falha, é sessão/cookie: "
                   "limpe os cookies de localhost e use sempre o mesmo endereço (localhost OU 127.0.0.1).")


@app.cli.command("admin-reset")
def cli_admin_reset():
    """Cria/conserta o ADM com os dados do .env (e-mail, senha, papel): flask --app app admin-reset"""
    import click
    senha = os.environ.get("ADMIN_PASSWORD", "")
    if len(senha) < 8:
        raise click.ClickException("Defina ADMIN_EMAIL e ADMIN_PASSWORD (mín. 8 caracteres) no .env.")
    status = garantir_admin(sincronizar_senha=True)
    click.echo({"criado": "ADM criado.", "senha_sincronizada": "Senha do ADM atualizada a partir do .env.",
                "ok": "Nada a mudar: o ADM já estava correto."}.get(status, status))


# --------------------------------------------------------------------------
# Idioma (pt | en): cabeçalho X-App-Lang (API) ou cookie lb_lang (páginas)
# --------------------------------------------------------------------------
EN_MSG = {'Faça login para acessar o LifeBuild.': 'Please sign in to access LifeBuild.', 'Não autenticado.': 'Not authenticated.', 'Acesso restrito a administradores.': 'Administrators only.', 'Token de segurança inválido. Recarregue a página.': 'Invalid security token. Please reload the page.', 'Sessão expirada. Tente novamente.': 'Session expired. Please try again.', 'Muitas tentativas. Aguarde alguns minutos e tente de novo.': 'Too many attempts. Please wait a few minutes and try again.', 'E-mail ou senha inválidos.': 'Invalid email or password.', 'O nome deve ter entre 2 e 60 caracteres.': 'The name must be between 2 and 60 characters.', 'Informe um e-mail válido.': 'Enter a valid email address.', 'A senha deve ter entre 8 e 128 caracteres.': 'The password must be between 8 and 128 characters.', 'Não foi possível criar a conta com esses dados.': "We couldn't create the account with these details.", 'Cadastro realizado com sucesso. Faça login para continuar.': 'Account created successfully. Please sign in to continue.', 'Você saiu da sua conta.': 'You have signed out.', 'Muitas tentativas. Aguarde alguns minutos.': 'Too many attempts. Please wait a few minutes.', 'Senha atual incorreta.': 'Current password is incorrect.', 'A nova senha deve ter entre 8 e 128 caracteres.': 'The new password must be between 8 and 128 characters.', 'Senha alterada. Outras sessões foram encerradas.': 'Password changed. Other sessions were signed out.', 'Todas as outras sessões foram encerradas.': 'All other sessions were signed out.', 'Acesso negado.': 'Access denied.', 'Recurso não encontrado.': 'Resource not found.', 'Erro interno.': 'Internal error.'}


def get_lang():
    raw = request.headers.get("X-App-Lang") or request.cookies.get("lb_lang") or ""
    return "en" if raw.lower().startswith("en") else "pt"


def L(pt, en):
    """Texto no idioma atual (usado nos templates)."""
    return en if get_lang() == "en" else pt


def M(pt):
    """Mensagem do servidor traduzida (cai no português se não houver tradução)."""
    return EN_MSG.get(pt, pt) if get_lang() == "en" else pt


# --------------------------------------------------------------------------
# Utilitários de segurança
# --------------------------------------------------------------------------
EMAIL_RE = re.compile(r"^[^\s@]+@[^\s@]+\.[^\s@]+$")


def csrf_token():
    if "csrf" not in session:
        session["csrf"] = secrets.token_urlsafe(32)
    return session["csrf"]


def schema_landing(faq):
    """JSON-LD da home: Organization (+NAP só se configurado), WebSite, App, FAQ e breadcrumb."""
    org = {"@type": "Organization", "@id": f"{SITE_URL}/#organization", "name": SITE["name"],
           "url": SITE_URL, "logo": f"{SITE_URL}/static/img/icon-192.png"}
    if SITE["same_as"]:
        org["sameAs"] = SITE["same_as"]
    if SITE["email"] or SITE["phone"]:
        org["contactPoint"] = {"@type": "ContactPoint", "contactType": "customer support",
                               **({"email": SITE["email"]} if SITE["email"] else {}),
                               **({"telephone": SITE["phone"]} if SITE["phone"] else {})}
    if SITE["address"]:
        org["address"] = {"@type": "PostalAddress", "streetAddress": SITE["address"]}
    return {"@context": "https://schema.org", "@graph": [
        org,
        {"@type": "WebSite", "@id": f"{SITE_URL}/#website", "url": SITE_URL, "name": SITE["name"],
         "inLanguage": "en" if get_lang() == "en" else "pt-BR", "publisher": {"@id": f"{SITE_URL}/#organization"}},
        {"@type": "SoftwareApplication", "name": SITE["name"], "url": SITE_URL,
         "applicationCategory": "ProductivityApplication", "operatingSystem": "Web",
         "inLanguage": "en" if get_lang() == "en" else "pt-BR",
         "description": L(SITE["description"], SITE_DESC_EN)},
        {"@type": "FAQPage", "mainEntity": [
            {"@type": "Question", "name": q,
             "acceptedAnswer": {"@type": "Answer", "text": a}} for q, a in faq]},
        {"@type": "BreadcrumbList", "itemListElement": [
            {"@type": "ListItem", "position": 1, "name": "Início", "item": SITE_URL}]},
    ]}


app.jinja_env.globals.update(csrf_token=csrf_token, SITE=SITE, SITE_URL=SITE_URL,
                             IS_PROD=IS_PROD, schema_landing=schema_landing, L=L, lang=get_lang, SITE_DESC_EN=SITE_DESC_EN,
                             now_year=lambda: datetime.now().year)


def mask_email(email):
    local, _, domain = email.partition("@")
    return (local[:1] + "•" * max(len(local) - 1, 3)) + "@" + domain


def _rate_limit_key(*parts):
    value = "\0".join(str(part) for part in parts)
    secret_key = str(app.config["SECRET_KEY"]).encode("utf-8")
    return hmac.new(secret_key, value.encode("utf-8"), hashlib.sha256).hexdigest()


def login_rate_limit_key():
    email = request.form.get("email", "").strip().casefold()[:130]
    return _rate_limit_key("login", request.remote_addr or "unknown", email)


def client_ip_rate_limit_key():
    return _rate_limit_key("ip", request.remote_addr or "unknown")


def reauth_rate_limit_key():
    user = usuario_atual()
    return _rate_limit_key(
        "reauth", request.remote_addr or "unknown",
        user.id if user is not None else "anonymous",
    )


def validar_cadastro(nome, email, senha):
    erros = []
    if not 2 <= len(nome) <= 60:
        erros.append(M("O nome deve ter entre 2 e 60 caracteres."))
    if not EMAIL_RE.match(email) or len(email) > 130:
        erros.append(M("Informe um e-mail válido."))
    if not 8 <= len(senha) <= 128:
        erros.append(M("A senha deve ter entre 8 e 128 caracteres."))
    return erros


def verificar_senha(usuario, senha):
    """Valida a senha e migra hashes legados/senhas em texto puro para scrypt."""
    if usuario.senha.startswith(("scrypt:", "pbkdf2:", "argon2:")):
        ok = check_password_hash(usuario.senha, senha)
    else:  # legado: senha armazenada em texto puro (risco!) - compara e re-hasheia
        ok = hmac.compare_digest(usuario.senha.encode(), senha.encode())
        if ok:
            usuario.senha = generate_password_hash(senha)
            db.session.commit()
    return ok


def usuario_atual():
    if "user" in g.__dict__:
        return g.user
    g.user = None
    uid, nonce = session.get("uid"), session.get("nonce")
    if uid:
        u = db.session.get(Usuario, uid)
        if u and nonce and hmac.compare_digest(u.session_nonce, nonce):
            g.user = u
        else:
            session.clear()  # sessão encerrada em outro lugar ou usuário removido
    return g.user


def login_required(view):
    @wraps(view)
    def wrapper(*args, **kwargs):
        if usuario_atual() is None:
            if request.path.startswith("/api/"):
                return jsonify(erro=M("Não autenticado.")), 401
            flash(M("Faça login para acessar o LifeBuild."), "erro")
            return redirect(url_for("login"))
        return view(*args, **kwargs)
    return wrapper


def admin_required(view):
    """Exige login E papel admin, conferido no banco (não confia em dado vindo do cliente/sessão)."""
    @wraps(view)
    @login_required
    def wrapper(*args, **kwargs):
        if usuario_atual().role != "admin":
            if request.path.startswith("/api/"):
                return jsonify(erro=M("Acesso restrito a administradores.")), 403
            abort(403)
        return view(*args, **kwargs)
    return wrapper


def iniciar_sessao(usuario, lembrar=False):
    session.clear()
    session["uid"] = usuario.id
    session["nonce"] = usuario.session_nonce
    session["login_at"] = datetime.now(timezone.utc).isoformat()
    session.permanent = bool(lembrar)
    csrf_token()


# --------------------------------------------------------------------------
# Hooks: redirects 301, CSRF, headers
# --------------------------------------------------------------------------
LEGACY = {"/index": "/", "/index.html": "/", "/cadastrar": "/cadastro",
          "/cadastro.html": "/cadastro", "/login.html": "/login"}


@app.before_request
def canonicalizar_url():
    """301 permanente: HTTPS, host oficial (www x sem www), barra final e rotas antigas."""
    if request.method not in ("GET", "HEAD"):
        return None
    path = request.path
    if path != "/" and path.endswith("/"):
        path = path.rstrip("/")
    path = LEGACY.get(path, path)
    target = urlsplit(SITE_URL)
    wrong_host = IS_PROD and (request.host != target.netloc
                              or request.scheme != target.scheme)
    if path != request.path or wrong_host:
        base = SITE_URL if IS_PROD else ""
        qs = "?" + request.query_string.decode() if request.query_string else ""
        return redirect(base + path + qs, code=301)
    return None


@app.before_request
def proteger_csrf():
    if request.method in ("POST", "PUT", "PATCH", "DELETE"):
        enviado = request.headers.get("X-CSRF-Token") or request.form.get("csrf_token", "")
        esperado = session.get("csrf", "")
        if not esperado or not hmac.compare_digest(enviado, esperado):
            if request.path.startswith("/api/"):
                return jsonify(erro=M("Token de segurança inválido. Recarregue a página.")), 400
            flash(M("Sessão expirada. Tente novamente."), "erro")
            return redirect(request.referrer and urlsplit(request.referrer).path or "/")
    return None


CSP = ("default-src 'self'; script-src 'self'; "
       "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://cdnjs.cloudflare.com; "
       "font-src 'self' https://fonts.gstatic.com https://cdnjs.cloudflare.com; "
       "img-src 'self' data: blob:; connect-src 'self'; frame-ancestors 'none'; "
       "base-uri 'self'; form-action 'self'")


@app.after_request
def cabecalhos(resp):
    resp.headers.setdefault("Content-Security-Policy", CSP)
    resp.headers.setdefault("X-Content-Type-Options", "nosniff")
    resp.headers.setdefault("X-Frame-Options", "DENY")
    resp.headers.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
    if resp.mimetype == "text/html":
        resp.vary.add("Cookie")   # o idioma da página depende do cookie lb_lang
    resp.headers.setdefault("Permissions-Policy", "camera=(), microphone=(), geolocation=()")
    if IS_PROD:
        resp.headers.setdefault("Strict-Transport-Security", "max-age=31536000; includeSubDomains")
    else:  # staging/dev nunca devem ser indexados
        resp.headers["X-Robots-Tag"] = "noindex, nofollow"
    return resp


def privado(resp):
    """Áreas autenticadas: sem cache e fora dos índices de busca."""
    resp.headers["Cache-Control"] = "no-store"
    resp.headers["X-Robots-Tag"] = "noindex, nofollow, noarchive"
    return resp


# --------------------------------------------------------------------------
# Páginas públicas
# --------------------------------------------------------------------------
@app.route("/")
def index():
    return render_template("landing.html", logado=usuario_atual() is not None)


@app.route("/login", methods=["GET", "POST"])
@limiter.limit("100 per hour", key_func=client_ip_rate_limit_key, methods=["POST"])
@limiter.limit("5 per 15 minutes", key_func=login_rate_limit_key, methods=["POST"])
def login():
    if request.method == "GET":
        if usuario_atual():
            return redirect(url_for("inicio"))
        return render_template("index.html")

    email = request.form.get("email", "").strip().lower()
    senha = request.form.get("password", "")

    usuario = Usuario.query.filter(func.lower(Usuario.email) == email).first()
    if usuario and verificar_senha(usuario, senha):
        iniciar_sessao(usuario, request.form.get("remember") == "on")
        return redirect(url_for("inicio"))

    motivo = "usuario_nao_encontrado" if usuario is None else "senha_invalida"
    logging.getLogger("lifebuild").warning(
        "Login recusado (%s) para %s a partir de %s", motivo, mask_email(email), request.remote_addr)
    if IS_PROD:  # produção: mensagem única, não revela se o e-mail existe
        flash(M("E-mail ou senha inválidos."), "erro")
    else:        # desenvolvimento: diz o motivo real para facilitar o diagnóstico
        flash(L("[dev] Nenhum usuário com este e-mail neste banco." if usuario is None else
                "[dev] A senha não confere. Rode: flask --app app admin-diagnose",
                "[dev] No user with this email in this database." if usuario is None else
                "[dev] Wrong password. Run: flask --app app admin-diagnose"), "erro")
    return redirect(url_for("login"))


@app.route("/cadastro", methods=["GET", "POST"])
def cadastrar():
    if request.method == "GET":
        return render_template("cadastro.html")

    nome = request.form.get("nome", "").strip()
    email = request.form.get("email", "").strip().lower()
    senha = request.form.get("senha", "")
    erros = validar_cadastro(nome, email, senha)
    if erros:
        for e in erros:
            flash(e, "erro")
        return render_template("cadastro.html", nome=nome, email=email), 400

    db.session.add(Usuario(nome=nome, email=email, senha=generate_password_hash(senha)))
    try:
        db.session.commit()
    except IntegrityError:  # e-mail duplicado (antes gerava erro 500)
        db.session.rollback()
        flash(M("Não foi possível criar a conta com esses dados."), "erro")
        return render_template("cadastro.html", nome=nome), 400
    flash(M("Cadastro realizado com sucesso. Faça login para continuar."), "ok")
    return redirect(url_for("login"))


@app.route("/logout", methods=["POST"])
def logout():
    session.clear()
    flash(M("Você saiu da sua conta."), "ok")
    return redirect(url_for("login"))


# --------------------------------------------------------------------------
# Área autenticada
# --------------------------------------------------------------------------
def dados_conta(u):
    login_at = session.get("login_at")
    expira = None
    if session.permanent and login_at:
        expira = (datetime.fromisoformat(login_at) + app.config["PERMANENT_SESSION_LIFETIME"]).isoformat()
    return {  # NUNCA inclui senha, hash, nonce ou id interno
        "id": u.public_id,
        "nome": u.nome,
        "papel": u.role,
        "emailMascarado": mask_email(u.email),
        "criadoEm": u.criado_em.isoformat() if u.criado_em else None,
        "sessao": {"iniciadaEm": login_at, "expiraEm": expira,
                   "persistente": bool(session.permanent)},
    }


@app.route("/inicio")
@login_required
def inicio():
    u = usuario_atual()
    return privado(app.make_response(render_template(
        "app.html", conta=dados_conta(u), nome=u.nome)))


@app.route("/conta")
@login_required
def conta():
    return privado(redirect(url_for("inicio") + "#viewConfig"))


@app.route("/configuracoes")  # rota antiga: a seção agora se chama "Conta"
@login_required
def configuracoes():
    return privado(redirect(url_for("conta")))


# --------------------------------------------------------------------------
# Área administrativa (somente role == "admin")
# --------------------------------------------------------------------------
def _usuarios_admin():
    return [{"id": x.public_id, "nome": x.nome, "email": x.email, "papel": x.role,
             "criadoEm": x.criado_em.isoformat() if x.criado_em else None}
            for x in Usuario.query.order_by(Usuario.criado_em.desc()).limit(500).all()]


@app.route("/admin")
@admin_required
def admin_painel():
    lista = _usuarios_admin()
    return privado(app.make_response(render_template(
        "admin.html", usuarios=lista, nome=usuario_atual().nome,
        total=len(lista), total_admins=sum(1 for x in lista if x["papel"] == "admin"))))


@app.route("/api/admin/usuarios")
@admin_required
def api_admin_usuarios():
    return privado(jsonify(usuarios=_usuarios_admin()))


@app.route("/api/me", methods=["GET", "PATCH"])
@login_required
def api_me():
    u = usuario_atual()
    if request.method == "PATCH":
        nome = ((request.get_json(silent=True) or {}).get("nome") or "").strip()
        if not 2 <= len(nome) <= 60:
            return jsonify(erro=M("O nome deve ter entre 2 e 60 caracteres.")), 400
        u.nome = nome
        db.session.commit()
    return privado(jsonify(dados_conta(u)))


@app.route("/api/me/email")
@login_required
def api_me_email():
    """Revela o e-mail completo somente ao dono da conta, sob demanda."""
    return privado(jsonify(email=usuario_atual().email))


def _exigir_senha(u):
    senha = (request.get_json(silent=True) or {}).get("senhaAtual", "")
    if not senha or not verificar_senha(u, senha):
        return jsonify(erro=M("Senha atual incorreta.")), 403
    return None


@app.route("/api/me/sessoes/encerrar", methods=["POST"])
@login_required
@limiter.limit("5 per 15 minutes", key_func=reauth_rate_limit_key, methods=["POST"])
def api_encerrar_sessoes():
    u = usuario_atual()
    if (erro := _exigir_senha(u)):
        return erro
    u.session_nonce = secrets.token_hex(8)
    db.session.commit()
    session["nonce"] = u.session_nonce
    return jsonify(ok=True, mensagem=M("Todas as outras sessões foram encerradas."))


# --------------------------------------------------------------------------
# SEO: robots.txt, sitemap.xml, favicon
# --------------------------------------------------------------------------
PRIVADAS = ["/inicio", "/conta", "/configuracoes", "/admin", "/api/", "/login", "/logout"]
BOTS_BUSCA = ["Googlebot", "Bingbot", "OAI-SearchBot", "PerplexityBot", "Claude-SearchBot"]


@app.route("/robots.txt")
def robots():
    if not IS_PROD:
        corpo = "User-agent: *\nDisallow: /\n"
    else:
        regras = "Allow: /\n" + "".join(f"Disallow: {p}\n" for p in PRIVADAS)
        # Cada grupo repete as regras: um bot com grupo próprio ignora o grupo "*".
        grupos = [f"User-agent: {b}\n{regras}" for b in BOTS_BUSCA + ["*"]]
        corpo = "\n".join(grupos) + f"\nSitemap: {SITE_URL}/sitemap.xml\n"
    return Response(corpo, mimetype="text/plain")


PAGINAS_PUBLICAS = [  # (rota, template, changefreq, priority)
    ("/", "landing.html", "monthly", "1.0"),
    ("/cadastro", "cadastro.html", "yearly", "0.6"),
]


@app.route("/sitemap.xml")
def sitemap():
    itens = []
    for rota, tpl, freq, prio in PAGINAS_PUBLICAS:
        mtime = os.path.getmtime(os.path.join(BASE_DIR, "templates", tpl))
        lastmod = datetime.fromtimestamp(mtime, timezone.utc).strftime("%Y-%m-%d")
        itens.append(f"  <url><loc>{SITE_URL}{'' if rota == '/' else rota}</loc>"
                     f"<lastmod>{lastmod}</lastmod><changefreq>{freq}</changefreq>"
                     f"<priority>{prio}</priority></url>")
    xml = ('<?xml version="1.0" encoding="UTF-8"?>\n'
           '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
           + "\n".join(itens) + "\n</urlset>\n")
    return Response(xml, mimetype="application/xml")


@app.route("/favicon.ico")
def favicon():
    return redirect(url_for("static", filename="img/favicon.svg"), code=301)


# --------------------------------------------------------------------------
# Erros
# --------------------------------------------------------------------------
@app.errorhandler(429)
def rate_limit_exceeded(e):
    message = M("Muitas tentativas. Aguarde alguns minutos.")
    retry_after = e.get_response().headers.get("Retry-After")
    if request.path.startswith("/api/"):
        response = jsonify(erro=message)
        response.status_code = 429
    elif request.endpoint == "login":
        flash(message, "erro")
        response = app.make_response((render_template("index.html"), 429))
    else:
        response = app.make_response((render_template("erro.html", codigo=429), 429))
    if retry_after:
        response.headers["Retry-After"] = retry_after
    return response


@app.errorhandler(403)
@app.errorhandler(404)
@app.errorhandler(500)
def erro(e):
    codigo = getattr(e, "code", 500)
    if request.path.startswith("/api/"):
        msg = {403: M("Acesso negado."), 404: M("Recurso não encontrado.")}.get(codigo, M("Erro interno."))
        return jsonify(erro=msg), codigo
    return privado(app.make_response((render_template("erro.html", codigo=codigo), codigo)))


if __name__ == "__main__":
    app.run(debug=not IS_PROD)
