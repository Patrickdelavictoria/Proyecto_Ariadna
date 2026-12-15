// Bandeja de dados y animación de tiradas (la tirada siempre la hace el servidor).
let dice=[],diceSeen=0,diceBusy=false
const DIE_SHAPES={4:'50,6 94,88 6,88',6:'14,14 86,14 86,86 14,86',8:'50,4 94,50 50,96 6,50',10:'50,4 92,38 78,92 22,92 8,38',12:'50,4 92,32 80,88 20,88 8,32',20:'50,3 93,27 93,73 50,97 7,73 7,27',100:'50,3 93,27 93,73 50,97 7,73 7,27',2:'50,6 94,50 50,94 6,50'}
function dieSvg(sides,text,extra=''){
 const pts=DIE_SHAPES[sides]||DIE_SHAPES[20]
 return `<svg viewBox="0 0 100 100" class="die ${extra}"><polygon points="${pts}" class="face"/>${sides===20||sides===100?'<path d="M7,27 L50,40 L93,27 M50,40 L50,97 M7,73 L50,40 L93,73" class="edge"/>':''}<text x="50" y="${sides===4?64:56}" class="num">${text}</text></svg>`
}
// Muestra un dado girando y cae en el resultado. caption: HTML con el premio o el desglose.
function animateRoll({sides=20,total,caption='',title='',hold=false,onLand=null}){
 return new Promise(done=>{
 sfx('dado')
 let fx=$('diceFx')
 if(!fx){fx=document.createElement('div');fx.id='diceFx';document.body.append(fx)}
 fx.innerHTML=`<div class="fxBox"><small>${esc(title)}</small><div class="fxDie spinning">${dieSvg(sides,'?')}</div><div class="fxCaption"></div><button class="fxClose" hidden>Cerrar</button></div>`
 fx.hidden=false
 const num=fx.querySelector('.num'),box=fx.querySelector('.fxDie'),close=()=>{fx.hidden=true;done()}
 let k=0
 const timer=setInterval(()=>{num.textContent=1+Math.floor(Math.random()*sides);if(++k>16){clearInterval(timer);num.textContent=total;sfx('dadoCae');if(onLand)onLand();else if(sides===20&&total===20)sfx('critico');else if(sides===20&&total===1)sfx('pifia');box.classList.remove('spinning');box.classList.add('landed');fx.querySelector('.fxCaption').innerHTML=caption;const b=fx.querySelector('.fxClose');b.hidden=false;b.onclick=close;if(!hold)setTimeout(()=>{if(!fx.hidden)close()},2600)}},65)
 fx.onclick=e=>{if(e.target===fx&&!box.classList.contains('spinning'))close()}
 })
}
function diceTray(){
 let t=$('tray')
 if(!t){
 t=document.createElement('div');t.id='tray'
 t.innerHTML=`<button id="trayBtn" aria-label="Bandeja de dados" title="Tirar dados">${dieSvg(20,'20','mini')}</button><section id="trayPanel" hidden><div class="row"><h2>Dados</h2><button onclick="$('trayPanel').hidden=true" aria-label="Cerrar">✕</button></div>
 <div class="dicePick">${[4,6,8,10,12,20,100].map(n=>'<button data-sides="'+n+'" class="'+(n===20?'chosen':'')+'" onclick="pickDie('+n+')">'+dieSvg(n,'d'+n,'mini')+'</button>').join('')}</div>
 <div class="row"><label>Cantidad<input type="number" id="dCount" min="1" max="20" value="1"></label><label>Modificador<input type="number" id="dMod" value="0"></label></div>
 <label>Motivo (opcional)<input id="dLabel" maxlength="60" placeholder="Percepción, iniciativa…" style="width:100%"></label>
 <label class="inline" id="dPrivWrap" hidden><input type="checkbox" id="dPriv"> Tirada secreta (solo dirección)</label>
 <button class="primary" id="dRoll" onclick="trayRoll()">Tirar 1d20</button>
 <h2 style="margin-top:16px">Últimas tiradas</h2><div id="dHist"></div></section>`
 document.body.append(t)
 $('trayBtn').onclick=()=>{$('trayPanel').hidden=!$('trayPanel').hidden;drawDiceHistory()}
 for(const id of ['dCount','dMod'])$(id).oninput=updateRollLabel
 }
 t.hidden=!seat
 $('dPrivWrap').hidden=!director
}
let traySides=20
function pickDie(n){traySides=n;for(const b of document.querySelectorAll('.dicePick button'))b.classList.toggle('chosen',+b.dataset.sides===n);updateRollLabel()}
function updateRollLabel(){const c=+$('dCount').value||1,m=+$('dMod').value||0;$('dRoll').textContent='Tirar '+c+'d'+traySides+(m?(m>0?'+':'')+m:'')}
async function trayRoll(){
 if(diceBusy)return
 diceBusy=true
 try{
 const count=+$('dCount').value||1,mod=+$('dMod').value||0
 await sync({kind:'dice',count,sides:traySides,mod,label:$('dLabel').value,private:director&&$('dPriv').checked})
 const mine=dice.find(d=>d.seat===seat)
 if(mine){diceSeen=Math.max(diceSeen,mine.id);await animateRoll({sides:traySides,total:mine.total,title:(mine.label?mine.label+' · ':'')+mine.expr,caption:rollCaption(mine)})}
 drawDiceHistory()
 }finally{diceBusy=false}
}
function rollCaption(d){const mod=d.total-d.detail.reduce((a,b)=>a+b,0);return d.detail.length>1||mod?'<p>'+d.detail.join(' + ')+(mod?' <span class="muted">(modificador '+(mod>0?'+':'')+mod+')</span>':'')+' = <b>'+d.total+'</b></p>':''}
function drawDiceHistory(){
 if(!$('dHist'))return
 $('dHist').innerHTML=dice.slice(0,12).map(d=>'<div class="gear row"><span>'+esc(nameOf(d.seat))+(d.label?' · '+esc(d.label):'')+(d.private?' · secreta':'')+'</span><span class="muted">'+esc(d.expr)+' → </span><b>'+d.total+'</b></div>').join('')||'<p class="muted">Todavía no hay tiradas.</p>'
}
// Llamada desde sync(): avisa de las tiradas nuevas de los demás.
function receiveDice(list){
 const fresh=list.filter(d=>d.id>diceSeen&&d.seat!==seat)
 dice=list
 if(diceSeen&&fresh.length){
 const d=fresh[0],toast=document.createElement('div');toast.className='toast'
 toast.innerHTML=dieSvg(20,d.total,'mini')+'<span><b>'+esc(nameOf(d.seat))+'</b> · '+esc(d.label||'Tirada')+'<br>'+esc(d.expr)+' = <b>'+d.total+'</b></span>'
 document.body.append(toast);setTimeout(()=>toast.remove(),5000);sfx('aviso')
 }
 diceSeen=Math.max(diceSeen,...list.map(d=>d.id),0)
 drawDiceHistory()
}
