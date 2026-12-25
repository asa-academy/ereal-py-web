import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";
import { list } from "@vercel/blob";

// Fichas de proyecto (/proyectos/<nombre>), listado de /comprar y cabecera de /presentacion, escritos en el servidor
// para que los lean Google y los buscadores con IA, que no ejecutan la programación de la página.
const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const WEB = "https://www.erealpy.com";
const leer = (f) => fs.readFileSync(path.join(RAIZ, f), "utf8");

// Mismos cálculos y tarjetas que usa la web: se carga common.js tal cual, sin navegador
let E = null;
function comun() {
  if (E) return E;
  const w = {}, nada = () => {};
  const document = { readyState: "complete", querySelectorAll: () => [], getElementById: () => null, dispatchEvent: nada, addEventListener: nada };
  vm.runInNewContext(leer("common.js"), { window: w, document, localStorage: { getItem: () => null, setItem: nada }, CustomEvent: class {}, URLSearchParams, console,
    fetch: () => new Promise(nada), matchMedia: () => ({ matches: false }), setTimeout, clearTimeout });
  return (E = w.EREAL);
}

async function datos() {
  const { blobs } = await list({ prefix: "data/content-", limit: 1000 });
  blobs.sort((a, b) => new Date(b.uploadedAt) - new Date(a.uploadedAt));
  return (await fetch(blobs[0].url, { cache: "no-store" })).json();
}

const TIPOS = [["mono", "Monoambiente"], ["d1", "1 dormitorio"], ["d2", "2 dormitorios"], ["d3", "3 dormitorios"]];
const MES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const TRI = ["primer", "segundo", "tercer", "cuarto"];
const n = (v) => (v === "" || v == null || isNaN(Number(v))) ? null : Number(v);
const dec = (v, d = 1) => Number(v).toLocaleString("es-ES", { maximumFractionDigits: d });
const nombre = (p) => String(p.titulo || "").split(":")[0].trim();
const entrega = (t) => { const m = String(t || "").match(/Q([1-4])\s*(20\d\d)/i); return m ? `${TRI[m[1] - 1]} trimestre de ${m[2]}` : String(t || ""); };
const lugar = (p) => {
  const c = String(p.ciudad || ""), z = String(p.zona || "");
  if (c === "Gran Asunción") return `${z}, Gran Asunción`;
  return z ? `el barrio ${z.split(" / ")[0]} de ${c}` : c;
};
const LUGAR = (p) => [p.zona, p.ciudad].filter(Boolean).join(", ");
const casa = (p) => /casa/i.test(p.tipo || "");
// Primer párrafo de verdad: se salta los titulares sueltos del resumen
const primero = (t) => { const b = String(t || "").trim().split(/\n\s*\n/).map((x) => x.replace(/\s+/g, " ").trim()).filter(Boolean); return b.find((x) => x.length > 90) || b[0] || ""; };
const ld = (o) => `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, "\\u003c")}</script>`;

function ficha(p, todos, actualizado) {
  const E = comun(), { esc, money } = E, a = E.analysis(p), nom = nombre(p), slug = E.slug(p);
  const P = n(p.precio), uds = casa(p) ? "casas" : "departamentos", url = `${WEB}/proyectos/${slug}`;
  const obra = p.estadoObra === "Sin empezar"
    ? (() => { const m = String(p.inicioObra || "").match(/(\d{4})-(\d{2})/); return m ? `Inicio previsto en ${MES[m[2] - 1]} de ${m[1]}` : /Q[1-4]\s*20\d\d/i.test(p.inicioObra || "") ? `Inicio previsto en el ${entrega(p.inicioObra).toLowerCase()}` : "Sin empezar"; })()
    : p.estadoObra === "En obra" ? "En construcción" : "";
  const tipos = TIPOS.map(([k, t]) => [t, (p.tipos || {})[k]]).filter(([, t]) => t && n(t.precio) && n(t.disp) !== 0);
  const ex = String(p.expensas || "").trim();
  const total = n(p.unidades);

  // 1 · Resumen que responde de un vistazo
  const intro = `<b>${esc(nom)}</b> es un proyecto de ${total ? total + " " : ""}${uds} ${p.estado === "Preventa" ? "en preventa (en pozo)" : "en venta"} en ${esc(lugar(p))}, Paraguay.`
    + (P ? ` Los precios parten de <b>${money(P)}</b>${a.pm2 ? `, unos ${money(a.pm2)} por m²` : ""}.` : "")
    + (p.mesesFijos && n(p.mesesEntrega) ? ` La entrega estimada es ${p.mesesEntrega} meses después del pago.` : p.entrega ? ` La entrega está prevista para el ${esc(entrega(p.entrega))}.` : "");

  const datosTabla = [
    ["Ubicación", [p.direccion, LUGAR(p)].filter(Boolean).join(" · ")],
    ["Precio desde", P ? money(P) + (a.pm2 ? ` (${money(a.pm2)}/m²)` : "") : ""],
    ["Superficie", p.superficie ? String(p.superficie).replace(/\s*-\s*/, " a ") + " m²" : ""],
    ["Tipologías", p.tipologias], ["Unidades", total ? `${total}${n(p.disponibles) ? ` (${p.disponibles} disponibles)` : ""}` : ""],
    ["Entrega estimada", p.mesesFijos ? `${p.mesesEntrega} meses después del pago` : entrega(p.entrega).replace(/^./, (c) => c.toUpperCase())],
    ["Estado de la obra", obra], ["Permiso municipal", p.permisoMunicipal], ["Fideicomiso", p.fideicomiso],
    ["Alquiler temporal (Airbnb)", p.alquilerTemporal === "Sí" ? "Permitido" : p.alquilerTemporal === "No" ? "No permitido" : ""],
    ["Seguridad 24 h", p.seguridad24], ["Expensas estimadas", ex ? `US$ ${esc(ex)} por m² al mes` : ""],
  ].filter((r) => String(r[1] || "").trim());

  // 2 · Forma de pago con la unidad más económica
  let pago = "";
  const en = n(p.entrada), cu = n(p.cuotas), ce = n(p.contraEntrega) || 0;
  if (P && en != null && cu && en + ce < 100) {
    const E1 = P * en / 100, F = P * ce / 100, C = (P - E1 - F) / cu;
    pago = `<h2 class="pd__sub" id="pago">Forma de pago</h2><p>${en} % de entrada, ${cu} cuotas durante la obra${ce ? ` y ${dec(ce)} % a la entrega de llaves` : ", sin pago final a la entrega"}. Con la unidad de ${money(P)} sería así:</p>
      <ol class="fPago"><li><small>Entrada (${en} %)</small><b>${money(Math.round(E1))}</b></li><li><small>${cu} cuotas de</small><b>${money(Math.round(C))}</b></li>${ce ? `<li><small>A la entrega (${dec(ce)} %)</small><b>${money(Math.round(F))}</b></li>` : ""}</ol>
      <p class="fNota">Cálculo orientativo con cuotas iguales. El calendario exacto lo fija el contrato.</p>`;
  }

  // 3 · Rentabilidad estimada, con el método a la vista
  let renta = "";
  if (a.alqHoy || a.plusvalia != null) {
    const k = [
      a.plusvalia != null && ["Plusvalía hasta la entrega", dec(a.plusvalia) + " %", a.plusTotal ? `unos ${money(a.plusTotal)} más` : ""],
      a.alqEntrega && ["Alquiler mensual a la entrega", money(a.alqEntrega), `hoy se pide ${money(a.alqHoy)}`],
      a.bruta != null && ["Rentabilidad bruta", dec(a.bruta) + " % anual", ""],
      a.neta != null && ["Rentabilidad neta", dec(a.neta) + " % anual", "tras gastos y un mes vacío"],
    ].filter(Boolean);
    const dif = a.descuento;
    renta = `<h2 class="pd__sub" id="rentabilidad">Rentabilidad estimada</h2>
      <div class="fKpi">${k.map(([t, v, s]) => `<div><small>${t}</small><b>${v}</b>${s ? `<em>${s}</em>` : ""}</div>`).join("")}</div>
      ${dif != null && a.pm2 && n(p.precioZonaM2) ? `<p>El m² cuesta <b>${money(a.pm2)}</b>. Los ${casa(p) ? "inmuebles" : "pisos"} terminados recientes y de calidad similar en la zona se anuncian a <b>${money(p.precioZonaM2)}</b>, así que el precio de salida está un <b>${dec(Math.abs(dif))} % por ${dif >= 0 ? "debajo" : "encima"}</b>.</p>` : ""}
      <p class="fNota"><b>De dónde salen los datos.</b> ${esc(p.fuenteDatos || "Estimación EReal PY.")} La renta neta descuenta un mes vacío al año, 8 % de gestión, 0,3 % de impuesto y mantenimiento y 3 % de gastos de compra. Son estimaciones, no una garantía.</p>`;
  }

  // 4 · Zona
  const sv = E.servItems(p), cerca = [];
  for (const c of ["Supermercados", "Restaurantes", "Bancos", "Salud", "Educación", "Shopping", "Ocio"]) {
    const x = sv.filter((s) => s.c === c).sort((q, r) => q.d - r.d)[0];
    if (x) cerca.push(`<li><b>${esc(x.n)}</b> <span>${esc(c)} · a ${Math.max(10, Math.round(x.d / 10) * 10)} m</span></li>`);
  }
  const zona = `<h2 class="pd__sub" id="ubicacion">Ubicación y zona</h2>${p.direccion ? `<p class="pd__addr">${esc(p.direccion)} · ${esc(LUGAR(p))}, Paraguay</p>` : ""}
    ${p.demLectura ? `<p>${esc(p.demLectura)}</p>` : ""}
    ${E.hasPos(p) ? `<div class="pd__map"><iframe loading="lazy" title="Mapa de ${esc(nom)}" src="https://maps.google.com/maps?q=${p.lat},${p.lng}&z=15&output=embed"></iframe></div>` : ""}
    ${cerca.length ? `<h3 class="fH3">Qué hay cerca</h3><p>Hay ${sv.length} servicios identificados a menos de 1 km. Los más cercanos de cada tipo:</p><ul class="fCerca">${cerca.join("")}</ul><p class="fNota">Fuente: © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors.</p>` : ""}`;

  // 5 · Seguridad
  const seg = [];
  if (p.permisoMunicipal === "Aprobado") seg.push("El permiso municipal de obra está <b>aprobado</b>.");
  if (p.fideicomiso) seg.push(p.fideicomiso === "No tiene" ? "El proyecto <b>no tiene fideicomiso</b>: conviene revisar el contrato, los plazos y las garantías antes de firmar." : `Tiene fideicomiso: <b>${esc(p.fideicomiso.replace(/^./, (c) => c.toLowerCase()))}</b>.`);
  if (n(p.obrasEntregadas)) seg.push(`La desarrolladora ha entregado <b>${p.obrasEntregadas}</b> proyecto${p.obrasEntregadas > 1 ? "s" : ""}${n(p.obrasEnConstruccion) ? ` y tiene ${p.obrasEnConstruccion} en construcción o por empezar` : ""}.`);

  // 6 · Preguntas frecuentes, con respuestas que salen de los datos
  const faq = [];
  if (P) faq.push([`¿Cuánto cuesta un ${casa(p) ? "inmueble" : "departamento"} en ${nom}?`, `Desde ${money(P)}.` + (tipos.length > 1 ? " " + tipos.map(([t, x]) => `${t}: desde ${money(x.precio)}`).join("; ") + "." : a.pm2 ? ` El precio por m² es de unos ${money(a.pm2)}.` : "")]);
  if (pago) faq.push([`¿Cómo se paga?`, `Con un ${en} % de entrada, ${cu} cuotas durante la obra${ce ? ` y un ${dec(ce)} % a la entrega` : " y sin pago final"}.`]);
  if (p.entrega) faq.push([`¿Cuándo se entrega ${nom}?`, p.mesesFijos ? `La entrega estimada es ${p.mesesEntrega} meses después del pago.` : `La entrega está prevista para el ${entrega(p.entrega)}. ${obra ? "Estado de la obra: " + obra.replace(/^./, (c) => c.toLowerCase()) + "." : ""} Es una fecha estimada por la desarrolladora.`]);
  if (p.alquilerTemporal) faq.push(["¿Se puede alquilar por Airbnb?", p.alquilerTemporal === "Sí" ? "Sí, el proyecto permite el alquiler temporal. También se puede alquilar a largo plazo." : "No, el proyecto no permite el alquiler temporal. Sí se puede alquilar a largo plazo."]);
  faq.push(["¿Puedo comprar sin viajar a Paraguay?", "Sí. Compras con tu pasaporte, sin pisar el país: los documentos de la desarrolladora se firman por DocuSign. Te acompañamos en cada paso."]);
  faq.push(["¿Qué gastos hay además del precio?", "Escribanía, impuestos y registro. Te damos la cifra estimada de tu unidad antes de reservar."]);

  const fotos = (p.fotos || []).length ? p.fotos : ["/linen.jpg"];
  const rel = todos.filter((x) => x.id !== p.id).sort((x, y) => (y.zona === p.zona) * 2 + (y.ciudad === p.ciudad) - (x.zona === p.zona) * 2 - (x.ciudad === p.ciudad)).slice(0, 3);
  const pres = p.presentacion ? `/presentacion?p=${encodeURIComponent(p.id)}` : "";
  const msg = `Hola, me interesa ${nom}${p.ref ? " (Ref. " + p.ref + ")" : ""} y me gustaría recibir más información.`;
  const fecha = actualizado ? new Date(actualizado) : null;
  const am = E.amenities(p);

  const main = `<main class="paper"><section class="pd fi" id="ficha"><div class="container">
    <nav class="crumbs" aria-label="Ruta"><a href="/">Inicio</a><span>›</span><a href="/comprar">Inversiones inmobiliarias</a><span>›</span><a href="/comprar?ciudad=${encodeURIComponent(p.ciudad || "")}">${esc(p.ciudad || "")}</a><span>›</span><em>${esc(nom)}</em></nav>
    <div class="pd__head"><div><h1 class="pd__title">${esc(p.titulo)}</h1><p class="fLugar">${esc(LUGAR(p))}, Paraguay</p></div>
      <div class="pd__price"><small>${esc([p.estado, P ? p.precioPrefijo : ""].filter(Boolean).join(" · "))}</small><b>${P ? money(P) : "Consultar precio"}</b><span>${p.ref ? "Ref. " + esc(p.ref) : ""}</span></div></div>
    <div class="pd__grid"><div class="pd__main">
      <div class="gal" id="gal"><div class="gal__stage" id="gal-stage">${fotos.map((f, i) => `<img src="${esc(f)}" alt="${esc(nom)}, ${esc(LUGAR(p))}: foto ${i + 1}"${i ? ' loading="lazy"' : ' class="on" fetchpriority="high"'}>`).join("")}</div>
        ${fotos.length > 1 ? `<button class="gal__nav gal__nav--l" id="gal-prev" aria-label="Foto anterior"><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg></button><button class="gal__nav gal__nav--r" id="gal-next" aria-label="Foto siguiente"><svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg></button><span class="gal__count" id="gal-count">1 / ${fotos.length}</span>` : ""}</div>
      ${fotos.length > 1 ? `<div class="gal__thumbs" id="gal-thumbs">${fotos.map((f, i) => `<button class="${i ? "" : "on"}" aria-label="Foto ${i + 1}"><img src="${esc(f)}" alt="" loading="lazy"></button>`).join("")}</div>` : ""}
      <div class="pd__body pd__text">
        ${pres ? `<p class="fBtns" style="margin:0 0 22px!important"><a class="fBtn" id="f-pres" href="${pres}">Ver presentación y recorrido 3D</a></p>` : ""}
        <p class="fIntro">${intro}</p>${p.resumen ? `<p>${esc(primero(p.resumen))}</p>` : ""}
        <h2 class="pd__sub" id="datos">Datos del proyecto</h2><table class="fTab fTab--d"><tbody>${datosTabla.map(([k, v]) => `<tr><th scope="row">${k}</th><td>${esc(v)}</td></tr>`).join("")}</tbody></table>
        ${tipos.length ? `<h2 class="pd__sub" id="precios">Precios por tipología</h2><div class="fScroll"><table class="fTab"><thead><tr><th>Tipología</th><th>m² desde</th><th>Precio desde</th><th>Disponibles</th></tr></thead><tbody>${tipos.map(([t, x]) => `<tr><td><b>${t}</b></td><td>${x.m2 ? dec(x.m2, 2) + " m²" : "—"}</td><td class="fNo">${money(x.precio)}</td><td>${n(x.disp) ?? "—"}</td></tr>`).join("")}</tbody></table></div>` : ""}
        ${pago}${renta}
        ${am.length ? `<h2 class="pd__sub" id="amenities">Amenities</h2>${E.amenHTML(p)}` : ""}
        ${zona}
        ${seg.length ? `<h2 class="pd__sub" id="seguridad">Seguridad de la inversión</h2><ul class="fSeg">${seg.map((s) => `<li>${s}</li>`).join("")}</ul>` : ""}
        <h2 class="pd__sub" id="preguntas">Preguntas frecuentes sobre ${esc(nom)}</h2><div class="fFaq">${faq.map(([q, r], i) => `<details${i ? "" : " open"}><summary>${esc(q)}</summary><p>${esc(r)}</p></details>`).join("")}</div>
        <p class="fFirma">Ficha preparada por <a href="/sobre-ereal-py">Eduardo Castilla</a>, fundador de EReal PY.${fecha && !isNaN(fecha) ? ` Datos actualizados el <time datetime="${fecha.toISOString().slice(0, 10)}">${fecha.getUTCDate()} de ${MES[fecha.getUTCMonth()]} de ${fecha.getUTCFullYear()}</time>.` : ""} Precios y disponibilidad pueden cambiar sin aviso.</p>
      </div></div>
      <aside class="pd__side"><div class="pd__box"><h3>¿Te interesa ${esc(nom)}?</h3><p class="fBox">Te enviamos precios y unidades disponibles, y te decimos si encaja contigo.</p>
        <a class="fBtn fBtn--full" href="${esc(E.wa(msg))}" target="_blank" rel="noopener">Preguntar por WhatsApp</a><a class="fBtn fBtn--full fBtn--2" href="/agendar">Agendar llamada gratuita</a>
        ${p.brochure ? `<a class="pd__brochure" href="${esc(p.brochure)}" target="_blank" rel="noopener"><svg viewBox="0 0 24 24"><path d="M12 3v12m0 0l-4-4m4 4l4-4M4 17v3h16v-3"/></svg><span><b>Descargar brochure</b><small>PDF con planos y precios</small></span></a>` : ""}</div>
        <div class="pd__agent"><img src="/eduardo-hero.jpg" alt="Eduardo Castilla"><div><b>Eduardo Castilla</b><span>Fundador · EReal PY</span><a href="https://wa.me/${E.WA}" target="_blank" rel="noopener">+595 972 900 835</a></div></div></aside>
    </div></div></section>
    ${rel.length ? `<section class="related"><div class="container"><h2 class="title center">Otros proyectos que te pueden interesar</h2><div class="lgrid">${rel.map(E.listCard).join("")}</div></div></section>` : ""}</main>
${pres ? `<div class="fFijo" id="f-fijo"><div><p><b>${esc(nom)}</b><span>${P ? `desde ${money(P)}` : esc(LUGAR(p))}</span></p><a class="fBtn" href="${pres}">Ver presentación y recorrido 3D</a></div></div>` : ""}`;

  const titulo = `${nom}: ${uds} en ${String(p.zona || p.ciudad).split(" / ")[0]}${P ? ` desde ${money(P)}` : ""} | EReal PY`;
  const desc = `${nom}, ${LUGAR(p)}: ${P ? "desde " + money(P) + ", " : ""}${en != null && cu ? `${en} % de entrada y ${cu} cuotas, ` : ""}${p.mesesFijos ? "" : "entrega " + String(p.entrega || "") + ". "}Precios, rentabilidad estimada y ubicación.`.replace(/, Precios/, ". Precios");
  const img = new URL(fotos[0], WEB).href, dir = { "@type": "PostalAddress", ...(p.direccion ? { streetAddress: p.direccion } : {}), addressLocality: p.ciudad === "Gran Asunción" ? p.zona : p.ciudad, addressCountry: "PY" };
  const org = { "@type": "RealEstateAgent", "@id": WEB + "/#empresa", name: "EReal PY", url: WEB + "/" };
  const cabeza = [
    ld({ "@context": "https://schema.org", "@type": "RealEstateListing", name: p.titulo, url, image: fotos.slice(0, 5).map((f) => new URL(f, WEB).href), description: desc, inLanguage: "es", ...(fecha && !isNaN(fecha) ? { dateModified: fecha.toISOString() } : {}), provider: org,
      about: { "@type": casa(p) ? "House" : "ApartmentComplex", name: nom, address: dir, ...(E.hasPos(p) ? { geo: { "@type": "GeoCoordinates", latitude: Number(p.lat), longitude: Number(p.lng) } } : {}), ...(am.length ? { amenityFeature: am.map((x) => ({ "@type": "LocationFeatureSpecification", name: x.t, value: true })) } : {}) },
      ...(P ? { offers: { "@type": "AggregateOffer", priceCurrency: "USD", lowPrice: P, ...(n(p.disponibles) ? { offerCount: Number(p.disponibles) } : {}), seller: org } } : {}) }),
    ld({ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: faq.map(([q, r]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: r } })) }),
    ld({ "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [["Inicio", "/"], ["Inversiones inmobiliarias", "/comprar"], [nom, "/proyectos/" + slug]].map(([t, u], i) => ({ "@type": "ListItem", position: i + 1, name: t, item: WEB + u })) }),
  ].join("\n");
  let h = leer("propiedad.html");
  h = h.replace(/<main[\s\S]*<\/main>/, () => main).replace(/<div class="lightbox"[\s\S]*?\n<\/div>/, "")
    .replace(/\n<link rel="alternate" hreflang[^>]*>/g, "").replace(/\n<meta name="robots"[^>]*>/, "").replace(/href="(\/[a-z]{2})\/propiedad"/g, 'href="$1/comprar"')
    .replace(/(src|href)="(?!\/|https?:|#|mailto:)([^"]+)"/g, '$1="/$2"')
    .replace(/<body class="/, `<body class="${pres ? "fCon " : ""}`)
    .replace(/<title>[\s\S]*?<\/title>/, () => `<title>${esc(titulo)}</title>`).replace(/<meta name="description"[^>]*>/, () => `<meta name="description" content="${esc(desc)}">`)
    .replace(/\n<meta property="og:[^>]*>/g, "")
    .replace(/<script src="\/inner\.js[^>]*><\/script>/, '<script src="/ficha.js?v=1"></script>')
    .replace("</head>", () => `<meta property="og:type" content="website"><meta property="og:title" content="${esc(titulo)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:image" content="${esc(img)}"><meta property="og:url" content="${url}">
<link rel="canonical" href="${url}">
<link rel="stylesheet" href="/ficha.css?v=1">
${cabeza}
</head>`);
  return h;
}

const html = (t, s = 200, h = {}) => new Response(t, { status: s, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "public, max-age=0, must-revalidate", ...h } });

export async function GET(request) {
  const u = new URL(request.url), ruta = u.pathname.replace(/\/+$/, ""), E = comun();
  let c = null; try { c = await datos(); } catch (e) { console.error("proyecto", e.message); }
  const todos = E.published(c && c.properties);

  const L = ruta.match(/^(?:\/([a-z]{2}))?\/comprar$/);
  if (L) {   // listado: las tarjetas ya vienen escritas; inner.js las vuelve a pintar con los filtros
    const t = leer((L[1] ? L[1] + "/" : "") + "comprar.html");
    const lista = `<script type="application/ld+json">${JSON.stringify({ "@context": "https://schema.org", "@type": "ItemList", name: "Proyectos inmobiliarios en Paraguay", numberOfItems: todos.length, itemListElement: todos.map((x, i) => ({ "@type": "ListItem", position: i + 1, name: x.titulo, url: `${WEB}/proyectos/${E.slug(x)}` })) }).replace(/</g, "\\u003c")}</script>\n</head>`;
    return html(!todos.length ? t : t.replace("</head>", () => lista).replace(/(<div class="lgrid" id="l-grid">)[\s\S]*?(<\/div>)/, (_, x, y) => x + todos.map(E.listCard).join("") + y));
  }
  if (ruta === "/presentacion") {
    const p = todos.find((x) => x.id === u.searchParams.get("p")), t = leer("presentacion.html");
    if (!p) return html(t);
    return html(t.replace(/<title>[\s\S]*?<\/title>/, () => `<title>${E.esc(nombre(p))}: presentación y recorrido 3D | EReal PY</title>\n<link rel="canonical" href="${WEB}/proyectos/${E.slug(p)}">`)
      .replace("</body>", () => `<noscript><p>${E.esc(p.titulo)}. <a href="/proyectos/${E.slug(p)}">Ver la ficha con precios y datos</a></p></noscript>\n</body>`));
  }
  const s = decodeURIComponent(ruta.split("/").pop()), p = todos.find((x) => E.slug(x) === s) || todos.find((x) => x.id === s);
  if (!c) return html("Vuelve a intentarlo en unos minutos.", 503, { "retry-after": "120" });
  if (!p) return new Response(null, { status: 302, headers: { location: "/comprar" } });
  if (E.slug(p) !== s) return new Response(null, { status: 301, headers: { location: "/proyectos/" + E.slug(p) } });
  return html(ficha(p, todos, c.updatedAt));
}
