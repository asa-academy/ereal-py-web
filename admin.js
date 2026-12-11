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
  let r = await fetch("/api/content", { cache: "no-store" }).catch(() => null);
  if (r && r.ok) { const j = await r.json(); if (j && Array.isArray(j.properties)) return j; }
  return fetch("/content.json", { cache: "no-store" }).then((x) => x.json());
}
async function save() {
  const b = $("#save"); b.disabled = true; b.textContent = "Guardando…";
  try {
    const r = await fetch("/api/save", { method: "POST", headers: { "content-type": "application/json", authorization: "Bearer " + token }, body: JSON.stringify(data) });
    const j = await r.json().catch(() => ({}));
    if (r.status === 401) { toast("Tu sesión ha caducado. Vuelve a entrar (no perderás nada si no recargas).", "bad", 6000); showLogin(); throw new Error(); }
    if (!r.ok) throw new Error(j.error || "Error al guardar");
    setDirty(false);
    toast("Guardado. Los cambios ya están en la web.", "ok");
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
    destacada: false, obraNueva: true, publicada: false,
  };
  data.properties.unshift(p); setDirty(); open(p.id); renderList();
  toast("Propiedad creada como oculta. Rellénala y marca «Publicada» cuando esté lista.");
});

/* ---------- editor de propiedad ---------- */
const FIELDS = [
  ["Datos principales", [
    ["titulo", "Título del anuncio", "text", "s4", "Ej.: Departamentos en preventa en Villa Morra"],
    ["ref", "Referencia", "text", "", "Ej.: ER-004"],
    ["estado", "Estado", "select:Preventa,En venta,Nuevo,Reservado,Vendido", ""],
    ["tipo", "Tipo", "select:Departamento,Monoambiente,Dúplex,Casa,Terreno,Oficina,Local comercial,Edificio", ""],
    ["ciudad", "Ciudad", "text", "", "Ej.: Asunción"],
    ["zona", "Barrio / zona", "text", "s2", "Ej.: Villa Morra"],
    ["direccion", "Dirección para el mapa", "text", "s2", "Calle y barrio. Si lo dejas vacío se usa la zona."],
  ]],
  ["Precio y datos del proyecto", [
    ["precio", "Precio en euros (solo números)", "number", "", "Vacío = «Consultar precio»"],
    ["precioPrefijo", "Delante del precio", "select:desde,,a partir de", "", ""],
    ["entrega", "Entrega / finalización", "text", "", "Ej.: Q4 2027"],
    ["unidades", "Unidades", "text", "", "Ej.: 48"],
    ["superficie", "Superficie (m²)", "text", "", "Ej.: 45 – 120"],
    ["dormitorios", "Dormitorios", "text", "", "Ej.: 1 a 3"],
    ["banos", "Baños", "text", "", "Ej.: 2"],
    ["tipologias", "Tipologías", "text", "", "Ej.: 1, 2 y 3 dormitorios"],
  ]],
  ["Textos", [
    ["resumen", "Resumen corto (sale en la tarjeta del listado)", "textarea", "s4", "1 o 2 frases"],
    ["descripcion", "Descripción completa (presentación del proyecto)", "textarea-big", "s4", "Deja una línea en blanco entre párrafos. Escribe **así** para poner negrita."],
    ["caracteristicas", "Características (una por línea)", "textarea", "s2", "Piscina\nGimnasio\nSeguridad 24 h"],
    ["video", "Vídeo de YouTube (enlace)", "text", "s2", "https://youtu.be/…"],
  ]],
];

function fieldHTML(p, [k, label, type, span, ph]) {
  let v = p[k];
  if (k === "caracteristicas") v = (Array.isArray(v) ? v : String(v || "").split(/,|\n/)).map((s) => s.trim()).filter(Boolean).join("\n");
  v = v ?? "";
  let input;
  if (type.startsWith("select:")) {
    const opts = type.slice(7).split(",");
    if (v && !opts.includes(v)) opts.push(v);
    input = `<select data-f="${k}">${opts.map((o) => `<option value="${esc(o)}" ${o === v ? "selected" : ""}>${esc(o || "(nada)")}</option>`).join("")}</select>`;
  } else if (type.startsWith("textarea")) {
    input = `<textarea data-f="${k}" rows="${type === "textarea-big" ? 12 : 4}" placeholder="${esc(ph || "")}">${esc(v)}</textarea>`;
    ph = type === "textarea-big" ? ph : "";
  } else {
    input = `<input data-f="${k}" type="${type}" value="${esc(v)}" placeholder="${esc(ph || "")}" ${type === "number" ? 'min="0" step="1"' : ""}>`;
    ph = k === "precio" || k === "direccion" ? ph : "";
  }
  return `<label class="f ${span}">${esc(label)}${input}${ph ? `<small>${esc(ph)}</small>` : ""}</label>`;
}

function open(id) {
  current = id;
  const p = data.properties.find((x) => x.id === id);
  if (!p) { $("#editor").innerHTML = `<div class="empty">Elige una propiedad de la lista o crea una nueva.</div>`; return; }
  const ed = $("#editor");
  ed.innerHTML = `
    <div class="ed__head"><h2>${esc(p.titulo || "Nueva propiedad")}</h2>
      <div class="ed__acts">
        <a class="ghost" href="/propiedad?p=${encodeURIComponent(p.id)}" target="_blank" rel="noopener">Ver ficha ↗</a>
        <button class="ghost" id="dup">Duplicar</button>
        <button class="ghost danger" id="del">Eliminar</button>
      </div></div>
    <div class="card"><h3>Visibilidad</h3><div class="checks">
      <label class="chk"><input type="checkbox" data-b="publicada" ${p.publicada !== false ? "checked" : ""}> Publicada en la web</label>
      <label class="chk"><input type="checkbox" data-b="destacada" ${p.destacada ? "checked" : ""}> Destacada en la portada (carrusel)</label>
      <label class="chk"><input type="checkbox" data-b="obraNueva" ${p.obraNueva ? "checked" : ""}> Obra nueva / preventa (sección de portada)</label>
    </div></div>
    <div class="card"><h3>Fotos</h3>
      <p class="hint">La primera foto es la portada. Usa las flechas para ordenar. Puedes arrastrar varias fotos a la vez.</p>
      <div class="photos" id="photos"></div><div class="prog" id="ph-prog"></div>
      <input type="file" id="ph-in" accept="image/*" multiple hidden>
    </div>
    <div class="card"><h3>Brochure descargable (PDF)</h3>
      <div class="filebox" id="brochure"></div>
      <label class="f" style="margin-top:12px">Nombre del archivo al descargar<input data-f="brochureNombre" value="${esc(p.brochureNombre || "")}" placeholder="Ej.: Brochure Torre Iberá"></label>
      <div class="prog" id="br-prog"></div>
      <input type="file" id="br-in" accept="application/pdf" hidden>
    </div>
    ${FIELDS.map(([t, fs]) => `<div class="card"><h3>${t}</h3><div class="grid">${fs.map((f) => fieldHTML(p, f)).join("")}</div></div>`).join("")}
  `;
  // campos de texto
  $$("[data-f]", ed).forEach((el) => el.addEventListener("input", () => {
    const k = el.dataset.f; let v = el.value;
    if (k === "precio") v = v === "" ? null : Number(v);
    if (k === "caracteristicas") v = v.split("\n").map((s) => s.trim()).filter(Boolean);
    p[k] = v; setDirty();
    if (k === "titulo") { $(".ed__head h2", ed).textContent = v || "Nueva propiedad"; renderList(); }
  }));
  $$("[data-b]", ed).forEach((el) => el.addEventListener("change", () => { p[el.dataset.b] = el.checked; setDirty(); renderList(); }));
  $("#del").onclick = () => {
    if (!confirm(`¿Eliminar «${p.titulo || "esta propiedad"}»? Se quitará de la web al guardar.`)) return;
    data.properties = data.properties.filter((x) => x.id !== p.id); current = null; setDirty(); renderList(); open(null);
  };
  $("#dup").onclick = () => {
    const c = JSON.parse(JSON.stringify(p)); c.id = uniqueId(p.titulo + "-copia"); c.ref = nextRef(); c.titulo = (p.titulo || "") + " (copia)"; c.publicada = false;
    data.properties.splice(data.properties.indexOf(p) + 1, 0, c); setDirty(); renderList(); open(c.id);
  };
  renderPhotos(p); renderBrochure(p);
}

function renderPhotos(p) {
  const box = $("#photos");
  p.fotos = p.fotos || [];
  box.innerHTML = p.fotos.map((f, i) => `<div class="ph ${i ? "" : "cover"}"><img src="${esc(f)}" alt="">${i ? "" : `<span class="ph__tag">PORTADA</span>`}
    <div class="ph__bar"><button data-a="l" data-i="${i}" title="Mover a la izquierda">◀</button><button data-a="c" data-i="${i}" title="Usar como portada">★</button><button data-a="x" data-i="${i}" title="Quitar">✕</button><button data-a="r" data-i="${i}" title="Mover a la derecha">▶</button></div></div>`).join("")
    + `<div class="drop" id="ph-drop">＋ Añadir fotos<small>Haz clic o arrastra aquí</small></div>`;
  $$("[data-a]", box).forEach((b) => b.onclick = () => {
    const i = Number(b.dataset.i), a = b.dataset.a, F = p.fotos;
    if (a === "x") { if (!confirm("¿Quitar esta foto?")) return; F.splice(i, 1); }
    if (a === "c") F.unshift(F.splice(i, 1)[0]);
    if (a === "l" && i > 0) [F[i - 1], F[i]] = [F[i], F[i - 1]];
    if (a === "r" && i < F.length - 1) [F[i + 1], F[i]] = [F[i], F[i + 1]];
    setDirty(); renderPhotos(p); renderList();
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
      if (current === p.id) renderPhotos(p);
      renderList();
    } catch (err) { toast("No se pudo subir " + files[n].name + ": " + err.message, "bad", 7000); }
  }
  prog.textContent = files.length ? "Fotos subidas. Recuerda pulsar «Guardar cambios»." : "";
}
function renderBrochure(p) {
  const box = $("#brochure");
  box.innerHTML = p.brochure
    ? `📄 <a href="${esc(p.brochure)}" target="_blank" rel="noopener">${esc(p.brochureNombre || "Ver brochure actual")}</a><button class="ghost" id="br-ch">Cambiar PDF</button><button class="ghost danger" id="br-x">Quitar</button>`
    : `<span>Sin brochure. </span><button class="ghost" id="br-ch">Subir PDF</button>`;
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
  const pages = [["/", "Portada"], ["/comprar", "Página de propiedades (Comprar)"], ["/propiedad", "Ficha de cada propiedad"]];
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
