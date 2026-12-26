import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {llegada,manos} from '../godot/llegada.mjs'
import {mesa} from '../godot/mesa.mjs'
import {panel} from '../godot/paneles.mjs'

const leer=ruta=>readFileSync(new URL('../'+ruta,import.meta.url))
test('Objetos 3D · los nueve modelos son autónomos, con volumen, color e índices válidos',()=>{
 const catalogo=JSON.parse(leer('lore/maple.json')).items
 for(const id of [13,51,58,61,62,28,34,84,82]){
  const b=leer('media/items/3d/'+id+'.glb')
  assert.equal(b.toString('ascii',0,4),'glTF')
  assert.equal(b.readUInt32LE(4),2)
  assert.equal(b.readUInt32LE(8),b.length)
  const fin=20+b.readUInt32LE(12)
  const g=JSON.parse(b.subarray(20,fin))
  assert.equal(g.nodes[0].extras.item,id)
  assert.equal(g.nodes[0].name,Object.values(catalogo).find(it=>it.id===id).nombre)
  assert.equal(g.buffers.length,1)
  assert.equal(g.buffers[0].uri,undefined)
  assert.equal(g.buffers[0].byteLength,b.length-fin-8)
  assert.equal(g.meshes.length,1)
  const [p]=g.meshes[0].primitives
  const pos=g.accessors[p.attributes.POSITION]
  assert.ok(pos.max.every((v,i)=>v>pos.min[i]))
  assert.equal(g.accessors[p.attributes.COLOR_0].count,pos.count)
  assert.equal(g.accessors[p.attributes.NORMAL].count,pos.count)
  const indices=g.accessors[p.indices]
  assert.equal(indices.componentType,5123)
  assert.equal(indices.count%3,0)
  const inicio=fin+8+g.bufferViews[indices.bufferView].byteOffset
  for(let i=0;i<indices.count;i++)assert.ok(b.readUInt16LE(inicio+i*2)<pos.count)
 }
})

test('Objetos 3D · las copias se distinguen por uid y una pieza de dos manos se dibuja una vez',()=>{
 const inv=[{uid:'a',id:13},{uid:'b',id:13},{uid:'c',id:'bag'}]
 assert.deepEqual(manos({equip:{mano1:'a',mano2:'b'},inv}),[13,13])
 assert.deepEqual(manos({equip:{mano1:'a',mano2:'a'},inv}),[13,0])
 assert.deepEqual(manos({equip:{mano1:'c',mano2:'ausente'},inv}),[0,0])
})

test('Objetos 3D · Llegada y la mochila coinciden al equipar, quitar y cambiar de arma',async t=>{
 const a=await mesa()
 t.after(()=>a.close())
 const q=await llegada(a,()=>.7)
 for(const id of [13,58,62])await a.objeto(id)
 let d=await panel(a,{accion:'mochila'})
 for(const [slot,id] of Object.entries(d.equip)){
  if(slot==='mano1'||slot==='mano2')d=await panel(a,{accion:'unequip',slot,uid:id,rev:d.rev})
 }
 for(const [item,slot,esperado] of [[58,null,[58,0]],[13,null,[58,13]],[58,'mano1',[0,13]],[62,null,[62,13]]]){
  const uid=d.inv.find(it=>it.id===item).uid
  d=await panel(a,{accion:slot?'unequip':'equip',uid,slot,rev:d.rev})
  assert.deepEqual(manos(d),esperado)
  assert.deepEqual((await q.accion()).manos,esperado)
 }
})
