#!/usr/bin/env python3
"""Miniatura 1200x675 con la marca EReal PY.
python3 blog/_generador/miniatura.py foto.jpg "LÍNEA BLANCA" "RECUADRO CORAL" blog/img/<slug>.jpg ["50% 50%"]
Necesita playwright y la fuente:  npm pack @fontsource/plus-jakarta-sans  (ruta al .woff2 800 en la variable FUENTE)."""
import base64, html, os, sys
from playwright.sync_api import sync_playwright
b=lambda p:base64.b64encode(open(p,"rb").read()).decode()
foto,a,c,out=sys.argv[1:5]; pos=sys.argv[5] if len(sys.argv)>5 else "50% 50%"
H=f'''<style>@font-face{{font-family:PJ;font-weight:800;src:url(data:font/woff2;base64,{b(os.environ["FUENTE"])})}}*{{margin:0;box-sizing:border-box}}body{{width:1200px;height:675px;overflow:hidden;position:relative;font-family:PJ;font-weight:800}}
.p{{position:absolute;inset:0;background:url(data:image/jpeg;base64,{b(foto)}) {pos}/cover;filter:saturate(1.15) contrast(1.06)}}
.g{{position:absolute;inset:0;background:linear-gradient(180deg,rgba(11,31,58,.78) 0,rgba(11,31,58,.05) 32%,rgba(11,31,58,.18) 45%,rgba(11,31,58,.93) 100%)}}
.l{{position:absolute;right:44px;top:38px;height:58px}}.t{{position:absolute;left:48px;bottom:46px;color:#fff;line-height:1;letter-spacing:-.03em;font-size:88px;text-shadow:0 4px 24px rgba(0,0,0,.45)}}
.t{{white-space:nowrap}}.t b{{display:inline-block;background:#FF4D3D;padding:10px 24px 16px;margin:16px 0 0 -4px;border-radius:10px;text-shadow:none}}</style><div class=p></div><div class=g></div><img class=l src="data:image/png;base64,{b("logo-oscuro.png")}"><div class=t>{html.escape(a)}<br><b>{html.escape(c)}</b></div>'''
with sync_playwright() as p:
    br=p.chromium.launch(); pg=br.new_page(viewport={"width":1200,"height":675}); pg.set_content(H); pg.evaluate("""async()=>{await document.fonts.ready;const t=document.querySelector(".t");let f=88;while(t.scrollWidth>1104&&f>50){f-=2;t.style.fontSize=f+"px"}}"""); pg.screenshot(path=out,type="jpeg",quality=84); br.close()
