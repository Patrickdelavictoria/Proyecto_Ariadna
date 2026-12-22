// Modo demostración: la partida de prueba se precarga completa y Patrick cambia entre Vincere y DM provisional.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";
import { openDatabase } from "../src/d1.js";
import { createApp } from "../src/app.js";
import { setupDemo } from "../src/dev.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const origin = "http://localhost:3000";

test("la demostración se precarga sin errores y Patrick cambia de papel", async () => {
  const DB = openDatabase(":memory:", fs.readFileSync(path.join(root, "db/schema.sql"), "utf8"));
  const env = { ADMIN_EMAIL: "admin@demo.local", DEMO_MODE: "1" };
  const app = createApp({ DB, env, assetsDir: path.join(root, "public"), uploadsDir: fs.mkdtempSync(path.join(os.tmpdir(), "ariadna-demo-")) });
  const warnings = [];
  const warn = console.warn;
  console.warn = (...a) => warnings.push(a.join(" "));
  const dev = await setupDemo({ DB, app, origin, adminEmail: env.ADMIN_EMAIL });
  console.warn = warn;
  assert.equal((await DB.prepare("SELECT cols FROM maps WHERE place=1").first()).cols,300);
  const fichas=JSON.parse((await DB.prepare("SELECT tokens FROM maps WHERE place=1").first()).tokens);
  assert.equal(fichas.filter(t=>t.bandada).length,45);
  assert.deepEqual(fichas.filter(t=>t.gacha).map(t=>[t.x,t.y]),[[146,153],[154,153]]);
  assert.deepEqual(fichas.filter(t=>t.kind==="npc").map(t=>t.name).sort(),["Brando","Edwin","Jojaro","Kairo","Lycoris","Noire","Raegar"]);
  assert.deepEqual(warnings, [], "la partida de prueba se precarga completa");

  const login = async (papel) => {
    const r = await dev.handle(new Request(origin + "/dev/login?as=patrick&papel=" + papel));
    assert.equal(r.status, 303);
    return r.headers.get("set-cookie").split(";")[0];
  };
  const state = async (cookie) => (await app.fetch(new Request(origin + "/api", { method: "POST", headers: { "Content-Type": "application/json", "X-Mesa": "1", Origin: origin, Cookie: cookie }, body: JSON.stringify({ kind: "state" }) }))).json();

  let s = await state(await login("jugador"));
  assert.equal(s.seat, 1);
  assert.equal(s.sheets[1].name, "Vincere");
  assert.equal(s.admin, true);
  assert.equal(s.demo, true);
  s = await state(await login("dm"));
  assert.equal(s.seat, 19);
  assert.ok(s.sheets[1] && s.sheets[2] && s.sheets[3], "como DM ve las fichas de su grupo");
  assert.equal(s.sheets[1].name, "Vincere", "la ficha de Vincere sigue intacta");
});

test("los archivos del navegador no tienen errores de sintaxis", () => {
  for (const f of fs.readdirSync(path.join(root, "public")).filter((n) => n.endsWith(".js") && !/^(import|export)\b/m.test(fs.readFileSync(path.join(root, "public", n), "utf8")))) assert.doesNotThrow(() => new vm.Script(fs.readFileSync(path.join(root, "public", f), "utf8"), { filename: f }));
});

test("el laboratorio retira jefes, invocaciones y rivales de pruebas anteriores", async t => {
  const DB = openDatabase(":memory:", fs.readFileSync(path.join(root, "db/schema.sql"), "utf8"));
  const env = { ADMIN_EMAIL: "admin@demo.local", DEMO_MODE: "1" };
  const uploadsDir = fs.mkdtempSync(path.join(os.tmpdir(),"ariadna-cripta-"));
  t.after(()=>fs.rmSync(uploadsDir,{recursive:true,force:true}));
  const app = createApp({ DB, env, assetsDir: path.join(root,"public"), uploadsDir });
  const dev = await setupDemo({ DB, app, origin, adminEmail:env.ADMIN_EMAIL });
  async function entrar(contra) {
    const r = await dev.handle(new Request(origin+"/dev/login?as=prueba&personaje=73&contra="+contra));
    assert.equal(r.status,303);
    const row = await DB.prepare("SELECT tokens FROM maps WHERE place=(SELECT id FROM places WHERE code='PRUEBAS')").first();
    return JSON.parse(row.tokens);
  }
  const jefe = await entrar("jefe-1013");
  assert.ok(jefe.some(x=>x.creature===1013));
  // Una prueba ya cerrada deja sobrevivientes sin pelea activa que cancelar.
  await DB.prepare("UPDATE fights SET status='end' WHERE place=(SELECT id FROM places WHERE code='PRUEBAS')").run();
  const nueva = await entrar("criaturas");
  assert.ok(!nueva.some(x=>x.creature===1013 || x.summon));
  assert.equal(nueva.filter(x=>x.kind==="enemy").length,2);
  const duelo = await entrar("Elfo");
  assert.ok(!duelo.some(x=>x.kind==="enemy"));
  assert.ok(duelo.some(x=>x.seat===5));
  const sala = await entrar("nadie");
  assert.ok(!sala.some(x=>x.seat===5 || x.made || x.summon));
});
