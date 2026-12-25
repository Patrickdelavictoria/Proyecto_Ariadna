// Diálogos con NPC: la ventana de conversación del jugador y el editor de los DM.
// El servidor manda solo la parte en la que va la conversación y las respuestas que tocan (src/dialogos.js).
const CARAS=[['neutral','Normal'],['alegre','Alegre'],['serio','Serio'],['enojado','Enojado'],['triste','Triste'],['sorprendido','Sorprendido'],['tsundere','Tsundere']]
async function mesa(body){
 const r=await fetch('/api',{method:'POST',headers:{'Content-Type':'application/json','X-Mesa':'1'},body:JSON.stringify({...body,activeSeat:seat}),signal:AbortSignal.timeout(10000)}),d=await r.json()
 if(!r.ok)throw Error(d.error||'No se pudo completar.');return d
}
const talk=(()=>{
 const still=matchMedia('(prefers-reduced-motion: reduce)')
 let el,now=null,typing=0,wait=false,back=null
 const asked=new Set() // lo ya preguntado en esta sesión: personaje, parte y respuesta
 function build(){
  if(el)return
  el=document.createElement('div');el.id='wTalk';el.hidden=true
  el.innerHTML='<section role="dialog" aria-modal="true" aria-labelledby="tkName"><div class="tkArt"></div><div class="tkBox"><header><div><h2 id="tkName"></h2><small></small></div><em class="tkRel"></em><button data-tk="end"></button></header><div class="tkLog" role="log" tabindex="-1"><div class="tkPast"></div><p class="tkText"></p></div><div class="tkGift" hidden></div><h3 class="tkAsk" id="tkAsk"></h3><div class="tkOpts" role="group" aria-labelledby="tkAsk"></div><form class="tkSay"><input maxlength="300" autocomplete="off" placeholder="O di o haz otra cosa…" aria-label="Di o haz otra cosa; responde tu DM"><button>Enviar a tu DM</button></form><footer></footer></div></section>'
  document.body.append(el)
  el.addEventListener('click',e=>{
   const b=e.target.closest('button');if(!b){if(e.target.closest('.tkText'))full();return}
   if(b.dataset.i!==undefined)choose(+b.dataset.i);else if(b.dataset.tk==='attack'){const t=now.token;close();askAttack(t)}else if(b.dataset.ask)crew(b.dataset.ask);else if(b.dataset.tk==='end')close()
  })
  el.querySelector('form').addEventListener('submit',e=>{e.preventDefault();free()})
  document.addEventListener('keydown',e=>{
   if(!now||e.ctrlKey||e.altKey||e.metaKey)return
   if(e.key==='Tab'){const l=[...el.querySelectorAll('button:not(:disabled),input')].filter(x=>x.offsetParent),i=l.indexOf(document.activeElement);if(l.length){e.preventDefault();l[(i+(e.shiftKey?-1:1)+l.length)%l.length].focus()}e.stopImmediatePropagation();return}
   e.stopImmediatePropagation()
   if(e.key==='Escape'){e.preventDefault();close()}
   else if(e.target.closest?.('.tkSay'))return // escribiendo: las teclas son texto
   else if(/^[1-9]$/.test(e.key)){e.preventDefault();const o=now.view.options[+e.key-1];if(typing)full();else if(o)choose(o.i)}
   else if((e.key==='Enter'||e.key===' ')&&typing){e.preventDefault();full()}
   else if(['ArrowDown','ArrowUp'].includes(e.key)){e.preventDefault();const l=[...el.querySelectorAll('.tkOpts button,.tkSay input,footer button:not(:disabled)')].filter(x=>x.offsetParent),i=l.indexOf(document.activeElement);l[(i+(e.key==='ArrowUp'?-1:1)+l.length)%l.length]?.focus()}
  },true)
 }
 // Lo que va entre *asteriscos* son gestos. Cada letra se muestra a su tiempo, sin mover el texto.
 function write(text){
  const p=el.querySelector('.tkText');clearInterval(typing);typing=0
  p.innerHTML=text.split(/(\*[^*]+\*)/).filter(Boolean).map(s=>{const g=s.length>2&&s[0]==='*'&&s.at(-1)==='*',body=[...(g?s.slice(1,-1):s)].map(ch=>'<span>'+esc(ch)+'</span>').join('');return g?'<em>'+body+'</em>':body}).join('')
  p.setAttribute('aria-label',text.replaceAll('*',''))
  if(still.matches||!text)return ready()
  const l=[...p.querySelectorAll('span')];l.forEach(x=>x.className='off');let i=0
  el.querySelector('section').classList.add('typing')
  typing=setInterval(()=>{for(let n=0;n<2&&i<l.length;n++)l[i++].className='';if(i>=l.length)full()},28)
 }
 function full(){clearInterval(typing);typing=0;for(const x of el.querySelectorAll('.tkText .off'))x.className='';ready()}
 // Lo dicho hasta ahora queda arriba, para no perder el hilo.
 function past(who,text){if(text)(now.past||=[]).push({who,text})}
 function thread(){
  const box=el.querySelector('.tkPast'),html=(now.past||[]).slice(-30).map(l=>'<p class="'+l.who+'">'+(l.who==='yo'?'<b>Tú</b> ':l.who==='el'?'<b>'+esc(now.view.name)+'</b> ':'')+esc(l.text.replaceAll('*',''))+'</p>').join('')
  if(box.innerHTML!==html)box.innerHTML=html
  // Va después de poner el texto: si no, el hueco para bajar se mide con lo que decía antes.
  const log=el.querySelector('.tkLog'),mine=box.querySelector('p.yo:last-of-type,p.nota:last-of-type')
  let from=box.lastElementChild;while(from?.previousElementSibling&&from.className!=='yo')from=from.previousElementSibling
  log.scrollTop=from&&mine?from.offsetTop:0
 }
 function ready(){el.querySelector('section').classList.remove('typing');if(!el.contains(document.activeElement)||document.activeElement===document.body)(el.querySelector('.tkOpts button')||el.querySelector('header button'))?.focus({preventScroll:true})}
 function show(v){
  build();const was=now.view;now.view=v;el.hidden=false
  if(now.shown&&v.relation!==undefined&&was.relation!==v.relation)past('nota',was.relation?'Su relación pasa a ser: '+v.relation+'.':'Ahora se conocen: es '+v.name+'.')
  now.shown=true
  el.querySelector('#tkName').textContent=v.name;el.querySelector('header small').textContent=v.title||(v.known?'':'Aún no sabes quién es')
  const rel=el.querySelector('.tkRel');rel.textContent=v.relation||'';rel.dataset.rel=v.relation||''
  el.querySelector('header button').textContent=now.preview?'Cerrar la prueba':'Salir'
  const art=el.querySelector('.tkArt'),src=v.img||'';if(art.dataset.src!==src||!art.innerHTML){art.dataset.src=src;art.innerHTML=src?'<img alt="" src="'+src+'">':'<svg viewBox="0 0 100 130" aria-hidden="true"><path d="M50 8a25 27 0 0 1 14 49q27 8 31 73H5q4-65 31-73A25 27 0 0 1 50 8Z"/><text x="50" y="102" text-anchor="middle">?</text></svg>'}
  art.dataset.cara=v.face
  el.querySelector('.tkOpts').innerHTML=v.options.map((o,n)=>{const old=asked.has(key(v,o)),tag=o.presenta?'Te presentas':o.fin?'Termina la charla':old?'Ya lo preguntaste':'';return '<button data-i="'+o.i+'" class="'+(old&&!o.fin?'old':'')+'"><b>'+(n+1)+'</b><span>'+esc(o.text)+'</span>'+(tag?'<i>'+tag+'</i>':'')+'</button>'}).join('')
  el.querySelector('.tkAsk').textContent=v.options.length?'¿Qué le respondes?':now.preview?'Aquí termina la charla':'Dile algo: te contesta tu DM'
  el.querySelector('.tkSay').hidden=!!now.preview
  // Lo que acaba de entregar. El texto ya lo dice; aquí se ve.
  const caja=el.querySelector('.tkGift'),r=v.regalo;caja.hidden=!r
  if(r){caja.innerHTML=(r.img?'<img alt="" src="'+pic(r.img)+'">':'')+'<p><b>'+esc(r.nombre)+'</b><span>'+esc([r.tipo,r.rareza,now.preview?'':'Está en tu mochila'].filter(Boolean).join(' · '))+'</span></p>';sfx('objeto')}
  foot()
  write(v.text||(now.preview?'':'*Espera a que digas algo.*'));thread()
 }
 const key=(v,o)=>now.token?.npc+'/'+v.node+'/'+o.i
 // Lo que se le puede pedir además de hablar: que te acompañe, que trabaje para ti, despedirse o atacarlo.
 function foot(){
  const n=now.preview?null:npcs.find(x=>x.id===now.token.npc),p=n?.puede,box=el.querySelector('footer')
  const html=(now.preview?'':(p?.convencer?'<button data-ask="ask" '+(p.intentado?'disabled':'')+'>'+(p.intentado?'Hoy ya se lo pediste':'Pedirle que me acompañe')+'</button>':'')+(p&&p.contratar!=null?'<button data-ask="hire">Contratar · '+coinText(p.contratar)+' por '+(p.dias===1?'un día':p.dias+' días')+'</button>':'')+(n?.sigue?.mio?'<button data-ask="leave">Que deje de acompañarme</button>':'')+(now.token.suceso?'':'<button data-tk="attack" class="bad">Atacar</button>'))
  if(box.dataset.html!==html){box.dataset.html=html;box.innerHTML=html}
 }
 async function crew(op){
  if(wait)return
  const n=npcs.find(x=>x.id===now.token.npc);if(!n)return
  if(op==='hire'&&!confirm('¿Contratar a '+n.name+' por '+coinText(n.puede.contratar)+'?'))return
  wait=true;const mine=now
  try{const d=await mesa({kind:'companion',op,npc:n.id});live.refresh();if(now!==mine)return;sfx(d.ok===false?'click':'aviso');past('el',now.view.text);past('yo',op==='ask'?'¿Me acompañas?':op==='hire'?'Quiero contratarte.':'Seguiré sin ti.');now.view={...now.view,text:d.texto};write((d.dado?'*Sacas '+d.dado+(d.bono?(d.bono>0?' + ':' − ')+Math.abs(d.bono):'')+'.* ':'')+d.texto);thread()}
  catch(e){if(now===mine)write('*'+(e.name==='TimeoutError'?'Sin respuesta. Vuelve a intentarlo.':e.message)+'*')}
  finally{wait=false}
 }
 async function send(body){
  if(wait)return
  wait=true;const mine=now
  try{const d=await mesa({kind:'talk',token:mine.token.id,...body});if(now!==mine)return;d.talk?show(d.talk):close(true)}
  catch(e){if(now===mine){close(true);$('notice').textContent=e.name==='TimeoutError'?'Sin respuesta. Vuelve a intentarlo.':e.message}}
  finally{wait=false}
 }
 function open(token){if(now||wait||fightBusy(seat))return;back=document.activeElement;now={token,view:{options:[]}};send({op:'open'})}
 function choose(i){
  if(!now||wait)return;sfx('click')
  const v=now.view,o=v.options.find(x=>x.i===i);if(!o)return
  asked.add(key(v,o));past('el',v.text);past('yo',o.text)
  el.querySelector('[data-i="'+i+'"]')?.classList.add('sent')
  if(now.preview)return now.preview(i);send({op:'choose',node:v.node,i})
 }
 function close(done){
  if(!now)return
  const was=now;now=null;clearInterval(typing);typing=0;if(el)el.hidden=true
  if(!done&&!was.preview)mesa({kind:'talk',op:'end'}).catch(()=>{})
  if(back?.isConnected)back.focus({preventScroll:true});back=null
 }
 // Lo que el diálogo no contempla sigue siendo cosa del DM.
 async function free(){
  const box=el.querySelector('.tkSay input'),text=box.value.trim(),last=turns.at(-1);if(!now||wait||!text)return box.focus()
  if(last&&!last.final)return write('*Tu DM todavía no ha respondido tu acción anterior. Mírala en «Narrar».*')
  wait=true;const mine=now
  try{await mesa({kind:'act',action:'Con '+mine.view.name+': '+text,last:last?.seq||0});box.value='';if(now===mine)close();await sync();world.open('mesa')}
  catch(e){if(now===mine)write('*'+(e.name==='TimeoutError'?'Sin respuesta. Vuelve a intentarlo.':e.message)+'*')}
  finally{wait=false}
 }
 // Si el DM lo mueve, empieza una pelea o el personaje se va, la conversación termina.
 function check(){
  if(!now||now.preview)return
  const me=worldMap?.tokens.find(t=>t.mine),t=worldMap?.tokens.find(x=>x.id===now.token.id)
  if(!me||!t||Math.max(Math.abs(me.x-t.x),Math.abs(me.y-t.y))>1||fighting(seat))close()
  else if(el&&!el.hidden)foot()
 }
 // Prueba del editor: recorre el borrador sin guardar nada.
 function preview(npc,d,start,relation){
  const dado=new Set(),regalos=new Set(d.nodos.flatMap(n=>n.opciones).map(o=>o.efecto).filter(dlgDar)),find=id=>d.nodos.find(n=>n.id===id)
  const SI={'':()=>true,nuevo:r=>!r,conocido:r=>!!r,amigo:r=>r==='Amistoso'||r==='Aliado',aliado:r=>r==='Aliado',receloso:r=>r==='Desconfiado'||r==='Hostil',pendiente:()=>[...regalos].some(e=>!dado.has(e)),recibido:()=>dado.size>0}
  let regalo=null,rel=relation,node=find(start||(rel&&d.conocido)||d.inicio)||d.nodos[0];if(!node)return
  const fill=s=>s.replaceAll('{nombre}','Mira'),view=()=>({node:node.id,relation:rel||'',known:!!rel,name:rel?npc.name:'Desconocido',title:rel?'Prueba · '+rel:'Prueba · no se conocen',img:rel?npc.art(node.cara):'',face:node.cara,text:fill(node.texto||'(sin texto)')+(regalo?' *Obtienes '+regalo.nombre+'.*':''),regalo,options:node.opciones.map((o,i)=>({i,text:fill(o.texto||'(respuesta vacía)'),si:o.si,fin:!o.a,presenta:!rel&&o.efecto==='presentar',efecto:o.efecto})).filter(o=>SI[o.si](rel)&&!dado.has(o.efecto))})
  build();back=document.activeElement;now={preview(i){const o=node.opciones[i];regalo=null;if(o.efecto==='presentar')rel=rel||'Neutral';else if(dlgDar(o.efecto)){dado.add(o.efecto);regalo=dlgObjeto(o.efecto)}else if(o.efecto)rel=o.efecto;node=find(o.a);node?show(view()):close(true)},view:{options:[]}};show(view())
 }
 return{open,close,check,preview,get active(){return !!now}}
})()

// ---------- editor de los DM ----------
let dlg=null
const DLG_SI=[['','Siempre'],['nuevo','Si no se conocen'],['conocido','Si ya se conocen'],['amigo','Si es amistoso o aliado'],['aliado','Solo si es aliado'],['receloso','Si desconfía o es hostil'],['pendiente','Si aún no le da su objeto'],['recibido','Si ya le dio un objeto']]
// «dar:» y el identificador del objeto, como lo guarda el servidor (src/dialogos.js).
const dlgDar=e=>!!e&&e.startsWith('dar:')
const dlgObjeto=e=>{const id=e.slice(4),i=(library?.items||[]).find(x=>String(x.id)===id);return i?{nombre:i.nombre,img:i.img,tipo:i.tipo,rareza:i.rareza}:{nombre:'un objeto que ya no está en el catálogo'}}
function dlgObjetos(e=''){
 const l=(library?.items||[]).filter(i=>i.id).sort((a,b)=>a.nombre.localeCompare(b.nombre)).map(i=>[String(i.id),i.nombre]),id=e.slice(4)
 return !id||l.some(([k])=>k===id)?l:[[id,'Ya no está en el catálogo'],...l]
}
const dlgSel=(list,v,attrs)=>'<select '+attrs+'>'+list.map(([k,l])=>'<option value="'+esc(k)+'"'+(k===v?' selected':'')+'>'+esc(l)+'</option>').join('')+'</select>'
const dlgName=(n,i)=>'Parte '+(i+1)+' · '+(n.texto.replaceAll('*','').trim().slice(0,32)||'sin texto')
async function openDialog(id,stay){
 try{const {data}=await mesa({kind:'npc',op:'dialogGet',id});dlg={...data,d:data.dialog||{inicio:'',conocido:'',nodos:[]},put:{},pics:{},changed:false,rel:''};if(!dlg.d.nodos.length)dlgPart();dlg.changed=false;const box=$('wScroll'),z=stay?box?.scrollTop:0,y=stay?scrollY:0;drawDlg();scrollTo(0,y);if(box)box.scrollTop=z}
 catch(e){$('notice').textContent=e.message}
}
function dlgPart(){let n=1;while(dlg.d.nodos.some(x=>x.id==='p'+n))n++;dlg.d.nodos.push({id:'p'+n,texto:'',cara:'neutral',opciones:[]});dlg.d.inicio||='p'+n;dlg.changed=true;return 'p'+n}
const dlgArt=c=>dlg.pics[c]||(dlg.put[c]===null?'':dlg.faces[c])||dlg.img
function drawDlg(){
 bookKey='npcs';npcKey=''
 const d=dlg.d,parts=d.nodos.map((n,i)=>[n.id,dlgName(n,i)]),to=[['','— Termina la conversación —'],...parts,['+','＋ Parte nueva']],fx=[['','Nada'],['presentar','Se presentan (pasan a conocerse)'],['dar','Le da un objeto (una vez)'],...relations.map(r=>[r,'La relación pasa a '+r])]
 $('book').innerHTML=`<div id="dlgForm"><small>Dirección · Relaciones</small><h1>Diálogo de ${esc(dlg.name)}</h1>
 <p class="muted">Cada parte es lo que dice el personaje; las respuestas llevan a otra parte o terminan. Escribe <b>{nombre}</b> para el nombre de quien habla y *entre asteriscos* los gestos. Una respuesta puede dar un objeto: cada jugador lo recibe una sola vez. Si no hay diálogo, le responde el DM.</p>
 <div class="row dlgBar"><button data-dlg="back">Volver</button><button data-dlg="part">Añadir parte</button><label>Probar como ${dlgSel([['','desconocido'],...relations.map(r=>[r,r])],dlg.rel,'data-rel')}</label><button data-dlg="test">Probar</button><button class="primary" data-dlg="save">Guardar diálogo</button></div><p id="dlgState" role="status" class="muted"></p>
 <article class="row"><label>La primera vez empieza en ${dlgSel(parts,d.inicio,'data-start="inicio"')}</label><label>Si ya se conocen empieza en ${dlgSel([['','La misma parte'],...parts],d.conocido,'data-start="conocido"')}</label></article>
 ${d.nodos.map((n,i)=>`<article class="dlgPart" data-n="${i}"><div class="row"><h2>Parte ${i+1}</h2><label>Expresión ${dlgSel(CARAS,n.cara,'data-k="cara"')}</label><button data-dlg="testhere">Probar desde aquí</button><button data-dlg="drop">Eliminar parte</button></div>
 <textarea data-k="texto" maxlength="700" rows="3" aria-label="Lo que dice en la parte ${i+1}" placeholder="Lo que dice…">${esc(n.texto)}</textarea>
 ${n.opciones.map((o,j)=>`<div class="dlgOpt" data-o="${j}"><label>Respuesta<input data-k="texto" maxlength="160" value="${esc(o.texto).replaceAll('"','&quot;')}"></label><label>Lleva a${dlgSel(to,o.a,'data-k="a"')}</label><label>Se ve${dlgSel(DLG_SI,o.si,'data-k="si"')}</label><div class="dlgFx"><label>Al elegirla${dlgSel(fx,dlgDar(o.efecto)?'dar':o.efecto,'data-k="efecto"')}</label>${dlgDar(o.efecto)?`<label>Objeto${dlgSel(dlgObjetos(o.efecto),o.efecto.slice(4),'data-k="objeto"')}</label>`:''}</div><button data-dlg="dropopt" aria-label="Quitar respuesta">Quitar</button></div>`).join('')||'<p class="muted small">Sin respuestas: el jugador solo puede terminar o pedirle algo al DM.</p>'}
 ${n.opciones.length<8?'<button data-dlg="opt">Añadir respuesta</button>':''}</article>`).join('')}
 <article><h2>Arte por expresión</h2><p class="muted">Opcional. Lo que falte usa el retrato normal, que se cambia en «Editar». Lo ideal: busto o cuerpo entero en vertical, 680 × 1020 o más, PNG o WebP con fondo transparente y la misma postura en todas.</p><div class="dlgFaces">${CARAS.map(([c,l])=>{const own=c!=='neutral'&&dlgArt(c)!==dlg.img;return `<div>${dlgArt(c)?'<img alt="" src="'+dlgArt(c)+'" class="'+(own||c==='neutral'?'':'same')+'">':'<div class="none">?</div>'}<b>${l}</b>${c==='neutral'?'<span class="muted small">Retrato normal</span>':`<label class="small">Subir<input type="file" accept="image/webp,image/png,image/jpeg" data-face="${c}" aria-label="Arte ${l}"></label>${own?`<button data-dlg="dropface" data-c="${c}">Quitar</button>`:''}`}</div>`}).join('')}</div></article></div>`
}
document.getElementById('book').addEventListener('input',e=>{
 const f=e.target;if(!dlg||!f.closest('#dlgForm'))return
 if(f.dataset.rel!==undefined){dlg.rel=f.value;return}
 if(f.dataset.start){dlg.d[f.dataset.start]=f.value;dlg.changed=true;return}
 if(!f.dataset.k)return
 const i=+f.closest('[data-n]').dataset.n,n=dlg.d.nodos[i],o=f.closest('[data-o]'),x=o?n.opciones[+o.dataset.o]:n
 dlg.changed=true
 if(f.dataset.k==='a'&&f.value==='+'){x.a=dlgPart();drawDlg();$('book').querySelector('[data-n="'+(dlg.d.nodos.length-1)+'"] textarea').focus();return}
 if(f.dataset.k==='objeto'){x.efecto='dar:'+f.value;return}
 if(f.dataset.k==='efecto'&&(f.value==='dar'||dlgDar(x.efecto))){
  const da=f.value==='dar',y=scrollY,box=$('book').closest('#wScroll'),z=box?.scrollTop
  x.efecto=da?'dar:'+(dlgObjetos()[0]?.[0]||''):f.value
  drawDlg();scrollTo(0,y);if(box)box.scrollTop=z
  $('book').querySelector('[data-n="'+i+'"] [data-o="'+o.dataset.o+'"] [data-k="'+(da?'objeto':'efecto')+'"]').focus({preventScroll:true});return
 }
 x[f.dataset.k]=f.value
 if(!o&&f.dataset.k==='texto')for(const op of $('book').querySelectorAll('option[value="'+n.id+'"]'))op.textContent=dlgName(n,i)
})
document.getElementById('book').addEventListener('change',async e=>{
 const f=e.target,c=f.dataset?.face;if(!dlg||!c||!f.files[0])return
 const mine=dlg;$('dlgState').textContent='Subiendo imagen…'
 try{const blob=await shrink(f.files[0]),r=await fetch('/api/imagen',{method:'POST',headers:{'Content-Type':blob.type,'X-Mesa':'1'},body:blob}),d=await r.json();if(!r.ok)throw Error(d.error);if(dlg!==mine)return;dlg.put[c]=d.image;dlg.pics[c]=URL.createObjectURL(blob);dlg.changed=true;drawDlg();$('dlgState').textContent='Imagen lista. Guarda el diálogo para aplicarla.'}
 catch(err){if($('dlgState'))$('dlgState').textContent=err.message||'No se pudo subir la imagen.'}
})
document.getElementById('book').addEventListener('click',async e=>{
 const b=e.target.closest('[data-dlg]');if(!b||!dlg)return
 const k=b.dataset.dlg,i=+b.closest('[data-n]')?.dataset.n,n=dlg.d.nodos[i],me={name:dlg.name,art:dlgArt}
 if(k==='back'){if(dlg.changed&&!confirm('Hay cambios sin guardar. ¿Salir del diálogo?'))return;dlg=null;npcKey='';openNpcs();return}
 if(k==='test')return talk.preview(me,dlg.d,'',dlg.rel)
 if(k==='testhere')return talk.preview(me,dlg.d,n.id,dlg.rel)
 if(k==='save'){
  const mine=dlg;b.disabled=true;$('dlgState').textContent='Guardando…'
  try{
   const d=dlg.d,empty=d.nodos.every(x=>!x.texto.trim()&&!x.opciones.length)
   if(empty&&!confirm('El diálogo está vacío: a partir de ahora responderá el DM. ¿Guardar así?')){b.disabled=false;$('dlgState').textContent='';return}
   await mesa({kind:'npc',op:'dialog',id:dlg.id,updated:dlg.updated,dialog:empty?null:d,faces:dlg.put})
   mine.changed=false;if(dlg===mine){const rel=dlg.rel;await openDialog(dlg.id,true);if(dlg)dlg.rel=rel;$('dlgState').textContent='Diálogo guardado.'}sync()
  }catch(err){b.disabled=false;$('dlgState').textContent=err.message}
  return
 }
 const y=scrollY,box=$('book').closest('#wScroll'),z=box?.scrollTop
 if(k==='part')dlgPart()
 else if(k==='opt')n.opciones.push({texto:'',a:'',si:'',efecto:''})
 else if(k==='dropopt')n.opciones.splice(+b.closest('[data-o]').dataset.o,1)
 else if(k==='dropface'){dlg.put[b.dataset.c]=null;delete dlg.pics[b.dataset.c]}
 else if(k==='drop'){
  if(!confirm('¿Eliminar la parte '+(i+1)+'? Las respuestas que llevaban a ella terminarán la conversación.'))return
  dlg.d.nodos.splice(i,1);for(const x of dlg.d.nodos)for(const o of x.opciones)if(o.a===n.id)o.a=''
  if(dlg.d.inicio===n.id)dlg.d.inicio=dlg.d.nodos[0]?.id||'';if(dlg.d.conocido===n.id)dlg.d.conocido=''
 }
 dlg.changed=true;drawDlg();scrollTo(0,y);if(box)box.scrollTop=z
 if(k==='part')$('book').querySelector('.dlgPart:last-of-type textarea')?.scrollIntoView({block:'center'})
})
