const $=id=>document.getElementById(id),esc=x=>x.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
// Monedas del lore: C, P, O, Pt, E y D; cada una vale 100 de la anterior. El dinero se guarda en cobre.
const COINS=['C','P','O','Pt','E','D'],coinText=n=>{n=Math.trunc(+n||0);if(!n)return '0 C';const neg=n<0;n=Math.abs(n);const out=[];for(let i=0;i<COINS.length&&n;i++){const v=i<COINS.length-1?n%100:n;if(v)out.unshift(v+' '+COINS[i]);n=i<COINS.length-1?Math.floor(n/100):0}return (neg?'−':'')+out.join(' · ')}
const paths={book:'M12 6Q7 3 2 5V20Q7 18 12 21Q17 18 22 20V5Q17 3 12 6V21',user:'M4 21V18Q4 14 12 14T20 18V21ZM16 7A4 4 0 1 1 8 7A4 4 0 1 1 16 7',die:'M12 1L22 7V17L12 23L2 17V7ZM2 7H22L12 23ZM12 1L7 15H17ZM2 17L7 15M17 15L22 17',bag:'M4 21V10Q4 5 9 5V2H15V5Q20 5 20 10V21ZM9 5H15M7 21V13H17V21M8 9H16',water:'M12 2Q5 11 5 15A7 7 0 0 0 19 15Q19 11 12 2Z',lamp:'M4 16L13 7V4L16 1L23 8L20 11H17L8 20ZM13 7L17 11',pen:'M3 21L5 15L18 2L22 6L9 19ZM15 5L19 9'}
const icon=k=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+paths[k]+'"/></svg>'
let seat=0,id=1,director=false,turns=[],health=[],signature='',busy=false,lastPulse=0,roster=[]
const nameOf=n=>n>18?'DM '+(n-18):'Explorador '+String(n).padStart(2,'0')
const hp=n=>sheets[n]?.hp??0
const mine=()=>turns
let historySeats=[],routes={},adminReady=false,assigned=[],places=[],myPlace=null
for(let n=1;n<=21;n++){
 $('target').add(new Option(nameOf(n),n))
 $(n>18?'dmSlot':'playerSlot').add(new Option(nameOf(n),n))
}
$('playerSlot').onchange=()=>{$('dmSlot').value=routes[$('playerSlot').value]}
$('routing').onsubmit=e=>{e.preventDefault();sync({kind:'route',player:+$('playerSlot').value,director:+$('dmSlot').value})}
$('target').onchange=()=>{$('email').value=roster.find(x=>x.seat===+$('target').value)?.email?.replace(/^discord:.*/, '')||''}
function assign(self){
 const target=+$('target').value
 if(roster.some(x=>x.seat===target)&&!confirm('¿Sustituir o liberar la cuenta de '+nameOf(target)+'? Se conservarán los datos de la plaza.'))return
 sync({kind:'assign',target,self,email:$('email').value})
}
$('self').onclick=()=>assign(true)
$('assignment').onsubmit=e=>{e.preventDefault();assign(false)}
function clearGame(){
 world.reset();live.disconnect()
 library=null;seat=0;turns=[];places=[];myPlace=null;fights=[];templates=null;fightKey='';gachas=[];gachaKey='';worldMap=null;mapPlace=null;mapBuilt='';sheets={};health=[];signature='';bookKey='';page='mesa';edited.clear()
 $('tabs').hidden=$('book').hidden=document.querySelector('.hero').hidden=true
 $('book').replaceChildren();$('view').replaceChildren();$('role').textContent=$('presence').textContent=''
}
function administration(s,body){
 demoSwitch(s);labBar(s)
 $('manage').hidden=!s.admin
 $('discordAccounts').hidden=!!s.privada
 if(!s.admin){
 freshLink=null;$('newLink').hidden=true;$('linkText').value=''
 adminReady=false;routes={};$('roster').replaceChildren();$('email').value='';return
 }
 historySeats=s.history||[];roster=s.seats;routes=s.routes;links=s.invitations||[];drawInvites(s.seat)
 if(!adminReady&&s.waiting)$('target').value=19
 if(!adminReady||body.kind==='assign')$('target').onchange()
 if(!adminReady||body.kind==='route')$('playerSlot').onchange()
 if(s.waiting&&!adminReady)$('manage').open=true
 if(body.kind==='assign'&&body.self&&!s.waiting)$('manage').open=false
 adminReady=true
 $('roster').innerHTML=Array.from({length:21},(_,i)=>{
 const n=i+1,row=roster.find(x=>x.seat===n)
 return '<div class="gear row"><b>'+nameOf(n)+(n<=18?' · '+nameOf(routes[n]):'')+'</b><span class="muted">'+(row?(row.username?'@'+esc(row.username)+' · Registrado':row.email.startsWith('discord:')?'Invitado de Discord':esc(row.email))+(row.online?' · En línea':''):links.some(x=>x.player===n)?'Reservada · Esperando a Discord':historySeats.includes(n)?'Sin cuenta · Con historial':'Libre')+'</span></div>'
 }).join('')
}

function act(){if($('action').value.trim())sync({kind:'act',action:$('action').value,last:turns.at(-1)?.seq||0})}
async function roll(){const seq=turns.at(-1).seq;await sync({kind:'roll',seq});const t=turns.find(x=>x.seq===seq);if(t?.roll)animateRoll({sides:20,total:t.roll,title:'Tirada · '+t.skill,caption:t.roll>=10?'<p>Supera la dificultad 10</p>':'<p>No alcanza la dificultad 10</p>'})}
function resolveTurn(seq,approve){
 sync({kind:'resolve',seq,final:approve?$('f'+seq).value:'El director te pide reformular la acción.',damage:approve?Number($('d'+seq).value):0})
}
async function sync(body={kind:'state'}){
 if(busy){if(body.kind!=='state'){const original=seat;setTimeout(()=>{if(original===seat)sync(body)},150)};return}
 busy=true
 const pulse=Date.now()-lastPulse>15000,requestedPlace=mapPlace
 try{
 const r=await fetch('/api',{method:'POST',headers:{'Content-Type':'application/json','X-Mesa':'1'},body:JSON.stringify({...body,activeSeat:seat,pulse,catalogVersion:director?library?.version:undefined,mapPlace:director&&mapPlace?mapPlace:undefined,mapShape:worldMap?.shape||'',known:Object.fromEntries(Object.entries(sheets||{}).filter(([,x])=>x?.key).map(([p,x])=>[p,x.key]))}),signal:AbortSignal.timeout(10000)})
 const s=await r.json()
 if(!r.ok){$('notice').textContent=s.error||'Error de conexión';if(r.status===401){clearGame();location.replace("/")};return}
 if(pulse)lastPulse=Date.now()
 if(body.kind!=='state')$('notice').textContent=body.kind==='assign'?'Plaza actualizada.':body.kind==='route'?'Director actualizado.':body.kind==='sheet'?(body.op==='move'?'Jugador trasladado.':'Ficha guardada.'):body.kind==='place'?'Nivel guardado.':body.kind==='fight'?'':''
 $('status').textContent='En línea · '+(s.ai?'OpenAI activo · Se envían acción y hasta 3 resoluciones previas':'Asistente local · Sin API externa')
 administration(s,body)
 if(s.waiting){
 $('status').textContent='En línea · Sin plaza asignada'
 clearGame();library=null
 $('role').textContent=s.admin?'Administración':'Sin plaza'
 $('view').innerHTML=s.admin?'<article><h2>Gestión de la mesa</h2>Para cambiar de rol, libera primero tu plaza. Elige una plaza libre arriba y pulsa «Asignarme esta plaza».</article>':'<article>El propietario debe asignarte una plaza con tu correo verificado de Discord.</article>'
 return
 }
 if(seat!==s.seat){clearGame();if(!s.catalog)return}
 seat=s.seat;director=seat>18;id=director?seat-18:seat
 roster=s.seats
 // Reconstruir primero la vista autorizada. Una ficha sin cambios sigue en el grupo.
 for(const p of s.same||[])if(sheets[p])s.sheets[p]=sheets[p]
 assigned=Object.keys(s.sheets).map(Number).filter(n=>!director||roster.some(x=>x.seat===n))
 if(!assigned.includes(selected))selected=assigned[0]
 $('role').textContent=(s.admin?'Administración · ':'')+nameOf(seat)
 $('sheetTab').textContent=director?'Mis jugadores':'Ficha e inventario'
 const online=n=>roster.some(x=>x.seat===n&&x.online)
 const myDM=s.sheets[seat]?.director
 $('presence').textContent=director?assigned.filter(online).length+' de '+assigned.length+' jugadores en línea':'Tu director · '+nameOf(myDM)+(online(myDM)?' · En línea':roster.some(x=>x.seat===myDM)?' · Desconectado':' · Plaza libre')
 library=s.catalog||library
 ensureKit(s.chibi)
 soundButton()
 templates=s.templates||null;fights=s.fights||[];gachas=s.gachas||[];worldMap=live.mergeMap(s.map||null,worldMap);lootTypes=s.loot||lootTypes;npcs=s.npcs||[];attacks=s.attacks||[];relations=s.relations||relations;if(director&&worldMap&&requestedPlace===mapPlace)mapPlace=worldMap.place;receiveDice(s.dice||[],s.diceRequests||[]);diceTray()
 const desbloqueado=!director&&sheets[seat]?.aparienciaCerrada&&s.sheets[seat]?.tutorialListo
 sheets=s.sheets
 if(desbloqueado)Promise.resolve(chibiLoading).then(()=>{if(seat===s.seat&&chibiKit&&!document.querySelector('dialog[open]'))openArmador(seat)})
 $('raceTab').hidden=$('auditTab').hidden=$('placeTab').hidden=!director
 // Fuera del mundo el jugador solo tiene la mesa, su ficha y sus relaciones; lo demás ocurre en el mapa.
 $('fightTab').hidden=!director&&!fights.some(f=>!f.grid&&f.status!=='end')
 $('gachaTab').hidden=$('mapTab').hidden=!director
 $('npcTab').hidden=false
 $('fightTab').textContent=director?'Peleas':'Pelea'+(fights.some(f=>f.status==='combat')?' ⚔':'')
 places=s.places||[];myPlace=s.place||null;drawHero()
 $('tabs').hidden=false
 turns=s.turns;health=s.health
 world.ready()
 // Primer ingreso: la primera vez que se ve una ficha por crear se abre la creación.
 if(!director&&sheets[seat]?.creacion&&creacionAbierta!==seat){creacionAbierta=seat;page='sheet';bookKey=''}
 showBook()
 updateSound(s)
 live.updated()
 const next=JSON.stringify([seat,roster.map(x=>[x.seat,x.username]),s.turns,s.health,Object.entries(sheets).map(([k,x])=>[k,x.rev,x.director]),fights.map(f=>[f.id,f.status])])
 if(signature===next)return
 const focused=document.activeElement,fields=[...$('view').querySelectorAll('textarea,input')].map(el=>[el.id,el.value])
 render();signature=next
 for(const [k,v] of fields)if($(k)&&(k[0]!=='f'||edited.has(k)))$(k).value=v
 if(focused.id&&$(focused.id)){$(focused.id).focus({preventScroll:true});if(focused.tagName==='TEXTAREA')$(focused.id).setSelectionRange(focused.selectionStart,focused.selectionEnd)}
 }catch{$('status').textContent='Sin conexión · Reintentando…'}
 finally{busy=false;live.flush()}
}
const edited=new Set()
let creacionAbierta=0
function restoreDraft(i){
 const el=$('f'+i)
 if(el.value!==el.defaultValue&&!confirm('¿Sustituir tu edición por el borrador actual?'))return
 el.value=el.defaultValue;edited.delete(el.id);el.focus()
}
function render(){
 const list=mine(),t=list.at(-1),queue=turns.filter(x=>x.roll&&!x.final)
 const info=x=>'<small>'+esc(x.skill)+(x.dm===0?(x.roll?' · D20 '+x.roll:''):' · D20 '+(x.roll||'pendiente')+' · Dificultad 10')+'</small><p>'+esc(x.action)+'</p>'
 if(director){
 $('view').innerHTML='<div class="grid"><section><h2>Cola de revisión ('+queue.length+')</h2>'+ (queue.map(x=>{
 const i=x.seq
 return `<article><h2>${nameOf(x.id)}</h2>${info(x)}<hr><small>Intención interpretada</small><p>${esc(x.intent)}</p><details style="padding:12px;margin:15px 0"><summary style="font-size:15px">${esc(x.source)}</summary><p>${esc(x.narrative)}</p><button type="button" onclick="restoreDraft(${i})">Usar este borrador</button></details><label for="f${i}">Narración para el jugador</label><textarea style="min-height:155px" maxlength="1500" oninput="edited.add(this.id)" id="f${i}">${esc(x.narrative)}</textarea><div class="row"><label>Daño <input id="d${i}" type="number" min="0" max="100" value="${x.roll===1?5:0}"></label><button onclick="resolveTurn(${i},false)">Devolver</button><button class="primary" onclick="resolveTurn(${i},true)">Aprobar y publicar</button></div></article>`
 }).join('')||'<article>No hay acciones pendientes. Las tiradas aparecerán aquí automáticamente.</article>')+'</section><article><h2>Mis jugadores</h2>'+(assigned.length?'':'<p class="muted">Aún no hay jugadores registrados en tu grupo.</p>')+assigned.map(n=>'<div class="row item"><button onclick="changePage(&quot;sheet&quot;,'+n+')">'+esc(playerLabel(n))+'</button><span>'+hp(n)+' / '+(sheets[n]?.max?.pv??'?')+' PV'+(inFight(n)?' · ⚔':'')+'</span></div>').join('')+'</article></div>';return
 }
 // Primer ingreso: antes de jugar se crea el personaje. La mesa solo ofrece ir a la creación.
 if(sheets[id]?.creacion){$('view').innerHTML=`<article class="call"><h2>${icon('user')} Antes de jugar, crea tu personaje</h2><p>Todos llegan a los Backrooms siendo humanos, de nivel 0 y con una mochila. La apariencia se elige al terminar el tutorial. Tus tiradas quedan guardadas: puedes salir y volver.</p><button class="primary" onclick="changePage('sheet')">Crear mi personaje</button></article>`;return}
 const history=list.filter(x=>x.final).reverse()
 $('view').innerHTML=`<div class="grid"><section><article><h2>${icon('pen')} Tu turno</h2>${t&&!t.final?info(t)+(t.roll?'<hr>En espera de revisión. Tu director recibirá la tirada automáticamente.':'<button class="primary" onclick="roll()">'+icon('die')+' Lanzar D20</button>'):`<textarea id="action" aria-label="Tu acción" maxlength="600" placeholder="¿Qué haces? Describe tu acción…" oninput="$('count').textContent=this.value.length"></textarea><div class="row"><span class="muted"><span id="count">0</span> / 600</span><button class="primary" onclick="act()">${icon('die')} Enviar acción</button></div>`}</article>
 <details ${history.length?'open':''}><summary>${icon('book')} Historial (${history.length})</summary>${history.map(x=>'<hr>'+info(x)+'<p>'+(x.dm===0?'Mundo':'DM '+x.dm)+' · '+esc(x.final)+(x.damage?' (−'+x.damage+' HP)':'')+'</p>').join('')||'<p>Aquí aparecerán las acciones resueltas por el director.</p>'}</details></section>
 <article><h2>${icon('user')} ${esc(sheets[id].name||nameOf(id))}</h2><p class="muted">${myPlace?'Ubicación · Nivel '+esc(myPlace.code)+' · '+esc(myPlace.name):'Sin nivel asignado'}</p>${fights.some(f=>f.status!=='end')?'<p><button class="primary" onclick="changePage(\'fight\')">⚔ Ir a la pelea</button></p>':''}
 ${bar(sheets[id].cur.pv,sheets[id].max.pv,'#93c4a2','Vida')}${bar(sheets[id].cur.pma,sheets[id].max.pma,'#4a90d9','Maná')}${bar(sheets[id].cur.pe,sheets[id].max.pe,'#e0b23a','Energía')}
 <p class="muted">${esc(sheets[id].raza||'Sin raza elegida')} · Nivel ${sheets[id].nivel} · ${sheets[id].xp}/${sheets[id].xpMax} XP</p><hr><div class="row"><small>Inventario</small><button onclick="changePage('sheet')">Abrir ficha</button></div>${sheets[id].inv.slice(0,8).map(it=>'<div class="row item"><span>'+esc(it.nombre)+'</span><span class="muted">× '+it.cant+'</span></div>').join('')}${sheets[id].inv.length>8?'<p class="muted">y '+(sheets[id].inv.length-8)+' más…</p>':''}</article></div>`
}
live.start()
let links=[],freshLink=null
function drawInvites(currentSeat){
 const target=$('inviteSeat'),old=+target.value
 const free=Array.from({length:18},(_,i)=>i+1).filter(n=>!historySeats.includes(n)&&!roster.some(x=>x.seat===n)&&!links.some(x=>x.player===n))
 const key=JSON.stringify([free,routes,links])
 if(target.dataset.key!==key){
 target.dataset.key=key
 const groups=[19,20,21].filter(d=>free.some(n=>routes[n]===d))
 target.replaceChildren(...groups.map(d=>new Option('Primera libre · '+nameOf(d),-d)),...free.map(n=>new Option(nameOf(n)+' · '+nameOf(routes[n]),n)))
 target.value=free.includes(old)||groups.includes(-old)?old:-(groups.includes(currentSeat)?currentSeat:groups[0])
 $('makeLink').disabled=!free.length
 $('openLinks').innerHTML=links.map(x=>'<div class="gear row"><span>'+nameOf(x.player)+' · '+nameOf(routes[x.player])+' · Vence '+new Date(x.expires).toLocaleString('es-MX')+'</span><button onclick="cancelLink('+x.player+','+x.expires+')">Revocar</button></div>').join('')
 }
 if(freshLink&&Date.now()-freshLink.created>4000&&!links.some(x=>x.player===freshLink.player&&x.expires===freshLink.expires)){
 freshLink=null;$('newLink').hidden=true;$('linkText').value=''
 }
}
async function manageLink(body){
 const btn=$('makeLink');btn.disabled=true
 try{
 const r=await fetch('/api',{method:'POST',headers:{'Content-Type':'application/json','X-Mesa':'1'},body:JSON.stringify(body)})
 const data=await r.json()
 if(!r.ok)throw Error(data.error)
 if(data.link){
 freshLink={...data,created:Date.now()}
 $('newLink').hidden=false;$('linkText').value=data.link
 $('linkTitle').textContent=nameOf(data.player)+' · '+nameOf(routes[data.player])
 $('linkNotice').textContent='Copia el enlace ahora. Al recargar solo podrás revocarlo.'
 }else $('linkNotice').textContent='Invitación revocada.'
 await sync()
 }catch(e){$('linkNotice').textContent=e.message}
 finally{btn.disabled=!$('inviteSeat').value}
}
$('makeLink').onclick=()=>manageLink({kind:'invite',player:Math.max(0,+$('inviteSeat').value),director:-Number($('inviteSeat').value)})
function cancelLink(player,expires){if(confirm('¿Revocar la invitación de '+nameOf(player)+'?'))manageLink({kind:'revoke',player,expires})}
$('copyLink').onclick=async()=>{
 try{await navigator.clipboard.writeText($('linkText').value);$('linkNotice').textContent='Enlace copiado.'}
 catch{$('linkText').select();$('linkNotice').textContent='Copia el enlace seleccionado.'}
}

function playerLabel(n){
 const user=roster.find(x=>x.seat===n)
 return [nameOf(n),user?.username?'@'+user.username:'',sheets[n]?.name].filter(Boolean).join(' · ')
}

// El servidor no repite el plano del mapa si no cambió: se conserva el que ya teníamos.
function splice(text,runs){
 let at=0;const out=[];for(const[i,t]of runs){out.push(text.slice(at,i),t);at=i+t.length}
 return out.join('')+text.slice(at)
}
function keepShape(next,prev){
 if(!next)return next
 const had={...prev,...prev?.base} // base: el plano tal como lo mandó el servidor, sin lo que el pincel adelantó
 if(next.packed){for(const k of ['fog','tiles','props'])next[k]=next[k].replace(/(.)<([0-9a-z]+)>/g,(m,c,n)=>c.repeat(parseInt(n,36)));delete next.packed}
 const from=next.shapeSame?next.shape:next.patch?.from;if(from===undefined)return next
 if(prev&&prev.shape===from){
  for(const k of ['fog','tiles','props','labels','defs','modules','template'])if(next[k]===undefined)next[k]=had[k]
  for(const k of ['fog','tiles','props']){const p=next.patch?.[k];if(p!==undefined)next[k]=typeof p==='string'?p:splice(had[k]||'.'.repeat(next.cols*next.rows),p)}
 }else{next.shape='';next.fog='0'.repeat(next.cols*next.rows);next.tiles=next.props='';next.labels=[]}
 delete next.patch
 return next
}

// Laboratorio de razas (/dev/razas): dice quién juega al rival y, en manual, cambia de lado. También se ve dentro del mundo.
let lab=null,labTimer=0
function labBar(s){
 lab=s.lab||null;clearInterval(labTimer);labTimer=lab?setInterval(labPaint,1000):0;labPaint()
}
function labPaint(){
 let b=$('labBar')
 if(!lab){b?.remove();return}
 if(!b){b=document.createElement('div');b.id='labBar';b.setAttribute('role','status');document.body.append(b)}
 const other=lab.lado==='prueba'?5:4,f=fights.find(f=>f.status==='combat'&&f.fighters.some(x=>x.seat===other)),rival=f?.fighters.find(x=>x.seat===other)
 const turn=f&&(f.pending?f.fighters.find(x=>x.fid===f.pending.tgt):f.fighters.find(x=>x.fid===f.turn)),toca=!!rival&&!rival.bot&&turn?.seat===other
 const go=lab.lado==='prueba'?'<a class="labGo" href="/dev/lado?a=rival">Jugar con el rival</a>':'<a class="labGo" href="/dev/lado?a=prueba">Volver a tu personaje</a>'
 const html='<b>Laboratorio</b><span>'+(lab.lado==='rival'?(toca?'Le toca a tu personaje: vuelve':'Juegas con el rival'):!rival?'Sin rival':rival.bot?'El rival juega solo (automático)':toca?'Le toca al rival: cambia de lado':'Rival manual')+'</span>'+(rival&&!rival.bot||lab.lado==='rival'?go:'')+'<a href="/dev/razas">Cambiar de raza o personaje</a>'
 if(b.innerHTML!==html)b.innerHTML=html
 b.classList.toggle('toca',toca)
}
// Modo demostración: Patrick cambia entre jugar con Vincere y dirigir como DM provisional.
function demoSwitch(s){
 let b=$('demoRole')
 if(s.privada){
  if(!b){b=document.createElement('a');b.id='demoRole';b.className='demoRole';document.body.append(b)}
  b.href='/inicio';b.textContent='Elegir espacio';return
 }
 if(!s.demo||s.waiting||s.lab){b?.remove();return}
 if(!b){b=document.createElement('a');b.id='demoRole';b.className='demoRole';document.body.append(b)}
 if(!s.admin){b.href='/dev/razas';b.textContent='Cambiar de raza (pruebas)';return}
 const dm=s.seat>18;b.href='/dev/login?as=patrick&papel='+(dm?'jugador':'dm');b.textContent=dm?'🎭 Cambiar a Vincere (jugador)':'🎭 Cambiar a DM provisional'
}
