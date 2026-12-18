import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import { loadLore, publicItem } from "../src/rules.js";

const leer = file => fs.readFileSync(new URL("../"+file,import.meta.url));
const lore = loadLore(new URL("../lore/maple.json",import.meta.url),JSON.parse(leer("src/catalog.json")));
const ui=vm.runInNewContext(leer("public/inventario.js").toString()+";mochila",{
  document:{addEventListener(){}},pic:s=>s,esc:s=>s.replaceAll("<","&lt;").replaceAll(">","&gt;")
});

test("Cada objeto del catálogo tiene arte local y una ficha legible",()=>{
  for (const item of lore.items.values()){
    const it=publicItem(item);
    assert.ok(it.img,it.nombre);
    const asset=leer(it.img.startsWith("/")?it.img.slice(1):"lore/img/"+it.img);
    assert.ok(asset.length>100,it.nombre);
    const html=ui.detalles(it);
    assert.ok(html.includes(it.nombre),it.nombre);
    assert.doesNotMatch(html,/\[object Object\]|undefined/);
  }
});

test("La ficha distingue cero usos, escapa HTML y no incluye notas internas",()=>{
  const item=publicItem({...lore.items.get(6),nombre:"<img>",habilidades:[{name:"Salto",desc:"Alcance corto",notas:"privado"}]});
  const html=ui.detalles({...item,quedan:0});
  assert.match(html,/&lt;img&gt;/);
  assert.match(html,/Usos restantes<\/dt><dd>0/);
  assert.match(html,/Alcance corto/);
  assert.ok(html.includes(item.info[0]));
  assert.doesNotMatch(JSON.stringify(item),/privado/);
});

test("La mochila muestra recuperación, cantidad y términos de búsqueda sin acentos",()=>{
  const html=ui.fila({nombre:"Tónico",cant:3,consumible:{mana:15,energia:9}},false,"");
  assert.match(html,/data-cantidad="3"/);
  assert.match(html,/data-busca="tonico.*15 mana.*9 energia/);
  assert.match(html,/Recupera 15 maná · 9 energía/);
});
