/* Generado por i18n.py: traduce en pantalla los valores de la intranet. No editar. */
(function () {
  var D = {"Preventa": "Vorverkauf", "En venta": "Zu verkaufen", "Nuevo": "Neu", "Reservado": "Reserviert", "Vendido": "Verkauft", "Departamento": "Wohnung", "Monoambiente": "Studio", "Dúplex": "Maisonette", "Casa": "Haus", "Terreno": "Grundstück", "Oficina": "Büro", "Local comercial": "Gewerbefläche", "Edificio": "Gebäude", "desde": "ab", "a partir de": "ab", "En obra": "Im Bau", "Sin empezar": "Nicht begonnen", "Ambos (garantía y administración)": "Beides (Sicherheit und Verwaltung)", "De garantía": "Sicherheit", "De administración": "Verwaltung", "No tiene": "Keine", "Aprobado": "Genehmigt", "En trámite": "In Bearbeitung", "No consta": "Nicht bekannt", "Sí": "Ja", "No": "Nein", "España": "Spanien", "Argentina": "Argentinien", "Brasil": "Brasilien", "Bolivia": "Bolivien", "Perú": "Peru", "Colombia": "Kolumbien", "México": "Mexiko", "Estados Unidos": "Vereinigte Staaten", "Canadá": "Kanada", "Francia": "Frankreich", "Italia": "Italien", "Alemania": "Deutschland", "Suiza": "Schweiz", "Reino Unido": "Vereinigtes Königreich", "Otro país": "Anderes Land", "Menos de US$ 50.000": "Weniger als 50.000 US$", "Más de US$ 200.000": "Mehr als 200.000 US$", "Aún no lo sé": "Weiß ich noch nicht", "Destacado": "Hervorgehoben", "Ver ficha": "Details ansehen"};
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
