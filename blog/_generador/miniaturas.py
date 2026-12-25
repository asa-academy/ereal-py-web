#!/usr/bin/env python3
"""Crea las miniaturas que falten en todos los idiomas. Desde la carpeta de la web:
FUENTE=/ruta/plus-jakarta-sans-latin-800-normal.woff2 python3 blog/_generador/miniaturas.py [--todas]
Foto sin texto: blog/_generador/fotos/<slug español>.jpg. Textos: campo "mini" de articulos.json y de idiomas/<idioma>.json.
Salida: blog/img/<slug>.jpg y blog/img/<slug español>.<idioma>.jpg. Las que ya existen no se tocan (salvo --todas)."""
import json, os, subprocess, sys
G="blog/_generador/"; A=json.load(open(G+"articulos.json",encoding="utf-8")); L=json.load(open("i18n/config.json",encoding="utf-8"))["langs"]
T={l:json.load(open(f"{G}idiomas/{l}.json",encoding="utf-8")) for l in L}
for a in A:
    foto=f"{G}fotos/{a['slug']}.jpg"
    for l in ["es"]+L:
        out=f"blog/img/{a['slug']}{'' if l=='es' else '.'+l}.jpg"; m=a.get("mini") if l=="es" else T[l].get(a["slug"],{}).get("mini")
        if not m or (os.path.exists(out) and "--todas" not in sys.argv): continue
        if not os.path.exists(foto): print("AVISO, falta la foto",foto); break
        os.makedirs(os.path.dirname(out),exist_ok=True)
        subprocess.run([sys.executable,G+"miniatura.py",foto,*m,out],check=True); print(out)
