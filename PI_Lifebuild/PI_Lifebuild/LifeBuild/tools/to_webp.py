"""Converte JPG/PNG em WebP leve. Uso: python tools/to_webp.py static/img [qualidade=80]"""
import sys, pathlib
from PIL import Image
pasta = pathlib.Path(sys.argv[1]); q = int(sys.argv[2]) if len(sys.argv) > 2 else 80
for p in list(pasta.rglob("*.jpg")) + list(pasta.rglob("*.jpeg")) + list(pasta.rglob("*.png")):
    out = p.with_suffix(".webp")
    Image.open(p).save(out, "WEBP", quality=q, method=6)
    print(f"{p.name}: {p.stat().st_size//1024} KB -> {out.stat().st_size//1024} KB")
