// Creación de personaje (solo fichas nuevas). El servidor tira y guarda; aquí se muestra cada paso y los porcentajes.
const creation=(()=>{
 const pct=l=>'<div class="odds">'+l.map(([n,p,o])=>`<div><b>${p} %</b> ${esc(n)}${o?.length?' <span class="muted">'+esc(o.join(', '))+'</span>':''}</div>`).join('')+'</div>'
 const step=(n,title,done,body)=>`<article class="call step${done===true?' done':''}"><small>Paso ${n} de 4</small><h2>${title}</h2>${body}</article>`
 let reparto={de:'',v:[]} // qué tirada va a cada estadística; sobrevive a los redibujados
 const go=(paso,args={})=>modify('crear',{paso,...args})
 function render(s){
  const c=s.creacion,P=s.porcentajes
  if(director)return `<article class="call"><h2>Creando su personaje</h2><p>${['datos','raiz','razas','dados'].filter(k=>c[k]).length} de 4 pasos hechos.${s.raiz?' Raíz: '+esc(s.raiz)+'.':''}</p><button onclick="if(confirm('¿Dar por terminada su creación? Conserva lo que ya tenga.'))modify('creacionLista')">Dar por terminada la creación</button></article>`
  let out='<p>Todos llegan a los Backrooms siendo humanos, de nivel 0 y con una mochila. Tus tiradas quedan guardadas: puedes salir y volver.</p>'
  out+=step(1,'Datos iniciales',!!c.datos,`<div class="row"><label>Nombre<input id="crName" maxlength="48" value="${esc(s.name||'').replaceAll('"','&quot;')}"></label><label>Altura (cm)<input type="number" id="crAlt" min="50" max="300" value="${s.altura||''}"></label><label>Peso (kg)<input type="number" id="crPeso" min="10" max="400" value="${s.peso||''}"></label></div>
   <label for="crDesc">Quién eras antes de llegar (opcional)</label><textarea id="crDesc" maxlength="2000">${esc(s.desc||'')}</textarea><button class="${c.datos?'':'primary'}" onclick="creation.datos()">${c.datos?'Guardar cambios':'Guardar y seguir'}</button>`)
  if(!c.datos)return out
  out+=step(2,'Raíz espiritual',!!c.raiz,c.raiz?`<p><b>${esc(s.raiz)}</b>. ${c.raiz.tipo==='Nula'?'Tus habilidades sin elemento rinden el doble.':'Lo que coincida con '+(c.raiz.elementos.length>1?'estas afinidades':'esta afinidad')+' rinde el doble.'}</p>`:
   `<p>Decide tu talento innato. Solo se tira una vez.</p><div class="grid odds3"><div><h3>Tipo de raíz</h3>${pct(P.raiz)}</div><div><h3>Afinidad</h3>${pct(P.afinidad)}</div><div><h3>Si sale Especial</h3>${pct(P.especial)}</div></div><button class="primary" onclick="creation.go('raiz')">Tirar mi raíz</button>`)
  if(!c.raiz)return out
  out+=step(3,'Preselección de raza',!!s.razaElegida,!c.razas?'<p>Cinco tiradas entre las 50 razas. Seguirás siendo humano hasta que consigas y comas la Manzana de las Esencias Raciales.</p><button class="primary" onclick="creation.go(\'razas\')">Tirar mis cinco opciones</button>':
   `<p>${s.razaElegida?'Elegiste <b>'+esc(raceOf(s.razaElegida)?.name||'')+'</b>; puedes cambiar hasta terminar.':'Elige una.'} La obtendrás al comer la manzana.</p><div class="cards">${c.razas.map(k=>{const r=raceOf(k);return `<article><img class="retro" width="144" height="144" src="/media/vistas/${ea(r.id.replace('_','-'))}.png" alt="${ea(r.name)}"><h3>${esc(r.name)}</h3><div class="chips">${CATALOG_ORDER.map((st,i)=>[st,r.bonus[i]]).filter(([,v])=>v).map(([st,v])=>'<span title="'+STAT_NAMES[st]+'">'+st+' +'+v+'</span>').join('')}</div><button class="${s.razaElegida===k?'chosen':''}" onclick="creation.go('elegir',{race:'${k}'})">${s.razaElegida===k?'Elegida':'Elegir'}</button></article>`}).join('')}</div>`)
  if(!s.razaElegida)return out
  if(c.dados&&reparto.de!==seat+':'+c.dados)reparto={de:seat+':'+c.dados,v:STATS.map((_,i)=>i)}
  out+=step(4,'Estadísticas',false,!c.dados?'<p>Siete tiradas de 3d6 que luego repartes como quieras.</p><button class="primary" onclick="creation.go(\'dados\')">Tirar 7 × 3d6</button>':
   `<p>Tus resultados: <b>${c.dados.join(' · ')}</b>. Cada uno va a una sola estadística; al elegir uno que ya usaste, se intercambian.</p><div class="row">${STATS.map((k,i)=>`<label>${STAT_NAMES[k]}<select id="crS_${k}" onchange="creation.swap(this)">${c.dados.map((v,j)=>`<option value="${j}" ${reparto.v[i]===j?'selected':''}>${v}</option>`).join('')}</select></label>`).join('')}</div><button class="primary" onclick="creation.fin()">Terminar mi personaje</button>`)
  return out
 }
 const datos=()=>go('datos',{name:$('crName').value,altura:Number($('crAlt').value),peso:Number($('crPeso').value),desc:$('crDesc').value})
 function swap(el){const v=reparto.v,i=STATS.indexOf(el.id.slice(4)),j=v.indexOf(+el.value);[v[i],v[j]]=[v[j],v[i]];STATS.forEach((k,n)=>{$('crS_'+k).value=v[n]})}
 function fin(){const d=sheets[seat].creacion.dados;if(confirm('¿Terminar? Después ya no podrás cambiar el reparto.'))go('repartir',{stats:Object.fromEntries(STATS.map((k,i)=>[k,d[reparto.v[i]]]))}).then(()=>$('view').scrollIntoView({block:'start'}))}
 return{render,go,datos,swap,fin}
})()
