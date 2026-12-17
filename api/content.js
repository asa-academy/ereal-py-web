import { list } from "@vercel/blob";
import { json } from "./_auth.js";

// Devuelve el contenido editable más reciente (textos, imágenes y propiedades).
export async function GET() {
  if (!process.env.BLOB_READ_WRITE_TOKEN) return json({ source: "none" }, 404);
  try {
    const { blobs } = await list({ prefix: "data/content-", limit: 1000 });
    if (!blobs.length) return json({ source: "none" }, 404);
    blobs.sort((a, b) => new Date(b.uploadedAt) - new Date(a.uploadedAt));
    const r = await fetch(blobs[0].url, { cache: "no-store" });
    const data = await r.json();
    return json(data, 200, { "cache-control": "public, s-maxage=30, stale-while-revalidate=86400" });
  } catch (e) {
    return json({ error: String(e && e.message || e) }, 500);
  }
}
