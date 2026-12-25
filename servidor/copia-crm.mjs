// Copia de los datos del CRM (Supabase) en este servidor: tablas, usuarios y documentos. Solo lee.
import fs from "node:fs/promises";
import path from "node:path";
import zlib from "node:zlib";
const U = process.env.NEXT_PUBLIC_SUPABASE_URL, K = process.env.SUPABASE_SERVICE_ROLE_KEY, D = process.argv[2];
const H = { apikey: K, authorization: "Bearer " + K };
async function pedir(url, o = {}) {
  for (let i = 1; ; i++) {
    try {
      const r = await fetch(U + url, { ...o, headers: { ...H, ...o.headers }, signal: AbortSignal.timeout(120000) });
      if (r.status === 403 && o.sinPermiso) return null;
      if (!r.ok) throw new Error(`${url.split("?")[0]} HTTP ${r.status}`); return r;
    } catch (e) { if (i === 3) throw e; await new Promise((s) => setTimeout(s, 2000 * i)); }
  }
}
const datos = {}, faltan = []; let filas = 0;
const spec = await (await pedir("/rest/v1/")).json();
for (const [t, def] of Object.entries(spec.definitions || {})) {
  if (!spec.paths?.["/" + t]?.post) continue; // las vistas se recalculan solas
  const pk = Object.entries(def.properties || {}).filter(([, p]) => /<pk\/>/.test(p.description || "")).map(([k]) => k);
  let out = [];
  for (let n = 0; ; n += 1000) {
    const r = await pedir(`/rest/v1/${t}?select=*&limit=1000&offset=${n}${pk.length ? "&order=" + pk.join(",") : ""}`, { sinPermiso: true });
    if (!r) { out = null; break; }
    const l = await r.json(); out.push(...l); if (l.length < 1000) break;
  }
  if (!out) { faltan.push(t); continue; }
  datos[t] = out; filas += out.length;
}
if (!datos.leads || !datos.profiles?.length) throw new Error("Faltan tablas principales");
const users = [];
for (let p = 1; ; p++) { const j = await (await pedir(`/auth/v1/admin/users?page=${p}&per_page=200`)).json(); users.push(...(j.users || [])); if ((j.users || []).length < 200) break; }
await fs.mkdir(D, { recursive: true });
await fs.writeFile(path.join(D, "crm.json.gz"), zlib.gzipSync(JSON.stringify({ fecha: new Date().toISOString(), tablas: datos, usuarios: users })), { mode: 0o600 });
let docs = 0;
for (const b of await (await pedir("/storage/v1/bucket")).json()) {
  const recorrer = async (pre) => {
    for (let n = 0; ; n += 100) {
      const l = await (await pedir(`/storage/v1/object/list/${b.id}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ prefix: pre, limit: 100, offset: n }) })).json();
      for (const f of l) {
        const r = pre ? pre + "/" + f.name : f.name;
        if (!f.id) { await recorrer(r); continue; }
        const dest = path.resolve(D, "documentos", b.id, r); if (!dest.startsWith(path.resolve(D) + path.sep)) continue;
        await fs.mkdir(path.dirname(dest), { recursive: true });
        await fs.writeFile(dest, Buffer.from(await (await pedir(`/storage/v1/object/${b.id}/${r.split("/").map(encodeURIComponent).join("/")}`)).arrayBuffer()), { mode: 0o600 }); docs++;
      }
      if (l.length < 100) break;
    }
  };
  await recorrer("");
}
console.log(`CRM: ${Object.keys(datos).length} tablas, ${filas} filas, ${users.length} usuarios, ${docs} documentos${faltan.length ? ` | SIN PERMISO DE LECTURA: ${faltan.join(", ")}` : ""}`);
