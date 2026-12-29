import { list } from "@vercel/blob";
import { checkToken, bearer, json } from "./_auth.js";

// Copias guardadas del contenido (solo con sesión): sin ?t= da la lista; con ?t=<fecha> da esa copia.
export async function GET(request) {
  if (!checkToken(bearer(request))) return json({ error: "Sesión caducada. Vuelve a entrar." }, 401);
  const { blobs } = await list({ prefix: "data/content-", limit: 1000 });
  const t = new URL(request.url).searchParams.get("t");
  const de = (b) => (b.pathname.match(/content-(\d+)\.json$/) || [])[1];
  if (!t) return json({ versiones: blobs.map(de).filter(Boolean).map(Number).sort((a, b) => b - a) });
  const b = blobs.find((x) => de(x) === t);
  return b ? json(await fetch(b.url, { cache: "no-store" }).then((r) => r.json())) : json({ error: "No existe" }, 404);
}
