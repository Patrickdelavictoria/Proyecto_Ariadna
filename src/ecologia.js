// Ecología de las Virutas: qué le apetece ahora a cada bandada y qué recuerda de cada jugador. Aquí se decide y
// src/virutas.js las mueve. Una bandada está siempre en un estado con final, y cada estado es solo un punto al que ir
// o del que alejarse: nadie calcula rutas. Solo se piensa en las que tienen a alguien cerca; las demás van por turnos.
//
//   deambular  sin rumbo, como siempre      curiosear  va a un sonido o a alguien y se queda mirando; a un objeto, le da vueltas
//   descansar  se juntan y se quedan        jugar      corretean en corro
//   huir       todas a la vez, de un susto  apartarse  se alejan despacio de quien las sigue
//   seguir     un rato con quien confían    volver     regresan a su zona
//   migrar     las lleva un acontecimiento (src/mundo/efectos.js)
import { hoy } from "./rules.js";
import { tratables } from "./mundo/efectos.js";
import { lejos } from "./mundo/lugar.js";

// Segundos que dura cada estado.
const DURA = { deambular: [20, 60], curiosear: [12, 25], descansar: [15, 40], jugar: [10, 18], huir: [10, 16], apartarse: [8, 12], seguir: [30, 60], volver: [45, 90], migrar: [5, 5] };
const CORRO = [60, 180];           // lo que pasan dando vueltas a un objeto (Diana: «horas, días o semanas»; una caja de cartón las retiene del todo)
// Cómo se le cuenta a un cliente. Deambular, volver y apartarse no se dicen: se ve por dónde van.
const ANIMO = { curiosear: "curiosa", descansar: "descansa", jugar: "juega", huir: "huye", seguir: "sigue", migrar: "migra" };
// Valores provisionales, por revisar con Diana (docs/PENDIENTES.md).
export const TERRITORIO = 22;      // casillas que se alejan de su zona antes de volver
export const ACTIVAS = 30;         // más lejos que esto de cualquier jugador, una bandada anda uno de cada cinco pasos
const TURNOS = 5, OLFATO = 10, OIDO = 16, TRATO = 6, CUERPO_A_CUERPO = 1;
const CALMA = 14;                  // pasos tranquilos a su lado (unos 20 s) para ganarse algo de confianza
const GANA = 2, POR_DIA = 40, OLVIDO = 5, ACOSO = -8, HERIDA = -60;
const PEGADO = 3, LIBRES = 7;      // casillas a las que alguien que va hacia ellas las está siguiendo, y a las que ya se sienten a salvo
const AVISO = 3, INSISTE = 10;     // pasos seguidos detrás de ellas para que se aparten, y para que vuelvan a tenérselo en cuenta
export const TOLERA = 15, CONFIA = 40, RENCOR = -20;
const ESPERA_SEGUIR = 240e3;       // tras acompañar a alguien, lo que tardan en volver a hacerlo
const DIA = 864e5;
export const nivelDe = (v) => (v < 0 ? "desconfía" : v < TOLERA ? "ignora" : v < CONFIA ? "tolera" : "confía");

// Lo que no se cuida se olvida, para bien y para mal.
const olvidar = (v, visto, now) => Math.sign(v) * Math.max(0, Math.abs(v) - OLVIDO * Math.max(0, Math.floor((now - visto) / DIA)));
const entre = (rnd, [a, b]) => (a + rnd() * (b - a)) * 1000;
const clave = (id, seat) => id + ":" + seat;
const centroDe = (l) => ({ x: Math.round(l.reduce((n, t) => n + t.x, 0) / l.length), y: Math.round(l.reduce((n, t) => n + t.y, 0) / l.length) });

// Lo que se sabe en un paso. Sin argumentos vale para un mapa suelto: bandadas nuevas, sin recuerdos ni señales.
export const ecoNueva = (now = Date.now()) => ({
  now, turno: null, presentes: null, bandadas: new Map(), confianza: new Map(), curiosas: [], sustos: [], siguen: new Map(), centros: new Map(),
  previas: new Map(), sentidos: new Map(), pausas: new Map(), perdidas: new Map(), esperas: new Map(), calma: new Map(), acoso: new Map(), huellas: new Map()
});

// ---------- memoria ----------
export const confianza = (eco, id, seat) => eco.confianza.get(clave(id, seat))?.v ?? 0;
// Lo mismo, leído de la mesa y con lo que se haya olvidado hasta ahora.
export async function confianzaCon(sql, place, bandada, seat, now = Date.now()) {
  const r = await sql("SELECT confianza v,visto FROM mundo_confianza WHERE place=? AND bandada=? AND jugador=?", place, bandada ?? "", seat).first();
  return r ? olvidar(r.v, r.visto, now) : 0;
}
function recordar(eco, id, seat, n, motivo) {
  const k = clave(id, seat), dia = hoy(eco.now), r = eco.confianza.get(k) || { bandada: id, jugador: seat, v: 0, ganado: 0, dia };
  if (r.dia !== dia) Object.assign(r, { dia, ganado: 0 });
  // Lo bueno se gana poco a poco y con tope al día. Lo malo se recuerda entero.
  const suma = n > 0 ? Math.min(n, POR_DIA - r.ganado) : n;
  if (!suma) return;
  Object.assign(r, { v: Math.max(-100, Math.min(100, r.v + suma)), ganado: r.ganado + Math.max(0, suma), motivo, visto: eco.now, sucia: true });
  eco.confianza.set(k, r);
}
// Cada jugador con las bandadas que tiene al lado: acompañarlas sin agobiar suma; ir detrás de ellas las aparta y resta.
export function convivir(eco, grupos, jugadores, capacidades, visible) {
  eco.siguen = new Map();
  for (const p of jugadores) {
    const antes = eco.huellas.get(p.seat), quieto = !antes || !lejos(antes, p);
    eco.huellas.set(p.seat, { x: p.x, y: p.y });
    for (const [id, grupo] of grupos) {
      if (lejos(grupo[0], p) > TRATO + 12) continue;
      const t = grupo.reduce((a, b) => (lejos(b, p) < lejos(a, p) ? b : a)), d = lejos(t, p), k = clave(id, p.seat), b = eco.bandadas.get(id);
      if (d > TRATO || !visible(t.x, t.y, p.x, p.y)) { eco.acoso.delete(k); continue; }
      // Quien tiene raíz Bestia, y a quien están siguiendo, las lleva pegadas: eso no es perseguirlas.
      const suyas = capacidades.get(p.seat) > 0 || b?.e === "seguir" && b.foco?.seat === p.seat || confianza(eco, id, p.seat) >= CONFIA;
      // Las sigue quien se mueve pegado a ellas o va hacia ellas de cerca. Pasar de largo no cuenta.
      const detras = !quieto && !suyas && b?.e !== "huir" && (d <= CUERPO_A_CUERPO || d <= PEGADO && d < lejos(t, antes));
      const huyen = b?.e === "apartarse" && b.foco?.seat === p.seat, acoso = Math.max(0, (eco.acoso.get(k) || 0) + (detras ? 1 : -1));
      eco.acoso.set(k, acoso);
      if (detras && huyen) eco.siguen.set(id, p);
      if (acoso >= (huyen ? INSISTE : AVISO)) {
        eco.acoso.delete(k);
        eco.calma.delete(k);
        recordar(eco, id, p.seat, ACOSO, "las persiguió");
        eco.siguen.set(id, p);
      } else if (!huyen && b?.e !== "huir") {
        const calma = (eco.calma.get(k) || 0) + (quieto ? 1 : .5);
        eco.calma.set(k, calma >= CALMA ? 0 : calma);
        if (calma >= CALMA) recordar(eco, id, p.seat, GANA, "les hizo compañía");
      }
    }
  }
}

// ---------- estados ----------
// Lo que miran es una cosa, y no un sonido ni una persona.
export const esObjeto = (foco) => !!foco?.id && !foco.oido;
function cambiar(b, e, eco, rnd, foco = null) {
  if (b.e === "seguir") b.siguio = eco.now;
  Object.assign(b, { e, foco, desde: eco.now, hasta: eco.now + entre(rnd, esObjeto(foco) ? CORRO : DURA[e]), sucia: true });
  return b;
}
const anotar = (lista, x, n) => [...lista.filter((y) => y !== x), x].slice(-n);
export const animoDe = (b) => ANIMO[b?.e];

// ¿Le toca moverse a esta bandada en este paso? Con alguien cerca, siempre. Si no, por turnos.
export const despierta = (eco, n, grupo, jugadores) => eco.turno === null || (eco.turno + n) % TURNOS === 0 || jugadores.some((p) => lejos(p, grupo[0]) <= ACTIVAS);

// Decide el estado de una bandada en este paso. «sueltas»: las que no están ya atraídas por una caja o por Bestia.
export function pensar(m, eco, id, grupo, { sueltas, migra, presenta, jugadores, visible, rnd }) {
  const centro = centroDe(grupo);
  let b = eco.bandadas.get(id);
  if (!b) eco.bandadas.set(id, b = { e: "deambular", foco: null, desde: eco.now, hasta: eco.now + 40e3, casa: centro, vistos: [], oidos: [], gente: [], siguio: 0, sucia: true });
  const gente = grupo.map((t) => t.id).sort();
  if (gente.join() !== b.gente.join()) Object.assign(b, { gente, sucia: true });
  eco.centros.set(id, centro);
  if (migra) return b.e === "migrar" ? b : Object.assign(cambiar(b, "migrar", eco, rnd), { casa: null });
  // Donde acaba una migración empieza su zona nueva.
  if (!b.casa) Object.assign(b, { casa: centro, sucia: true });
  if (b.e === "migrar" || presenta && b.e !== "deambular") cambiar(b, "deambular", eco, rnd);
  if (presenta) return b;

  // Un susto se contagia: si una lo nota, huyen todas. Al mismo ruido se acostumbran.
  const susto = b.e !== "huir" && eco.sustos.find((s) => (!s.bandada || s.bandada === id) && !b.oidos.includes(s.id) && grupo.some((t) => lejos(t, s) <= s.r));
  if (susto) {
    b.oidos = anotar(b.oidos, susto.id, 8);
    return cambiar(b, "huir", eco, rnd, { x: susto.x, y: susto.y });
  }
  // Si alguien las sigue se apartan despacio, sin asustarse, hasta que dejan de sentirse perseguidas (Diana).
  const detras = b.e !== "huir" && eco.siguen.get(id);
  if (detras) return cambiar(b, "apartarse", eco, rnd, { x: detras.x, y: detras.y, seat: detras.seat });
  if (b.e === "apartarse") {
    const quien = jugadores.find((p) => p.seat === b.foco.seat);
    if (!quien || lejos(quien, centro) > LIBRES || eco.now >= b.hasta) return cambiar(b, "deambular", eco, rnd);
    Object.assign(b.foco, { x: quien.x, y: quien.y });
    return b;
  }
  const seguido = b.foco?.seat && jugadores.find((p) => p.seat === b.foco.seat);
  if (b.foco?.seat) {
    // Se cansan si se va lejos, si las saca de su zona o si dejó de caerles bien.
    if (!seguido || lejos(seguido, centro) > 14 || lejos(centro, b.casa) > TERRITORIO * 2 || confianza(eco, id, b.foco.seat) < 0) return cambiar(b, "deambular", eco, rnd);
    Object.assign(b.foco, { x: seguido.x, y: seguido.y });
  }
  // Le daban vueltas a algo que ya no está.
  if (b.e === "curiosear" && esObjeto(b.foco) && !cosas(m).some((o) => o.id === b.foco.id)) return cambiar(b, "deambular", eco, rnd);
  if (b.e === "volver" && lejos(centro, b.casa) <= 5) return cambiar(b, "deambular", eco, rnd);
  // Dos bandadas que se cruzan no se pelean: cede la que está más lejos de lo suyo.
  if (b.e === "deambular") for (const [otra, c] of eco.centros) {
    const o = otra !== id && lejos(c, centro) <= 4 && eco.bandadas.get(otra);
    if (o?.casa && lejos(o.casa, b.casa) > 12 && lejos(centro, b.casa) > lejos(c, o.casa)) return cambiar(b, "volver", eco, rnd);
  }
  if (eco.now < b.hasta) return b;
  // Todas pegadas a una caja o a alguien con Bestia: eso ya las entretiene.
  if (!sueltas) return b.e === "deambular" ? b : cambiar(b, "deambular", eco, rnd);

  // Se acabó lo que hacía. Si no logró volver, se queda a vivir donde está.
  if (b.e === "volver") b.casa = centro;
  if (b.e === "curiosear" && b.foco?.id) b.vistos = anotar(b.vistos, b.foco.id, 4);
  if (lejos(centro, b.casa) > TERRITORIO) return cambiar(b, "volver", eco, rnd);
  if (b.e === "huir") return cambiar(b, "descansar", eco, rnd);
  const opciones = [[5, "deambular"]];
  if (b.e !== "descansar") opciones.push([2, "descansar"]);
  if (b.e !== "jugar" && sueltas >= 3) opciones.push([1.5, "jugar", centro]);
  const guia = grupo[0], mira = (q, r) => lejos(guia, q) <= r && visible(guia.x, guia.y, q.x, q.y);
  // Un sonido se oye aunque haya paredes por medio.
  const sonido = eco.curiosas.find((s) => !b.oidos.includes(s.id) && lejos(guia, s) <= s.r);
  if (sonido) opciones.push([8, "curiosear", { x: sonido.x, y: sonido.y, id: sonido.id, oido: true }]);
  const objeto = cosas(m).filter((o) => !b.vistos.includes(o.id) && mira(o, OLFATO)).sort((p, q) => lejos(guia, p) - lejos(guia, q))[0];
  if (objeto) opciones.push([3, "curiosear", { x: objeto.x, y: objeto.y, id: objeto.id }]);
  const alguien = jugadores.filter((p) => confianza(eco, id, p.seat) >= 0 && mira(p, OLFATO)).sort((p, q) => confianza(eco, id, q.seat) - confianza(eco, id, p.seat))[0];
  if (alguien) {
    const v = confianza(eco, id, alguien.seat), foco = { x: alguien.x, y: alguien.y, seat: alguien.seat };
    // A un desconocido casi siempre lo ignoran.
    opciones.push([v >= TOLERA ? 4 : .6, "curiosear", foco]);
    if (b.e !== "seguir" && v >= CONFIA && eco.now - b.siguio > ESPERA_SEGUIR) opciones.push([8, "seguir", foco]);
  }
  let r = rnd() * opciones.reduce((n, [p]) => n + p, 0);
  const [, e, foco] = opciones.find(([p]) => (r -= p) < 0) || opciones[0];
  if (foco?.oido) b.oidos = anotar(b.oidos, foco.id, 8);
  return cambiar(b, e, eco, rnd, foco);
}
// Objetos que les llaman la atención. Las cajas de cartón tienen su propia regla (src/virutas.js).
const cosas = (m) => [
  ...m.tokens.filter((t) => t.kind === "object" && !t.hidden && t.container !== "caja-carton"),
  ...compartidos(m).filter((s) => s.efectos.some((d) => d.tipo === "ficha")).flatMap((s) => tratables(s, m))
];
// Lo que solo existe para un jugador no lo notan: si ellas no se inmutan, el ruido estaba en su cabeza.
const compartidos = (m) => (m.sucesos || []).filter((s) => s.estado === "activo" && s.pausa === null && s.alcance !== "personal" && s.cols === m.cols && s.rows === m.rows);

// ---------- guardado ----------
// Recuerdos de una mesa. Lo que importa va a SQLite solo cuando cambia; lo que se cuenta paso a paso (cuánto rato
// lleva alguien al lado) vive en memoria y se pierde sin daño al reiniciar.
export function ecologia() {
  const memoria = new Map(), cupos = new Map();
  let turno = 0;
  return {
    paso() { turno++; },
    cupos,
    async abrir(sql, m, { now, presentes }) {
      let v = memoria.get(m.place);
      if (!v) memoria.set(m.place, v = { ...ecoNueva(now), ultimo: -9 });
      const eco = Object.assign(v, { now, turno, presentes, bandadas: new Map(), confianza: new Map(), centros: new Map(), curiosas: [], sustos: [], siguen: new Map() });
      for (const r of (await sql("SELECT bandada,datos FROM mundo_bandadas WHERE place=?", m.place).all()).results) eco.bandadas.set(r.bandada, JSON.parse(r.datos));
      for (const r of (await sql("SELECT bandada,jugador,confianza v,ganado,dia,motivo,visto FROM mundo_confianza WHERE place=?", m.place).all()).results) {
        eco.confianza.set(clave(r.bandada, r.jugador), { ...r, v: olvidar(r.v, r.visto, now) });
      }
      for (const s of compartidos(m)) for (const [i, d] of s.efectos.entries()) if (d.tipo === "sonido" && d.virutas) {
        const de = { id: "s" + s.id + "." + i, x: d.x, y: d.y, r: OIDO };
        (d.virutas === "susto" ? eco.sustos : eco.curiosas).push(de);
      }
      // Si el nivel estuvo parado, pudo ser por una pelea: solo entonces se mira.
      if (eco.ultimo !== turno - 1) await peleas(sql, m, eco);
      eco.ultimo = turno;
      return eco;
    },
    // Escrituras de este paso: solo lo que cambió y lo que ya no existe.
    guardar(sql, m, eco) {
      const out = [];
      for (const [id, b] of eco.bandadas) {
        if (!eco.centros.has(id) && !m.tokens.some((t) => t.bandada === id)) { out.push(sql("DELETE FROM mundo_bandadas WHERE place=? AND bandada=?", m.place, id), sql("DELETE FROM mundo_confianza WHERE place=? AND bandada=?", m.place, id)); continue; }
        if (!b.sucia) continue;
        delete b.sucia;
        out.push(sql("INSERT INTO mundo_bandadas(place,bandada,datos) VALUES(?,?,?) ON CONFLICT(place,bandada) DO UPDATE SET datos=excluded.datos", m.place, id, JSON.stringify(b)));
      }
      for (const r of eco.confianza.values()) if (r.sucia) out.push(sql("INSERT INTO mundo_confianza(place,bandada,jugador,confianza,ganado,dia,motivo,visto) VALUES(?,?,?,?,?,?,?,?) ON CONFLICT(place,bandada,jugador) DO UPDATE SET confianza=excluded.confianza,ganado=excluded.ganado,dia=excluded.dia,motivo=excluded.motivo,visto=excluded.visto", m.place, r.bandada, r.jugador, r.v, r.ganado, r.dia, r.motivo, r.visto));
      return out;
    }
  };
}
// Para el DM: cada bandada del nivel, qué hace y qué piensa de los jugadores que le tocan.
export async function bandadasDe(sql, place, group, now = Date.now()) {
  const v = (await sql("SELECT bandada,jugador,confianza v,motivo,visto FROM mundo_confianza WHERE place=?", place).all()).results.filter((r) => group.includes(r.jugador));
  return (await sql("SELECT bandada,datos FROM mundo_bandadas WHERE place=? ORDER BY bandada", place).all()).results.map(({ bandada, datos }) => {
    const b = JSON.parse(datos);
    return { id: bandada, estado: b.e, desde: b.desde, casa: b.casa, cuantas: b.gente.length, jugadores: v.filter((r) => r.bandada === bandada).map((r) => { const n = olvidar(r.v, r.visto, now); return { jugador: r.jugador, confianza: n, trato: nivelDe(n), motivo: r.motivo }; }) };
  });
}
// Peleas que acaban de terminar aquí: asustan a las que están cerca, y las que perdieron a alguien no lo olvidan.
async function peleas(sql, m, eco) {
  const rows = (await sql("SELECT id,state FROM fights WHERE place=? AND status NOT IN ('combat','loot') AND updated>?", m.place, eco.now - 600e3).all()).results;
  for (const r of rows) {
    const S = JSON.parse(r.state);
    if (!S.reparto) continue; // la canceló el DM: es como si no hubiera pasado
    const gente = S.fighters.filter((x) => x.seat && !x.bot), id = "p" + r.id;
    // Si nadie las tocó no hay nada que recordar.
    const golpeadas = new Set(S.fighters.filter((x) => x.token && !x.seat && (x.e.contra || x.e.dead)).map((x) => [x.token, x.side]).flatMap(([token, side]) => [...eco.bandadas].filter(([, b]) => b.gente.includes(token)).map(([k]) => k + "|" + side)));
    for (const par of golpeadas) {
      const [k, side] = par.split("|"), b = eco.bandadas.get(k);
      if ((b.peleas || []).includes(id)) continue;
      Object.assign(b, { peleas: anotar(b.peleas || [], id, 4), sucia: true });
      for (const x of gente) if (x.side !== side) recordar(eco, k, x.seat, HERIDA, "peleó con ellas");
    }
    const t = m.tokens.find((k) => k.kind === "player" && gente.some((x) => x.seat === k.seat));
    if (t) eco.sustos.push({ id, x: t.x, y: t.y, r: OIDO });
  }
}
