// Lo básico que usan todas las piezas: tiradas y fórmulas (ev, int), buscar luchadores,
// registro de la pelea (log), efectos visuales (fx), estados por nombre y distancias en el tablero.
// Pieza del motor de combate: engine() en src/motor.js las arma en orden; el índice está allí.
import { rangeOfAbility } from "../battlefield.js";
import { evaluate } from "../formula.js";
import { MAX_LOG, arr, norm } from "./comun.js";

export function base(M) {
  const { S, f, field } = M;
  const tag = () => (M.rolls.length ? "  [" + M.rolls.join(", ") + "]" : "");
  // M.azar: fuente de dados de esta pelea (engine(..., { azar })); sin ella, la del sistema.
  const ev = (expr, ctx) => evaluate(String(expr), ctx, M.rolls, M.azar);
  const ev0 = (expr, ctx) => { try { return evaluate(String(expr), ctx, undefined, M.azar); } catch { return 0; } };
  const int = (expr, ctx) => Math.floor(Number(ev(expr, ctx)));
  const byId = (fid) => S.fighters.find((x) => x.fid === fid);
  const of = (e) => S.fighters.find((x) => x.e === e);
  const alive = (x) => !!x && !x.e.dead && !x.fled;
  // Efectos visuales en orden (los anima la pantalla de pelea): attack, hit, miss, dodge, heal, fall, cast, summon, flee, rescue.
  const fx = (type, data = {}) => {
    S.fx ||= [];
    S.fx.push({ k: (S.fxSeq = (S.fxSeq || 0) + 1), type, ...data });
    if (S.fx.length > 60) S.fx.shift();
  };
  const log = (m) => {
    S.log.push({ n: ++S.seq, round: S.round, text: m });
    if (S.log.length > MAX_LOG) S.log.shift();
  };
  const current = () => (f.status === "combat" ? byId(S.order[S.turn]) : null);
  const like = (e, n) => (e.st || []).find((s) => arr(n).some((k) => norm(s.nombre).includes(norm(k))));
  const hasSt = (e, n) => (e.st || []).some((x) => norm(x.nombre) === norm(n));
  const flag = (e, k) => (e.st || []).find((x) => x[k]);
  const traits = (e, k) => (e.pasivas || []).map((p) => p[k]).filter(Boolean); // lo que suma cada pasiva con un campo propio
  const gap = (x, y) => (field && x !== y ? field.gap(x, y) : 0);
  const near = (x, y, r) => x === y || !field || r >= 999 || gap(x, y) <= r;
  const melee = (a) => ["fisico", "mixto"].includes(a.tipo) && (a.cac || rangeOfAbility(a) === 1);
  const env = (c) => { const l = arr(c.ambiente); return !l.length || l[c.juntos ? "every" : "some"]((k) => S.ambiente.includes(k)); };

  Object.assign(M, { tag, ev, ev0, int, byId, of, alive, fx, log, current, like, hasSt, flag, traits, gap, near, melee, env });
}
