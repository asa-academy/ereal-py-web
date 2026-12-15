// ===== Comparador de proyectos =====
(() => {
  const E = window.EREAL, $ = (s) => document.querySelector(s);
  const params = new URLSearchParams(location.search);
  let all = [], picks = [];

  const fmt = (m, v) => {
    if (v === "" || v === null || v === undefined || (Array.isArray(v) && !v.length)) return null;
    if (m.type === "money") return isNaN(Number(v)) ? E.esc(v) : E.money(v, m.dec || 0) + (m.unit === "US$/m²" ? "/m²" : m.unit === "US$/mes" ? "/mes" : m.unit === "US$/m² al mes" ? "/m² al mes" : "");
    if (m.type === "pct") return isNaN(Number(v)) ? E.esc(v) : Number(v).toLocaleString("es-ES", { maximumFractionDigits: 1 }) + " %";
    if (m.type === "list") return `<span class="cmp__chips">${(Array.isArray(v) ? v : String(v).split(/\n|,/)).map((s) => s.trim()).filter(Boolean).map((s) => `<span>${E.esc(s)}</span>`).join("")}</span>`;
    if (m.k === "superficie" && !/m²|m2/.test(v)) return E.esc(v) + " m²";
    return E.esc(v);
  };

  function render() {
    const sel = picks.map((id) => all.find((p) => p.id === id)).filter(Boolean);
    const q = new URLSearchParams(); if (sel.length) q.set("p", sel.map((p) => p.id).join(","));
    history.replaceState(null, "", "/comparar" + (q.toString() ? "?" + q : ""));
    if (sel.length < 2) {
      $("#cmp-out").innerHTML = `<div class="cmp__empty">${all.length < 2 ? "Hace falta tener al menos dos proyectos publicados para comparar." : "Elige al menos dos proyectos arriba para compararlos."}</div>`;
      return;
    }
    const head = sel.map((p) => `<td class="cmp__head"><img src="${E.esc(E.cover(p, 800))}" alt=""><b>${E.esc(p.titulo)}</b><small>${E.esc(E.locLabel({ ciudad: p.ciudad, zona: p.zona }))}</small><a href="${E.url(p)}">Ver presentación</a></td>`).join("");
    const rows = E.METRICS.map((m) => {
      const vals = sel.map((p) => E.metricValue(p, m));
      if (vals.every((x) => fmt(m, x.v) === null)) return "";
      let best = -1;
      if (m.better === "rank") {
        const sc = vals.map((x) => m.rank[x.v] ?? null), ok = sc.filter((n) => n !== null), top = Math.max(...ok);
        if (ok.length >= 2 && sc.filter((n) => n === top).length === 1) best = sc.indexOf(top);
      } else if (m.better) {
        const nums = vals.map((x) => Number(x.v)).map((n, i) => (vals[i].v === "" || vals[i].v == null || isNaN(n)) ? null : n);
        const ok = nums.filter((n) => n !== null);
        if (ok.length >= 2 && new Set(ok).size > 1) { const target = m.better === "low" ? Math.min(...ok) : Math.max(...ok); best = nums.indexOf(target); }
      }
      const cells = vals.map((x, i) => {
        const f = fmt(m, x.v);
        return `<td>${f === null ? '<span class="cmp__v na">Sin dato</span>' : `<span class="cmp__v">${f}</span>${x.calc ? ' <span class="cmp__calc">(calculado)</span>' : ""}${i === best ? '<span class="best">Mejor</span>' : ""}`}</td>`;
      }).join("");
      return `<tr><th scope="row">${E.esc(m.label)}${m.unit && (m.type === "pct" || m.type === "num") ? `<small>${E.esc(m.unit)}</small>` : ""}</th>${cells}</tr>`;
    }).join("");
    $("#cmp-out").innerHTML = `<div class="cmp__wrap"><table class="cmp__t"><thead><tr><th></th>${head}</tr></thead><tbody>${rows}</tbody></table></div>`;
  }

  function pickers() {
    const opts = (cur) => `<option value="">— Elige un proyecto —</option>` + all.map((p) => `<option value="${E.esc(p.id)}" ${p.id === cur ? "selected" : ""}>${E.esc(p.titulo || p.id)}${p.zona || p.ciudad ? " · " + E.esc(p.zona || p.ciudad) : ""}</option>`).join("");
    $("#cmp-pick").innerHTML = [0, 1, 2].map((i) => `<label>Proyecto ${i + 1}<select data-i="${i}">${opts(picks[i])}</select></label>`).join("");
    document.querySelectorAll("#cmp-pick select").forEach((s) => s.addEventListener("change", () => {
      picks[Number(s.dataset.i)] = s.value; picks = picks.slice(0, 3); render();
    }));
  }

  document.addEventListener("ereal:content", (ev) => {
    all = E.published(ev.detail.properties);
    const fromUrl = (params.get("p") || "").split(",").filter((id) => all.some((p) => p.id === id));
    picks = fromUrl.length ? fromUrl.slice(0, 3) : all.slice(0, Math.min(3, all.length)).map((p) => p.id);
    pickers(); render();
  });
})();
