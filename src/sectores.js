// Plano finito del Lobby. La semilla solo determina el exterior del plano de la mesa.
import { trazarAgujero } from "./agujeros.js";
import { walkable } from "./tiles.js";

export const ORIGEN = { x: 102, y: 118 };
export const SEMILLA = 1701;
export const NOMBRES = [
  "Pasillos anómalos", "Galería de columnas", "Archivo sin tinta",
  "Salas de espera", "Campamento central", "Oficinas vacías",
  "Depósitos", "Cruces de moqueta", "Garaje interior"
];
const mover = p => ({ ...p, x: p.x + ORIGEN.x, y: p.y + ORIGEN.y });
const idx = (x,y) => y*300+x;
const interior = (x,y) => x>=102 && x<198 && y>=118 && y<182;
function error(msg) { throw Object.assign(Error(msg), {status:400}); }

export function expandirLobby(m, seed=SEMILLA) {
  if (!m || String(m.code)!=="0" || m.cols!==96 || m.rows!==64 || !m.tiles)
    error("Se necesita el plano del Lobby de 96 × 64.");
  if (!Number.isInteger(seed) || seed<1 || seed>999999) error("Usa una semilla del 1 al 999999.");
  const azar = n => Math.floor(n*((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296));
  const tiles = Array(90000).fill("a"), props = Array(90000).fill("."), fog = Array(90000).fill("0");
  const labels = (m.labels||[]).map(mover);
  const plano = {...m,cols:300,rows:300,tiles,props,labels,spawn:m.spawn && mover(m.spawn),
    doors:m.doors.map(mover), tokens:m.tokens.map(t=>t.from?{...mover(t),from:mover(t.from)}:mover(t))};

  for(let k=0;k<9;k++){
    const ox=k%3*100, oy=Math.floor(k/3)*100;
    const at=(x,y)=>idx(ox+x,oy+y);
    // Los tabiques dejan varias bocas por sala. Al norte se conservan grandes luces.
    function dividir(x,y,w,h){
      const min=k===1?16:k===0?6:8;
      if(Math.max(w,h)>2*min+2){
        const vertical=w>h || (w===h && azar(2));
        const largo=vertical?h:w, ancho=vertical?w:h;
        const corte=min+azar(ancho-2*min);
        const hueco=2+azar(3), paso=azar(largo-hueco+1);
        for(let i=0;i<largo;i++){
          if((i>=paso && i<paso+hueco) || (largo>13 && (i+3)%13<3)) continue;
          tiles[at(x+(vertical?corte:i),y+(vertical?i:corte))]="w";
        }
        if(vertical){dividir(x,y,corte,h);dividir(x+corte+1,y,w-corte-1,h);}
        else {dividir(x,y,w,corte);dividir(x,y+corte+1,w,h-corte-1);}
        return;
      }
      // Salientes en L que forman pasillos laterales y rompen la cuadrícula.
      if(k!==1 && w>=9 && h>=9 && (x+y+k)%3!==0){
        for(let j=3;j<h;j++)tiles[at(x+w-4,y+j)]="w";
        for(let i=3;i<w-4;i++)tiles[at(x+i,y+3)]="w";
        props[at(x+1,y+1)]=k===8?"4":k===5?"D":k===2?"A":"R";
        if(k===8)props[at(x+2,y+1)]="4";
      }else if(k===1 || azar(4)===0){
        for(let j=3;j<h-2;j+=6)for(let i=3;i<w-2;i+=6)props[at(x+i,y+j)]="C";
      }else if(azar(3)){
        const grupo=["R","C","AcA","1.2","C","DS.DS","BB.c","R","44"][k];
        for(let i=0;i<grupo.length;i++) props[at(x+1+i,y+1)]=grupo[i];
        if(k===2||k===5)props[at(x+2,y+2)]="5";
      }
    }
    dividir(1,1,98,98);
    for(let i=0;i<100;i++)for(const j of [at(i,0),at(i,99),at(0,i),at(99,i)]) tiles[j]="w";
    for(let y=1;y<99;y++)for(let x=1;x<99;x++){
      const i=at(x,y);
      if(tiles[i]==="w")continue;
      if(k===8)tiles[i]="i";
      else if(azar(30)===0)tiles[i]="m";
      if(props[i]==="." && x%6===2 && y%5===2 && azar(10)>0)props[i]="L";
    }
    if(k===0){
      for(const [x,y,r] of [[10,17,11],[32,29,14],[48,9,10],[68,31,17],[15,65,17],[52,47,11],[77,82,14],[36,88,10],[92,8,9]]){
        for(let j=1;j<99;j++)for(let i=1;i<99;i++){
          const a=at(i,j);
          if(tiles[a]==="w" || Math.hypot(i-x,j-y)>r+Math.sin(i*.6)+Math.cos(j*.41)+azar(2))continue;
          tiles[a]="j";
          if(props[a]==="L")props[a]=".";
        }
        props[at(x,y)]="6";tiles[at(x,y)]="j";
      }
    }
    // Las costuras son transitables, sin puertas a otros niveles.
    function ruta(x,y){
      const a=at(x,y);
      tiles[a]=k===4?"f":"a";props[a]=".";
    }
    for(let d=-1;d<=1;d++)for(let i=0;i<(k===4?23:8);i++){
      if(ox>0)ruta(i,50+d);
      if(ox<200)ruta(99-i,50+d);
      if(oy>0)ruta(50+d,i);
      if(oy<200)ruta(50+d,99-i);
    }
    if(k===4){
      for(let x=49;x<=67;x++)for(let y=9;y<=11;y++)ruta(x,y);
      for(let x=65;x<=67;x++)for(let y=10;y<18;y++)ruta(x,y);
      for(let y=41;y<=51;y++)for(const x of [1,98])ruta(x,y);
      for(const [x,y] of [[50,5],[66,15],[50,86],[50,94],[1,42],[98,42]])props[at(x,y)]="O";
    }
    labels.push({x:ox+50,y:oy+(k===4?5:50),text:"A"+(1-oy/100)+" B"+(ox/100-1)+" · "+NOMBRES[k]});
  }
  for(let y=0;y<64;y++)for(let x=0;x<96;x++){
    const i=idx(x+102,y+118), a=y*96+x;
    tiles[i]=m.tiles[a];props[i]=m.props?.[a]||".";fog[i]=m.fog?.[a]||"0";
  }
  // Cuatro umbrales en la doble pared exterior. No tapar construcciones del DM.
  for(let d=-1;d<=1;d++)for(let i=0;i<2;i++){
    for(const a of [idx(166+d,118+i),idx(151+d,181-i),idx(102+i,142+d),idx(197-i,142+d)]){
      if(props[a]!==".")error("Despeja los objetos en los umbrales del campamento.");
      tiles[a]="f";
    }
  }
  // Descarta bolsas aisladas de la periferia. Las anomalías nunca son un paso obligatorio.
  const cola=[idx(150,99)], visto=new Set(cola);
  for(const i of cola)for(const a of [i+1,i-1,i+300,i-300]){
    if(!visto.has(a) && props[a]!=="6" && walkable(plano,a%300,Math.floor(a/300))){
      visto.add(a);cola.push(a);
    }
  }
  for(let i=0;i<90000;i++){
    const x=i%300,y=Math.floor(i/300);
    if(interior(x,y)||visto.has(i))continue;
    if(![i+1,i-1,i+300,i-300].some(a=>visto.has(a)) || walkable(plano,x,y) && props[i]!=="6"){
      tiles[i]="w";props[i]=".";
    }
  }
  if(![idx(104,142),idx(150,200),idx(99,150),idx(200,150)].every(i=>visto.has(i)))
    error("No hay paso al campamento desde todos los sectores. Revisa los accesos.");
  for(const label of labels.slice(-9)){
    const {x,y}=label;
    if(visto.has(idx(x,y)))continue;
    let mejor=Infinity;
    for(const i of visto){
      const u=i%300,v=Math.floor(i/300),d=Math.abs(u-x)+Math.abs(v-y);
      if(d<mejor && Math.floor(x/100)===Math.floor(u/100) && Math.floor(y/100)===Math.floor(v/100)){
        mejor=d;label.x=u;label.y=v;
      }
    }
    if(!Number.isFinite(mejor))error("Hay un sector incomunicado.");
  }
  // Se sortean al final para no alterar la distribución de las demás habitaciones.
  const semillas=[];
  for(let y=0;y<100;y++)for(let x=0;x<100;x++)if(props[idx(x,y)]==="6")semillas.push(idx(x,y));
  for(const origen of semillas){
    for(const i of trazarAgujero(plano,origen,azar))props[i]="6";
  }
  return {...plano,tiles:tiles.join(""),props:props.join(""),fog:fog.join("")};
}
