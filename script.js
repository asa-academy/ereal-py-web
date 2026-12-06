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
