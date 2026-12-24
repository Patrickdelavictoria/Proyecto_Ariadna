// El mundo y la mesa comparten las fichas, turnos, combates y controles de inventario.
const world = (() => {
  let active = false, panel = "", scene, initialized = false, zoom = 1, owner = 0;
  let crossing = null, returnFocus, oldParent, previousMap, lastOffer = false, padDir, noticeTimer, contentsKey;
  let mode = "mirar", focusSeat, choices = [], fade = 0;
  // Última respuesta del DM que esta plaza ya leyó. Con un número, la marca.
  function readTurn(seq) {
    const key = "ariadna-leida-"+seat;
    try { if (seq) localStorage.setItem(key,seq); return +localStorage.getItem(key); } catch { return 0; }
  }
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const names = { mesa:"Narración", sheet:"Ficha de personaje", bag:"Inventario", npcs:"Relaciones",
    nearby:"Interactuar", fight:"Pelea", gacha:"Gachas", cine:"Cinemática", doors:"Puertas del nivel", godot:"Vincular Godot", audit:"Registro general", places:"Niveles", menu:"Menú" };
  const glyphs = {
    drop:"M12 2Q5 11 5 15A7 7 0 0 0 19 15Q19 11 12 2ZM8 15Q8 18 11 18",
    sheet:"M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0M4 21v-2a8 6 0 0 1 16 0v2Z",
    bag:"M6 8V6a6 5 0 0 1 12 0v2M4 10Q4 7 7 7H17Q20 7 20 10V21H4ZM8 21V14H16V21M11 14V16H13V14",
    mesa:"M12 6Q8 3 2 5V19Q7 17 12 20Q17 17 22 19V5Q16 3 12 6V20M5 9L9 10M15 10L19 9",
    nearby:"M12 2L22 12L12 22L2 12ZM9 12L12 9L15 12L12 15Z",
    fight:"M3 3L7 4L19 17L17 19L4 7ZM14 21L21 14M18 18L22 22M15 8L18 4L22 3L21 7L17 11M3 21L9 15M3 14L10 21",
    npcs:"M2 4H17V15H8L4 19V15H2ZM7 9H12M19 9H22V21L17 18H12",
    light:"M3 13L13 3L21 11L11 21L3 13ZM7 9L15 17M13 3L18 2L22 6L21 11M6 16L2 20L4 22L8 18",
    audio:"M3 9H7L12 5V19L7 15H3ZM16 8Q20 12 16 16M19 4Q26 12 19 20",
    menu:"M3 6H21M3 12H21M3 18H21", fullscreen:"M3 9V3H9M15 3H21V9M21 15V21H15M9 21H3V15",
    close:"M5 5L19 19M19 5L5 19", mark:"M12 1L21 6V17L12 23L3 17V6ZM3 6L12 12L21 6M12 12V23",
    center:"M12 2V7M12 17V22M2 12H7M17 12H22M19 12A7 7 0 1 1 5 12A7 7 0 1 1 19 12",
    audit:"M4 2H20V22H4ZM8 7H16M8 12H16M8 17H13", places:"M2 5L9 2L15 5L22 2V19L15 22L9 19L2 22ZM9 2V19M15 5V22"
  };
  const CUSTOM = ["menu","nearby","bag","cine","doors","godot"]; // ventanas propias del mundo; las demás muestran páginas de la mesa
  const glyph = k => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${glyphs[k]}"/></svg>`;
  const btn = (k, title, key = "") => `<button data-do="${k}" aria-label="${title}" title="${title}${key ? ' ('+key+')' : ''}">${glyph(k)}${key ? '<kbd>'+key+'</kbd><span>'+title+'</span>' : ''}</button>`;
  function html(id, content) {
    const el = $(id);
    if (el && el._last !== content) { el.innerHTML = content; el._last = content; }
  }
  function remember(value) {
    try { localStorage.setItem("ariadna-vista-"+seat, value); } catch {}
  }
  function init() {
    if (initialized) return;
    initialized = true;
    const host = document.createElement("div");
    host.id = "wRoot";
    host.hidden = true;
    host.innerHTML = `<div id="wStage"></div><div id="wHud">
      <div id="wIdentity"></div>
      <section id="wBoss" hidden>
        <div class="bossName"><b></b><strong></strong><span></span></div>
        <div class="bossTrack" role="progressbar" aria-valuemin="0"><i></i><em></em></div>
        <small></small>
      </section>
      <section id="wZone"><div id="wLocation"></div><div id="wLink"></div></section>
      <div id="wTools">${btn("audio","Sonido")}${btn("fullscreen","Pantalla completa")}${btn("menu","Menú")}</div>
      <div id="wZoom"><button data-do="minus" aria-label="Alejar">−</button>${btn("center","Centrar cámara")}<button data-do="plus" aria-label="Acercar">+</button></div>
      <button id="wMapaLibre" data-do="mapalibre" hidden>Ver tablero</button><div id="wDock"></div><div id="wEvent"></div><section id="wFight" aria-label="Pelea" hidden></section><div id="wTurn" role="status"></div><aside id="wDesk"></aside>
      <div id="wPad" aria-label="Movimiento"><button data-dir="nw" aria-label="Noroeste">↖</button><button data-dir="w" aria-label="Arriba">▲</button><button data-dir="ne" aria-label="Noreste">↗</button><button data-dir="a" aria-label="Izquierda">◀</button><button data-dir="d" aria-label="Derecha">▶</button><button data-dir="sw" aria-label="Suroeste">↙</button><button data-dir="s" aria-label="Abajo">▼</button><button data-dir="se" aria-label="Sureste">↘</button></div>
      <div id="wHelp">W A S D &nbsp; · &nbsp; Moverse en 8 direcciones</div>
      </div>
      <div id="wShade" hidden><section id="wPanel" role="dialog" aria-modal="true" aria-labelledby="wHeading">
        <div id="wTitle"><h2 id="wHeading"></h2>${btn("close","Cerrar ventana")}</div>
        <div id="wScroll"><div id="wCustom"></div></div>
      </section></div>`;
    document.body.append(host);
    host.addEventListener("click", click);
    host.addEventListener("change", e => {
      if (e.target.id === "wLevel") switchLevel(+e.target.value);
      else if (e.target.dataset.door && director) {
        const [x,y] = e.target.dataset.door.split(",").map(Number), get = k => $("wCustom").querySelector(`[data-door="${x},${y}"][data-k=${k}]`);
        mapAct({op:"door",x,y,to:+get("to").value||null,locked:get("locked").checked});
      }
      else if (e.target.dataset.act && e.target.closest("#wFight")) arena.click(e.target);
    });
    $("wPad").addEventListener("pointerdown", e => {
      const b = e.target.closest("[data-dir]");
      if (!b || blocked()) return;
      e.preventDefault();
      stopPad();
      b.setPointerCapture(e.pointerId);
      padDir=b.dataset.dir;
      scene.press(padDir);
    });
    $("wPad").addEventListener("pointermove", e => {
      if (!padDir || !e.target.hasPointerCapture(e.pointerId) || blocked()) return;
      const dir=document.elementFromPoint(e.clientX,e.clientY)?.closest("#wPad [data-dir]")?.dataset.dir;
      if (!dir || dir===padDir) return;
      scene.lift(padDir);
      scene.press(padDir=dir);
    });
    $("wPad").addEventListener("pointerup", () => { if(padDir) scene.lift(padDir); padDir=null; });
    for (const ev of ["pointercancel","lostpointercapture"]) $("wPad").addEventListener(ev, () => { if(padDir) stopPad(); });
    addEventListener("blur", () => { stopPad(); held.clear(); });
    document.addEventListener("keydown", key);
    document.addEventListener("keyup", e => held.delete(e.key.toLowerCase()));
    new MutationObserver(() => {
      clearTimeout(noticeTimer);
      if (active && $("notice").textContent) noticeTimer = setTimeout(() => { if (active) $("notice").textContent = ""; }, 4800);
    }).observe($("notice"), { childList:true });
  }
  function stopPad() { padDir=null; scene?.lift(); }
  function ready() {
    init();
    // Primer ingreso: quien aún crea su personaje no entra al mundo hasta terminar (src/creacion.js).
    const creando = !director && !!sheets[seat]?.creacion;
    $("enterWorld").hidden = !worldMap && !director || creando;
    $("enterWorld").textContent = director ? "Consola en vivo" : "Entrar al mundo";
    // El jugador vive en el mundo siempre que esté en un nivel. Solo dirección alterna con la mesa clásica.
    if (!director) { owner = seat; if (worldMap && !creando) enter(); return; }
    if (owner !== seat) {
      owner = seat;
      let classic = false;
      try { classic = localStorage.getItem("ariadna-vista-"+seat) === "mesa"; } catch {}
      if (!classic) enter();
    }
  }
  function enter() {
    if (active || (!director && (!worldMap || sheets[seat]?.creacion))) return;
    active = true; panel = ""; mode = "mirar"; zoom = 1; previousMap = null;
    oldParent = $("book").parentElement;
    page = "mesa"; bookKey = ""; dirty.clear();
    $("wScroll").append($("book"), $("view"));
    $("wRoot").hidden = false;
    document.body.classList.add("inWorld");
    $("wRoot").classList.toggle("isDM", director);
    scene ||= new MapScene();
    scene.immersive = true;
    scene.sel = null; scene.snap = true; scene.mode = "mover"; scene.manualCam = 0;
    scene.onAction = mapAct;
    scene.onContainer = openBox;
    scene.onSelect = token => { focusSeat = token.seat || null; update(); };
    $("wStage").append(scene.el);
    $("wDesk").hidden = !director;
    $("wHelp").hidden = $("wPad").hidden = director;
    $("wShade").hidden = true;
    $("wHud").inert = false;
    $("wStage").inert = false;
    remember("mundo");
    connection(live.online);
    showBook();
    updateSound({});
  }
  function leave() {
    vidaLobby.actualizar(null)
    lastMeters = null;
    if (!active) return;
    stopPilot();
    stopPad();
    cine.reset(); talk.close(); crossing = null;
    active = false; panel = ""; focusSeat = null;
    scene.el.remove(); scene.data = null; scene.pos = {};
    $("wRoot").hidden = true;
    document.body.classList.remove("inWorld");
    oldParent.insertBefore($("book"), oldParent.querySelector(".hero"));
    oldParent.insertBefore($("view"), oldParent.querySelector("footer"));
    if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
  }
  function reset() {
    leave();
    owner = 0; lastOffer = false;
    if (initialized) {
      for (const id of ["wCustom","wIdentity","wDesk","wEvent","wDock","wLocation"]) html(id,"");
      $("enterWorld").hidden = true;
    }
  }
  function classic(next = "mesa") {
    remember("mesa");
    leave(); changePage(next);
    scrollTo(0,0);
  }
  function navigate(p) {
    if (p === "map") { if (director) leave(); return; }
    stopPad();
    if (!panel) returnFocus = document.activeElement;
    panel = p; contentsKey = null;
    $("wShade").hidden = false;
    $("wScroll").scrollTop = 0;
    $("wHeading").textContent = p === "mesa" && director ? "Cola de revisión" : names[p] || "Ariadna";
    $("wPanel").classList.toggle("compact", CUSTOM.includes(p));
    $("wHud").inert = $("wStage").inert = true;
    $("wCustom").hidden = !CUSTOM.includes(p);
    $("wShade").querySelector("[data-do=close]").focus({preventScroll:true});
  }
  function open(p,n) {
    if (panel === p && !n) return close();
    if (CUSTOM.includes(p)) {
      navigate(p); page = "mesa"; bookKey = ""; showBook();
    } else changePage(p,n);
  }
  function close() {
    if (!panel) return;
    panel = ""; page = "mesa"; bookKey = ""; dirty.clear();
    $("wShade").hidden = true;
    $("wHud").inert = $("wStage").inert = false;
    html("wCustom","");
    showBook(); updateSound({});
    if (returnFocus?.isConnected) returnFocus.focus({preventScroll:true});
  }
  function blocked() {
    return !!(panel || talk.active || cine.crossing || crossing || document.querySelector("dialog[open], #diceFx:not([hidden]), #sndPanel:not([hidden])") || (active && director && mode !== "mover"));
  }
  // Esta opción vive únicamente en la vista actual del jugador. Cerrar el
  // mundo o cambiar de plaza invalida incluso una importación aún pendiente.
  let pilot = null, pilotFailed = false;
  // Phaser es el motor de los jugadores desde el 16 de diciembre de 2026. Quien elige el original en el menú lo conserva;
  // si Phaser no arranca, se sigue con el original sin perder la sesión.
  const ENGINE = "ariadna-motor", engine = () => { try { return localStorage.getItem(ENGINE) || "phaser"; } catch { return "phaser"; } };
  const pickEngine = v => { try { localStorage.setItem(ENGINE, v); } catch {} };
  function stopPilot() {
    const current = pilot;
    if (!current) return;
    pilot = null;
    clearTimeout(current.timeout);
    current.dispose?.();
    connection(live.online);
  }
  async function startPilot() {
    if (director || !active || !scene?.data || pilot) return;
    const current = pilot = { label:"Cargando Phaser…" };
    connection(live.online);
    const failed = error => {
      if (current !== pilot) return;
      pilotFailed = true;
      stopPilot();
      $("notice").textContent = "Phaser no está disponible. Sigues jugando con el motor original.";
      console.warn("Ariadna · Phaser",error);
    };
    current.timeout = setTimeout(() => failed(new Error("Tiempo de inicio agotado")),15000);
    try {
      const [module, Phaser, actors, dust] = await Promise.all([import("/phaser-terrain.js"),import("/vendor/phaser.js"),
        // Capa opcional: si no carga, Canvas sigue pintando las fichas sobre el terreno de Phaser.
        import("/phaser-characters.js").catch(error => { console.warn("Ariadna · personajes en Canvas",error); return null; }),
        import("/phaser-particles.js").catch(error => { console.warn("Ariadna · sin partículas",error); return null; })]);
      if (current !== pilot) return;
      current.dispose = module.mountTerrain(Phaser, scene, renderer => {
        if (current !== pilot) return;
        clearTimeout(current.timeout);
        current.label = "Phaser · " + renderer;
        connection(live.online);
      }, failed, actors?.CharacterLayer, dust?.ParticleLayer);
    } catch (error) { failed(error); }
  }
  function connection(online) {
    if ($("wLink")) {
      $("wLink").classList.toggle("online",online);
      $("wLink").textContent = (online ? "En vivo" : "Sincronización periódica") + (pilot ? " · "+pilot.label : "");
    }
  }
  let lastMeters = null;
  function showVitals(sh, n) {
    const current = {seat:n};
    html("wIdentity",vitals(sh,n,current));
    const prev = lastMeters;
    lastMeters = current;
    if (prev?.seat !== n || document.hidden) return;
    let delay = 0;
    for (const key of ["pv","pma","pe"]) {
      const {value,pct} = current[key], old = prev[key];
      if (old.value === value) continue;
      const up = value > old.value;
      sfx("barra",{key,up,delay});
      delay += .09;
      if (reduced.matches) continue;
      const bar = $("wIdentity").querySelector(".wMeter."+key);
      bar.querySelector("em").animate([{width:old.pct+"%"},{width:pct+"%"}],{duration:390,easing:"ease-out"});
      bar.querySelector("span").animate([{color:up?"#92ffc8":"#ff9785",transform:"translateY(-3px)"},{color:"inherit",transform:"none"}],650);
    }
  }
  function vitals(sh, n, current) {
    const fighter = fights.find(f => f.status === "combat" && f.fighters.some(x=>x.seat === n))?.fighters.find(x=>x.seat === n);
    const portrait = sh.img ? `<img src="${pic(sh.img)}" alt="">` : `<canvas id="wCara" width="96" height="96"></canvas>`;
    const meters = [["pv","Vida","Vida","maxPv"],["pma","Maná","Maná","maxPma"],["pe","Energía","Energía","maxPe"]].map(([k,label,short,mx]) => {
      const value = fighter?.[k] ?? sh.cur[k], max = fighter?.[mx] ?? sh.max[k];
      const pct = Math.max(0,Math.min(100,value*100/(max||1)));
      current[k] = {value,pct};
      return `<div class="wMeter ${k}" aria-label="${label} ${value} de ${max}" title="${label}"><i>${short}</i><b><em style="width:${pct}%"></em></b><span>${num(value)} / ${num(max)}</span></div>`;
    }).join("");
    return `<button class="wPortrait" data-do="sheet" aria-label="Abrir ficha">${portrait}</button>
      <div class="wStats"><div class="wName"><b>${esc(sh.name||nameOf(n))}</b><small>Nv. ${sh.nivel}</small></div>${meters}</div>`;
  }
  function nearby() {
    if (director || !worldMap) return [];
    const me = worldMap.tokens.find(t=>t.mine);
    if (!me || sheets[seat]?.dead) return [];
    if (arena.combat || inFight(seat) || worldMap.locked) return [];
    const near = worldMap.tokens.filter(t => !t.container?.opened && (t.kind==="object" || t.kind==="npc" && t.sigue!==seat) && Math.max(Math.abs(t.x-me.x), Math.abs(t.y-me.y)) <= 1);
    for (let y=me.y-1; y<=me.y+1; y++) for (let x=me.x-1; x<=me.x+1; x++) {
      if (!scene.inside(x,y) || !scene.open(x,y)) continue;
      // Las puertas interiores se abren solas al acercarse; aquí solo cuentan las que llevan a otro nivel.
      if (scene.chr("tiles",x,y)==="e" || scene.chr("props",x,y)==="J") near.push({ x,y,kind:"door",
        open:(worldMap.doors||[]).some(d=>d.x===x&&d.y===y),
        name:worldMap.labels?.filter(l=>/puerta|salida/i.test(l.text)&&Math.abs(l.x-x)<=5&&Math.abs(l.y-y)<=1)[0]?.text || (scene.chr("tiles",x,y)==="e"?"Salida":"Puerta a otro nivel") });
    }
    const last = turns.at(-1);
    // Las solicitudes al DM deben esperar, el comercio y las acciones locales siguen disponibles.
    return near.concat(worldMap.compras||[]).filter(t=>!last || last.final || t.gacha || t.container ||
      t.kind==="npc" || t.kind==="tienda" || t.open);
  }
  function promptFor(t) {
    const verb = t.gacha ? "Usar" : t.container ? "Abrir" : t.kind==="npc" ? "Hablar con" :
      t.kind==="door" ? t.open ? "Cruzar" : "Inspeccionar" : t.kind==="tienda" ? "Comprar en" : "Examinar";
    return verb+" "+(t.kind==="tienda"?t.name.split(" · ")[0]:t.name)+(choices.length>1?"  +"+(choices.length-1):"");
  }
  // Otros jugadores y quien ya te acompaña: casi siempre están al lado, así que no salen en el aviso, solo al tocarlos o en «Interactuar».
  function beside() {
    const me = worldMap?.tokens.find(t=>t.mine);
    if (director || !me || sheets[seat]?.dead || arena.combat) return [];
    return worldMap.tokens.filter(t => !t.mine && (t.kind==="player" || t.kind==="npc" && t.sigue===seat) && Math.max(Math.abs(t.x-me.x), Math.abs(t.y-me.y)) <= 1);
  }
  function custom(sh) {
    if (panel === "bag" && sh) {
      const key = [seat, sh.rev, sh.key, inFight(seat)].join("/");
      if (contentsKey === key) return;
      contentsKey = key;
      const filtro=mochila.estado($("wCustom"));
      html("wCustom", `<div class="wCoins">${sh.name?esc(sh.name)+' · ':''}${coinText(sh.dinero)}</div>`+
        mochila.lista(sh,inFight(seat))+
        `<button data-do="sheet">${sh.offer?.length ? "Elegir mi raza" : "Ver equipo y ficha"}</button>`);
      mochila.restaurar($("wCustom"),filtro);
    } else if (panel === "nearby") {
      const locked = inFight(seat);
      html("wCustom", (locked ? "<p>Termina la pelea para interactuar.</p>" : "")+
        (choices.length ? choices.map((t,i) => {
          if(t.kind==="tienda")return `<article><h3>${esc(t.name)}</h3><p>Saldo · ${coinText(sh.dinero)}</p><button data-choice="${i}" ${locked||sh.dinero<t.precio?"disabled":""}>Comprar · ${t.precio} C</button></article>`;
          const verb = t.gacha ? "Usar la máquina" : t.container ? t.container.opened ? "Ya abierto" : "Abrir · "+lootCost(lootType(t.container.key)?.cost) :
            t.kind === "npc" ? "Hablar" : t.kind === "door" ? t.open ? "Cruzar" : "Intentar abrir" : "Examinar";
          const npc = t.npc && npcs.find(n=>n.id===t.npc);
          return `<article><h3>${esc(t.name)}</h3>${npc?'<p>'+esc(npc.description||"")+'</p>':""}
            <button data-choice="${i}" ${locked||t.container?.opened?"disabled":""}>${esc(verb)}</button>
            ${t.gacha?'<p class="muted">Tienes '+(sheets[seat]?.vales?.[t.gacha]||0)+' vales para esta máquina.</p>':t.container?'<details><summary>Probabilidades</summary>'+lootTable(lootType(t.container.key))+'</details>':t.open?'<p class="muted">Te lleva a otro nivel. Tu grupo no va contigo si no cruza también.</p>':t.kind==="npc"?"":'<p class="muted">'+(t.kind==="door"?"No cede. ":"")+'Envía una acción para que tu DM la resuelva.</p>'}</article>`;
        }).join("") : beside().length ? "" : "<p>Acércate a un personaje, objeto o puerta para interactuar.</p>")+
        (locked ? "" : beside().map(t => `<article><h3>${esc(t.name)}</h3>${t.kind==="npc"?'<p class="muted">Te acompaña.</p>':""}<button onclick="world.beside('${t.id}')">${t.kind==="npc"?"Hablar":"Atacar"}</button></article>`).join("")+
          (attacks.length?`<article><p>Tu DM está decidiendo tu ataque.</p><button onclick="sync({kind:'attack',op:'cancel'})">Retirar la petición</button></article>`:""))+
        '<button data-do="mesa">Escribir otra acción</button>');
    } else if (panel === "cine") {
      html("wCustom", `<p class="muted">La ven los jugadores que estén en este nivel. Cada quien puede saltarla.</p>
        <label>Tipo <select id="cineKind">${[["revelacion","Revelación (luz dorada)"],["jefe","Amenaza (rojo)"],["temblor","Temblor"],["apagon","Apagón"],["anomalia","Anomalía (interferencia)"]].map(([k,v])=>`<option value="${k}">${v}</option>`).join("")}</select></label>
        <label>Título <input id="cineTitle" maxlength="60" placeholder="Algo despierta bajo el Lobby"></label>
        <label>Texto (opcional) <textarea id="cineText" maxlength="240" rows="3"></textarea></label>
        <div class="row"><button data-do="cinetest">Vista previa</button><button data-do="cinesend" ${worldMap?"":"disabled"}>Lanzar a los jugadores</button></div>`);
    } else if (panel === "doors") {
      const list = [];
      // Solo se buscan las letras de puerta: recorrer casilla por casilla un nivel de 500 × 500 en cada actualización pesa.
      if (worldMap) {
        const cols=scene.data?.cols||worldMap.cols, at=new Set();
        for (const [layer,ch] of [["props","J"],["tiles","e"]]) { const str=scene.data?.[layer]||""; for (let i=str.indexOf(ch);i>=0;i=str.indexOf(ch,i+1)) at.add(i); }
        for (const i of [...at].sort((a,b)=>a-b)) { const x=i%cols, y=Math.floor(i/cols); list.push({x,y,...(worldMap.doors||[]).find(d=>d.x===x&&d.y===y)}); }
      }
      html("wCustom", `<p class="muted">Una puerta con destino deja pasar a los jugadores sin que los traslades. Sin destino, o con llave, te llegará su intento como acción. En el otro nivel aparecen junto a la puerta que traiga de vuelta, si la hay.</p>`+
        (list.map(d=>`<article><h3>Puerta en ${d.x+1}, ${d.y+1}</h3><label>Lleva a <select data-door="${d.x},${d.y}" data-k="to"><option value="">Sin destino</option>${places.filter(p=>p.id!==worldMap.place).map(p=>`<option value="${p.id}" ${p.id===d.to?"selected":""}>${esc(placeLabel(p))}</option>`).join("")}</select></label>
          <label class="inline"><input type="checkbox" data-door="${d.x},${d.y}" data-k="locked" ${d.locked?"checked":""}> Cerrada con llave</label> <button data-look="${d.x},${d.y}">Ver en el mapa</button></article>`).join("") ||
        "<p>Este nivel no tiene puertas. Pon la pieza «Puerta a otro nivel» o el suelo «Salida» con el constructor.</p>"));
    } else if (panel === "godot") {
      html("wCustom", godotPanel());
    } else if (panel === "menu") {
      const list = director ? [["mesa","Revisar acciones"],["sheet","Mis jugadores"],["places","Niveles"],["map","Constructor del mapa"],["audit","Registro y relevos"],["fight","Peleas"],["catalog","Catálogo"],["npcs","Relaciones"],["gacha","Máquinas de gacha"],["cine","Lanzar cinemática"],["doors","Puertas del nivel"]] :
        [["sheet","Ficha y equipo"],["bag","Inventario"],["mesa","Narración e historial"],["npcs","Relaciones"],["cineauto","Cinemáticas: "+(cine.auto()?"sí":"no")],["motor",pilot ? "Gráficos: Phaser · usar los sencillos" : "Gráficos: sencillos · usar Phaser"]];
      list.unshift(["vida",director?"Mundo vivo":"Expediciones · J"])
      if($("labBar"))list.unshift(["laboratorio","Laboratorio · Cambiar de raza"]);
      const lado=$("labBar")?.querySelector(".labGo");
      if(lado)list.unshift(["lado",lado.textContent]);
      if (!director) list.push(["godot","Vincular Godot"]);
      list.push(["audio","Sonido"],["fullscreen","Pantalla completa"]);
      if (director) list.push(["classic","Volver a la mesa clásica"]);
      if ($("demoRole")) list.push(["role",$("demoRole").textContent]);
      list.push(["logout","Salir de la sesión"]);
      html("wCustom", `<div class="wList">${list.map(([k,v])=>'<button data-do="'+k+'">'+v+'</button>').join("")}</div><p class="muted">${esc($("role").textContent)} · ${esc($("presence").textContent)}</p>`);
    }
  }
  // Vincular Godot (src/enlace.js): un código de un solo uso que Godot cambia por su propia sesión.
  let godot = null;
  function godotPanel() {
    const g = godot || {};
    const vivo = g.codigo && g.expira > Date.now();
    return `<p>Abre Ariadna en Godot, pega la dirección de esta mesa y este código. Sirve una sola vez durante dos minutos.</p>
      ${vivo ? `<p class="wCodigo"><b>${esc(g.codigo)}</b></p><p class="muted">Dirección: ${esc(location.origin)}</p>` : ""}
      ${g.error ? `<p role="alert">${esc(g.error)}</p>` : g.codigo && !vivo ? `<p class="muted">El código venció.</p>` : ""}
      <div class="row"><button data-do="godotcode" ${g.pidiendo ? "disabled" : ""}>${g.codigo ? "Otro código" : "Generar código"}</button></div>`;
  }
  async function pedirGodot() {
    godot = { ...godot, pidiendo: true, error: "" }; html("wCustom", godotPanel());
    try {
      const r = await fetch("/api", { method: "POST", headers: { "Content-Type": "application/json", "X-Mesa": "1" }, body: JSON.stringify({ kind: "enlace", activeSeat: seat }), signal: AbortSignal.timeout(10000) });
      const d = await r.json();
      godot = r.ok ? { codigo: d.codigo, expira: d.expira } : { error: d.error || "No se pudo generar el código." };
    } catch { godot = { error: "Sin conexión con la mesa." }; }
    if (panel === "godot") html("wCustom", godotPanel());
  }
  function desk() {
    const queue = turns.filter(t=>t.roll&&!t.final).length;
    html("wIdentity", `<div class="wSeal">${glyph("mark")}</div><div><small>Consola de dirección</small><h2>${nameOf(seat)}</h2></div>`);
    const foes = worldMap ? closeEnemies().length : 0;
    const battle = fights.find(f => f.status !== "end" && f.grid && f.place !== worldMap?.place);
    const levelList = places.map(p=>`<option value="${p.id}" ${worldMap?.place===p.id?"selected":""}>${esc(placeLabel(p))}</option>`).join("");
    html("wDesk", `<div class="wDeskTitle"><small>Control del mundo</small></div>
      <select id="wLevel" aria-label="Nivel en observación">${!worldMap?'<option value="">Elegir nivel</option>':''}${levelList}</select>
      <div class="wModes">${[["mirar","Ver"],["mover","Mover"],["revelar","Revelar"],["ocultar","Ocultar"]].map(([k,l])=>`<button data-mode="${k}" aria-pressed="${mode===k}">${l}</button>`).join("")}</div>
      ${worldMap?`<button data-do="lock">${worldMap.locked?"Permitir movimiento":"Bloquear movimiento"}</button>`:""}
      ${arena.fight?"":foes?`<button class="wPrimary" data-do="startfight">Pelear aquí · ${foes} ${foes===1?"enemigo":"enemigos"}</button>`:`<button data-do="newfight">Preparar pelea</button>`}
      ${battle?`<button data-level="${battle.place}">Ir a «${esc(battle.name)}»</button>`:""}
      ${attackList()}
      <small>Mi grupo · ${assigned.length}</small>
      ${assigned.map(n=>{
        const sh=sheets[n], on=roster.some(x=>x.seat===n&&x.online);
        return `<div class="wMember"><button data-focus="${n}" aria-pressed="${n===focusSeat}"><i class="${on?"here":""}"></i>
        <div><b>${esc(sh.name||nameOf(n))}</b><span>${placeOf(sh.place)?"Nivel "+esc(String(placeOf(sh.place).code)):"Sin nivel"} · ${sh.cur.pv}/${sh.max.pv} PV</span></div></button><button data-sheet="${n}" aria-label="Ficha de ${nameOf(n)}">${glyph("sheet")}</button></div>`;
      }).join("")||"<p>Sin jugadores asignados.</p>"}
      <button class="wPrimary" data-do="mesa">Revisar acciones · ${queue}</button><button data-do="map">Editar escenario</button>`);
  }
  // Los mismos que elegiría el servidor: a la vista y a 20 casillas o menos del grupo (o todos si no hay cercanos).
  function closeEnemies() {
    const party = worldMap.tokens.filter(t=>t.kind==="player" && assigned.includes(t.seat));
    const foes = party.length ? worldMap.tokens.filter(t=>t.kind==="enemy" && !t.hidden) : [];
    const near = foes.filter(t=>party.some(p=>Math.max(Math.abs(t.x-p.x),Math.abs(t.y-p.y))<=20+(t.radio||0)));
    return near.length ? near : foes;
  }
  function startFight() {
    const foes = closeEnemies();
    if (!foes.length || !confirm("¿Empezar la pelea contra "+foes.map(t=>t.name).join(", ")+"? Ocurre aquí mismo, desde donde está cada quien.")) return;
    sync({kind:"map",op:"fight",place:worldMap.place,mode:"tactica",tokens:foes.map(t=>t.id),name:"Encuentro en "+(placeOf(worldMap.place)?.name||"el mapa")});
  }
  function update() {
    vidaLobby.actualizar(active&&!director?worldMap?.mundo:null)
    if (!active) return;
    const sh = sheets[seat];
    if (!director && (!worldMap || !sh || sh.creacion)) { leave(); page = "mesa"; return; }
    if (director && !places.some(p=>p.id===worldMap?.place) && places.length && mapPlace!==places[0].id) switchLevel(places[0].id);
    if (worldMap) {
      const arrived = worldMap.place !== previousMap;
      if (arrived) {
        scene.snap = true; previousMap = worldMap.place;
        mode = "mirar"; scene.mode = "mover"; scene.manualCam = 0;
        zoom = 1;
      }
      scene.set(worldMap, {dm:director,bg:placeImage(worldMap.place)});
      if (arrived && focusSeat) zoom = near();
      if (!director && !pilot && !pilotFailed && engine() === "phaser") startPilot();
      arena.set();
      talk.check();
      if (arrived && crossing) { crossing = null; cine.arrive(myPlace, worldMap.tokens.find(t=>t.mine), true); }
      else if (arrived && !director && !arena.fight && !sh.creacion && !sh.offer?.length) cine.arrive(myPlace, worldMap.tokens.find(t=>t.mine));
      cine.receive(worldMap.cine, director);
      if (director && focusSeat) {
        const target = worldMap.tokens.find(t=>t.seat===focusSeat);
        if (target) scene.sel = target.id; else if (sheets[focusSeat]?.place===worldMap.place) focusSeat=null;
      }
    } else { scene.data = null; arena.set(); }
    const loc = director ? placeOf(worldMap?.place) : myPlace;
    html("wLocation", loc ? `<small>Nivel ${esc(String(loc.code))}</small><h1>${esc(loc.name)}</h1>` : "<h1>Sin nivel</h1>");
    choices = nearby();
    if (director) { lastMeters = null; desk(); }
    else showVitals(sh,seat);
    const cara=$("wCara");
    if(cara&&!cara.dataset.mounted){
      cara.dataset.mounted="1";
      chibiView(cara,()=>worldMap?.tokens.find(t=>t.mine)?.look||sheets[seat]?.look);
    }
    arena.hud();
    const combat = !director && fighting(seat) && !arena.fight, lamp = !director && sh.inv.some(it=>it.id==="lamp");
    html("wDock",director ?
      btn("mesa","Revisión","T")+btn("sheet","Grupo","C")+btn("places","Niveles","P")+btn("fight","Peleas","F")+btn("audit","Registro","R") :
      btn("sheet","Ficha","C")+btn("bag","Inventario","I")+btn("mesa","Narrar","T")+
      (lamp?btn("light",sh.lit?"Apagar":"Linterna","L"):"")+(fights.some(f=>f.status!=="end")?btn("fight","Pelea","F"):btn("npcs","Relaciones","N")));
    if (!director) {
      const last = turns.at(-1);
      const [action, msg] = combat ? ["fight","En combate · Ir a la pelea"] :
        sh.dead ? ["sheet",sh.muerto ? "Muerte definitiva · Habla con tu DM" : "Estás a 0 PV · Haz tu tirada de supervivencia"] :
        choices.length ? ["nearby",promptFor(choices[0])] :
        last && !last.final ? ["mesa",last.roll?"Tu DM está revisando tu acción":"Acción enviada · Lanzar D20"] :
        worldMap.locked ? ["mesa","Tu DM ha detenido el movimiento"] :
        sh.offer?.length ? ["sheet","Elige una de tus cinco razas"] :
        last?.final && last.seq !== readTurn() ? ["mesa",last.final] : ["",""];
      // La respuesta del DM se quita al abrirla o tras medio minuto a la vista; sigue en el historial.
      if (msg && msg === last?.final && !panel) fade ||= setTimeout(()=>{ fade = 0; readTurn(last.seq); update(); },30000);
      else { clearTimeout(fade); fade = 0; }
      if (panel === "mesa" && last?.final) readTurn(last.seq);
      html("wEvent",msg?`<button data-do="${action}">${glyph(action)}${action==="nearby"?"<kbd>E</kbd>":""}<span>${esc(msg)}</span></button>`:"");
      if (sh.offer?.length && !lastOffer && panel==="bag") { lastOffer = true; changePage("sheet"); }
      lastOffer = !!sh.offer?.length;
    } else html("wEvent","");
    if (panel) custom(sh);
  }
  function switchLevel(place) {
    mapPlace = place;
    focusSeat = null; scene.sel = null; scene.snap = true;
    mapBuilt = ""; mode = "mirar"; scene.mode = "mover";
    live.refresh();
  }
  function focus(n) {
    const sh = sheets[n];
    if (!sh?.place) { open("sheet",n); return; }
    if (sh.place !== worldMap?.place) switchLevel(sh.place);
    focusSeat = n; zoom = Math.max(zoom,near()); scene.snap = true; scene.manualCam = 0; update();
  }
  // ---------- cámara de dirección ----------
  // Con «Ver» y «Mover» el arrastre mueve el mapa; con las herramientas de niebla, pinta.
  const pans = () => mode === "mirar" || mode === "mover";
  // Píxeles por casilla con el nivel entero en pantalla, y el acercamiento con el que se distinguen las fichas.
  const fit = () => scene?.data ? scene.cell/zoom : 20, near = () => Math.max(3,38/fit());
  const LIMIT = { dm:[1,9], player:[.55,1.65] };
  function zoomTo(value) {
    const [a,b] = LIMIT[director?"dm":"player"];
    zoom = Math.min(director ? Math.max(b,64/fit()) : b,Math.max(a,value));
  }
  // Acerca o aleja dejando quieto el punto (x, y) de la pantalla.
  function zoomAt(x,y,factor) {
    if (!scene?.data) return;
    const before = scene.cell, wx = (scene.cam.x+x)/before, wy = (scene.cam.y+y)/before;
    zoomTo(zoom*factor);
    scene.cam.x = wx*scene.cell-x; scene.cam.y = wy*scene.cell-y;
    scene.manualCam = Infinity; scene.glide = null; scene.clampCam();
  }
  // Al empezar una pelea: casillas lo bastante grandes para tocarlas, sin perder de vista los alrededores.
  function closeUp() { const x = scene.w/2-offset(scene), y = scene.h/2, g = scene.glide; if (scene.cell < 46 || scene.cell > 80) zoomAt(x,y,(scene.cell < 46 ? 58 : 80)/scene.cell); scene.glide = g; }
  // El panel de pelea tapa la parte de abajo: lo que se mira se centra en el hueco que queda.
  function lift() {
    const el=$("wFight");
    if(!el||el.hidden||$("wRoot").classList.contains("soloMapa"))return 0;
    const top=Math.max($("wIdentity").getBoundingClientRect().bottom,$("wBoss").getBoundingClientRect().bottom);
    return (scene.h-top-el.getBoundingClientRect().top)/2;
  }
  // Solo en «Ver tablero». Conserva el zoom de las acciones y deja margen para el golpe.
  function bossView(s) {
    if (director || !arena.fight || !$("wRoot").classList.contains("soloMapa")) return null;
    const mine=s.data.tokens.find(t=>t.mine);
    if (!mine) return null;
    const dist=t=>Math.hypot(t.x-mine.x,t.y-mine.y);
    let boss;
    for (const t of s.data.tokens) {
      if (t.radio && t.kind==="enemy" && (!boss || dist(t)<dist(boss)) &&
          arena.fight.fighters.some(f=>f.token===t.id&&!f.fled)) boss=t;
    }
    if (!boss) return null;
    const r=boss.radio, left=Math.min(mine.x,boss.x-r), right=Math.max(mine.x,boss.x+r);
    const top=Math.min(mine.y,boss.y-r), bottom=Math.max(mine.y,boss.y+r);
    return {x:(left+right)/2,y:(top+bottom)/2,
      cell:Math.max(12,Math.floor(Math.min(s.w/(right-left+3),s.h/(bottom-top+3))))};
  }
  function lookAt(t,{zoom:close=false}={}) {
    scene.snap = false;
    scene.glide = { x:t.x, y:t.y, close, end:performance.now()+1200 };
    scene.manualCam = director ? Infinity : performance.now()+3500;
  }
  // WASD o flechas: desplazan el mapa de forma continua mientras no muevan una ficha.
  const held = new Set();
  let roaming = 0;
  function roam(now) {
    if (!held.size || !active || panel || !scene?.data) { held.clear(); roaming = 0; return; }
    const dt = Math.min(50,now-roaming), v = .9*dt*(held.has("shift")?2:1);
    let dx = 0, dy = 0;
    for (const k of held) if (MAP_DIRS[k]) { dx += MAP_DIRS[k][0]; dy += MAP_DIRS[k][1]; }
    scene.pan(-Math.sign(dx)*v,-Math.sign(dy)*v);
    roaming = now; requestAnimationFrame(roam);
  }
  function steer(e) {
    const k = e.key.toLowerCase();
    if (!director || !MAP_DIRS[k] || panel || !scene?.data || (mode === "mover" && scene.sel)) return false;
    e.preventDefault(); held.add(k);
    if (e.shiftKey) held.add("shift"); else held.delete("shift");
    if (!roaming) { roaming = performance.now(); requestAnimationFrame(roam); }
    return true;
  }
  function touch(cell,tok) {
    if (blocked() && !director) return true;
    if (director) {
      if (panel) return true;
      if (mode === "mirar" && arena.tap(cell,tok)) return true;
      if (mode === "mover" && !tok && scene.sel && !scene.walkable(cell.x,cell.y)) { drop(); return true; }
      if (mode !== "mirar") return false;
      if (tok?.seat && assigned.includes(tok.seat)) { focusSeat = tok.seat; scene.sel = tok.id; scene.manualCam = Infinity; update(); }
      else { drop(); if (tok) $("notice").textContent = tok.name+(tok.hidden?" · escondido":""); }
      return true;
    }
    if (arena.tap(cell,tok)) return true;
    const i = choices.findIndex(t=>t.x===cell.x && t.y===cell.y);
    if (i >= 0) { choices[i].gacha||choices[i].kind==="npc" ? interact(i) : open("nearby"); return true; }
    if (tok && beside().some(t=>t.id===tok.id)) { tok.kind === "npc" ? talk.open(tok) : open("nearby"); return true; }
    if (tok && !tok.mine) { $("notice").textContent="Acércate a "+tok.name+" para interactuar."; return true; }
    return false;
  }
  // Desde «Interactuar»: hablar con quien te acompaña o atacar a otro jugador.
  function touchBeside(id) {
    const t = beside().find(k=>k.id===id);
    if (!t) return;
    close();
    if (t.kind === "npc") talk.open(t); else askAttack(t);
  }
  function drop() { scene.sel = null; focusSeat = null; scene.manualCam = Infinity; update(); }
  function interact(i) {
    const t = choices[i];
    if (!t || director || fightBusy(seat)) return;
    close();
    if(t.kind==="tienda"){
      sync({kind:"comprar",rev:sheets[seat].rev,item:t.item,x:t.x,y:t.y});return;
    }
    if (t.gacha) { gachaSel = t.gacha; gachaKey = ""; open("gacha"); return; }
    if (t.container) { openBox(t); return; }
    if (t.kind === "npc") { talk.open(t); return; }
    if (t.open) { cross(t); return; }
    if (t.kind === "door" && cine.play("cerrada",{text:"La puerta no se abre."})) { setTimeout(()=>{ if (active) askDM(t); },1150); return; }
    askDM(t);
  }
  // Cruza una puerta abierta. La pantalla se cierra en la puerta y se abre en el otro nivel.
  function cross(t) {
    if (crossing) return;
    const me = worldMap.tokens.find(x=>x.mine), here = crossing = { place:worldMap.place };
    const go = async () => {
      try {
        await mesa({kind:"map",op:"cross",place:here.place,x:t.x,y:t.y});
        live.refresh();
        setTimeout(()=>{ if (crossing===here) { crossing=null; cine.release(); } },7000);
      } catch (error) {
        crossing = null; cine.release();
        $("notice").textContent = error.name==="TimeoutError" ? "Sin respuesta. Vuelve a intentarlo." : error.message;
      }
    };
    if (!cine.play("puerta",{run:go,camera:[{x:me.x,y:me.y,zoom:1,at:0},{x:t.x,y:t.y,zoom:1.5,at:.6}]})) go();
  }
  // Lo que el juego no resuelve solo: una acción para que conteste el DM.
  function askDM(t) {
    if(vidaLobby.examinar(t))return
    const last = turns.at(-1);
    if (last && !last.final) { open("mesa"); return; }
    sync({kind:"act",last:last?.seq||0,interact:{place:worldMap.place,token:t.id,x:t.x,y:t.y}});
    open("mesa");
  }
  function command(k) {
    if(k==="vida"){close();return director?vidaLobby.dirigir():vidaLobby.diario()}
    switch (k) {
      case "mapalibre":
        const overview=bossView(scene);
        $("wRoot").classList.toggle("soloMapa");
        if (overview || bossView(scene)) { scene.manualCam=0; scene.glide=null; scene.snap=true; }
        arena.hud(); return;
      case "laboratorio": location.assign("/dev/razas"); return;
      case "lado": return $("labBar")?.querySelector(".labGo")?.click();
      case "close": return close();
      case "cineauto": cine.setAuto(!cine.auto()); return custom(sheets[seat]);
      case "cinetest": case "cinesend": {
        if (!director) return;
        const scene1 = { tipo:$("cineKind").value, titulo:$("cineTitle").value.trim(), texto:$("cineText").value.trim() };
        if (!scene1.titulo) { $("notice").textContent = "Escribe un título."; $("cineTitle").focus(); return; }
        if (k === "cinetest") { cine.play(scene1.tipo,{title:scene1.titulo,text:scene1.texto,sent:true}); return; }
        mapAct({op:"cine",...scene1}).then(() => { if (worldMap?.cine?.titulo === scene1.titulo) $("notice").textContent = "Cinemática lanzada en este nivel."; });
        return;
      }
      case "motor": close(); pilotFailed = false; pickEngine(pilot ? "canvas" : "phaser"); return pilot ? stopPilot() : startPilot();
      case "classic": return director ? classic() : undefined;
      case "map": return director ? classic("map") : undefined;
      case "startfight": return startFight();
      case "newfight": formOpen = true; return open("fight");
      case "nearby": if (!choices.length) return; if (choices.length===1 && (choices[0].gacha||choices[0].kind==="npc") && panel!=="nearby") return interact(0); return open(k);
      case "logout": return document.querySelector("header form").requestSubmit();
      case "godot": godot = null; open("godot"); return pedirGodot();
      case "godotcode": return pedirGodot();
      case "role": return $("demoRole")?.click();
      case "audio": close(); return $("sndBtn").click();
      case "fullscreen":
        if (!document.fullscreenEnabled) { $("notice").textContent="Este navegador no admite pantalla completa."; break; }
        (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen())
          .catch(()=>{ $("notice").textContent="No se pudo cambiar la pantalla completa."; });
        break;
      case "light": if (!director && sheets[seat]?.inv.some(it=>it.id==="lamp")) modify("light"); break;
      case "lock": if (director && worldMap) mapAct({op:"settings",locked:!worldMap.locked,vision:worldMap.vision}); break;
      case "minus": case "plus":
        if (director) { if (scene.data) zoomAt(scene.w/2-offset(scene),scene.h/2,k==="plus"?1.35:1/1.35); break; }
        zoomTo(zoom*(k==="plus"?1.3:1/1.3));
        scene.manualCam=0; scene.snap=true; break;
      case "center":
        zoom = 1; scene.manualCam = 0; scene.glide = null; scene.snap=true;
        if (director) { focusSeat=null; scene.sel=null; update(); }
        break;
      default:
        if (!director && ["places","audit","catalog","gacha","cine","doors"].includes(k)) return;
        if (k==="fight" && !director && !fights.length) return;
        if (k==="fight" && !director) fightSel = fights.find(f=>f.status!=="end")?.id||null;
        open(k);
    }
  }
  function click(e) {
    if (e.target === $("wShade")) return close();
    const b = e.target.closest("button");
    if (!b) return;
    const a = b.dataset;
    if (b.closest("#wFight")) return arena.click(b);
    if (a.do) command(a.do);
    else if (a.look) { const [x,y] = a.look.split(",").map(Number); close(); zoom = Math.max(zoom,near()); lookAt({x,y}); }
    else if (a.choice !== undefined) interact(+a.choice);
    else if (director && a.level) switchLevel(+a.level);
    else if (director && a.mode) {
      mode = a.mode; scene.mode = mode==="mirar"?"mover":mode; update();
    } else if (director && a.focus) focus(+a.focus);
    else if (director && a.sheet) open("sheet", +a.sheet);
  }
  function key(e) {
    if (active && !e.ctrlKey && !e.altKey && !e.metaKey && !e.target.closest?.("input,textarea,select,[contenteditable]") && !document.querySelector("dialog[open],#diceFx:not([hidden])") && steer(e)) return;
    if (!active || e.defaultPrevented || e.ctrlKey || e.altKey || e.metaKey || e.repeat || document.querySelector("dialog[open],#diceFx:not([hidden])")) return;
    if(!director&&e.key.toLowerCase()==="j"&&!panel&&!e.target.closest?.("input,textarea,select,[contenteditable]"))return vidaLobby.diario()
    if (e.key==="Escape") {
      for (const id of ["sndPanel","trayPanel"]) if ($(id) && !$(id).hidden) { $(id).hidden=true; return; }
      return panel ? close() : open("menu");
    }
    if (e.key==="Tab" && panel) {
      const buttons = [...$("wPanel").querySelectorAll("button:not(:disabled),input:not(:disabled),select,textarea,summary,a[href]")].filter(x=>x.getClientRects().length);
      if (buttons.length && document.activeElement===(e.shiftKey?buttons[0]:buttons.at(-1))) {
        e.preventDefault(); (e.shiftKey?buttons.at(-1):buttons[0]).focus();
      }
      return;
    }
    if (e.target.closest?.("input,textarea,select,[contenteditable]") || document.querySelector("#sndPanel:not([hidden]),#trayPanel:not([hidden])")) return;
    if (!panel && arena.key(e)) { e.preventDefault(); return; }
    const k = ({i:director?"sheet":"bag",c:"sheet",e:director||!choices.length?null:"nearby",n:"npcs",f:"fight",t:"mesa",l:director?null:"light",p:director?"places":null,r:director?"audit":null})[e.key.toLowerCase()];
    if (k && (!panel || k===panel)) { e.preventDefault(); command(k); }
  }

  function offset(s) { return director && s.w>600 ? (s.w>860 ? 143 : 118) : 0; }
  function scale(s) {
    const shot = cine.view();
    if (shot) return Math.round(Math.min(150,Math.min(102,Math.max(48,Math.min(s.w/7,s.h/8)))*zoom*shot.zoom*(arena.combat?.8:1)));
    if (s.overview) return s.overview.cell;
    if (director) return Math.max(3, Math.min((s.w-2*offset(s)-30)/s.data.cols,Math.max(190,s.h-212)/s.data.rows)*zoom);
    return Math.round(Math.min(102,Math.max(48,Math.min(s.w/7,s.h/8)))*zoom*(arena.combat?.8:1));
  }
  function clamp(s) {
    const shift = offset(s);
    const center = (current,size,windowSize) => Math.max(-windowSize/2,Math.min(size-windowSize/2,current));
    if (director && !s.sel && performance.now() >= s.manualCam) {
      s.cam.x=(s.worldW()-s.w)/2+shift;
      s.cam.y=(s.worldH()-s.h)/2;
    } else {
      s.cam.x=center(s.cam.x,s.worldW(),s.w);
      s.cam.y=center(s.cam.y,s.worldH(),s.h);
    }
  }
  // Siluetas de 24 px para reconocer cada contenedor sin tapar la casilla vecina.
  function container(c,t,x,y,size,pulse) {
    const kind = t.container.key, used = t.container.opened || t.container.brokenUntil>Date.now();
    c.save();
    c.translate(Math.round(x),Math.round(y)); c.scale(size/24,size/24);
    c.globalAlpha=t.hidden?.45:used?.62:1;
    const rect=(col,a,b,w,h)=>{c.fillStyle=col;c.fillRect(a,b,w,h);};
    const dark="#221b21",gold=used?"#a89d89":"#f4c674";
    rect("#120e1680",3,20,18,2);
    if (kind==="archivero") {
      rect(dark,5,2,14,20);rect("#847468",6,3,12,18);
      for (const row of [3,9,15]) {
        rect("#413a3d",6,row,11,6);rect("#b3a28d",6,row,11,5);
        rect("#e4ceb0",6,row,11,1);rect("#61554e",9,row+2,5,2);rect("#f0e0bb",10,row+2,3,1);
      }
      rect("#f3dc9d",13,12,3,3);
    } else if (kind==="maquina-expendedora") {
      rect(dark,4,1,16,21);rect("#964b49",5,2,14,19);rect("#df7364",5,2,14,1);
      rect("#182236",6,4,9,13);rect("#71afbf",6,4,9,1);
      for(let row=0;row<3;row++) for(let col=0;col<3;col++) {
        rect(["#cc7965","#91ddcb","#e5b270"][(row+col)%3],7+col*3,6+row*4,2,3);
        rect("#fff6cf",7+col*3,6+row*4,1,1);
      }
      rect("#262235",16,6,2,6);rect("#8df3df",16,7,2,2);rect(dark,7,18,10,2);
    } else if (kind==="caja-carton") {
      rect(dark,3,7,18,14);rect("#9c663d",4,8,16,12);rect("#c88b4e",4,10,14,10);
      rect("#ebc386",4,8,14,2);rect("#e2b575",10,8,3,7);rect("#633d32",6,17,5,1);
      if (used) {rect(dark,4,7,16,3);rect("#c48c57",1,6,6,3);rect("#dbad72",17,6,6,3);}
    } else {
      rect(dark,3,8,18,13);rect("#9c5037",4,9,16,11);rect(dark,5,6,14,4);
      rect("#bd7842",6,7,12,3);rect(gold,5,8,2,12);rect(gold,17,8,2,12);
      rect(dark,3,12,18,2);rect(gold,10,12,4,4);rect(dark,11,13,2,2);
    }
    if (!used) {
      c.globalAlpha*=.6+pulse*.4;
      rect("#ffdc85",20,2,1,5);rect("#fff0c6",18,4,5,1);
    }
    c.restore();
  }
  // Máquina de gacha: globo con cápsulas de colores sobre una base con palanca y ranura.
  function machine(c,t,x,y,size,pulse) {
    const body = ["#a8443f","#3f6ea8","#6a4a9c","#3d8a63","#a8793a"][t.gacha%5], lightBody = ["#d9695f","#6a9bd9","#9a78cf","#63b98c","#dba85a"][t.gacha%5];
    c.save();
    c.translate(Math.round(x),Math.round(y)); c.scale(size/24,size/24);
    c.globalAlpha = t.hidden?.45:1;
    const rect=(col,a,b,w,h)=>{c.fillStyle=col;c.fillRect(a,b,w,h);};
    rect("#120e1680",3,21,18,2);
    rect("#221b21",5,1,14,12);rect("#221b21",4,3,16,8);rect("#221b21",4,12,16,10);
    rect("#a9d3e0",6,2,12,10);rect("#a9d3e0",5,4,14,6);rect("#d8f1f7",6,3,3,2);
    [["#e9695f",6,9],["#f3cf64",9,9],["#78c98f",12,9],["#8fb1ff",15,9],["#c58fe8",7,6],["#f09a52",10,6],["#e9695f",13,6],["#78c98f",15,6]].forEach(([col,a,b])=>{rect(col,a,b,3,3);rect("#ffffffaa",a,b,1,1);});
    rect(body,5,13,14,8);rect(lightBody,5,13,14,1);rect(lightBody,5,13,1,8);
    rect("#f0e0bb",8,15,3,3);rect("#8a7a60",9,15,1,3);
    rect("#1a1418",13,16,4,4);rect("#f3cf64",14,18,2,2);
    c.globalAlpha *= .45+.55*pulse;
    rect("#ffe9a6",11,0,2,1);rect("#ffe9a6",3,5,1,2);rect("#ffe9a6",20,5,1,2);
    c.restore();
  }
  function light(s,c,cell,now) {
    if (director) return;
    const me = s.data.tokens.find(t=>t.mine), pos = me && s.pos[me.id];
    if (!pos) return;
    const pt=s.at(pos,now), x=(pt.x+.5)*cell, y=(pt.y+.6)*cell;
    const lit=sheets[seat]?.lit, time=reduced.matches?0:now;
    // En pelea hay algo más de claridad: hace falta ver bien las casillas.
    luz.draw(s,c,cell,time,pt,pos.dir,{lit,globe:arena.glow(),total:s.vistaTotal(),ambient:s.vistaTotal()?.1:s.data.cols===300&&s.data.rows===300?.44:.56});
    c.save();
    // El degradado de la sombra es igual para todas: se crea una vez por cuadro y cada ficha lo pinta ya trasladado.
    const shadow=c.createRadialGradient(0,0,0,0,0,cell*.54);
    shadow.addColorStop(0,"#08050dd9"); shadow.addColorStop(1,"#07051300");
    for (const t of s.data.tokens) {
      const p = t===me ? pt : t;
      if (!s.open(t.x,t.y) || s.pos[t.id]?.sink) continue;
      const ox=(p.x+.5)*cell, oy=(p.y+.93)*cell;
      c.save(); c.translate(ox,oy); c.rotate(Math.atan2(oy-y,ox-x)*.12);
      c.scale(1,.25);
      c.fillStyle=shadow; c.fillRect(-cell,-cell,cell*2,cell*2);c.restore();
    }
    c.restore();
  }
  function air(s,c,now) {
    if (director) return;
    c.save();
    // Una sola caída de luz sobre el terreno, las partículas y las fichas.
    // Sigue los pasos interpolados, incluso cuando la cámara se retrasa.
    const me=s.lightingOnly()&&s.data.tokens.find(t=>t.mine)
    const p=me&&s.pos[me.id]&&s.at(s.pos[me.id],now)
    if(p){
      const x=(p.x+.5)*s.cell-s.cam.x,y=(p.y+.55)*s.cell-s.cam.y
      const r=Math.min(s.lightRadius?.r||s.data.sight,s.data.sight)*s.cell
      const fade=c.createRadialGradient(x,y,r*.36,x,y,r*.98)
      fade.addColorStop(0,"#09091100");fade.addColorStop(.45,"#0909113d")
      fade.addColorStop(.84,"#090911e6");fade.addColorStop(1,"#090911")
      c.fillStyle=fade;c.fillRect(0,0,s.w,s.h)
    } else if(!s.vistaTotal()) {
      const v=c.createRadialGradient(s.w/2,s.h/2,Math.min(s.w,s.h)*.26,s.w/2,s.h/2,Math.hypot(s.w,s.h)*.55);
      v.addColorStop(0,"#08071500");v.addColorStop(1,"#120f24b3");
      c.fillStyle=v;c.fillRect(0,0,s.w,s.h);
    }
    if (!reduced.matches && !s.fx) { // con Phaser, el polvo son partículas
      c.fillStyle="#fff0be";
      for(let i=0;i<60;i++){
        const x=(i*.618*s.w+Math.sin(now/4300+i)*21)%s.w;
        const y=(s.h+(i*113.73-now*.007)%s.h)%s.h;
        c.globalAlpha=.14+.1*Math.sin(now/950+i);
        c.fillRect(x,y,i%4?1:2,i%4?1:2);
      }
    }
    c.restore();
  }
  return { beside:touchBeside, askDM, ready, enter, update, reset, navigate, open, close, touch, blocked, scale, clamp, light, air, connection,
    offset, container, machine, pans, bossView, zoomAt, lookAt, lift, closeUp, get mode(){return mode;}, get panel(){return panel;},
    get active(){return active;}, get scene(){return scene;} };
})();
