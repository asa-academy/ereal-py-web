// ===== EReal PY · contenido editable compartido por todas las páginas =====
(() => {
  const WA = "595972900835";
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  // Texto enriquecido: párrafos separados por línea en blanco y **negrita**
  const rich = (t) => String(t ?? "").trim().split(/\n\s*\n/).map((p) =>
    "<p>" + esc(p).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/\n/g, "<br>") + "</p>").join("");

  // Importes en dólares estadounidenses: «US$ 90.000»
  const money = (n, dec = 0) => (n === null || n === undefined || n === "" || isNaN(Number(n))) ? "" :
    "US$ " + Number(n).toLocaleString("en-GB", { maximumFractionDigits: dec, minimumFractionDigits: 0, useGrouping: "always" });

  const priceLabel = (p) => {
    const m = money(p.precio);
    if (!m) return { pre: "", val: "Price on request" };
    return { pre: p.precioPrefijo || "", val: m };
  };

  // Dirección de la ficha: el nombre del proyecto antes de los dos puntos («Torre Iberá: …» → torre-ibera)
  const slug = (p) => String(p.titulo || "").split(":")[0].normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || String(p.id);
  const url = (p) => "/en/proyectos/" + slug(p);
  const cover = (p, w) => {
    const f = (p.fotos && p.fotos[0]) || "/linen.jpg";
    return w && f.includes("images.pexels.com") ? f.replace(/w=\d+/, "w=" + w) : f;
  };
  const wa = (msg) => "https://wa.me/" + WA + "?text=" + encodeURIComponent(msg);

  let cache = null;
  // Contenido: se muestra al instante la última copia guardada en el navegador y se actualiza en segundo plano
  const LS = "ereal_content_v1";
  let fresh = null;
  const fetchLive = () => fresh || (fresh = (async () => {
    const baseP = fetch("/content.json", { cache: "no-store" }).then((r) => r.json()).catch(() => ({ site: {}, properties: [] }));
    try {
      const r = await fetch("/api/content");
      if (r.ok) {
        const live = await r.json();
        if (live && Array.isArray(live.properties)) {
          const c = { site: { ...(live.site || {}) }, properties: live.properties };
          try { localStorage.setItem(LS, JSON.stringify({ t: Date.now(), c })); } catch (e) {}
          return c;
        }
      }
    } catch (e) {}
    return baseP;
  })());
  function readLocal(maxAge) {
    try { const j = JSON.parse(localStorage.getItem(LS) || "null"); if (j && j.c && Array.isArray(j.c.properties) && Date.now() - j.t < maxAge) return j.c; } catch (e) {}
    return null;
  }
  async function load() {
    if (cache) return cache;
    // en la ficha de una propiedad solo se usa la copia si es reciente (10 min); en el resto, la de hasta 7 días
    const local = readLocal(document.getElementById("pd") ? 10 * 60e3 : 7 * 864e5);
    cache = local ? Promise.resolve(local) : fetchLive();
    return cache;
  }

  // Aplica textos e imágenes editados a los elementos con data-k
  function applySite(site) {
    document.querySelectorAll("[data-k]").forEach((el) => {
      const k = el.dataset.k, v = site[k];
      if (v === undefined || v === null || v === "") return;
      const t = el.dataset.type || (el.tagName === "IMG" ? "img" : "text");
      if (t === "img") {
        if (el.tagName === "IMG") { el.src = v; el.removeAttribute("srcset"); }
        else el.style.backgroundImage = `url("${v}")`;
      } else if (window.EREAL_LANG) return;   // en otros idiomas se queda el texto traducido de la página
      else if (t === "rich") el.innerHTML = rich(v);
      else el.textContent = v;
    });
  }

  const published = (list) => (list || []).filter((p) => p.publicada !== false);

  // Tarjeta grande del carrusel (portada)
  // Logo de EReal PY arriba a la izquierda de las miniaturas (salvo si la foto ya lo lleva)
  const cardLogo = (p) => p.sinLogo ? "" : `<img class="cardLogo" src="/logo-oscuro.png" alt="EReal PY">`;
  const slideCard = (p) => {
    const pr = priceLabel(p);
    return `<a href="${url(p)}" class="pcard${p.sinLogo ? "" : " pcard--logo"}"><img src="${esc(cover(p, 1000))}" alt="${esc(p.titulo)}" loading="lazy">${cardLogo(p)}
      <span class="pcard__city">${esc(p.zona || p.ciudad)}</span>
      ${p.estado ? `<span class="pcard__badge">${esc(p.estado)}</span>` : ""}
      <span class="pcard__info"><b>${pr.pre ? esc(pr.pre) + " " : ""}${esc(pr.val)}</b><em>${esc(p.titulo)}</em></span></a>`;
  };

  // Tarjeta de obra nueva (portada)
  const newCard = (p) => {
    const pr = priceLabel(p);
    return `<a href="${url(p)}" class="ncard"><div class="ncard__img"><img src="${esc(cover(p, 800))}" alt="" loading="lazy">${cardLogo(p)}
      ${p.estado ? `<span class="pcard__badge">${esc(p.estado)}</span>` : ""}
      <span class="ncard__price"><small>${esc(pr.pre)}</small>${esc(pr.val)}</span></div>
      <div class="ncard__body"><span class="ncard__zone">${esc([p.ciudad, p.zona].filter(Boolean).join(", "))}</span>
      <h3>${esc(p.titulo)}</h3>
      <div class="ncard__meta"><span><small>Handover</small>${esc(p.entrega || "Enquire")}</span><span><small>Units</small>${esc(p.unidades || "Enquire")}</span></div></div></a>`;
  };

  // Tarjeta del listado (página Comprar)
  const listCard = (p) => {
    const pr = priceLabel(p);
    const stats = [["Floor area", p.superficie ? p.superficie + " m²" : ""], ["Bedrooms", p.dormitorios], ["Bathrooms", p.banos], ["Handover", p.entrega]]
      .filter((s) => s[1]).slice(0, 3)
      .map((s) => `<span><small>${s[0]}</small><b>${esc(s[1])}</b></span>`).join("");
    return `<a href="${url(p)}" class="lcard">
      <div class="lcard__img"><img src="${esc(cover(p, 800))}" alt="${esc(p.titulo)}" loading="lazy">${cardLogo(p)}${p.estado ? `<span class="pcard__badge">${esc(p.estado)}</span>` : ""}</div>
      <div class="lcard__body">
        <div class="lcard__top"><span>${esc(p.tipo || "")}</span><b>${pr.pre ? `<small>${esc(pr.pre)}</small> ` : ""}${esc(pr.val)}</b></div>
        <h3>${esc(p.titulo)}</h3>
        <span class="lcard__zone">${esc([p.zona, p.ciudad].filter(Boolean).join(", "))}</span>
        <p>${esc(p.resumen || "")}</p>
        <div class="lcard__stats">${stats}</div>
      </div></a>`;
  };

  window.EREAL = { load, applySite, rich, esc, money, priceLabel, url, slug, cover, wa, published, slideCard, newCard, listCard, WA, cardLogo };


  /* ---------- Ubicaciones: ciudad (negrita) y sus zonas, en orden alfabético ---------- */
  const norm = (s) => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").trim().toLowerCase();
  const cmp = (a, b) => a.localeCompare(b, "es", { sensitivity: "base" });
  function locations(list) {
    const map = new Map();
    list.forEach((p) => {
      const c = String(p.ciudad || "").trim() || "Other locations", z = String(p.zona || "").trim();
      if (!map.has(norm(c))) map.set(norm(c), { name: c, zones: new Map() });
      if (z && norm(z) !== norm(c)) map.get(norm(c)).zones.set(norm(z), z);
    });
    return [...map.values()].sort((a, b) => cmp(a.name, b.name))
      .map((g) => ({ name: g.name, zones: [...g.zones.values()].sort(cmp) }));
  }
  // Interpreta un texto suelto (enlaces antiguos ?zona=…) como ciudad o zona
  function resolveLoc(list, text) {
    const t = norm(text); if (!t) return { ciudad: "", zona: "" };
    for (const g of locations(list)) {
      if (norm(g.name) === t) return { ciudad: g.name, zona: "" };
      const z = g.zones.find((x) => norm(x) === t); if (z) return { ciudad: g.name, zona: z };
    }
    return { ciudad: "", zona: text };
  }
  const matchLoc = (p, sel) => (!sel.ciudad || norm(p.ciudad || "Other locations") === norm(sel.ciudad)) && (!sel.zona || norm(p.zona) === norm(sel.zona));
  const locLabel = (sel) => sel.zona ? sel.zona + (sel.ciudad ? ", " + sel.ciudad : "") : sel.ciudad || "";

  // Desplegable propio: «Todas las ubicaciones», ciudades en negrita y zonas debajo
  function locPicker(root, list, sel, onChange, loading) {
    const state = { ciudad: sel.ciudad || "", zona: sel.zona || "" };
    const groups = locations(list);
    const isOn = (c, z) => norm(state.ciudad) === norm(c) && norm(state.zona) === norm(z || "");
    root.innerHTML = `<button type="button" class="loc__btn" aria-haspopup="listbox" aria-expanded="false"><span class="loc__val"></span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></button>
      <div class="loc__panel" role="listbox">
        <button type="button" class="loc__all" data-c="" data-z="">All locations</button>
        ${groups.length ? groups.map((g) => `<button type="button" class="loc__city" role="option" data-c="${esc(g.name)}" data-z="">${esc(g.name)}</button>` +
          g.zones.map((z) => `<button type="button" class="loc__zone" role="option" data-c="${esc(g.name)}" data-z="${esc(z)}">${esc(z)}</button>`).join("")).join("")
          : `<p class="loc__empty">${loading ? "Loading locations…" : "No projects published yet."}</p>`}
      </div>`;
    const btn = root.querySelector(".loc__btn"), val = root.querySelector(".loc__val");
    const paint = () => {
      val.textContent = locLabel(state) || "All locations";
      val.classList.toggle("ph", !state.ciudad && !state.zona);
      root.querySelectorAll(".loc__panel button").forEach((b) => b.classList.toggle("on", isOn(b.dataset.c, b.dataset.z)));
    };
    const close = () => { root.classList.remove("open"); btn.setAttribute("aria-expanded", "false"); };
    btn.addEventListener("click", () => { const o = root.classList.toggle("open"); btn.setAttribute("aria-expanded", o); });
    root.querySelectorAll(".loc__panel button").forEach((b) => b.addEventListener("click", () => {
      state.ciudad = b.dataset.c; state.zona = b.dataset.z; paint(); close(); btn.focus();
      onChange && onChange({ ...state });
    }));
    document.addEventListener("click", (e) => { if (!root.contains(e.target)) close(); });
    root.addEventListener("keydown", (e) => { if (e.key === "Escape") { close(); btn.focus(); } });
    paint();
    return { get: () => ({ ...state }) };
  }
  const locQuery = (sel) => { const q = new URLSearchParams(); if (sel.ciudad) q.set("ciudad", sel.ciudad); if (sel.zona) q.set("zona", sel.zona); return q; };

  /* ---------- Mapa de proyectos (Leaflet + OpenStreetMap) ---------- */
  let leaflet = null;
  function loadLeaflet() {
    if (window.L) return Promise.resolve(window.L);
    if (leaflet) return leaflet;
    leaflet = new Promise((ok, ko) => {
      const css = document.createElement("link"); css.rel = "stylesheet";
      css.href = "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css"; document.head.appendChild(css);
      const s = document.createElement("script"); s.src = "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js";
      s.onload = () => ok(window.L); s.onerror = ko; document.head.appendChild(s);
    });
    return leaflet;
  }
  const hasPos = (p) => isFinite(parseFloat(p.lat)) && isFinite(parseFloat(p.lng)) && !(Number(p.lat) === 0 && Number(p.lng) === 0);
  async function projectMap(el, list) {
    const L = await loadLeaflet();
    const map = L.map(el, { scrollWheelZoom: true, wheelDebounceTime: 30, wheelPxPerZoomLevel: 80, zoomSnap: 0.5, zoomControl: true }).setView([-25.2867, -57.6], 12);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>',
    }).addTo(map);
    el.addEventListener("wheel", (e) => e.preventDefault(), { passive: false });
    const touch = matchMedia("(hover: none)").matches;
    const icon = L.divIcon({ className: "", html: '<span class="mk"><img src="/mark.png" alt=""></span>', iconSize: [46, 54], iconAnchor: [23, 54], popupAnchor: [0, -52] });
    const layer = L.layerGroup().addTo(map);
    function update(items) {
      layer.clearLayers();
      const pts = items.filter(hasPos);
      pts.forEach((p) => {
        const href = url(p), pr = priceLabel(p);
        const card = `<a class="mcard" href="${href}"><img src="${esc(cover(p, 600))}" alt=""><span><b>${esc(p.titulo || "Project")}</b><small>${esc(locLabel({ ciudad: p.ciudad, zona: p.zona }))}</small><em>${pr.pre ? esc(pr.pre) + " " : ""}${esc(pr.val)}</em></span></a>`;
        const m = L.marker([parseFloat(p.lat), parseFloat(p.lng)], { icon, title: p.titulo, keyboard: true, riseOnHover: true }).addTo(layer);
        m.bindPopup(card, { className: "mpop", closeButton: false, autoPan: true, offset: [0, 0] });
        let t;
        const keep = () => clearTimeout(t), later = () => { clearTimeout(t); t = setTimeout(() => m.closePopup(), 280); };
        if (!touch) {
          m.on("mouseover", () => { keep(); m.openPopup(); });
          m.on("mouseout", later);
          m.on("popupopen", (e) => { const n = e.popup.getElement(); n.addEventListener("mouseenter", keep); n.addEventListener("mouseleave", later); });
          m.on("click", () => { location.href = href; });
        } // en móvil: el primer toque abre la tarjeta y tocar la tarjeta abre la presentación
        m.on("keypress", (e) => { if (e.originalEvent.key === "Enter") location.href = href; });
      });
      if (pts.length === 1) map.setView([parseFloat(pts[0].lat), parseFloat(pts[0].lng)], 15);
      else if (pts.length > 1) map.fitBounds(L.latLngBounds(pts.map((p) => [parseFloat(p.lat), parseFloat(p.lng)])), { padding: [60, 60], maxZoom: 15 });
      setTimeout(() => map.invalidateSize(), 50);
      return pts.length;
    }
    update(list);
    return { map, update };
  }

  /* ---------- Comparador: datos de la intranet + análisis calculado ---------- */
  const firstNum = (s) => { const m = String(s ?? "").replace(/\./g, "").replace(",", ".").match(/\d+(\.\d+)?/); return m ? Number(m[0]) : NaN; };
  const num = (v) => (v === "" || v == null || isNaN(Number(v))) ? null : Number(v);
  // Supuestos del análisis (se explican en la página)
  const ASSUME = { gastosVenta: 0, gastosCompra: 0.03, vacancia: 1, admin: 0.08, impMant: 0.003, ipc: 0.035, prima: 10 };
  const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
  // «Q2 2029», «2T 2029», «diciembre 2027», «2028» → meses que faltan
  function monthsTo(txt) {
    const s = String(txt || "").toLowerCase(), y = s.match(/(20\d\d)/); if (!y) return null;
    let mo = 6; const q = s.match(/q\s*([1-4])|([1-4])\s*(?:t|º? ?trim)/);
    if (q) mo = Number(q[1] || q[2]) * 3;
    else { const i = MESES.findIndex((m) => s.includes(m)); if (i >= 0) mo = i + 1; else if (/(1|primer)\s*sem/.test(s)) mo = 6; else if (/(2|segundo)\s*sem/.test(s)) mo = 12; }
    const now = new Date(), d = (Number(y[1]) - now.getFullYear()) * 12 + (mo - (now.getMonth() + 1));
    return Math.max(0, d);
  }
  // Meses escritos en la intranet menos los meses pasados desde ese día (nunca por debajo de 0)
  function mesesRestantes(p) {
    const m = num(p.mesesEntrega);
    if (m == null) return monthsTo(p.entrega);
    if (p.mesesFijos) return m; // plazo fijo desde el pago: no baja con los meses
    const d = new Date(String(p.mesesEntregaDesde || "").slice(0, 7) + "-15T12:00:00"); if (isNaN(d)) return m;
    // baja 1 cada día 1 de mes (meses de calendario desde la fecha en que se escribió)
    const now = new Date(); const pas = (now.getFullYear() - d.getFullYear()) * 12 + (now.getMonth() - d.getMonth());
    return Math.max(0, m - Math.max(0, pas));
  }
  function analysis(p) {
    const P = num(p.precio), m2 = firstNum(p.superficie);
    const pm2 = num(p.precioM2) ?? (P && m2 > 0 ? Math.round(P / m2) : null);
    const zona = num(p.precioZonaM2), r = (num(p.revalAnual) ?? 0) / 100, meses = mesesRestantes(p);
    const a = { pm2, pm2Calc: num(p.precioM2) == null && pm2 != null, meses };
    if (pm2 && zona) a.descuento = (1 - pm2 / zona) * 100;
    if (P && pm2 && zona) {
      a.prima = num(p.primaObraNueva) ?? ASSUME.prima;
      a.valorEntrega = Math.round(P * (zona * (1 + a.prima / 100) / pm2) * Math.pow(1 + r, (meses || 0) / 12));
      const neta = a.valorEntrega * (1 - ASSUME.gastosVenta) - P;
      a.plusvalia = num(p.revalorizacion) ?? (neta / P) * 100;
      if (num(p.revalorizacion) != null) a.valorEntrega = Math.round(P * (1 + num(p.revalorizacion) / 100));   // plusvalía fijada a mano
    } else if (num(p.revalorizacion) != null) a.plusvalia = num(p.revalorizacion);
    if (a.plusvalia != null && meses > 0) a.plusAnual = (Math.pow(1 + a.plusvalia / 100, 12 / meses) - 1) * 100;
    const alqHoy = num(p.alquiler);
    const alq = alqHoy ? Math.round(alqHoy * Math.pow(1 + ASSUME.ipc, (meses || 0) / 12)) : null;   // alquiler a la entrega (sube con el IPC)
    if (alq) { a.alqHoy = alqHoy; a.alqEntrega = alq; }
    if (P && alq) {
      a.bruta = num(p.rentabilidad) ?? (alq * 12 / P) * 100;
      a.neta = ((alq * (12 - ASSUME.vacancia) * (1 - ASSUME.admin) - P * ASSUME.impMant) / (P * (1 + ASSUME.gastosCompra))) * 100;
      a.total = a.neta + r * 100;
      a.rentaTotal = Math.round(alq * (12 - ASSUME.vacancia) * (1 - ASSUME.admin) - P * ASSUME.impMant);
    } else if (num(p.rentabilidad) != null) a.bruta = num(p.rentabilidad);
    if (a.plusvalia != null && P) a.plusTotal = Math.round(P * a.plusvalia / 100);
    return a;
  }
  const clamp = (v) => Math.max(0, Math.min(100, v));
  const FIDE = { "Ambos (garantía y administración)": 50, "De garantía": 30, "De administración": 30, "No tiene": 0 };
  const PERMISO = { "Aprobado": 30, "En trámite": 15, "No consta": 0 };
  // Puntuaciones 0–100 para el gráfico de radar (null = sin dato)
  function scores(p) {
    const a = analysis(p), sc = {};
    sc.precio = a.descuento == null ? null : clamp(a.descuento / 30 * 100);
    sc.plusvalia = a.plusAnual == null ? null : clamp(a.plusAnual / 20 * 100);
    sc.renta = a.neta == null ? null : clamp((a.neta - 3) / 6 * 100);
    sc.entrega = a.meses == null ? null : clamp(100 - a.meses / 48 * 100);
    const e = num(p.entrada), c = num(p.cuotas);
    sc.pago = e == null && c == null ? null : ((e == null ? 50 : clamp((50 - e) / 40 * 100)) + (c == null ? 50 : clamp(c / 60 * 100))) / 2;
    const f = FIDE[p.fideicomiso], pe = PERMISO[p.permisoMunicipal], o = num(p.obrasEntregadas);
    sc.seguridad = f == null && pe == null && o == null ? null : (f || 0) + (pe || 0) + Math.min(o || 0, 4) * 5;
    return sc;
  }
  const RADAR = [["precio", "Price vs. area"], ["plusvalia", "Capital gain per year"], ["renta", "Net yield"], ["entrega", "Delivery time"], ["pago", "Ease of payment"], ["seguridad", "Security"]];

  const A = (k) => (p) => analysis(p)[k];
  const METRICS = [
    { g: "Price and market", k: "precio", label: "Price from", type: "money", better: "low" },
    { g: "Price and market", k: "precioM2", label: "Price per m²", unit: "US$/m²", type: "money", better: "low", fn: (p) => { const a = analysis(p); return { v: a.pm2, calc: a.pm2Calc }; } },
    { g: "Price and market", k: "precioZonaM2", label: "m² price of recently completed apartments in the area", unit: "US$/m²", type: "money" },
    { g: "Price and market", k: "descuento", label: "Discount compared with the area", unit: "%", type: "pct", better: "high", fn: A("descuento") },
    { g: "Estimated capital gain", k: "valorEntrega", label: "Estimated value at handover", type: "money", fn: A("valorEntrega") },
    { g: "Estimated capital gain", k: "plusvalia", label: "Capital gain up to handover", unit: "%", type: "pct", better: "high", fn: A("plusvalia") },
    { g: "Estimated capital gain", k: "plusAnual", label: "Capital gain per year", unit: "% a year", type: "pct", better: "high", fn: A("plusAnual") },
    { g: "Long-term rental", k: "alquiler", label: "Estimated rent", type: "text", fn: (p) => { const a = analysis(p); return { v: a.alqHoy ? `${money(a.alqHoy)}/month today · ${money(a.alqEntrega)}/month at handover` : "", calc: false }; } },
    { g: "Long-term rental", k: "bruta", label: "Gross yield", unit: "% a year", type: "pct", better: "high", fn: A("bruta") },
    { g: "Long-term rental", k: "neta", label: "Net yield", unit: "% a year", type: "pct", better: "high", fn: A("neta") },
    { g: "Long-term rental", k: "total", label: "Total return (rent + appreciation)", unit: "% a year", type: "pct", better: "high", fn: A("total") },
    { g: "Long-term rental", k: "expensas", label: "Estimated service charges", type: "text", fn: (p) => {
      const s = String(p.expensas ?? "").trim(); if (!s) return { v: "", calc: false };
      const t = /^\d+([.,]\d+)?$/.test(s) ? Number(s.replace(",", ".")).toLocaleString("en-GB", { maximumFractionDigits: 2 }) : s.replace(/(\d)\.(\d)/g, "$1,$2");
      return { v: t.replace(/\s*(us\$|\$|usd)?\s*(x|por|\/)?\s*m²?\s*$/i, "") + " US$/m² per month", calc: false };
    } },
    { g: "Estimated gain (unit at the \"from\" price)", k: "plusTotal", label: "Capital gain up to handover", type: "money", better: "high", fn: A("plusTotal") },
    { g: "Estimated gain (unit at the \"from\" price)", k: "rentaTotal", label: "Net income per year", type: "money", better: "high", fn: A("rentaTotal") },
    { g: "Payment terms", k: "entrada", label: "Deposit to reserve", unit: "% of the price", type: "pct", better: "low" },
    { g: "Payment terms", k: "cuotas", label: "Instalments during construction", unit: " months", type: "num", better: "high" },
    { g: "Payment terms", k: "contraEntrega", label: "Payment at handover", type: "text", fn: (p) => {
      const n = Number(String(p.contraEntrega ?? "").replace(",", "."));
      if (String(p.contraEntrega ?? "").trim() !== "" && n > 0) return { v: String(n).replace(".", ",") + " % of the price", calc: false };
      if (p.cuotas || p.entrada) return { v: "No final payment: fully paid with the last instalment", calc: false };
      return { v: "", calc: false };
    } },
    { g: "Construction and handover", k: "entrega", label: "Estimated handover", type: "text" },
    { g: "Construction and handover", k: "meses", label: "Months to handover", unit: " months", type: "num", better: "low", fn: A("meses") },
    { g: "Construction and handover", k: "avance", label: "Construction status", type: "text", fn: (p) => {
      const MES = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
      if (p.estadoObra === "Sin empezar") { const m = String(p.inicioObra || "").match(/(\d{4})-(\d{2})/); const q = String(p.inicioObra || "").match(/Q[1-4]\s*20\d\d/i); return { v: q ? "Construction starts: " + q[0].toUpperCase() : m ? "Construction starts: " + MES[Number(m[2]) - 1] + " " + m[1] : "Construction not started", calc: false }; }
      return { v: /obra$/.test(p.estadoObra || "") ? "Under construction" : "", calc: false };
    } },
    { g: "Construction and handover", k: "unidades", label: "Total units", type: "text" },
    { g: "Construction and handover", k: "disponibles", label: "Available units", type: "num" },
    { g: "Investment security", k: "fideicomiso", label: "Trust (fideicomiso)", help: "fideicomiso", type: "text", better: "rank", rank: { "Ambos (garantía y administración)": 2, "De garantía": 1, "De administración": 1, "No tiene": 0 } },
    { g: "Investment security", k: "permisoMunicipal", label: "Municipal building permit", type: "text", better: "rank", rank: { "Aprobado": 2, "En trámite": 1, "No consta": 0 } },
    { g: "Investment security", k: "obrasEntregadas", label: "Projects already delivered by the developer", type: "num", better: "high" },
    { g: "Investment security", k: "obrasEnConstruccion", label: "Developer's projects under construction or about to start", type: "num" },
    { g: "Area demand (2022 Census)", k: "demLectura", label: "Demand reading", help: "demanda", type: "text" },
    { g: "Area demand (2022 Census)", k: "demHabitantes", label: "District population", unit: " people", type: "num" },
    { g: "Area demand (2022 Census)", k: "demPersonas", label: "People per household", unit: " people", type: "num" },
    { g: "Product", k: "segmento", label: "Quality segment", type: "text", help: "segmento", better: "rank", rank: { AA: 5, A: 4, BBB: 3, BB: 2, B: 1 }, fn: (p) => ({ v: p.segmento ? p.segmento + (SEGMENTOS[p.segmento] ? " · " + SEGMENTOS[p.segmento] : "") : "", calc: false, r: p.segmento }) },
    { g: "Product", k: "servicios", label: "Services within 1 km", unit: " places", type: "num", better: "high", fn: (p) => { const n = servItems(p).length; return { v: n || "", calc: false }; } },
    { g: "Product", k: "superficie", label: "Floor area", unit: "m²", type: "text" },
    { g: "Product", k: "tipologias", label: "Unit types", type: "text" },
    { g: "Product", k: "alquilerTemporal", label: "Short-term rentals allowed (Airbnb)", type: "text" },
    { g: "Product", k: "seguridad24", label: "24/7 on-site security", type: "text", better: "rank", rank: { "Sí": 1, "No": 0 } },
    { g: "Product", k: "caracteristicas", label: "Amenities", type: "amen" },
  ];
  const metricValue = (p, m) => {
    if (m.fn) { const r = m.fn(p); return r && typeof r === "object" ? r : { v: r == null ? "" : Math.round(r * 10) / 10, calc: false }; }
    return { v: p[m.k], calc: false };
  };


  /* ---------- Segmento, ayudas y servicios a 1 km ---------- */
  const SEGMENTOS = { AA: "Premium+ quality", A: "Premium quality", BBB: "Mid-to-high quality", BB: "Mid-range quality", B: "Lower mid-range quality" };
  const HELP = {
    fideicomiso: "Fideicomiso de garantía: el terreno y la obra quedan a nombre de una fiduciaria (un banco o una entidad autorizada) que los protege como garantía de los compradores; si la desarrolladora no cumple, ese patrimonio responde ante ellos.\n\nFideicomiso de administración: el dinero de los compradores entra en una cuenta separada que gestiona la fiduciaria y solo se usa para construir el edificio, según avanza la obra.\n\nCon los dos, el proyecto tiene la máxima protección: el terreno y los fondos están separados de la desarrolladora.",
    demanda: "District population and people per household according to the INE 2022 Census.\\n\\nThe demand reading is an EReal PY assessment: it also takes into account rentals, people arriving from other cities and tourism, which the census does not measure.",
    segmento: "EReal PY quality scale:\\nAA · Premium+ quality\\nA · Premium quality\\nBBB · Mid-to-high quality\\nBB · Mid-range quality\\nB · Lower mid-range quality\\n\\nIt takes into account the building's finishes, materials and amenities.",
  };
  const GHELP = {
    "Product": "What you are buying: unit type, size, bedrooms and building amenities. Parking spaces do not count as an amenity.",
    "Price and market": "\"From\" price: the cheapest available unit on the current price list and its price per m².\\n\\nIt is compared with today's asking price per m² for recently completed apartments of the same segment in the area (InfoCasas listings). If the project is below it, you are buying at a discount to the market.",
    "Estimated capital gain": "Cuánto podría valer tu unidad el día de la entrega: el precio por m² de los pisos terminados de la zona, más un 10 % por ser obra nueva, actualizado con la subida anual de la zona hasta la entrega.\n\nPlusvalía = (valor a la entrega − precio de compra) ÷ precio de compra. Es una estimación de EReal PY, no una garantía.",
    "Long-term rental": "Alquiler mensual de hoy de pisos parecidos en la zona (anuncios de InfoCasas), actualizado con la inflación (3,5 % al año) hasta la entrega.\n\nRenta bruta = alquiler de 12 meses ÷ precio.\nRenta neta: descuenta 1 mes vacío al año, un 8 % de gestión del alquiler, un 0,3 % de impuesto inmobiliario y mantenimiento y un 3 % de gastos de compra.",
    "Estimated gain (unit at the \"from\" price)": "What you could earn in dollars with the unit at the \"from\" price: the capital gain up to handover and the net rental income for one year.",
    "Payment terms": "How much you pay to reserve, in how many instalments you pay during construction and how much at handover. The more is spread over instalments, the less money you tie up at the start.",
    "Construction and handover": "Construction status, start date and handover date. The months to handover update automatically every month: the fewer months, the sooner you start renting or selling.",
    "Investment security": "What protects your money: whether there is a trust (fideicomiso), whether the building has a municipal permit and the developer's track record (projects delivered and under construction).",
    "Area demand (2022 Census)": "District population and people per household according to the INE 2022 Census, with an EReal PY assessment of where rental and purchase demand comes from."
  };
  const gTipHTML = (g) => GHELP[g] ? `<button type="button" class="tip" aria-label="¿Cómo funciona?">?<span class="tip__b" role="tooltip">${esc(GHELP[g]).replace(/\n/g, "<br>")}</span></button>` : "";
  const tipHTML = (k) => HELP[k] ? `<button type="button" class="tip" aria-label="¿Qué significa?">?<span class="tip__b" role="tooltip">${esc(HELP[k]).replace(/\n/g, "<br>")}</span></button>` : "";
    // Las categorías llegan de los datos en español; aquí se muestran en el idioma de la página
  const SERV_LBL = { Transporte: "Transport", Ocio: "Leisure", Shopping: "Shopping", Restaurantes: "Restaurants", Hoteles: "Hotels", Supermercados: "Supermarkets", Bancos: "Banks", Salud: "Health", Educación: "Education" };
  const SERV_ICON = { Transporte: "🚌", Ocio: "🌳", Shopping: "🛍", Hoteles: "🏨", Restaurantes: "🍴", Supermercados: "🛒", Bancos: "🏦", Salud: "❤", Educación: "🎓" };
  const SERV_CATS = Object.keys(SERV_LBL), aDist = (d) => "{0} away".replace("{0}", d);
  /* ---------- Amenities: texto limpio y orden fijo por tipo ---------- */
  const AMEN_CATS = [
    ["🏊", /piscina|pileta|jacuzzi|hidromasaje/i], ["💪", /gym|gimnasio|fitness|crossfit/i], ["🧖", /sauna|spa|wellness|vapor/i],
    ["💻", /cowork|co-work|oficina|business/i], ["🔥", /quincho|parrill|barbacoa|bbq|gourmet|asador/i], ["☀️", /sol[aá]rium|deck|terraza|rooftop|azotea|mirador|sky/i],
    ["🌳", /jard[ií]n|verde|parque|huerta/i], ["🎮", /juego|kids|niñ|infantil|cine|media|lounge|sal[oó]n|sum\b|eventos|bar\b|resto/i],
    ["🧺", /lavander|laundry/i], ["🐾", /pet|mascota/i], ["🚗", /cochera|estacionamiento|parking|garaje/i], ["🛡️", /seguridad|monitoreo|vigilancia|cctv|control de acceso/i],
    ["⚡", /generador|energ|solar|carga/i], ["🛒", /local|comercial|minimarket|store|cajero/i], ["🔑", /dom[oó]tic|domotiz|smart|inteligente|bauler|dep[oó]sito/i],
  ];
  function amenities(p) {
    const raw = Array.isArray(p.caracteristicas) ? p.caracteristicas : String(p.caracteristicas || "").split(/\n|;/);
    const seen = new Set(), out = [];
    raw.forEach((t) => {
      t = String(t || "").replace(/\s+/g, " ").replace(/^[\s•·\-–—*]+/, "").replace(/[.;,\s]+$/, "").trim();
      if (!t) return;
      t = t.charAt(0).toLocaleUpperCase("en") + t.slice(1);
      if (/cochera|estacionamiento|parking|garaje|garage/i.test(t)) return;   // las cocheras no cuentan como amenity
      const k = norm(t); if (seen.has(k)) return; seen.add(k);
      let ci = AMEN_CATS.findIndex(([, re]) => re.test(t)); if (ci < 0) ci = AMEN_CATS.length;
      out.push({ t, ci, ic: (AMEN_CATS[ci] || ["✓"])[0] });
    });
    return out.sort((a, b) => a.ci - b.ci || a.t.localeCompare(b.t, "es"));
  }
  const amenHTML = (p) => { const a = amenities(p); return a.length ? `<ul class="amen">${a.map((x) => `<li><span class="amen__ic" aria-hidden="true">${x.ic}</span><span>${esc(x.t)}</span></li>`).join("")}</ul>` : ""; };
  const servItems = (p) => (p && p.servicios && Array.isArray(p.servicios.items)) ? p.servicios.items : [];
  // Todo lo que sale en «Qué hay cerca»: lugares a 1 km y hospitales de la zona. La cifra es la misma en todos los desplegables.
  const HOSP = "Hospitals and medical centres";
  const cercaItems = (p) => {
    const cerca = servItems(p); if (!cerca.length) return [];
    const med = (p.medicos || []).map(([n, d]) => ({ n, d, c: HOSP }));
    return med.concat(cerca.filter((x) => !med.some((m) => m.n === x.n)));
  };
  function servicesHTML(p, id) {
    const items = cercaItems(p); if (!items.length) return "";
    const dist = (d) => d < 995 ? Math.round(d / 10) * 10 + " m" : d <= 1000 ? "1 km" : (d / 1000).toLocaleString(document.documentElement.lang || "es", { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + " km";
    const cats = [HOSP].concat(SERV_CATS).filter((c) => items.some((x) => x.c === c));
    const tabs = [`<button type="button" class="on" data-c="">${"All"} (${items.length})</button>`].concat(cats.map((c) => `<button type="button" data-c="${esc(c)}">${esc(SERV_LBL[c] || c)} (${items.filter((x) => x.c === c).length})</button>`)).join("");
    const list = items.map((x) => `<div class="sv__i" data-c="${esc(x.c)}"><span class="sv__ic sv__ic--${x.c === HOSP ? 7 : SERV_CATS.indexOf(x.c)}">${x.c === HOSP ? "🏥" : SERV_ICON[x.c] || "•"}</span><span><b>${esc(x.n)}</b><small>${x.c === HOSP ? "" : esc(SERV_LBL[x.c] || x.c) + " · "}${aDist(dist(x.d))}</small></span></div>`).join("");
    return `<div class="sv" id="${id || "sv"}"><div class="sv__tabs">${tabs}</div><div class="sv__list">${list}</div><p class="sv__src">Named places within 1 km, according to © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors. Some shops may be missing.</p></div>`;
  }
  function servicesBind(root) {
    if (!root) return;
    root.querySelectorAll(".sv__tabs button").forEach((b) => b.addEventListener("click", () => {
      root.querySelectorAll(".sv__tabs button").forEach((x) => x.classList.toggle("on", x === b));
      const c = b.dataset.c; root.querySelectorAll(".sv__i").forEach((i) => { i.hidden = !!c && i.dataset.c !== c; });
    }));
  }
  Object.assign(window.EREAL, { norm, locations, resolveLoc, matchLoc, locLabel, locPicker, locQuery, loadLeaflet, projectMap, hasPos, METRICS, metricValue, firstNum, analysis, scores, RADAR, monthsTo, ASSUME, SEGMENTOS, HELP, tipHTML, GHELP, gTipHTML, servicesHTML, servicesBind, servItems, cercaItems, amenities, amenHTML });

  // Aplica automáticamente los textos al cargar cualquier página
  // esperar a que el resto de scripts de la página estén cargados antes de avisar (la copia guardada llega al instante)
  const domReady = document.readyState === "loading" ? new Promise((r) => document.addEventListener("DOMContentLoaded", r, { once: true })) : Promise.resolve();
  Promise.all([load(), domReady]).then(([c]) => {
    applySite(c.site || {});
    document.dispatchEvent(new CustomEvent("ereal:content", { detail: c }));
    // si se mostró la copia guardada, comprobar si hay cambios y repintar
    fetchLive().then((n) => {
      if (n === c || JSON.stringify(n) === JSON.stringify(c)) return;
      cache = Promise.resolve(n);
      if (document.getElementById("pd")) return;
      applySite(n.site || {});
      document.dispatchEvent(new CustomEvent("ereal:content", { detail: n }));
    });
  });
})();
