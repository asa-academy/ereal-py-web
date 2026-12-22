/* Generado por i18n.py: traduce en pantalla los valores de la intranet. No editar. */
(function () {
  var D = {"Preventa": "Pre-sale", "En venta": "For sale", "Nuevo": "New", "Reservado": "Reserved", "Vendido": "Sold", "Departamento": "Apartment", "Monoambiente": "Studio", "Dúplex": "Duplex", "Casa": "House", "Terreno": "Land", "Oficina": "Office", "Local comercial": "Commercial premises", "Edificio": "Building", "desde": "from", "a partir de": "from", "En obra": "Under construction", "Sin empezar": "Not started", "Ambos (garantía y administración)": "Both (guarantee and administration)", "De garantía": "Guarantee", "De administración": "Administration", "No tiene": "None", "Aprobado": "Approved", "En trámite": "In progress", "No consta": "Not on record", "Sí": "Yes", "España": "Spain", "Brasil": "Brazil", "Perú": "Peru", "México": "Mexico", "Estados Unidos": "United States", "Canadá": "Canada", "Francia": "France", "Italia": "Italy", "Alemania": "Germany", "Suiza": "Switzerland", "Reino Unido": "United Kingdom", "Otro país": "Other country", "Menos de US$ 50.000": "Less than US$ 50,000", "Más de US$ 200.000": "More than US$ 200,000", "Aún no lo sé": "I don't know yet", "Destacado": "Featured", "Ver ficha": "View details"};
  function fix(root) {
    var w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null), n, list = [];
    while ((n = w.nextNode())) list.push(n);
    list.forEach(function (t) {
      var raw = t.nodeValue, k = raw.trim();
      if (k && Object.prototype.hasOwnProperty.call(D, k)) t.nodeValue = raw.replace(k, D[k]);
    });
  }
  function start() {
    fix(document.body);
    new MutationObserver(function (ms) {
      ms.forEach(function (m) {
        m.addedNodes.forEach(function (x) { if (x.nodeType === 1) fix(x); else if (x.nodeType === 3 && x.parentNode) fix(x.parentNode); });
      });
    }).observe(document.body, { childList: true, subtree: true });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();
