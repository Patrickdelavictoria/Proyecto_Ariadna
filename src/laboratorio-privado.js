// Cada laboratorio tiene su propio SQLite y sus propias cachés del motor.
import { parentPort, workerData } from "node:worker_threads";
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { createApp } from "./app.js";
import { openDatabase } from "./d1.js";
import { setupDemo } from "./dev.js";

const { origin, uploadsDir } = workerData;
const DB = openDatabase(":memory:", fs.readFileSync(new URL("../db/schema.sql",import.meta.url),"utf8"));
const adminEmail = "admin@lab.invalid";
const app = createApp({DB, uploadsDir, assetsDir:fileURLToPath(new URL("../public/",import.meta.url)),
  env:{ADMIN_EMAIL:adminEmail,DEMO_MODE:"1",PRIVADA:true}});
const dev = await setupDemo({DB,app,origin,adminEmail,soloLab:true});
let token, manual=false;

async function atender({url,method,headers,body}){
  const u = new URL(url);
  if(u.pathname==="/dev/razas" && method==="GET") return dev.handle(new Request(u));
  if(u.pathname==="/dev/login" && method==="POST" || u.pathname==="/dev/lado" && method==="POST"){
    const form = new URLSearchParams(new TextDecoder().decode(body));
    u.search="";
    if(u.pathname==="/dev/login"){
      u.searchParams.set("as","prueba");
      for(const k of ["raza","nivel","personaje","contra","rival"]) if(form.has(k)) u.searchParams.set(k,form.get(k));
    }else{
      if(!token||!manual||!["prueba","rival"].includes(form.get("a"))) return new Response(null,{status:403});
      u.searchParams.set("a",form.get("a"));
    }
    const r = await dev.handle(new Request(u));
    if(r.status!==303) return r;
    token=r.headers.get("set-cookie").match(/__Host-mesa=([^;]+)/)[1];
    if(u.pathname==="/dev/login") manual=form.get("rival")==="manual" && [...app.lore.races.values()].some(r=>r.name===form.get("contra"));
    return new Response(null,{status:303,headers:{Location:"/"}});
  }
  if(u.pathname.startsWith("/dev")) return new Response(null,{status:404});
  if(!token) return new Response(null,{status:303,headers:{Location:"/dev/razas"}});
  const h=new Headers(headers);
  h.set("cookie","__Host-mesa="+token);
  return app.fetch(new Request(u,{method,headers:h,body}));
}

// Serializar cambios de personaje con el resto de las acciones.
let cola=Promise.resolve();
parentPort.on("message", msg=>{
  cola=cola.then(async()=>{
    const r=await atender(msg);
    parentPort.postMessage({id:msg.id,status:r.status,headers:[...r.headers],body:await r.arrayBuffer()});
  }).catch(()=>parentPort.postMessage({id:msg.id,status:500}));
});
