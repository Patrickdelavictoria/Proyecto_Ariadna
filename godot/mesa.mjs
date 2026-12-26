import {readFileSync,mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {createServer} from 'node:http'
import {openDatabase} from '../src/d1.js'
import {createApp} from '../src/app.js'
import {setupDemo} from '../src/dev.js'
import {attachLive} from '../src/live.js'

const raiz=fileURLToPath(new URL('../',import.meta.url))
export async function mesa({tutorial=true}={}){
 const tmp=mkdtempSync(join(tmpdir(),'ariadna-prueba-'))
 const DB=openDatabase(':memory:',readFileSync(join(raiz,'db/schema.sql'),'utf8'))
 const sql=(q,...args)=>DB.prepare(q).bind(...args)
 const adminEmail='admin@demo.local'
 let live,dev,origin
 const app=createApp({DB,env:{ADMIN_EMAIL:adminEmail,DEMO_MODE:'1',ARIADNA_ENABLE_AI:'0'},assetsDir:join(raiz,'public'),uploadsDir:join(tmp,'niveles'),notify:c=>live?.notify(c)})
 // Servidor de demostración aislado. Solo escucha en loopback y usa un puerto efímero.
 const server=createServer(async(req,res)=>{
  try{
   if('http://'+req.headers.host!==origin||!req.url.startsWith('/')||req.url.startsWith('//'))return res.writeHead(403).end()
   const chunks=[]
   let size=0
   for await(const b of req){if((size+=b.length)>4200000)return res.writeHead(413).end();chunks.push(b)}
   const request=new Request(origin+req.url,{headers:req.headers,method:req.method,body:size?Buffer.concat(chunks):undefined})
   const r=await dev.handle(request)||await app.fetch(request)
   for(const [k,v] of r.headers)if(k!=='set-cookie')res.setHeader(k,v)
   if(r.headers.has('set-cookie'))res.setHeader('set-cookie',r.headers.getSetCookie())
   res.writeHead(r.status).end(Buffer.from(await r.arrayBuffer()))
  }catch(e){console.error(e.message);res.writeHead(500).end()}
 })
 const abiertas=new Set()
 server.on('connection',s=>{abiertas.add(s);s.on('close',()=>abiertas.delete(s))})
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
 origin='http://127.0.0.1:'+server.address().port
 live=attachLive(server,app,origin)
 dev=await setupDemo({DB,app,origin,adminEmail,tutorial})
 let retrato
 async function sesion(as){
  const login=await dev.handle(new Request(origin+'/dev/login?as='+as))
  const Cookie=login.headers.get('set-cookie').split(';')[0]
  if(as==='kael')retrato=async ruta=>{
   if(!/^\/npc\/\d{1,9}\?v=\d+(&cara=[a-z]+)?$/.test(ruta))return ''
   const r=await app.fetch(new Request(origin+ruta,{headers:{Cookie}}))
   if(!r.ok)return ''
   const bytes=Buffer.from(await r.arrayBuffer())
   return bytes.length<=2500000?bytes.toString('base64'):''
  }
  return async body=>{
   const r=await app.fetch(new Request(origin+'/api',{method:'POST',headers:{Cookie,Origin:origin,'X-Mesa':'1','Content-Type':'application/json'},body:JSON.stringify(body)}))
   const data=await r.json()
   if(!r.ok)throw Error(data.error)
   return data
  }
 }
 const jugador=await sesion('kael'),dm=await sesion('patrick&papel=dm')
 const seat=(await jugador({kind:'state'})).seat
 const ficha=()=>JSON.parse(DB.db.prepare('select sheet from character_events where player=? order by rev desc limit 1').get(seat).sheet)
 async function objeto(item,usar=false){
  if(usar&&ficha().rasgos?.includes('Idioma universal de los Backrooms'))return
  const actuar=async(op,args)=>{
   const rev=DB.db.prepare('select max(rev) rev from character_events where player=?').get(seat).rev
   await (op==='give'?dm:jugador)({kind:'sheet',op,player:seat,rev,...args})
  }
  const buscar=()=>ficha().inv.find(r=>r.item===item)
  if(!buscar())await actuar('give',{item,cant:1})
  if(usar)await actuar('use',{uid:buscar().uid})
 }
 // Corta las conexiones abiertas, como una red que falla. El servidor sigue en pie.
 const cortar=()=>{for(const s of abiertas)s.destroy()}
 return {retrato,cortar,base:DB.db,notificar:(place=1)=>live.notify({place}),app,sql,origin,seat,ficha,objeto,jugador,director:dm,close(){live.close();server.close();server.closeAllConnections();DB.close();rmSync(tmp,{recursive:true,force:true})}}
}
