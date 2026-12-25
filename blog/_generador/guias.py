"""Guías del blog (pestaña «Guías») en los 6 idiomas. Lo llama blog.py: no se ejecuta solo.
Guías de texto: guias/<idioma>.txt, todas con las mismas líneas en el mismo orden. Marcas de cada línea:
  === id · @ slug | miniatura 1 | miniatura 2 · S título para Google · T título · D descripción · * resumen · # índice | apartado
  - punto · 1. paso · | tabla (la primera fila es la cabecera) · > nota · ! recuadro | texto · ? pregunta | respuesta · ~ fuente
  Enlaces: [texto](pag:comprar) y [texto](guia:pozo). Una guía nueva se añade a ORDEN, FU (fuentes) y REL (relacionadas).
Guía de precios por barrio («m2»): usa los datos de abajo y guias_textos.py.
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
def ruta(l,i="m2"): return f'{indice(l)}/{DAT[l][i]["slug"]}'
ORDEN=["extranjero","m2","pozo","rentabilidad","impuestos","residencia","ciudades","temporal","financiacion"]
IG="https://infonegocios.com.py/"; FO={"extranjero","pozo","rentabilidad","residencia","ciudades","temporal","financiacion","impuestos"}
FU={"extranjero":[IG+"infolegal/invertir-en-departamentos-en-paraguay-introduccion-general-para-el-inversionista","https://www.bacn.gov.py/leyes-paraguayas/4025/ley-n-2532","https://www.riotimesonline.com/buying-property-paraguay-foreigners-2026/"],
 "pozo":[IG+"amp/default/contratos-en-pozo-y-llave-en-mano-que-dice-la-ley-paraguaya-y-como-proteger-tu-inversion","https://www.bacn.gov.py/leyes-paraguayas/706/de-negocios-fiduciarios",None],
 "rentabilidad":["https://www.dnit.gov.py/documents/20123/233435/IRP+RGC+Cartilla+6.08.24.pdf/df6a3595-02b7-50b5-c6cf-c4593254ac76?t=1722954231584.pdf","https://impuestospy.com/impuestos/ley-n-6380-2019-7/",None],
 "impuestos":["https://www.dnit.gov.py/documents/20123/233435/IRP+RGC+Cartilla+6.08.24.pdf/df6a3595-02b7-50b5-c6cf-c4593254ac76?t=1722954231584.pdf","https://impuestospy.com/impuestos/ley-n-6380-2019-7/","https://www.dnit.gov.py/en/web/portal-institucional/w/resolucion-general-n-35-20",IG+"infolegal/invertir-en-departamentos-en-paraguay-introduccion-general-para-el-inversionista","https://www.boe.es/buscar/doc.php?id=BOE-A-2024-15573"],
 "residencia":["https://paraguayresidence.com/es/blog/paraguay-investor-pass-2026-la-guia-completa-actualizada/","https://legalmigrationparaguay.com/es/news/requisitos-suace-paraguay-2026-guia-completa/","https://goldenharbors.com/articles/paraguay-residency-by-investment"],
 "ciudades":[None,None],
 "temporal":[IG+"infolegal/invertir-en-departamentos-en-paraguay-introduccion-general-para-el-inversionista","https://www.lanacion.com.py/negocios/2025/01/28/recuerdan-obligatoriedad-de-inscripcion-de-alojamientos-turisticos-alternativos/",None],
 "financiacion":["https://ahendu.com.py/economia/credito-hipotecario-paraguay-2026","https://www.bnf.gov.py/prestamos/prestamo-para-la-vivienda-mi-primera-vivienda-afd-",None]}
REL={"extranjero":["pozo","impuestos","residencia"],"m2":["ciudades","rentabilidad","pozo"],"pozo":["extranjero","financiacion","m2"],"rentabilidad":["impuestos","temporal","m2"],"impuestos":["rentabilidad","extranjero","residencia"],"residencia":["extranjero","impuestos","ciudades"],"ciudades":["m2","rentabilidad","temporal"],"temporal":["rentabilidad","ciudades","impuestos"],"financiacion":["pozo","rentabilidad","extranjero"]}
PIE={"es":"Imagen: Asunción o proyectos de la cartera de EReal PY.","ca":"Imatge: Asunción o projectes de la cartera d'EReal PY.","pt":"Imagem: Assunção ou projetos da carteira da EReal PY.","en":"Image: Asunción or projects in EReal PY’s portfolio.","de":"Bild: Asunción oder Projekte aus dem Portfolio von EReal PY.","fr":"Image : Asunción ou projets du portefeuille d’EReal PY."}
AQUI=os.path.dirname(os.path.abspath(__file__))
def lee(l):
  g=re.split(r"^=== (\w+)\n",open(f"{AQUI}/guias/{l}.txt",encoding="utf-8").read().strip(),flags=re.M)[1:]; d={}
  for i,c in zip(g[::2],g[1::2]):
    L=c.strip().split("\n"); de=lambda m:next(x[2:] for x in L if x.startswith(m+" ")); a=de("@").split(" | ")
    d[i]=dict(slug=a[0],mini=a[1:],seo=de("S"),titulo=de("T"),desc=de("D"),lineas=L)
  return d
DAT={l:lee(l) for l in SEG}
for l in SEG: DAT[l]["m2"]=T[l]
def imagen(l,i="m2"): return f'/blog/img/guia-{ID if i=="m2" else i}{"" if l=="es" else "."+l}.jpg'
def pestanas(l,cual):
  x=T[l]; a=lambda u,t,on:f'<a href="{u}"{" class=on aria-current=page" if on else ""}>{t}</a>'
  return f'<nav class="gTabs" aria-label="{x["tabs"]}">{a(pre(l)+"/blog",x["noticias"],cual=="blog")}{a(indice(l),x["guias"],cual=="guias")}</nav>'
def autor(l): x=T[l]; return f'<div class="gAut"><img src="/eduardo-hero.jpg" alt="Eduardo Castilla" loading="lazy"><div><b>Eduardo Castilla</b><p>{x["bio"]}</p><a href="{pre(l)}/sobre-ereal-py">{x["conocelo"]}</a></div></div>'
def cuerpo_txt(l,i,pega,A):
  def t(q):
    q=html.escape(q,quote=False); q=re.sub(r"\[\[(\d+)\]\]",lambda k:us(int(k[1]),l),q)
    def en(m): return f'<a href="{pre(l)+"/"+m[3] if m[2]=="pag" else ruta(l,m[3])}">{m[1]}</a>'
    q=re.sub(r"\[([^\]]+)\]\((pag|guia):([\w-]+)\)",en,q); q=re.sub(r"\*\*(.+?)\*\*",r"<b>\1</b>",q)
    return pega(re.sub(r"\*(.+?)\*",r"<i>\1</i>",q),l)
  L=DAT[l][i]["lineas"]; o=[]; idx=[]; FQ=[]; res=[]; fu=[]; k=0
  dos=lambda q:[y.strip() for y in q.split(" | ",1)]
  while k<len(L):
    c,q=(L[k].split(" ",1)+[""])[:2]
    if c in("@","S","T","D"): pass
    elif c=="*": res.append(f"<li>{t(q)}</li>")
    elif c=="#": a,b=dos(q); idx.append((f"s{len(idx)+1}",t(a))); o.append(f'<h2 id="{idx[-1][0]}">{t(b)}</h2>')
    elif c in("-","1."):
      ol=c!="-"; y=[]
      while k<len(L) and re.match(r"\d+\. " if ol else "- ",L[k]): y.append(f"<li>{t(L[k].split(' ',1)[1])}</li>"); k+=1
      o.append(f'<ol class="gPas">{"".join(y)}</ol>' if ol else f'<ul class="gPun">{"".join(y)}</ul>'); continue
    elif c=="|":
      F=[]
      while k<len(L) and L[k].startswith("|"): F.append([t(y.strip()) for y in L[k][1:].split("|")]); k+=1
      lim=lambda y:html.escape(re.sub("<[^>]+>","",y),quote=True)
      o.append('<table class="gTab gGen"><thead><tr>'+"".join(f"<th>{y}</th>" for y in F[0])+"</tr></thead><tbody>"+"".join("<tr>"+"".join(f'<td data-l="{lim(F[0][n])}"><span>{y}</span></td>' for n,y in enumerate(w))+"</tr>" for w in F[1:])+"</tbody></table>"); continue
    elif c==">": o.append(f'<p class="gNota">{t(q)}</p>')
    elif c=="!": a,b=dos(q); o.append(f'<div class="bKey"><h2>{t(a)}</h2><p>{t(b)}</p></div>')
    elif c=="?": a,b=dos(q); FQ.append((t(a),t(b)))
    elif c=="~": fu.append(t(q))
    else: o.append(f"<p>{t(L[k])}</p>")
    k+=1
  x=T[l]; idx.append(("preguntas",x["h"][5]))
  faq="".join(f'<details{" open" if n==0 else ""}><summary>{a}</summary><p>{b}</p></details>' for n,(a,b) in enumerate(FQ))
  src="".join(f'<li>{f"""<a href="{html.escape(u)}" target="_blank" rel="noopener">{n}</a>""" if u else n}</li>' for n,u in zip(fu,FU[i],strict=True))
  return f'''<div class="gRes"><h2>{x["resumen"]}</h2><ul>{"".join(res)}</ul></div>
{chr(10).join(o)}
<h2 id="preguntas">{x["h"][5]}</h2><div class="gFaq">{faq}</div>
{autor(l)}
<div class="bSrc"><h2>{A["fuentes"]}</h2><ul>{src}</ul><p>{"" if i=="extranjero" else PIE[l]+" "}{A["aviso"]}</p></div>''',idx,FQ,A["cta"]
def cuerpo_m2(l,pega,A):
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
{autor(l)}
<div class="bSrc"><h2>{A["fuentes"]}</h2><ul>{src}</ul><p>{f("aviso")} {A["aviso"]}</p></div>'''
  return cuerpo,list(zip(ids,x["corto"],strict=True)),FQ,x["cta"]
def genera(l,LANGS,page,pega,fecha,SITE,ORG,A):
  x=T[l]; e=lambda s:html.escape(s,quote=True); limpio=lambda s:html.unescape(re.sub("<[^>]+>","",s)).replace(NB," ")
  def card(i,clase="",h="h2"): g=DAT[l][i]; return f'<a class="bCard{clase}" href="{ruta(l,i)}"><span class="bImg"><img src="{imagen(l,i)}" alt="" width="1200" height="675" loading="lazy"></span><span class="bTxt"><span class="bMeta"><span class="bCat">{x["guia"]}</span></span><{h}>{pega(g["titulo"],l)}</{h}><span class="bDesc">{pega(g["desc"],l)}</span></span></a>'
  os.makedirs(indice(l)[1:],exist_ok=True)
  for i in ORDEN:
    g=DAT[l][i]; cuerpo,ind,FQ,cta=cuerpo_m2(l,pega,A) if i=="m2" else cuerpo_txt(l,i,pega,A)
    idx=f'<nav class="gIdx" aria-label="{x["idx"]}"><b>{x["idx"]}</b>'+"".join(f'<a href="#{a}">{n}</a>' for a,n in ind)+"</nav>"
    tit,des,url,img=pega(g["titulo"],l),pega(g["desc"],l),ruta(l,i),imagen(l,i); mins=max(3,round(len(re.sub("<[^>]+>"," ",cuerpo).split())/200))
    body=f'''<div class="bProg" aria-hidden="true"><i></i></div>
<article>
<header class="bHead"><div class="container"><a class="bBack" href="{indice(l)}">{x["volver"]}</a><h1>{tit}</h1><p class="bLead">{des}</p><div class="bMeta"><span class="bCat">{x["guia"]}</span><span>{x["por"]} Eduardo Castilla</span><time datetime="{FECHA}">{x["act"].format(fecha(FECHA))}</time><span>{mins} min</span></div></div></header>
<div class="container bCols"><div class="bBody"><img class="bHero" src="{img}" alt="{e(limpio(tit))}" width="1200" height="675">
{cuerpo}</div><aside><div class="bAside">{idx}<a class="bCall" href="{pre(l)}/agendar"><b>{cta}</b><span>{A["cta2"]}</span></a></div></aside></div>
</article>
<section class="bRel"><div class="container"><h2>{A["sigue"]}</h2><div class="bGrid" data-n="3">{"".join(card(j,"","h3") for j in REL[i])}</div></div></section>'''
    U=SITE+url; fu=[u for u in(FUENTES if i=="m2" else FU[i]) if u]
    ld=[{"@context":"https://schema.org","@type":"Article","headline":limpio(tit),"description":limpio(des),"image":SITE+img,"datePublished":FECHA,"dateModified":FECHA,"inLanguage":l,"mainEntityOfPage":U,"author":{"@type":"Person","@id":"https://www.erealpy.com/#eduardo-castilla","name":"Eduardo Castilla","url":SITE+pre(l)+"/sobre-ereal-py"},"publisher":ORG,**({"citation":fu} if fu else {})},
     {"@context":"https://schema.org","@type":"FAQPage","inLanguage":l,"mainEntity":[{"@type":"Question","name":limpio(q),"acceptedAnswer":{"@type":"Answer","text":limpio(r)}} for q,r in FQ]},
     {"@context":"https://schema.org","@type":"BreadcrumbList","itemListElement":[{"@type":"ListItem","position":p+1,"name":n,"item":SITE+u} for p,(n,u) in enumerate([("EReal PY",pre(l)+"/"),(x["guias"],indice(l)),(limpio(tit),url)])]}]
    open(url[1:]+".html","w",encoding="utf-8").write(page(g["seo"],limpio(des),url,img,body,ld,{q:ruta(q,i) for q in LANGS}))
  # 1 grande, 2 medianas y el resto de tres en tres
  n=len(ORDEN)%3; medias=0 if n==1 else 2 if n==0 else 1
  lista=f'''<section class="bTop"><div class="container">{pestanas(l,"guias")}<h1>{x["h1"]}</h1><p>{x["sub"]}</p></div></section>
<section class="bList"><div class="container"><div class="bGrid">{"".join(card(i," lead" if k==0 else " half" if k<=medias else "") for k,i in enumerate(ORDEN))}</div></div></section>'''
  open(indice(l)[1:]+".html","w",encoding="utf-8").write(page(x["ltit"],x["sub"],indice(l),imagen(l,ORDEN[0]),lista,{"@context":"https://schema.org","@type":"CollectionPage","name":x["ltit"],"url":SITE+indice(l),"inLanguage":l,"publisher":ORG,"hasPart":[{"@type":"Article","headline":limpio(DAT[l][i]["titulo"]),"url":SITE+ruta(l,i)} for i in ORDEN]},{q:indice(q) for q in LANGS},"website"))
  viejas={f for f in os.listdir(indice(l)[1:]) if f.endswith(".html")}-{DAT[l][i]["slug"]+".html" for i in ORDEN}
  if viejas: print("AVISO, guías que ya no se generan:",l,viejas)
