// Medición de visitas (Google Analytics). Solo se carga si el visitante acepta.
(function () {
  var ID = "G-EV9K5N7X3W", KEY = "ereal_medicion";
  var T = {
    es: ["Cookies de medición", "Usamos Google Analytics para saber qué proyectos y páginas interesan más. Solo se activa si aceptas.", "Aceptar", "Rechazar", "Más información"],
    ca: ["Galetes de mesurament", "Fem servir Google Analytics per saber quins projectes i pàgines interessen més. Només s'activa si ho acceptes.", "Acceptar", "Rebutjar", "Més informació"],
    pt: ["Cookies de medição", "Usamos o Google Analytics para saber quais projetos e páginas interessam mais. Só é ativado se você aceitar.", "Aceitar", "Recusar", "Mais informações"],
    en: ["Analytics cookies", "We use Google Analytics to see which projects and pages people find most useful. It only runs if you accept.", "Accept", "Reject", "More information"],
    de: ["Analyse-Cookies", "Mit Google Analytics sehen wir, welche Projekte und Seiten am meisten interessieren. Es wird nur aktiviert, wenn Sie zustimmen.", "Akzeptieren", "Ablehnen", "Mehr erfahren"],
    fr: ["Cookies de mesure", "Nous utilisons Google Analytics pour savoir quels projets et quelles pages intéressent le plus. Il ne s'active que si vous acceptez.", "Accepter", "Refuser", "En savoir plus"]
  };
  var m = location.pathname.match(/^\/(ca|pt|en|de|fr)(\/|$)/), lang = m ? m[1] : "es", t = T[lang];
  var get = function () { try { return localStorage.getItem(KEY); } catch (e) { return null; } };
  var set = function (v) { try { localStorage.setItem(KEY, v); } catch (e) {} };
  var on = false;
  function start() {
    if (on) return; on = true;
    window["ga-disable-" + ID] = false;
    window.dataLayer = window.dataLayer || [];
    window.gtag = window.gtag || function () { window.dataLayer.push(arguments); };
    gtag("js", new Date());
    gtag("config", ID, { allow_google_signals: false, allow_ad_personalization_signals: false });
    var s = document.createElement("script"); s.async = true; s.src = "https://www.googletagmanager.com/gtag/js?id=" + ID; document.head.appendChild(s);
  }
  function stop() {
    window["ga-disable-" + ID] = true; on = false;
    var hosts = ["", location.hostname, "." + location.hostname.replace(/^www\./, "")];
    document.cookie.split(";").forEach(function (c) {
      var n = c.split("=")[0].trim(); if (!/^_ga/.test(n)) return;
      hosts.forEach(function (h) { document.cookie = n + "=; Max-Age=0; path=/" + (h ? "; domain=" + h : ""); });
    });
  }
  function track(name, p) { if (on) gtag("event", name, p || {}); }
  window.erealMedir = track;
  function banner() {
    if (document.getElementById("er-ck")) return;
    var d = document.createElement("div"); d.id = "er-ck"; d.setAttribute("role", "region"); d.setAttribute("aria-label", t[0]);
    d.innerHTML = '<style>#er-ck{position:fixed;left:20px;bottom:20px;z-index:9000;width:min(400px,calc(100vw - 32px));box-sizing:border-box;background:#fff;color:#0B1F3A;border-radius:16px;padding:20px;box-shadow:0 14px 44px rgba(11,31,58,.28);font:400 14px/1.5 Inter,Arial,sans-serif}#er-ck b{display:block;font:700 16px "Plus Jakarta Sans",Inter,sans-serif;margin-bottom:6px}#er-ck p{margin:0 0 14px;color:#46566E}#er-ck a{color:#0B1F3A;text-decoration:underline}#er-ck div{display:flex;gap:10px}#er-ck button{flex:1;border:1.5px solid #0B1F3A;background:#0B1F3A;color:#fff;border-radius:10px;padding:11px;font:600 14px Inter,Arial,sans-serif;cursor:pointer}#er-ck button:focus-visible{outline:3px solid #FF4D3D;outline-offset:2px}@media(max-width:600px){#er-ck{left:16px;bottom:16px;padding:16px;z-index:100000}}</style>' +
      "<b>" + t[0] + "</b><p>" + t[1] + ' <a href="' + (lang === "es" ? "" : "/" + lang) + '/cookies">' + t[4] + '</a></p><div><button data-v="no">' + t[3] + '</button><button data-v="si">' + t[2] + "</button></div>";
    d.addEventListener("click", function (e) { var b = e.target.closest("[data-v]"); if (!b) return; var v = b.getAttribute("data-v"); set(v); d.remove(); v === "si" ? start() : stop(); });
    document.body.appendChild(d);
  }
  document.addEventListener("click", function (e) {
    if (!e.target.closest) return;
    if (e.target.closest("[data-cookies]")) { e.preventDefault(); banner(); return; }
    var a = e.target.closest("a[href]"); if (!a) return;
    var h = a.href, q = new URLSearchParams(location.search).get("p") || "";
    var p = { pagina: location.pathname }; if (q) p.proyecto = q;
    if (/wa\.me|whatsapp/i.test(h)) track("clic_whatsapp", p);
    else if (/\/\/t\.me/i.test(h)) track("clic_telegram", p);
    else if (/\.pdf(\?|$)/i.test(h) || a.hasAttribute("download")) track("descarga_brochure", p);
    else if (/\/agendar(\?|#|$)/.test(h)) track("clic_agendar", p);
  }, true);
  document.addEventListener("ereal:reserva", function (e) { track("generate_lead", { servicio: (e.detail || {}).servicio || "" }); });
  document.addEventListener("ereal:colabora", function () { track("generate_lead", { servicio: "colabora" }); });
  function init() { var v = get(); if (v === "si") start(); else if (v !== "no") banner(); }
  document.body ? init() : document.addEventListener("DOMContentLoaded", init);
})();
