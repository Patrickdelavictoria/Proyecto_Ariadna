// La pelea dentro del mapa. Dibuja sobre la escena del mundo (casillas, barras, golpes) y maneja los turnos.
// Las posiciones, el alcance y los pasos los decide el servidor (src/battlefield.js); aquí solo se muestran y se eligen.
// Sólo usa fichas visibles y datos públicos. El blanco de la animación nunca decide el ataque.
const plantas = (() => {
  const colores = ["#abf852","#ffbd38","#ff4758"];
  const aspecto = x => x.st.includes("Esteroides") ? "soldado" : x.st.includes("Agotamiento") ? "marchita" : "normal";
  function pose(t,x,fighters,tokens,e) {
    const estado = aspecto(x);
    const atacando = e?.type==="attack" && e.from===x.fid;
    let mejor, rango=-1, vida=-1, cerca=Infinity;
    for (const f of fighters) {
      if (f.side===x.side || f.fled || f.objeto) continue;
      const blanco = atacando && e.to===f.fid;
      if (f.dead && !blanco) continue;
      const b = tokens.find(o=>o.id===f.token);
      if (!b || b.hidden) continue;
      const r=b.radio||0, distancia=Math.hypot(b.x-t.x,b.y-t.y);
      if (blanco || r>rango || r===rango && (f.maxPv>vida || f.maxPv===vida && distancia<cerca)) {
        mejor=b; rango=r; vida=f.maxPv; cerca=distancia;
        if (blanco) break;
      }
    }
    return {estado,rumbo:mejor ? (8+Math.round(Math.atan2(t.x-mejor.x,mejor.y-t.y)*4/Math.PI))%8 : 0};
  }
  function vuelo(a,b,tiro,amount) {
    // Termina en la casilla más próxima de la huella del jefe.
    const borde = d=>Math.sign(d)*Math.max(0,Math.abs(d)-(b.radio||0));
    const dx=borde(b.x-a.x), dy=borde(b.y-a.y), distancia=Math.hypot(dx,dy);
    const cerca=Math.max(Math.abs(dx),Math.abs(dy))<=1;
    return {dx,dy,cerca,tiro,tono:amount>=30?2:amount>=10?1:0,
      dur:cerca?150:Math.min(tiro.topeMs,1000*distancia/tiro.velocidad)};
  }
  function pintar(c,from,v,k,cell,reducir) {
    const {dx,dy,cerca,tiro,tono}=v, color=colores[tono];
    c.translate(from.x,from.y);
    c.fillStyle=color;
    if (cerca) {
      c.translate(dx*cell*.48,dy*cell*.48);
      c.globalAlpha=1-k;
      c.beginPath(); c.arc(0,0,cell*.21,0,2*Math.PI); c.fill();
      if (reducir) return;
      c.rotate(Math.atan2(dy,dx));
      for(let i=-4;i<=4;i++) {
        c.save(); c.rotate(i*.42);
        c.fillStyle=i%2?color:"#fff5db";
        c.fillRect(cell*k*(i%2?.65:.42),-cell*.04,cell*.16,cell*.08);
        c.restore();
      }
      return;
    }
    const altura=reducir?0:Math.min(1,Math.hypot(dx,dy)*.15);
    c.translate(dx*cell*k,cell*(dy*k-Math.sin(k*Math.PI)*altura));
    const img=tiro.tonos && loadImg(tiro.tonos);
    if (img) {
      const w=img.naturalWidth/3;
      c.imageSmoothingEnabled=false;
      c.drawImage(img,tono*w,0,w,img.naturalHeight,-cell*.26,-cell*.26,cell*.52,cell*.52);
    } else { c.beginPath(); c.arc(0,0,cell*.16,0,2*Math.PI); c.fill(); }
  }
  return {pose,vuelo,pintar,aspecto};
})();

const arena = (() => {
  let assist = null; // el DM pidió actuar por este jugador durante su turno
  let fight = null, lastPlace = null, picked = {}, marked = [], queue = [], anim = null, floats = [], shown = {}, lastK = 0, lastTurn = null, lastStatus = null, lootTimer, closing = false;
  let called = null, calling = null, points = null; // aviso de turno ya dado, el que espera a que acaben los golpes y el último saldo de puntos
  const still = matchMedia("(prefers-reduced-motion: reduce)");

  // ---------- quién puede actuar ----------
  const fighter = fid => fight?.fighters.find(x => x.fid === fid);
  const ofToken = t => fight?.fighters.find(x => x.token === t.id);
  const me = () => fight?.fighters.find(x => x.seat === seat);
  const combat = () => fight?.status === "combat";
  // El luchador que este usuario maneja ahora sobre el mapa (el DM puede actuar por cualquiera en su turno).
  function actor() {
    if (!combat()) return null;
    if (fight.mode === "declarada") { const x = me(); return x && !x.dead && !x.fled ? x : null; }
    if (fight.pending) return null;
    const x = fighter(fight.turn);
    return x?.abilities && (director ? !x.seat || assist === x.fid : x.seat === seat) ? x : null;
  }
  const usable = x => x.abilities.filter(a => a.tipo !== "pasiva").sort((a,b) => !!b.usable - !!a.usable); // las bloqueadas, al final
  function ability(x) {
    const list = x.abilities, kept = list.find(a => a.i === picked[x.fid]);
    if (kept?.usable) return kept;
    const hits = list.filter(a => a.usable && a.lado === "enemigo" && a.tipo !== "invocacion");
    return hits.find(a => a.reach?.length) || hits[0] || null;
  }
  const ajeno = x => x.side === "B" && !x.seat; // enemigo que lleva el DM; un jugador rival decide por sí mismo
  // Desde dónde se mira la pelea: para un jugador, los suyos son los de su bando.
  const contrario = x => x.side !== (me()?.side || "A");
  const unmark = () => { marked = []; };
  // Habilidades en las que se elige cuánto gastar (armas de sangre, maná a convertir…): lo elegido por luchador y habilidad.
  const amounts = {};
  const amount = (x,a) => (amounts[x.fid+"/"+a.i] || a.pide.cant).map((n,k) => Math.max(0, Math.min(a.pide.lista[k].max, n)));
  const total = (x,a) => { const n = amount(x,a), sum = k => a.pide.lista.reduce((t,o,i) => t+(o[k]||0)*n[i], 0); return { n, vida:sum("vida"), mana:a.pide.fijo.mana+sum("mana"), en:a.pide.fijo.en+sum("en") }; };
  const affordable = (x,a) => { const t = total(x,a); return t.n.some(Boolean) && t.mana <= x.pma && t.en <= x.pe && (!t.vida || t.vida < x.pv); };
  function setAmount(x,a,k,v) { const n = amount(x,a); n[k] = Math.max(0, Math.min(a.pide.lista[k].max, Math.floor(v) || 0)); amounts[x.fid+"/"+a.i] = n; hud(); }
  function pickers(x,a) {
    if (!a?.pide) return "";
    const t = total(x,a), ok = affordable(x,a);
    return `<div class="afPick">${a.pide.lista.map((o,k) => `<div><span title="${esc(o.nombre)}">${esc(o.nombre)}${a.pide.lista.length>1||o.vida>1 ? " <small>"+[o.vida&&o.vida+" PV",o.mana&&"1 a 1",o.en&&"1 a 1"].filter(Boolean).join(" ")+"</small>" : ""}</span><button data-act="less" data-k="${k}" aria-label="Menos ${esc(o.nombre)}">−</button><input type="number" inputmode="numeric" min="0" max="${o.max}" value="${t.n[k]}" data-act="amount" data-k="${k}" aria-label="${esc(o.nombre)}"><button data-act="more" data-k="${k}" aria-label="Más ${esc(o.nombre)}">+</button></div>`).join("")}
      <p class="${ok?"":"bad"}">Total: ${cost({...a,...t})}${ok?"":t.n.some(Boolean)?" · no te alcanza":" · elige una cantidad"}</p></div>`;
  }
  const aims = a => marked.filter(fid => { const y = fighter(fid); return y && !y.dead && !y.fled && canHit(a,fid); }); // elegidos para repartir golpes
  const spread = a => ["todos","fila","aleatorio","cruz"].includes(a.objetivo);
  const fits = (a,x,y) => a.lado === "yo" ? y === x : a.lado === "cualquiera" || (a.lado === "aliado") === (y.side === x.side);
  const direct = a => a.lado === "yo" || spread(a); // no hace falta tocar a nadie: se usa con el botón
  const canHit = (a,fid) => a.reach ? a.reach.includes(fid) : true;
  const placing = (x,a,cell) => !!a?.spots?.includes(cell.y*worldMap.cols+cell.x); // casilla donde puede colocar lo que invoca
  const cellIn = (x,cell) => !!x.cells?.includes(cell.y*worldMap.cols+cell.x);

  // ---------- datos nuevos ----------
  function set() {
    const next = !worldMap ? null : fights.find(f => f.grid && ["combat","loot"].includes(f.status) && f.place === worldMap.place) || null;
    // Solo se presenta la pelea que empieza estando ya en el nivel, no la que se encuentra al recargar.
    const begins = next?.id !== fight?.id && next?.status === "combat" && lastPlace === worldMap?.place;
    lastPlace = worldMap?.place ?? null;
    if (next?.id !== fight?.id) {
      $("wRoot")?.classList.remove("soloMapa");
      closing = false;
      queue = []; floats = []; anim = null; shown = {}; picked = {}; unmark(); lastTurn = null; lastStatus = null; called = calling = points = null;
      lastK = next?.fxSeq || 0;
      clearTimeout(lootTimer);
    } else if (next) {
      for (const e of next.fx) if (e.k > lastK) queue.push(e);
      if (queue.length > 12) queue = queue.slice(-12);
      lastK = Math.max(lastK, next.fxSeq || 0);
    }
    fight = next;
    if (!fight) { hush(); return; }
    if (begins && !director && me()) cine.battle(fight, worldMap);
    if (combat() && fight.turn !== lastTurn) {
      const first = lastTurn === null;
      lastTurn = fight.turn;
      assist = null; unmark();
      spotlight(fight.turn, first);
    }
    if (lastStatus === "combat" && fight.status === "loot") {
      const id = fight.id;
      closing = !director && !!me(); // la presentación del final espera al último golpe (tick)
      const show = () => {
        if (!world.active || fight?.id !== id || world.panel) return;
        if (cine.active || closing && (queue.length || anim)) { lootTimer = setTimeout(show, 400); return; }
        fightSel = id; world.open("fight");
      };
      lootTimer = setTimeout(show, 2200);
    }
    lastStatus = fight.status;
    const w = whose();
    if (w?.key !== called) { called = w?.key ?? null; calling = w; if (!w) hush(); }
  }
  // De quién es el momento, dicho sin rodeos. kind: mio, rival, aliado, decide (te atacan) o espera.
  function whose() {
    if (!combat()) return null;
    const p = fight.pending, cur = fighter(fight.turn);
    if (p) {
      const t = fighter(p.tgt), a = fighter(p.atk), key = "d"+p.atk+p.tgt+fight.round+(p.mine?"m":"");
      return p.mine ? { key, kind:"decide", title:director?"Decide por "+t?.name:"¡Te atacan!", sub:(a?.name||"Alguien")+" usa "+p.ab+". Elige qué haces" }
        : { key, kind:"espera", title:"Esperando a "+(t?.name||"otro"), sub:"Decide cómo recibe el ataque de "+(a?.name||"su rival") };
    }
    if (fight.mode === "declarada") {
      const x = me(), done = !x || x.dead || x.fled || fight.declared.includes(x.fid);
      if (director) return { key:"r"+fight.round, kind:"espera", title:"Todos eligen a la vez", sub:"Resuelve la ronda cuando estén listos" };
      return done ? { key:"e"+fight.round, kind:"espera", title:"Ya elegiste", sub:"Espera a que tu DM resuelva la ronda" } : { key:"m"+fight.round, kind:"mio", title:"Elige tu acción", sub:"Todos actúan a la vez" };
    }
    if (!cur) return null;
    const key = fight.round+"/"+cur.fid+(assist===cur.fid?"a":"");
    if (director) return !cur.seat || assist === cur.fid ? { key, kind:cur.side==="B"?"rival":"mio", title:"Actúas tú: "+cur.name, sub:cur.seat?"En nombre del jugador":cur.side==="B"?"Enemigo":"Aliado del grupo" } : { key, kind:"aliado", title:"Turno de "+cur.name, sub:"Es un jugador: espera a que actúe" };
    if (cur.seat === seat) return { key, kind:"mio", title:"Es tu turno", sub:"" };
    const left = fight.order.map(fighter).filter(x => x && !x.dead && !x.fled), n = left.length, d = me()?.dead ? 0 : (left.findIndex(x => x.seat === seat)-left.indexOf(cur)+n)%n;
    const sub = me()?.dead ? "Estás fuera de combate" : d === 1 ? "Después te toca a ti" : left.some(x => x.seat === seat) ? "Faltan "+d+" turnos para el tuyo" : "";
    return contrario(cur) ? { key, kind:"rival", title:"Turno enemigo: "+cur.name, sub } : { key, kind:"aliado", title:"Turno aliado: "+cur.name, sub };
  }
  const TONO = { mio:"#7fe3a0", rival:"#ff8f82", aliado:"#8fc7ff", decide:"#ffcf5e", espera:"#d9cfbd" };
  const hush = () => { const el = $("wTurn"); if (el) el.className = el.textContent = ""; };
  // El aviso grande del centro sale cuando terminan los golpes del turno anterior.
  function announce(w) {
    const el = $("wTurn");
    if (!el || w.key !== called) return;
    el.className = ""; el.innerHTML = `<b>${esc(w.title)}</b>${w.sub?`<span>${esc(w.sub)}</span>`:""}`;
    void el.offsetWidth; el.className = "on "+w.kind;
    if (!director && ["mio","decide"].includes(w.kind)) sfx("aviso");
  }
  // El DM ve a quién le toca sin buscarlo; el jugador conserva su propia cámara.
  function spotlight(fid, force) {
    const s = world.scene, t = worldMap?.tokens.find(k => k.id === fighter(fid)?.token);
    if (!director || !s || !t) return;
    world.lookAt(t, { zoom: force });
  }

  // ---------- gestos ----------
  function send(args) {
    if (busy) return;
    fightAct(fight.id, args);
  }
  function useOn(x, a, target, cell) {
    const at = cell ? { x:cell.x, y:cell.y } : a.reparte ? { otros:aims(a).filter(fid => fid !== target) } : {};
    if (a.pide) at.cant = amount(x,a);
    unmark();
    if (a.spots) delete picked[x.fid]; // tras colocar, el siguiente toque vuelve a ser moverse o atacar
    if (fight.mode === "declarada") return declare(x, { accion:"atacar", ab:a.i, target, ...at });
    if (ajeno(x)) send({ op:"enemy", ab:a.i, target, ...at });
    else send({ op:"use", ab:a.i, target, approach:true, ...at });
  }
  function declare(x, action) {
    send({ op:"declare", fid:x.fid, esquivar:$("afDodge")?.value || fight.decl[x.fid]?.esquivar || "auto", ...action });
  }
  function walk(x, cell) {
    if (fight.mode === "declarada") declare(x, { accion:"mover", x:cell.x, y:cell.y });
    else send({ op:"move", x:cell.x, y:cell.y });
  }
  // Devuelve true si la pelea se queda con el toque.
  function tap(cell, tok) {
    if (!combat() || (!director && (!me() || me().fled))) return false;
    const x = actor();
    if (!x) {
      if (director) return false;
      $("notice").textContent = fight.pending ? "Falta que alguien decida si esquiva." : me().dead ? "Estás fuera de combate." : "Espera tu turno.";
      return true;
    }
    const y = tok && ofToken(tok);
    if (y) {
      if (y.dead || y.fled) return true;
      const a = ability(x);
      if (!a) { $("notice").textContent = "No te queda ninguna acción que puedas pagar."; return true; }
      const wanted = fits(a,x,y);
      if (!wanted) {
        if (y !== x) $("notice").textContent = "«"+a.name+"» no se usa sobre "+y.name+".";
        return true;
      }
      if (fight.mode === "tactica" && !canHit(a,y.fid)) $("notice").textContent = y.name+" queda lejos de «"+a.name+"» en este turno. Acércate primero.";
      else if (a.pide && !a.reparte && !affordable(x,a)) $("notice").textContent = "No te alcanza para esa cantidad.";
      else if (a.reparte) { marked = marked.includes(y.fid) ? marked.filter(k => k !== y.fid) : [...marked,y.fid]; hud(); } // se confirma con el botón
      else useOn(x, a, y.fid);
      return true;
    }
    const inv = ability(x);
    if (!tok && placing(x,inv,cell)) { useOn(x,inv,x.fid,cell); return true; }
    if (cellIn(x,cell)) { walk(x,cell); return true; }
    if (director) return false;
    $("notice").textContent = tok ? tok.name+" no participa en la pelea." : x.pm ? "Esa casilla está demasiado lejos: te quedan "+x.pm+" de movimiento." : "Ya no te queda movimiento en este turno.";
    return true;
  }
  function step(dx,dy) {
    if (!combat() || director || !me() || me().fled) return false;
    const x = actor(), t = x && worldMap.tokens.find(k => k.id === x.token);
    if (!t) { if (!me().dead) $("notice").textContent = "Espera tu turno."; return true; }
    const cell = { x:t.x+dx, y:t.y+dy };
    if (cell.x>=0 && cell.x<worldMap.cols && cell.y>=0 && cell.y<worldMap.rows && cellIn(x,cell)) walk(x,cell);
    else if (!x.pm) $("notice").textContent = "Ya no te queda movimiento en este turno.";
    return true;
  }
  function key(e) {
    const x = actor(), n = +e.key;
    if (!x || !n) return false;
    const a = usable(x)[n-1];
    if (!a?.usable) return true;
    picked[x.fid] = a.i; unmark(); hud();
    return true;
  }

  // ---------- panel de turno ----------
  const cost = a => [a.pa && a.pa+" PA", a.pm && a.pm+" de movimiento", a.mana && a.mana+" maná", a.en && a.en+" energía", a.vida && a.vida+" PV", a.usos != null && a.usos+(a.usos===1?" uso":" usos"), a.tiros != null && "quedan "+a.tiros].filter(Boolean).join(" · ") || "Gratis";
  const reachText = a => a.spots?.length ? "Elige casilla" : a.lado === "yo" ? "Sobre ti" : a.range > 1 ? "Alcance "+a.range : "Cuerpo a cuerpo";
  function tray(x) {
    const now = ability(x);
    return `<div class="afSkills">${usable(x).map((a,i) => `<button data-ab="${a.i}" aria-pressed="${a===now}" ${a.usable?"":"disabled"} title="${esc((a.blocked||a.desc||"").replaceAll('"',"'"))}">
      ${i<9?"<kbd>"+(i+1)+"</kbd>":""}<b>${sellos.icono(a)}${esc(a.name)}</b><span>${a.manual?"DM · ":""}${cost(a)}</span><span>${a.blocked?esc(a.blocked):reachText(a)}</span></button>`).join("")}</div>`;
  }
  // Miniatura de quien no tiene retrato: el primer cuadro de su dibujo o, si no hay, su inicial.
  function thumb(x) {
    const sprite = worldMap.tokens.find(t => t.id === x.token)?.sprite;
    const hoja = sprite?.vistas?.[plantas.aspecto(x)] || sprite?.vistas?.normal;
    const a = hoja || sprite?.anims?.quieto;
    return a && (hoja || loadImg(a.url)) ? `<i class="afThumb" style="background-image:url('${esc(a.url)}');background-size:${a.frames*100}% ${(hoja?16:sprite.filas||1)*100}%"></i>` : `<i>${esc(x.name[0])}</i>`;
  }
  function turnOrder() {
    const left = fight.order.map(fighter).filter(x => x && !x.dead && !x.fled);
    return `<div class="afOrder" aria-label="Orden de turnos"><small>Ronda ${fight.round}</small>${left.map(x => `<button data-look="${x.fid}" class="${contrario(x)?"foe":""}${x.fid===fight.turn?" now":""}" title="${esc(x.name.replaceAll('"',"'"))} · ${x.pv}/${x.maxPv} PV">
      ${x.img?`<img alt="" src="${pic(x.img)}">`:thumb(x)}<em style="width:${Math.max(0,Math.min(100,x.pv*100/x.maxPv))}%"></em></button>`).join("")}</div>`;
  }
  // Botón para confirmar un ataque que se reparte entre los enemigos marcados.
  function volley(a) {
    const n = a?.reparte ? aims(a).length : 0, ok = n && (!a.pide || affordable(actor(),a));
    return a?.reparte ? `<button class="go" data-act="cast" ${ok?"":"disabled"}>${n ? `Lanzar «${esc(a.name)}» a ${n}` : "Marca a tus objetivos"}</button>` : "";
  }
  // Puntos que quedan: uno por punto, y lo que se acaba de gastar.
  function balance(x) {
    if (points?.fid !== x.fid || points.round !== fight.round) points = { fid:x.fid, round:fight.round, pa:x.pa, pm:x.pm, at:0 };
    else if (points.pa !== x.pa || points.pm !== x.pm) points = { ...points, dpa:x.pa-points.pa, dpm:x.pm-points.pm, pa:x.pa, pm:x.pm, at:performance.now() };
    const fresh = points.at && performance.now()-points.at < 1600;
    const one = (k,label,n,max,delta) => `<div class="afGauge ${k}" aria-label="${label}: te quedan ${n} de ${max}"><small>${label}</small>${max<=10?`<span class="dots" aria-hidden="true">${"<i class='on'></i>".repeat(Math.min(n,max))}${"<i></i>".repeat(Math.max(0,max-n))}</span>`:""}<b>${n}<em>/${max}</em></b>${fresh&&delta?`<u class="${delta<0?"less":"more"}">${delta<0?"−":"+"}${Math.abs(delta)}</u>`:""}</div>`;
    return `<div class="afGauges">${one("pa","Acción (PA)",x.pa,x.maxPa??x.pa,points.dpa)}${one("pm","Movimiento",x.pm,x.maxPm??x.pm,points.dpm)}</div>`;
  }
  function banner() {
    const w = whose(), x = !fight.pending && actor();
    return w ? `<div class="afTurn ${w.kind}"><div><strong>${esc(w.title)}</strong>${w.sub?`<span>${esc(w.sub)}</span>`:""}</div>${x && fight.mode !== "declarada" ? balance(x) : ""}</div>` : "";
  }
  function decision() {
    const p = fight.pending, t = fighter(p.tgt), a = fighter(p.atk);
    return `<p>${p.crit?"<b>¡Crítico!</b> ":""}<b>${esc(a?.name||"?")}</b> ataca a <b>${esc(t?.name||"?")}</b> con ${esc(p.ab)}. ${p.mine&&p.mortal?`<b>Es a vida o muerte${p.unica?": puedes intentar tu única esquiva de la pelea":""}.</b> `:""}${p.mine ? `Recibirlo con defensa quita <b>${p.final}</b>${p.puede?`; si fallas al esquivar, <b>${p.lleno??p.bruto}</b>`:""}.${p.contra?` ${esc(p.contra.nombre)} lo devuelve: cuesta 1 PA y <b>${p.contra.vida}</b> PV, y quita <b>${p.contra.vuelve}</b>.`:""}` : "Esperando a que decida."}</p>
      ${p.mine?`<div class="afRow"><button data-act="take">Recibir · −${p.final}</button>${p.puede?'<button class="go" data-act="dodge">Esquivar</button>':""}${p.contra?`<button class="go" data-act="contra">${esc(p.contra.nombre)}</button>`:""}${p.quedan>1?`<button data-act="takeAll">Recibir los ${p.quedan}</button>${p.puede?`<button data-act="dodgeAll">Esquivar los ${p.quedan}</button>`:""}`:""}</div>`:""}`;
  }
  function body() {
    if (fight.status === "loot") return `<p><b>${esc(endText(fight))}</b> ${fight.loot.length?"Hay botín por repartir.":"No hay botín."}</p>
      <div class="afRow"><button class="go" data-act="loot">${fight.loot.length?"Ver el botín":director?"Cerrar la pelea":"Ver el resultado"}</button></div>`;
    if (fight.pending) return decision();
    const x = actor(), cur = fighter(fight.turn);
    if (fight.mode === "declarada") {
      const waiting = fight.fighters.filter(y => (y.side==="A" || y.seat) && !y.auto && !y.dead && !y.fled && !fight.declared.includes(y.fid)).map(y => y.name);
      const lack = waiting.length ? "Faltan: "+esc(waiting.join(", "))+"." : "Todos declararon.";
      if (director) return `<p>${lack}</p><div class="afRow"><button data-act="log">Acciones de los enemigos</button><button class="go" data-act="resolve">Resolver ronda</button></div>`;
      if (!x) return `<p>${lack}</p>`;
      const d = fight.decl[x.fid], a = ability(x);
      const said = !d ? "Elige una habilidad y toca a tu objetivo, o toca una casilla para moverte." :
        d.accion==="atacar" && d.x != null ? "Declaraste «"+(x.abilities.find(k=>k.i===d.ab)?.name||"")+"» en la casilla marcada." :
        d.accion==="atacar" ? "Declaraste «"+(x.abilities.find(k=>k.i===d.ab)?.name||"")+"» sobre "+(fighter(d.target)?.name||"ti")+"." :
        d.accion==="mover" ? "Declaraste moverte." : d.accion==="huir" ? "Declaraste huir." : "Declaraste no actuar.";
      return `<p>${esc(said)} <span>${lack}</span></p>${tray(x)}${pickers(x,a)}<div class="afRow"><label>Si me atacan <select id="afDodge">${[["auto","decidir solo"],["si","esquivar"],["no","recibir"]].map(([k,l])=>`<option value="${k}" ${(d?.esquivar||"auto")===k?"selected":""}>${l}</option>`).join("")}</select></label>
        ${a&&direct(a)?`<button class="go" data-act="cast">Declarar ${esc(a.name)}${a.spots?.length?" al azar":""}</button>`:""}${volley(a)}<button data-act="nothing">No actuar</button><button data-act="flee">Huir</button></div>`;
    }
    if (!cur) return "";
    if (!x) return director ? `<div class="afRow"><button data-act="assist">Actuar por ${esc(cur.name)}</button></div>` : "";
    const a = ability(x);
    if (ajeno(x)) {
      const plan = fight.plan, ab = plan && x.abilities.find(k=>k.i===plan.ab), to = plan && fighter(plan.target);
      const text = !plan ? "No tiene nada que pueda hacer." : ab ? (plan.to?"Se acerca y usa ":"Usa ")+"«"+ab.name+"» contra "+(to?.name||"el grupo")+"." : "Avanza hacia el grupo.";
      return `<p><b>Propuesta:</b> ${esc(text)}</p>${tray(x)}${pickers(x,a)}<div class="afRow"><button class="go" data-act="plan">Ejecutar propuesta</button>${a&&direct(a)?`<button data-act="cast">Usar ${esc(a.name)}</button>`:""}${volley(a)}<button data-act="skip">Saltar turno</button></div>`;
    }
    return `<p>${x.reservas?.length?" <span class='afPoints'>"+esc(x.reservas.join(" · "))+"</span>":""} ${a?.spots?.length?"Toca una casilla verde para colocar «"+esc(a.name)+"», o una azul para moverte":(x.cells?.length?"Toca una casilla azul para moverte":"Ya no puedes moverte")}${a&&!direct(a)?" o a "+({aliado:"un aliado",cualquiera:"cualquiera"}[a.lado]||"un enemigo")+" para "+(a.reparte?"marcarlo; puedes elegir a varios":"usar «"+esc(a.name)+"»"):""}.</p>${tray(x)}${pickers(x,a)}
      <div class="afRow">${a&&direct(a)?`<button class="go" data-act="cast">${a.spots?.length?"Colocar al azar":"Usar "+esc(a.name)}</button>`:""}${volley(a)}<button ${x.pa?"":"class='go'"} data-act="end">Terminar turno</button><button data-act="flee">Huir</button></div>`;
  }
  function tools() {
    if (!director || !combat()) return "";
    return `<div class="afRow afTools">${fight.mode==="tactica"?`<label><input type="checkbox" data-act="auto" ${fight.auto?"checked":""}> Enemigos actúan solos</label>`:""}<label>Ambiente <select data-act="ambiente"><option value="">${esc(fight.ambiente.join(", ")||"normal")}</option>${(fight.ambientes||[]).map(k=>`<option value="${k}">${fight.ambiente.includes(k)?"Quitar":"Poner"}: ${k}</option>`).join("")}</select></label><button data-act="log">Registro</button><button data-act="finish">Dar por ganada</button><button data-act="cancel">Cancelar pelea</button></div>`;
  }
  // Acceso equivalente al toque, incluso si una ficha queda fuera del visor.
  function blancos(){
    const x=combat()&&!fight.pending&&actor(), a=x&&ability(x);
    if(!a || direct(a) && !a.reparte)return "";
    const opciones=fight.fighters.filter(y=>!y.dead&&!y.fled&&fits(a,x,y)&&
      (fight.mode==="declarada"||canHit(a,y.fid))&&worldMap.tokens.some(t=>t.id===y.token));
    if(!opciones.length)return "";
    return '<div class="afBlancos">'+opciones.map(y=>
      `<button data-blanco="${y.fid}" ${a.reparte?'aria-pressed="'+aims(a).includes(y.fid)+'"':''}>${a.reparte?"Marcar":fight.mode==="declarada"?"Declarar":a.lado==="enemigo"?"Atacar":"Usar en"} · ${esc(y.name)} (${y.pv} PV)</button>`).join("")+'</div>';
  }
  // En encuentros múltiples destaca al jefe activo y después al primero que siga en pie.
  let featuredBoss;
  function bossHud() {
    const el=$("wBoss");
    if (!el) return;
    if (featuredBoss && queue.some(e=>e.type==="hit" && e.to===featuredBoss)) return;
    const foes=combat() && !director && me() ? fight.fighters.filter(x=>x.jefe && x.side!==me().side && !x.dead && !x.fled) : [];
    const boss=foes.find(x=>x.fid===fight.turn)||foes[0];
    featuredBoss=boss?.fid;
    el.hidden=!boss;
    if (!boss) { delete el.dataset.key; return; }
    const key=fight.id+"/"+boss.fid, track=el.querySelector(".bossTrack");
    const rank=el.querySelector("b");
    rank.textContent=boss.jefe.grado;
    rank.setAttribute("aria-label","Amenaza "+boss.jefe.grado);
    el.querySelector("strong").textContent=boss.name;
    el.querySelector("small").textContent=boss.jefe.titulo;
    el.querySelector("span").textContent=boss.pv+" / "+boss.maxPv;
    track.setAttribute("aria-label","Vida de "+boss.name);
    track.setAttribute("aria-valuemax",boss.maxPv);
    track.setAttribute("aria-valuenow",boss.pv);
    const ratio=Math.max(0,Math.min(1,boss.pv/Math.max(1,boss.maxPv)));
    const fresh=el.dataset.key!==key;
    if (fresh || ratio!==Number(track.dataset.ratio)) track.classList.toggle("damage",!fresh && ratio<Number(track.dataset.ratio));
    if (fresh) {
      el.dataset.key=key;
      track.classList.add("instant");
    }
    track.dataset.ratio=ratio;
    track.style.setProperty("--hp",ratio);
    if (fresh) { void track.offsetWidth; track.classList.remove("instant"); }
  }

  function hud() {
    bossHud();
    const el = $("wFight");
    if (!el) return;
    const on = !!fight;
    $("wRoot").classList.toggle("fighting", on);
    el.hidden = !on;
    const vista=$("wMapaLibre");
    if(vista){
      vista.hidden=!on;
      vista.textContent=$("wRoot").classList.contains("soloMapa")?"Ver acciones":"Ver tablero";
    }
    el.dataset.turn = on && whose()?.kind || "";
    const lado=$("labBar")?.querySelector(".labGo");
    const cambio=lado?`<button data-act="lado">${esc(lado.textContent)}</button>`:"";
    const next = on ? `${banner()}<div class="afTop">${turnOrder()}${cambio}${tools()}</div><div class="afBody">${body()}${blancos()}</div>` : "";
    if (el.dataset.key === next) return;
    const focused = el.contains(document.activeElement) && document.activeElement.dataset, scroll = el.querySelector(".afSkills")?.scrollLeft;
    el.dataset.key = next; el.innerHTML = next;
    if (scroll) { const s = el.querySelector(".afSkills"); if (s) s.scrollLeft = scroll; }
    if (focused) el.querySelector(focused.ab ? `[data-ab="${focused.ab}"]` : focused.act ? `[data-act="${focused.act}"]${focused.k ? `[data-k="${focused.k}"]` : ""}` : null)?.focus({preventScroll:true});
  }
  function click(b) {
    if (!fight) return;
    const x = actor(), a = x && ability(x), d = b.dataset;
    if (d.act==="lado") return $("labBar")?.querySelector(".labGo")?.click();
    if (d.blanco) {
      const t=worldMap.tokens.find(k=>k.id===fighter(d.blanco)?.token);
      if(t&&x&&a)tap(t,t);
      return;
    }
    if (d.look) { const t = worldMap.tokens.find(k => k.id === fighter(d.look)?.token); if (t) world.lookAt(t); return; }
    if (d.ab !== undefined) { if (x) { picked[x.fid] = +d.ab; unmark(); hud(); } return; }
    switch (d.act) {
      case "take": return send({ op:"dodge", esquivar:false });
      case "dodge": return send({ op:"dodge", esquivar:true });
      case "contra": return send({ op:"dodge", contra:true });
      case "takeAll": return send({ op:"dodge", esquivar:false, todos:true });
      case "dodgeAll": return send({ op:"dodge", esquivar:true, todos:true });
      case "ambiente": return send({ op:"ambiente", valor:b.value });
      case "end": return send({ op:"end" });
      case "flee":
        if (!confirm("¿Intentar huir? Si falla, pierdes el turno.")) return;
        return fight.mode === "declarada" ? declare(x,{accion:"huir"}) : send({ op:"flee" });
      case "nothing": return declare(x,{accion:"nada"});
      case "cast": {
        if (!a) return;
        if (a.pide && !affordable(x,a)) { $("notice").textContent = "No te alcanza para esa cantidad."; return; }
        if (a.reparte) { const to = aims(a); if (to.length) useOn(x,a,to[0]); return; }
        const target = a.lado === "yo" ? x.fid : (a.reach || fight.fighters.filter(y => !y.dead && !y.fled && fits(a,x,y)).map(y => y.fid))[0];
        if (!target) { $("notice").textContent = "No alcanzas a nadie con «"+a.name+"»."; return; }
        return useOn(x,a,target);
      }
      case "less": case "more": if (a?.pide) { const o = a.pide.lista[+d.k]; setAmount(x,a,+d.k,amount(x,a)[+d.k] + (d.act === "more" ? o.paso : -o.paso)); } return;
      case "amount": if (a?.pide) setAmount(x,a,+d.k,+b.value); return;
      case "assist": assist = fight.turn; hud(); return;
      case "plan": return send({ op:"enemy" });
      case "skip": return send({ op:"enemy", skip:true });
      case "auto": return send({ op:"auto", on:b.checked });
      case "resolve": return send({ op:"resolve" });
      case "loot": case "log": fightSel = fight.id; return world.open("fight");
      case "finish": if (confirm("¿Dar la pelea por ganada y pasar al botín?")) send({ op:"finish" }); return;
      case "cancel": if (confirm("¿Cancelar la pelea? No se guardará nada en las fichas.")) send({ op:"cancel" }); return;
    }
  }

  // Una pelea que la máquina juega sola se para cada tantos pasos («sigue»): cuando acaban los golpes,
  // la pide seguir el DM y, si no lo hace, cualquier jugador de la pelea, cada uno un poco más tarde
  // según su plaza para no chocar (si otro ya la pidió, la revisión cambia y este no la pide).
  let quieto = null;
  function reanudar(now) {
    if (!combat() || !fight.sigue || busy) { quieto = null; return; }
    if (quieto?.rev !== fight.rev) { quieto = { rev:fight.rev, t:now, pedido:false }; return; }
    const orden = [...new Set(fight.fighters.filter(x => x.seat).map(x => x.seat))].sort((a,b) => a-b).indexOf(seat);
    if (quieto.pedido || !director && orden < 0 || now-quieto.t < (director ? 800 : 2500 + 1500*orden)) return;
    quieto.pedido = true;
    send({ op:"seguir" });
  }

  // ---------- animación ----------
  const TIME = { passive:210,attack:375,guard:375,hit:380,dodge:420,miss:300,heal:520,fall:420,cast:420,summon:420,flee:350,rescue:500 };
  function tick(s,now) {
    if (anim && now-anim.t0 >= anim.dur) anim = null;
    if (cine.active) return; // los golpes esperan a que termine la presentación
    if (closing && !anim && !queue.length) { closing = false; cine.outcome(fight); return; }
    if (calling && !anim && !queue.length) { announce(calling); calling = null; }
    if (!anim && !queue.length) reanudar(now);
    if (anim || !queue.length) return;
    // Primero termina de llegar quien va caminando.
    for (const x of fight.fighters) { const p = s.pos[x.token]; if (p?.at && now-p.at < (p.dur||350)) return; }
    const e = queue.shift();
    sfx({attack:e.magic?"magia":null,hit:e.crit?"golpeCritico":"golpe",miss:"falla",dodge:"esquiva",heal:"cura",cast:"magia",summon:"invoca",fall:"cae",flee:"huye",rescue:"rescate"}[e.type]);
    anim = { e, t0:now, dur:e.fuerte?500:TIME[e.type]||300 };
    const from = s.data.tokens.find(t => t.id === fighter(e.from)?.token), to = s.data.tokens.find(t => t.id === fighter(e.to)?.token);
    if (from && to && from !== to) for (const [a,b] of [[from,to],[to,from]]) { const p = s.pos[a.id]; if (p && b.x !== a.x && (a===from || e.type!=="heal")) p.dir = b.x<a.x ? "izquierda" : "derecha"; }
    const tiro = fighter(e.from)?.tiro;
    if (e.type==="attack" && tiro?.velocidad && from && to) {
      const coincide = q=>q?.from===e.from && q.to===e.to;
      // La defensa ocurre durante el vuelo. El siguiente tick presenta el impacto.
      if (queue[0]?.type==="guard" && coincide(queue[0])) queue.shift();
      const hit=queue[0];
      anim.vuelo=plantas.vuelo(from,to,tiro,coincide(hit) && hit.type==="hit" ? hit.amount : 0);
      // Los dos primeros cuadros cargan la catapulta o retraen el cañón.
      // Al abrir el tercero sale el único proyectil compartido por ambos motores.
      anim.carga=still.matches?0:140;
      anim.dur=anim.carga+anim.vuelo.dur;
      if (tiro.tonos) loadImg(tiro.tonos);
    } else if (!(to?.sprite?.vistas && ["cast","summon"].includes(e.type))) {
      world.scene?.fx?.hit(e, from, to, anim.dur, now);
    }
    if (e.type==="hit" && featuredBoss===e.to) bossHud();
    if (e.type === "hit") cine.shake(e.crit ? .11 : .035, e.crit ? 340 : 160);
    const say = { hit:[(e.crit?"¡−"+e.amount+"!":"−"+e.amount),e.crit?"#ffd25e":"#ff8a80",e.crit?22:18], miss:["Falla","#d9d4c8",15], dodge:["¡Esquiva!","#7fe0ff",16], heal:["+"+e.amount,"#7dffa8",18], fall:["Cae","#fff",15], flee:["Huye","#d9d4c8",15], rescue:["¡Rescate!","#ffd25e",17] }[e.type];
    if (say && (e.type!=="heal" || e.amount)) floats.push({ to:e.to, text:say[0], color:say[1], size:say[2], t0:now });
  }
  // Las torretas no embisten: disparan desde su sitio.
  const shoots = e => { const x = fighter(e.from); return !!(e.distancia || x?.torreta || x?.tiro); };
  // Pose de una ficha que pelea. dx y dy son fracciones de casilla.
  function pose(t,now) {
    const x = fight && ofToken(t);
    if (!x) return null;
    const out = { anim:"quieto", k:0, dx:0, dy:0, gray:false, turn:combat()&&fight.turn===x.fid, faded:x.fled };
    const e = anim?.e, k = anim ? Math.min(1,(now-anim.t0)/anim.dur) : 1, soon = queue.some(q => q.type==="fall" && q.to===x.fid);
    if (t.sprite?.vistas) Object.assign(out,plantas.pose(t,x,fight.fighters,worldMap.tokens,e));
    if (x.dead && (!soon || fight.status==="loot")) {
      const falling = fight.status!=="loot" && e?.type==="fall" && e.to===x.fid;
      return { ...out, anim:falling?"caer":"caido", k:falling?k:1, gray:!falling };
    }
    if (!e) return out;
    const other = worldMap.tokens.find(o => o.id === fighter(e.from===x.fid?e.to:e.from)?.token);
    const bump = still.matches ? 0 : Math.sin(Math.PI*k);
    if (e.from === x.fid && e.type === "attack") {
      if (anim.vuelo) {
        const ms=now-anim.t0;
        const fase=ms<anim.carga ? ms/(2*anim.carga) : .5+.5*Math.min(1,(ms-anim.carga)/150);
        return { ...out, anim:"distancia", k:fase };
      }
      const n = other && Math.max(1,Math.hypot(other.x-t.x,other.y-t.y));
      return { ...out, anim:e.fuerte?"fuerte":shoots(e)?"distancia":e.magic?"magia":"ataque", k, ...(!e.magic&&!shoots(e)&&other?{dx:(other.x-t.x)/n*.45*bump,dy:(other.y-t.y)/n*.45*bump}:{}) };
    }
    if (e.from === x.fid && ["cast","summon","heal"].includes(e.type)) return { ...out, anim:"magia", k };
    if (e.to !== x.fid) return out;
    if (e.type === "attack" && anim.vuelo) return { ...out, anim:"defensa", k };
    if (e.type === "guard") return { ...out, anim:"defensa", k };
    if (e.type === "hit") return { ...out, anim:"golpe", k, dx:still.matches?0:Math.sin(k*40)*(1-k)*.08 };
    if (e.type === "dodge") return { ...out, anim:"esquiva", k, dx:(other&&other.x>t.x?-1:1)*.35*bump, dy:-.12*bump };
    return out;
  }

  // ---------- dibujo en coordenadas del mundo ----------
  // Sobre el suelo: casillas a las que se llega, objetivos y a quién le toca.
  function ground(s,c,cell,now) {
    if (!fight) return;
    tick(s,now);
    if (!combat() || cine.active) return;
    const x = actor(), cols = s.data.cols, pulse = .5+.5*Math.sin(now/260);
    c.save();
    for (const z of fight.zonas||[]) if (z.x != null) {
      c.fillStyle = z.side===(me()?.side||"A") ? "rgba(120,200,255,.07)" : "rgba(255,120,90,.08)"; c.strokeStyle = z.side===(me()?.side||"A") ? "rgba(150,215,255,.55)" : "rgba(255,150,120,.55)"; c.lineWidth = 2;
      const q = [(z.x-z.radio)*cell,(z.y-z.radio)*cell,(2*z.radio+1)*cell,(2*z.radio+1)*cell];
      c.fillRect(...q); c.strokeRect(...q);
      if (s.text) s.text(z.nombre+" · "+z.quedan,(z.x+.5)*cell,(z.y+.5)*cell-cell*.9,{size:11,color:"#e8f4ff"});
    }
    const inv = x && ability(x);
    if (inv?.spots?.length) {
      c.fillStyle = "rgba(125,235,140,.26)"; c.strokeStyle = "#9df0a8"; c.lineWidth = 2;
      for (const i of inv.spots) { const px = i%cols*cell, py = Math.floor(i/cols)*cell; c.fillRect(px+2,py+2,cell-4,cell-4); c.strokeRect(px+3,py+3,cell-6,cell-6); }
      if (s.hover && placing(x,inv,s.hover)) { c.fillStyle = "rgba(190,255,200,.4)"; c.fillRect(s.hover.x*cell+3,s.hover.y*cell+3,cell-6,cell-6); }
    }
    const frame = (t,color,dashed) => { c.save(); c.strokeStyle = color; c.lineWidth = Math.max(2,cell*.045); if (dashed) c.setLineDash([cell*.14,cell*.1]); const r=t.radio||0, size=(2*r+1)*cell; c.strokeRect((t.x-r)*cell+3,(t.y-r)*cell+3,size-6,size-6); c.restore(); };
    const turn = fight.mode==="tactica" && s.data.tokens.find(t => t.id === fighter(fight.turn)?.token);
    if (turn) { c.globalAlpha = .55+.45*pulse; frame(turn,TONO[whose()?.kind] || "#f5d27a"); c.globalAlpha = 1; }
    const a = x && ability(x);
    if (a && a.lado !== "yo") for (const t of s.data.tokens) {
      const y = ofToken(t);
      if (!y || y.dead || y.fled || !fits(a,x,y) || !canHit(a,y.fid)) continue;
      const near = a.targets ? a.targets.includes(y.fid) : true;
      c.fillStyle = a.lado==="aliado" ? "rgba(125,255,168,.16)" : "rgba(235,80,70,.2)"; c.fillRect(t.x*cell+3,t.y*cell+3,cell-6,cell-6);
      frame(t, a.lado==="aliado" ? "#7dffa8" : "#ff6f61", !near);
      const n = a.reparte ? aims(a).indexOf(y.fid) : -1;
      if (n >= 0) { c.fillStyle = "rgba(255,210,94,.3)"; c.fillRect(t.x*cell+3,t.y*cell+3,cell-6,cell-6); frame(t,"#ffd25e"); s.text?.(String(n+1),(t.x+.5)*cell,(t.y+1)*cell-5,{size:14,color:"#ffd25e",weight:"bold"}); }
    }
    const d = x && fight.mode==="declarada" && fight.decl[x.fid];
    if (d && d.x != null) { c.strokeStyle = "#f5d27a"; c.lineWidth = 3; c.strokeRect(d.x*cell+3,d.y*cell+3,cell-6,cell-6); }
    c.restore();
  }
  // Capa final común. Los marcadores quedan encima de la luz y de la textura de Phaser.
  function destinos(s,c,cell) {
    if(!combat()||cine.active)return;
    const x=actor();
    if(!x?.cells?.length)return;
    const cols=s.data.cols, size=Math.max(2,Math.round(cell*.065));
    c.save();
    c.translate(-Math.round(s.cam.x),-Math.round(s.cam.y));
    for(const i of x.cells){
      const col=i%cols,row=Math.floor(i/cols),px=col*cell,py=row*cell;
      if(px+cell<s.cam.x||py+cell<s.cam.y||px>s.cam.x+s.w||py>s.cam.y+s.h||!s.open(col,row))continue;
      const hover=s.hover?.x===col&&s.hover?.y===row;
      c.fillStyle=hover?"#45d4ff99":"#007fff55";
      c.fillRect(px+1,py+1,cell-2,cell-2);
      c.strokeStyle=hover?"#ffffff":"#65dcff";
      c.lineWidth=hover?3:1.5;
      c.strokeRect(px+2,py+2,cell-4,cell-4);
      c.fillStyle="#082a58";
      c.fillRect(px+cell/2-size-1,py+cell/2-size-1,size*2+2,size*2+2);
      c.fillStyle=hover?"#fff":"#93ebff";
      c.fillRect(px+cell/2-size,py+cell/2-size,size*2,size*2);
    }
    c.restore();
  }
  // Encima de todo: vida, estados, proyectiles y números.
  function over(s,c,cell,now) {
    if (!fight) return;
    const where = fid => { const t = s.data.tokens.find(k => k.id === fighter(fid)?.token); if (!t) return null; const p = s.at(s.pos[t.id]||{fx:t.x,fy:t.y,tx:t.x,ty:t.y,at:0},now); return { x:(p.x+.5)*cell, y:(p.y+.5)*cell, top:(p.y-(t.radio||0))*cell, radio:t.radio||0 }; };
    for (const x of fight.fighters) {
      const p = where(x.fid);
      if (!p || x.fled) continue;
      const target = x.pv/Math.max(1,x.maxPv), hold = queue.some(e => e.to===x.fid && e.type==="hit");
      const v = shown[x.fid] = (shown[x.fid]??target)+(hold?0:(target-(shown[x.fid]??target))*.14);
      if (x.fid===featuredBoss || x.dead && v < .01) continue;
      const w = cell*(p.radio ? Math.max(.82,p.radio*1.4) : .82), h = Math.max(4,cell*(p.radio?.15:.075));
      const y = p.radio ? p.top+cell*.18 : p.top-h-3;
      c.fillStyle = "#0a0810d9"; c.fillRect(p.x-w/2-1,y-1,w+2,h+2);
      c.fillStyle = v>.5?"#6cc98a":v>.25?"#e5b643":"#e05a52"; c.fillRect(p.x-w/2,y,w*Math.max(0,Math.min(1,v)),h);
      const estados=x.torreta?x.st.filter(n=>n!=="Esteroides" && n!=="Agotamiento"):x.st;
      if (estados.length && cell>=34) s.text(estados.slice(0,2).join(" · "),p.x,y-8,{size:10,color:"#d5bcff"});
    }
    // Flecha y nombre sobre quien tiene el turno.
    const w = !cine.active && fight.mode === "tactica" && whose(), up = w && where(fight.pending ? fight.pending.tgt : fight.turn);
    if (up) {
      const color = TONO[w.kind], y = up.top-cell*.3-(still.matches?0:Math.abs(Math.sin(now/300))*cell*.09), r = Math.max(6,cell*.13);
      c.save(); c.fillStyle = color; c.strokeStyle = "#0a0810"; c.lineWidth = 2; c.beginPath(); c.moveTo(up.x-r,y-r); c.lineTo(up.x+r,y-r); c.lineTo(up.x,y); c.closePath(); c.stroke(); c.fill(); c.restore();
      s.text(w.kind==="mio"&&!director?"TU TURNO":w.kind==="decide"&&!director?"¡DECIDE!":"SU TURNO",up.x,y-r-7,{size:Math.max(11,Math.min(15,cell*.2)),color,weight:"bold"});
    }
    const e = anim?.e;
    if (e) {
      const k = Math.min(1,(now-anim.t0)/anim.dur), from = where(e.from), to = where(e.to);
      c.save();
      if (!anim.vuelo) sellos.pintar(c,e,from,to,k,cell,still.matches);
      if (anim.vuelo) {
        const vueloMs=now-anim.t0-anim.carga;
        if (from && vueloMs>=0) plantas.pintar(c,from,anim.vuelo,Math.min(1,vueloMs/anim.vuelo.dur),cell,still.matches);
      }
      else if (e.type==="attack" && shoots(e) && from && to) {
        const q = ease(k), x = lerp(from.x,to.x,q), y = lerp(from.y,to.y,q)-Math.sin(Math.PI*k)*cell*.35, tiro = fighter(e.from).tiro, img = tiro && loadImg(tiro.url);
        if (img) {
          const fw = img.naturalWidth/tiro.frames, fh = img.naturalHeight, w = cell*.4, h = w*fh/fw;
          c.imageSmoothingEnabled = false; c.translate(x,y); if (to.x > from.x) c.scale(-1,1);
          c.drawImage(img,Math.floor(now/1000*tiro.fps)%tiro.frames*fw,0,fw,fh,-w/2,-h/2,w,h);
        } else { c.fillStyle = "#a6e88a"; c.beginPath(); c.arc(x,y,Math.max(4,cell*.1),0,Math.PI*2); c.fill(); }
      } else if (e.type==="attack" && e.magic && !e.estilo && from && to) {
        c.shadowColor = "#b46cff"; c.shadowBlur = 20; c.fillStyle = "#ecd6ff"; c.beginPath();
        c.arc(lerp(from.x,to.x,ease(k)),lerp(from.y,to.y,ease(k))-Math.sin(Math.PI*k)*cell*.35,Math.max(4,cell*.1),0,Math.PI*2); c.fill();
      } else if (to && ["hit","cast","summon"].includes(e.type)) {
        c.globalAlpha = 1-k; c.strokeStyle = e.type==="hit"?(e.crit?"#ffd25e":"#ff6b6b"):"#c8a8ff"; c.lineWidth = Math.max(2,cell*.05);
        for (let i=0;i<3;i++) { const g = i*2.1+k*2; c.beginPath(); c.moveTo(to.x+Math.cos(g)*cell*.1,to.y+Math.sin(g)*cell*.1); c.lineTo(to.x+Math.cos(g)*cell*.45*(1+k),to.y+Math.sin(g)*cell*.45*(1+k)); c.stroke(); }
      } else if (to && e.type==="heal") { c.globalAlpha = 1-k; c.strokeStyle = "#7dffa8"; c.lineWidth = 3; c.beginPath(); c.arc(to.x,to.y,cell*.4*(1+k*.6),0,Math.PI*2); c.stroke(); }
      c.restore();
    }
    floats = floats.filter(f => now-f.t0 < 1100);
    for (const f of floats) { const p = where(f.to), q = (now-f.t0)/1100; if (p) s.text(f.text,p.x,p.top-cell*.18-q*cell*.5,{size:f.size,color:f.color,weight:"bold",alpha:1-q*q}); }
  }
  const glow = () => combat() && me()?.luz || 0; // radio de la luz propia que el jugador mantiene encendida
  return { set, tap, glow, step, key, hud, click, pose, ground, over, destinos, caido: t => !!ofToken(t)?.dead, get fight(){ return fight; }, get combat(){ return combat(); } };
})();
