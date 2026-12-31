import { entorno } from "./_lugares.js";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";
import { list } from "@vercel/blob";
import { LANGS, LOCALE, UI } from "./_fichas-i18n.js";
import { conDisponibilidad } from "./_vivo.js";

// Fichas de proyecto (/proyectos/<nombre>), listado de /comprar y cabecera de /presentacion, escritos en el servidor
// para que los lean Google y los buscadores con IA, que no ejecutan la programación de la página.
const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const WEB = "https://www.erealpy.com";
const leer = (f) => fs.readFileSync(path.join(RAIZ, f), "utf8");

// Mismos cálculos y tarjetas que usa la web: se carga common.js tal cual, sin navegador
const ES = {};
function comun(lang = "es") {
  if (ES[lang]) return ES[lang];
  const w = {}, nada = () => {};
  const document = { readyState: "complete", querySelectorAll: () => [], getElementById: () => null, dispatchEvent: nada, addEventListener: nada };
  vm.runInNewContext(leer((lang === "es" ? "" : lang + "/") + "common.js"), { window: w, document, localStorage: { getItem: () => null, setItem: nada }, CustomEvent: class {}, URLSearchParams, console,
    fetch: () => new Promise(nada), matchMedia: () => ({ matches: false }), setTimeout, clearTimeout });
  return (ES[lang] = w.EREAL);
}

async function datos() {
  const { blobs } = await list({ prefix: "data/content-", limit: 1000 });
  blobs.sort((a, b) => new Date(b.uploadedAt) - new Date(a.uploadedAt));
  return conDisponibilidad(await (await fetch(blobs[0].url, { cache: "no-store" })).json());
}

// Traducción: textos fijos (UI) y textos de cada proyecto (api/_proyectos/<idioma>.json). Lo que falte sale en español.
const DATOS = {};
const deProyecto = (lang) => { if (!DATOS[lang]) { try { DATOS[lang] = { ...JSON.parse(leer(`i18n/dict/${lang}/data.json`)), ...JSON.parse(leer(`api/_proyectos/${lang}.json`)) }; } catch { DATOS[lang] = {}; } } return DATOS[lang]; };
function idioma(lang) {
  const i = LANGS.indexOf(lang), D = i < 0 ? {} : deProyecto(lang), loc = LOCALE[lang];
  const t = (k, ...a) => { const x = i < 0 ? k : UI[k]?.[i] ?? k; return x.replace(/\{(\d)\}/g, (_, n) => a[n] ?? ""); };
  const v = (x) => { const k = String(x ?? "").trim(); return i < 0 ? k : D[k] ?? UI[k]?.[i] ?? k; };
  const dec = (x, d = 1) => Number(x).toLocaleString(loc, { maximumFractionDigits: d });
  const rango = (x) => { let s = String(x).replace(/\s*-\s*/, " a "); if (i >= 0) s = s.replace(/ a /g, { en: " to ", de: " bis ", fr: " à " }[lang] || " a "); return lang === "en" ? s.replace(/(\d),(\d)/g, "$1.$2") : s; };
  const mes = (y, m) => i < 0 ? `${MES[m - 1]} de ${y}` : new Date(Date.UTC(y, m - 1, 15)).toLocaleDateString(loc, { month: "long", year: "numeric", timeZone: "UTC" });
  const trim = (x) => { const m = String(x || "").match(/Q([1-4])\s*(20\d\d)/i); return m ? t(`${TRI[m[1] - 1]} trimestre de {0}`, m[2]) : String(x || ""); };
  const dia = (f) => i < 0 ? `${f.getUTCDate()} de ${MES[f.getUTCMonth()]} de ${f.getUTCFullYear()}` : f.toLocaleDateString(loc, { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
  // proyecto con sus textos traducidos, para las tarjetas
  const largo = (x) => { const k = String(x || "").trim(); if (D[k]) return D[k]; const b = k.split(/\n\s*\n/).map((y) => D[y.trim()]).filter(Boolean); return b.length ? b.join("\n\n") : k; };
  const tarjeta = (p) => i < 0 ? p : { ...p, ...Object.fromEntries(["titulo", "resumen", "estado", "tipo", "zona", "precioPrefijo", "dormitorios", "tipologias", ...(/^inmediata/i.test(p.entrega || "") ? ["entrega"] : [])].map((k) => [k, k === "resumen" ? largo(p[k]) : v(p[k])])), superficie: p.superficie ? rango(p.superficie) : p.superficie };
  return { lang, pre: i < 0 ? "" : "/" + lang, t, v, dec, rango, mes, trim, dia, tarjeta };
}

const TIPOS = [["mono", "Monoambiente"], ["d1", "1 dormitorio"], ["d2", "2 dormitorios"], ["d3", "3 dormitorios"]];
const MES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const TRI = ["primer", "segundo", "tercer", "cuarto"];
const n = (v) => (v === "" || v == null || isNaN(Number(v))) ? null : Number(v);
const nombre = (p) => String(p.titulo || "").split(":")[0].trim();
const casa = (p) => /casa/i.test(p.tipo || "");
// Primer párrafo de verdad: se salta los titulares sueltos del resumen
const primero = (t) => { const b = String(t || "").trim().split(/\n\s*\n/).map((x) => x.replace(/\s+/g, " ").trim()).filter(Boolean); return b.find((x) => x.length > 90) || b[0] || ""; };
const ld = (o) => `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, "\\u003c")}</script>`;

// Comentario de las fuentes: en español, el texto de la intranet; en los demás idiomas, el mismo dato resumido
function fuente(p, I) {
  if (I.lang === "es") return p.fuenteDatos || "Estimación EReal PY.";
  const x = String(p.fuenteDatos || ""), a = x.match(/(\d+) (?:pisos|casas) terminad/), b = x.match(/(\d+) (?:alquileres|casas en alquiler)/);
  return a && b ? I.t("Estimación EReal PY con anuncios de InfoCasas (2026) cerca del proyecto: {0} viviendas terminadas en venta y {1} alquileres de larga duración.", a[1], b[1]) : "EReal PY.";
}

function ficha(p, todos, actualizado, lang) {
  const E = comun(lang), B = comun(), I = idioma(lang), { t, v, dec, pre } = I, { esc, money } = E, a = B.analysis(p), listo = /^inmediata/i.test(p.entrega || ""), nom = nombre(p), slug = B.slug(p);
  const P = n(p.precio), url = `${WEB}${pre}/proyectos/${slug}`, may = (x) => x.replace(/^./, (c) => c.toUpperCase());
  const LUG = [v(p.zona), p.ciudad].filter(Boolean).join(", "), dir0 = v(p.direccion);
  const mI = String(p.inicioObra || "").match(/(\d{4})-(\d{2})/), ini = /Q[1-4]\s*20\d\d/i.test(p.inicioObra || "");
  const obra = p.estadoObra === "Sin empezar" ? (mI ? t("Inicio previsto en {0}", I.mes(+mI[1], +mI[2])) : ini ? t("Inicio previsto en el {0}", I.trim(p.inicioObra)) : t("Sin empezar"))
    : p.estadoObra === "En obra" ? t("En construcción") : listo ? t("Terminada") : "";
  const tipos = TIPOS.map(([k, x]) => [t(x), (p.tipos || {})[k]]).filter(([, x]) => x && n(x.precio) && n(x.disp) !== 0);
  const ex = String(p.expensas || "").trim(), total = n(p.unidades), uds = t(casa(p) ? "{0} casas" : "{0} departamentos", total || "").trim();
  const z = String(p.zona || "").split(" / ")[0], lugar = p.ciudad === "Gran Asunción" ? t("en {0}", `${z}, Gran Asunción`) : z ? t("en el barrio {0} de {1}", z, p.ciudad) : t("en {0}", p.ciudad);

  // 1 · Resumen que responde de un vistazo
  const cuando = listo ? t("El edificio está terminado y la entrega es inmediata.") : p.mesesFijos && n(p.mesesEntrega) ? t("La entrega estimada es {0} meses después del pago.", p.mesesEntrega) : p.entrega ? t("La entrega está prevista para el {0}.", I.trim(p.entrega)) : "";
  const intro = [t(p.estado === "Preventa" ? "<b>{0}</b> es un proyecto de {1} en preventa (en pozo) {2}, Paraguay." : "<b>{0}</b> es un proyecto de {1} en venta {2}, Paraguay.", esc(nom), uds, esc(lugar)),
    P ? (a.pm2 ? t("Los precios parten de <b>{0}</b>, unos {1} por m².", money(P), money(a.pm2)) : t("Los precios parten de <b>{0}</b>.", money(P))) : "", esc(cuando)].filter(Boolean).join(" ");

  const datosTabla = [
    ["Ubicación", [dir0, LUG].filter(Boolean).join(" · ")],
    ["Precio desde", P ? money(P) + (a.pm2 ? ` (${money(a.pm2)}/m²)` : "") : ""],
    ["Superficie", p.superficie ? I.rango(p.superficie) + " m²" : ""],
    ["Tipologías", v(p.tipologias)], ["Unidades", total ? (n(p.disponibles) ? t("{0} ({1} disponibles)", total, p.disponibles) : String(total)) : ""],
    [listo ? "Entrega" : "Entrega estimada", listo ? t("Inmediata") : p.mesesFijos ? t("{0} meses después del pago", p.mesesEntrega) : may(I.trim(p.entrega))],
    ["Estado de la obra", obra], ["Permiso municipal", v(p.permisoMunicipal)], ["Fideicomiso", v(p.fideicomiso)],
    ["Alquiler temporal (Airbnb)", p.alquilerTemporal === "Sí" ? t("Permitido") : p.alquilerTemporal === "No" ? t("No permitido") : ""],
    ["Seguridad 24 h", v(p.seguridad24)], ["Expensas estimadas", ex ? t("US$ {0} por m² al mes", I.rango(ex)) : ""],
  ].filter((r) => String(r[1] || "").trim()).map((r) => [t(r[0]), r[1]]);

  // 2 · Forma de pago con la unidad más económica
  let pago = "";
  const en = n(p.entrada), cu = n(p.cuotas), ce = n(p.contraEntrega) || 0;
  if (P && en != null && cu && en + ce < 100) {
    const E1 = P * en / 100, F = P * ce / 100, C = (P - E1 - F) / cu;
    pago = `<h2 class="pd__sub" id="pago">${t("Forma de pago")}</h2><p>${ce ? t("{0} % de entrada, {1} cuotas durante la obra y {2} % a la entrega de llaves.", en, cu, dec(ce)) : t(listo ? "{0} % de entrada y {1} cuotas mensuales." : "{0} % de entrada, {1} cuotas durante la obra, sin pago final a la entrega.", en, cu)} ${t("Con la unidad de {0} sería así:", money(P))}</p>
      <ol class="fPago"><li><small>${t("Entrada ({0} %)", en)}</small><b>${money(Math.round(E1))}</b></li><li><small>${t("{0} cuotas de", cu)}</small><b>${money(Math.round(C))}</b></li>${ce ? `<li><small>${t("A la entrega ({0} %)", dec(ce))}</small><b>${money(Math.round(F))}</b></li>` : ""}</ol>
      <p class="fNota">${t("Cálculo orientativo con cuotas iguales. El calendario exacto lo fija el contrato.")}</p>`;
  }

  // 3 · Rentabilidad estimada, con el método a la vista
  let renta = "";
  if (a.alqHoy || a.plusvalia != null) {
    const k = [
      a.plusvalia != null && ["Plusvalía hasta la entrega", dec(a.plusvalia) + (lang === "en" ? "%" : " %"), a.plusTotal ? t("unos {0} más", money(a.plusTotal)) : ""],
      a.alqEntrega && [listo ? "Alquiler mensual" : "Alquiler mensual a la entrega", money(a.alqEntrega), listo ? t("larga duración") : t("hoy se pide {0}", money(a.alqHoy))],
      a.bruta != null && ["Rentabilidad bruta", t("{0} % anual", dec(a.bruta)), ""],
      a.neta != null && ["Rentabilidad neta", t("{0} % anual", dec(a.neta)), t("tras gastos y un mes vacío")],
    ].filter(Boolean);
    const dif = a.descuento;
    renta = `<h2 class="pd__sub" id="rentabilidad">${t("Rentabilidad estimada")}</h2>
      <div class="fKpi">${k.map(([x, y, s]) => `<div><small>${t(x)}</small><b>${y}</b>${s ? `<em>${s}</em>` : ""}</div>`).join("")}</div>
      ${dif != null && a.pm2 && n(p.precioZonaM2) ? `<p>${t(`El m² cuesta <b>{0}</b>. Las viviendas terminadas recientes y de calidad similar en la zona se anuncian a <b>{1}</b>, así que el precio de salida está un <b>{2} % por ${dif >= 0 ? "debajo" : "encima"}</b>.`, money(a.pm2), money(p.precioZonaM2), dec(Math.abs(dif)))}</p>` : ""}
      <p class="fNota"><b>${t("De dónde salen los datos.")}</b> ${esc(fuente(p, I))} ${t("La renta neta descuenta un mes vacío al año, 8 % de gestión, 0,3 % de impuesto y mantenimiento y 3 % de gastos de compra. Son estimaciones, no una garantía.")}</p>`;
  }

  // 4 · Zona
  const sv = B.servItems(p), cerca = [], ent = entorno(p);
  for (const c of ["Supermercados", "Restaurantes", "Bancos", "Salud", "Educación", "Shopping", "Ocio"]) {
    const x = sv.filter((s) => s.c === c).sort((q, r) => q.d - r.d)[0];
    if (x) cerca.push(`<li><b>${esc(x.n)}</b> <span>${t("{0} · a {1} m", esc(t(c)), Math.max(10, Math.round(x.d / 10) * 10))}</span></li>`);
  }
  const SUF = "En Asunción solo el 12,7 % de las viviendas son departamentos.", dl = String(p.demLectura || "").trim();
  const dem = dl.endsWith(SUF) ? v(dl.slice(0, -SUF.length)) + " " + v(SUF) : v(dl);
  const zona = `<h2 class="pd__sub" id="ubicacion">${t("Ubicación y zona")}</h2>${dir0 ? `<p class="pd__addr">${esc(dir0)} · ${esc(LUG)}, Paraguay</p>` : ""}
    ${dem ? `<p>${esc(dem)}</p>` : ""}
    ${B.hasPos(p) ? `<div class="pd__map"><iframe loading="lazy" title="${t("Mapa de {0}", esc(nom))}" src="https://maps.google.com/maps?q=${p.lat},${p.lng}&z=15&hl=${lang}&output=embed"></iframe></div>` : ""}
    ${cerca.length ? `<h3 class="fH3">${t("Qué hay cerca")}</h3><p>${t("Hay {0} servicios identificados a menos de 1 km. Los más cercanos de cada tipo:", sv.length)}</p><ul class="fCerca">${cerca.join("")}</ul>${ent ? `<p>${t(ent.nota)}</p><h3 class="fH3">${t("Hospitales y centros médicos")}</h3><ul class="fCerca">${ent.medicos.map(([x, m]) => `<li><b>${esc(x)}</b> <span>${m < 1000 ? t("a {0} m", m) : t("a {0} km", dec(m / 1000))}</span></li>`).join("")}</ul><p class="fNota">${t("Distancias en línea recta.")}</p>` : ""}<p class="fNota">${t("Fuente:")} © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors${ent ? `; ${ent.fuente}` : ""}.</p>` : ""}`;

  // 5 · Seguridad
  const seg = [], oe = n(p.obrasEntregadas), oc = n(p.obrasEnConstruccion);
  if (p.permisoMunicipal === "Aprobado") seg.push(t("El permiso municipal de obra está <b>aprobado</b>."));
  // Sin fideicomiso no se añade frase aquí (decisión de Eduardo, 29-dic-2026): el dato ya figura en la tabla de datos
  if (p.fideicomiso && p.fideicomiso !== "No tiene") seg.push(t("Tiene fideicomiso: <b>{0}</b>.", esc(lang === "de" ? v(p.fideicomiso) : v(p.fideicomiso).replace(/^./, (c) => c.toLowerCase()))));
  if (oe) seg.push(oc ? t(oe === 1 ? "La desarrolladora ha entregado <b>1</b> proyecto y tiene {1} en construcción o por empezar." : "La desarrolladora ha entregado <b>{0}</b> proyectos y tiene {1} en construcción o por empezar.", oe, oc) : t("La desarrolladora ha entregado <b>{0}</b> proyectos.", oe));

  // 6 · Preguntas frecuentes, con respuestas que salen de los datos
  const faq = [];
  if (P) faq.push([t(casa(p) ? "¿Cuánto cuesta una casa en {0}?" : "¿Cuánto cuesta un departamento en {0}?", nom), t("Desde {0}.", money(P)) + (tipos.length > 1 ? " " + t("Por tipología: {0}.", tipos.map(([x, y]) => t("{0} desde {1}", x, money(y.precio))).join("; ")) : "")]);
  if (pago) faq.push([t("¿Cómo se paga?"), ce ? t("Con un {0} % de entrada, {1} cuotas durante la obra y un {2} % a la entrega.", en, cu, dec(ce)) : t(listo ? "Con un {0} % de entrada y {1} cuotas mensuales." : "Con un {0} % de entrada, {1} cuotas durante la obra y sin pago final.", en, cu)]);
  if (cuando) faq.push([t("¿Cuándo se entrega {0}?", nom), p.mesesFijos ? cuando : [cuando, obra && !listo && t("Estado de la obra: {0}.", obra.replace(/^./, (c) => lang === "de" ? c : c.toLowerCase())), !listo && t("Es una fecha estimada por la desarrolladora.")].filter(Boolean).join(" ")]);
  if (p.alquilerTemporal) faq.push([t("¿Se puede alquilar por Airbnb?"), t(p.alquilerTemporal === "Sí" ? "Sí, el proyecto permite el alquiler temporal. También se puede alquilar a largo plazo." : "No, el proyecto no permite el alquiler temporal. Sí se puede alquilar a largo plazo.")]);
  for (const [q, r] of [["¿Puedo comprar sin viajar a Paraguay?", "Sí. Compras con tu pasaporte, sin pisar el país: los documentos de la desarrolladora se firman por DocuSign. Solo para la escritura final tienes que venir o dar un poder a un representante. Te acompañamos en cada paso."],
    ["¿Qué gastos hay además del precio?", "Escribanía, impuestos y registro. Te damos la cifra estimada de tu unidad antes de reservar."]]) faq.push([t(q), t(r)]);

  const fotos = (p.fotos || []).length ? p.fotos : ["/linen.jpg"];
  const rel = todos.filter((x) => x.id !== p.id).sort((x, y) => (y.zona === p.zona) * 2 + (y.ciudad === p.ciudad) - (x.zona === p.zona) * 2 - (x.ciudad === p.ciudad)).slice(0, 3);
  const pres = p.presentacion ? `/presentacion?p=${encodeURIComponent(p.id)}` : "";
  const msg = t("Hola, me interesa {0} y me gustaría recibir más información.", nom + (p.ref ? ` (Ref. ${p.ref})` : ""));
  const f0 = actualizado ? new Date(actualizado) : null, fecha = f0 && !isNaN(f0) ? f0 : null;
  const am = B.amenities(p).map((x) => ({ ...x, t: v(x.t) })), verPres = t("Ver presentación y recorrido 3D");

  const main = `<main class="paper"><section class="pd fi" id="ficha"><div class="container">
    <nav class="crumbs" aria-label="${t("Ruta")}"><a href="${pre}/">${t("Inicio")}</a><span>›</span><a href="${pre}/comprar">${t("Inversiones inmobiliarias")}</a><span>›</span><a href="${pre}/comprar?ciudad=${encodeURIComponent(p.ciudad || "")}">${esc(p.ciudad || "")}</a><span>›</span><em>${esc(nom)}</em></nav>
    <div class="pd__head"><div><h1 class="pd__title">${esc(v(p.titulo))}</h1><p class="fLugar">${esc(LUG)}, Paraguay</p></div>
      <div class="pd__price"><small>${esc([v(p.estado), P ? v(p.precioPrefijo) : ""].filter(Boolean).join(" · "))}</small><b>${P ? money(P) : t("Consultar precio")}</b><span>${p.ref ? "Ref. " + esc(p.ref) : ""}</span></div></div>
    <div class="pd__grid"><div class="pd__main">
      <div class="gal" id="gal"><div class="gal__stage" id="gal-stage">${fotos.map((f, i) => `<img src="${esc(f)}" alt="${esc(t("{0}, {1}: foto {2}", nom, LUG, i + 1))}"${i ? ' loading="lazy"' : ' class="on" fetchpriority="high"'}>`).join("")}</div>
        ${fotos.length > 1 ? `<button class="gal__nav gal__nav--l" id="gal-prev" aria-label="${t("Foto anterior")}"><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg></button><button class="gal__nav gal__nav--r" id="gal-next" aria-label="${t("Foto siguiente")}"><svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg></button><span class="gal__count" id="gal-count">1 / ${fotos.length}</span>` : ""}</div>
      ${fotos.length > 1 ? `<div class="gal__thumbs" id="gal-thumbs">${fotos.map((f, i) => `<button class="${i ? "" : "on"}" aria-label="${t("Foto {0}", i + 1)}"><img src="${esc(f)}" alt="" loading="lazy"></button>`).join("")}</div>` : ""}
      <div class="pd__body pd__text">
        ${pres ? `<p class="fBtns" style="margin:0 0 22px!important"><a class="fBtn" id="f-pres" href="${pres}">${verPres}</a></p>` : ""}
        <p class="fIntro">${intro}</p>${p.resumen ? `<p>${esc(v(primero(p.resumen)))}</p>` : ""}
        <h2 class="pd__sub" id="datos">${t("Datos del proyecto")}</h2><table class="fTab fTab--d"><tbody>${datosTabla.map(([k, x]) => `<tr><th scope="row">${k}</th><td>${esc(x)}</td></tr>`).join("")}</tbody></table>
        ${tipos.length ? `<h2 class="pd__sub" id="precios">${t("Precios por tipología")}</h2><div class="fScroll"><table class="fTab"><thead><tr><th>${t("Tipología")}</th><th>${t("m² desde")}</th><th>${t("Precio desde")}</th><th>${t("Disponibles")}</th></tr></thead><tbody>${tipos.map(([k, x]) => `<tr><td><b>${k}</b></td><td>${x.m2 ? dec(x.m2, 2) + " m²" : "—"}</td><td class="fNo">${money(x.precio)}</td><td>${n(x.disp) ?? "—"}</td></tr>`).join("")}</tbody></table></div>` : ""}
        ${pago}${renta}
        ${am.length ? `<h2 class="pd__sub" id="amenities">${t("Amenities")}</h2><ul class="amen">${am.map((x) => `<li><span class="amen__ic" aria-hidden="true">${x.ic}</span><span>${esc(x.t)}</span></li>`).join("")}</ul>` : ""}
        ${zona}
        ${seg.length ? `<h2 class="pd__sub" id="seguridad">${t("Seguridad de la inversión")}</h2><ul class="fSeg">${seg.map((s) => `<li>${s}</li>`).join("")}</ul>` : ""}
        <h2 class="pd__sub" id="preguntas">${t("Preguntas frecuentes sobre {0}", esc(nom))}</h2><div class="fFaq">${faq.map(([q, r], i) => `<details${i ? "" : " open"}><summary>${esc(q)}</summary><p>${esc(r)}</p></details>`).join("")}</div>
        <p class="fFirma">${t("Ficha preparada por {0}, fundador de EReal PY.", `<a href="${pre}/sobre-ereal-py">Eduardo Castilla</a>`)}${fecha ? " " + t("Datos actualizados: {0}.", `<time datetime="${fecha.toISOString().slice(0, 10)}">${I.dia(fecha)}</time>`) : ""} ${t("Precios y disponibilidad pueden cambiar sin aviso.")}</p>
      </div></div>
      <aside class="pd__side"><div class="pd__box"><h3>${t("¿Te interesa {0}?", esc(nom))}</h3><p class="fBox">${t("Te enviamos precios y unidades disponibles, y te decimos si encaja contigo.")}</p>
        <a class="fBtn fBtn--full" href="${esc(E.wa(msg))}" target="_blank" rel="noopener">${t("Preguntar por WhatsApp")}</a><a class="fBtn fBtn--full fBtn--2" href="${pre}/agendar">${t("Agendar llamada gratuita")}</a>
        ${p.brochure ? `<a class="pd__brochure" href="${esc(p.brochure)}" target="_blank" rel="noopener"><svg viewBox="0 0 24 24"><path d="M12 3v12m0 0l-4-4m4 4l4-4M4 17v3h16v-3"/></svg><span><b>${t("Descargar brochure")}</b><small>${t("PDF con planos y precios")}</small></span></a>` : ""}</div>
        <div class="pd__agent"><img src="/eduardo-hero.jpg" alt="Eduardo Castilla"><div><b>Eduardo Castilla</b><span>${t("Fundador · EReal PY")}</span><a href="https://wa.me/${E.WA}" target="_blank" rel="noopener">+595 972 900 835</a></div></div></aside>
    </div></div></section>
    ${rel.length ? `<section class="related"><div class="container"><h2 class="title center">${t("Otros proyectos que te pueden interesar")}</h2><div class="lgrid">${rel.map((x) => E.listCard(I.tarjeta(x))).join("")}</div></div></section>` : ""}</main>
${pres ? `<div class="fFijo" id="f-fijo"><div><p><b>${esc(nom)}</b><span>${P ? t("desde {0}", money(P)) : esc(LUG)}</span></p><a class="fBtn" href="${pres}">${verPres}</a></div></div>` : ""}`;

  const zc = z || p.ciudad, titulo = t(`{0}: ${casa(p) ? "casas" : "departamentos"} en {1}${P ? " desde {2}" : ""} | EReal PY`, nom, zc, money(P));
  const desc = `${nom}, ${LUG}: ${[P ? t("desde {0}", money(P)) : "", en != null && cu ? t("{0} % de entrada y {1} cuotas", en, cu) : "", p.mesesFijos || !p.entrega ? "" : t("entrega {0}", listo ? t("Inmediata").toLowerCase() : String(p.entrega))].filter(Boolean).join(", ")}. ${t("Precios, rentabilidad estimada y ubicación.")}`;
  const img = new URL(fotos[0], WEB).href, dir = { "@type": "PostalAddress", ...(p.direccion ? { streetAddress: p.direccion } : {}), addressLocality: p.ciudad === "Gran Asunción" ? p.zona : p.ciudad, addressCountry: "PY" };
  const org = { "@type": "RealEstateAgent", "@id": WEB + "/#empresa", name: "EReal PY", url: WEB + "/" };
  const cabeza = [
    ld({ "@context": "https://schema.org", "@type": "RealEstateListing", name: v(p.titulo), url, image: fotos.slice(0, 5).map((f) => new URL(f, WEB).href), description: desc, inLanguage: lang, ...(fecha ? { dateModified: fecha.toISOString() } : {}), provider: org,
      about: { "@type": casa(p) ? "House" : "ApartmentComplex", name: nom, address: dir, ...(E.hasPos(p) ? { geo: { "@type": "GeoCoordinates", latitude: Number(p.lat), longitude: Number(p.lng) } } : {}), ...(am.length ? { amenityFeature: am.map((x) => ({ "@type": "LocationFeatureSpecification", name: x.t, value: true })) } : {}) },
      ...(P ? { offers: { "@type": "AggregateOffer", priceCurrency: "USD", lowPrice: P, ...(n(p.disponibles) ? { offerCount: Number(p.disponibles) } : {}), seller: org } } : {}) }),
    ld({ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: faq.map(([q, r]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: r } })) }),
    ld({ "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [[t("Inicio"), "/"], [t("Inversiones inmobiliarias"), "/comprar"], [nom, "/proyectos/" + slug]].map(([x, u], i) => ({ "@type": "ListItem", position: i + 1, name: x, item: WEB + pre + u })) }),
  ].join("\n");
  let h = leer((pre ? lang + "/" : "") + "propiedad.html");
  const alt = ["es", ...LANGS].map((l) => `<link rel="alternate" hreflang="${l}" href="${WEB}${l === "es" ? "" : "/" + l}/proyectos/${slug}">`).join("\n") + `\n<link rel="alternate" hreflang="x-default" href="${WEB}/proyectos/${slug}">`;
  h = h.replace(/<main[\s\S]*<\/main>/, () => main).replace(/<div class="lightbox"[\s\S]*?\n<\/div>/, "")
    .replace(/\n<link rel="alternate" hreflang[^>]*>/g, "").replace(/\n<meta name="robots"[^>]*>/, "").replace(/href="((?:\/[a-z]{2})?)\/propiedad"/g, `href="$1/proyectos/${slug}"`)
    .replace(/(src|href)="(?!\/|https?:|#|mailto:)([^"]+)"/g, '$1="/$2"')
    .replace(/<body class="/, `<body class="${pres ? "fCon " : ""}`)
    .replace(/<title>[\s\S]*?<\/title>/, () => `<title>${esc(titulo)}</title>`).replace(/<meta name="description"[^>]*>/, () => `<meta name="description" content="${esc(desc)}">`)
    .replace(/\n<meta property="og:[^>]*>/g, "")
    .replace(/<script src="(?:\/[a-z]{2})?\/inner\.js[^>]*><\/script>/, '<script src="/ficha.js?v=1"></script>')
    .replace("</head>", () => `<meta property="og:type" content="website"><meta property="og:title" content="${esc(titulo)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:image" content="${esc(img)}"><meta property="og:url" content="${url}">
<link rel="canonical" href="${url}">
${alt}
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
    const lg = LANGS.includes(L[1]) ? L[1] : "es", I = idioma(lg), F = comun(lg), t = leer((L[1] ? L[1] + "/" : "") + "comprar.html");
    const lista = `<script type="application/ld+json">${JSON.stringify({ "@context": "https://schema.org", "@type": "ItemList", name: I.t("Proyectos inmobiliarios en Paraguay"), numberOfItems: todos.length, itemListElement: todos.map((x, i) => ({ "@type": "ListItem", position: i + 1, name: I.v(x.titulo), url: `${WEB}${I.pre}/proyectos/${E.slug(x)}` })) }).replace(/</g, "\\u003c")}</script>\n</head>`;
    return html(!todos.length ? t : t.replace("</head>", () => lista).replace(/(<div class="lgrid" id="l-grid">)[\s\S]*?(<\/div>)/, (_, x, y) => x + todos.map((x) => F.listCard(I.tarjeta(x))).join("") + y));
  }
  if (ruta === "/presentacion") {
    const p = todos.find((x) => x.id === u.searchParams.get("p")), t = leer("presentacion.html");
    if (!p) return html(t);
    return html(t.replace(/<title>[\s\S]*?<\/title>/, () => `<title>${E.esc(nombre(p))}: presentación y recorrido 3D | EReal PY</title>\n<link rel="canonical" href="${WEB}/proyectos/${E.slug(p)}">`)
      .replace("</body>", () => `<noscript><p>${E.esc(p.titulo)}. <a href="/proyectos/${E.slug(p)}">Ver la ficha con precios y datos</a></p></noscript>\n</body>`));
  }
  const lg = (ruta.match(/^\/([a-z]{2})\//) || [])[1] || "es", pr = lg === "es" ? "" : "/" + lg;
  const s = decodeURIComponent(ruta.split("/").pop()), p = todos.find((x) => E.slug(x) === s) || todos.find((x) => x.id === s);
  if (!c) return html("Vuelve a intentarlo en unos minutos.", 503, { "retry-after": "120" });
  if (!p) return new Response(null, { status: 302, headers: { location: pr + "/comprar" } });
  if (E.slug(p) !== s) return new Response(null, { status: 301, headers: { location: pr + "/proyectos/" + E.slug(p) } });
  return html(ficha(p, todos, c.updatedAt, lg));
}
