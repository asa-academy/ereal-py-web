/* Llamadas al canal de Telegram de EReal PY (t.me/erealpy).
   Se pinta en cualquier <div data-tg="band|side|card"></div> y como tarjeta dentro del listado. */
(function () {
  var URL = "https://t.me/erealpy";
  var PLANE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 11.5 22 3.6c.9-.3 1.7.2 1.4 1.6l-3.4 16c-.2 1.1-.9 1.4-1.8.9l-5-3.7-2.4 2.3c-.3.3-.5.5-1 .5l.4-5.1L19.4 7.8c.4-.4-.1-.6-.6-.2L7.3 14.8 2.4 13.3c-1.1-.3-1.1-1.1.2-1.6z"/></svg>';
  var CHECK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.2 4.2L19 7"/></svg>';
  var BTN = function (txt) {
    return '<a class="tgBtn" href="' + URL + '" target="_blank" rel="noopener">' + PLANE + "<span>" + txt + '</span><i aria-hidden="true">→</i></a>';
  };
  var LIVE = '<span class="tgLive"><i></i>Active channel · @erealpy</span>';

  var T = {
    band: function () {
      return '<section class="tgBand"><div class="container tgBand__in">' +
        '<div class="tgBand__txt">' + LIVE +
        '<h2>The best pre-sales reach our Telegram <em>first</em></h2>' +
        '<p>Before publishing them on the website, we share them with our investor community.</p>' +
        '<ul><li>' + CHECK + 'Units at launch prices</li><li>' + CHECK + 'Data-driven analysis of each project</li><li>' + CHECK + 'Alerts for the last available units</li></ul>' +
        BTN("Join the channel for free") + '<small>Free · no spam · leave whenever you like</small></div>' +
        '<div class="tgBand__qr"><div class="tgQr"><img src="/tg-qr.svg" alt="Telegram channel QR @erealpy" width="190" height="190"><b>@EREALPY</b><span>Scan it with your phone</span></div>' +
        '<span class="tgPlane tgPlane--1">' + PLANE + '</span><span class="tgPlane tgPlane--2">' + PLANE + "</span></div>" +
        "</div></section>";
    },
    side: function () {
      return '<div class="tgSide">' + LIVE +
        "<h3>Interested in investments like this?</h3>" +
        "<p>Get new pre-sales on Telegram before they appear on the website.</p>" +
        BTN("Join the channel") + "</div>";
    },
    card: function () {
      return '<a class="tgCard" href="' + URL + '" target="_blank" rel="noopener">' + LIVE +
        '<span class="tgCard__icon">' + PLANE + "</span>" +
        "<h3>Want to see pre-sales before anyone else?</h3>" +
        "<p>Our Telegram community receives new projects first, with launch prices and analysis.</p>" +
        '<span class="tgBtn tgBtn--sm">' + PLANE + "<span>Join the channel</span><i>→</i></span></a>";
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
