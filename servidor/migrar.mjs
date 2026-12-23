// Copia proyectos, textos y archivos desde la web actual. Se puede repetir: solo descarga lo que falta.
import fs from "node:fs/promises";
import path from "node:path";
const ORIGEN = process.env.EREAL_ORIGEN || "https://ereal-py-web.vercel.app";
const DATOS = process.env.EREAL_DATOS, ARCH = process.env.EREAL_ARCHIVOS;
const RE = /https:\/\/[a-z0-9]+\.public\.blob\.vercel-storage\.com\/[^\s"'<>\\)]+/gi;
const local = new Map(); let bajados = 0, bytes = 0; const mal = [];
async function traer(url) {
  const limpio = url.split(/[?#]/)[0]; if (local.has(limpio)) return local.get(limpio);
  const rel = decodeURIComponent(new URL(limpio).pathname.slice(1)).replace(/[^\w./-]/g, "-"), f = path.resolve(ARCH, rel);
  if (!f.startsWith(path.resolve(ARCH) + path.sep)) throw new Error("ruta " + rel);
  local.set(limpio, "/archivos/" + rel);
  if (await fs.stat(f).catch(() => null)) return local.get(limpio);
  for (let i = 1; ; i++) {
    try {
      const r = await fetch(limpio); if (!r.ok) throw new Error("HTTP " + r.status);
      let b = Buffer.from(await r.arrayBuffer());
      const len = Number(r.headers.get("content-length")); if (len && !r.headers.get("content-encoding") && len !== b.length) throw new Error("incompleto");
      if (/\.html?$/i.test(rel)) b = Buffer.from(await cambiar(b.toString("utf8")));
      await fs.mkdir(path.dirname(f), { recursive: true }); await fs.writeFile(f + ".parte", b); await fs.rename(f + ".parte", f); bajados++; bytes += b.length; break;
    } catch (e) { if (i === 3) { mal.push(limpio + " " + e.message); break; } await new Promise((s) => setTimeout(s, 1500 * i)); }
  }
  return local.get(limpio);
}
async function cambiar(t) {
  for (const u of [...new Set(t.match(RE) || [])].sort((a, b) => b.length - a.length)) { const n = await traer(u); t = t.split(u).join(n); }
  return t;
}
const r = await fetch(ORIGEN + "/api/content?copia=" + Date.now()); if (!r.ok) throw new Error("La web actual respondió " + r.status);
const txt = await cambiar(await r.text()), data = JSON.parse(txt);
if (!Array.isArray(data.properties) || !data.properties.length) throw new Error("No hay proyectos en el origen");
if (mal.length) { console.error("NO SE HA GUARDADO. Fallaron:\n" + mal.join("\n")); process.exit(1); }
await fs.mkdir(path.join(DATOS, "data"), { recursive: true });
await fs.writeFile(path.join(DATOS, "data", `content-${Date.now()}.json`), txt);
console.log(`Copiados ${data.properties.length} proyectos; ${local.size} archivos (${bajados} nuevos, ${(bytes / 1e6).toFixed(0)} MB)`);
