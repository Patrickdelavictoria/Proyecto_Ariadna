let library,sheets={},page='mesa',selected=1,bookKey=''
const labels=['Fuerza','Agilidad','Destreza','Constitución','Inteligencia','Sabiduría','Carisma']
const tags=['FUE','AGI','DES','CON','INT','SAB','CAR']
const names={lamp:'Linterna',bag:'Mochila',water:'Agua',apple:'Manzana de las Esencias Raciales'}
const raceOf=k=>library.races.find(r=>r.id===k)
function changePage(p,n){
 if(n)selected=n
 page=p;bookKey=''
 $('notice').textContent=''
 showBook()
}
function showBook(){
 if(!director&&['audit','races','places'].includes(page))page='mesa'
 const mesa=page==='mesa'
 $('view').hidden=document.querySelector('.hero').hidden=!mesa
 $('book').hidden=mesa
 for(const el of $('tabs').children)el.className=el.dataset.page===page?'chosen':''
 if(mesa||!library){$('book').replaceChildren();bookKey='';return}
 if(page==='audit'){openAudit();return}
 if(page==='places'){openPlaces();return}
 const n=director?selected:seat,s=sheets[n]
 if((!s||director&&!assigned.includes(n))&&page==='sheet'){$('book').innerHTML='<article>Los jugadores aparecerán aquí cuando acepten su invitación.</article>';bookKey='';return}
 const key=[seat,page,n,s?.rev,hp(n),assigned.join(),roster.map(x=>x.username).join(),s?.director].join('/')
 if(bookKey===key)return
 const saved=director&&bookKey.startsWith([seat,page,n].join('/')+'/')&&$('notes')?[$('notes').value,$('charName').value]:null
 bookKey=key
 if(page==='races'){
 $('book').innerHTML=`<small>Catálogo · Transcripción provisional</small><h1>Razas jugables</h1><p>Cada avance racial suma ocho puntos repartidos entre siete atributos. Las tarjetas muestran el bono por nivel, sin estadísticas base.</p><br><div class="row"><input type="search" id="search" placeholder="Buscar raza…" aria-label="Buscar raza" oninput="filterRaces()"><select id="trait" aria-label="Filtrar por bonificación" onchange="filterRaces()"><option value="">Todos los atributos</option>${labels.map((l,i)=>'<option value="'+i+'">'+l+'</option>').join('')}</select><span id="total" class="muted"></span></div><div class="cards" id="results"></div>`
 filterRaces();return
 }
 const r=raceOf(s.race),offer=s.offer.length>0
 $('book').innerHTML=`<div class="row"><h1>${nameOf(n)}</h1>${director?'<select aria-label="Ficha del jugador" onchange="changePage(\'sheet\',+this.value)">'+assigned.map(k=>'<option value="'+k+'" '+(k===n?'selected':'')+'>'+esc(playerLabel(k))+'</option>').join('')+'</select>':''}</div>
 ${offer?`<section class="offer"><small>Elección única · Fuera de la narración</small><h2>Elige una de tus cinco razas</h2><p>Estas opciones se conservan al salir. La elección es permanente para esta ficha.</p><div class="cards">${s.offer.map(k=>card(raceOf(k),true)).join('')}</div></section>`:''}
 <div class="grid"><section>${profile(s)}<article><div class="row"><small>Raza · ${r?esc(r.name):'Sin elegir'}</small><b>${hp(n)} / 100 HP</b></div>
 <div class="traits">${[['Nivel',s.level],['Rango',s.rank],['Bonos aplicados',s.steps]].map(([l,v])=>'<div>'+l+'<b>'+(v??'—')+'</b></div>').join('')}</div>
 ${r?`${xpBar(s)}<h2>Bonos acumulados</h2><div class="traits">${labels.map((l,i)=>'<div>'+l+'<b>+'+r.bonus[i]*s.steps+'</b><span class="muted">+'+r.bonus[i]+' por nivel</span></div>').join('')}</div><p class="muted">Solo bonos raciales. Las estadísticas base quedan pendientes.</p><hr><small>${s.rank===6?'Rango 6 alcanzado':'Evolución · Rango 6'}</small><p>La habilidad final y las tres rutas de evolución según la raíz espiritual están pendientes de definición.</p>${director?`${xpForm()}<hr><h2>Registrar avance</h2><p class="muted">Indica los totales autorizados. Cero deja nivel o rango sin definir. Cada bono aplica una vez la distribución racial.</p><br><div class="row">${['Nivel','Rango','Bonos'].map((l,i)=>'<label>'+l+'<input type="number" min="0" max="'+(i===1?6:9999)+'" id="v'+i+'" value="'+([s.level,s.rank,s.steps][i]||0)+'"></label>').join('')}<button class="primary" onclick="advance()">Registrar</button></div>`:''}`:`<p>${offer?'Elige una raza para ver sus atributos.':s.items.apple?'La manzana del inventario abre cinco opciones aleatorias.':'Elección del jugador pendiente.'}</p>`}
 </article><article><h2>Actividad de la ficha</h2>${s.log.map(x=>'<div class="gear">'+esc(x.message)+'<div class="muted">'+nameOf(x.actor)+' · '+new Date(x.created).toLocaleString('es-MX')+'</div></div>').join('')||'<p class="muted">Sin cambios registrados.</p>'}</article></section>
 <article><h2>Inventario</h2><p class="muted">Equipo inicial de prueba</p>${['apple','lamp','bag','water'].map(k=>itemRow(s,k)).join('')}</article></div>`
 if(director){
 $('charName').value=s.name||''
 if(saved&&$('notice').textContent!=='Ficha guardada.') {
 $('notes').value=saved[0];$('charName').value=saved[1]
 }
 }
}
function itemRow(s,k){
 const amount=s.items[k],apple=k==='apple'
 let controls=''
 if(director&&!apple)controls=[-1,1].map(d=>`<button onclick="modify('item',{item:'${k}',delta:${d}})">${d===1?'Dar +1':'Retirar'}</button>`).join('')
 if(!director&&amount&&k!=='bag')controls=`<button class="${apple?'primary':''}" onclick="modify('${apple?'apple':k==='lamp'?'light':'drink'}')">${apple?'Usar manzana':k==='lamp'?s.lit?'Apagar':'Encender':'Beber'}</button>`
 return `<div class="gear"><b>${names[k]} × ${amount}</b><p class="muted">${apple?'Un solo uso por ficha.':k==='water'?'Consumible sin efecto de salud definido.':k==='lamp'?s.lit?'Encendida':'Apagada':'Equipo de transporte.'}</p><div class="row">${controls}</div></div>`
}
function card(r,choose){
 return `<article><small>Bono por nivel · +8</small><h2>${esc(r.name)}</h2><div class="chips">${r.bonus.map((v,i)=>v?'<span title="'+labels[i]+'">'+tags[i]+' +'+v+'</span>':'').join('')}</div><span class="muted">${choose?'Opción de tu manzana':'Razas jugables · pág. '+r.page}</span>${choose?`<button onclick="pick('${r.id}')">Elegir ${esc(r.name)}</button>`:''}</article>`
}
function filterRaces(){
 const norm=x=>x.normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase()
 const q=norm($('search').value.trim()),a=$('trait').value
 const rows=library.races.filter(r=>norm(r.name).includes(q)&&(a===''||r.bonus[a]>0))
 $('total').textContent=rows.length+' de '+library.races.length
 $('results').innerHTML=rows.map(r=>card(r,false)).join('')||'<p>No hay coincidencias.</p>'
}
function modify(op,args={}){
 const player=director?selected:seat
 if(op==='apple'&&!confirm('¿Consumir la única manzana de esta ficha? Las cinco opciones quedarán guardadas.'))return
 sync({kind:'sheet',player,rev:sheets[player].rev,op,...args})
}
function pick(race){if(confirm('¿Elegir '+raceOf(race).name+' definitivamente?'))modify('choose',{race})}
function xpBar(s){
 const span=s.xpNext===null?0:s.xpNext-s.xpFloor,pct=span?Math.min(100,Math.round((s.xp-s.xpFloor)/span*100)):100
 return `<div class="row"><small>Experiencia · Nivel ${s.level||1}</small><b>${s.xp}${s.xpNext!==null?' / '+s.xpNext+' XP':' XP · nivel máximo'}</b></div><div class="bar xp"><div style="width:${pct}%"></div></div>`
}
function xpForm(){
 return `<hr><h2>Otorgar experiencia</h2><p class="muted">Suma XP al personaje. Al llegar al siguiente nivel sube solo y aplica un bono racial. Usa un número negativo para corregir un error (sin bajar del inicio del nivel actual).</p><br><div class="row"><label>Experiencia<input type="number" id="xpAmount" min="-100000" max="100000" step="10" value="100"></label><button class="primary" onclick="giveXp()">Otorgar</button></div>`
}
function giveXp(){
 const amount=Number($('xpAmount').value)
 if(!Number.isInteger(amount)||amount===0){$('notice').textContent='Escribe una cantidad entera distinta de cero.';return}
 modify('xp',{amount})
}
function advance(){
 const [level,rank,steps]=[0,1,2].map(i=>Number($('v'+i).value))
 if(confirm('¿Registrar nivel '+level+', rango '+rank+' y '+steps+' bonos totales? Esta acción solo permite avances.'))modify('progress',{level,rank,steps})
}
function profile(s){
 const member=roster.find(x=>x.seat===selected)
 if(!director)return '<p>'+esc(s.name||'Personaje sin nombre')+' · '+nameOf(s.director)+'</p>'
 return `<article><small>Dirección · ${nameOf(seat)}</small><h2>Editar personaje</h2>${member?.username?'<p>@'+esc(member.username)+' · Alta '+new Date(member.registered).toLocaleDateString('es-MX')+'</p>':''}
 <div class="row"><label>Nombre del personaje<input style="width:min(260px,100%)" id="charName" maxlength="48" placeholder="Sin nombre"></label><label>Salud / 100<input id="life" type="number" min="0" max="100" value="${s.hp}"></label></div>
 <label for="notes">Notas privadas de dirección</label><textarea id="notes" maxlength="1200" placeholder="Pistas, pendientes y continuidad…">${esc(s.notes||'')}</textarea>
 <p class="muted">Solo las ve el DM asignado a esta ficha. Si cambia el director, las recibe su sucesor.</p>
 <button class="primary" onclick="saveProfile()">Guardar cambios</button></article>`
}
function saveProfile(){
 const hp=$('life').valueAsNumber
 if(!Number.isInteger(hp)||hp<0||hp>100){$('notice').textContent='La salud debe estar entre 0 y 100.';return}
 modify('profile',{name:$('charName').value,notes:$('notes').value,hp,previousHP:sheets[selected].hp})
}
