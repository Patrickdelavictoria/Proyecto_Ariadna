import { walkable } from "./tiles.js";

const cruces=[[1,0],[0,1],[-1,0],[0,-1]];
const lados=(m,i)=>{
  const x=i%m.cols,y=Math.floor(i/m.cols);
  return cruces.filter(([a,b])=>x+a>=0&&x+a<m.cols&&y+b>=0&&y+b<m.rows)
    .map(([a,b])=>i+a+b*m.cols);
};

// Prueba local y conservadora: al quitar una casilla, sus vecinos deben
// poder rodearla sin pisar otro agujero. Así no se corta un paso obligado.
function rodeable(m,i,forma){
  const x=i%m.cols,y=Math.floor(i/m.cols);
  const seguro=j=>j!==i&&!forma.has(j)&&m.props[j]!=="6"&&walkable(m,j%m.cols,Math.floor(j/m.cols));
  const vecinos=lados(m,i).filter(seguro);
  if(vecinos.length<2)return vecinos.length===1;
  const vistos=new Set([vecinos[0]]);
  for(const j of vistos){
    for(const k of lados(m,j)){
      if(vistos.has(k)||Math.abs(k%m.cols-x)>4||Math.abs(Math.floor(k/m.cols)-y)>4)continue;
      if(seguro(k))vistos.add(k);
    }
    if(vecinos.every(k=>vistos.has(k)))return true;
  }
  return false;
}

// azar(n) devuelve un entero en [0,n). Para el Lobby se usa su semilla.
// Admite crecer desde un hueco suelto. No fusiona dos anomalías distintas.
export function trazarAgujero(m,inicio,azar){
  if(!Number.isInteger(inicio)||inicio<0||inicio>=m.cols*m.rows)return [];
  const forma=new Set(),objetivo=1+azar(7);
  const apta=i=>{
    const x=i%m.cols,y=Math.floor(i/m.cols);
    if(!walkable(m,x,y)||"de".includes(m.tiles[i])||![".","6"].includes(m.props[i]))return false;
    if(m.props[i]==="6"&&i!==inicio)return false;
    if(m.spawn?.x===x&&m.spawn.y===y)return false;
    if(m.tokens.some(t=>Math.max(Math.abs(t.x-x),Math.abs(t.y-y))<=(t.radio||0)))return false;
    if(lados(m,i).some(j=>m.props[j]==="6"&&!forma.has(j)))return false;
    return m.props[i]==="6"||rodeable(m,i,forma);
  };
  if(!apta(inicio))return [];
  forma.add(inicio);
  while(forma.size<objetivo){
    const candidatos=new Set();
    for(const i of forma)for(const j of lados(m,i))if(!forma.has(j))candidatos.add(j);
    const opciones=[...candidatos].filter(apta);
    if(!opciones.length)break;
    // Favorecer siluetas compactas sin excluir brazos largos.
    const bolsa=opciones.flatMap(i=>lados(m,i).filter(j=>forma.has(j)).map(()=>i));
    forma.add(bolsa[azar(bolsa.length)]);
  }
  return [...forma];
}
