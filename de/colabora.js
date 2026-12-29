/* Formulario de «Colabora con EReal PY»: envía la solicitud al CRM a través de este mismo servidor. */
(function () {
  var form = document.getElementById("cbForm"); if (!form) return;
  var err = document.getElementById("cbErr"), btn = form.querySelector("[type=submit]"), label = btn.textContent;
  var MSG = {
    nombre: "Bitte geben Sie Ihren vollständigen Namen ein.",
    correo: "Bitte prüfen Sie Ihre E-Mail-Adresse.",
    telefono: "Bitte prüfen Sie Ihre WhatsApp-Nummer mit Ländervorwahl.",
    datos: "Bitte füllen Sie die fehlenden Felder aus.",
    espera: "Wir haben viele Anfragen gleichzeitig erhalten. Bitte versuchen Sie es in einer Minute erneut.",
    servidor: "Ihre Anfrage konnte nicht gesendet werden. Versuchen Sie es erneut oder schreiben Sie uns per WhatsApp."
  };
  // Invitación: el código del enlace acompaña a la solicitud, aunque se cambie de idioma
  var ref = new URLSearchParams(location.search).get("r") || "";
  try { if (ref) sessionStorage.setItem("cb-ref", ref); else ref = sessionStorage.getItem("cb-ref") || ""; } catch (e) {}
  function show(code, field) { err.textContent = MSG[code] || MSG.servidor; if (field) field.focus(); }
  form.addEventListener("submit", function (ev) {
    ev.preventDefault(); err.textContent = "";
    var f = form.elements;
    if (f.nombre.value.trim().length < 2) return show("nombre", f.nombre);
    if (!/^[^\s@,()]+@[^\s@,()]+\.[^\s@,()]+$/.test(f.correo.value.trim())) return show("correo", f.correo);
    if (f.telefono.value.replace(/\D/g, "").length < 7) return show("telefono", f.telefono);
    if (!f.pais.value.trim()) return show("datos", f.pais);
    if (!f.perfil.value) return show("datos", f.perfil);
    if (!f.equipo.value) return show("datos", f.equipo);
    if (!f.ok.checked) { err.textContent = "Bitte setzen Sie das Häkchen, um Ihre Anfrage zu senden."; f.ok.focus(); return; }
    btn.disabled = true; btn.textContent = "Wird gesendet…";
    fetch("/api/colabora", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: f.nombre.value, email: f.correo.value, phone: f.telefono.value, country: f.pais.value, profile: f.perfil.value,
        company: f.empresa.value, team: f.equipo.value, sales: f.ventas.value, clients: f.clientes.value, web: f.enlace.value,
        comment: f.comentario.value, website: f.website.value, ref: ref, lang: window.EREAL_LANG || "es"
      })
    }).then(function (r) { return r.json(); }).then(function (j) {
      if (!j.ok) { btn.disabled = false; btn.textContent = label; return show(j.error); }
      form.hidden = true;
      var done = document.getElementById("cbDone"); done.hidden = false; done.focus();
      done.scrollIntoView({ block: "center" });
      document.dispatchEvent(new CustomEvent("ereal:colabora"));
    }).catch(function () { btn.disabled = false; btn.textContent = label; show("servidor"); });
  });
})();
