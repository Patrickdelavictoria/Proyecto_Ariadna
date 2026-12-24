// Dónde está alguien, contado para el mundo vivo: sector, distancia al campamento, suelo, luz y casillas a mano.
// Todo se mira alrededor de una casilla. Nada recorre el mapa entero por cada jugador.
import { enAlianza, esPlaza } from "../campamento.js";
import { NOMBRES } from "../sectores.js";
import { propAt, tileAt, walkable } from "../tiles.js";

export const lejos = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
export const dentro = (m, x, y) => Number.isInteger(x) && Number.isInteger(y) && x >= 0 && y >= 0 && x < m.cols && y < m.rows;
export const abierta = (m, x, y) => m.fog[y * m.cols + x] === "1";
const letra = (m, capa, x, y) => (m[capa] ? m[capa][y * m.cols + x] : ".");
// Casilla donde cabe algo del mundo: se pisa y no es puerta ni agujero.
export const pisable = (m, x, y) => dentro(m, x, y) && walkable(m, x, y) && !propAt(m, x, y).hole && letra(m, "props", x, y) !== "J" && !["d", "e"].includes(letra(m, "tiles", x, y));

const nombreClave = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-");
export const SECTORES = NOMBRES.map(nombreClave);
const BLOQUE = 48;
// El Lobby ampliado tiene nueve sectores con nombre. En los demás mapas se usan bloques de 48 × 48.
export function sectorDe(m, p) {
  if (m.code === "0" && m.cols === 300 && m.rows === 300) return SECTORES[Math.floor(p.x / 100) + 3 * Math.floor(p.y / 100)];
  return "bloque-" + Math.floor(p.x / BLOQUE) + "-" + Math.floor(p.y / BLOQUE);
}
export function zonaDe(m, sector) {
  const k = SECTORES.indexOf(sector);
  if (k >= 0) return { x0: k % 3 * 100, y0: Math.floor(k / 3) * 100, x1: k % 3 * 100 + 99, y1: Math.floor(k / 3) * 100 + 99 };
  const [, a, b] = /^bloque-(\d+)-(\d+)$/.exec(sector) || [];
  if (a === undefined) return null;
  return { x0: a * BLOQUE, y0: b * BLOQUE, x1: Math.min(m.cols, (+a + 1) * BLOQUE) - 1, y1: Math.min(m.rows, (+b + 1) * BLOQUE) - 1 };
}
export const enZona = (z, p) => !!z && p.x >= z.x0 && p.x <= z.x1 && p.y >= z.y0 && p.y <= z.y1;
export const zonaRedonda = (m, p, r) => ({ x0: Math.max(0, p.x - r), y0: Math.max(0, p.y - r), x1: Math.min(m.cols - 1, p.x + r), y1: Math.min(m.rows - 1, p.y + r) });

// Casillas hasta el campamento de la Alianza (0 = dentro). Sin muralla octagonal, hasta la máquina de gacha más
// cercana, que siempre está en la Alianza. null = en este nivel no hay campamento.
export function campamentoA(m, p) {
  if (enAlianza(m, p)) return 0;
  if (esPlaza(m)) { const a = Math.abs(p.x - 150), b = Math.abs(p.y - 150); return Math.max(a, b, a + b - 16) - 23; }
  let mejor = null;
  for (const t of m.tokens) if (t.gacha) mejor = Math.min(mejor ?? Infinity, Math.max(0, lejos(t, p) - 8));
  return mejor;
}

export function ambienteEn(m, p, apagada = () => false) {
  let luz = false;
  for (let y = p.y - 3; y <= p.y + 3 && !luz; y++) for (let x = p.x - 3; x <= p.x + 3; x++)
    if (dentro(m, x, y) && propAt(m, x, y).light && !apagada(y * m.cols + x)) { luz = true; break; }
  return { suelo: letra(m, "tiles", p.x, p.y), bruma: !!tileAt(m, p.x, p.y).mist, humedo: letra(m, "tiles", p.x, p.y) === "m", luz };
}

// Casillas a las que se llega andando desde «p» en «n» pasos o menos, con su distancia. No cruza puertas ni agujeros.
export function alcanzables(m, p, n) {
  const visto = new Map([[p.y * m.cols + p.x, 0]]), cola = [{ x: p.x, y: p.y, d: 0 }];
  for (let i = 0; i < cola.length; i++) {
    const c = cola[i];
    if (c.d >= n) continue;
    for (const [ax, ay] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const x = c.x + ax, y = c.y + ay, k = y * m.cols + x;
      if (visto.has(k) || !pisable(m, x, y) || ax && ay && (!pisable(m, c.x + ax, c.y) || !pisable(m, c.x, c.y + ay))) continue;
      visto.set(k, c.d + 1);
      cola.push({ x, y, d: c.d + 1 });
    }
  }
  return cola;
}
// Camino desde «c» hasta el origen de alcanzables(), bajando un paso cada vez. Incluye las dos puntas.
export function camino(m, mapa, c, rnd) {
  const paso = new Map(mapa.map((q) => [q.y * m.cols + q.x, q])), via = [c];
  while (c.d > 0) {
    const cercanas = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]].map(([x, y]) => paso.get((c.y + y) * m.cols + c.x + x))
      .filter((q) => q && q.d === c.d - 1 && lejos(q, c) === 1 && (q.x === c.x || q.y === c.y || pisable(m, q.x, c.y) && pisable(m, c.x, q.y)));
    if (!cercanas.length) break;
    via.push(c = cercanas[Math.floor(rnd() * cercanas.length)]);
  }
  return via;
}
export const ocupada = (m, x, y) => m.tokens.some((t) => Math.max(Math.abs(t.x - x), Math.abs(t.y - y)) <= (t.radio || 0));

const RUMBOS = ["este", "sureste", "sur", "suroeste", "oeste", "noroeste", "norte", "noreste"];
export const rumbo = (de, a) => (de.x === a.x && de.y === a.y ? "aquí" : RUMBOS[(Math.round(Math.atan2(a.y - de.y, a.x - de.x) / (Math.PI / 4)) + 8) % 8]);
