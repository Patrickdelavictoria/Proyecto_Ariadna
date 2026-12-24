// Servidor HTTP de Ariadna · Mesa de rol (Node.js + SQLite).
import { portal } from "./src/privada.js";
import { validarCuentas } from "./src/cuentas.js";
import { validarHttps } from "./src/https.js";
import http from "node:http";
import { attachLive } from "./src/live.js";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { openDatabase } from "./src/d1.js";
import { createApp } from "./src/app.js";
import { WANDER_MS } from "./src/maps.js";
import { demoAllowed, setupDemo } from "./src/dev.js";
import { scheduleBackups } from "./src/backup.js";

const root = path.dirname(fileURLToPath(import.meta.url));

// Carga .env si existe (las variables ya definidas en el entorno tienen prioridad).
try {
  process.loadEnvFile(path.join(root, ".env"));
} catch {}

const privada = process.argv.includes("--privada");
const env = privada ? { ...process.env, ADMIN_EMAIL:"patrick@mesa.invalid", DISCORD_CLIENT_ID:"", DISCORD_CLIENT_SECRET:"", DEMO_MODE:"0", PRIVADA:true } : process.env;
const cuentas = privada && validarCuentas(JSON.parse(fs.readFileSync(env.PRIVATE_ACCOUNTS_FILE || path.join(root,"accesos.privados.json"),"utf8")));
const port = Number(env.PORT || 3000);
const host = env.HOST || "127.0.0.1";
const publicUrl = new URL(env.PUBLIC_URL || `http://localhost:${port}`);
// Los dos modos exigen HTTPS salvo en la propia máquina (src/https.js); se comprueba antes de abrir nada.
validarHttps(publicUrl, host, privada ? "privado" : "discord");
// Modo demostración (npm run dev): solo en localhost y nunca en producción.
const demo = !privada && demoAllowed(env, host, publicUrl);
if (demo) env.ADMIN_EMAIL ||= "admin@demo.local";
const dbFile = path.resolve(root, privada ? env.PRIVATE_DATABASE_FILE || "data/privada/mesa.db" : env.DATABASE_FILE || (demo ? "data/demo.db" : "data/mesa.db"));

fs.mkdirSync(path.dirname(dbFile), { recursive: true });
const DB = openDatabase(dbFile, fs.readFileSync(path.join(root, "db/schema.sql"), "utf8"));
if (demo) env.DEMO_MODE = "1";
let live;
const core = createApp({ DB, env, notify: (change) => live?.notify(change), assetsDir: path.join(root, "public"), mediaDir: path.join(root, "media/niveles"), uploadsDir: path.join(path.dirname(dbFile), "niveles") });
const app = privada ? await portal({DB,core,origin:publicUrl.origin,cuentas}) : core;
// Copias automáticas de data/ (no en el modo demostración). BACKUP_HOURS=0 las desactiva.
const backups = demo ? null : scheduleBackups({ sqlite: DB.db, dataDir: path.dirname(dbFile), env });
const dev = demo ? await setupDemo({ DB, app, origin: publicUrl.origin, adminEmail: env.ADMIN_EMAIL, tutorial: env.DEMO_LIMPIA === "1" }) : null;

// Las imágenes de niveles (/api/imagen) admiten hasta 4 MB; el resto de solicitudes, 1 MB.
async function readBody(req, maxBody) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > maxBody) throw Object.assign(new Error("Cuerpo demasiado grande"), { status: 413 });
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

const server = http.createServer(async (req, res) => {
  try {
    if (req.url === "/healthz") {
      res.writeHead(200, { "Content-Type": "text/plain" }).end("ok");
      return;
    }
    // El origen público se toma de PUBLIC_URL (no de la cabecera Host), de modo que
    // las comprobaciones de origen y la redirección de Discord coincidan detrás de un proxy.
    const url = new URL(req.url, publicUrl);
    const headers = new Headers();
    for (const [name, value] of Object.entries(req.headers)) {
      if (Array.isArray(value)) value.forEach((v) => headers.append(name, v));
      else if (value !== undefined) headers.set(name, value);
    }
    const hasBody = !["GET", "HEAD"].includes(req.method);
    const request = new Request(url, { method: req.method, headers, body: hasBody ? await readBody(req, privada && !url.pathname.startsWith("/api") ? 4096 : url.pathname === "/api/imagen" ? 4 * 1024 * 1024 + 1 : url.pathname === "/api/audio" ? 20 * 1024 * 1024 + 1 : 1024 * 1024) : undefined });
    const response = (dev && (await dev.handle(request))) || (await app.fetch(request));
    const cookies = response.headers.getSetCookie();
    for (const [name, value] of response.headers) if (name !== "set-cookie") res.setHeader(name, value);
    if (cookies.length) res.setHeader("set-cookie", cookies);
    res.statusCode = response.status;
    res.end(Buffer.from(await response.arrayBuffer()));
  } catch (error) {
    const status = error.status || 500;
    if (status === 500) console.error(error);
    if (!res.headersSent) res.writeHead(status, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ error: status === 413 ? "Solicitud demasiado grande." : "Error interno del servidor." }));
  }
});

live = attachLive(server, app, publicUrl.origin);
// Las Virutas deambulan por los niveles donde hay jugadores (src/maps.js, wander).
// Si un paso tarda más que el intervalo, el siguiente espera: nunca corren dos a la vez.
let paseando = false;
const roaming = setInterval(() => {
  if (paseando) return;
  paseando = true;
  // Después, el mundo vivo (src/mundo/): acontecimientos sin que nadie los dirija. ARIADNA_MUNDO=0 lo apaga.
  app.wander(undefined, { conectados: live.seats() }).then(() => app.latido({ conectados: live.seats() })).catch((error) => console.error(error)).finally(() => { paseando = false; });
}, WANDER_MS);
roaming.unref();
server.listen(port, host, () => {
  console.log(`Ariadna escuchando en http://${host}:${port} (URL pública: ${publicUrl.origin})`);
  if (demo) console.log(`MODO DEMOSTRACIÓN: abre ${publicUrl.origin}/dev para entrar sin Discord.`);
  if (!privada && !demo && !/^\d{17,20}$/.test(env.DISCORD_CLIENT_ID || "")) console.warn("Aviso: falta DISCORD_CLIENT_ID; el acceso con Discord no estará disponible.");
  if (backups) console.log(`Copias de seguridad automáticas en ${backups.dir} (cada ${env.BACKUP_HOURS || 24} h).`);
  if (!env.ADMIN_EMAIL) console.warn("Aviso: falta ADMIN_EMAIL; nadie podrá entrar como administrador.");
});

function shutdown() {
  clearInterval(roaming);
  live.close();
  server.close(() => {
    app.close?.();
    DB.close();
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 5000).unref();
}
process.on("SIGTERM", shutdown);
process.on("SIGINT", shutdown);
