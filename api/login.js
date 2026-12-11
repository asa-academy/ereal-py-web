import crypto from "node:crypto";
import { makeToken, checkToken, json } from "./_auth.js";

export async function POST(request) {
  const pass = process.env.ADMIN_PASSWORD;
  if (!pass) return json({ error: "Falta configurar la contraseña (ADMIN_PASSWORD) en Vercel." }, 500);
  let body = {};
  try { body = await request.json(); } catch {}
  // Comprobar una sesión ya abierta
  if (body.token) {
    return checkToken(body.token) ? json({ ok: true, storage: !!process.env.BLOB_READ_WRITE_TOKEN }) : json({ error: "Sesión caducada" }, 401);
  }
  const given = String(body.password || "");
  const a = crypto.createHash("sha256").update(given).digest();
  const b = crypto.createHash("sha256").update(pass).digest();
  if (!crypto.timingSafeEqual(a, b)) {
    await new Promise((r) => setTimeout(r, 800));
    return json({ error: "Contraseña incorrecta" }, 401);
  }
  return json({ token: makeToken(), storage: !!process.env.BLOB_READ_WRITE_TOKEN });
}
