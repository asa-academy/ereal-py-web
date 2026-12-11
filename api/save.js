import { put, list, del } from "@vercel/blob";
import { checkToken, bearer, json } from "./_auth.js";

export async function POST(request) {
  if (!checkToken(bearer(request))) return json({ error: "Sesión caducada. Vuelve a entrar." }, 401);
  if (!process.env.BLOB_READ_WRITE_TOKEN) return json({ error: "Falta conectar el almacenamiento (Vercel Blob)." }, 500);
  let data;
  try { data = await request.json(); } catch { return json({ error: "Datos no válidos" }, 400); }
  if (!data || typeof data !== "object" || !Array.isArray(data.properties) || typeof data.site !== "object")
    return json({ error: "Formato no válido" }, 400);
  data.updatedAt = new Date().toISOString();
  const name = `data/content-${Date.now()}.json`;
  await put(name, JSON.stringify(data), { access: "public", contentType: "application/json", addRandomSuffix: false });
  // Conserva las 20 últimas versiones (copia de seguridad) y borra el resto
  try {
    const { blobs } = await list({ prefix: "data/content-", limit: 1000 });
    blobs.sort((a, b) => new Date(b.uploadedAt) - new Date(a.uploadedAt));
    const old = blobs.slice(20).map((b) => b.url);
    if (old.length) await del(old);
  } catch {}
  return json({ ok: true, updatedAt: data.updatedAt });
}
