// Niveles del mundo: cabecera de la mesa (todos) y pestaña «Niveles» (solo DM).
const placeLabel=p=>'Nivel '+p.code+' · '+p.name
const placeOf=id=>places.find(p=>p.id===id)

function drawHero(){
 const img=$('placeImg'),canvas=document.querySelector('.hero canvas')
 let src=null,kicker,title,text
 if(director){
 const here=places.filter(p=>assigned.some(n=>sheets[n]?.place===p.id))
 kicker='Dirección · '+places.length+' niveles en el mundo'
 title='Niveles del mundo'
 text=assigned.length?(here.length?'Tus jugadores están en '+here.map(p=>placeLabel(p)+' ('+assigned.filter(n=>sheets[n]?.place===p.id).length+')').join(', ')+'.':'Ninguno de tus jugadores tiene nivel asignado.')+' Gestiónalos en la pestaña Niveles.':'Cuando tus jugadores acepten su invitación podrás moverlos entre niveles.'
 }else if(myPlace){
 src=myPlace.image;kicker='Nivel '+myPlace.code;title=myPlace.name;text=myPlace.description
 }else{
 kicker='Sin nivel';title='Esperando al director';text='Tu DM te llevará a tu primer nivel.'
 }
 if(src){if(img.getAttribute('src')!==src)img.src=src}else img.removeAttribute('src')
 img.hidden=!src;canvas.hidden=!!src
 $('heroKicker').textContent=kicker;$('heroTitle').textContent=title;$('heroText').textContent=text
}

function openPlaces(){
 const editing=document.activeElement?.closest?.('#book')&&/INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)
 const key=['places',seat,JSON.stringify(places),assigned.map(n=>n+':'+sheets[n]?.place+':'+sheets[n]?.rev).join(),roster.map(x=>x.username).join()].join('/')
 if(bookKey===key||editing&&bookKey.startsWith('places/'))return
 bookKey=key
 const options=current=>'<option value="">Sin nivel</option>'+places.map(p=>'<option value="'+p.id+'"'+(p.id===current?' selected':'')+'>'+esc(placeLabel(p))+'</option>').join('')
 $('book').innerHTML=`<small>Mundo · Solo dirección</small><div class="row"><h1>Niveles</h1><button class="primary" onclick="editPlace()">Nuevo nivel</button></div>
 <p>Cada jugador solo ve el nivel en el que está: su imagen, nombre y descripción aparecen en su mesa. Los demás niveles quedan ocultos para él.</p>
 <article class="moves"><h2>Ubicación de mis jugadores</h2>${assigned.length?assigned.map(n=>'<div class="row gear"><span>'+esc(playerLabel(n))+'</span><select aria-label="Nivel de '+esc(nameOf(n))+'" onchange="movePlayer('+n+',this.value)">'+options(sheets[n]?.place??null)+'</select></div>').join(''):'<p class="muted">Aún no hay jugadores registrados en tu grupo.</p>'}</article>
 <div class="places">${places.map(p=>{
 const here=assigned.filter(n=>sheets[n]?.place===p.id)
 return `<article class="place">${p.image?'<img loading="lazy" alt="" src="'+p.image+'">':'<div class="noimg">Sin imagen</div>'}<div class="body"><small>Nivel ${esc(p.code)}</small><h2>${esc(p.name)}</h2><p class="muted">${esc(p.description)||'Sin descripción.'}</p><div class="chips">${here.map(n=>'<span>'+esc(sheets[n].name||nameOf(n))+'</span>').join('')||'<em class="muted">Ninguno de tus jugadores está aquí</em>'}</div><div class="row"><button onclick="editPlace(${p.id})">Editar</button><button onclick="removePlace(${p.id})">Eliminar</button></div></div></article>`
 }).join('')||'<article>No hay niveles. Crea el primero con «Nuevo nivel».</article>'}</div>`
}

function movePlayer(n,value){
 const place=value===''?null:Number(value),target=placeOf(place)
 if(!confirm('¿Llevar a '+(sheets[n].name||nameOf(n))+' a '+(target?placeLabel(target):'ningún nivel')+'? Dejará de ver su nivel actual.')){bookKey='';openPlaces();return}
 sync({kind:'sheet',player:n,rev:sheets[n].rev,op:'move',place})
}
function removePlace(id){
 const p=placeOf(id)
 if(confirm('¿Eliminar '+placeLabel(p)+'? Esta acción no se puede deshacer.'))sync({kind:'place',op:'delete',id})
}

let draft=null
function placeDialog(){
 let d=$('placeDialog')
 if(d)return d
 d=document.createElement('dialog');d.id='placeDialog'
 d.innerHTML=`<form method="dialog"><h2 id="pdTitle"></h2>
 <div class="row"><label>Número<input id="pdCode" maxlength="12" placeholder="0"></label><label style="flex:1">Nombre<input id="pdName" maxlength="80" style="width:100%" placeholder="El Lobby"></label></div>
 <label for="pdText">Descripción para el jugador</label><textarea id="pdText" maxlength="1500" placeholder="Lo que ve el jugador al llegar…"></textarea>
 <label>Imagen<input id="pdFile" type="file" accept="image/webp,image/png,image/jpeg" style="width:100%"></label>
 <img id="pdPreview" alt="" hidden><p class="muted" id="pdState"></p>
 <div class="row"><button type="button" id="pdClear">Quitar imagen</button><button value="cancel">Cancelar</button><button class="primary" id="pdSave">Guardar nivel</button></div></form>`
 document.body.append(d)
 $('pdFile').onchange=uploadPlaceImage
 $('pdClear').onclick=()=>{draft.image=null;showPreview(null)}
 d.querySelector('form').onsubmit=e=>{if(e.submitter?.value!=='cancel'){e.preventDefault();savePlace()}}
 return d
}
function showPreview(src){$('pdPreview').hidden=!src;if(src)$('pdPreview').src=src;else $('pdPreview').removeAttribute('src');$('pdClear').hidden=!src}
function editPlace(id){
 const p=placeOf(id),d=placeDialog()
 draft={id:p?.id,updated:undefined,image:undefined}
 $('pdTitle').textContent=p?'Editar '+placeLabel(p):'Nuevo nivel'
 $('pdCode').value=p?.code??'';$('pdName').value=p?.name??'';$('pdText').value=p?.description??''
 $('pdFile').value='';$('pdState').textContent='Se reduce a 1600 px de ancho antes de subirla (máximo 4 MB).'
 showPreview(p?.image||null)
 d.showModal()
}
async function shrink(file){
 const bitmap=await createImageBitmap(file),scale=Math.min(1,1600/bitmap.width)
 const c=document.createElement('canvas');c.width=Math.round(bitmap.width*scale);c.height=Math.round(bitmap.height*scale)
 c.getContext('2d').drawImage(bitmap,0,0,c.width,c.height)
 const encode=type=>new Promise(r=>c.toBlob(r,type,.85))
 const webp=await encode('image/webp')
 return webp?.type==='image/webp'?webp:encode('image/jpeg')
}
async function uploadPlaceImage(){
 const file=$('pdFile').files[0];if(!file)return
 $('pdSave').disabled=true;$('pdState').textContent='Subiendo imagen…'
 try{
 const blob=await shrink(file)
 const r=await fetch('/api/imagen',{method:'POST',headers:{'Content-Type':blob.type,'X-Mesa':'1'},body:blob})
 const data=await r.json()
 if(!r.ok)throw Error(data.error)
 draft.image=data.image;showPreview(URL.createObjectURL(blob));$('pdState').textContent='Imagen lista. Guarda el nivel para aplicarla.'
 }catch(e){$('pdState').textContent=e.message||'No se pudo subir la imagen.'}
 finally{$('pdSave').disabled=false}
}
function savePlace(){
 const p=placeOf(draft.id)
 const body={kind:'place',op:p?'update':'create',code:$('pdCode').value,name:$('pdName').value,description:$('pdText').value}
 if(p){body.id=p.id;body.updated=p.updated}
 if(draft.image!==undefined)body.image=draft.image
 $('placeDialog').close();sync(body)
}
