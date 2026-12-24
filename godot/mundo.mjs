// Solo proyecta información ya filtrada en el mapa servido al jugador.
export function entorno(m,p){
 const mundo=m.mundo||{}, expediciones=m.expediciones||{}
 const cerca=t=>t&&Math.max(Math.abs(t.x-p.x),Math.abs(t.y-p.y))<=1
 const acciones=[]
 for(const e of mundo.eventos||[]){
  const i=e.interaccion
  if(i)for(const o of i.opciones)acciones.push({texto:o.texto+(o.tirada?'  ·  Dado':''),accion:'evento',id:e.id,opcion:o.id})
 }
 for(const t of m.tokens)if(t.expedicion&&t.kind==='object'&&cerca(t))
  acciones.push({texto:'Examinar '+t.name,accion:'examinar',ficha:t.id})
 const junto=!!cerca(expediciones.tablon)
 return {mundo,expediciones,acciones,junto,...(m.cine?{relato:m.cine}:{})}
}

export async function resolver(a,b){
 let r
 if(b.accion==='evento'){
  const {mundo:x}=await a.jugador({kind:'mundo',op:'interactuar',id:b.id,opcion:b.opcion})
  const dado=x.tirada
  r={tipo:'Resultado',name:x.nombre,text:x.texto,detalle:[dado&&dado.stat+' · '+dado.total+' contra '+dado.dif,x.premio?.texto].filter(Boolean).join('   ')}
 }else{
  const op=b.accion==='examinar'?'interactuar':b.accion
  const {expedicion:x}=await a.jugador({kind:'expedicion',op,id:b.id,ficha:b.ficha})
  r={tipo:'Resultado',name:'Expediciones',text:x.texto||x.titulo||'Encargo actualizado',detalle:x.paga?.texto||''}
 }
 await a.leer?.()
 return r
}
