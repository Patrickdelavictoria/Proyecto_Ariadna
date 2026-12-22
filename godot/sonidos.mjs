import {fileURLToPath} from 'node:url'

// Contexto separado de la mesa. Se renderizan una sola vez las mismas recetas de Web Audio.
export async function banco(ctx){
 const pagina=await ctx.newPage()
 try{
  await pagina.addScriptTag({path:fileURLToPath(new URL('../public/sound.js',import.meta.url))})
  return await pagina.evaluate(async()=>{
   window.director=false
   audioReady=()=>true
   const hz=22050, muestras={}
   async function generar(nombre,duracion,programar){
    const c=new OfflineAudioContext(1,Math.floor(hz*duracion),hz)
    SND.ctx=c
    SND.music=SND.sfx=c.destination
    SND.noiseBuf=c.createBuffer(1,hz*1.5,hz)
    const d=SND.noiseBuf.getChannelData(0)
    for(let i=0;i<d.length;i++)d[i]=2*Math.random()-1
    programar()
    const onda=(await c.startRendering()).getChannelData(0)
    const pcm=new Int16Array(onda.length)
    for(let i=0;i<pcm.length;i++)pcm[i]=32767*Math.tanh(onda[i]*1.8)*Math.min(1,(pcm.length-i)/240)
    const u=new Uint8Array(pcm.buffer)
    let s=''
    for(let i=0;i<u.length;i+=8192)s+=String.fromCharCode(...u.subarray(i,i+8192))
    muestras[nombre]=btoa(s)
   }
   for(const [clave,fn] of Object.entries(timbresMundo))await generar(clave,1,()=>fn(SND.sfx))
   for(const k of 'ambsrnthic.')await generar(k,.24,()=>pisada(k))
   for(const k of ['click','golpe','esquiva','magia','cura','aviso','puerta','victoria','dado','falla','objeto'])
    await generar(k,k==='victoria'?1.6:.85,()=>sfx(k))
   await generar('zumbido',2,()=>tone(120,1.8,{type:'sine',vol:.08,attack:.5}))
   await generar('risa',1,()=>[912,780,960,830].forEach((n,i)=>tone(n,.15,{type:'triangle',to:n*.72,when:i*.15,vol:.09})))
   await generar('plaza',4,()=>{
    noise(4,{freq:500,vol:.18,kind:'lowpass'})
    for(let i=0;i<16;i++)tone(180+i%4*56,.18,{type:'triangle',vol:.06,when:i*.21,to:138+i%3*50})
   })
   await generar('lobby',12,()=>{
    ambientLoop(0,0)
    for(const [i,nota] of [45,52,60,50,57,62,48,55,59].entries())
     tone(N(nota),3.4,{type:'triangle',vol:.045,attack:1,when:Math.floor(i/3)*3+i%3*.45})
   })
   await generar('batalla',6.4,()=>{
    THEMES.pelea.prog.forEach((acorde,i)=>{
     arp(acorde.concat(acorde.slice().reverse(),acorde.slice(0,2)),.2,{type:'triangle',vol:.115,when:i*1.6})
     for(let j=0;j<4;j++)tone(N(acorde[0]-12),.36,{type:'triangle',vol:.15,when:i*1.6+j*.4})
    })
   })
   return muestras
  })
 }finally{await pagina.close()}
}
