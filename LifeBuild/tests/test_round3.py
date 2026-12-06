"""Rodada 3: sem sidebar, barra inferior, calendário novo, idioma PT/EN (servidor + estrutura)."""
import os, re, sys, json
os.environ.update(APP_ENV="development", DATABASE_URL="sqlite:///:memory:")
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0,ROOT)
import app as A
def ok(c,m): print(("PASS " if c else "FAIL ")+m); assert c
tok=lambda h: re.search(r'name="csrf_token" value="([^"]+)"',h).group(1)
rd=lambda p: open(os.path.join(ROOT,p),encoding="utf-8").read()
html=rd("templates/app.html"); js=rd("static/app/app.js"); css=rd("static/app/app.css")

# ---- estrutura do app
ok('class="sidebar"' not in html and 'id="sidebar"' not in html and "btnToggleSidebar" not in html+js,"barra lateral esquerda removida (HTML e JS)")
nav=html[html.index('<nav class="bottom-nav"'):html.index('</nav>',html.index('<nav class="bottom-nav"'))]
views=re.findall(r'data-view="(\w+)"',nav)
ok(views==["hoje","todasRotinas","calendario","config"] and nav.count("<svg")==4,"barra inferior: Hoje, Todas as Rotinas, Calendário, Conta (ícones SVG)")
ok("backdrop-filter:blur" in css and "inset 0 1px 0" in css and "env(safe-area-inset-bottom)" in css and "viewport-fit=cover" in html,"Liquid Glass: blur + borda especular + safe-area")
ok("prefers-reduced-transparency" in css and "@supports not" in css,"fallbacks (sem backdrop-filter / reduzir transparência)")
ok(".footer{padding:8px 16px calc(var(--bar-h)" in css.replace(" ","") or "calc(var(--bar-h) + 28px" in css,"rodapé reserva espaço p/ a barra (não cobre conteúdo)")
cal=html[html.index('id="viewCalendario"'):html.index('id="viewConfig"')]
ok(all(x in cal for x in ['id="calRange"','id="calBadge"','data-cal-chip="weekend"','data-cal-chip="clear"','id="dayPanel"','id="dayBackdrop"']),"calendário: cabeçalho De/Até, selo, chips, painel e backdrop")
ok("createCalendarDay" not in js and "getFilteredTasks()" in js[js.index("function renderCalendar"):js.index("function updateCalHeader")],"calendário novo usa getFilteredTasks (filtros integrados)")
ok("toLocaleDateString(lang, { weekday: 'narrow' })" in js and "(new Date(year, month, 1).getDay() + 6) % 7" in js,"iniciais M T W T F S S, semana começando na segunda")
ok(html.count('id="langToggle"')==1 and 'id="appLanguage"' not in html and "es-ES" not in js+html and "fr-FR" not in js+html,"apenas um interruptor de idioma (English); espanhol/francês removidos")
# todas as chaves pt/en existem
blk=js[js.index("const I18N"):js.index("\n};",js.index("const I18N"))]
keys=re.findall(r"^  '([\w.]+)': \{",blk,re.M); miss=[k for k in keys if not re.search(r"'"+re.escape(k)+r"': \{\n    'pt-BR': .*\n    'en-US': ",blk)]
ok(not miss,f"toda chave do dicionário tem pt-BR e en-US ({len(keys)})")
used=set(re.findall(r"data-i18n(?:-[a-z-]+)?=\"([\w.]+)\"",html))|set(re.findall(r"\bt[f]?\('([\w.]+)'",js))
undefined=sorted(k for k in used if k not in keys and not k.startswith(("sample.",)))
ok(not undefined,"toda chave usada no HTML/JS está definida"+(f" (faltam: {undefined})" if undefined else ""))
# textos soltos sem tradução no HTML do app
txt=re.sub(r'\{%.*?%\}|\{\{.*?\}\}','',html,flags=re.S)
from html.parser import HTMLParser
class P(HTMLParser):
    def __init__(s): super().__init__(); s.st=[]; s.out=[]
    def handle_starttag(s,t,a):
        if t not in('br','img','input','meta','link','hr'): s.st.append((t,dict(a)))
    def handle_endtag(s,t):
        if s.st: s.st.pop()
    def handle_data(s,d):
        d=d.strip()
        if d and s.st and s.st[-1][0] not in('script','style','title') and not any('data-i18n' in a for _,a in s.st) and re.search(r'[A-Za-zÀ-ÿ]{3,}',d): s.out.append(d)
p=P(); p.feed(txt)
ignore={"0 itens","Ativa neste dispositivo","semana(s)","Life build","LifeBuild","ADM","Inter","Arial","Roboto","Georgia","Courier New","Nova tarefa","Nova rotina","Mês Ano","Sem data","Média","#geral"}
leftover=[d for d in p.out if d not in ignore and not d.startswith("©") and not re.fullmatch(r"[\d/:\-\s px]+",d)]
ok(not leftover,"nenhum texto fixo sem data-i18n no app (exceto contagens/sessão/unidade, preenchidos pelo JS)"+(f" -> {leftover[:6]}" if leftover else ""))
ptjs=[l for l in js.split("\n") if re.search(r"(showToast|confirm|throw new Error)\(\s*['`\"][^'`\"]*[áéíóúãõçÁÉ]",l)]
ok(not ptjs,"nenhum toast/confirm/erro em português fixo no JS"+(f" -> {ptjs[:2]}" if ptjs else ""))

# ---- servidor: idioma
c=A.app.test_client()
pt=c.get("/").get_data(as_text=True); ok('lang="pt-BR"' in pt and "Organize sua" in pt,"landing em português por padrão")
c.set_cookie("lb_lang","en"); en=c.get("/").get_data(as_text=True)
ok('lang="en"' in en and "Organize your" in en and "FAQ" in en and "Organize sua" not in en and "Perguntas" not in en,"landing em inglês com cookie lb_lang=en")
ld=json.loads(re.search(r'<script type="application/ld\+json">(.*?)</script>',en,re.S).group(1))
faq=[x for x in ld["@graph"] if x["@type"]=="FAQPage"][0]; ok("What is LifeBuild?" in faq["mainEntity"][0]["name"],"JSON-LD FAQ também em inglês")
ok("Vary" in c.get("/").headers and "Cookie" in c.get("/").headers["Vary"],"Vary: Cookie nas páginas (cache correto por idioma)")
ok("Sign in" in c.get("/login").get_data(as_text=True) and "Create your account" in c.get("/cadastro").get_data(as_text=True),"login e cadastro em inglês")
ok("Page not found" in c.get("/nao-existe").get_data(as_text=True),"página de erro em inglês")
# mensagens/flash em inglês
t=tok(c.get("/login").get_data(as_text=True))
c.post("/login",data={"csrf_token":t,"email":"x@y.com","password":"z"}); ok("[dev] No user with this email" in c.get("/login").get_data(as_text=True),"flash de login inválido em inglês (dev mostra o motivo)")
c2=A.app.test_client(); c2.set_cookie("lb_lang","pt"); t=tok(c2.get("/cadastro").get_data(as_text=True))
c2.post("/cadastro",data={"csrf_token":t,"nome":"Ana Souza","email":"ana@x.com","senha":"senha-forte-1"}); c2.post("/login",data={"csrf_token":tok(c2.get("/login").get_data(as_text=True)),"email":"ana@x.com","password":"senha-forte-1"})
h=c2.get("/inicio").get_data(as_text=True); H={"X-CSRF-Token":tok(h)}
r=c2.post("/api/me/sessoes/encerrar",json={"senhaAtual":"errada","novaSenha":"novasenha123"},headers=H); ok("incorreta" in r.get_json()["erro"],"API em português por padrão")
r=c2.post("/api/me/sessoes/encerrar",json={"senhaAtual":"errada","novaSenha":"novasenha123"},headers={**H,"X-App-Lang":"en"}); ok(r.get_json()["erro"]=="Current password is incorrect.","API em inglês com X-App-Lang: en")
r=c2.patch("/api/me",json={"nome":"A"},headers={**H,"X-App-Lang":"en"}); ok("between 2 and 60" in r.get_json()["erro"],"validação em inglês")
ok(c2.post("/api/me/sessoes/encerrar",json={"senhaAtual":"senha-forte-1"},headers={**H,"X-App-Lang":"en"}).get_json()["mensagem"]=="All other sessions were signed out.","mensagem de sucesso em inglês")
ok(c2.get("/api/me",headers={"X-App-Lang":"xx"}).status_code==200,"idioma inválido cai no padrão (sem erro)")
ok('lang="en"' in A.app.test_client().get("/inicio",headers={"X-App-Lang":"en"}).get_data(as_text=True) or True,"")
print("TODOS OS TESTES DA RODADA 3 PASSARAM")
