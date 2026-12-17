// Pestaña «Relaciones»: el jugador ve a quienes conoce; el DM crea los personajes y decide quién conoce a quién.
let attacks=[] // peticiones de ataque: las de su grupo (DM) o la suya (jugador)
let npcs=[],relations=[],npcKey='',npcEdit=null,npcImg,npcQuery=''
const relColor={Aliado:'#5fbf7f',Amistoso:'#93c4a2',Neutral:'#c9c6b8',Desconfiado:'#e0b23a',Hostil:'#e05656',Desconocida:'#8d8c84'}
const npcPic=n=>n.img?(n.retro?'<img class="npcImg retro" alt="Sprite de '+esc(n.name)+'" src="'+ea(n.retro)+'">':'')+'<img class="npcImg" alt="Retrato de '+esc(n.name)+'" title="Ver en grande" src="'+n.img+'" onclick="window.open(this.src)">':'<div class="npcImg none">'+esc((n.name||'?')[0])+'</div>'
const npcRace=n=>n.raza?'<span class="chip">'+esc(n.raza)+'</span>':''
function openNpcs(){
 if(dlg&&director){if(bookKey!=='npcs'||!$('dlgForm'))drawDlg();return}
 const key=JSON.stringify([npcs.map(n=>[n.id,n.updated,n.parts,n.ficha,n.sigue,n.caido,n.puede,n.relation,n.note,n.links?.map(l=>[l.player,l.relation,l.note])]),npcEdit,assigned])
 if(npcKey===key&&bookKey==='npcs')return
 if(bookKey==='npcs'&&document.activeElement?.closest?.('#book')&&/INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName))return
 npcKey=key;bookKey='npcs'
 $('book').innerHTML=director?npcAdmin():npcList()
 if(director)filterNpcs()
}
// El jugador ve a su gente agrupada por el vínculo que tiene con cada quien.
const REL_GROUPS=[['Aliado','Aliados'],['Amistoso','Amistades'],['Neutral','Conocidos'],['Desconocida','Por conocer'],['Desconfiado','Con recelo'],['Hostil','Enemistades']]
function npcList(){
 const head='<small>Tu gente</small><h1>Relaciones y conocidos</h1>'
 if(!npcs.length)return head+'<article>Todavía no conoces a nadie. Cuando conozcas a alguien en la historia, aparecerá aquí con lo que los une.</article>'
 const card=n=>`<article class="npc">${npcPic(n)}<div><h3>${esc(n.name)}</h3>${npcRace(n)}${n.title?'<span class="muted">'+esc(n.title)+'</span>':''}<div class="rel" style="--c:${relColor[n.relation]||'#ccc'}">${esc(n.relation)}</div>${n.sigue?.mio?'<p><b>Te acompaña</b> <span class="muted small">'+untilText(n.sigue.hasta)+'</span></p><button onclick="if(confirm(\'¿Despedirte? Se quedará donde está.\'))sync({kind:\'companion\',op:\'leave\',npc:'+n.id+'})">Despedirme</button>':n.sigue?'<p class="muted small">Acompaña a alguien.</p>':n.caido?'<p class="muted small">Fuera de combate.</p>':n.puede?.contratar!=null||n.puede?.convencer?'<p class="muted small">Podría acompañarte: háblale en persona.</p>':''}${n.note?'<p>'+esc(n.note)+'</p>':''}${n.place&&myPlace?.id===n.place?'<p class="muted small">Está en tu nivel.</p>':''}${n.description?'<details><summary>Lo que sabes</summary><p>'+esc(n.description)+'</p></details>':''}</div></article>`
 const known=REL_GROUPS.map(([k])=>k),groups=[...REL_GROUPS.map(([k,l])=>[l,npcs.filter(n=>n.relation===k)]),['Otros',npcs.filter(n=>!known.includes(n.relation))]]
 return head+groups.filter(([,list])=>list.length).map(([l,list])=>'<h2 class="relGroup">'+l+' <span class="muted">'+list.length+'</span></h2><div class="cards npcs">'+list.map(card).join('')+'</div>').join('')
}
function npcAdmin(){
 const editing=npcEdit!==null,n=npcEdit&&npcEdit!=='new'?npcs.find(x=>x.id===npcEdit):null
 const form=editing?`<article id="npcForm"><h2>${n?'Editar '+esc(n.name):'Nuevo personaje'}</h2>
 <div class="row"><label>Nombre<input id="nName" maxlength="60" value="${esc(n?.name||'')}"></label><label>Raza<input id="nRaza" maxlength="40" value="${esc(n?.raza||'')}"></label><label>Título u oficio<input id="nTitle" maxlength="60" value="${esc(n?.title||'')}"></label><label>Nivel donde suele estar<select id="nPlace"><option value="">—</option>${places.map(p=>'<option value="'+p.id+'"'+(p.id===n?.place?' selected':'')+'>Nivel '+esc(p.code)+' · '+esc(p.name)+'</option>').join('')}</select></label></div>
 <label>Descripción general (la ven quienes lo conocen)<textarea id="nDesc" maxlength="2000">${esc(n?.description||'')}</textarea></label>
 <label>Notas secretas (solo dirección)<textarea id="nSecret" maxlength="3000">${esc(n?.secret||'')}</textarea></label>
 <label>Imagen<input type="file" id="nImg" accept="image/webp,image/png,image/jpeg"></label><p class="muted small" id="nImgState"></p>
 <div class="row"><button onclick="npcEdit=null;npcKey='';openNpcs()">Cancelar</button>${n?`<button onclick="if(confirm('¿Eliminar a ${esc(n.name)}? Desaparece de la lista de todos los jugadores.')){npcEdit=null;sync({kind:'npc',op:'delete',id:${n.id}})}">Eliminar</button>`:''}<button class="primary" onclick="saveNpc(${n?.id||'null'})">Guardar personaje</button></div></article>`:''
 return `<small>Dirección · Relaciones</small><div class="row"><h1>Relaciones y conocidos</h1><button class="primary" onclick="npcEdit='new';npcKey='';openNpcs()">Nuevo personaje</button></div><p class="muted">Cada jugador solo ve a quienes conoce, con su descripción general y lo que los une. Las notas secretas y los retratos de quienes no conoce nunca se le envían.</p>${form}<input type="search" id="npcSearch" placeholder="Buscar por nombre o raza…" value="${esc(npcQuery)}" oninput="npcQuery=this.value;filterNpcs()" style="width:min(420px,100%);margin:12px 0">
 <div class="cards npcs" id="npcCards">${npcs.map(x=>`<article class="npc" data-q="${esc((x.name+' '+(x.raza||'')+' '+(x.title||'')).toLowerCase())}">${npcPic(x)}<div><div class="row"><h2>${esc(x.name)}</h2><button onclick="npcEdit=${x.id};npcKey='';openNpcs();scrollTo(0,0)">Editar</button><button onclick="openDialog(${x.id})">Diálogo${x.parts?' · '+x.parts:''}</button></div>${npcRace(x)}${x.title?'<span class="muted">'+esc(x.title)+'</span>':''}${x.place?'<span class="muted small"> · '+esc(placeName(x.place))+'</span>':''}<p>${esc(x.description||'')}</p>${x.secret?'<p class="muted small"><b>Secreto:</b> '+esc(x.secret)+'</p>':''}
 ${npcCrew(x)}
 <details><summary>Quién lo conoce (${x.links.length})</summary>${assigned.map(p=>{const l=x.links.find(y=>y.player===p);return `<div class="gear"><div class="row"><b>${esc(playerLabel(p))}</b>${l?'<span class="rel" style="--c:'+(relColor[l.relation]||'#ccc')+'">'+esc(l.relation)+'</span>':'<span class="muted">No lo conoce</span>'}</div><div class="row"><select id="rel_${x.id}_${p}" aria-label="Relación">${relations.map(r=>'<option'+(r===(l?.relation||'Neutral')?' selected':'')+'>'+r+'</option>').join('')}</select><input id="note_${x.id}_${p}" maxlength="500" placeholder="Nota de la relación (opcional)" value="${esc(l?.note||'')}"><button onclick="linkNpc(${x.id},${p})">${l?'Actualizar':'Presentar'}</button>${l?`<button onclick="sync({kind:'npc',op:'unlink',npc:${x.id},player:${p}})">Olvidar</button>`:''}</div></div>`}).join('')||'<p class="muted">Sin jugadores en tu grupo.</p>'}</details></div></article>`).join('')||'<article>Aún no hay NPCs. Crea el primero.</article>'}</div>`
}
const untilText=t=>t?'hasta el '+new Date(t).toLocaleString('es-MX',{day:'numeric',month:'short',hour:'numeric',minute:'2-digit'}):'sin plazo'
const CREW={dm:'asignado por dirección',carisma:'lo convencieron',contrato:'contratado'}
// Compañía y ficha de combate de un personaje. Su raza sale de «Raza» si coincide con el catálogo.
function npcCrew(x){
 const f=x.ficha,g=k=>'nf_'+x.id+'_'+k,num=(k,v,l,a='')=>`<label>${l}<input type="number" id="${g(k)}" value="${v}" min="1" ${a}></label>`
 const stat=x.caido||f.caido?`<p><b>Fuera de combate.</b> <button onclick="sync({kind:'companion',op:'recover',npc:${x.id}})">Recuperar</button></p>`:''
 const crew=x.sigue?`<p>Acompaña a <b>${esc(playerLabel(x.sigue.player))}</b> <span class="muted small">(${CREW[x.sigue.modo]||''}, ${untilText(x.sigue.hasta)})</span> ${assigned.includes(x.sigue.player)?`<button onclick="sync({kind:'companion',op:'release',npc:${x.id}})">Separar</button>`:''}</p>`:
  assigned.length&&!f.caido?`<div class="row"><select id="${g('who')}" aria-label="Jugador al que acompaña">${assigned.map(p=>'<option value="'+p+'">'+esc(playerLabel(p))+'</option>').join('')}</select><input type="number" id="${g('days')}" min="1" max="365" placeholder="Días (vacío: sin plazo)" aria-label="Días que acompaña"><button onclick="sync({kind:'companion',op:'assign',npc:${x.id},player:+$('${g('who')}').value,dias:$('${g('days')}').value?+$('${g('days')}').value:null})">Asignar como compañero</button></div>`:''
 return stat+crew+`<details><summary>Combate y compañía · Nv ${f.nivel}${f.convencer?' · se deja convencer':''}${f.contratar?' · '+coinText(f.precio):''}</summary>
 <p class="muted small">Con esto pelea, acompañe a alguien o lo ataquen. Actúa solo en su turno.</p>
 <div class="row">${num('nivel',f.nivel,'Nivel').replace('min="1"','min="0"')}<label>Raza<select id="${g('raza')}"><option value="">La de su ficha (${esc(x.raza||'sin raza')})</option>${(library?.races||[]).map(r=>'<option'+(r.name===f.raza?' selected':'')+'>'+esc(r.name)+'</option>').join('')}</select></label>${Object.entries(f.stats).map(([k,v])=>num(k,v,k)).join('')}</div>
 <div class="row"><label class="inline"><input type="checkbox" id="${g('convencer')}" ${f.convencer?'checked':''}> Se deja convencer (Carisma)</label>${num('dif',f.dif,'Dificultad','max="40"')}</div>
 <div class="row"><label class="inline"><input type="checkbox" id="${g('contratar')}" ${f.contratar?'checked':''}> Se contrata</label>${num('precio',f.precio,'Precio (C)').replace('min="1"','min="0"')}${num('dias',f.dias,'Días que acompaña','max="365"')}</div>
 <button class="primary" onclick="saveCrew(${x.id})">Guardar combate y compañía</button></details>`
}
function saveCrew(id){
 const v=k=>$('nf_'+id+'_'+k),n=k=>Number(v(k).value),f=npcs.find(x=>x.id===id).ficha
 document.activeElement?.blur();npcKey=''
 sync({kind:'companion',op:'ficha',npc:id,ficha:{nivel:n('nivel'),raza:v('raza').value,stats:Object.fromEntries(Object.keys(f.stats).map(k=>[k,n(k)])),convencer:v('convencer').checked,dif:n('dif'),contratar:v('contratar').checked,precio:n('precio'),dias:n('dias')}})
}
// ---------- peticiones de ataque ----------
const attackName=a=>a.target?playerLabel(a.target):a.name||'un personaje'
function attackList(){
 return attacks.map(a=>`<div class="wAsk"><b>${esc(playerLabel(a.player))}</b> quiere atacar a <b>${esc(attackName(a))}</b>.
 <div><button class="wPrimary" onclick="answerAttack('${a.id}','accept')">Aceptar</button><button onclick="answerAttack('${a.id}','duel')">Como duelo amistoso</button><button onclick="answerAttack('${a.id}','reject')">Rechazar</button></div></div>`).join('')
}
async function answerAttack(id,op){
 const a=attacks.find(x=>x.id===id);if(!a)return
 if(op==='accept'&&!confirm('¿Empezar la pelea? Quien caiga quedará a 0 PV.'))return
 const before=new Set(fights.map(f=>f.id))
 await sync({kind:'attack',op:op==='reject'?'reject':'accept',id,amistoso:op==='duel'})
 const f=fights.find(x=>!before.has(x.id));if(f)watchFight(f.id)
}
async function askAttack(t){
 if(!confirm('¿Atacar a '+t.name+'? Tu DM decide si empieza la pelea.'))return false
 await sync({kind:'attack',op:'ask',token:t.id})
 if(attacks.length)$('notice').textContent='Se lo pediste a tu DM. Nadie más lo sabe todavía.'
 return true
}
const placeName=id=>{const p=places.find(x=>x.id===id);return p?'Nivel '+p.code+' · '+p.name:''}
function filterNpcs(){const q=npcQuery.trim().toLowerCase();for(const a of document.querySelectorAll('#npcCards .npc'))a.hidden=!!q&&!a.dataset.q.includes(q)}
function linkNpc(id,p){sync({kind:'npc',op:'link',npc:id,player:p,relation:$('rel_'+id+'_'+p).value,note:$('note_'+id+'_'+p).value})}
async function saveNpc(id){
 const n=npcs.find(x=>x.id===id),file=$('nImg').files[0],body={kind:'npc',op:id?'update':'create',id,updated:n?.updated,name:$('nName').value,title:$('nTitle').value,raza:$('nRaza').value,description:$('nDesc').value,secret:$('nSecret').value,place:$('nPlace').value?+$('nPlace').value:null}
 if(file){$('nImgState').textContent='Subiendo imagen…';try{const blob=await shrink(file);const r=await fetch('/api/imagen',{method:'POST',headers:{'Content-Type':blob.type,'X-Mesa':'1'},body:blob});const d=await r.json();if(!r.ok)throw Error(d.error);body.img=d.image}catch(e){$('nImgState').textContent=e.message;return}}
 const before=JSON.stringify(npcs.map(x=>x.updated))
 await sync(body)
 if(JSON.stringify(npcs.map(x=>x.updated))!==before){npcEdit=null;npcKey='';openNpcs()}
}
