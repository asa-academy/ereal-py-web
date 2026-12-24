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

// Slider: cinta continua que se desplaza sola hacia la izquierda (pausa al pasar el ratón o tocar)
const track = $("#sl-track");
const belt = document.createElement("div"); belt.className = "slider__belt";
belt.append(...track.children); track.append(belt); track.classList.add("is-belt");
let off = 0, setW = 0, paused = false, nudge = 0, last = 0, drag = null;
const SPEED = 40;   // píxeles por segundo
const reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
const gap = () => parseFloat(getComputedStyle(belt).columnGap || getComputedStyle(belt).gap) || 30;
const step = () => { const c = belt.querySelector(".pcard"); return c ? c.offsetWidth + gap() : 300; };
function buildBelt() {
  belt.querySelectorAll("[data-clone]").forEach((n) => n.remove());
  const orig = [...belt.children];
  if (!orig.length) return;
  setW = orig.reduce((w, n) => w + n.offsetWidth + gap(), 0);
  // copias suficientes para que nunca quede hueco
  let copies = 0;
  while (copies === 0 || setW * (copies + 1) < track.clientWidth + setW) {
    orig.forEach((n) => { const c = n.cloneNode(true); c.dataset.clone = "1"; c.setAttribute("aria-hidden", "true"); c.tabIndex = -1; belt.append(c); });
    copies++; if (copies > 10) break;
  }
  off = ((off % setW) + setW) % setW;
}
function frame(t) {
  const dt = last ? Math.min(0.05, (t - last) / 1000) : 0; last = t;
  if (setW && !drag) {
    if (nudge) { const d = nudge * Math.min(1, dt * 6); off += d; nudge -= d; if (Math.abs(nudge) < 0.5) nudge = 0; }
    else if (!paused && !reduce) off += SPEED * dt;
    off = ((off % setW) + setW) % setW;
  }
  belt.style.transform = `translate3d(${-off}px,0,0)`;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
track.addEventListener("mouseenter", () => { paused = true; });
track.addEventListener("mouseleave", () => { paused = false; });
track.addEventListener("focusin", () => { paused = true; });
track.addEventListener("focusout", () => { paused = false; });
$("#sl-prev").addEventListener("click", () => { nudge -= step(); });
$("#sl-next").addEventListener("click", () => { nudge += step(); });
// arrastrar con el dedo o el ratón
track.addEventListener("pointerdown", (e) => { if (e.pointerType === "mouse" && e.button !== 0) return; drag = { x: e.clientX, o: off, moved: false }; });
window.addEventListener("pointermove", (e) => { if (!drag) return; const dx = e.clientX - drag.x; if (Math.abs(dx) > 5) drag.moved = true; off = drag.o - dx; });
window.addEventListener("pointerup", () => { if (drag) { const m = drag.moved; drag = null; if (m) { track.dataset.dragged = "1"; setTimeout(() => delete track.dataset.dragged, 50); } } });
track.addEventListener("click", (e) => { if (track.dataset.dragged) { e.preventDefault(); e.stopPropagation(); } }, true);
track.addEventListener("dragstart", (e) => e.preventDefault());
window.addEventListener("resize", () => buildBelt());
window.addEventListener("load", () => buildBelt());
buildBelt();

// Interés preseleccionado
const cInteres = $("#c-interes");
const setInteres = (v) => { if (!cInteres) return; const o = [...cInteres.options].find((x) => x.text === v); if (o) cInteres.value = o.text; };
document.querySelectorAll("[data-interes]").forEach((a) => a.addEventListener("click", () => setInteres(a.dataset.interes)));

// Buscador: una sola opción, la ubicación (ciudad en negrita y sus zonas)
let locSel = window.EREAL.locPicker($("#f-loc"), [], {}, null, true);
const goList = (mapa) => {
  const q = window.EREAL.locQuery(locSel.get());
  if (mapa) q.set("vista", "mapa");
  location.href = "/de/comprar" + (q.toString() ? "?" + q : "");
};
$("#finder").addEventListener("submit", (e) => { e.preventDefault(); goList(false); });
$("#f-map").addEventListener("click", () => goList(true));

// Propiedades reales desde la intranet (carrusel destacadas + obra nueva)
let locDone = false;
const paintLoc = (c) => { const E = window.EREAL, pub = E.published(c.properties || []); if (!pub.length && !c._final) return; locDone = true; const keep = locSel.get(); locSel = E.locPicker($("#f-loc"), pub, keep, null); };
document.addEventListener("ereal:content", (ev) => {
  const E = window.EREAL, c = ev.detail, pub = E.published(c.properties);
  paintLoc({ ...c, _final: true });
  const dest = pub.filter((p) => p.destacada);
  const list = dest.length ? dest : pub.slice(0, 8);   // todas las destacadas (si no hay ninguna, las 8 primeras)
  if (list.length) { belt.innerHTML = list.map(E.slideCard).join(""); buildBelt(); belt.querySelectorAll("img").forEach((i) => i.addEventListener("load", buildBelt, { once: true })); }
  const obra = pub.filter((p) => p.obraNueva).slice(0, 6);
  const grid = $("#obra-grid");
  if (grid) { if (obra.length) grid.innerHTML = obra.map(E.newCard).join(""); else grid.closest("section").style.display = "none"; }
  document.querySelectorAll("[data-zona-link]").forEach((a) => {
    const n = a.querySelector("[data-k]") && a.querySelector('[data-k$=".name"]');
    if (n) { const q = E.locQuery(E.resolveLoc(pub, (window.EREAL_LANG && n.dataset.loc) || n.textContent.trim())); a.href = "/de/comprar" + (q.toString() ? "?" + q : ""); }
  });
  // frases del vídeo de portada
  const s = c.site || {};
  if (window.EREAL_REEL && !window.EREAL_LANG) window.EREAL_REEL.forEach((sc, i) => { if (s["hero.w" + (i + 1)]) sc.word = s["hero.w" + (i + 1)]; });
});

// Formulario -> WhatsApp
$("#cform") && $("#cform").addEventListener("submit", (e) => {
  e.preventDefault();
  const f = new FormData(e.target), msg = $("#cform-msg");
  const nombre = (f.get("nombre") || "").trim(), email = (f.get("email") || "").trim();
  if (!nombre || !/^\S+@\S+\.\S+$/.test(email)) { msg.textContent = "Prüfen Sie Ihren Namen und Ihre E-Mail."; return; }
  if (!f.get("ok")) { msg.textContent = "Sie müssen die Geschäftsbedingungen akzeptieren."; return; }
  const texto = `Hallo, ich bin ${nombre} ${f.get("apellidos") || ""}.\nInterés: ${f.get("interes") || "-"}\nE-Mail: ${email}\nTel.: ${f.get("tel") || "-"}\n${f.get("msg") || ""}`;
  if (window.erealMedir) erealMedir("clic_whatsapp", { pagina: location.pathname, origen: "formulario" });
  window.open("https://wa.me/" + WHATSAPP + "?text=" + encodeURIComponent(texto), "_blank");
  msg.textContent = "Danke. WhatsApp wurde mit Ihrer Nachricht geöffnet.";
  e.target.reset();
});

// ===== Secuencia de vídeos del hero (estilo aProperties) =====
(() => {
  const PX = "https://videos.pexels.com/video-files/";
  const PB = "https://cdn.pixabay.com/video/";
  // Cada escena puede tener varias partes; entre partes hay un fundido lento.
  const scenes = window.EREAL_REEL = [
    { word: "Feiern Sie jeden Erfolg", parts: [{ src: PX + "5617275/5617275-hd_1280_720_25fps.mp4", start: 0, dur: 6.5 }] },
    { word: "Immobilien, die inspirieren", parts: [{ src: PX + "40808151/17436666_1280_720_30fps.mp4", start: 0, dur: 6.8 }] },
    { word: "Entdecken Sie Ihr nächstes Zuhause", parts: [{ src: PX + "7647259/7647259-hd_1280_720_24fps.mp4", start: 0, dur: 6.5 }] },
    { word: "Asunción, Stadt der Möglichkeiten", parts: [{ src: PX + "36808131/15596990_1280_720_30fps.mp4", start: 0.5, dur: 7 }] },
    { word: "Ihre Familie, Ihr neues Zuhause", parts: [{ src: "familia.mp4", start: 0, dur: 7 }] }
  ];
  const vids = [...document.querySelectorAll(".reel__v")];
  const word = document.getElementById("reel-word");
  const bars = document.getElementById("reel-bars");
  const pauseBtn = document.getElementById("reel-pause");
  let si = 0, pi = 0, cur = 0, timer, raf, t0 = 0, done = 0, pel = 0, paused = false, remain = 0;
  const total = (s) => s.parts.reduce((a, p) => a + p.dur, 0) * 1000;

  scenes.forEach((s, k) => {
    const b = document.createElement("button");
    b.setAttribute("aria-label", "Szene " + (k + 1));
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
    vids.forEach((v) => v.style.transitionDuration = sceneChange ? "" : "2.2s");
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
      pauseBtn.textContent = "▶"; pauseBtn.setAttribute("aria-label", "Video abspielen");
    } else {
      t0 = performance.now(); v.play().catch(() => {});
      timer = setTimeout(advance, Math.max(0, remain)); paint();
      pauseBtn.textContent = "❚❚"; pauseBtn.setAttribute("aria-label", "Video pausieren");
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
