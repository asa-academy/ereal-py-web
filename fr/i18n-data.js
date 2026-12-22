/* Generado por i18n.py: traduce en pantalla los valores de la intranet. No editar. */
(function () {
  var D = {"Preventa": "Prévente", "En venta": "À vendre", "Nuevo": "Neuf", "Reservado": "Réservé", "Vendido": "Vendu", "Departamento": "Appartement", "Monoambiente": "Studio", "Dúplex": "Duplex", "Casa": "Maison", "Terreno": "Terrain", "Oficina": "Bureau", "Local comercial": "Local commercial", "Edificio": "Immeuble", "desde": "à partir de", "a partir de": "à partir de", "En obra": "En travaux", "Sin empezar": "Non commencés", "Ambos (garantía y administración)": "Les deux (garantie et administration)", "De garantía": "De garantie", "De administración": "D'administration", "No tiene": "Aucune", "Aprobado": "Approuvé", "En trámite": "En cours", "No consta": "Non renseigné", "Sí": "Oui", "No": "Non", "España": "Espagne", "Brasil": "Brésil", "Chile": "Chili", "Bolivia": "Bolivie", "Perú": "Pérou", "Colombia": "Colombie", "Ecuador": "Équateur", "México": "Mexique", "Estados Unidos": "États-Unis", "Canadá": "Canada", "Francia": "France", "Italia": "Italie", "Alemania": "Allemagne", "Suiza": "Suisse", "Reino Unido": "Royaume-Uni", "Otro país": "Autre pays", "Menos de US$ 50.000": "Moins de 50 000 US$", "Más de US$ 200.000": "Plus de 200 000 US$", "Aún no lo sé": "Je ne sais pas encore", "Destacado": "En vedette", "Ver ficha": "Voir la fiche"};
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
