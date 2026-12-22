/* Últimas noticias del blog en la portada (solo en la web en español) */
(function () {
  var box = document.getElementById("blogHome");
  if (!box || document.documentElement.lang !== "es") { return; }
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  fetch("/blog/ultimas.json", { cache: "no-cache" }).then(function (r) { return r.json(); }).then(function (l) {
    if (!l.length) { return; }
    box.innerHTML = '<div class="container"><div class="bHome__h"><h2>Actualidad para inversores</h2><a class="more" href="/blog">Ver todas las noticias</a></div><div class="bGrid" data-n="' + l.length + '">' + l.map(function (a) {
      return '<a class="bCard" href="/blog/' + esc(a.slug) + '"><span class="bImg"><img src="/blog/img/' + esc(a.slug) + '.jpg" alt="' + esc(a.alt) + '" width="1200" height="675" loading="lazy"></span><span class="bTxt"><span class="bMeta"><span class="bCat">' + esc(a.categoria) + "</span><span>" + esc(a.fecha) + "</span><span>" + esc(a.min) + ' min</span></span><h3>' + esc(a.titulo) + '</h3><span class="bDesc">' + esc(a.entradilla) + '</span><span class="bMore">Leer la noticia <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg></span></span></a>';
    }).join("") + "</div></div>";
    box.hidden = false;
  }).catch(function () {});
})();
