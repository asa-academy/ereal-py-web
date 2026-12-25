/* Últimas noticias del blog en la portada (en el idioma de la página) */
(function () {
  var box = document.getElementById("blogHome");
  var L = document.documentElement.lang, P = L === "es" ? "" : "/" + L;
  var T = {"es": ["Actualidad para inversores", "Ver todas las noticias", "Leer la noticia"], "ca": ["Actualitat per a inversors", "Veure totes les notícies", "Llegir la notícia"], "pt": ["Notícias para investidores", "Ver todas as notícias", "Ler a notícia"], "en": ["News for investors", "See all news", "Read the article"], "de": ["Nachrichten für Investoren", "Alle Nachrichten ansehen", "Artikel lesen"], "fr": ["L’actualité pour les investisseurs", "Voir toutes les actualités", "Lire l’article"]}[L];
  if (!box || !T) { return; }
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  fetch(P + "/blog/ultimas.json", { cache: "no-cache" }).then(function (r) { return r.json(); }).then(function (l) {
    if (!l.length) { return; }
    box.innerHTML = '<div class="container"><div class="bHome__h"><h2>' + T[0] + '</h2><a class="more" href="' + P + '/blog">' + T[1] + '</a></div><div class="bGrid" data-n="' + l.length + '">' + l.map(function (a) {
      return '<a class="bCard" href="' + esc(a.url) + '"><span class="bImg"><img src="' + esc(a.img) + '" alt="' + esc(a.alt) + '" width="1200" height="675" loading="lazy"></span><span class="bTxt"><span class="bMeta"><span class="bCat">' + esc(a.categoria) + "</span><span>" + esc(a.fecha) + "</span><span>" + esc(a.min) + ' min</span></span><h3>' + esc(a.titulo) + '</h3><span class="bDesc">' + esc(a.entradilla) + '</span><span class="bMore">' + T[2] + ' <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg></span></span></a>';
    }).join("") + "</div></div>";
    box.hidden = false;
  }).catch(function () {});
})();
