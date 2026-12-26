import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mesa} from '../godot/mesa.mjs'
import {panel} from '../godot/paneles.mjs'
import {remota} from '../godot/remota.mjs'
test('Godot · la técnica se resuelve en Node y una revisión repetida no gasta otro turno',async t=>{
 const a=await mesa({tutorial:false})
 t.after(()=>a.close())
 const f=await panel(a,{accion:'pelea'})
 const yo=f.fighters.find(x=>x.seat===a.seat)
 assert.equal(f.turn,yo.fid)
 const b={accion:'use',fight:f.id,rev:f.rev,ab:0,target:f.fighters.find(y=>y.side!==yo.side).fid}
 const v=await panel(a,b)
 assert.ok(v.rev>f.rev)
 assert.ok(v.log.length>f.log.length)
 await assert.rejects(panel(a,b),/cambió/)
})
test('Godot · al acabar la pelea se vota el botín, se vuelve a andar y la pelea se sigue pidiendo por su número',async t=>{
 const a=await mesa({tutorial:false})
 t.after(()=>a.close())
 const q=await remota(a.origin,{como:'kael'})
 t.after(()=>q.close())
 let f=await panel(q,{accion:'pelea'})
 assert.equal((await q.accion()).pelea,f.id)
 await a.director({kind:'fight',op:'finish',fight:f.id,rev:f.rev})
 await q.leer()
 f=await panel(q,{accion:'pelea',fight:f.id})
 assert.equal(f.status,'loot')
 assert.equal(f.seat,q.seat)
 // Mientras no la suelta sigue en su pantalla; al soltarla queda el reparto y vuelve a andar.
 let v=await q.accion()
 assert.deepEqual([v.pelea,v.fase,v.botin],[f.id,'loot',null])
 v=await q.accion({op:'soltar',pelea:f.id})
 assert.deepEqual([v.pelea,v.botin,v.huyo],[undefined,{id:f.id,rev:f.rev},false])
 const cosa=f.loot.find(x=>!x.money)
 if(cosa){
  const w=await panel(q,{accion:'vote',fight:f.id,rev:f.rev,loot:cosa.uid})
  assert.equal(w.id,f.id)
  assert.deepEqual(w.loot.find(x=>x.uid===cosa.uid).votes,[q.seat])
  f=w
 }
 await a.director({kind:'fight',op:'close',fight:f.id,rev:f.rev,xp:5})
 await q.leer()
 v=await q.accion()
 assert.deepEqual([v.pelea,v.botin],[undefined,null])
 // Lo que se llevó lo cuenta el registro de su ficha: de ahí lo anuncia Godot.
 assert.match((await q.jugador({kind:'state'})).sheets[q.seat].log[0].message,/^Fin de «/)
})
