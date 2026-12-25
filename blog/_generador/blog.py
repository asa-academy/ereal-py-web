#!/usr/bin/env python3
"""Genera el blog de EReal PY en español y en los idiomas de i18n/config.json (ca, pt, en, de, fr).
Uso, desde la carpeta de la web:  python3 blog/_generador/blog.py
Entrada:
  blog/_generador/articulos.json          español, el más reciente primero (mini = las 2 líneas de la miniatura)
  blog/_generador/idiomas/<idioma>.json   { "<slug español>": {slug,titulo,entradilla,alt,mini,cuerpo,fuentes:[nombres en el mismo orden]} }
  blog/_generador/idiomas/textos.json     textos fijos del blog en cada idioma
  blog/img/<slug>.jpg y blog/img/<slug español>.<idioma>.jpg   (las crea miniaturas.py)
Salida: blog.html, blog/<slug>.html, blog/ultimas.json  y  <idioma>/blog.html, <idioma>/blog/<slug>.html, <idioma>/blog/ultimas.json
La cabecera y el pie se copian de empresa.html de cada idioma: si cambia el menú, antes hay que ejecutar i18n/i18n.py build.
Los enlaces /blog/<slug español> dentro de un artículo se cambian solos a la versión del idioma."""
import html, json, os, re, sys
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); sys.dont_write_bytecode=True
import guias  # pestaña «Guías»: guias.py y guias_textos.py
SITE="https://ereal-py-web.vercel.app"
CFG=json.load(open("i18n/config.json",encoding="utf-8")); LANGS=["es"]+CFG["langs"]
BASE=json.load(open("blog/_generador/articulos.json",encoding="utf-8"))
TXT=json.load(open("blog/_generador/idiomas/textos.json",encoding="utf-8"))
TR={l:json.load(open(f"blog/_generador/idiomas/{l}.json",encoding="utf-8")) for l in LANGS[1:]}
falta=[f"{l}: {a['slug']}" for l in LANGS[1:] for a in BASE if a["slug"] not in TR[l]]
falta+=[f"{l}: imagen {a['slug']}" for l in LANGS[1:] for a in BASE if not os.path.exists(f"blog/img/{a['slug']}.{l}.jpg")]
if falta: print("AVISO, falta por traducir (no saldrá en ese idioma):",*falta,sep="\n  ")
NB="\u00a0"
def pega(x,l):  # espacios que no se parten
  x=re.sub(r"(\d) %","\\1"+NB+"%",re.sub(r"US\$ (\d)","US$"+NB+"\\1",x))
  if l in("de","fr"): x=re.sub(r"(\d|Millionen|Milliarden|Billionen|millions?|milliards?|billions?|Mio\.|Mrd\.|Md) US\$","\\1"+NB+"US$",x)
  if l=="fr":
    x=re.sub(r"(?<=\d) (?=\d{3}(?!\d))",NB,x)
    x="".join(p if p.startswith("<") else re.sub(r" ([:;?!»])",NB+"\\1",p).replace("« ","«"+NB) for p in re.split(r"(<[^>]+>)",x))
  return x
def slug(a,l): return a["slug"] if l=="es" else TR[l][a["slug"]]["slug"]
def pre(l): return "" if l=="es" else "/"+l
def ruta(a,l): return f'{pre(l)}/blog/{slug(a,l)}'
def hay(a,l): return l=="es" or (a["slug"] in TR[l] and os.path.exists(f"blog/img/{a['slug']}.{l}.jpg"))
def imagen(a,l): return f'/blog/img/{a["slug"]}{"" if l=="es" else "."+l}.jpg'
e=lambda s:html.escape(s,quote=True)
mins=lambda a:max(2,round(len(re.sub("<[^>]+>"," ",a["cuerpo"]).split())/200))
def absol(h): return re.sub(r'(src|href)="(?!https?:|/|#|mailto:|tel:|data:)([^"]+)"',r'\1="/\2"',h)
ARR='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>'
ORG={"@type":"Organization","name":"EReal PY","url":SITE,"logo":{"@type":"ImageObject","url":SITE+"/apple-touch-icon.png"}}
ORDEN=["Paraguay","España","Real estate","Impuestos y leyes","Tecnología e IA","Internacional"]
def genera(L):
  T=TXT[L]; cat=lambda c:T["temas"].get(c,c)
  A=[]
  for b in BASE:
    if not hay(b,L): continue
    a=dict(b,orig=b,img=imagen(b,L),url=ruta(b,L))
    if L!="es":
      t=TR[L][b["slug"]]; a.update({k:t[k] for k in("titulo","entradilla","alt","cuerpo")},foto=T["foto"])
      a["fuentes"]=[{"nombre":n,"url":f["url"]} for n,f in zip(t["fuentes"],b["fuentes"],strict=True)]
      for x in BASE:
        if hay(x,L): a["cuerpo"]=a["cuerpo"].replace(f'href="/blog/{x["slug"]}"',f'href="{ruta(x,L)}"')
    for k in("titulo","entradilla","cuerpo"): a[k]=pega(a[k],L)
    A.append(a)
  E=open(("" if L=="es" else L+"/")+"empresa.html",encoding="utf-8").read()
  def fecha(d): y,m,x=d.split("-"); return T["fecha"].format(d=int(x),m=T["meses"][int(m)-1],y=y)
  def part(rx): return absol(re.search(rx,E,re.S).group(0))
  CAB=part(r'<header.*?</header>').replace('class="navBlog"','class="navBlog is-on"'); FOOTER=part(r'<footer.*?</footer>'); WA=part(r'<a class="wa".*?</a>')
  def cabecera(alt): return re.sub(r'<a href="[^"]*" hreflang="(\w\w)"',lambda m:f'<a href="{alt.get(m.group(1),pre(m.group(1))+"/blog")}" hreflang="{m.group(1)}"',CAB)
  VER=lambda f:"/"+re.search(r'(?:src|href)="/?((?:'+L+r'/)?'+re.escape(f)+r'\?v=\d+)"',E).group(1)
  def hreflang(alt): return "\n".join([f'<link rel="alternate" hreflang="{l}" href="{SITE}{u}">' for l,u in alt.items()]+[f'<link rel="alternate" hreflang="x-default" href="{SITE}{alt["es"]}">'])
  def meta(a): return f'<span class="bCat">{e(cat(a["categoria"]))}</span><time datetime="{a["fecha"]}">{fecha(a["fecha"])}</time><span>{mins(a)} min</span>'
  def card(a,h="h2"): return f'''<a class="bCard" href="{a["url"]}" data-c="{e("|".join(a["temas"]))}"><span class="bImg"><img src="{a["img"]}" alt="{e(a["alt"])}" width="1200" height="675"></span><span class="bTxt"><span class="bMeta">{meta(a)}</span><{h}>{a["titulo"]}</{h}><span class="bDesc">{a["entradilla"]}</span><span class="bMore">{T["leer"]} {ARR}</span></span></a>'''
  def page(t,d,url,img,body,ld,alt,tipo="article"):
    return f'''<!DOCTYPE html>
<html lang="{L}">
<head>
{"" if L=="es" else f'<script>window.EREAL_LANG="{L}";</script>'+chr(10)}<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{e(t)} | EReal PY</title>
<meta name="description" content="{e(d)}">
<link rel="canonical" href="{SITE}{url}">
{hreflang(alt)}
<meta property="og:type" content="{tipo}">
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
<link rel="stylesheet" href="{VER("styles.css")}">
<link rel="stylesheet" href="{VER("agenda.css")}">
<link rel="stylesheet" href="/blog/blog.css?v=3">
<script type="application/ld+json">{json.dumps(ld,ensure_ascii=False).replace("</","<\\/")}</script>
<script src="/medicion.js?v=1" defer></script>
</head>
<body class="inner blog">
{cabecera(alt)}
<main>
{body}
</main>
{FOOTER}
{WA}
<script src="{VER("common.js")}"></script>
<script src="{VER("tg.js")}"></script>
<script src="{VER("inner.js")}"></script>
<script src="/blog/blog.js?v=2"></script>
{"" if L=="es" else f'<script src="/{L}/i18n-data.js"></script>'+chr(10)}</body>
</html>
'''
  usados={t for a in A for t in a["temas"]}
  fil="".join(f'<button type="button" data-f="{e(c)}" aria-pressed="{"true" if c=="Todas" else "false"}">{e(T["todas"] if c=="Todas" else cat(c))}</button>' for c in ["Todas"]+[c for c in ORDEN if c in usados])
  D=T["intro"]
  body=f'''<section class="bTop"><div class="container">{guias.pestanas(L,"blog")}<h1>{T["h1"]}</h1><p>{D}</p><div class="bFil" role="group" aria-label="{e(T["filtrar"])}">{fil}</div></div></section>
<section class="bList"><div class="container"><div class="bGrid" id="bGrid">{"".join(card(a) for a in A)}</div></div></section>
<div data-tg="band"></div>'''
  os.makedirs(("" if L=="es" else L+"/")+"blog",exist_ok=True)
  PB=pre(L)+"/blog"; ALT={l:pre(l)+"/blog" for l in LANGS}
  open(PB[1:]+".html","w",encoding="utf-8").write(page(T["titulo"],D,PB,"/og.jpg",body,{"@context":"https://schema.org","@type":"Blog","name":T["titulo"],"url":SITE+PB,"inLanguage":L,"publisher":ORG},ALT,"website"))
  for i,a in enumerate(A):
    url=a["url"]; img=a["img"]; alt={l:ruta(a["orig"],l) for l in LANGS if hay(a["orig"],l)}
    otras=[x for x in A if x is not a]; otras.sort(key=lambda x:-len(set(x["temas"])&set(a["temas"])))
    rel="".join(card(x,"h3") for x in otras[:3])
    src="".join(f'<li><a href="{e(s["url"])}" target="_blank" rel="noopener">{e(s["nombre"])}</a></li>' for s in a["fuentes"])
    body=f'''<div class="bProg" aria-hidden="true"><i></i></div>
<article>
<header class="bHead"><div class="container"><a class="bBack" href="{PB}">{T["volver"]}</a><h1>{a["titulo"]}</h1><p class="bLead">{a["entradilla"]}</p><div class="bMeta">{meta(a)}<span>{T["autor"]}</span></div></div></header>
<div class="container bCols"><div class="bBody"><img class="bHero" src="{img}" alt="{e(a["alt"])}" width="1200" height="675">
{a["cuerpo"]}
<div class="bShare"><b>{T["compartir"]}</b><a href="https://wa.me/?text={SITE}{url}" target="_blank" rel="noopener">WhatsApp</a><a href="https://t.me/share/url?url={SITE}{url}" target="_blank" rel="noopener">Telegram</a><button type="button" data-copy="{SITE}{url}" data-ok="{e(T["copiado"])}">{T["copiar"]}</button></div>
<div class="bSrc"><h2>{T["fuentes"]}</h2><ul>{src}</ul><p>{e(a["foto"])} {T["aviso"]}</p></div></div>
<aside><div class="bAside"><div data-tg="side"></div><a class="bCall" href="{pre(L)}/agendar"><b>{T["cta"]}</b><span>{T["cta2"]}</span></a></div></aside></div>
</article>
'''+(f'<section class="bRel"><div class="container"><h2>{T["sigue"]}</h2><div class="bGrid" data-n="{min(3,len(otras))}">{rel}</div></div></section>' if rel else "")
    ld={"@context":"https://schema.org","@type":"BlogPosting","headline":a["titulo"],"description":a["entradilla"],"image":SITE+img,"datePublished":a["fecha"],"inLanguage":L,"mainEntityOfPage":SITE+url,"author":ORG,"publisher":ORG}
    open(url[1:]+".html","w",encoding="utf-8").write(page(a["titulo"],a["entradilla"],url,img,body,ld,alt))
  json.dump([{k:a[k] for k in("url","img","titulo","entradilla","alt")}|{"slug":a["url"].split("/")[-1],"categoria":cat(a["categoria"]),"fecha":fecha(a["fecha"]),"min":mins(a)} for a in A[:3]],open(PB[1:]+"/ultimas.json","w",encoding="utf-8"),ensure_ascii=False,indent=1)
  viejos={f for f in os.listdir(PB[1:]) if f.endswith(".html")}-{a["url"].split("/")[-1]+".html" for a in A}
  if viejos: print("AVISO, páginas que ya no se generan:",L,viejos)
  guias.genera(L,LANGS,page,pega,fecha,SITE,ORG,T)
  print(L,len(A),"artículos y las guías")
for l in LANGS: genera(l)
