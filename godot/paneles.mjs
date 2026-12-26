import {resolver} from './mundo.mjs'
import {combate} from "./combate.mjs"
import {caida} from './remota.mjs'
// Puente limitado a intenciones del jugador. Nunca aceptar un asiento o rol del cliente.
export async function panel(a,b){
 const {jugador,seat}=a
 const op=b.accion
 if(['evento','examinar','aceptar','cobrar','abandonar'].includes(op))return resolver(a,b)
 if(["pelea","use","end","move","dodge","flee"].includes(op)&&(op==="pelea"||b.fight))return combate(a,b)
 // «choose» también es elegir raza, desde la ficha.
 if(['open','choose','end'].includes(op)&&!b.race){
  const {talk}=await jugador({kind:'talk',op,token:b.token,node:b.node,i:b.i})
  if(op!=='end'&&talk?.known&&talk.img&&a.retrato)talk.retrato=await a.retrato(talk.img).catch(()=>'')
  return op!=='end'&&talk?{tipo:'Charla',...talk}:null
 }
 if(['caida','sobrevivir'].includes(op))return supervivencia(jugador,seat,op)
 if(['llevar','soltar'].includes(op)){
  const {mascota}=await jugador({kind:'mascota',op,token:b.token})
  return {tipo:'Resultado',name:mascota.nombre,text:mascota.texto}
 }
 return hoja(jugador,seat,b)
}
// Lo que se puede hacer con la ficha y la mochila, y los datos que acompañan a cada cosa. La misma lista está en Tramites.gd.
const DE_FICHA={equip:['uid','slot'],unequip:['slot'],use:['uid'],suerte:['uid'],almacen:['uid'],light:[],dualidad:[],ability:['id'],craft:['recipe'],apple:[],choose:['race']}
async function hoja(jugador,seat,b){
 const op=b.accion,hizo=op==='assign'||Object.hasOwn(DE_FICHA,op)
 const leer=()=>jugador({kind:'state'})
 const antes=hizo&&(await leer()).sheets[seat]
 if(op==='assign'){
  let {rev}=antes
  for(const stat of b.stats)rev=(await jugador({kind:'sheet',op,player:seat,rev,stat})).sheets[seat].rev
 }else if(hizo)await jugador({kind:'sheet',op,player:seat,rev:b.rev??antes.rev,...Object.fromEntries(DE_FICHA[op].filter(k=>b[k]!=null).map(k=>[k,b[k]]))})
 const e=await leer(),s=e.sheets[seat],razas=e.catalog.races
 if(['apple','choose'].includes(op)&&s.raza)
  return {tipo:'Nueva raza',name:'Ahora eres '+s.raza,raza:razas.find(r=>r.name===s.raza),aprende:s.abilities.filter(a=>!antes.abilities.some(x=>x.id===a.id))}
 const elige=op==='apple'
 return {...s,tipo:op==='ficha'||elige||b.desde==='Ficha'?'Ficha':'Mochila',elige,razas,hecho:hizo?s.log[0].message:''}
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
