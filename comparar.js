// ===== Comparador de proyectos (versión con análisis, gráficos e informe) =====
(() => {
  const E = window.EREAL, $ = (s) => document.querySelector(s);
  const params = new URLSearchParams(location.search);
  const COLORS = ["#FF4D3D", "#0B1F3A", "#3D8BD9"];
  let all = [], picks = [];

  const pct = (v, d = 1) => Number(v).toLocaleString("es-ES", { maximumFractionDigits: d }) + " %";
  const fmt = (m, v) => {
    if (v === "" || v === null || v === undefined || (Array.isArray(v) && !v.length)) return null;
    if (m.type === "money") return isNaN(Number(v)) ? E.esc(v) : E.money(v, m.dec || 0) + (m.unit === "US$/m²" ? "/m²" : m.unit === "US$/mes" ? "/mes" : m.unit === "US$/m² al mes" ? "/m² al mes" : "");
    if (m.type === "pct") return isNaN(Number(v)) ? E.esc(v) : pct(v);
    if (m.type === "num" && v !== "" && !isNaN(Number(v))) return Number(v).toLocaleString("es-ES", { maximumFractionDigits: 1 });
    if (m.type === "amen") return E.amenHTML({ caracteristicas: v }) || null;
    if (m.type === "list") return `<span class="cmp__chips">${(Array.isArray(v) ? v : String(v).split(/\n|,/)).map((s) => s.trim()).filter(Boolean).map((s) => `<span>${E.esc(s)}</span>`).join("")}</span>`;
    if (m.k === "superficie" && !/m²|m2/.test(v)) return E.esc(v) + " m²";
    return E.esc(v);
  };
  const short = (t) => { t = String(t || "Proyecto").split(/[:·–-]/)[0].trim(); return t.length > 22 ? t.slice(0, 21) + "…" : t; };

  /* ---------- Tipologías ---------- */
  const TIPOS = [["mono", "Monoambiente"], ["d1", "1 dormitorio"], ["d2", "2 dormitorios"], ["d3", "3 dormitorios"]];
  const TNAME = Object.fromEntries(TIPOS);
  let tipo = params.has("t") ? (params.get("t") || null) : undefined, tipoUser = params.has("t");   // null = unidad más económica; undefined = elegir sola
  const hasT = (p, k) => { const t = p.tipos && p.tipos[k]; return !!(t && Number(t.precio) > 0); };
  const cheapT = (p) => TIPOS.map(([k]) => k).filter((k) => hasT(p, k)).sort((a, b) => Number(p.tipos[a].precio) - Number(p.tipos[b].precio))[0];
  function applyT(p, k, label) {
    const t = p.tipos[k], pr = Number(t.precio), m2 = Number(String(t.m2 || "").replace(",", "."));
    return { ...p, precio: pr, precioM2: m2 > 0 ? Math.round(pr / m2) : p.precioM2, superficie: m2 > 0 ? String(t.m2) : p.superficie,
      disponibles: t.disp !== "" && t.disp != null ? t.disp : p.disponibles, precioZonaM2: Number(t.zona) || p.precioZonaM2,
      alquiler: Number(t.alq) || "", rentabilidad: "", revalorizacion: (t.plus !== "" && t.plus != null && !isNaN(Number(t.plus))) ? Number(t.plus) : p.revalorizacion, tipologias: label };
  }
  function view(p) {
    if (!tipo) { const k = cheapT(p); return k ? applyT(p, k, TNAME[k] + " (la más económica)") : p; }
    if (!hasT(p, tipo)) return { ...p, _noTipo: TNAME[tipo], precio: null, precioM2: "", alquiler: "", rentabilidad: "", revalorizacion: "", superficie: "", disponibles: "" };
    return applyT(p, tipo, TNAME[tipo]);
  }
  function tabs(sel) {
    const avail = TIPOS.filter(([k]) => sel.some((p) => hasT(p, k)));
    if (!avail.length) return "";
    const b = (k, lab, n) => `<button type="button" class="tpTab${(tipo || "") === k ? " on" : ""}" data-tp="${k}">${lab}${n != null ? `<small>${n}/${sel.length}</small>` : ""}</button>`;
    return `<div class="tpBar"><span class="tpBar__l">Comparar por tipología</span><div class="tpBar__t">${b("", "Más económica", null)}${avail.map(([k, l]) => b(k, l, sel.filter((p) => hasT(p, k)).length)).join("")}</div></div>`;
  }

  /* ---------- Resumen: lo importante en 10 segundos ---------- */
  function summary(sel) {
    return `<div class="cmpSum">${sel.map((p, i) => {
      if (p._noTipo) return `<article class="cmpSum__c cmpSum__c--na" style="--c:${COLORS[i]}"><header><i></i><b>${E.esc(p.titulo)}</b><small>${E.esc(E.locLabel({ ciudad: p.ciudad, zona: p.zona }))}</small></header><p class="cmpSum__na">Este proyecto no tiene ${E.esc(p._noTipo.toLowerCase())}.</p>${E.servItems(p).length ? `<button type="button" class="svBtn" data-sv="${E.esc(p.id)}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-7-6.3-7-11a7 7 0 0 1 14 0c0 4.7-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/></svg>Qué hay cerca<span>${E.servItems(p).length} lugares a 1 km</span></button>` : `<span class="svBtn--none"></span>`}</article>`;
      const a = E.analysis(p), pr = E.priceLabel(p);
      const kpi = (lab, val, sub) => `<div class="cmpSum__k"><span>${lab}</span><b>${val ?? '<i class="na">Sin dato</i>'}</b>${sub ? `<small>${sub}</small>` : ""}</div>`;
      return `<article class="cmpSum__c" style="--c:${COLORS[i]}">
        <header><i></i><b>${E.esc(p.titulo)}</b><small>${E.esc(E.locLabel({ ciudad: p.ciudad, zona: p.zona }))}</small></header>
        <div class="cmpSum__g">
          ${kpi("Inviertes desde", pr.val ? pr.val : null, a.pm2 ? E.money(a.pm2) + "/m²" : "")}
          ${kpi("Valor estimado a la entrega", a.valorEntrega ? E.money(a.valorEntrega) : null, a.meses != null ? "en " + a.meses + " meses" : "")}
          ${kpi("Plusvalía estimada", a.plusvalia != null ? (a.plusvalia >= 0 ? "+" : "") + pct(a.plusvalia, a.plusvalia % 1 !== 0 && Math.abs(a.plusvalia * 10 - Math.round(a.plusvalia * 10)) < 1e-9 ? 1 : 0) : null, a.plusAnual != null ? pct(a.plusAnual) + " al año" : "")}
          ${kpi("Renta neta en alquiler", a.neta != null ? pct(a.neta) : null, a.bruta != null ? "bruta " + pct(a.bruta) : "larga duración")}
        </div>${E.servItems(p).length ? `<button type="button" class="svBtn" data-sv="${E.esc(p.id)}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-7-6.3-7-11a7 7 0 0 1 14 0c0 4.7-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/></svg>Qué hay cerca<span>${E.servItems(p).length} lugares a 1 km</span></button>` : `<span class="svBtn--none"></span>`}</article>`;
    }).join("")}</div>`;
  }
  function svModal(id) {
    const p = all.find((x) => x.id === id); if (!p) return;
    let m = document.getElementById("svm");
    if (!m) { m = document.createElement("div"); m.id = "svm"; m.className = "svm"; document.body.appendChild(m); }
    m.innerHTML = `<div class="svm__bg"></div><div class="svm__box" role="dialog" aria-label="Qué hay cerca"><button type="button" class="svm__x" aria-label="Cerrar">×</button><h3>Qué hay cerca</h3><p class="svm__sub">${E.esc(p.titulo)} · lugares a menos de 1 km</p>${E.servicesHTML(p, "svm-l")}</div>`;
    m.hidden = false; document.body.style.overflow = "hidden";
    E.servicesBind(document.getElementById("svm-l"));
    const close = () => { m.hidden = true; document.body.style.overflow = ""; };
    m.querySelector(".svm__bg").onclick = m.querySelector(".svm__x").onclick = close;
    document.addEventListener("keydown", function esc(e) { if (e.key === "Escape") { close(); document.removeEventListener("keydown", esc); } });
  }
  document.addEventListener("click", (e) => { const b = e.target.closest && e.target.closest("[data-sv]"); if (b) { e.preventDefault(); svModal(b.dataset.sv); } });

  /* ---------- Gráfico de radar: perfil de cada proyecto ---------- */
  function radar(sel) {
    const W = 460, H = 400, cx = W / 2, cy = 200, R = 140, n = E.RADAR.length;
    const pt = (i, v) => { const ang = -Math.PI / 2 + i * 2 * Math.PI / n; return [cx + Math.cos(ang) * R * v / 100, cy + Math.sin(ang) * R * v / 100]; };
    let g = "";
    [25, 50, 75, 100].forEach((lv) => { g += `<polygon points="${E.RADAR.map((_, i) => pt(i, lv).join(",")).join(" ")}" fill="none" stroke="#D5DDE8" stroke-width="1"/>`; });
    E.RADAR.forEach(([, lab], i) => {
      const [x, y] = pt(i, 100), [lx, ly] = pt(i, 122);
      g += `<line x1="${cx}" y1="${cy}" x2="${x}" y2="${y}" stroke="#D5DDE8"/>`;
      g += `<text x="${lx}" y="${ly + 4}" text-anchor="${Math.abs(lx - cx) < 5 ? "middle" : lx > cx ? "start" : "end"}" class="rd__l">${lab}</text>`;
    });
    sel.forEach((p, k) => {
      const sc = E.scores(p);
      const pts = E.RADAR.map(([key], i) => pt(i, sc[key] ?? 0).join(",")).join(" ");
      g += `<polygon points="${pts}" fill="${COLORS[k]}" fill-opacity=".16" stroke="${COLORS[k]}" stroke-width="2.5" stroke-linejoin="round"/>`;
      E.RADAR.forEach(([key], i) => { if (sc[key] != null) { const [x, y] = pt(i, sc[key]); g += `<circle cx="${x}" cy="${y}" r="4" fill="${COLORS[k]}"/>`; } });
    });
    const missing = sel.map((p) => { const sc = E.scores(p); const m = E.RADAR.filter(([k]) => sc[k] == null).map(([, l]) => l.toLowerCase()); return m.length ? `${short(p.titulo)}: ${m.join(", ")}` : ""; }).filter(Boolean);
    return `<div class="cmpViz__card"><h3>Perfil de cada proyecto</h3><p class="cmpViz__sub">Cuanto más grande la figura, mejor. Puntuación de 0 a 100 en cada eje.</p>
      <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Gráfico de radar comparando ${sel.map((p) => p.titulo).join(", ")}">${g}</svg>
      ${legend(sel)}${missing.length ? `<p class="cmpViz__miss">Sin dato (cuenta como 0): ${E.esc(missing.join(" · "))}</p>` : ""}</div>`;
  }

  /* ---------- Gráfico de barras: ganancia estimada de la unidad al precio desde ---------- */
  function bars(sel) {
    const groups = [["plusTotal", "Plusvalía hasta la entrega"], ["rentaTotal", "Renta neta al año (alquiler)"]];
    const vals = sel.map((p) => E.analysis(p));
    const max = Math.max(1, ...vals.flatMap((a) => groups.map(([k]) => a[k] || 0)));
    const W = 460, L = 0, bw = 300, bh = 22, gap = 8;
    let y = 10, g = "";
    groups.forEach(([k, lab]) => {
      g += `<text x="${L}" y="${y + 12}" class="br__g">${lab}</text>`; y += 24;
      sel.forEach((p, i) => {
        const v = vals[i][k], w = v ? Math.max(3, (v / max) * bw) : 0;
        g += `<rect x="${L}" y="${y}" width="${bw}" height="${bh}" rx="5" fill="#EEF2F7"/>`;
        if (v) g += `<rect x="${L}" y="${y}" width="${w}" height="${bh}" rx="5" fill="${COLORS[i]}"/>`;
        g += `<text x="${L + bw + 10}" y="${y + 16}" class="br__v">${v ? E.money(v) : "Sin dato"}</text>`;
        y += bh + gap;
      });
      y += 14;
    });
    return `<div class="cmpViz__card"><h3>Ganancia estimada de la inversión</h3><p class="cmpViz__sub">${tipo ? "Estimación en dólares para el " + TNAME[tipo].toLowerCase() + " más económico de cada proyecto." : "Estimación en dólares para la unidad al precio «desde» de cada proyecto."}</p>
      <svg viewBox="0 0 ${W} ${y}" role="img" aria-label="Gráfico de barras: plusvalía y renta estimadas en dólares">${g}</svg>${legend(sel)}</div>`;
  }
  const legend = (sel) => `<ul class="cmpViz__lg">${sel.map((p, i) => `<li><i style="background:${COLORS[i]}"></i>${E.esc(short(p.titulo))}</li>`).join("")}</ul>`;

  /* ---------- Tabla agrupada ---------- */
  function table(sel) {
    const head = sel.map((p, i) => `<td class="cmp__head" style="--c:${COLORS[i]}"><div class="cmp__headImg"><img src="${E.esc(E.cover(p, 800))}" alt="">${E.cardLogo(p)}</div><b>${E.esc(p.titulo)}</b><small>${E.esc(E.locLabel({ ciudad: p.ciudad, zona: p.zona }))}</small><a href="${E.url(p)}">Ver presentación</a>${E.servItems(p).length ? `<button type="button" class="svBtn svBtn--s" data-sv="${E.esc(p.id)}">📍 Qué hay cerca (${E.servItems(p).length})</button>` : ""}</td>`).join("");
    let lastG = "", rows = "";
    E.METRICS.forEach((m) => {
      const vals = sel.map((p) => E.metricValue(p, m));
      if (vals.every((x) => fmt(m, x.v) === null)) return;
      if (m.g !== lastG) { rows += `<tr class="cmp__grp"><th colspan="${sel.length + 1}">${E.esc(m.g)}${E.gTipHTML ? E.gTipHTML(m.g) : ""}</th></tr>`; lastG = m.g; }
      let best = -1;
      if (m.better === "rank") {
        const sc = vals.map((x) => m.rank[x.r ?? x.v] ?? null), ok = sc.filter((n) => n !== null), top = Math.max(...ok);
        if (ok.length >= 2 && sc.filter((n) => n === top).length === 1) best = sc.indexOf(top);
      } else if (m.better) {
        const nums = vals.map((x) => (x.v === "" || x.v == null || isNaN(Number(x.v))) ? null : Number(x.v));
        const ok = nums.filter((n) => n !== null);
        if (ok.length >= 2 && new Set(ok).size > 1) best = nums.indexOf(m.better === "low" ? Math.min(...ok) : Math.max(...ok));
      }
      const cells = vals.map((x, i) => {
        const f = fmt(m, x.v);
        return `<td>${f === null ? '<span class="cmp__v na">Sin dato</span>' : `<span class="cmp__v">${f}</span>${x.calc || (m.fn && !["precioM2", "servicios", "segmento"].includes(m.k) && m.type !== "text") ? ' <span class="cmp__calc">calculado</span>' : ""}${i === best ? '<span class="best">Mejor</span>' : ""}`}</td>`;
      }).join("");
      rows += `<tr><th scope="row">${E.esc(m.label)}${m.help ? E.tipHTML(m.help) : ""}${m.unit && (m.type === "pct" || m.type === "num") ? `<small>${E.esc(m.unit)}</small>` : ""}</th>${cells}</tr>`;
    });
    return `<div class="cmp__wrap"><table class="cmp__t"><thead><tr><th></th>${head}</tr></thead><tbody>${rows}</tbody></table></div>`;
  }

  function method(sel) {
    const A = E.ASSUME, fuentes = [...new Set(sel.map((p) => (p.fuenteDatos || "").trim()).filter(Boolean))];
    return `<details class="cmpMeth" open><summary>Cómo calculamos estas cifras</summary>
      <ul>
        <li><b>Valor a la entrega:</b> m² de pisos terminados recientes (a estrenar o de menos de 5 años) del mismo segmento y tipología en la zona, más una prima de obra nueva (por defecto ${A.prima} %) por mejores calidades y amenities, actualizado con la subida anual estimada hasta la entrega (por defecto 4,5 %: inflación objetivo del BCP del 3,5 % más el crecimiento real de la zona).</li>
        <li><b>Plusvalía:</b> valor estimado a la entrega menos el precio de compra (sin descontar gastos de reventa).</li>
        <li><b>Alquiler:</b> alquiler mediano de larga duración de esa tipología en la zona, actualizado con la inflación (${(A.ipc * 100).toLocaleString("es-ES")} % al año, objetivo del BCP) hasta la fecha de entrega, que es cuando empieza a cobrarse.</li>
        <li><b>Rentabilidad neta del alquiler:</b> descuenta ${A.vacancia} mes sin inquilino al año, ${A.admin ? A.admin * 100 + " % de gestión del alquiler, " : ""}un ${(A.impMant * 100).toLocaleString("es-ES")} % del valor para impuesto inmobiliario y mantenimiento, y suma un ${A.gastosCompra * 100} % de gastos de compra a la inversión.</li>
        <li><b>Rentabilidad total:</b> renta neta más la subida anual estimada de la zona.</li>
      </ul>
      <p>${fuentes.length ? "Datos de mercado: " + E.esc(fuentes.join(" · ")) + ". " : ""}Son estimaciones de EReal PY con datos de mercado, no rentabilidades garantizadas.</p></details>`;
  }

  function render() {
    const base = picks.map((id) => all.find((p) => p.id === id)).filter(Boolean);
    if (tipo === undefined || (tipo && !base.some((p) => hasT(p, tipo)))) {
      const c = TIPOS.map(([k]) => [k, base.filter((p) => hasT(p, k)).length]).filter(([, n]) => n);
      const top = Math.max(0, ...c.map(([, n]) => n));
      tipo = top ? (c.find(([k, n]) => k === "d1" && n === top) || c.find(([, n]) => n === top))[0] : null;
    }
    const sel = base.map(view), selOk = sel.filter((p) => !p._noTipo);
    const q = new URLSearchParams(); if (sel.length) q.set("p", sel.map((p) => p.id).join(",")); if (tipo !== undefined) q.set("t", tipo || "");
    history.replaceState(null, "", "/comparar" + (q.toString() ? "?" + q : ""));
    if (sel.length < 2) {
      $("#cmp-out").innerHTML = `<div class="cmp__empty">${all.length < 2 ? "Hace falta tener al menos dos proyectos publicados para comparar." : "Elige al menos dos proyectos arriba para compararlos."}</div>`;
      return;
    }
    const today = new Date().toLocaleDateString("es-ES", { day: "numeric", month: "long", year: "numeric" });
    $("#cmp-out").innerHTML = `
      <div class="cmpPrint"><img src="/logo-claro.png" alt="EReal PY"><div><b>Informe comparativo de inversión</b><span>${E.esc(today)} · ereal-py-web.vercel.app · WhatsApp +595 972 900 835</span></div></div>
      ${tabs(base)}
      <div class="cmpBar"><h2>Resumen${tipo ? " · " + E.esc(TNAME[tipo]) : ""}</h2><button type="button" class="cmpBtn" id="cmp-pdf"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12m0 0-4-4m4 4 4-4M5 21h14"/></svg>Descargar informe en PDF</button></div>
      ${summary(sel)}
      ${selOk.length ? `<div class="cmpViz">${radar(selOk)}${bars(selOk)}</div>` : ""}
      <h2 class="cmpH">Comparativa detallada</h2>
      ${table(sel)}
      ${method(sel)}`;
    $("#cmp-pdf").addEventListener("click", () => window.print());
    document.querySelectorAll("[data-tp]").forEach((b) => b.addEventListener("click", () => { tipo = b.dataset.tp || null; tipoUser = true; render(); }));
  }

  function pickers() {
    const opts = (cur) => `<option value="">— Elige un proyecto —</option>` + all.map((p) => `<option value="${E.esc(p.id)}" ${p.id === cur ? "selected" : ""}>${E.esc(p.titulo || p.id)}${p.zona || p.ciudad ? " · " + E.esc(p.zona || p.ciudad) : ""}</option>`).join("");
    $("#cmp-pick").innerHTML = [0, 1, 2].map((i) => `<label><span><i style="background:${COLORS[i]}"></i>Proyecto ${i + 1}</span><select data-i="${i}">${opts(picks[i])}</select></label>`).join("");
    document.querySelectorAll("#cmp-pick select").forEach((s) => s.addEventListener("change", () => {
      picks[Number(s.dataset.i)] = s.value; picks = picks.slice(0, 3); if (!tipoUser) tipo = undefined; render();
    }));
  }

  document.addEventListener("ereal:content", (ev) => {
    all = E.published(ev.detail.properties);
    const fromUrl = (params.get("p") || "").split(",").filter((id) => all.some((p) => p.id === id));
    picks = fromUrl.length ? fromUrl.slice(0, 3) : all.slice(0, Math.min(3, all.length)).map((p) => p.id);
    if (!tipoUser) tipo = undefined;
    pickers(); render();
  });
})();
