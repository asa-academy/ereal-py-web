#!/usr/bin/env python3
"""Genera el blog de EReal PY. Uso, desde la carpeta de la web: python3 blog/_generador/blog.py
Entrada: blog/_generador/articulos.json (el más reciente primero) y blog/img/<slug>.jpg (1200x675).
Salida: blog.html, blog/<slug>.html y blog/ultimas.json (bloque de la portada).
La cabecera y el pie se copian de empresa.html, así siempre son los de la web."""
import html, json, re
SITE="https://ereal-py-web.vercel.app"
A=json.load(open("blog/_generador/articulos.json",encoding="utf-8"))
def pega(x): return re.sub(r"(\d) %","\\1\u00a0%",re.sub(r"US\$ (\d)","US$\u00a0\\1",x))  # espacios que no se parten
for a in A:
  for k in ("titulo","entradilla","cuerpo"): a[k]=pega(a[k])
E=open("empresa.html",encoding="utf-8").read()
MES="enero febrero marzo abril mayo junio julio agosto septiembre octubre noviembre diciembre".split()
e=lambda s:html.escape(s,quote=True)
def fecha(d): y,m,x=d.split("-"); return f"{int(x)} de {MES[int(m)-1]} de {y}"
def absol(h): return re.sub(r'(src|href)="(?!https?:|/|#|mailto:|tel:|data:)([^"]+)"',r'\1="/\2"',h)
def part(rx): return absol(re.search(rx,E,re.S).group(0))
HEADER=part(r'<header.*?</header>'); FOOTER=part(r'<footer.*?</footer>'); WA=part(r'<a class="wa".*?</a>')
# idiomas: el blog solo está en español; los otros idiomas llevan a su portada
HEADER=re.sub(r'href="/(ca|pt|en|de|fr)/empresa"',r'href="/\1/"',HEADER).replace('class="navBlog"','class="navBlog is-on"')
VER=lambda f:re.search(re.escape(f)+r'\?v=\d+',E).group(0)
mins=lambda a:max(2,round(len(re.sub("<[^>]+>"," ",a["cuerpo"]).split())/200))
ARR='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>'
def meta(a): return f'<span class="bCat">{e(a["categoria"])}</span><time datetime="{a["fecha"]}">{fecha(a["fecha"])}</time><span>{mins(a)} min</span>'
def card(a,h="h2"): return f'''<a class="bCard" href="/blog/{a["slug"]}" data-c="{e("|".join(a["temas"]))}"><span class="bImg"><img src="/blog/img/{a["slug"]}.jpg" alt="{e(a["alt"])}" width="1200" height="675"></span><span class="bTxt"><span class="bMeta">{meta(a)}</span><{h}>{a["titulo"]}</{h}><span class="bDesc">{a["entradilla"]}</span><span class="bMore">Leer la noticia {ARR}</span></span></a>'''
def page(t,d,url,img,body,ld,js):
  return f'''<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{e(t)} | EReal PY</title>
<meta name="description" content="{e(d)}">
<link rel="canonical" href="{SITE}{url}">
<meta property="og:type" content="{"article" if url!="/blog" else "website"}">
<meta property="og:url" content="{SITE}{url}">
<meta property="og:title" content="{e(t)}">
<meta property="og:description" content="{e(d)}">
<meta property="og:image" content="{SITE}{img}">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#0B1F3A">
<link rel="icon" type="image/png" href="/favicon.png">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@500;700;800&family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/{VER("styles.css")}">
<link rel="stylesheet" href="/{VER("agenda.css")}">
<link rel="stylesheet" href="/blog/blog.css?v=1">
<script type="application/ld+json">{json.dumps(ld,ensure_ascii=False).replace("</","<\\/")}</script>
<script src="/medicion.js?v=1" defer></script>
</head>
<body class="inner blog">
{HEADER}
<main>
{body}
</main>
{FOOTER}
{WA}
<script src="/{VER("common.js")}"></script>
<script src="/{VER("tg.js")}"></script>
<script src="/{VER("inner.js")}"></script>
<script src="/blog/blog.js?v=1"></script>
</body>
</html>
'''
ORG={"@type":"Organization","name":"EReal PY","url":SITE,"logo":{"@type":"ImageObject","url":SITE+"/apple-touch-icon.png"}}
ORDEN=["Paraguay","España","Real estate","Impuestos y leyes","Tecnología e IA","Internacional"]
usados={t for a in A for t in a["temas"]}
fil="".join(f'<button type="button" data-f="{e(c)}" aria-pressed="{"true" if c=="Todas" else "false"}">{e(c)}</button>' for c in ["Todas"]+[c for c in ORDEN if c in usados])
D="Real estate, impuestos y economía de Paraguay y España, explicados por lo que significan para tu dinero."
body=f'''<section class="bTop"><div class="container"><h1>Actualidad para <em>invertir mejor</em></h1><p>{D}</p><div class="bFil" role="group" aria-label="Filtrar por tema">{fil}</div></div></section>
<section class="bList"><div class="container"><div class="bGrid" id="bGrid">{"".join(card(a) for a in A)}</div></div></section>
<div data-tg="band"></div>'''
open("blog.html","w",encoding="utf-8").write(page("Blog de actualidad: Paraguay y España",D,"/blog","/og.jpg",body,{"@context":"https://schema.org","@type":"Blog","name":"Actualidad EReal PY","url":SITE+"/blog","publisher":ORG},""))
for i,a in enumerate(A):
  url="/blog/"+a["slug"]; img=f'/blog/img/{a["slug"]}.jpg'
  otras=[x for x in A if x is not a]; otras.sort(key=lambda x:-len(set(x["temas"])&set(a["temas"])))
  rel="".join(card(x,"h3") for x in otras[:3])
  src="".join(f'<li><a href="{e(s["url"])}" target="_blank" rel="noopener">{e(s["nombre"])}</a></li>' for s in a["fuentes"])
  body=f'''<div class="bProg" aria-hidden="true"><i></i></div>
<article>
<header class="bHead"><div class="container"><a class="bBack" href="/blog">Todas las noticias</a><h1>{a["titulo"]}</h1><p class="bLead">{a["entradilla"]}</p><div class="bMeta">{meta(a)}<span>Redacción EReal PY</span></div></div></header>
<div class="container bCols"><div class="bBody"><img class="bHero" src="{img}" alt="{e(a["alt"])}" width="1200" height="675">
{a["cuerpo"]}
<div class="bShare"><b>Compartir</b><a href="https://wa.me/?text={SITE}{url}" target="_blank" rel="noopener">WhatsApp</a><a href="https://t.me/share/url?url={SITE}{url}" target="_blank" rel="noopener">Telegram</a><button type="button" data-copy="{SITE}{url}">Copiar enlace</button></div>
<div class="bSrc"><h2>Fuentes consultadas</h2><ul>{src}</ul><p>{e(a["foto"])} EReal PY comercializa proyectos inmobiliarios en Paraguay. Contenido informativo, no es asesoramiento financiero, legal ni fiscal.</p></div></div>
<aside><div class="bAside"><div data-tg="side"></div><a class="bCall" href="/agendar"><b>¿Quieres verlo aplicado a tu caso?</b><span>Agenda tu llamada de diagnóstico gratuita</span></a></div></aside></div>
</article>
'''+(f'<section class="bRel"><div class="container"><h2>Sigue leyendo</h2><div class="bGrid" data-n="{min(3,len(otras))}">{rel}</div></div></section>' if rel else "")
  ld={"@context":"https://schema.org","@type":"BlogPosting","headline":a["titulo"],"description":a["entradilla"],"image":SITE+img,"datePublished":a["fecha"],"inLanguage":"es","mainEntityOfPage":SITE+url,"author":ORG,"publisher":ORG}
  open(f'blog/{a["slug"]}.html',"w",encoding="utf-8").write(page(a["titulo"],a["entradilla"],url,img,body,ld,""))
json.dump([{k:a[k] for k in("slug","titulo","entradilla","categoria","alt")}|{"fecha":fecha(a["fecha"]),"min":mins(a)} for a in A[:3]],open("blog/ultimas.json","w",encoding="utf-8"),ensure_ascii=False,indent=1)
print(len(A),"artículos:",[(a["slug"],mins(a)) for a in A])
