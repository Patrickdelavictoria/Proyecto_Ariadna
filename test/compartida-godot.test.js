import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mesa} from '../godot/mesa.mjs'
import {remota,unirMapa} from '../godot/remota.mjs'
import {panel} from '../godot/paneles.mjs'

const hasta=async(fn,ms=6000)=>{
 const fin=Date.now()+ms
 for(;;){
  const v=await fn()
  if(v)return v
  if(Date.now()>fin)throw Error('No llegó a tiempo: '+fn)
  await new Promise(r=>setTimeout(r,40))
 }
}
const libre=async(q,e)=>{
 for(const [dx,dy] of [[0,1],[0,-1],[1,0],[-1,0],[1,1],[-1,1],[1,-1],[-1,-1]]){
  const v=await q.accion({op:'andar',rev:e.rev,dx,dy})
  if(v.x!==e.x||v.y!==e.y)return v
  e=v
 }
 throw Error('Sin casilla libre')
}

test('Mesa compartida · dos jugadores de Godot se ven y sus pasos llegan solos',async t=>{
 const a=await mesa()
 t.after(()=>a.close())
 let avisos=0
 const dranx=await remota(a.origin,{como:'kael'}),vincere=await remota(a.origin,{como:'lyra',alCambiar:()=>avisos++})
 t.after(()=>{dranx.close();vincere.close()})
 assert.deepEqual([dranx.seat,vincere.seat],[2,1])
 let v=await hasta(async()=>{const e=await vincere.accion();return !e.aviso&&e})
 const otro=e=>e.actores.find(k=>k.nombre==='Dranx')
 assert.ok(otro(v),'Vincere ve a Dranx')
 assert.deepEqual([v.plano.cols*v.plano.rows,v.plano.fog.length,v.plano.tiles.length],[90000,90000,90000])
 assert.equal(v.look.parts.cuerpo,'vincere')
 assert.equal(otro(v).look.parts.cuerpo,'dranx')
 avisos=0
 const e=await libre(dranx,await dranx.accion())
 v=await hasta(async()=>{const k=await vincere.accion();return otro(k)?.x===e.x&&otro(k).y===e.y&&k})
 assert.ok(avisos>0,'El aviso llega sin preguntar')
 // Lo guardado es lo mismo que ve quien entra después.
 const luego=await remota(a.origin,{como:'kael'})
 t.after(()=>luego.close())
 const w=await luego.accion()
 assert.deepEqual([w.x,w.y],[e.x,e.y])
 // Una revisión vieja no mueve a nadie.
 const quieto=await dranx.accion({op:'andar',rev:-5,dx:1,dy:0})
 assert.deepEqual([quieto.x,quieto.y],[e.x,e.y])
 // Nada de lo que solo sabe el DM.
 assert.doesNotMatch(JSON.stringify(v),/"(creature|hidden|notas|plan)"/)
 const f=await panel(dranx,{accion:'ficha'})
 assert.equal(f.name,'Dranx')
})

test('Mesa compartida · tras un corte vuelve sola y no acepta a quien dirige ni mesas de fuera',async t=>{
 const a=await mesa()
 t.after(()=>a.close())
 const q=await remota(a.origin,{como:'kael'})
 t.after(()=>q.close())
 await hasta(async()=>!(await q.accion()).aviso)
 a.cortar()
 await hasta(async()=>/Reintentando/.test((await q.accion()).aviso))
 await hasta(async()=>!(await q.accion()).aviso)
 await assert.rejects(remota(a.origin,{como:'patrick'}),/no es de un jugador/)
 await assert.rejects(remota(a.origin,{como:'nadie'}),/no reconoce/)
 await assert.rejects(remota('https://ejemplo.com',{como:'kael'}),/este equipo/)
})

test('Mesa compartida · el plano se completa por partes y avisa si parte de otro',()=>{
 const previo={shape:'a',fog:'0000',tiles:'aaaa',props:'....'}
 assert.equal(unirMapa({shape:'b',patch:{from:'z',fog:[[1,'1']],tiles:[],props:[]}},previo),null)
 const m=unirMapa({shape:'b',patch:{from:'a',fog:[[1,'11']],tiles:[[3,'d']],props:'L...'}},previo)
 assert.deepEqual([m.fog,m.tiles,m.props,m.patch],['0110','aaad','L...',undefined])
 assert.equal(unirMapa({shape:'c',packed:true,fog:'1<4>',tiles:'a<4>',props:'.<4>'},null).fog,'1111')
 assert.equal(unirMapa({shape:'b',shapeSame:true,rev:3},m).tiles,'aaad')
})
