// Sonido de Ariadna: efectos y música chiptune generados en el navegador (Web Audio, sin archivos)
// y pistas que suben los DM (ambiente por nivel, pelea, jefe, gachas y victoria).
// El navegador no deja sonar nada hasta el primer clic o toque: el sonido arranca entonces.
const SND={ctx:null,master:null,music:null,sfx:null,noiseBuf:null,want:null,playing:null,gen:null,el:null,cfg:{pistas:{},niveles:{}},lastFightStatus:{},lastLevel:null,victoryUntil:0}
// Categorías que un DM puede silenciar para sí mismo. Las pistas que oye la mesa también las eligen los DM.
const SND_MUSICA=[['ambiente','Ambiente de los niveles'],['pelea','Música de pelea, jefe y victoria'],['gachas','Música de las gachas']]
const SND_GRUPOS=[['dados','Dados'],['combate','Golpes y hechizos'],['gachas','Premios de gachas'],['cofres','Cofres'],['pasos','Pasos en el mapa'],['aviso','Aviso cuando otro tira dados'],['nivel','Subida de nivel'],['interfaz','Clics']]
const SFX_GRUPO={dado:'dados',dadoCae:'dados',critico:'dados',pifia:'dados',giro:'gachas',premio:'gachas',paso:'pasos',puerta:'pasos',puertaCerrada:'pasos',cofre:'cofres',monedas:'cofres',objeto:'cofres',nada:'cofres',mimic:'cofres',explosion:'cofres',roto:'cofres',aviso:'aviso',nivel:'nivel',click:'interfaz'}
const SND_DEFAULT={on:true,master:.8,music:.45,sfx:.8,sinMusica:[],sinEfectos:[]}
let sndSet=(()=>{try{const v={...SND_DEFAULT,...JSON.parse(localStorage.getItem('ariadna-sonido')||'{}')};for(const k of ['sinMusica','sinEfectos'])if(!Array.isArray(v[k]))v[k]=[];return v}catch{return{...SND_DEFAULT}}})()
// El sonido de las barras se controla aparte, también para jugadores.
const musicaOn=k=>!director||!sndSet.sinMusica.includes(k)
const efectoOn=k=>!director||!sndSet.sinEfectos.includes(k)
function sndToggle(list,k,on){const a=sndSet[list]=sndSet[list].filter(x=>x!==k);if(!on)a.push(k);saveSnd();if(list==='sinMusica'){SND.playing=null;updateSound({})}}
function saveSnd(){try{localStorage.setItem('ariadna-sonido',JSON.stringify(sndSet))}catch{}applyVolumes()}

function audioReady(){
 if(SND.ctx)return SND.ctx.state==='running'
 const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return false
 const c=SND.ctx=new AC()
 SND.master=c.createGain();SND.master.connect(c.destination)
 SND.music=c.createGain();SND.music.connect(SND.master)
 SND.sfx=c.createGain();SND.sfx.connect(SND.master)
 const n=c.sampleRate*1.5,b=SND.noiseBuf=c.createBuffer(1,n,c.sampleRate),d=b.getChannelData(0)
 for(let i=0;i<n;i++)d[i]=Math.random()*2-1
 applyVolumes();return c.state==='running'
}
function applyVolumes(){
 if(SND.master){const t=SND.ctx.currentTime;SND.master.gain.setTargetAtTime(sndSet.on?sndSet.master:0,t,.05);SND.music.gain.setTargetAtTime(sndSet.music,t,.05);SND.sfx.gain.setTargetAtTime(sndSet.sfx,t,.05)}
 if(SND.el)SND.el.volume=trackVolume(SND.el.dataset.vol)
}
const trackVolume=v=>sndSet.on?Math.min(1,sndSet.master*sndSet.music*1.6*(+v||.8)):0
// Primer gesto del usuario: se crea el audio y empieza la música que toque.
for(const ev of ['pointerdown','keydown'])addEventListener(ev,()=>{
 const start=()=>{if(SND.want&&SND.playing!==SND.want.key)playMusic(SND.want)}
 if(audioReady())start()
 else SND.ctx?.resume?.().then(start).catch(()=>{})
},{capture:true})

// ---------- piezas básicas ----------
function tone(freq,dur,{type='square',vol=.18,to=0,attack=.005,when=0,dest=null,vib=0}={}){
 if(!audioReady())return
 const c=SND.ctx,t=c.currentTime+when,o=c.createOscillator(),g=c.createGain()
 o.type=type;o.frequency.setValueAtTime(freq,t);if(to)o.frequency.exponentialRampToValueAtTime(Math.max(20,to),t+dur)
 if(vib){const l=c.createOscillator(),lg=c.createGain();l.frequency.value=6;lg.gain.value=vib;l.connect(lg).connect(o.frequency);l.start(t);l.stop(t+dur)}
 g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+attack);g.gain.exponentialRampToValueAtTime(.0008,t+dur)
 o.connect(g).connect(dest||SND.sfx);o.start(t);o.stop(t+dur+.02)
}
function noise(dur,{vol=.2,freq=2000,q=1,kind='bandpass',to=0,when=0,dest=null}={}){
 if(!audioReady())return
 const c=SND.ctx,t=c.currentTime+when,s=c.createBufferSource(),f=c.createBiquadFilter(),g=c.createGain()
 s.buffer=SND.noiseBuf;s.loop=true;f.type=kind;f.frequency.setValueAtTime(freq,t);f.Q.value=q;if(to)f.frequency.exponentialRampToValueAtTime(to,t+dur)
 g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.0008,t+dur)
 s.connect(f).connect(g).connect(dest||SND.sfx);s.start(t,Math.random());s.stop(t+dur+.02)
}
const N=s=>440*Math.pow(2,(s-69)/12) // nota MIDI → Hz
function arp(notes,step,opts={}){notes.forEach((n,i)=>n&&tone(N(n),opts.len||step*1.6,{...opts,when:(opts.when||0)+i*step}))}

// ---------- efectos ----------
const RAREZA_NIVEL={'Común':0,'Raro':1,'Excepcional':1,'Extraordinario':2,'Superior':2,'Heroico':2,'Reliquia':3,'Maestro':3,'Obra Maestra':3,'Legendario':3,'Único':3,'Mítico':4,'Trascendente':4,'Ascendente':4,'Bendito':4,'Pactado':4,'Divino':4,'Global':4,'Dimensional':4,'Cósmico':4,'Primordial':4,'Error404':5}
// grupo: para usar un efecto en otro contexto (p. ej. la magia de un cofre cuenta como cofre).
// Contacto, resonancia y roce de la suela. Una pequeña variación evita repetir la misma muestra.
function pisada(k){
 const pitch=.94+Math.random()*.12
 const roce=(freq,dur,vol,when=0)=>noise(dur,{vol,freq:freq*pitch,kind:'lowpass',when})
 const golpe=(freq,dur,vol)=>tone(freq*pitch,dur,{type:'triangle',to:freq*.68,vol})
 switch(k){
  case 'a':case 'u':case 'j':roce(460,.11,.16);roce(920,.06,.045,.025);break
  case 'm':roce(520,.12,.14);noise(.09,{freq:1450,to:680,vol:.055,when:.025});break
  case 'b':case 'v':case 'o':case 'z':roce(4100,.032,.12);golpe(670,.062,.065);roce(1800,.05,.045,.045);break
  case 's':case 'd':golpe(196,.105,.13);roce(1380,.065,.12);break
  case 'r':roce(3800,.05,.1);tone(1220*pitch,.145,{type:'sine',vol:.05});golpe(398,.07,.08);break
  case 'n':roce(1850,.12,.07);roce(3300,.09,.05,.04);break
  case 't':roce(880,.09,.16);noise(.075,{freq:2350,vol:.08,when:.02});break
  case 'h':noise(.17,{freq:700,to:3700,vol:.16});roce(3200,.13,.07,.055);break
  case 'i':roce(2400,.065,.1);noise(.1,{freq:900,to:2200,vol:.075,when:.025});break
  case 'c':case 'f':case 'e':roce(2200,.055,.115);golpe(145,.072,.085);break
  default:roce(350,.05,.12)
 }
}
function sfx(name,arg,grupo){
 if(!sndSet.on||!efectoOn(grupo||SFX_GRUPO[name]||'combate')||!audioReady())return
 switch(name){
  case 'pisoton':{
   const grave=arg>=1?1:.78
   tone(146,.36,{type:'sine',to:39,vol:.52*grave})
   tone(86,.25,{type:'triangle',to:44,vol:.23*grave,when:.025})
   noise(.27,{vol:.48*grave,freq:530,to:85,kind:'lowpass'})
   noise(.065,{vol:.15*grave,freq:1100,to:300,when:.015})
   break
  }
  case 'barra':{
   if(sndSet.sinEfectos.includes('barras'))break
   const base={pv:330,pma:494,pe:392}[arg.key]
   tone(base,.15,{type:'triangle',vol:.055,to:base*(arg.up?1.5:.67),when:arg.delay})
   break
  }
  case 'click':tone(1320,.05,{vol:.08});break
  case 'dado':for(let i=0;i<9;i++)noise(.035,{vol:.25,freq:1800+Math.random()*2500,q:4,when:i*.07+Math.random()*.03});break
  case 'dadoCae':noise(.12,{vol:.35,freq:500,kind:'lowpass'});tone(180,.15,{type:'triangle',vol:.25,to:90});break
  case 'critico':arp([76,83,88],.06,{vol:.12});break
  case 'pifia':tone(196,.35,{type:'sawtooth',vol:.12,to:98});break
  case 'giro':{const n=arg||14;for(let i=0;i<n;i++){const t=.04+i*i*.0035;tone(N(72+(i%4)*3),.05,{vol:.07,when:i*.06+t})}break}
  case 'premio':{
   const lv=RAREZA_NIVEL[arg]??0
   if(lv===5){for(let i=0;i<14;i++)tone(80+Math.random()*1600,.05,{type:i%2?'square':'sawtooth',vol:.09,when:i*.045});arp([60,63,66,69,72,75,78,81],.07,{vol:.1,when:.65,type:'square'});noise(.6,{vol:.12,freq:6000,kind:'highpass',when:.6});break}
   if(lv===0){arp([72,76],.09,{vol:.13});break}
   if(lv===1){arp([72,76,79],.08,{vol:.13});break}
   if(lv===2){arp([67,72,76,79,84],.08,{vol:.13});arp([84,88],.12,{type:'triangle',vol:.1,when:.45});break}
   if(lv===3){arp([60,64,67,72,76,79,84],.07,{vol:.13});arp([72,76,79,84],.0,{type:'triangle',vol:.12,when:.55,len:.9});noise(.8,{vol:.06,freq:7000,kind:'highpass',when:.5});break}
   arp([60,67,72,76,79,84,88,91],.065,{vol:.14});arp([72,76,79,84],0,{type:'triangle',vol:.13,when:.6,len:1.4});arp([96,91,96,100],.09,{type:'sine',vol:.1,when:.7});noise(1.2,{vol:.07,freq:8000,kind:'highpass',when:.55});break
  }
  case 'golpe':noise(.14,{vol:.35,freq:900,kind:'lowpass'});tone(160,.14,{type:'square',vol:.12,to:60});break
  case 'golpeCritico':noise(.2,{vol:.45,freq:1500,kind:'lowpass'});tone(220,.2,{type:'square',vol:.16,to:55});tone(1568,.18,{type:'triangle',vol:.12,when:.02});break
  case 'falla':noise(.22,{vol:.18,freq:600,to:3500,kind:'bandpass',q:2});break
  case 'esquiva':noise(.18,{vol:.2,freq:3000,to:900,kind:'bandpass',q:3});tone(880,.08,{type:'triangle',vol:.06,to:1320});break
  case 'cura':arp([72,76,79,84],.07,{type:'triangle',vol:.14});break
  case 'magia':tone(330,.45,{type:'sine',vol:.15,to:990,vib:25});noise(.4,{vol:.05,freq:5000,kind:'highpass'});break
  case 'invoca':tone(70,.6,{type:'sawtooth',vol:.12,to:140});arp([60,67,72],.12,{type:'triangle',vol:.1,when:.3});break
  case 'cae':tone(440,.6,{type:'square',vol:.12,to:70});noise(.25,{vol:.2,freq:300,kind:'lowpass',when:.45});break
  case 'huye':for(let i=0;i<5;i++)noise(.05,{vol:.18,freq:400,kind:'lowpass',when:i*.09});break
  case 'rescate':arp([79,84,88,91],.06,{type:'triangle',vol:.13});break
  case 'paso':pisada(arg);break
  case 'puerta':tone(150,.5,{type:'sawtooth',vol:.035,to:95,vib:14});noise(.35,{vol:.07,freq:500,kind:'lowpass'});noise(.06,{vol:.14,freq:900,kind:'lowpass'});break
  case 'puertaCerrada':for(let i=0;i<3;i++)noise(.05,{vol:.22,freq:600,kind:'lowpass',when:.22+i*.15});tone(80,.16,{type:'triangle',vol:.12,to:55,when:.68});break
  case 'cofre':tone(110,.35,{type:'sawtooth',vol:.08,to:80});noise(.3,{vol:.08,freq:400,kind:'lowpass'});break
  case 'monedas':arp([88,93],.07,{vol:.1,type:'square'});arp([93,98],.07,{vol:.08,type:'square',when:.18});break
  case 'objeto':arp([76,81,84,88],.06,{type:'triangle',vol:.12});break
  case 'nada':tone(220,.25,{type:'triangle',vol:.1,to:180});break
  case 'mimic':tone(65,.7,{type:'sawtooth',vol:.18,to:45,vib:8});for(let i=0;i<3;i++)noise(.08,{vol:.3,freq:700,kind:'lowpass',when:.35+i*.13});break
  case 'explosion':noise(1.2,{vol:.6,freq:1200,to:60,kind:'lowpass'});tone(55,.9,{type:'sine',vol:.3,to:30});break
  case 'roto':for(let i=0;i<4;i++)tone(120,.08,{type:'sawtooth',vol:.08,when:i*.1});break
  case 'nivel':arp([60,64,67,72,67,72,76,79,84],.06,{vol:.12});break
  case 'aviso':arp([84,79],.09,{type:'triangle',vol:.09});break
  case 'victoria':arp([67,67,67,72,0,76,0,79],.12,{vol:.14});arp([55,0,0,60,0,64,0,67],.12,{type:'triangle',vol:.14});break
  case 'derrota':arp([67,63,60,55],.22,{type:'triangle',vol:.13,len:.5});break
 }
}

// ---------- música generada (chiptune) ----------
// Funiculì, Funiculà (Luigi Denza, 1880). Arreglo en Fa, 6/8.
// Cada compás tiene seis corcheas. Cero prolonga la nota anterior.
const pizzaScore=[
 ['C',76,0,74,76,0,74],['F',77,76,74,77,0,76],
 ['C',76,0,74,76,0,74],['F',77,76,74,77,0,76],
 ['F',69,69,69,69,0,0],['F',69,69,69,69,0,0],
 ['D',69,69,69,69,0,0],['D',69,69,69,69,0,77],
 ['C',79,0,77,74,77,72],['C',69,69,70,72,70,69],
 ['F',67,0,0,65,0,0],['C',60,64,67,70,72,76],
 ['F',72,77,77,76,76,72],['D',72,74,74,69,0,69],
 ['B',69,67,65,65,0,0],['F',69,67,65,65,0,0],
 ['F',72,77,77,76,76,72],['D',72,74,74,69,0,69],
 ['B',69,67,65,65,0,0],['C',67,70,72,76,79,82]
]
const pizzaChords={F:[41,57,60],C:[36,52,58],D:[38,53,57],B:[34,50,53]}
function pizzaBeat(i,step,when,dest){
 const bar=pizzaScore[Math.floor(i/6)%pizzaScore.length],s=i%6,note=bar[s+1]
 const [root,third,fifth]=pizzaChords[bar[0]]
 const play=(n,d,type,vol)=>tone(N(n),d*step,{type,vol,when,dest})
 if(note){
  let length=1
  while(bar[s+1+length]===0)length++
  play(note,length*1.18,'square',.115)
  play(note-12,length*1.5,'triangle',.17)
 }
 if(s%3===0){
  play(root+(s?7:0),3,'triangle',.38)
  tone(125,.16,{type:'sine',to:42,vol:.3,when,dest})
 }else{
  play(third,.78,'sawtooth',.065);play(fifth,.78,'square',.052)
 }
 if(s===3||s===5)noise(.075,{freq:s===3?1500:6500,vol:s===3?.135:.065,when,dest})
}
const THEMES={
 pizza:{bpm:138},
 pelea:{bpm:150,lead:'square',bass:'triangle',prog:[[57,60,64],[53,57,60],[48,52,55],[55,59,62]],drums:true,vol:.2},
 jefe:{bpm:168,lead:'sawtooth',bass:'square',prog:[[50,53,57],[51,55,58],[50,53,57],[56,59,62]],drums:true,vol:.17},
 gachas:{bpm:104,lead:'triangle',bass:'sine',prog:[[60,64,67],[57,60,64],[53,57,60],[55,59,62]],drums:false,vol:.22,box:true}
}
function musicLoop(theme){
 const T=THEMES[theme],c=SND.ctx,step=60/T.bpm/(theme==='pizza'?3:4),bus=c.createGain();bus.gain.value=0;bus.connect(SND.music);bus.gain.setTargetAtTime(1,c.currentTime,.4)
 let next=c.currentTime+.1,i=0
 const timer=setInterval(()=>{
  if(next<c.currentTime-.3)next=c.currentTime
  while(next<c.currentTime+.3){
   if(theme==='pizza'){pizzaBeat(i++,step,next-c.currentTime,bus);next+=step;continue}
   const bar=Math.floor(i/16)%T.prog.length,s=i%16,ch=T.prog[bar],w=next-c.currentTime
   if(s%4===0)tone(N(ch[0]-12),step*3.5,{type:T.bass,vol:T.vol*1.4,when:w,dest:bus})
   const pat=T.box?[0,2,1,2,0,2,1,2,0,2,1,2,0,1,2,1]:[0,1,2,1,2,0,2,1,0,1,2,1,2,1,0,2]
   if(T.box||s%2===0||theme==='jefe')tone(N(ch[pat[s]]+12+(T.box?12:0)),step*(T.box?2.5:1.4),{type:T.lead,vol:T.vol*(T.box?.9:.7),when:w,dest:bus})
   if(T.drums){if(s%8===0)tone(110,.12,{type:'sine',vol:.35,to:40,when:w,dest:bus});if(s%8===4)noise(.1,{vol:.18,freq:1800,when:w,dest:bus});if(s%2===1)noise(.03,{vol:.06,freq:8000,kind:'highpass',when:w,dest:bus})}
   next+=step;i++
  }
 },60)
 return()=>{clearInterval(timer);bus.gain.setTargetAtTime(0,c.currentTime,.25);setTimeout(()=>bus.disconnect(),1200)}
}
// Ambiente de los niveles: zumbido de fluorescentes, aire y acordes lejanos (cambia con cada nivel).
function ambientLoop(seed,code){
 const profile=({0:[60,450,.09],4:[50,660,.055],6:[82,1200,.035],8:[39,290,.02],12:[73,820,.025],62:[46,510,.018]})[code]||[60,500+(seed%5)*180,.08]
 const c=SND.ctx,bus=c.createGain();bus.gain.value=0;bus.connect(SND.music);bus.gain.setTargetAtTime(1,c.currentTime,1.2)
 const hum=c.createOscillator(),hum2=c.createOscillator(),hf=c.createBiquadFilter(),hg=c.createGain()
 hum.type='sawtooth';hum.frequency.value=profile[0];hum2.type='sine';hum2.frequency.value=profile[0]*2+.4;hf.type='lowpass';hf.frequency.value=320;hg.gain.value=profile[2]
 hum.connect(hf);hum2.connect(hf);hf.connect(hg).connect(bus);hum.start();hum2.start()
 const air=c.createBufferSource(),af=c.createBiquadFilter(),ag=c.createGain();air.buffer=SND.noiseBuf;air.loop=true;af.type='bandpass';af.frequency.value=profile[1];af.Q.value=.6;ag.gain.value=.04
 air.connect(af).connect(ag).connect(bus);air.start()
 const scale=[0,3,5,7,10],root=45+(seed%7)
 const timer=setInterval(()=>{
  if(["8","12","62"].includes(String(code))){
   noise(2.7,{freq:profile[1],vol:.045,kind:"lowpass",dest:bus})
   if(Math.random()<.5)tone(480+Math.random()*230,.22,{type:"sine",vol:.028,to:370,dest:bus})
  }else if(Math.random()<.35)for(let k=0;k<1+Math.floor(Math.random()*3);k++)noise(.025,{vol:.05,freq:4000,when:k*.06,dest:bus}) // parpadeo de una lámpara
  if(Math.random()<.5){const a=root+scale[Math.floor(Math.random()*5)];[a,a+7,a+12].forEach((n,j)=>tone(N(n),4.5,{type:'triangle',vol:.025,attack:1.5,when:j*.3,dest:bus}))}
 },3500)
 return()=>{clearInterval(timer);bus.gain.setTargetAtTime(0,c.currentTime,.6);setTimeout(()=>{hum.stop();hum2.stop();air.stop();bus.disconnect()},2500)}
}

// ---------- qué suena ----------
// want = {key, url?, vol?, theme?, seed?}: una pista subida o música generada.
function playMusic(want){
 SND.want=want
 if(!want||!sndSet.on){stopMusic();return}
 if(SND.playing===want.key)return
 if(!audioReady())return // espera el primer clic
 stopMusic();SND.playing=want.key
 if(want.url){
  const el=SND.el=new Audio(want.url);el.loop=want.loop!==false;el.dataset.vol=want.vol||.8;el.volume=0
  el.play().catch(()=>{})
  let v=0;const target=()=>trackVolume(el.dataset.vol),fade=setInterval(()=>{v=Math.min(target(),v+.05);el.volume=v;if(v>=target())clearInterval(fade)},60)
 }else if(want.theme==='ambiente')SND.gen=ambientLoop(want.seed||0,want.code)
 else if(THEMES[want.theme])SND.gen=musicLoop(want.theme)
}
function stopMusic(){
 SND.playing=null
 if(SND.gen){SND.gen();SND.gen=null}
 if(SND.el){const el=SND.el;SND.el=null;let v=el.volume;const f=setInterval(()=>{v=Math.max(0,v-.06);el.volume=v;if(!v){clearInterval(f);el.pause()}},50)}
}

// Se llama después de cada actualización del estado (app.js).
function updateSound(s){
 SND.cfg=s.sound||SND.cfg
 const P=SND.cfg.pistas||{}
 // Eventos: fin de pelea (victoria o derrota) y subida de nivel.
 for(const f of fights){
  const was=SND.lastFightStatus[f.id];SND.lastFightStatus[f.id]=f.status
  const mineF=director||f.fighters?.some(x=>x.seat===seat)
  if(mineF&&was==='combat'&&f.status!=='combat'){
   const won=f.fighters.filter(x=>x.side==='B').every(x=>x.dead)&&f.fighters.some(x=>x.side==='A'&&!x.dead)
   if(won){SND.victoryUntil=Date.now()+7000;if(P.victoria&&musicaOn('pelea'))playMusic({key:'victoria:'+P.victoria.url,url:P.victoria.url,vol:P.victoria.vol,loop:false});else{playMusic(null);sfx('victoria')}}
   else sfx('derrota')
  }
 }
 const lvl=!director?sheets[seat]?.nivel:null
 if(lvl!=null&&SND.lastLevel!=null&&+lvl>+SND.lastLevel)sfx('nivel')
 SND.lastLevel=lvl
 if(Date.now()<SND.victoryUntil)return
 // Música según dónde está el usuario.
 const fight=fights.find(f=>f.status==='combat'&&(director?page==='fight'||world.active&&f.place===worldMap?.place:f.fighters?.some(x=>x.seat===seat)))
 let want
 if(fight){
  const bosses=fight.fighters.filter(x=>x.side==='B'&&!x.dead&&!x.fled&&x.jefe)
  const pizza=bosses.some(x=>x.jefe.pizza)
  const theme=pizza?'pizza':bosses.length?'jefe':'pelea'
  // Se respeta una pista de jefe puesta expresamente por el DM.
  const t=bosses.length?(P.jefe||(!pizza&&P.pelea)):P.pelea
  want=t?{key:'pista:'+t.url,url:t.url,vol:t.vol}:{key:'gen:'+theme,theme}
 }else if(page==='gacha'){
  want=P.gachas?{key:'pista:'+P.gachas.url,url:P.gachas.url,vol:P.gachas.vol}:{key:'gen:gachas',theme:'gachas'}
 }else{
  const place=director?(worldMap?.place||null):(sheets[seat]?.place||null)
  const code=(director?placeOf(place):myPlace)?.code
  const t=(place&&SND.cfg.niveles?.[place])||P.ambiente
  want=t?{key:'pista:'+t.url,url:t.url,vol:t.vol}:{key:'gen:ambiente:'+(place||0)+'/'+code,theme:'ambiente',seed:place||0,code}
 }
 // Lo que el jugador silenció no suena (la elección de pistas sigue siendo de los DM).
 const tipo=fight?'pelea':page==='gacha'?'gachas':'ambiente'
 playMusic(musicaOn(tipo)?want:null)
}

// ---------- botón y panel de volumen ----------
function soundButton(){
 if($('sndBtn'))return
 const nav=document.querySelector('header nav');if(!nav)return
 const b=document.createElement('button');b.id='sndBtn';b.type='button';b.title='Sonido';b.setAttribute('aria-label','Sonido')
 const p=document.createElement('section');p.id='sndPanel';p.hidden=true
 b.onclick=()=>{audioReady();SND.ctx?.resume?.();p.hidden=!p.hidden;renderSndPanel();if(SND.want)playMusic(SND.want)}
 nav.querySelector('form')?.before(b);document.body.append(p);paintSndBtn()
}
function paintSndBtn(){const b=$('sndBtn');if(b)b.textContent=sndSet.on?'🔊':'🔇'}
function renderSndPanel(){
 const p=$('sndPanel');if(!p)return
 const chk=(list,k,l)=>`<label class="inline"><input type="checkbox" ${sndSet[list].includes(k)?'':'checked'} onchange="sndToggle('${list}','${k}',this.checked)"> ${l}</label>`
 const sl=(k,l)=>`<label>${l}<input type="range" min="0" max="1" step="0.05" value="${sndSet[k]}" oninput="sndSet['${k}']=+this.value;saveSnd()"></label>`
 p.innerHTML=`<div class="row"><h2>Sonido</h2><button onclick="$('sndPanel').hidden=true">Cerrar</button></div>
 <label class="inline"><input type="checkbox" ${sndSet.on?'checked':''} onchange="sndSet.on=this.checked;saveSnd();paintSndBtn();if(sndSet.on){SND.playing=null;playMusic(SND.want)}else stopMusic()"> Sonido activado</label>
 ${sl('master','Volumen general')}${sl('music','Música y ambiente')}${sl('sfx','Efectos')}
 ${chk('sinEfectos','barras','Cambios de vida, maná y energía')}
 ${director?`<details class="sndDetalle"><summary>Elegir qué suena</summary>
 <h3>Música</h3>${SND_MUSICA.map(([k,l])=>chk('sinMusica',k,l)).join('')}
 <h3>Efectos</h3>${SND_GRUPOS.map(([k,l])=>chk('sinEfectos',k,l)).join('')}
 </details>
 <div class="row"><button onclick="sfx('dado')">Probar dado</button><button onclick="sfx('premio','Mítico')">Probar premio</button><button onclick="sfx('golpeCritico')">Probar golpe</button></div>`:''}
 <p class="muted small">Esto solo cambia el volumen en este equipo; la música la pone tu DM. Se guarda en este navegador. Si no oyes nada, haz clic en cualquier parte de la página: el navegador pide un clic antes de sonar.</p>`
}

// ---------- panel del DM: pistas de audio (Catálogo → Sonido) ----------
let sndDraft=null
function soundAdmin(){
 const cfg=SND.cfg.config||{pistas:{},niveles:{},nombres:{},volumen:{}}
 sndDraft=structuredClone(cfg)
 return sndAdminHtml()
}
function sndAdminHtml(){
 const d=sndDraft,slots=window.soundSlots||[['pelea','Pelea'],['jefe','Pelea contra un jefe'],['gachas','Gachas'],['victoria','Victoria'],['ambiente','Ambiente por defecto']]
 const row=(label,get,set)=>{const f=get();return `<div class="gear sndRow"><div><b>${esc(label)}</b><div class="muted small">${f?esc(d.nombres[f]||f):'Música generada por el juego'}</div></div><div class="row">${f?`<button onclick="sndPreview('${f}')">▶</button><label class="small">Volumen<input type="range" min="0.05" max="1" step="0.05" value="${d.volumen[f]??.8}" oninput="sndDraft.volumen['${f}']=+this.value"></label><button onclick="${set}('');sndRerender()">Quitar</button>`:''}<button onclick="this.nextElementSibling.click()">${f?'Cambiar':'Subir pista'}</button><input type="file" hidden accept="audio/*" onchange="sndUpload(this.files[0],v=>${set}(v))"></div></div>`}
 const lv=(places||[]).map(p=>row('Nivel '+(p.code??'')+' · '+p.name,()=>d.niveles[p.id]||'','(v=>{if(v)sndDraft.niveles['+p.id+']=v;else delete sndDraft.niveles['+p.id+']})')).join('')
 return `<p class="muted">Sin pistas subidas, Ariadna genera su propia música chiptune y el ambiente de cada nivel (zumbido de fluorescentes, aire y acordes lejanos). Aquí puedes reemplazarla con tus propias pistas (MP3, OGG, WAV, M4A; hasta 20 MB). Las pistas se guardan en el servidor, fuera del repositorio, y solo las escuchan los usuarios con sesión.</p><div id="sndAdmin">
 <article><h2>Momentos del juego</h2>${slots.map(([k,l])=>row(l,()=>d.pistas[k]||'','(v=>sndDraft.pistas[\''+k+'\']=v)')).join('')}</article>
 <article><h2>Ambiente por nivel</h2><p class="muted small">Si un nivel no tiene pista, usa la de «Ambiente por defecto» o el ambiente generado.</p>${lv||'<p class="muted">No hay niveles.</p>'}</article>
 <div class="row"><span id="sndState" class="warn"></span><span style="flex:1"></span><button class="primary" onclick="sndSave()">Guardar sonido</button></div></div>`
}
function sndRerender(){const el=$('sndAdmin');if(el)el.outerHTML=sndAdminHtml().replace(/^[\s\S]*?(<div id="sndAdmin">)/,'$1')}
async function sndUpload(file,set){
 if(!file)return
 $('sndState').textContent='Subiendo '+file.name+'…'
 try{
  const r=await fetch('/api/audio',{method:'POST',headers:{'Content-Type':file.type||'application/octet-stream','X-Mesa':'1'},body:file}),d=await r.json()
  if(!r.ok)throw Error(d.error)
  set(d.audio);sndDraft.nombres[d.audio]=file.name.slice(0,80);sndRerender();$('sndState').textContent='Subida. Pulsa «Guardar sonido» para usarla.'
 }catch(e){$('sndState').textContent='No se subió: '+e.message}
}
let sndPrev=null
function sndPreview(f){if(sndPrev){sndPrev.pause();sndPrev=null;return}sndPrev=new Audio('/sonido/'+f);sndPrev.volume=trackVolume(sndDraft.volumen[f]??.8);sndPrev.play().catch(()=>{});setTimeout(()=>{sndPrev?.pause();sndPrev=null},20000)}
async function sndSave(){
 const r=await fetch('/api',{method:'POST',headers:{'Content-Type':'application/json','X-Mesa':'1'},body:JSON.stringify({kind:'content',op:'save',type:'sound',data:sndDraft,updated:SND.cfg.updated??0,activeSeat:seat})}),d=await r.json().catch(()=>({error:'Error de conexión'}))
 if(!r.ok){$('sndState').textContent=d.error;return}
 SND.cfg=d.sound;SND.playing=null;updateSound(d);bookKey='';$('notice').textContent='Sonido guardado.'
}

// Las recetas se comparten con el banco PCM de Godot.
const timbresMundo={
 'pasos-moqueta':d=>{for(const when of [0,.39])noise(.24,{freq:460,to:100,when,dest:d,vol:.45})},
 'fluorescente-corte':d=>{tone(120,.65,{to:42,type:'sawtooth',dest:d});noise(.18,{freq:4400,dest:d})},
 'virutas-trote':d=>{for(let i=0;i<9;i++)noise(.08,{freq:1200+i%3*370,when:.08*i,dest:d})},
 'radio-estatica':d=>{for(let i=0;i<8;i++)noise(.38,{freq:i%2?1900:1050,when:.125*i,dest:d,vol:.19})},
 'puerta-zumbido':d=>{for(const f of [76,79,152])tone(f,1,{type:'sine',vol:.14,attack:.24,dest:d})},
 'telefono-timbre':d=>{for(const when of [0,.35])for(const f of [440,480])tone(f,.29,{type:'sine',vol:.32,attack:.05,when,dest:d})},
 // Una frente contra un poste: el golpe seco y el tubo que se queda sonando.
 'poste-golpe':d=>{
  noise(.07,{freq:1100,kind:'lowpass',vol:.9,dest:d})
  tone(165,.15,{type:'sine',to:78,vol:.5,dest:d})
  for(const [f,dur,vol] of [[410,.96,.3],[1130,.72,.2],[2216,.45,.11],[3662,.22,.05]])tone(f,dur,{type:'sine',vol,when:.008,attack:.002,dest:d})
 }
}
