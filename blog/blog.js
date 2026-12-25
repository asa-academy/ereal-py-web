/* Blog · EReal PY: filtros, barra de lectura y copiar enlace */
(function () {
  var grid = document.getElementById("bGrid");
  if (grid) {
    var cards = [].slice.call(grid.children), btns = [].slice.call(document.querySelectorAll(".bFil button"));
    var filter = function (f) {
      var on = cards.filter(function (c) { var ok = f === "Todas" || c.dataset.c.split("|").indexOf(f) > -1; c.hidden = !ok; return ok; });
      // filas siempre completas: 1 grande, 2 medianas y el resto de tres en tres
      var r = on.length % 3, lead = r === 2 ? 0 : 1, half = r === 1 ? 0 : 2;
      on.forEach(function (c, i) { c.classList.toggle("lead", i < lead); c.classList.toggle("half", i >= lead && i < lead + half); });
      btns.forEach(function (b) { b.setAttribute("aria-pressed", b.dataset.f === f); });
    };
    btns.forEach(function (b) { b.addEventListener("click", function () { filter(b.dataset.f); }); });
    filter("Todas");
  }
  var bar = document.querySelector(".bProg i"), body = document.querySelector(".bBody");
  if (bar && body) {
    var draw = function () { var r = body.getBoundingClientRect(); bar.style.transform = "scaleX(" + Math.min(1, Math.max(0, -r.top / Math.max(1, r.height - innerHeight))) + ")"; };
    addEventListener("scroll", draw, { passive: true }); draw();
  }
  document.querySelectorAll("[data-copy]").forEach(function (b) {
    b.addEventListener("click", function () { navigator.clipboard.writeText(b.dataset.copy).then(function () { b.textContent = b.dataset.ok || "Enlace copiado"; }); });
  });
})();
