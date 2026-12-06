"""Gera tests/ui/app_rendered.html (HTML real do /inicio com um usuário logado) para o teste jsdom."""
import os, re, sys
os.environ.update(APP_ENV="development", DATABASE_URL="sqlite:///:memory:")
ROOT=os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); sys.path.insert(0,ROOT)
import app as A
c=A.app.test_client(); tok=lambda h: re.search(r'name="csrf_token" value="([^"]+)"',h).group(1)
c.post("/cadastro",data={"csrf_token":tok(c.get("/cadastro").get_data(as_text=True)),"nome":"Ana Souza","email":"a@a.com","senha":"senha-forte-1"})
c.post("/login",data={"csrf_token":tok(c.get("/login").get_data(as_text=True)),"email":"a@a.com","password":"senha-forte-1"})
h=re.sub(r'<script[^>]*src="[^"]*"[^>]*></script>','',c.get("/inicio").get_data(as_text=True))
open(os.path.join(os.path.dirname(os.path.abspath(__file__)),"app_rendered.html"),"w",encoding="utf-8").write(h); print("html",len(h))
