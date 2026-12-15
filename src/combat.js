// Combate de Ariadna, con las reglas del proyecto de Maple: iniciativa por ronda, PA/PM,
// golpe con d100 contra dificultad, daño bruto menos defensa, esquiva (que sale cara si falla),
// estados, efectos, pasivas, invocaciones y botín.
//
// Dos modos:
//  · táctico: cada luchador actúa en su turno; quien recibe un ataque decide si esquiva.
//  · declarado: todos declaran su acción y el DM resuelve la ronda de una vez.
// Los enemigos proponen su acción automáticamente y el DM la confirma o la cambia
// (o activa «sin revisión» para que actúen solos).
import crypto from "node:crypto";
import { evaluate } from "./formula.js";
import { derive, abilitiesOf, bonosOf, pasivasOf, present, addItem, dropItem, findItemByName, uid, BASIC, equippedItems } from "./rules.js";
import { lookOf, spriteForClient } from "./chibi.js";

const MAX_LOG = 300;
const MAX_FIGHTERS = 40;
const ACTIVE = ["combat", "loot"];
const httpFail = (error, status = 400) => Response.json({ error }, { status, headers: { "Cache-Control": "private, no-store" } });
class FightError extends Error {}
const fail = (m) => { throw new FightError(m); };

// ---------- base de datos ----------
export async function activeFightOf(sql, seat) {
  return sql("SELECT f.id FROM fights f, json_each(f.state,'$.seats') s WHERE f.status IN ('combat','loot') AND s.value=? LIMIT 1", seat).first();
}

async function loadFight(sql, id) {
  const row = Number.isSafeInteger(id) ? await sql("SELECT * FROM fights WHERE id=?", id).first() : null;
  return row && { ...row, state: JSON.parse(row.state) };
}

async function saveFight(sql, f) {
  const r = await sql("UPDATE fights SET status=?,state=?,rev=rev+1,updated=? WHERE id=? AND rev=?", f.status, JSON.stringify(f.state), Date.now(), f.id, f.rev).run();
  if (!r.meta.changes) fail("La pelea cambió en otro dispositivo. Vuelve a intentarlo.");
}

// ---------- motor ----------
function engine(f, lore) {
  const S = f.state, formulas = lore.formulas, rules = lore.rules;
  let rolls = [];
  const tag = () => (rolls.length ? "  [" + rolls.join(", ") + "]" : "");
  const ev = (expr, ctx) => evaluate(expr, ctx, rolls);
  const D = (e) => derive(e, formulas);
  const byId = (fid) => S.fighters.find((x) => x.fid === fid);
  const alive = (x) => x && !x.e.dead;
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
  const hasSt = (e, n) => (e.st || []).some((x) => x.nombre.toLowerCase() === String(n).toLowerCase());
  const flag = (e, k) => (e.st || []).find((x) => x[k]);

  function blocked(e, a) {
    const m = a.lado === "enemigo" && a.tipo !== "invocacion" && flag(e, "no_ataca");
    if (m) return "Tiene " + m.nombre + ": no puede atacar";
    const n = a.tipo === "magico" && flag(e, "no_magia");
    if (n) return "Tiene " + n.nombre + ": no puede usar magia";
    const s = a.en > 0 && flag(e, "sin_energia");
    if (s) return "Tiene " + s.nombre + ": no puede gastar energía";
    return "";
  }
  const canPay = (e, a) => e.cur.pa >= (a.pa ?? 1) && e.cur.pm >= (a.pm ?? 0) && e.cur.pma >= (a.mana ?? 0) && e.cur.pe >= (a.en ?? 0);
  function targetsFor(x, a) {
    if (a.lado === "yo") return alive(x) ? [x] : [];
    const side = a.lado === "aliado" ? x.side : x.side === "A" ? "B" : "A";
    return S.fighters.filter((y) => y.side === side && alive(y));
  }

  function hurt(x, dmg, opts = {}) {
    const e = x.e;
    fx("hit", { to: x.fid, from: opts.from || null, amount: dmg, crit: !!opts.crit });
    e.cur.pv = Math.max(0, e.cur.pv - dmg);
    if (e.cur.pv > 0) return "";
    if (x.seat) {
      const allies = S.fighters.filter((y) => y.side === x.side && y !== x && y.seat && alive(y));
      if (allies.length) {
        let saved = false;
        try { saved = !!ev(rules.rescate, { A: D(e) }); } catch {}
        if (saved) {
          const a = allies[crypto.randomInt(allies.length)];
          e.cur.pv = 1;
          fx("rescue", { to: x.fid, from: a.fid });
          return ". ✦ ¡Ayuda inesperada! " + a.e.name + " salva a " + e.name + " en el último momento (queda con 1 PV)";
        }
      }
    }
    e.dead = true;
    fx("fall", { to: x.fid });
    return ". " + e.name + " cae";
  }

  function giveSt(x, est) {
    const e = x.e;
    e.st ||= [];
    const old = e.st.find((s) => s.nombre.toLowerCase() === est.nombre.toLowerCase());
    if (old && !est.acumula) Object.assign(old, structuredClone(est));
    else e.st.push(structuredClone(est));
    return e.name + " queda con " + est.nombre + " (" + est.turnos + " turno" + (est.turnos > 1 ? "s" : "") + ")";
  }

  function runEfectos(list, cuando, src, tgt) {
    const out = [];
    for (const ef of list || []) {
      if (ef.cuando !== cuando) continue;
      const se = src.e, te = tgt?.e, si = ef.si || {};
      if (si.objetivo_tiene && !(te && hasSt(te, si.objetivo_tiene))) continue;
      if (si.yo_tengo && !hasSt(se, si.yo_tengo)) continue;
      if (si.vida_objetivo_bajo != null && !(te && (te.cur.pv / Math.max(1, D(te).PV)) * 100 < si.vida_objetivo_bajo)) continue;
      if (si.prob != null && crypto.randomInt(10000) >= si.prob * 100) continue;
      const who = ef.a === "yo" ? src : tgt;
      if (!who || who.e.dead) continue;
      const w = who.e, A = D(se), B = D(w);
      for (const act of ef.hacer || []) {
        if (act.dano != null) {
          let d = Math.max(0, Math.floor(ev(act.dano, { A, B })));
          if (act.tipo !== "verdadero") d = Math.max(0, Math.floor(ev(rules[act.tipo === "magico" ? "reducM" : "reducF"], { A, B, DMG: d })));
          out.push(w.name + " recibe " + d + " de daño " + act.tipo + (act.elemento ? " (" + act.elemento + ")" : "") + hurt(who, d, { from: src.fid }));
        } else if (act.curar != null) {
          const h = Math.max(0, Math.floor(ev(act.curar, { A, B })));
          w.cur.pv = Math.min(B.PV, w.cur.pv + h);
          fx("heal", { to: who.fid, amount: h });
          out.push(w.name + " +" + h + " PV");
        } else if (act.curar_mana != null) { w.cur.pma = Math.min(B.PMA, w.cur.pma + act.curar_mana); out.push(w.name + " +" + act.curar_mana + " maná"); }
        else if (act.curar_energia != null) { w.cur.pe = Math.min(B.PE, w.cur.pe + act.curar_energia); out.push(w.name + " +" + act.curar_energia + " energía"); }
        else if (act.quitar_mana != null) { w.cur.pma = Math.max(0, w.cur.pma - act.quitar_mana); out.push(w.name + " −" + act.quitar_mana + " maná"); }
        else if (act.quitar_energia != null) { w.cur.pe = Math.max(0, w.cur.pe - act.quitar_energia); out.push(w.name + " −" + act.quitar_energia + " energía"); }
        else if (act.estado) out.push(giveSt(who, act.estado));
        else if (act.quitar_estado) {
          const n = (w.st || []).length;
          w.st = (w.st || []).filter((s) => s.nombre.toLowerCase() !== act.quitar_estado.toLowerCase());
          if (w.st.length < n) out.push(w.name + " ya no tiene " + act.quitar_estado);
        }
      }
    }
    return out;
  }

  function onHit(p, t) {
    const af = byId(p.atk), parts = [];
    if (af) parts.push(...runEfectos(p.ef, "al_golpear", af, t), ...runEfectos((af.e.pasivas || []).flatMap((x) => x.efectos || []), "al_golpear", af, t));
    if (af && !t.e.dead) parts.push(...runEfectos((t.e.pasivas || []).flatMap((x) => x.efectos || []), "al_recibir_golpe", t, af));
    if (parts.length) log(parts.join(" · "));
  }

  // Al empezar su turno los estados hacen lo suyo. Devuelve true si pierde el turno.
  function tickStates(x) {
    const e = x.e, A = D(e), parts = [];
    rolls = [];
    let skip = null;
    for (const s of e.st || []) {
      const pt = s.por_turno || {};
      const d = Math.max(0, Math.floor(ev(pt.dano || "0", { A, B: A }))), h = Math.max(0, Math.floor(ev(pt.curar || "0", { A, B: A })));
      if (d) parts.push(s.nombre + ": −" + d + " PV" + hurt(x, d));
      if (h) { e.cur.pv = Math.min(A.PV, e.cur.pv + h); parts.push(s.nombre + ": +" + h + " PV"); }
      if (pt.mana) e.cur.pma = Math.max(0, Math.min(A.PMA, e.cur.pma + pt.mana));
      if (pt.energia) e.cur.pe = Math.max(0, Math.min(A.PE, e.cur.pe + pt.energia));
      if (s.pierde_turno) skip = s.nombre;
      s.turnos--;
    }
    const gone = (e.st || []).filter((s) => s.turnos <= 0).map((s) => s.nombre);
    e.st = (e.st || []).filter((s) => s.turnos > 0);
    parts.push(...runEfectos((e.pasivas || []).flatMap((p) => p.efectos || []), "inicio_turno", x, x));
    if (gone.length) parts.push(e.name + " ya no tiene " + gone.join(", "));
    if (parts.length) log(e.name + ": " + parts.join(" · ") + tag());
    if (skip && !e.dead) log(e.name + " pierde el turno (" + skip + ")");
    return !!skip || e.dead;
  }

  function newRound() {
    S.round++;
    rolls = [];
    const live = S.fighters.filter(alive);
    const ini = new Map(live.map((x) => [x.fid, Number(ev(rules.iniciativa, { A: D(x.e) })) + crypto.randomInt(1000) / 1e6]));
    live.sort((a, b) => ini.get(b.fid) - ini.get(a.fid));
    S.order = live.map((x) => x.fid);
    S.turn = -1;
    for (const x of live) {
      const d = D(x.e);
      x.e.cur.pa = Math.floor(d.PA);
      x.e.cur.pm = Math.floor(d.PM);
    }
    S.decl = {};
    log("Ronda " + S.round + ". Iniciativa: " + live.map((x) => x.e.name + " " + Math.floor(ini.get(x.fid))).join(", ") + tag());
  }

  // Pasa al siguiente luchador vivo (aplicando sus estados); empieza otra ronda si hace falta.
  function advance(stopAtRoundEnd = false) {
    for (let guard = 0; guard < 500 && f.status === "combat"; guard++) {
      if (++S.turn >= S.order.length) {
        if (stopAtRoundEnd) return "round";
        newRound();
        S.turn = 0;
      }
      const x = byId(S.order[S.turn]);
      if (!alive(x)) continue;
      if ((x.e.st || []).length || (x.e.pasivas || []).some((p) => (p.efectos || []).length)) {
        if (tickStates(x)) { checkEnd(); continue; }
      }
      S.plan = x.side === "B" ? aiPlan(x) : null;
      return "turn";
    }
    return "end";
  }

  function checkEnd() {
    const sideAlive = (s) => S.fighters.some((x) => x.side === s && alive(x));
    if (sideAlive("A") && sideAlive("B")) return;
    for (const x of S.fighters) x.e.st = [];
    S.pending = [];
    S.plan = null;
    if (!sideAlive("B")) {
      f.status = "loot";
      rollLoot();
      log("¡Victoria! " + (S.loot.length ? "Botín: " + S.loot.map((l) => l.nombre + " ×" + l.cant).join(", ") + ". Marquen lo que quieren." : "No soltaron nada."));
    } else {
      f.status = "loot";
      S.loot = [];
      S.defeat = true;
      log("Derrota: todo el grupo cayó.");
    }
  }

  function rollLoot() {
    S.loot = [];
    for (const x of S.fighters.filter((y) => y.side === "B" && y.creature)) {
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
    const e = {
      name, img: cr.img || "", sprite: cr.sprite || null, nivel: extra.nivel ?? cr.nivel, stats: extra.stats || cr.stats, bonos: [], st: [],
      abilities: [...(cr.habilidades || []).filter((h) => !h.pasiva), BASIC], pasivas: cr.pasivas || [],
      res: (cr.resistencias || []).join(", "), deb: (cr.debilidades || []).join(", "), inm: (cr.inmunidades || []).join(", "),
      dadosEsq: cr.dadosEsq || 1, mult: cr.recursos_mult || 1, dead: false
    };
    const d = D(e);
    e.cur = { pv: d.PV, pma: d.PMA, pe: d.PE, pa: 0, pm: 0 };
    return { fid: uid(), side, creature: cr.id, e, ...extra.meta };
  }

  // La mejor acción para un enemigo: cura si un aliado está bajo; si no, el mayor daño al más débil.
  function aiPlan(x) {
    const e = x.e, hp = (y) => y.e.cur.pv / Math.max(1, D(y.e).PV);
    let best = null;
    e.abilities.forEach((a, i) => {
      if (a.pasiva || blocked(e, a) || !canPay(e, a)) return;
      const valid = targetsFor(x, a);
      if (!valid.length) return;
      let t, score;
      if (a.tipo === "cura") { t = valid.filter((y) => hp(y) < 0.6).sort((p, q) => hp(p) - hp(q))[0]; score = 1000; }
      else {
        t = [...valid].sort((p, q) => p.e.cur.pv - q.e.cur.pv)[0];
        try { score = evaluate(a.base, { A: D(e), B: D(t.e) }) * (["todos", "fila"].includes(a.objetivo) ? valid.length : 1); } catch { score = 1; }
      }
      if (t && (!best || score > best.score)) best = { ab: i, target: t.fid, score };
    });
    return best && { ab: best.ab, target: best.target };
  }

  // Esquivar compensa si el daño esperado al intentarlo es menor que recibir el golpe con defensa.
  function aiDodge(p) {
    const t = byId(p.tgt), A = D((byId(p.atk) || t).e), B = D(t.e);
    let meta;
    try { meta = evaluate(rules.esquivaMeta, { A, B, DMG: p.bruto }); } catch { return false; }
    const one = Math.min(1, Math.max(0, (100 - (meta - Math.floor(B.ESQ / 20))) / 100));
    const pDodge = 1 - (1 - one) ** (t.e.dadosEsq || 1);
    return (1 - pDodge) * p.bruto < p.final;
  }

  // Usa una habilidad. Los ataques que conectan quedan pendientes de la decisión de esquivar.
  function use(x, abIndex, targetFid) {
    const e = x.e, a = e.abilities[abIndex] || fail("Esa habilidad no existe.");
    if (a.pasiva) fail(a.name + " es pasiva: funciona sola.");
    const why = blocked(e, a);
    if (why) fail(why);
    if (e.cur.pa < (a.pa ?? 1)) fail("No te alcanzan los PA.");
    if (e.cur.pm < (a.pm ?? 0)) fail("No te alcanzan los PM.");
    if (e.cur.pma < (a.mana ?? 0)) fail("No te alcanza el maná.");
    if (e.cur.pe < (a.en ?? 0)) fail("No te alcanza la energía.");
    if (a.item && (e.used[a.item] || 0) >= (a.cant ?? Infinity)) fail("Ya no te quedan más.");
    rolls = [];
    const pay = () => {
      e.cur.pa -= a.pa ?? 1; e.cur.pm -= a.pm ?? 0; e.cur.pma -= a.mana ?? 0; e.cur.pe -= a.en ?? 0;
      if (a.item) e.used[a.item] = (e.used[a.item] || 0) + 1;
    };
    if (a.tipo === "invocacion") {
      const cr = [...lore.creatures.values()].find((c) => c.nombre.toLowerCase() === String(a.invoca).toLowerCase()) || fail("«" + (a.invoca || "?") + "» no está en el bestiario.");
      if (S.fighters.length + (a.cantidad || 1) > MAX_FIGHTERS) fail("Ya no caben más en la pelea.");
      pay();
      const news = Array.from({ length: a.cantidad || 1 }, () => spawn(cr, cr.nombre + " de " + e.name, x.side));
      S.fighters.push(...news);
      for (const n of news) fx("summon", { to: n.fid, from: x.fid });
      S.order.push(...news.map((n) => n.fid));
      return log(e.name + " usa " + a.name + ": invoca " + ((a.cantidad || 1) > 1 ? a.cantidad + "× " : "") + cr.nombre);
    }
    if (a.tipo === "consumo") {
      const d = D(e), before = { ...e.cur };
      pay();
      e.cur.pv = Math.min(d.PV, e.cur.pv + a.restore.pv);
      e.cur.pma = Math.min(d.PMA, e.cur.pma + a.restore.pma);
      e.cur.pe = Math.min(d.PE, e.cur.pe + a.restore.pe);
      if (e.cur.pv > 0) e.dead = false;
      const got = [["PV", e.cur.pv - before.pv], ["maná", e.cur.pma - before.pma], ["energía", e.cur.pe - before.pe]].filter(([, v]) => v).map(([k, v]) => "+" + v + " " + k);
      fx("heal", { to: x.fid, from: x.fid, amount: e.cur.pv - before.pv });
      return log(e.name + " " + a.name.replace(/^Usar/, "usa") + (got.length ? ": " + got.join(", ") : " (ya estaba al máximo)"));
    }
    const valid = targetsFor(x, a);
    if (!valid.length) fail(a.name + " no tiene a quién llegar.");
    const chosen = a.lado === "yo" || a.objetivo === "aleatorio" ? valid[0] : byId(targetFid);
    if (!chosen || !valid.includes(chosen)) fail(a.name + " no llega a ese objetivo.");
    const hits = Array.from({ length: a.golpes || 1 }, () => (a.objetivo === "aleatorio" ? [valid[crypto.randomInt(valid.length)]] : ["todos", "fila"].includes(a.objetivo) ? valid : [chosen])).flat();
    const A = D(e), F = a.tipo === "magico" ? "M" : "F";
    const results = hits.map((t) => {
      const B = D(t.e);
      if (a.tipo === "cura") return { t, heal: Math.max(0, Math.floor(ev(a.base, { A, B }))), max: B.PV };
      if (a.tipo === "efecto") return { t, efecto: true };
      if (a.dif > 0 && !ev(rules["golpe" + F], { A, B, DIF: a.dif })) return { t, miss: true };
      let bruto = Math.max(0, Math.floor(ev(rules["bruto" + F], { A, B, BASE: ev(a.base, { A, B }) })));
      let final = Math.max(0, Math.floor(ev(rules["reduc" + F], { A, B, DMG: bruto }))), nota = "";
      const el = a.elem, has = (list) => String(list || "").toLowerCase().split(",").map((y) => y.trim()).includes(el);
      if (el && has(t.e.inm)) { bruto = final = 0; nota = " (inmune)"; }
      else if (el && has(t.e.res)) { bruto = Math.floor(bruto / 2); final = Math.floor(final / 2); nota = " (resiste)"; }
      else if (el && has(t.e.deb)) { bruto *= 2; final *= 2; nota = " (¡débil!)"; }
      return { t, bruto, final, nota };
    });
    pay();
    const tipo = a.elem || (F === "F" ? "físico" : "mágico"), parts = [];
    for (const o of results) {
      const te = o.t.e;
      if (o.efecto) { fx("cast", { from: x.fid, to: o.t.fid }); parts.push(...runEfectos(a.efectos, "al_usar", x, o.t), ...runEfectos(a.efectos, "al_golpear", x, o.t)); continue; }
      parts.push(...runEfectos(a.efectos, "al_usar", x, o.t));
      if (o.heal != null) { te.cur.pv = Math.min(o.max, te.cur.pv + o.heal); if (te.cur.pv > 0) te.dead = false; fx("heal", { to: o.t.fid, from: x.fid, amount: o.heal }); parts.push(te.name + " +" + o.heal + " PV"); }
      else if (o.miss) { fx("miss", { from: x.fid, to: o.t.fid }); parts.push(te.name + ": falla (dificultad " + a.dif + ")"); }
      else {
        fx("attack", { from: x.fid, to: o.t.fid, magic: F === "M" });
        S.pending.push({ atk: x.fid, tgt: o.t.fid, ab: a.name, bruto: o.bruto, final: o.final, tipo, ef: a.efectos || [] });
        parts.push(te.name + ": " + o.bruto + " de daño bruto " + tipo + o.nota + " (" + o.final + " tras defensa)");
      }
    }
    const how = a.objetivo === "aleatorio" ? " (" + hits.length + " golpes al azar)" : ["todos", "fila"].includes(a.objetivo) ? " (a todos)" : (a.golpes || 1) > 1 ? " (" + a.golpes + " golpes)" : "";
    log(e.name + " usa " + a.name + how + ": " + parts.join(" · ") + tag());
    checkEnd();
  }

  // Resuelve el primer ataque pendiente: recibirlo con defensa o intentar esquivarlo.
  function react(esquivar) {
    const p = S.pending.shift(), t = byId(p.tgt), te = t.e, at = (byId(p.atk) || t).e;
    rolls = [];
    if (te.dead) log(te.name + " ya había caído");
    else if (!esquivar) { log(te.name + " recibe " + p.final + " de daño" + hurt(t, p.final, { from: p.atk })); onHit(p, t); }
    else {
      const A = D(at), B = D(te);
      let best = 0;
      for (let i = 0; i < (te.dadosEsq || 1); i++) best = Math.max(best, ev(rules.esquiva, { A, B }));
      const meta = ev(rules.esquivaMeta, { A, B, DMG: p.bruto });
      if (best > meta) { fx("dodge", { to: t.fid, from: p.atk }); log(te.name + " esquiva (" + best + " > " + meta + ")" + tag()); }
      else { log(te.name + " no logra esquivar (" + best + ", necesitaba más de " + meta + ") y recibe " + p.bruto + " sin defensa" + hurt(t, p.bruto, { from: p.atk, crit: true }) + tag()); onHit(p, t); }
    }
    checkEnd();
  }

  function flee(x) {
    rolls = [];
    if (ev(rules.huida, { A: D(x.e) })) {
      x.fled = true;
      x.e.st = [];
      S.order = S.order.filter((y) => y !== x.fid);
      S.turn--;
      fx("flee", { to: x.fid });
      log(x.e.name + " logra huir" + tag());
      if (!S.fighters.some((y) => y.side === "A" && alive(y) && !y.fled)) {
        f.status = "loot"; S.loot = []; S.pending = []; S.fled = true;
        log("El grupo escapó de la pelea.");
      }
    } else log(x.e.name + " intenta huir y no lo logra" + tag());
  }

  // Ejecuta los ataques pendientes cuyo objetivo no necesita decidir (enemigos o modo declarado).
  function settle(decide) {
    while (f.status === "combat" && S.pending.length) {
      const p = S.pending[0], t = byId(p.tgt);
      const choice = decide(p, t);
      if (choice === null) return false;
      react(choice);
    }
    return true;
  }

  return { S, byId, alive, current, log, use, react, flee, advance, newRound, settle, aiPlan, aiDodge, spawn, checkEnd, canPay, blocked, targetsFor, D };
}

// ---------- luchadores ----------
// PA que cuesta usar un consumible (Reglas → consumoPA; en Maple, 1 PA).
function consumoPA(lore) {
  try { return Math.max(0, Math.floor(evaluate(lore.rules?.consumoPA ?? "1", {}))); } catch { return 1; }
}
function playerFighter(seat, sheet, lore) {
  present(sheet, lore, { dm: true });
  const e = {
    name: sheet.name || "Explorador " + String(seat).padStart(2, "0"), img: sheet.img || "", look: lookOf(sheet, lore, equippedItems(sheet, lore)), nivel: sheet.nivel, stats: sheet.stats,
    bonos: bonosOf(sheet, lore), pasivas: pasivasOf(sheet, lore), st: [], abilities: abilitiesOf(sheet, lore).filter((a) => !a.pasiva).map((a) => (a.tipo === "consumo" ? { ...a, pa: consumoPA(lore) } : a)),
    res: sheet.res || "", deb: sheet.deb || "", inm: sheet.inm || "", dadosEsq: sheet.dadosEsq || 1, mult: 1,
    cur: { ...sheet.cur, pa: 0, pm: 0 }, dead: sheet.cur.pv <= 0, used: {}
  };
  return { fid: uid(), side: "A", seat, e };
}

// Lo que ve cada quien de una pelea. Los jugadores no reciben estadísticas ni planes de los enemigos.
function view(f, lore, { seat, dm }) {
  const S = f.state, eng = engine(f, lore), cur = eng.current();
  const mine = (x) => dm || x.seat === seat;
  const fighters = S.fighters.map((x) => {
    const d = eng.D(x.e);
    const base = { fid: x.fid, side: x.side, seat: x.seat || null, name: x.e.name, img: x.e.img, look: x.e.look || null, sprite: spriteForClient(x.e.sprite), dead: !!x.e.dead, fled: !!x.fled, pv: x.e.cur.pv, maxPv: d.PV, st: (x.e.st || []).map((s) => s.nombre) };
    if (!mine(x)) return base;
    return {
      ...base, pma: x.e.cur.pma, maxPma: d.PMA, pe: x.e.cur.pe, maxPe: d.PE, pa: x.e.cur.pa, pm: x.e.cur.pm,
      abilities: x.e.abilities.map((a, i) => ({ i, name: a.name, tipo: a.tipo, pa: a.pa ?? 1, pm: a.pm ?? 0, mana: a.mana ?? 0, en: a.en ?? 0, base: a.base, lado: a.lado, objetivo: a.objetivo, desc: (a.tipo === "consumo" ? String(a.desc || "").replace(/te quedan \d+/, "te quedan " + Math.max(0, (a.cant ?? 0) - (x.e.used[a.item] || 0))) : String(a.desc || "")).slice(0, 280), usable: !a.pasiva && !eng.blocked(x.e, a) && eng.canPay(x.e, a) && !(a.item && (x.e.used[a.item] || 0) >= (a.cant ?? Infinity)), blocked: eng.blocked(x.e, a) }))
    };
  });
  const pending = S.pending[0] ? { ...S.pending[0], ef: undefined, mine: mine(eng.byId(S.pending[0].tgt)) } : null;
  return {
    id: f.id, rev: f.rev, name: f.name, mode: f.mode, status: f.status, director: f.director, place: f.place, round: S.round, auto: !!S.auto,
    turn: cur?.fid || null, fighters, pending, fx: (S.fx || []).slice(-30), fxSeq: S.fxSeq || 0, log: S.log.slice(-60), loot: S.loot || [], defeat: !!S.defeat, fled: !!S.fled,
    decl: dm ? S.decl : Object.fromEntries(Object.entries(S.decl || {}).filter(([fid]) => eng.byId(fid)?.seat === seat)),
    declared: Object.keys(S.decl || {}), plan: dm ? S.plan : undefined
  };
}

export async function fightsFor(sql, { seat, dm, lore }) {
  const rows = dm
    ? (await sql("SELECT * FROM fights WHERE director=? AND (status IN ('combat','loot') OR updated>?) ORDER BY id DESC LIMIT 5", seat, Date.now() - 36e5).all()).results
    : (await sql("SELECT f.* FROM fights f, json_each(f.state,'$.seats') s WHERE s.value=? AND (f.status IN ('combat','loot') OR f.updated>?) ORDER BY f.id DESC LIMIT 3", seat, Date.now() - 36e5).all()).results;
  return rows.map((r) => view({ ...r, state: JSON.parse(r.state) }, lore, { seat, dm }));
}

// ---------- acciones ----------
export async function fightAdmin(sql, { seat, dm, group, email, b, lore, readSheet, writeSheet }) {
  try {
    if (b.op === "create") return await create(sql, { seat, dm, group, b, lore, readSheet });
    const f = await loadFight(sql, b.fight);
    if (!f || (dm ? f.director !== seat : !f.state.seats.includes(seat))) return httpFail("Esa pelea no existe.", 404);
    if (b.rev !== undefined && b.rev !== f.rev) return httpFail("La pelea cambió. Revisa la pantalla.", 409);
    const eng = engine(f, lore), S = f.state;
    const controls = (x) => x && (dm || x.seat === seat);

    const flow = () => tacticalFlow(eng, f);

    if (b.op === "use" || b.op === "end" || b.op === "flee") {
      if (f.mode !== "tactica" || f.status !== "combat") fail("Ahora no se puede actuar.");
      if (S.pending.length) fail("Falta que alguien decida si esquiva.");
      const x = eng.current();
      if (!controls(x) || x.side !== "A") fail("No es tu turno.");
      if (b.op === "use") eng.use(x, b.ab, b.target);
      else if (b.op === "flee") { eng.flee(x); if (f.status === "combat") eng.advance(); }
      else eng.advance();
      flow();
    } else if (b.op === "enemy") {
      if (!dm || f.mode !== "tactica" || f.status !== "combat") fail("Ahora no se puede.");
      if (S.pending.length) fail("Falta que alguien decida si esquiva.");
      const x = eng.current();
      if (!x || x.side !== "B") fail("No es turno de un enemigo.");
      const plan = b.ab !== undefined ? { ab: b.ab, target: b.target } : eng.aiPlan(x);
      if (plan && eng.canPay(x.e, x.e.abilities[plan.ab] || {})) eng.use(x, plan.ab, plan.target);
      else eng.log(x.e.name + " no actúa");
      S.endAfter = x.fid;
      flow();
    } else if (b.op === "dodge") {
      const p = S.pending[0] || fail("No hay ataque pendiente.");
      if (!controls(eng.byId(p.tgt))) fail("Eso lo decide quien recibe el ataque.");
      eng.react(!!b.esquivar);
      flow();
    } else if (b.op === "declare") {
      if (f.mode !== "declarada" || f.status !== "combat") fail("Ahora no se declaran acciones.");
      const x = eng.byId(b.fid) || fail("Ese luchador no está en la pelea.");
      if (!controls(x) || !eng.alive(x)) fail("No puedes declarar por ese luchador.");
      if (!["atacar", "huir", "nada"].includes(b.accion)) fail("Acción inválida.");
      if (b.accion === "atacar") {
        const a = x.e.abilities[b.ab] || fail("Esa habilidad no existe.");
        if (a.lado !== "yo" && a.objetivo !== "aleatorio" && !eng.targetsFor(x, a).some((t) => t.fid === b.target)) fail(a.name + " no llega a ese objetivo.");
      }
      S.decl[x.fid] = { accion: b.accion, ab: b.ab, target: b.target, esquivar: ["si", "no", "auto"].includes(b.esquivar) ? b.esquivar : "auto" };
    } else if (b.op === "resolve") {
      if (!dm || f.mode !== "declarada" || f.status !== "combat") fail("Ahora no se puede resolver.");
      resolveRound(eng, f);
    } else if (b.op === "auto") {
      if (!dm) fail("Solo dirección.");
      S.auto = !!b.on;
      flow();
    } else if (b.op === "vote") {
      if (f.status !== "loot") fail("No hay botín que repartir.");
      const l = S.loot.find((x) => x.uid === b.loot) || fail("Ese objeto no está en el botín.");
      l.votes = l.votes.includes(seat) ? l.votes.filter((v) => v !== seat) : [...l.votes, seat];
    } else if (b.op === "finish") {
      if (!dm || f.status !== "combat") fail("No hay pelea en curso.");
      eng.log("El DM da por terminada la pelea.");
      for (const x of S.fighters) if (x.side === "B") x.e.dead = true;
      eng.checkEnd();
    } else if (b.op === "close") {
      if (!dm || f.status !== "loot") fail("Primero termina la pelea.");
      if (!Number.isInteger(b.xp) || b.xp < 0 || b.xp > 1e6) fail("Experiencia inválida.");
      await close(sql, f, { b, lore, seat, email, readSheet, writeSheet });
      return null;
    } else if (b.op === "cancel") {
      if (!dm || f.status === "end") fail("Esa pelea ya terminó.");
      f.status = "end";
      eng.log("Pelea cancelada por el DM: no se guardó ningún cambio en las fichas.");
    } else fail("Acción de pelea desconocida.");
    await saveFight(sql, f);
    return null;
  } catch (error) {
    if (error instanceof FightError) return httpFail(error.message, /cambió/.test(error.message) ? 409 : 400);
    throw error;
  }
}

async function create(sql, { seat, dm, group, b, lore, readSheet }) {
  if (!dm) return httpFail("Solo los DM crean peleas.", 403);
  const players = [...new Set(Array.isArray(b.players) ? b.players : [])];
  if (!players.length || !players.every((p) => group.includes(p))) fail("Elige jugadores de tu grupo.");
  const enemies = Array.isArray(b.enemies) ? b.enemies : [];
  if (!enemies.length || enemies.length > 12) fail("Elige entre 1 y 12 tipos de enemigo.");
  for (const p of players) if (await activeFightOf(sql, p)) fail("Explorador " + String(p).padStart(2, "0") + " ya está en otra pelea.");
  const f = { id: 0, rev: 1, director: seat, status: "combat", mode: b.mode === "declarada" ? "declarada" : "tactica", name: String(b.name || "").trim().slice(0, 60) || "Pelea", state: { fighters: [], seats: players, round: 0, order: [], turn: -1, pending: [], log: [], loot: [], decl: {}, seq: 0, auto: !!b.auto } };
  const eng = engine(f, lore);
  for (const p of players) {
    const { sheet } = await readSheet(sql, p);
    const x = playerFighter(p, sheet, lore);
    if (x.e.dead) fail(x.e.name + " está a 0 PV: cúralo antes de pelear.");
    f.state.fighters.push(x);
  }
  for (const en of enemies) {
    const cr = lore.creatures.get(en.creature) || fail("Esa criatura no está en el bestiario.");
    const n = Number.isInteger(en.n) && en.n >= 1 && en.n <= 20 ? en.n : 1;
    const lvl = Number.isInteger(en.nivel) && en.nivel >= 0 && en.nivel <= 9999 ? en.nivel : cr.nivel, up = lvl - cr.nivel;
    const stats = Object.fromEntries(Object.entries(cr.stats).map(([k, v]) => [k, Math.max(1, v + (cr.crecimiento?.[k] || 0) * up)]));
    for (let i = 0; i < n; i++) {
      const same = f.state.fighters.filter((x) => x.creature === cr.id).length;
      f.state.fighters.push(eng.spawn(cr, cr.nombre + (n > 1 || same ? " " + (same + 1) : "") + (up ? " Nv " + lvl : ""), "B", { nivel: lvl, stats }));
    }
  }
  if (f.state.fighters.length > MAX_FIGHTERS) fail("Demasiados luchadores.");
  const place = Number.isSafeInteger(b.place) ? b.place : null;
  f.place = place;
  eng.log("¡Empieza la pelea! " + (f.mode === "declarada" ? "Modo declarado: cada quien declara su acción y el DM resuelve la ronda." : "Modo táctico: cada quien actúa en su turno."));
  eng.newRound();
  if (f.mode === "tactica") {
    eng.advance();
    tacticalFlow(eng, f);
  } else proposeEnemies(eng);
  await sql("INSERT INTO fights(director,status,mode,place,name,state,rev,created,updated) VALUES(?,?,?,?,?,?,1,?,?)", seat, f.status, f.mode, place, f.name, JSON.stringify(f.state), Date.now(), Date.now()).run();
  return null;
}

// Modo táctico, después de cada jugada: los enemigos esquivan solos; un enemigo que ya actuó
// cede el turno; si la pelea está «sin revisión», los enemigos actúan solos; si no, queda su plan
// para que el DM lo confirme o lo cambie. Se detiene cuando le toca decidir a un jugador.
function tacticalFlow(eng, f) {
  const S = eng.S;
  for (let guard = 0; guard < 300 && f.status === "combat"; guard++) {
    if (!eng.settle((p, t) => (t.side === "B" ? eng.aiDodge(p) : null))) return;
    const x = eng.current();
    if (!x) return;
    if (!eng.alive(x)) { eng.advance(); continue; }
    if (x.side === "A") { S.plan = null; S.endAfter = null; return; }
    if (S.endAfter === x.fid) { S.endAfter = null; eng.advance(); continue; }
    const plan = eng.aiPlan(x);
    if (!S.auto) { S.plan = plan; return; }
    if (plan) { try { eng.use(x, plan.ab, plan.target); S.endAfter = x.fid; continue; } catch {} }
    eng.advance();
  }
}

// Modo declarado: los enemigos proponen su acción para la ronda (el DM puede cambiarla).
function proposeEnemies(eng) {
  for (const x of eng.S.fighters.filter((y) => y.side === "B" && eng.alive(y))) {
    if (eng.S.decl[x.fid]) continue;
    const plan = eng.aiPlan(x);
    eng.S.decl[x.fid] = plan ? { accion: "atacar", ab: plan.ab, target: plan.target, esquivar: "auto", auto: true } : { accion: "nada", esquivar: "auto", auto: true };
  }
}

function resolveRound(eng, f) {
  const S = eng.S, decl = S.decl || {};
  const decide = (p, t) => {
    const d = decl[t.fid]?.esquivar || "auto";
    return d === "si" ? true : d === "no" ? false : eng.aiDodge(p);
  };
  for (let guard = 0; guard < 200 && f.status === "combat"; guard++) {
    const step = eng.advance(true);
    if (step !== "turn") break;
    const x = eng.current(), d = decl[x.fid];
    try {
      if (!d || d.accion === "nada") eng.log(x.e.name + " no actúa");
      else if (d.accion === "huir") eng.flee(x);
      else {
        let ab = d.ab, a = x.e.abilities[ab];
        let target = d.target;
        if (a && a.lado !== "yo" && !eng.targetsFor(x, a).some((t) => t.fid === target)) target = eng.targetsFor(x, a)[0]?.fid; // su objetivo cayó: el siguiente
        if (!a || !eng.canPay(x.e, a)) { // sin recursos: golpe básico, así no pierde el turno
          ab = x.e.abilities.findIndex((y) => y.id === BASIC.id);
          a = x.e.abilities[ab];
          target = eng.targetsFor(x, a)[0]?.fid;
          eng.log(x.e.name + " no tiene recursos para su acción: pega a mano limpia");
        }
        if (target || a.lado === "yo") eng.use(x, ab, target);
        eng.settle(decide);
      }
    } catch (error) {
      eng.log(x.e.name + ": " + error.message);
      eng.settle(decide);
    }
  }
  if (f.status === "combat") {
    eng.newRound();
    S.turn = -1;
    proposeEnemies(eng);
  }
}

// Reparte el botín (sorteo entre quienes lo marcaron), da experiencia y guarda las fichas.
async function close(sql, f, { b, lore, seat, email, readSheet, writeSheet }) {
  const S = f.state, eng = engine(f, lore);
  const players = S.fighters.filter((x) => x.seat);
  const gains = new Map(players.map((x) => [x.seat, { items: [], money: 0 }]));
  for (const l of S.loot || []) {
    if (l.money) {
      const each = Math.floor(l.money / Math.max(1, players.length));
      for (const x of players) gains.get(x.seat).money += each;
      eng.log(l.nombre + " ×" + l.cant + " → " + each + " C para cada uno");
      continue;
    }
    const voters = l.votes.filter((v) => gains.has(v));
    if (!voters.length) { eng.log("Nadie quiso " + l.nombre); continue; }
    const w = voters[crypto.randomInt(voters.length)];
    gains.get(w).items.push(l);
    const name = players.find((x) => x.seat === w).e.name;
    eng.log(l.nombre + " ×" + l.cant + " → " + name + (voters.length > 1 ? " (sorteo entre " + voters.length + ")" : ""));
  }
  if (b.xp) eng.log("Cada participante recibe " + b.xp + " XP");
  for (const x of players) {
    for (let attempt = 0; ; attempt++) {
      const { rev, sheet } = await readSheet(sql, x.seat);
      present(sheet, lore, { dm: true });
      sheet.cur = { pv: x.e.cur.pv, pma: x.e.cur.pma, pe: x.e.cur.pe };
      sheet.dead = x.e.cur.pv <= 0;
      sheet.st = [];
      for (const [u, n] of Object.entries(x.e.used || {})) { const r = sheet.inv.find((i) => i.uid === u); if (r) dropItem(sheet, r, Math.min(n, r.cant)); }
      const g = gains.get(x.seat), got = [];
      for (const l of g.items) {
        const it = l.item != null && lore.items.get(l.item);
        if (it) addItem(sheet, it, l.cant);
        else sheet.inv.push({ uid: uid(), item: "custom", cant: l.cant, custom: { id: "custom", nombre: l.nombre, descripcion: "Botín de " + f.name, tipo: "Botín", rareza: l.rareza || "", slot: "", bonos: [], habilidades: [], pasivas: [] } });
        got.push(l.nombre + " ×" + l.cant);
      }
      sheet.dinero += g.money;
      if (b.xp) {
        sheet.xp += b.xp;
        while (sheet.xpMax > 0 && sheet.xp >= sheet.xpMax) { sheet.xp -= sheet.xpMax; sheet.nivel++; }
      }
      const message = "Fin de «" + f.name + "» · PV " + sheet.cur.pv + (got.length ? " · Botín: " + got.join(", ") : "") + (g.money ? " · +" + g.money + " C" : "") + (b.xp ? " · +" + b.xp + " XP" : "");
      if (await writeSheet(sql, { p: x.seat, rev, sheet, message, seat, email, dm: true })) break;
      if (attempt >= 3) fail("No se pudo guardar la ficha de " + x.e.name + ". Vuelve a intentarlo.");
    }
  }
  f.status = "end";
  eng.log("Pelea cerrada. Las fichas quedaron actualizadas.");
  await saveFight(sql, f);
}
