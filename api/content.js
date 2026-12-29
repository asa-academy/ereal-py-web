import { list } from "@vercel/blob";
import { json } from "./_auth.js";
import { conDisponibilidad } from "./_vivo.js";
import { entorno } from "./_lugares.js";

// Hospitales y centros médicos de la zona (también a más de 1 km), para «Qué hay cerca»
const conMedicos = (d) => ({ ...d, properties: (d.properties || []).map((p) => { const e = entorno(p); return e && e.medicos ? { ...p, medicos: e.medicos } : p; }) });

// Devuelve el contenido editable más reciente (textos, imágenes y propiedades).
// Con ?fresh= (intranet y CRM) sale tal como se escribió; sin él, con precios y disponibilidad al día.
export async function GET(request) {
  if (!process.env.BLOB_READ_WRITE_TOKEN) return json({ source: "none" }, 404);
  try {
    const { blobs } = await list({ prefix: "data/content-", limit: 1000 });
    if (!blobs.length) return json({ source: "none" }, 404);
    blobs.sort((a, b) => new Date(b.uploadedAt) - new Date(a.uploadedAt));
    const r = await fetch(blobs[0].url, { cache: "no-store" });
    const data = await r.json();
    return json(new URL(request.url).searchParams.has("fresh") ? data : conMedicos(await conDisponibilidad(data)), 200, { "cache-control": "no-cache" });
  } catch (e) {
    return json({ error: String(e && e.message || e) }, 500);
  }
}
