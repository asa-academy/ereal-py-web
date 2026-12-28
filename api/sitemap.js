import { list } from "@vercel/blob";

// Mapa del sitio para Google: se genera solo con las páginas, los proyectos publicados y el blog.
const LANGS = ["ca", "pt", "en", "de", "fr"];
const PAGES = ["", "comprar", "comparar", "residencia", "empresa", "personal-shopper", "sobre-ereal-py",
  "paso-a-paso", "preguntas-frecuentes", "agendar", "colabora", "aviso-legal", "privacidad", "cookies"];
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export async function GET(request) {
  const origin = new URL(request.url).origin;
  const urls = [];
  const loc = (lang, path) => origin + (lang ? "/" + lang : "") + (path ? "/" + path : lang ? "/" : "/");
  for (const p of PAGES) {
    const alts = [["es", loc("", p)], ...LANGS.map((l) => [l, loc(l, p)]), ["x-default", loc("", p)]]
      .map(([l, u]) => `<xhtml:link rel="alternate" hreflang="${l}" href="${esc(u)}"/>`).join("");
    for (const l of ["", ...LANGS]) urls.push(`<url><loc>${esc(loc(l, p))}</loc>${alts}</url>`);
  }
  let partial = false;
  try {
    const { blobs } = await list({ prefix: "data/content-", limit: 1000 });
    blobs.sort((a, b) => new Date(b.uploadedAt) - new Date(a.uploadedAt));
    const data = await (await fetch(blobs[0].url, { cache: "no-store" })).json();
    for (const p of data.properties || []) {
      if (!p.id || p.publicada === false) continue;
      // mismo nombre que E.slug en common.js
      const slug = String(p.titulo || "").split(":")[0].normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || p.id;
      const al = [["es", loc("", "proyectos/" + slug)], ...LANGS.map((l) => [l, loc(l, "proyectos/" + slug)]), ["x-default", loc("", "proyectos/" + slug)]].map(([l, u]) => `<xhtml:link rel="alternate" hreflang="${l}" href="${esc(u)}"/>`).join("");
      for (const l of ["", ...LANGS]) urls.push(`<url><loc>${esc(loc(l, "proyectos/" + slug))}</loc>${data.updatedAt ? `<lastmod>${String(data.updatedAt).slice(0, 10)}</lastmod>` : ""}${al}</url>`);
    }
  } catch { partial = true; }
  try {
    for (const l of ["", ...LANGS]) {
      const base = (l ? "/" + l : "") + "/blog";
      const html = await (await fetch(origin + base, { cache: "no-store" })).text();
      const posts = new Set([...html.matchAll(/href="((?:\/[a-z]{2})?\/blog\/[a-z0-9-]+)"/g)].map((m) => m[1]).filter((p) => p.startsWith(base + "/")));
      for (const p of [base, ...posts]) urls.push(`<url><loc>${esc(origin + p)}</loc></url>`);
    }
    // Guías: cada una existe en los seis idiomas, en el mismo orden en todos los índices
    const G = { es: "/guias", ca: "/ca/guies", pt: "/pt/guias", en: "/en/guides", de: "/de/ratgeber", fr: "/fr/guides" };
    const filas = {};
    for (const [l, base] of Object.entries(G)) {
      const html = await (await fetch(origin + base, { cache: "no-store" })).text();
      filas[l] = [base, ...new Set([...html.matchAll(/class="bCard[^"]*" href="([^"]+)"/g)].map((m) => m[1]))];
    }
    filas.es.forEach((_, i) => {
      const al = [...Object.keys(G), "x-default"].map((l) => `<xhtml:link rel="alternate" hreflang="${l}" href="${esc(origin + filas[l === "x-default" ? "es" : l][i])}"/>`).join("");
      for (const l of Object.keys(G)) urls.push(`<url><loc>${esc(origin + filas[l][i])}</loc>${al}</url>`);
    });
  } catch { partial = true; }
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urls.join("\n")}\n</urlset>\n`;
  return new Response(xml, { headers: {
    "content-type": "application/xml; charset=utf-8",
    "cache-control": partial ? "no-store" : "public, s-maxage=3600, stale-while-revalidate=86400" } });
}
