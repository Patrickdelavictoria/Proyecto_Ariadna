// Hornea el arte y los sonidos que usa Godot, sin navegador: las mismas rutinas de dibujo de public/tiles.js
// y las mismas recetas de public/sound.js, ejecutadas en Node con un lienzo y un Web Audio de verdad.
// Uso (solo al cambiar piezas o sonidos): npm --prefix godot install && node godot/hornear.mjs
// Escribe media/godot/piezas.png, media/godot/piezas.json y media/godot/sonidos/*.ogg (o .wav sin ffmpeg).
import {readFileSync,writeFileSync,mkdirSync,rmSync,readdirSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {join} from 'node:path'
import {execFileSync} from 'node:child_process'
import vm from 'node:vm'
import {createCanvas} from '@napi-rs/canvas'
import {OfflineAudioContext} from 'node-web-audio-api'
import {TILES,PROPS} from '../src/tiles.js'

const raiz=fileURLToPath(new URL('../',import.meta.url))
const salida=join(raiz,'media/godot')
const leer=f=>readFileSync(join(raiz,'public',f),'utf8')
const ctx=vm.createContext({
 document:{createElement:()=>createCanvas(300,150)},
 matchMedia:()=>({matches:false}),addEventListener(){},setInterval:()=>0,clearInterval(){},setTimeout:()=>0,
 localStorage:{getItem:()=>null,setItem(){}},
 OfflineAudioContext,Math,Date,console,
})
ctx.window=ctx
ctx.globalThis=ctx
vm.runInContext(leer('tiles.js'),ctx,{filename:'tiles.js'})
// Contenedores y gachas viven dentro de world.js. Se toman solo sus dos funciones de dibujo.
const mundo=leer('world.js')
const tramo=(desde,hasta)=>mundo.slice(mundo.indexOf(desde),mundo.indexOf(hasta))
vm.runInContext('const world={};'+tramo('function container(','function machine(')+tramo('function machine(','function light(')+';world.container=container;world.machine=machine',ctx)

// ---------- atlas de piezas: 16 columnas de 48 × 48, en el mismo orden que antes mandaba el navegador ----------
const T=48
const claves=[...Object.keys(TILES).flatMap(k=>[0,1,2,3].map(v=>'t'+k+v)),...Object.keys(PROPS).map(k=>'p'+k),'caja','archivo','maquina','gacha0','gacha1','gacha2','gacha3','gacha4']
const lienzo=createCanvas(16*T,Math.ceil(claves.length/16)*T),g=lienzo.getContext('2d')
g.imageSmoothingEnabled=false
ctx.g=g
claves.forEach((s,i)=>{
 const x=i%16*T,y=Math.floor(i/16)*T
 vm.runInContext(`(()=>{
  const s=${JSON.stringify(s)},k=s[1],x=${x},y=${y}
  if(s.startsWith('gacha'))return world.machine(g,{gacha:Number(s[5])},x,y,48,1)
  const key={caja:'caja-carton',archivo:'archivero',maquina:'maquina-expendedora'}[s]
  if(key)return world.container(g,{container:{key}},x,y,48,1)
  const img=s[0]==='p'?propImg(k):WALL[k]?wallImg(k,Number(s[2]),1,0,true):pieceArt['t'+k]||paintTile(k,Number(s[2]))
  g.drawImage(img,x,y,48,48)
 })()`,ctx)
})
rmSync(salida,{recursive:true,force:true})
mkdirSync(join(salida,'sonidos'),{recursive:true})
writeFileSync(join(salida,'piezas.png'),lienzo.toBuffer('image/png'))
// Qué casillas tapan la vista: Godot repite la línea de visión del servidor sobre lo que ya le llegó.
const opacas=o=>Object.entries(o).filter(([,d])=>!d.sight).map(([k])=>k).join('')
writeFileSync(join(salida,'piezas.json'),JSON.stringify({lado:T,columnas:16,claves,opacas:{suelos:opacas(TILES),objetos:opacas(PROPS)}})+'\n')

// ---------- sonidos: las recetas de Web Audio de la web, grabadas una vez ----------
vm.runInContext(leer('sound.js'),ctx,{filename:'sound.js'})
const hz=22050,muestras={}
ctx.audioReady=()=>true
ctx.director=false
async function generar(nombre,duracion,programar){
 const c=new OfflineAudioContext(1,Math.floor(hz*duracion),hz)
 ctx.c=c
 vm.runInContext(`SND.ctx=c;SND.music=SND.sfx=c.destination;SND.noiseBuf=c.createBuffer(1,${hz}*1.5,${hz})
  {const d=SND.noiseBuf.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=2*Math.random()-1}`,ctx)
 ctx.programar=programar
 vm.runInContext('programar()',ctx)
 const onda=(await c.startRendering()).getChannelData(0)
 const pcm=new Int16Array(onda.length)
 for(let i=0;i<pcm.length;i++)pcm[i]=32767*Math.tanh(onda[i]*1.8)*Math.min(1,(pcm.length-i)/240)
 muestras[nombre]=pcm
}
const en=codigo=>()=>vm.runInContext(codigo,ctx)
for(const clave of vm.runInContext('Object.keys(timbresMundo)',ctx))await generar(clave,1,en(`timbresMundo[${JSON.stringify(clave)}](SND.sfx)`))
for(const k of 'ambsrnthic.')await generar(k,.24,en(`pisada(${JSON.stringify(k)})`))
for(const k of ['click','golpe','golpeCritico','esquiva','magia','cura','aviso','puerta','victoria','dado','falla','objeto','invoca','cae','huye','rescate'])
 await generar(k,k==='victoria'?1.6:.85,en(`sfx(${JSON.stringify(k)})`))
await generar('zumbido',2,en("tone(120,1.8,{type:'sine',vol:.08,attack:.5})"))
await generar('risa',1,en("[912,780,960,830].forEach((n,i)=>tone(n,.15,{type:'triangle',to:n*.72,when:i*.15,vol:.09}))"))
await generar('plaza',4,en(`noise(4,{freq:500,vol:.18,kind:'lowpass'})
 for(let i=0;i<16;i++)tone(180+i%4*56,.18,{type:'triangle',vol:.06,when:i*.21,to:138+i%3*50})`))
await generar('lobby',12,en(`ambientLoop(0,0)
 for(const [i,nota] of [45,52,60,50,57,62,48,55,59].entries())tone(N(nota),3.4,{type:'triangle',vol:.045,attack:1,when:Math.floor(i/3)*3+i%3*.45})`))
await generar('batalla',6.4,en(`THEMES.pelea.prog.forEach((acorde,i)=>{
 arp(acorde.concat(acorde.slice().reverse(),acorde.slice(0,2)),.2,{type:'triangle',vol:.115,when:i*1.6})
 for(let j=0;j<4;j++)tone(N(acorde[0]-12),.36,{type:'triangle',vol:.15,when:i*1.6+j*.4})})`))

function wav(pcm){
 const b=Buffer.alloc(44+pcm.length*2)
 b.write('RIFF',0);b.writeUInt32LE(36+pcm.length*2,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16)
 b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(hz,24);b.writeUInt32LE(hz*2,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34)
 b.write('data',36);b.writeUInt32LE(pcm.length*2,40)
 Buffer.from(pcm.buffer).copy(b,44)
 return b
}
let ogg=true
try{execFileSync('ffmpeg',['-version'],{stdio:'ignore'})}catch{ogg=false}
for(const [k,pcm] of Object.entries(muestras)){
 // Las claves de una letra son pisadas; «.» no sirve como nombre de archivo.
 const nombre=join(salida,'sonidos',k==='.'?'punto':k)
 writeFileSync(nombre+'.wav',wav(pcm))
 if(!ogg)continue
 execFileSync('ffmpeg',['-y','-loglevel','error','-i',nombre+'.wav','-c:a','libvorbis','-q:a','4',nombre+'.ogg'])
 rmSync(nombre+'.wav')
}
console.log('Atlas de',claves.length,'piezas y',readdirSync(join(salida,'sonidos')).length,'sonidos en media/godot')
