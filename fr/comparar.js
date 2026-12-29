// ===== Comparador de proyectos (versión con análisis, gráficos e informe) =====
(() => {
  const E = window.EREAL, $ = (s) => document.querySelector(s);
  const params = new URLSearchParams(location.search);
  const COLORS = ["#FF4D3D", "#0B1F3A", "#3D8BD9"];
  let all = [], picks = [];

  const pct = (v, d = 1) => Number(v).toLocaleString("fr-FR", { maximumFractionDigits: d }) + " %";
  const fmt = (m, v) => {
    if (v === "" || v === null || v === undefined || (Array.isArray(v) && !v.length)) return null;
    if (m.type === "money") return isNaN(Number(v)) ? E.esc(v) : E.money(v, m.dec || 0) + (m.unit === "US$/m²" ? "/m²" : m.unit === "US$/mois" ? "/mois" : m.unit === "US$/m² par mois" ? "/m² par mois" : "");
    if (m.type === "pct") return isNaN(Number(v)) ? E.esc(v) : pct(v);
    if (m.type === "num" && v !== "" && !isNaN(Number(v))) return Number(v).toLocaleString("fr-FR", { maximumFractionDigits: 1 });
    if (m.type === "amen") return E.amenHTML({ caracteristicas: v }) || null;
    if (m.type === "list") return `<span class="cmp__chips">${(Array.isArray(v) ? v : String(v).split(/\n|,/)).map((s) => s.trim()).filter(Boolean).map((s) => `<span>${E.esc(s)}</span>`).join("")}</span>`;
    if (m.k === "superficie" && !/m²|m2/.test(v)) return E.esc(v) + " m²";
    return E.esc(v);
  };
  const short = (t) => { t = String(t || "Projet").split(/[:·–-]/)[0].trim(); return t.length > 22 ? t.slice(0, 21) + "…" : t; };

  /* ---------- Tipologías ---------- */
  const TIPOS = [["mono", "Studio"], ["d1", "1 chambre"], ["d2", "2 chambres"], ["d3", "3 chambres"]];
  const TNAME = Object.fromEntries(TIPOS);
  let tipo = params.get("t") || null, tipoUser = true;   // por defecto: «Más económica» (null)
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
    return `<div class="tpBar"><span class="tpBar__l">Comparer par typologie</span><div class="tpBar__t">${b("", "Le moins cher", null)}${avail.map(([k, l]) => b(k, l, sel.filter((p) => hasT(p, k)).length)).join("")}</div></div>`;
  }

  /* ---------- Resumen: lo importante en 10 segundos ---------- */
  function summary(sel) {
    return `<div class="cmpSum">${sel.map((p, i) => {
      if (p._noTipo) return `<article class="cmpSum__c cmpSum__c--na" style="--c:${COLORS[i]}"><header><i></i><b>${E.esc(p.titulo)}</b><small>${E.esc(E.locLabel({ ciudad: p.ciudad, zona: p.zona }))}</small></header><p class="cmpSum__na">Ce projet n'a pas de ${E.esc(p._noTipo.toLowerCase())}.</p>${E.servItems(p).length ? `<button type="button" class="svBtn" data-sv="${E.esc(p.id)}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-7-6.3-7-11a7 7 0 0 1 14 0c0 4.7-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/></svg>À proximité<span>${E.cercaItems(p).length} ${p.medicos ? "lieux dans le quartier" : "lieux à 1 km"}</span></button>` : `<span class="svBtn--none"></span>`}</article>`;
      const a = E.analysis(p), pr = E.priceLabel(p);
      const kpi = (lab, val, sub) => `<div class="cmpSum__k"><span>${lab}</span><b>${val ?? '<i class="na">Pas de donnée</i>'}</b>${sub ? `<small>${sub}</small>` : ""}</div>`;
      return `<article class="cmpSum__c" style="--c:${COLORS[i]}">
        <header><i></i><b>${E.esc(p.titulo)}</b><small>${E.esc(E.locLabel({ ciudad: p.ciudad, zona: p.zona }))}</small></header>
        <div class="cmpSum__g">
          ${kpi("Vous investissez à partir de", pr.val ? pr.val : null, a.pm2 ? E.money(a.pm2) + "/m²" : "")}
          ${kpi("Valeur estimée à la livraison", a.valorEntrega ? E.money(a.valorEntrega) : null, a.meses != null ? a.meses + " mois jusqu'à la livraison" : "")}
          ${kpi("Plus-value estimée", a.plusvalia != null ? (a.plusvalia >= 0 ? "+" : "") + pct(a.plusvalia, a.plusvalia % 1 !== 0 && Math.abs(a.plusvalia * 10 - Math.round(a.plusvalia * 10)) < 1e-9 ? 1 : 0) : null, a.plusAnual != null ? pct(a.plusAnual) + " par an" : "")}
          ${kpi("Revenu locatif net", a.neta != null ? pct(a.neta) : null, a.bruta != null ? "Rentabilité brute : " + pct(a.bruta) : "longue durée")}
        </div>${E.servItems(p).length ? `<button type="button" class="svBtn" data-sv="${E.esc(p.id)}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-7-6.3-7-11a7 7 0 0 1 14 0c0 4.7-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/></svg>À proximité<span>${E.cercaItems(p).length} ${p.medicos ? "lieux dans le quartier" : "lieux à 1 km"}</span></button>` : `<span class="svBtn--none"></span>`}</article>`;
    }).join("")}</div>`;
  }
  function svModal(id) {
    const p = all.find((x) => x.id === id); if (!p) return;
    let m = document.getElementById("svm");
    if (!m) { m = document.createElement("div"); m.id = "svm"; m.className = "svm"; document.body.appendChild(m); }
    m.innerHTML = `<div class="svm__bg"></div><div class="svm__box" role="dialog" aria-label="À proximité"><button type="button" class="svm__x" aria-label="Fermer">×</button><h3>À proximité</h3><p class="svm__sub">${E.esc(p.titulo)} · lieux à moins de 1 km${p.medicos ? " et hôpitaux du quartier" : ""}</p>${E.servicesHTML(p, "svm-l")}</div>`;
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
    return `<div class="cmpViz__card"><h3>Profil de chaque projet</h3><p class="cmpViz__sub">Plus la figure est grande, mieux c'est. Note de 0 à 100 sur chaque axe.</p>
      <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Gráfico de radar comparando ${sel.map((p) => p.titulo).join(", ")}">${g}</svg>
      ${legend(sel)}${missing.length ? `<p class="cmpViz__miss">Pas de donnée (compte pour 0) : ${E.esc(missing.join(" · "))}</p>` : ""}</div>`;
  }

  /* ---------- Gráfico de barras: ganancia estimada de la unidad al precio desde ---------- */
  function bars(sel) {
    const groups = [["plusTotal", "Plus-value jusqu'à la livraison"], ["rentaTotal", "Revenu net annuel (location)"]];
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
        g += `<text x="${L + bw + 10}" y="${y + 16}" class="br__v">${v ? E.money(v) : "Pas de donnée"}</text>`;
        y += bh + gap;
      });
      y += 14;
    });
    return `<div class="cmpViz__card"><h3>Gain estimé de l'investissement</h3><p class="cmpViz__sub">${tipo ? "Estimation en dollars pour le " + TNAME[tipo].toLowerCase() + " le moins cher de chaque projet." : "Estimation en dollars pour le lot au prix « à partir de » de chaque projet."}</p>
      <svg viewBox="0 0 ${W} ${y}" role="img" aria-label="Gráfico de barras: plusvalía y renta estimadas en dólares">${g}</svg>${legend(sel)}</div>`;
  }
  const legend = (sel) => `<ul class="cmpViz__lg">${sel.map((p, i) => `<li><i style="background:${COLORS[i]}"></i>${E.esc(short(p.titulo))}</li>`).join("")}</ul>`;

  /* ---------- Tabla agrupada ---------- */
  function table(sel) {
    const head = sel.map((p, i) => `<td class="cmp__head" style="--c:${COLORS[i]}"><div class="cmp__headImg"><img src="${E.esc(E.cover(p, 800))}" alt="">${E.cardLogo(p)}</div><b>${E.esc(p.titulo)}</b><small>${E.esc(E.locLabel({ ciudad: p.ciudad, zona: p.zona }))}</small><a href="${E.url(p)}">Voir la présentation</a>${E.servItems(p).length ? `<button type="button" class="svBtn svBtn--s" data-sv="${E.esc(p.id)}">📍 Qué hay cerca (${E.cercaItems(p).length})</button>` : ""}</td>`).join("");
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
        return `<td>${f === null ? '<span class="cmp__v na">Pas de donnée</span>' : `<span class="cmp__v">${f}</span>${x.calc || (m.fn && !["precioM2", "servicios", "segmento"].includes(m.k) && m.type !== "text") ? ' <span class="cmp__calc">calculé</span>' : ""}${i === best ? '<span class="best">Meilleur</span>' : ""}`}</td>`;
      }).join("");
      rows += `<tr><th scope="row">${E.esc(m.label)}${m.help ? E.tipHTML(m.help) : ""}${m.unit && (m.type === "pct" || m.type === "num") ? `<small>${E.esc(m.unit)}</small>` : ""}</th>${cells}</tr>`;
    });
    return `<div class="cmp__wrap"><table class="cmp__t"><thead><tr><th></th>${head}</tr></thead><tbody>${rows}</tbody></table></div>`;
  }

  function method(sel) {
    const A = E.ASSUME, fuentes = [...new Set(sel.map((p) => (p.fuenteDatos || "").trim()).filter(Boolean))];
    return `<details class="cmpMeth" open><summary>Comment nous calculons ces chiffres</summary>
      <ul>
        <li><b>Valeur à la livraison :</b> prix au m² des appartements récemment livrés (neufs ou de moins de 5 ans) du même segment et de la même typologie dans la zone, plus une prime pour le neuf (par défaut ${A.prima} %) pour de meilleures finitions et équipements, actualisé avec la hausse annuelle estimée jusqu'à la livraison (4,5 % par défaut : objectif d'inflation de la BCP de 3,5 % plus la croissance réelle de la zone).</li>
        <li><b>Plus-value :</b> valeur estimée à la livraison moins le prix d'achat (sans déduire les frais de revente).</li>
        <li><b>Loyer :</b> loyer médian de longue durée pour cette typologie dans la zone, actualisé selon une inflation de ${(A.ipc * 100).toLocaleString("fr-FR")} % par an, objectif de la BCP, jusqu'à la date de livraison, moment où il commence à être perçu.</li>
        <li><b>Rentabilité locative nette :</b> déduit ${A.vacancia} mois sans locataire par an, ${A.admin ? A.admin * 100 + " % de gestion locative, " : ""}${(A.impMant * 100).toLocaleString("fr-FR")} % de la valeur pour la taxe foncière et l'entretien, et ajoute ${A.gastosCompra * 100} % de frais d'achat à l'investissement.</li>
        <li><b>Rentabilité totale :</b> revenu net plus la hausse annuelle estimée de la zone.</li>
      </ul>
      <p>${fuentes.length ? "Données de marché : " + (window.EREAL_LANG ? "InfoCasas (2026)" : E.esc(fuentes.join(" · "))) + ". " : ""}Ce sont des estimations d'EReal PY fondées sur des données de marché, pas des rentabilités garanties.</p></details>`;
  }

  function render() {
    const base = picks.map((id) => all.find((p) => p.id === id)).filter(Boolean);
    if (tipo && base.length >= 2 && !base.some((p) => hasT(p, tipo))) { tipo = null; }
    const sel = base.map(view), selOk = sel.filter((p) => !p._noTipo);
    const q = new URLSearchParams(); if (sel.length) q.set("p", sel.map((p) => p.id).join(",")); if (tipo) q.set("t", tipo);
    history.replaceState(null, "", "/fr/comparar" + (q.toString() ? "?" + q : ""));
    if (sel.length < 2) {
      $("#cmp-out").innerHTML = `<div class="cmp__empty">${all.length < 2 ? "Il faut au moins deux projets publiés pour comparer." : "Choisissez au moins deux projets ci-dessus pour les comparer."}</div>`;
      return;
    }
    const today = new Date().toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });
    $("#cmp-out").innerHTML = `
      <div class="cmpPrint"><img src="/logo-claro.png" alt="EReal PY"><div><b>Rapport comparatif d'investissement</b><span>${E.esc(today)} · ereal-py-web.vercel.app · WhatsApp +595 972 900 835</span></div></div>
      ${tabs(base)}
      <div class="cmpBar"><h2>Résumé${tipo ? " · " + E.esc(TNAME[tipo]) : ""}</h2><button type="button" class="cmpBtn" id="cmp-pdf"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12m0 0-4-4m4 4 4-4M5 21h14"/></svg>Télécharger le rapport en PDF</button></div>
      ${summary(sel)}
      ${selOk.length ? `<div class="cmpViz">${radar(selOk)}${bars(selOk)}</div>` : ""}
      <h2 class="cmpH">Comparatif détaillé</h2>
      ${table(sel)}
      ${method(sel)}`;
    $("#cmp-pdf").addEventListener("click", () => window.print());
    document.querySelectorAll("[data-tp]").forEach((b) => b.addEventListener("click", () => { tipo = b.dataset.tp || null; tipoUser = true; render(); }));
  }

  function pickers() {
    const opts = (cur) => `<option value="">— Choisissez un projet —</option>` + all.slice().sort((a, b) => String(a.titulo || a.id).localeCompare(String(b.titulo || b.id), "es", { sensitivity: "base", numeric: true })).map((p) => `<option value="${E.esc(p.id)}" ${p.id === cur ? "selected" : ""}>${E.esc(p.titulo || p.id)}${p.zona || p.ciudad ? " · " + E.esc(p.zona || p.ciudad) : ""}</option>`).join("");
    $("#cmp-pick").innerHTML = [0, 1, 2].map((i) => `<label><span><i style="background:${COLORS[i]}"></i>Projet ${i + 1}</span><select data-i="${i}">${opts(picks[i])}</select></label>`).join("");
    document.querySelectorAll("#cmp-pick select").forEach((s) => s.addEventListener("change", () => {
      picks[Number(s.dataset.i)] = s.value; picks = picks.slice(0, 3); if (!tipoUser) tipo = undefined; render();
    }));
  }

  document.addEventListener("ereal:content", (ev) => {
    all = E.published(ev.detail.properties);
    const fromUrl = (params.get("p") || "").split(",").filter((id) => all.some((p) => p.id === id));
    picks = fromUrl.slice(0, 3);   /* sin proyectos en el enlace: los tres selectores en «Elige un proyecto» */
    pickers(); render();
  });
})();
