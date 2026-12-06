import os, re, sys, json
import ipaddress
os.environ.update(APP_ENV="development", DATABASE_URL="sqlite:///:memory:",
  ADMIN_EMAIL="carlosjosuesdo07@gmail.com", ADMIN_PASSWORD="carlossdo07", ADMIN_NAME="Carlos")
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0,ROOT)
import app as A
def ok(c,m): print(("PASS " if c else "FAIL ")+m); assert c
tok=lambda h: re.search(r'name="csrf_token" value="([^"]+)"',h).group(1)
def login(cli,email,pw):
    t=tok(cli.get("/login").get_data(as_text=True))
    return cli.post("/login",data={"csrf_token":t,"email":email,"password":pw})
with A.app.app_context():
    u=A.Usuario.query.filter_by(email="carlosjosuesdo07@gmail.com").first()
    ok(u is not None and u.role=="admin","ADM criado pelo seed com role=admin")
    ok(u.senha.startswith("scrypt:") and "carlossdo07" not in u.senha,"senha do ADM guardada só como hash")
    A.seed_admin(); ok(A.Usuario.query.count()==1,"seed idempotente (sem duplicar)")
captured={}
def downstream(environ,start_response):
    captured.update(environ)
    start_response("200 OK",[])
    return []
proxy=A.TrustedProxyHeaders(downstream,[ipaddress.ip_network("10.0.0.0/8")])
proxy({"REMOTE_ADDR":"192.0.2.4","HTTP_X_FORWARDED_FOR":"198.51.100.9"},lambda s,h:None)
ok("HTTP_X_FORWARDED_FOR" not in captured,"X-Forwarded-For de cliente fora da allowlist é ignorado")
captured.clear()
proxy({"REMOTE_ADDR":"10.0.0.4","HTTP_X_FORWARDED_FOR":"198.51.100.9"},lambda s,h:None)
ok(captured.get("HTTP_X_FORWARDED_FOR")=="198.51.100.9","proxy na allowlist mantém o IP encaminhado")
src=open(os.path.join(ROOT,"app.py")).read()+"".join(open(os.path.join(ROOT,p)).read() for p in ["static/app/app.js","templates/app.html","static/site.css"])
ok("carlossdo07" not in src,"senha de exemplo não está em nenhum código-fonte/cliente")
anon=A.app.test_client()
ok(anon.get("/admin").status_code==302,"/admin anônimo -> redireciona p/ login")
ok(anon.get("/api/admin/usuarios").status_code==401,"/api/admin anônimo = 401")
# usuário comum
c=A.app.test_client(); t=tok(c.get("/cadastro").get_data(as_text=True))
c.post("/cadastro",data={"csrf_token":t,"nome":"Maria","email":"maria@x.com","senha":"senha-forte-1"})
login(c,"maria@x.com","senha-forte-1")
ok(c.get("/admin").status_code==403,"/admin como usuário comum = 403")
ok(c.get("/api/admin/usuarios").status_code==403,"/api/admin como usuário comum = 403")
h=c.get("/inicio").get_data(as_text=True)
ok("account.openPanel" not in h and 'class="badge">ADM' not in h,"usuário comum não vê link/selo de ADM")
ok(c.get("/api/me").get_json()["papel"]=="user","papel=user")
# role vindo do cliente não eleva privilégio
c.patch("/api/me",json={"nome":"Maria","role":"admin","papel":"admin"},headers={"X-CSRF-Token":tok(h)})
ok(c.get("/admin").status_code==403,"enviar role=admin no PATCH não eleva privilégio")
# admin
ad=A.app.test_client(); r=login(ad,"CarlosJosueSDO07@gmail.com","carlossdo07"); ok(r.headers["Location"].endswith("/inicio"),"login ADM ok (e-mail case-insensitive)")
ok(login(A.app.test_client(),"carlosjosuesdo07@gmail.com","errada").headers["Location"].endswith("/login"),"ADM com senha errada falha")
lim=A.app.test_client(); lt=tok(lim.get("/login").get_data(as_text=True))
for _ in range(5):
    lr=lim.post("/login",data={"csrf_token":lt,"email":"rate-limit-check@example.com","password":"errada"})
    ok(lr.status_code==302,"tentativa de login dentro do limite é processada")
lr=lim.post("/login",data={"csrf_token":lt,"email":"rate-limit-check@example.com","password":"errada"})
ok(lr.status_code==429 and "Retry-After" in lr.headers,"limite compartilhável bloqueia a 6ª tentativa e informa Retry-After")
h=ad.get("/inicio").get_data(as_text=True)
ok('class="badge">ADM' in h and 'data-i18n="account.openPanel"' in h and "Administrador" in h,"ADM vê selo, link do painel (em Conta) e perfil 'Administrador'")
ok(ad.get("/api/me").get_json()["papel"]=="admin","papel=admin em /api/me")
r=ad.get("/admin"); body=r.get_data(as_text=True)
ok(r.status_code==200 and "maria@x.com" in body and "noindex" in r.headers["X-Robots-Tag"] and r.headers["Cache-Control"]=="no-store","/admin 200 para ADM, noindex + no-store")
tabela=body.split("<tbody>")[1].split("</tbody>")[0]
ok("scrypt" not in body and "pbkdf2" not in body and "senha" not in tabela.lower() and "carlossdo07" not in body,"painel não expõe hashes/senhas")
j=ad.get("/api/admin/usuarios").get_json(); ok(len(j["usuarios"])==2 and all(set(x)=={"id","nome","email","papel","criadoEm"} for x in j["usuarios"]),"API admin só campos seguros")
# sessão derrubada / rebaixado
with A.app.app_context():
    x=A.Usuario.query.filter_by(email="carlosjosuesdo07@gmail.com").first(); x.role="user"; A.db.session.commit()
ok(ad.get("/admin").status_code==403,"rebaixar no banco bloqueia na hora (papel lido do banco)")
# robots
A.IS_PROD=True; A.SITE_URL="https://www.e.com"
rb=A.app.test_client().get("/robots.txt",base_url="https://www.e.com").get_data(as_text=True)
ok("Disallow: /admin" in rb and "Disallow: /conta" in rb,"robots bloqueia /admin e /conta")
A.IS_PROD=False
# front estrutural
html=open(os.path.join(ROOT,"templates/app.html")).read(); js=open(os.path.join(ROOT,"static/app/app.js")).read()
ok("viewGraficos" not in html and 'data-view="graficos"' not in html,"aba/view Gráficos removida")
hoje=html[html.index('id="viewHoje"'):html.index('id="viewTodasRotinas"')]
ok(hoje.index('id="taskListToday"')<hoje.index('id="chartsPanel"'),"em Hoje, o painel de gráficos vem DEPOIS da lista de rotinas")
ok("themeToggle" not in html+js and 'id="themeSwitch"' in html and html.count('data-theme-value')==3,"botão antigo removido; seletor Sol/Sistema/Lua na barra")
ok('role="radiogroup"' in html and html.count('role="radio"')==5 and html.index('id="viewConfig"')<html.index('id="themeSwitch"')<html.index('id="langToggle"') and 'id="langToggle"' not in html[:html.index('id="viewConfig"')],"tema e idioma (radiogroup) dentro da aba Conta, fora da barra superior")
ok('data-i18n="nav.conta">Conta<' in html and "'pt-BR': 'Conta'" in js,"Configurações renomeada para Conta")
ok("getFilteredTasks()" in js[js.index("function renderCalendar"):js.index("function updateCalHeader")],"calendário usa o mesmo getFilteredTasks")
ok("Math.random" not in js[js.index("function initCharts"):js.index("function renderEmptyCharts")] and "[5, 8, 6" not in js,"gráficos com dados reais (sem números fixos)")
print("TODOS OS TESTES DO ADM PASSARAM")
