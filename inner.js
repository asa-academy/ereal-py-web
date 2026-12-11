// ===== Páginas interiores: /comprar y /propiedad =====
(() => {
  const $ = (s) => document.querySelector(s);
  const E = window.EREAL;
  const y = $("#y"); if (y) y.textContent = new Date().getFullYear();

  // Menú móvil
  const nav = $("#nav"), burger = $("#burger");
  if (burger) burger.addEventListener("click", () => {
    const open = nav.classList.toggle("open");
    burger.setAttribute("aria-expanded", open);
  });

  const norm = (s) => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  const params = new URLSearchParams(location.search);

  /* ---------------- LISTADO ---------------- */
  if ($("#l-grid")) {
    let all = [];
    const fill = (sel, values) => {
      const cur = sel.value;
      [...new Set(values.filter(Boolean))].sort().forEach((v) => {
        if (![...sel.options].some((o) => o.value === v)) sel.add(new Option(v, v));
      });
      sel.value = cur;
    };
    const render = () => {
      const q = norm($("#lf-q").value), est = $("#lf-estado").value, tipo = $("#lf-tipo").value;
      const obra = params.get("obra") === "1";
      let list = all.filter((p) =>
        (!q || norm([p.titulo, p.zona, p.ciudad, p.ref, p.tipo].join(" ")).includes(q)) &&
        (!est || p.estado === est) && (!tipo || p.tipo === tipo) && (!obra || p.obraNueva));
      const sort = $("#l-sort").value;
      if (sort) list = list.slice().sort((a, b) => {
        const pa = Number(a.precio) || (sort === "asc" ? Infinity : -1), pb = Number(b.precio) || (sort === "asc" ? Infinity : -1);
        return sort === "asc" ? pa - pb : pb - pa;
      });
      else list = list.slice().sort((a, b) => (b.destacada ? 1 : 0) - (a.destacada ? 1 : 0));
      $("#l-grid").innerHTML = list.length ? list.map(E.listCard).join("")
        : `<p class="lempty">No hay propiedades con estos filtros. <a href="/comprar">Ver todas</a> o <a href="${E.wa("Hola, busco una propiedad de inversión en Paraguay")}" target="_blank" rel="noopener">pídenos opciones por WhatsApp</a>.</p>`;
      $("#l-count").textContent = list.length + (list.length === 1 ? " propiedad" : " propiedades");
      const zona = $("#lf-q").value.trim();
      $("#l-title").textContent = (obra ? "Obra nueva" : est === "Preventa" ? "Proyectos en preventa" : "Propiedades en venta") + " en " + (zona || "Asunción");
    };
    document.addEventListener("ereal:content", (ev) => {
      all = E.published(ev.detail.properties);
      fill($("#lf-estado"), all.map((p) => p.estado));
      fill($("#lf-tipo"), all.map((p) => p.tipo));
      $("#lzonas").innerHTML = [...new Set(all.flatMap((p) => [p.zona, p.ciudad]).filter(Boolean))].map((z) => `<option value="${E.esc(z)}">`).join("");
      $("#lf-q").value = params.get("zona") || params.get("q") || "";
      if (params.get("estado")) $("#lf-estado").value = params.get("estado");
      render();
    });
    $("#lfinder").addEventListener("submit", (e) => {
      e.preventDefault(); render();
      const p = new URLSearchParams();
      if ($("#lf-q").value.trim()) p.set("zona", $("#lf-q").value.trim());
      if ($("#lf-estado").value) p.set("estado", $("#lf-estado").value);
      if (params.get("obra")) p.set("obra", "1");
      history.replaceState(null, "", "/comprar" + (p.toString() ? "?" + p : ""));
      $("#l-grid").scrollIntoView({ behavior: "smooth", block: "start" });
    });
    ["#lf-estado", "#lf-tipo", "#l-sort"].forEach((s) => $(s).addEventListener("change", render));
  }

  /* ---------------- FICHA DE PROPIEDAD ---------------- */
  if ($("#pd")) {
    document.addEventListener("ereal:content", (ev) => {
      const all = E.published(ev.detail.properties);
      const id = params.get("p");
      const p = all.find((x) => x.id === id);
      if (!p) {
        $("#pd-title").textContent = "Esta propiedad ya no está disponible";
        $("#pd .pd__grid").innerHTML = `<p class="lempty">Puede que se haya vendido o retirado. <a href="/comprar">Ver todas las propiedades</a>.</p>`;
        return;
      }
      document.title = p.titulo + " | EReal PY";
      const pr = E.priceLabel(p);
      $("#pd-crumbs").innerHTML = `<a href="/comprar">Comprar</a><span>›</span>${p.zona ? `<a href="/comprar?zona=${encodeURIComponent(p.zona)}">${E.esc(p.zona)}</a><span>›</span>` : ""}<em>${E.esc(p.titulo)}</em>`;
      $("#pd-title").textContent = p.titulo;
      $("#pd-stats").innerHTML = [["Superficie", p.superficie ? p.superficie + " m²" : ""], ["Dormitorios", p.dormitorios], ["Baños", p.banos], ["Entrega", p.entrega], ["Unidades", p.unidades]]
        .filter((s) => s[1]).map((s) => `<span><small>${s[0]}</small><b>${E.esc(s[1])}</b></span>`).join("");
      $("#pd-pricepre").textContent = [p.estado, pr.pre].filter(Boolean).join(" · ");
      $("#pd-price").textContent = pr.val;
      $("#pd-ref").textContent = p.ref ? "Ref. " + p.ref : "";
      $("#pd-boxref").textContent = p.ref ? "Ref. " + p.ref : "";
      const msg = $("#pd-msg");
      msg.value = `Hola, me interesa ${p.titulo}${p.ref ? " (Ref. " + p.ref + ")" : ""} y me gustaría recibir más información.`;
      const upd = () => $("#pd-send").href = E.wa(msg.value);
      upd(); msg.addEventListener("input", upd);
      if (p.brochure) {
        const b = $("#pd-brochure"); b.hidden = false; b.href = p.brochure;
        b.setAttribute("download", (p.brochureNombre || p.titulo) + ".pdf");
        if (p.brochureNombre) $("#pd-brochure-name").textContent = p.brochureNombre;
      }
      $("#pd-h").textContent = p.titulo;
      $("#pd-text").innerHTML = E.rich(p.descripcion || p.resumen || "");

      // Bloques: características, tipologías, vídeo, ubicación
      let blocks = "";
      const car = (Array.isArray(p.caracteristicas) ? p.caracteristicas : String(p.caracteristicas || "").split(/\n|,/)).map((s) => s.trim()).filter(Boolean);
      if (car.length) blocks += `<h3 class="pd__sub">Características</h3><div class="chips">${car.map((c) => `<span>${E.esc(c)}</span>`).join("")}</div>`;
      if (p.tipologias) blocks += `<h3 class="pd__sub">Tipologías</h3><p>${E.esc(p.tipologias)}</p>`;
      const yt = String(p.video || "").match(/(?:youtu\.be\/|v=|shorts\/|embed\/)([\w-]{11})/);
      if (yt) blocks += `<h3 class="pd__sub">Vídeo del proyecto</h3><div class="pd__video"><iframe src="https://www.youtube-nocookie.com/embed/${yt[1]}" title="Vídeo" allowfullscreen loading="lazy"></iframe></div>`;
      const addr = p.direccion || [p.zona, p.ciudad, "Paraguay"].filter(Boolean).join(", ");
      if (addr) blocks += `<h3 class="pd__sub">Ubicación</h3><p class="pd__addr">${E.esc(addr)}</p><div class="pd__map"><iframe loading="lazy" title="Mapa" src="https://maps.google.com/maps?q=${encodeURIComponent(addr)}&z=14&output=embed"></iframe></div>`;
      $("#pd-blocks").innerHTML = blocks;

      // Galería
      const fotos = (p.fotos || []).length ? p.fotos : ["/linen.jpg"];
      let i = 0;
      $("#gal-stage").innerHTML = fotos.map((f, k) => `<img src="${E.esc(f)}" alt="${E.esc(p.titulo)} ${k + 1}" ${k ? 'loading="lazy"' : ""} class="${k ? "" : "on"}">`).join("") + (p.estado ? `<span class="pcard__badge">${E.esc(p.estado)}</span>` : "");
      $("#gal-thumbs").innerHTML = fotos.length > 1 ? fotos.map((f, k) => `<button class="${k ? "" : "on"}" aria-label="Foto ${k + 1}"><img src="${E.esc(f)}" alt="" loading="lazy"></button>`).join("") : "";
      const imgs = [...$("#gal-stage").querySelectorAll("img")], th = [...$("#gal-thumbs").children];
      const show = (k) => {
        i = (k + fotos.length) % fotos.length;
        imgs.forEach((im, n) => im.classList.toggle("on", n === i));
        th.forEach((t, n) => t.classList.toggle("on", n === i));
        if (th[i]) th[i].scrollIntoView({ block: "nearest", inline: "center", behavior: "smooth" });
        $("#gal-count").textContent = fotos.length > 1 ? `${i + 1} / ${fotos.length}` : "";
        if (!$("#lightbox").hidden) $("#lb-img").src = fotos[i];
      };
      show(0);
      if (fotos.length < 2) document.querySelectorAll("#gal .gal__nav").forEach((b) => b.hidden = true);
      $("#gal-prev").onclick = () => show(i - 1);
      $("#gal-next").onclick = () => show(i + 1);
      th.forEach((t, n) => t.onclick = () => show(n));
      // deslizar con el dedo
      let x0 = null;
      $("#gal-stage").addEventListener("touchstart", (e) => x0 = e.touches[0].clientX, { passive: true });
      $("#gal-stage").addEventListener("touchend", (e) => { if (x0 === null) return; const d = e.changedTouches[0].clientX - x0; if (Math.abs(d) > 40) show(i + (d < 0 ? 1 : -1)); x0 = null; });
      // pantalla completa
      const lb = $("#lightbox");
      const openLb = () => { lb.hidden = false; $("#lb-img").src = fotos[i]; document.body.style.overflow = "hidden"; };
      const closeLb = () => { lb.hidden = true; document.body.style.overflow = ""; };
      $("#gal-full").onclick = openLb; $("#gal-stage").onclick = openLb;
      $("#lb-x").onclick = closeLb; $("#lb-prev").onclick = () => show(i - 1); $("#lb-next").onclick = () => show(i + 1);
      lb.addEventListener("click", (e) => { if (e.target === lb) closeLb(); });
      document.addEventListener("keydown", (e) => {
        if (e.key === "ArrowLeft") show(i - 1);
        if (e.key === "ArrowRight") show(i + 1);
        if (e.key === "Escape") closeLb();
      });

      // Relacionadas
      const rel = all.filter((x) => x.id !== p.id).sort((a, b) => (b.zona === p.zona) - (a.zona === p.zona)).slice(0, 3);
      if (rel.length) { $("#related").hidden = false; $("#related-grid").innerHTML = rel.map(E.listCard).join(""); }
    });
  }
})();
