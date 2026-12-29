// Precio «desde» y unidades disponibles al día: los revisa el CRM varias veces al día (GET /api/public/disponibilidad).
// Si el CRM no responde, se queda lo que hay escrito en la intranet.
const URL_CRM = process.env.EREAL_DISPONIBILIDAD || "https://crm.erealpy.com/api/public/disponibilidad";
const MIN = 60000;
let memo = { t: 0, d: null }, curso = null;

function pedir() {
  return (curso ||= fetch(URL_CRM, { signal: AbortSignal.timeout(5000) })
    .then((r) => r.json()).then((j) => { memo = { t: Date.now(), d: j.ok ? j.proyectos : memo.d }; })
    .catch(() => { memo.t = Date.now() - 9 * MIN; }).finally(() => { curso = null; }));
}

const num = (v) => (v === "" || v == null || isNaN(Number(v))) ? null : Number(v);
const lleno = (v) => v !== "" && v != null;
// La plusvalía y el alquiler se estimaron para la unidad más barata de antes. Si cambia el precio o el tamaño,
// se mantienen el valor final por m² y el alquiler por m² de aquella estimación.
const plus = (x, p0, m0, p1, m1) => { const f = m0 && m1 ? m1 / m0 : 1; return num(x) == null || !p0 || (p0 === p1 && f === 1) ? x : Math.round((((1 + num(x) / 100) * p0 * f) / p1 - 1) * 1000) / 10; };
const alq = (x, m0, m1) => (num(x) && m0 && m1 && m0 !== m1 ? Math.round((num(x) * m1) / m0) : x);
const metros = (v) => num(String(v ?? "").replace(",", "."));
const barata = (tipos) => Object.keys(tipos || {}).filter((k) => num(tipos[k]?.precio) && num(tipos[k].disp) !== 0).sort((a, b) => tipos[a].precio - tipos[b].precio)[0];

export function alDia(p, v) {
  if (!v || !v.precio) return p;
  const tipos = { ...(p.tipos || {}) };
  for (const k of Object.keys(tipos)) if (!v.tipos[k] && num(tipos[k]?.precio)) tipos[k] = { ...tipos[k], disp: 0 };
  for (const [k, n] of Object.entries(v.tipos)) {
    const t = tipos[k] || {}, p0 = num(t.precio), m0 = metros(t.m2), m1 = n.m2 ?? m0;
    tipos[k] = { ...t, precio: n.precio, m2: m1 ?? "", disp: n.disp,
      ...(lleno(t.plus) ? { plus: plus(t.plus, p0, m0, n.precio, m1) } : {}), ...(lleno(t.alq) ? { alq: alq(t.alq, m0, m1) } : {}) };
  }
  const r = { ...p, precio: v.precio, disponibles: v.disponibles, tipos, ...(v.brochure ? { brochure: `/api/brochure?p=${encodeURIComponent(p.id)}&v=${v.brochure}` } : {}) }, antes = num(p.precio);
  if (antes === v.precio) return r;
  if (v.m2) r.precioM2 = Math.round(v.precio / v.m2);
  const k0 = barata(p.tipos), k1 = barata(tipos);
  if (k0 === k1) {
    const m0 = metros(p.tipos?.[k0]?.m2), m1 = metros(tipos[k1]?.m2);
    r.revalorizacion = plus(p.revalorizacion, antes, m0, v.precio, m1);
    r.alquiler = alq(p.alquiler, m0, m1);
  }
  else {
    // Ahora la más económica es otra tipología: los datos de mercado son los suyos, y si no los hay se dejan vacíos
    const t = tipos[k1] || {};
    Object.assign(r, { alquiler: t.alq ?? "", precioZonaM2: t.zona ?? "", revalorizacion: t.plus ?? "", rentabilidad: "" });
  }
  return r;
}

export async function conDisponibilidad(data) {
  if (!memo.d) await pedir(); else if (Date.now() - memo.t > 10 * MIN) pedir();
  if (!memo.d || !Array.isArray(data?.properties)) return data;
  return { ...data, properties: data.properties.map((p) => { try { return alDia(p, memo.d[p.id]); } catch { return p; } }) };
}
