import { upload } from "./blob-upload.js";

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

let token = localStorage.getItem("ereal_token") || "";
let data = { site: {}, properties: [] };
let current = null;      // id de la propiedad abierta
let dirty = false;
let storageOk = true;

/* ---------- utilidades ---------- */
const toast = (msg, kind = "", ms = 3200) => {
  const t = $("#toast"); t.textContent = msg; t.className = "toast " + kind; t.hidden = false;
  clearTimeout(toast._t); toast._t = setTimeout(() => (t.hidden = true), ms);
};
const setDirty = (v = true) => {
  dirty = v;
  const b = $("#save");
  b.disabled = !v; b.classList.toggle("dirty", v);
  b.textContent = v ? "Guardar cambios ●" : "Guardado ✓";
};
window.addEventListener("beforeunload", (e) => { if (dirty) { e.preventDefault(); e.returnValue = ""; } });

const slug = (s) => String(s || "propiedad").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase()
  .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || "propiedad";
const uniqueId = (base) => { let id = slug(base), n = 2; while (data.properties.some((p) => p.id === id)) id = slug(base) + "-" + n++; return id; };
const nextRef = () => {
  const n = data.properties.map((p) => parseInt(String(p.ref || "").replace(/\D/g, ""), 10)).filter((x) => !isNaN(x));
  return "ER-" + String((n.length ? Math.max(...n) : 0) + 1).padStart(3, "0");
};

/* ---------- acceso ---------- */
async function login(pw) {
  const r = await fetch("/api/login", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ password: pw }) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || "No se pudo entrar");
  token = j.token; storageOk = j.storage;
  localStorage.setItem("ereal_token", token);
}
$("#login-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  $("#login-err").textContent = "";
  const b = $("#login-form button"); b.disabled = true; b.textContent = "Entrando…";
  try { await login($("#pw").value); await start(); }
  catch (err) { $("#login-err").textContent = err.message; }
  b.disabled = false; b.textContent = "Entrar";
});
$("#logout").addEventListener("click", () => {
  if (dirty && !confirm("Tienes cambios sin guardar. ¿Salir igualmente?")) return;
  localStorage.removeItem("ereal_token"); dirty = false; location.reload();
});

/* ---------- carga y guardado ---------- */
async function loadData() {
  let r = await fetch("/api/content?fresh=" + Date.now(), { cache: "no-store" }).catch(() => null);
  if (r && r.ok) { const j = await r.json(); if (j && Array.isArray(j.properties)) return j; }
  return fetch("/content.json", { cache: "no-store" }).then((x) => x.json());
}
async function save() {
  const b = $("#save"); b.disabled = true; b.textContent = "Guardando…";
  try {
    const r = await fetch("/api/save", { method: "POST", headers: { "content-type": "application/json", authorization: "Bearer " + token, "x-intranet": "2" }, body: JSON.stringify(data) });
    const j = await r.json().catch(() => ({}));
    if (r.status === 401) { toast("Tu sesión ha caducado. Vuelve a entrar (no perderás nada si no recargas).", "bad", 6000); showLogin(); throw new Error(); }
    if (!r.ok) throw new Error(j.error || "Error al guardar");
    if (j.updatedAt) data.updatedAt = j.updatedAt;
    setDirty(false);
    if (j.unido) { const id = current; await start(); if (id && data.properties.some((p) => p.id === id)) open(id); }
    toast(j.unido ? "Guardado, junto con los cambios que se habían hecho desde otra pestaña." : "Guardado. Los cambios ya están en la web.", "ok");
  } catch (err) {
    if (err.message) toast(err.message, "bad", 6000);
    b.disabled = false; b.textContent = "Guardar cambios ●";
  }
}
$("#save").addEventListener("click", save);
document.addEventListener("keydown", (e) => { if ((e.ctrlKey || e.metaKey) && e.key === "s") { e.preventDefault(); if (dirty) save(); } });

/* ---------- subida de archivos ---------- */
async function compress(file) {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type) || file.size < 500 * 1024) return file;
  const img = await createImageBitmap(file).catch(() => null);
  if (!img) return file;
  const max = 2200, k = Math.min(1, max / Math.max(img.width, img.height));
  const c = document.createElement("canvas"); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
  c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
  const blob = await new Promise((r) => c.toBlob(r, "image/jpeg", 0.85));
  return blob && blob.size < file.size ? new File([blob], file.name.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" }) : file;
}
async function sendFile(file, folder, onProgress) {
  if (!storageOk) throw new Error("Falta conectar el almacenamiento de archivos (Vercel Blob).");
  const f = folder === "fotos" ? await compress(file) : file;
  if (!f.type && /\.html?$/i.test(f.name)) return sendFile(new File([f], f.name, { type: "text/html" }), folder, onProgress);
  const name = folder + "/" + slug(f.name.replace(/\.\w+$/, "")) + (f.name.match(/\.\w+$/) || [".bin"])[0].toLowerCase();
  const res = await upload(name, f, {
    access: "public", handleUploadUrl: "/api/upload", clientPayload: token,
    multipart: f.size > 8 * 1024 * 1024,
    onUploadProgress: (p) => onProgress && onProgress(Math.round(p.percentage)),
  });
  return res.url;
}

/* ---------- lista de propiedades ---------- */
function renderList() {
  $("#plist").innerHTML = data.properties.map((p, i) => `
    <div class="pitem ${p.id === current ? "on" : ""} ${p.publicada === false ? "off" : ""}" data-id="${esc(p.id)}">
      <img src="${esc((p.fotos && p.fotos[0]) || "linen.jpg")}" alt="">
      <div class="pitem__t"><b>${esc(p.titulo || "(sin título)")}</b><small>${p.publicada === false ? "🙈 Oculta" : "👁 Publicada"} · ${esc(p.estado || "")}${p.destacada ? " · ★" : ""}</small></div>
      <div class="pitem__ord"><button data-mv="-1" title="Subir">▲</button><button data-mv="1" title="Bajar">▼</button></div>
    </div>`).join("") || `<p class="hint">Aún no hay propiedades.</p>`;
  $$(".pitem").forEach((el) => el.addEventListener("click", (e) => {
    const mv = e.target.closest("[data-mv]");
    const i = data.properties.findIndex((p) => p.id === el.dataset.id);
    if (mv) {
      const j = i + Number(mv.dataset.mv);
      if (j < 0 || j >= data.properties.length) return;
      [data.properties[i], data.properties[j]] = [data.properties[j], data.properties[i]];
      setDirty(); renderList(); return;
    }
    open(el.dataset.id);
  }));
}

$("#add").addEventListener("click", () => {
  const p = {
    id: uniqueId("nueva-propiedad-" + Date.now().toString(36).slice(-4)), ref: nextRef(), titulo: "", estado: "Preventa", tipo: "Departamento",
    zona: "", ciudad: "Asunción", precio: null, precioPrefijo: "desde", entrega: "", unidades: "", superficie: "", dormitorios: "", banos: "",
    tipologias: "", resumen: "", descripcion: "", caracteristicas: [], fotos: [], brochure: "", brochureNombre: "", video: "", direccion: "",
    lat: "", lng: "", segmento: "", precioM2: "", avance: "", entrada: "", cuotas: "", contraEntrega: "", alquiler: "", rentabilidad: "", revalorizacion: "", expensas: "1,4 a 1,8", disponibles: "", alquilerTemporal: "", seguridad24: "", demLectura: "", demHabitantes: "", demPersonas: "", fideicomiso: "", precioZonaM2: "", revalAnual: "", mesesEntrega: "", permisoMunicipal: "", obrasEntregadas: "", obrasEnConstruccion: "", fuenteDatos: "", estadoObra: "", inicioObra: "",
    destacada: false, obraNueva: true, publicada: false, presentacion: "", presentacionNombre: "", presentacionRequiere: [], presentacionArchivos: [],
  };
  data.properties.unshift(p); setDirty(); open(p.id); renderList();
  toast("Proyecto creado como oculto. Sube la presentación y el brochure, y marca «Publicado» cuando esté listo.", "", 6000);
});

/* ---------- editor de propiedad ---------- */
const CARD = [
  ["titulo", "Título del proyecto", "text", "s4", "Ej.: Skyline · departamentos frente al río Paraná"],
  ["estado", "Estado", "select:Preventa,En venta,Nuevo,Reservado,Vendido", ""],
  ["tipo", "Tipo", "select:Departamento,Monoambiente,Dúplex,Casa,Terreno,Oficina,Local comercial,Edificio", ""],
  ["precio", "Precio desde, en dólares US$ (solo números)", "number", "", "Vacío = «Consultar precio»"],
  ["precioPrefijo", "Delante del precio", "select:desde,,a partir de", ""],
  ["entrega", "Entrega (se guarda como trimestre: abril 2030 → Q2 2030)", "text", "", "Ej.: Q4 2027 o abril 2030"],
  ["unidades", "Unidades totales", "text", "", "Ej.: 48"],
  ["superficie", "Superficie (m²)", "text", "", "Ej.: 45 – 120"],
  ["dormitorios", "Dormitorios", "text", "", "Ej.: 1 a 3"],
  ["resumen", "Resumen corto (sale en la tarjeta del listado)", "textarea", "s4", "1 o 2 frases"],
];
const LOC = [
  ["ciudad", "1º Ciudad", "text", "", "Ej.: Asunción"],
  ["zona", "2º Barrio / zona", "text", "", "Ej.: Villa Morra"],
  ["direccion", "Dirección (opcional)", "text", "s2", "Calle y número"],
];
// Datos que usa la página Comparar (los vacíos salen como «Sin dato»)
const CMP = [
  ["segmento", "Segmento de calidad", "select:|(sin definir),AA|AA · Calidades premium +,A|A · Calidad premium,BBB|BBB · Calidad media / alta,BB|BB · Calidad media,B|B · Calidad media baja", ""],
  ["precioM2", "Precio por m² del proyecto (US$)", "number", "", "Vacío = se calcula con precio ÷ m²"],
  ["precioZonaM2", "m² de pisos terminados recientes en la zona (US$)", "number", "", "Ej.: 1800 · clave para plusvalía"],
  ["revalAnual", "Subida anual estimada de la zona (%)", "number", "", "Ej.: 4,5 (IPC objetivo BCP 3,5 % + crecimiento real)"],
  ["primaObraNueva", "Prima de obra nueva (%) · vacío = 10 %", "number", "", "Por mejores calidades y amenities frente a los terminados recientes de la zona"],
  ["mesesEntrega", "Meses hasta la entrega (bajan 1 cada día 1 de mes)", "number", "", "Vacío = se calcula con «Entrega»"],
  ["alquiler", "Alquiler larga duración estimado (US$/mes)", "number", "", "Ej.: 450"],
  ["rentabilidad", "Rentabilidad bruta (% anual)", "number", "", "Vacío = se calcula con el alquiler"],
  ["revalorizacion", "Plusvalía a la entrega (%) · opcional", "number", "", "Vacío = se calcula sola"],
  ["expensas", "Expensas estimadas (US$ por m² al mes)", "text", "", "Ej.: 1,4 a 1,8"],
  ["entrada", "Entrada para reservar (% del precio)", "number", "", "Ej.: 20"],
  ["cuotas", "Cuotas durante la obra (nº de meses)", "number", "", "Ej.: 36"],
  ["contraEntrega", "Pago a la entrega (% del precio) · vacío = sin pago final", "number", "", "Vacío = se termina de pagar con la última cuota"],
  ["estadoObra", "Estado de la obra", "select:,En obra,Sin empezar,Terminada", ""],
  ["inicioObra", "Inicio de obra (trimestre o mes)", "text", "", "Ej.: Q1 2027 o 2027-04"],
  ["disponibles", "Unidades disponibles", "number", "", "Ej.: 12"],
  ["fideicomiso", "Fideicomiso (garantía: el terreno y la obra protegen a los compradores · administración: el dinero se usa solo para la obra)", "select:,De garantía,De administración,Ambos (garantía y administración),No tiene", ""],
  ["permisoMunicipal", "Permiso municipal de obra", "select:,Aprobado,En trámite,No consta", ""],
  ["obrasEntregadas", "Proyectos ya entregados por la desarrolladora", "number", "", "Ej.: 4"],
  ["obrasEnConstruccion", "Proyectos de la desarrolladora en construcción (incluye pre pozo y por empezar)", "number", "", "Ej.: 2"],
  ["alquilerTemporal", "¿Permite alquiler temporal (Airbnb)?", "select:,Sí,No,Consultar", ""],
  ["seguridad24", "Seguridad 24/7 presencial", "select:,Sí,No,Consultar", ""],
  ["demLectura", "Demanda · lectura de la zona (sale en Comparar)", "text", "s2", "Ej.: Zona en crecimiento, poca oferta de departamentos"],
  ["demHabitantes", "Demanda · habitantes del distrito (Censo 2022)", "number", "", "Ej.: 259705"],
  ["demPersonas", "Demanda · personas por vivienda", "number", "", "Ej.: 3,8"],
  ["fuenteDatos", "Fuente de los datos de mercado", "text", "s2", "Ej.: InfoCasas y Capadei, dic. 2026"],
  ["tipologias", "Tipologías", "text", "s2", "Ej.: Monoambientes, 1 y 2 dormitorios"],
  ["caracteristicas", "Amenities (uno por línea)", "textarea", "s2", "Piscina\nGimnasio\nCowork"],
];
const SIMPLE = [
  ["descripcion", "Descripción", "textarea-big", "s4", "Deja una línea en blanco entre párrafos. Escribe **así** para poner negrita."],
  ["banos", "Baños", "text", "", ""],
  ["video", "Vídeo de YouTube (enlace)", "text", "s2", "https://youtu.be/…"],
];

function fieldHTML(p, [k, label, type, span, ph]) {
  let v = p[k];
  if (k === "caracteristicas") v = (Array.isArray(v) ? v : String(v || "").split(/,|\n/)).map((s) => s.trim()).filter(Boolean).join("\n");
  v = v ?? "";
  let input, help = "";
  if (type.startsWith("select:")) {
    const opts = type.slice(7).split(",");
    if (v && !opts.some((o) => o.split("|")[0] === v)) opts.push(v);
    input = `<select data-f="${k}">${opts.map((o) => { const [val, lab] = o.split("|"); return `<option value="${esc(val)}" ${val === v ? "selected" : ""}>${esc(lab || val || "(nada)")}</option>`; }).join("")}</select>`;
  } else if (type.startsWith("textarea")) {
    input = `<textarea data-f="${k}" rows="${type === "textarea-big" ? 10 : 3}" placeholder="${type === "textarea-big" ? "" : esc(ph || "")}">${esc(v)}</textarea>`;
    if (type === "textarea-big") help = ph;
  } else {
    const list = k === "ciudad" ? ' list="dl-ciudades"' : k === "zona" ? ' list="dl-zonas"' : "";
    input = `<input data-f="${k}" type="${type}" value="${esc(v)}" placeholder="${["precio", "precioM2", "precioZonaM2", "mesesEntrega", "rentabilidad", "revalorizacion", "contraEntrega"].includes(k) ? "" : esc(ph || "")}" ${type === "number" ? 'min="0" step="any"' : ""}${list} autocomplete="off">`;
    if (["precio", "precioM2", "precioZonaM2", "mesesEntrega", "rentabilidad", "revalorizacion", "contraEntrega"].includes(k)) help = ph;
  }
  return `<label class="f ${span}">${esc(label)}${input}${help ? `<small>${esc(help)}</small>` : ""}</label>`;
}

// Archivos a los que la presentación hace referencia por nombre (vídeos, imágenes…)
function requiredFiles(html) {
  const out = new Set();
  const ext = "(?:mp4|webm|mov|m4v|ogg|mp3|jpe?g|png|webp|gif|svg|avif|pdf|woff2?|ttf|otf|json)";
  const re = new RegExp("[\"'(=]\\s*(?:\\./)?([^\"'()\\s<>=]+\\." + ext + ")(?=[\"')\\s?#])", "gi");
  let m;
  while ((m = re.exec(html))) {
    const n = m[1];
    if (/^(https?:|data:|blob:|\/\/|#)/i.test(n) || n.length > 140) continue;
    out.add(n.replace(/^\.\//, ""));
  }
  return [...out];
}
// Portada automática: la imagen más grande incrustada en la presentación
function biggestEmbeddedImage(html) {
  const re = /data:image\/(jpeg|jpg|png|webp);base64,([A-Za-z0-9+/=\s]{20000,})/g;
  let best = null, m;
  while ((m = re.exec(html))) if (!best || m[2].length > best[2].length) best = m;
  if (!best) return null;
  const bin = atob(best[2].replace(/\s+/g, "")), arr = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
  const type = "image/" + (best[1] === "jpg" ? "jpeg" : best[1]);
  return new File([arr], "portada." + (best[1] === "png" ? "png" : best[1] === "webp" ? "webp" : "jpg"), { type });
}

function open(id) {
  current = id;
  const p = data.properties.find((x) => x.id === id);
  if (!p) { $("#editor").innerHTML = `<div class="empty">Elige un proyecto de la lista o crea uno nuevo.</div>`; return; }
  p.presentacionArchivos = p.presentacionArchivos || [];
  p.fotos = p.fotos || [];
  const ed = $("#editor");
  const link = p.presentacion ? `/presentacion?p=${encodeURIComponent(p.id)}` : `/propiedad?p=${encodeURIComponent(p.id)}`;
  ed.innerHTML = `
    <div class="ed__head"><h2>${esc(p.titulo || "Nuevo proyecto")}</h2>
      <div class="ed__acts">
        <a class="ghost" href="${link}" target="_blank" rel="noopener">Ver en la web ↗</a>
        <button class="ghost" id="dup">Duplicar</button>
        <button class="ghost danger" id="del">Eliminar</button>
      </div></div>
    <div class="card"><h3>Visibilidad</h3><div class="checks">
      <label class="chk"><input type="checkbox" data-b="publicada" ${p.publicada !== false ? "checked" : ""}> Publicado en la web</label>
      <label class="chk"><input type="checkbox" data-b="destacada" ${p.destacada ? "checked" : ""}> Destacado en la portada (carrusel)</label>
      <label class="chk"><input type="checkbox" data-b="sinLogo" ${p.sinLogo ? "checked" : ""}> La foto de la tarjeta ya lleva el logo (no poner el logo de EReal PY encima)</label>
      <label class="chk"><input type="checkbox" data-b="mesesFijos" ${p.mesesFijos ? "checked" : ""}> Meses hasta la entrega fijos (se cuentan desde el pago y no bajan cada mes)</label>
      <label class="chk"><input type="checkbox" data-b="obraNueva" ${p.obraNueva ? "checked" : ""}> Obra nueva / en pozo (sección de portada)</label>
    </div></div>

    <div class="card"><h3>1 · Presentación del proyecto (archivo .html)</h3>
      <p class="hint">Es lo que se abre al hacer clic en el proyecto. Sube el archivo <b>index.html</b> de la presentación.</p>
      <div class="filebox" id="pres"></div>
      <div class="prog" id="pres-prog"></div>
      <div id="pres-req"></div>
      <input type="file" id="pres-in" accept=".html,.htm,text/html" hidden>
      <input type="file" id="asset-in" multiple hidden>
    </div>

    <div class="card"><h3>2 · Brochure descargable (PDF)</h3>
      <p class="hint">Aparece como botón «Descargar brochure» sobre la presentación.</p>
      <div class="filebox" id="brochure"></div>
      <label class="f" style="margin-top:12px">Nombre del archivo al descargar<input data-f="brochureNombre" value="${esc(p.brochureNombre || "")}" placeholder="Ej.: Brochure Skyline Encarnación"></label>
      <div class="prog" id="br-prog"></div>
      <input type="file" id="br-in" accept="application/pdf" hidden>
    </div>

    <div class="card"><h3>3 · Tarjeta del listado</h3>
      <p class="hint">Así aparece el proyecto en la página Inversiones inmobiliarias y en la portada.</p>
      <div class="cover" id="cover"></div><div class="prog" id="cv-prog"></div>
      <input type="file" id="cv-in" accept="image/*" hidden>
      <div class="grid" style="margin-top:16px">${CARD.map((f) => fieldHTML(p, f)).join("")}</div>
    </div>

    <div class="card"><h3>4 · Ubicación</h3>
      <p class="hint">Escribe primero la <b>ciudad</b> y después la <b>zona</b>. El buscador de la web las ordena así: la ciudad en negrita y debajo sus zonas, en orden alfabético.</p>
      <div class="grid">${LOC.map((f) => fieldHTML(p, f)).join("")}</div>
      <datalist id="dl-ciudades"></datalist><datalist id="dl-zonas"></datalist>
      <div class="amap__bar"><input id="amap-q" placeholder="Busca una dirección o pega un enlace de Google Maps"><button class="ghost" id="amap-go">Buscar</button></div>
      <div class="amap" id="amap"></div>
      <div class="amap__pos" id="amap-pos"></div>
      <div class="svc"><b>Servicios a 1 km</b> <span id="svc-st"></span> <button class="ghost" id="svc-go">Buscar servicios cerca</button>
        <small>Se buscan solos al marcar la ubicación (OpenStreetMap). Salen en la presentación («Qué hay cerca») y en la página Comparar.</small></div>
    </div>

    <div class="card"><h3>5 · Datos para comparar</h3>
      <p class="cmpinfo">Estos datos alimentan la página <b>Comparar</b>, sus gráficos y el informe PDF. Con el <b>m² de la zona</b>, la <b>subida anual</b> y el <b>alquiler</b>, la web calcula sola el valor a la entrega, la plusvalía, la rentabilidad neta y la ganancia estimada en dólares. Los vacíos salen como «Sin dato».</p>
      <div class="grid">${CMP.map((f) => fieldHTML(p, f)).join("")}</div>
      <h4 class="tph">Por tipología <small>Sale en Comparar al elegir «Monoambiente», «1 dormitorio»… Precio = el más económico disponible de esa tipología. Si el m² de la zona o el alquiler están vacíos, se usan los generales de arriba.</small></h4>
      ${tiposHTML(p)}
    </div>

    <details class="card more" ${p.presentacion ? "" : "open"}><summary><h3>Ficha sencilla (solo si este proyecto no tiene presentación)</h3></summary>
      <p class="hint">Si no subes presentación, al hacer clic se abre una ficha con estas fotos y textos.</p>
      <div class="photos" id="photos"></div><div class="prog" id="ph-prog"></div>
      <input type="file" id="ph-in" accept="image/*" multiple hidden>
      <div class="grid" style="margin-top:16px">${SIMPLE.map((f) => fieldHTML(p, f)).join("")}</div>
    </details>
  `;
  const ent = $('[data-f="entrega"]', ed); if (ent) ent.addEventListener("change", () => { ent.value = toQuarter(ent.value); });
  $$("[data-tp]", ed).forEach((el) => el.addEventListener("input", () => {
    const [k, c] = el.dataset.tp.split("."); p.tipos = p.tipos || {}; p.tipos[k] = p.tipos[k] || {};
    p.tipos[k][c] = el.value === "" ? "" : Number(el.value); setDirty();
  }));
  $$("[data-f]", ed).forEach((el) => el.addEventListener("input", () => {
    const k = el.dataset.f; let v = el.value;
    if (k === "precio") v = v === "" ? null : Number(v);
    else if (el.type === "number") v = v === "" ? "" : Number(v);
    if (k === "caracteristicas") v = v.split("\n").map((s) => s.trim()).filter(Boolean);
    if (k === "entrega") v = toQuarter(v);
    p[k] = v; setDirty();
    if (k === "mesesEntrega") p.mesesEntregaDesde = v === "" ? "" : new Date().toISOString().slice(0, 7) + "-01"; // baja 1 cada día 1 de mes
    if (k === "ciudad") fillDatalists(p);
    if (k === "titulo") {
      if (v && p.id.startsWith("nueva-propiedad")) { p.id = uniqueId(v); current = p.id; }
      $(".ed__head h2", ed).textContent = v || "Nuevo proyecto"; renderList();
    }
  }));
  $$("[data-b]", ed).forEach((el) => el.addEventListener("change", () => { p[el.dataset.b] = el.checked; setDirty(); renderList(); }));
  $("#del").onclick = () => {
    if (!confirm(`¿Eliminar «${p.titulo || "este proyecto"}»? Se quitará de la web al guardar.`)) return;
    data.properties = data.properties.filter((x) => x.id !== p.id); current = null; setDirty(); renderList(); open(null);
  };
  $("#dup").onclick = () => {
    const c = JSON.parse(JSON.stringify(p)); c.id = uniqueId(p.titulo + "-copia"); c.ref = nextRef(); c.titulo = (p.titulo || "") + " (copia)"; c.publicada = false;
    data.properties.splice(data.properties.indexOf(p) + 1, 0, c); setDirty(); renderList(); open(c.id);
  };
  renderPres(p); renderBrochure(p); renderCover(p); renderPhotos(p);
  fillDatalists(p); renderMap(p); syncObra(); svcPaint(p); $("#svc-go").onclick = () => fetchServices(p, true);
}

// Estado de la obra: «Sin empezar» pide el mes de inicio
function syncObra() {
  const sel = $('[data-f="estadoObra"]'); if (!sel) return;
  const show = () => {
    const v = sel.value, ini = $('[data-f="inicioObra"]')?.closest("label");
    if (ini) ini.hidden = v !== "Sin empezar";
  };
  sel.addEventListener("change", show); show();
}

/* ---------- ubicación: sugerencias y mapa ---------- */
const cmpEs = (x, y) => x.localeCompare(y, "es", { sensitivity: "base" });
function fillDatalists(p) {
  const uniq = (arr) => [...new Map(arr.filter(Boolean).map((s) => [s.trim().toLowerCase(), s.trim()])).values()].sort(cmpEs);
  const dc = $("#dl-ciudades"), dz = $("#dl-zonas");
  if (dc) dc.innerHTML = uniq(data.properties.map((x) => x.ciudad)).map((s) => `<option value="${esc(s)}">`).join("");
  const c = String(p.ciudad || "").trim().toLowerCase();
  if (dz) dz.innerHTML = uniq(data.properties.filter((x) => !c || String(x.ciudad || "").trim().toLowerCase() === c).map((x) => x.zona)).map((s) => `<option value="${esc(s)}">`).join("");
}



/* ---------- Datos por tipología ---------- */
const TIPOS_ADM = [["mono", "Monoambiente"], ["d1", "1 dormitorio"], ["d2", "2 dormitorios"], ["d3", "3 dormitorios"]];
const TCOLS = [["m2", "m²", "Ej.: 32"], ["precio", "Precio desde (US$)", "Ej.: 45100"], ["disp", "Disponibles", "Ej.: 12"], ["zona", "m² terminados recientes en la zona (US$)", "Ej.: 1570"], ["alq", "Alquiler hoy (US$/mes)", "Ej.: 500"], ["plus", "Plusvalía fija (%) · vacío = la general", "Opcional"]];
function tiposHTML(p) {
  const t = p.tipos || {};
  return `<div class="tpw"><table class="tpt"><thead><tr><th></th>${TCOLS.map(([, l]) => `<th>${esc(l)}</th>`).join("")}</tr></thead><tbody>${TIPOS_ADM.map(([k, l]) => `<tr><th>${esc(l)}</th>${TCOLS.map(([c, , ph]) => `<td><input type="number" step="any" min="0" data-tp="${k}.${c}" value="${t[k] && t[k][c] != null ? esc(String(t[k][c])) : ""}" placeholder="${esc(ph)}"></td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
}

/* ---------- Entrega: siempre como «Q2 2030» ---------- */
const MESES = { ene: 1, feb: 2, mar: 3, abr: 4, may: 5, jun: 6, jul: 7, ago: 8, sep: 9, set: 9, oct: 10, nov: 11, dic: 12, jan: 1, apr: 4, aug: 8, dec: 12 };
function toQuarter(s) {
  const t = String(s || "").trim(); if (!t) return t;
  if (/^Q[1-4]\s+\d{4}$/i.test(t)) return t.toUpperCase().replace(/\s+/, " ");
  const y = (t.match(/(20\d{2})/) || [])[1]; if (!y) return t;
  let m = null;
  const q = t.match(/\b([1-4])\s*(?:º|°|er|do|ro|to)?\s*(?:t|trim(?:estre)?)\b/i) || t.match(/\bq\s*([1-4])\b/i);
  if (q) return `Q${q[1]} ${y}`;
  const names = [...t.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").matchAll(/\b(ene|feb|mar|abr|may|jun|jul|ago|sep|set|oct|nov|dic|jan|apr|aug|dec)[a-z]*/g)].map((x) => MESES[x[1]]);
  if (names.length) m = names[names.length - 1];
  if (!m) { const n = t.match(/\b(\d{1,2})\s*[\/\-.]\s*20\d{2}\b/) || t.match(/\b20\d{2}\s*[\/\-.]\s*(\d{1,2})\b/); if (n) m = Number(n[1]); }
  if (!m || m < 1 || m > 12) return t;
  return `Q${Math.ceil(m / 3)} ${y}`;
}

/* ---------- Servicios a 1 km (OpenStreetMap / Overpass) ---------- */
let svcT = null;
function svcPaint(p) {
  const st = $("#svc-st"); if (!st) return;
  const it = p.servicios && Array.isArray(p.servicios.items) ? p.servicios.items : null;
  if (!it) { st.textContent = isFinite(parseFloat(p.lat)) ? "· aún sin buscar" : "· marca primero la ubicación"; return; }
  const by = {}; it.forEach((x) => { by[x.c] = (by[x.c] || 0) + 1; });
  st.textContent = `· ${it.length} lugares (` + Object.entries(by).map(([c, n]) => `${c} ${n}`).join(", ") + `) · ${p.servicios.fecha || ""}`;
}
async function fetchServices(p, manual) {
  const lat = parseFloat(p.lat), lng = parseFloat(p.lng);
  if (!isFinite(lat) || !isFinite(lng)) { if (manual) toast("Marca primero la ubicación en el mapa.", "bad"); return; }
  const st = $("#svc-st"); if (st && current === p.id) st.textContent = "· buscando…";
  const cat = (t) => {
    const a = t.amenity, s = t.shop;
    if (["fuel", "bus_station"].includes(a) || t.highway === "bus_stop") return "Transporte";
    if (["restaurant", "fast_food", "cafe", "bar", "pub", "ice_cream"].includes(a)) return "Restaurantes";
    if (t.tourism === "hotel") return "Hoteles";
    if (s === "mall" || /^(retail|commercial)$/.test(t.building || "")) return "Shopping";
    if (["supermarket", "convenience"].includes(s)) return "Supermercados";
    if (a === "bank") return "Bancos";
    if (["pharmacy", "hospital", "clinic", "doctors", "dentist"].includes(a)) return "Salud";
    if (["school", "university", "college", "kindergarten"].includes(a)) return "Educación";
    return "Ocio";
  };
  const R = 6371000, rad = Math.PI / 180;
  const dist = (a, b) => { const dp = (a - lat) * rad, dl = (b - lng) * rad; const h = Math.sin(dp / 2) ** 2 + Math.cos(lat * rad) * Math.cos(a * rad) * Math.sin(dl / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(h)); };
  let j = null;
  try { const r = await fetch(`/api/servicios?lat=${lat}&lng=${lng}&v=6`); if (r.ok) j = await r.json(); } catch (e) {}
  if (!j) { if (st && current === p.id) st.textContent = "· no se pudo consultar OpenStreetMap, prueba otra vez"; if (manual) toast("OpenStreetMap no respondió. Prueba en un minuto.", "bad"); return; }
  const seen = new Map();
  (j.elements || []).forEach((e) => {
    const t = e.tags || {}, n = (t.name || "").trim(); if (!n) return;
    const la = e.lat ?? (e.center && e.center.lat), lo = e.lon ?? (e.center && e.center.lon); if (la == null) return;
    const c = cat(t), d = Math.round(dist(la, lo)); if (d > 1000) return;
    const key = c + "|" + n.toLowerCase();
    if (!seen.has(key) || seen.get(key).d > d) seen.set(key, { c, n, d });
  });
  const per = {}; const items = [...seen.values()].sort((a, b) => a.d - b.d).filter((x) => (per[x.c] = (per[x.c] || 0) + 1) <= 30);
  p.servicios = { lat, lng, fecha: new Date().toISOString().slice(0, 10), items };
  setDirty();
  if (current === p.id) svcPaint(p);
  if (manual) toast(`${items.length} lugares encontrados a menos de 1 km. Pulsa «Guardar cambios».`, "ok");
}
let amap = null;
function renderMap(p) {
  const el = $("#amap"); if (!el) return;
  if (amap) { amap.remove(); amap = null; }
  const pos = $("#amap-pos");
  if (!window.L) { pos.textContent = "Cargando mapa…"; setTimeout(() => current === p.id && renderMap(p), 600); return; }
  const L = window.L, has = isFinite(parseFloat(p.lat)) && isFinite(parseFloat(p.lng));
  amap = L.map(el).setView(has ? [p.lat, p.lng] : [-25.2867, -57.6], has ? 16 : 12);
  L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: "© OpenStreetMap © CARTO" }).addTo(amap);
  const icon = L.divIcon({ className: "", html: '<span class="mk"><img src="/mark.png" alt=""></span>', iconSize: [40, 47], iconAnchor: [20, 47] });
  let mk = null;
  const paint = () => {
    pos.innerHTML = has2() ? `📍 <b>Ubicación marcada</b> (${Number(p.lat).toFixed(5)}, ${Number(p.lng).toFixed(5)}). Arrastra el logo para ajustarla. <button class="ghost danger" id="amap-x">Quitar del mapa</button>`
      : `Sin ubicación: <b>haz clic en el mapa</b> donde está el proyecto, o búscalo arriba. Sin ubicación no saldrá en la vista de mapa.`;
    const x = $("#amap-x"); if (x) x.onclick = () => { delete p.lat; delete p.lng; if (mk) { mk.remove(); mk = null; } setDirty(); paint(); };
  };
  const has2 = () => isFinite(parseFloat(p.lat)) && isFinite(parseFloat(p.lng));
  const place = (lat, lng, zoom) => {
    p.lat = Math.round(lat * 1e6) / 1e6; p.lng = Math.round(lng * 1e6) / 1e6; setDirty();
    if (!mk) { mk = L.marker([p.lat, p.lng], { icon, draggable: true }).addTo(amap); mk.on("dragend", () => { const ll = mk.getLatLng(); place(ll.lat, ll.lng); }); }
    else mk.setLatLng([p.lat, p.lng]);
    if (zoom) amap.setView([p.lat, p.lng], zoom);
    paint();
    clearTimeout(svcT); svcT = setTimeout(() => fetchServices(p), 1200);
  };
  if (has) { mk = L.marker([p.lat, p.lng], { icon, draggable: true }).addTo(amap); mk.on("dragend", () => { const ll = mk.getLatLng(); place(ll.lat, ll.lng); }); }
  amap.on("click", (e) => place(e.latlng.lat, e.latlng.lng));
  const go = async () => {
    const q = $("#amap-q").value.trim(); if (!q) return;
    const m = q.match(/@(-?\d+\.\d+),\s*(-?\d+\.\d+)/) || q.match(/[?&](?:q|ll|query)=(-?\d+\.\d+),\s*(-?\d+\.\d+)/) || q.match(/^\s*(-?\d+\.\d+)\s*,\s*(-?\d+\.\d+)\s*$/) || q.match(/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/);
    if (m) return place(Number(m[1]), Number(m[2]), 16);
    if (/^https?:/i.test(q)) return toast("Ese enlace no trae coordenadas. En Google Maps, haz clic derecho en el sitio y copia los números (ej.: -25.28, -57.58).", "bad", 8000);
    try {
      const r = await fetch("https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=py&q=" + encodeURIComponent(q));
      const j = await r.json();
      if (!j.length) return toast("No encontré esa dirección. Prueba con otra o haz clic en el mapa.", "bad", 6000);
      place(Number(j[0].lat), Number(j[0].lon), 16);
    } catch (e) { toast("No se pudo buscar ahora. Haz clic directamente en el mapa.", "bad", 6000); }
  };
  $("#amap-go").onclick = go;
  $("#amap-q").onkeydown = (e) => { if (e.key === "Enter") { e.preventDefault(); go(); } };
  setTimeout(() => amap && amap.invalidateSize(), 80);
  paint();
}

/* presentación */
function renderPres(p) {
  const box = $("#pres");
  box.innerHTML = p.presentacion
    ? `✅ <a href="/presentacion?p=${encodeURIComponent(p.id)}" target="_blank" rel="noopener">${esc(p.presentacionNombre || "Presentación subida")} · ver ↗</a><button class="ghost" id="pres-ch">Cambiar presentación</button><button class="ghost danger" id="pres-x">Quitar</button>`
    : `<span>Sin presentación.</span><button class="save" id="pres-ch">Subir presentación (.html)</button>`;
  $("#pres-ch").onclick = () => $("#pres-in").click();
  if ($("#pres-x")) $("#pres-x").onclick = () => { if (!confirm("¿Quitar la presentación de este proyecto?")) return; p.presentacion = ""; p.presentacionRequiere = []; setDirty(); open(p.id); };
  $("#pres-in").onchange = async () => {
    let f = $("#pres-in").files[0]; if (!f) return;
    if (!f.type) f = new File([f], f.name, { type: "text/html" });
    const prog = $("#pres-prog");
    try {
      const text = await f.text();
      p.presentacion = await sendFile(f, "presentaciones", (pc) => prog.textContent = `Subiendo presentación… ${pc}%`);
      p.presentacionNombre = f.name;
      p.presentacionRequiere = requiredFiles(text);
      // título automático
      const t = (text.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1];
      if (t && !p.titulo) p.titulo = t.trim().replace(/\s+/g, " ");
      if (p.titulo && p.id.startsWith("nueva-propiedad")) { p.id = uniqueId(p.titulo); current = p.id; }
      // portada automática
      if (!p.fotos.length) {
        const img = biggestEmbeddedImage(text);
        if (img) { prog.textContent = "Creando la foto de la tarjeta…"; try { p.fotos.unshift(await sendFile(img, "fotos")); } catch (e) {} }
      }
      prog.textContent = "Presentación subida. Recuerda pulsar «Guardar cambios».";
      setDirty(); renderList(); open(p.id);
    } catch (err) { toast("No se pudo subir la presentación: " + err.message, "bad", 7000); prog.textContent = ""; }
  };
  renderReq(p);
}
function renderReq(p) {
  const box = $("#pres-req");
  const req = p.presentacionRequiere || [];
  const have = new Map((p.presentacionArchivos || []).map((f) => [f.name, f]));
  const extra = (p.presentacionArchivos || []).filter((f) => !req.includes(f.name));
  if (!p.presentacion && !extra.length) { box.innerHTML = ""; return; }
  const rows = req.map((n) => have.has(n)
    ? `<li class="ok">✅ ${esc(n)} <button data-rm="${esc(n)}" title="Quitar">✕</button></li>`
    : `<li class="miss">⚠️ ${esc(n)} <span>falta: súbelo con el botón de abajo</span></li>`)
    .concat(extra.map((f) => `<li class="ok">📎 ${esc(f.name)} <button data-rm="${esc(f.name)}" title="Quitar">✕</button></li>`)).join("");
  box.innerHTML = `<div class="req"><b>Archivos que usa la presentación</b>${req.length || extra.length ? `<ul>${rows}</ul>` : `<p class="hint">Esta presentación lo lleva todo dentro. No necesita archivos aparte.</p>`}
    <button class="ghost" id="asset-add">+ Subir archivos de la presentación (vídeos, imágenes…)</button>
    <p class="hint">Súbelos con el <b>mismo nombre</b> que tienen en la carpeta de la presentación (por ejemplo, <i>sunset_atardecer.mp4</i>).</p><div class="prog" id="as-prog"></div></div>`;
  $("#asset-add").onclick = () => $("#asset-in").click();
  $$("[data-rm]", box).forEach((b) => b.onclick = () => { p.presentacionArchivos = p.presentacionArchivos.filter((f) => f.name !== b.dataset.rm); setDirty(); renderReq(p); });
  $("#asset-in").onchange = async () => {
    const files = [...$("#asset-in").files], prog = $("#as-prog");
    for (let n = 0; n < files.length; n++) {
      try {
        const url = await sendFile(files[n], "presentaciones/archivos", (pc) => prog.textContent = `Subiendo ${files[n].name} (${n + 1} de ${files.length})… ${pc}%`);
        p.presentacionArchivos = p.presentacionArchivos.filter((f) => f.name !== files[n].name).concat({ name: files[n].name, url });
        setDirty(); renderReq(p);
      } catch (err) { toast("No se pudo subir " + files[n].name + ": " + err.message, "bad", 7000); }
    }
    $("#asset-in").value = "";
    const pg = $("#as-prog"); if (pg) pg.textContent = files.length ? "Archivos subidos. Recuerda pulsar «Guardar cambios»." : "";
  };
}

/* portada de la tarjeta */
function renderCover(p) {
  const box = $("#cover");
  box.innerHTML = p.fotos[0]
    ? `<img src="${esc(p.fotos[0])}" alt=""><div><b>Foto de la tarjeta</b><button class="ghost" id="cv-ch">Cambiar foto</button></div>`
    : `<div class="cover__empty">Sin foto</div><div><b>Foto de la tarjeta</b><p class="hint">Se crea sola al subir la presentación, o súbela tú.</p><button class="ghost" id="cv-ch">Subir foto</button></div>`;
  $("#cv-ch").onclick = () => $("#cv-in").click();
  $("#cv-in").onchange = async () => {
    const f = $("#cv-in").files[0]; if (!f) return;
    try {
      const url = await sendFile(f, "fotos", (pc) => $("#cv-prog").textContent = `Subiendo… ${pc}%`);
      if (p.fotos.length) p.fotos[0] = url; else p.fotos.push(url);
      $("#cv-prog").textContent = ""; setDirty(); renderCover(p); renderPhotos(p); renderList();
    } catch (err) { toast("No se pudo subir la foto: " + err.message, "bad", 7000); }
  };
}

/* galería de la ficha sencilla */
function renderPhotos(p) {
  const box = $("#photos");
  box.innerHTML = p.fotos.map((f, i) => `<div class="ph ${i ? "" : "cover"}"><img src="${esc(f)}" alt="">${i ? "" : `<span class="ph__tag">PORTADA</span>`}
    <div class="ph__bar"><button data-a="l" data-i="${i}" title="Mover a la izquierda">◀</button><button data-a="c" data-i="${i}" title="Usar como portada">★</button><button data-a="x" data-i="${i}" title="Quitar">✕</button><button data-a="r" data-i="${i}" title="Mover a la derecha">▶</button></div></div>`).join("")
    + `<div class="drop" id="ph-drop">＋ Añadir fotos<small>Haz clic o arrastra aquí</small></div>`;
  $$("[data-a]", box).forEach((b) => b.onclick = () => {
    const i = Number(b.dataset.i), a = b.dataset.a, F = p.fotos;
    if (a === "x") { if (!confirm("¿Quitar esta foto?")) return; F.splice(i, 1); }
    if (a === "c") F.unshift(F.splice(i, 1)[0]);
    if (a === "l" && i > 0) [F[i - 1], F[i]] = [F[i], F[i - 1]];
    if (a === "r" && i < F.length - 1) [F[i + 1], F[i]] = [F[i], F[i + 1]];
    setDirty(); renderPhotos(p); renderCover(p); renderList();
  });
  const drop = $("#ph-drop"), inp = $("#ph-in");
  drop.onclick = () => inp.click();
  inp.onchange = () => addPhotos(p, [...inp.files]);
  drop.ondragover = (e) => { e.preventDefault(); drop.classList.add("over"); };
  drop.ondragleave = () => drop.classList.remove("over");
  drop.ondrop = (e) => { e.preventDefault(); drop.classList.remove("over"); addPhotos(p, [...e.dataTransfer.files].filter((f) => f.type.startsWith("image/"))); };
}
async function addPhotos(p, files) {
  const prog = $("#ph-prog");
  for (let n = 0; n < files.length; n++) {
    try {
      const url = await sendFile(files[n], "fotos", (pc) => prog.textContent = `Subiendo foto ${n + 1} de ${files.length}… ${pc}%`);
      p.fotos.push(url); setDirty();
      if (current === p.id) { renderPhotos(p); renderCover(p); }
      renderList();
    } catch (err) { toast("No se pudo subir " + files[n].name + ": " + err.message, "bad", 7000); }
  }
  prog.textContent = files.length ? "Fotos subidas. Recuerda pulsar «Guardar cambios»." : "";
}

/* brochure */
function renderBrochure(p) {
  const box = $("#brochure");
  box.innerHTML = p.brochure
    ? `📄 <a href="${esc(p.brochure)}" target="_blank" rel="noopener">${esc(p.brochureNombre || "Ver brochure actual")}</a><button class="ghost" id="br-ch">Cambiar PDF</button><button class="ghost danger" id="br-x">Quitar</button>`
    : `<span>Sin brochure.</span><button class="save" id="br-ch">Subir brochure (PDF)</button>`;
  $("#br-ch").onclick = () => $("#br-in").click();
  if ($("#br-x")) $("#br-x").onclick = () => { p.brochure = ""; setDirty(); renderBrochure(p); };
  $("#br-in").onchange = async () => {
    const f = $("#br-in").files[0]; if (!f) return;
    try {
      p.brochure = await sendFile(f, "brochures", (pc) => $("#br-prog").textContent = `Subiendo brochure… ${pc}%`);
      if (!p.brochureNombre) { p.brochureNombre = f.name.replace(/\.pdf$/i, ""); const i = $('[data-f="brochureNombre"]'); if (i) i.value = p.brochureNombre; }
      $("#br-prog").textContent = "Brochure subido. Recuerda pulsar «Guardar cambios».";
      setDirty(); renderBrochure(p);
    } catch (err) { toast("No se pudo subir el PDF: " + err.message, "bad", 7000); $("#br-prog").textContent = ""; }
  };
}

/* ---------- textos e imágenes de la web ---------- */
const htmlToRich = (el) => {
  const ps = $$("p", el);
  const parts = (ps.length ? ps : [el]).map((p) => p.innerHTML
    .replace(/<\/?(b|strong)>/gi, "**").replace(/<br\s*\/?>/gi, "\n").replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/\s+\n/g, "\n").replace(/[ \t]+/g, " ").trim());
  return parts.join("\n\n");
};
async function buildSite() {
  const pages = [["/", "Portada"], ["/comprar", "Página Inversiones inmobiliarias"], ["/comparar", "Página Comparar"], ["/propiedad", "Ficha de cada propiedad"]];
  const groups = [];
  for (const [path, pageName] of pages) {
    const html = await fetch(path, { cache: "no-store" }).then((r) => r.text());
    const doc = new DOMParser().parseFromString(html, "text/html");
    const byGroup = {};
    $$("[data-k]", doc).forEach((el) => {
      const k = el.dataset.k, label = el.dataset.label || k;
      const type = el.dataset.type || (el.tagName === "IMG" ? "img" : "text");
      const [g, name] = label.includes("·") ? label.split("·").map((s) => s.trim()) : [pageName, label];
      const def = type === "img" ? new URL(el.getAttribute("src"), location.origin).href : type === "rich" ? htmlToRich(el) : el.textContent.trim();
      (byGroup[g] = byGroup[g] || []).push({ k, name: name.charAt(0).toUpperCase() + name.slice(1), type, def });
    });
    Object.entries(byGroup).forEach(([g, fields]) => groups.push({ title: pageName === "Portada" ? g : pageName + " · " + g, fields }));
  }
  const S = data.site;
  $("#sitefields").innerHTML = groups.map((g, gi) => `<details class="sgroup" ${gi === 0 ? "open" : ""}><summary>${esc(g.title)}</summary><div class="sgroup__body">
    ${g.fields.map((f) => {
      const v = S[f.k] ?? f.def, changed = S[f.k] !== undefined && S[f.k] !== f.def;
      const head = `<div class="sf__l"><span>${esc(f.name)}${changed ? '<span class="chg">● modificado</span>' : ""}</span>${changed ? `<button data-reset="${esc(f.k)}">Restaurar</button>` : ""}</div>`;
      if (f.type === "img") return `<div class="sf">${head}<div class="sf__img"><img src="${esc(v)}" alt=""><div><button class="ghost" data-img="${esc(f.k)}">Cambiar foto</button><div class="prog" data-prog="${esc(f.k)}"></div></div></div></div>`;
      if (f.type === "rich") return `<label class="sf">${head}<textarea data-s="${esc(f.k)}" data-def="${esc(f.def)}">${esc(v)}</textarea><small class="hint">Línea en blanco = nuevo párrafo · **texto** = negrita</small></label>`;
      return `<label class="sf">${head}${(f.def.length > 90 ? `<textarea data-s="${esc(f.k)}" data-def="${esc(f.def)}" style="min-height:80px">${esc(v)}</textarea>` : `<input data-s="${esc(f.k)}" data-def="${esc(f.def)}" value="${esc(v)}">`)}</label>`;
    }).join("")}</div></details>`).join("");
  $$("[data-s]").forEach((el) => el.addEventListener("input", () => {
    const k = el.dataset.s;
    if (el.value === el.dataset.def) delete S[k]; else S[k] = el.value;
    setDirty();
  }));
  $$("[data-reset]").forEach((b) => b.onclick = (e) => { e.preventDefault(); delete S[b.dataset.reset]; setDirty(); keepOpen(buildSite); });
  $$("[data-img]").forEach((b) => b.onclick = () => {
    const inp = document.createElement("input"); inp.type = "file"; inp.accept = "image/*";
    inp.onchange = async () => {
      const k = b.dataset.img, prog = $(`[data-prog="${CSS.escape(k)}"]`);
      try {
        S[k] = await sendFile(inp.files[0], "fotos", (pc) => prog.textContent = `Subiendo… ${pc}%`);
        setDirty(); keepOpen(buildSite); toast("Foto cambiada. Recuerda pulsar «Guardar cambios».");
      } catch (err) { toast("No se pudo subir la foto: " + err.message, "bad", 7000); prog.textContent = ""; }
    };
    inp.click();
  });
}
async function keepOpen(fn) {
  const openIdx = $$(".sgroup").map((d, i) => d.open ? i : -1).filter((i) => i >= 0);
  await fn();
  $$(".sgroup").forEach((d, i) => d.open = openIdx.includes(i));
}

/* ---------- pestañas y arranque ---------- */
$$(".tabs button").forEach((b) => b.addEventListener("click", () => {
  $$(".tabs button").forEach((x) => x.classList.toggle("on", x === b));
  $("#pane-props").hidden = b.dataset.tab !== "props";
  $("#pane-site").hidden = b.dataset.tab !== "site";
}));

function showLogin() { $("#login").hidden = false; $("#app").hidden = true; }

async function start() {
  data = await loadData();
  data.site = data.site || {}; data.properties = data.properties || [];
  // meses hasta la entrega: muestra el valor ya descontado (baja 1 cada día 1 de mes)
  data.properties.forEach((p) => { if (p.entrega) p.entrega = toQuarter(p.entrega); });
  data.properties.forEach((p) => {
    if (p.mesesFijos || p.mesesEntrega === "" || p.mesesEntrega == null || !p.mesesEntregaDesde) return;
    const d = new Date(String(p.mesesEntregaDesde).slice(0, 7) + "-15T12:00:00"); if (isNaN(d)) return;
    const now = new Date(), pas = (now.getFullYear() - d.getFullYear()) * 12 + (now.getMonth() - d.getMonth());
    if (pas > 0) { p.mesesEntrega = Math.max(0, Number(p.mesesEntrega) - pas); p.mesesEntregaDesde = now.toISOString().slice(0, 7) + "-01"; }
  });
  $("#login").hidden = true; $("#app").hidden = false;
  if (!storageOk) {
    const n = $("#notice"); n.hidden = false;
    n.innerHTML = "⚠️ Falta conectar el almacenamiento de archivos (Vercel Blob). Puedes navegar por la intranet, pero no subir fotos ni guardar hasta que esté conectado.";
  }
  setDirty(false); $("#save").textContent = "Guardar cambios";
  renderList();
  if (data.properties[0]) open(data.properties[0].id);
  buildSite().catch(() => ($("#sitefields").innerHTML = `<p class="hint">No se pudieron cargar los campos.</p>`));
}

// Sesión guardada: comprobamos que sigue siendo válida
(async () => {
  if (!token) return showLogin();
  const exp = Number(token.split(".")[0]);
  if (!exp || exp < Date.now()) { localStorage.removeItem("ereal_token"); return showLogin(); }
  const r = await fetch("/api/login", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ token }) }).catch(() => null);
  if (!r || !r.ok) { localStorage.removeItem("ereal_token"); return showLogin(); }
  storageOk = !!(await r.json()).storage;
  await start();
})();
