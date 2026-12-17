// Abre la demostración local con un doble clic («Jugar Ariadna.bat» en Windows).
// Busca un puerto libre, arranca el modo demostración y abre el navegador en /dev.
// Si Ariadna ya está abierta en esta computadora, solo abre el navegador.
import net from "node:net";
import { spawn } from "node:child_process";

const [mayor, menor] = process.versions.node.split(".").map(Number);
if (mayor < 20 || (mayor === 20 && menor < 12)) {
  console.error(`Ariadna necesita Node 20.12 o más nuevo y esta computadora tiene ${process.versions.node}.`);
  process.exit(1);
}

const salud = async (puerto) => {
  try {
    const r = await fetch(`http://127.0.0.1:${puerto}/healthz`, { signal: AbortSignal.timeout(1500) });
    return r.ok && (await r.text()) === "ok";
  } catch {
    return false;
  }
};

const libre = (puerto) =>
  new Promise((resolve) => {
    const s = net.createServer();
    s.once("error", () => resolve(false));
    s.listen(puerto, "127.0.0.1", () => s.close(() => resolve(true)));
  });

export function abrirNavegador(url) {
  if (process.env.ARIADNA_NO_ABRIR === "1") return;
  const [cmd, args] =
    process.platform === "win32" ? ["cmd", ["/c", "start", "", url]]
    : process.platform === "darwin" ? ["open", [url]]
    : ["xdg-open", [url]];
  try {
    spawn(cmd, args, { stdio: "ignore", detached: true, windowsHide: true }).on("error", () => {}).unref();
  } catch {}
}

const inicio = Number(process.env.PORT || 3000);
let puerto = null;
for (let p = inicio; p < inicio + 20; p++) {
  if (await libre(p)) { puerto = p; break; }
  // Ese puerto ya lo usa una Ariadna abierta antes: no se abre otra, solo el navegador.
  if (await salud(p)) {
    const url = `http://localhost:${p}/dev`;
    console.log(`Ariadna ya estaba abierta. Abriendo ${url}`);
    abrirNavegador(url);
    process.exit(0);
  }
}
if (!puerto) {
  console.error(`No encontré un puerto libre entre ${inicio} y ${inicio + 19}. Cierra otros programas y vuelve a intentarlo.`);
  process.exit(1);
}

process.env.PORT = String(puerto);
process.env.ARIADNA_ENABLE_AI ??= "0";
await import("./dev.js");

const url = `http://localhost:${puerto}/dev`;
for (let i = 0; i < 120 && !(await salud(puerto)); i++) await new Promise((r) => setTimeout(r, 250));
console.log("");
console.log("==============================================================");
console.log(`  Ariadna está abierta en ${url}`);
console.log("  Deja esta ventana abierta mientras juegas.");
console.log("  Para cerrar el juego, cierra esta ventana.");
console.log("==============================================================");
abrirNavegador(url);
