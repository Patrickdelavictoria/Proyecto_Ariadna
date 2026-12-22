import { walkable, propAt } from "./tiles.js";
import { current } from "./rules.js";

export function cupo(s,lore){
  const elementos=s.raizEspiritual?.elementos;
  if(s.dead||!(elementos ? elementos.includes("Bestia") : /\bBestia\b/i.test(s.raiz||"")))return 0;
  return Math.max(0,Math.floor(current(s,lore).CAR/2));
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

// Próxima casilla de su ruta. Sin estado: se busca la más cercana a la vista y se apunta a la que sigue.
function siguiente(m,ruta,t,visible){
  if(!ruta)return null;
  let k=0,mejor=Infinity;
  ruta.forEach((i,n)=>{
    const x=i%m.cols,y=Math.floor(i/m.cols),d=dist(t,{x,y});
    if(d<=mejor&&(!d||visible(m,t.x,t.y,x,y))){mejor=d;k=n;}
  });
  if(mejor<=1&&++k>=ruta.length)return null;
  return {x:ruta[k]%m.cols,y:Math.floor(ruta[k]/m.cols)};
}

// Los cupos son por jugador, compartidos por todas las bandadas del mapa.
// rutas: Virutas que están migrando (src/mundo/) y las casillas por las que va cada una.
export function rondar(m,herd,capacidades,rnd,visible,rutas=new Map()){
  const grupos=new Map(),objetivo=new Map(),usados=new Map();
  const jugadores=m.tokens.filter(t=>t.kind==="player"&&capacidades.get(t.seat)>0);
  const cajas=m.tokens.filter(t=>t.container==="caja-carton"&&!t.hidden&&!t.opened&&!(t.brokenUntil>Date.now()));
  const cerca=(t,p,r)=>dist(t,p)<=r&&visible(m,t.x,t.y,p.x,p.y);
  const pares=[];
  for(const t of herd){
    if(!grupos.has(t.bandada))grupos.set(t.bandada,[]);
    grupos.get(t.bandada).push(t);
    // Una bandada que presenta la caja del tutorial termina su ronda antes de seguir a alguien.
    if(t.rondaInicial&&cajas.some(c=>c.id===t.rondaInicial&&cerca(t,c,6)))continue;
    for(const p of jugadores)if(cerca(t,p,10))pares.push({t,p,d:dist(t,p)});
  }
  for(const {t,p} of pares.sort((a,b)=>a.d-b.d)){
    const n=usados.get(p)||0;
    if(objetivo.has(t)||n>=capacidades.get(p.seat))continue;
    objetivo.set(t,{p,r:2+Math.floor(n/16)});usados.set(p,n+1);
  }
  let cambio=false;
  for(const grupo of grupos.values()){
    const libres=grupo.filter(t=>!objetivo.has(t)&&!cajas.some(c=>cerca(t,c,6)));
    const lider=libres[0]||grupo[0];
    const evitar=m.tokens.find(t=>t.kind==="player"&&!capacidades.get(t.seat)&&cerca(lider,t,4));
    if(lider.rumbo==null||rnd()<.12)lider.rumbo=Math.floor(rnd()*8);
    // A veces la bandada busca cobertura. El resto del tiempo ignora a los transeúntes.
    const ocultar=evitar&&rnd()<.5;
    const rumbo=suma(lider,dirs[lider.rumbo]);
    for(const t of grupo){
      const caja=cajas.filter(c=>cerca(t,c,6)).sort((a,b)=>dist(t,a)-dist(t,b))[0];
      const {p,r}=objetivo.get(t)||{p:caja,r:2};
      const danza=!!p&&dist(t,p)<=r+1;
      if(danza!==!!t.danza){t.danza=danza;cambio=true;}
      const opciones=dirs.map(dir=>suma(t,dir)).filter(q=>libre(m,q.x,q.y)&&
        libre(m,t.x,q.y)&&libre(m,q.x,t.y)&&!m.tokens.some(o=>o!==t&&dist(q,o)<=(o.radio||0)));
      if(!opciones.length)continue;
      let meta=rumbo;
      const paso=!p&&siguiente(m,rutas.get(t.id),t,visible);
      if(p){
        // Tangente horaria y corrección radial sobre un anillo cuadrado de la cuadrícula.
        const x=t.x-p.x,y=t.y-p.y,d=dist(t,p);
        if(d>r)meta=p;
        else if(d<r)meta={x:t.x+Math.sign(x),y:t.y+Math.sign(y)};
        else meta=suma(t,y===-r&&x<r?[1,0]:x===r&&y<r?[0,1]:y===r&&x>-r?[-1,0]:[0,-1]);
      }else if(paso)meta=paso;
      else if(t!==lider)meta=lider;
      else if(ocultar){
        const refugio=opciones.filter(q=>!visible(m,q.x,q.y,evitar.x,evitar.y));
        meta=(refugio.length?refugio:opciones).slice().sort((a,b)=>dist(b,evitar)-dist(a,evitar))[0];
      }
      if(!p&&!paso&&t===lider&&libres.some(o=>dist(t,o)>4&&dist(t,o)<=12))continue; // a quien se perdió no se le espera para siempre
      const score=q=>Math.hypot(q.x-meta.x,q.y-meta.y)+(p?Math.abs(dist(q,p)-r)*1.4:0)+rnd()*.35;
      const q=opciones.map(q=>({q,v:score(q)})).sort((a,b)=>a.v-b.v)[0].q;
      if(!p&&!paso&&t===lider&&dist(q,rumbo))lider.rumbo=Math.floor(rnd()*8);
      Object.assign(t,q);cambio=true;
    }
  }
  return cambio;
}
