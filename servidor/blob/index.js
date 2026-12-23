// Sustituye el almacén de Vercel: guarda los datos en el disco del servidor.
import fs from "node:fs/promises";
import path from "node:path";
const DIR = process.env.EREAL_DATOS, PORT = process.env.PORT || 3000;
const full = (n) => { const p = path.resolve(DIR, n); if (!p.startsWith(path.resolve(DIR) + path.sep)) throw new Error("Ruta no válida"); return p; };
const url = (n) => `http://127.0.0.1:${PORT}/_interno/${n}`;
export async function list({ prefix = "" } = {}) {
  const dir = path.dirname(prefix + "x"), out = [];
  for (const f of await fs.readdir(full(dir)).catch(() => [])) {
    const n = dir + "/" + f; if (!n.startsWith(prefix) || !n.endsWith(".json")) continue;
    const s = await fs.stat(full(n)); out.push({ pathname: n, url: url(n), size: s.size, uploadedAt: s.mtime });
  }
  return { blobs: out, hasMore: false };
}
export async function put(name, body) {
  const f = full(name); await fs.mkdir(path.dirname(f), { recursive: true });
  await fs.writeFile(f + ".tmp", body); await fs.rename(f + ".tmp", f);
  return { pathname: name, url: url(name) };
}
export async function del(urls) { for (const u of [].concat(urls)) await fs.unlink(full(u.split("/_interno/")[1])).catch(() => {}); }
