import {resolver} from './mundo.mjs'
import {combate} from "./combate.mjs"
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
 if(['equip','unequip','use'].includes(op))
  await jugador({kind:'sheet',op,player:seat,uid:b.uid,slot:b.slot,rev:b.rev})
 const s=(await jugador({kind:'state'})).sheets[seat]
 const {name,nivel,raza,raiz,xp,xpMax,dinero,stats,derived,equip,inv,rev,usable}=s
 return {tipo:op==='ficha'?'Ficha':'Mochila',name,nivel,raza,raiz,xp,xpMax,dinero,stats,derived,equip,inv,rev,usable}
}
