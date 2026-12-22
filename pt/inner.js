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

  /* ---------------- LISTADO (lista o mapa) ---------------- */
  if ($("#l-grid")) {
    let all = [], sel = { ciudad: params.get("ciudad") || "", zona: params.get("zona") || "" }, view = params.get("vista") === "mapa" ? "mapa" : "lista", pmap = null;
    const obra = params.get("obra") === "1", est = params.get("estado") || "", tip = params.get("tipo") || "";
    const filtered = () => {
      let list = all.filter((p) => E.matchLoc(p, sel) && (!obra || p.obraNueva) && (!est || p.estado === est) && (!tip || norm(p.tipo) === norm(tip)));
      const sort = $("#l-sort").value;
      if (sort) list = list.slice().sort((a, b) => {
        const pa = Number(a.precio) || (sort === "asc" ? Infinity : -1), pb = Number(b.precio) || (sort === "asc" ? Infinity : -1);
        return sort === "asc" ? pa - pb : pb - pa;
      });
      else list = list.slice().sort((a, b) => (b.destacada ? 1 : 0) - (a.destacada ? 1 : 0));
      return list;
    };
    const syncUrl = () => {
      const q = E.locQuery(sel);
      if (obra) q.set("obra", "1"); if (est) q.set("estado", est); if (tip) q.set("tipo", tip); if (view === "mapa") q.set("vista", "mapa");
      history.replaceState(null, "", "/pt/comprar" + (q.toString() ? "?" + q : ""));
    };
    const render = async () => {
      const list = filtered();
      $("#l-count").textContent = list.length + (list.length === 1 ? " projeto" : " projetos");
      $("#l-title").textContent = (norm(tip) === "departamento" ? (norm(est) === "preventa" ? "Apartamentos em pré-venda" : "Apartamentos") : norm(tip) === "casa" ? "Casas" : obra ? "Lançamento" : "Investimentos imobiliários") + "  ·  " + (E.locLabel(sel) || "Paraguay");
      document.querySelectorAll(".vswitch button").forEach((b) => b.classList.toggle("on", b.dataset.v === view));
      $("#l-grid").hidden = view === "mapa";
      $("#l-mapwrap").hidden = view !== "mapa";
      $("#l-sort").hidden = view === "mapa";
      if (view === "lista") {
        $("#l-grid").innerHTML = list.length ? list.map(E.listCard).join("")
          : `<p class="lempty">Não há projetos nesta localização. <a href="/pt/comprar">Ver todos</a> ou <a href="${E.wa("Olá, procuro um investimento imobiliário no Paraguai")}" target="_blank" rel="noopener">peça opções pelo WhatsApp</a>.</p>`;
        return;
      }
      try {
        if (!pmap) pmap = await E.projectMap($("#l-map"), list);
        const shown = pmap.update(list), sin = list.length - shown;
        $("#l-mapnote").textContent = !list.length ? "Não há projetos nesta localização."
          : sin ? `${sin} ${sin === 1 ? "projeto ainda não tem" : "projetos ainda não têm"} localização no mapa. Você pode vê-los na visualização em lista.` : "Passe o cursor sobre o logo para ver o projeto. Clique para abrir a apresentação.";
      } catch (e) { $("#l-mapnote").textContent = "Não foi possível carregar o mapa. Verifique sua conexão e tente novamente."; }
    };
    document.addEventListener("ereal:content", (ev) => {
      all = E.published(ev.detail.properties);
      if (!params.get("ciudad") && params.get("zona")) sel = E.resolveLoc(all, params.get("zona"));
      if (params.get("q")) sel = E.resolveLoc(all, params.get("q"));
      E.locPicker($("#lf-loc"), all, sel, (s) => { sel = s; });
      render();
    });
    E.locPicker($("#lf-loc"), [], sel, null, true);
    $("#lfinder").addEventListener("submit", (e) => {
      e.preventDefault(); syncUrl(); render();
      $(".listing").scrollIntoView({ behavior: "smooth", block: "start" });
    });
    document.querySelectorAll(".vswitch button").forEach((b) => b.addEventListener("click", () => { view = b.dataset.v; syncUrl(); render(); }));
    $("#l-sort").addEventListener("change", render);
  }

  /* ---------------- FICHA DE PROPIEDAD ---------------- */
  if ($("#pd")) {
    document.addEventListener("ereal:content", (ev) => {
      const all = E.published(ev.detail.properties);
      const id = params.get("p");
      const p = all.find((x) => x.id === id);
      if (!p) {
        $("#pd-title").textContent = "Este imóvel não está mais disponível";
        $("#pd .pd__grid").innerHTML = `<p class="lempty">Pode ter sido vendido ou retirado. <a href="/pt/comprar">Ver todos os imóveis</a>.</p>`;
        return;
      }
      document.title = p.titulo + " | EReal PY";
      const pr = E.priceLabel(p);
      $("#pd-crumbs").innerHTML = `<a href="/pt/comprar">Investimentos imobiliários</a><span>›</span>${p.zona ? `<a href="/pt/comprar?zona=${encodeURIComponent(p.zona)}">${E.esc(p.zona)}</a><span>›</span>` : ""}<em>${E.esc(p.titulo)}</em>`;
      $("#pd-title").textContent = p.titulo;
      $("#pd-stats").innerHTML = [["Área", p.superficie ? p.superficie + " m²" : ""], ["Quartos", p.dormitorios], ["Banheiros", p.banos], ["Entrega", p.entrega], ["Unidades", p.unidades]]
        .filter((s) => s[1]).map((s) => `<span><small>${s[0]}</small><b>${E.esc(s[1])}</b></span>`).join("");
      $("#pd-pricepre").textContent = [p.estado, pr.pre].filter(Boolean).join(" · ");
      $("#pd-price").textContent = pr.val;
      $("#pd-ref").textContent = p.ref ? "Ref. " + p.ref : "";
      $("#pd-boxref").textContent = p.ref ? "Ref. " + p.ref : "";
      const msg = $("#pd-msg");
      msg.value = `Olá, tenho interesse em ${p.titulo}${p.ref ? " (Ref. " + p.ref + ")" : ""} e gostaria de receber mais informações.`;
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
      if (car.length) blocks += `<h3 class="pd__sub">Áreas comuns</h3>${E.amenHTML(p)}`;
      if (p.tipologias) blocks += `<h3 class="pd__sub">Tipologias</h3><p>${E.esc(p.tipologias)}</p>`;
      const yt = String(p.video || "").match(/(?:youtu\.be\/|v=|shorts\/|embed\/)([\w-]{11})/);
      if (yt) blocks += `<h3 class="pd__sub">Vídeo do projeto</h3><div class="pd__video"><iframe src="https://www.youtube-nocookie.com/embed/${yt[1]}" title="Vídeo" allowfullscreen loading="lazy"></iframe></div>`;
      const addr = p.direccion || [p.zona, p.ciudad, "Paraguay"].filter(Boolean).join(", ");
      if (addr) blocks += `<h3 class="pd__sub">Localização</h3><p class="pd__addr">${E.esc(addr)}</p><div class="pd__map"><iframe loading="lazy" title="Mapa" src="https://maps.google.com/maps?q=${encodeURIComponent(E.hasPos(p) ? p.lat + "," + p.lng : addr)}&z=15&output=embed"></iframe></div>`;
      if (E.servItems(p).length) blocks += `<h3 class="pd__sub">O que há por perto (1 km)</h3>${E.servicesHTML(p, "pd-sv")}`;
      $("#pd-blocks").innerHTML = blocks;
      E.servicesBind(document.getElementById("pd-sv"));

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
