import {chromium} from 'playwright-core'
import {TILES,PROPS} from '../src/tiles.js'

export async function navegador(origin,cookie){
 const opciones=process.env.ARIADNA_CHROMIUM?{executablePath:process.env.ARIADNA_CHROMIUM}:
  process.platform==='win32'?{channel:'msedge'}:process.platform==='darwin'?{channel:'chrome'}:{executablePath:'/usr/bin/chromium'}
 const browser=await chromium.launch({...opciones,headless:true,chromiumSandbox:!process.env.ARIADNA_CHROMIUM})
 const ctx=await browser.newContext({viewport:{width:1280,height:720},acceptDownloads:false,serviceWorkers:'block'})
 await ctx.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort())
 const page=await ctx.newPage()
 page.on('popup',p=>p.close())
 // Se reutilizan las rutinas de dibujo de la mesa para construir un atlas nativo.
 if(cookie){
  const i=cookie.indexOf('=')
  await ctx.addCookies([{name:cookie.slice(0,i),value:cookie.slice(i+1),url:origin.replace(/^http:/,'https:'),secure:true,httpOnly:true,sameSite:'Lax'}])
  await page.goto(origin)
 }else await page.goto(origin+'/dev/login?as=kael')
 await page.route(/\/dev(\/|$|\?)/,route=>route.abort())
 const atlas=await page.evaluate(({t,p})=>{
  const keys=[...t.flatMap(k=>[0,1,2,3].map(v=>'t'+k+v)),...p.map(k=>'p'+k),'caja','archivo','maquina','gacha0','gacha1','gacha2','gacha3','gacha4']
  const [c,g]=canvas(16*48,Math.ceil(keys.length/16)*48)
  keys.forEach((s,i)=>{
   const k=s[1]
   const x=i%16*48,y=Math.floor(i/16)*48
   if(s.startsWith('gacha'))return world.machine(g,{gacha:Number(s[5])},x,y,48,1)
   const key={caja:'caja-carton',archivo:'archivero',maquina:'maquina-expendedora'}[s]
   if(key)return world.container(g,{container:{key}},x,y,48,1)
   const img=s[0]==='p'?propImg(k):WALL[k]?wallImg(k,Number(s[2]),1,0,true):pieceArt['t'+k]||paintTile(k,Number(s[2]))
   g.drawImage(img,i%16*48,Math.floor(i/16)*48,48,48)
  })
  return {keys,png:c.toDataURL().split(',')[1]}
 },{t:Object.keys(TILES),p:Object.keys(PROPS)})
 async function entrada({tipo,x,y,key,delta}){
  if(tipo==='mover')await page.mouse.move(x,y)
  if(tipo==='bajar'||tipo==='subir'){
   await page.mouse.move(x,y)
   if(tipo==='bajar')await page.mouse.down()
   else await page.mouse.up()
  }
  if(tipo==='rueda')await page.mouse.wheel(0,delta)
  if(tipo==='tecla')await page.keyboard.down(key)
  if(tipo==='soltar')await page.keyboard.up(key)
  if(tipo==='texto')await page.keyboard.insertText(key)
 }
 // Cuatro direcciones por tres pasos, con las piezas y los colores del personaje.
 async function vestir(look){
  await page.waitForFunction(()=>chibiKit,null,{timeout:8000})
  return page.evaluate(async look=>{
   const kit=chibiKit,capas=[]
   for(const id of Object.values(look.parts||{})){
    const pieza=look.pieces?.[id]||kit.pieceMap[id]
    for(const l of pieza?.layers||[])if(l.url)capas.push([kit.order[l.layer]??99,l.url])
   }
   if(!capas.length)return null
   capas.sort((a,b)=>a[0]-b[0])
   const [w,h]=kit.frame,[c,g]=canvas(w*3,h*4)
   for(const [,url] of capas){
    for(let i=0;i<100&&!loadImg(url);i++)await new Promise(r=>setTimeout(r,40))
    const img=recolored(url,look.colors)
    if(!img)return null
    ;['abajo','izquierda','derecha','arriba'].forEach((dir,fila)=>{
     const f=chibiFrame('quieto',dir,0,0)
     for(let col=0;col<3;col++){
      g.save()
      g.translate(col*w+(f.flip?w:0),fila*h)
      if(f.flip)g.scale(-1,1)
      g.drawImage(img,col*w,f.row*h,w,h,0,0,w,h)
      g.restore()
     }
    })
   }
   return c.toDataURL().split(',')[1]
  },look)
 }
 return {browser,page,atlas,entrada,vestir}
}
