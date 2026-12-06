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

// Buscador -> contacto
$("#finder").addEventListener("submit", (e) => {
  e.preventDefault();
  setInteres($("#f-quiero").value);
  const z = $("#f-zona").value.trim();
  if (z) $("#cform textarea").value = "Zona / referencia: " + z;
  $("#contacto").scrollIntoView({ behavior: "smooth" });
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
  const V = "https://videos.pexels.com/video-files/";
  const clips = [
    { src: V + "5866487/5866487-hd_1280_720_25fps.mp4", word: "Comparte tus logros" },
    { src: V + "17171751/17171751-hd_1280_720_30fps.mp4", word: "Propiedades que inspiran" },
    { src: V + "7647259/7647259-hd_1280_720_24fps.mp4", word: "Descubre tu próximo hogar" },
    { src: V + "36808131/15596990_1280_720_30fps.mp4", word: "Asunción, la ciudad que crece" },
    { src: V + "5866484/5866484-hd_1280_720_25fps.mp4", word: "Celebra tu inversión" }
  ];
  const DUR = 6500;
  const vids = [...document.querySelectorAll(".reel__v")];
  const word = document.getElementById("reel-word");
  const bars = document.getElementById("reel-bars");
  const pauseBtn = document.getElementById("reel-pause");
  let i = 0, cur = 0, timer, raf, start, paused = false, elapsed = 0;

  clips.forEach((c, k) => {
    const b = document.createElement("button");
    b.setAttribute("aria-label", "Vídeo " + (k + 1));
    b.innerHTML = "<i></i>";
    b.addEventListener("click", () => go(k));
    bars.appendChild(b);
  });
  const barEls = [...bars.children];

  const load = (v, k) => { if (v.dataset.k != k) { v.src = clips[k].src; v.dataset.k = k; v.load(); } };
  const setWord = (t) => {
    word.classList.add("out");
    setTimeout(() => { word.textContent = t; word.classList.remove("out"); word.classList.add("in");
      requestAnimationFrame(() => requestAnimationFrame(() => word.classList.remove("in"))); }, 500);
  };
  const paint = () => {
    const p = Math.min(1, (elapsed + (paused ? 0 : performance.now() - start)) / DUR);
    barEls.forEach((b, k) => { b.classList.toggle("done", k < i); b.firstChild.style.transform = k === i ? `scaleX(${p})` : ""; });
    if (!paused) raf = requestAnimationFrame(paint);
  };
  function show(k) {
    i = k;
    const on = vids[cur], off = vids[1 - cur];
    load(off, k);
    off.currentTime = 0;
    off.play().catch(() => {});
    off.classList.add("is-on"); on.classList.remove("is-on");
    setTimeout(() => on.pause(), 1500);
    cur = 1 - cur;
    setWord(clips[k].word);
    // precarga del siguiente
    setTimeout(() => load(vids[1 - cur], (k + 1) % clips.length), 1600);
    elapsed = 0; start = performance.now();
    clearTimeout(timer); cancelAnimationFrame(raf);
    if (!paused) { timer = setTimeout(() => show((i + 1) % clips.length), DUR); paint(); }
  }
  function go(k) { if (k !== i) show(k); }
  pauseBtn.addEventListener("click", () => {
    paused = !paused;
    const v = vids[cur];
    if (paused) { elapsed += performance.now() - start; clearTimeout(timer); cancelAnimationFrame(raf); v.pause(); pauseBtn.textContent = "▶"; pauseBtn.setAttribute("aria-label", "Reproducir vídeo"); }
    else { start = performance.now(); v.play().catch(() => {}); timer = setTimeout(() => show((i + 1) % clips.length), DUR - elapsed); paint(); pauseBtn.textContent = "❚❚"; pauseBtn.setAttribute("aria-label", "Pausar vídeo"); }
  });
  // primer clip
  load(vids[0], 0); vids[0].play().catch(() => {});
  word.textContent = clips[0].word;
  load(vids[1], 1);
  start = performance.now();
  timer = setTimeout(() => show(1), DUR); paint();
  vids.forEach((v) => v.addEventListener("ended", () => { v.currentTime = 0; v.play().catch(() => {}); }));
})();
