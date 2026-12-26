// Cada jugada y los datos que la acompañan. «que» es la acción que se declara. La misma lista está en Mesa.gd.
const JUGADAS={use:['ab','target','x','y','otros','cant'],end:[],flee:[],move:['x','y'],dodge:['esquivar','contra','todos'],
 declare:['fid','que','ab','target','x','y','otros','cant','esquivar'],vote:['loot'],seguir:[]}
// Devuelve la pelea tal como la ve este jugador.
export async function combate(a,b={}){
 if(Object.hasOwn(JUGADAS,b.accion)){
  if(!Number.isInteger(b.rev))throw Error('Actualiza el turno')
  const {que,...datos}=Object.fromEntries(JUGADAS[b.accion].filter(k=>b[k]!=null).map(k=>[k,b[k]]))
  await a.jugador({kind:'fight',op:b.accion,fight:b.fight,rev:b.rev,approach:true,...datos,...(que&&{accion:que})})
 }
 const {fights}=await a.jugador({kind:'state'})
 const f=fights.find(x=>x.id===b.fight)||fights.find(x=>x.status==='combat')||fights[0]
 return f?{...f,seat:a.seat}:{fighters:[]}
}
