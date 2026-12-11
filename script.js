const WHATSAPP = "595972900835";
const $ = (s) => document.querySelector(s);
$("#y").textContent = new Date().getFullYear();

// Cabecera transparente -> blanca al hacer scroll
const header = $("#header"), nav = $("#nav"), burger = $("#burger");
const onScroll = () => header.classList.toggle("solid", window.scrollY > 80 || nav.classList.contains("open"));
onScroll();
window.addEventListener("scroll", onScroll, { passive: true });
burger.addEventListener("click", () => {
  const open = nav.classList.toggle("open");
  burger.setAttribute("aria-expanded", open);
  onScroll();
});
nav.querySelectorAll("a").forEach((a) => a.addEventListener("click", () => { nav.classList.remove("open"); onScroll(); }));

// Pestañas del buscador
document.querySelectorAll(".tabs button").forEach((b) => b.addEventListener("click", () => {
  document.querySelectorAll(".tabs button").forEach((x) => x.classList.remove("on"));
  b.classList.add("on");
  $("#f-zona").placeholder = b.textContent === "Referencia" ? "Referencia del proyecto" : "Barrio, zona de Asunción";
}));

// Slider
const track = $("#sl-track");
const step = () => track.querySelector(".pcard").offsetWidth + 30;
$("#sl-prev").addEventListener("click", () => track.scrollBy({ left: -step() }));
$("#sl-next").addEventListener("click", () => {
  if (track.scrollLeft + track.clientWidth >= track.scrollWidth - 5) track.scrollTo({ left: 0 });
  else track.scrollBy({ left: step() });
});

// Interés preseleccionado
const cInteres = $("#c-interes");
const setInteres = (v) => { const o = [...cInteres.options].find((x) => x.text === v); if (o) cInteres.value = o.text; };
document.querySelectorAll("[data-interes]").forEach((a) => a.addEventListener("click", () => setInteres(a.dataset.interes)));

// Buscador: comprar/invertir -> página de propiedades; resto -> contacto
$("#finder").addEventListener("submit", (e) => {
  e.preventDefault();
  const q = $("#f-quiero").value, z = $("#f-zona").value.trim();
  const ref = document.querySelector(".tabs .on")?.textContent === "Referencia";
  if (q === "Comprar" || q === "Invertir en preventa") {
    const p = new URLSearchParams();
    if (z) p.set(ref ? "q" : "zona", z);
    if (q === "Invertir en preventa") p.set("estado", "Preventa");
    location.href = "/comprar" + (p.toString() ? "?" + p : "");
    return;
  }
  setInteres(q);
  if (z) $("#cform textarea").value = "Zona / referencia: " + z;
  $("#contacto").scrollIntoView({ behavior: "smooth" });
});

// Propiedades reales desde la intranet (carrusel destacadas + obra nueva)
document.addEventListener("ereal:content", (ev) => {
  const E = window.EREAL, c = ev.detail, pub = E.published(c.properties);
  const dest = pub.filter((p) => p.destacada);
  const list = (dest.length ? dest : pub).slice(0, 8);
  if (list.length) track.innerHTML = list.map(E.slideCard).join("");
  const obra = pub.filter((p) => p.obraNueva).slice(0, 6);
  const grid = $("#obra-grid");
  if (grid) { if (obra.length) grid.innerHTML = obra.map(E.newCard).join(""); else grid.closest("section").style.display = "none"; }
  document.querySelectorAll("[data-zona-link]").forEach((a) => {
    const n = a.querySelector("[data-k]") && a.querySelector('[data-k$=".name"]');
    if (n) a.href = "/comprar?zona=" + encodeURIComponent(n.textContent.trim());
  });
  // frases del vídeo de portada
  const s = c.site || {};
  if (window.EREAL_REEL) window.EREAL_REEL.forEach((sc, i) => { if (s["hero.w" + (i + 1)]) sc.word = s["hero.w" + (i + 1)]; });
});

// Formulario -> WhatsApp
$("#cform").addEventListener("submit", (e) => {
  e.preventDefault();
  const f = new FormData(e.target), msg = $("#cform-msg");
  const nombre = (f.get("nombre") || "").trim(), email = (f.get("email") || "").trim();
  if (!nombre || !/^\S+@\S+\.\S+$/.test(email)) { msg.textContent = "Revisa tu nombre y tu email."; return; }
  if (!f.get("ok")) { msg.textContent = "Debes aceptar los términos y condiciones."; return; }
  const texto = `Hola, soy ${nombre} ${f.get("apellidos") || ""}.\nInterés: ${f.get("interes") || "-"}\nEmail: ${email}\nTel: ${f.get("tel") || "-"}\n${f.get("msg") || ""}`;
  window.open("https://wa.me/" + WHATSAPP + "?text=" + encodeURIComponent(texto), "_blank");
  msg.textContent = "Gracias. Se ha abierto WhatsApp con tu mensaje.";
  e.target.reset();
});

// ===== Secuencia de vídeos del hero (estilo aProperties) =====
(() => {
  const PX = "https://videos.pexels.com/video-files/";
  const PB = "https://cdn.pixabay.com/video/";
  // Cada escena puede tener varias partes; entre partes hay un fundido lento.
  const scenes = window.EREAL_REEL = [
    { word: "Celebra cada logro", parts: [{ src: PX + "5617275/5617275-hd_1280_720_25fps.mp4", start: 0, dur: 6.5 }] },
    { word: "Propiedades que inspiran", parts: [{ src: PX + "39576513/16868103_1280_720_30fps.mp4", start: 0, dur: 6.8 }] },
    { word: "Descubre tu próximo hogar", parts: [{ src: PX + "7647259/7647259-hd_1280_720_24fps.mp4", start: 0, dur: 6.5 }] },
    { word: "Asunción, de día y de noche", parts: [
        { src: "asuncion-dia.mp4", start: 0.3, dur: 5 },
        { src: "asuncion-noche.mp4", start: 0.5, dur: 5.5 } ] },
    { word: "Tu familia, tu nuevo hogar", parts: [{ src: "familia.mp4", start: 0, dur: 7 }] }
  ];
  const vids = [...document.querySelectorAll(".reel__v")];
  const word = document.getElementById("reel-word");
  const bars = document.getElementById("reel-bars");
  const pauseBtn = document.getElementById("reel-pause");
  let si = 0, pi = 0, cur = 0, timer, raf, t0 = 0, done = 0, pel = 0, paused = false, remain = 0;
  const total = (s) => s.parts.reduce((a, p) => a + p.dur, 0) * 1000;

  scenes.forEach((s, k) => {
    const b = document.createElement("button");
    b.setAttribute("aria-label", "Escena " + (k + 1));
    b.innerHTML = "<i></i>";
    b.addEventListener("click", () => { if (k !== si) { si = k; pi = 0; done = 0; play(true); } });
    bars.appendChild(b);
  });
  const barEls = [...bars.children];

  const setSrc = (v, part) => { if (v.dataset.src !== part.src) { v.src = part.src; v.dataset.src = part.src; v.load(); } };
  const seekPlay = (v, t) => {
    const go = () => { try { v.currentTime = t; } catch (e) {} v.play().catch(() => {}); };
    v.readyState >= 1 ? go() : v.addEventListener("loadedmetadata", go, { once: true });
  };
  const setWord = (t) => {
    if (word.textContent === t) return;
    word.classList.add("out");
    setTimeout(() => { word.textContent = t; word.classList.remove("out"); word.classList.add("in");
      requestAnimationFrame(() => requestAnimationFrame(() => word.classList.remove("in"))); }, 500);
  };
  const nextPart = () => (pi + 1 < scenes[si].parts.length) ? scenes[si].parts[pi + 1] : scenes[(si + 1) % scenes.length].parts[0];

  function paint() {
    const p = Math.min(1, (done + pel + (paused ? 0 : performance.now() - t0)) / total(scenes[si]));
    barEls.forEach((b, k) => { b.classList.toggle("done", k < si); b.firstChild.style.transform = k === si ? `scaleX(${p})` : ""; });
    if (!paused) raf = requestAnimationFrame(paint);
  }

  function play(sceneChange) {
    const part = scenes[si].parts[pi];
    const on = vids[cur], off = vids[1 - cur];
    // fundido lento entre partes de una misma escena (día -> noche -> día)
    vids.forEach((v) => v.style.transitionDuration = sceneChange ? "" : "2.2s, 8s");
    setSrc(off, part); seekPlay(off, part.start);
    off.classList.add("is-on"); on.classList.remove("is-on");
    setTimeout(() => on.pause(), 2300);
    cur = 1 - cur;
    if (sceneChange) setWord(scenes[si].word);
    setTimeout(() => setSrc(vids[1 - cur], nextPart()), 2400);
    t0 = performance.now(); pel = 0; remain = part.dur * 1000;
    clearTimeout(timer); cancelAnimationFrame(raf);
    if (!paused) { timer = setTimeout(advance, remain); paint(); }
  }
  function advance() {
    done += scenes[si].parts[pi].dur * 1000;
    if (pi + 1 < scenes[si].parts.length) { pi++; play(false); }
    else { si = (si + 1) % scenes.length; pi = 0; done = 0; play(true); }
  }

  pauseBtn.addEventListener("click", () => {
    paused = !paused;
    const v = vids[cur];
    if (paused) {
      const el = performance.now() - t0; pel += el; remain -= el;
      clearTimeout(timer); cancelAnimationFrame(raf); v.pause();
      pauseBtn.textContent = "▶"; pauseBtn.setAttribute("aria-label", "Reproducir vídeo");
    } else {
      t0 = performance.now(); v.play().catch(() => {});
      timer = setTimeout(advance, Math.max(0, remain)); paint();
      pauseBtn.textContent = "❚❚"; pauseBtn.setAttribute("aria-label", "Pausar vídeo");
    }
  });

  // arranque
  const first = scenes[0].parts[0];
  setSrc(vids[0], first); seekPlay(vids[0], first.start);
  word.textContent = scenes[0].word;
  setSrc(vids[1], nextPart());
  t0 = performance.now(); remain = first.dur * 1000;
  timer = setTimeout(advance, remain); paint();
  vids.forEach((v) => v.addEventListener("ended", () => { v.currentTime = 0; v.play().catch(() => {}); }));
})();
