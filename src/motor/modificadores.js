// Lo que modifica a un luchador: pasivas, estados, auras y zonas que le afectan,
// porcentajes de daño y defensa, resistencias, raíz espiritual y Duelo Justo.
// Pieza del motor de combate: engine() en src/motor.js las arma en orden; el índice está allí.
import { derive } from "../rules.js";
import { arr, elems, enlaces, isBasic, isWeapon, norm } from "./comun.js";

export function modificadores(M) {
  const { S, formulas, field } = M;
  // De otras piezas:
  const { alive, byId, env, ev0, like, melee, near, of, traits } = enlaces(M);
  // ---------- lo que modifica a un luchador ----------
  // ¿El filtro «c» (solo, elem, con) abarca el ataque «a»?
  function fits(c, a) {
    if (!a) return !(c.solo || c.elem || c.con || c.sin_elem);
    if (c.elem && !elems(a.elem).some((k) => c.elem.includes(k))) return false;
    if (c.sin_elem && elems(a.elem).length) return false;
    if (c.con && !new RegExp(c.con, "i").test(norm(a.name))) return false;
    switch (c.solo) {
      case "fisico": return ["fisico", "mixto"].includes(a.tipo);
      case "magico": return ["magico", "mixto"].includes(a.tipo);
      case "mixto": return a.tipo === "mixto";
      case "arma": return isWeapon(a) || !!a.portada;
      case "mano": return melee(a) && !isWeapon(a) && !a.portada;
      case "habilidad": return !isWeapon(a) && !isBasic(a);
    }
    return true;
  }
  const D0 = (e) => derive({ ...e, activos: null }, formulas); // sin auras, zonas ni cuentas: así las condiciones no se llaman en círculo
  const vars = (x, N = 0) => {
    const d = D0(x.e);
    return { ...d, VIDA: (x.e.cur ? x.e.cur.pv * 100 : 100) / (x.e.cur ? Math.max(1, d.PV) : 1), ENERG: x.e.cur ? x.e.cur.pe * 100 / Math.max(1, d.PE) : 100, RONDA: S.round, TORM: x.e.torm || 0, N };
  };
  function holds(m, x, own) {
    if (m.ambiente && !env(m)) return false;
    if (typeof m.si === "string" && !ev0(m.si, vars(own))) return false;
    if (m.si_tengo && !like(own.e, m.si_tengo)) return false;
    if (m.si_no && like(own.e, m.si_no)) return false;
    return !m.vence || !!ev0(m.vence, { A: D0(own.e), B: D0(x.e) });
  }
  function count(x, c) {
    const is = (y, l) => l.some((k) => norm(y.e.raza).includes(k) || norm(y.e.name).includes(k));
    let n = 0;
    for (const y of S.fighters) {
      if (y === x || !alive(y) || (y.side === x.side) !== (c.lado === "aliado") || !near(x, y, c.radio)) continue;
      if (c.nombre && !norm(y.e.name).includes(c.nombre) || c.solo && !is(y, c.solo)) continue;
      n += c.doble && is(y, c.doble) ? 2 : 1;
    }
    return c.max == null ? n : Math.min(n, Math.floor(ev0(c.max, D0(x.e))));
  }
  // Pasivas, estados, auras y zonas que afectan ahora a «x»: [{ m, own, N }].
  function active(x) {
    const out = [], add = (m, own) => { if (holds(m, x, own)) out.push({ m, own, N: m.cuenta ? count(own, m.cuenta) : 0 }); };
    for (const p of x.e.pasivas || []) { add(p, x); for (const c of p.condicion || []) add(c, x); }
    for (const s of x.e.st || []) out.push({ m: s, own: x, N: 0 });
    for (const y of S.fighters) {
      if (!alive(y)) continue;
      for (const p of y.e.pasivas || []) {
        const u = p.aura;
        if (!u || (y === x ? !u.yo : u.lado !== "todos" && (y.side === x.side) !== (u.lado === "aliado"))) continue;
        if (u.nivel_menor && !(x.e.nivel < y.e.nivel) || u.nombre && !norm(x.e.name).includes(u.nombre) || !near(x, y, u.radio)) continue;
        add({ nombre: p.nombre, ...u }, y);
      }
    }
    for (const z of S.zones) {
      const own = byId(z.de);
      if (!own || !within(z, x)) continue;
      if (z.todos) add(z.todos, own);
      if (z.enemigos && own.side !== x.side) add(z.enemigos, own);
      if (z.aliados && own.side === x.side) add(z.aliados, own);
    }
    return out;
  }
  const within = (z, x) => !field || z.x == null || field.gapTo(x, z) <= z.radio;
  function D(e) {
    const x = of(e);
    if (!x) return derive(e, formulas);
    const activos = active(x).filter(({ m }) => m.mods || m.mult || m.suma).map(({ m, own, N }) => ({
      mods: m.mods, suma: m.suma, mult: m.mult && Object.fromEntries(Object.entries(m.mult).map(([k, v]) => [k, typeof v === "number" ? v : Number(ev0(v, vars(own, N)))]))
    }));
    const d = derive({ ...e, activos }, formulas);
    d.PA = Math.max(0, d.PA); d.PM = Math.max(0, d.PM); // varias zonas que frenan a la vez no dejan PM negativos
    return d;
  }
  // Producto de los porcentajes «dano» o «recibe» que afectan a un ataque. Los estados del mismo nombre se suman entre sí.
  // La raíz espiritual se suma con Duelo Justo (regla de la DM: 100 + 200 + 100 = 400 %), no lo multiplica.
  function factor(x, key, a, duelo = 1) {
    const by = new Map([["raiz", (duelo - 1) * 100]]);
    for (const { m, own, N } of active(x)) for (const c of arr(m[key])) {
      if (!env(c) || !fits(c, a)) continue;
      const pct = typeof c.pct === "number" ? c.pct : Number(ev0(c.pct, vars(own, N))), k = m.raiz ? "raiz" : m.turnos != null ? m.nombre : "#" + by.size;
      by.set(k, (by.get(k) || 0) + pct);
    }
    return [...by.values()].reduce((t, p) => t * Math.max(0, 1 + p / 100), 1);
  }
  function toughness(x, a) { // daño recibido, con la resistencia que se gana a golpes
    const ad = traits(x.e, "adapta")[0], n = ad ? Math.min(ad.max, (x.e.adapta?.[a?.tipo] || 0) * ad.pct) : 0;
    return factor(x, "recibe", a) * (1 - n / 100);
  }
  const stride = (x) => Math.max(1, ...active(x).map(({ m }) => m.zancada || 1));
  const stuck = (x) => active(x).some(({ m }) => m.inmovil || (m.turnos != null && m.pierde_turno));
  const budget = (x, less = 0) => (stuck(x) ? 0 : Math.max(0, Math.floor((x.e.cur.pm - less) * stride(x))));

  Object.assign(M, { fits, D0, vars, holds, count, active, within, D, factor, toughness, stride, stuck, budget });
}
