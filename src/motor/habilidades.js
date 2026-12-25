// Habilidades: costes y opciones de pago («pide»), qué puede usar cada quien,
// alcance, objetivos y desde qué casilla llega (acercarse para atacar).
// Pieza del motor de combate: engine() en src/motor.js las arma en orden; el índice está allí.
import { rangeOfAbility } from "../battlefield.js";
import { basico } from "../rules.js";
import { DIA, claveDe, enlaces, fail, isBasic, isWeapon, norm } from "./comun.js";

export function habilidades(M) {
  const { S, field } = M;
  // De otras piezas:
  const { D, active, alive, budget, byId, ev0, flag, like, log, near, of, room, stride, stuck, traits, use } = enlaces(M);
  // ---------- habilidades ----------
  function shape(x, a, cant = null) {
    if (a.pide) return shape(x, conCantidad(x, a, cant));
    if (a.segun) { const { segun, ...rest } = a, v = segun.find((s) => like(x.e, s.tengo)); a = v ? { ...rest, ...v } : rest; }
    // «especie.golpes»: criaturas que pegan varias veces por turno. Es un solo uso, con un golpe básico por cada PA que les quede.
    if (x.e.especie?.golpes > 1 && isBasic(a)) { const n = Math.max(1, Math.min(x.e.especie.golpes, Math.floor(x.e.cur.pa))); a = { ...a, golpes: n, pa: n }; }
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
  // Gasta los PA de una acción. «ahorro_pa» devuelve ese % de lo gastado: se junta durante la pelea y, al completar
  // 1 PA, se recupera. Así los costes siguen siendo enteros y ninguna acción sale gratis.
  function gastarPa(x, n) {
    const e = x.e, pct = Math.min(50, traits(e, "ahorro_pa").reduce((t, v) => t + v, 0));
    e.cur.pa -= n;
    if (!pct || n <= 0) return;
    e.ahorroPa = (e.ahorroPa || 0) + n * pct;
    const vuelven = Math.floor(e.ahorroPa / 100);
    e.ahorroPa -= vuelven * 100;
    e.cur.pa += vuelven;
    M.vuelven = (M.vuelven || 0) + vuelven;
  }
  // Lo recuperado se cuenta después de la acción que lo devolvió.
  function contarPa(x) {
    if (M.vuelven && M.f.status === "combat") log(x.e.name + " recupera " + M.vuelven + " PA por lo que ahorró");
    M.vuelven = 0;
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
      // Las partidas anteriores también pueden traer plantas ya potenciadas o agotadas.
      if (a.solo_con === "planta|lanzadora" && (!y.e.torreta || y.dueno !== x.fid ||
          y.e.dosisVegetal || y.e.st?.some(s => ["Esteroides", "Agotamiento"].includes(s.nombre)))) return false;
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
  const closer = (x) => spot(field?.towards(x, rivales(x), budget(x)));

  // ---------- criaturas mansas («especie.mansa», como las Virutas) ----------
  // No atacan a nadie hasta que las agreden y entonces van solo contra quien empezó. Si cae o se va, se calman.
  // undefined: no es mansa (o tiene quien la mande). null: está tranquila. Si no, contra quién va.
  function agresor(x) {
    if (!x.e.especie?.mansa || x.summon || x.mascota) return undefined;
    const y = byId(x.e.contra);
    return alive(y) && y.side !== x.side ? y : null;
  }
  function rivales(x) {
    const y = agresor(x);
    return y === undefined ? S.fighters.filter((z) => z.side !== x.side && alive(z)) : y ? [y] : [];
  }
  // «x» agrede a «t». Con «especie.manada», atacar a una es atacarlas a todas. Lo que hace una invocación o una mascota
  // lo empezó quien la mandó.
  function provoca(x, t) {
    const especie = t?.e.especie;
    if (!x || !especie?.mansa || x.side === t.side) return;
    const manda = x.dueno ? byId(x.dueno) : x.mascota ? S.fighters.find((y) => y.seat === x.mascota) : null, autor = alive(manda) ? manda : x;
    const van = S.fighters.filter((y) => alive(y) && y.side === t.side && (y === t || especie.manada && y.creature === t.creature) && agresor(y) === null);
    for (const y of van) y.e.contra = autor.fid;
    if (van.length) log(van.length > 1 ? "Toda la " + especie.manada + " se vuelve contra " + autor.e.name + ", que atacó primero" : t.e.name + " se defiende: irá contra " + autor.e.name);
  }
  function act(x, plan) {
    let ran = 0;
    if (plan.to) { ran = walk(x, plan.to); if (plan.ab == null) log(x.e.name + " avanza " + ran + (ran > 1 ? " casillas" : " casilla")); }
    if (plan.ab != null) use(x, plan.ab, plan.target, { ran, at: plan.at, otros: plan.otros, cant: plan.cant });
  }

  Object.assign(M, { shape, tope, cantidades, conCantidad, opciones, cost, gastarPa, contarPa, spent, spend, gone, blocked, canPay, targetsFor, guarda, postsFor, walk, spot, reachPlan, closer, agresor, provoca, act });
}
