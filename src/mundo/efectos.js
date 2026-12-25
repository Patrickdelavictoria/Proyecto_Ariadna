// Qué puede hacer un acontecimiento en el mapa. Cada tipo de efecto trae cuatro partes:
//   limpiar(e)            revisa lo escrito en lore/eventos.json y deja solo lo válido
//   colocar(e, ctx)       decide dónde ocurre al empezar (con semilla) y devuelve lo que se guarda, o null si no cabe
//   capa(d, m, capa)      lo pinta encima del plano que se envía. El mapa guardado no se toca nunca
//   presentar(d, m, yo)   lo que recibe un cliente. Jamás incluye casillas que la niebla tapa
//   andar(d, m)           solo los que se mueven: un paso por latido. Devuelve "anda", "espera" o "fin"
// Como todo es una capa, terminar o cancelar un acontecimiento no deja nada que limpiar en la partida. La migración es
// la excepción: guía a Virutas que ya existen, y al cancelarla vuelven a lo suyo donde estén.
import { PROPS, TILES } from "../tiles.js";
import { entero, elegir, barajar } from "./azar.js";
import { abierta, alcanzables, camino, dentro, enZona, lejos, ocupada, pisable, rumbo, zonaDe, zonaRedonda } from "./lugar.js";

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
const PACIENCIA = 14; // latidos que una patrulla espera a quien se le acerca

// Muebles que se pueden cambiar entre sí sin que cambie por dónde se pasa ni qué se ve.
const MUEBLES = ["DAPB1230cj", "ST5WQ"];
const SUELOS = Object.keys(TILES).filter((k) => k !== "." && TILES[k].walk && TILES[k].sight && !TILES[k].mist && !TILES[k].light && !"dem".includes(k));
// Lo que otro efecto anterior del mismo evento dejó señalado: el final de un rastro, el objeto, el centro de la sala.
const ancla = (previos, tipo) => { const d = tipo && previos.find((p) => p.tipo === tipo); return d ? d.fin || { x: d.x, y: d.y } : null; };
const junto = (e) => (e.junto === undefined ? undefined : ["rastro", "ficha", "puerta", "alterar"].includes(e.junto) ? e.junto : fail("«junto» no admite " + e.junto));
const libre = (m, c) => !ocupada(m, c.x, c.y) && !(m.sucesos || []).some((s) => s.estado === "activo" && s.efectos.some((d) => ["ficha", "puerta", "visita"].includes(d.tipo) && d.x === c.x && d.y === c.y));
const vacia = (m, c) => m.props[c.y * m.cols + c.x] === ".";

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
    limpiar: (e) => ({ clave: /^[a-z0-9-]{1,40}$/.test(e.clave || "") ? e.clave : fail("clave de sonido inválida"), volumen: numero(e.volumen, 0, 1, .6), distancia: rango(e.distancia, 0, 60, [0, 0]), cada_s: rango(e.cada_s, 1, 600, null), continuo: !e.continuo ? false : e.cada_s ? fail("un sonido es continuo o se repite con cada_s, no las dos cosas") : true, junto: junto(e), virutas: !e.virutas ? "" : ["susto", "curiosidad"].includes(e.virutas) ? e.virutas : fail("virutas: susto o curiosidad") }),
    colocar(e, { m, centro, rnd, previos }) {
      const de = ancla(previos, e.junto), datos = { clave: e.clave, volumen: e.volumen, cada_s: e.cada_s, ...(e.continuo ? { continuo: true } : {}), ...(e.virutas ? { virutas: e.virutas } : {}) };
      if (e.junto) return de && { ...datos, x: de.x, y: de.y };
      if (!e.distancia[1]) return { ...datos, x: centro.x, y: centro.y };
      // El origen puede quedar tras una pared: se oye igual.
      for (let n = 0; n < 24; n++) {
        const a = rnd() * Math.PI * 2, r = entero(rnd, e.distancia), x = Math.round(centro.x + Math.cos(a) * r), y = Math.round(centro.y + Math.sin(a) * r);
        if (dentro(m, x, y)) return { ...datos, x, y };
      }
      return null;
    },
    capa() {},
    presentar(d, m, yo) {
      const n = lejos(d, yo);
      return { clave: d.clave, volumen: d.volumen, cada_s: d.cada_s || undefined, continuo: d.continuo || undefined, rumbo: rumbo(yo, d), distancia: n <= 5 ? "cerca" : n <= 16 ? "media" : "lejos", ...(abierta(m, d.x, d.y) ? { x: d.x, y: d.y } : {}) };
    }
  },
  // Marcas en el suelo que forman un camino. Solo piezas que se pisan, sobre casillas vacías.
  rastro: {
    limpiar: (e) => ({ pieza: PROPS[e.pieza]?.walk && !PROPS[e.pieza].hole && !["J", "."].includes(e.pieza) ? e.pieza : fail("un rastro solo usa piezas que se pisan"), largo: rango(e.largo, 1, 40, [5, 9]), cada: numero(e.cada, 1, 6, 1) }),
    colocar(e, { m, centro, rnd }) {
      const largo = entero(rnd, e.largo), mapa = alcanzables(m, centro, largo), lejanas = mapa.filter((c) => c.d >= Math.max(2, Math.ceil(largo * .7)));
      if (!lejanas.length) return null;
      const via = camino(m, mapa, elegir(rnd, lejanas), rnd), celdas = [];
      for (const c of via) if (c.d > 1 && vacia(m, c) && c.d % e.cada === 0) celdas.push([c.y * m.cols + c.x, e.pieza]);
      return celdas.length ? { celdas, fin: { x: via[0].x, y: via[0].y } } : null;
    },
    capa(d, m, capa) { for (const [i, p] of d.celdas) if (m.props[i] === ".") capa.props.set(i, p); },
    presentar: (d, m, yo) => ({ celdas: cerca(d.celdas.map(([i]) => i), m, yo).map(([x, y]) => [x, y, d.celdas.find(([i]) => i === y * m.cols + x)[1]]) })
  },
  // Un objeto que se puede examinar. Lo que pasa al hacerlo está en «interaccion».
  ficha: {
    limpiar: (e) => ({ nombre: texto(e.nombre, 60) || fail("la ficha necesita nombre"), distancia: rango(e.distancia, 1, 24, [3, 7]), junto: junto(e) }),
    colocar(e, { m, centro, rnd, previos }) {
      const de = ancla(previos, e.junto);
      if (e.junto) return de && libre(m, de) ? { nombre: e.nombre, x: de.x, y: de.y } : null;
      const sitios = alcanzables(m, centro, e.distancia[1]).filter((c) => c.d >= e.distancia[0] && libre(m, c)), sitio = sitios.length && elegir(rnd, sitios);
      return sitio ? { nombre: e.nombre, x: sitio.x, y: sitio.y } : null;
    },
    capa(d, m, capa, s) { capa.tokens.push({ id: idFicha(s), kind: "object", name: d.nombre, x: d.x, y: d.y, suceso: s.id }); },
    presentar: (d, m, yo, s) => (abierta(m, d.x, d.y) ? { ficha: idFicha(s), nombre: d.nombre, x: d.x, y: d.y } : null)
  },
  // Una puerta que no estaba. Solo lleva a donde ya lleva una puerta abierta de este nivel: nunca abre uno que el DM
  // tenga cerrado. Se cruza igual que las demás (op «cross»).
  puerta: {
    limpiar: (e) => ({ distancia: rango(e.distancia, 1, 20, [3, 7]) }),
    colocar(e, { m, centro, rnd }) {
      const destinos = destinosDe(m), sitios = destinos.length ? alcanzables(m, centro, e.distancia[1]).filter((c) => c.d >= e.distancia[0] && vacia(m, c) && libre(m, c)) : [];
      if (!sitios.length) return null;
      const sitio = elegir(rnd, sitios);
      return { x: sitio.x, y: sitio.y, to: elegir(rnd, destinos) };
    },
    capa(d, m, capa) { if (vacia(m, d)) { capa.props.set(d.y * m.cols + d.x, "J"); capa.doors.push({ x: d.x, y: d.y }); } },
    presentar: (d, m) => (abierta(m, d.x, d.y) ? { x: d.x, y: d.y } : null)
  },
  // Gente que pasa de largo por una ruta. Si alguien se le acerca, espera un poco para que pueda hablarle.
  patrulla: {
    limpiar: (e) => ({ nombre: texto(e.nombre, 60) || fail("la patrulla necesita nombre"), cuantos: numero(e.cuantos, 1, 3, 2), ropa: e.ropa === undefined ? "azul" : /^(#[0-9a-f]{6}|[a-z]{3,12})$/.test(e.ropa) ? e.ropa : fail("color de ropa inválido"), distancia: rango(e.distancia, 5, 24, [9, 14]) }),
    colocar(e, { m, centro, rnd }) {
      const cerca = alcanzables(m, centro, 3).filter((c) => c.d >= 2);
      if (!cerca.length) return null;
      // Dos tramos que se juntan a un par de casillas de quien los ve: llegan por un lado y se van por el otro.
      const mapa = alcanzables(m, elegir(rnd, cerca), e.distancia[1]), lejanas = mapa.filter((c) => c.d >= e.distancia[0]);
      if (!lejanas.length) return null;
      const desde = elegir(rnd, lejanas), opuestas = lejanas.filter((c) => lejos(c, desde) >= e.distancia[0]);
      if (!opuestas.length) return null;
      const ruta = [...camino(m, mapa, desde, rnd), ...camino(m, mapa, elegir(rnd, opuestas), rnd).reverse().slice(1)];
      return { nombre: e.nombre, cuantos: e.cuantos, ropa: e.ropa, ruta: ruta.map((c) => c.y * m.cols + c.x), paso: 0, espera: 0 };
    },
    andar(d, m) {
      const jugadores = m.tokens.filter((t) => t.kind === "player"), gente = miembros(d, m);
      if (d.espera < PACIENCIA && gente.some((g) => jugadores.some((t) => lejos(t, g) <= 1))) { d.espera++; return "espera"; }
      d.paso++;
      return d.paso - d.cuantos + 1 >= d.ruta.length ? "fin" : "anda";
    },
    capa(d, m, capa, s) { for (const g of miembros(d, m)) capa.tokens.push({ id: idFicha(s, g.k), kind: "npc", name: d.nombre, x: g.x, y: g.y, ropa: d.ropa, suceso: s.id }); },
    presentar(d, m, yo, s) {
      const gente = miembros(d, m).filter((g) => abierta(m, g.x, g.y));
      return gente.length ? { nombre: d.nombre, fichas: gente.map((g) => idFicha(s, g.k)) } : null;
    }
  },
  // Un NPC de «Relaciones» que aparece un rato a la vista de alguien. Se le habla con su propio diálogo
  // (src/dialogos.js), que los DM editan en la página. «gesto» es la animación 3D que hace cuando lo ven por primera vez.
  // «gente» trae a quién se puede encontrar: nunca a quien ya está en un mapa, acompaña a alguien o cayó.
  // «otros» son los demás con quien se puede tratar. No sale pegado a ellos: con dos al lado no se sabría a cuál se le habla.
  visita: {
    limpiar: (e) => ({ npc: texto(e.npc, 60) || fail("la visita necesita el nombre del NPC"), distancia: rango(e.distancia, 2, 16, [3, 6]), gesto: e.gesto === undefined || e.gesto === "" ? "" : /^gesto_[a-z]{1,20}$/.test(e.gesto) ? e.gesto : fail("gesto inválido") }),
    colocar(e, { m, centro, rnd, gente, ve, otros = [] }) {
      const quien = gente?.get(e.npc);
      if (!quien) return null;
      // Con sitio alrededor para moverse y a la vista desde el primer momento.
      const hueco = (c) => { for (let y = c.y - 1; y <= c.y + 1; y++) for (let x = c.x - 1; x <= c.x + 1; x++) if (!pisable(m, x, y) || !vacia(m, { x, y }) || !libre(m, { x, y })) return false; return true; };
      const sitios = alcanzables(m, centro, e.distancia[1]).filter((c) => lejos(c, centro) >= e.distancia[0] && abierta(m, c.x, c.y) && hueco(c) && otros.every((t) => lejos(t, c) > 2) && (!ve || ve(centro, c)));
      if (!sitios.length) return null;
      const sitio = elegir(rnd, sitios);
      return { npc: quien.id, nombre: quien.name, img: quien.img || "", ...(e.gesto ? { gesto: e.gesto } : {}), x: sitio.x, y: sitio.y };
    },
    // «figura» dice qué cuerpo dibujar aunque el jugador no lo conozca. El nombre y el retrato los decide mapView.
    capa(d, m, capa, s) {
      if (enMapa(d, m)) return;
      capa.tokens.push({ id: idFicha(s), kind: "npc", npc: d.npc, name: d.nombre, img: d.img, figura: d.nombre, gesto: d.gesto, x: d.x, y: d.y, suceso: s.id });
      if (abierta(m, d.x, d.y)) capa.claros.push({ x: d.x, y: d.y });
    },
    presentar: (d, m, yo, s) => (abierta(m, d.x, d.y) && !enMapa(d, m) ? { ficha: idFicha(s), x: d.x, y: d.y } : null)
  },
  // Bandadas de Virutas que se van juntas a otra parte y pasan cerca. Quien las mueve es src/virutas.js, con esta ruta.
  migracion: {
    limpiar: (e) => ({ grupos: rango(e.grupos, 1, 9, [1, 3]), distancia: numero(e.distancia, 10, 60, 40) }),
    colocar(e, { m, centro, rnd }) {
      const grupos = new Map();
      for (const t of m.tokens) if (t.bandada && !t.hidden && t.kind === "enemy" && lejos(t, centro) <= e.distancia) grupos.set(t.bandada, [...(grupos.get(t.bandada) || []), t]);
      if (!grupos.size) return null;
      const mapa = alcanzables(m, centro, e.distancia), donde = new Map(mapa.map((c) => [c.y * m.cols + c.x, c]));
      const van = barajar(rnd, [...grupos]).map(([id, l]) => ({ id, gente: l.map((t) => ({ id: t.id, c: donde.get(t.y * m.cols + t.x) })).filter((g) => g.c) })).filter((g) => g.gente.length).slice(0, entero(rnd, e.grupos));
      if (!van.length) return null;
      // Salen por el lado contrario al que llegan. La ruta pasa por donde está quien las ve: ellas lo rodean.
      const salidas = mapa.filter((c) => c.d >= e.distancia * .6).sort((a, b) => lejos(b, van[0].gente[0].c) - lejos(a, van[0].gente[0].c) || a.y - b.y || a.x - b.x);
      if (!salidas.length) return null;
      const salida = salidas[Math.floor(rnd() * Math.min(12, salidas.length))], irse = camino(m, mapa, salida, rnd).reverse().slice(1);
      return { bandadas: van.map(({ id, gente }) => ({ id, rutas: gente.map((g) => [g.id, [...camino(m, mapa, g.c, rnd), ...irse].map((p) => p.y * m.cols + p.x)]) })), fin: { x: salida.x, y: salida.y } };
    },
    capa() {},
    presentar: (d, m, yo) => ({ bandadas: d.bandadas.length, hacia: rumbo(yo, d.fin) })
  },
  // Una sala que ya no es como era: otro suelo, otros muebles, cosas que no estaban. Nada cambia por dónde se pasa.
  alterar: {
    limpiar: (e) => ({
      distancia: rango(e.distancia, 3, 24, [8, 16]), radio: numero(e.radio, 2, 8, 5), muebles: e.muebles !== false, cantidad: rango(e.cantidad, 0, 30, [0, 0]),
      suelo: !e.suelo ? "" : SUELOS.includes(e.suelo) ? e.suelo : fail("ese suelo no sirve para alterar una sala"),
      pone: (e.pone || []).map((k) => (MUEBLES[1].includes(k) ? k : fail("solo se añaden piezas que se pisan: " + [...MUEBLES[1]].join(" "))))
    }),
    colocar(e, { m, centro, rnd }) {
      // Fuera de la vista: nadie ve cómo cambia, solo que ha cambiado.
      const sitios = alcanzables(m, centro, e.distancia[1]).filter((c) => c.d >= e.distancia[0] && lejos(c, centro) >= e.distancia[0] - 2);
      if (!sitios.length) return null;
      const c = elegir(rnd, sitios), sala = alcanzables(m, c, e.radio), suelos = [], props = new Map(), cambio = new Map();
      if (sala.some((p) => m.tokens.some((t) => t.kind === "player" && lejos(t, p) <= 1))) return null;
      for (const p of sala) {
        const i = p.y * m.cols + p.x;
        if (e.suelo && SUELOS.includes(m.tiles[i]) && m.tiles[i] !== e.suelo) suelos.push(i);
        if (e.muebles) for (let y = p.y - 1; y <= p.y + 1; y++) for (let x = p.x - 1; x <= p.x + 1; x++) {
          const j = y * m.cols + x, k = dentro(m, x, y) && m.props[j], clase = MUEBLES.find((l) => k && l.includes(k));
          if (!clase) continue;
          // Todas las piezas iguales se vuelven otra igual entre sí.
          if (!cambio.has(k)) cambio.set(k, elegir(rnd, [...clase].filter((q) => q !== k)));
          props.set(j, cambio.get(k));
        }
      }
      const huecos = e.pone.length ? barajar(rnd, sala.filter((p) => vacia(m, p) && libre(m, p) && (p.x !== c.x || p.y !== c.y))) : [];
      for (const p of huecos.slice(0, entero(rnd, e.cantidad))) props.set(p.y * m.cols + p.x, elegir(rnd, e.pone));
      return suelos.length + props.size >= 6 ? { suelo: e.suelo, suelos, props: [...props], fin: { x: c.x, y: c.y } } : null;
    },
    capa(d, m, capa) { for (const i of d.suelos) if (SUELOS.includes(m.tiles[i])) capa.tiles.set(i, d.suelo); for (const [i, k] of d.props) if (m.props[i] === "." || MUEBLES.some((l) => l.includes(m.props[i]) && l.includes(k))) capa.props.set(i, k); },
    presentar: (d, m, yo) => ({ casillas: cerca([...new Set([...d.suelos, ...d.props.map(([i]) => i)])], m, yo) })
  }
};
// Si un DM pone al personaje en el mapa mientras está de visita, manda la ficha del DM.
const enMapa = (d, m) => m.tokens.some((t) => t.kind === "npc" && t.npc === d.npc);
// «mundo-12» es el suceso 12. Una patrulla numera al resto de su gente: «mundo-12-1», «mundo-12-2».
export const idFicha = (s, k = 0) => "mundo-" + s.id + (k ? "-" + k : "");
export const sucesoDe = (token) => Number(/^mundo-(\d{1,12})(?:-\d)?$/.exec(typeof token === "string" ? token : "")?.[1]) || null;
// Van en fila: quien aún no ha salido, o ya llegó, no está.
function miembros(d, m) {
  const out = [];
  for (let k = 0; k < d.cuantos; k++) { const i = d.ruta[d.paso - k]; if (i !== undefined) out.push({ k, x: i % m.cols, y: Math.floor(i / m.cols) }); }
  return out;
}
// Con qué se puede hablar o qué se puede examinar en un suceso, y dónde está ahora mismo.
export function tratables(s, m) {
  const d = s.efectos.find((e) => e.tipo === "ficha" || e.tipo === "patrulla");
  return !d ? [] : (d.tipo === "ficha" ? [{ k: 0, x: d.x, y: d.y }] : miembros(d, m)).map((g) => ({ ...g, id: idFicha(s, g.k), nombre: d.nombre, npc: d.tipo === "patrulla" }));
}
// Niveles a los que ya se puede ir desde este por una puerta abierta.
export const destinosDe = (m) => [...new Set((m.doors || []).filter((d) => d.to && !d.locked && d.to !== m.place).map((d) => d.to))];

function cerca(celdas, m, yo) {
  const out = [];
  for (const i of celdas) {
    const x = i % m.cols, y = Math.floor(i / m.cols);
    if (Math.abs(x - yo.x) <= VISTA && Math.abs(y - yo.y) <= VISTA && abierta(m, x, y)) out.push([x, y]);
  }
  return out;
}
