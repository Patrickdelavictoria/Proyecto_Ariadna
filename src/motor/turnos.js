// Turnos: Duelo Justo, estados al empezar y al terminar el turno, iniciativa,
// pasar al siguiente luchador, nueva ronda, fin de la pelea, tregua y detenerla.
// Pieza del motor de combate: engine() en src/motor.js las arma en orden; el índice está allí.
import { radioDe } from "../maps.js";
import { COMUN } from "../razas/base.js";
import { BASIC, basico, findItemByName, uid } from "../rules.js";
import { visual } from "../visual.js";
import crypto from "node:crypto";
import { chance, duradero, enlaces, isBasic, isWeapon, norm } from "./comun.js";

export function turnos(M) {
  const { S, rules, f, lore, field } = M;
  // De otras piezas:
  const { D, aiPlan, alive, byId, dealt, drop, effectsOf, energize, ev, fx, giveSt, heal, hurt, immune, int, log, near, perform, rescale, runEfectos, strike, tag, targetsFor, toughness, traits, within, zoneTurn } = enlaces(M);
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
    M.rolls = [];
    if (!x.e.dead) {
      const parts = [];
      for (const s of x.e.st || []) { if (s.nuevo) delete s.nuevo; else if (!s.propio) s.turnos--; }
      M.ticking = true; expire(x, parts); M.ticking = false;
      if (parts.length) log(parts.join(" · ") + tag());
    }
    if (!pct || f.status !== "combat") return;
    for (const fid of crits) {
      const t = byId(fid);
      if (!t || !alive(t)) continue;
      M.rolls = [];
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
    M.rolls = [];
    M.ticking = true;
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
    M.ticking = false;
    if (parts.length) log(e.name + ": " + parts.filter(Boolean).join(" · ") + tag());
    if (skip && !e.dead) log(e.name + " pierde el turno (" + skip + ")");
    return !!skip || e.dead;
  }

  // Iniciativa: empieza la más alta; los empates se deciden con 1d20. En una emboscada, vale el doble el primer turno.
  function newRound() {
    S.round++;
    M.rolls = [];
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

  // Lo mismo que sueltan varias criaturas va en una sola línea: dos «×1» pasan a ser «×2». «partes» guarda lo que soltó
  // cada una, porque el reparto sortea cada parte por separado, como cuando eran líneas distintas.
  function meter(l) {
    const igual = S.loot.find((k) => k.nombre === l.nombre && (k.item ?? null) === (l.item ?? null) && !k.money === !l.money);
    if (!igual) return void S.loot.push(l);
    (igual.partes ||= [igual.cant]).push(l.cant);
    igual.cant += l.cant;
    if (l.money) igual.money += l.money;
  }
  function rollLoot() {
    S.loot = [];
    for (const x of S.fighters.filter((y) => y.side === "B" && y.creature && !y.fled && !y.summon && !y.mascota)) {
      const cr = lore.creatures.get(x.creature);
      // «especie.botin»: por cada nivel de más, sube el % de lo que puede soltar y la cantidad de lo que suelta siempre.
      const sube = Math.max(0, x.e.nivel - (cr?.nivel || 0)), mas = cr?.especie?.botin || {};
      for (const l of cr?.loot || []) {
        const siempre = l.probabilidad >= 100;
        if (!siempre && crypto.randomInt(10000) >= (l.probabilidad + sube * (mas.pct || 0)) * 100) continue;
        const cant = (l.max > l.cantidad ? l.cantidad + crypto.randomInt(l.max - l.cantidad + 1) : l.cantidad) + (siempre ? sube * (mas.seguro || 0) : 0);
        const coin = /^monedas?\s+de\s+(\w+)/i.exec(l.objeto.normalize("NFD").replace(/[̀-ͯ]/g, ""));
        const value = coin && { cobre: 1, bronce: 1, plata: 100, oro: 10000, platino: 1e6 }[coin[1].toLowerCase()];
        if (value) { meter({ uid: uid(), nombre: l.objeto, cant, money: value * cant, votes: [] }); continue; }
        const item = findItemByName(lore, l.objeto) || findItemByName(lore, l.objeto + " de " + cr.nombre);
        meter({ uid: uid(), nombre: item?.nombre || l.objeto, item: item?.id ?? null, img: item?.img || "", rareza: item?.rareza || l.rareza, cant, prob: l.probabilidad, votes: [] });
      }
    }
  }

  function spawn(cr, name, side, extra = {}) {
    const nivel = extra.nivel ?? cr.nivel;
    const e = {
      name, img: cr.img || "", sprite: cr.sprite || null, raza: cr.raza || "", nivel, stats: extra.stats || cr.stats, bonos: [], st: [],
      abilities: [...(cr.habilidades || []).filter((h) => !h.pasiva), { ...BASIC, base: basico(nivel) }], pasivas: cr.pasivas || [],
      res: (cr.resistencias || []).join(", "), deb: (cr.debilidades || []).join(", "), inm: (cr.inmunidades || []).join(", "),
      dadosEsq: cr.dadosEsq || 1, mult: cr.recursos_mult || 1, dead: false, ...(cr.especie ? { especie: cr.especie } : {})
    };
    const d = D(e);
    e.cur = { pv: d.PV, pma: d.PMA, pe: d.PE, pa: 0, pm: 0 };
    return { fid: uid(), side, radio: radioDe(cr), creature: cr.id, e, ...extra.meta };
  }

  Object.assign(M, { duel, expire, endTurn, pulse, tickStates, newRound, advance, checkEnd, truce, rollLoot, spawn });
}
