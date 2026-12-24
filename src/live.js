import { WebSocket, WebSocketServer } from "ws";

// El socket es de lectura. La única orden admisible es observar un mapa.
// El servidor vuelve a comprobar la sesión y el nivel antes de cada entrega.
export function attachLive(server, app, origin) {
  const hub = new WebSocketServer({ noServer: true, maxPayload: 1024, perMessageDeflate: false });
  let closed = false;
  const reject = (socket) => socket.end("HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n");
  async function upgrade(req, socket, head) {
    const abort = () => socket.destroy();
    socket.on("error", abort);
    try {
      if (closed || req.url !== "/live" || req.headers.origin !== origin || req.method !== "GET") return reject(socket);
      const auth = new Request(new URL("/live", origin), { headers: { cookie: req.headers.cookie || "" } });
      const seat = await app.liveSeat(auth);
      if (!seat || closed) return reject(socket);
      socket.removeListener("error", abort);
      hub.handleUpgrade(req, socket, head, ws => connect(ws, auth, seat));
    } catch { socket.destroy(); }
  }
  server.on("upgrade", upgrade);

  function connect(ws, auth, seat) {
    ws.alive = true;
    ws.auth = auth;
    ws.seat = seat;
    ws.on("error", () => ws.terminate());
    ws.on("pong", () => { ws.alive = true; });
    ws.on("close", () => clearTimeout(ws.timer));
    ws.on("message", (raw, binary) => {
      try {
        const msg = JSON.parse(raw.toString());
        if (binary || msg.type !== "watch" || !Number.isSafeInteger(msg.place) || msg.place < 0) throw Error();
        const shape = typeof msg.shape === "string" && msg.shape.length <= 128 ? msg.shape : "";
        const rev = Number.isSafeInteger(msg.rev) ? msg.rev : -1;
        const was = ws.watch;
        ws.watch = msg.place ? { seat, place: msg.place, shape, rev } : null;
        // Si solo confirma el plano que acaba de recibir, no hay nada nuevo que mandarle.
        if (ws.watch && !(was?.place === msg.place && was.sent && rev >= was.rev)) schedule(ws);
        else if (ws.watch) ws.watch.sent = true;
      } catch { ws.close(1008, "Solicitud inválida"); }
    });
    send(ws, { type: "ready" });
  }

  function send(ws, message) {
    if (ws.readyState !== WebSocket.OPEN) return;
    if (ws.bufferedAmount > 512 * 1024) return ws.terminate();
    ws.send(JSON.stringify(message));
  }
  // Agrupa pasos simultáneos del mismo nivel. Si el cliente va lento, envía la última revisión.
  function schedule(ws) {
    if (ws.timer) return;
    ws.timer = setTimeout(async () => {
      ws.timer = null;
      const watch = ws.watch;
      if (!watch || ws.readyState !== WebSocket.OPEN) return;
      try {
        const map = await app.liveMap(ws.auth, watch);
        if (watch !== ws.watch) { if (ws.watch) schedule(ws); return; } // cambió lo que mira: se le manda lo último con eso
        if (!map) {
          ws.watch = null;
          send(ws, { type: "refresh" });
        } else if (map.rev > watch.rev) {
          watch.rev = map.rev;
          watch.sent = true;
          send(ws, { type: "map", seat: ws.seat, map });
        }
      } catch { ws.close(1011); }
    }, 55);
  }
  let refresh;
  function notify({ place }) {
    if (closed) return;
    if (place) {
      for (const ws of hub.clients) if (ws.watch?.place === place) schedule(ws);
    } else if (!refresh) {
      refresh = setTimeout(() => {
        refresh = null;
        for (const ws of hub.clients) send(ws, { type: "refresh" });
      }, 55);
    }
  }
  const heartbeat = setInterval(async () => {
    for (const ws of hub.clients) {
      try {
        if (!ws.alive || await app.liveSeat(ws.auth) !== ws.seat) { ws.terminate(); continue; }
        ws.alive = false;
        ws.ping();
      } catch { ws.terminate(); }
    }
  }, 20000);
  heartbeat.unref();
  // Plazas con una conexión abierta. Godot no manda el pulso de presencia de la web, pero sí mantiene su socket.
  const seats = () => [...new Set([...hub.clients].filter((ws) => ws.readyState === WebSocket.OPEN && ws.seat).map((ws) => ws.seat))];
  return { notify, seats, close() {
    closed = true;
    clearInterval(heartbeat);
    clearTimeout(refresh);
    server.off("upgrade", upgrade);
    for (const ws of hub.clients) ws.terminate();
    hub.close();
  } };
}
