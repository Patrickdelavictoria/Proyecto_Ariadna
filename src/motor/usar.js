// Usar una habilidad: pagar, elegir objetivos, repartir golpes (strike) y dejar
// pendientes los que el objetivo puede esquivar; lo que ven y aprenden los demás.
// Pieza del motor de combate: engine() en src/motor.js las arma en orden; el índice está allí.
import { rangeOfAbility } from "../battlefield.js";
import { nivelRareza } from "../objetos.js";
import { MECANICAS } from "../raciales.js";
import { uid } from "../rules.js";
import { visual } from "../visual.js";
import crypto from "node:crypto";
import { ATAQUES, DESVIO, MAX_FIGHTERS, afecta, arr, chance, claveDe, defensas, elems, enlaces, fail, isBasic, isWeapon, norm, pick } from "./comun.js";

export function usar(M) {
  const { S, rules, lore, field } = M;
  // De otras piezas:
  const { D, active, alive, bank, baseOf, blocked, byId, checkEnd, contarPa, cost, doubled, drop, duel, energize, ev, ev0, factor, fits, flag, forge, fx, gap, gastarPa, giveSt, heal, int, join, like, log, melee, mineOf, near, openZone, provoca, rankOf, room, runEfectos, shape, spawn, spend, summons, table, tag, targetsFor, traits } = enlaces(M);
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
    if (attack || a.lado === "enemigo") for (const { t } of hits) provoca(x, t);
  }

  function use(x, abIndex, targetFid, opciones) {
    usar(x, abIndex, targetFid, opciones);
    contarPa(x);
  }
  function usar(x, abIndex, targetFid, { ran = 0, at = null, otros = null, cant = null } = {}) {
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
    M.rolls = [];
    const pay = () => {
      gastarPa(x, c.pa); e.cur.pm = a.gasta_pm ? 0 : e.cur.pm - c.pm; e.cur.pma -= c.mana; e.cur.pe -= c.en; e.cur.pv -= c.vida;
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
      if (a.lado === "enemigo") provoca(x, chosen);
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
      if (r > 100 - m.repite.prob) { M.rolls = []; strike(x, real, chosen, { crit, N, again: true, list: group(), k: m.repite.doble && r === 100 ? 2 : 1 }); }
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

  Object.assign(M, { area, dealt, strike, use, learnable, watch, study });
}
