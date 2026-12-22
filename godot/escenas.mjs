// Tiempo absoluto desde el inicio en segundos. Desplazamientos de cámara en casillas.
const paso=(tipo,t,d=0,datos={})=>({tipo,t,d,...datos})
export const barras=(d)=>paso('barras',0,d)
export const camara=(t,d,zoom,x=0,y=0)=>paso('camara',t,d,{zoom,x,y})
export const dice=(t,d,texto,descifrar=false)=>paso('dice',t,d,{texto,descifrar})
export const sonido=(t,clave)=>paso('sonido',t,0,{clave})
export const fundido=(t,d,color,desde,hasta)=>paso('fundido',t,d,{color,desde,hasta})
export const sacudida=(t,d,fuerza)=>paso('sacudida',t,d,{fuerza})
const crear=(id,duracion,pasos)=>({id,duracion,pasos:[...pasos,paso('espera',duracion)]})
export function guiones(f,p,r){
 const foco=t=>[t.x-p.x,t.y-p.y]
 const lista=[crear('Despertar',4.2,[
  fundido(0,2.1,'05050b',1,0),paso('enfoque',0,2.5),sonido(.1,'zumbido'),
  camara(0,2.5,1.2),fundido(2.2,.35,'fff4c2',.22,0),
  dice(.8,3,'La luz vuelve primero. Después, el zumbido.'),camara(3,.95,1)
 ])]
 if(f.contacto)lista.push(crear('Patrulla',4.6,[
  barras(4.6),camara(0,1.1,1.55,...foco(r.patrulla)),sonido(.35,'aviso'),
  dice(.8,3.25,'◆ ϟ   Ψ Δ ϟ …   ◇  Ω ?'),camara(3.7,.85,1)
 ]))
 if(f.idioma)lista.push(crear('Caramelo',4.8,[
  barras(4.8),camara(0,.72,2.7,0,-.25),sonido(.45,'objeto'),
  fundido(.72,1.3,'7ac734',.46,0),sacudida(.72,.44,5),
  sonido(1.25,'risa'),dice(1,3.5,'¿Ahora sí me entiendes? Bienvenido al Lobby.',true),camara(3.9,.85,1)
 ]))
 return lista
}

// Se registra la entrega por ficha. Terminar la presentación no concede objetos ni cambia la misión.
export function registro(db,ficha){
 db.exec('CREATE TABLE IF NOT EXISTS escenas_vistas(ficha TEXT, escena TEXT, PRIMARY KEY(ficha,escena))')
 const guardar=db.prepare('INSERT OR IGNORE INTO escenas_vistas VALUES(?,?)')
 return lista=>lista.filter(e=>guardar.run(ficha,e.id).changes===1)
}
