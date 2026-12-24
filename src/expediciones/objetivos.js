// Lo que puede pedir un encargo. Todo lo comprueba el servidor: el cliente solo camina, habla y examina.
//   campos                 lo que se puede escribir, además de tipo, distancia y en
//   limpiar(o)             revisa lo escrito en lore/expediciones.json o lo que manda un DM
//   colocar(o, ctx)        decide dónde ocurre, con semilla, y devuelve lo que se guarda, o null si no cabe
//   tic(o, ctx)            un paso del reloj. Devuelve "avisa" (algo que contar), "mueve" (cambia lo que se ve), "guarda"
//                          (solo se apunta), "falla" o null
//   tocar(o, k, now)       el jugador examinó la pieza k o eligió su opción. Devuelve lo que lee
//   cuenta(o)              [hechos, total]
//   fichas(o, m, now)      lo que pone en el mapa, solo para quien aceptó el encargo
//   decir(o)               una línea para el jugador
import { propAt, walkable } from "../tiles.js";
import { NOMBRES } from "../sectores.js";
import { elegir } from "../mundo/azar.js";
import { lejos, pisable, sectorDe, SECTORES } from "../mundo/lugar.js";
import { numero, rango, texto } from "../mundo/efectos.js";

const fail = (m) => { throw Error(m); };
const CERCA = 6;            // a esta distancia se camina con quien se escolta
const RITMO = 1.4;          // segundos por latido
const nombre = (o, def) => texto(o.nombre, 60) || def || fail("el objetivo necesita nombre");
const ropa = (v, def) => (v === undefined ? def : /^(#[0-9a-f]{6}|[a-z]{3,12})$/.test(v) ? v : fail("color de ropa inválido"));
// «en» es para el DM: casillas exactas en vez de un sitio al azar.
const en = (v, n) => (v === undefined ? undefined : Array.isArray(v) && v.length === n && v.every((c) => Array.isArray(c) && c.length === 2 && c.every((q) => Number.isInteger(q) && q >= 0 && q < 500)) ? v : fail("«en» lleva " + n + " casilla" + (n > 1 ? "s" : "") + " [x, y]"));
const donde = (o, n, distancia) => ({ distancia: rango(o.distancia, 1, 600, distancia), en: en(o.en, n) });
const plural = (n, uno, varios) => n + " " + (n === 1 ? uno : varios);

// ---------- dónde ----------
export const nombreSector = (s) => NOMBRES[SECTORES.indexOf(s)] || "los alrededores";
// Pasos andando desde una casilla a todas las demás. Recorre el mapa entero, así que solo se usa al crear un encargo.
export function region(m, desde) {
  const n = m.cols * m.rows, d = new Uint16Array(n).fill(65535), libre = new Uint8Array(n), visto = new Map(), cola = new Int32Array(n);
  for (let i = 0; i < n; i++) {
    const k = m.tiles[i] + (m.props[i] || ".");
    let v = visto.get(k);
    if (v === undefined) visto.set(k, v = pisable(m, i % m.cols, Math.floor(i / m.cols)) ? 1 : 0);
    libre[i] = v;
  }
  for (const p of m.doors || []) libre[p.y * m.cols + p.x] = 0;
  let fin = 0;
  const s = desde.y * m.cols + desde.x;
  d[s] = 0; cola[fin++] = s;
  for (let i = 0; i < fin; i++) {
    const c = cola[i], x = c % m.cols, y = (c - x) / m.cols;
    for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {
      const u = x + a, v = y + b, k = v * m.cols + u;
      if (!a && !b || u < 0 || v < 0 || u >= m.cols || v >= m.rows || d[k] !== 65535 || !libre[k] || a && b && (!libre[y * m.cols + u] || !libre[v * m.cols + x])) continue;
      d[k] = d[c] + 1; cola[fin++] = k;
    }
  }
  return { d, libre, lista: cola.subarray(0, fin) };
}
// El camino entre el origen de la región y una casilla.
function bajar(m, r, i) {
  const out = [i];
  while (r.d[i] > 0) {
    const x = i % m.cols, y = Math.floor(i / m.cols);
    let sig = -1;
    for (const [a, b] of [[0, -1], [-1, 0], [1, 0], [0, 1], [-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      const u = x + a, v = y + b, k = v * m.cols + u;
      if (u < 0 || v < 0 || u >= m.cols || v >= m.rows || r.d[k] !== r.d[i] - 1 || a && b && (!r.libre[y * m.cols + u] || !r.libre[v * m.cols + x])) continue;
      sig = k; break;
    }
    if (sig < 0) return null;
    out.push(i = sig);
  }
  return out.reverse();
}
// Alguien a quien se le habla una vez. Después se queda un momento, para que dé tiempo a leer su respuesta.
export const DESPEDIDA = 20e3;
const persona = (o, now) => (o.hecho && !(now < o.hasta) ? [] : [{ k: 0, x: o.x, y: o.y, kind: "npc", name: o.nombre, ropa: o.ropa, hecho: o.hecho }]);
const cumplir = (o, now, texto) => { if (o.hecho) return null; o.hecho = true; o.hasta = now + DESPEDIDA; return texto; };
const xy = (m, i) => ({ x: i % m.cols, y: Math.floor(i / m.cols) });
const vacia = (m, i) => (m.props[i] || ".") === ".";
// n casillas a las que se llega andando, separadas entre sí. Si el mapa es pequeño para esa distancia, las más lejanas.
function sitios(o, n, { m, r, rnd, ocupadas, sector }) {
  if (o.en) {
    const l = o.en.map(([x, y]) => ({ x, y }));
    return l.every((c) => c.x < m.cols && c.y < m.rows && r.d[c.y * m.cols + c.x] < 65535) ? l : null;
  }
  const vale = (min, max) => { const out = []; for (const i of r.lista) if (r.d[i] >= min && r.d[i] <= max && vacia(m, i) && !ocupadas.has(i)) { const c = xy(m, i); if (!sector || sectorDe(m, c) === sector) out.push(c); } return out; };
  let l = vale(...o.distancia);
  if (l.length < n * 8 && !sector) l = vale(Math.min(o.distancia[0], r.d[r.lista.at(-1)] * .6), 65534);
  const out = [];
  for (let tope = 200; out.length < n && l.length && tope--;) {
    const c = elegir(rnd, l);
    if (out.every((p) => lejos(p, c) >= (tope > 60 ? 14 : 5))) out.push(c);
  }
  return out.length === n ? out : null;
}

export const OBJETIVOS = {
  // Objetos perdidos: se recogen examinándolos.
  recuperar: {
    campos: ["nombre", "cantidad", "texto"],
    limpiar: (o) => ({ nombre: nombre(o), cantidad: numero(o.cantidad, 1, 5, 1), texto: texto(o.texto, 240), ...donde(o, numero(o.cantidad, 1, 5, 1), [30, 90]) }),
    colocar(o, ctx) { const l = sitios(o, o.cantidad, ctx); return l && { puntos: l.map((c) => ({ ...c, hecho: false })) }; },
    tocar(o, k) { const p = o.puntos[k]; if (!p || p.hecho) return null; p.hecho = true; return o.texto || "Lo recoges y lo guardas para entregarlo."; },
    cuenta: (o) => [o.puntos.filter((p) => p.hecho).length, o.puntos.length],
    fichas: (o) => o.puntos.map((p, k) => ({ k, x: p.x, y: p.y, kind: "object", name: o.nombre, hecho: p.hecho })).filter((p) => !p.hecho),
    decir: (o) => "Recupera: " + o.nombre + (o.cantidad > 1 ? " (" + o.cantidad + ")" : "")
  },
  // Sitios que reconocer: basta con llegar.
  explorar: {
    campos: ["nombre", "puntos", "radio"],
    limpiar: (o) => ({ nombre: nombre(o, "Baliza apagada"), puntos_n: numero(o.puntos, 1, 6, 3), radio: numero(o.radio, 1, 6, 2), ...donde(o, numero(o.puntos, 1, 6, 3), [30, 110]) }),
    colocar(o, ctx) { const l = sitios(o, o.puntos_n, ctx); return l && { puntos: l.map((c) => ({ ...c, hecho: false })) }; },
    tic(o, { gente }) {
      let r = null;
      for (const p of o.puntos) if (!p.hecho && gente.some((t) => lejos(t, p) <= o.radio)) { p.hecho = true; r = "avisa"; }
      return r;
    },
    tocar(o, k) { const p = o.puntos[k]; if (!p || p.hecho) return null; p.hecho = true; return "La dejas marcada."; },
    cuenta: (o) => [o.puntos.filter((p) => p.hecho).length, o.puntos.length],
    fichas: (o) => o.puntos.map((p, k) => ({ k, x: p.x, y: p.y, kind: "object", name: o.nombre, hecho: p.hecho })).filter((p) => !p.hecho),
    decir: (o) => "Llega a " + plural(o.puntos.length, "punto señalado", "puntos señalados")
  },
  // Vivir acontecimientos del mundo (lore/eventos.json) y decidir ante ellos.
  investigar: {
    campos: ["eventos", "cantidad"],
    limpiar: (o) => ({ eventos: Array.isArray(o.eventos) && o.eventos.length && o.eventos.every((e) => typeof e === "string") ? [...new Set(o.eventos)] : fail("investigar necesita una lista de eventos"), cantidad: numero(o.cantidad, 1, 6, 2) }),
    colocar: () => ({ casos: [] }),
    async tic(o, { casos }) {
      const nuevos = (await casos(o.eventos)).filter((id) => !o.casos.includes(id)).slice(0, o.cantidad - o.casos.length);
      o.casos.push(...nuevos);
      return nuevos.length ? "avisa" : null;
    },
    cuenta: (o) => [o.casos.length, o.cantidad],
    fichas: () => [],
    decir: (o) => "Investiga " + plural(o.cantidad, "anomalía", "anomalías")
  },
  // Acompañar a alguien hasta su destino. Solo anda si no va sola.
  escoltar: {
    campos: ["nombre", "ropa", "paciencia_s", "frases"],
    limpiar: (o) => ({ nombre: nombre(o), ropa: ropa(o.ropa, "#8a6a3c"), paciencia_s: numero(o.paciencia_s, 30, 1800, 180), frases: Array.isArray(o.frases) ? o.frases.map((f) => texto(f, 240)).filter(Boolean).slice(0, 8) : [], ...donde(o, 1, [35, 70]) }),
    colocar(o, ctx) {
      const l = sitios(o, 1, ctx), ruta = l && bajar(ctx.m, ctx.r, l[0].y * ctx.m.cols + l[0].x);
      return ruta && ruta.length > 3 ? { ruta: ruta.slice(1), paso: 0, sola: 0 } : null;
    },
    tic(o, { m, gente }) {
      const yo = xy(m, o.ruta[o.paso]);
      if (!gente.some((t) => lejos(t, yo) <= CERCA)) { o.sola += RITMO; return o.sola >= o.paciencia_s ? "falla" : "guarda"; }
      o.sola = 0;
      const sig = xy(m, o.ruta[o.paso + 1]);
      if (!pisable(m, sig.x, sig.y)) { o.cortado = true; return "falla"; } // un DM construyó en medio
      o.paso++;
      return o.paso === o.ruta.length - 1 ? "avisa" : "mueve";
    },
    cuenta: (o) => [o.paso === o.ruta.length - 1 ? 1 : 0, 1],
    fichas: (o, m) => [{ k: 0, ...xy(m, o.ruta[o.paso]), kind: "npc", name: o.nombre, ropa: o.ropa, hecho: false }],
    meta: (o, m) => xy(m, o.ruta.at(-1)),
    falta: (o) => o.ruta.length - 1 - o.paso,
    decir: (o) => "Acompaña a " + o.nombre + " hasta su destino"
  },
  // Alguien que no ha vuelto: encontrarlo y hablarle.
  localizar: {
    campos: ["nombre", "ropa", "frase", "texto"],
    limpiar: (o) => ({ nombre: nombre(o), ropa: ropa(o.ropa, "#5b7a58"), frase: texto(o.frase, 400) || "«¿Me buscaban?»", texto: texto(o.texto, 240), ...donde(o, 1, [40, 110]) }),
    colocar(o, ctx) { const l = sitios(o, 1, ctx); return l && { ...l[0], hecho: false }; },
    opcion: "Te esperan en el campamento.",
    tocar: (o, k, now) => cumplir(o, now, OBJETIVOS.localizar.despedida(o)),
    despedida: (o) => o.texto || "Recoge sus cosas y te da las gracias. Conoce el camino de vuelta.",
    cuenta: (o) => [o.hecho ? 1 : 0, 1],
    fichas: (o, m, now) => persona(o, now),
    decir: (o) => "Encuentra a " + o.nombre
  },
  // Mirar criaturas un rato sin espantarlas.
  observar: {
    campos: ["criatura", "animos", "segundos", "cerca"],
    limpiar: (o) => ({ criatura: texto(o.criatura, 60) || "Viruta", animos: o.animos === undefined ? [] : Array.isArray(o.animos) && o.animos.every((a) => ["curiosa", "descansa", "juega", "sigue"].includes(a)) ? o.animos : fail("animos: curiosa, descansa, juega o sigue"), segundos: numero(o.segundos, 5, 600, 40), cerca: numero(o.cerca, 2, 12, 8) }),
    colocar: () => ({ visto: 0 }),
    tic(o, { gente, criaturas, visible }) {
      const vale = criaturas(o.criatura).some((c) => c.animo !== "huye" && (!o.animos.length || o.animos.includes(c.animo)) && gente.some((t) => lejos(t, c) <= o.cerca && visible(t, c)));
      if (!vale || o.visto >= o.segundos) return null;
      const antes = o.visto;
      o.visto = Math.min(o.segundos, Math.round((o.visto + RITMO) * 10) / 10);
      return o.visto >= o.segundos ? "avisa" : Math.floor(o.visto / 10) !== Math.floor(antes / 10) ? "mueve" : "guarda";
    },
    cuenta: (o) => [Math.floor(o.visto), o.segundos],
    fichas: () => [],
    decir: (o) => "Observa " + (o.criatura === "Viruta" ? "Virutas" : "a " + o.criatura) + (o.animos.length ? " mientras " + o.animos.map((a) => ({ curiosa: "curiosean", descansa: "descansan", juega: "juegan", sigue: "siguen a alguien" })[a]).join(" o ") : "") + " sin espantarlas, " + o.segundos + " s"
  },
  // Llevar algo a alguien. Sin «objeto», el paquete lo da el tablón. Con «objeto», sale de la mochila de quien entrega.
  entregar: {
    campos: ["nombre", "paquete", "ropa", "frase", "texto", "objeto", "cantidad"],
    limpiar: (o) => ({
      nombre: nombre(o), paquete: texto(o.paquete, 60) || "Paquete de suministros", ropa: ropa(o.ropa, "#4f6f8f"), frase: texto(o.frase, 400) || "«¿Traes lo que pedimos?»", texto: texto(o.texto, 240),
      objeto: o.objeto === undefined ? undefined : ["string", "number"].includes(typeof o.objeto) ? o.objeto : fail("objeto inválido"), cantidad: numero(o.cantidad, 1, 20, 1), ...donde(o, 1, [35, 100])
    }),
    colocar(o, ctx) { const l = sitios(o, 1, ctx); return l && { ...l[0], hecho: false }; },
    opcion: "Aquí lo tienes.",
    tocar: (o, k, now) => cumplir(o, now, OBJETIVOS.entregar.despedida(o)),
    despedida: (o) => o.texto || "Comprueba el contenido y asiente.",
    cuenta: (o) => [o.hecho ? 1 : 0, 1],
    fichas: (o, m, now) => persona(o, now),
    decir: (o) => "Lleva " + (o.objeto === undefined ? o.paquete : o.paquete + (o.cantidad > 1 ? " ×" + o.cantidad : "")) + " a " + o.nombre
  }
};
export const listo = (o) => { const [a, b] = OBJETIVOS[o.tipo].cuenta(o); return a >= b; };
export const completo = (e) => e.objetivos.every(listo);
export const empezado = (e) => e.objetivos.some((o) => OBJETIVOS[o.tipo].cuenta(o)[0] > 0 || o.paso > 0 || o.visto > 0);
// Lo que falta por alcanzar en el mapa, para decir hacia dónde queda.
export const pendientes = (o, m) => (OBJETIVOS[o.tipo].meta ? [OBJETIVOS[o.tipo].meta(o, m)] : listo(o) ? [] : OBJETIVOS[o.tipo].fichas(o, m));
// El mapa mide lo mismo que cuando se escribió el encargo. Al ampliarlo se corren todas las casillas.
export const mismoMapa = (e, m) => e.cols === m.cols && e.rows === m.rows;
// Sigue siendo posible: nadie tapó con una pared el sitio donde pasa.
export const cabe = (o, m) => (o.puntos || (o.ruta ? o.ruta.map((i) => xy(m, i)) : o.x !== undefined ? [o] : [])).every((p) => p.x < m.cols && p.y < m.rows && walkable(m, p.x, p.y) && !propAt(m, p.x, p.y).hole);

export const idFicha = (id, n, k) => "exp-" + id + "-" + n + "-" + k;
export function fichaDe(token) {
  const r = /^exp-(\d{1,12})-(\d)-(\d)$/.exec(typeof token === "string" ? token : "");
  return r && { id: Number(r[1]), n: Number(r[2]), k: Number(r[3]) };
}
