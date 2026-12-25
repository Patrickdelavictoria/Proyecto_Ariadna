// Motor de combate: turnos, ataques, estados, zonas, invocaciones y habilidades raciales.
// No toca la base de datos: recibe la pelea (f), el lore y, si es en el mapa, el campo (src/battlefield.js)
// El vocabulario de habilidades, pasivas y estados está explicado en docs/EFECTOS.md.
//
// El motor está partido en src/motor/ para leer solo la pieza que toca. Índice:
//   comun.js          constantes y ayudas sin pelea (norm, fail, defensas, enlaces)
//   base.js           tiradas (ev, int), buscar luchadores, log, fx, estados por nombre, distancias
//   modificadores.js  pasivas, estados, auras y zonas que afectan a un luchador; D() y factor()
//   habilidades.js    costes y opciones, qué puede usar, alcance, objetivos y acercarse (act, reachPlan)
//   vida.js           PV, energía, curar, dañar, caer y levantarse, poner estados (giveSt)
//   efectos.js        lo que hace cada efecto de una habilidad (perform), raíces, copias, Buki
//   invocar.js        invocaciones propias (forge, summons)
//   zonas.js          zonas del tablero (openZone, zoneTurn)
//   turnos.js         inicio y fin de turno, iniciativa, ronda, fin de pelea, botín, tregua
//   decisiones.js     lo que hace la máquina (aiPlan) y cuándo esquivar (aiDodge)
//   usar.js           usar una habilidad (use) y repartir sus golpes (strike); lo que aprenden los demás
//   recibir.js        recibir o esquivar el golpe pendiente (react, settle), contraataques, huir
//
// Cada pieza recibe M, lo que comparte esta pelea (S, f, lore, field, formulas, rules, rolls, azar, ticking),
// y le añade sus funciones. Lo que usa de otras piezas lo pide al principio con enlaces(M):
// esa lista dice de qué otras partes depende. Para buscar dónde vive una función: grep "Object.assign(M" src/motor.
import { base } from "./motor/base.js";
import { modificadores } from "./motor/modificadores.js";
import { habilidades } from "./motor/habilidades.js";
import { vida } from "./motor/vida.js";
import { efectos } from "./motor/efectos.js";
import { invocar } from "./motor/invocar.js";
import { zonas } from "./motor/zonas.js";
import { turnos } from "./motor/turnos.js";
import { decisiones } from "./motor/decisiones.js";
import { usar } from "./motor/usar.js";
import { recibir } from "./motor/recibir.js";
import { comprobarEnlaces } from "./motor/comun.js";

export { MAX_FIGHTERS, FightError, fail, norm, isBasic, claveDe, duradero } from "./motor/comun.js";

const PIEZAS = [base, modificadores, habilidades, vida, efectos, invocar, zonas, turnos, decisiones, usar, recibir];

// opciones.azar: fuente de dados de esta pelea, azar(n) → entero en [0, n) (ver src/formula.js).
// Sin ella las fórmulas tiran con crypto.randomInt, como siempre.
export function engine(f, lore, field = null, { azar } = {}) {
  const S = f.state;
  S.zones ||= []; S.tarde ||= []; S.ambiente ||= [];
  // rolls: tiradas del golpe en curso (se vacía en cada acción). ticking: se están aplicando estados de turno.
  const M = { f, lore, field, S, formulas: lore.formulas, rules: lore.rules, rolls: [], azar, ticking: false };
  for (const pieza of PIEZAS) pieza(M);
  comprobarEnlaces(M);
  const { byId, alive, current, log, use, react, flee, advance, newRound, settle, aiPlan, aiDodge, canDodge, counter, spawn, checkEnd, truce, canPay, blocked, opciones, targetsFor, postsFor, walk, reachPlan, closer, agresor, act, D, cost, shape, gone, budget, preview, blockedTurn, summons } = M;
  return { S, field, byId, alive, current, log, use, react, flee, advance, newRound, settle, aiPlan, aiDodge, canDodge, counter, spawn, checkEnd, truce, canPay, blocked, opciones, targetsFor, postsFor, walk, reachPlan, closer, agresor, act, D, cost, shape, gone, budget, preview, blockedTurn, summons };
}
