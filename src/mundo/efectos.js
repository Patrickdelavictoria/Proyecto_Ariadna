// Qué puede hacer un acontecimiento en el mapa. Cada tipo de efecto trae cuatro partes:
//   limpiar(e)            revisa lo escrito en lore/eventos.json y deja solo lo válido
//   colocar(e, ctx)       decide dónde ocurre al empezar (con semilla) y devuelve lo que se guarda, o null si no cabe
//   capa(d, m, capa)      lo pinta encima del plano que se envía. El mapa guardado no se toca nunca
//   presentar(d, m, yo)   lo que recibe un cliente. Jamás incluye casillas que la niebla tapa
// Como todo es una capa, terminar o cancelar un acontecimiento no deja nada que limpiar en la partida.
import { PROPS } from "../tiles.js";
import { entero, elegir, barajar } from "./azar.js";
import { abierta, alcanzables, dentro, enZona, lejos, ocupada, rumbo, zonaDe, zonaRedonda } from "./lugar.js";

const fail = (m) => { throw Error(m); };
export const texto = (v, n) => (typeof v === "string" ? v.trim().slice(0, n) : "");
export const numero = (v, lo, hi, def) => (v === undefined || v === null ? def : Number.isFinite(v) && v >= lo && v <= hi ? v : fail("se esperaba un número de " + lo + " a " + hi + " y llegó " + v));
export const rango = (v, lo, hi, def) => {
  if (v === undefined || v === null) return def;
  if (!Array.isArray(v) || v.length !== 2) fail("se esperaba [mínimo, máximo]");
  const [a, b] = v.map((n) => numero(n, lo, hi));
  return a <= b ? [a, b] : fail("el mínimo pasa del máximo");
};
const VISTA = 24; // lo que se detalla a un cliente alrededor de su personaje

export const EFECTOS = {
  // Lámparas fluorescentes que se apagan. Quitan la luz de esas casillas y, si «vision» es negativa, acortan la vista.
  luces: {
    limpiar: (e) => ({ radio: numero(e.radio || undefined, 2, 60, 0), parte: numero(e.parte, 0, 1, 1), vision: numero(e.vision, -6, 0, 0), parpadeo: numero(e.parpadeo, 0, 1, 0) }),
    colocar(e, { m, centro, sector, rnd }) {
      const zona = e.radio ? zonaRedonda(m, centro, e.radio) : zonaDe(m, sector), luces = [];
      for (let y = zona.y0; y <= zona.y1; y++) for (let x = zona.x0; x <= zona.x1; x++) {
        const i = y * m.cols + x;
        if (m.props[i] === "L" && rnd() < e.parte) luces.push(i);
      }
      return luces.length ? { zona, luces, vision: e.vision, parpadeo: e.parpadeo } : null;
    },
    capa(d, m, capa) { for (const i of d.luces) if (m.props[i] === "L") capa.props.set(i, "."); },
    presentar: (d, m, yo) => ({ parpadeo: d.parpadeo, vision: enZona(d.zona, yo) ? d.vision : 0, luces: cerca(d.luces, m, yo).filter(([x, y]) => m.props[y * m.cols + x] === "L") })
  },
  // Algo que se oye. Si el origen está sin explorar, el cliente solo sabe por dónde viene y si suena cerca.
  sonido: {
    limpiar: (e) => ({ clave: /^[a-z0-9-]{1,40}$/.test(e.clave || "") ? e.clave : fail("clave de sonido inválida"), volumen: numero(e.volumen, 0, 1, .6), distancia: rango(e.distancia, 0, 60, [0, 0]), cada_s: rango(e.cada_s, 1, 600, null) }),
    colocar(e, { m, centro, rnd }) {
      if (!e.distancia[1]) return { clave: e.clave, volumen: e.volumen, cada_s: e.cada_s, x: centro.x, y: centro.y };
      // El origen puede quedar tras una pared: se oye igual.
      for (let n = 0; n < 24; n++) {
        const a = rnd() * Math.PI * 2, r = entero(rnd, e.distancia), x = Math.round(centro.x + Math.cos(a) * r), y = Math.round(centro.y + Math.sin(a) * r);
        if (dentro(m, x, y)) return { clave: e.clave, volumen: e.volumen, cada_s: e.cada_s, x, y };
      }
      return null;
    },
    capa() {},
    presentar(d, m, yo) {
      const n = lejos(d, yo);
      return { clave: d.clave, volumen: d.volumen, cada_s: d.cada_s || undefined, rumbo: rumbo(yo, d), distancia: n <= 5 ? "cerca" : n <= 16 ? "media" : "lejos", ...(abierta(m, d.x, d.y) ? { x: d.x, y: d.y } : {}) };
    }
  },
  // Marcas en el suelo que forman un camino. Solo piezas que se pisan, sobre casillas vacías.
  rastro: {
    limpiar: (e) => ({ pieza: PROPS[e.pieza]?.walk && !PROPS[e.pieza].hole && !["J", "."].includes(e.pieza) ? e.pieza : fail("un rastro solo usa piezas que se pisan"), largo: rango(e.largo, 1, 40, [5, 9]), cada: numero(e.cada, 1, 6, 1) }),
    colocar(e, { m, centro, rnd }) {
      const largo = entero(rnd, e.largo), mapa = alcanzables(m, centro, largo), porCasilla = new Map(mapa.map((c) => [c.x + "," + c.y, c.d]));
      const lejanas = mapa.filter((c) => c.d >= Math.max(2, Math.ceil(largo * .7)));
      if (!lejanas.length) return null;
      // De la casilla más lejana hacia el centro, bajando siempre un paso.
      let c = elegir(rnd, lejanas);
      const celdas = [], fin = { x: c.x, y: c.y };
      while (c.d > 1) {
        const i = c.y * m.cols + c.x;
        if (m.props[i] === "." && c.d % e.cada === 0) celdas.push([i, e.pieza]);
        const pasos = barajar(rnd, [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]).map(([x, y]) => ({ x: c.x + x, y: c.y + y })).find((p) => porCasilla.get(p.x + "," + p.y) === c.d - 1);
        if (!pasos) break;
        c = { ...pasos, d: c.d - 1 };
      }
      return celdas.length ? { celdas, fin } : null;
    },
    capa(d, m, capa) { for (const [i, p] of d.celdas) if (m.props[i] === ".") capa.props.set(i, p); },
    presentar: (d, m, yo) => ({ celdas: cerca(d.celdas.map(([i]) => i), m, yo).map(([x, y]) => [x, y, d.celdas.find(([i]) => i === y * m.cols + x)[1]]) })
  },
  // Un objeto que se puede examinar. Lo que pasa al hacerlo está en «interaccion».
  ficha: {
    limpiar: (e) => ({ nombre: texto(e.nombre, 60) || fail("la ficha necesita nombre"), distancia: rango(e.distancia, 1, 20, [3, 7]) }),
    colocar(e, { m, centro, rnd, previos }) {
      const [a, b] = e.distancia, fin = previos.find((d) => d.tipo === "rastro")?.fin;
      const sitios = alcanzables(m, centro, b).filter((c) => c.d >= a && !ocupada(m, c.x, c.y));
      // Con un rastro, el objeto queda donde el rastro termina.
      const sitio = fin && sitios.find((c) => c.x === fin.x && c.y === fin.y) || sitios.length && elegir(rnd, sitios);
      return sitio ? { nombre: e.nombre, x: sitio.x, y: sitio.y } : null;
    },
    capa(d, m, capa, s) { capa.tokens.push({ id: idFicha(s), kind: "object", name: d.nombre, x: d.x, y: d.y, suceso: s.id }); },
    presentar: (d, m, yo, s) => (abierta(m, d.x, d.y) ? { ficha: idFicha(s), nombre: d.nombre, x: d.x, y: d.y } : null)
  }
};
export const idFicha = (s) => "mundo-" + s.id;
export const sucesoDe = (token) => Number(/^mundo-(\d{1,12})$/.exec(token || "")?.[1]) || null;

function cerca(celdas, m, yo) {
  const out = [];
  for (const i of celdas) {
    const x = i % m.cols, y = Math.floor(i / m.cols);
    if (Math.abs(x - yo.x) <= VISTA && Math.abs(y - yo.y) <= VISTA && abierta(m, x, y)) out.push([x, y]);
  }
  return out;
}
