// Pestaña «NPCs»: el jugador ve los que conoce; el DM los crea, edita y decide quién los conoce.
let npcs=[],relations=[],npcKey='',npcEdit=null,npcImg,npcQuery=''
const relColor={Aliado:'#5fbf7f',Amistoso:'#93c4a2',Neutral:'#c9c6b8',Desconfiado:'#e0b23a',Hostil:'#e05656',Desconocida:'#8d8c84'}
const npcPic=n=>n.img?'<img class="npcImg" alt="Retrato de '+esc(n.name)+'" title="Ver en grande" src="'+n.img+'" onclick="window.open(this.src)">':'<div class="npcImg none">'+esc((n.name||'?')[0])+'</div>'
const npcRace=n=>n.raza?'<span class="chip">'+esc(n.raza)+'</span>':''
function openNpcs(){
 const key=JSON.stringify([npcs.map(n=>[n.id,n.updated,n.relation,n.note,n.links?.map(l=>[l.player,l.relation,l.note])]),npcEdit,assigned])
 if(npcKey===key&&bookKey==='npcs')return
 if(bookKey==='npcs'&&document.activeElement?.closest?.('#book')&&/INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName))return
 npcKey=key;bookKey='npcs'
 $('book').innerHTML=director?npcAdmin():npcList()
 if(director)filterNpcs()
}
function npcList(){
 if(!npcs.length)return '<small>NPCs</small><h1>Personas que conoces</h1><article>Todavía no conoces a nadie. Cuando tu DM te presente a alguien, aparecerá aquí.</article>'
 return '<small>NPCs</small><h1>Personas que conoces</h1><div class="cards npcs">'+npcs.map(n=>`<article class="npc">${npcPic(n)}<div><h2>${esc(n.name)}</h2>${npcRace(n)}${n.title?'<span class="muted">'+esc(n.title)+'</span>':''}<div class="rel" style="--c:${relColor[n.relation]||'#ccc'}">${esc(n.relation)}</div>${n.note?'<p class="muted small">'+esc(n.note)+'</p>':''}<p>${esc(n.description||'')}</p>${n.place&&myPlace?.id===n.place?'<p class="muted small">Está en tu nivel.</p>':''}</div></article>`).join('')+'</div>'
}
function npcAdmin(){
 const editing=npcEdit!==null,n=npcEdit&&npcEdit!=='new'?npcs.find(x=>x.id===npcEdit):null
 const form=editing?`<article id="npcForm"><h2>${n?'Editar '+esc(n.name):'Nuevo NPC'}</h2>
 <div class="row"><label>Nombre<input id="nName" maxlength="60" value="${esc(n?.name||'')}"></label><label>Raza<input id="nRaza" maxlength="40" value="${esc(n?.raza||'')}"></label><label>Título u oficio<input id="nTitle" maxlength="60" value="${esc(n?.title||'')}"></label><label>Nivel donde suele estar<select id="nPlace"><option value="">—</option>${places.map(p=>'<option value="'+p.id+'"'+(p.id===n?.place?' selected':'')+'>Nivel '+esc(p.code)+' · '+esc(p.name)+'</option>').join('')}</select></label></div>
 <label>Descripción general (la ven quienes lo conocen)<textarea id="nDesc" maxlength="2000">${esc(n?.description||'')}</textarea></label>
 <label>Notas secretas (solo dirección)<textarea id="nSecret" maxlength="3000">${esc(n?.secret||'')}</textarea></label>
 <label>Imagen<input type="file" id="nImg" accept="image/webp,image/png,image/jpeg"></label><p class="muted small" id="nImgState"></p>
 <div class="row"><button onclick="npcEdit=null;npcKey='';openNpcs()">Cancelar</button>${n?`<button onclick="if(confirm('¿Eliminar a ${esc(n.name)}? Desaparece de la lista de todos los jugadores.')){npcEdit=null;sync({kind:'npc',op:'delete',id:${n.id}})}">Eliminar</button>`:''}<button class="primary" onclick="saveNpc(${n?.id||'null'})">Guardar NPC</button></div></article>`:''
 return `<small>Dirección · NPCs</small><div class="row"><h1>NPCs</h1><button class="primary" onclick="npcEdit='new';npcKey='';openNpcs()">Nuevo NPC</button></div><p class="muted">Cada jugador solo ve los NPCs que conoce, con su descripción general y su relación. Las notas secretas y los retratos de quienes no conoce nunca se le envían.</p>${form}<input type="search" id="npcSearch" placeholder="Buscar NPC por nombre o raza…" value="${esc(npcQuery)}" oninput="npcQuery=this.value;filterNpcs()" style="width:min(420px,100%);margin:12px 0">
 <div class="cards npcs" id="npcCards">${npcs.map(x=>`<article class="npc" data-q="${esc((x.name+' '+(x.raza||'')+' '+(x.title||'')).toLowerCase())}">${npcPic(x)}<div><div class="row"><h2>${esc(x.name)}</h2><button onclick="npcEdit=${x.id};npcKey='';openNpcs();scrollTo(0,0)">Editar</button></div>${npcRace(x)}${x.title?'<span class="muted">'+esc(x.title)+'</span>':''}${x.place?'<span class="muted small"> · '+esc(placeName(x.place))+'</span>':''}<p>${esc(x.description||'')}</p>${x.secret?'<p class="muted small"><b>Secreto:</b> '+esc(x.secret)+'</p>':''}
 <details><summary>Quién lo conoce (${x.links.length})</summary>${assigned.map(p=>{const l=x.links.find(y=>y.player===p);return `<div class="gear"><div class="row"><b>${esc(playerLabel(p))}</b>${l?'<span class="rel" style="--c:'+(relColor[l.relation]||'#ccc')+'">'+esc(l.relation)+'</span>':'<span class="muted">No lo conoce</span>'}</div><div class="row"><select id="rel_${x.id}_${p}" aria-label="Relación">${relations.map(r=>'<option'+(r===(l?.relation||'Neutral')?' selected':'')+'>'+r+'</option>').join('')}</select><input id="note_${x.id}_${p}" maxlength="500" placeholder="Nota de la relación (opcional)" value="${esc(l?.note||'')}"><button onclick="linkNpc(${x.id},${p})">${l?'Actualizar':'Presentar'}</button>${l?`<button onclick="sync({kind:'npc',op:'unlink',npc:${x.id},player:${p}})">Olvidar</button>`:''}</div></div>`}).join('')||'<p class="muted">Sin jugadores en tu grupo.</p>'}</details></div></article>`).join('')||'<article>Aún no hay NPCs. Crea el primero.</article>'}</div>`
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
