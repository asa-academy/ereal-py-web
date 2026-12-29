/* Formulario de «Colabora con EReal PY»: envía la solicitud al CRM a través de este mismo servidor. */
(function () {
  var form = document.getElementById("cbForm"); if (!form) return;
  var err = document.getElementById("cbErr"), btn = form.querySelector("[type=submit]"), label = btn.textContent;
  var MSG = {
    nombre: "Escreva seu nome completo.",
    correo: "Verifique seu e-mail.",
    telefono: "Verifique seu número de WhatsApp, com o código do país.",
    datos: "Preencha os campos que faltam.",
    espera: "Recebemos muitas solicitações ao mesmo tempo. Tente novamente em um minuto.",
    servidor: "Não conseguimos enviar sua solicitação. Tente novamente ou escreva pelo WhatsApp."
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
    if (!f.ok.checked) { err.textContent = "Marque a caixa para enviar sua solicitação."; f.ok.focus(); return; }
    btn.disabled = true; btn.textContent = "Enviando…";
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
