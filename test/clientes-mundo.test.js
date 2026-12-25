import test from 'node:test'
import assert from 'node:assert/strict'
import {mesa} from '../godot/mesa.mjs'
import {remota} from '../godot/remota.mjs'
import {panel} from '../godot/paneles.mjs'
import {loadMap,saveMap,explorar} from '../src/maps.js'
import {entorno} from '../godot/mundo.mjs'

test('Las opciones de la radio se conservan y solo se manda la que se eligió', async()=>{
 const opciones=['escuchar','sintonizar','apagar'].map(id=>({id,texto:id}))
 const m={tokens:[],mundo:{eventos:[{id:31,interaccion:{opciones}}]}}
 const v=entorno(m,{x:1,y:1})
 assert.equal(v.acciones.length,3)
 let orden
 const r=await panel({jugador:async b=>{orden=b;return {mundo:{texto:'Silencio'}}}}, {...v.acciones[2],seat:19})
 assert.deepEqual(orden,{kind:'mundo',op:'interactuar',id:31,opcion:'apagar'})
 assert.equal(r.text,'Silencio')
})

test('Mesa compartida · leer, aceptar y volver a consultar el diario de Dranx',async t=>{
 const a=await mesa()
 t.after(()=>a.close())
 const m=await loadMap(a.sql,1)
 Object.assign(m.tokens.find(p=>p.seat===a.seat),{x:147,y:156})
 explorar(m,147,156)
 await saveMap(a.sql,m)
 await a.app.latido({now:Date.now(),presentes:new Set([a.seat])})
 const q=await remota(a.origin,{como:'kael'})
 t.after(()=>q.close())
 const v=await q.accion()
 assert.ok(v.junto)
 const {id}=v.expediciones.ofertas[0]
 await panel(q,{accion:'aceptar',id})
 const e=(await q.accion()).expediciones.mias.find(e=>e.id===id)
 assert.ok(e.objetivos.length)
 await assert.rejects(panel(q,{accion:'aceptar',id}))
})

test('Mesa compartida · desde Godot se tira a 0 PV y se domestica una Viruta, y se la deja ir',async t=>{
 const a=await mesa()
 t.after(()=>a.close())
 const q=await remota(a.origin,{como:'kael'})
 t.after(()=>q.close())
 const leida=async()=>JSON.parse((await a.sql('SELECT sheet FROM character_events WHERE player=? ORDER BY rev DESC LIMIT 1',a.seat).first()).sheet)
 const retocar=async c=>{
  await a.sql('UPDATE character_events SET sheet=? WHERE player=? AND rev=(SELECT max(rev) FROM character_events WHERE player=?)',JSON.stringify({...await leida(),...c}),a.seat,a.seat).run()
  await q.jugador({kind:'state'})
 }
 const s=await leida()
 assert.deepEqual([(await q.accion()).caida,await panel(q,{accion:'caida'})],[null,null],'en pie no hay nada que tirar')
 await retocar({dead:true,intentos:4,cur:{...s.cur,pv:0}})
 assert.deepEqual((await q.accion()).caida,{muerto:false,intento:5})
 assert.deepEqual(await panel(q,{accion:'caida'}),{tipo:'Supervivencia',name:'Entre la vida y la muerte',salio:'',muerto:false,intento:5})
 const r=await panel(q,{accion:'sobrevivir'}),v=await q.accion()
 assert.equal(v.caida,null)
 if(r)assert.match(r.text,/sobrevive/)
 else assert.equal(v.rescate.at,(await leida()).rescate.at,'lo cuenta la escena')

 await retocar({raizEspiritual:{tipo:'Elemental',elementos:['Bestia']}})
 const m=await loadMap(a.sql,1),yo=m.tokens.find(k=>k.seat===a.seat),una=m.tokens.find(k=>k.bandada)
 Object.assign(una,{x:yo.x+1,y:yo.y,color:'ceniza'})
 explorar(m,yo.x,yo.y)
 await saveMap(a.sql,m)
 await a.sql("INSERT OR REPLACE INTO mundo_confianza(place,bandada,jugador,confianza,ganado,dia,motivo,visto) VALUES(1,?,?,60,0,'','prueba',?)",una.bandada,a.seat,Date.now()).run()
 await q.jugador({kind:'state'})
 const w=await q.accion()
 assert.ok(w.domas.includes(una.id))
 assert.equal(w.actores.find(k=>k.id===una.id).color,'ceniza')
 assert.match((await panel(q,{accion:'llevar',token:una.id})).text,/se va contigo/)
 const f=await panel(q,{accion:'ficha'})
 assert.equal(f.mascota.color,'ceniza')
 assert.equal((await panel(q,{accion:'soltar'})).name,'Viruta ceniza')
 assert.equal((await panel(q,{accion:'ficha'})).mascota,undefined)
})
