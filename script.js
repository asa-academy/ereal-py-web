// ====== AJUSTES (rellenar con los datos reales) ======
const CONFIG = {
  whatsapp: "",            // ej. "595981123456" (solo números, con prefijo de país)
  email: "",               // ej. "hola@ereal.py"
  youtube: ""              // URL del canal de YouTube
};
// =====================================================

const $ = (s) => document.querySelector(s);
$("#y").textContent = new Date().getFullYear();

// Nav: fondo al hacer scroll + menú móvil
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

// Enlaces configurables
if (CONFIG.whatsapp) $("#wa-link").href = "https://wa.me/" + CONFIG.whatsapp;
else $("#wa-link").closest("li").style.display = "none";
if (CONFIG.youtube) $("#yt-link").href = CONFIG.youtube;

// Formulario: abre WhatsApp o correo con el mensaje preparado
$("#form").addEventListener("submit", (e) => {
  e.preventDefault();
  const f = new FormData(e.target);
  const nombre = (f.get("nombre") || "").trim(), email = (f.get("email") || "").trim();
  const msg = $("#form-msg");
  if (!nombre || !/^\S+@\S+\.\S+$/.test(email)) { msg.textContent = "Revisa tu nombre y tu email."; return; }
  const texto = `Hola, soy ${nombre}. Me interesa: ${f.get("interes")}.\nEmail: ${email}\nTel: ${f.get("tel") || "-"}\n${f.get("msg") || ""}`;
  if (CONFIG.whatsapp) {
    window.open("https://wa.me/" + CONFIG.whatsapp + "?text=" + encodeURIComponent(texto), "_blank");
    msg.textContent = "Gracias. Se ha abierto WhatsApp con tu mensaje.";
  } else if (CONFIG.email) {
    location.href = "mailto:" + CONFIG.email + "?subject=" + encodeURIComponent("Consulta web E-REAL PY") + "&body=" + encodeURIComponent(texto);
    msg.textContent = "Gracias. Se ha abierto tu correo con el mensaje.";
  } else {
    msg.textContent = "Gracias. Hemos recibido tu consulta.";
  }
  e.target.reset();
});
