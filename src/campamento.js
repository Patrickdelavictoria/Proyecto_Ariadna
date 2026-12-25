import { walkable } from "./tiles.js";

export const MAQUINAS = [3,-3,5,-5,1,-1].flatMap(y=>[-4,4].map(d=>[150+d,150+y]));
export const tiendas = {
  m: {nombre:"Mercado", lista:[["lamp",25],["bag",35]]},
  f: {nombre:"Comedor", lista:[["water",2],[80,8]]},
  i: {nombre:"Farmacia", lista:[[79,10],[81,15]]}
};
const puestos = {Brando:[46,67],Raegar:[65,63],Edwin:[35,55],Jojaro:[47,33],Noire:[35,40],Kairo:[65,40],Lycoris:[65,55]};
const pos=(x,y)=>({x:100+x,y:100+y});
const index=(x,y)=>(y+100)*300+x+100;
export const CLINICA={x:162,y:158}; // entre dos camas
export const esPlaza=m=>m.code==="0" && m.cols===300 && m.rows===300 && m.props?.[index(50,50)]==="s";
// Muralla octagonal del campamento, contando el propio muro. Fuera de ella se vuelve a explorar.
const octagono=(x,y)=>{const a=Math.abs(x-150),b=Math.abs(y-150);return Math.max(a,b,a+b-16)<=23;};
export const enAlianza=(m,p)=>esPlaza(m)&&octagono(p.x,p.y);
export const abrirAlianza=m=>descubrir(m,octagono,127,127,173,173);
// Descubre un rectángulo del mapa sin contar paredes. «cual» deja solo parte de sus casillas.
export function descubrir(m,cual,x0,y0,x1,y1){
  x0=Math.max(0,x0);y0=Math.max(0,y0);x1=Math.min(m.cols-1,x1);y1=Math.min(m.rows-1,y1);
  const out=[];let desde=0;
  for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
    const i=y*m.cols+x;
    if(m.fog[i]==="1"||cual&&!cual(x,y))continue;
    out.push(m.fog.slice(desde,i),"1");desde=i+1;
  }
  if(desde)m.fog=out.join("")+m.fog.slice(desde);
}

// Redibuja exclusivamente A0 B0. El resto de la partida, puertas y fichas conservan su identidad.
export function campamento(base){
  if(String(base.code)!=="0"||base.cols!==300||base.rows!==300)
    throw Object.assign(Error("Primero amplía el Lobby a nueve sectores."),{status:400});
  const tiles=[...base.tiles],props=[...(base.props||".".repeat(90000))],fog=[...base.fog];
  const dentro=t=>t.x>=100&&t.x<200&&t.y>=100&&t.y<200;
  const labels=base.labels.filter(t=>!dentro(t));
  const rotulo=(x,y,text)=>labels.push({...pos(x,y),text});
  function poner(x,y,t,p="."){const i=index(x,y);tiles[i]=t;props[i]=p;}
  function objeto(x,y,p){props[index(x,y)]=p;}
  // Perímetro de oficinas con tabiques alternos y dos pasos por frente.
  for(let y=0;y<100;y++)for(let x=0;x<100;x++){
    const a=Math.abs(x-50),b=Math.abs(y-50),r=Math.max(a,b,a+b-16);
    const borde=x===0||y===0||x===99||y===99;
    const pared=(x%9===0&&(y+Math.floor(x/9)*4)%13>2)||(y%11===0&&(x+Math.floor(y/11)*5)%14>3);
    let t=borde||pared?"w":"a";
    if(r<=23)t=r===23?"q":r>=20?"s":"a";
    if(Math.max(a,b)<=10&&a+b<=16)t="s";
    if(Math.max(a,b,a+b-6)===8)t="f";
    if((a<=2||b<=2)&&(!borde||Math.min(a,b)<=1))t=Math.min(a,b)<=1?"f":"s";
    if(a<=1&&b<=1)t="s";
    poner(x,y,t,"wq".includes(t)?".":x%6===2&&y%6===2?"L":".");
    fog[index(x,y)]="0";
  }
  for(let n=4;n<99;n+=6)for(const d of [-2,2]){
    objeto(n,50+d,"O");objeto(50+d,n,"O");
  }
  // Las filas de cada local son su mobiliario. Los huecos dan al anillo peatonal.
  function local(x,y,nombre,piso,filas){
    const w=filas[0].length,h=filas.length;
    for(let j=0;j<h;j++)for(let i=0;i<w;i++){
      const p=filas[j][i];
      poner(x+i,y+j,p==="#"?"q":p==="+"?"d":piso,p==="#"||p==="+"?".":p);
    }
    rotulo(x+Math.floor(w/2),y,nombre);
  }
  local(43,30,"Recepción y orientación","o",["######+++######","#A..X.....X..A#","#..L.......L..#","#.............#","#.NNN.....NNN.#","#.............#","######+++######"]);
  local(31,36,"Alojamiento","u",["##########","#z.z.z.z.#","#........#","#....L...+","#........+","#Q...S.D.#","#........#","####++####"]);
  local(60,36,"Comedor","v",["##########","#b.B.b...#","#.NNfNN..#","+........#","+....L...#","#.S0S.S0S#","#........#","####++####"]);
  local(31,53,"Mercado","v",["####++####","#........#","#.8..L...+","#........+","#.NNmNN..#","#k..B..k.#","##########"]);
  local(60,53,"Clínica y farmacia","o",["####++####","#I......I#","+........#","+....L...#","#.NNiNN..#","#z.z...z.#","##########"]);
  local(32,60,"Sala de reunión","u",["####++###","#.......#","#.S.S.S.+","#.00000.+","#.S.S.S.#","#.......#","#########"]);
  local(60,60,"Administración","o",["###++####","#A.H.A.A#","+.......#","+..L....#","#..D.S..#","#.......#","#########"]);
  local(43,64,"Seguridad y entrenamiento","o",["######+++######","#Y.Z.......Z.Y#","#..L.......L..#","#.............#","#.Q.Q.....Q.Q.#","#.............#","######+++######"]);
  for(const [x,y,k] of [[47,36,"A"],[35,43,"B"],[64,43,"C"],[34,53,"D"],[63,53,"E"],[36,60,"F"],[65,60,"G"],[47,64,"H"]])poner(x,y,k);
  for(const [x,y] of [[42,42],[58,42],[42,58],[58,58]])objeto(x,y,"G");
  for(let y=49;y<=51;y++)for(let x=49;x<=51;x++)objeto(x,y,"s");
  rotulo(50,48,"A0 B0 · Alianza de Criaturas");
  rotulo(50,56,"Plaza de las ruletas");
  rotulo(32,47,"Almacén y logística");
  for(let x=30;x<37;x++)objeto(x,46,x%2?"k":"B");
  for(const [x,y,t] of [[50,5,"N · A1 B0"],[50,95,"S · A-1 B0"],[5,50,"O · A0 B-1"],[95,50,"E · A0 B1"]])rotulo(x,y,t);
  let salida=0;
  const doors=base.doors.map(d=>{
    if(!dentro(d))return d;
    const x=salida++===0?39:61,y=29;
    poner(x,y,"e","J");rotulo(x,y,"Puerta al Nivel "+(d.code|| (x===39?4:6)));
    return {...d,...pos(x,y)};
  });
  if(salida>2)throw Object.assign(Error("Reubica las puertas adicionales antes de remodelar."),{status:400});
  const spawn=pos(50,54),m={...base,tiles,props};
  const id=t=>t.y*300+t.x,visitados=new Set([id(spawn)]);
  for(const i of visitados)for(const a of [i-1,i+1,i-300,i+300]){
    const x=a%300,y=Math.floor(a/300);
    if(dentro({x,y})&&!visitados.has(a)&&walkable(m,x,y))visitados.add(a);
  }
  for(let y=0;y<100;y++)for(let x=0;x<100;x++){
    if(!visitados.has(index(x,y))&&walkable(m,x+100,y+100))poner(x,y,"w");
  }
  const cajas=[[32,45],[35,45],[38,45],[66,47],[34,48]];
  let maquina=0,caja=0;
  const tokens=base.tokens.map(t=>({...t})),ocupado=new Set();
  for(const t of tokens.filter(t=>dentro(t)||t.gacha).sort((a,b)=>Number(!!b.gacha)-Number(!!a.gacha))){
    const npc=!t.sigue&&Object.hasOwn(puestos,t.name||t.npc)&&puestos[t.name||t.npc];
    if(t.gacha&&MAQUINAS[maquina]){const [x,y]=MAQUINAS[maquina++];Object.assign(t,{x,y});}
    else if(t.kind==="player"||t.sigue)Object.assign(t,spawn);
    else if(t.npc&&npc)Object.assign(t,pos(...npc));
    else if(t.container&&cajas[caja])Object.assign(t,pos(...cajas[caja++]));
    if(!visitados.has(id(t))||ocupado.has(id(t))){
      let mejor=Infinity,celda;
      for(const a of visitados){
        const x=a%300,y=Math.floor(a/300),d=Math.abs(t.x-x)+Math.abs(t.y-y);
        if(d<mejor&&!ocupado.has(a)&&tiles[a]!=="e"){mejor=d;celda={x,y};}
      }
      Object.assign(t,celda);
    }
    ocupado.add(id(t));
  }
  return {...base,spawn,labels,tokens,doors,tiles:tiles.join(""),props:props.join(""),fog:fog.join("")};
}
