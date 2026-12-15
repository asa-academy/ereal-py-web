// ===== EReal PY · contenido editable compartido por todas las páginas =====
(() => {
  const WA = "595972900835";
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  // Texto enriquecido: párrafos separados por línea en blanco y **negrita**
  const rich = (t) => String(t ?? "").trim().split(/\n\s*\n/).map((p) =>
    "<p>" + esc(p).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/\n/g, "<br>") + "</p>").join("");

  // Importes en dólares estadounidenses: «US$ 90.000»
  const money = (n, dec = 0) => (n === null || n === undefined || n === "" || isNaN(Number(n))) ? "" :
    "US$ " + Number(n).toLocaleString("es-ES", { maximumFractionDigits: dec, minimumFractionDigits: 0, useGrouping: "always" });

  const priceLabel = (p) => {
    const m = money(p.precio);
    if (!m) return { pre: "", val: "Consultar precio" };
    return { pre: p.precioPrefijo || "", val: m };
  };

  const url = (p) => (p.presentacion ? "/presentacion?p=" : "/propiedad?p=") + encodeURIComponent(p.id);
  const cover = (p, w) => {
    const f = (p.fotos && p.fotos[0]) || "/linen.jpg";
    return w && f.includes("images.pexels.com") ? f.replace(/w=\d+/, "w=" + w) : f;
  };
  const wa = (msg) => "https://wa.me/" + WA + "?text=" + encodeURIComponent(msg);

  let cache = null;
  async function load() {
    if (cache) return cache;
    cache = (async () => {
      const base = await fetch("/content.json", { cache: "no-store" }).then((r) => r.json()).catch(() => ({ site: {}, properties: [] }));
      try {
        const r = await fetch("/api/content", { cache: "no-store" });
        if (r.ok) {
          const live = await r.json();
          if (live && Array.isArray(live.properties)) return { site: { ...(live.site || {}) }, properties: live.properties };
        }
      } catch (e) {}
      return base;
    })();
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
      } else if (t === "rich") el.innerHTML = rich(v);
      else el.textContent = v;
    });
  }

  const published = (list) => (list || []).filter((p) => p.publicada !== false);

  // Tarjeta grande del carrusel (portada)
  const slideCard = (p) => {
    const pr = priceLabel(p);
    return `<a href="${url(p)}" class="pcard"><img src="${esc(cover(p, 1000))}" alt="${esc(p.titulo)}" loading="lazy">
      <span class="pcard__city">${esc(p.zona || p.ciudad)}</span>
      ${p.estado ? `<span class="pcard__badge">${esc(p.estado)}</span>` : ""}
      <span class="pcard__info"><b>${pr.pre ? esc(pr.pre) + " " : ""}${esc(pr.val)}</b><em>${esc(p.titulo)}</em></span></a>`;
  };

  // Tarjeta de obra nueva (portada)
  const newCard = (p) => {
    const pr = priceLabel(p);
    return `<a href="${url(p)}" class="ncard"><div class="ncard__img"><img src="${esc(cover(p, 800))}" alt="" loading="lazy">
      ${p.estado ? `<span class="pcard__badge">${esc(p.estado)}</span>` : ""}
      <span class="ncard__price"><small>${esc(pr.pre)}</small>${esc(pr.val)}</span></div>
      <div class="ncard__body"><span class="ncard__zone">${esc([p.ciudad, p.zona].filter(Boolean).join(", "))}</span>
      <h3>${esc(p.titulo)}</h3>
      <div class="ncard__meta"><span><small>Entrega</small>${esc(p.entrega || "Consultar")}</span><span><small>Unidades</small>${esc(p.unidades || "Consultar")}</span></div></div></a>`;
  };

  // Tarjeta del listado (página Comprar)
  const listCard = (p) => {
    const pr = priceLabel(p);
    const stats = [["Superficie", p.superficie ? p.superficie + " m²" : ""], ["Dormitorios", p.dormitorios], ["Baños", p.banos], ["Entrega", p.entrega]]
      .filter((s) => s[1]).slice(0, 3)
      .map((s) => `<span><small>${s[0]}</small><b>${esc(s[1])}</b></span>`).join("");
    return `<a href="${url(p)}" class="lcard">
      <div class="lcard__img"><img src="${esc(cover(p, 800))}" alt="${esc(p.titulo)}" loading="lazy">${p.estado ? `<span class="pcard__badge">${esc(p.estado)}</span>` : ""}</div>
      <div class="lcard__body">
        <div class="lcard__top"><span>${esc(p.tipo || "")}</span><b>${pr.pre ? `<small>${esc(pr.pre)}</small> ` : ""}${esc(pr.val)}</b></div>
        <h3>${esc(p.titulo)}</h3>
        <span class="lcard__zone">${esc([p.zona, p.ciudad].filter(Boolean).join(", "))}</span>
        <p>${esc(p.resumen || "")}</p>
        <div class="lcard__stats">${stats}</div>
      </div></a>`;
  };

  window.EREAL = { load, applySite, rich, esc, money, priceLabel, url, cover, wa, published, slideCard, newCard, listCard, WA };


  /* ---------- Ubicaciones: ciudad (negrita) y sus zonas, en orden alfabético ---------- */
  const norm = (s) => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").trim().toLowerCase();
  const cmp = (a, b) => a.localeCompare(b, "es", { sensitivity: "base" });
  function locations(list) {
    const map = new Map();
    list.forEach((p) => {
      const c = String(p.ciudad || "").trim() || "Otras ubicaciones", z = String(p.zona || "").trim();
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
  const matchLoc = (p, sel) => (!sel.ciudad || norm(p.ciudad || "Otras ubicaciones") === norm(sel.ciudad)) && (!sel.zona || norm(p.zona) === norm(sel.zona));
  const locLabel = (sel) => sel.zona ? sel.zona + (sel.ciudad ? ", " + sel.ciudad : "") : sel.ciudad || "";

  // Desplegable propio: «Todas las ubicaciones», ciudades en negrita y zonas debajo
  function locPicker(root, list, sel, onChange) {
    const state = { ciudad: sel.ciudad || "", zona: sel.zona || "" };
    const groups = locations(list);
    const isOn = (c, z) => norm(state.ciudad) === norm(c) && norm(state.zona) === norm(z || "");
    root.innerHTML = `<button type="button" class="loc__btn" aria-haspopup="listbox" aria-expanded="false"><span class="loc__val"></span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></button>
      <div class="loc__panel" role="listbox">
        <button type="button" class="loc__all" data-c="" data-z="">Todas las ubicaciones</button>
        ${groups.length ? groups.map((g) => `<button type="button" class="loc__city" role="option" data-c="${esc(g.name)}" data-z="">${esc(g.name)}</button>` +
          g.zones.map((z) => `<button type="button" class="loc__zone" role="option" data-c="${esc(g.name)}" data-z="${esc(z)}">${esc(z)}</button>`).join("")).join("")
          : `<p class="loc__empty">Aún no hay proyectos publicados.</p>`}
      </div>`;
    const btn = root.querySelector(".loc__btn"), val = root.querySelector(".loc__val");
    const paint = () => {
      val.textContent = locLabel(state) || "Todas las ubicaciones";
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
    const map = L.map(el, { scrollWheelZoom: false, zoomControl: true }).setView([-25.2867, -57.6], 12);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>',
    }).addTo(map);
    el.addEventListener("click", () => map.scrollWheelZoom.enable(), { once: true });
    const touch = matchMedia("(hover: none)").matches;
    const icon = L.divIcon({ className: "", html: '<span class="mk"><img src="/mark.png" alt=""></span>', iconSize: [46, 54], iconAnchor: [23, 54], popupAnchor: [0, -52] });
    const layer = L.layerGroup().addTo(map);
    function update(items) {
      layer.clearLayers();
      const pts = items.filter(hasPos);
      pts.forEach((p) => {
        const href = url(p), pr = priceLabel(p);
        const card = `<a class="mcard" href="${href}"><img src="${esc(cover(p, 600))}" alt=""><span><b>${esc(p.titulo || "Proyecto")}</b><small>${esc(locLabel({ ciudad: p.ciudad, zona: p.zona }))}</small><em>${pr.pre ? esc(pr.pre) + " " : ""}${esc(pr.val)}</em></span></a>`;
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

  /* ---------- Métricas del comparador (se rellenan en la intranet) ---------- */
  const METRICS = [
    { k: "precio", label: "Precio desde", unit: "US$", type: "money", better: "low" },
    { k: "precioM2", label: "Precio por m²", unit: "US$/m²", type: "money", better: "low", calc: true },
    { k: "superficie", label: "Superficie", unit: "m²", type: "text" },
    { k: "tipologias", label: "Tipologías", type: "text" },
    { k: "entrega", label: "Entrega estimada", type: "text" },
    { k: "avance", label: "Avance de obra", unit: "%", type: "pct", better: "high" },
    { k: "entrada", label: "Entrada para reservar", unit: "% del precio", type: "pct", better: "low" },
    { k: "cuotas", label: "Cuotas durante la obra", unit: "meses", type: "num", better: "high" },
    { k: "contraEntrega", label: "Pago a la entrega", unit: "% del precio", type: "pct" },
    { k: "alquiler", label: "Alquiler estimado", unit: "US$/mes", type: "money", better: "high" },
    { k: "rentabilidad", label: "Rentabilidad bruta estimada", unit: "% anual", type: "pct", better: "high" },
    { k: "revalorizacion", label: "Revalorización estimada a la entrega", unit: "%", type: "pct", better: "high" },
    { k: "expensas", label: "Expensas estimadas", unit: "US$/m² al mes", type: "money", dec: 2, better: "low" },
    { k: "unidades", label: "Unidades totales", type: "text" },
    { k: "disponibles", label: "Unidades disponibles", type: "num" },
    { k: "alquilerTemporal", label: "Permite alquiler temporal (Airbnb)", type: "text" },
    { k: "fideicomiso", label: "Fideicomiso", type: "text", better: "rank", rank: { "Ambos (garantía y administración)": 2, "De garantía": 1, "De administración": 1, "No tiene": 0 } },
    { k: "desarrolladora", label: "Desarrolladora", type: "text" },
    { k: "caracteristicas", label: "Amenities", type: "list" },
  ];
  const firstNum = (s) => { const m = String(s ?? "").replace(/\./g, "").replace(",", ".").match(/\d+(\.\d+)?/); return m ? Number(m[0]) : NaN; };
  // US$/m² calculado si no se ha escrito: precio desde ÷ superficie mínima
  const metricValue = (p, m) => {
    let v = p[m.k], calc = false;
    if (m.k === "precioM2" && (v === "" || v == null) && Number(p.precio) > 0 && firstNum(p.superficie) > 0) { v = Math.round(Number(p.precio) / firstNum(p.superficie)); calc = true; }
    return { v, calc };
  };

  Object.assign(window.EREAL, { norm, locations, resolveLoc, matchLoc, locLabel, locPicker, locQuery, loadLeaflet, projectMap, hasPos, METRICS, metricValue, firstNum });

  // Aplica automáticamente los textos al cargar cualquier página
  load().then((c) => {
    applySite(c.site || {});
    document.dispatchEvent(new CustomEvent("ereal:content", { detail: c }));
  });
})();
