// API de la web de EReal PY en el servidor propio. Caddy sirve las páginas y pasa aquí solo /api, el mapa del sitio y las subidas.
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { pipeline } from "node:stream/promises";
import { Transform } from "node:stream";
import { pathToFileURL } from "node:url";

const WEB = process.env.EREAL_WEB, DATOS = process.env.EREAL_DATOS, ARCH = process.env.EREAL_ARCHIVOS, PRIV = process.env.EREAL_PRIVADO;
const PORT = Number(process.env.PORT || 3000);
const CLAVE = path.join(PRIV, "clave-intranet"), ALTA = path.join(PRIV, "codigo-alta");
const read = (f) => { try { return fs.readFileSync(f, "utf8").trim(); } catch { return ""; } };
process.env.ADMIN_PASSWORD = read(CLAVE);
process.env.BLOB_READ_WRITE_TOKEN = "local";
const api = (n) => import(pathToFileURL(path.join(WEB, "api", n + ".js")).href);
const { checkToken } = await api("_auth");
const RUTAS = { "/api/content": "content", "/api/login": "login", "/api/save": "save", "/api/versiones": "versiones", "/api/servicios": "servicios", "/sitemap.xml": "sitemap", "/api/sitemap": "sitemap" };
const MAXJSON = 25e6, MAXFILE = 300 * 1024 * 1024;
const EXT = new Set("jpg jpeg png webp gif avif svg pdf mp4 webm mov html htm mp3 m4a wav woff woff2 ttf otf json".split(" "));
const send = (res, s, o, h = {}) => { res.writeHead(s, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...h }); res.end(JSON.stringify(o)); };
const fallos = new Map();
const frenado = (ip) => { const f = (fallos.get(ip) || []).filter((t) => Date.now() - t < 9e5); fallos.set(ip, f); return f.length >= 10; };

async function cuerpo(req) {
  const b = []; let n = 0;
  for await (const c of req) { n += c.length; if (n > MAXJSON) throw Object.assign(new Error("Demasiado grande"), { status: 413 }); b.push(c); }
  return Buffer.concat(b);
}
// Al rechazar una subida se lee y se descarta lo que falta: si no, el navegador se queda esperando sin ver el aviso
function rechazar(req, res, s, error) {
  let n = 0; req.on("data", (c) => { if ((n += c.length) > MAXFILE) req.destroy(); }); req.on("end", () => send(res, s, { error })); req.on("error", () => {});
}
async function subir(req, res, u) {
  if (!checkToken((req.headers.authorization || "").replace(/^Bearer /, ""))) return rechazar(req, res, 401, "Sesión caducada. Vuelve a entrar.");
  // Carpeta y, si acaso, una subcarpeta (los archivos de las presentaciones van en «presentaciones/archivos»)
  const m = (u.searchParams.get("nombre") || "").match(/^([a-z0-9-]{1,40}(?:\/[a-z0-9-]{1,40})?)\/([a-z0-9-]{0,120})\.([a-z0-9]{2,5})$/i);
  if (!m || !EXT.has(m[3].toLowerCase())) return rechazar(req, res, 400, "Tipo de archivo no permitido");
  const rel = `${m[1]}/${m[2] || "archivo"}-${crypto.randomBytes(9).toString("hex")}.${m[3].toLowerCase()}`.toLowerCase();
  const f = path.join(ARCH, rel), tmp = f + ".parte"; let n = 0;
  await fs.promises.mkdir(path.dirname(f), { recursive: true });
  try {
    await pipeline(req, new Transform({ transform(c, _, cb) { n += c.length; cb(n > MAXFILE ? new Error("El archivo supera 300 MB") : null, c); } }), fs.createWriteStream(tmp, { mode: 0o644 }));
    if (!n) throw new Error("El archivo está vacío");
    await fs.promises.rename(tmp, f);
  } catch (e) { await fs.promises.unlink(tmp).catch(() => {}); if (!res.headersSent) send(res, 400, { error: e.message }); return; }
  send(res, 200, { url: "/archivos/" + rel, pathname: rel });
}
async function alta(req, res) {
  const codigo = read(ALTA);
  if (!codigo) return send(res, 403, { error: "La contraseña ya está creada." });
  let j = {}; try { j = JSON.parse(await cuerpo(req)); } catch {}
  const h = (s) => crypto.createHash("sha256").update(String(s || "")).digest();
  if (!crypto.timingSafeEqual(h(j.codigo), h(codigo))) { fallos.get(req.ip).push(Date.now()); return send(res, 401, { error: "El código no es correcto." }); }
  if (typeof j.clave !== "string" || j.clave.length < 12) return send(res, 400, { error: "La contraseña debe tener 12 caracteres o más." });
  if (j.clave !== j.clave.trim()) return send(res, 400, { error: "La contraseña no puede empezar ni acabar con un espacio." });
  fs.writeFileSync(CLAVE, j.clave, { mode: 0o600 }); process.env.ADMIN_PASSWORD = j.clave; fs.unlinkSync(ALTA);
  send(res, 200, { ok: true });
}

// Claves de conexión del CRM: las pega Eduardo con la sesión de la intranet; nunca se devuelven.
const CRM = { NEXT_PUBLIC_SUPABASE_URL: 1, NEXT_PUBLIC_SUPABASE_ANON_KEY: 1, SUPABASE_SERVICE_ROLE_KEY: 1, BOOKING_OWNER_ID: 0, BOOKING_HOLIDAYS: 0 };
async function altaCrm(req, res) {
  if (!checkToken((req.headers.authorization || "").replace(/^Bearer /, ""))) return send(res, 401, { error: "Sesión caducada. Vuelve a poner la contraseña." });
  let j = {}; try { j = JSON.parse(await cuerpo(req)); } catch {}
  const v = {};
  for (const l of String(j.texto || "").split(/\r?\n/)) {
    const m = l.trim().match(/^(?:export\s+)?([A-Z_0-9]+)\s*=\s*(.*)$/); if (!m || !(m[1] in CRM)) continue;
    const x = m[2].trim().replace(/^(["'])(.*)\1$/, "$2"); if (!x) continue;
    if (!/^[\w.:/,+=~@%-]+$/.test(x)) return send(res, 400, { error: `El valor de ${m[1]} tiene caracteres que no esperaba. Vuelve a copiarlo.` });
    v[m[1]] = x;
  }
  // La dirección y la clave pública ya se ven en la página de entrada del CRM: se toman de ahí si no se escriben.
  if (!v.NEXT_PUBLIC_SUPABASE_URL || !v.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    try {
      const o = "https://crm.erealpy.com", h = await (await fetch(o + "/login")).text();
      for (const x of new Set(h.match(/\/_next\/static\/[^"'\\ ]+?\.js/g) || [])) {
        const t = await (await fetch(o + x)).text();
        v.NEXT_PUBLIC_SUPABASE_URL ||= t.match(/https:\/\/[a-z0-9]{15,25}\.supabase\.co/)?.[0];
        v.NEXT_PUBLIC_SUPABASE_ANON_KEY ||= t.match(/sb_publishable_[\w-]{20,}|eyJ[\w-]{10,}\.eyJ[\w-]{20,}\.[\w-]{20,}/)?.[0];
      }
    } catch (e) { console.error("alta-crm", e.message); }
    for (const k of Object.keys(v)) if (!v[k]) delete v[k];
  }
  const falta = Object.keys(CRM).filter((k) => CRM[k] && !v[k]);
  if (falta.length) return send(res, 400, { error: "Falta: " + falta.join(", ") });
  if (!/^https:\/\/[a-z0-9.-]+$/.test(v.NEXT_PUBLIC_SUPABASE_URL)) return send(res, 400, { error: "La dirección de Supabase no es correcta (https://….supabase.co)." });
  if (v.SUPABASE_SERVICE_ROLE_KEY === v.NEXT_PUBLIC_SUPABASE_ANON_KEY) return send(res, 400, { error: "Las dos claves de Supabase son iguales; tienen que ser distintas." });
  const prueba = await fetch(v.NEXT_PUBLIC_SUPABASE_URL + "/rest/v1/profiles?select=id&limit=1", { headers: { apikey: v.SUPABASE_SERVICE_ROLE_KEY, authorization: "Bearer " + v.SUPABASE_SERVICE_ROLE_KEY }, signal: AbortSignal.timeout(15000) }).catch(() => null);
  if (!prueba) return send(res, 400, { error: "No he podido conectar con Supabase. Revisa la dirección." });
  if (!prueba.ok) return send(res, 400, { error: `Supabase no acepta la clave secreta (${prueba.status}).` });
  const anon = await fetch(v.NEXT_PUBLIC_SUPABASE_URL + "/auth/v1/settings", { headers: { apikey: v.NEXT_PUBLIC_SUPABASE_ANON_KEY }, signal: AbortSignal.timeout(15000) }).catch(() => null);
  if (!anon || !anon.ok) return send(res, 400, { error: "Supabase no acepta la clave pública." });
  const f = path.join(PRIV, "crm.env");
  fs.writeFileSync(f + ".tmp", Object.entries(v).map(([k, x]) => `${k}=${x}`).join("\n") + "\n", { mode: 0o600 }); fs.renameSync(f + ".tmp", f);
  send(res, 200, { ok: true, guardadas: Object.keys(v) });
}

// Avisa a Bing y otros buscadores (IndexNow) de las páginas nuevas o cambiadas: al arrancar y cada 6 horas.
let aviso = null;
async function avisar() {
  const SITIO = "https://www.erealpy.com", KEY = "475e4edacd71d716c0d5c5af0d6207b8", f = path.join(PRIV, "indexnow.json");
  let antes = {}; try { antes = JSON.parse(fs.readFileSync(f, "utf8")); } catch {}
  try {
    const xml = await (await fetch(SITIO + "/sitemap.xml", { signal: AbortSignal.timeout(60000) })).text(), ahora = { ...antes }, urlList = [];
    for (const [, l] of xml.matchAll(/<loc>([^<]+)<\/loc>/g)) {
      const r = await fetch(l, { signal: AbortSignal.timeout(20000) }).catch(() => null); if (!r || !r.ok) continue;
      const m = (await r.text()).match(/<main[\s\S]*<\/main>/), h = crypto.createHash("sha1").update((m ? m[0] : "").replace(/<[^>]+>|\s+/g, " ")).digest("hex");
      if (antes[l] !== h) { ahora[l] = h; urlList.push(l); }
    }
    let estado = 0;
    if (urlList.length) {
      estado = (await fetch("https://api.indexnow.org/indexnow", { method: "POST", headers: { "content-type": "application/json; charset=utf-8" }, body: JSON.stringify({ host: "www.erealpy.com", key: KEY, keyLocation: `${SITIO}/${KEY}.txt`, urlList }), signal: AbortSignal.timeout(30000) })).status;
      if (estado === 200 || estado === 202) fs.writeFileSync(f, JSON.stringify(ahora));
    }
    aviso = { fecha: new Date().toISOString(), avisadas: urlList.length, estado };
  } catch (e) { aviso = { fecha: new Date().toISOString(), error: e.message }; }
}
if (WEB === "/srv/ereal/web") { setTimeout(avisar, 60000); setInterval(avisar, 6 * 3600e3); }

http.createServer(async (req, res) => {
  try {
    const host = req.headers["x-forwarded-host"] || req.headers.host, proto = req.headers["x-forwarded-proto"] || "http";
    const u = new URL(req.url, `${proto}://${host}`), ext = !!req.headers["x-forwarded-for"];
    req.ip = (req.headers["x-forwarded-for"] || req.socket.remoteAddress || "").split(",").pop().trim();
    if (u.pathname.startsWith("/_interno/") && !ext) {
      const f = path.resolve(DATOS, "." + u.pathname.slice(9)); if (!f.startsWith(path.resolve(DATOS) + path.sep)) return send(res, 404, {});
      return fs.createReadStream(f).on("error", () => { res.statusCode = 404; res.end(); }).pipe(res);
    }
    if (u.pathname === "/api/salud") return send(res, 200, { ok: true, clave: !!process.env.ADMIN_PASSWORD, crm: fs.existsSync(path.join(PRIV, "crm.env")), buscadores: aviso });
    if (req.method === "POST" && (u.pathname === "/api/login" || u.pathname === "/api/alta") && frenado(req.ip)) return send(res, 429, { error: "Demasiados intentos. Espera 15 minutos." });
    if (u.pathname === "/api/subir" && req.method === "POST") return await subir(req, res, u);
    if (u.pathname === "/api/alta" && req.method === "POST") return await alta(req, res);
    if (u.pathname === "/api/alta-crm" && req.method === "POST") return await altaCrm(req, res);
    const ruta = RUTAS[u.pathname] || (/^(\/(?:ca|pt|en|de|fr))?\/proyectos\/[^/]+\/?$|^(\/[a-z]{2})?\/comprar\/?$|^\/presentacion$/.test(u.pathname) && "proyecto");
    const h = ruta && (await api(ruta))[req.method === "HEAD" ? "GET" : req.method];
    if (!h) return send(res, 404, { error: "No existe" });
    const body = req.method === "POST" ? await cuerpo(req) : undefined;
    const r = await h(new Request(u, { method: req.method === "HEAD" ? "GET" : req.method, headers: req.headers, body }));
    if (u.pathname === "/api/login" && r.status === 401) fallos.get(req.ip).push(Date.now());
    res.writeHead(r.status, Object.fromEntries(r.headers)); res.end(req.method === "HEAD" ? undefined : Buffer.from(await r.arrayBuffer()));
  } catch (e) { console.error(e); if (!res.headersSent) send(res, e.status || 500, { error: "Error del servidor" }); }
}).listen(PORT, "127.0.0.1", () => console.log("API lista en " + PORT));
