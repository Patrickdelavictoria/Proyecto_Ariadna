// Motor de combate: turnos, ataques, estados, zonas, invocaciones y habilidades raciales.
// No toca la base de datos: recibe la pelea (f), el lore y, si es en el mapa, el campo (src/battlefield.js).
// El vocabulario de habilidades, pasivas y estados está explicado en docs/EFECTOS.md.
import { visual } from "./visual.js";
import crypto from "node:crypto";
import { evaluate } from "./formula.js";
import { derive, basico, findItemByName, uid, BASIC, STATS } from "./rules.js";
import { nivelRareza } from "./objetos.js";
import { radioDe } from "./maps.js";
import { rangeOfAbility } from "./battlefield.js";
import { MECANICAS } from "./raciales.js";
import { COMUN } from "./razas/base.js";

export const MAX_FIGHTERS = 40;
const MAX_LOG = 300, MAX_ESTADOS = 40, DIA = 864e5;
const DESVIO = { azar: "al azar", cercano: "al más cercano" };
const ATAQUES = ["fisico", "magico", "mixto", "verdadero"];
// Elementos que chocan al infundir un arma viva.
const OPUESTOS = [["fuego", "agua"], ["fuego", "hielo"], ["luz", "oscuridad"], ["tierra", "viento"], ["tierra", "aire"], ["agua", "electricidad"]];

export class FightError extends Error {}
export const fail = (m) => { throw new FightError(m); };
export const norm = (s) => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
const arr = (v) => (v == null ? [] : Array.isArray(v) ? v : [v]);
const elems = (v) => norm(v).split(/[,/]/).map((x) => x.trim()).filter(Boolean);
// Resistencias, debilidades e inmunidades tal como las escriben las cartas: «Fuego», «Daño de Agua», «20% de reducción al daño físico».
const RELLENO = new Set("de del la el los las al a y e dano danos ataque ataques elemento elementos elemental resistencia resistente reduccion debilidad debil recibe aumentado inmune inmunidad contra frente no estado".split(" "));
function defensas(list) {
  return norm(list).split(/[,/]/).map((s) => {
    const keys = s.replace(/[^a-z\s]/g, " ").split(/\s+/).filter((w) => w && !RELLENO.has(w)).map((w) => (/^electric/.test(w) ? "electricidad" : w));
    return { pct: Number(/(\d+(?:\.\d+)?)\s*%/.exec(s)?.[1]) || null, fisico: keys.some((k) => /^fisic/.test(k)), magico: keys.some((k) => /^magi/.test(k)), elems: keys.filter((k) => !/^(fisic|magi)/.test(k)) };
  }).filter((d) => d.fisico || d.magico || d.elems.length);
}
const afecta = (d, tipo, els) => (d.elems.length ? d.elems.some((k) => els.includes(k)) : (d.fisico && tipo === "fisico") || (d.magico && tipo === "magico"));
const pick = (l) => l[crypto.randomInt(l.length)];
const chance = (p) => crypto.randomInt(10000) < p * 100;
const isWeapon = (a) => String(a.id || "").startsWith("arma-");
export const isBasic = (a) => a.id === BASIC.id;
export const claveDe = (a) => a.clave || a.id; // las variantes de una habilidad comparten recarga y usos
const turnsText = (n) => (n >= 99 ? "" : " (" + n + " turno" + (n > 1 ? "s" : "") + ")");
// Estados que duran días o meses (el debilitamiento del Fénix, la inconsciencia del Arashigarasu…): sobreviven al combate y se guardan en la ficha.
const caduca = (s) => { const d = new Date(); if (s.meses) d.setMonth(d.getMonth() + s.meses); return d.getTime() + (s.dias || 0) * DIA; };
export const duradero = (s) => s.caduca > Date.now();

export function engine(f, lore, field = null) {
  const S = f.state, formulas = lore.formulas, rules = lore.rules;
  S.zones ||= []; S.tarde ||= []; S.ambiente ||= [];
  let rolls = [], ticking = false;
  const tag = () => (rolls.length ? "  [" + rolls.join(", ") + "]" : "");
  const ev = (expr, ctx) => evaluate(String(expr), ctx, rolls);
  const ev0 = (expr, ctx) => { try { return evaluate(String(expr), ctx); } catch { return 0; } };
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

  // ---------- habilidades ----------
  function shape(x, a, cant = null) {
    if (a.pide) return shape(x, conCantidad(x, a, cant));
    if (a.segun) { const { segun, ...rest } = a, v = segun.find((s) => like(x.e, s.tengo)); a = v ? { ...rest, ...v } : rest; }
    return a.base === "BASICO" ? { ...a, base: basico(x.e.nivel) } : a;
  }
  // Habilidades en las que se elige cuánto gastar («pide»): cada opción tiene su coste por unidad. «Q» es el total elegido
  // y, si la opción es un arma, se dispara tantas veces como se haya pedido. Sin elegir, lo primero que se pueda pagar.
  const tope = (x, o) => Math.max(0, Math.min(o.max ?? 99999, o.vida ? Math.floor((x.e.cur.pv - 1) / o.vida) : o.mana ? Math.floor(x.e.cur.pma / o.mana) : Math.floor(x.e.cur.pe / o.en)));
  function cantidades(x, a, cant) {
    const l = a.pide.map((o, i) => Math.max(0, Math.min(o.max ?? 99999, Number.isInteger(cant?.[i]) ? cant[i] : 0)));
    if (l.some(Boolean)) return l;
    const i = Math.max(0, a.pide.findIndex((o) => tope(x, o) > 0));
    l[i] = Math.max(1, Math.min(a.pide[i].de || 1, tope(x, a.pide[i])));
    return l;
  }
  function conCantidad(x, a, cant) {
    const { pide, ...rest } = a, n = cantidades(x, a, cant), sum = (k) => pide.reduce((t, o, i) => t + (o[k] || 0) * n[i], 0), Q = n.reduce((p, q) => p + q, 0);
    const salvas = pide.flatMap((o, i) => (!o.arma || !n[i] ? [] : o.suelta ? Array.from({ length: n[i] }, () => ({ nombre: o.nombre, golpes: 1, ...o.arma })) : [{ nombre: o.nombre, golpes: n[i], ...o.arma }]));
    const put = (v) => JSON.parse(JSON.stringify(v).replace(/\bQ\b/g, Q));
    return { ...rest, base: put(String(rest.base)), efectos: put(rest.efectos || []), mana: (rest.mana || 0) + sum("mana"), en: (rest.en || 0) + sum("en"), vida: String(sum("vida")), name: a.name + " (" + pide.map((o, i) => n[i] && n[i] + " " + o.nombre).filter(Boolean).join(" + ") + ")", ...(salvas.length ? { salvas } : {}) };
  }
  // Lo que ve quien elige: el coste fijo y cada opción con lo que cuesta y cuántas puede pagar.
  const opciones = (x, a) => a.pide && { fijo: cost(x, { ...a, vida: "" }), lista: a.pide.map((o) => ({ nombre: o.nombre, vida: o.vida, mana: o.mana, en: o.en, paso: o.paso || 1, max: tope(x, o) })), cant: cantidades(x, a) };
  function cost(x, a, N = 1) {
    const c = { pa: a.pa ?? 1, pm: a.pm ?? 0, mana: a.mana ?? 0, en: a.carga ? Math.floor(ev0(a.carga.en, { N })) : a.en ?? 0, vida: a.vida ? Math.max(0, Math.floor(ev0(a.vida, { A: D(x.e) }))) : 0 };
    for (const { m } of active(x)) { const k = m.coste || {}; c.mana = Math.ceil(c.mana * (k.mana ?? 1)); c.en = Math.ceil(c.en * (k.en ?? m.coste_en ?? 1)); }
    if (a.gasta_todo) Object.assign(c, { pa: Math.max(1, x.e.cur.pa), mana: x.e.cur.pma, en: x.e.cur.pe });
    return c;
  }
  const spent = (e, key, days) => (e.diario?.[key] || []).filter((t) => Date.now() - t < days * DIA);
  const spend = (e, key, days) => { (e.diario ||= {})[key] = [...spent(e, key, days), Date.now()]; };
  const gone = (a) => a.cargas === 0 || (a.hasta != null && a.hasta <= S.round); // copias ya usadas o caducadas

  function blocked(e, raw) {
    const x = of(e), a = x ? shape(x, raw) : raw, foe = a.lado === "enemigo" && a.tipo !== "invocacion";
    let s;
    if (gone(a)) return "Ya no la tienes";
    if (a.falta) return a.falta;
    if (a.municion && (e.used?.[a.item] || 0) >= a.cant) return isWeapon(a) ? "Te quedaste sin munición" : "Ya no te quedan";
    if (a.contra) return "Se usa cuando te atacan a distancia: guarda 1 PA";
    if ((s = flag(e, "solo_puede")) && !new RegExp(s.solo_puede).test(norm(a.name)) && (!s.mientras || S.fighters.some((y) => alive(y) && (y.e.st || []).some((k) => k.de === x?.fid && norm(k.nombre) === norm(s.mientras))))) return "Mientras aprietas solo puedes morder";
    if ((s = flag(e, "pierde_turno")) && !a.conserva) return "Tiene " + s.nombre + ": no puede actuar";
    if ((s = foe && flag(e, "no_ataca"))) return "Tiene " + s.nombre + ": no puede atacar";
    if ((s = foe && flag(e, "forma_arma"))) return "Eres un arma: no puedes atacar por tu cuenta";
    if ((s = a.tipo === "magico" && flag(e, "no_magia"))) return "Tiene " + s.nombre + ": no puede usar magia";
    if ((s = a.en > 0 && flag(e, "sin_energia"))) return "Tiene " + s.nombre + ": no puede gastar energía";
    if ((s = a.mana > 0 && flag(e, "sin_mana"))) return "Tiene " + s.nombre + ": no puede gastar maná";
    if ((s = !isBasic(a) && !isWeapon(a) && a.tipo !== "consumo" && flag(e, "solo_basico"))) return "Tiene " + s.nombre + ": no puede usar habilidades";
    const key = claveDe(a), wait = a.recarga ? (e.cd?.[key] || 0) - S.round : 0;
    if (wait > 0) return "Se recarga: " + wait + (wait > 1 ? " turnos" : " turno");
    if (a.usos && (e.usos?.[key] || 0) >= a.usos) return a.usos > 1 ? "Ya la usaste " + a.usos + " veces en este combate" : "Ya la usaste en este combate";
    if (a.dias && spent(e, key, a.dias).length >= (a.por_dia || 1)) return "Ya la usaste hoy";
    if (a.requiere && !like(e, a.requiere)) return "Necesitas " + a.requiere.replace(/^Armadura de$/, "una armadura invocada");
    if (a.requiere_reserva && !(e.reservas?.[a.requiere_reserva] > 0)) return "No tienes ninguna guardada";
    if (a.reserva && !(e.reservas?.[a.reserva] > 0)) return "No tienes energía acumulada";
    if (a.cede && !(flag(e, "forma_arma")?.cupo?.[a.cede] > 0)) return "Ya compartiste todo lo que permite la resonancia";
    if (a.anima && !a.crea.estructura) return "Necesitas una estructura construida por ti";
    if (a.colas && !(e.reservas?.colas > 0)) return "No te quedan colas";
    if (a.fabrica?.usa?.some((u) => (e.used?.[u.uid] || 0) + u.n > u.cant)) return "Te faltan ingredientes";
    const kept = a.crea?.guardado && x && S.fighters.find((y) => y.dueno === x.fid && y.e.guardado === a.crea.guardado.id);
    if (kept) return kept.e.dead ? "Ya cayó" : "Ya está en la pelea";
    const built = a.crea?.estructura && x && S.fighters.find((y) => y.dueno === x.fid && y.e.estructura === a.crea.estructura.id);
    if (built) return built.e.dead ? "La destruyeron" : "Ya está en la pelea";
    if (a.crea && x && room(x, a) < 1) return "Ya tienes el máximo";
    return "";
  }
  function canPay(e, raw) {
    const x = of(e), a = shape(x, raw), c = cost(x, a), v = e.cur;
    return v.pa >= c.pa && v.pm >= Math.max(c.pm, a.gasta_pm ? a.minimo_pm || 1 : 0) && v.pma >= Math.max(c.mana, a.mana_golpe || 0) && v.pe >= c.en && (!c.vida || v.pv > c.vida);
  }

  // A quién llega una habilidad desde donde está (o a quién podría llegar si se acercara, con «anywhere»).
  function targetsFor(x, raw, { anywhere = false } = {}) {
    const a = shape(x, raw);
    if (a.lado === "yo") return alive(x) ? [x] : [];
    const r = rangeOfAbility(a), sees = traits(x.e, "ecos").length;
    return S.fighters.filter((y) => {
      const ally = y.side === x.side;
      if (!alive(y) || (a.lado === "aliado" ? !ally : a.lado !== "cualquiera" && ally) || (a.otro && y === x)) return false;
      if (a.lado === "enemigo" && (flag(y.e, "invisible") && !sees || (x.e.st || []).some((s) => s.no_ataca_a === y.fid))) return false;
      if (a.solo_con && !new RegExp(a.solo_con).test(norm(y.e.name)) || a.objetivo_con && !like(y.e, a.objetivo_con)) return false;
      return anywhere || !field || (a.sin_linea ? near(x, y, r) : field.reaches(x, y, r));
    });
  }
  // Desde qué casilla alcanza a cada objetivo. Una carga en línea recta solo vale por esa línea.
  const guarda = (a) => Math.max(a.pm ?? 0, a.gasta_pm ? a.minimo_pm || 1 : 0); // PM que hay que conservar al acercarse
  function postsFor(x, a, list) {
    const b = budget(x, guarda(a));
    const posts = a.carga?.recta
      ? new Map(list.map((t) => [t.fid, field.charge(x, t, b)]).filter(([, c]) => c))
      : field.posts(x, list, rangeOfAbility(a), b, !!a.sin_linea);
    // La energía de una embestida depende del recorrido hasta cada blanco.
    if (a.carga) for (const [fid,c] of posts) {
      if (cost(x,a,Math.max(1,c.n)).en > x.e.cur.pe) posts.delete(fid);
    }
    return posts;
  }
  function walk(x, to) {
    const n = field ? field.step(x, to, budget(x)) : null;
    if (n === null) fail(stuck(x) ? "No puedes moverte." : "No llegas a esa casilla con " + x.e.cur.pm + " PM.");
    x.e.cur.pm -= Math.ceil(n / stride(x));
    return n;
  }
  const spot = (c) => (c?.n ? { x: c.x, y: c.y } : null);
  // Acción con su acercamiento: { ab, target, to } o null si no llega ni caminando.
  function reachPlan(x, ab, target) {
    if (!x.e.abilities[ab]) return null;
    const a = shape(x, x.e.abilities[ab]);
    if (a.lado === "yo") return { ab, target: x.fid, to: null };
    const any = targetsFor(x, a, { anywhere: true }), list = a.objetivo === "aleatorio" ? any : any.filter((t) => t.fid === target);
    if (!list.length) return null;
    if (!field) return { ab, target: list[0].fid, to: null };
    const posts = postsFor(x, a, list), t = list.filter((y) => posts.has(y.fid)).sort((p, q) => posts.get(p.fid).n - posts.get(q.fid).n)[0];
    return t ? { ab, target: t.fid, to: spot(posts.get(t.fid)) } : null;
  }
  const closer = (x) => spot(field?.towards(x, S.fighters.filter((y) => y.side !== x.side && alive(y)), budget(x)));
  function act(x, plan) {
    let ran = 0;
    if (plan.to) { ran = walk(x, plan.to); if (plan.ab == null) log(x.e.name + " avanza " + ran + (ran > 1 ? " casillas" : " casilla")); }
    if (plan.ab != null) use(x, plan.ab, plan.target, { ran, at: plan.at, otros: plan.otros, cant: plan.cant });
  }

  // ---------- vida, caídas y estados ----------
  // Cambia algo que altera los PV máximos sin regalar ni quitar vida: se conserva la proporción.
  function rescale(x, change) {
    const before = x.e.cur && D(x.e);
    const out = change();
    if (before) {
      const after = D(x.e);
      if (after.PV !== before.PV && x.e.cur.pv > 0) x.e.cur.pv = Math.max(1, Math.round(x.e.cur.pv * after.PV / Math.max(1, before.PV)));
      // Los PA y PM de la ronda siguen a su máximo, al subir y al bajar: lo gastado sigue gastado. Si al bajar
      // ya no quedaban bastantes, «debe» lo recuerda para no regalarlos cuando el máximo se recupere.
      for (const [k, v] of [["pa", "PA"], ["pm", "PM"]]) {
        const diff = Math.floor(after[v]) - Math.floor(before[v]);
        if (!diff || !S.round) continue;
        const debe = x.e.debe ||= {}, left = x.e.cur[k] - (debe[k] || 0) + diff;
        x.e.cur[k] = Math.max(0, left); debe[k] = Math.max(0, -left);
      }
    }
    return out;
  }
  // Suma energía, salvo que algo se lo impida (Infección de Micelunara).
  function energize(x, n) {
    if (flag(x.e, "sin_recuperar_en")) return false;
    x.e.cur.pe = Math.min(D(x.e).PE, x.e.cur.pe + n);
    return true;
  }
  function heal(x, n, from, arte) {
    n = Math.max(0, Math.floor(n));
    if (x.e.sin_cura) return 0;
    const antes = x.e.cur.pv;
    x.e.cur.pv = Math.min(D(x.e).PV, antes + n);
    n = x.e.cur.pv - antes;
    fx("heal", { to: x.fid, from, amount: n, ...arte });
    return n;
  }
  function drop(x, test) { // quita estados sin disparar lo que harían al terminar
    const out = (x.e.st || []).filter(test);
    if (out.length) rescale(x, () => { x.e.st = x.e.st.filter((s) => !out.includes(s)); });
    return out;
  }
  function unbind(x) { // un arma viva se suelta, o su portador la pierde
    const s = flag(x.e, "forma_arma") || flag(x.e, "empuna");
    if (!s) return "";
    const y = byId(s.con);
    drop(x, (k) => k.forma_arma || k.empuna);
    if (y) drop(y, (k) => (k.forma_arma || k.empuna) && k.con === x.fid || k.de === x.fid && k.vinculo);
    return x.e.name + " y " + (y?.e.name || "su portador") + " se separan";
  }
  function hurt(x, dmg, opts = {}) {
    const e = x.e;
    let note = "";
    for (const s of e.st || []) if (s.escudo > 0 && dmg > 0) { const k = Math.min(s.escudo, dmg); s.escudo -= k; dmg -= k; note += " (el escudo absorbe " + k + ")"; }
    if (note) {
      drop(x, (s) => s.escudo === 0);
      const last = S.fx?.at(-1);
      if (last?.type !== "guard" || last.to !== x.fid) fx("guard",{to:x.fid,from:opts.from||null});
    }
    if (!opts.quiet) fx("hit", { to: x.fid, from: opts.from || null, amount: dmg, crit: !!opts.crit });
    for (const r of traits(e, "reserva")) if (r.recibe) bank(x, r.nombre, dmg * r.recibe / 100);
    const over = dmg - e.cur.pv;
    e.cur.pv = Math.max(0, e.cur.pv - dmg);
    if (e.cur.pv > 0) return note + thresholds(x);
    if (traits(e, "aferra").length && e.cur.pe + e.cur.pma > 0) {
      const a = Math.min(e.cur.pe, over); e.cur.pe -= a;
      e.cur.pma = Math.max(0, e.cur.pma - (over - a));
      if (e.cur.pe + e.cur.pma > 0) return note + ". " + e.name + " sigue en pie a 0 PV: gasta su energía y su maná";
    }
    const last = active(x).find(({ m, own }) => m.sobrevive && ev0(m.sobrevive.si, vars(own)) && chance(m.sobrevive.prob));
    if (last) {
      e.cur.pv = 1;
      if (!chance(last.m.sobrevive.evoluciona || 0)) return note + ". " + e.name + " sobrevive con 1 PV";
      giveSt(x, { nombre: "Evolución", turnos: 1, dano: { pct: 900 }, luego: [{ dano: "B.PV*9", tipo: "verdadero" }] });
      return note + ". ¡" + e.name + " evoluciona! Su poder se multiplica por 10 antes de caer";
    }
    const phoenix = traits(e, "revive")[0];
    if (phoenix && !spent(e, "revive", phoenix.dias).length) {
      spend(e, "revive", phoenix.dias);
      e.st = (e.st || []).filter(duradero);
      if (phoenix.estado) e.st.push({ ...structuredClone(phoenix.estado), de: x.fid, propio: true, ...(phoenix.estado.dias || phoenix.estado.meses ? { caduca: caduca(phoenix.estado) } : {}) });
      e.cur.pv = Math.max(1, Math.floor(D(e).PV * phoenix.pv / 100));
      fx("rescue", { to: x.fid, from: x.fid });
      return note + ". ✦ " + e.name + " renace de sus cenizas con " + e.cur.pv + " PV";
    }
    if (x.seat) {
      const allies = S.fighters.filter((y) => y.side === x.side && y !== x && y.seat && alive(y));
      if (allies.length) {
        let saved = false;
        try { saved = !!ev(rules.rescate, { A: D(e) }); } catch {}
        if (saved) {
          const a = pick(allies);
          e.cur.pv = 1;
          fx("rescue", { to: x.fid, from: a.fid });
          return note + ". ✦ ¡Ayuda inesperada! " + a.e.name + " salva a " + e.name + " en el último momento (queda con 1 PV)";
        }
      }
    }
    unbind(x);
    e.dead = true;
    fx("fall", { to: x.fid });
    if (e.prision) { for (const y of S.fighters) drop(y, (s) => s.atado === x.fid); return note + ". Las raíces se rompen: quien estaba atrapado queda libre"; }
    return note + ". " + e.name + " cae";
  }
  function thresholds(x) {
    let out = "";
    for (const { m } of active(x)) {
      const u = m.umbral;
      if (!u || vars(x).VIDA >= u.bajo || x.e.umbrales?.includes(u.estado.nombre)) continue;
      (x.e.umbrales ||= []).push(u.estado.nombre);
      out += " · " + giveSt(x, u.estado);
    }
    return out;
  }
  const bank = (x, name, n) => { (x.e.reservas ||= {})[name] = Math.floor((x.e.reservas[name] || 0) + n); };

  const rankOf = (a) => Number.parseInt(a?.rango, 10) || 4; // lo que no dice su rango cuenta como de rango 4
  function immune(x, name, rank) {
    const n = norm(name);
    if (defensas(x.e.inm).some((d) => d.elems.some((k) => k.length > 3 && n.includes(k.replace(/s$/, ""))))) return true; // «Inmunidades: Sangrado»
    return active(x).some(({ m }) => rank <= (m.inmune_hasta ?? Infinity) && arr(m.inmune).some((k) => n.includes(k)));
  }
  function giveSt(x, est, dmg = 0, src = x, own = src === x, rank = 4) {
    const e = x.e, n = norm(est.nombre);
    if (immune(x, est.nombre, rank)) return e.name + " es inmune a " + est.nombre;
    const s = { ...structuredClone(est), de: src.fid, malo: est.malo ?? (src.side !== x.side) };
    if (s.dias || s.meses) s.caduca = caduca(s);
    if (own) s.propio = true; else if (!ticking && current() === x) s.nuevo = true; // recibido en pleno turno: este no cuenta
    if (est.del_golpe) s.por_turno = { ...s.por_turno, dano: String(Math.max(1, Math.floor(dmg * est.del_golpe / 100))) };
    if (est.del_golpe_en) s.por_turno = { ...s.por_turno, energia: -Math.max(1, Math.floor(dmg * est.del_golpe_en / 100)) };
    for (const k of ["senuelos", "bucle", "escudo"]) if (typeof s[k] === "string") s[k] = Math.max(0, int(s[k], { A: D(src.e), B: D(e) }));
    if (s.pierde_turno || s.inmovil) drop(x, (k) => k.fragil === "control" && k !== s);
    rescale(x, () => {
      e.st ||= [];
      const old = e.st.find((k) => norm(k.nombre) === n);
      if (old && !est.acumula) { const keep = old.escudo; delete old.propio; delete old.nuevo; Object.assign(old, s); if (keep > s.escudo) old.escudo = keep; }
      else if (e.st.length < MAX_ESTADOS) e.st.push(s);
    });
    if (s.golpe_turno) pulse(x, e.st.find((k) => norm(k.nombre) === n));
    return e.name + " queda con " + est.nombre + (s.escudo ? " de " + s.escudo : "") + turnsText(est.turnos) + (src !== x ? anomaly(src, x) : "");
  }
  // Chōzoku: varias debilitaciones distintas del mismo autor se funden en una sola.
  function anomaly(src, x) {
    const need = traits(src.e, "anomalia")[0], mine = (x.e.st || []).filter((s) => s.malo && s.de === src.fid && s.nombre !== "Error de Anomalía");
    const kinds = new Set(mine.map((s) => norm(s.nombre)));
    if (!need || kinds.size < need) return "";
    const sum = (k) => mine.flatMap((s) => arr(s[k])), prev = x.e.st.find((s) => s.nombre === "Error de Anomalía");
    const all = prev ? [prev, ...mine] : mine, mult = {}, mods = {};
    for (const s of all) { for (const [k, v] of Object.entries(s.mult || {})) mult[k] = (mult[k] ?? 1) * v; for (const [k, v] of Object.entries(s.mods || {})) mods[k] = (mods[k] || 0) + v; }
    const hurts = all.map((s) => s.por_turno?.dano).filter((v) => v && v !== "0");
    const one = { ...Object.assign({}, ...all), nombre: "Error de Anomalía", turnos: all.reduce((t, s) => t + Math.min(s.turnos, 99), 0), mult, mods, dano: [...arr(prev?.dano), ...sum("dano")], recibe: [...arr(prev?.recibe), ...sum("recibe")], falla: Math.min(95, all.reduce((t, s) => t + (s.falla || 0), 0)), por_turno: hurts.length ? { dano: hurts.map((v) => "(" + v + ")").join("+").slice(0, 280) } : {}, desvario: "azar", malo: true, de: src.fid };
    rescale(x, () => { x.e.st = x.e.st.filter((s) => !all.includes(s)); x.e.st.push(one); });
    return " · sus males se funden en un Error de Anomalía" + turnsText(one.turnos) + ": ya no distingue amigos de enemigos";
  }

  // ---------- acciones de los efectos ----------
  function groupOf(act, src, tgt) {
    const r = act.radio ?? 999, c = act.grupo === "junto" ? tgt : src, live = S.fighters.filter((y) => alive(y) && near(c, y, r));
    const allies = live.filter((y) => y.side === src.side), foes = live.filter((y) => y.side !== src.side);
    const by = (l, v) => [...l].sort((a, b) => v(a) - v(b));
    let l = [];
    switch (act.grupo) {
      case "aliados": l = allies; break;
      case "otros": l = allies.filter((y) => y !== src); break;
      case "enemigos": l = foes; break;
      case "junto": l = live.filter((y) => y.side === tgt.side); break;
      case "herido": l = by(allies, (y) => vars(y).VIDA).slice(0, 1); break;
      case "cercano": l = by(foes, (y) => gap(src, y)).slice(0, 1); break;
      case "enemigo_azar": l = foes.length ? [pick(foes)] : []; break;
      case "caido": l = S.fighters.filter((y) => y.side === src.side && y.e.dead && !y.fled && !y.summon && near(src, y, r)).slice(0, act.max || 1);
    }
    if (act.reparte_en && l.length) l = Array.from({ length: Math.max(act.reparte_en, 1) }, (_, i) => l[i % l.length]).slice(0, act.reparte_en);
    return act.max ? l.slice(0, act.max) : l;
  }
  function perform(acts, src, tgt, ctx, out) {
    for (const act of arr(acts)) {
      if (act.azar != null) { if (chance(act.azar)) perform(act.hacer, src, tgt, ctx, out); continue; }
      if (act.uno_de) { perform(pick(act.uno_de), src, tgt, ctx, out); continue; }
      if (act.tabla) { table(act.tabla, src, tgt, ctx, out); continue; }
      const times = act.veces ? Math.max(1, int(act.veces, {})) : 1;
      for (let i = 0; i < times; i++) for (const w of act.a === "yo" ? [src] : act.grupo ? groupOf(act, src, tgt) : [tgt]) if (w && (!w.e.dead || act.revive)) one(act, src, w, ctx, out);
    }
  }
  function table(t, src, tgt, ctx, out) {
    const n = int(t.dado, {}), row = t.filas.find((r) => n <= r.h) || {};
    if (row.n) out.push(tgt.e.name + " saca " + n + ": " + row.n);
    perform(row.hacer, src, tgt, ctx, out);
  }
  function one(act, src, who, ctx, out) {
    const w = who.e, A = D(src.e), B = D(w);
    if (act.cuenta) { // al llegar a «hasta» golpes del mismo autor
      const k = act.cuenta + "/" + src.fid, n = ((w.cuentas ||= {})[k] = (w.cuentas[k] || 0) + 1);
      if (n === act.hasta) perform(act.hacer, src, who, ctx, out);
    } else if (act.golpe) {
      const sub = { ...COMUN, id: "golpe-extra", name: ctx.a?.name || "Golpe", lado: "enemigo", alcance: ctx.a?.alcance, ...act.golpe };
      if (act.golpe.alcance && !near(src, who, act.golpe.alcance)) out.push(w.name + " queda fuera de alcance");
      else strike(src, sub, who);
    } else if (act.dano != null) {
      let d = Math.max(0, int(act.dano, { A, B }));
      const as = { id: "", name: "", tipo: act.tipo, elem: act.elemento };
      if (act.tipo !== "verdadero") d = Math.floor(Math.max(0, int(rules[act.tipo === "magico" ? "reducM" : "reducF"], { A, B, DMG: d })) * toughness(who, as));
      out.push(w.name + " recibe " + d + " de daño " + act.tipo + (act.elemento ? " (" + act.elemento + ")" : "") + hurt(who, d, { from: src.fid }));
    } else if (act.dano_golpe != null) {
      const d = Math.floor(ctx.dmg * act.dano_golpe / 100);
      if (d > 0) out.push(w.name + " recibe " + d + " de daño adicional" + hurt(who, d, { from: src.fid }));
    } else if (act.curar != null) out.push(w.name + " +" + heal(who, int(act.curar, { A, B }), src.fid) + " PV");
    else if (act.curar_golpe != null) out.push(src.e.name + " +" + heal(src, ctx.dmg * act.curar_golpe / 100, src.fid) + " PV");
    else if (act.curar_mana != null) { const n = int(act.curar_mana, { A, B }); w.cur.pma = Math.min(B.PMA, w.cur.pma + n); out.push(w.name + " +" + n + " maná"); }
    else if (act.curar_energia != null) { const n = int(act.curar_energia, { A, B }); out.push(energize(who, n) ? w.name + " +" + n + " energía" : w.name + " no puede recuperar energía"); }
    else if (act.quitar_mana != null) { w.cur.pma = Math.max(0, w.cur.pma - act.quitar_mana); out.push(w.name + " −" + act.quitar_mana + " maná"); }
    else if (act.quitar_energia != null) { w.cur.pe = Math.max(0, w.cur.pe - act.quitar_energia); out.push(w.name + " −" + act.quitar_energia + " energía"); }
    else if (act.prision) out.push(roots(act, src, who));
    else if (act.estado) out.push(giveSt(who, act.estado, ctx.dmg, src, ctx.propio || src === who, rankOf(ctx.a)));
    else if (act.escudo != null) out.push(giveSt(who, { nombre: "Escudo", turnos: act.turnos || 999, escudo: Math.floor(ev(act.escudo, { A, B })), malo: false }, 0, src));
    else if (act.quitar_estado) {
      const list = arr(act.quitar_estado).map(norm), gone = drop(who, (s) => (act.quitar_estado === "malos" ? s.malo : list.some((k) => (Array.isArray(act.quitar_estado) ? norm(s.nombre).includes(k) : norm(s.nombre) === k))));
      if (gone.length) out.push(w.name + " ya no tiene " + [...new Set(gone.map((s) => s.nombre))].join(", "));
      // Purificar un Error de Anomalía (Chōzoku): 10 % de que la corrupción pase a quien purifica. Lo que le hace, lo decide el DM.
      if (gone.some((s) => s.nombre === "Error de Anomalía") && chance(10)) out.push(giveSt(src, { nombre: "Corrupción anómala", turnos: 999, malo: true }, 0, who) + ": lo que le hace lo decide el DM");
    } else if (act.revive) {
      w.dead = false; w.st = (w.st || []).filter(duradero);
      w.cur.pv = Math.max(1, Math.floor(D(w).PV * act.revive / 100));
      if (!S.order.includes(who.fid)) S.order.push(who.fid);
      fx("rescue", { to: who.fid, from: src.fid });
      out.push("✦ " + w.name + " vuelve con " + w.cur.pv + " PV");
    } else if (act.roba) {
      const [k, max, label] = pick([["pma", B.PMA, "maná"], ["pe", B.PE, "energía"]]), n = Math.min(w.cur[k], Math.floor(max * act.roba / 100));
      w.cur[k] -= n; src.e.cur[k] = Math.min(k === "pma" ? A.PMA : A.PE, src.e.cur[k] + n);
      if (n) out.push(src.e.name + " roba " + n + " de " + label + " a " + w.name);
    } else if (act.amor) { giveSt(who, { nombre: "Recuerdo feliz", turnos: act.amor, malo: true, no_ataca_a: src.fid }, 0, src); out.push(w.name + " pierde las ganas de atacar a " + src.e.name + turnsText(act.amor)); }
    else if (act.pierde_max) {
      // Nadie se queda sin vida máxima: contando solo lo que es suyo siempre, conserva al menos 1 PV.
      const own = (n) => derive({ ...w, st: [], activos: null, bonos: [...(w.bonos || []), { stat: "PV", val: -n }] }, formulas).PV;
      let n = Math.max(1, int(act.pierde_max, { A: B, B }));
      while (n > 0 && own(n) <= 1 && own(n - 1) <= 1) n--;
      const why = act.motivo || "Reforzamiento Pecaminoso";
      if (!n) return out.push(w.name + " ya no tiene PV máximos que perder");
      rescale(who, () => (w.bonos ||= []).push({ src: why, stat: "PV", val: -n }));
      (w.permanentes ||= []).push({ src: why, stat: "PV", val: -n });
      out.push(w.name + " pierde " + n + " PV máximos para siempre");
    } else if (act.sacrifica_colas) {
      // Kitsune: las colas sacrificadas multiplican su próxima habilidad racial de ataque; sin colas, Fuga de Maná durante un mes.
      const have = w.reservas?.colas || 0, n = Math.min(have, act.sacrifica_colas === "todas" ? have : 1), prev = flag(w, "colas")?.colas || 0;
      if (!n) return out.push(w.name + " no tiene colas que sacrificar");
      w.reservas.colas -= n;
      out.push(giveSt(who, { nombre: "Colas sacrificadas", turnos: 999, malo: false, colas: prev + n }) + " (" + (prev + n) + ": ×" + 2 * (prev + n) + " a su próxima habilidad racial)");
      if (!w.reservas.colas) out.push(giveSt(who, { nombre: "Fuga de Maná", turnos: 999, meses: 1, malo: true }) + ", durante un mes: lo que le hace lo decide el DM");
    } else if (act.fabrica && ctx.a?.fabrica) {
      // Shironezumi: gasta los ingredientes y tiene la poción a mano; lo que no beba se guarda al cerrar la pelea.
      const fb = ctx.a.fabrica, item = "fab-" + uid();
      for (const u of fb.usa) w.used[u.uid] = (w.used[u.uid] || 0) + u.n;
      w.abilities.push({ ...COMUN, id: "consumo-" + item, name: "Usar " + fb.nombre, tipo: "consumo", lado: "yo", pa: w.consumoPA ?? 1, base: "0", desc: "Recién fabricada", restore: fb.restore, item, cant: fb.cant || 1 });
      (w.creados ||= []).push({ uid: item, item: fb.item, cant: fb.cant || 1 });
      out.push(w.name + " fabrica " + fb.nombre);
    } else if (act.guarda) { bank(src, act.guarda, 1); out.push(src.e.name + " guarda una referencia (tiene " + src.e.reservas[act.guarda] + ")"); }
    else if (act.reparte) {
      const team = S.fighters.filter((y) => y.side === src.side && alive(y) && !y.summon && near(src, y, act.radio));
      for (const k of act.reparte) {
        const each = Math.floor(team.reduce((t, y) => t + y.e.cur[k], 0) / team.length);
        for (const y of team) y.e.cur[k] = Math.min(D(y.e)[k === "pma" ? "PMA" : "PE"], each);
        out.push((k === "pma" ? "maná" : "energía") + ": " + each + " para cada uno");
      }
    } else if (act.copia) copy(act, src, out);
    else if (act.empuna) wield(src, who, act.empuna, out);
    else if (act.suelta) out.push(unbind(src));
    else if (act.cede) {
      // Buki: pasa PV, maná o energía a su portador, hasta lo que permite la resonancia.
      const s = flag(src.e, "forma_arma"), y = byId(s?.con), k = act.cede, label = { pv: "PV", pma: "maná", pe: "energía" }[k];
      if (!y) return;
      if (k === "pe" && flag(y.e, "sin_recuperar_en")) return void out.push(y.e.name + " no puede recuperar energía");
      const n = Math.max(0, Math.floor(Math.min(act.cantidad, s.cupo[k], src.e.cur[k] - (k === "pv" ? 1 : 0), D(y.e)[{ pv: "PV", pma: "PMA", pe: "PE" }[k]] - y.e.cur[k])));
      src.e.cur[k] -= n; y.e.cur[k] += n; s.cupo[k] -= n;
      if (n && k === "pv") fx("heal", { to: y.fid, from: src.fid, amount: n });
      out.push(n ? src.e.name + " comparte " + n + " de " + label + " con " + y.e.name + " (le queda por compartir " + s.cupo[k] + ")" : y.e.name + " no necesita más " + label);
    }
    else if (act.al_portador || act.infusion) {
      const y = byId(flag(src.e, "forma_arma")?.con);
      if (y && act.al_portador) out.push(giveSt(y, { ...act.al_portador, vinculo: true }, 0, src));
      else if (y) infuse(src, y, act.infusion, out);
    }
  }
  // Prisión de Raíces (Elfo): cada atrapado queda unido a unas raíces con vida propia; si las rompen, queda libre.
  function roots(act, src, who) {
    const pv = Math.max(1, int(act.prision, { A: D(src.e), B: D(who.e) }));
    if (S.fighters.length >= MAX_FIGHTERS) return giveSt(who, act.estado, 0, src);
    const e = { name: "Raíces sobre " + who.e.name, img: "", nivel: src.e.nivel, stats: Object.fromEntries(STATS.map((k) => [k, 0])), bonos: [], st: [], abilities: [], pasivas: [{ nombre: "Raíces", mods: {}, mult: {}, efectos: [], inmovil: true }], res: "", deb: "", inm: "", dadosEsq: 0, mult: 1, dead: false, auto: true, objeto: true, prision: true, sin_cura: true, tipoInv: "Prisión de Raíces", fijo: { PV: pv } };
    e.cur = { pv, pma: 0, pe: 0, pa: 0, pm: 0 };
    const cage = { fid: uid(), side: src.side, dueno: src.fid, summon: true, e };
    S.fighters.push(cage);
    field?.enter(cage, [field.tokenOf(who)], { summon: true });
    fx("summon", { to: cage.fid, from: src.fid });
    return giveSt(who, { ...act.estado, atado: cage.fid }, 0, src) + " (las raíces tienen " + pv + " PV)";
  }
  function runEfectos(list, cuando, src, tgt, { dmg = 0, skip, a } = {}) {
    const out = [];
    for (const ef of list || []) {
      if (ef.cuando !== cuando || skip?.(ef)) continue;
      const se = src.e, te = tgt?.e, si = ef.si || {};
      if (si.objetivo_tiene && !(te && hasSt(te, si.objetivo_tiene))) continue;
      if (si.yo_tengo && !hasSt(se, si.yo_tengo)) continue;
      if (si.vida_objetivo_bajo != null && !(te && (te.cur.pv / Math.max(1, D(te).PV)) * 100 < si.vida_objetivo_bajo)) continue;
      if (si.cada && S.round % si.cada) continue;
      if (si.cerca && !(tgt && near(src, tgt, si.cerca))) continue;
      if (si.ataque && !(a && fits(si.ataque, a))) continue;
      if (si.vence && !(te && ev(si.vence, { A: D(se), B: D(te) }))) continue;
      if (si.prob != null && !chance(si.prob)) continue;
      const who = ef.a === "yo" ? src : tgt;
      if (!who || who.e.dead) continue;
      if (ef.coste_en) { if (se.cur.pe < ef.coste_en) continue; se.cur.pe -= ef.coste_en; }
      const antes = out.length;
      perform(ef.hacer, src, who, { dmg, a }, out);
      if (ef.origenVisual && out.length > antes) {
        fx("passive", { ...visual({ name: ef.origenVisual, pasiva: true }), from: src.fid, to: who.fid });
      }
    }
    return out.filter(Boolean);
  }
  const effectsOf = (x) => active(x).flatMap(({ m }) =>
    (m.efectos || []).map(ef => ({ ...ef, origenVisual: m.nombre })));

  // Copiar habilidades ajenas: «usadas» da un uso de cada una que haya usado el otro bando; «enemigo», todas las del más cercano por unos turnos.
  function copy(act, src, out) {
    const foe = groupOf({ grupo: "cercano" }, src, src)[0];
    const list = act.copia === "usadas" ? (S.vistas || []).filter((v) => v.side !== src.side).map((v) => v.a) : (foe?.e.abilities || []).filter((a) => !a.pasiva && !isBasic(a) && !isWeapon(a) && a.tipo !== "consumo" && !gone(a));
    const got = list.slice(-8).map((a) => ({ ...structuredClone(a), id: "copia-" + uid(), clave: undefined, name: a.name + " (copia)", ...(act.copia === "usadas" ? { cargas: 1 } : { hasta: S.round + act.turnos }) }));
    src.e.abilities.push(...got);
    out.push(got.length ? src.e.name + " copia " + got.map((a) => a.name.replace(" (copia)", "")).join(", ") : "No hay nada que copiar");
  }
  // Buki: un aliado empuña al arma viva y gana parte de sus estadísticas.
  function wield(src, who, pct, out) {
    if (flag(who.e, "empuna") || flag(who.e, "forma_arma")) return out.push(who.e.name + " ya lleva un arma viva");
    unbind(src);
    const d = D0(src.e), res = traits(src.e, "resonancia").length ? 10 * int("d(10)", {}) : 0;
    const cupo = Object.fromEntries(["pv", "pma", "pe"].map((k) => [k, Math.floor(src.e.cur[k] * res / 100)])); // lo que podrá compartir: antes de triplicar sus PV
    giveSt(who, { nombre: "Empuña a " + src.e.name, turnos: 999, malo: false, empuna: true, con: src.fid, mods: Object.fromEntries(STATS.map((k) => [k, Math.floor(d[k] * pct / 100)])), ...(res ? { dano: { pct: res, solo: "arma" } } : {}) }, 0, src);
    giveSt(src, { nombre: "Forma de arma", turnos: 999, forma_arma: true, inmovil: true, con: who.fid, cupo, mult: { PV: 3, DEFF: 10, DEFM: 10 } });
    out.push(who.e.name + " empuña a " + src.e.name + " (+" + pct + " % de sus estadísticas" + (res ? ", resonancia del " + res + " %" : "") + ")");
  }
  function infuse(src, y, turns, out) {
    const root = (z) => elems(String(z.e.raiz || "").replace(/^[^(]*\(|\)$/g, "").replace(/\s+y\s+/g, ","));
    const a = root(src), b = root(y), clash = OPUESTOS.some(([p, q]) => a.includes(p) && b.includes(q) || a.includes(q) && b.includes(p));
    if (clash) { const n = int("d(10)", {}); if (n <= 4) { // la explosión hace tanto daño como el arma de su portador
      const w = y.e.abilities.find(isWeapon) || y.e.abilities.find(isBasic), dmg = Math.max(0, int(w ? shape(y, w).base : "1d4", { A: D(y.e), B: D(y.e), N: 1 }));
      return out.push("Los elementos chocan (" + n + "): la infusión explota y " + y.e.name + " recibe " + dmg + " de daño" + hurt(y, dmg, { from: src.fid }));
    } }
    const same = a.some((k) => b.includes(k)), pct = same ? 200 : 50 * new Set([...a, ...b]).size;
    out.push(giveSt(y, { nombre: "Infusión Elemental", turnos: turns, vinculo: true, dano: { pct, solo: "arma" } }, 0, src) + " (+" + pct + " %)");
  }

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

  // ---------- zonas ----------
  function openZone(x, a) {
    const z = a.zona, name = z.nombre || a.name, old = z.suma && S.zones.find((k) => k.de === x.fid && k.nombre === name);
    if (old) { old.hasta += z.turnos; return name + " dura " + z.turnos + " turnos más"; }
    const t = field?.tokenOf(x), zone = { ...structuredClone(z), nombre: name, de: x.fid, x: t?.x, y: t?.y, radio: Math.floor(ev0(z.radio, { A: D(x.e) })), hasta: S.round + z.turnos };
    S.zones.push(zone);
    const now = zoneTurn(zone, x);
    return name + ": " + zone.radio + " casillas durante " + z.turnos + " turnos" + (now.length ? " · " + now.join(" · ") : "");
  }
  function zoneTurn(z, x) {
    const own = byId(z.de), out = [], hits = (side) => side === "todos" || (own.side === x.side) === (side === "aliado");
    if (!own || !within(z, x)) return out;
    if (z.tabla && hits(z.tabla.lado)) table(z.tabla, own, x, { dmg: 0, propio: true }, out);
    const r = z.lluvia;
    if (r && hits(r.lado)) {
      let n = 0;
      for (let i = 0; i < r.veces; i++) if (chance(r.prob)) n++;
      if (n) {
        const a = { id: "lluvia", name: z.nombre, tipo: r.tipo, elem: r.elem }, F = r.tipo === "magico" ? "M" : "F", A = D(own.e), B = D(x.e);
        const each = Math.floor(int(rules["reduc" + F], { A, B, DMG: int(rules["bruto" + F], { A, B, BASE: int(r.base, { A, B }) }) }) * factor(own, "dano", a) * toughness(x, a)), dmg = each * n;
        if (own !== x) dealt(own, a, dmg); else if (r.a_reserva) bank(own, r.a_reserva, dmg);
        out.push(z.nombre + ": " + n + " de " + r.veces + " impactos, −" + dmg + " PV" + hurt(x, dmg, { from: own.fid }));
        if (!x.e.dead) perform(r.hacer, own, x, { dmg: each }, out);
      } else out.push("evita " + z.nombre);
    }
    return out;
  }

  // ---------- turnos ----------
  // Duelo Justo: multiplica (3 = +200 %) las habilidades activas de daño contra un solo enemigo; golpear a otro lo rompe hasta que caiga.
  // No cuentan ni el golpe básico ni los ataques de arma.
  function duel(x, a, targets) {
    const k = traits(x.e, "duelo")[0];
    if (!k) return 1;
    const d = x.e.duelo ||= { con: null, extra: [] }, up = (fid) => alive(byId(fid));
    d.extra = d.extra.filter(up);
    if (!up(d.con)) d.con = d.extra.length ? null : targets[0].fid;
    for (const t of targets) if (t.fid !== d.con && !d.extra.includes(t.fid)) d.extra.push(t.fid);
    return d.con && !d.extra.length && !isBasic(a) && !isWeapon(a) ? k : 1;
  }
  // Quita los estados agotados y dispara lo que dejan al terminar.
  function expire(x, parts) {
    const out = (x.e.st || []).filter((s) => s.turnos <= 0);
    if (!out.length) return;
    rescale(x, () => { x.e.st = x.e.st.filter((s) => s.turnos > 0); });
    parts.push(x.e.name + " ya no tiene " + out.map((s) => s.nombre).join(", "));
    for (const s of out) { const c = s.atado && byId(s.atado); if (c && !S.fighters.some((y) => (y.e.st || []).some((k) => k.atado === c.fid))) c.fled = true; }
    for (const s of out) if (s.luego && !x.e.dead) perform(s.luego, x, x, { dmg: 0 }, parts);
  }
  // Al acabar el turno: el gato espiritual de los Tora y los estados que le pusieron otros.
  function endTurn(x) {
    if (!x || x.e.fin === S.round) return;
    x.e.fin = S.round;
    const { crits = [], dealt = 0 } = x.e, pct = traits(x.e, "critico")[0];
    x.e.crits = []; x.e.dealt = 0;
    rolls = [];
    if (!x.e.dead) {
      const parts = [];
      for (const s of x.e.st || []) { if (s.nuevo) delete s.nuevo; else if (!s.propio) s.turnos--; }
      ticking = true; expire(x, parts); ticking = false;
      if (parts.length) log(parts.join(" · ") + tag());
    }
    if (!pct || f.status !== "combat") return;
    for (const fid of crits) {
      const t = byId(fid);
      if (!t || !alive(t)) continue;
      rolls = [];
      const d = Math.floor(Math.max(0, int(rules.reducM, { A: D(x.e), B: D(t.e), DMG: Math.floor(dealt * pct / 100) })) * toughness(t, { id: "", name: "", tipo: "magico", elem: "electricidad" }));
      fx("attack", { ...visual({ elem: "electricidad", name: "Gato espiritual" }), from: x.fid, to: t.fid, magic: true });
      log("El gato espiritual de " + x.e.name + " dispara 5 proyectiles: " + t.e.name + " recibe " + d + " de daño mágico (electricidad)" + hurt(t, d, { from: x.fid }));
    }
    if (crits.length) checkEnd();
  }
  // Golpe que un estado repite cada turno (el Gigante de Fuego).
  function pulse(x, s) {
    if (!s) return;
    s.paso = (s.paso || 0) + 1;
    const a = { ...COMUN, id: "pulso", ...s.golpe_turno }, t = targetsFor(x, a).find((y) => !field || field.cross(x, y));
    if (t) strike(x, a, t, { PASO: s.paso });
  }
  // Al empezar su turno los estados hacen lo suyo. Devuelve true si pierde el turno.
  function tickStates(x) {
    const e = x.e, A = D(e), parts = [], relief = traits(e, "alivia");
    rolls = [];
    ticking = true;
    let skip = null;
    S.zones = S.zones.filter((z) => z.de !== x.fid || S.round < z.hasta);
    for (const h of S.tarde.filter((k) => k.fid === x.fid && k.ronda <= S.round)) parts.push("el ataque desaparecido reaparece: −" + h.dmg + " PV" + hurt(x, h.dmg, { from: h.de }));
    S.tarde = S.tarde.filter((k) => k.fid !== x.fid || k.ronda > S.round);
    for (const s of [...(e.st || [])]) {
      if (e.dead) break;
      if (s.mantiene) {
        if (e.cur.pma < s.mantiene.mana) { s.turnos = 0; parts.push("no le queda maná para " + s.nombre); continue; }
        e.cur.pma -= s.mantiene.mana;
        parts.push(s.nombre + ": −" + s.mantiene.mana + " maná");
        s.mantiene.mana += s.mantiene.sube || 0;
      }
      const pt = s.por_turno || {}, ease = relief.filter((r) => norm(s.nombre).includes(r.estado)).reduce((t, r) => t * (1 - r.pct / 100), 1);
      const d = Math.floor(Math.max(0, int(pt.dano || "0", { A, B: A })) * ease), h = Math.max(0, int(pt.curar || "0", { A, B: A }));
      if (d) parts.push(s.nombre + ": −" + d + " PV" + hurt(x, d));
      if (h) parts.push(s.nombre + ": +" + heal(x, h) + " PV");
      if (pt.mana) e.cur.pma = Math.max(0, Math.min(A.PMA, e.cur.pma + pt.mana));
      if (pt.energia > 0) energize(x, pt.energia); else if (pt.energia) e.cur.pe = Math.max(0, e.cur.pe + pt.energia);
      if (s.crece && pt.dano) pt.dano = String(Number(pt.dano) + s.crece);
      if (s.crecen) s.senuelos = Math.min(64, s.senuelos * 2);
      if (s.secuencia) { perform(s.secuencia[s.paso || 0], byId(s.de) || x, x, { dmg: 0 }, parts); s.paso = (s.paso || 0) + 1; }
      if (s.golpe_turno && !e.dead) pulse(x, s);
      if (s.libera && chance(s.libera)) { s.turnos = 0; parts.push("se suelta"); }
      else if (s.propio) s.turnos--;
      if (s.pierde_turno && s.turnos > 0) skip = s.nombre;
    }
    if (!e.dead) expire(x, parts);
    if (!e.dead) {
      for (const t of traits(e, "tormenta")) if (S.ambiente.includes("tormenta") || S.zones.some((z) => z.nombre === "Tormenta" && within(z, x))) { e.torm = (e.torm || 0) + 1; parts.push("la tormenta lo fortalece (+" + t * e.torm + " %)"); }
      const dread = S.fighters.find((y) => alive(y) && y.side !== x.side && traits(y.e, "terror").some((t) => near(x, y, t.radio)));
      if (dread && !e.objeto) {
        e.terror = (e.terror || 0) + 1;
        const steps = traits(dread.e, "terror")[0].etapas, now = steps.filter(([n]) => e.terror >= n).at(-1)[1];
        drop(x, (s) => steps.some(([, n]) => n === s.nombre));
        if (!immune(x, now)) { giveSt(x, { nombre: now, turnos: 2, malo: true }, 0, dread); if (steps.some(([n]) => n === e.terror)) parts.push("siente " + now.toLowerCase() + " ante " + dread.e.name); }
      }
      parts.push(...runEfectos(effectsOf(x), "inicio_turno", x, x));
      for (const z of [...S.zones]) if (!e.dead) parts.push(...zoneTurn(z, x));
    }
    ticking = false;
    if (parts.length) log(e.name + ": " + parts.filter(Boolean).join(" · ") + tag());
    if (skip && !e.dead) log(e.name + " pierde el turno (" + skip + ")");
    return !!skip || e.dead;
  }

  // Iniciativa: empieza la más alta; los empates se deciden con 1d20. En una emboscada, vale el doble el primer turno.
  function newRound() {
    S.round++;
    rolls = [];
    S.zones = S.zones.filter((z) => z.hasta >= S.round);
    for (const y of S.fighters) if (y.e.hasta && S.round >= y.e.hasta && alive(y)) { y.e.dead = true; y.e.cur.pv = 0; fx("fall", { to: y.fid }); log(y.e.name + " se desvanece"); }
    const live = S.fighters.filter(alive);
    const ini = new Map(live.map((x) => [x.fid, Number(ev(rules.iniciativa, { A: D(x.e) })) * (S.round === 1 && S.emboscada && (S.emboscada === x.side || traits(x.e, "sin_emboscada").length) ? 2 : 1)]));
    const tie = new Map(live.map((x) => [x.fid, live.some((y) => y !== x && ini.get(y.fid) === ini.get(x.fid)) ? 1 + crypto.randomInt(20) : 0])), luck = new Map(live.map((x) => [x.fid, crypto.randomInt(1e6)]));
    live.sort((a, b) => ini.get(b.fid) - ini.get(a.fid) || tie.get(b.fid) - tie.get(a.fid) || luck.get(b.fid) - luck.get(a.fid));
    S.order = live.map((x) => x.fid);
    S.turn = -1;
    if (S.round === 1) S.primero = S.order[0];
    for (const x of live) {
      const d = D(x.e);
      x.e.cur.pa = Math.floor(d.PA);
      x.e.cur.pm = Math.floor(d.PM);
      delete x.e.debe;
    }
    S.decl = {};
    log("Ronda " + S.round + ". Iniciativa: " + live.map((x) => x.e.name + " " + Math.floor(ini.get(x.fid)) + (tie.get(x.fid) ? " (empate, 1d20: " + tie.get(x.fid) + ")" : "")).join(", ") + tag());
  }

  // Pasa al siguiente luchador vivo (aplicando sus estados); empieza otra ronda si hace falta.
  function advance(stopAtRoundEnd = false) {
    for (let guard = 0; guard < 500 && f.status === "combat"; guard++) {
      endTurn(byId(S.order[S.turn]));
      if (f.status !== "combat") break;
      if (++S.turn >= S.order.length) {
        if (stopAtRoundEnd) return "round";
        newRound();
        S.turn = 0;
      }
      const x = byId(S.order[S.turn]);
      if (!alive(x)) continue;
      const lost = tickStates(x);
      S.perdido = lost ? x.fid + "/" + S.round : null;
      checkEnd();
      if (f.status !== "combat") break;
      if (lost || x.e.objeto) { if (S.pending.length) return "turn"; continue; }
      S.plan = x.side === "B" && !x.seat ? aiPlan(x) : null;
      return "turn";
    }
    return "end";
  }

  function checkEnd() {
    if (f.status !== "combat") return;
    // Quien sigue en pie a 0 PV gastando energía y maná («aferra») cae al quedarse sin ninguno,
    // también si los gastó él mismo en una habilidad y no por un golpe.
    for (const x of S.fighters) if (alive(x) && x.e.cur.pv <= 0 && x.e.cur.pe + x.e.cur.pma <= 0 && traits(x.e, "aferra").length) log(x.e.name + " se queda sin energía ni maná" + hurt(x, 0, { quiet: true }));
    const sideAlive = (s) => S.fighters.some((x) => x.side === s && alive(x) && !x.e.objeto);
    if (sideAlive("A") && sideAlive("B")) return;
    for (const x of S.fighters) { if (x.e.st?.length) rescale(x, () => { x.e.st = x.e.st.filter(duradero); }); x.e.cur.pv = Math.min(x.e.cur.pv, D(x.e).PV); }
    S.pending = []; S.zones = []; S.tarde = [];
    S.plan = null;
    // Entre jugadores no hay «victoria del grupo»: gana el bando que queda en pie.
    if (S.pvp) {
      const won = sideAlive("A") ? "A" : sideAlive("B") ? "B" : null;
      f.status = "loot";
      S.ganan = won;
      rollLoot();
      log(won ? "Termina el enfrentamiento: ganan " + S.fighters.filter((x) => x.side === won && !x.summon && !x.e.objeto).map((x) => x.e.name).join(", ") + "." : "Termina el enfrentamiento: no queda nadie en pie.");
    } else if (!sideAlive("B")) {
      f.status = "loot";
      rollLoot();
      log("¡Victoria! " + (S.loot.length ? "Botín: " + S.loot.map((l) => l.nombre + " ×" + l.cant).join(", ") + ". Marquen lo que quieren." : "No soltaron nada."));
    } else {
      f.status = "loot";
      S.loot = [];
      S.defeat = true;
      log("Derrota: no queda nadie del grupo en pie.");
    }
  }

  // El DM detiene la pelea: nadie muere por eso y no hay botín de quien sigue en pie.
  function truce() {
    for (const x of S.fighters) if (x.e.st?.length) rescale(x, () => { x.e.st = x.e.st.filter(duradero); });
    Object.assign(S, { pending: [], zones: [], tarde: [], plan: null, loot: [], tregua: true });
    f.status = "loot";
  }

  function rollLoot() {
    S.loot = [];
    for (const x of S.fighters.filter((y) => y.side === "B" && y.creature && !y.fled && !y.summon)) {
      const cr = lore.creatures.get(x.creature);
      for (const l of cr?.loot || []) {
        if (crypto.randomInt(10000) >= l.probabilidad * 100) continue;
        const cant = l.max > l.cantidad ? l.cantidad + crypto.randomInt(l.max - l.cantidad + 1) : l.cantidad;
        const coin = /^monedas?\s+de\s+(\w+)/i.exec(l.objeto.normalize("NFD").replace(/[̀-ͯ]/g, ""));
        const value = coin && { cobre: 1, bronce: 1, plata: 100, oro: 10000, platino: 1e6 }[coin[1].toLowerCase()];
        if (value) { S.loot.push({ uid: uid(), nombre: l.objeto, cant, money: value * cant, votes: [] }); continue; }
        const item = findItemByName(lore, l.objeto) || findItemByName(lore, l.objeto + " de " + cr.nombre);
        S.loot.push({ uid: uid(), nombre: item?.nombre || l.objeto, item: item?.id ?? null, img: item?.img || "", rareza: item?.rareza || l.rareza, cant, prob: l.probabilidad, votes: [] });
      }
    }
  }

  function spawn(cr, name, side, extra = {}) {
    const nivel = extra.nivel ?? cr.nivel;
    const e = {
      name, img: cr.img || "", sprite: cr.sprite || null, raza: cr.raza || "", nivel, stats: extra.stats || cr.stats, bonos: [], st: [],
      abilities: [...(cr.habilidades || []).filter((h) => !h.pasiva), { ...BASIC, base: basico(nivel) }], pasivas: cr.pasivas || [],
      res: (cr.resistencias || []).join(", "), deb: (cr.debilidades || []).join(", "), inm: (cr.inmunidades || []).join(", "),
      dadosEsq: cr.dadosEsq || 1, mult: cr.recursos_mult || 1, dead: false
    };
    const d = D(e);
    e.cur = { pv: d.PV, pma: d.PMA, pe: d.PE, pa: 0, pm: 0 };
    return { fid: uid(), side, radio: radioDe(cr), creature: cr.id, e, ...extra.meta };
  }

  // ---------- decisiones automáticas ----------
  const baseOf = (a) => (a.carga ? a.carga.dano : a.oleadas ? a.oleadas[0].base : a.base);
  // La mejor acción para un enemigo: cura si un aliado está bajo; si no, el mayor daño al más débil.
  // En el mapa cuenta con sus PM: se acerca lo justo para llegar o, si no llega a nadie, avanza hacia el grupo.
  function aiPlan(x) {
    const e = x.e, hp = (y) => y.e.cur.pv / Math.max(1, D(y.e).PV), known = new Map();
    let best = null;
    e.abilities.forEach((raw, i) => {
      if (raw.pasiva || raw.manual || raw.ia === false || blocked(e, raw) || !canPay(e, raw)) return; // «ia: false»: solo la usa el DM a mano
      // «abre»: lo que la criatura usa en cuanto tiene un rival a esas casillas (invocar, potenciarse, abrir una zona).
      if (raw.tipo === "invocacion" && S.fighters.length + (raw.cantidad || 1) > MAX_FIGHTERS) return;
      if (raw.abre && raw.lado === "yo") {
        if (S.fighters.some((y) => y.side !== x.side && alive(y) && near(x, y, raw.abre)) && !(best?.score >= 900)) best = { ab: i, target: x.fid, score: 900, to: null, self: true, quieto: true };
        return;
      }
      const a = shape(x, raw);
      let valid = targetsFor(x, a, { anywhere: true }), posts = null;
      if (field && a.lado !== "yo" && valid.length) {
        const key = [a.lado, rangeOfAbility(a), guarda(a), !!a.sin_linea, !!a.carga?.recta, a.carga ? i : ""].join();
        if (!known.has(key)) known.set(key, postsFor(x, a, valid));
        posts = known.get(key);
        valid = valid.filter((y) => posts.has(y.fid));
      }
      if (!valid.length) return;
      let t, score;
      if (a.tipo === "cura") { t = valid.filter((y) => hp(y) < 0.6).sort((p, q) => hp(p) - hp(q))[0]; score = 1000; }
      else {
        t = [...valid].sort((p, q) => p.e.cur.pv - q.e.cur.pv)[0];
        try { score = evaluate(baseOf(a), { A: D(e), B: D(t.e), N: 1 }) * (["todos", "fila"].includes(a.objetivo) ? valid.length : 1); } catch { score = 1; }
      }
      if (t && (!best || score > best.score)) best = { ab: i, target: t.fid, score, to: posts ? spot(posts.get(t.fid)) : null, self: a.lado === "yo" };
    });
    if (best) return { ab: best.ab, target: best.target, to: best.quieto ? null : best.self ? closer(x) : best.to };
    const to = closer(x);
    return to && { ab: null, target: null, to };
  }

  // Esquivar es para casos de vida o muerte (Diana): cuando el golpe dejaría al objetivo a 0 PV, y una vez por pelea.
  // Las razas que viven de esquivar conservan su habilidad: Usagi y Hebi siempre, Neko's ante el primer ataque de cada enemigo.
  const deadly = (p, t) => Math.floor(p.final * toughness(t, p.a || null)) - (t.e.st || []).reduce((n, s) => n + (s.escudo > 0 ? s.escudo : 0), 0) >= t.e.cur.pv;
  function agile(p, t) {
    const e = t.e, met = e.atacado?.[p.atk];
    return traits(e, "esq").length > 0 || (e.pasivas || []).some((k) => (k.efectos || []).some((y) => y.cuando === "al_esquivar")) || (traits(e, "esq_primera").length > 0 && (met === undefined || (!!p.uso && met === p.uso)));
  }
  function canDodge(p) {
    const t = byId(p.tgt);
    return alive(t) && (agile(p, t) || (!t.e.esquivo && deadly(p, t)));
  }
  // Esquivar compensa si el daño esperado al intentarlo es menor que recibir el golpe con defensa.
  function aiDodge(p) {
    const t = byId(p.tgt), A = D((byId(p.atk) || t).e), B = D(t.e);
    if (deadly(p, t)) return true; // no hay nada que perder
    let meta;
    try { meta = evaluate(rules.esquivaMeta, { A, B, DMG: p.bruto }); } catch { return false; }
    const bonus = Math.floor(B.ESQ / 10), k = Math.max(1, ...traits(t.e, "esq")), need = meta / k - bonus;
    const one = Math.min(1, Math.max(0, (100 - need) / 100)), pDodge = 1 - (1 - one) ** (t.e.dadosEsq || 1);
    return (1 - pDodge) * (p.lleno ?? p.bruto) < p.final;
  }

  // ---------- usar una habilidad ----------
  // A quiénes alcanza un golpe dirigido a «chosen».
  function area(x, a, chosen, valid) {
    const side = (y) => alive(y) && (a.amigos ? y !== x : a.lado === "aliado" ? y.side === x.side : a.lado === "cualquiera" ? y.side === chosen.side : y.side !== x.side);
    let l;
    if (a.estalla) l = S.fighters.filter((y) => side(y) && (y === chosen || !field || (a.cuadro ? field.square(chosen, y) : near(chosen, y, a.estalla))));
    else switch (a.objetivo) {
      case "linea": l = valid.filter((y) => y === chosen || (a.ancho > 1 ? field?.band(x, chosen, y, (a.ancho - 1) / 2) : field?.aligned(x, chosen, y))); break;
      case "cono": l = valid.filter((y) => y === chosen || field?.cone(x, chosen, y)); break;
      case "cruz": l = field ? valid.filter((y) => field.cross(x, y)) : [chosen]; break;
      case "todos": case "fila": l = a.amigos ? S.fighters.filter((y) => side(y) && (!field || field.reaches(x, y, rangeOfAbility(a)))) : valid; break;
      default: l = [chosen];
    }
    if (a.max) { const n = Math.max(1, Math.floor(ev0(a.max, { A: D(x.e) }))); l = [chosen, ...l.filter((y) => y !== chosen).sort((p, q) => gap(x, p) - gap(x, q))].slice(0, n); }
    return l;
  }
  const dealt = (x, a, dmg) => { for (const r of traits(x.e, "reserva")) if (r.hace && fits({ elem: r.elem }, a)) bank(x, r.nombre, dmg * r.hace / 100); };

  // Reparte los golpes de una habilidad ya pagada. Los ataques que conectan quedan pendientes de la decisión de esquivar.
  function strike(x, a, chosen, { crit = false, N = 1, PASO = 1, k = 1, again = false, list = null } = {}) {
    const e = x.e, attack = a.lado !== "aliado" && a.lado !== "yo" && ATAQUES.includes(a.tipo), act0 = active(x);
    if (attack) {
      for (const { m } of act0) if (m.vuelve && a.tipo === m.vuelve.de) a = { ...a, tipo: m.vuelve.a, elem: [a.elem, m.vuelve.elem].filter(Boolean).join(",") };
      if (isBasic(a) && flag(e, "empuna")) a = { ...a, portada: true };
    }
    const valid = targetsFor(x, a), A = D(e), F = a.tipo === "magico" ? "M" : "F", mix = a.tipo === "mixto", avg = (p, q) => Math.floor((p + q) / 2);
    if (mix) A.ATKF = avg(A.ATKF, A.ATKM);
    let times = typeof a.golpes === "string" ? Math.max(1, int(a.golpes, { A, B: D(chosen.e), N })) : a.golpes || 1;
    if (a.mana_golpe) { times = Math.min(times, Math.floor(e.cur.pma / a.mana_golpe)); e.cur.pma -= times * a.mana_golpe; }
    const hits = a.oleadas ? a.oleadas.flatMap((w) => area(x, a, chosen, valid).filter((t) => near(x, t, w.alcance)).map((t) => ({ t, base: w.base })))
      : Array.from({ length: times }, (_, i) => (a.objetivo === "aleatorio" ? (valid.length ? [pick(valid)] : []) : list ? [list[i % list.length]] : area(x, a, chosen, valid))).flat().map((t) => ({ t, base: a.centro && t === chosen ? a.centro : baseOf(a) }));
    if (!hits.length) { fx("cast", { ...visual(a), from: x.fid, to: x.fid }); log(e.name + " usa " + a.name + ", pero no alcanza a nadie"); return; }

    let RES = 0;
    if (a.reserva) { RES = Math.floor((e.reservas?.[a.reserva] || 0) * (a.parte ?? 100) / 100); e.reservas[a.reserva] -= RES; }
    const boost = melee(a) ? (e.st || []).filter((s) => s.dano_cac) : [], els = [...elems(a.elem), ...boost.map((s) => norm(s.elem_cac))];
    let power = 1, pierce = 0, pure = a.tipo === "verdadero" ? 100 : a.verdadero || 0, extra = 0, opener = 1, honest = 1, miss = 0;
    if (attack) {
      const next = (e.st || []).filter((s) => s.siguiente != null || s.verdadero), by = new Map();
      for (const s of next) { by.set(s.nombre, (by.get(s.nombre) || 0) + (s.siguiente || 0)); pure = Math.max(pure, s.verdadero || 0); extra += s.extra || 0; }
      if (next.length) drop(x, (s) => next.includes(s));
      power = k * (crit ? 2 : 1) * boost.reduce((m, s) => m * (1 + s.dano_cac / 100), 1) * factor(x, "dano", { ...a, elem: els.join(",") }, duel(x, a, [...new Set(hits.map((h) => h.t))])) * [...by.values()].reduce((m, p) => m * (1 + p / 100), 1) * (a.eficacia ?? 100) / 100;
      for (const { m } of act0) {
        for (const c of arr(m.penetra)) if (fits(c, a)) pierce += c.pct;
        if (m.verdadero_pct) pure = Math.max(pure, m.verdadero_pct);
        if (m.falla) miss = 1 - (1 - miss) * (1 - m.falla / 100);
      }
      pierce = Math.min(100, pierce + (a.penetra?.pct || 0));
      if (!e.estrenado) {
        e.estrenado = true;
        power *= 1 + (traits(e, "estreno")[0] || 0) / 100;
        const first = traits(e, "primer")[0], sneak = traits(e, "sorpresa")[0], lead = first && S.primero === x.fid && S.round === 1, trap = sneak && S.emboscada === x.side && S.round === 1;
        opener = lead && trap ? first + sneak : lead ? first : trap ? sneak : 1;
        honest = lead ? first : 1; // contra quien es inmune a emboscadas (Neko) no cuenta la sorpresa
      }
      const tails = a.racial && flag(e, "colas");
      if (tails) { power *= 2 * tails.colas; drop(x, (s) => s === tails); }
      if (a.reparte_dano) RES = Math.floor(RES / hits.length);
    }
    const uso = uid(), mini = { id: a.id, clave: a.clave, codigo: a.codigo, name: a.name, tipo: a.tipo, rango: a.rango, rareza: nivelRareza(a.rareza), elem: els.join(","), alcance: rangeOfAbility(a), cac: !!a.cac, portada: a.portada, lado: "enemigo", area: !!(a.estalla || a.oleadas || ["todos", "fila", "linea", "cono", "cruz"].includes(a.objetivo)) };
    const results = hits.map(({ t, base }, i) => {
      const B = D(t.e);
      if (a.tipo === "cura") return { t, heal: Math.max(0, int(a.base, { A, B, N })) * (crit ? 2 : 1) };
      if (!attack) return { t, efecto: true };
      if (miss && chance(miss * 100)) return { t, miss: "no acierta" };
      if (a.dif > 0 && !ev(rules["golpe" + F], { A, B, DIF: a.dif })) return { t, miss: "falla (dificultad " + a.dif + ")" };
      if (mix) B.DEFF = avg(B.DEFF, B.DEFM);
      B.DEFF *= 1 - pierce / 100; B.DEFM *= 1 - pierce / 100;
      const BASE = ev(base, { A, B, N, RES, PASO });
      let bruto = Math.max(0, int(a.tipo === "verdadero" ? "BASE" : rules["bruto" + F], { A, B, BASE }));
      let final = Math.max(0, int(rules["reduc" + F], { A, B, DMG: bruto })), nota = "";
      if (pure) final = Math.floor(bruto * pure / 100 + final * (1 - pure / 100));
      // Sin porcentaje escrito, resistir es la mitad y ser débil el doble.
      const suyas = (list) => defensas(list).filter((d) => afecta(d, a.tipo, els)), res = suyas(t.e.res);
      if (suyas(t.e.inm).length) { bruto = final = 0; nota = " (inmune)"; }
      else {
        const k = res.reduce((m, d) => m * (1 - Math.min(100, d.pct ?? 50) / 100), 1) * (suyas(t.e.deb).length ? 2 : 1);
        if (k !== 1) { bruto = Math.floor(bruto * k + 1e-9); final = Math.floor(final * k + 1e-9); nota = k < 1 ? " (resiste)" : " (¡débil!)"; }
      }
      const p = power * (crit && defensas(t.e.inm).some((d) => d.elems.includes("critico")) ? 0.5 : 1) * (i ? 1 : traits(t.e, "sin_emboscada").length ? honest : opener), plus = i ? 0 : extra;
      return { t, bruto, final: Math.floor(final * p) + plus, lleno: Math.floor(bruto * p) + plus, nota };
    });
    const tipo = els.join("/") || { F: "físico", M: "mágico" }[F], parts = [], seen = new Set();
    for (const o of results) {
      // «Al usar» ocurre una vez por objetivo (y una sola si recae en quien la usa), por muchos golpes que dé.
      const te = o.t.e, first = !seen.size && !again, twice = seen.has(o.t.fid), opt = { a, skip: (ef) => (ef.a === "yo" ? !first : twice) };
      seen.add(o.t.fid);
      if (o.efecto) { fx("cast", { ...visual(a), from: x.fid, to: o.t.fid }); parts.push(...runEfectos(a.efectos, "al_usar", x, o.t, opt), ...runEfectos(a.efectos, "al_golpear", x, o.t, { a })); continue; }
      parts.push(...runEfectos(a.efectos, "al_usar", x, o.t, opt));
      if (o.heal != null) { const n = heal(o.t, o.heal, x.fid, visual(a)); if (te.cur.pv > 0) te.dead = false; parts.push(te.name + " +" + n + " PV"); }
      else if (o.miss) { fx("miss", { ...visual(a), from: x.fid, to: o.t.fid }); parts.push(te.name + ": " + o.miss); }
      else {
        const ataque = { ...visual(a), from: x.fid, to: o.t.fid, magic: F === "M", fuerte: !!(crit || a.fuerte), distancia: a.alcance > 1 && !a.cac };
        // Las torretas presentan cada disparo al resolverlo, junto a su daño real tras defensas.
        if (!x.e.torreta) fx("attack", ataque);
        S.pending.push({ ...(x.e.torreta ? { disparo: ataque } : {}), atk: x.fid, tgt: o.t.fid, ab: a.name, uso, a: mini, bruto: o.bruto, lleno: o.lleno, final: o.final, crit, tipo, ef: (a.efectos || []).filter((y) => y.cuando === "al_golpear"), ...(a.empuja ? { empuja: a.empuja } : {}) });
        parts.push(te.name + ": " + o.lleno + " de daño bruto " + tipo + o.nota + " (" + o.final + " tras defensa)");
      }
    }
    const how = again ? " (se repite)" : a.objetivo === "aleatorio" ? " (" + hits.length + " golpes al azar)" : ["todos", "fila"].includes(a.objetivo) ? " (a todos)" : times > 1 ? " (" + times + " golpes" + (list?.length > 1 ? " repartidos" : "") + ")" : "";
    const shown = power * opener;
    log(e.name + " usa " + a.name + how + (crit ? " · ¡CRÍTICO!" : "") + (attack && Math.abs(shown - 1) > .001 ? " · daño ×" + +shown.toFixed(2) : "") + ": " + (parts.filter(Boolean).join(" · ") || "hecho") + tag());
  }

  function use(x, abIndex, targetFid, { ran = 0, at = null, otros = null, cant = null } = {}) {
    const e = x.e, raw = e.abilities[abIndex] || fail("Esa habilidad no existe.");
    if (raw.pasiva) fail(raw.name + " es pasiva: funciona sola.");
    const a = shape(x, raw, cant), why = blocked(e, a);
    if (why) fail(why);
    const N = a.gasta_pm ? e.cur.pm : Math.max(1, ran), c = cost(x, a, N), key = claveDe(a);
    if (e.cur.pa < c.pa) fail("No te alcanzan los PA.");
    if (e.cur.pm < Math.max(c.pm, a.gasta_pm ? a.minimo_pm || 1 : 0)) fail("No te alcanzan los PM.");
    if (e.cur.pma < Math.max(c.mana, a.mana_golpe || 0)) fail("No te alcanza el maná.");
    if (e.cur.pe < c.en) fail("No te alcanza la energía.");
    if (c.vida && e.cur.pv <= c.vida) fail("No te quedan PV para pagarla.");
    if (a.item && (e.used[a.item] || 0) >= (a.cant ?? Infinity)) fail("Ya no te quedan más.");
    // Casilla elegida para lo que invoca: se comprueba antes de tirar y de pagar.
    if (!summons(a)) at = null;
    if (at && !field?.spots(x).some((s) => s.x === at.x && s.y === at.y)) fail("No puedes colocarlo en esa casilla.");
    rolls = [];
    const pay = () => {
      e.cur.pa -= c.pa; e.cur.pm = a.gasta_pm ? 0 : e.cur.pm - c.pm; e.cur.pma -= c.mana; e.cur.pe -= c.en; e.cur.pv -= c.vida;
      if (a.item) e.used[a.item] = (e.used[a.item] || 0) + 1;
      if (a.recarga) (e.cd ||= {})[key] = S.round + a.recarga;
      if (a.usos) (e.usos ||= {})[key] = (e.usos[key] || 0) + 1;
      if (a.dias) spend(e, key, a.dias);
      if (a.cargas) raw.cargas--;
      if (a.requiere_reserva) e.reservas[a.requiere_reserva]--;
      if (a.requiere && !a.conserva) { const s = like(e, a.requiere); drop(x, (y) => y === s); }
    };
    // Tirada universal: 1 falla (y gasta la acción), 20 duplica. Todo puede fallar (Diana): también invocar, beber una poción o lo que resuelve el DM.
    const roll = Number(ev(rules.tirada || "d(20)", { A: D(e) })), crit = roll === 20;
    const fumble = () => { pay(); fx("miss", { ...visual(a), from: x.fid, to: targetFid || x.fid }); log(e.name + " usa " + a.name + " y falla: sacó un 1" + tag()); };
    if (a.tipo === "invocacion") {
      const cr = [...lore.creatures.values()].find((k) => k.nombre.toLowerCase() === String(a.invoca).toLowerCase()) || fail("«" + (a.invoca || "?") + "» no está en el bestiario.");
      const n = a.cantidad || 1;
      if (S.fighters.length + n > MAX_FIGHTERS) fail("Ya no caben más en la pelea.");
      if (roll === 1) return fumble();
      pay();
      fx("cast", { ...visual(a), from: x.fid, to: x.fid });
      join(x, Array.from({ length: n }, () => spawn(cr, cr.nombre + " de " + e.name, x.side)).map((y) => (crit ? doubled(y) : y)), at);
      return log(e.name + " usa " + a.name + (crit ? " · ¡CRÍTICO! El doble de fuerte" : "") + ": invoca " + (n > 1 ? n + "× " : "") + cr.nombre + tag());
    }
    if (a.tipo === "consumo") {
      if (roll === 1) return fumble();
      const d = D(e), before = { ...e.cur }, k = crit ? 2 : 1;
      pay();
      e.cur.pv = Math.min(d.PV, e.cur.pv + a.restore.pv * k);
      e.cur.pma = Math.min(d.PMA, e.cur.pma + a.restore.pma * k);
      energize(x, a.restore.pe * k);
      if (e.cur.pv > 0) e.dead = false;
      const got = [["PV", e.cur.pv - before.pv], ["maná", e.cur.pma - before.pma], ["energía", e.cur.pe - before.pe]].filter(([, v]) => v).map(([k, v]) => "+" + v + " " + k);
      fx("heal", { ...visual(a), to: x.fid, from: x.fid, amount: e.cur.pv - before.pv });
      return log(e.name + " " + a.name.replace(/^Usar/, "usa") + (crit ? " · ¡CRÍTICO!" : "") + (got.length ? ": " + got.join(", ") : " (ya estaba al máximo)"));
    }
    if (a.manual || a.crea || a.zona) {
      if (roll === 1) return fumble();
      pay();
      fx("cast", { ...visual(a), from: x.fid, to: x.fid });
      watch(x, a);
      if (a.manual) return log(e.name + " usa " + a.name + (crit ? " · ¡CRÍTICO!" : "") + ". " + (a.nota || "Lo aplica el DM."));
      if (a.zona) { log(e.name + " usa " + a.name + ". " + openZone(x, a) + tag()); return checkEnd(); }
      const [other, per] = a.crea.cantidad_por || [], n = Math.min(room(x, a), a.crea.cantidad ? Math.max(1, int(a.crea.cantidad, {})) : per ? Math.max(1, Math.floor(mineOf(x, other).filter(alive).length / per)) : 1);
      const news = Array.from({ length: n }, () => forge(x, a));
      if (traits(e, "clona").length) news.push(...news.slice(0, Math.max(0, MAX_FIGHTERS - S.fighters.length - n)).map(() => forge(x, a, true)));
      if (crit) news.forEach(doubled);
      join(x, news, at);
      return log(e.name + " usa " + a.name + (crit ? " · ¡CRÍTICO! El doble de fuerte" : "") + ": " + news.map((y) => y.e.name + " (" + y.e.cur.pv + " PV)").join(", ") + tag());
    }
    const valid = targetsFor(x, a);
    if (!valid.length) fail(a.name + (field ? " no alcanza a nadie desde ahí." : " no tiene a quién llegar."));
    let chosen = a.lado === "yo" || a.objetivo === "aleatorio" ? valid[0] : byId(targetFid);
    if (!chosen || !valid.includes(chosen)) fail(a.name + " no llega a ese objetivo.");
    if (roll === 1) return fumble();
    const lost = a.lado === "enemigo" && flag(e, "desvario");
    if (lost) {
      const r = rangeOfAbility(a), all = S.fighters.filter((y) => y !== x && alive(y) && (!field || field.reaches(x, y, r)));
      const to = lost.desvario === "cercano" ? all.sort((p, q) => gap(x, p) - gap(x, q))[0] : all.length && pick(all);
      if (to && to !== chosen) { log(e.name + " tiene " + lost.nombre + ": ataca " + DESVIO[lost.desvario] + ", a " + to.e.name); chosen = to; }
    }
    pay();
    watch(x, a);
    if (a.tabla) {
      const parts = [];
      fx("cast", { ...visual(a), from: x.fid, to: chosen.fid });
      table(a.tabla, x, chosen, { dmg: 0, a }, parts);
      if (a.domina && int("d(10)", {}) === 1) parts.push(giveSt(x, { nombre: "Dominado por el demonio", turnos: 5, malo: true, desvario: "azar" }));
      log(e.name + " usa " + a.name + ": " + parts.filter(Boolean).join(" · ") + tag());
      return checkEnd();
    }
    // Un golpe desviado puede caer sobre un aliado: ahí vale para cualquiera.
    const real = chosen.side === x.side && a.lado === "enemigo" ? { ...a, lado: "cualquiera", objetivo: "uno" } : a;
    // Golpes que se reparten entre varios objetivos elegidos: por turnos, empezando por el primero.
    const group = () => { const l = a.reparte_golpes && !lost ? [chosen, ...arr(otros).map(byId).filter((y) => y !== chosen && valid.includes(y))].filter(alive) : []; return l.length ? [...new Set(l)] : null; };
    // Varias armas en un mismo uso: cada una es su propio ataque y siguen repartiéndose entre los elegidos.
    const volley = () => {
      let k = 0;
      for (const { nombre, ...arma } of a.salvas) {
        const l = group();
        strike(x, { ...real, ...arma, name: nombre }, chosen, { crit, N, list: l && l.map((_, i) => l[(i + k) % l.length]) });
        k += arma.golpes;
      }
    };
    if (a.salvas) volley();
    else strike(x, real, chosen, { crit, N, list: group() });
    for (const { m } of active(x)) if (m.repite && fits({ elem: m.repite.elem }, a) && alive(chosen)) {
      const r = 1 + crypto.randomInt(100);
      if (r > 100 - m.repite.prob) { rolls = []; strike(x, real, chosen, { crit, N, again: true, list: group(), k: m.repite.doble && r === 100 ? 2 : 1 }); }
    }
    if (a.se_inmola) { e.cur.pv = 0; e.dead = true; fx("fall", { to: x.fid }); }
    checkEnd();
  }

  // ---------- lo que ven los demás ----------
  // Guarda lo usado (para las copias) y lo que aprende una Ex-Machina al verlo.
  const learnable = (a) => !isBasic(a) && !isWeapon(a) && !a.item && a.tipo !== "consumo" && a.lado;
  function watch(x, a) {
    if (!learnable(a)) return;
    S.vistas = [...(S.vistas || []).filter((v) => v.a.name !== a.name || v.side !== x.side), { side: x.side, a: structuredClone(a) }].slice(-12);
    for (const z of S.fighters) if (z !== x && z.seat && alive(z) && traits(z.e, "aprende").length) study(z, a, "visto");
  }
  function study(z, a, how) {
    const key = a.codigo || "n:" + norm(a.name), e = z.e;
    if ((e.sabe || []).includes(key)) return;
    const n = (e.visto ||= {})[key] ||= { visto: 0, recibido: 0 };
    n[how]++;
    const rank = rankOf(a); // las suyas son de rango 4
    if (rank > 5 || !(n.recibido >= 3 || n.visto >= (ATAQUES.includes(a.tipo) ? 10 : 1))) return;
    (e.sabe ||= []).push(key);
    const full = MECANICAS[a.codigo] || a, eficacia = rank < 4 ? 100 : rank === 4 ? 90 : 50;
    (e.aprendido ||= []).push({ ...structuredClone(full), codigo: a.codigo, cargas: undefined, hasta: undefined, name: full.name.replace(" (copia)", ""), eficacia, aprendida: true });
    log("✦ " + e.name + " analiza y aprende «" + full.name + "» (eficacia " + eficacia + " %). La tendrá en su ficha al terminar la pelea");
  }

  // ---------- recibir o esquivar ----------
  function landed(p, t, dmg) {
    const af = byId(p.atk), te = t.e, parts = [], light = (te.st || []).filter((k) => k.fragil === "ataque"); // lo que este golpe interrumpe; no lo que él mismo provoca
    if (af && p.crit && !(af.e.crits ||= []).includes(t.fid)) af.e.crits.push(t.fid);
    if (af) {
      af.e.dealt = (af.e.dealt || 0) + dmg;
      dealt(af, p.a, dmg);
      parts.push(...runEfectos(p.ef, "al_golpear", af, t, { dmg, a: p.a }), ...runEfectos(effectsOf(af), "al_golpear", af, t, { dmg, a: p.a }));
      const song = traits(af.e, "canto_cura")[0];
      if (song && fits({ elem: ["sonido"] }, p.a)) for (const y of S.fighters) if (y.side === af.side && y !== af && alive(y) && chance(song)) parts.push(y.e.name + " +" + heal(y, dmg / 10, af.fid) + " PV");
    }
    if (traits(te, "aprende").length && t.seat && learnable(p.a)) study(t, p.a, "recibido");
    if (!te.dead) {
      if (traits(te, "adapta").length) { te.adapta ||= {}; te.adapta[p.a.tipo] = (te.adapta[p.a.tipo] || 0) + 1; }
      for (const s of te.st || []) if (s.ira) s.dano = { pct: Math.min(s.ira_max, (s.dano?.pct || 0) + s.ira) };
      for (const s of drop(t, (k) => light.includes(k))) parts.push("interrumpe " + s.nombre + " de " + te.name);
      if (af && alive(af)) {
        parts.push(...runEfectos(effectsOf(t), "al_recibir_golpe", t, af, { dmg, a: p.a }));
        const love = traits(te, "amor")[0];
        if (love && !(te.amados ||= []).includes(af.fid)) { te.amados.push(af.fid); perform([{ amor: love }], t, af, { dmg: 0 }, parts); }
      }
      if (p.empuja && af) shove(p, af, t, parts);
    }
    if (parts.length) log(parts.filter(Boolean).join(" · "));
  }
  function shove(p, af, t, parts) {
    const m = p.empuja, ctx = { A: D(af.e), B: D(t.e) };
    if (m.si && !ev(m.si, ctx) || m.prob && !chance(m.prob)) return;
    if (traits(t.e, "firme").length && ctx.A.FUE <= ctx.B.CON) return parts.push(t.e.name + " ni se mueve: " + af.e.name + " recibe " + p.lleno + " del impacto" + hurt(af, p.lleno, { from: t.fid }));
    const n = field ? field.push(af, t, m.n) : 0;
    if (n) { parts.push(t.e.name + " sale empujado " + n + (n > 1 ? " casillas" : " casilla")); drop(t, (s) => s.fragil === "control"); }
  }
  // Lo que puede pasarle a un golpe antes de hacer daño. Devuelve el daño que queda, o null si no llega a entrar.
  function guards(p, t, dmg) {
    const te = t.e, af = byId(p.atk), st = (k) => flag(te, k);
    const back = (n, text) => { n = Math.floor(n); log(te.name + " " + text + (af && alive(af) && n > 0 ? ": " + af.e.name + " recibe " + n + " de daño" + hurt(af, n, { from: t.fid }) : "") + tag()); return null; };
    let s;
    if ((s = st("senuelos")) && crypto.randomInt(s.senuelos + 1) < s.senuelos) { s.senuelos--; fx("dodge", { to: t.fid, from: p.atk }); log("El golpe destruye una copia de " + te.name + " (quedan " + s.senuelos + ")"); return null; }
    if ((s = st("desvia")) && p.a.alcance > 1 && !p.a.cac && (!p.a.area || s.desvia === "mayores" || !s.desvia_menores)) return back(0, "desvía el proyectil con " + s.nombre);
    // Escudo de Plástico: solo alcanza a ataques de hasta su rareza (sin rareza escrita cuentan como comunes).
    if (p.a.alcance > 1 && !p.a.cac && traits(te, "desvio").some((k) => (p.a.rareza || 0) <= k.rareza && chance(k.prob))) { fx("guard", { to: t.fid, from: p.atk }); return back(0, "desvía el proyectil con su escudo"); }
    if ((s = st("devora")) && s.ultimo !== S.round) { s.ultimo = S.round; return back(dmg, "devora el ataque y lo devuelve"); }
    if ((s = st("refleja"))) { if (--s.refleja <= 0) drop(t, (y) => y === s); return back(dmg, "refleja el ataque"); }
    if (traits(te, "glitch").some(chance)) { S.tarde.push({ fid: p.atk, de: t.fid, dmg, ronda: S.round + 1 }); log("El ataque desaparece: volverá contra " + (af?.e.name || "su autor") + " en su próximo turno"); return null; }
    const parry = traits(te, "parry")[0];
    if (parry && int("d(100)", {}) >= parry.desde) return back(dmg * parry.refleja / 100, "desvía el ataque");
    if (traits(te, "realidad").length) {
      const n = int("d(10)", {}), say = (m) => log("Realidad inestable (" + n + "): " + m);
      if (n === 2) say("todo brilla de colores, pero el golpe entra");
      if (n === 3) { say("daño doble"); dmg *= 2; }
      if (n === 4) { say(te.name + " se queda reflexionando y recibe el golpe sin defensa"); dmg = p.lleno; }
      if (n === 5) { say("el daño se vuelve curación: +" + heal(t, dmg, t.fid) + " PV"); return null; }
      if (n === 6) { say("mitad de daño"); dmg = Math.floor(dmg / 2); }
      if (n === 7) return back(dmg, "refleja el daño (realidad inestable, 7)");
      if (n === 8) { say("el ataque se anula"); return null; }
      if (n === 9) { const d = D(te), h = Math.floor(dmg / 2); te.cur.pma = Math.min(d.PMA, te.cur.pma + h); energize(t, h); say("el daño se vuelve +" + h + " de maná y energía"); return null; }
      if (n === 10) { back(dmg, "devuelve la habilidad entera"); if (af && alive(af)) { const out = runEfectos(p.ef, "al_golpear", t, af, { dmg, a: p.a }); if (out.length) log(out.join(" · ")); } return null; }
    }
    if ((s = (te.st || []).find((y) => y.impacto != null))) { dmg = Math.floor(dmg * s.impacto); drop(t, (y) => y === s); log(s.nombre + ": " + te.name + " recibe " + dmg); if (!dmg) return null; }
    if ((s = st("comparte"))) {
      const pal = byId(s.de), half = Math.floor(dmg / 2);
      drop(t, (y) => y === s);
      if (alive(pal) && pal !== t) { log(pal.e.name + " protege a " + te.name + " y recibe " + half + " de daño" + hurt(pal, half, { from: p.atk })); dmg -= half; }
    }
    return Math.max(0, Math.floor(dmg * toughness(t, p.a)));
  }
  function take(p, t, dmg, intro, outro, crit) {
    const n = guards(p, t, dmg);
    if (n === null) return;
    const loop = flag(t.e, "bucle");
    log(intro + n + outro + hurt(t, n, { from: p.atk, crit }) + tag());
    landed(p, t, n);
    if (loop && !t.e.dead) {
      drop(t, (s) => s === loop);
      for (let i = 0; i < loop.bucle && !t.e.dead; i++) log("Bucle de Daño: " + t.e.name + " vuelve a recibir " + n + hurt(t, n, { from: p.atk }));
    }
  }
  // Botas Excalibur: ¿puede devolver este ataque a distancia? Lo que cuesta y lo que devolvería.
  function counter(p) {
    const t = byId(p.tgt), af = byId(p.atk), a = t?.e.abilities.find((k) => k.contra);
    if (!a || !alive(t) || !alive(af) || af.side === t.side || !(p.a?.alcance > 1) || p.a.cac) return null;
    const c = cost(t, a), extra = p.a.rareza ? Math.abs(p.a.rareza - a.contra.rareza) : 0, vida = c.vida * (1 + extra);
    if (flag(t.e, "pierde_turno") || (t.e.usos?.[claveDe(a)] || 0) >= a.usos || t.e.cur.pa < c.pa || t.e.cur.pv <= vida) return null;
    const all = S.pending.filter((q) => q === p || q.uso && q.uso === p.uso && q.tgt === p.tgt), steps = field ? gap(t, af) : 0;
    return { a, pa: c.pa, vida, all, vuelve: Math.floor(all.reduce((n, q) => n + (q.lleno ?? q.bruto), 0) * (a.contra.pct + a.contra.casilla * steps) / 100) };
  }
  function kickBack(p, c) {
    const t = byId(p.tgt), af = byId(p.atk), e = t.e, key = claveDe(c.a);
    e.cur.pa -= c.pa; e.cur.pv -= c.vida; (e.usos ||= {})[key] = (e.usos[key] || 0) + 1;
    const roll = Number(ev(rules.tirada || "d(20)", { A: D(e) })), n = c.vuelve * (roll === 20 ? 2 : 1);
    if (roll === 1) { log(e.name + " usa " + c.a.name + " y falla: sacó un 1 (−" + c.vida + " PV)" + tag()); return false; }
    S.pending = S.pending.filter((q) => !c.all.includes(q));
    fx("attack", { ...visual(c.a), from: t.fid, to: af.fid });
    log(e.name + " usa " + c.a.name + (roll === 20 ? " · ¡CRÍTICO!" : "") + " (−" + c.vida + " PV) y devuelve el ataque: " + af.e.name + " recibe " + n + " de daño" + hurt(af, n, { from: t.fid }) + tag());
    checkEnd();
    return true;
  }

  // Resuelve el primer ataque pendiente: recibirlo con defensa o intentar esquivarlo.
  function react(esquivar) {
    if (esquivar === "contra") { const q = S.pending[0], c = counter(q); if (c && kickBack(q, c)) return; esquivar = false; }
    const p = S.pending.shift(), full = p.lleno ?? p.bruto, t = byId(p.tgt), te = t.e, af = byId(p.atk), at = (af || t).e;
    p.a ||= { id: "", name: p.ab, tipo: "fisico", elem: "", alcance: 1 };
    rolls = [];
    if (esquivar && !canDodge(p)) esquivar = false;
    if (esquivar && !agile(p, t)) te.esquivo = true; // gasta su esquiva de vida o muerte
    const met = te.atacado ||= {}, first = met[p.atk] === undefined || (p.uso && met[p.atk] === p.uso);
    met[p.atk] ??= p.uso || 0;
    if (p.disparo && !te.dead) fx("attack", p.disparo);
    if (te.dead) log(te.name + " ya había caído");
    else if (!esquivar) {
      fx("guard", { to:t.fid, from:p.atk });
      take(p, t, p.final, te.name + " recibe ", " de daño", p.crit);
    }
    else {
      const A = D(at), B = D(te), k = Math.max(1, ...traits(te, "esq")), wild = first ? Math.max(1, ...traits(te, "esq_primera")) : 1;
      let best = 0;
      for (let i = 0; i < (te.dadosEsq || 1); i++) {
        const v = Number(ev(rules.esquiva, { A, B })), natural = wild > 1 ? Number(/^d100=(\d+)$/.exec(rolls.at(-1) || "")?.[1] || 0) : 0;
        best = Math.max(best, (v + natural * (wild - 1)) * k);
      }
      const meta = ev(rules.esquivaMeta, { A, B, DMG: p.bruto });
      if (best > meta) {
        fx("dodge", { to: t.fid, from: p.atk });
        log(te.name + " esquiva (" + best + " > " + meta + ")" + tag());
        const out = af && alive(af) ? runEfectos(effectsOf(t), "al_esquivar", t, af, { a: p.a }) : [];
        if (out.length) log(te.name + " contraataca: " + out.join(" · "));
      } else take(p, t, full, te.name + " no logra esquivar (" + best + ", necesitaba más de " + meta + ") y recibe ", " sin defensa", true);
    }
    checkEnd();
  }

  function flee(x) {
    rolls = [];
    if (stuck(x)) return log(x.e.name + " no puede moverse: no logra huir");
    if (ev(rules.huida, { A: D(x.e) })) {
      unbind(x);
      x.fled = true;
      x.e.st = (x.e.st || []).filter(duradero);
      S.order = S.order.filter((y) => y !== x.fid);
      S.turn--;
      fx("flee", { to: x.fid });
      log(x.e.name + " logra huir" + tag());
      if (!S.pvp && !S.fighters.some((y) => y.side === "A" && alive(y) && !y.e.objeto)) {
        f.status = "loot"; S.loot = []; S.pending = []; S.fled = true;
        log("El grupo escapó de la pelea.");
      } else checkEnd();
    } else log(x.e.name + " intenta huir y no lo logra" + tag());
  }

  // Ejecuta los ataques pendientes cuyo objetivo no necesita decidir (enemigos o modo declarado).
  function settle(decide) {
    while (f.status === "combat" && S.pending.length) {
      const p = S.pending[0], t = byId(p.tgt);
      const choice = canDodge(p) || counter(p) ? decide(p, t) : false; // si no puede esquivar, no hay nada que decidir
      if (choice === null) return false;
      react(choice);
    }
    return true;
  }
  // Lo que de verdad quitaría el ataque pendiente, para enseñarlo antes de decidir.
  function preview(p) {
    const t = byId(p.tgt), k = toughness(t, p.a || null), c = counter(p);
    return { ...p, puede: canDodge(p), contra: c ? { nombre: c.a.name, vida: c.vida, vuelve: c.vuelve } : undefined, ef: undefined, a: undefined, mortal: deadly(p, t), unica: !agile(p, t), final: Math.floor(p.final * k), lleno: Math.floor((p.lleno ?? p.bruto) * k), quedan: S.pending.filter((q) => q.uso === p.uso && q.tgt === p.tgt).length };
  }

  // Perdió el turno al empezar y solo quedaban por resolver los golpes que salieron solos.
  const blockedTurn = (x) => !!x.e.objeto || S.perdido === x.fid + "/" + S.round;

  return { S, field, byId, alive, current, log, use, react, flee, advance, newRound, settle, aiPlan, aiDodge, canDodge, counter, spawn, checkEnd, truce, canPay, blocked, opciones, targetsFor, postsFor, walk, reachPlan, closer, act, D, cost, shape, gone, budget, preview, blockedTurn, summons };
}
