// Pestaña «Mapa»: exploración por casillas sobre la imagen del nivel.
let worldMap=null,mapPlace=null,mapScene=null,mapBuilt=''
const placeImage=id=>director?places.find(p=>p.id===id)?.image:myPlace?.id===id?myPlace.image:null
function openMap(){
 mapScene||=new MapScene()
 const built=[seat,director,worldMap?.place??'none'].join('/')
 if(mapBuilt!==built||!$('mapSlot')){
 mapBuilt=built;bookKey='map'
 $('book').innerHTML=mapShell()
 if(worldMap)$('mapSlot').append(mapScene.el)
 mapScene.mode='mover';mapScene.sel=null
 }
 if(!worldMap)return
 mapScene.set(worldMap,{dm:director,bg:placeImage(worldMap.place)})
 mapScene.onAction=act=>mapAct(act)
 mapScene.onSelect=t=>{if($('mapSel'))$('mapSel').textContent=t.name+(t.kind==='enemy'?' · enemigo':t.kind==='object'?' · objeto':'')}
 if(director){
 $('mapLock').checked=worldMap.locked;$('mapVision').checked=worldMap.vision
 const enemies=worldMap.tokens.filter(t=>t.kind==='enemy'&&!t.hidden).length
 $('mapFightBtn').textContent='⚔ Pelear con '+enemies+' enemigo'+(enemies===1?'':'s')+' visible'+(enemies===1?'':'s')
 $('mapFightBtn').disabled=!enemies
 }else{
 const me=worldMap.tokens.find(t=>t.mine)
 $('mapHint').textContent=worldMap.locked?'El DM bloqueó el mapa por ahora.':inFight(seat)?'Estás en una pelea: podrás moverte cuando termine.':me?'Toca una casilla iluminada para moverte (hasta '+worldMap.move+' casillas). '+(worldMap.vision?'Al avanzar exploras lo que te rodea.':''):''
 }
}
function mapShell(){
 const place=places.find(p=>p.id===worldMap?.place)||myPlace
 const head='<small>'+(director?'Dirección · Mapa del nivel':'Mapa')+'</small><h1>'+(place?'Nivel '+esc(place.code)+' · '+esc(place.name):'Mapa')+'</h1>'
 if(!director){
 if(!worldMap)return head+'<article>Todavía no estás en ningún nivel. Tu DM te llevará a uno.</article>'
 return head+'<p class="muted" id="mapHint"></p><div id="mapSlot"></div><p class="muted small">Tu ficha brilla en dorado. Los enemigos se ven en rojo y los objetos en azul. Las zonas oscuras aún no se exploran.</p>'
 }
 const opts=places.map(p=>'<option value="'+p.id+'"'+(p.id===worldMap?.place?' selected':'')+'>Nivel '+esc(p.code)+' · '+esc(p.name)+'</option>').join('')
 const creatures=(library?.creatures||[]).map(c=>'<option value="'+c.id+'">'+esc(c.nombre)+' · Nv '+c.nivel+'</option>').join('')
 return head+`<div class="row"><select id="mapPlaceSel" aria-label="Nivel" onchange="mapPlace=+this.value;mapBuilt='';sync()">${worldMap?'':'<option value="">Elige un nivel…</option>'}${opts}</select><span class="muted" id="mapSel">Elige una herramienta y toca el mapa.</span></div>
 <div class="maptools">${[['mover','Mover fichas'],['revelar','Revelar zona'],['ocultar','Ocultar zona'],['enemigo','Poner enemigo'],['objeto','Poner objeto'],['esconder','Esconder / mostrar ficha'],['borrar','Quitar ficha']].map(([k,l])=>'<button data-mode="'+k+'" class="'+(k==='mover'?'chosen':'')+'" onclick="mapMode(\''+k+'\')">'+l+'</button>').join('')}</div>
 <div class="row maptools2"><select id="mapCreature" aria-label="Criatura">${creatures}</select><input id="mapObject" maxlength="40" placeholder="Nombre del objeto (cofre, puerta…)"><label class="inline"><input type="checkbox" id="mapHidden"> Colocar escondido</label></div>
 ${worldMap?'<div id="mapSlot"></div>':'<article>Elige un nivel.</article>'}
 <div class="row maptools2"><label class="inline"><input type="checkbox" id="mapLock" onchange="mapAct({op:'settings',locked:this.checked})"> Bloquear movimiento de jugadores</label><label class="inline"><input type="checkbox" id="mapVision" onchange="mapAct({op:'settings',vision:this.checked})"> Visión automática (revelan al moverse)</label></div>
 <div class="row maptools2"><button onclick="if(confirm('¿Revelar todo el mapa?'))mapAct({op:'fog',all:true,reveal:true})">Revelar todo</button><button onclick="if(confirm('¿Cubrir todo el mapa con niebla?'))mapAct({op:'fog',all:true,reveal:false})">Ocultar todo</button>
 <label>Columnas<input type="number" id="mapCols" min="6" max="60" value="${worldMap?.cols||24}"></label><label>Filas<input type="number" id="mapRows" min="4" max="40" value="${worldMap?.rows||14}"></label><button onclick="mapAct({op:'settings',cols:+$('mapCols').value,rows:+$('mapRows').value})">Cambiar cuadrícula</button></div>
 <article class="call"><div class="row"><select id="mapFightMode" aria-label="Modo"><option value="tactica">Táctico</option><option value="declarada">Declarado</option></select><button class="primary" id="mapFightBtn" onclick="mapFight()">⚔ Pelear</button></div><p class="muted small">Entran tus jugadores que están en este nivel contra los enemigos visibles del mapa. Los enemigos salen del mapa al empezar.</p></article>`
}
function mapMode(k){mapScene.mode=k;for(const b of document.querySelectorAll('.maptools button'))b.classList.toggle('chosen',b.dataset.mode===k);$('mapSel').textContent={mover:'Toca una ficha y luego una casilla.',revelar:'Arrastra sobre el mapa para revelar.',ocultar:'Arrastra para cubrir con niebla.',enemigo:'Toca una casilla libre para poner la criatura elegida.',objeto:'Escribe el nombre y toca una casilla libre.',esconder:'Toca una ficha para esconderla o mostrarla a los jugadores.',borrar:'Toca una ficha para quitarla.'}[k]}
function mapAct(act){
 if(!worldMap)return
 const extra={}
 if(act.op==='add'&&act.tokenKind==='enemy'){extra.creature=+$('mapCreature').value;extra.hidden=$('mapHidden').checked}
 if(act.op==='add'&&act.tokenKind==='object'){extra.name=$('mapObject').value;extra.hidden=$('mapHidden').checked;if(!extra.name.trim()){$('notice').textContent='Escribe el nombre del objeto.';return}}
 sync({kind:'map',place:worldMap.place,...act,...extra})
}
async function mapFight(){
 if(!confirm('¿Empezar la pelea con los enemigos visibles?'))return
 await sync({kind:'map',op:'fight',place:worldMap.place,mode:$('mapFightMode').value,name:'Encuentro en '+(places.find(p=>p.id===worldMap.place)?.name||'el mapa')})
 if(fights.some(f=>f.status==='combat')){fightSel=null;changePage('fight')}
}
