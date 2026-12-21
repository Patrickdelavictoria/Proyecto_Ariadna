// Invocaciones propias: crear, colocar y retirar invocaciones;
// un 20 natural las hace salir el doble de fuertes.
// Pieza del motor de combate: engine() en src/motor.js las arma en orden; el índice está allí.
import { COMUN } from "../razas/base.js";
import { BASIC, STATS, basico, derive, uid } from "../rules.js";
import { MAX_FIGHTERS, elems, enlaces, norm } from "./comun.js";

export function invocar(M) {
  const { S, formulas, field } = M;
  // De otras piezas:
  const { D, D0, alive, ev0, fx, traits } = enlaces(M);
  // ---------- invocaciones propias ----------
  const mineOf = (x, name) => S.fighters.filter((y) => y.dueno === x.fid && norm(y.e.tipoInv) === norm(name));
  function room(x, a) {
    const c = a.crea, l = mineOf(x, c.nombre), max = c.max ? Math.floor(ev0(c.max, { A: D0(x.e) })) : Infinity;
    return Math.min(MAX_FIGHTERS - S.fighters.length, max - (c.cuentan === "todos" ? l.length : l.filter(alive).length));
  }
  function forge(x, a, mini = false) {
    const c = a.crea, A = D(x.e), el = elems(a.elem);
    let half = mini ? 0.5 : 1;
    if (traits(x.e, "raiz").some((l) => l.some((k) => el.includes(k)))) half *= 2; // su raíz espiritual coincide: el doble de fuertes
    const own = (v) => JSON.parse(JSON.stringify(v ?? null).replace(/DUENO\.([A-Z]+)/g, (_, k) => String(Math.floor(A[k] || 0))));
    const build = traits(x.e, "construye").filter((b) => !b.elem || el.includes(b.elem)), k = build.reduce((t, b) => t * (b.pv || 1), 1) * half, regen = build.reduce((t, b) => t + (b.regen || 0), 0);
    const pas = { nombre: c.nombre, mods: {}, mult: {}, efectos: [...(own(c.efectos) || []), ...(regen ? [{ cuando: "inicio_turno", a: "yo", hacer: [{ curar: "A.PV*" + regen / 100 }] }] : [])] };
    if (c.suma) pas.suma = own(c.suma);
    if (c.penetra) pas.penetra = c.penetra;
    if (c.fija || !c.ataques && !c.pct) pas.inmovil = true;
    if (half !== 1) pas.dano = { pct: (half - 1) * 100 };
    const e = {
      name: (mini ? "Mini " + c.nombre.toLowerCase() : c.nombre) + " de " + x.e.name, img: "", nivel: x.e.nivel, stats: Object.fromEntries(STATS.map((s) => [s, Math.floor(A[s] * (c.pct || 0) / 100 * half)])), bonos: [], st: [],
      abilities: [...(c.ataques || []).map((h) => ({ ...COMUN, id: "inv-" + norm(h.name), lado: "enemigo", ...h })), ...(c.pct && !c.ataques ? [{ ...BASIC, base: basico(x.e.nivel) }] : [])],
      pasivas: [pas], res: "", deb: "", inm: "", dadosEsq: 1, mult: 1, dead: false, auto: true, tipoInv: c.nombre, sin_cura: !!c.sin_cura, torreta: !!c.fija, fijo: {}
    };
    e.objeto = !e.abilities.length;
    if (c.guardable || c.guardado) e.guardable = true; // monstruo gastronómico del Hobbit: se guarda en su almacén al cerrar la pelea
    const g = c.guardado;
    if (g) Object.assign(e, { name: g.nombre, guardado: g.id, stats: { ...g.stats } });
    const t = c.estructura; // la construida por un Rakun: su vida y su resistencia se suman a lo que le da la habilidad
    if (t) Object.assign(e, { name: t.nombre + " de " + x.e.name, estructura: t.id, bonos: t.defensa ? ["DEFF", "DEFM"].map((stat) => ({ stat, val: t.defensa })) : [] });
    if (g) e.fijo.PV = g.max;
    else if (t) e.fijo.PV = Math.floor(derive(e, formulas).PV) + t.max;
    else if (c.pv) e.fijo.PV = Math.max(1, Math.floor(ev0(c.pv, { A }) * k));
    else if (k !== 1) e.fijo.PV = Math.max(1, Math.floor(derive(e, formulas).PV * k / half));
    if (c.pm) e.fijo.PM = A.PM;
    if (c.fijo) Object.assign(e.fijo, c.fijo);
    if (c.dura) e.hasta = S.round + c.dura;
    const d = derive(e, formulas);
    e.cur = { pv: t?.viva ? Math.max(1, Math.min(d.PV, t.vida)) : g ? Math.max(1, Math.min(d.PV, g.vida)) : d.PV, pma: d.PMA, pe: d.PE, pa: 0, pm: 0 };
    return { fid: uid(), side: x.side, dueno: x.fid, summon: true, e };
  }
  // Un 20 natural al invocar: sale el doble de fuerte (PV, defensas y daño).
  function doubled(y) {
    const e = y.e, pas = { nombre: "Invocación crítica", mods: {}, mult: { DEFF: 2, DEFM: 2 }, efectos: [], dano: { pct: 100 } };
    if (e.fijo?.PV) e.fijo.PV *= 2; else pas.mult.PV = 2;
    e.pasivas = [...(e.pasivas || []), pas];
    e.cur.pv *= 2;
    e.doble = true;
    return y;
  }
  const summons = (a) => !!a.crea || a.tipo === "invocacion";
  function join(x, news, at) { // «at»: casilla elegida para la primera; las demás caen alrededor
    S.fighters.push(...news);
    for (const n of news) { n.summon = true; field?.enter(n, [field.tokenOf(x)], { summon: true, at: n === news[0] ? at : null }); fx("summon", { to: n.fid, from: x.fid }); }
    S.order.push(...news.map((n) => n.fid));
  }

  Object.assign(M, { mineOf, room, forge, doubled, summons, join });
}
