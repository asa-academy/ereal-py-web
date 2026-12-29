// Lugares que faltan en OpenStreetMap, comprobados a mano. /api/servicios los suma a los de OpenStreetMap
// y solo cuentan los tipos que ya se cuentan en todos los proyectos (sin tiendas de ropa, tecnología, etc.).
const P = [-25.3235, -57.5197]; // Pinedo Shopping (patio de comidas y locales interiores)
const comida = ["Amandau", "Arabia Kebab", "Bellini", "Burger King", "Café Martínez", "Chelato", "Delice", "Don Vito", "Doña Ángela", "Dulces Tadeo", "El Ojo del Amo", "Goods Pan", "Ja Vira", "Juan Valdez", "Keka Camperchioli", "Kekala", "KFC", "La Burguesa", "La Verdad de la Milanesa", "La Vienesa", "McDonald's", "Mostaza", "Ña Eustaquia", "Open Candy", "Pizza Hut", "Quattro D", "Sbarro", "Shangri-La", "Tatakuá", "TGI Fridays", "Tía Laura", "Ultracai"];
const L = (name, tags, lat = P[0], lon = P[1]) => ({ type: "node", lat, lon, tags: { name, ...tags } });
export const LUGARES = [
  // Fuente: directorio de pinedo.com.py y Google Maps, 29-dic-2026
  L("Pinedo Shopping", { shop: "mall" }, -25.323858, -57.518856), // punto de acceso más cercano al este (Medvital)
  L("Súper Areté", { shop: "supermarket" }, -25.32302, -57.51943),
  L("Banco Atlas", { amenity: "bank" }), L("Banco Familiar", { amenity: "bank" }),
  L("Medvital Centro Médico Integral", { amenity: "clinic" }, -25.323858, -57.518856),
  L("Farmaoliva", { amenity: "pharmacy" }), L("Meyer Lab", { amenity: "clinic" }),
  L("Cines Itaú", { amenity: "cinema" }, -25.32233, -57.51984),
  L("Smart Fit", { leisure: "fitness_centre" }, -25.32328, -57.51858), L("Sky Games", { leisure: "sports_centre" }),
  L("Hospital de Clínicas", { amenity: "hospital" }, -25.32267, -57.52387),
  ...comida.map((n) => L(n, { amenity: "restaurant" })),
];
// Nombres de OpenStreetMap que no corresponden a lo que hay en ese punto
// (ese nodo lo opera la Facultad de Ciencias Médicas: es el Hospital de Clínicas)
export const QUITAR = new Set(["Hospital Regional de San Lorenzo"]);
// Frase y fuente propias de una ficha (clave: comienzo del id del proyecto)
export const ENTORNO = {
  "six-towers": {
    nota: "Pinedo Shopping está al lado, con más de 100 tiendas y servicios, supermercado, cine, gimnasio, bancos y patio de comidas.",
    salud: "Hospitales cercanos: el Hospital de Clínicas, a menos de 700 m, y el Hospital General de San Lorenzo (Calle'i) y el Hospital Ingavi del IPS, a menos de 2 km.",
    fuente: `<a href="https://pinedo.com.py/tiendas/" target="_blank" rel="noopener">Pinedo Shopping</a>, Google Maps`,
  },
};
export const entorno = (p) => (Object.entries(ENTORNO).find(([k]) => String(p.id || "").startsWith(k)) || [])[1];
