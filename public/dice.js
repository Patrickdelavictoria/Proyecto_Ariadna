// Bandeja de dados y animación de tiradas (la tirada siempre la hace el servidor).
// El DM tira lo que quiera y puede pedir tiradas a sus jugadores. El jugador solo ve la bandeja
// cuando tiene una petición pendiente; las acciones que ya piden dado (mesa, gachas, cofres, peleas)
// tiran en su propio flujo.
let dice=[],diceSeen=0,diceBusy=false,diceReqs=[],diceReqSeen=0
const DIE_SHAPES={4:'50,6 94,88 6,88',6:'14,14 86,14 86,86 14,86',8:'50,4 94,50 50,96 6,50',10:'50,4 92,38 78,92 22,92 8,38',12:'50,4 92,32 80,88 20,88 8,32',20:'50,3 93,27 93,73 50,97 7,73 7,27',100:'50,3 93,27 93,73 50,97 7,73 7,27',2:'50,6 94,50 50,94 6,50'}
// Aristas interiores para que cada dado parezca un sólido y no una silueta plana.
const DIE_EDGES={4:'M50,6 L50,62 M6,88 L50,62 L94,88',6:'M14,14 L28,28 H72 L86,14 M28,28 V72 L14,86 M72,28 V72 L86,86 M28,72 H72',8:'M6,50 H94 M50,4 L30,50 L50,96 L70,50 Z',10:'M50,4 L32,52 L50,64 L68,52 Z M8,38 L32,52 M92,38 L68,52 M50,64 V92 M22,92 L32,52 M78,92 L68,52',12:'M50,4 V22 M50,22 L28,38 L34,66 H66 L72,38 Z M8,32 L28,38 M92,32 L72,38 M20,88 L34,66 M80,88 L66,66',20:'M7,27 L50,40 L93,27 M50,40 L50,97 M7,73 L50,40 L93,73',100:'M7,27 L50,40 L93,27 M50,40 L50,97 M7,73 L50,40 L93,73',2:'M6,50 H94'}
const dieExpr=d=>d.expr||((d.count||1)+'d'+d.sides+(d.mod?(d.mod>0?'+':'')+d.mod:''))
const sidesOf=expr=>+(/d(\d+)/.exec(expr||'')?.[1]||20)
// Brillo compartido por todas las caras (un solo degradado en la página).
function dieDefs(){
 if($('dieDefs')||!document.body)return
 const d=document.createElement('div');d.id='dieDefs';d.style.cssText='position:absolute;width:0;height:0;overflow:hidden'
 d.innerHTML='<svg aria-hidden="true"><defs><linearGradient id="dieShine" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".35"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".35"/></linearGradient></defs></svg>'
 document.body.append(d)
}
function dieSvg(sides,text,extra=''){
 dieDefs()
 const pts=DIE_SHAPES[sides]||DIE_SHAPES[20],edges=DIE_EDGES[sides]||DIE_EDGES[20]
 return `<svg viewBox="0 0 100 100" class="die d${sides} ${extra}"><polygon points="${pts}" class="face"/><path d="${edges}" class="edge"/><polygon points="${pts}" class="shine"/><text x="50" y="${sides===4?64:sides===6?52:54}" class="num">${text}</text></svg>`
}
// Muestra el dado rodando y cae en el resultado. caption: HTML con el premio o el desglose.
// detail (opcional): resultado de cada dado, para dibujarlos uno a uno cuando hay más de uno.
function animateRoll({sides=20,total,caption='',title='',hold=false,onLand=null,detail=null,expr=''}){
 return new Promise(done=>{
 sfx('dado')
 let fx=$('diceFx')
 if(!fx){fx=document.createElement('div');fx.id='diceFx';document.body.append(fx)}
 const tag=expr||(detail&&detail.length>1?detail.length+'d'+sides:'d'+sides)
 fx.innerHTML=`<div class="fxBox"><small>${esc(title)}</small><div class="fxStage"><div class="fxDie rolling">${dieSvg(sides,'?')}</div><div class="fxShadow"></div></div><div class="fxTag">${esc(tag)}</div><div class="fxTotal" hidden></div><div class="fxCaption"></div><button class="fxClose" hidden>Cerrar</button></div>`
 fx.hidden=false
 const num=fx.querySelector('.num'),box=fx.querySelector('.fxDie'),close=()=>{fx.hidden=true;done()}
 const calm=matchMedia('(prefers-reduced-motion: reduce)').matches
 let k=0
 const timer=setInterval(()=>{
 num.textContent=1+Math.floor(Math.random()*sides)
 if(++k<=(calm?4:16))return
 clearInterval(timer)
 // Con un solo dado se ve su cara; con varios, el dado grande muestra el total.
 num.textContent=detail&&detail.length===1?detail[0]:total
 if(String(num.textContent).length>2)num.classList.add('long')
 sfx('dadoCae')
 const single=!detail||detail.length===1,face=single?(detail?detail[0]:total):null
 const crit=!onLand&&single&&sides===20&&face===20,fumble=!onLand&&single&&sides===20&&face===1
 if(onLand)onLand();else if(crit)sfx('critico');else if(fumble)sfx('pifia')
 box.classList.remove('rolling');box.classList.add('landed')
 fx.querySelector('.fxBox').classList.toggle('crit',crit);fx.querySelector('.fxBox').classList.toggle('fumble',fumble)
 if(detail&&(detail.length>1||total!==detail[0])){const t=fx.querySelector('.fxTotal');t.hidden=false;t.innerHTML=totalHtml(sides,detail,total)}
 if(crit||fumble)fx.querySelector('.fxTag').textContent=crit?'¡Crítico!':'Pifia'
 fx.querySelector('.fxCaption').innerHTML=caption
 const b=fx.querySelector('.fxClose');b.hidden=false;b.onclick=close
 if(!hold)setTimeout(()=>{if(!fx.hidden)close()},2800)
 },65)
 fx.onclick=e=>{if(e.target===fx&&!box.classList.contains('rolling'))close()}
 })
}
// Desglose: un dado pequeño por resultado, el modificador y el total destacado.
function totalHtml(sides,detail,total){
 const mod=total-detail.reduce((a,b)=>a+b,0)
 return '<div class="fxDice">'+detail.map((v,i)=>'<span style="animation-delay:'+(i*60)+'ms">'+dieSvg(sides,v,'mini'+(sides===20&&v===20?' top':sides===20&&v===1?' low':''))+'</span>').join('')+(mod?'<b class="fxMod">'+(mod>0?'+':'−')+Math.abs(mod)+'</b>':'')+'</div><div class="fxSum">= <b>'+total+'</b></div>'
}
function diceTray(){
 let t=$('tray')
 const mode=director?'dm':'player'
 if(t&&t.dataset.mode!==mode){t.remove();t=null}
 if(!t){
 t=document.createElement('div');t.id='tray';t.dataset.mode=mode
 const free=director?`<div class="dicePick">${[4,6,8,10,12,20,100].map(n=>'<button data-sides="'+n+'" class="'+(n===traySides?'chosen':'')+'" onclick="pickDie('+n+')" title="d'+n+'">'+dieSvg(n,'d'+n,'mini')+'</button>').join('')}</div>
 <div class="row"><label>Cantidad<input type="number" id="dCount" min="1" max="20" value="1"></label><label>Modificador<input type="number" id="dMod" value="0"></label></div>
 <label>Motivo (opcional)<input id="dLabel" maxlength="60" placeholder="Percepción, iniciativa…" style="width:100%"></label>
 <label class="inline"><input type="checkbox" id="dPriv"> Tirada secreta (solo dirección)</label>
 <button class="primary" id="dRoll" onclick="trayRoll()">Tirar 1d20</button>
 <h2 style="margin-top:16px">Pedir tirada a un jugador</h2><p class="muted small">Usa los dados, el modificador y el motivo de arriba. Al jugador le aparece el botón para tirar y el resultado te llega aquí.</p><div id="dWho" class="dWho"></div><button id="dAsk" onclick="askRoll()">Pedir 1d20</button><div id="dAsked"></div>`:'<div id="dReqs"></div>'
 t.innerHTML=`<button id="trayBtn" aria-label="Bandeja de dados" title="${director?'Dados':'Tu director te pide una tirada'}">${dieSvg(20,'20','mini')}<span id="trayBadge" hidden></span></button><section id="trayPanel" hidden><div class="row"><h2>${director?'Dados':'Tirada pedida'}</h2><button onclick="$('trayPanel').hidden=true" aria-label="Cerrar">✕</button></div>${free}<h2 style="margin-top:16px">Últimas tiradas</h2><div id="dHist"></div></section>`
 document.body.append(t)
 $('trayBtn').onclick=()=>{$('trayPanel').hidden=!$('trayPanel').hidden;drawDiceHistory()}
 if(director)for(const id of ['dCount','dMod'])$(id).oninput=updateRollLabel
 }
 // El jugador solo ve la bandeja mientras tenga una tirada pedida.
 t.hidden=!seat||(!director&&!diceReqs.length)
 if(!director&&!diceReqs.length)$('trayPanel').hidden=true
 const badge=$('trayBadge');badge.hidden=director||!diceReqs.length;badge.textContent=diceReqs.length
 $('trayBtn').classList.toggle('asking',!director&&diceReqs.length>0)
 drawRequests()
}
let traySides=20
function pickDie(n){traySides=n;for(const b of document.querySelectorAll('.dicePick button'))b.classList.toggle('chosen',+b.dataset.sides===n);updateRollLabel()}
function trayExpr(){const c=+$('dCount').value||1,m=+$('dMod').value||0;return c+'d'+traySides+(m?(m>0?'+':'')+m:'')}
function updateRollLabel(){$('dRoll').textContent='Tirar '+trayExpr();if($('dAsk'))$('dAsk').textContent='Pedir '+trayExpr()}
async function showMine(before){
 const mine=dice.find(d=>d.seat===seat&&d.id>before)
 if(mine){diceSeen=Math.max(diceSeen,mine.id);await animateRoll({sides:sidesOf(mine.expr),total:mine.total,detail:mine.detail,expr:mine.expr,title:mine.label||'Tirada'})}
}
async function trayRoll(){
 if(diceBusy)return
 diceBusy=true
 try{
 const before=dice[0]?.id||0
 await sync({kind:'dice',count:+$('dCount').value||1,sides:traySides,mod:+$('dMod').value||0,label:$('dLabel').value,private:$('dPriv').checked})
 await showMine(before)
 drawDiceHistory()
 }finally{diceBusy=false}
}
// Jugador: tira la petición del DM con los dados que él eligió.
async function rollRequest(id){
 if(diceBusy)return
 diceBusy=true
 try{
 const before=dice[0]?.id||0
 await sync({kind:'dice',request:id})
 await showMine(before)
 drawDiceHistory()
 }finally{diceBusy=false}
}
function askRoll(){
 const players=assigned.filter(n=>$('dW'+n)?.checked)
 if(!players.length){$('notice').textContent='Marca a qué jugadores pides la tirada.';return}
 sync({kind:'dice',op:'request',players,count:+$('dCount').value||1,sides:traySides,mod:+$('dMod').value||0,label:$('dLabel').value})
}
function cancelRequest(id){sync({kind:'dice',op:'cancel',request:id})}
function drawRequests(){
 if(director){
 const who=$('dWho');if(!who)return
 const marked=new Set(assigned.filter(n=>$('dW'+n)?.checked))
 who.innerHTML=assigned.map(n=>'<label class="inline"><input type="checkbox" id="dW'+n+'"'+(marked.has(n)?' checked':'')+'> '+esc(sheets[n]?.name||nameOf(n))+'</label>').join('')||'<p class="muted">Aún no hay jugadores en tu grupo.</p>'
 $('dAsk').disabled=!assigned.length
 $('dAsked').innerHTML=diceReqs.length?'<small>Esperando al jugador</small>'+diceReqs.map(r=>'<div class="gear row"><span>'+esc(sheets[r.player]?.name||nameOf(r.player))+' · '+esc(r.label||'Tirada')+'</span><span class="muted">'+esc(r.expr)+'</span><button onclick="cancelRequest('+r.id+')">Retirar</button></div>').join(''):''
 return
 }
 const box=$('dReqs');if(!box)return
 box.innerHTML=diceReqs.map(r=>'<article class="dReq"><div class="row">'+dieSvg(r.sides,'d'+r.sides,'mini')+'<span><b>'+esc(r.label||'Tirada')+'</b><br><span class="muted">'+esc(nameOf(r.director))+' te pide '+esc(r.expr)+'</span></span></div><button class="primary" onclick="rollRequest('+r.id+')">Tirar '+esc(r.expr)+'</button></article>').join('')
}
function drawDiceHistory(){
 if(!$('dHist'))return
 $('dHist').innerHTML=dice.slice(0,12).map(d=>'<div class="gear row dHistRow">'+dieSvg(sidesOf(d.expr),d.total,'mini')+'<span>'+esc(nameOf(d.seat))+(d.label?' · '+esc(d.label):'')+(d.private?' · secreta':'')+'<br><span class="muted">'+esc(d.expr)+(d.detail.length>1?' ('+d.detail.join(' + ')+')':'')+'</span></span><b>'+d.total+'</b></div>').join('')||'<p class="muted">Todavía no hay tiradas.</p>'
}
function toast(html){
 const el=document.createElement('div');el.className='toast';el.innerHTML=html
 document.body.append(el);setTimeout(()=>el.remove(),5000);sfx('aviso')
}
// Llamada desde sync(): avisa de las tiradas nuevas de los demás y de las que pide el DM.
function receiveDice(list,reqs=[]){
 const fresh=list.filter(d=>d.id>diceSeen&&d.seat!==seat)
 dice=list
 if(diceSeen&&fresh.length){const d=fresh[0];toast(dieSvg(sidesOf(d.expr),d.total,'mini')+'<span><b>'+esc(nameOf(d.seat))+'</b> · '+esc(d.label||'Tirada')+'<br>'+esc(d.expr)+' = <b>'+d.total+'</b></span>')}
 diceSeen=Math.max(diceSeen,...list.map(d=>d.id),0)
 const asked=reqs.filter(r=>r.id>diceReqSeen)
 if(!director&&asked.length){const r=asked[0];toast(dieSvg(r.sides,'d'+r.sides,'mini')+'<span><b>'+esc(nameOf(r.director))+'</b> te pide una tirada<br>'+esc(r.label||'Tirada')+' · '+esc(r.expr)+'</span>')}
 diceReqs=reqs;diceReqSeen=Math.max(diceReqSeen,...reqs.map(r=>r.id),0)
 drawDiceHistory()
}
