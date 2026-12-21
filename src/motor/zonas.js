// Zonas en el tablero (lluvias, auras de suelo): qué hacen a quien está dentro.
// Pieza del motor de combate: engine() en src/motor.js las arma en orden; el índice está allí.
import { chance, enlaces } from "./comun.js";

export function zonas(M) {
  const { S, rules, field } = M;
  // De otras piezas:
  const { D, bank, byId, dealt, ev0, factor, hurt, int, perform, table, toughness, within } = enlaces(M);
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

  Object.assign(M, { openZone, zoneTurn });
}
