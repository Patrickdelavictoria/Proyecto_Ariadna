// El quinto intento de supervivencia según el nivel (lore/caidas.json).
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { mesaViva } from "../scripts/simular-mundo.js";
import { claro } from "../scripts/ayuda-mundo.js";
import { sobrevivir } from "../src/creacion.js";
import { enAlianza } from "../src/campamento.js";
import { loadLore, sheetFromTemplate } from "../src/rules.js";

const leer = (f) => JSON.parse(fs.readFileSync(new URL("../" + f, import.meta.url), "utf8"));
const lore = loadLore(new URL("../lore/maple.json", import.meta.url), leer("src/catalog.json")), CAIDAS = leer("lore/caidas.json");
const caido = () => { const s = sheetFromTemplate([...lore.characters.values()][0]); s.cur.pv = 0; s.dead = true; return s; };

test("El quinto intento depende del nivel; los cuatro primeros, no", () => {
  for (const lista of Object.values(CAIDAS)) for (const c of lista) assert.ok(c.id && c.texto && c.peso > 0 && ["azar", "campamento", "aqui"].includes(c.destino), JSON.stringify(c));
  const s = caido(), objetos = s.inv.length;
  let anterior;
  for (let vez = 0; vez < 12; vez++) {
    Object.assign(s, { dead: true, secuelas: "" }); s.cur.pv = 0;
    for (const n of [1, 2, 3, 4]) { sobrevivir(s, lore, 10, 1, "0"); assert.deepEqual([s.dead, s.intentos], [true, n]); }
    const texto = sobrevivir(s, lore, 10, 1, "0");
    assert.deepEqual([s.dead, s.muerto, s.cur.pv, s.intentos], [false, undefined, 1, undefined]);
    assert.equal(s.secuelas.match(/Secuela permanente/g).length, 4, "las secuelas se quedan");
    assert.equal(s.inv.length, objetos);
    assert.ok(texto.endsWith(s.rescate.texto)); assert.notEqual(s.rescate.id, anterior, "no se repite dos veces seguidas");
    anterior = s.rescate.id;
  }
  for (const nivel of [undefined, "4", "constructor"]) {
    const t = caido(); t.intentos = 4;
    sobrevivir(t, lore, 10, 1, nivel);
    assert.ok(t.muerto, "en el nivel " + nivel + " sigue siendo definitivo");
  }
});

test("Tras el quinto intento la ficha aparece donde diga el desenlace", async () => {
  const mesa = await mesaViva({ jugadores: 1 }), sitio = await claro(mesa), vistos = new Set();
  try {
    for (let i = 0; i < 60 && vistos.size < 3; i++) {
      await mesa.colocar({ 1: sitio });
      const { rev, sheet } = await mesa.sql("SELECT rev,sheet FROM character_events WHERE player=1 ORDER BY rev DESC LIMIT 1").first(), s = JSON.parse(sheet);
      await mesa.sql("UPDATE character_events SET sheet=? WHERE player=1 AND rev=?", JSON.stringify({ ...s, cur: { pv: 0, pma: 1, pe: 1 }, dead: true, intentos: 4 }), rev).run();
      const r = await mesa.api(1, { kind: "sheet", op: "sobrevivir", player: 1, rev });
      assert.equal(r.status, 200, r.data.error);
      const { rescate, dead, muerto } = r.data.sheets[1], t = (await mesa.mapa()).tokens.find((k) => k.seat === 1), m = await mesa.mapa();
      assert.deepEqual([dead, !!muerto], [false, false]);
      if (!rescate || rescate.at === s.rescate?.at) continue; // esta vez sobrevivió con el dado
      const lejos = Math.max(Math.abs(t.x - sitio[0]), Math.abs(t.y - sitio[1]));
      if (rescate.destino === "aqui") assert.equal(lejos, 0);
      else assert.ok(lejos > 6, "se movió");
      if (rescate.destino === "campamento") assert.ok(enAlianza(m, t));
      assert.equal(m.fog[t.y * m.cols + t.x], "1", "y ve dónde está");
      vistos.add(rescate.destino);
    }
    assert.equal(vistos.size, 3, "salieron los tres: " + [...vistos]);
  } finally { mesa.cerrar(); }
});
