// La mesa sigue recibiendo acciones HTTP aunque el proxy o la red no permitan WebSocket.
const live = (() => {
  let socket, watchKey, retry = 900, timer, pulseTimer, refreshing = false, pending = false;
  let online = false, paused = false, moving = false, route = [], inFlight = 0;
  function refresh() {
    if (document.hidden || !seat) return;
    if (busy || refreshing) { pending = true; return; }
    refreshing = true;
    sync().finally(() => { refreshing = false; flush(); });
  }
  function flush() {
    if (!busy && !refreshing && pending) { pending = false; queueMicrotask(refresh); }
  }
  function subscribe() {
    if (!online || socket?.readyState !== WebSocket.OPEN) return;
    const place = document.hidden ? 0 : worldMap?.place || 0;
    const shape = place ? worldMap.shape : "";
    const key = [seat, place, shape].join("/");
    if (watchKey === key) return;
    watchKey = key;
    socket.send(JSON.stringify({ type: "watch", place, shape, rev: worldMap?.rev }));
  }
  function mergeMap(next, previous) {
    if (next && previous?.place === next.place && next.rev < previous.rev) return previous;
    const from = next?.shapeSame ? next.shape : next?.patch?.from;
    if (from !== undefined && from !== previous?.shape) {
      // Una respuesta HTTP puede cruzarse con el plano nuevo del socket.
      pending = true;
      flush();
      if (previous?.place === next.place) { previous.shape = ""; return previous; }
    }
    return keepShape(next, previous);
  }
  function applyMap(map, ownerSeat) {
    if (!map || ownerSeat !== seat || map.place !== worldMap?.place || map.rev < worldMap.rev) return;
    worldMap = mergeMap(map, worldMap);
    if (page === "map") openMap();
    world.update();
    subscribe();
  }
  function showStatus(value) {
    world.connection(value);
    if (pulseTimer && online === value) return;
    online = value;
    clearInterval(pulseTimer);
    pulseTimer = setInterval(() => {
      if (!document.hidden) seat ? refresh() : sync();
    }, value ? 16000 : 2000);
  }
  function connect() {
    if (document.querySelector?.("script[data-modo=lab]")) return;
    if (paused || !seat || socket || !window.WebSocket) return;
    clearTimeout(timer); timer = null;
    watchKey = null;
    const url = new URL("/live", location.href);
    url.protocol = location.protocol === "https:" ? "wss:" : "ws:";
    try { socket = new WebSocket(url); }
    catch { return reconnect(); }
    const current = socket;
    current.onmessage = e => {
      if (socket !== current) return;
      const msg = JSON.parse(e.data);
      if (msg.type === "ready") {
        retry = 900;
        showStatus(true);
        subscribe();
        refresh();
      } else if (msg.type === "refresh") refresh();
      else if (msg.type === "map") applyMap(msg.map, msg.seat);
    };
    current.onclose = () => {
      if (socket !== current) return;
      socket = null;
      showStatus(false);
      reconnect();
    };
  }
  function reconnect() {
    clearTimeout(timer);
    if (!paused && seat) timer = setTimeout(connect, retry);
    retry = Math.min(15000, retry * 2);
  }
  function disconnect() {
    clearTimeout(timer); timer = null;
    const old = socket;
    socket = null;
    old?.close();
    route = route.slice(0, inFlight);
    showStatus(false);
  }
  // Pasos ya andados en pantalla que el servidor aún no confirma. Va una petición a la vez, con todos los que
  // esperan. Nunca se repite una escritura tras un corte de red: se vuelve a consultar la posición real.
  const MAX_AHEAD = 4;
  function ahead(token) {
    const last = route.at(-1);
    return last && last.token === token && last.place === worldMap?.place && last.seat === seat ? last : null;
  }
  async function move({ walk, token, x, y }) {
    if (!worldMap || (walk ? route.length >= MAX_AHEAD : route.length)) return;
    route.push({ token, x, y, walk, place: worldMap.place, seat });
    if (!moving) await sendRoute();
  }
  async function sendRoute() {
    moving = true;
    const player = seat, place = worldMap.place;
    try {
      while (route.length) {
        const { token, x, y, ...last } = route.at(-1);
        if (last.seat !== seat || last.place !== worldMap?.place || route[0].token !== token) { route = []; break; }
        inFlight = route.length;
        const res = await fetch("/api", {
          method: "POST", headers: { "Content-Type": "application/json", "X-Mesa": "1" },
          body: JSON.stringify({ kind: "map", op: "move", token, x, y, walk:last.walk, path: inFlight > 1 ? route.map(s => [s.x, s.y]) : undefined,
            activeSeat: last.seat, place: last.place, mapOnly: true, mapShape: worldMap.shape }),
          signal: AbortSignal.timeout(5000)
        });
        const data = await res.json();
        if (!res.ok || !data.map) throw Error(data.error || "Se actualizó el nivel.");
        route = route.slice(inFlight);
        // Cayó por un agujero, alguien se cruzó…: lo que faltaba ya no vale y manda la posición real.
        const me = data.map.tokens?.find(t => t.id === token), lost = me && (me.x !== x || me.y !== y);
        if (lost) route = [];
        applyMap(data.map, last.seat);
        if (lost) refresh();
      }
    } catch (error) {
      route = [];
      if (player === seat && place === worldMap?.place) {
        $("notice").textContent = error.name === "Error" ? error.message : "Conexión interrumpida. Recuperando posición…";
        refresh();
      }
    } finally { moving = false; inFlight = 0; }
  }
  function start() {
    showStatus(false);
    sync();
    document.addEventListener("visibilitychange", () => {
      subscribe();
      if (!document.hidden) { connect(); seat ? refresh() : sync(); }
    });
    window.addEventListener("pagehide", () => { paused = true; disconnect(); });
    window.addEventListener("pageshow", e => { if (e.persisted) { paused = false; connect(); refresh(); } });
  }
  return { start, move, ahead, get full() { return route.length >= MAX_AHEAD; }, disconnect, mergeMap, flush, refresh, get online() { return online; },
    updated() { if (!socket && !timer) connect(); subscribe(); } };
})();
