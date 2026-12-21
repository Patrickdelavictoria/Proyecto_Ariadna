// Acciones de los efectos: lo que hace cada efecto de una habilidad al aplicarse,
// Prisión de Raíces (Elfo), copiar habilidades ajenas y Buki (arma viva).
// Pieza del motor de combate: engine() en src/motor.js las arma en orden; el índice está allí.
import { COMUN } from "../razas/base.js";
import { STATS, derive, uid } from "../rules.js";
import { visual } from "../visual.js";
import { MAX_FIGHTERS, OPUESTOS, arr, chance, duradero, elems, enlaces, isBasic, isWeapon, norm, pick, turnsText } from "./comun.js";

export function efectos(M) {
  const { S, formulas, rules, field } = M;
  // De otras piezas:
  const { D, D0, act, active, alive, bank, byId, drop, energize, ev, fits, flag, fx, gap, giveSt, gone, hasSt, heal, hurt, int, near, rankOf, rescale, shape, strike, toughness, traits, unbind, vars } = enlaces(M);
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

  Object.assign(M, { groupOf, perform, table, one, roots, runEfectos, effectsOf, copy, wield, infuse });
}
