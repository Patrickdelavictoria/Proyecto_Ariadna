// Puente limitado a intenciones del jugador. Nunca aceptar un asiento o rol del cliente.
export async function panel(a,b){
 const {jugador,seat}=a
 const op=b.accion
 if(['open','choose','end'].includes(op)){
  const {talk}=await jugador({kind:'talk',op,token:b.token,node:b.node,i:b.i})
  return op!=='end'&&talk?{tipo:'Charla',...talk}:null
 }
 if(['equip','unequip','use'].includes(op))
  await jugador({kind:'sheet',op,player:seat,uid:b.uid,slot:b.slot,rev:b.rev})
 const s=(await jugador({kind:'state'})).sheets[seat]
 const {name,nivel,raza,raiz,xp,xpMax,dinero,stats,derived,equip,inv,rev,usable}=s
 return {tipo:op==='ficha'?'Ficha':'Mochila',name,nivel,raza,raiz,xp,xpMax,dinero,stats,derived,equip,inv,rev,usable}
}
