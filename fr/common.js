// ===== EReal PY · contenido editable compartido por todas las páginas =====
(() => {
  const WA = "595972900835";
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  // Texto enriquecido: párrafos separados por línea en blanco y **negrita**
  const rich = (t) => String(t ?? "").trim().split(/\n\s*\n/).map((p) =>
    "<p>" + esc(p).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/\n/g, "<br>") + "</p>").join("");

  // Importes en dólares estadounidenses: «US$ 90.000»
  const money = (n, dec = 0) => (n === null || n === undefined || n === "" || isNaN(Number(n))) ? "" :
    "US$ " + Number(n).toLocaleString("fr-FR", { maximumFractionDigits: dec, minimumFractionDigits: 0, useGrouping: "always" });

  const priceLabel = (p) => {
    const m = money(p.precio);
    if (!m) return { pre: "", val: "Prix sur demande" };
    return { pre: p.precioPrefijo || "", val: m };
  };

  // Dirección de la ficha: el nombre del proyecto antes de los dos puntos («Torre Iberá: …» → torre-ibera)
  const slug = (p) => String(p.titulo || "").split(":")[0].normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || String(p.id);
  const url = (p) => "/fr/proyectos/" + slug(p);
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
      <div class="ncard__meta"><span><small>Livraison</small>${esc(p.entrega || "Nous consulter")}</span><span><small>Lots</small>${esc(p.unidades || "Nous consulter")}</span></div></div></a>`;
  };

  // Tarjeta del listado (página Comprar)
  const listCard = (p) => {
    const pr = priceLabel(p);
    const stats = [["Surface", p.superficie ? p.superficie + " m²" : ""], ["Chambres", p.dormitorios], ["Salles de bains", p.banos], ["Livraison", p.entrega]]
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
      const c = String(p.ciudad || "").trim() || "Autres emplacements", z = String(p.zona || "").trim();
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
  const matchLoc = (p, sel) => (!sel.ciudad || norm(p.ciudad || "Autres emplacements") === norm(sel.ciudad)) && (!sel.zona || norm(p.zona) === norm(sel.zona));
  const locLabel = (sel) => sel.zona ? sel.zona + (sel.ciudad ? ", " + sel.ciudad : "") : sel.ciudad || "";

  // Desplegable propio: «Todas las ubicaciones», ciudades en negrita y zonas debajo
  function locPicker(root, list, sel, onChange, loading) {
    const state = { ciudad: sel.ciudad || "", zona: sel.zona || "" };
    const groups = locations(list);
    const isOn = (c, z) => norm(state.ciudad) === norm(c) && norm(state.zona) === norm(z || "");
    root.innerHTML = `<button type="button" class="loc__btn" aria-haspopup="listbox" aria-expanded="false"><span class="loc__val"></span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></button>
      <div class="loc__panel" role="listbox">
        <button type="button" class="loc__all" data-c="" data-z="">Tous les emplacements</button>
        ${groups.length ? groups.map((g) => `<button type="button" class="loc__city" role="option" data-c="${esc(g.name)}" data-z="">${esc(g.name)}</button>` +
          g.zones.map((z) => `<button type="button" class="loc__zone" role="option" data-c="${esc(g.name)}" data-z="${esc(z)}">${esc(z)}</button>`).join("")).join("")
          : `<p class="loc__empty">${loading ? "Chargement des emplacements…" : "Aucun projet publié pour le moment."}</p>`}
      </div>`;
    const btn = root.querySelector(".loc__btn"), val = root.querySelector(".loc__val");
    const paint = () => {
      val.textContent = locLabel(state) || "Tous les emplacements";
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
        const card = `<a class="mcard" href="${href}"><img src="${esc(cover(p, 600))}" alt=""><span><b>${esc(p.titulo || "Projet")}</b><small>${esc(locLabel({ ciudad: p.ciudad, zona: p.zona }))}</small><em>${pr.pre ? esc(pr.pre) + " " : ""}${esc(pr.val)}</em></span></a>`;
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
  const RADAR = [["precio", "Prix vs. zone"], ["plusvalia", "Plus-value annuelle"], ["renta", "Revenu net"], ["entrega", "Délai de livraison"], ["pago", "Facilité de paiement"], ["seguridad", "Sécurité"]];

  const A = (k) => (p) => analysis(p)[k];
  const METRICS = [
    { g: "Prix et marché", k: "precio", label: "Prix à partir de", type: "money", better: "low" },
    { g: "Prix et marché", k: "precioM2", label: "Prix au m²", unit: "US$/m²", type: "money", better: "low", fn: (p) => { const a = analysis(p); return { v: a.pm2, calc: a.pm2Calc }; } },
    { g: "Prix et marché", k: "precioZonaM2", label: "Prix au m² des appartements récemment livrés dans la zone", unit: "US$/m²", type: "money" },
    { g: "Prix et marché", k: "descuento", label: "Remise par rapport à la zone", unit: "%", type: "pct", better: "high", fn: A("descuento") },
    { g: "Plus-value estimée", k: "valorEntrega", label: "Valeur estimée à la livraison", type: "money", fn: A("valorEntrega") },
    { g: "Plus-value estimée", k: "plusvalia", label: "Plus-value jusqu'à la livraison", unit: "%", type: "pct", better: "high", fn: A("plusvalia") },
    { g: "Plus-value estimée", k: "plusAnual", label: "Plus-value annuelle", unit: "% par an", type: "pct", better: "high", fn: A("plusAnual") },
    { g: "Location longue durée", k: "alquiler", label: "Loyer estimé", type: "text", fn: (p) => { const a = analysis(p); return { v: a.alqHoy ? `${money(a.alqHoy)}/mois aujourd'hui · ${money(a.alqEntrega)}/mois à la livraison` : "", calc: false }; } },
    { g: "Location longue durée", k: "bruta", label: "Rentabilité brute", unit: "% par an", type: "pct", better: "high", fn: A("bruta") },
    { g: "Location longue durée", k: "neta", label: "Rentabilité nette", unit: "% par an", type: "pct", better: "high", fn: A("neta") },
    { g: "Location longue durée", k: "total", label: "Rentabilité totale (loyer + revalorisation)", unit: "% par an", type: "pct", better: "high", fn: A("total") },
    { g: "Location longue durée", k: "expensas", label: "Charges estimées", type: "text", fn: (p) => {
      const s = String(p.expensas ?? "").trim(); if (!s) return { v: "", calc: false };
      const t = /^\d+([.,]\d+)?$/.test(s) ? Number(s.replace(",", ".")).toLocaleString("fr-FR", { maximumFractionDigits: 2 }) : s.replace(/(\d)\.(\d)/g, "$1,$2");
      return { v: t.replace(/\s*(us\$|\$|usd)?\s*(x|por|\/)?\s*m²?\s*$/i, "") + " US$/m² par mois", calc: false };
    } },
    { g: "Gain estimé (lot au prix « à partir de »)", k: "plusTotal", label: "Plus-value jusqu'à la livraison", type: "money", better: "high", fn: A("plusTotal") },
    { g: "Gain estimé (lot au prix « à partir de »)", k: "rentaTotal", label: "Revenu net annuel", type: "money", better: "high", fn: A("rentaTotal") },
    { g: "Modalités de paiement", k: "entrada", label: "Apport pour réserver", unit: "% du prix", type: "pct", better: "low" },
    { g: "Modalités de paiement", k: "cuotas", label: "Mensualités pendant les travaux", unit: " mois", type: "num", better: "high" },
    { g: "Modalités de paiement", k: "contraEntrega", label: "Paiement à la livraison", type: "text", fn: (p) => {
      const n = Number(String(p.contraEntrega ?? "").replace(",", "."));
      if (String(p.contraEntrega ?? "").trim() !== "" && n > 0) return { v: String(n).replace(".", ",") + " % du prix", calc: false };
      if (p.cuotas || p.entrada) return { v: "Pas de paiement final : soldé avec la dernière mensualité", calc: false };
      return { v: "", calc: false };
    } },
    { g: "Travaux et livraison", k: "entrega", label: "Livraison estimée", type: "text" },
    { g: "Travaux et livraison", k: "meses", label: "Mois jusqu'à la livraison", unit: " mois", type: "num", better: "low", fn: A("meses") },
    { g: "Travaux et livraison", k: "avance", label: "État des travaux", type: "text", fn: (p) => {
      const MES = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
      if (p.estadoObra === "Sin empezar") { const m = String(p.inicioObra || "").match(/(\d{4})-(\d{2})/); const q = String(p.inicioObra || "").match(/Q[1-4]\s*20\d\d/i); return { v: q ? "Début des travaux : " + q[0].toUpperCase() : m ? "Début des travaux : " + MES[Number(m[2]) - 1] + " " + m[1] : "Travaux non commencés", calc: false }; }
      return { v: /obra$/.test(p.estadoObra || "") ? "En construction" : "", calc: false };
    } },
    { g: "Travaux et livraison", k: "unidades", label: "Lots au total", type: "text" },
    { g: "Travaux et livraison", k: "disponibles", label: "Lots disponibles", type: "num" },
    { g: "Sécurité de l'investissement", k: "fideicomiso", label: "Fiducie (fideicomiso)", help: "fideicomiso", type: "text", better: "rank", rank: { "Ambos (garantía y administración)": 2, "De garantía": 1, "De administración": 1, "No tiene": 0 } },
    { g: "Sécurité de l'investissement", k: "permisoMunicipal", label: "Permis de construire municipal", type: "text", better: "rank", rank: { "Aprobado": 2, "En trámite": 1, "No consta": 0 } },
    { g: "Sécurité de l'investissement", k: "obrasEntregadas", label: "Projets déjà livrés par le promoteur", type: "num", better: "high" },
    { g: "Sécurité de l'investissement", k: "obrasEnConstruccion", label: "Projets du promoteur en construction ou à démarrer", type: "num" },
    { g: "Demande dans la zone (recensement 2022)", k: "demLectura", label: "Lecture de la demande", help: "demanda", type: "text" },
    { g: "Demande dans la zone (recensement 2022)", k: "demHabitantes", label: "Habitants du district", unit: " personnes", type: "num" },
    { g: "Demande dans la zone (recensement 2022)", k: "demPersonas", label: "Personnes par logement", unit: " personnes", type: "num" },
    { g: "Produit", k: "segmento", label: "Segment de qualité", type: "text", help: "segmento", better: "rank", rank: { AA: 5, A: 4, BBB: 3, BB: 2, B: 1 }, fn: (p) => ({ v: p.segmento ? p.segmento + (SEGMENTOS[p.segmento] ? " · " + SEGMENTOS[p.segmento] : "") : "", calc: false, r: p.segmento }) },
    { g: "Produit", k: "servicios", label: "Services à moins de 1 km", unit: " lieux", type: "num", better: "high", fn: (p) => { const n = servItems(p).length; return { v: n || "", calc: false }; } },
    { g: "Produit", k: "superficie", label: "Surface", unit: "m²", type: "text" },
    { g: "Produit", k: "tipologias", label: "Typologies", type: "text" },
    { g: "Produit", k: "alquilerTemporal", label: "Location saisonnière autorisée (Airbnb)", type: "text" },
    { g: "Produit", k: "seguridad24", label: "Sécurité sur place 24h/24, 7j/7", type: "text", better: "rank", rank: { "Sí": 1, "No": 0 } },
    { g: "Produit", k: "caracteristicas", label: "Équipements", type: "amen" },
  ];
  const metricValue = (p, m) => {
    if (m.fn) { const r = m.fn(p); return r && typeof r === "object" ? r : { v: r == null ? "" : Math.round(r * 10) / 10, calc: false }; }
    return { v: p[m.k], calc: false };
  };


  /* ---------- Segmento, ayudas y servicios a 1 km ---------- */
  const SEGMENTOS = { AA: "Qualité premium +", A: "Qualité premium", BBB: "Qualité moyenne / haute", BB: "Qualité moyenne", B: "Qualité moyenne basse" };
  const HELP = {
    fideicomiso: "Fideicomiso de garantía: el terreno y la obra quedan a nombre de una fiduciaria (un banco o una entidad autorizada) que los protege como garantía de los compradores; si la desarrolladora no cumple, ese patrimonio responde ante ellos.\n\nFideicomiso de administración: el dinero de los compradores entra en una cuenta separada que gestiona la fiduciaria y solo se usa para construir el edificio, según avanza la obra.\n\nCon los dos, el proyecto tiene la máxima protección: el terreno y los fondos están separados de la desarrolladora.",
    demanda: "Habitants et personnes par logement du district selon le recensement 2022 de l'INE.\\n\\nLa lecture de la demande est une évaluation d'EReal PY : elle tient aussi compte de la location, des personnes qui arrivent d'autres villes et du tourisme, que le recensement ne mesure pas.",
    segmento: "Échelle de qualité d'EReal PY :\\nAA · Qualité premium +\\nA · Qualité premium\\nBBB · Qualité moyenne / haute\\nBB · Qualité moyenne\\nB · Qualité moyenne basse\\n\\nElle tient compte des finitions, des matériaux et des équipements de l'immeuble.",
  };
  const GHELP = {
    "Produit": "Ce que vous achetez : type de lot, surface, chambres et équipements de l'immeuble. Les places de parking ne comptent pas comme équipement.",
    "Prix et marché": "Prix « à partir de » : le lot disponible le moins cher de la grille en vigueur et son prix au m².\\n\\nIl est comparé au prix demandé aujourd'hui au m² pour les appartements récemment livrés du même segment dans la zone (annonces InfoCasas). Si le projet est en dessous, vous achetez avec une remise par rapport au marché.",
    "Plus-value estimée": "Cuánto podría valer tu unidad el día de la entrega: el precio por m² de los pisos terminados de la zona, más un 10 % por ser obra nueva, actualizado con la subida anual de la zona hasta la entrega.\n\nPlusvalía = (valor a la entrega − precio de compra) ÷ precio de compra. Es una estimación de EReal PY, no una garantía.",
    "Location longue durée": "Alquiler mensual de hoy de pisos parecidos en la zona (anuncios de InfoCasas), actualizado con la inflación (3,5 % al año) hasta la entrega.\n\nRenta bruta = alquiler de 12 meses ÷ precio.\nRenta neta: descuenta 1 mes vacío al año, un 8 % de gestión del alquiler, un 0,3 % de impuesto inmobiliario y mantenimiento y un 3 % de gastos de compra.",
    "Gain estimé (lot au prix « à partir de »)": "Ce que vous pourriez gagner en dollars avec le lot au prix « à partir de » : la plus-value jusqu'à la livraison et le revenu locatif net d'une année.",
    "Modalités de paiement": "Combien vous payez à la réservation, en combien de mensualités pendant les travaux et combien à la remise des clés. Plus le paiement est étalé, moins vous immobilisez d'argent au départ.",
    "Travaux et livraison": "État des travaux, date de début et date de livraison. Les mois jusqu'à la livraison se mettent à jour chaque mois : moins il y en a, plus tôt vous pouvez louer ou vendre.",
    "Sécurité de l'investissement": "Ce qui protège votre argent : l'existence d'une fiducie, le permis de construire municipal et le parcours du promoteur (projets livrés et en construction).",
    "Demande dans la zone (recensement 2022)": "Habitants du district et personnes par logement selon le recensement 2022 de l'INE, avec une évaluation d'EReal PY de l'origine de la demande locative et d'achat."
  };
  const gTipHTML = (g) => GHELP[g] ? `<button type="button" class="tip" aria-label="¿Cómo funciona?">?<span class="tip__b" role="tooltip">${esc(GHELP[g]).replace(/\n/g, "<br>")}</span></button>` : "";
  const tipHTML = (k) => HELP[k] ? `<button type="button" class="tip" aria-label="¿Qué significa?">?<span class="tip__b" role="tooltip">${esc(HELP[k]).replace(/\n/g, "<br>")}</span></button>` : "";
    // Las categorías llegan de los datos en español; aquí se muestran en el idioma de la página
  const SERV_LBL = { Transporte: "Transports", Ocio: "Loisirs", Shopping: "Shopping", Restaurantes: "Restaurants", Hoteles: "Hôtels", Supermercados: "Supermarchés", Bancos: "Banques", Salud: "Santé", Educación: "Éducation" };
  const SERV_ICON = { Transporte: "🚌", Ocio: "🌳", Shopping: "🛍", Hoteles: "🏨", Restaurantes: "🍴", Supermercados: "🛒", Bancos: "🏦", Salud: "❤", Educación: "🎓" };
  const SERV_CATS = Object.keys(SERV_LBL), aDist = (d) => "à {0}".replace("{0}", d);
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
      t = t.charAt(0).toLocaleUpperCase("fr") + t.slice(1);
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
  const HOSP = "Hôpitaux et centres médicaux";
  const cercaItems = (p) => {
    const cerca = servItems(p); if (!cerca.length) return [];
    const med = (p.medicos || []).map(([n, d]) => ({ n, d, c: HOSP }));
    return med.concat(cerca.filter((x) => !med.some((m) => m.n === x.n)));
  };
  function servicesHTML(p, id) {
    const items = cercaItems(p); if (!items.length) return "";
    const dist = (d) => d < 995 ? Math.round(d / 10) * 10 + " m" : d <= 1000 ? "1 km" : (d / 1000).toLocaleString(document.documentElement.lang || "es", { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + " km";
    const cats = [HOSP].concat(SERV_CATS).filter((c) => items.some((x) => x.c === c));
    const tabs = [`<button type="button" class="on" data-c="">${"Tous"} (${items.length})</button>`].concat(cats.map((c) => `<button type="button" data-c="${esc(c)}">${esc(SERV_LBL[c] || c)} (${items.filter((x) => x.c === c).length})</button>`)).join("");
    const list = items.map((x) => `<div class="sv__i" data-c="${esc(x.c)}"><span class="sv__ic sv__ic--${x.c === HOSP ? 7 : SERV_CATS.indexOf(x.c)}">${x.c === HOSP ? "🏥" : SERV_ICON[x.c] || "•"}</span><span><b>${esc(x.n)}</b><small>${x.c === HOSP ? "" : esc(SERV_LBL[x.c] || x.c) + " · "}${aDist(dist(x.d))}</small></span></div>`).join("");
    return `<div class="sv" id="${id || "sv"}"><div class="sv__tabs">${tabs}</div><div class="sv__list">${list}</div><p class="sv__src">Lieux nommés à moins de 1 km, selon les contributeurs © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>. Certains commerces peuvent manquer.</p></div>`;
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
