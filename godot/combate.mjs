export async function combate(a,b={}){
 if(['use','end','dodge','move','flee'].includes(b.accion)){
  const {fight,rev,ab,target,x,y,esquivar}=b
  if(!Number.isInteger(rev))throw Error('Actualiza el turno')
  await a.jugador({kind:'fight',op:b.accion,fight,rev,ab,target,x,y,esquivar,approach:true})
 }
 const {fights}=await a.jugador({kind:'state'}),seat=a.seat
 const f=fights.find(x=>x.status==='combat')||fights[0]
 if(!f)return {tipo:'Pelea',name:'Sin combate',fighters:[],status:'libre'}
 return {tipo:'Pelea',...f,seat}
}
