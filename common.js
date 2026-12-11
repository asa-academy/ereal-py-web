// ===== EReal PY · contenido editable compartido por todas las páginas =====
(() => {
  const WA = "595972900835";
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  // Texto enriquecido: párrafos separados por línea en blanco y **negrita**
  const rich = (t) => String(t ?? "").trim().split(/\n\s*\n/).map((p) =>
    "<p>" + esc(p).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/\n/g, "<br>") + "</p>").join("");

  const money = (n) => (n === null || n === undefined || n === "" || isNaN(Number(n))) ? "" :
    Number(n).toLocaleString("es-ES", { maximumFractionDigits: 0 }) + " €";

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
        <div class="lcard__top"><span>${esc(p.ref || "")}</span><b>${pr.pre ? `<small>${esc(pr.pre)}</small> ` : ""}${esc(pr.val)}</b></div>
        <h3>${esc(p.titulo)}</h3>
        <span class="lcard__zone">${esc([p.zona, p.ciudad].filter(Boolean).join(", "))}</span>
        <p>${esc(p.resumen || "")}</p>
        <div class="lcard__stats">${stats}</div>
      </div></a>`;
  };

  window.EREAL = { load, applySite, rich, esc, money, priceLabel, url, cover, wa, published, slideCard, newCard, listCard, WA };

  // Aplica automáticamente los textos al cargar cualquier página
  load().then((c) => {
    applySite(c.site || {});
    document.dispatchEvent(new CustomEvent("ereal:content", { detail: c }));
  });
})();
