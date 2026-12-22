import {fightsFor} from '../src/combat.js'

export async function combate(a,b={}){
 const {sql,seat,app}=a
 if(['use','end','dodge','move','flee'].includes(b.accion)){
  const {fight,rev,ab,target,x,y,esquivar}=b
  if(!Number.isInteger(rev))throw Error('Actualiza el turno')
  await a.jugador({kind:'fight',op:b.accion,fight,rev,ab,target,x,y,esquivar,approach:true})
 }
 const lista=await fightsFor(sql,{seat,dm:false,lore:app.lore})
 const f=lista.find(x=>x.status==='combat')||lista[0]
 if(!f)return {tipo:'Pelea',name:'Sin combate',fighters:[],status:'libre'}
 return {tipo:'Pelea',...f,seat}
}
