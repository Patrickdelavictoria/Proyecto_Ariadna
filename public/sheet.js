// Ficha del personaje (sistema de reglas de Maple), catálogo del DM y razas.
let library,sheets={},page='mesa',selected=1,bookKey='',catalogTab='personajes'
const STATS=['FUE','CON','AGI','DES','INT','SAB','CAR']
const STAT_NAMES={FUE:'Fuerza',CON:'Constitución',AGI:'Agilidad',DES:'Destreza',INT:'Inteligencia',SAB:'Sabiduría',CAR:'Carisma'}
const CATALOG_ORDER=['FUE','AGI','DES','CON','INT','SAB','CAR']
const DERIVED=[['PV','Vida'],['PMA','Maná'],['PE','Energía'],['ATKF','Ataque físico'],['ATKM','Ataque mágico'],['DEFF','Defensa física'],['DEFM','Defensa mágica'],['ESQ','Esquiva'],['PREF','Precisión física'],['PREM','Precisión mágica'],['INI','Iniciativa'],['PA','PA por ronda'],['PM','PM por ronda'],['HAB','Habilidades equipables']]
const SLOT_GROUPS=[['Cabeza',[['casco','Casco'],['cara','Facial']]],['Cuerpo',[['armadura','Armadura'],['capa','Capa'],['hombro_i','Hombrera izq.'],['hombro_d','Hombrera der.'],['guantes','Guantes'],['cinturon','Cinturón'],['piernas','Piernas'],['botas','Botas']]],['Armas',[['mano1','Mano 1'],['mano2','Mano 2']]],['Joyería',[...Array.from({length:8},(_,i)=>['anillo'+(i+1),'Anillo '+(i+1)]),['pulsera1','Pulsera 1'],['pulsera2','Pulsera 2']]],['Especiales',[['foco','Foco / grimorio'],...Array.from({length:5},(_,i)=>['reliquia'+(i+1),'Reliquia '+(i+1)]),...Array.from({length:5},(_,i)=>['talisman'+(i+1),'Talismán '+(i+1)]),...Array.from({length:3},(_,i)=>['especial'+(i+1),'Especial '+(i+1)])]]]
const raceOf=k=>library?.races?.find(r=>r.id===k)
const pic=n=>!n?'':n.startsWith('/')?n:n.startsWith('up-')?'/banner/'+n:'/lore/'+n
const num=v=>Math.round(v*100)/100
const dirty=new Set()
function changePage(p,n){
 if(world.active)world.navigate(p)
 if(n)selected=n
 page=p;bookKey='';dirty.clear()
 $('notice').textContent=''
 showBook()
 if(typeof updateSound==='function')updateSound({})
}
function showBook(){
 world.update()
 if(!director&&['audit','races','places','catalog'].includes(page))page='mesa'
 if(page==='gacha'&&!gachas.length&&!director||page==='map'&&!director)page='mesa'
 if(page==='fight'&&!fights.length&&!director)page='mesa'
 const mesa=page==='mesa'
 $('view').hidden=document.querySelector('.hero').hidden=!mesa
 $('book').hidden=mesa
 for(const el of $('tabs').children)el.className=el.dataset.page===page?'chosen':''
 if(mesa||!library){$('book').replaceChildren();bookKey='';return}
 if(page==='audit'){openAudit();return}
 if(page==='places'){openPlaces();return}
 if(page==='fight'){openFights();return}
 if(page==='catalog'){openCatalog();return}
 if(page==='gacha'){openGachas();return}
 if(page==='map'){openMap();return}
 if(page==='npcs'){openNpcs();return}
 const n=director?selected:seat,s=sheets[n]
 if(!s||director&&!assigned.includes(n)){$('book').innerHTML='<article>Los jugadores aparecerán aquí cuando acepten su invitación.</article>';bookKey='';return}
 const key=[seat,page,n,s.rev,assigned.join(),roster.map(x=>x.username).join(),s.director,JSON.stringify(templates?.map(t=>t.seat)),fights.map(f=>f.status).join()].join('/')
 if(bookKey===key)return
 const same=bookKey.startsWith([seat,page,n].join('/')+'/')
 const keep=same?[...$('book').querySelectorAll('input,select,textarea')].filter(el=>el.id&&dirty.has(el.id)).map(el=>[el.id,el.value]):[]
 if(!same)dirty.clear()
 bookKey=key
 const filtro=same&&mochila.estado($('book'))
 const grupo=same&&$('grupoHabilidad')?.value
 $('book').innerHTML=renderSheet(n,s)
 mochila.restaurar($('book'),filtro)
 if(grupo&&$('grupoHabilidad')){$('grupoHabilidad').value=grupo;filtrarHabilidades(grupo)}
 mountChibiCards()
 for(const [id,v] of keep)if($(id))$(id).value=v
}
document.addEventListener('input',e=>{if(e.target.closest?.('#book')&&e.target.id)dirty.add(e.target.id)})
const inFight=n=>fights.some(f=>['combat','loot'].includes(f.status)&&f.fighters.some(x=>x.seat===n))
// Explica por qué no se puede hacer algo mientras dura una pelea (el servidor lo rechazaría igual).
function fightBusy(n){
 const f=fights.find(f=>['combat','loot'].includes(f.status)&&f.fighters.some(x=>x.seat===n))
 if(f)$('notice').textContent=f.status==='loot'?'Primero recoge el botín de «'+f.name+'» en «Pelea».':'Estás en la pelea «'+f.name+'». Pulsa «Ir a la pelea» para terminarla, o pide a tu DM que la cierre.'
 return!!f
}
function bar(cur,max,color,label){
 const pct=max?Math.max(0,Math.min(100,cur/max*100)):0
 return `<div class="stat"><div class="row"><span>${label}</span><b>${cur} / ${max}</b></div><div class="bar"><div style="width:${pct}%;background:${color}"></div></div></div>`
}
function filtrarHabilidades(grupo){
 let total=0
 for(const fila of $('ficha-destrezas').querySelectorAll('[data-habilidad]')){
  fila.hidden=!!grupo&&!fila.dataset.habilidad.split(' ').includes(grupo)
  if(!fila.hidden)total++
 }
 $('sinCoincidencia').hidden=total>0
}
function renderSheet(n,s){
 const d=s.derived,busy=inFight(n),offer=s.offer?.length>0
 const sum=k=>s.bonos.reduce((t,b)=>t+(b.stat===k?b.val:0),0)
 const gear=(s.bonosEquipo||[])
 const total=k=>d[k]
 return `<div class="row"><h1>${esc(s.name||nameOf(n))}</h1>${director?'<select aria-label="Ficha del jugador" onchange="changePage(\'sheet\',+this.value)">'+assigned.map(k=>'<option value="'+k+'" '+(k===n?'selected':'')+'>'+esc(playerLabel(k))+'</option>').join('')+'</select>':''}</div>
 ${busy?'<p class="warn">En pelea: cambiar una pieza de equipo cuesta 1 PA y solo en tu turno. Los consumibles se usan desde el panel de pelea; las recetas esperan.</p>':''}
 ${s.creacion?creation.render(s):''}${survival(s,busy)}
 ${offer?`<section class="offer"><small>Elección única · Fuera de la narración</small><h2>Elige una de tus cinco razas</h2><p>Estas opciones se conservan al salir. La elección es permanente para esta ficha.</p><div class="cards">${s.offer.map(k=>card(raceOf(k),true)).join('')}</div></section>`:''}
 <nav class="fichaSaltos" aria-label="Secciones de la ficha">${[['perfil','Personaje'],['atributos','Estadísticas'],['destrezas','Habilidades'],['equipo','Equipo'],['objetos','Inventario']].map(([id,l])=>`<button type="button" onclick="document.getElementById('ficha-${id}').scrollIntoView({block:'start'})">${l}</button>`).join('')}</nav>
 <div class="grid sheet2"><section>
 <article id="ficha-perfil" class="hero2">${s.img?'<img class="portrait" alt="" src="'+pic(s.img)+'">':'<div class="portrait none">'+esc((s.name||'?')[0])+'</div>'}<div class="who">
 <small>${esc(nameOf(n))}${s.jugador?' · de '+esc(s.jugador):''}</small><h2>${esc(s.name||'Personaje sin nombre')}</h2>
 <div class="chips">${[s.raza||(s.razaElegida?'Humano · será '+(raceOf(s.razaElegida)?.name||'otra raza'):'Sin raza'),'Nivel '+s.nivel,s.altura&&s.altura+' cm',s.peso&&s.peso+' kg',s.raiz,s.clases].filter(Boolean).map(x=>'<span>'+esc(x)+'</span>').join('')}</div>${rootNote(s.raiz)}
 ${bar(s.xp,s.xpMax,'var(--y)','Experiencia')}${bar(s.cur.pv,s.max.pv,'#d9534f','Vida (PV)')}${bar(s.cur.pma,s.max.pma,'#4a90d9','Maná')}${bar(s.cur.pe,s.max.pe,'#e0b23a','Energía')}
 <div class="row muted"><span title="${s.dinero} en cobre">Dinero: ${coinText(s.dinero)}</span><span>${s.dead?'<b class="down">A 0 PV</b>':''}</span></div></div></article>
 ${chibiCard(n,s)}
 ${s.puntosLibres>0?`<article class="call"><h2>Puntos libres: ${s.puntosLibres}</h2><p class="muted">Asigna cada punto a una estadística (+1 permanente).</p><div class="row">${STATS.map(k=>`<button onclick="if(confirm('¿Asignar 1 punto a ${STAT_NAMES[k]}?'))modify('assign',{stat:'${k}'})">${STAT_NAMES[k]}</button>`).join('')}</div></article>`:''}
 ${(s.pendientes||[]).length?`<article class="call"><h2>Habilidad pendiente</h2>${s.pendientes.map(p=>`<p>${esc(p.nombre)}${p.raza?' · raza '+esc(p.raza):''}. ${director?(p.libro?'Registra aquí lo que aprende.':'Diseña la habilidad con el jugador y regístrala aquí.'):p.libro?'El DM registrará lo que aprendes.':'El DM diseñará contigo la habilidad.'}</p>${director?`<input id="gn_${p.id}" placeholder="Nombre de la habilidad" maxlength="80" aria-label="Nombre de la habilidad" style="width:100%"><div class="row"><label>PA<input type="number" id="gp_${p.id}" value="1" min="0"></label><label>Energía<input type="number" id="ge_${p.id}" value="0" min="0"></label><label>Maná<input type="number" id="gm_${p.id}" value="0" min="0"></label></div><textarea id="gd_${p.id}" maxlength="1000" placeholder="Qué hace, alcance, usos por combate…"></textarea><button class="primary" onclick="grantAbility('${p.id}')">Otorgar habilidad</button>`:''}`).join('')}</article>`:''}
 ${director?dmPanel(n,s):''}
 <article id="ficha-atributos"><h2>Estadísticas</h2><table class="stats"><tr><th></th><th>Base</th><th>Bonos</th><th>Total</th></tr>${STATS.map(k=>'<tr><td title="'+STAT_NAMES[k]+'">'+STAT_NAMES[k]+'</td><td>'+s.stats[k]+'</td><td>'+(total(k)-s.stats[k]>=0?'+':'')+num(total(k)-s.stats[k])+'</td><td><b>'+num(total(k))+'</b></td></tr>').join('')}</table>
 <div class="traits">${DERIVED.map(([k,l])=>'<div>'+l+'<b>'+num(d[k]??0)+'</b></div>').join('')}</div>
 ${s.bonos.length?'<details><summary>Origen de los bonos</summary>'+s.bonos.map(b=>'<div class="gear row"><span>'+esc(b.src)+'</span><span>'+b.stat+' '+(b.val>0?'+':'')+b.val+'</span></div>').join('')+'</details>':''}
 ${[['Rasgos',s.rasgos],['Descripción',s.desc],['Notas',s.notas],['Secuelas',s.secuelas],['Aliados',s.aliados],['Resistencias',s.res],['Debilidades',s.deb],['Inmunidades',s.inm]].filter(([,v])=>v).map(([l,v])=>'<small>'+l+'</small><p>'+esc(v)+'</p>').join('')}</article>
 <article id="ficha-destrezas"><h2>Habilidades</h2><p class="muted">Equipadas ${s.abEquip.length} de ${Math.floor(d.HAB||6)}. Las equipadas se pueden usar en pelea; siempre queda el golpe básico.</p>${s.abilities.length?`<select id="grupoHabilidad" aria-label="Filtrar habilidades" onchange="filtrarHabilidades(this.value)"><option value="">Todas las habilidades</option><option value="equipada">Equipadas</option><option value="disponible">Sin equipar</option><option value="activa">Activas</option><option value="pasiva">Pasivas</option></select><p id="sinCoincidencia" hidden>Sin habilidades en este grupo.</p>`:''}
 ${s.abilities.map(a=>`<div class="gear" data-habilidad="${a.equipped?'equipada':'disponible'} ${a.pasiva?'pasiva':'activa'}"><div class="row"><b>${sellos.icono(a)}${esc(a.name)}</b>${(director||!busy)?`<button onclick="modify('ability',{id:'${a.id}'})">${a.equipped?'Desequipar':'Equipar'}</button>`:''}</div><p class="muted">${a.pasiva?'Pasiva':esc(a.tipo)} · ${[a.pa&&a.pa+' PA',a.mana&&a.mana+' maná',a.en&&a.en+' energía',a.recarga&&'recarga '+a.recarga+' t',a.usos&&a.usos+'/combate',a.dias&&(a.por_dia||1)+(a.dias>1?' cada '+a.dias+' días':'/día'),a.aprendida&&'aprendida, '+a.eficacia+' % de eficacia'].filter(Boolean).join(' · ')||'sin coste'}${a.base&&a.base!=='0'?' · daño base '+esc(a.base):''}${a.equipped?' · <b>equipada</b>':''}</p><details><summary>Descripción</summary><p>${esc(a.desc||'')}</p>${a.nota?'<p class="muted">Para el DM: '+esc(a.nota)+'</p>':''}</details></div>`).join('')||'<p class="muted">Sin habilidades propias.</p>'}</article>
 ${structures(s,busy)}${racePanel(s,busy)}
 ${s.recetas.length?`<article><h2>Recetas</h2>${s.recetas.map(r=>`<div class="gear"><div class="row"><b>${esc(r.nombre)}</b>${busy?'':`<button onclick="modify('craft',{recipe:${r.id}})">Fabricar</button>`}</div><p class="muted">${r.ingredientes.map(g=>esc(g.objeto)+' ×'+g.cant).join(' + ')} → ${esc(r.resultado.objeto)} ×${r.resultado.cant}</p></div>`).join('')}</article>`:''}
 <article><h2>Actividad de la ficha</h2>${s.log.map(x=>'<div class="gear">'+esc(x.message)+'<div class="muted">'+nameOf(x.actor)+' · '+new Date(x.created).toLocaleString('es-MX')+'</div></div>').join('')||'<p class="muted">Sin cambios registrados.</p>'}</article></section>
 <section><article id="ficha-equipo"><h2>Equipo</h2>${SLOT_GROUPS.map(([g,slots])=>{const used=slots.filter(([k])=>s.equip[k]);return '<small>'+g+'</small><div class="slots">'+(g==='Joyería'||g==='Especiales'?used:slots).map(([k,l])=>{const it=s.inv.find(i=>i.uid===s.equip[k]);return '<div class="slot'+(it?' on':'')+'" title="'+esc(l)+'">'+(it?'<button type="button" class="objVer" aria-label="Detalles de '+esc(it.nombre).replaceAll('"','&quot;')+'">'+mochila.imagen(it)+'</button><template>'+mochila.detalles(it)+'</template>':'')+'<span>'+esc(l)+'</span><b>'+(it?esc(it.nombre):'—')+'</b>'+(it&&(!busy||!director)?'<button onclick="gear(\'unequip\',{slot:\''+k+'\'})">Quitar</button>':'')+'</div>'}).join('')+(g==='Joyería'||g==='Especiales'?(used.length?'':'<span class="muted">Vacío</span>'):'')+'</div>'}).join('')}</article>
 <article id="ficha-objetos"><h2>Inventario</h2>${mochila.lista(s,busy)}</article></section></div>`
}
function itemRow(s,it,busy,extra=''){
 const equipped=Object.values(s.equip).includes(it.uid)
 const b=[]
 if(it.id==='apple'&&!director&&!s.raza&&!s.offer.length)b.push(`<button class="primary" onclick="modify('apple')">Usar manzana</button>`)
 if(it.id==='lamp'&&!director)b.push(`<button onclick="modify('light')">${s.lit?'Apagar':'Encender'}</button>`)
 if((!busy||!director)&&it.slot&&!equipped)b.push(`<button onclick="gear('equip',{uid:'${it.uid}'})">Equipar</button>`)
 if(!busy&&it.libro)b.push(`<button class="primary" onclick="modify('use',{uid:'${it.uid}'})">Leer y aprender</button>`)
 else if(!busy&&(it.consumible||it.efecto&&!it.efecto.reroll)&&it.id!=='apple')b.push(`<button onclick="modify('use',{uid:'${it.uid}'})">Usar</button>`)
 if(!busy&&it.suerte&&equipped)b.push(s.suerte?'<span class="muted">Activo: +'+s.suerte+' en tu próximo contenedor</span>':it.quedan===0?'<span class="muted">Sin usos</span>':`<button class="primary" onclick="modify('suerte',{uid:'${it.uid}'})">Activar (+${it.suerte})</button>`)
 if(!busy&&(it.almacen||it.material&&hasRace(s,'RAC-RAKUN-PAS-002')))b.push(`<button onclick="modify('almacen',{uid:'${it.uid}'})">${it.almacen?'Sacar del almacén':'Guardar en el almacén'}</button>`)
 if(director&&!busy)b.push(`<button onclick="takeItem('${it.uid}',${it.cant})">Retirar</button>`)
 if(equipped&&(!busy||!director)){
  const slot=Object.keys(s.equip).find(k=>s.equip[k]===it.uid)
  if(SLOT_GROUPS.some(([,slots])=>slots.some(([k])=>k===slot)))b.push(`<button onclick="gear('unequip',{slot:'${slot}'})">Quitar</button>`)
 }
 return mochila.fila(it,equipped,b.join('')+extra)
}
function dmPanel(n,s){
 const tpl=templates||[],free=tpl.filter(t=>t.seat===null)
 const raceOptions=(library.races||[]).map(r=>'<option value="'+r.id+'">'+esc(r.name)+'</option>').join('')
 const items=(library.items||[]).filter(i=>i.id).sort((a,b)=>a.nombre.localeCompare(b.nombre))
 return `<article><small>Dirección · ${nameOf(seat)}</small><h2>Editar personaje</h2>
 <div class="row"><label>Nombre<input style="width:min(260px,100%)" id="charName" maxlength="48" value="${esc(s.name||'')}"></label></div>
 <div class="row">${[['pv','PV',s.max.pv],['pma','Maná',s.max.pma],['pe','Energía',s.max.pe]].map(([k,l,m])=>`<label>${l} (máx. ${m})<input type="number" min="0" max="${m}" id="cur_${k}" value="${s.cur[k]}"></label>`).join('')}</div>
 <label for="notes">Notas privadas de dirección</label><textarea id="notes" maxlength="2000" placeholder="Pistas, pendientes y continuidad…">${esc(s.notes||'')}</textarea>
 <p class="muted">Solo las ve el DM asignado. Si cambia el director, las recibe su sucesor.</p>
 <div class="row"><button onclick="modify('rest')">Descanso completo</button><label>Dormir, recupera %<input type="number" id="sleepPct" min="1" max="100" value="25"></label><button onclick="sleep()">Dormir</button><button class="primary" onclick="saveProfile()">Guardar cambios</button></div>
 ${s.mascota?`<div class="row"><span>Le acompaña <b>${esc(s.mascota.nombre)}</b> · Nivel ${s.mascota.nivel}${s.mascota.herida>Date.now()?' · herida':''}</span><button onclick="freePet()">Soltar</button></div>`:''}
 <hr><h2>Progreso</h2><div class="row"><label>Experiencia<input type="number" id="xpAmount" step="10" value="50"></label><button onclick="giveXp()">Otorgar XP</button><label>Dinero (cobre)<input type="number" id="moneyAmount" value="100"></label><button onclick="giveMoney()">Sumar</button></div>
 <p class="muted">Sube de nivel al llegar a ${s.xpMax} XP. ${s.raza?'El bono racial de '+esc(s.raza)+' se aplica con el botón cuando corresponda.':''}</p>
 <div class="row">${s.raza?`<button onclick="if(confirm('¿Aplicar otro avance del bono racial de ${esc(s.raza)}?'))modify('raceStep')">Aplicar bono racial</button>`:`<select id="raceSel" aria-label="Raza">${raceOptions}</select><button onclick="setRace()">Asignar raza</button>`}</div>
 ${gachas.length?`<hr><h2>Vales de gacha</h2><div class="row"><select id="valeG" aria-label="Gacha">${gachas.map(g=>'<option value="'+g.id+'">'+esc(g.name)+' · tiene '+(s.vales?.[g.id]||0)+'</option>').join('')}</select><input type="number" id="valeN" value="1" aria-label="Vales"><button onclick="giveVales()">Dar vales</button></div>`:''}
 <hr><h2>Dar objeto</h2><div class="row"><select id="giveItem" aria-label="Objeto" style="max-width:100%">${items.map(i=>'<option value="'+i.id+'">'+esc(i.nombre)+' · '+esc(i.rareza||'')+'</option>').join('')}</select><input type="number" id="giveCant" min="1" value="1" aria-label="Cantidad"><button onclick="giveItem()">Dar</button></div>
 ${(library.recipes||[]).length?`<div class="row"><select id="teachSel" aria-label="Receta">${library.recipes.map(r=>'<option value="'+r.id+'">'+esc(r.nombre)+'</option>').join('')}</select><button onclick="modify('teach',{recipe:+$('teachSel').value})">Enseñar receta</button></div>`:''}
 <hr><h2>Estadísticas base</h2><div class="row">${STATS.map(k=>`<label>${k}<input type="number" min="0" id="st_${k}" value="${s.stats[k]}"></label>`).join('')}</div><button onclick="saveStats()">Guardar estadísticas</button>
 ${s.template?'':`<hr><h2>Personaje del grupo</h2><p class="muted">Asigna a esta plaza una de las hojas importadas del proyecto de Maple. Sustituye la ficha actual (se conservan las notas y el nivel del mundo).</p>${free.length?`<div class="row"><select id="tplSel" aria-label="Personaje">${free.map(t=>'<option value="'+t.id+'">'+esc(t.name)+(t.jugador?' · de '+esc(t.jugador):'')+'</option>').join('')}</select><button onclick="adopt()">Asignar</button></div>`:'<p class="muted">Todas las hojas ya están asignadas.</p>'}`}
 ${s.notes&&/sin confirmar/.test(s.notes)?'':''}</article>`
}
// A 0 PV: hasta cinco intentos de 1d100. El servidor decide; aquí se ve qué hace falta.
const SURVIVE=[90,80,70,60,50]
// Qué potencia la raíz espiritual (el cálculo está en pasivaRaiz, src/creacion.js).
function rootNote(t){const l=/\(([^)]+)\)/.exec(t||'')?.[1];return /^\s*nula/i.test(t||'')?'<p class="muted">Raíz espiritual: tu daño sin elemento se duplica.</p>':l?'<p class="muted">Raíz espiritual: se duplica tu daño de '+esc(l)+'.</p>':''}
function survival(s,busy){
 if(s.muerto)return `<article class="call"><h2>Muerte definitiva</h2><p>${director?'Puedes empezar una ficha nueva para esta plaza; conserva sus objetos Error404.':'Tu personaje no sobrevivió al quinto intento. Habla con tu DM para crear otro.'}</p>${director?`<button onclick="if(confirm('¿Empezar una ficha nueva? La actual queda en el historial.'))modify('nuevaFicha')">Empezar ficha nueva</button>`:''}</article>`
 if(!s.dead||busy)return ''
 const n=s.intentos||0
 return `<article class="call"><h2>Entre la vida y la muerte</h2><p>Intento ${n+1} de 5: necesitas <b>${SURVIVE[n]} o más</b> en 1d100. ${n<4?'Si falla, queda una secuela permanente.':'Si falla, es la muerte definitiva.'}</p><button class="primary" onclick="if(confirm('¿Hacer la tirada de supervivencia?'))modify('sobrevivir')">Tirar 1d100</button></article>`
}
// Almacén Estructural de los Rakun. El DM registra lo que construye; el jugador las saca en pelea con Ladrillo Dorado.
const hasRace=(s,c)=>(s.abilities||[]).some(a=>((a.codigo||'')+(a.desc||'')).includes(c))
function structures(s,busy){
 if(!hasRace(s,'RAC-RAKUN-PAS-002'))return ''
 const kept=s.inv.filter(i=>i.almacen)
 const l=s.estructuras||[]
 return `<article><h2>Estructuras · ${l.length} de 8</h2>${l.map(t=>`<div class="gear"><div class="row"><b>${esc(t.nombre)}</b>${director&&!busy?`<button onclick="if(confirm('¿Quitar esta estructura?'))modify('estructura',{quitar:'${t.id}'})">Quitar</button>`:''}</div><p class="muted">${t.viva?'Viva · '+t.vida+' PV al terminar su última pelea':'Sin animar · '+t.max+' PV propios'}${t.defensa?' · resistencia '+t.defensa:''}</p></div>`).join('')||'<p class="muted">Ninguna todavía. El DM la registra cuando la construyes.</p>'}
 ${director&&!busy&&l.length<8?`<div class="row"><label>Nombre<input id="estName" maxlength="40"></label><label>Vida original<input type="number" id="estPv" min="1" value="100"></label><label>Resistencia original<input type="number" id="estDef" min="0" value="0"></label><button onclick="addStructure()">Guardar estructura</button></div><p class="muted">Escribe los valores originales: Ingeniería Reforzada los triplica.</p>`:''}
 <h2>Materiales · ${kept.length} de 50</h2>${kept.map(it=>itemRow(s,it,busy)).join('')||'<p class="muted">Vacío. Guarda aquí materiales y herramientas desde tu inventario.</p>'}</article>`
}
// Lo que algunas razas llevan fuera de la pelea: estados que duran días, colas de Kitsune y monstruos del Hobbit.
// El DM tira aquí rastreo y detección (Inu y Usagi multiplican) y aplica la mordida del Kōmori.
function racePanel(s,busy){
 const has=c=>hasRace(s,c),out=[]
 const st=(s.st||[]).map((x,i)=>[x,i]).filter(([x])=>x.caduca>Date.now())
 if(st.length)out.push('<small>Estados que duran días</small>'+st.map(([x,i])=>`<div class="gear row"><span>${esc(x.nombre)} · hasta ${new Date(x.caduca).toLocaleString('es-MX')}</span>${director?`<button onclick="if(confirm('¿Quitar este estado?'))modify('quitarEstado',{nombre:sheets[selected].st[${i}].nombre})">Quitar</button>`:''}</div>`).join(''))
 if(has('RAC-KITSUNE-PAS-002'))out.push('<small>Colas</small><p>'+(s.reservas?.colas??1)+' de 9. Ganas otra cada 7 días.</p>')
 if(has('RAC-HOBBIT-ACT-002'))out.push('<small>Monstruos en el almacén</small>'+((s.monstruos||[]).map(m=>`<div class="gear row"><span>${esc(m.nombre)} · ${m.vida} de ${m.max} PV</span>${director&&!busy?`<button onclick="if(confirm('¿Sacarlo del almacén para siempre?'))modify('monstruo',{quitar:'${m.id}'})">Quitar</button>`:''}</div>`).join('')||'<p class="muted">Ninguno. Los que sobreviven a una pelea se guardan solos.</p>'))
 if(has('RAC-HAMUSUTA-PAS-002')){
  const t=(s.dualidad?.desde||0)+432e5,wait=t>Date.now()
  out.push(`<small>Personalidad</small><div class="row"><b>${s.dualidad?.mal?'Hámster del Mal':'Adorable'}</b>${busy||wait?'':`<button onclick="if(confirm('¿Cambiar de personalidad? Dura 12 horas.'))modify('dualidad')">Cambiar a ${s.dualidad?.mal?'adorable':'Hámster del Mal'}</button>`}</div>${wait?'<p class="muted">Puedes volver a cambiar el '+new Date(t).toLocaleString('es-MX')+'</p>':''}`)
 }
 if(director&&!busy){
  if(has('RAC-HAMUSUTA-PAS-001'))out.push(`<div class="row"><button onclick="modify('boton')">Tirar ante un botón (1d10)</button></div>`)
  out.push(`<small>Tiradas del DM</small><div class="row"><button onclick="modify('tirada',{tipo:'rastreo'})">Tirar rastreo (1d100)</button><button onclick="modify('tirada',{tipo:'deteccion'})">Tirar detección (1d100)</button></div>`)
  if(has('RAC-KOMORI-PAS-001'))out.push(`<div class="row"><label>PV que extrae al morder<input type="number" id="biteN" min="1" value="5"></label><button onclick="modify('morder',{extrae:Number($('biteN').value)})">Morder</button></div><p class="muted">Recupera 2 PV por cada 5. Lo que pierde la víctima se ajusta en su ficha.</p>`)
 }
 return out.length?'<article><h2>Raza</h2>'+out.join('')+'</article>':''
}
function addStructure(){modify('estructura',{nombre:$('estName').value,pv:Number($('estPv').value),defensa:Number($('estDef').value)})}
function sleep(){const pct=Number($('sleepPct').value);if(!Number.isInteger(pct)||pct<1||pct>100){$('notice').textContent='Escribe un porcentaje entre 1 y 100.';return}modify('dormir',{pct})}
// Equiparse: libre fuera de combate; en tu turno de pelea cuesta 1 PA.
function gear(op,args){
 const n=director?selected:seat,f=fights.find(x=>x.status==='combat'&&x.fighters.some(y=>y.seat===n&&!y.fled))
 if(!f)return modify(op,args)
 if(f.fighters.find(x=>x.fid===f.turn)?.seat!==n){$('notice').textContent='En pelea solo puedes cambiar de equipo en tu turno.';return}
 fightAct(f.id,{op:'gear',accion:op,...args})
}
function modify(op,args={}){
 const player=director?selected:seat
 if(op==='apple'&&!confirm(sheets[seat].razaElegida?'¿Comer la manzana? Dejarás de ser humano y tomarás la raza «'+(raceOf(sheets[seat].razaElegida)?.name||'')+'» para siempre.':'¿Comer la manzana? Saldrán cinco razas para elegir y quedarán guardadas.'))return
 dirty.clear()
 return sync({kind:'sheet',player,rev:sheets[player].rev,op,...args})
}
function pick(race){if(confirm('¿Elegir '+raceOf(race).name+' definitivamente?'))modify('choose',{race})}
// La criatura que domesticó el jugador (src/mascotas.js). Él la suelta desde Godot.
async function freePet(){
 const {nombre}=sheets[selected].mascota
 if(!confirm('¿Soltar a su '+nombre+'? Vuelve a ser libre donde esté.'))return
 try{await mesa({kind:'mascota',op:'soltar',player:selected});$('notice').textContent=nombre+' vuelve a ser libre.';live.refresh()}
 catch(e){$('notice').textContent=e.message}
}
function giveVales(){const n=Number($('valeN').value),g=gachas.find(x=>x.id===+$('valeG').value);if(!Number.isInteger(n)||!n||!g){$('notice').textContent='Cantidad de vales inválida.';return}modify('vales',{gacha:g.id,amount:n,gachaName:g.name})}
function giveXp(){const amount=Number($('xpAmount').value);if(!Number.isInteger(amount)||!amount){$('notice').textContent='Escribe una cantidad entera distinta de cero.';return}modify('xp',{amount})}
function giveMoney(){const amount=Number($('moneyAmount').value);if(!Number.isInteger(amount)||!amount){$('notice').textContent='Escribe una cantidad entera distinta de cero.';return}modify('money',{amount})}
function grantAbility(pid){const v=k=>$(k+pid).value,name=v('gn_').trim();if(!name){$('notice').textContent='La habilidad necesita un nombre.';return}modify('grant',{pendiente:pid,name,desc:v('gd_'),pa:Number(v('gp_')),en:Number(v('ge_')),mana:Number(v('gm_'))})}
function giveItem(){const it=Number($('giveItem').value)||$('giveItem').value;modify('give',{item:it,cant:Number($('giveCant').value)})}
function takeItem(uid,max){const n=max>1?Number(prompt('¿Cuántos retirar? (máximo '+max+')','1')):1;if(Number.isInteger(n)&&n>=1&&n<=max)modify('take',{uid,cant:n})}
function setRace(){const r=raceOf($('raceSel').value);if(r&&confirm('¿Asignar la raza '+r.name+'? Suma su bono inicial.'))modify('race',{race:r.id})}
function adopt(){const t=templates.find(x=>x.id===+$('tplSel').value);if(t&&confirm('¿Asignar '+t.name+' a '+nameOf(selected)+'? Sustituye la ficha actual.'))modify('adopt',{template:t.id})}
function saveStats(){const stats=Object.fromEntries(STATS.map(k=>[k,Number($('st_'+k).value)]));modify('stats',{stats})}
function saveProfile(){
 const s=sheets[selected],vals=['pv','pma','pe'].map(k=>Number($('cur_'+k).value))
 if(!vals.every(Number.isInteger)){$('notice').textContent='PV, maná y energía deben ser enteros.';return}
 modify('profile',{name:$('charName').value,notes:$('notes').value,pv:vals[0],pma:vals[1],pe:vals[2],previous:{pv:s.cur.pv,pma:s.cur.pma,pe:s.cur.pe}})
}
function card(r,choose){
 const bonus=CATALOG_ORDER.map((k,i)=>[k,r.bonus[i]]).filter(([,v])=>v)
 return `<article><img class="retro" loading="lazy" width="144" height="144" src="/media/vistas/${ea(r.id.replace('_','-'))}.png" alt="${ea(r.name)}"><small>Bono racial · +8</small><h2>${esc(r.name)}</h2><div class="chips">${bonus.map(([k,v])=>'<span title="'+STAT_NAMES[k]+'">'+k+' +'+v+'</span>').join('')}</div><span class="muted">${choose?'Opción de tu manzana':'Razas jugables · pág. '+r.page}</span>${choose?`<button onclick="pick('${r.id}')">Elegir ${esc(r.name)}</button>`:''}</article>`
}

// ---------- catálogo (solo dirección) ----------
function openCatalog(){
 const key=['catalog',catalogTab,library.version,JSON.stringify(templates?.map(t=>t.seat))].join('/')
 if(bookKey===key)return
 bookKey=key
 const tabs=[['personajes','Personajes'],['bestiario','Bestiario'],['objetos','Objetos'],['recetas','Recetas'],['botin','Contenedores'],['chibi','Chibi'],['sonido','Sonido'],['reglas','Reglas'],['razas','Razas']]
 const head=`<small>Dirección · Lore del grupo</small><h1>Catálogo</h1><p class="muted">Importado del proyecto de Maple (${esc(library.version.split('/')[1]||'')}). Los DM pueden crear, editar y borrar objetos, criaturas, recetas, contenedores y reglas; lo original siempre se puede restaurar. Los jugadores solo ven lo que tienen o encuentran.</p><div class="subtabs">${tabs.map(([k,l])=>'<button class="'+(k===catalogTab?'chosen':'')+'" onclick="catalogTab=\''+k+'\';bookKey=\'\';openCatalog()">'+l+'</button>').join('')}</div>`
 let body=''
 if(catalogTab==='personajes')body='<div class="cards">'+templates.map(t=>`<article class="tpl">${t.img?'<img alt="" src="'+pic(t.img)+'">':''}<h2>${esc(t.name)}</h2><span class="muted">${t.jugador?'de '+esc(t.jugador)+' · ':''}${esc(t.raza||(t.razaSugerida?'¿'+t.razaSugerida+'? (tirada)':'sin raza'))} · Nivel ${t.nivel}</span><b>${t.seat?'Asignado a '+nameOf(t.seat):'Sin asignar'}</b></article>`).join('')+'</div><p class="muted">Para asignar uno, abre la ficha de la plaza en «Mis jugadores».</p>'
 if(catalogTab==='bestiario')body='<button class="primary" onclick="edOpen(\'creature\')">Nueva criatura</button><div class="cards">'+library.creatures.map(c=>`<article class="tpl">${c.img?'<img alt="" src="'+pic(c.img)+'">':''}<small>${esc(c.tipo||'')} · Nivel ${c.nivel} · ${esc(c.clasificacion||'')}</small><h2>${esc(c.nombre)} ${edBadge(c.edit)}</h2>${c.apodo?'<span class="muted">'+esc(c.apodo)+'</span>':''}<div class="chips">${STATS.map(k=>'<span>'+k+' '+c.stats[k]+'</span>').join('')}</div><details><summary>Detalles</summary><p>${esc(c.descripcion||'')}</p><p><b>Habilidades:</b> ${esc(c.habilidades.join(', ')||'golpe básico')}</p><p><b>Botín:</b> ${c.loot.map(l=>esc(l.objeto)+' ('+l.probabilidad+'%)').join(', ')||'ninguno'}</p>${c.comportamiento?.en_combate?'<p><b>En combate:</b> '+esc(c.comportamiento.en_combate)+'</p>':''}</details><button onclick="edOpen('creature',${c.id})">Editar</button></article>`).join('')+'</div>'
 if(catalogTab==='objetos')body='<div class="row"><input type="search" id="itemSearch" placeholder="Buscar objeto…" oninput="filterItems()"><button class="primary" onclick="edOpen(\'item\')">Nuevo objeto</button></div><div id="itemList"></div>'
 if(catalogTab==='recetas')body='<button class="primary" onclick="edOpen(\'recipe\')">Nueva receta</button>'+(library.recipes.map(r=>`<article><div class="row"><h2>${esc(r.nombre)} ${edBadge(r.edit)}</h2><button onclick="edOpen('recipe',${r.id})">Editar</button></div><p>${r.ingredientes.map(g=>esc(g.objeto)+' ×'+g.cant).join(' + ')} → ${esc(r.resultado.objeto)} ×${r.resultado.cant}</p>${r.notas?'<p class="muted">'+esc(r.notas)+'</p>':''}</article>`).join('')||'<p>Sin recetas.</p>')
 if(catalogTab==='botin')body='<p class="muted">Contenedores que el DM pone en el mapa. Un jugador junto a uno paga su coste y tira d100.</p><button class="primary" onclick="edOpen(\'loot\')">Nuevo contenedor</button><div class="cards">'+library.loot.map(t=>`<article class="tpl"><h2>${esc(t.name)} ${edBadge(t.edit)}</h2><span class="muted">${esc(t.apparition||'')}${t.once?' · un solo uso':''}</span><p>${esc(t.description||'')}</p><details><summary>Probabilidades</summary>${t.summary.map(x=>'<div class="row"><span>'+esc(x.premio)+'</span><b>'+x.pct+' %</b></div>').join('')}${t.note?'<p class="muted small">'+esc(t.note)+'</p>':''}</details><button onclick="edOpen('loot','${t.key}')">Editar</button></article>`).join('')+'</div>'
 if(catalogTab==='chibi')body=!chibiKit?'<p>Cargando el juego de piezas…</p>':`${editorPlantillas()}<p class="muted">Piezas para armar los chibis de los jugadores. Son hojas de pixel art de 48 × 48 que dibujas en Clip Studio siguiendo la guía (docs/CHIBI.md) y subes aquí; los jugadores las eligen en su ficha. Un objeto puede cambiar el chibi al equiparse (campo «Se ve en el chibi» del objeto).</p><button class="primary" onclick="edOpen('piece')">Nueva pieza</button>`+chibiKit.slots.map(sl=>{const list=(library.pieces||[]).filter(p=>p.slot===sl.key);return list.length?`<h2>${esc(sl.label)}</h2><div class="cards pieces">${list.map(p=>`<article class="tpl"><canvas class="chibiPrev" data-piece="${ea(p.id)}"></canvas><h3>${esc(p.name)} ${edBadge(p.edit)}</h3><span class="muted small">${p.layers} capa(s)${p.razas.length?' · '+esc(p.razas.join(', ')):''}${p.usedBy.length?' · objeto: '+esc(p.usedBy.join(', ')):''}</span><button onclick="edOpen('piece','${ea(p.id)}')">Editar</button></article>`).join('')}</div>`:''}).join('')
 if(catalogTab==='sonido')body=soundAdmin()
 if(catalogTab==='reglas')body=`<p class="muted">Fórmulas de estadísticas y de combate. ${library.rules.edit.edited?'<b>Modificadas por un DM.</b>':'Son las originales de Maple.'}</p><button class="primary" onclick="edOpen('rules')">Editar reglas</button><div class="cards"><article><h2>Estadísticas</h2>${Object.entries(library.rules.formulas).map(([k,v])=>'<div class="gear rule"><small>'+esc(library.rules.help[k]||k)+' · '+k+'</small><code>'+esc(v)+'</code></div>').join('')}</article><article><h2>Combate</h2>${Object.entries(library.rules.rules).map(([k,v])=>'<div class="gear rule"><small>'+esc(library.rules.help[k]||k)+' · '+k+'</small><code>'+esc(v)+'</code></div>').join('')}</article></div>`
 if(catalogTab==='razas')body=`<p>Cada avance racial suma ocho puntos repartidos entre siete atributos.</p><div class="row"><input type="search" id="search" placeholder="Buscar raza…" aria-label="Buscar raza" oninput="filterRaces()"><select id="trait" aria-label="Filtrar por bonificación" onchange="filterRaces()"><option value="">Todos los atributos</option>${STATS.map(k=>'<option value="'+k+'">'+STAT_NAMES[k]+'</option>').join('')}</select><span id="total" class="muted"></span></div><div class="cards" id="results"></div>`
 $('book').innerHTML=head+body
 if(catalogTab==='objetos')filterItems()
 if(catalogTab==='chibi')for(const c of document.querySelectorAll('canvas[data-piece]')){const id=c.dataset.piece,sl=chibiKit.pieceMap[id]?.slot;chibiView(c,()=>sl&&{parts:{...chibiKit.default.parts,[sl]:id},colors:{...chibiKit.default.colors}},{dir:'derecha'})}
 if(catalogTab==='razas')filterRaces()
}
function filterItems(){
 const norm=x=>x.normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase(),q=norm($('itemSearch').value.trim())
 $('itemList').innerHTML=library.items.filter(i=>norm(i.nombre).includes(q)).map(i=>itemRow({equip:{},raza:'x',offer:[]},{...i,nombre:i.nombre,uid:'',cant:1},true,edBadge(i.edit)+'<button onclick="edOpen(\'item\','+JSON.stringify(i.id).replace(/"/g,"\'")+')">Editar</button>').replace(/<button[^>]*>Retirar<\/button>/,'').replace(' × 1</b>','</b>')).join('')
}
function filterRaces(){
 const norm=x=>x.normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase()
 const q=norm($('search').value.trim()),a=$('trait').value
 const rows=library.races.filter(r=>norm(r.name).includes(q)&&(a===''||r.bonus[CATALOG_ORDER.indexOf(a)]>0))
 $('total').textContent=rows.length+' de '+library.races.length
 $('results').innerHTML=rows.map(r=>card(r,false)).join('')||'<p>No hay coincidencias.</p>'
}
