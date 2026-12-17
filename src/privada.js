import { Worker } from "node:worker_threads";
import { createHash } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { clave, perfiles, verificador } from "./cuentas.js";

const duracion=12*3600;
const hash=t=>createHash("sha256").update(t).digest("base64url");
const plazas={patrick:20,diana:19,dranx:2};
const correo=n=>n+"@mesa.invalid";
const nombres={patrick:"Patrick",diana:"Diana",lia:"Lía",maple:"Maple",dranx:"Dranx"};
const opciones={
  dm:["Dirección · DM","Mapas, escenas y decisiones de la mesa."],
  dranx:["Jugar con Dranx","Continuar la partida guardada."],
  lab:["Laboratorio de razas","Cripta iluminada · 30 × 30. Las pruebas se descartan al salir."]
};
function sesion(db,n){
  const token=clave();
  db.prepare("INSERT INTO sessions VALUES(?,?,?,?)").run(hash(token),"local-"+n,correo(n),Date.now()+duracion*1000);
  return token;
}
function interna(req,token){
  const headers=new Headers(req.headers);
  headers.set("Cookie","__Host-mesa="+token);
  return new Request(req,{headers});
}

async function preparar(db,core,origin){
  db.exec("CREATE TABLE IF NOT EXISTS privada (lista INTEGER PRIMARY KEY)");
  if(db.prepare("SELECT 1 FROM privada WHERE lista=1").get()){
    db.exec("DELETE FROM sessions");
    return;
  }
  if(["seats","members","character_events","maps"].some(t=>db.prepare("SELECT 1 FROM "+t+" LIMIT 1").get()))
    throw Error("Usa una base nueva para la mesa privada.");
  for(const [n,seat] of Object.entries(plazas)){
    db.prepare("INSERT INTO members(email,discord_id) VALUES(?,?)").run(correo(n),"local-"+n);
    db.prepare("INSERT INTO seats(seat,email) VALUES(?,?)").run(seat,correo(n));
    db.prepare("INSERT INTO discord_profiles(discord_id,username,registered) VALUES(?,?,?)").run("local-"+n,nombres[n],Date.now());
  }
  const token=sesion(db,"diana");
  async function call(b){
    const r=await core.fetch(interna(new Request(origin+"/api",{method:"POST",headers:{Origin:origin,"X-Mesa":"1","Content-Type":"application/json"},body:JSON.stringify(b)}),token));
    const s=await r.json();
    if(!r.ok) throw Error("Inicio de mesa "+b.op+" · "+s.error);
    return s;
  }
  const state=()=>call({kind:"state",mapPlace:1});
  const template=(await state()).templates.find(t=>t.name==="Dranx").id;
  for(const action of [{op:"adopt",template},{op:"move",place:1}]){
    await call({kind:"sheet",player:2,rev:(await state()).sheets[2].rev,...action});
  }
  for(const op of ["sectores","campamento"]) await call({kind:"map",place:1,op,rev:(await state()).map.rev});
  db.exec("DELETE FROM sessions; INSERT INTO privada VALUES(1)");
}

function laboratorio(origin){
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),"ariadna-"));
  const worker=new Worker(new URL("./laboratorio-privado.js",import.meta.url),{workerData:{origin,uploadsDir:path.join(dir,"niveles")},env:{}});
  let id=0,fin=false;
  const pendientes=new Map();
  worker.on("message",({id,status,headers,body})=>{
    pendientes.get(id)?.(new Response([204,304].includes(status)?null:body,{headers,status}));
    pendientes.delete(id);
  });
  worker.on("error",e=>console.error("Laboratorio",e.message));
  worker.on("exit",()=>{
    fin=true;
    for(const resolver of pendientes.values()) resolver(new Response(null,{status:503}));
    pendientes.clear();
    fs.rmSync(dir,{recursive:true,force:true});
  });
  return {
    cerrar:()=>worker.terminate(),
    async fetch(req){
      const body=req.body?await req.arrayBuffer():undefined;
      if(fin||pendientes.size>=32) return new Response(null,{status:503});
      const headers=new Headers(req.headers);
      headers.delete("cookie");
      return new Promise(resolve=>{
        pendientes.set(++id,resolve);
        worker.postMessage({id,url:req.url,method:req.method,headers:[...headers],body});
      });
    }
  };
}

const error=status=>Response.json({error:"Acceso no disponible."},{status});
const ir=(Location,cookie)=>new Response(null,{status:303,headers:{Location,...(cookie?{"Set-Cookie":cookie}:{})}});
function pagina(n,status=200){
  const contenido=n?`<h1>Hola, ${nombres[n]}</h1><p>Elige un espacio</p>
    <form method="post" action="/elegir">${perfiles[n].map(k=>`<button name="modo" value="${k}">${opciones[k][0]}<small>${opciones[k][1]}</small></button>`).join("")}</form>
    <form method="post" action="/logout"><button class="salir">Cerrar sesión</button></form>`:
    `<h1>Acceso privado</h1><form method="post" action="/entrar">
    <label>Usuario<input required name="usuario" autocomplete="username" autocapitalize="none"></label>
    <label>Contraseña<input required type="password" name="clave" autocomplete="current-password"></label>
    ${status!==200?'<p role="alert">'+(status===429?"Espera un minuto y vuelve a intentar.":"Usuario o contraseña incorrectos.")+'</p>':""}
    <button>Entrar →</button></form>`;
  return new Response(`<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Ariadna · Acceso</title>
  <style>*{box-sizing:border-box}body{margin:0;display:grid;place-items:center;min-height:100svh;background:radial-gradient(ellipse at top,#302438,#111019 62%);color:#faf4e1;font:16px/1.5 system-ui}
  main{width:min(92vw,440px);padding:32px;border:1px solid #735a38;background:#171621;box-shadow:0 18px 70px #07060b88}
  b{letter-spacing:.28em;color:#ecc47a;font:small-caps 18px Georgia}h1{font:34px Georgia;margin-bottom:16px}
  input,button{display:block;width:100%;margin:6px 0 16px;padding:14px;border:1px solid #585065;color:inherit;background:#100f19;font:inherit}
  button{cursor:pointer;text-align:left;background:#302638;color:#ffd88b;border-color:#9c7946;font-weight:bold}button:hover,button:focus{background:#43364e}
  small{display:block;color:#dcd5e0;font-weight:400;margin-top:5px}.salir{border:0;background:none;padding:6px 0;margin:0}p[role]{color:#ffae94}</style>
  <main><b>✧ ARIADNA</b>${contenido}</main></html>`,{status,headers:{"Content-Type":"text/html;charset=utf-8","Content-Security-Policy":"default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'"}});
}

export async function portal({DB,core,origin,cuentas}){
  await preparar(DB.db,core,origin);
  const verificar=verificador(cuentas), sesiones=new Map();
  const seguro=origin.startsWith("https:"), nombre=seguro?"__Host-ariadna":"ariadna-local";
  const cookie=t=>nombre+"="+t+"; Path=/; HttpOnly; SameSite=Lax; Max-Age="+(t?duracion:0)+(seguro?"; Secure":"");
  function salir(s){
    if(!s)return;
    sesiones.delete(s.id);
    s.lab?.cerrar();
    if(s.token) DB.db.prepare("DELETE FROM sessions WHERE digest=?").run(hash(s.token));
  }
  function actual(req){
    const valor=req.headers.get("cookie")?.split(";").map(x=>x.trim()).find(x=>x.startsWith(nombre+"="));
    const s=valor&&sesiones.get(hash(valor.slice(nombre.length+1)));
    if(s&&s.fin<=Date.now()){salir(s);return;}
    return s;
  }
  const reloj=setInterval(()=>{for(const s of sesiones.values())if(s.fin<=Date.now())salir(s);},60000);
  reloj.unref();
  function abrir(n,modo,fin=Date.now()+duracion*1000){
    const t=clave(),id=hash(t);
    const s={id,n,modo,fin,espacio:clave()};
    if(modo==="lab") s.lab=laboratorio(origin);
    else if(modo) s.token=sesion(DB.db,modo==="dranx"?"dranx":n);
    sesiones.set(id,s);
    return ir(!modo?"/inicio":s.lab?"/dev/razas":"/",cookie(t));
  }
  async function atender(req){
    const url=new URL(req.url),p=url.pathname,post=req.method==="POST";
    if(url.origin!==origin||!post&&req.method!=="GET"||post&&req.headers.get("origin")!==origin)return error(403);
    const s=actual(req);
    if(p==="/logout"&&post){salir(s);return ir("/",cookie(""));}
    if(p==="/entrar"&&post){
      const f=new URLSearchParams(await req.text());
      const n=(f.get("usuario")||"").trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"");
      const status=await verificar(n,f.get("clave")||"");
      if(status!==200)return pagina(null,status);
      salir(s);
      for(const vieja of sesiones.values())if(vieja.n===n) salir(vieja);
      return abrir(n);
    }
    if(!s)return !post&&["/","/inicio"].includes(p)?pagina():error(401);
    if(p==="/inicio"&&!post)return pagina(s.n);
    if(p==="/elegir"&&post){
      const modo=new URLSearchParams(await req.text()).get("modo");
      if(!perfiles[s.n].includes(modo)||actual(req)!==s)return error(403);
      if(s.modo===modo)return ir(modo==="lab"?"/dev/razas":"/");
      salir(s);
      return abrir(s.n,modo,s.fin);
    }
    if(!s.modo)return post?error(403):ir("/inicio");
    if(p.startsWith("/api")&&req.headers.get("x-espacio")!==s.espacio)return error(412);
    if(/^\/(auth|login|invitar|aceptar|jugador|logout)/.test(p)||!s.lab&&p.startsWith("/dev"))return error(403);
    const r=s.lab?await s.lab.fetch(req):await core.fetch(interna(req,s.token));
    r.headers.delete("set-cookie");
    if((p==="/"||p==="/index.html")&&r.ok){
      const html=(await r.text()).replace("<title>",`<script src="/espacio.js" data-espacio="${s.espacio}" data-modo="${s.modo}"></script><title>`);
      return new Response(html,{headers:r.headers});
    }
    return r;
  }
  return {
    async fetch(req){
      const r=await atender(req);
      r.headers.set("Cache-Control","private, no-store");
      r.headers.set("X-Frame-Options","DENY");
      return r;
    },
    liveSeat(req){const s=actual(req);return s?.token?core.liveSeat(interna(req,s.token)):null;},
    liveMap(req,w){const s=actual(req);return s?.token?core.liveMap(interna(req,s.token),w):null;},
    wander:()=>core.wander(),
    close(){clearInterval(reloj);for(const s of sesiones.values())salir(s);}
  };
}
