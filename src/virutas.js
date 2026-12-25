import { walkable, propAt } from "./tiles.js";
import { current } from "./rules.js";
import { alcanzables, camino } from "./mundo/lugar.js";
import { azar } from "./mundo/azar.js";
import { animoDe, confianza, convivir, despierta, ecoNueva, esObjeto, pensar, RENCOR, TOLERA } from "./ecologia.js";

// ¿Tiene esa raíz espiritual? Vale la que salió en las ruletas y la escrita en una hoja importada.
export const conRaiz=(s,tipo)=>s.raizEspiritual?.elementos ? s.raizEspiritual.elementos.includes(tipo) : new RegExp("\\b"+tipo+"\\b","i").test(s.raiz||"");
export function cupo(s,lore){
  if(s.dead||!conRaiz(s,"Bestia"))return 0;
  return Math.max(0,Math.floor(current(s,lore).CAR/2));
}
// De qué color es cada ejemplar («especie.colores», cada uno con su peso). Sale de su id: siempre el mismo y sin guardarlo.
// «color» en la ficha manda (una mascota conserva el suyo). El primero de la lista es el corriente.
export function colorDe(t,cr){
  const colores=Object.entries(cr?.especie?.colores||{});
  if(!colores.length)return "";
  if(cr.especie.colores[t.color])return t.color;
  let r=azar("color",t.id)()*colores.reduce((n,[,p])=>n+p,0);
  return (colores.find(([,p])=>(r-=p)<0)||colores[0])[0];
}
const dist=(p,q)=>Math.max(Math.abs(p.x-q.x),Math.abs(p.y-q.y));
const libre=(m,x,y)=>x>=0&&y>=0&&x<m.cols&&y<m.rows&&walkable(m,x,y)&&
  !propAt(m,x,y).hole && m.props?.[y*m.cols+x]!=="J" && !["e","d"].includes(m.tiles[y*m.cols+x]);
const dirs=[[1,0],[1,1],[0,1],[-1,1],[-1,0],[-1,-1],[0,-1],[1,-1]];
const suma=(t,[x,y])=>({x:t.x+x,y:t.y+y});

// Al crear la colonia solo se completan bandadas de cinco. Las bajas posteriores se respetan.
export function poblar(m,cr,id){
  if(!cr)return;
  const existentes=m.tokens.filter(t=>t.creature===cr.id&&t.kind==="enemy"&&!t.hidden);
  let n=existentes.length;
  for(let sector=0;sector<9;sector++){
    const cx=sector%3*100,cy=Math.floor(sector/3)*100;
    const vecinos=existentes.filter(t=>Math.floor(t.x/100)*100===cx&&Math.floor(t.y/100)*100===cy);
    if(vecinos.some(t=>t.bandada))continue;
    const centro=vecinos[0]||{x:cx+(sector===4?38:50),y:cy+(sector===4?49:50)};
    const falta=(5-vecinos.length%5)%5 || (vecinos.length?0:5);
    if(m.tokens.length+falta>300)continue;
    const sitios=[];
    for(let r=0;r<=12&&sitios.length<falta;r++)for(let x=centro.x-r;x<=centro.x+r;x++)for(let y=centro.y-r;y<=centro.y+r;y++){
      if(dist(centro,{x,y})!==r||x<cx||x>=cx+100||y<cy||y>=cy+100||!libre(m,x,y))continue;
      if(!m.tokens.some(t=>dist(t,{x,y})<=(t.radio||0)))sitios.push({x,y});
    }
    if(sitios.length<falta)continue;
    for(const p of sitios.slice(0,falta)){
      const t={...p,kind:"enemy",creature:cr.id,id:id(),name:cr.nombre+" "+(++n),img:cr.img||""};
      m.tokens.push(t);vecinos.push(t);
    }
    vecinos.forEach((t,i)=>t.bandada=vecinos[i-i%5].id);
  }
}

// Próxima casilla de su ruta. Sin estado: se busca la más cercana a la vista. Si ya está en ella, la que sigue.
function siguiente(m,ruta,t,visible){
  if(!ruta)return null;
  let k=0,mejor=Infinity;
  ruta.forEach((i,n)=>{
    const x=i%m.cols,y=Math.floor(i/m.cols),d=dist(t,{x,y});
    if(d<=mejor&&(!d||visible(m,t.x,t.y,x,y))){mejor=d;k=n;}
  });
  if(mejor<=1&&k===ruta.length-1)return null;
  // Apartada de la ruta: verla no basta, porque puede haber un mueble en medio. Se tantea el alrededor, no el mapa.
  if(mejor>1){
    const cerca=alcanzables(m,t,6),lugar=new Map(ruta.map((i,n)=>[i,n]));
    let vuelta=null;
    for(const c of cerca){const n=lugar.get(c.y*m.cols+c.x);if(n!==undefined&&(!vuelta||c.d===vuelta.c.d&&n>vuelta.n))vuelta={c,n};}
    if(vuelta)return camino(m,cerca,vuelta.c,()=>0).at(-2);
  }
  // Desde fuera de la ruta primero se vuelve a ella: apuntar más allá las atascaba en las esquinas.
  if(!mejor)k++;
  // Quien está parado en medio se rodea.
  for(let n=0;n<4&&k<ruta.length-1&&m.tokens.some(o=>!o.bandada&&o.y*m.cols+o.x===ruta[k]);n++)k++;
  return {x:ruta[k]%m.cols,y:Math.floor(ruta[k]/m.cols)};
}

// Quien lleva un rato sin alcanzar a su bandada busca un camino corto una sola vez y lo sigue.
const ATASCO=6,VUELTA=[14,40];
function reunirse(m,eco,t,lider,rnd,visible){
  if(dist(t,lider)<=3){eco.perdidas.delete(t.id);return null;}
  const p=eco.perdidas.get(t.id)||{n:0};
  eco.perdidas.set(t.id,p);
  if(!p.ruta){
    if(++p.n<ATASCO)return null;
    // Primero mira cerca. Si está lejos de verdad busca más, pero de tarde en tarde.
    const mapa=alcanzables(m,lider,VUELTA[dist(t,lider)>VUELTA[0]||p.lejos?1:0]),c=mapa.find(q=>q.x===t.x&&q.y===t.y);
    if(!c){p.n=p.lejos?-60:0;p.lejos=!p.lejos;return null;}
    p.ruta=camino(m,mapa,c,rnd).map(q=>q.y*m.cols+q.x);
  }
  const paso=siguiente(m,p.ruta,t,visible);
  if(!paso)eco.perdidas.delete(t.id);
  return paso;
}

// Los cupos son por jugador, compartidos por todas las bandadas del mapa.
// rutas: Virutas que están migrando (src/mundo/) y las casillas por las que va cada una.
// eco: qué le apetece a cada bandada y qué recuerda (src/ecologia.js).
export function rondar(m,herd,capacidades,rnd,visible,rutas=new Map(),eco=ecoNueva()){
  const grupos=new Map(),objetivo=new Map(),usados=new Map(),cartones=new Map();
  const gente=m.tokens.filter(t=>t.kind==="player"&&(!eco.presentes||eco.presentes.has(t.seat)));
  const jugadores=gente.filter(t=>capacidades.get(t.seat)>0);
  const cajas=m.tokens.filter(t=>t.container==="caja-carton"&&!t.hidden&&!t.opened&&!(t.brokenUntil>Date.now()));
  const cerca=(t,p,r)=>dist(t,p)<=r&&visible(m,t.x,t.y,p.x,p.y);
  const ver=(x,y,a,b)=>visible(m,x,y,a,b);
  for(const t of herd){
    if(!grupos.has(t.bandada))grupos.set(t.bandada,[]);
    grupos.get(t.bandada).push(t);
  }
  [...grupos].forEach(([id,grupo],n)=>{if(!grupo.some(t=>rutas.has(t.id))&&!despierta(eco,n,grupo,gente))grupos.delete(id);});
  convivir(eco,grupos,gente,capacidades,ver);
  const presenta=t=>t.rondaInicial&&cajas.some(c=>c.id===t.rondaInicial&&cerca(t,c,6));
  const estados=new Map();
  for(const [id,grupo] of grupos){
    for(const t of grupo){
      const caja=cajas.filter(c=>cerca(t,c,6)).sort((a,b)=>dist(t,a)-dist(t,b))[0];
      if(caja)cartones.set(t,caja);
    }
    const atraida=t=>cartones.has(t)||jugadores.some(p=>cerca(t,p,10));
    estados.set(id,pensar(m,eco,id,grupo,{sueltas:grupo.filter(t=>!atraida(t)).length,migra:grupo.some(t=>rutas.has(t.id)),
      presenta:grupo.some(presenta),jugadores:gente,visible:ver,rnd}));
  }
  const pares=[];
  for(const [id,grupo] of grupos){
    // Quien huye no se para ante nada.
    if(estados.get(id).e==="huir")continue;
    for(const t of grupo){
      // Una bandada que presenta la caja del tutorial termina su ronda antes de seguir a alguien.
      if(presenta(t))continue;
      for(const p of jugadores)if(cerca(t,p,10)&&confianza(eco,id,p.seat)>RENCOR)pares.push({t,p,d:dist(t,p)});
    }
  }
  for(const {t,p} of pares.sort((a,b)=>a.d-b.d)){
    const n=usados.get(p)||0;
    if(objetivo.has(t)||n>=capacidades.get(p.seat))continue;
    objetivo.set(t,{p,r:2+Math.floor(n/16)});usados.set(p,n+1);
  }
  let cambio=false;
  for(const [id,grupo] of grupos){
    const b=estados.get(id),huye=b.e==="huir",aparta=b.e==="apartarse",animo=animoDe(b);
    const ronda=b.e==="curiosear"&&esObjeto(b.foco);
    const libres=grupo.filter(t=>!objetivo.has(t)&&!cartones.has(t));
    const lider=libres[0]||grupo[0];
    const evitar=m.tokens.find(t=>{
      if(t.kind!=="player"||capacidades.get(t.seat))return false;
      const v=confianza(eco,id,t.seat);
      return v<TOLERA&&cerca(lider,t,v<0?7:4);
    });
    if(lider.rumbo==null||rnd()<.12)lider.rumbo=Math.floor(rnd()*8);
    // A veces la bandada busca cobertura. El resto del tiempo ignora a los transeúntes. De quien les hizo daño se apartan siempre.
    const ocultar=evitar&&(confianza(eco,id,evitar.seat)<0||rnd()<.5);
    const rumbo=suma(lider,dirs[lider.rumbo]);
    for(const t of grupo){
      const corro=(b.e==="jugar"||ronda)&&!cartones.has(t)&&!objetivo.has(t);
      const {p,r}=huye||aparta&&!objetivo.has(t)?{}:corro?{p:b.foco,r:ronda?2:1}:objetivo.get(t)||{p:cartones.get(t),r:2};
      const danza=!!p&&dist(t,p)<=r+1;
      if(danza!==!!t.danza){t.danza=danza;cambio=true;}
      // Mientras le dan vueltas a algo ya se ve lo que hacen, igual que con una caja.
      const gesto=ronda&&danza?undefined:animo;
      if((t.animo||undefined)!==gesto){if(gesto)t.animo=gesto;else delete t.animo;cambio=true;}
      const entra=q=>libre(m,q.x,q.y)&&libre(m,t.x,q.y)&&libre(m,q.x,t.y)&&!m.tokens.some(o=>o!==t&&dist(q,o)<=(o.radio||0));
      const opciones=dirs.map(dir=>suma(t,dir)).filter(entra);
      if(!opciones.length)continue;
      const paso=!p&&siguiente(m,rutas.get(t.id),t,visible);
      if(huye&&!paso){
        // Lo más lejos que pueda del susto, sin separarse del grupo, y mejor si deja de verlo. En línea recta da dos pasos.
        const lejos=q=>Math.hypot(q.x-b.foco.x,q.y-b.foco.y)+(ver(q.x,q.y,b.foco.x,b.foco.y)?0:1)-(t===lider?0:Math.max(0,dist(q,lider)-2)*1.2)+rnd()*.35;
        const q=opciones.map(q=>({q,v:lejos(q)})).sort((a,b)=>b.v-a.v)[0].q,dir=[q.x-t.x,q.y-t.y];
        Object.assign(t,q);cambio=true;
        const otro=suma(t,dir);
        if(entra(otro)&&dist(otro,b.foco)>dist(t,b.foco))Object.assign(t,otro);
        continue;
      }
      if(aparta&&!p&&!paso){
        // Un paso cada vez, sin perder al grupo. Acorraladas, se quedan quietas.
        const lejos=q=>Math.hypot(q.x-b.foco.x,q.y-b.foco.y)-(t===lider?0:Math.max(0,dist(q,lider)-2)*1.2);
        const {q,v}=opciones.map(q=>({q,v:lejos(q)+rnd()*.35})).sort((a,b)=>b.v-a.v)[0];
        if(v>lejos(t)){Object.assign(t,q);cambio=true;}
        continue;
      }
      let meta=rumbo;
      const guia=!p&&!paso&&["curiosear","seguir"].includes(b.e)?b.foco:null;
      if(p){
        // Tangente y corrección radial sobre un anillo cuadrado de la cuadrícula. Van en el sentido del reloj, salvo
        // las que se encontraron el corro cortado y se dieron la vuelta.
        const pausa=eco.pausas.get(t.id)||0;
        if(pausa){eco.pausas.set(t.id,pausa-1);continue;}
        const x=t.x-p.x,y=t.y-p.y,d=dist(t,p);
        if(d>r)meta=p;
        else if(d<r)meta={x:t.x+Math.sign(x),y:t.y+Math.sign(y)};
        else if(eco.sentidos.get(t.id))meta=suma(t,y===r&&x<r?[1,0]:x===r&&y>-r?[0,-1]:y===-r&&x>-r?[-1,0]:[0,1]);
        else meta=suma(t,y===-r&&x<r?[1,0]:x===r&&y<r?[0,1]:y===r&&x>-r?[-1,0]:[0,-1]);
      }else if(paso)meta=paso;
      else if(guia){
        // Se acercan, se quedan mirando y de vez en cuando cambian de sitio.
        const hasta=b.e==="seguir"?3:2;
        if(dist(t,guia)<=hasta){
          if(rnd()<.7)continue;
          meta=suma(t,dirs[Math.floor(rnd()*8)]);
          if(dist(meta,guia)>hasta||!dist(meta,guia))continue;
        }else meta=guia;
      }else if(b.e==="descansar"){
        if(t===lider||dist(t,lider)<=2)continue;
        meta=reunirse(m,eco,t,lider,rnd,visible)||lider;
      }else if(t!==lider)meta=reunirse(m,eco,t,lider,rnd,visible)||lider;
      else if(b.e==="volver")meta=b.casa;
      else if(ocultar){
        const refugio=opciones.filter(q=>!visible(m,q.x,q.y,evitar.x,evitar.y));
        meta=(refugio.length?refugio:opciones).slice().sort((a,b)=>dist(b,evitar)-dist(a,evitar))[0];
      }
      const guiando=!p&&!paso&&!guia&&t===lider;
      if(guiando){
        // Espera a las rezagadas, pero a quien se perdió no se le espera para siempre.
        const espera=libres.some(o=>dist(t,o)>4&&dist(t,o)<=12)?(eco.esperas.get(id)||0)+1:0;
        eco.esperas.set(id,espera);
        if(espera&&espera<30)continue;
      }
      const score=q=>Math.hypot(q.x-meta.x,q.y-meta.y)+(p?Math.abs(dist(q,p)-r)*1.4:0)+rnd()*.35;
      const q=opciones.map(q=>({q,v:score(q)})).sort((a,b)=>a.v-b.v)[0].q;
      if(p){
        // Si solo le queda volver por donde vino, el corro está cortado: se para un momento y lo recorre al revés.
        const previa=eco.previas.get(t.id);
        if(previa&&!dist(previa,q)&&!dist(previa.de,p)){eco.previas.delete(t.id);eco.sentidos.set(t.id,!eco.sentidos.get(t.id));eco.pausas.set(t.id,2+Math.floor(rnd()*3));continue;}
        eco.previas.set(t.id,{x:t.x,y:t.y,de:{x:p.x,y:p.y}});
      }else eco.previas.delete(t.id);
      if(guiando&&dist(q,rumbo))lider.rumbo=Math.floor(rnd()*8);
      Object.assign(t,q);cambio=true;
    }
  }
  return cambio;
}
