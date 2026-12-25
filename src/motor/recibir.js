// Recibir o esquivar: lo que le pasa a un golpe antes de hacer daño, Botas Excalibur,
// resolver el ataque pendiente (defender o esquivar) y los golpes que salen solos.
// Pieza del motor de combate: engine() en src/motor.js las arma en orden; el índice está allí.
import { visual } from "../visual.js";
import crypto from "node:crypto";
import { chance, claveDe, duradero, enlaces } from "./comun.js";

export function recibir(M) {
  const { S, rules, f, field } = M;
  // De otras piezas:
  const { D, agile, alive, byId, canDodge, checkEnd, contarPa, cost, deadly, dealt, drop, effectsOf, energize, ev, fits, flag, fx, gap, gastarPa, heal, hurt, int, learnable, log, perform, runEfectos, stuck, study, tag, toughness, traits, unbind } = enlaces(M);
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
    gastarPa(t, c.pa); e.cur.pv -= c.vida; (e.usos ||= {})[key] = (e.usos[key] || 0) + 1;
    const roll = Number(ev(rules.tirada || "d(20)", { A: D(e) })), n = c.vuelve * (roll === 20 ? 2 : 1);
    if (roll === 1) { log(e.name + " usa " + c.a.name + " y falla: sacó un 1 (−" + c.vida + " PV)" + tag()); contarPa(t); return false; }
    S.pending = S.pending.filter((q) => !c.all.includes(q));
    fx("attack", { ...visual(c.a), from: t.fid, to: af.fid });
    log(e.name + " usa " + c.a.name + (roll === 20 ? " · ¡CRÍTICO!" : "") + " (−" + c.vida + " PV) y devuelve el ataque: " + af.e.name + " recibe " + n + " de daño" + hurt(af, n, { from: t.fid }) + tag());
    contarPa(t);
    checkEnd();
    return true;
  }

  // Resuelve el primer ataque pendiente: recibirlo con defensa o intentar esquivarlo.
  function react(esquivar) {
    if (esquivar === "contra") { const q = S.pending[0], c = counter(q); if (c && kickBack(q, c)) return; esquivar = false; }
    const p = S.pending.shift(), full = p.lleno ?? p.bruto, t = byId(p.tgt), te = t.e, af = byId(p.atk), at = (af || t).e;
    p.a ||= { id: "", name: p.ab, tipo: "fisico", elem: "", alcance: 1 };
    M.rolls = [];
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
        const v = Number(ev(rules.esquiva, { A, B })), natural = wild > 1 ? Number(/^d100=(\d+)$/.exec(M.rolls.at(-1) || "")?.[1] || 0) : 0;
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
    M.rolls = [];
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

  Object.assign(M, { landed, shove, guards, take, counter, kickBack, react, flee, settle, preview, blockedTurn });
}
