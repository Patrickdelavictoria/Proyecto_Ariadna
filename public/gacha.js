// Gachas: el jugador los usa en su máquina de la Alianza (nivel 0). Probabilidades, tirada con vales, segunda jugada y administración por temporada (DM).
let gachas=[],gachaSel=null,gachaKey='',gachaEdit=null
const prizeIcon=(img,hue)=>img?'<img class="prize'+(hue!==null&&hue!==undefined?'" style="filter:hue-rotate('+hue+'deg)':'')+'" alt="" src="'+pic(img)+'">':'<span class="prize none"></span>'
function openGachas(){
 const g=gachas.find(x=>x.id===gachaSel)||(director?gachas.find(x=>x.open)||gachas[0]:null)
 const s=director?null:sheets[seat]
 const key=JSON.stringify([g?.id,g?.updated,gachas.map(x=>[x.id,x.updated,x.active]),s?.rev,gachaEdit])
 if(gachaKey===key&&bookKey==='gacha')return
 if(bookKey==='gacha'&&document.activeElement?.closest?.('#gachaForm'))return
 gachaKey=key;bookKey='gacha'
 const tabs=director&&gachas.length>1?'<div class="subtabs">'+gachas.map(x=>'<button class="'+(x.id===g?.id?'chosen':'')+'" onclick="gachaSel='+x.id+';gachaEdit=null;gachaKey=\'\';openGachas()">'+esc(x.name)+(director&&!x.open?' · inactivo':'')+'</button>').join('')+'</div>':''
 $('book').innerHTML='<small>'+(director?'Dirección · Gachas':'Máquina de la Alianza')+'</small><h1>'+(director||!g?'Máquinas de gacha':esc(g.name))+'</h1>'+tabs+(g&&gachaEdit===null?gachaView(g,s):'')+(director?gachaAdminView(g):'')+(!g&&!director?'<article>Esta máquina está apagada. Busca otra en la Alianza, en el nivel 0.</article>':'')+(g&&gachaEdit===null?'<article id="gachaLog"><p class="muted">Cargando historial…</p></article>':'')
 if(g&&gachaEdit===null)loadGachaLog(g)
}
// Historial: el jugador ve sus tiradas (de todos los gachas); el DM, las de su grupo en este gacha con estadísticas.
async function loadGachaLog(g){
 let d
 try{const r=await fetch('/api',{method:'POST',headers:{'Content-Type':'application/json','X-Mesa':'1'},body:JSON.stringify({kind:'gachaLog',gacha:director?g.id:undefined,activeSeat:seat})});d=await r.json();if(!r.ok)throw Error(d.error)}catch(e){const el=$('gachaLog');if(el)el.innerHTML='<p class="muted">No se pudo cargar el historial: '+esc(e.message)+'</p>';return}
 const el=$('gachaLog');if(!el)return
 const when=t=>new Date(t).toLocaleString('es-MX',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})
 const rows=d.pulls.map(p=>`<tr><td class="muted small">${when(p.created)}</td>${director?`<td>${esc(d.stats?.byPlayer.find(x=>x.k===p.player)?.name||'Plaza '+p.player)}</td>`:`<td>${esc(p.gacha_name)}</td>`}<td>${p.roll}</td><td><b>${esc(p.nombre)}</b> ×${p.cant}${p.reroll?' <span class="muted small">(segunda jugada)</span>':''}</td><td class="muted small">${esc(p.rareza||'')}</td></tr>`).join('')
 const table=d.pulls.length?`<div class="tableWrap"><table class="probs gachaHist"><tr><th>Fecha</th><th>${director?'Jugador':'Gacha'}</th><th>Dado</th><th>Premio</th><th>Rareza</th></tr>${rows}</table></div>`:'<p class="muted">'+(director?'Nadie de tu grupo ha tirado en este gacha todavía.':'Todavía no has tirado en ningún gacha.')+'</p>'
 if(!director){el.innerHTML='<h2>Tu historial</h2>'+table;return}
 const st=d.stats,pct=n=>st.total?Math.round(n*1000/st.total)/10+' %':''
 const list=(title,arr,label)=>`<div><h3>${title}</h3>${arr.map(x=>`<div class="row statRow"><span>${esc(label(x))}</span><span class="muted">${x.n} · ${pct(x.n)}</span></div>`).join('')||'<p class="muted small">—</p>'}</div>`
 el.innerHTML=`<h2>Estadísticas de «${esc(g.name)}»</h2><p class="muted">Tiradas de tu grupo en este gacha: <b>${st?.total||0}</b>. Las segundas jugadas cuentan como tirada aparte.</p>`+(st?.total?`<div class="grid gachaStats">${list('Por jugador',st.byPlayer,x=>x.name)}${list('Por rareza',st.byRareza,x=>x.k||'Sin rareza')}${list('Premios más repetidos',st.byItem,x=>x.k)}</div><h3>Últimas tiradas</h3>`:'')+table
}
function gachaView(g,s){
 const vales=s?.vales?.[g.id]||0,last=s?.lastGacha?.gacha===g.id?s.lastGacha:null
 const dado=s?.inv.find(i=>i.id==='dado_segunda')
 const canReroll=last&&!last.rerolled&&dado&&Date.now()-last.at<36e5
 return `<div class="grid gachaGrid"><section><article><small>${esc(g.season||'')}${g.ends?' · hasta '+new Date(g.ends).toLocaleDateString('es-MX'):''}</small><h2>${esc(g.name)}</h2><p>${esc(g.description||'')}</p>
 ${s?`<div class="vales"><span>Tus vales de este gacha</span><b>${vales}</b></div>
 <div class="row"><button class="primary big" ${vales&&g.open&&!inFight(seat)?'':'disabled'} onclick="pullGacha(${g.id})">🎲 Tirar d${g.die} · 1 vale</button>${canReroll?`<button onclick="rerollGacha(${g.id})">Usar Dado de la Segunda Jugada (${dado.cant})</button>`:''}</div>
 ${vales?'':'<p class="muted">No tienes vales. El DM los entrega por eventos, misiones o recompensas.</p>'}
 ${last?`<div class="lastPull">${prizeIcon(last.img,last.hue)}<span>Última tirada: <b>${last.roll}</b> → ${esc(last.nombre)} ×${last.cant}${last.cantRoll?' <span class="muted">('+esc(last.cantRoll)+')</span>':''}${last.rerolled?' · segunda jugada (antes '+last.previous+')':''}</span></div>`:''}`:'<p class="muted">Los jugadores tiran con sus vales. Entrega vales desde la ficha de cada jugador.</p>'}</article>
 <article><h2>Probabilidades</h2><table class="probs"><tr><th></th><th>Premio</th><th>Prob.</th><th>Números</th></tr>${g.summary.map(x=>`<tr><td>${prizeIcon(x.img,x.hue)}</td><td><b>${esc(x.premio)}</b>${x.cant!=='1'?' <span class="muted">('+esc(x.cant)+')</span>':''}<div class="muted small">${esc(x.rareza||'')}</div></td><td><b>${x.pct}%</b></td><td class="muted small">${x.numbers.length} · ${compactNumbers(x.numbers)}</td></tr>`).join('')}</table></article></section>
 <section>${g.banner?'<article class="banner"><img alt="Cartel del gacha" src="'+(g.banner.startsWith('up-')?'/banner/'+g.banner:g.banner)+'" onclick="window.open(this.src)"><p class="muted small">El cartel es ilustrativo: las probabilidades válidas son las de la tabla.</p></article>':''}</section></div>`
}
const compactNumbers=ns=>{const out=[];let a=ns[0],b=ns[0];for(const n of ns.slice(1).concat([null])){if(n===b+1){b=n;continue}out.push(a===b?a:a+'–'+b);a=b=n}return out.join(', ')}
// Rareza del premio que salió (para el sonido): la de su fila en la tabla de probabilidades.
const gachaRareza=(g,last)=>g.summary.find(x=>x.numbers.includes(last.roll))?.rareza||'Común'
async function pullGacha(id){
 const s=sheets[seat],g=gachas.find(x=>x.id===id),before=s.lastGacha?.at
 gachaKey='';await sync({kind:'sheet',player:seat,rev:s.rev,op:'gacha',gacha:id})
 const last=sheets[seat].lastGacha
 if(last&&last.at!==before)await animateRoll({onLand:()=>sfx('premio',gachaRareza(g,last)),sides:g.die===100?100:20,total:last.roll,title:g.name+' · d'+g.die,hold:true,caption:'<div class="prizeReveal">'+prizeIcon(last.img,last.hue)+'<b>'+esc(last.nombre)+' ×'+last.cant+'</b>'+(last.cantRoll?'<span class="muted">'+esc(last.cantRoll)+'</span>':'')+'</div>'})
 gachaKey='';openGachas()
}
async function rerollGacha(id){
 if(!confirm('¿Usar un Dado de la Segunda Jugada? Devuelves el premio anterior y tiras otra vez (solo una vez por tirada).'))return
 const g=gachas.find(x=>x.id===id),before=sheets[seat].lastGacha?.at
 gachaKey='';await sync({kind:'sheet',player:seat,rev:sheets[seat].rev,op:'reroll',gacha:id})
 const last=sheets[seat].lastGacha
 if(last&&last.at!==before)await animateRoll({onLand:()=>sfx('premio',gachaRareza(g,last)),sides:g.die===100?100:20,total:last.roll,title:'Segunda jugada · '+g.name,hold:true,caption:'<div class="prizeReveal">'+prizeIcon(last.img,last.hue)+'<b>'+esc(last.nombre)+' ×'+last.cant+'</b></div>'})
 gachaKey='';openGachas()
}
function gachaAdminView(g){
 const editing=gachaEdit!==null,src=editing&&gachaEdit!=='new'?gachas.find(x=>x.id===gachaEdit):editing&&gachaEdit==='new'&&g?{...g,id:null,name:g.name+' (copia)',active:false}:null
 const toDate=v=>v?new Date(v-new Date(v).getTimezoneOffset()*6e4).toISOString().slice(0,10):''
 const list=`<article><h2>Administrar gachas</h2><p class="muted">Cada gacha activo es una máquina junto al Pabellón de la Alianza, en el nivel 0: los jugadores tienen que ir hasta ella para usarla. Al desactivarlo, su máquina se retira. Puedes mover las máquinas desde el mapa.</p>${gachas.map(x=>`<div class="gear row"><span><b>${esc(x.name)}</b> <span class="muted">${esc(x.season||'')} · d${x.die} · ${x.open?'visible':x.active?'activo fuera de fechas':'inactivo'}</span></span><span class="row"><button onclick="sync({kind:'gacha',op:'toggle',id:${x.id},active:${!x.active}})">${x.active?'Desactivar':'Activar'}</button><button onclick="gachaEdit=${x.id};gachaKey='';openGachas()">Editar</button></span></div>`).join('')}<div class="row"><button class="primary" onclick="gachaEdit='new';gachaKey='';openGachas()">Nuevo gacha${g?' (a partir del seleccionado)':''}</button></div></article>`
 if(!editing)return list
 const table=src?src.entries.map(e=>e.n+': '+e.premio+(e.cant!=='1'?' ('+e.cant+')':'')).join('\n'):''
 return `<article id="gachaForm"><h2>${src?.id?'Editar '+esc(src.name):'Nuevo gacha'}</h2>
 <div class="row"><label>Nombre<input id="gName" maxlength="80" value="${esc(src?.name||'')}" style="width:min(320px,100%)"></label><label>Temporada / evento<input id="gSeason" maxlength="40" value="${esc(src?.season||'')}"></label><label>Dado (caras)<input type="number" id="gDie" min="2" max="1000" value="${src?.die||100}"></label></div>
 <label>Descripción<textarea id="gDesc" maxlength="600">${esc(src?.description||'')}</textarea></label>
 <div class="row"><label>Desde<input type="date" id="gStart" value="${toDate(src?.starts)}"></label><label>Hasta<input type="date" id="gEnd" value="${toDate(src?.ends)}"></label><label class="inline"><input type="checkbox" id="gActive" ${src?.active?'checked':''}> Activo</label></div>
 <label>Cartel (imagen)<input type="file" id="gBanner" accept="image/webp,image/png,image/jpeg"></label><p class="muted small" id="gBannerState"></p>
 <label>Tabla de premios (una línea por número o rango: «1: Caramelo de Fuerza», «2-5: Dado de la Segunda Jugada (1d4)»)<textarea id="gTable" style="min-height:260px;font-family:Consolas,monospace">${esc(table)}</textarea></label>
 <p class="muted small">Los premios deben existir en el catálogo (objetos de Maple o premios de gacha). La cantidad entre paréntesis puede ser un número o un dado.</p>
 <div class="row"><button onclick="gachaEdit=null;gachaKey='';openGachas()">Cancelar</button>${src?.id?`<button onclick="if(confirm('¿Eliminar este gacha? Los vales de los jugadores para él dejarán de servir.')){gachaEdit=null;sync({kind:'gacha',op:'delete',id:${src.id}})}">Eliminar</button>`:''}<button class="primary" onclick="saveGacha(${src?.id||'null'})">Guardar gacha</button></div></article>`+list
}
let gachaBanner
async function saveGacha(id){
 const file=$('gBanner').files[0]
 if(file){
 $('gBannerState').textContent='Subiendo imagen…'
 try{const blob=await shrink(file);const r=await fetch('/api/imagen',{method:'POST',headers:{'Content-Type':blob.type,'X-Mesa':'1'},body:blob});const data=await r.json();if(!r.ok)throw Error(data.error);gachaBanner=data.image}
 catch(e){$('gBannerState').textContent=e.message;return}
 }
 const date=(v,end)=>v?new Date(v+(end?'T23:59:59':'T00:00:00')).getTime():null
 const body={kind:'gacha',op:id?'update':'create',id,name:$('gName').value,season:$('gSeason').value,description:$('gDesc').value,die:+$('gDie').value,active:$('gActive').checked,starts:date($('gStart').value),ends:date($('gEnd').value,true),table:$('gTable').value}
 if(file)body.banner=gachaBanner
 else if(!id&&gachaEdit==='new'){const g=gachas.find(x=>x.id===gachaSel)||gachas[0];if(g?.banner&&!g.banner.startsWith('up-'))body.banner=g.banner}
 const before=JSON.stringify(gachas.map(x=>x.updated))
 await sync(body)
 if(JSON.stringify(gachas.map(x=>x.updated))!==before){gachaEdit=null;gachaKey='';openGachas()}
}
