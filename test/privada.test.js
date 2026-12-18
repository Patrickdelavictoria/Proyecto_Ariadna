import {test} from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import {openDatabase} from "../src/d1.js";
import {createApp} from "../src/app.js";
import {portal} from "../src/privada.js";
import {crearCuenta,clave,perfiles} from "../src/cuentas.js";
import {cripta} from "../src/cripta.js";
import {walkable,validLayer,PROPS} from "../src/tiles.js";

test("Cripta iluminada con rutas continuas y espacio para jefes",()=>{
  const m=cripta();
  assert.equal(m.cols*m.rows,900);
  for(const k of ["tiles","props"])assert.ok(validLayer(k,m[k]));
  assert.equal([...m.props].filter(p=>PROPS[p].light).length,16);
  const vistos=new Set([m.spawn.y*30+m.spawn.x]);
  for(const i of vistos)for(const j of [i+1,i-1,i+30,i-30])if(walkable(m,j%30,Math.floor(j/30)))vistos.add(j);
  for(let y=0;y<30;y++)for(let x=0;x<30;x++){
    assert.equal(vistos.has(y*30+x),walkable(m,x,y));
    if(x>=10&&x<=18&&y>=10&&y<=18)assert.ok(walkable(m,x,y));
  }
});

test("Mesa privada, permisos, laboratorios independientes y cierre de sesión",async t=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),"portal-"));
  const DB=openDatabase(":memory:",fs.readFileSync("db/schema.sql","utf8"));
  const core=createApp({DB,assetsDir:"public",uploadsDir:path.join(dir,"niveles"),env:{ADMIN_EMAIL:"patrick@mesa.invalid",PRIVADA:true}});
  const cuentas={},passwords={},origin="https://mesa.invalid";
  for(const n of Object.keys(perfiles))cuentas[n]=await crearCuenta(passwords[n]=clave());
  let app=await portal({DB,core,origin,cuentas});
  t.after(()=>{app.close();DB.close();fs.rmSync(dir,{recursive:true,force:true});});
  function cliente(){
    let cookie="",espacio="";
    async function pedir(p,b,status=200,extra={}){
      const api=p==="/api",headers={cookie,origin,"X-Espacio":espacio,"X-Mesa":"1",...extra};
      const req=new Request(origin+p,{headers,method:b?"POST":"GET",body:b?(api?JSON.stringify(b):new URLSearchParams(b)):undefined});
      const r=await app.fetch(req);
      const txt=await r.text();
      assert.equal(r.status,status,p+" "+txt.slice(0,100));
      if(r.headers.has("set-cookie"))cookie=r.headers.get("set-cookie").split(";")[0];
      if(p==="/"&&txt.includes("data-espacio"))espacio=txt.match(/data-espacio="([^"]+)"/)[1];
      return api?JSON.parse(txt):txt;
    }
    return {pedir,login:n=>pedir("/entrar",{usuario:n,clave:passwords[n]},303),
      elegir:modo=>pedir("/elegir",{modo},303),
      estado:async()=>{await pedir("/");return pedir("/api",{kind:"state"});}};
  }
  const d=cliente(),p=cliente(),l=cliente(),m=cliente();
  assert.match(await p.pedir("/"),/media\/ui\/noche.webp/);
  for(const asset of ["ui/noche.webp","ui/filigrana.webp","vistas/vincere.png","vistas/dranx.png","vistas/sakury.png","marca.webp"]){
    const r=await app.fetch(new Request(origin+"/media/"+asset));
    assert.equal(r.status,200,asset);
    assert.match(r.headers.get("content-type"),/^image\//);
  }
  await p.pedir("/media/vistas/otro.png",null,401);
  await p.pedir("/api",{kind:"state"},401);
  await p.pedir("/entrar",{usuario:"patrick",clave:"error"},401);
  await p.pedir("/entrar",{},403,{origin:"https://otro.invalid"});
  await d.login("diana");
  await d.pedir("/elegir",{modo:"dranx"},403);
  await d.elegir("dm");
  const dm=await d.estado();
  assert.equal(dm.seat,19);
  assert.equal(dm.sheets[2].name,"Dranx");
  assert.deepEqual(DB.db.prepare("SELECT seat FROM seats WHERE seat<=18").all(),[{seat:2}]);
  await p.login("patrick");
  await p.elegir("dm");
  assert.equal((await p.estado()).admin,true);
  await p.pedir("/api",{kind:"assign",target:1,self:true},403);
  await p.elegir("dranx");
  await p.pedir("/api",{kind:"state"},412);
  const jugador=await p.estado();
  assert.equal(jugador.seat,2);
  assert.ok(!jugador.admin&&!jugador.lab);
  await p.pedir("/dev/login?as=patrick",null,403);
  for(const [c,n] of [[l,"lia"],[m,"maple"]]){
    await c.login(n);
    await c.pedir("/elegir",{modo:"dm"},403);
    await c.pedir("/elegir",{modo:"dranx"},403);
    await c.elegir("lab");
    assert.match(await c.pedir("/dev/razas"),/Cripta/);
    await c.pedir("/dev/login?as=patrick",null,404);
  }
  await l.pedir("/dev/login",{as:"patrick",raza:"Elfo",contra:"Oni",rival:"manual"},303);
  const lab=await l.estado();
  assert.equal(lab.seat,4);
  assert.equal(lab.map.cols,30);
  assert.equal(lab.map.rows,30);
  assert.ok(lab.fights.length);
  await l.pedir("/dev/lado",{a:"rival"},303);
  assert.equal((await l.estado()).seat,5);
  await m.pedir("/dev/login",{raza:"Oni",contra:"nadie"},303);
  assert.equal((await m.estado()).fights.length,0);
  assert.equal((await l.estado()).seat,5);
  assert.equal((await p.estado()).fights.length,0);
  assert.equal(DB.db.prepare("SELECT count(*) AS n FROM places WHERE code='PRUEBAS'").get().n,0);
  await p.pedir("/logout",{},303);
  await p.pedir("/api",{kind:"state"},401);
  app.close();
  app=await portal({DB,core,origin,cuentas});
  await d.pedir("/api",{kind:"state"},401);
  assert.equal(DB.db.prepare("SELECT max(rev) AS r FROM character_events WHERE player=2").get().r,dm.sheets[2].rev);
});
