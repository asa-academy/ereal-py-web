// Muestra la presentación HTML de un proyecto (subida desde la intranet) a pantalla completa
(async () => {
  const msg = (t) => { document.getElementById("ld-msg").innerHTML = t; document.querySelector(".bar").remove(); };
  const id = new URLSearchParams(location.search).get("p");
  let data = null;
  try { const r = await fetch("/api/content", { cache: "no-store" }); if (r.ok) data = await r.json(); } catch (e) {}
  if (!data || !Array.isArray(data.properties)) data = await fetch("/content.json").then((r) => r.json()).catch(() => ({ properties: [] }));
  const p = (data.properties || []).find((x) => x.id === id && x.publicada !== false);
  if (!p) return msg('Este proyecto no está disponible.<br><a href="/comprar">Ver todas las propiedades</a>');
  if (!p.presentacion) return location.replace("/propiedad?p=" + encodeURIComponent(id));

  let html;
  try { html = await fetch(p.presentacion).then((r) => { if (!r.ok) throw 0; return r.text(); }); }
  catch (e) { return msg('No se pudo cargar la presentación.<br><a href="' + location.href + '">Reintentar</a> · <a href="/comprar">Volver</a>'); }

  // Unidades al día: se cambia la lista de la presentación por la última revisada (si no llega a tiempo, se queda la suya)
  try {
    const v = await fetch("/api/disponibilidad?p=" + encodeURIComponent(id), { signal: AbortSignal.timeout(4000) }).then((r) => r.json());
    if (v.ok && v.archivo === p.presentacion) html = ponerUnidades(html, v);
  } catch (e) {}

  // Archivos que la presentación usa por su nombre (vídeos, imágenes…): apuntan a su copia subida
  const escRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  (p.presentacionArchivos || []).forEach((f) => {
    if (!f || !f.name || !f.url) return;
    const re = new RegExp("([\"'(=\\s])(?:\\./)?" + escRe(f.name) + "([\"')\\s>?#])", "g");
    // El PDF de precios es el brochure al día, si lo hay
    const url = /\.pdf$/i.test(f.name) && /^\/api\/brochure\?/.test(p.brochure || "") ? p.brochure : f.url;
    html = html.replace(re, (m, a, b) => a + url + b);
  });

  // Enlaces a la dirección antigua de la web → dirección actual
  html = html.replace(/ereal-py-web\.vercel\.app/g, () => location.host);

  // Enlace compartido por otra persona (&c=…): se enseña su nombre y su WhatsApp
  let contacto = null;
  const cod = new URLSearchParams(location.search).get("c");
  if (cod) try {
    const r = await fetch("/panel/api/marca?c=" + encodeURIComponent(cod) + "&p=" + encodeURIComponent(id), { cache: "no-store", signal: AbortSignal.timeout(5000) }).then((x) => x.json());
    if (r.ok && r.wa) contacto = r;
  } catch (e) {}
  if (contacto) html = html.replace(/595972900835/g, () => contacto.wa).replace(/\+?595[\s\u00a0]972[\s\u00a0]900[\s\u00a0]835/g, () => contacto.telefono.replace(/[<>"'&\\]/g, ""));

  // Botones flotantes de EReal PY: volver y descargar brochure
  const esc = (s) => String(s || "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const HOSP = "Hospitales y centros médicos", med = (p.medicos || []).map(([n, d]) => ({ n, d, c: HOSP }));
  const cerca1 = (p.servicios && Array.isArray(p.servicios.items)) ? p.servicios.items : [];
  const sv = cerca1.length ? med.concat(cerca1.filter((x) => !med.some((m) => m.n === x.n))) : [];
  const dist = (d) => d < 995 ? Math.round(d / 10) * 10 + " m" : d <= 1000 ? "1 km" : (d / 1000).toFixed(1).replace(".", ",") + " km";
  const CATS = [HOSP, "Transporte", "Ocio", "Shopping", "Restaurantes", "Hoteles", "Supermercados", "Bancos", "Salud", "Educación"];
  const ICO = ["🏥", "🚌", "🌳", "🛍", "🍴", "🏨", "🛒", "🏦", "❤", "🎓"];
  const BG = ["#FDE8EC", "#FFF6E0", "#E6F6EE", "#FCE9F3", "#FFEDE6", "#EAF0FF", "#E8F7EA", "#F1EAFE", "#FDE8EC", "#E6EFFD"];
  const svCats = CATS.filter((c) => sv.some((x) => x.c === c));
  const svHTML = !sv.length ? "" : `<div id="ereal-sv" hidden><div class="ersv__bg"></div><div class="ersv__box" role="dialog" aria-label="Qué hay cerca">
<button class="ersv__x" aria-label="Cerrar">×</button><h3>Qué hay cerca</h3><p class="ersv__sub">Lugares a menos de 1 km del proyecto${med.length ? " y hospitales de la zona" : ""}.</p>
<div class="ersv__tabs"><button class="on" data-c="">Todos (${sv.length})</button>${svCats.map((c) => `<button data-c="${esc(c)}">${esc(c)} (${sv.filter((x) => x.c === c).length})</button>`).join("")}</div>
<div class="ersv__list">${sv.map((x) => { const k = CATS.indexOf(x.c); return `<div class="ersv__i" data-c="${esc(x.c)}"><span style="background:${BG[k] || "#EEF1F6"}">${ICO[k] || "•"}</span><div><b>${esc(x.n)}</b><small>${x.c === HOSP ? "" : esc(x.c) + " · "}a ${dist(x.d)}</small></div></div>`; }).join("")}</div>
<p class="ersv__src">© OpenStreetMap contributors${med.length ? " y Google Maps. Distancias en línea recta" : ""}. Puede faltar algún comercio.</p></div></div>`;
  const name = (p.brochureNombre || p.titulo || "Brochure").replace(/[\\/:*?"<>|]+/g, "") + ".pdf";
  const ui = `
<style>
#ereal-fab{position:fixed;left:16px;bottom:16px;z-index:2147483000;display:flex;gap:8px;font-family:Inter,Helvetica,Arial,sans-serif}
#ereal-fab a{display:flex;align-items:center;gap:8px;text-decoration:none;font-size:14px;font-weight:700;line-height:1;padding:12px 16px;border-radius:999px;box-shadow:0 8px 24px rgba(0,0,0,.25);transition:transform .2s}
#ereal-fab a:hover{transform:translateY(-2px)}
#ereal-fab .er-back{background:#fff;color:#0B1F3A;padding:12px 14px}
#ereal-fab .er-br{background:#0B1F3A;color:#fff}
#ereal-fab .er-sv{position:relative;background:#FF4D3D;color:#fff;font-size:17px;padding:16px 24px;animation:erPulse 2.2s ease-in-out infinite}
#ereal-fab .er-tipb{position:absolute;left:0;bottom:calc(100% + 12px);white-space:nowrap;background:#0B1F3A;color:#fff;font-size:13px;font-weight:600;padding:9px 13px;border-radius:10px;box-shadow:0 8px 20px rgba(0,0,0,.3);opacity:0;transform:translateY(6px);transition:opacity .4s,transform .4s;pointer-events:none}
#ereal-fab .er-tipb::after{content:"";position:absolute;top:100%;left:26px;border:7px solid transparent;border-top-color:#0B1F3A}
#ereal-fab .er-tipb.on{opacity:1;transform:none}
#ereal-fab .er-sv svg{width:22px;height:22px}
#ereal-fab .er-sv b{font-size:12px;font-weight:700;background:rgba(255,255,255,.25);padding:4px 8px;border-radius:999px}
@keyframes erPulse{0%,100%{box-shadow:0 8px 24px rgba(0,0,0,.25),0 0 0 0 rgba(255,77,61,.55)}50%{box-shadow:0 8px 24px rgba(0,0,0,.25),0 0 0 12px rgba(255,77,61,0)}}
#ereal-sv{position:fixed;inset:0;z-index:2147483001;font-family:Inter,Helvetica,Arial,sans-serif}
#ereal-sv[hidden]{display:none}
#ereal-sv .ersv__bg{position:absolute;inset:0;background:rgba(11,31,58,.55)}
#ereal-sv .ersv__box{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:min(860px,94vw);max-height:86vh;overflow:auto;background:#fff;border-radius:18px;padding:26px 26px 18px;box-shadow:0 20px 60px rgba(0,0,0,.35);color:#0B1F3A}
#ereal-sv h3{margin:0;font:700 22px "Plus Jakarta Sans",Inter,sans-serif}
#ereal-sv .ersv__sub{margin:4px 0 16px;color:#5B6B82;font-size:14px}
#ereal-sv .ersv__x{position:absolute;right:14px;top:10px;border:0;background:none;font-size:30px;line-height:1;cursor:pointer;color:#0B1F3A}
#ereal-sv .ersv__tabs{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:14px}
#ereal-sv .ersv__tabs button{border:0;background:#EEF1F6;color:#0B1F3A;border-radius:999px;padding:7px 13px;font:500 13px Inter,sans-serif;cursor:pointer}
#ereal-sv .ersv__tabs button.on{background:#0B1F3A;color:#fff}
#ereal-sv .ersv__list{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:10px}
#ereal-sv .ersv__i{display:flex;align-items:center;gap:12px;border:1px solid #E3E8F0;border-radius:12px;padding:11px 13px}
#ereal-sv .ersv__i[hidden]{display:none}
#ereal-sv .ersv__i>span{flex:none;width:34px;height:34px;border-radius:9px;display:flex;align-items:center;justify-content:center;font-size:16px}
#ereal-sv .ersv__i b{display:block;font-size:14px;font-weight:600;line-height:1.3}
#ereal-sv .ersv__i small{color:#6B7A90;font-size:12px}
#ereal-sv .ersv__src{margin:14px 0 0;font-size:12px;color:#6B7A90}
#ereal-fab svg{width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:2}
@media (max-width:600px){#ereal-fab{left:10px;bottom:10px}#ereal-fab a{font-size:13px;padding:11px 13px}#ereal-fab .er-t{display:none}#ereal-fab .er-sv{font-size:15px;padding:13px 16px}#ereal-fab .er-tipb{font-size:12px}}
</style>
<div id="ereal-fab">
  <a class="er-back" href="/comprar" title="Volver a EReal PY"><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg><span class="er-t">EReal PY</span></a>
  ${sv.length ? `<a class="er-sv" href="#ereal-sv" id="ereal-sv-btn"><svg viewBox="0 0 24 24"><path d="M12 21s-7-6.3-7-11a7 7 0 0 1 14 0c0 4.7-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/></svg><span>Qué hay cerca</span><b>${sv.length}</b><i class="er-tipb" id="ereal-tipb">📍 Mira qué hay a menos de 1 km del proyecto</i></a>` : ""}
  ${p.brochure ? `<a class="er-br" href="${esc(p.brochure)}" download="${esc(name)}" target="_blank" rel="noopener"><svg viewBox="0 0 24 24"><path d="M12 3v12m0 0l-4-4m4 4l4-4M4 17v3h16v-3"/></svg>Descargar brochure</a>` : ""}
</div>
${svHTML}
<script>
(function(){var m=document.getElementById("ereal-sv"),b=document.getElementById("ereal-sv-btn");if(!m||!b)return;var tb=document.getElementById("ereal-tipb");if(tb){setTimeout(function(){tb.classList.add("on");},2500);setTimeout(function(){tb.classList.remove("on");},11000);}
b.addEventListener("click",function(e){e.preventDefault();m.hidden=false;});
m.querySelector(".ersv__bg").onclick=m.querySelector(".ersv__x").onclick=function(){m.hidden=true;};
document.addEventListener("keydown",function(e){if(e.key==="Escape")m.hidden=true;});
m.querySelectorAll(".ersv__tabs button").forEach(function(t){t.addEventListener("click",function(){m.querySelectorAll(".ersv__tabs button").forEach(function(x){x.classList.toggle("on",x===t);});var c=t.getAttribute("data-c");m.querySelectorAll(".ersv__i").forEach(function(i){i.hidden=!!c&&i.getAttribute("data-c")!==c;});});});})();
/* Pantalla completa del recorrido 3D: nativa si el navegador la concede; si no, ocupa toda la ventana */
(function(){
var st=document.createElement("style");
st.textContent=".er-fs{position:fixed!important;inset:0;z-index:2147483000;background:#ebeef3;width:auto!important;max-width:none!important;height:auto!important;margin:0!important;display:flex!important;flex-direction:column;gap:.4rem;overflow:hidden;padding:.6rem .8rem;box-sizing:border-box}.er-fs .v3d,.er-fs .v3d.photo-on{flex:1 1 auto;aspect-ratio:auto;max-height:none;min-height:0;border:0}.er-fs .v3d-chips{flex:0 0 auto;padding:.5rem 0 0}.er-fs .note{display:none}html.er-fs-lock,html.er-fs-lock body{overflow:hidden!important}html.er-fs-lock #ereal-fab{display:none!important}@media (max-width:760px){.v3d-full{display:block!important;font-size:0!important;width:44px;min-height:44px;padding:0!important}.v3d-full::before{content:'⤢';font-size:1.25rem;line-height:42px}.v3d-full[hidden]{display:none!important}}";
document.head.appendChild(st);
function show(){document.querySelectorAll(".v3d-full").forEach(function(b){b.hidden=false;});}
show();window.addEventListener("load",show);setTimeout(show,1500);
function lab(el,on){var b=el.querySelector(".v3d-full");if(b)b.textContent=on?"Salir de pantalla completa":"Pantalla completa";}
function pfs(el,on){el.classList.toggle("er-fs",on);el.classList.remove("v3d-fs");var d=document.documentElement;d.classList.toggle("er-fs-lock",on);d.classList.remove("v3d-fs-lock");lab(el,on);window.dispatchEvent(new Event("resize"));}
function covers(el){var r=el.getBoundingClientRect();return r.width>=window.innerWidth-4&&r.height>=window.innerHeight-4;}
document.addEventListener("click",function(e){
var b=e.target.closest&&e.target.closest(".v3d-full");if(!b)return;
e.preventDefault();e.stopImmediatePropagation();
var v=b.closest(".v3d"),el=(v&&v.parentElement)||v;if(!el)return;
if(el.classList.contains("er-fs")||el.classList.contains("v3d-fs")){pfs(el,false);return;}
if(document.fullscreenElement){try{document.exitFullscreen();}catch(x){}lab(el,false);return;}
var rq=el.requestFullscreen||el.webkitRequestFullscreen,done=false;
function fall(){if(done)return;done=true;if(document.fullscreenElement===el&&covers(el)){lab(el,true);return;}if(document.fullscreenElement){try{document.exitFullscreen();}catch(x){}}pfs(el,true);}
if(!rq){fall();return;}
try{var pr=rq.call(el);if(pr&&pr.then){pr.then(function(){setTimeout(fall,350);},function(){fall();});}}catch(x){fall();return;}
setTimeout(fall,900);
},true);
document.addEventListener("fullscreenchange",function(){document.querySelectorAll(".v3d").forEach(function(v){var el=v.parentElement||v;if(!el.classList.contains("er-fs"))lab(el,document.fullscreenElement===el);});});
document.addEventListener("keydown",function(e){if(e.key==="Escape"){var el=document.querySelector(".er-fs");if(el)pfs(el,false);}});
})();
document.addEventListener("click",function(e){var a=e.target.closest&&e.target.closest("a[href]");if(!a)return;var h=a.getAttribute("href")||"";if(/^(https?:|mailto:|tel:)/i.test(h)&&a.closest("#ereal-fab")===null&&!/^https?:\\/\\/(www\\.)?(ereal-py|erealpy\\.com)/i.test(h)){a.target="_blank";a.rel="noopener";}},true);
</script>`;
  let extra = ui;
  if (contacto) {
    const oscuro = (h) => { const n = parseInt(String(h).slice(1), 16); return (0.299 * (n >> 16 & 255) + 0.587 * (n >> 8 & 255) + 0.114 * (n & 255)) <= 150; };
    const color = /^#[0-9a-f]{6}$/i.test(contacto.color) ? contacto.color : "#0B1F3A";
    // Sin volver a la web ni brochure (lleva el teléfono de EReal PY): los contactos van a quien ha compartido el enlace
    extra = ui.replace(/<a class="er-back"[\s\S]*?<\/a>/, () => `<a class="er-br" style="background:${color};color:${oscuro(color) ? "#fff" : "#0B1F3A"}" href="https://wa.me/${esc(contacto.wa)}?text=${encodeURIComponent("Hola, me interesa " + (p.titulo || "").split(":")[0] + ".")}" target="_blank" rel="noopener">${contacto.logo ? `<img src="${esc(contacto.logo)}" alt="" style="height:24px;max-width:90px;object-fit:contain;background:#fff;border-radius:6px;padding:2px 4px">` : ""}<span>${esc(contacto.nombre)} · WhatsApp</span></a>`)
      .replace(/<a class="er-br" href="[^"]*" download[\s\S]*?<\/a>/, "")
      + `<style>a[href*=".pdf"],a[href*="/api/brochure"]{display:none!important}</style><script>(function(){var u="https://wa.me/${esc(contacto.wa)}";function f(){document.querySelectorAll('a[href*="/agendar"],a[href*="instagram.com"],a[href*="youtube.com/@"],a[href*="t.me/"],a[href*="erealpy.com"],a[href^="mailto:"]').forEach(function(a){if(a.closest("#ereal-fab"))return;a.href=u;});}f();addEventListener("load",f);setTimeout(f,1500);})();<\/script>`;
  }
  html = /<\/body>/i.test(html) ? html.replace(/<\/body>(?![\s\S]*<\/body>)/i, () => extra + "</body>") : html + extra;

  html = html.replace(/<\/body>(?![\s\S]*<\/body>)/i, () => '<script src="/medicion.js?v=1"><\/script></body>');

  document.open();
  document.write(html);
  document.close();
})();

// Sustituye «UN = […]», «DATA = {u: […]}» o «PRICES = {u: […]}» dentro del código de la presentación
function ponerUnidades(html, v) {
  const m = html.match(new RegExp("(?:var|let|const|,)\\s*" + v.variable + "\\s*=\\s*([\\[{])"));
  if (!m) return html;
  const ini = m.index + m[0].length - 1;
  let n = 0, q = "", fin = -1;
  for (let i = ini; i < html.length; i++) {
    const c = html[i];
    if (q) { if (c === "\\") i++; else if (c === q) q = ""; continue; }
    if (c === '"' || c === "'") q = c;
    else if (c === "[" || c === "{") n++;
    else if ((c === "]" || c === "}") && --n === 0) { fin = i + 1; break; }
  }
  if (fin < 0) return html;
  const d = JSON.parse(html.slice(ini, fin));
  const nuevo = JSON.stringify(Array.isArray(d) ? v.unidades : Object.assign(d, { u: v.unidades })).replace(/</g, "\\u003c");
  const dia = new Date(v.revisada).toLocaleDateString("es-ES", { day: "numeric", month: "long", year: "numeric", timeZone: "America/Asuncion" });
  // Presentaciones con solo las unidades libres (sin columna de estado): el resumen de la portada también se pone al día
  const viv = Array.isArray(d) && v.unidades.every((u) => u && "g" in u && !("st" in u)) ? v.unidades.filter((u) => u.c) : null;
  let antes = html.slice(0, ini), resto = html.slice(fin);
  if (viv) {
    const k = viv.length, min = Math.min(...viv.map((u) => u.c));
    antes = antes.replace(/(<dt>Disponibles<\/dt>\s*<dd>)\d+ (unidad|casa)(?:e?s)?/, (m, a, b) => a + k + " " + b + (k === 1 ? "" : b === "casa" ? "s" : "es"));
    if (k) antes = antes.replace(/(<dt>Desde<\/dt>\s*<dd>USD )[\d.]+/, (m, a) => a + String(min).replace(/\B(?=(\d{3})+$)/g, "."));
  }
  return (antes + nuevo + resto).replace(/según la lista del \d{1,2} de [a-z]+ de \d{4}/g, "según la lista del " + dia);
}
