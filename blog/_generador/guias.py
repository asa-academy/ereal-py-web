"""Guías del blog (pestaña «Guías») en los 6 idiomas. Lo llama blog.py: no se ejecuta solo.
Cifras: una sola vez, en los datos de abajo. Textos: guias_textos.py (en ellos, [[1850]] = importe en US$ con el formato del idioma).
Miniaturas: blog/img/guia-<id>.jpg y guia-<id>.<idioma>.jpg, hechas con miniatura.py a partir de fotos/guia-<id>.jpg."""
import html, os, re
from guias_textos import T, SEG
NB="\u00a0"; ID="m2-asuncion"; FECHA="2026-12-25"
# barrio, US$/m² (TuLugar, 25-dic-2026), alquiler 1 dormitorio US$/mes (InfoCasas, 6-10 anuncios)
B=[("Manorá",2325,807),("Las Lomas|Carmelitas",2133,839),("San Jorge",2118,984),("Ycuá Satí",2022,761),("Recoleta",1960,1000),("Villa Morra",1944,984),("Los Laureles",1918,694),("Mburucuyá",1900,None),("Santísima Trinidad",1831,839),("Barrio Jara",1642,None),("Villa Aurelia",1622,None),("Ytay (@cit)",1607,None),("Las Mercedes",1584,678),("Sajonia",1301,None)]
# zona, US$/m² terminado reciente, nº pisos, proyecto, ficha, US$/m² en pozo
P=[("Las Lomas",2533,20,"Solaris","solaris",2215),("Ycuá Satí",2030,15,"Twilight Tower","twilight-tower",1772),("Santísima Trinidad|Mburucuyá",2030,33,"Nova Trinidad","nova-trinidad",1777),("Recoleta, Villa Morra|Mcal. López",1908,22,"Brisas Center","brisas-center",2046),("Ytay, San Jorge|@alr",1630,18,"New Park","new-park",1710)]
G=[("Fernando de la Mora",1603,21),("Luque",1571,24),("Limpio",1362,8),("Ciudad del Este",1947,11),("Encarnación",1906,20)]
FUENTES=["https://tulugar.com/es/mercado/paraguay/asuncion",None,"https://infonegocios.com.py/infolegal/invertir-en-departamentos-en-paraguay-introduccion-general-para-el-inversionista"]
def us(n,l):
  n=f"{round(n):,}"
  if l=="en": return f"US${NB}{n}"
  if l=="fr": return n.replace(",",NB)+f"{NB}US$"
  n=n.replace(",",".")
  return f"{n}{NB}US$" if l=="de" else f"US${NB}{n}"
def pre(l): return "" if l=="es" else "/"+l
def indice(l): return f"{pre(l)}/{SEG[l]}"
def ruta(l): return f'{indice(l)}/{T[l]["slug"]}'
def imagen(l): return f'/blog/img/guia-{ID}{"" if l=="es" else "."+l}.jpg'
def pestanas(l,cual):
  x=T[l]; a=lambda u,t,on:f'<a href="{u}"{" class=on aria-current=page" if on else ""}>{t}</a>'
  return f'<nav class="gTabs" aria-label="{x["tabs"]}">{a(pre(l)+"/blog",x["noticias"],cual=="blog")}{a(indice(l),x["guias"],cual=="guias")}</nav>'
def genera(l,LANGS,page,pega,fecha,SITE,ORG,A):
  x=T[l]; m=lambda n:us(n,l); e=lambda s:html.escape(s,quote=True)
  t=lambda s:pega(re.sub(r"\[\[(\d+)\]\]",lambda k:m(int(k[1])),s),l)
  z=lambda s:s.replace("@cit",x["cit"]).replace("@alr",x["alr"]).replace("|",f' {x["y"]} ')
  k=lambda n:f'{n} {x["pisos"]}'; f=lambda n:t(x[n])
  dif=lambda a,b:pega(f'{"+" if b>a else "−"}{abs((b/a-1)*100):.0f}{"%" if l in("en","pt") else " %"}',l)
  barras="".join(f'<li><b>{z(n)}</b><i aria-hidden="true"><u style="width:{v/B[0][1]*100:.0f}%"></u></i><strong>{m(v)}</strong><span>45 m²{NB if l=="fr" else ""}: {m(round(v*45,-3))}</span></li>' for n,v,_ in B)
  h=[e(c) for c in x["cols"]]
  tabla="".join(f'<tr><td data-l="{h[0]}"><b>{z(n)}</b></td><td data-l="{h[1]}">{m(a)}<small>{k(c)}</small></td><td data-l="{h[2]}">{m(b)}<small><a href="{pre(l)}/proyectos/{s}">{p}</a></small></td><td data-l="{h[3]}"><b{" class=si" if b<a else ""}>{dif(a,b)}</b></td></tr>' for n,a,c,p,s,b in P)
  alq="".join(f"<li><b>{z(n)}</b><strong>{m(r)}</strong></li>" for n,_,r in sorted([b for b in B if b[2]],key=lambda b:-b[2]))
  fuera="".join(f"<li><b>{n}</b><strong>{m(v)}</strong><span>{k(c)}</span></li>" for n,v,c in G)
  FQ=[(t(q),t(r)) for q,r in x["faq"]]
  faq="".join(f'<details{" open" if i==0 else ""}><summary>{q}</summary><p>{r}</p></details>' for i,(q,r) in enumerate(FQ))
  nota=lambda n:f'<p class="gNota">{f(n)}</p>'; ps=lambda n:"".join(f"<p>{t(q)}</p>" for q in x[n])
  ids=["barrios","pozo","alquiler","fuera","usar","preguntas"]; H=dict(zip(ids,x["h"]))
  h2=lambda i:f'<h2 id="{i}">{t(H[i])}</h2>'
  src="".join(f'<li>{f"""<a href="{u}" target="_blank" rel="noopener">{n}</a>""" if u else n}</li>' for n,u in zip(x["fuentes"],FUENTES,strict=True))
  li=lambda n:"".join(f"<li>{t(q)}</li>" for q in x[n])
  cuerpo=f'''<div class="gRes"><h2>{x["resumen"]}</h2><ul>{li("res")}</ul></div>
{ps("intro")}
{h2("barrios")}{ps("p1")}<ul class="gBar">{barras}</ul>{nota("n1")}
{h2("pozo")}{ps("p2")}<table class="gTab"><thead><tr>{"".join(f"<th>{c}</th>" for c in h)}</tr></thead><tbody>{tabla}</tbody></table>{nota("n2")}{ps("p2b")}
{h2("alquiler")}{ps("p3")}<ul class="gMini">{alq}</ul>{nota("n3")}
<div class="bKey"><h2>{x["clave"]}</h2><p>{f("clavep")}</p></div>
{h2("fuera")}{ps("p4")}<ul class="gMini">{fuera}</ul>{nota("n4")}
{h2("usar")}<ol class="gPas">{li("pasos")}</ol>
{h2("preguntas")}<div class="gFaq">{faq}</div>
<div class="gAut"><img src="/eduardo-hero.jpg" alt="Eduardo Castilla" loading="lazy"><div><b>Eduardo Castilla</b><p>{x["bio"]}</p><a href="{pre(l)}/sobre-ereal-py">{x["conocelo"]}</a></div></div>
<div class="bSrc"><h2>{A["fuentes"]}</h2><ul>{src}</ul><p>{f("aviso")} {A["aviso"]}</p></div>'''
  idx=f'<nav class="gIdx" aria-label="{x["idx"]}"><b>{x["idx"]}</b>'+"".join(f'<a href="#{i}">{n}</a>' for i,n in zip(ids,x["corto"],strict=True))+"</nav>"
  tit,des,url,img=t(x["titulo"]),t(x["desc"]),ruta(l),imagen(l)
  body=f'''<div class="bProg" aria-hidden="true"><i></i></div>
<article>
<header class="bHead"><div class="container"><a class="bBack" href="{indice(l)}">{x["volver"]}</a><h1>{tit}</h1><p class="bLead">{des}</p><div class="bMeta"><span class="bCat">{x["guia"]}</span><span>{x["por"]} Eduardo Castilla</span><time datetime="{FECHA}">{x["act"].format(fecha(FECHA))}</time><span>5 min</span></div></div></header>
<div class="container bCols"><div class="bBody"><img class="bHero" src="{img}" alt="{e(x["alt"])}" width="1200" height="675">
{cuerpo}</div><aside><div class="bAside">{idx}<a class="bCall" href="{pre(l)}/agendar"><b>{x["cta"]}</b><span>{A["cta2"]}</span></a></div></aside></div>
</article>'''
  U=SITE+url; limpio=lambda s:html.unescape(re.sub("<[^>]+>","",s)).replace(NB," ")
  ld=[{"@context":"https://schema.org","@type":"Article","headline":limpio(tit),"description":limpio(des),"image":SITE+img,"datePublished":FECHA,"dateModified":FECHA,"inLanguage":l,"mainEntityOfPage":U,"author":{"@type":"Person","@id":"https://www.erealpy.com/#eduardo-castilla","name":"Eduardo Castilla","url":SITE+pre(l)+"/sobre-ereal-py"},"publisher":ORG,"citation":[u for u in FUENTES if u]},
   {"@context":"https://schema.org","@type":"FAQPage","inLanguage":l,"mainEntity":[{"@type":"Question","name":limpio(q),"acceptedAnswer":{"@type":"Answer","text":limpio(r)}} for q,r in FQ]},
   {"@context":"https://schema.org","@type":"BreadcrumbList","itemListElement":[{"@type":"ListItem","position":i+1,"name":n,"item":SITE+u} for i,(n,u) in enumerate([("EReal PY",pre(l)+"/"),(x["guias"],indice(l)),(limpio(tit),url)])]}]
  os.makedirs(indice(l)[1:],exist_ok=True)
  open(url[1:]+".html","w",encoding="utf-8").write(page(x["seo"],limpio(des),url,img,body,ld,{q:ruta(q) for q in LANGS}))
  prox="".join(f'<div class="bCard half gProx"><span class="bImg"><em>{x["prox"]}</em></span><span class="bTxt"><span class="bMeta"><span class="bCat">{x["prep"]}</span></span><h2>{a}</h2><span class="bDesc">{b}</span></span></div>' for a,b in x["proximas"])
  lista=f'''<section class="bTop"><div class="container">{pestanas(l,"guias")}<h1>{x["h1"]}</h1><p>{x["sub"]}</p></div></section>
<section class="bList"><div class="container"><div class="bGrid"><a class="bCard lead" href="{url}"><span class="bImg"><img src="{img}" alt="{e(x["alt"])}" width="1200" height="675"></span><span class="bTxt"><span class="bMeta"><span class="bCat">{x["guia"]}</span></span><h2>{tit}</h2><span class="bDesc">{des}</span></span></a>{prox}</div></div></section>'''
  open(indice(l)[1:]+".html","w",encoding="utf-8").write(page(x["ltit"],x["sub"],indice(l),img,lista,{"@context":"https://schema.org","@type":"CollectionPage","name":x["ltit"],"url":SITE+indice(l),"inLanguage":l,"publisher":ORG,"hasPart":[{"@type":"Article","headline":limpio(tit),"url":U}]},{q:indice(q) for q in LANGS},"website"))
