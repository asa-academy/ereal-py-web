// Galería de la ficha de proyecto (el contenido ya viene escrito desde el servidor)
(() => {
  const y = document.getElementById("y"); if (y) y.textContent = new Date().getFullYear();
  const nav = document.getElementById("nav"), bg = document.getElementById("burger");
  if (bg) bg.addEventListener("click", () => bg.setAttribute("aria-expanded", nav.classList.toggle("open")));
  const st = document.getElementById("gal-stage"); if (!st) return;
  const im = [...st.querySelectorAll("img")], th = [...document.querySelectorAll("#gal-thumbs button")], ct = document.getElementById("gal-count");
  if (im.length < 2) return;
  let i = 0, x0 = null;
  const ver = (k) => { i = (k + im.length) % im.length; im.forEach((e, n) => e.classList.toggle("on", n === i)); th.forEach((e, n) => e.classList.toggle("on", n === i)); ct.textContent = `${i + 1} / ${im.length}`; };
  document.getElementById("gal-prev").onclick = () => ver(i - 1);
  document.getElementById("gal-next").onclick = () => ver(i + 1);
  th.forEach((t, n) => t.onclick = () => ver(n));
  st.addEventListener("touchstart", (e) => x0 = e.touches[0].clientX, { passive: true });
  st.addEventListener("touchend", (e) => { if (x0 === null) return; const d = e.changedTouches[0].clientX - x0; if (Math.abs(d) > 40) ver(i + (d < 0 ? 1 : -1)); x0 = null; });
})();
