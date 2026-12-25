import {resolver} from './mundo.mjs'
import {combate} from "./combate.mjs"
import {caida} from './remota.mjs'
// Puente limitado a intenciones del jugador. Nunca aceptar un asiento o rol del cliente.
export async function panel(a,b){
 const {jugador,seat}=a
 const op=b.accion
 if(['evento','examinar','aceptar','cobrar','abandonar'].includes(op))return resolver(a,b)
 if(["pelea","use","end","move","dodge","flee"].includes(op)&&(op==="pelea"||b.fight))return combate(a,b)
 if(['open','choose','end'].includes(op)){
  const {talk}=await jugador({kind:'talk',op,token:b.token,node:b.node,i:b.i})
  if(op!=='end'&&talk?.known&&talk.img&&a.retrato)talk.retrato=await a.retrato(talk.img).catch(()=>'')
  return op!=='end'&&talk?{tipo:'Charla',...talk}:null
 }
 if(['caida','sobrevivir'].includes(op))return supervivencia(jugador,seat,op)
 if(['llevar','soltar'].includes(op)){
  const {mascota}=await jugador({kind:'mascota',op,token:b.token})
  return {tipo:'Resultado',name:mascota.nombre,text:mascota.texto}
 }
 if(['equip','unequip','use'].includes(op))
  await jugador({kind:'sheet',op,player:seat,uid:b.uid,slot:b.slot,rev:b.rev})
 const s=(await jugador({kind:'state'})).sheets[seat]
 const {name,nivel,raza,raiz,xp,xpMax,dinero,stats,derived,equip,inv,rev,usable,mascota}=s
 return {tipo:op==='ficha'?'Ficha':'Mochila',name,nivel,raza,raiz,xp,xpMax,dinero,stats,derived,equip,inv,rev,usable,mascota}
}
// El 1d100 lo tira el servidor. Si despierta en otro sitio lo cuenta una escena y aquí no hay nada que enseñar.
async function supervivencia(jugador,seat,op){
 const leer=async()=>(await jugador({kind:'state'})).sheets[seat]
 let s=await leer(),salio=''
 if(op==='sobrevivir'){
  const antes=s.rescate?.at
  await jugador({kind:'sheet',op,player:seat,rev:s.rev})
  s=await leer()
  salio=s.log[0].message
  if(s.rescate?.at!==antes)return null
 }
 const c=caida(s)
 if(!c)return salio?{tipo:'Resultado',name:'Sigues con vida',text:salio}:null
 return {tipo:'Supervivencia',name:c.muerto?'Muerte definitiva':'Entre la vida y la muerte',salio,...c}
}
