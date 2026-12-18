import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import { criaturaVisual, loadKit, lookOf } from "../src/chibi.js";
import { loadLore } from "../src/rules.js";
import { acciones, racialesDe } from "../src/raciales.js";
import { visual } from "../src/visual.js";
const leer = file => fs.readFileSync(new URL("../"+file,import.meta.url));
const lore = loadLore(new URL("../lore/maple.json",import.meta.url),JSON.parse(leer("src/catalog.json")));
lore.chibi=loadKit(new URL("../media/chibi/kit.json",import.meta.url));
function png(url,h) {
  const buf=leer(url.slice(1));
  assert.equal(buf.toString("ascii",1,4),"PNG");
  assert.equal(buf.readUInt32BE(16),144); assert.equal(buf.readUInt32BE(20),h);
}
test("Cada raza tiene una hoja de ocho filas sin modificar la ficha ni tapar al avatar",()=>{
  const urls=new Set();
  for(const r of lore.races.values()){
    const s={raza:r.name}, look=lookOf(s,lore);
    assert.deepEqual(s,{raza:r.name});
    const url=look.pieces[r.id].layers[0].url;
    png(url,384);urls.add(url);
    assert.equal(lookOf({...s,avatar:null},lore),null);
    assert.deepEqual(lookOf({...s,avatar:lore.chibi.default},lore).parts,lore.chibi.default.parts);
  }
  assert.equal(urls.size,50); assert.equal(lookOf({raza:""},lore),null);
});
test("El bestiario incluye seis tiras por criatura y respeta los sprites del DM",()=>{
  assert.equal(lore.creatures.size,27);
  for(const c of lore.creatures.values()){
    const s=criaturaVisual(c.id);
    for(const a of ["quieto","ataque","magia","golpe","esquiva","caer"]) png(s.anims[a].url,48);
    assert.equal(criaturaVisual(c.id,{anims:{quieto:{img:"mio.png"}}}).anims.quieto.url,"/banner/mio.png");
  }
  assert.equal(criaturaVisual(15000),null);
});
test("La Viruta usa el dibujo nuevo y camina en cuatro direcciones",()=>{
  const v=criaturaVisual(21);
  assert.match(v.anims.quieto.url,/\/media\/chibi\/viruta\//);
  assert.deepEqual(v.anims.caminar.filas,["abajo","izquierda","derecha","arriba"]);
  png(v.anims.caminar.url,192);
  assert.equal(criaturaVisual(21,{anims:{quieto:{img:"mio.png"}}}).anims.caminar,undefined);
});
test("Iconos y animaciones para las raciales, variantes y habilidades de criaturas",()=>{
  const sellos=vm.runInNewContext(leer("public/sellos.js").toString()+"\nsellos");
  const razas=[...lore.races.values()].flatMap(r=>racialesDe(r.name));
  assert.equal(razas.length,194);
  const lista=[...razas,...razas.flatMap(acciones),...[...lore.creatures.values()].flatMap(c=>c.habilidades)];
  for(const a of lista){
    const e={...visual(a),type:"attack",magic:true};
    assert.match(sellos.icono(e),/span/);
    const calls=[],c=new Proxy({}, {get:(_,k)=>(...args)=>calls.push([k,...args])});
    sellos.pintar(c,e,{x:50,y:20},{x:80,y:40},.5,48,false);
    assert.ok(calls.some(row=>row[0]==="fillText"),a.name);
    assert.ok(!calls.flat().some(Number.isNaN));
  }
});
