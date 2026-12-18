// Las dos vistas presentan los mismos objetos y delegan las acciones al motor de la ficha.
const mochila=(()=>{
 const texto=v=>esc(String(v??''))
 const atributo=v=>texto(v).replaceAll('"','&quot;')
 const normal=v=>v.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'')
 const imagen=it=>it.img?'<img alt="" loading="lazy" draggable="false" src="'+atributo(pic(it.img))+'"'+(Number.isFinite(it.hue)?' style="filter:hue-rotate('+it.hue+'deg)"':'')+'>':'<span class="objInicial">'+texto(it.nombre[0])+'</span>'
 function detalles(it){
  const numeros=(v,names)=>Object.entries(names).filter(([k])=>v?.[k]).map(([k,l])=>v[k]+' '+l).join(' · ')
  const datos=[
   ['Referencia',it.identificador],['Clase',it.clasificacion],['Subtipo',it.subtipo],['Estado',it.estado],
   ['Casilla',it.slot],['Peso',it.peso],['Daño',[it.dano_base,it.tipo_dano,it.elemento].filter(Boolean).join(' · ')],
   ['Crítico',it.critico],['Coste',numeros(it.coste,{pa:'PA',pm:'PM',mana:'maná',energia:'energía'})],
   ['Recupera',numeros(it.consumible,{pv:'PV',mana:'maná',energia:'energía'})],
   ['Bonos',it.bonos?.map(b=>b.stat+' '+(b.val>0?'+':'')+b.val).join(' · ')],
   ['Usos restantes',it.quedan],['Usos',it.usos],['Recarga',it.recuperacion],['Enseña',it.ensena?.join(', ')],
   ['Origen',it.origen],['Obtención',it.obtencion]
  ].filter(([,v])=>v===0||v&&v!=='No aplica')
  const parrafos=[['Efecto',it.efecto_base],['Efectos secundarios',it.efectos_secundarios],['Propiedades',it.propiedades],...(it.tecnicas||[]).map(h=>[h.name,h.desc])]
  return `<header class="objTitulo">${imagen(it)}<div><strong>${texto(it.nombre)}</strong><small>${texto([it.tipo,it.rareza,it.rango&&'Rango '+it.rango].filter(Boolean).join(' · '))}</small></div></header>
   <p>${texto(it.descripcion)}</p>${datos.length?'<dl>'+datos.map(([k,v])=>'<dt>'+k+'</dt><dd>'+texto(v)+'</dd>').join('')+'</dl>':''}
   ${parrafos.filter(([,v])=>v&&v!=='Ninguno.').map(([k,v])=>'<h3>'+texto(k)+'</h3><p>'+texto(v)+'</p>').join('')}
   ${it.info?.length?'<ul>'+it.info.map(t=>'<li>'+texto(t)+'</li>').join('')+'</ul>':''}
   ${it.ficha&&/^\/media\/items\/[\w-]+\.webp$/.test(it.ficha)?'<a target="_blank" rel="noopener" href="'+atributo(it.ficha)+'">Abrir ficha ilustrada ↗</a>':''}`
 }
 const categoria=it=>it.slot?'Equipo':it.libro?'Libros':it.material||/material/i.test(it.tipo)?'Materiales':it.consumible||it.efecto||it.id==='apple'?'Consumibles':'Otros'
 function fila(it,equipado,botones){
  const recupera=Object.entries({pv:'PV',mana:'maná',energia:'energía'}).filter(([k])=>it.consumible?.[k]).map(([k,label])=>it.consumible[k]+' '+label).join(' · ')
  const info=[it.rareza,it.rango&&'Rango '+it.rango,it.tipo,recupera&&'Recupera '+recupera,it.dano_base&&'Daño '+it.dano_base,it.quedan!=null&&it.quedan+' usos'].filter(Boolean)
  return `<div class="objFila" data-nombre="${atributo(it.nombre)}" data-cantidad="${Number(it.cant)||1}" data-tipo="${categoria(it)}" data-puesto="${+equipado}" data-busca="${atributo(normal([it.nombre,it.tipo,it.rareza,it.slot,it.identificador,recupera,categoria(it)].join(' ')))}">
    <button class="objVer" type="button" aria-haspopup="dialog">${imagen(it)}<span><strong>${texto(it.nombre)} <em>×${it.cant}</em></strong><small>${texto(info.join(' · '))}</small>${equipado?'<b>Equipado</b>':''}</span><span aria-hidden="true">›</span></button>
    <template>${detalles(it)}</template>${botones?'<div class="objAcciones">'+botones+'</div>':''}</div>`
 }
 function lista(s,busy){
  const items=s.inv.filter(it=>!it.almacen)
  if(!items.length)return '<p class="muted">La mochila está vacía.</p>'
  const tipos=[...new Set(items.map(categoria))]
  return `<div class="objLista"><div class="objFiltros"><input type="search" aria-label="Buscar en inventario" placeholder="Buscar…"><select aria-label="Filtrar objetos"><option value="">Todos</option><option>Equipados</option>${tipos.map(k=>'<option>'+k+'</option>').join('')}</select>
   <select class="objOrden" aria-label="Ordenar inventario"><option value="">Orden original</option><option value="nombre">Nombre A–Z</option><option value="cantidad">Mayor cantidad</option><option value="puesto">Equipados primero</option></select>
   <button class="objVistaBtn" type="button" aria-pressed="false">▦ Mosaico</button></div>
   <div class="objResumen"><output aria-live="polite">${items.length} de ${items.length}</output>
   <button type="button" class="objLimpiar" hidden>Limpiar filtros</button></div>
   <small class="objAyuda">Toca, mantén pulsado o pasa el cursor para ver la ficha.</small>
   <div class="objItems">${items.map(it=>itemRow(s,it,busy)).join('')}</div></div>`
 }
 function filtrar(root){
  const q=normal(root.querySelector('input').value.trim()),tipo=root.querySelector('select').value
  const orden=root.querySelector('.objOrden').value
  const list=root.querySelector('.objItems')
  const rows=[...list.children]
  let n=0
  for(const [i,row] of rows.entries()){
   const d=row.dataset
   d.indice??=String(i)
   row.hidden=!d.busca.includes(q)||!!tipo&&(tipo==='Equipados'?d.puesto!=='1':d.tipo!==tipo)
   if(!row.hidden)n++
  }
  if((list.dataset.orden||'')!==orden){
   list.dataset.orden=orden
   rows.sort(({dataset:a},{dataset:b})=>{
    const cmp=orden==='nombre'?a.nombre.localeCompare(b.nombre,'es'):orden?b[orden]-a[orden]:0
    return cmp||a.indice-b.indice
   })
   list.append(...rows)
  }
  root.querySelector('.objLimpiar').hidden=!q&&!tipo
  root.querySelector('output').textContent=n?n+' de '+rows.length:'Sin coincidencias'
 }
 function vista(el,mosaico){
  el.classList.toggle('mosaico',mosaico)
  el.querySelector('.objVistaBtn').setAttribute('aria-pressed',String(mosaico))
 }
 const estado=root=>{
  const el=root.querySelector('.objLista')
  return el&&[el.querySelector('input').value,el.querySelector('select').value,el.querySelector('.objOrden').value,el.classList.contains('mosaico')]
 }
 function restaurar(root,prev){
  const el=root.querySelector('.objLista')
  if(!prev||!el)return
  el.querySelector('input').value=prev[0]
  el.querySelector('select').value=prev[1]
  if(!el.querySelector('select').value)el.querySelector('select').selectedIndex=0
  el.querySelector('.objOrden').value=prev[2]
  vista(el,prev[3])
  filtrar(el)
 }
 document.addEventListener('click',e=>{
  const btn=e.target.closest?.('.objVistaBtn,.objLimpiar')
  if(!btn)return
  const el=btn.closest('.objLista')
  if(btn.matches('.objVistaBtn'))return vista(el,!el.classList.contains('mosaico'))
  el.querySelector('input').value=''
  el.querySelector('select').selectedIndex=0
  filtrar(el)
  el.querySelector('input').focus()
 })
 for(const evento of ['input','change'])document.addEventListener(evento,e=>{
  const el=e.target.closest?.('.objFiltros')
  if(el)filtrar(el.parentElement)
 })
 const ver=e=>e.target.closest?.('.objVer')
 let timer,origen,punto,ventana,espera
 function cancelar(){clearTimeout(timer);punto=null}
 function cerrar(){cancelar();clearTimeout(espera);ventana?.close();ventana?.remove();ventana=origen=null}
 function mostrar(b,modal){
  if(!b.isConnected||!b.getClientRects().length||ventana?.matches(':modal'))return
  cerrar()
  origen=b
  const d=ventana=document.createElement('dialog')
  d.className='objVista'
  d.setAttribute('aria-label','Detalles del objeto')
  d.innerHTML='<button type="button" aria-label="Cerrar detalles">×</button><section></section>'
  d.querySelector('section').append(b.parentElement.querySelector('template').content.cloneNode(true))
  d.querySelector('button').onclick=cerrar
  d.oncancel=cerrar
  d.onclick=e=>{
   if(e.target!==d||!modal)return
   const r=d.getBoundingClientRect()
   if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)cerrar()
  }
  document.body.append(d)
  if(modal){d.showModal();return}
  d.classList.add('objFlotante')
  d.setAttribute('open','')
  const r=b.getBoundingClientRect(),w=d.offsetWidth,h=d.offsetHeight
  d.style.left=Math.max(8,Math.min(innerWidth-w-8,r.right+w+10<innerWidth?r.right+6:r.left-w-6))+'px'
  d.style.top=Math.max(8,Math.min(innerHeight-h-8,r.top-12))+'px'
  d.onpointerenter=()=>clearTimeout(espera)
  d.onpointerleave=()=>{espera=setTimeout(cerrar,180)}
 }
 document.addEventListener('pointerover',e=>{
  const b=ver(e)
  if(!b||b.contains(e.relatedTarget)||e.pointerType!=='mouse'||!matchMedia('(hover:hover)').matches)return
  if(b===origen){clearTimeout(espera);return}
  if(ventana?.classList.contains("objFlotante"))cerrar()
  cancelar();timer=setTimeout(()=>mostrar(b,false),450)
 })
 document.addEventListener('pointerout',e=>{
  const b=ver(e)
  if(!b||b.contains(e.relatedTarget))return
  cancelar()
  if(b===origen&&ventana?.classList.contains('objFlotante'))espera=setTimeout(cerrar,180)
 })
 document.addEventListener('pointerdown',e=>{
  cancelar()
  const b=ver(e)
  if(!b||e.pointerType==='mouse'||!e.isPrimary)return
  punto=[e.clientX,e.clientY]
  timer=setTimeout(()=>mostrar(b,true),480)
 })
 document.addEventListener('pointermove',e=>{if(punto&&Math.hypot(e.clientX-punto[0],e.clientY-punto[1])>9)cancelar()})
 for(const tipo of ['pointercancel','pointerup'])document.addEventListener(tipo,cancelar)
 document.addEventListener('contextmenu',e=>{if(ver(e))e.preventDefault()})
 document.addEventListener('click',e=>{const b=ver(e);if(b)mostrar(b,true)})
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&ventana){e.preventDefault();e.stopPropagation();cerrar()}},true)
 document.addEventListener('scroll',e=>{if(ventana?.classList.contains('objFlotante')&&!ventana.contains(e.target))cerrar()},true)
 return {fila,lista,estado,restaurar,imagen,detalles}
})()
