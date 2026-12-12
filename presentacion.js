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

  // Archivos que la presentación usa por su nombre (vídeos, imágenes…): apuntan a su copia subida
  const escRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  (p.presentacionArchivos || []).forEach((f) => {
    if (!f || !f.name || !f.url) return;
    const re = new RegExp("([\"'(=\\s])(?:\\./)?" + escRe(f.name) + "([\"')\\s>?#])", "g");
    html = html.replace(re, (m, a, b) => a + f.url + b);
  });

  // Botones flotantes de EReal PY: volver y descargar brochure
  const esc = (s) => String(s || "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const name = (p.brochureNombre || p.titulo || "Brochure").replace(/[\\/:*?"<>|]+/g, "") + ".pdf";
  const ui = `
<style>
#ereal-fab{position:fixed;left:16px;bottom:16px;z-index:2147483000;display:flex;gap:8px;font-family:Inter,Helvetica,Arial,sans-serif}
#ereal-fab a{display:flex;align-items:center;gap:8px;text-decoration:none;font-size:14px;font-weight:700;line-height:1;padding:12px 16px;border-radius:999px;box-shadow:0 8px 24px rgba(0,0,0,.25);transition:transform .2s}
#ereal-fab a:hover{transform:translateY(-2px)}
#ereal-fab .er-back{background:#fff;color:#0B1F3A;padding:12px 14px}
#ereal-fab .er-br{background:#FF4D3D;color:#fff}
#ereal-fab svg{width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:2}
@media (max-width:600px){#ereal-fab{left:10px;bottom:10px}#ereal-fab a{font-size:13px;padding:11px 13px}#ereal-fab .er-t{display:none}}
</style>
<div id="ereal-fab">
  <a class="er-back" href="/comprar" title="Volver a EReal PY"><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg><span class="er-t">EReal PY</span></a>
  ${p.brochure ? `<a class="er-br" href="${esc(p.brochure)}" download="${esc(name)}" target="_blank" rel="noopener"><svg viewBox="0 0 24 24"><path d="M12 3v12m0 0l-4-4m4 4l4-4M4 17v3h16v-3"/></svg>Descargar brochure</a>` : ""}
</div>
<script>
document.addEventListener("click",function(e){var a=e.target.closest&&e.target.closest("a[href]");if(!a)return;var h=a.getAttribute("href")||"";if(/^(https?:|mailto:|tel:)/i.test(h)&&a.closest("#ereal-fab")===null&&!/^https?:\\/\\/(www\\.)?ereal-py/i.test(h)){a.target="_blank";a.rel="noopener";}},true);
</script>`;
  html = /<\/body>/i.test(html) ? html.replace(/<\/body>(?![\s\S]*<\/body>)/i, () => ui + "</body>") : html + ui;

  document.open();
  document.write(html);
  document.close();
})();
