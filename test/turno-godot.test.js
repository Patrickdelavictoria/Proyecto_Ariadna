import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mesa} from '../godot/mesa.mjs'
import {panel} from '../godot/paneles.mjs'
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
