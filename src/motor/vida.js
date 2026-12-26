// Vida, caídas y estados: PV, energía, curar, dañar, caer y levantarse,
// poner y quitar estados, debilitaciones (Chōzoku).
// Pieza del motor de combate: engine() en src/motor.js las arma en orden; el índice está allí.
import { MAX_ESTADOS, arr, caduca, chance, defensas, duradero, enlaces, norm, pick, turnsText } from "./comun.js";

export function vida(M) {
  const { S, rules } = M;
  // De otras piezas:
  const { D, active, alive, byId, current, ev, ev0, flag, fx, int, one, provoca, pulse, spend, spent, traits, vars } = enlaces(M);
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
    if (dmg > 0 && opts.from) provoca(byId(opts.from), x); // zonas y golpes que no pasan por strike()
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
      const antes = D(e);
      e.st = (e.st || []).filter(duradero);
      if (phoenix.estado) e.st.push({ ...structuredClone(phoenix.estado), de: x.fid, propio: true, ...(phoenix.estado.dias || phoenix.estado.meses ? { caduca: caduca(phoenix.estado) } : {}) });
      // Con los estados pasajeros se va lo que daban de más esta ronda: los PA y el movimiento no quedan por encima del máximo.
      const ahora = D(e);
      for (const [k, K] of [["pa", "PA"], ["pm", "PM"]]) if (Math.floor(ahora[K]) < Math.floor(antes[K])) e.cur[k] = Math.min(e.cur[k], Math.floor(ahora[K]));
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
    if (own) s.propio = true; else if (!M.ticking && current() === x) s.nuevo = true; // recibido en pleno turno: este no cuenta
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
    // La dosis pertenece a la invocación incluso si otra habilidad limpia sus estados.
    if (e.torreta && s.nombre === "Esteroides" && e.st.some(k => k.nombre === s.nombre)) e.dosisVegetal = true;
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

  Object.assign(M, { rescale, energize, heal, drop, unbind, hurt, thresholds, bank, rankOf, immune, giveSt, anomaly });
}
