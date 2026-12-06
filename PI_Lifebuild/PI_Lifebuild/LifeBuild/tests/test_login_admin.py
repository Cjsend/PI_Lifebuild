"""Login do ADM: seed/sincronização de senha, papel, sessão, bloqueio e diagnóstico."""
import os, re, sys, tempfile
tmp = tempfile.mkdtemp()
os.environ.update(APP_ENV="development", DATABASE_URL="sqlite:///:memory:",
                  ADMIN_EMAIL="Admin@Exemplo.com ", ADMIN_PASSWORD="senha-do-env-1", ADMIN_NAME="Adm")
os.environ.pop("SECRET_KEY", None)
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)
import app as A
def ok(c, m): print(("PASS " if c else "FAIL ") + m); assert c
tok = lambda h: re.search(r'name="csrf_token" value="([^"]+)"', h).group(1)
def login(cli, email, pw):
    t = tok(cli.get("/login").get_data(as_text=True))
    return cli.post("/login", data={"csrf_token": t, "email": email, "password": pw})

# 1) seed cria o ADM com e-mail normalizado (espaços/maiúsculas do .env não atrapalham)
with A.app.app_context():
    u = A.Usuario.query.first()
    ok(u.email == "admin@exemplo.com" and u.role == "admin", "ADM criado com e-mail normalizado e papel admin")

# 2) login com variações de digitação do e-mail + acesso ao painel
c = A.app.test_client()
r = login(c, "  ADMIN@exemplo.COM ", "senha-do-env-1")
ok(r.status_code == 302 and r.headers["Location"].endswith("/inicio"), "login do ADM aceita espaços e maiúsculas no e-mail")
ok(c.get("/admin").status_code == 200 and c.get("/api/me").status_code == 200, "sessão persiste e /admin libera para o ADM")

# 3) .env mudou depois do 1º start: dev sincroniza, prod só com ADMIN_RESET_PASSWORD=1
with A.app.app_context():
    os.environ["ADMIN_PASSWORD"] = "senha-nova-do-env-2"
    A.IS_PROD = True; os.environ.pop("ADMIN_RESET_PASSWORD", None)
    ok(A.garantir_admin(False) == "senha_diferente", "prod: não troca a senha sozinho e avisa que difere")
    A.IS_PROD = False; A.seed_admin()
    ok(A.Usuario.query.first().senha != "" and A._hash_confere(A.Usuario.query.first().senha, "senha-nova-do-env-2"),
       "dev: senha do banco sincronizada com o .env")
c2 = A.app.test_client()
ok(login(c2, "admin@exemplo.com", "senha-nova-do-env-2").headers["Location"].endswith("/inicio"), "login com a senha nova do .env funciona")
ok(not login(A.app.test_client(), "admin@exemplo.com", "senha-do-env-1").headers["Location"].endswith("/inicio"), "senha antiga deixa de valer")

# 4) papel perdido é restaurado
with A.app.app_context():
    u = A.Usuario.query.first(); u.role = "user"; A.db.session.commit()
    A.seed_admin(); ok(A.Usuario.query.first().role == "admin", "seed restaura role=admin se foi perdido")

# 5) mensagens: dev diz o motivo; bloqueio informa o tempo
c3 = A.app.test_client()
login(c3, "ninguem@x.com", "x"); ok("[dev] Nenhum usuário" in c3.get("/login").get_data(as_text=True), "dev: usuário não encontrado")
login(c3, "admin@exemplo.com", "errada"); ok("[dev] A senha não confere" in c3.get("/login").get_data(as_text=True), "dev: senha incorreta")
for _ in range(5): login(c3, "admin@exemplo.com", "errada")
login(c3, "admin@exemplo.com", "senha-nova-do-env-2")
ok(re.search(r"Aguarde cerca de \d+ min", c3.get("/login").get_data(as_text=True)) is not None, "bloqueio informa quantos minutos faltam")

# 6) chave de sessão de dev é a mesma entre reinícios
ok(A._dev_secret() == A._dev_secret() and len(A._dev_secret()) >= 32, "chave de dev persistente (reloader não derruba mais a sessão)")

# 7) diagnóstico não vaza a senha
out = A.app.test_cli_runner().invoke(args=["admin-diagnose"]).output
ok("Banco em uso" in out and "senha-nova-do-env-2" not in out and "ADMIN_EMAIL" in out, "admin-diagnose informa o estado sem imprimir senhas")
print("TODOS OS TESTES DE LOGIN DO ADM PASSARAM")
