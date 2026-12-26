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
 const lista=[crear('Caida',5.4,[
  paso('origen',0,5.4),sonido(.55,'puerta'),sonido(1.55,'falla'),dice(.55,2.6,'Por un instante, el suelo deja de sostenerte.'),
  fundido(3.65,1.72,'03020a',0,1)
 ]),crear('Despertar',4.2,[
  fundido(0,2.1,'05050b',1,0),paso('enfoque',0,2.5),sonido(.1,'zumbido'),
  camara(0,2.5,1.2),fundido(2.2,.35,'fff4c2',.22,0),
  dice(.8,3,'La luz vuelve primero. Después, el zumbido.'),camara(3,.95,1)
 ])]
 if(f.ronda)lista.push(crear('Virutas',3.7,[
  camara(0,1.1,1.6,...foco(r.caja)),sonido(.25,'a'),sonido(.46,'a'),sonido(.8,'s'),sonido(1.1,'a'),
  dice(.65,2.65,'Cinco pares de patitas. Un ritmo perfecto.'),camara(2.85,.8,1)
 ]))
 if(f.abierta)lista.push(crear('Destello',3.2,[
  sonido(0,'magia'),fundido(0,.64,'fff6bc',.86,0),
  paso('anda_a',.25,2,{actor:'viruta',desde:foco(r.caja),hasta:[.72,.25]}),
  dice(.7,2.3,'Una de ellas se acerca a tu mano.')
 ]))
 if(f.contacto)lista.push(crear('Patrulla',4.6,[
  barras(4.6),camara(0,1.1,1.55,...foco(r.patrulla)),sonido(.35,'aviso'),
  dice(.8,3.25,'◆ ϟ   Ψ Δ ϟ …   ◇  Ω ?'),camara(3.7,.85,1)
 ]))
 if(f.idioma)lista.push(crear('Caramelo',4.8,[
  barras(4.8),camara(0,.72,2.7,0,-.25),sonido(.45,'objeto'),
  fundido(.72,1.3,'7ac734',.46,0),sacudida(.72,.44,5),
  sonido(1.25,'risa'),dice(1,3.5,'¿Ahora sí me entiendes? Bienvenido al Lobby.',true),camara(3.9,.85,1)
 ]))
 if(f.campamento)lista.push(crear('Campamento',5.8,[
  barras(5.8),camara(0,2,.76),paso('puertas',0,5.8,{hacia:foco({x:150,y:150})}),sonido(0,'puerta'),sonido(1.1,'plaza'),
  dice(1.8,3.2,'Campamento de la Alianza de Criaturas'),camara(4.7,1,1)
 ]))
 if(f.paquete)lista.push(crear('Anillo',5.9,[
  barras(5.9),paso('premio',0,5.9),sonido(.4,'magia'),sonido(2,'objeto'),sonido(3.7,'victoria'),
  dice(1.8,1.75,'Libro de Magia Básica'),dice(3.7,2,'Misión completada')
 ]))
 return lista
}

// Se registra la entrega por ficha. Terminar la presentación no concede objetos ni cambia la misión.
export function registro(db,ficha){
 db.exec('CREATE TABLE IF NOT EXISTS escenas_vistas(ficha TEXT, escena TEXT, PRIMARY KEY(ficha,escena))')
 const guardar=db.prepare('INSERT OR IGNORE INTO escenas_vistas VALUES(?,?)')
 return lista=>lista.filter(e=>guardar.run(ficha,e.id).changes===1)
}
