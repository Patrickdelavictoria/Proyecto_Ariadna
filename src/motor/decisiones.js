// Decisiones automáticas: qué hace un enemigo o compañero que lleva la máquina
// y cuándo le conviene esquivar (solo a vida o muerte, regla de Diana).
// Pieza del motor de combate: engine() en src/motor.js las arma en orden; el índice está allí.
import { rangeOfAbility } from "../battlefield.js";
import { evaluate } from "../formula.js";
import { MAX_FIGHTERS, enlaces } from "./comun.js";

export function decisiones(M) {
  const { S, rules, field } = M;
  // De otras piezas:
  const { D, agresor, alive, blocked, byId, canPay, closer, guarda, near, one, postsFor, shape, spot, targetsFor, toughness, traits } = enlaces(M);
  // ---------- decisiones automáticas ----------
  const baseOf = (a) => (a.carga ? a.carga.dano : a.oleadas ? a.oleadas[0].base : a.base);
  // La mejor acción para un enemigo: cura si un aliado está bajo; si no, el mayor daño al más débil.
  // En el mapa cuenta con sus PM: se acerca lo justo para llegar o, si no llega a nadie, avanza hacia el grupo.
  function aiPlan(x) {
    const e = x.e, hp = (y) => y.e.cur.pv / Math.max(1, D(y.e).PV), known = new Map(), contra = agresor(x);
    if (contra === null) return null; // criatura mansa a la que nadie ha agredido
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
      let valid = targetsFor(x, a, { anywhere: true }).filter((y) => !contra || y === contra || y.side === x.side), posts = null;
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
        try { score = evaluate(baseOf(a), { A: D(e), B: D(t.e), N: 1 }, undefined, M.azar) * (["todos", "fila"].includes(a.objetivo) ? valid.length : 1); } catch { score = 1; }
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
    try { meta = evaluate(rules.esquivaMeta, { A, B, DMG: p.bruto }, undefined, M.azar); } catch { return false; }
    const bonus = Math.floor(B.ESQ / 10), k = Math.max(1, ...traits(t.e, "esq")), need = meta / k - bonus;
    const one = Math.min(1, Math.max(0, (100 - need) / 100)), pDodge = 1 - (1 - one) ** (t.e.dadosEsq || 1);
    return (1 - pDodge) * (p.lleno ?? p.bruto) < p.final;
  }

  Object.assign(M, { baseOf, aiPlan, deadly, agile, canDodge, aiDodge });
}
