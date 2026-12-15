const eventNames={action:'Acción',roll:'Tirada',decision:'Resolución',sheet:'Ficha e inventario',handoff:'Cambio de DM',account:'Cuenta'}
let auditToken=0,auditTime=0,cursors=[],auditBusy=false
function openAudit(){
 if(!$('auditRows')){
 cursors=[]
 $('book').innerHTML=`<small>Dirección · Mesa compartida</small><h1>Registro general</h1>
 <p>Todos los DM pueden consultar la actividad. Al tomar una partida recibes su ficha, sus notas privadas y los turnos pendientes hasta el siguiente relevo.</p>
 <div class="grid auditGrid"><section><article><div class="row"><h2>Actividad</h2><button onclick="resetAudit()">Actualizar</button></div>
 <div class="row filters"><select id="auditPlayer" aria-label="Filtrar jugador" onchange="resetAudit()"><option value="0">Todos los jugadores</option>${Array.from({length:18},(_,i)=>'<option value="'+(i+1)+'">'+nameOf(i+1)+'</option>').join('')}</select>
 <select id="auditKind" aria-label="Filtrar evento" onchange="resetAudit()"><option value="">Todos los cambios</option>${Object.entries(eventNames).map(([k,v])=>'<option value="'+k+'">'+v+'</option>').join('')}</select></div>
 <div id="auditRows">Cargando…</div><div class="row"><button hidden id="newer">Más recientes</button><button hidden id="older">Más antiguos</button></div></article></section>
 <article><h2>Partidas</h2><p class="muted">Primero aparecen los turnos pendientes.</p><div id="games"></div></article></div>`
 auditTime=0
 }
 if(Date.now()-auditTime>4500&&!auditBusy)loadAudit()
}
function resetAudit(){cursors=[];loadAudit()}
async function auditRequest(body){
 const r=await fetch('/api',{method:'POST',headers:{'Content-Type':'application/json','X-Mesa':'1'},body:JSON.stringify({...body,activeSeat:seat}),signal:AbortSignal.timeout(10000)})
 const data=await r.json()
 if(!r.ok)throw Error(data.error||'No se pudo actualizar el registro.')
 return data
}
async function loadAudit(){
 const target=$('auditRows')
 if(!director||!target||page!=='audit')return
 const token=++auditToken
 auditTime=Date.now()
 try{
 const player=+$('auditPlayer').value
 const data=await auditRequest({kind:'audit',player,filter:$('auditKind').value,before:cursors.at(-1)})
 if(token!==auditToken||target!==$('auditRows')||page!=='audit'||!director)return
 const rows=data.events.map(e=>`<div class="event"><div class="row"><small>${eventNames[e.kind]}</small><span class="muted">${e.created?new Date(e.created).toLocaleString('es-MX'):'Anterior al registro'}</span></div>
 <b>${nameOf(e.player)}${e.turn?' · Turno '+e.turn:''}</b><p>${esc(e.detail)}</p><span class="muted">Registrado por ${e.actor?nameOf(e.actor):'Administración / sistema'} · #${e.event}</span></div>`).join('')||'<p>No hay movimientos para este filtro.</p>'
 if(target.dataset.content!==rows){target.innerHTML=rows;target.dataset.content=rows}
 $('newer').hidden=!cursors.length;$('older').hidden=!data.more
 $('newer').onclick=()=>{cursors.pop();loadAudit()}
 $('older').onclick=()=>{cursors.push(data.events.at(-1).event);loadAudit()}
 const games=data.players.filter(x=>!player||x.player===player).map(x=>{
 const mine=x.director===seat
 return `<div class="event"><b>${nameOf(x.player)}</b> · ${nameOf(x.director)}
 <p class="muted">${x.username?'@'+esc(x.username)+' · ':''}${x.online?'En línea':'Sin conexión'}${x.home?' · Titular '+nameOf(x.home):''}</p>
 <p>${x.seq?(x.roll?'Por resolver · D20 '+x.roll:'Esperando tirada'):'Sin turno pendiente'}</p>
 <div class="row"><button onclick="focusPlayer(${x.player})">Historial</button>
 ${mine?`<button onclick="changePage('sheet',${x.player})">Abrir ficha</button>`:''}
 ${!mine||x.home?`<button class="primary" onclick="handoff(${x.player},${x.rev},${mine},${mine?x.home:x.director})">${mine?'Devolver al titular':'Tomar partida'}</button>`:''}</div></div>`
 }).join('')||'<p>Sin jugadores registrados.</p>'
 if($('games').dataset.content!==games){$('games').innerHTML=games;$('games').dataset.content=games}
 }catch(e){if(target===$('auditRows'))$('notice').textContent=e.message}
}
function focusPlayer(n){$('auditPlayer').value=n;$('auditKind').value='';resetAudit();$('book').scrollIntoView()}
async function handoff(player,rev,back,other){
 if(auditBusy)return
 const dialog=$('transfer')
 $('transferTitle').textContent=back?'Devolver '+nameOf(player)+' a '+nameOf(other):'Tomar '+nameOf(player)+' de '+nameOf(other)
 $('reason').value=''
 dialog.returnValue=''
 dialog.showModal()
 await new Promise(resolve=>dialog.addEventListener('close',resolve,{once:true}))
 if(dialog.returnValue!=='ok'||!director||page!=='audit')return
 const reason=$('reason').value
 auditBusy=true
 try{
 await auditRequest({kind:back?'return':'take',player,rev,reason})
 $('notice').textContent=back?'Partida devuelta al titular.':'Partida a tu cargo. Puedes continuar en Mesa o abrir la ficha.'
 await sync()
 }catch(e){$('notice').textContent=e.message}
 finally{auditBusy=false;await loadAudit()}
}
