const WHATSAPP = "595972900835";
const $ = (s) => document.querySelector(s);
$("#y").textContent = new Date().getFullYear();

// Nav
const nav = $("#nav"), menu = $("#menu"), burger = $("#burger");
const onScroll = () => nav.classList.toggle("solid", window.scrollY > 40);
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

// Selecciona el interés en el formulario al pulsar un botón/tarjeta
const fInteres = $("#f-interes");
const setSelect = (sel, val) => {
  const opt = [...sel.options].find((o) => o.text === val);
  if (opt) sel.value = opt.value;
};
document.querySelectorAll("[data-interes]").forEach((a) =>
  a.addEventListener("click", () => setSelect(fInteres, a.dataset.interes)));

// Buscador del hero -> formulario de contacto
$("#search").addEventListener("submit", (e) => {
  e.preventDefault();
  setSelect(fInteres, $("#s-interes").value);
  setSelect($("#f-presu"), $("#s-presu").value);
  $("#contacto").scrollIntoView({ behavior: "smooth" });
});

// Formulario -> WhatsApp con el mensaje preparado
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
