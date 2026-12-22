// Pestaña «Mapa»: exploración por casillas sobre la imagen del nivel o sobre un nivel construido por el DM
// (suelos, paredes, objetos de escenario y módulos: public/tiles.js). Los jugadores se mueven con clic o con WASD.
let worldMap=null,mapPlace=null,mapScene=null,mapBuilt=''
const placeImage=id=>director?places.find(p=>p.id===id)?.image:myPlace?.id===id?myPlace.image:null
function openMap(){
 mapScene||=new MapScene()
 const built=[seat,director,worldMap?.place??'none',worldMap?.cols,worldMap?.rows].join('/')
 if(mapBuilt!==built||!$('mapSlot')){
 mapBuilt=built;bookKey='map'
 $('book').innerHTML=mapShell()
 if(worldMap)$('mapSlot').append(mapScene.el)
 mapScene.mode='mover';mapScene.sel=null;if(director&&worldMap)setTimeout(paintBuild)
 }
 if(!worldMap)return
 mapScene.set(worldMap,{dm:director,bg:placeImage(worldMap.place)})
 mapScene.modules=[...MODULES,...(worldMap.modules||[]).map(m=>({name:m.name+' (guardado)',saved:m.id,cells:{w:m.w,h:m.h,tiles:[...m.tiles],props:[...m.props]}}))]
 mapScene.onAction=act=>mapAct(act)
 mapScene.onCopy=saveModule
 mapScene.onBuild=paintBuild
 mapScene.onLabel=(cell,old)=>{const text=prompt(old?'Rótulo (déjalo vacío para quitarlo):':'Texto del rótulo (por ejemplo «Recepción»):',old?.text||'');if(text!==null)mapAct({op:'label',x:cell.x,y:cell.y,text})}
 paintZoom()
 mapScene.onContainer=t=>openBox(t)
 if($('nearBoxes'))$('nearBoxes').innerHTML=nearBoxes()
 mapScene.onSelect=t=>{if($('mapSel'))$('mapSel').textContent=t.name+(t.kind==='enemy'?' · enemigo':t.kind==='object'?' · objeto':'')}
 if(director){
 $('mapLock').checked=worldMap.locked;$('mapVision').checked=worldMap.vision
 const enemies=worldMap.tokens.filter(t=>t.kind==='enemy'&&!t.hidden).length
 $('mapFightBtn').textContent='⚔ Pelear con '+enemies+' enemigo'+(enemies===1?'':'s')+' visible'+(enemies===1?'':'s')
 $('mapFightBtn').disabled=!enemies
 }else{
 const me=worldMap.tokens.find(t=>t.mine)
 $('mapHint').textContent=worldMap.locked?'El DM bloqueó el mapa por ahora.':fighting(seat)?'Estás en una pelea: muévete en tu turno.':me?'Muévete con W A S D o las flechas, o toca una casilla iluminada (hasta '+worldMap.move+' casillas). '+(worldMap.vision?'Al avanzar exploras lo que te rodea; las paredes tapan la vista.':''):''
 }
}
function mapShell(){
 const place=places.find(p=>p.id===worldMap?.place)||myPlace
 const head='<small>'+(director?'Dirección · Mapa del nivel':'Mapa')+'</small><h1>'+(place?'Nivel '+esc(place.code)+' · '+esc(place.name):'Mapa')+'</h1>'
 if(!director){
 if(!worldMap)return head+'<article>Todavía no estás en ningún nivel. Tu DM te llevará a uno.</article>'
 return head+'<div class="row"><p class="muted" id="mapHint" style="flex:1"></p>'+zoomBar()+'</div><div id="mapSlot"></div><div id="nearBoxes"></div><p class="muted small">Tu ficha brilla en dorado. Los enemigos se ven en rojo, los objetos en azul y los contenedores en dorado (gris si ya se abrieron). Las zonas oscuras aún no se exploran. Los personajes se ven en morado.</p>'
 }
 const opts=places.map(p=>'<option value="'+p.id+'"'+(p.id===worldMap?.place?' selected':'')+'>Nivel '+esc(p.code)+' · '+esc(p.name)+'</option>').join('')
 // Por ahora solo las Virutas andan por el mapa; las demás criaturas quedan para pruebas de combate (pestaña Peleas).
 const creatures=(library?.creatures||[]).filter(c=>c.mapa).map(c=>'<option value="'+c.id+'">'+esc(c.nombre)+' · Nv '+c.nivel+'</option>').join('')
 return head+`<div class="row"><button onclick="vidaLobby.dirigir()">Mundo vivo</button><select id="mapPlaceSel" aria-label="Nivel" onchange="mapPlace=+this.value;mapBuilt='';sync()">${worldMap?'':'<option value="">Elige un nivel…</option>'}${opts}</select><span class="muted" id="mapSel">Elige una herramienta y toca el mapa.</span></div>
 <div class="maptools">${[['mover','Mover fichas'],['revelar','Revelar zona'],['ocultar','Ocultar zona'],['enemigo','Poner enemigo'],['objeto','Poner objeto'],['contenedor','Poner contenedor'],['npc','Poner personaje'],['esconder','Esconder / mostrar ficha'],['borrar','Quitar ficha']].map(([k,l])=>'<button data-mode="'+k+'" class="'+(k==='mover'?'chosen':'')+'" onclick="mapMode(\''+k+'\')">'+l+'</button>').join('')}</div>
 <div class="row maptools2"><select id="mapCreature" aria-label="Criatura">${creatures}</select><input id="mapObject" maxlength="40" placeholder="Nombre del objeto (cofre, puerta…)"><select id="mapContainer" aria-label="Contenedor">${lootTypes.map(t=>'<option value="'+t.key+'">'+esc(t.name)+' · '+esc(t.apparition||'')+'</option>').join('')}</select><select id="mapNpc" aria-label="Personaje">${(npcs||[]).map(n=>'<option value="'+n.id+'">'+esc(n.name)+'</option>').join('')}</select><label class="inline"><input type="checkbox" id="mapHidden"> Colocar escondido</label></div>
 ${worldMap?buildPanel():''}
 <div class="row" style="justify-content:flex-end">${zoomBar()}</div>
 ${worldMap?'<div id="mapSlot"></div>':'<article>Elige un nivel.</article>'}
 <div class="row maptools2"><label class="inline"><input type="checkbox" id="mapLock" onchange="mapAct({op:'settings',locked:this.checked})"> Bloquear movimiento de jugadores</label><label class="inline"><input type="checkbox" id="mapVision" onchange="mapAct({op:'settings',vision:this.checked})"> Visión automática (revelan al moverse)</label></div>
 <div class="row maptools2"><button onclick="if(confirm('¿Revelar todo el mapa?'))mapAct({op:'fog',all:true,reveal:true})">Revelar todo</button><button onclick="if(confirm('¿Cubrir todo el mapa con niebla?'))mapAct({op:'fog',all:true,reveal:false})">Ocultar todo</button>
 <label>Columnas<input type="number" id="mapCols" min="6" max="500" value="${worldMap?.cols||24}"></label><label>Filas<input type="number" id="mapRows" min="4" max="500" value="${worldMap?.rows||14}"></label><button onclick="mapAct({op:'settings',cols:+$('mapCols').value,rows:+$('mapRows').value})">Cambiar cuadrícula</button></div>
 <article class="call"><div class="row"><select id="mapFightMode" aria-label="Modo"><option value="tactica">Táctico</option><option value="declarada">Declarado</option></select><button class="primary" id="mapFightBtn" onclick="mapFight()">⚔ Pelear</button></div><p class="muted small">Entran tus jugadores que están en este nivel contra los enemigos visibles del mapa. La pelea ocurre ahí mismo, desde donde está cada quien.</p></article>`
}
function mapMode(k){mapScene.mode=k;for(const b of document.querySelectorAll('.maptools button'))b.classList.toggle('chosen',b.dataset.mode===k);$('mapSel').textContent={mover:'Toca una ficha y luego una casilla.',revelar:'Arrastra sobre el mapa para revelar.',ocultar:'Arrastra para cubrir con niebla.',enemigo:'Toca una casilla libre para poner la criatura elegida.',objeto:'Escribe el nombre y toca una casilla libre.',contenedor:'Elige el contenedor y toca una casilla libre. Los jugadores lo abren estando al lado.',esconder:'Toca una ficha para esconderla o mostrarla a los jugadores.',borrar:'Toca una ficha para quitarla.',npc:'Elige el personaje y toca una casilla libre. Los jugadores que no lo conocen lo ven como «Desconocido».',agujero:'Toca suelo libre o un agujero aislado para sortear su tamaño.',pincel:'Pincel: arrastra para pintar.',rect:'Rectángulo: arrastra para rellenar.',cuarto:'Cuarto: arrastra para levantar paredes y suelo.',modulo:'Toca el mapa para estampar el módulo. R lo gira.',copiar:'Arrastra sobre lo construido para guardarlo como módulo.',rotulo:'Toca una casilla para poner, cambiar o quitar un rótulo.'}[k]||'';if(typeof paintBuild==='function'&&$('buildHint'))paintBuild()}
function mapAct(act){
 if(act.op==='move')return live.move(act)
 if(!worldMap)return Promise.resolve()
 const extra={}
 if(act.op==='add'&&act.tokenKind==='enemy'){extra.creature=+$('mapCreature').value;extra.hidden=$('mapHidden').checked}
 if(act.op==='add'&&act.tokenKind==='container'){extra.container=$('mapContainer').value;extra.hidden=$('mapHidden').checked}
 if(act.op==='add'&&act.tokenKind==='npc'){extra.npc=+$('mapNpc').value;extra.hidden=$('mapHidden').checked;if(!extra.npc){$('notice').textContent='No hay personajes: créalos en la pestaña Relaciones.';return Promise.resolve()}}
 if(act.op==='add'&&act.tokenKind==='object'){extra.name=$('mapObject').value;extra.hidden=$('mapHidden').checked;if(!extra.name.trim()){$('notice').textContent='Escribe el nombre del objeto.';return Promise.resolve()}}
 return sync({kind:'map',place:worldMap.place,...act,...extra})
}
async function mapFight(){
 if(!confirm('¿Empezar la pelea con los enemigos visibles?'))return
 await sync({kind:'map',op:'fight',place:worldMap.place,mode:$('mapFightMode').value,name:'Encuentro en '+(places.find(p=>p.id===worldMap.place)?.name||'el mapa')})
 const f=fights.find(f=>f.status==='combat'&&f.place===worldMap.place)
 if(f){fightSel=null;watchFight(f.id)}
}

// ---------- contenedores (ruletas de loot) ----------
let lootTypes=[]
const lootType=k=>lootTypes.find(t=>t.key===k)
const lootCost=c=>[c?.energia&&c.energia+' energía',c?.mana&&c.mana+' maná',c?.cobre&&coinText(c.cobre)].filter(Boolean).join(' · ')||'gratis'
function nearBoxes(){
 const me=worldMap?.tokens.find(t=>t.mine);if(!me)return ''
 const boxes=worldMap.tokens.filter(t=>t.container&&Math.max(Math.abs(t.x-me.x),Math.abs(t.y-me.y))<=1)
 if(!boxes.length)return ''
 return '<article class="call"><h2>Junto a ti</h2>'+boxes.map(t=>{const type=lootType(t.container.key),broken=t.container.brokenUntil&&t.container.brokenUntil>Date.now()
 return '<div class="gear"><div class="row"><b>'+esc(t.name)+'</b>'+(t.container.opened?'<span class="muted">Ya abierto</span>':broken?'<span class="warn">Descompuesta</span>':'<button class="primary" onclick="openBox(worldMap.tokens.find(x=>x.id===\''+t.id+'\'))">Abrir · '+esc(lootCost(type?.cost))+'</button>')+'</div><details><summary>Probabilidades (d100)</summary>'+lootTable(type)+'</details></div>'}).join('')+'</article>'
}
function lootTable(type){
 if(!type)return ''
 return '<p class="muted small">'+esc(type.description||'')+(type.once?' Una sola apertura.':' Se puede usar varias veces.')+'</p>'+(type.note?'<p class="muted small">'+esc(type.note)+'</p>':'')+'<table class="probs">'+type.summary.map(x=>'<tr><td><b>'+esc(x.premio)+'</b></td><td><b>'+x.pct+'%</b></td><td class="muted small">'+compactNumbers(x.numbers)+'</td></tr>').join('')+'</table>'
}
async function openBox(t){
 if(!t)return
 const me=worldMap.tokens.find(x=>x.mine),type=lootType(t.container?.key)
 if(!me||Math.max(Math.abs(t.x-me.x),Math.abs(t.y-me.y))>1){$('notice').textContent='Acércate a '+t.name+' (a una casilla) para abrirlo.';return}
 if(t.container.opened){$('notice').textContent=t.name+' ya está abierto.';return}
 if(!confirm('¿Abrir '+t.name+'? Coste: '+lootCost(type?.cost)+'.'))return
 const before=sheets[seat]?.lastLoot?.at
 await sync({kind:'loot',op:'open',place:worldMap.place,token:t.id})
 const r=sheets[seat]?.lastLoot
 if(r&&r.at!==before){sfx('cofre');animateRoll({onLand:()=>sfx({none:'nada',coins:'monedas',item:'objeto',mimic:'mimic',explosion:'explosion',broken:'roto',mark:'magia',evolve:'nivel'}[r.effect]||'objeto',null,'cofres'),sides:100,total:r.roll,title:r.container+' · d100',hold:true,caption:'<div class="prizeReveal">'+(r.img?prizeIcon(r.img,null):'')+(r.bono?'<span class="muted">'+r.natural+' + '+r.bono+' de suerte = '+r.roll+'</span>':'')+'<b>'+esc(r.text)+'</b><span class="muted">'+esc(r.premio)+'</span></div>'})}
}

// ---------- zoom ----------
function zoomBar(){return '<div class="zoomBar" role="group" aria-label="Zoom del mapa">'+[[0,'Ajustar'],[32,'32'],[48,'48'],[64,'64']].map(([z,l])=>'<button data-zoom="'+z+'" onclick="mapScene.setZoom('+z+');paintZoom()">'+l+'</button>').join('')+'</div>'}
function paintZoom(){for(const b of document.querySelectorAll('.zoomBar button'))b.classList.toggle('chosen',+b.dataset.zoom===(mapScene?.zoom>0?mapScene.zoom:0))}

// ---------- constructor de niveles (DM) ----------
function panelSectores(){
 if(String(placeOf(worldMap.place)?.code)!=='0')return ''
 if(worldMap.cols===300&&worldMap.rows===300)return `<div class="row maptools2"><button onclick="remodelarPlaza()">Remodelar A0 B0</button><span class="small">En el campamento remodelado, colocar Virutas visibles crea una bandada de cinco.</span><b>Ir al sector</b>${Array.from({length:9},(_,i)=>`<button onclick="irSector(${i})">A${1-Math.floor(i/3)} B${i%3-1}</button>`).join('')}</div>`
 if(worldMap.cols!==96||worldMap.rows!==64)return ''
 return `<details><summary>Ampliar el Lobby · 9 sectores de 100 × 100</summary>
 <p>Se conserva el plano en el centro, se abren cuatro accesos y se cubre el exterior con niebla. Guarda una copia en Tiled antes de ampliar.</p>
 <div class="row maptools2"><label>Semilla exterior<input type="number" id="semillaLobby" min="1" max="999999" value="1701" oninput="$('vistaLobby').hidden=true"></label>
 <button onclick="preverLobby()">Vista previa</button></div>
 <div id="vistaLobby" hidden><canvas width="300" height="300" style="width:min(100%,540px);image-rendering:pixelated"></canvas>
 <p class="small">En violeta se marca la bruma y en negro los agujeros. El norte queda arriba.</p><button class="primary">Ampliar a 300 × 300</button></div></details>`
}
function remodelarPlaza(){
 if(confirm('Se reemplazarán el plano y la niebla de A0 B0. Las fichas del centro se reubicarán, se moverán las máquinas y se poblarán los nueve sectores con Virutas. Guarda un respaldo de la mesa antes de seguir. ¿Remodelar?'))mapAct({op:'campamento',rev:worldMap.rev,plano:worldMap.plano})
}
function irSector(i){
 const s=mapScene
 s.setZoom(16)
 s.pan(s.cam.x+s.w/2-(i%3*100+50)*s.cell,s.cam.y+s.h/2-(Math.floor(i/3)*100+50)*s.cell)
}
async function preverLobby(){
 const seed=+$('semillaLobby').value,place=worldMap.place,box=$('vistaLobby')
 box.hidden=true
 try{
  const res=await fetch('/api',{method:'POST',headers:{'Content-Type':'application/json','X-Mesa':'1'},body:JSON.stringify({kind:'map',place,op:'previewSectores',activeSeat:seat,seed})})
  const p=await res.json()
  if(!res.ok)throw Error(p.error||'No se pudo preparar el plano.')
  if(!box.isConnected||seed!==+$('semillaLobby').value)return
  const g=box.querySelector('canvas').getContext('2d')
  for(let i=0;i<p.tiles.length;i++){
   g.fillStyle=p.props[i]==='6'?'#000':({w:'#332526',j:'#645178',f:'#fff8b3',i:'#787577',s:'#c87c42'})[p.tiles[i]]||'#e8c375'
   g.fillRect(i%300,Math.floor(i/300),1,1)
  }
  box.querySelector('button').onclick=()=>{
   if(place===worldMap.place&&confirm('¿Ampliar este Lobby? El cambio se guarda para toda la mesa.'))mapAct({op:'sectores',seed,rev:p.rev,plano:p.plano})
  }
  box.hidden=false
 }catch(e){$('notice').textContent=e.message}
}
function buildPanel(){
 const defs=worldMap.defs||{tiles:[],props:[]},b=mapScene?.build||{}
 const sw=(layer,d)=>'<button class="swatch" data-layer="'+layer+'" data-k="'+ea(d.k)+'" title="'+ea(d.name+(d.walk?'':' · no se pasa')+(d.sight?'':' · tapa la vista'))+'" onclick="pickBrush(\''+layer+'\',\''+d.k+'\')"><img alt="'+ea(d.name)+'" src="'+tileSwatch(layer,d.k)+'"></button>'
 const floors=defs.tiles.filter(d=>d.walk&&d.k!=='.'),walls=defs.tiles.filter(d=>d.wall)
 const opt=(list,sel)=>list.map(d=>'<option value="'+d.k+'"'+(d.k===sel?' selected':'')+'>'+esc(d.name)+'</option>').join('')
 return `<details class="buildPanel" open><summary><b>Construir el nivel</b> <span class="muted small">suelos, paredes, objetos y módulos</span></summary>
 ${panelSectores()}
 <div class="maptools">${[['pincel','Pincel'],['agujero','Agujero · 1–7'],['rect','Rectángulo'],['cuarto','Cuarto'],['modulo','Módulo'],['copiar','Guardar módulo'],['rotulo','Rótulo']].map(([k,l])=>'<button data-mode="'+k+'" onclick="mapMode(\''+k+'\')">'+l+'</button>').join('')}</div>
 <div class="row maptools2">
 <label>Buscar pieza<input type="search" placeholder="Ej. columna" oninput="buscarPieza(this.value)"></label>
 <label>Ancho del pincel<select onchange="mapScene.build.radius=+this.value">${[0,1,2,3].map(r=>`<option value="${r}" ${r===(b.radius||0)?'selected':''}>${r*2+1} × ${r*2+1}</option>`).join('')}</select></label>
 <span class="muted small">Alt + clic toma una muestra de la capa elegida.</span>
 </div>
 <p class="small">Pieza elegida: <b id="brushName"></b></p><p class="muted small" id="buildHint">Elige una pieza y una herramienta. Las paredes no se atraviesan y tapan la vista; los objetos marcados como «no se pasa» bloquean la casilla.</p>
 <h3>Suelos y paredes</h3><div class="swatches">${defs.tiles.map(d=>sw('tiles',d)).join('')}</div>
 <h3>Objetos de escenario</h3><div class="swatches">${defs.props.map(d=>sw('props',d)).join('')}</div>
 <div class="row maptools2"><label>Suelo de cuartos y módulos<select id="bFloor" onchange="mapScene.build.floor=this.value">${opt(floors,b.floor||'a')}</select></label><label>Pared<select id="bWall" onchange="mapScene.build.wall=this.value">${opt(walls,b.wall||'w')}</select></label>
 <label>Módulo<select id="bModule" onchange="mapScene.build.module=+this.value;mapScene.build.rot=0;paintBuild()"></select></label><button onclick="mapScene.build.rot=(mapScene.build.rot+1)%4;paintBuild()">↻ Girar (R)</button><button id="bModuleDel" onclick="deleteModule()" hidden>Borrar módulo guardado</button></div>
 <div class="row maptools2"><label>Generar un nivel nuevo<select id="bTheme" onchange="$('bPreview').hidden=true">${Object.entries(LEVEL_THEMES).map(([k,t])=>'<option value="'+k+'">'+esc(t.name)+'</option>').join('')}</select></label><label class="inline"><input type="checkbox" id="bFog" checked> Cubrir con niebla</label><label>Semilla<input id="bSeed" type="number" min="1" max="999999" value="${1+Math.floor(Math.random()*999999)}" oninput="$('bPreview').hidden=true"></label><button onclick="generateMap(true)">Previsualizar</button><button class="primary" onclick="generateMap()">Generar</button><button onclick="clearBuild()">Quitar lo construido</button>${worldMap.template?'<button onclick="loadTemplate()">Cargar plano oficial del nivel</button>':''}</div>
 <figure hidden id="bPreview"><canvas aria-label="Vista previa del generador"></canvas><figcaption role="status"></figcaption></figure>
 <div class="row maptools2"><button onclick="tiledDownload().catch(e=>{$('tiledState').textContent=e.message})">Descargar para Tiled</button><label class="fileBtn">Importar de Tiled (.tmj o .tmx)<input type="file" accept=".tmj,.tmx,.json,.xml" onchange="tiledUpload(this)"></label><span id="tiledState" class="small" role="status"></span></div>
 <p class="muted small">Para hacer mapas con calma en la computadora: descarga el paquete, ábrelo con Tiled (gratis) y trae aquí el archivo. Tus ayudantes no necesitan entrar a la mesa.</p>
 <p class="muted small">El generador reemplaza todo lo construido en este nivel (las fichas se quedan y, si caen en una pared, se mueven a la casilla libre más cercana). Lo que no construyas deja ver la imagen del nivel.</p></details>`
}
function buscarPieza(value){
 const clean=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'')
 const q=clean(value.trim())
 for(const b of document.querySelectorAll('.buildPanel .swatch'))b.style.display=clean(b.title).includes(q)?'':'none'
}
function pickBrush(layer,k){mapScene.build.layer=layer;mapScene.build.k=k;if(!['pincel','rect'].includes(mapScene.mode))mapMode('pincel');paintBuild()}
function paintBuild(){
 const b=mapScene.build
 for(const el of document.querySelectorAll('.swatch'))el.classList.toggle('chosen',el.dataset.layer===b.layer&&el.dataset.k===b.k)
 const def=(worldMap?.defs?.[b.layer]||[]).find(d=>d.k===b.k);if($('brushName'))$('brushName').textContent=def?def.name+(def.walk?'':' · no se pasa')+(def.sight?'':' · tapa la vista'):''
 const sel=$('bModule');if(sel){const mods=mapScene.modules||[];if(b.module>=mods.length)b.module=0;sel.innerHTML=mods.map((m,i)=>'<option value="'+i+'"'+(i===b.module?' selected':'')+'>'+esc(m.name)+'</option>').join('');$('bModuleDel').hidden=!mods[b.module]?.saved}
 const hint=$('buildHint');if(hint)hint.textContent={agujero:'Toca una vez para crear de 1 a 7 casillas conectadas. El tamaño se ajusta al espacio seguro disponible.',pincel:'Pincel: arrastra sobre el mapa para pintar la pieza elegida.',rect:'Rectángulo: arrastra para rellenar con la pieza elegida.',cuarto:'Cuarto: arrastra para levantar paredes alrededor y poner suelo dentro.',modulo:'Módulo: toca el mapa para estamparlo (su esquina superior izquierda va donde tocas). R lo gira.',copiar:'Guardar módulo: arrastra sobre lo que construiste para guardarlo como módulo para todos los DM.',rotulo:'Rótulo: toca una casilla para escribir el nombre de una zona (los jugadores lo ven al explorarla). Tócalo otra vez para cambiarlo o quitarlo.'}[mapScene.mode]||hint.textContent
}
async function saveModule(c){
 const name=prompt('Nombre del módulo ('+c.w+' × '+c.h+'):');if(!name)return
 await mapAct({op:'module',name,w:c.w,h:c.h,tiles:c.tiles,props:c.props})
}
function deleteModule(){const m=mapScene.modules[mapScene.build.module];if(m?.saved&&confirm('¿Borrar el módulo «'+m.name+'» para todos los DM?')){mapScene.build.module=0;mapAct({op:'moduleDelete',id:m.saved})}}
async function generateMap(preview=false){
 const seed=+$('bSeed').value,theme=$('bTheme').value,place=worldMap.place,cols=worldMap.cols,rows=worldMap.rows
 if(!Number.isInteger(seed)||seed<1||seed>999999){$('notice').textContent='Elige una semilla del 1 al 999999.';return}
 if(!preview&&!confirm('¿Generar un nivel nuevo? Se reemplaza todo lo construido en este mapa.'))return
 if(worldMap.cols*worldMap.rows>20000){$('notice').textContent='Generando el nivel…';await new Promise(r=>setTimeout(r,60))}
 if(place!==worldMap?.place||cols!==worldMap.cols||rows!==worldMap.rows||seed!==+$('bSeed')?.value||theme!==$('bTheme')?.value)return
 const g=generateLevel(cols,rows,theme,seed)
 if(preview){
  const frame=$('bPreview'),cv=frame.querySelector('canvas'),c=cv.getContext('2d'),scale=Math.max(1,Math.min(12,Math.floor(900/Math.max(cols,rows))))
  cv.width=cols*scale;cv.height=rows*scale;c.imageSmoothingEnabled=false
  mapScene.drawLayers.call(Object.assign(Object.create(mapScene),{data:{cols,rows,...g},_blocks:null}),c,scale,0,0,cols-1,rows-1,0,{static:true})
  frame.querySelector('figcaption').textContent=LEVEL_THEMES[theme].name+' · Semilla '+seed+' · '+cols+' × '+rows+' · Sin aplicar'
  frame.hidden=false;$('notice').textContent=''
  frame.scrollIntoView({block:'nearest'})
  return
 }
 await mapAct({op:'layout',tiles:g.tiles,props:g.props,spawn:g.spawn,fog:$('bFog').checked?'hide':undefined})
}
function clearBuild(){if(confirm('¿Quitar todo lo construido? Vuelve a verse solo la imagen del nivel.'))mapAct({op:'layout',tiles:'',props:''})}
function loadTemplate(){if(confirm('¿Cargar el plano oficial de este nivel? Reemplaza lo construido y los rótulos, y vuelve a cubrir el mapa con niebla. Las fichas se quedan.'))mapAct({op:'template'})}
