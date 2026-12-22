/* Generado por i18n.py: traduce en pantalla los valores de la intranet. No editar. */
(function () {
  var D = {"Preventa": "Prevenda", "En venta": "En venda", "Nuevo": "Nou", "Reservado": "Reservat", "Vendido": "Venut", "Departamento": "Pis", "Monoambiente": "Estudi", "Terreno": "Terreny", "Edificio": "Edifici", "desde": "des de", "Sin empezar": "Sense començar", "Ambos (garantía y administración)": "Tots dos (garantia i administració)", "De garantía": "De garantia", "De administración": "D'administració", "No tiene": "No en té", "Aprobado": "Aprovat", "En trámite": "En tràmit", "España": "Espanya", "Bolivia": "Bolívia", "Colombia": "Colòmbia", "Ecuador": "Equador", "México": "Mèxic", "Estados Unidos": "Estats Units", "Canadá": "Canadà", "Francia": "França", "Italia": "Itàlia", "Alemania": "Alemanya", "Suiza": "Suïssa", "Reino Unido": "Regne Unit", "Otro país": "Un altre país", "Menos de US$ 50.000": "Menys de US$ 50.000", "Más de US$ 200.000": "Més de US$ 200.000", "Aún no lo sé": "Encara no ho sé", "Destacado": "Destacat", "Ver ficha": "Veure fitxa"};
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
