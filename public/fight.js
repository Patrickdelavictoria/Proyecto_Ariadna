// Pantalla de peleas: creación (DM), modo táctico, modo declarado y botín.
let fights=[],templates=null,fightSel=null,fightKey=''
const ui={}
const hpBar=(cur,max,color)=>'<div class="bar thin"><div style="width:'+(max?Math.max(0,Math.min(100,cur/max*100)):0)+'%;background:'+color+'"></div></div>'
let battle=null
function openFights(){
 const f=fights.find(x=>x.id===fightSel)||fights.find(x=>x.status!=='end')||fights[0]
 if(f){battle||=new BattleScene();battle.set(f,placeImage(f.place))}
 const key=JSON.stringify([f?.id,f?.rev,f?.status,fights.length,assigned,director])
 const editing=document.activeElement?.closest?.('#book')&&/INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)
 if(fightKey===key&&bookKey==='fight')return
 if(editing&&bookKey==='fight'&&fightKey&&JSON.parse(fightKey)[0]===f?.id&&JSON.parse(fightKey)[1]===f?.rev)return
 for(const el of $('book').querySelectorAll('select[id],input[id]'))ui[el.id]=el.type==='checkbox'?el.checked:el.value
 fightKey=key;bookKey='fight'
 const list=fights.length>1?'<div class="subtabs">'+fights.map(x=>'<button class="'+(x.id===f?.id?'chosen':'')+'" onclick="fightSel='+x.id+';fightKey=\'\';openFights()">'+esc(x.name)+' · '+({combat:'en curso',loot:'botín',end:'terminada'}[x.status])+'</button>').join('')+'</div>':''
 $('book').innerHTML='<small>'+(director?'Dirección · Peleas':'Pelea')+'</small><h1>'+(f?esc(f.name):'Peleas')+'</h1>'+list+(f?'<div id="battleSlot"></div>'+renderFight(f):'')+(director?createForm(f):'')
 if(f)$('battleSlot').append(battle.el)
 for(const [id,v] of Object.entries(ui)){const el=$(id);if(el&&el.closest('#book')){if(el.type==='checkbox')el.checked=v;else if([...(el.options||[])].some(o=>o.value===v)||el.tagName==='INPUT')el.value=v}}
 if(f)for(const el of $('book').querySelectorAll('select[data-ab]'))fillTargets(f,el)
 if(f)armPicking(f)
}
function fighterCard(f,x){
 const turn=f.turn===x.fid&&f.status==='combat',d=f.mode==='declarada'&&f.declared.includes(x.fid)
 return `<div class="fighter${x.dead?' dead':''}${turn?' turn':''}">${x.img?'<img alt="" src="'+pic(x.img)+'">':'<div class="portrait none">'+esc(x.name[0])+'</div>'}<div><b>${esc(x.name)}</b>${x.seat?'<span class="muted"> · '+nameOf(x.seat)+'</span>':''}
 <div class="muted">PV ${x.pv}/${x.maxPv}${x.pma!==undefined?' · Maná '+x.pma+'/'+x.maxPma+' · Energía '+x.pe+'/'+x.maxPe:''}${x.pa!==undefined&&f.status==='combat'?' · PA '+x.pa+' · PM '+x.pm:''}</div>${hpBar(x.pv,x.maxPv,'#d9534f')}
 ${x.st.length?'<div class="chips">'+x.st.map(s=>'<span>'+esc(s)+'</span>').join('')+'</div>':''}${x.dead?'<b class="down">Caído</b>':x.fled?'<b class="muted">Huyó</b>':turn?'<b class="now">Su turno</b>':d?'<b class="muted">Declaró</b>':''}</div></div>`
}
function renderFight(f){
 const mineFighters=f.fighters.filter(x=>x.abilities)
 const team=f.fighters.filter(x=>x.side==='A'),foes=f.fighters.filter(x=>x.side==='B')
 let controls=''
 if(f.status==='combat'&&f.mode==='tactica')controls=tactical(f)
 if(f.status==='combat'&&f.mode==='declarada')controls=declared(f)
 if(f.status==='loot')controls=lootPanel(f)
 const head=`<p class="muted">${f.mode==='tactica'?'Modo táctico':'Modo declarado'} · Ronda ${f.round} · ${({combat:'En curso',loot:f.defeat?'Derrota':f.fled?'Huida':'Victoria',end:'Terminada'})[f.status]}${director&&f.status==='combat'?` · <label class="inline"><input type="checkbox" ${f.auto?'checked':''} onchange="fightAct(${f.id},{op:'auto',on:this.checked})"> Enemigos sin revisión</label>`:''}</p>`
 const dmTools=director&&f.status==='combat'?`<div class="row"><button onclick="if(confirm('¿Dar la pelea por ganada y pasar al botín?'))fightAct(${f.id},{op:'finish'})">Terminar pelea</button><button onclick="if(confirm('¿Cancelar la pelea? No se guardará nada en las fichas.'))fightAct(${f.id},{op:'cancel'})">Cancelar</button></div>`:''
 return head+`<div class="grid fightGrid"><section>${controls}<article><h2>Registro</h2><div class="flog">${f.log.slice().reverse().map(l=>'<p><span class="muted">R'+l.round+'</span> '+esc(l.text)+'</p>').join('')}</div></article>${dmTools}</section>
 <section><article><h2>Grupo</h2>${team.map(x=>fighterCard(f,x)).join('')}</article><article><h2>Enemigos</h2>${foes.map(x=>fighterCard(f,x)).join('')}</article></section></div>`
}
const abilityOptions=(x,sel)=>x.abilities.map(a=>'<option value="'+a.i+'"'+(a.i===sel?' selected':'')+(a.usable?'':' disabled')+'>'+esc(a.name)+' · '+[a.pa+' PA',a.mana&&a.mana+' maná',a.en&&a.en+' energía'].filter(Boolean).join(', ')+(a.usable?'':' (no disponible)')+'</option>').join('')
function fillTargets(f,sel){
 const x=f.fighters.find(y=>y.fid===sel.dataset.ab),a=x?.abilities?.find(y=>y.i===+sel.value),t=$(sel.dataset.target)
 if(!a||!t)return
 const side=a.lado==='aliado'?x.side:a.lado==='yo'?null:x.side==='A'?'B':'A'
 const keep=t.value||ui[t.id]
 const opts=a.lado==='yo'?[x]:f.fighters.filter(y=>y.side===side&&!y.dead&&!y.fled)
 t.innerHTML=opts.map(y=>'<option value="'+y.fid+'">'+esc(y.name)+' · '+y.pv+' PV</option>').join('')
 if(opts.some(y=>y.fid===keep))t.value=keep
 t.disabled=a.lado==='yo'||a.objetivo==='aleatorio'||['todos','fila'].includes(a.objetivo)
 if(battle&&f)armPicking(f)
}
function tactical(f){
 const p=f.pending,cur=f.fighters.find(x=>x.fid===f.turn)
 if(p){
 const t=f.fighters.find(x=>x.fid===p.tgt),a=f.fighters.find(x=>x.fid===p.atk)
 return `<article class="call"><h2>${esc(a?.name||'?')} ataca a ${esc(t?.name||'?')}</h2><p>${esc(p.ab)}: ${p.bruto} de daño bruto ${esc(p.tipo)}. Si lo recibes con defensa: <b>${p.final}</b>. Si intentas esquivar y fallas: <b>${p.bruto}</b> sin defensa.</p>${p.mine?`<div class="row"><button onclick="fightAct(${f.id},{op:'dodge',esquivar:false})">Recibir (${p.final})</button><button class="primary" onclick="fightAct(${f.id},{op:'dodge',esquivar:true})">Intentar esquivar</button></div>`:'<p class="muted">Esperando a que decida.</p>'}</article>`
 }
 if(!cur)return ''
 if(cur.side==='B'){
 if(!director)return `<article class="call"><h2>Turno de ${esc(cur.name)}</h2><p class="muted">El DM está resolviendo su acción.</p></article>`
 const plan=f.plan,ab=plan?cur.abilities.find(a=>a.i===plan.ab):null,tg=plan&&f.fighters.find(y=>y.fid===plan.target)
 return `<article class="call"><h2>Turno de ${esc(cur.name)}</h2><p>${ab?'Propuesta automática: <b>'+esc(ab.name)+'</b> contra <b>'+esc(tg?.name||'—')+'</b>.':'No tiene nada que pueda usar.'}</p>
 <div class="row"><button class="primary" onclick="fightAct(${f.id},{op:'enemy'})">Ejecutar propuesta</button></div>
 <details><summary>Cambiar acción</summary><div class="row"><select id="eab_${cur.fid}" data-ab="${cur.fid}" data-target="etg_${cur.fid}" onchange="fillTargets(fights.find(x=>x.id===${f.id}),this)">${abilityOptions(cur,plan?.ab)}</select><select id="etg_${cur.fid}"></select><button onclick="fightAct(${f.id},{op:'enemy',ab:+$('eab_${cur.fid}').value,target:$('etg_${cur.fid}').value})">Ejecutar esta</button></div></details></article>`
 }
 if(!cur.abilities)return `<article class="call"><h2>Turno de ${esc(cur.name)}</h2><p class="muted">Esperando a que actúe.</p></article>`
 return `<article class="call"><h2>Tu turno · ${esc(cur.name)}</h2><p class="muted">Tienes ${cur.pa} PA y ${cur.pm} PM. Puedes usar varias habilidades mientras te alcancen; luego termina el turno.</p>
 <div class="row"><select id="ab_${cur.fid}" data-ab="${cur.fid}" data-target="tg_${cur.fid}" onchange="fillTargets(fights.find(x=>x.id===${f.id}),this)">${abilityOptions(cur,cur.abilities.find(a=>a.usable&&a.lado==='enemigo')?.i)}</select><select id="tg_${cur.fid}" aria-label="Objetivo"></select><button class="primary" onclick="useAbility(${f.id},'${cur.fid}')">Usar</button></div>
 <div class="row"><button onclick="fightAct(${f.id},{op:'end'})">Terminar turno</button><button onclick="if(confirm('¿Intentar huir? Si falla, pierdes el turno.'))fightAct(${f.id},{op:'flee'})">Huir</button></div></article>`
}
// Tocar a un luchador en la escena elige el objetivo de la acción que se está preparando.
function armPicking(f){
 const sel=[...$('book').querySelectorAll('select[id^="tg_"],select[id^="etg_"],select[id^="dtg_"]')].find(s=>!s.disabled)
 battle.pickable=new Set(sel?[...sel.options].map(o=>o.value):[]);battle.picked=sel?.value||null
 battle.onPick=fid=>{if(!sel)return;sel.value=fid;battle.picked=fid;ui[sel.id]=fid}
 if(sel)sel.addEventListener('change',()=>battle.picked=sel.value)
}
function useAbility(id,fid){fightAct(id,{op:'use',ab:+$('ab_'+fid).value,target:$('tg_'+fid).value})}
function declared(f){
 const mine=f.fighters.filter(x=>x.abilities&&!x.dead&&!x.fled&&(director||x.seat===seat))
 const rows=mine.map(x=>{
 const d=f.decl[x.fid]||{}
 return `<div class="gear"><div class="row"><b>${esc(x.name)}</b>${f.declared.includes(x.fid)?'<span class="muted">'+(d.auto?'Propuesta automática':'Declarado')+'</span>':'<span class="warn">Sin declarar</span>'}</div>
 <div class="row"><select id="dac_${x.fid}" aria-label="Acción"><option value="atacar"${d.accion!=='huir'&&d.accion!=='nada'?' selected':''}>Usar habilidad</option>${x.side==='A'?'<option value="huir"'+(d.accion==='huir'?' selected':'')+'>Huir</option>':''}<option value="nada"${d.accion==='nada'?' selected':''}>No hacer nada</option></select>
 <select id="dab_${x.fid}" data-ab="${x.fid}" data-target="dtg_${x.fid}" onchange="fillTargets(fights.find(y=>y.id===${f.id}),this)">${abilityOptions(x,d.ab??x.abilities.find(a=>a.usable&&a.lado==='enemigo')?.i)}</select><select id="dtg_${x.fid}" aria-label="Objetivo"></select>
 <select id="dsk_${x.fid}" aria-label="Si me atacan"><option value="auto"${d.esquivar==='auto'||!d.esquivar?' selected':''}>Si me atacan: decidir solo</option><option value="si"${d.esquivar==='si'?' selected':''}>Si me atacan: esquivar</option><option value="no"${d.esquivar==='no'?' selected':''}>Si me atacan: recibir</option></select>
 <button class="primary" onclick="declare(${f.id},'${x.fid}')">Declarar</button></div></div>`
 }).join('')
 const waiting=f.fighters.filter(x=>x.side==='A'&&!x.dead&&!x.fled&&!f.declared.includes(x.fid)).map(x=>x.name)
 return `<article class="call"><h2>Ronda ${f.round} · Declaraciones</h2><p class="muted">Cada quien elige su acción. ${director?'Cuando estén todos (o cuando quieras), resuelve la ronda: el motor tira los dados en orden de iniciativa.':'El DM resolverá la ronda cuando todos declaren.'}</p>${rows||'<p class="muted">No tienes luchadores activos.</p>'}
 ${director?`<p class="muted">${waiting.length?'Faltan: '+esc(waiting.join(', '))+' (no harán nada si resuelves ya).':'Todos declararon.'}</p><button class="primary" onclick="fightAct(${f.id},{op:'resolve'})">Resolver ronda</button>`:''}</article>`
}
function declare(id,fid){
 const f=fights.find(x=>x.id===id),accion=$('dac_'+fid).value
 fightAct(id,{op:'declare',fid,accion,ab:+$('dab_'+fid).value,target:$('dtg_'+fid).value,esquivar:$('dsk_'+fid).value})
}
function lootPanel(f){
 const me=f.fighters.find(x=>x.seat===seat)
 return `<article class="call"><h2>${f.defeat?'Derrota':f.fled?'El grupo escapó':'¡Victoria!'}</h2>${f.loot.length?'<p class="muted">Marca lo que quieres. Si lo quiere más de uno, se sortea. Las monedas se reparten entre todos.</p>'+f.loot.map(l=>`<div class="gear row">${l.img?'<img class="mini" alt="" src="'+pic(l.img)+'">':''}<span><b>${esc(l.nombre)} ×${l.cant}</b> <span class="muted">${esc(l.rareza||'')}${l.money?' · se reparte':''}</span></span><span class="muted">${l.votes.length?l.votes.map(nameOf).join(', '):''}</span>${me&&!l.money?`<button onclick="fightAct(${f.id},{op:'vote',loot:'${l.uid}'})">${l.votes.includes(seat)?'Ya no lo quiero':'Lo quiero'}</button>`:''}</div>`).join(''):'<p>No hay botín.</p>'}
 ${director?`<hr><div class="row"><label>Experiencia para cada participante<input type="number" id="closeXp" min="0" value="${f.defeat?0:20}"></label><button class="primary" onclick="closeFight(${f.id})">Repartir y cerrar</button></div><p class="muted">Al cerrar se guardan en las fichas los PV, maná y energía finales, los consumibles gastados, el botín y la experiencia.</p>`:'<p class="muted">El DM cerrará la pelea y actualizará las fichas.</p>'}</article>`
}
function closeFight(id){const xp=Number($('closeXp').value);if(!Number.isInteger(xp)||xp<0){$('notice').textContent='Experiencia inválida.';return}fightAct(id,{op:'close',xp})}
function fightAct(id,args){fightKey='';sync({kind:'fight',fight:id,rev:fights.find(x=>x.id===id)?.rev,...args})}
function createForm(f){
 if(!library?.creatures)return ''
 const busy=new Set(fights.filter(x=>['combat','loot'].includes(x.status)).flatMap(x=>x.fighters.filter(y=>y.seat).map(y=>y.seat)))
 return `<details ${f?'':'open'}><summary>Nueva pelea</summary><div class="row"><label>Nombre<input id="nfName" style="width:min(280px,100%)" placeholder="Emboscada en el pasillo"></label><label>Modo<select id="nfMode"><option value="tactica">Táctico: cada quien en su turno</option><option value="declarada">Declarado: todos declaran y el DM resuelve</option></select></label></div>
 <small>Jugadores</small><div class="row">${assigned.map(n=>'<label class="inline"><input type="checkbox" id="nfP'+n+'" '+(busy.has(n)?'disabled':'')+'> '+esc(playerLabel(n))+(busy.has(n)?' (en otra pelea)':'')+'</label>').join('')||'<span class="muted">Sin jugadores en tu grupo.</span>'}</div>
 <small>Enemigos</small>${[0,1,2].map(i=>`<div class="row"><select id="nfE${i}"><option value="">—</option>${library.creatures.map(c=>'<option value="'+c.id+'">'+esc(c.nombre)+' · Nv '+c.nivel+'</option>').join('')}</select><label>Cantidad<input type="number" id="nfN${i}" min="1" max="20" value="1"></label><label>Nivel<input type="number" id="nfL${i}" min="0" placeholder="base"></label></div>`).join('')}
 <label class="inline"><input type="checkbox" id="nfAuto"> Enemigos sin revisión (actúan solos)</label>
 <div class="row"><button class="primary" onclick="createFight()">Empezar pelea</button></div></details>`
}
function createFight(){
 const players=assigned.filter(n=>$('nfP'+n)?.checked)
 const enemies=[0,1,2].filter(i=>$('nfE'+i).value).map(i=>({creature:+$('nfE'+i).value,n:+$('nfN'+i).value||1,...($('nfL'+i).value!==''?{nivel:+$('nfL'+i).value}:{})}))
 if(!players.length||!enemies.length){$('notice').textContent='Elige al menos un jugador y un enemigo.';return}
 fightSel=null;fightKey=''
 sync({kind:'fight',op:'create',name:$('nfName').value,mode:$('nfMode').value,auto:$('nfAuto').checked,players,enemies,place:sheets[players[0]]?.place??null})
}
