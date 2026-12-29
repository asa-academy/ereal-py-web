// Une lo que guarda una pestaña de la intranet con lo que ya se había guardado desde otra.
// base = versión que cargó la pestaña · mio = lo que envía · ultimo = lo que hay ahora.
// Lo que la pestaña no ha tocado (mio = base) se queda como está en «ultimo»: una pestaña antigua ya no pisa cambios nuevos.
const igual = (a, b) => JSON.stringify(a) === JSON.stringify(b);

function campos(base = {}, mio = {}, ultimo = {}) {
  const out = {};
  for (const k of new Set([...Object.keys(ultimo), ...Object.keys(mio)])) {
    const v = igual(mio[k], base[k]) ? ultimo[k] : mio[k];
    if (v !== undefined) out[k] = v;
  }
  return out;
}

export function unir(base, mio, ultimo) {
  const ix = (d) => new Map((d.properties || []).map((p) => [p.id, p]));
  const B = ix(base), M = ix(mio), U = ix(ultimo), orden = (d) => (d.properties || []).map((p) => p.id);
  const ids = igual(orden(mio), orden(base)) ? orden(ultimo) : [...orden(mio), ...orden(ultimo).filter((id) => !M.has(id))];
  const properties = [];
  for (const id of ids) {
    const b = B.get(id), m = M.get(id), u = U.get(id);
    if (!m) { if (!b) properties.push(u); continue; }                       // creado en otra pestaña: se queda; borrado en esta: fuera
    if (!u) { if (!b || !igual(b, m)) properties.push(m); continue; }       // nuevo en esta; borrado en otra: fuera, salvo que aquí se haya cambiado
    properties.push(b ? campos(b, m, u) : m);
  }
  return { ...ultimo, ...mio, site: campos(base.site, mio.site, ultimo.site), properties };
}
