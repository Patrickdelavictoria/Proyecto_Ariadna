// Piezas para construir niveles por casillas: el suelo o la pared de cada casilla (capa «tiles»)
// y un objeto de escenario encima (capa «props»). Cada una es una letra; «.» es «nada».
// La casilla «.» del suelo deja ver la imagen del nivel, así que los mapas viejos siguen igual.
// walk: se puede pisar. sight: deja ver a través (para la niebla). light: emite luz.
export const TILES = {
  ...Object.fromEntries(["Información","Alojamiento","Comedor","Mercado","Clínica","Reunión","Administración","Seguridad"].map((name,i)=>["ABCDEFGH"[i],{name:"Placa · "+name,walk:false,sight:false}])),
  u:{name:"Alfombra ciruela",walk:true,sight:true},
  v:{name:"Loseta terracota",walk:true,sight:true},
  ".": { name: "Sin construir (imagen del nivel)", walk: true, sight: true },
  f: { name: "Ruta de la Alianza", walk: true, sight: true },
  j: { name: "Moqueta con neblina", walk: true, sight: true, mist: true },
  a: { name: "Alfombra amarilla", walk: true, sight: true },
  m: { name: "Moqueta húmeda", walk: true, sight: true },
  o: { name: "Baldosa de oficina", walk: true, sight: true },
  c: { name: "Concreto", walk: true, sight: true },
  b: { name: "Azulejo blanco", walk: true, sight: true },
  r: { name: "Rejilla de metal", walk: true, sight: true },
  n: { name: "Pasto", walk: true, sight: true },
  t: { name: "Tierra", walk: true, sight: true },
  h: { name: "Agua poco profunda", walk: true, sight: true },
  p: { name: "Agua profunda", walk: false, sight: true },
  x: { name: "Vacío", walk: false, sight: true },
  w: { name: "Pared de papel tapiz", walk: false, sight: false, wall: true },
  k: { name: "Pared de concreto", walk: false, sight: false, wall: true },
  l: { name: "Pared de azulejo", walk: false, sight: false, wall: true },
  q: { name: "Pared de ladrillo", walk: false, sight: false, wall: true },
  g: { name: "Cristal", walk: false, sight: true, wall: true },
  y: { name: "Mampara de cubículo", walk: false, sight: true, wall: true },
  // Paredes de azulejo con neón de los 80 (Nivel 6): el tubo se ve en la cara de la pared y alumbra la sala.
  N: { name: "Pared con neón rosa", walk: false, sight: false, wall: true, light: "#ff3df2" },
  O: { name: "Pared con neón cian", walk: false, sight: false, wall: true, light: "#33e8ff" },
  P: { name: "Pared con letrero de neón", walk: false, sight: false, wall: true, light: "#b46bff" },
  d: { name: "Puerta", walk: true, sight: true },
  e: { name: "Salida", walk: true, sight: true, light: "#7cf08a" },
  s: { name: "Tablones de madera (calles del campamento)", walk: true, sight: true },
  i: { name: "Concreto mojado (estacionamiento)", walk: true, sight: true },
  z: { name: "Damero del diner", walk: true, sight: true }
};
export const PROPS = {
  s:{name:"Sello de la Alianza (3 × 3)",walk:false,sight:false},
  m:{name:"Tienda de suministros",walk:false,sight:true},
  i:{name:"Farmacia",walk:false,sight:true},
  f:{name:"Comedor",walk:false,sight:true},
  ".": { name: "Nada", walk: true, sight: true },
  L: { name: "Lámpara fluorescente", walk: true, sight: true, light: "#fff3b0" },
  R: { name: "Contrafuerte triangular", walk: false, sight: false },
  O: { name: "Baliza de orientación", walk: true, sight: true, light: "#ffce63" },
  I: { name: "Botiquín mural", walk: false, sight: true },
  c: { name: "Carrito de archivo", walk: false, sight: true },
  C: { name: "Columna", walk: false, sight: false },
  D: { name: "Escritorio", walk: false, sight: true },
  S: { name: "Silla", walk: true, sight: true },
  A: { name: "Archivero", walk: false, sight: true },
  P: { name: "Planta", walk: false, sight: true },
  B: { name: "Cajas", walk: false, sight: true },
  M: { name: "Máquina expendedora", walk: false, sight: true, light: "#9fd8ff" },
  E: { name: "Letrero EXIT", walk: true, sight: true, light: "#7cf08a" },
  T: { name: "Escombros", walk: true, sight: true },
  W: { name: "Charco", walk: true, sight: true },
  U: { name: "Tubería", walk: false, sight: true },
  K: { name: "Escalera", walk: true, sight: true },
  F: { name: "Faro", walk: false, sight: false, light: "#ffe7a0" },
  G: { name: "Bandera de la Alianza", walk: false, sight: true },
  H: { name: "Estantería de archivos", walk: false, sight: false },
  N: { name: "Mostrador", walk: false, sight: true },
  Q: { name: "Banco", walk: true, sight: true },
  X: { name: "Mesa de mapas", walk: false, sight: true, light: "#7fd6ff" },
  Y: { name: "Armero", walk: false, sight: true },
  Z: { name: "Muñeco de entrenamiento", walk: false, sight: true },
  // Nivel 0 y campamentos de la Alianza.
  "1": { name: "Sofá", walk: false, sight: true },
  "2": { name: "Sillón", walk: false, sight: true },
  "3": { name: "Sillas apiladas", walk: false, sight: true },
  "4": { name: "Auto destartalado (dos seguidos = un auto)", walk: false, sight: true },
  "5": { name: "Hojas en blanco", walk: true, sight: true },
  "6": { name: "Agujero de desplazamiento", walk: true, sight: true, hole: true },
  "7": { name: "Carpa de campamento", walk: false, sight: false },
  "8": { name: "Puesto de comercio", walk: false, sight: true },
  "9": { name: "Farol", walk: false, sight: true, light: "#ffc96b" },
  "0": { name: "Mesa", walk: false, sight: true },
  J: { name: "Puerta a otro nivel", walk: true, sight: true, light: "#b79cff" },
  V: { name: "Saco de dormir", walk: true, sight: true },
  // Campamento principal de la Alianza.
  p: { name: "Pabellón de la Alianza (bloque de 3 × 3)", walk: false, sight: false },
  k: { name: "Cajas de madera", walk: false, sight: true },
  b: { name: "Barriles", walk: false, sight: true },
  t: { name: "Tablón de anuncios", walk: false, sight: true },
  y: { name: "Forja y yunque", walk: false, sight: true, light: "#ff8a3d" },
  w: { name: "Banco de trabajo", walk: false, sight: true },
  g: { name: "Guirnalda de luces", walk: true, sight: true, light: "#ffd27a" },
  e: { name: "Espíritu animal", walk: true, sight: true, light: "#a8e8ff" },
  z: { name: "Catre", walk: false, sight: true },
  // Estacionamiento abandonado.
  v: { name: "Valla", walk: false, sight: true },
  o: { name: "Cono", walk: false, sight: true },
  h: { name: "Columna con franjas de peligro", walk: false, sight: false },
  u: { name: "Furgoneta destartalada (dos seguidas = una furgoneta)", walk: false, sight: false },
  // Distritos del campamento: investigación, medicina, logística.
  q: { name: "Mesa de investigación", walk: false, sight: true, light: "#c9a0ff" },
  a: { name: "Anomalía contenida", walk: false, sight: true, light: "#b06bff" },
  n: { name: "Carpa médica", walk: false, sight: false },
  d: { name: "Dron de patrulla", walk: true, sight: true, light: "#9fe0ff" },
  // Nivel 4 (Oficinas Abandonadas) y Nivel 6 (La Cafetería Infinita).
  j: { name: "Fotocopiadora", walk: false, sight: true },
  l: { name: "Gabinete de diner", walk: false, sight: true },
  r: { name: "Rocola", walk: false, sight: true, light: "#ff6ad5" },
  // Neón retro de los 80 colgado del techo (Nivel 6). Se pasa por debajo.
  x: { name: "Neón colgante", walk: true, sight: true, light: "#33e8ff" }
};
const TILE_RE = new RegExp("^[" + Object.keys(TILES).join("").replace(".", "\\.") + "]*$");
const PROP_RE = new RegExp("^[" + Object.keys(PROPS).join("").replace(".", "\\.") + "]*$");
export const validLayer = (layer, s) => (layer === "props" ? PROP_RE : TILE_RE).test(s);

// Las capas se guardan como texto de cols×rows letras; vacío = todo «.».
export const layer = (m, name) => m[name] || ".".repeat(m.cols * m.rows);
export const tileAt = (m, x, y) => TILES[m.tiles ? m.tiles[y * m.cols + x] : "."] || TILES["."];
export const propAt = (m, x, y) => PROPS[m.props ? m.props[y * m.cols + x] : "."] || PROPS["."];
export const walkable = (m, x, y) => tileAt(m, x, y).walk && propAt(m, x, y).walk;
export const seeThrough = (m, x, y) => tileAt(m, x, y).sight && propAt(m, x, y).sight;

// Para el cliente: nombre y propiedades de cada pieza (el dibujo se hace en public/tiles.js).
export const tileDefs = () => ({
  tiles: Object.entries(TILES).map(([k, v]) => ({ k, ...v })),
  props: Object.entries(PROPS).map(([k, v]) => ({ k, ...v }))
});

// Cambia el tamaño de una capa conservando lo que cabe.
export function resizeLayer(src, oldCols, oldRows, cols, rows) {
  if (!src) return "";
  const keep = Math.min(cols, oldCols), out = [];
  for (let y = 0; y < rows; y++) out.push(y < oldRows ? src.slice(y * oldCols, y * oldCols + keep).padEnd(cols, ".") : ".".repeat(cols));
  return out.join("");
}
