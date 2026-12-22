// Solo en este proceso de pruebas. Nunca cargar desde el servidor.
import crypto from "node:crypto";
import { writeFileSync } from "node:fs";
import { lore, RAZAS } from "./probar-razas.js";
import { fichaDePrueba } from "../src/dev.js";
import { engine, playerFighter } from "../src/combat.js";
import { battlefield } from "../src/battlefield.js";
import { racialesDe, RACIALES } from "../src/raciales.js";
import { applyOp, current, abilitiesOf } from "../src/rules.js";
import { FightError } from "../src/motor.js";

const resultados = {}, pud = [...lore.creatures.values()].find(c=>c.nombre==="Pudercerdo");
const bases = new Map(RAZAS.map(r=>{
  const s=fichaDePrueba(r,20,lore);
  if(r==="Hobbit") s.monstruos=[{id:"m1",nombre:"Monstruo gastronómico",stats:{...s.stats},max:50,vida:20}];
  if(r==="Shironezumi"){
    lore.recipes.set(990001,{id:990001,nombre:"Prueba",ingredientes:[{objeto:"Hierba de prueba",cant:2}],resultado:{objeto:"Poción de Maná (A.C.)",cant:1}});
    s.recetas.push(990001);
    s.inv.push({uid:"hierba",item:"custom",cant:3,custom:{id:"custom",nombre:"Hierba de prueba",tipo:"Material",slot:"",bonos:[],habilidades:[],pasivas:[]}});
  }
  return [r,playerFighter(1,s,lore)];
}));
function duelo(raza, pasivas, tirada) {
  const x=structuredClone(bases.get(raza)), amigo=structuredClone(bases.get("Kuma"));
  amigo.seat=2; amigo.fid="amigo"; amigo.e.pasivas=[];
  x.e.pasivas=structuredClone(pasivas);
  const S={fighters:[x,amigo], seats:[1,2], round:0, order:[], turn:-1, pending:[], log:[], loot:[], decl:{}, seq:0, grid:true, ambiente:["luna llena","noche","lluvia","naturaleza","agua","sol","tormenta"]};
  const m={cols:18,rows:12,fog:"1".repeat(216),tiles:"a".repeat(216),props:"",vision:1,tokens:[1,2].map(seat=>({id:"p"+seat,kind:"player",seat,x:4,y:3+seat}))};
  const field=battlefield(m,S), rules={...lore.rules,tirada:String(tirada),esquiva:"9999",rescate:"0"};
  const eng=engine({status:"combat",mode:"tactica",state:S},{...lore,rules},field);
  for(const [i,c] of [5,6].entries()){
    const y=eng.spawn(pud,"P"+i,"B",{meta:{token:"e"+i}});
    y.e.pasivas=[]; y.e.bonos=[{stat:"PV",val:10000}];
    S.fighters.push(y); m.tokens.push({id:y.token,kind:"enemy",x:c,y:4});
  }
  eng.newRound(); S.order=S.fighters.map(y=>y.fid); S.turn=0;
  for(const y of S.fighters) Object.assign(y.e.cur,{pa:20,pm:10,pe:5000,pma:5000,pv:Math.floor(eng.D(y.e).PV*.6)});
  const hit=(who,i,to,dodge=false)=>{
    eng.use(who,i,to.fid);
    while(S.pending.length) eng.react(dodge);
  };
  // Se excluyen registro, animaciones, recargas, contadores de uso y costes del lanzador.
  function estado() {
    return {
      vida:S.fighters.map(y=>y.e.cur.pv),
      recursos:S.fighters.map(y=>[y.e.cur.pma,y.e.cur.pe,y.e.cur.pm,y.e.cur.pa]),
      estados:S.fighters.map(y=>y.e.st.map(s=>[s.nombre,s.turnos,s.escudo,s.cargas])),
      reservas:S.fighters.map(y=>({...y.e.reservas})),
      tormenta:S.fighters.map(y=>y.e.torm||0),
      resistencia:S.fighters.map(y=>({...y.e.adapta})),
      movimiento:S.fighters.map(y=>eng.budget(y)),
      objetos:S.fighters.map(y=>y.e.creados?.map(c=>c.item)),
      atributos:S.fighters.map(y=>eng.D(y.e)),
      fichas:m.tokens.map(t=>[t.x,t.y]), zonas:S.zones?.map(z=>[z.nombre,z.radio,z.turnos])||[],
      invocaciones:S.fighters.length
    };
  }
  return {S,x,eng,hit,estado};
}
const cambios=(a,b)=>Object.keys(a).filter(k=>JSON.stringify(a[k])!==JSON.stringify(b[k]));
function activa(raza,i,tirada){
  const {S,x,eng,hit,estado}=duelo(raza,[],tirada), a=x.e.abilities[i];
  if(a.manual) return [];
  x.e.reservas={cinetica:100,tormenta:100,pesadillas:1,colas:9};
  if(a.requiere) x.e.st.push({nombre:a.requiere==="Armadura de"?"Armadura de Luz":a.requiere,turnos:9,cupo:{pv:5,pma:5,pe:5},con:S.fighters[1].fid,forma_arma:a.requiere==="Forma de arma"});
  if(a.objetivo_con) for(const y of S.fighters.slice(2)) y.e.st.push({nombre:"Miedo",turnos:9});
  if(a.solo_con==="planta|lanzadora"){
    const sembrar=x.e.abilities.findIndex(h=>h.crea?.fija);
    if(sembrar<0)return [];
    hit(x,sembrar,x);
  }
  for(const y of S.fighters){
    const d=eng.D(y.e);
    y.e.cur.pma=Math.floor(d.PMA*.55);
    y.e.cur.pe=Math.floor(d.PE*.55);
  }
  const t=eng.targetsFor(x,a).at(-1);
  if(!t) return [];
  const coste=eng.cost(x,eng.shape(x,a));
  x.e.cur.pma=Math.max(x.e.cur.pma,coste.mana);
  x.e.cur.pe=Math.max(x.e.cur.pe,coste.en);
  const antes=estado();
  hit(x,i,t);
  const despues=estado();
  despues.vida[0]=Math.max(antes.vida[0],despues.vida[0]);
  despues.recursos[0]=despues.recursos[0].map((v,j)=>Math.max(v,antes.recursos[0][j]));
  for(const [k,v] of Object.entries(antes.reservas[0])) despues.reservas[0][k]=Math.max(v,despues.reservas[0][k]||0);
  return cambios(antes,despues);
}
function pasiva(raza,rasgos,tipo,defensa,esquiva,elem,especial){
  const {S,x,hit,estado,eng}=duelo(raza,rasgos,especial?20:10), enemigo=S.fighters[2];
  const aliado=S.fighters[1];
  aliado.e.nivel=1;
  const [ataca,recibe]=defensa?[enemigo,defensa==="aliado"?aliado:x]:[x,enemigo];
  const basico=ataca.e.abilities.find(a=>a.id==="golpe-basico");
  if(especial){
    S.round=6;
    x.e.cur.pv=Math.floor(eng.D(x.e).PV*.25);
    x.e.cur.pma=10;
    x.e.reservas.tormenta=6;
  }
  if(defensa==="aliado" || defensa==="umbral") recibe.e.cur.pv=Math.ceil(eng.D(recibe.e).PV*.31);
  const nombre=raza==="Wani"?"Mordida":raza==="Tauruzoku"?"Embestida":basico.name;
  ataca.e.abilities.push({...basico,name:nombre,empuja:defensa==="umbral"?{n:1}:undefined,id:especial?"prueba":basico.id,tipo,base:especial&&defensa?"9999":"30",elem,alcance:1});
  const antes=estado();
  hit(ataca,ataca.e.abilities.length-1,recibe,esquiva);
  const impacto=estado();
  eng.advance();
  eng.newRound();
  S.order=[x.fid,...S.fighters.slice(1).map(y=>y.fid)];
  eng.advance();
  return {antes,impacto,ronda:estado()};
}
function medir(raza,a){
  const base=bases.get(raza), id="rac-"+a.codigo.toLowerCase();
  const efectos=new Set(), errores=[];
  let completo=true;
  const probar=fn=>{
    try { return fn(); }
    catch(e){ if(!(e instanceof FightError)) throw e; errores.push(e.message); return []; }
  };
  if(a.pasiva){
    const rasgos=base.e.pasivas.filter(p=>p.nombre===a.name||p.nombre.startsWith(a.name+" ("));
    const p=rasgos[0];
    const elem=p?.dano?.elem?.[0] || p?.recibe?.elem?.[0] || p?.reserva?.elem?.[0] || p?.repite?.elem?.[0] || p?.aura?.repite?.elem?.[0] || p?.efectos?.[0]?.si?.ataque?.elem?.[0] || (p?.canto_cura?"sonido":"lunar");
    // Algunas cartas solo se activan en la ficha, fuera del tablero.
    if(p?.vampiro || p?.tirada){
      const s=fichaDePrueba(raza,20,lore);
      if(p.vampiro){
        s.cur.pv=1;
        applyOp(s,{op:"morder",extrae:10},{dm:true,lore});
        if(s.cur.pv===5) efectos.add("mordida fuera de combate");
      } else {
        const tipo=p.tirada.rastreo?"rastreo":"deteccion";
        const texto=applyOp(s,{op:"tirada",tipo},{dm:true,lore});
        if(texto.includes("×"+p.tirada[tipo])) efectos.add("tirada de "+tipo);
      }
    }
    if(p?.descanso || p?.dualidad || a.codigo==="RAC-HAMUSUTA-PAS-001"){
      const s=fichaDePrueba(raza,20,lore);
      if(p?.descanso){
        const d=current(s,lore);
        s.cur={pv:1,pma:0,pe:0};
        applyOp(s,{op:"dormir",pct:20},{dm:true,lore});
        if(s.cur.pma===Math.floor(d.PMA*.6)) efectos.add("descanso fuera de combate");
      } else if(p?.dualidad){
        const ruleta=()=>abilitiesOf(s,lore).find(h=>/Ruleta/.test(h.name))?.name;
        const inicial=ruleta();
        applyOp(s,{op:"dualidad"},{dm:false,lore});
        if(ruleta() && ruleta()!==inicial) efectos.add("cambio de personalidad");
      } else if(/: [0-9]+ en/.test(applyOp(s,{op:"boton"},{dm:true,lore}))) efectos.add("tirada del DM");
    }
    if(p?.construye || p?.clona || p?.aura?.nombre==="abeja" || p?.cuenta?.nombre==="abeja"){
      const crear=lista=>{
        const {x,eng,hit,S}=duelo(raza,lista,10);
        x.e.abilities.push({...RACIALES["RAC-SHIKA-ACT-002"],id:"madera",crea:{nombre:"Abeja de madera",pv:"100",pct:10}});
        hit(x,x.e.abilities.length-1,x);
        const nuevas=S.fighters.slice(4), inv=nuevas[0];
        const vida=inv.e.cur.pv;
        inv.e.cur.pv=50;
        S.order=[x.fid,inv.fid];
        eng.advance();
        const curada=inv.e.cur.pv, objetivo=S.fighters[2];
        const atacante=p.aura?inv:x;
        atacante.e.abilities.push({...RACIALES["RAC-NEKO-ACT-001"],id:"prueba",alcance:10,tipo:"magico",base:"100",pa:0,en:0});
        hit(atacante,atacante.e.abilities.length-1,objetivo);
        return {vida,curada,invocaciones:nuevas.length,daño:objetivo.e.cur.pv};
      };
      probar(()=>cambios(crear([]),crear(rasgos))).forEach(k=>efectos.add(k));
    }
    if(p?.aprende || p?.inmune_hasta){
      const recibir=lista=>{
        const {x,hit,S}=duelo(raza,lista,10), enemigo=S.fighters[2];
        x.e.cur.pv=5000;
        enemigo.e.abilities.push({...RACIALES["RAC-NEKO-ACT-001"],id:"ataque"});
        for(let j=0;j<3;j++) hit(enemigo,enemigo.e.abilities.length-1,x);
        return {sangrado:x.e.st.some(s=>s.nombre==="Sangrado"),aprendizaje:x.e.aprendido?.length||0};
      };
      probar(()=>cambios(recibir([]),recibir(rasgos))).forEach(k=>efectos.add(k));
    }
    if(p?.ecos){
      const detecta=lista=>{
        const {S,x,eng}=duelo(raza,lista,10), t=S.fighters[2];
        t.e.st.push({nombre:"Oculto",invisible:true,turnos:1});
        return eng.targetsFor(x,x.e.abilities.find(a=>a.id==="golpe-basico")).includes(t);
      };
      if(detecta(rasgos)&&!detecta([])) efectos.add("detección");
    }
    for(const especial of [false,true]) for(const tipo of ["fisico","magico"]) for(const [defensa,esquiva] of [[false,false],[true,false],[true,true],["umbral",false],["aliado",false]]){
      if(!rasgos.length) continue;
      fraccion = especial ? .98 : p?.realidad ? .25 : .02;
      const dif=probar(()=>{
        const control=pasiva(raza,[],tipo,defensa,esquiva,elem,especial), con=pasiva(raza,rasgos,tipo,defensa,esquiva,elem,especial);
        return Object.keys(control).flatMap(k=>cambios(control[k],con[k]));
      });
      dif.forEach(k=>efectos.add(k));
    }
  }
  fraccion=.02;
  const variantes=base.e.abilities.flatMap((v,i)=>v.id===id||v.id.startsWith(id+"#")?[i]:[]);
  if(!variantes.length && (!a.pasiva||a.otorga)) completo=false;
  for(const i of variantes){
    const dif=[10,20].flatMap(n=>probar(()=>activa(raza,i,n)));
    if(!dif.length) completo=false;
    dif.forEach(k=>efectos.add(k));
  }
  const estado=!efectos.size?"pendiente":a.manual||a.nota||!completo||errores.length?"parcial":"verificada";
  return {estado,efectos:[...efectos],...(errores.length?{motivo:errores[0]}:{})};
}
let fraccion=.02;
const original=crypto.randomInt;
try {
  // Misma tirada en ambas mitades del ensayo, incluso para dados de daño y probabilidades.
  crypto.randomInt=n=>Math.floor(n*fraccion);
  for(const r of RAZAS) for(const a of racialesDe(r)) resultados[a.codigo]=medir(r,a);
} finally { crypto.randomInt=original; }
if(Object.keys(resultados).length!==Object.keys(RACIALES).length) throw Error("Cobertura incompleta");
for(const estado of ["verificada","parcial","pendiente"]){
  const lista=Object.entries(resultados).filter(([,v])=>v.estado===estado);
  console.log(estado,lista.length);
  if(estado!=="verificada") for(const [id,v] of lista) console.log(id,RACIALES[id].name,v.motivo||RACIALES[id].nota||"Sin efecto aislado");
}
writeFileSync(new URL("../src/efectos-lab.json",import.meta.url),JSON.stringify(resultados,null,2)+"\n");
