/* Reserva de la llamada de diagnóstico · EReal PY
   Se monta en cualquier elemento [data-agenda-widget]. Lee las horas libres del CRM y crea la cita. */
(function () {
  var API = "https://erealpy-crm.vercel.app/api/public/booking";
  var PY = "America/Asuncion";
  var COUNTRIES = [
    ["España", "Europe/Madrid"], ["Paraguay", PY], ["Argentina", "America/Argentina/Buenos_Aires"], ["Uruguay", "America/Montevideo"],
    ["Brasil", "America/Sao_Paulo"], ["Chile", "America/Santiago"], ["Bolivia", "America/La_Paz"], ["Perú", "America/Lima"],
    ["Colombia", "America/Bogota"], ["Ecuador", "America/Guayaquil"], ["Venezuela", "America/Caracas"], ["México", "America/Mexico_City"],
    ["Estados Unidos", ""], ["Canadá", ""], ["Portugal", "Europe/Lisbon"], ["Francia", "Europe/Paris"], ["Italia", "Europe/Rome"],
    ["Alemania", "Europe/Berlin"], ["Suiza", "Europe/Zurich"], ["Reino Unido", "Europe/London"], ["Andorra", "Europe/Andorra"], ["Otro país", ""]
  ];
  var SERVICES = [["inversion", "Investissement immobilier"], ["residencia", "Résidence au Paraguay"], ["empresa", "Société et fiscalité"], ["shopper", "Personal shopper en investissement"], ["otro", "Autre motif"]];
  var BUDGETS = ["Menos de US$ 50.000", "US$ 50.000 – 100.000", "US$ 100.000 – 200.000", "Más de US$ 200.000", "Aún no lo sé"];
  var browserTz = (function () { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || ""; } catch (e) { return ""; } })();
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function fmt(d, tz, o) { try { return new Intl.DateTimeFormat("fr-FR", Object.assign({ timeZone: tz }, o)).format(d); } catch (e) { return ""; } }
  function hm(d, tz) { return fmt(d, tz, { hour: "2-digit", minute: "2-digit", hour12: false }); }
  function dayKey(d) { return fmt(d, PY, { year: "numeric", month: "2-digit", day: "2-digit" }); }
  function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
  function guessCountry() {
    for (var i = 0; i < COUNTRIES.length; i++) if (COUNTRIES[i][1] && COUNTRIES[i][1] === browserTz) return COUNTRIES[i][0];
    return /^Europe\//.test(browserTz) ? "" : "";
  }
  function tzOf(country) {
    for (var i = 0; i < COUNTRIES.length; i++) if (COUNTRIES[i][0] === country) return COUNTRIES[i][1] || browserTz || "Europe/Madrid";
    return browserTz || "Europe/Madrid";
  }
  function placeName(country, tz) {
    if (country && country !== "Otro país" && COUNTRIES.some(function (c) { return c[0] === country && c[1]; })) return country;
    return "votre fuseau horaire";
  }

  function mount(root) {
    var params = new URLSearchParams(location.search);
    var st = { slots: [], day: "", slot: "", country: guessCountry(), service: params.get("motivo") || root.getAttribute("data-motivo") || "" };
    root.classList.add("agw");
    root.innerHTML =
      '<div class="agw__card">' +
      '<div class="agw__steps"><span class="on" data-s="1">1 · Jour et heure</span><span data-s="2">2 · Vos coordonnées</span><span data-s="3">3 · Confirmation</span></div>' +
      '<div class="agw__pane" data-p="1">' +
        '<label class="agw__f agw__f--inline"><span>De quel pays nous appelez-vous ?</span><select data-k="country"><option value="">Choisissez votre pays</option>' + COUNTRIES.map(function (c) { return '<option value="' + esc(c[0]) + '">' + esc(c[0]) + '</option>'; }).join("") + '</select></label>' +
        '<p class="agw__tz" data-k="tzline"></p>' +
        '<div class="agw__days" data-k="days"><p class="agw__msg">Chargement de l\'agenda…</p></div>' +
        '<div class="agw__times" data-k="times"></div>' +
        '<div class="agw__bar"><span data-k="picked">Choisissez un jour et une heure.</span><button type="button" class="agw__btn" data-k="next" disabled>Continuer</button></div>' +
      '</div>' +
      '<form class="agw__pane" data-p="2" hidden novalidate>' +
        '<div class="agw__sum" data-k="sum"></div>' +
        '<div class="agw__grid">' +
          '<label class="agw__f agw__f--full"><span>Nom complet</span><input name="name" autocomplete="name" required></label>' +
          '<label class="agw__f"><span>E-mail</span><input name="email" type="email" autocomplete="email" required></label>' +
          '<label class="agw__f"><span>Numéro WhatsApp</span><input name="phone" type="tel" autocomplete="tel" placeholder="+34 600 000 000" required></label>' +
          '<label class="agw__f"><span>Pays de résidence</span><select name="country" required><option value="">Choisissez votre pays</option>' + COUNTRIES.map(function (c) { return '<option value="' + esc(c[0]) + '">' + esc(c[0]) + '</option>'; }).join("") + '</select></label>' +
          '<label class="agw__f"><span>Motif de votre demande</span><select name="service" required><option value="">Choisissez un service</option>' + SERVICES.map(function (s) { return '<option value="' + s[0] + '">' + esc(s[1]) + '</option>'; }).join("") + '</select></label>' +
          '<label class="agw__f agw__f--full" data-k="budget" hidden><span>Budget approximatif</span><select name="budget"><option value="">Choisissez une fourchette</option>' + BUDGETS.map(function (b) { return '<option value="' + esc(b) + '">' + esc(b) + '</option>'; }).join("") + '</select></label>' +
          '<label class="agw__f agw__f--full"><span>Commentaire <i>(facultatif)</i></span><textarea name="comment" rows="3" placeholder="Dites-nous brièvement ce que vous recherchez"></textarea></label>' +
          '<input name="website" tabindex="-1" autocomplete="off" class="agw__hp" aria-hidden="true">' +
          '<label class="agw__chk agw__f--full"><input type="checkbox" name="ok" required> <span>J\'accepte qu\'EReal PY utilise mes données pour organiser cet appel, conformément à la <a href="/fr/privacidad" target="_blank" style="text-decoration:underline">politique de confidentialité</a>.</span></label>' +
        '</div>' +
        '<p class="agw__err" data-k="err" role="alert"></p>' +
        '<div class="agw__bar"><button type="button" class="agw__link" data-k="back">← Changer l\'heure</button><button type="submit" class="agw__btn" data-k="send">Confirmer mon appel</button></div>' +
      '</form>' +
      '<div class="agw__pane agw__done" data-p="3" hidden></div>' +
      '</div>';
    var q = function (k) { return root.querySelector('[data-k="' + k + '"]'); };
    var form = root.querySelector('form');
    var cSel = q("country");
    if (st.country) cSel.value = st.country;
    if (st.service) form.service.value = st.service;
    function step(n) {
      root.querySelectorAll(".agw__pane").forEach(function (p) { p.hidden = p.getAttribute("data-p") !== String(n); });
      root.querySelectorAll(".agw__steps span").forEach(function (s) { s.classList.toggle("on", s.getAttribute("data-s") === String(n)); s.classList.toggle("done", +s.getAttribute("data-s") < n); });
      if (root.getBoundingClientRect().top < 0) root.scrollIntoView({ behavior: "smooth", block: "start" });
    }
    function clientTz() { return tzOf(cSel.value || st.country); }
    function showClient() { var tz = clientTz(); return tz && tz !== PY; }
    function tzLine() {
      var tz = clientTz();
      q("tzline").innerHTML = showClient()
        ? 'Horaires des appels : <b>du lundi au vendredi de 9h00 à 17h45, heure du Paraguay</b>. Sous chaque horaire, nous indiquons l\'équivalent en ' + esc(placeName(cSel.value, tz)) + '.'
        : 'Horaires des appels : <b>du lundi au vendredi de 9h00 à 17h45, heure du Paraguay</b>.';
    }
    function renderDays() {
      var byDay = {};
      st.slots.forEach(function (s) { var k = dayKey(new Date(s)); (byDay[k] = byDay[k] || []).push(s); });
      var keys = Object.keys(byDay);
      if (!keys.length) { q("days").innerHTML = '<p class="agw__msg">Il n\'y a plus de créneaux libres dans les prochaines semaines. Écrivez-nous sur WhatsApp et nous vous trouverons un créneau.</p>'; return; }
      if (!st.day || !byDay[st.day]) st.day = keys[0];
      q("days").innerHTML = keys.map(function (k) {
        var d = new Date(byDay[k][0]);
        return '<button type="button" class="agw__day' + (k === st.day ? " on" : "") + '" data-day="' + k + '"><small>' + esc(cap(fmt(d, PY, { weekday: "short" }).replace(".", ""))) + '</small><b>' + esc(fmt(d, PY, { day: "numeric" })) + '</b><small>' + esc(fmt(d, PY, { month: "short" }).replace(".", "")) + '</small><i>' + byDay[k].length + ' libres</i></button>';
      }).join("");
      q("days").querySelectorAll("[data-day]").forEach(function (b) { b.addEventListener("click", function () { st.day = b.getAttribute("data-day"); st.slot = ""; renderDays(); }); });
      var tz = clientTz();
      q("times").innerHTML = '<p class="agw__dayttl">' + esc(cap(fmt(new Date(byDay[st.day][0]), PY, { weekday: "long", day: "numeric", month: "long" }))) + '</p><div class="agw__tgrid">' +
        byDay[st.day].map(function (s) {
          var d = new Date(s);
          return '<button type="button" class="agw__time' + (s === st.slot ? " on" : "") + '" data-slot="' + s + '"><b>' + hm(d, PY) + '</b><span>Paraguay</span>' + (showClient() ? '<em>' + hm(d, tz) + ' ' + esc(placeName(cSel.value, tz) === "votre fuseau horaire" ? "votre heure" : placeName(cSel.value, tz)) + '</em>' : "") + '</button>';
        }).join("") + '</div>';
      q("times").querySelectorAll("[data-slot]").forEach(function (b) { b.addEventListener("click", function () { st.slot = b.getAttribute("data-slot"); renderDays(); }); });
      picked();
    }
    function whenText(s) {
      var d = new Date(s), tz = clientTz();
      var py = cap(fmt(d, PY, { weekday: "long", day: "numeric", month: "long" })) + ' à <b>' + hm(d, PY) + '</b> (heure du Paraguay)';
      return showClient() ? py + ' · <b>' + hm(d, tz) + '</b>  ·  ' + esc(placeName(cSel.value, tz) === "votre fuseau horaire" ? "votre heure locale" : placeName(cSel.value, tz)) : py;
    }
    function picked() {
      q("next").disabled = !st.slot;
      q("picked").innerHTML = st.slot ? whenText(st.slot) + ' · 45 min' : 'Choisissez un jour et une heure.';
    }
    cSel.addEventListener("change", function () { st.country = cSel.value; if (!form.country.value) form.country.value = cSel.value; tzLine(); if (st.slots.length) renderDays(); });
    form.service.addEventListener("change", function () { q("budget").hidden = form.service.value !== "inversion"; });
    q("budget").hidden = form.service.value !== "inversion";
    q("next").addEventListener("click", function () { if (!st.slot) return; if (!form.country.value && cSel.value) form.country.value = cSel.value; q("sum").innerHTML = '<b>Votre appel</b><span>' + whenText(st.slot) + ' · 45 minutes sur Google Meet</span>'; step(2); });
    q("back").addEventListener("click", function () { step(1); });
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var err = q("err"); err.textContent = "";
      if (!form.ok.checked) { err.textContent = "Cochez la case pour réserver l'appel."; return; }
      var data = { slot: st.slot, name: form.name.value, email: form.email.value, phone: form.phone.value, country: form.country.value, service: form.service.value, budget: form.service.value === "inversion" ? form.budget.value : "", comment: form.comment.value, website: form.website.value, tz: clientTz(), lang: window.EREAL_LANG || "es" };
      var btn = q("send"); btn.disabled = true; btn.textContent = "Réservation en cours…";
      fetch(API, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) })
        .then(function (r) { return r.json().then(function (j) { return { s: r.status, j: j }; }); })
        .then(function (res) {
          btn.disabled = false; btn.textContent = "Confirmer mon appel";
          if (!res.j.ok) { err.textContent = res.j.error || "La réservation a échoué. Veuillez réessayer."; if (res.s === 409) { st.slot = ""; load(); step(1); q("picked").textContent = res.j.error; } return; }
          root.querySelector('[data-p="3"]').innerHTML =
            '<div class="agw__ok"><svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></div>' +
            '<h3>Appel réservé !</h3><p class="agw__when">' + whenText(st.slot) + '</p>' +
            '<ul><li>Nous vous écrirons sur <b>WhatsApp</b> quelques minutes avant avec le <b>lien Google Meet</b>.</li><li>L\'appel dure <b>45 minutes</b> et il est gratuit.</li><li>Si vous devez changer l\'heure, écrivez-nous sur WhatsApp au <a href="https://wa.me/595972900835" target="_blank" rel="noopener">+595 972 900 835</a>.</li></ul>';
          step(3);
          document.dispatchEvent(new CustomEvent("ereal:reserva", { detail: { servicio: form.service.value } }));
        })
        .catch(function () { btn.disabled = false; btn.textContent = "Confirmer mon appel"; err.textContent = "Pas de connexion. Réessayez dans quelques secondes."; });
    });
    function load() {
      fetch(API + "?days=21", { cache: "no-store" }).then(function (r) { return r.json(); }).then(function (j) {
        st.slots = (j && j.slots) || []; if (st.slot && st.slots.indexOf(st.slot) < 0) st.slot = ""; renderDays();
      }).catch(function () { q("days").innerHTML = '<p class="agw__msg">Impossible de charger l\'agenda. Rechargez la page ou écrivez-nous sur WhatsApp.</p>'; });
    }
    tzLine(); load();
  }
  document.querySelectorAll("[data-agenda-widget]").forEach(mount);
})();
