import { put, list, del } from "@vercel/blob";
import { checkToken, bearer, json } from "./_auth.js";
import { unir } from "./_unir.js";

// Si alguien ha guardado después de que esta pestaña cargara los datos, se juntan los dos cambios
async function juntar(data) {
  const { blobs } = await list({ prefix: "data/content-", limit: 1000 });
  if (!data.updatedAt || !blobs.length) return { data, unido: false };
  blobs.sort((a, b) => new Date(b.uploadedAt) - new Date(a.uploadedAt));
  const leer = (b) => fetch(b.url, { cache: "no-store" }).then((r) => r.json());
  const ultimo = await leer(blobs[0]);
  if (ultimo.updatedAt === data.updatedAt) return { data, unido: false };
  for (const b of blobs.slice(1)) {
    const v = await leer(b).catch(() => null);
    if (v && v.updatedAt === data.updatedAt) return { data: unir(v, data, ultimo), unido: true };
  }
  return { viejo: true };
}
let cola = Promise.resolve();

export function POST(request) {
  const r = cola.then(() => guardar(request)); // de uno en uno
  cola = r.catch(() => {});
  return r;
}
async function guardar(request) {
  if (!checkToken(bearer(request))) return json({ error: "Sesión caducada. Vuelve a entrar." }, 401);
  if (!process.env.BLOB_READ_WRITE_TOKEN) return json({ error: "Falta conectar el almacenamiento (Vercel Blob)." }, 500);
  let data;
  try { data = await request.json(); } catch { return json({ error: "Datos no válidos" }, 400); }
  if (!data || typeof data !== "object" || !Array.isArray(data.properties) || typeof data.site !== "object")
    return json({ error: "Formato no válido" }, 400);
  const j = await juntar(data);
  if (j.viejo) return json({ error: "Esta pestaña lleva demasiado tiempo abierta y guardaría datos antiguos. Copia tus cambios, recarga la página y vuelve a ponerlos." }, 409);
  data = j.data;
  data.updatedAt = new Date().toISOString();
  const name = `data/content-${Date.now()}.json`;
  await put(name, JSON.stringify(data), { access: "public", contentType: "application/json", addRandomSuffix: false });
  // Conserva las 100 últimas versiones (copia de seguridad) y borra el resto
  try {
    const { blobs } = await list({ prefix: "data/content-", limit: 1000 });
    blobs.sort((a, b) => new Date(b.uploadedAt) - new Date(a.uploadedAt));
    const old = blobs.slice(100).map((b) => b.url);
    if (old.length) await del(old);
  } catch {}
  return json({ ok: true, updatedAt: data.updatedAt, unido: j.unido });
}
