import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createApp } from "../src/app.js";
import { openDatabase } from "../src/d1.js";
import { TerrainLayer, mountTerrain } from "../public/phaser-terrain.js";

test("Phaser se entrega bajo sesión, por separado y sin publicar node_modules", async t => {
  const root = fileURLToPath(new URL("../", import.meta.url));
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ariadna-phaser-test-"));
  t.after(() => fs.rmSync(dir, {recursive:true, force:true}));
  const DB = openDatabase(":memory:", fs.readFileSync(path.join(root, "db/schema.sql"), "utf8"));
  t.after(() => DB.db.close());
  const email = "admin@example.com", id = "900000000000000001";
  const app = createApp({DB, env:{ADMIN_EMAIL:email}, assetsDir:path.join(root,"public"), uploadsDir:path.join(dir,"niveles")});
  const token = crypto.randomBytes(32).toString("base64url");
  const digest = crypto.createHash("sha256").update(token).digest("base64url");
  DB.db.prepare("INSERT INTO members(email,discord_id) VALUES(?,?)").run(email,id);
  DB.db.prepare("INSERT INTO sessions(digest,discord_id,email,expires) VALUES(?,?,?,?)").run(digest,id,email,Date.now()+60000);
  const get = (url, session=true) => app.fetch(new Request("https://mesa.test"+url, {
    headers:session ? {Cookie:"__Host-mesa="+token} : {}
  }));
  assert.doesNotMatch(await (await get("/")).text(), /vendor\/phaser|phaser-terrain/);
  for (const url of ["/vendor/phaser.js", "/phaser-terrain.js"]) {
    assert.match(await (await get(url,false)).text(), /Mesa privada/);
    const response = await get(url);
    assert.equal(response.status,200);
    assert.match(response.headers.get("content-type"),/javascript/);
    assert.match(response.headers.get("cache-control"),/private/);
    const source = await response.text();
    if (url.startsWith("/vendor")) {
      assert.match(source,/MIT License/);
      assert.match(source,/4\.3\.0/);
    } else assert.match(source,/export function mountTerrain/);
  }
  assert.equal((await get("/node_modules/phaser/package.json")).status,404);
});

test("el terreno sigue la cámara y recicla solo los bloques visibles y vigentes", () => {
  const created = [], removed = [], destroyed = [];
  let scroll;
  const scene = {
    cameras:{main:{setScroll:(x,y) => { scroll = [x,y]; }}},
    textures:{
      addCanvas:(key,source) => created.push([key,source]),
      remove:key => removed.push(key)
    },
    add:{image:(x,y,key) => ({
      setOrigin(){return this;}, setDepth(){return this;},
      setPosition(x,y){this.pos=[x,y];return this;},
      setDisplaySize(w,h){this.size=[w,h];return this;},
      destroy(){destroyed.push(key);}
    })}
  };
  const blocks = [{cells:[16,8]}, {cells:[3,8]}];
  const map = {cam:{x:4.6,y:2.1},data:{tiles:"?"},chunk:cx=>blocks[cx]};
  const layer = new TerrainLayer(scene,map);
  const frame = {s:20, x0:0,y0:0,x1:18,y1:7};
  layer.render(frame);
  layer.render(frame);
  assert.deepEqual(scroll,[5,2]);
  assert.equal(created.length,2);
  const edge = layer.parts.get("bloque-1-0").image;
  assert.deepEqual(edge.pos,[320,0]);
  assert.deepEqual(edge.size,[60,160]);
  layer.render({...frame,x0:16,s:30});
  assert.deepEqual(edge.pos,[480,0]);
  assert.deepEqual(removed,["bloque-0-0"]);
  blocks[1] = {cells:[3,8]};
  layer.render({...frame,x0:16});
  assert.equal(created.length,3);
  assert.equal(created[2][1],blocks[1]);
  map.data = {};
  layer.render(frame);
  assert.equal(layer.parts.size,0);
  assert.deepEqual(removed,["bloque-0-0","bloque-1-0","bloque-1-0"]);
  assert.deepEqual(destroyed,removed);
});

test("la escena toma un solo reloj y lo devuelve incluso si se pierde WebGL", t => {
  const host = {style:{},setAttribute(){},remove(){this.removed=true;}};
  const previous = Object.getOwnPropertyDescriptor(globalThis, "document");
  globalThis.document = {createElement:() => host,hidden:false};
  t.after(() => {
    if (previous) Object.defineProperty(globalThis,"document",previous);
    else delete globalThis.document;
  });
  const clock = [], renderers = [], errors = [];
  let scene, destroys = 0, frames = 0;
  const Phaser = {
    Scene:class {}, Scale:{NONE:0}, WEBGL:2, AUTO:0,
    Game:class {
      constructor(config) {
        this.canvas = new EventTarget();
        this.renderer = {type:2};
        scene = new config.scene();
        scene.game = this;
        scene.scale = config;
        scene.create();
      }
      destroy(){destroys++;}
    }
  };
  const surface = {
    el:{isConnected:true,prepend(){}},data:{},w:480,h:320,resize(){},
    externalLoop:enabled=>clock.push(enabled),
    draw(){frames++;}
  };
  const dispose = mountTerrain(Phaser,surface,label=>renderers.push(label),error=>{
    errors.push(error);
    dispose();
  });
  assert.deepEqual(clock,[]);
  scene.update();
  scene.update();
  assert.deepEqual(clock,[true]);
  assert.deepEqual(renderers,["WebGL"]);
  scene.game.canvas.dispatchEvent(new Event("webglcontextlost"));
  dispose();
  scene.update();
  assert.equal(host.removed,true);
  assert.equal(errors.length,1);
  assert.equal(frames,2);
  assert.equal(destroys,1);
  assert.deepEqual(clock,[true,false]);
});
