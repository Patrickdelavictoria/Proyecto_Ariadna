// Domesticar una criatura (src/mascotas.js): quién puede, qué lleva consigo su dueño y qué pasa en una pelea.
import test from "node:test";
import assert from "node:assert/strict";
import { mesaViva } from "../scripts/simular-mundo.js";
import { claro } from "../scripts/ayuda-mundo.js";
import { REPOSO } from "../src/mascotas.js";

const DM = 19, VIRUTA = 21;
const hoja = async (mesa, p) => JSON.parse((await mesa.sql("SELECT sheet FROM character_events WHERE player=? ORDER BY rev DESC LIMIT 1", p).first()).sheet);
// Cambia la ficha guardada sin pasar por la mesa.
const retocar = async (mesa, p, cambios) => mesa.sql("UPDATE character_events SET sheet=? WHERE player=? AND rev=(SELECT max(rev) FROM character_events WHERE player=?)", JSON.stringify({ ...await hoja(mesa, p), ...cambios }), p, p).run();
const BESTIA = { raizEspiritual: { tipo: "Dual", elementos: ["Agua", "Bestia"] } };
const confiar = (mesa, bandada, p, v) => mesa.sql("INSERT OR REPLACE INTO mundo_confianza(place,bandada,jugador,confianza,ganado,dia,motivo,visto) VALUES(1,?,?,?,0,'','prueba',?)", bandada, p, v, Date.now()).run();
const suya = (m, p) => m.tokens.filter((t) => t.mascota === p);
const ver = async (mesa, p) => (await mesa.api(p, { kind: "state" })).data;
const llevar = (mesa, p, token) => mesa.api(p, { kind: "mascota", op: "llevar", token });

// Dos jugadores en un claro. El primero tiene raíz Bestia y al lado una Viruta. Las demás de su bandada, a unos pasos.
async function junto(opciones = {}) {
  const mesa = await mesaViva({ jugadores: 2, ...opciones }), [x, y] = await claro(mesa), m = await mesa.mapa();
  const bandada = m.tokens.find((t) => t.bandada).bandada, grupo = m.tokens.filter((t) => t.bandada === bandada);
  grupo.forEach((t, i) => Object.assign(t, { x: x + 1 + i % 3, y: y + (i < 3 ? 0 : 1) }));
  await mesa.sql("UPDATE maps SET tokens=?,rev=rev+1 WHERE place=1", JSON.stringify(m.tokens)).run();
  await mesa.colocar({ 1: [x, y], 2: [x - 3, y] });
  await retocar(mesa, 1, BESTIA);
  return { mesa, x, y, bandada, viruta: grupo[0].id };
}

test("Domesticar · hace falta raíz Bestia, estar a su lado y la confianza de la bandada", async () => {
  const { mesa, viruta, bandada, x, y } = await junto();
  try {
    let v = await ver(mesa, 1);
    assert.equal(v.map.tokens.find((t) => t.id === viruta).doma, true, "se le ofrece");
    assert.equal((await ver(mesa, 2)).map.tokens.some((t) => t.doma), false, "sin la raíz no se ofrece nada");
    assert.equal((await llevar(mesa, 2, viruta)).status, 409, "está lejos");
    await mesa.colocar({ 2: [x + 1, y - 1] });
    assert.equal((await llevar(mesa, 2, viruta)).status, 403, "ni estando a su lado");
    assert.equal((await mesa.api(DM, { kind: "mascota", op: "llevar", token: viruta })).status, 403);

    for (const [trato, dice] of [[0, /no te conoce/], [20, /no te sigue/], [-30, /recuerda de ti/]]) {
      await confiar(mesa, bandada, 1, trato);
      const r = await llevar(mesa, 1, viruta);
      assert.equal(r.status, 200); assert.equal(r.data.mascota.ok, false); assert.match(r.data.mascota.texto, dice);
    }
    assert.equal((await hoja(mesa, 1)).mascota, undefined);

    await confiar(mesa, bandada, 1, 45);
    const r = await llevar(mesa, 1, viruta);
    assert.equal(r.data.mascota.ok, true, JSON.stringify(r.data));
    const { mascota } = await hoja(mesa, 1), m = await mesa.mapa(), t = m.tokens.find((k) => k.id === viruta);
    assert.deepEqual([mascota.creature, mascota.nivel, t.kind, t.sigue, t.mascota, t.bandada], [VIRUTA, 1, "ally", 1, 1, undefined]);
    assert.ok(mascota.nombre.startsWith("Viruta")); assert.equal(t.color, mascota.color);
    v = await ver(mesa, 1);
    assert.equal(v.map.tokens.find((k) => k.id === viruta).mascota, true);
    assert.equal(v.map.tokens.some((k) => k.doma), false, "una por persona: ya no se ofrecen más");
    assert.equal((await llevar(mesa, 1, m.tokens.find((k) => k.bandada === bandada).id)).status, 400);
    assert.equal((await ver(mesa, 2)).map.tokens.find((k) => k.id === viruta).mascota, undefined, "a los demás no se les dice de quién es");
  } finally { mesa.cerrar(); }
});

test("Domesticada · anda con su dueño, cambia de nivel con él y ya no vaga con las demás", async () => {
  const { mesa, viruta, bandada } = await junto();
  try {
    await confiar(mesa, bandada, 1, 60);
    assert.equal((await llevar(mesa, 1, viruta)).data.mascota.ok, true);
    const yo = async () => (await mesa.mapa()).tokens.find((t) => t.seat === 1);
    for (const [dx, dy] of [[0, -1], [0, -1], [-1, 0]]) {
      const t = await yo(), r = await mesa.api(1, { kind: "map", op: "move", place: 1, token: t.id, x: t.x + dx, y: t.y + dy, mapOnly: true });
      assert.equal(r.status, 200, r.data.error);
      const m = await mesa.mapa(), [p] = suya(m, 1), a = m.tokens.find((k) => k.seat === 1);
      assert.equal(Math.max(Math.abs(p.x - a.x), Math.abs(p.y - a.y)), 1, "siempre a su lado");
    }
    const antes = suya(await mesa.mapa(), 1)[0];
    for (let i = 0; i < 12; i++) await mesa.app.wander(() => .9, { now: Date.now() + i * 1400 });
    const luego = suya(await mesa.mapa(), 1)[0];
    assert.deepEqual([luego.x, luego.y], [antes.x, antes.y], "no pasea por su cuenta");

    // El DM lo lleva a otro nivel.
    const otro = (await mesa.sql("SELECT id FROM places WHERE id<>1 ORDER BY id LIMIT 1").first()).id;
    await mesa.sql("DELETE FROM maps WHERE place=?", otro).run();
    const { rev } = await mesa.sql("SELECT max(rev) rev FROM character_events WHERE player=1").first();
    const r = await mesa.api(DM, { kind: "sheet", op: "move", player: 1, rev, place: otro });
    assert.equal(r.status, 200, r.data.error);
    const alla = (await ver(mesa, 1)).map;
    assert.equal(alla.place, otro); assert.equal(alla.tokens.filter((t) => t.mascota).length, 1);
    await mesa.api(DM, { kind: "state", mapPlace: 1 });
    assert.equal(suya(await mesa.mapa(), 1).length, 0, "aquí ya no está");
  } finally { mesa.cerrar(); }
});

test("Domesticada en una pelea · va con su dueño, actúa sola y si cae descansa un rato", async () => {
  const { mesa, viruta, bandada } = await junto();
  try {
    await confiar(mesa, bandada, 1, 60);
    await llevar(mesa, 1, viruta);
    const pelear = async () => {
      const r = await mesa.api(DM, { kind: "fight", op: "create", name: "Prueba", place: 1, players: [1], enemies: [{ creature: 1013 }] });
      assert.equal(r.status, 200, r.data.error);
      const f = await mesa.sql("SELECT * FROM fights ORDER BY id DESC LIMIT 1").first();
      return { id: f.id, state: JSON.parse(f.state) };
    };
    const { id, state } = await pelear(), pet = state.fighters.find((x) => x.mascota === 1);
    assert.deepEqual([pet.side, pet.creature, pet.token, pet.e.auto, pet.e.cur.pv > 0], ["A", VIRUTA, viruta, true, true]);
    assert.equal((await ver(mesa, 1)).fights[0].fighters.find((x) => x.fid === pet.fid).side, "A");
    // Cae en la pelea, y el DM la da por ganada.
    pet.e.cur.pv = 0; pet.e.dead = true;
    await mesa.sql("UPDATE fights SET state=? WHERE id=?", JSON.stringify(state), id).run();
    for (const [op, mas] of [["finish", {}], ["close", { xp: 0 }]]) { const r = await mesa.api(DM, { kind: "fight", op, fight: id, ...mas }); assert.equal(r.status, 200, op + ": " + r.data.error); }
    const { mascota } = await hoja(mesa, 1);
    assert.ok(mascota.herida > Date.now() + REPOSO - 60e3, "sigue siendo suya, pero herida");
    await mesa.api(1, { kind: "state" });
    assert.equal(suya(await mesa.mapa(), 1).length, 1, "y sigue a su lado");
    const dos = await pelear();
    assert.equal(dos.state.fighters.some((x) => x.mascota), false, "herida no pelea");
    await mesa.api(DM, { kind: "fight", op: "cancel", fight: dos.id });
    await retocar(mesa, 1, { mascota: { ...mascota, herida: Date.now() - 1 } });
    assert.equal((await pelear()).state.fighters.filter((x) => x.mascota === 1).length, 1, "descansada, vuelve");
    assert.equal((await mesa.api(1, { kind: "mascota", op: "soltar" })).status, 409, "a media pelea no se suelta");
  } finally { mesa.cerrar(); }
});

test("Dejarla ir · vuelve con las suyas; también puede hacerlo el DM", async () => {
  const { mesa, viruta, bandada } = await junto();
  try {
    await confiar(mesa, bandada, 1, 60);
    await llevar(mesa, 1, viruta);
    assert.equal((await mesa.api(2, { kind: "mascota", op: "soltar", player: 1 })).status, 409, "cada quien la suya");
    const r = await mesa.api(1, { kind: "mascota", op: "soltar" });
    assert.equal(r.data.mascota.ok, true, JSON.stringify(r.data));
    let t = (await mesa.mapa()).tokens.find((k) => k.id === viruta);
    assert.deepEqual([t.kind, t.bandada, t.mascota, t.sigue], ["enemy", bandada, undefined, undefined]);
    assert.equal((await hoja(mesa, 1)).mascota, undefined);
    await llevar(mesa, 1, viruta);
    assert.ok((await hoja(mesa, 1)).mascota);
    assert.equal((await mesa.api(DM, { kind: "mascota", op: "soltar", player: 1 })).data.mascota.ok, true);
    t = (await mesa.mapa()).tokens.find((k) => k.id === viruta);
    assert.equal(t.kind, "enemy");
  } finally { mesa.cerrar(); }
});
