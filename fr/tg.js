/* Llamadas al canal de Telegram de EReal PY (t.me/erealpy).
   Se pinta en cualquier <div data-tg="band|side|card"></div> y como tarjeta dentro del listado. */
(function () {
  var URL = "https://t.me/erealpy";
  var PLANE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 11.5 22 3.6c.9-.3 1.7.2 1.4 1.6l-3.4 16c-.2 1.1-.9 1.4-1.8.9l-5-3.7-2.4 2.3c-.3.3-.5.5-1 .5l.4-5.1L19.4 7.8c.4-.4-.1-.6-.6-.2L7.3 14.8 2.4 13.3c-1.1-.3-1.1-1.1.2-1.6z"/></svg>';
  var CHECK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.2 4.2L19 7"/></svg>';
  var BTN = function (txt) {
    return '<a class="tgBtn" href="' + URL + '" target="_blank" rel="noopener">' + PLANE + "<span>" + txt + '</span><i aria-hidden="true">→</i></a>';
  };
  var LIVE = '<span class="tgLive"><i></i>Canal actif · @erealpy</span>';

  var T = {
    band: function () {
      return '<section class="tgBand"><div class="container tgBand__in">' +
        '<div class="tgBand__txt">' + LIVE +
        '<h2>Les meilleures préventes arrivent <em>d\'abord</em> sur notre Telegram</h2>' +
        '<p>Avant de les publier sur le site, nous les partageons avec notre communauté d\'investisseurs.</p>' +
        '<ul><li>' + CHECK + 'Lots au prix de lancement</li><li>' + CHECK + 'Analyse chiffrée de chaque projet</li><li>' + CHECK + 'Alerte sur les derniers lots disponibles</li></ul>' +
        BTN("Rejoindre gratuitement le canal") + '<small>Gratuit · sans spam · désinscription à tout moment</small></div>' +
        '<div class="tgBand__qr"><div class="tgQr"><img src="/tg-qr.svg" alt="QR du canal Telegram @erealpy" width="190" height="190"><b>@EREALPY</b><span>Scannez-le avec votre téléphone</span></div>' +
        '<span class="tgPlane tgPlane--1">' + PLANE + '</span><span class="tgPlane tgPlane--2">' + PLANE + "</span></div>" +
        "</div></section>";
    },
    side: function () {
      return '<div class="tgSide">' + LIVE +
        "<h3>Des investissements comme celui-ci vous intéressent ?</h3>" +
        "<p>Recevez les nouvelles préventes sur Telegram avant leur parution sur le site.</p>" +
        BTN("Rejoindre le canal") + "</div>";
    },
    card: function () {
      return '<a class="tgCard" href="' + URL + '" target="_blank" rel="noopener">' + LIVE +
        '<span class="tgCard__icon">' + PLANE + "</span>" +
        "<h3>Vous voulez voir les préventes avant tout le monde ?</h3>" +
        "<p>Notre communauté Telegram reçoit en premier les nouveaux projets, avec les prix de lancement et l'analyse.</p>" +
        '<span class="tgBtn tgBtn--sm">' + PLANE + "<span>Rejoindre le canal</span><i>→</i></span></a>";
    }
  };

  function paint(root) {
    (root || document).querySelectorAll("[data-tg]:not([data-tg-done])").forEach(function (el) {
      var f = T[el.getAttribute("data-tg")];
      if (f) { el.innerHTML = f(); el.setAttribute("data-tg-done", "1"); }
    });
  }

  /* Tarjeta dentro del listado, tras la 5.ª propiedad (o al final si hay menos) */
  function gridCard() {
    var g = document.getElementById("l-grid");
    if (!g || g.querySelector(".tgCardWrap")) { return; }
    var cards = g.querySelectorAll(".lcard");
    if (cards.length < 2) { return; }
    var w = document.createElement("div");
    w.className = "tgCardWrap";
    w.innerHTML = T.card();
    var ref = cards[Math.min(5, cards.length) - 1];
    ref.parentNode.insertBefore(w, ref.nextSibling);
  }

  function start() {
    paint();
    var g = document.getElementById("l-grid");
    if (g) {
      gridCard();
      new MutationObserver(function () { gridCard(); }).observe(g, { childList: true });
    }
  }
  if (document.readyState === "loading") { document.addEventListener("DOMContentLoaded", start); } else { start(); }
  window.EREAL_TG = { paint: paint, url: URL };
})();
