// Editor del catálogo (solo DM): objetos, criaturas, recetas, contenedores de botín y reglas.
// Todo se valida en el servidor (src/content.js). Lo original se puede restaurar en cualquier momento.
let edDraft=null,edType='',edKey=null,edMeta=null,edImgFile=null
const ED_LABEL={item:'objeto',creature:'criatura',recipe:'receta',loot:'contenedor',rules:'reglas'}
const ED_TIPOS=[['fisico','Físico'],['magico','Mágico'],['verdadero','Verdadero (ignora defensa)'],['cura','Cura'],['efecto','Efecto (sin daño directo)'],['invocacion','Invocación']]
const ED_BONO=[...STATS,...DERIVED.map(([k])=>k)]
const getP=(o,p)=>p.split('.').reduce((x,k)=>x==null?x:x[k],o)
function setP(o,p,v){const ks=p.split('.');let x=o;for(const k of ks.slice(0,-1)){if(x[k]==null||typeof x[k]!=='object')x[k]=/^\d+$/.test(k)?[]:{};x=x[k]}x[ks.at(-1)]=v}
const ea=x=>esc(String(x??'')).replaceAll('"','&quot;')
const edVal=p=>{const v=getP(edDraft,p);return v==null?'':v}

// ---------- piezas del formulario ----------
const fIn=(p,l,o={})=>`<label${o.wide?' class="wide"':''}>${l}<input data-k="${p}"${o.num?' type="number" data-t="num"':''}${o.max?' maxlength="'+o.max+'"':''}${o.ph?' placeholder="'+ea(o.ph)+'"':''} value="${ea(o.list?(edVal(p)||[]).join(', '):edVal(p))}"${o.list?' data-t="list"':''}></label>`
const fTx=(p,l,o={})=>`<label class="wide">${l}<textarea data-k="${p}" maxlength="${o.max||3000}"${o.ph?' placeholder="'+ea(o.ph)+'"':''}${o.rows?' rows="'+o.rows+'"':''}>${esc(String(edVal(p)))}</textarea></label>`
const fSel=(p,l,opts)=>`<label>${l}<select data-k="${p}">${opts.map(([v,t])=>'<option value="'+ea(v)+'"'+(String(edVal(p))===String(v)?' selected':'')+'>'+esc(String(t))+'</option>').join('')}</select></label>`
const fChk=(p,l)=>`<label class="inline"><input type="checkbox" data-k="${p}" data-t="bool"${edVal(p)?' checked':''}> ${l}</label>`
const grid=(...x)=>'<div class="edgrid">'+x.join('')+'</div>'
const sec=(t,body,open=true)=>`<details class="edsec"${open?' open':''}><summary>${t}</summary>${body}</details>`
const opts=()=>library.options

function edGather(){
 for(const el of document.querySelectorAll('#editor [data-k]')){
  const t=el.dataset.t,v=t==='bool'?el.checked:t==='num'?(el.value===''?0:Number(el.value)):t==='list'?el.value.split(',').map(s=>s.trim()).filter(Boolean):el.value
  setP(edDraft,el.dataset.k,v)
 }
 if(edType==='item'){const c=$('edCons');if(c)edDraft.consumible=c.checked?(edDraft.consumible||{pv:0,mana:0,energia:0}):null}
}
function edList(p,add){edGather();const a=getP(edDraft,p)||[];if(add)a.push(add);setP(edDraft,p,a);edRender()}
function edDrop(p,i){edGather();getP(edDraft,p).splice(i,1);edRender()}

// Habilidad: lo básico en el formulario; efectos y pasivas se conservan (o se editan en JSON).
function abilityRows(p){
 const list=getP(edDraft,p)||[]
 return list.map((a,i)=>{const q=p+'.'+i;return `<div class="edrow"><div class="row"><b>${esc(a.name||a.nombre||'Habilidad')}</b><button onclick="edDrop('${p}',${i})">Quitar</button></div>${grid(fIn(q+'.name','Nombre',{max:60}),fSel(q+'.tipo','Tipo',ED_TIPOS),fIn(q+'.base','Daño o cura (fórmula)',{ph:'2d6 + 3'}),fIn(q+'.golpes','Golpes',{num:1}),fIn(q+'.pa','PA',{num:1}),fIn(q+'.mana','Maná',{num:1}),fIn(q+'.en','Energía',{num:1}),fSel(q+'.lado','A quién',[['enemigo','Enemigo'],['aliado','Aliado'],['yo','A sí mismo']]),fSel(q+'.objetivo','Cuántos',[['uno','Uno'],['fila','Una fila'],['todos','Todos'],['aleatorio','Al azar por golpe']]),fIn(q+'.elem','Elemento',{max:30}),fIn(q+'.invoca','Invoca (criatura)',{max:60}),fIn(q+'.cantidad','Cuántas invoca',{num:1}))}${fTx(q+'.desc','Descripción',{max:2000,rows:2})}${fTx(q+'.notas','Notas para el DM (lo que el motor no hace solo)',{max:2000,rows:2})}${fChk(q+'.pasiva','Es pasiva (funciona sola)')}${(a.efectos?.length||a.pasivas?.length)?'<p class="muted small">Tiene '+(a.efectos?.length||0)+' efecto(s) y '+(a.pasivas?.length||0)+' pasiva(s): se editan en «Avanzado (JSON)».</p>':''}</div>`}).join('')+`<button onclick="edList('${p}',{name:'Nueva habilidad',tipo:'fisico',base:'1d6',pa:1,mana:0,en:0,golpes:1,lado:'enemigo',objetivo:'uno'})">Agregar habilidad</button>`
}
function bonoRows(p){
 const list=getP(edDraft,p)||[]
 return list.map((b,i)=>`<div class="row edinline">${fSel(p+'.'+i+'.stat','Estadística',ED_BONO.map(k=>[k,k+' · '+(STAT_NAMES[k]||DERIVED.find(d=>d[0]===k)?.[1]||k)]))}${fIn(p+'.'+i+'.val','Valor',{num:1})}<button onclick="edDrop('${p}',${i})">Quitar</button></div>`).join('')+`<button onclick="edList('${p}',{stat:'FUE',val:1})">Agregar bono</button>`
}

// ---------- formularios por tipo ----------
function itemForm(){
 const o=opts(),d=edDraft
 const special=d.efecto?'<p class="warn">Este objeto tiene un efecto programado (caramelo, carta o dado). Puedes cambiar textos, imagen y bonos; el efecto se conserva.</p>':''
 return special+sec('Ficha',grid(fIn('nombre','Nombre',{max:80}),fIn('tipo','Tipo',{max:60,ph:'Arma, Consumible, Material…'}),fIn('subtipo','Subtipo',{max:60}),fSel('rareza','Rareza',o.rarezas.map(r=>[r,r])),fSel('rango','Rango',[['','—'],...o.rangos.map(r=>[r,r])]),fSel('slot','Se equipa en',[['','No se equipa'],...Object.entries(o.slots)]),fIn('identificador','Identificador',{max:40}),fIn('peso','Peso',{max:60}),fIn('elemento','Elemento o afinidad',{max:40}),fIn('usos','Usos',{max:100}))+fTx('descripcion','Descripción',{rows:3})+fTx('efecto_base','Efecto principal',{max:2000,rows:2})+fTx('efectos_secundarios','Efectos secundarios, costes y restricciones',{max:2000,rows:2})+fTx('propiedades','Propiedades e información adicional',{max:2000,rows:2})+grid(fIn('origen','Origen',{max:1000,wide:1}),fIn('obtencion','Cómo se obtiene',{max:300,wide:1})))
 +sec('Arma (si hace daño al atacar con ella)',grid(fIn('dano_base','Daño base (fórmula)',{ph:'3d4'}),fIn('tipo_dano','Tipo de daño',{ph:'Físico (cortante)'}),fIn('coste.pa','PA por ataque',{num:1}),fIn('coste.mana','Maná',{num:1}),fIn('coste.energia','Energía',{num:1}),fSel('objetivo','Cuántos',[['uno','Uno'],['fila','Una fila'],['todos','Todos'],['aleatorio','Al azar']])),!!d.dano_base)
 +sec('Consumible',`<label class="inline"><input type="checkbox" id="edCons" onchange="edGather();edRender()"${d.consumible?' checked':''}> Se gasta al usarlo</label>`+(d.consumible?grid(fIn('consumible.pv','Restaura PV',{num:1}),fIn('consumible.mana','Restaura maná',{num:1}),fIn('consumible.energia','Restaura energía',{num:1})):''),!!d.consumible)
 +sec('Bonos mientras está equipado',bonoRows('bonos'),!!d.bonos?.length)
 +sec('Habilidades que da',abilityRows('habilidades'),!!d.habilidades?.length)
}
function creatureForm(){
 const d=edDraft;d.stats||={};d.crecimiento||={}
 return sec('Ficha',grid(fIn('nombre','Nombre',{max:60}),fIn('apodo','Apodo',{max:80}),fIn('tipo','Tipo',{max:40}),fIn('raza','Raza',{max:60}),fIn('nivel','Nivel',{num:1}),fIn('clasificacion','Clasificación',{max:60}),fIn('peligrosidad','Peligrosidad (0-100)',{num:1}),fIn('recursos_mult','Multiplicador de vida, maná y energía',{num:1}),fIn('dadosEsq','Dados de esquiva',{num:1}))+fTx('descripcion','Descripción',{rows:3}))
 +sec('Atributos base',grid(...STATS.map(k=>fIn('stats.'+k,STAT_NAMES[k],{num:1}))))
 +sec('Crecimiento por nivel (cuánto sube cada atributo por nivel extra)',grid(...STATS.map(k=>fIn('crecimiento.'+k,STAT_NAMES[k],{num:1}))),false)
 +sec('Habilidades',abilityRows('habilidades'))
 +sec('Botín al derrotarla',(d.loot||[]).map((l,i)=>`<div class="row edinline">${fIn('loot.'+i+'.objeto','Objeto (nombre exacto)',{max:80})}${fIn('loot.'+i+'.cantidad','Cantidad',{num:1})}${fIn('loot.'+i+'.max','Hasta (opcional)',{num:1})}${fIn('loot.'+i+'.probabilidad','Probabilidad %',{num:1})}<button onclick="edDrop('loot',${i})">Quitar</button></div>`).join('')+`<button onclick="edList('loot',{objeto:'',cantidad:1,probabilidad:100})">Agregar botín</button>`)
 +sec('Comportamiento y resistencias',grid(fIn('resistencias','Resistencias (separadas por coma)',{list:1,wide:1}),fIn('debilidades','Debilidades',{list:1,wide:1}),fIn('inmunidades','Inmunidades',{list:1,wide:1}))+fTx('comportamiento.en_combate','En combate',{max:1000,rows:2})+fTx('comportamiento.fuera_combate','Fuera de combate',{max:1000,rows:2})+fTx('comportamiento.temperamento','Temperamento',{max:1000,rows:2}),false)
}
function recipeForm(){
 const d=edDraft;d.resultado||={objeto:'',cant:1};d.ingredientes||=[]
 return `<datalist id="edItems">${library.items.map(i=>'<option value="'+esc(i.nombre)+'">').join('')}</datalist>`+sec('Receta',grid(fIn('nombre','Nombre',{max:80}),fIn('resultado.objeto','Resultado (objeto)',{max:80}),fIn('resultado.cant','Cantidad',{num:1}))+fTx('notas','Notas',{max:1000,rows:2}))
 +sec('Ingredientes',d.ingredientes.map((g,i)=>`<div class="row edinline">${fIn('ingredientes.'+i+'.objeto','Objeto',{max:80})}${fIn('ingredientes.'+i+'.cant','Cantidad',{num:1})}<button onclick="edDrop('ingredientes',${i})">Quitar</button></div>`).join('')+`<button onclick="edList('ingredientes',{objeto:'',cant:1})">Agregar ingrediente</button>`)
}
function lootForm(){
 const d=edDraft;d.cost||={}
 return sec('Contenedor',grid(fIn('name','Nombre',{max:80}),fIn('apparition','Dónde aparece',{max:120}),fIn('mimic','Mimic que sale (criatura)',{max:60}),fIn('mimicBonus','Niveles extra del mimic',{num:1}),fIn('cost.cobre','Coste en cobre (1 plata = 100)',{num:1}),fIn('cost.energia','Coste en energía',{num:1}),fIn('cost.mana','Coste en maná',{num:1}))+fChk('once','Solo se abre una vez')+fTx('description','Descripción',{max:1500,rows:2})+fTx('note','Nota (se muestra con las probabilidades)',{max:600,rows:2}))
 +sec('Tabla del d100',`<p class="muted small">Una línea por número o rango, del 1 al 100 sin huecos: «1: Mimic», «2-40: Nada», «41: Consumible Raro (2)», «42: 1d20 monedas de cobre», «43: Explosión», «44: Caja de Cobre de Oficina (Evolución)».</p>`+fTx('table','Tabla',{max:12000,rows:14}))
}
function rulesForm(){
 const h=library.rules.help
 return `<p class="warn">Cambian el juego para todos los grupos. Cada fórmula se prueba antes de guardarse; si algo sale mal, «Restaurar original» vuelve a las de Maple.</p>`
 +sec('Estadísticas derivadas (usan FUE, CON, AGI, DES, INT, SAB, CAR y NIVEL)',Object.keys(edDraft.formulas).map(k=>fIn('formulas.'+k,esc(h[k]||k)+' · '+k,{max:120,wide:1})).join(''))
 +sec('Combate (A = quien actúa, B = objetivo; BASE, DMG y DIF según la regla)',Object.keys(edDraft.rules).map(k=>fIn('rules.'+k,esc(h[k]||k)+' · '+k,{max:120,wide:1})).join(''))
}

// ---------- abrir, dibujar y guardar ----------
async function edOpen(type,key){
 edType=type;edKey=key??null;edImgFile=null;edMeta=null
 if(type==='rules'){edMeta=library.rules.edit;edDraft=structuredClone({formulas:library.rules.formulas,rules:library.rules.rules})}
 else if(key==null)edDraft=type==='item'?{nombre:'',rareza:'Común',rango:'',slot:'',bonos:[],habilidades:[],consumible:null,coste:{pa:1,mana:0,energia:0}}:type==='creature'?{nombre:'',tipo:'Fauna',nivel:1,stats:Object.fromEntries(STATS.map(k=>[k,10])),crecimiento:{},habilidades:[],loot:[],recursos_mult:1,dadosEsq:1}:type==='recipe'?{nombre:'',ingredientes:[{objeto:'',cant:1}],resultado:{objeto:'',cant:1}}:{name:'',once:true,cost:{},table:'1: Mimic\n2-40: Nada\n41-100: Consumible Común (1)'}
 else if(type==='loot'){const t=library.loot.find(x=>x.key===key);edMeta=t.edit;edDraft=structuredClone({name:t.name,apparition:t.apparition,description:t.description,cost:t.cost,once:t.once,mimic:t.mimic,mimicBonus:t.mimicBonus,note:t.note,table:t.table})}
 else{
  const r=await fetch('/api',{method:'POST',headers:{'Content-Type':'application/json','X-Mesa':'1'},body:JSON.stringify({kind:'content',op:'get',type,id:key,activeSeat:seat})}),d=await r.json()
  if(!r.ok){$('notice').textContent=d.error;return}
  edDraft=d.data;edMeta=(type==='item'?library.items:type==='creature'?library.creatures:library.recipes).find(x=>x.id===key)?.edit
 }
 let dlg=$('editor')
 if(!dlg){dlg=document.createElement('dialog');dlg.id='editor';dlg.className='editor';document.body.append(dlg)}
 edRender();dlg.showModal()
}
function edRender(){
 const title=(edKey==null?'Nuevo ':'Editar ')+ED_LABEL[edType]
 const body=edType==='item'?itemForm():edType==='creature'?creatureForm():edType==='recipe'?recipeForm():edType==='loot'?lootForm():rulesForm()
 const img=['item','creature'].includes(edType)?`<div class="row edimg">${edDraft.img?'<img alt="" src="'+ea(pic(edDraft.img))+'">':'<div class="noimg"></div>'}<label>Imagen<input type="file" id="edImg" accept="image/webp,image/png,image/jpeg" onchange="edImgFile=this.files[0];$('edImgState').textContent=edImgFile?'Se subirá al guardar.':''"></label><span class="muted small" id="edImgState">${edImgFile?'Se subirá al guardar.':''}</span>${edDraft.img?'<button onclick="edGather();edDraft.img=\'\';edImgFile=null;edRender()">Quitar imagen</button>':''}</div>`:''
 const adv=edType==='rules'?'':sec('Avanzado (JSON) · con ayuda de una IA',`<p class="muted small">1. Copia las instrucciones y pégaselas a una IA (ChatGPT, Claude…) junto con la ficha o el cartel. 2. Pega aquí el JSON que te devuelva y pulsa «Aplicar JSON». 3. Revisa el formulario y guarda. Aquí también se editan los efectos y pasivas.</p><div class="row"><button onclick="navigator.clipboard.writeText(opts().prompts[edType]).then(()=>$('edState').textContent='Instrucciones copiadas.')">Copiar instrucciones para la IA</button><button onclick="edGather();$('edJson').value=JSON.stringify(edDraft,null,1)">Ver JSON actual</button></div><textarea id="edJson" rows="8" placeholder="Pega aquí el JSON…"></textarea><button onclick="edApplyJson()">Aplicar JSON</button>`,false)
 const state=edMeta?.edited?(edMeta.created?'Creado por un DM.':'Modificado por un DM (el original se puede restaurar).'):edKey!=null?'Original del catálogo.':''
 $('editor').innerHTML=`<div class="row"><h2>${title}</h2><button onclick="$('editor').close()" aria-label="Cerrar">Cerrar</button></div><p class="muted small">${state}</p>${img}${body}${adv}<div class="row edfoot"><span id="edState" role="status" class="warn"></span>${edKey!=null&&edType!=='rules'?'<button onclick="edDelete()">Borrar</button>':''}${edMeta?.edited&&!edMeta.created?'<button onclick="edRestore()">Restaurar original</button>':''}<span style="flex:1"></span><button onclick="$(\'editor\').close()">Cancelar</button><button class="primary" onclick="edSave()">Guardar</button></div>`
}
function edApplyJson(){
 try{
  let t=$('edJson').value.trim().replace(/^```(?:json)?\s*|\s*```$/g,'')
  const j=JSON.parse(t)
  if(!j||typeof j!=='object'||Array.isArray(j))throw Error('El JSON tiene que ser un objeto { … }.')
  if(edType==='item'&&j.bonificaciones&&!j.bonos)j.bonos=j.bonificaciones.map(b=>({stat:b.stat,val:b.valor??b.val}))
  for(const h of j.habilidades||[]){if(typeof h!=='object')continue;h.name??=h.nombre;h.base??=h.dano_base;h.en??=h.energia;h.dif??=h.dificultad;h.elem??=h.elemento;h.desc??=h.descripcion}
  const keep={id:edDraft.id,img:edDraft.img,efecto:edDraft.efecto}
  edDraft={...j,...Object.fromEntries(Object.entries(keep).filter(([,v])=>v!=null))}
  edRender();$('edState').textContent='JSON aplicado. Revisa y guarda.'
 }catch(e){$('edState').textContent='No pude leer el JSON: '+e.message}
}
async function edCall(body){
 const r=await fetch('/api',{method:'POST',headers:{'Content-Type':'application/json','X-Mesa':'1'},body:JSON.stringify({kind:'content',type:edType,updated:edMeta?.updated??0,...body,activeSeat:seat})})
 const d=await r.json().catch(()=>({error:'Error de conexión'}))
 if(!r.ok){$('edState').textContent=d.error||'No se pudo guardar.';return null}
 return d
}
async function edSave(){
 edGather()
 $('edState').textContent='Guardando…'
 if(edImgFile){
  try{const blob=await shrink(edImgFile);const r=await fetch('/api/imagen',{method:'POST',headers:{'Content-Type':blob.type,'X-Mesa':'1'},body:blob});const d=await r.json();if(!r.ok)throw Error(d.error);edDraft.img=d.image;edImgFile=null}
  catch(e){$('edState').textContent='La imagen no se subió: '+e.message;return}
 }
 const key=edType==='loot'?{key:edKey}:edKey!=null?{id:edKey}:{}
 const d=await edCall({op:'save',data:edDraft,...key})
 if(!d)return
 $('editor').close();$('notice').textContent=edType==='rules'?'Reglas guardadas.':(edKey==null?'Creado':'Guardado')+': '+(edDraft.nombre||edDraft.name)+'.'
 edAfter(d)
}
async function edDelete(){
 const name=edDraft.nombre||edDraft.name
 if(!confirm('¿Borrar «'+name+'» del catálogo? Si es original, se puede restaurar después.'))return
 const d=await edCall({op:'delete',...(edType==='loot'?{key:edKey}:{id:edKey})})
 if(d){$('editor').close();$('notice').textContent='Borrado: '+name+'.';edAfter(d)}
}
async function edRestore(){
 if(!confirm('¿Volver a la versión original? Se pierden los cambios hechos por los DM.'))return
 const d=await edCall({op:'restore',...(edType==='loot'?{key:edKey}:edType==='rules'?{}:{id:edKey})})
 if(d){$('editor').close();$('notice').textContent='Restaurado el original.';edAfter(d)}
}
function edAfter(s){if(s.catalog)library=s.catalog;bookKey='';sync()}

// Etiqueta para las listas del catálogo.
const edBadge=e=>e?.edited?'<span class="chip edchip">'+(e.created?'Nuevo (DM)':'Editado')+'</span>':''
