const WHATSAPP = "595972900835";
const $ = (s) => document.querySelector(s);
$("#y").textContent = new Date().getFullYear();

// Cabecera transparente -> sólida
const head = $("#head"), menu = $("#menu"), burger = $("#burger");
const onScroll = () => head.classList.toggle("solid", window.scrollY > 60);
onScroll();
window.addEventListener("scroll", onScroll, { passive: true });
burger.addEventListener("click", () => {
  const open = menu.classList.toggle("open");
  burger.setAttribute("aria-expanded", open);
});
menu.querySelectorAll("a").forEach((a) => a.addEventListener("click", () => {
  menu.classList.remove("open");
  burger.setAttribute("aria-expanded", false);
}));

// Animación de entrada
const io = new IntersectionObserver((entries) => {
  entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } });
}, { threshold: 0.12 });
document.querySelectorAll(".reveal").forEach((el, i) => {
  el.style.transitionDelay = (i % 4) * 70 + "ms";
  io.observe(el);
});

// Carrusel de propiedades
const track = $("#track");
const step = () => track.querySelector(".prop").getBoundingClientRect().width + 24;
$("#prev").addEventListener("click", () => track.scrollBy({ left: -step(), behavior: "smooth" }));
$("#next").addEventListener("click", () => track.scrollBy({ left: step(), behavior: "smooth" }));

// Selección de interés
const fInteres = $("#f-interes");
const setSelect = (sel, val) => {
  const opt = [...sel.options].find((o) => o.text === val);
  if (opt) sel.value = opt.value;
};
document.querySelectorAll("[data-interes]").forEach((a) =>
  a.addEventListener("click", () => setSelect(fInteres, a.dataset.interes)));

// Buscador del hero -> formulario
$("#search").addEventListener("submit", (e) => {
  e.preventDefault();
  setSelect(fInteres, $("#s-interes").value);
  setSelect($("#f-presu"), $("#s-presu").value);
  const zona = $("#s-zona").value;
  if (!zona.startsWith("Cualquier")) $("#form textarea").value = "Zona de interés: " + zona;
  $("#contacto").scrollIntoView({ behavior: "smooth" });
});

// Formulario -> WhatsApp
$("#form").addEventListener("submit", (e) => {
  e.preventDefault();
  const f = new FormData(e.target), msg = $("#form-msg");
  const nombre = (f.get("nombre") || "").trim(), email = (f.get("email") || "").trim();
  if (!nombre || !/^\S+@\S+\.\S+$/.test(email)) { msg.textContent = "Revisa tu nombre y tu email."; return; }
  const texto = `Hola, soy ${nombre}.\nMe interesa: ${f.get("interes")}\nPresupuesto: ${f.get("presu")}\nEmail: ${email}\nTel: ${f.get("tel") || "-"}\n${f.get("msg") || ""}`;
  window.open("https://wa.me/" + WHATSAPP + "?text=" + encodeURIComponent(texto), "_blank");
  msg.textContent = "Gracias. Se ha abierto WhatsApp con tu mensaje.";
  e.target.reset();
});
