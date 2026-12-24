import test from 'node:test'
import vm from 'node:vm'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {mesa} from '../godot/mesa.mjs'
import {llegada} from '../godot/llegada.mjs'
import {readMap,saveMap,mapView,explorar,freeCell,VISTA_PELEA} from '../src/maps.js'
import {enAlianza} from '../src/campamento.js'

const abiertas=m=>m.fog.split('1').length-1
const mia=(m,seat)=>m.tokens.find(t=>t.kind==='player'&&t.seat===seat)

test('Visión · limitada al explorar y total dentro de la Alianza, en la web y en Godot',async t=>{
 const a=await mesa()
 t.after(()=>a.close())
 const q=await llegada(a,()=>.7)
 let v=await q.accion(),m=await readMap(a.sql,1),p=mia(m,a.seat)
 assert.ok(!enAlianza(m,p))
 assert.equal(v.total,false)
 const fuera=mapView(m,{dm:false,seat:a.seat})
 assert.ok(fuera.sight>0&&!fuera.total)
 // Se entra al campamento: se descubre entero, sin contar paredes, y no hay círculo de luz.
 m.fog='0'.repeat(m.fog.length)
 Object.assign(p,freeCell(m,{x:150,y:158}))
 explorar(m,p.x,p.y)
 assert.ok(enAlianza(m,p))
 for(let y=127;y<=173;y++)for(let x=127;x<=173;x++)if(enAlianza(m,{x,y}))assert.equal(m.fog[y*m.cols+x],'1')
 assert.equal(m.fog[115*m.cols+115],'0','fuera de la muralla se sigue explorando')
 await saveMap(a.sql,m)
 v=await q.accion()
 assert.equal(v.total,true)
 const dentro=mapView(m,{dm:false,seat:a.seat})
 assert.equal(dentro.total,true)
 assert.equal(dentro.sight,undefined)
 // Lo que el DM oculta sigue oculto.
 const oculto={id:'secreto',kind:'enemy',creature:21,name:'Secreto',x:p.x+1,y:p.y,hidden:true}
 m.tokens.push(oculto)
 assert.ok(!mapView(m,{dm:false,seat:a.seat}).tokens.some(k=>k.id==='secreto'))
})

test('Visión · en pelea se ve todo alrededor y llega el enemigo aunque esté lejos o tras una pared',async t=>{
 const a=await mesa()
 t.after(()=>a.close())
 const login=await fetch(a.origin+'/dev/login?as=patrick&papel=dm',{redirect:'manual'})
 const Cookie=login.headers.get('set-cookie').split(';')[0]
 const dm=async b=>{
  const r=await fetch(a.origin+'/api',{method:'POST',headers:{Cookie,Origin:a.origin,'X-Mesa':'1','Content-Type':'application/json'},body:JSON.stringify(b)})
  assert.ok(r.ok,(await r.clone().json()).error)
 }
 const q=await llegada(a,()=>.7) // deja a Dranx en una zona de exploración
 let m=await readMap(a.sql,1),p=mia(m,a.seat)
 assert.ok(!enAlianza(m,p))
 const secreto={id:'secreto',kind:'enemy',creature:21,name:'Secreto',...freeCell(m,{x:p.x+2,y:p.y}),hidden:true}
 m.tokens.push(secreto)
 m.fog='0'.repeat(m.fog.length)
 explorar(m,p.x,p.y)
 await saveMap(a.sql,m)
 await dm({kind:'fight',op:'create',name:'Prueba',mode:'tactica',place:1,players:[a.seat],enemies:[{creature:1,n:3}]})
 m=await readMap(a.sql,1);p=mia(m,a.seat)
 for(let y=p.y-VISTA_PELEA;y<=p.y+VISTA_PELEA;y++)for(let x=p.x-VISTA_PELEA;x<=p.x+VISTA_PELEA;x++)
  if(x>=0&&y>=0&&x<m.cols&&y<m.rows)assert.equal(m.fog[y*m.cols+x],'1')
 assert.ok(abiertas(m)<=(2*VISTA_PELEA+1)**2+100,'no se descubre el nivel entero')
 const v=await q.accion()
 assert.equal(v.total,true)
 const rivales=m.tokens.filter(k=>k.creature===1)
 assert.equal(rivales.length,3)
 for(const k of rivales)assert.ok(v.actores.some(y=>y.id===k.id))
 assert.ok(!v.actores.some(y=>y.id==='secreto'),'lo que el DM oculta no llega')
})

test('Letreros · los rótulos del mapa solo los ve quien dirige',()=>{
 const box={BIG_PROPS:{},arena:{combat:false,ground(){}},cine:{view:()=>null},world:{scale:()=>48,light(){}},loadImg:()=>null}
 vm.runInNewContext(readFileSync(new URL('../public/stage.js',import.meta.url),'utf8')+'\nthis.M=MapScene',box)
 const c=new Proxy({},{get:(o,k)=>k==='measureText'?()=>({width:20}):o[k]??(()=>{}),set:(o,k,v)=>(o[k]=v,true)})
 for(const dm of [false,true]){
  const s=Object.create(box.M.prototype),textos=[]
  Object.assign(s,{immersive:true,dm,data:{tokens:[{mine:true}],labels:[{x:1,y:1,text:'Comedor'}],cols:5,rows:5,sight:5,vision:true},
   cam:{x:0,y:0},w:160,h:160,fogImg:()=>({}),open:()=>true,text:t=>textos.push(t)})
  s.drawGround(c,48,1,()=>{})
  assert.deepEqual(textos,dm?['Comedor']:[])
 }
})

test('Puertas · se orientan según la pared y cada hoja doble se sujeta de su lado',()=>{
 const box={BIG_PROPS:{},tileImg:k=>k}
 vm.runInNewContext(readFileSync(new URL('../public/stage.js',import.meta.url),'utf8')+'\nthis.M=MapScene',box)
 const filas=['aaaaaaa','awddwaa','aaaaaaa','aaawaaa','aaadaaa','aaadaaa','aaawaaa'],s=Object.create(box.M.prototype)
 Object.assign(s,{data:{cols:7,rows:7,tiles:filas.join(''),props:'.'.repeat(49),fog:'1'.repeat(49)},walkT:{a:{walk:true},d:{walk:true},w:{walk:false,wall:true}},walkP:{}})
 const v=(x,y)=>{const {eje,otra,piso}=s.vano(x,y);return [eje,otra,piso]}
 assert.deepEqual(v(2,1),['h',false,'a'])
 assert.deepEqual(v(3,1),['h',true,'a'])
 assert.deepEqual(v(3,4),['v',false,'a'])
 assert.deepEqual(v(3,5),['v',true,'a'])
})
