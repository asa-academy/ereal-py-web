import { json } from "./_auth.js";
import { LUGARES, QUITAR } from "./_lugares.js";

// Lugares con nombre a menos de 1 km de un punto (OpenStreetMap, vía Overpass).
// Se consulta desde el servidor porque algunas redes bloquean Overpass en el navegador.
const ENDPOINTS = [
  "https://overpass-api.de/api/interpreter",
  "https://maps.mail.ru/osm/tools/overpass/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter",
  "https://overpass.private.coffee/api/interpreter",
];

export async function GET(request) {
  const u = new URL(request.url);
  const lat = parseFloat(u.searchParams.get("lat")), lng = parseFloat(u.searchParams.get("lng"));
  if (!isFinite(lat) || !isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return json({ error: "Coordenadas no válidas" }, 400);
  const A = `(around:1000,${lat},${lng})`;
  const q = `[out:json][timeout:25];(nwr${A}["amenity"~"^(restaurant|fast_food|cafe|bar|pub|ice_cream|bank|pharmacy|hospital|clinic|doctors|dentist|school|university|college|kindergarten|fuel|bus_station|cinema|theatre)$"]["name"];nwr${A}["shop"~"^(supermarket|mall|convenience)$"]["name"];nwr${A}["leisure"~"^(park|fitness_centre|sports_centre|playground|stadium)$"]["name"];nwr${A}["highway"="bus_stop"]["name"];nwr${A}["tourism"~"^(attraction|museum|hotel)$"]["name"];nwr${A}["building"~"^(retail|commercial)$"]["name"~"shopping|mall|galer|centro comercial",i];);out center tags;`;
  const errors = [];
  for (const ep of ENDPOINTS) {
    try {
      const ctrl = new AbortController(); const t = setTimeout(() => ctrl.abort(), 20000);
      const r = await fetch(ep, { method: "POST", body: "data=" + encodeURIComponent(q), headers: { "content-type": "application/x-www-form-urlencoded", "user-agent": "EReal-PY/1.0 (ereal-py-web.vercel.app)" }, signal: ctrl.signal });
      clearTimeout(t);
      const text = await r.text();
      if (!r.ok || text.trim()[0] !== "{") { errors.push(ep + " " + r.status); continue; }
      const j = JSON.parse(text);
      const osm = (j.elements || []).filter((e) => !QUITAR.has(e.tags && e.tags.name));
      return json({ elements: osm.concat(LUGARES), source: ep }, 200, { "cache-control": "public, s-maxage=86400" });
    } catch (e) { errors.push(ep + " " + (e && e.name)); }
  }
  return json({ error: "OpenStreetMap no respondió", detail: errors }, 502);
}
