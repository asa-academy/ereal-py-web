/* Generado por i18n.py: traduce en pantalla los valores de la intranet. No editar. */
(function () {
  var D = {"Preventa": "Na planta", "En venta": "À venda", "Nuevo": "Novo", "Departamento": "Apartamento", "Monoambiente": "Studio", "Dúplex": "Duplex", "Oficina": "Escritório", "Local comercial": "Loja comercial", "Edificio": "Edifício", "desde": "a partir de", "En obra": "Em obras", "Sin empezar": "Não iniciada", "Ambos (garantía y administración)": "Ambos (garantia e administração)", "De garantía": "De garantia", "De administración": "De administração", "No tiene": "Não tem", "Aprobado": "Aprovada", "En trámite": "Em andamento", "No consta": "Não consta", "Sí": "Sim", "No": "Não", "España": "Espanha", "Uruguay": "Uruguai", "Bolivia": "Bolívia", "Perú": "Peru", "Colombia": "Colômbia", "Ecuador": "Equador", "Francia": "França", "Italia": "Itália", "Alemania": "Alemanha", "Suiza": "Suíça", "Otro país": "Outro país", "Más de US$ 200.000": "Mais de US$ 200.000", "Aún no lo sé": "Ainda não sei", "Destacado": "Destaque"};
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
