// Arma un ZIP de la demostración para Windows que no necesita instalar nada:
// trae Node portátil (node.exe), las dependencias ya compiladas para Windows de 64 bits
// y «Jugar Ariadna.bat». Se ejecuta en cualquier sistema con Node, git e internet:
//   npm run paquete:windows            → dist/Ariadna-demo-windows.zip
//   npm run paquete:windows -- 22.12.0 → con esa versión de Node
// Solo incluye archivos guardados en git (nunca .env ni data/).
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dist = path.join(root, "dist");
const obra = path.join(dist, "obra");
const carpeta = path.join(obra, "Ariadna");
const salida = path.join(dist, "Ariadna-demo-windows.zip");
// Lo que no hace falta para jugar la demostración.
const fuera = ["test", "arte3d", "deploy", "Dockerfile", "docker-compose.yml", ".github", ".gitattributes", ".gitignore"];

const run = (cmd, args, cwd = root) => execFileSync(cmd, args, { cwd, stdio: "inherit", shell: process.platform === "win32" && cmd === "npm" });
const tiene = (cmd) => { try { execFileSync(cmd, ["-h"], { stdio: "ignore" }); return true; } catch { return false; } };
const bajar = async (url) => {
  const r = await fetch(url);
  if (!r.ok) throw Error(`No se pudo descargar ${url} (${r.status})`);
  return Buffer.from(await r.arrayBuffer());
};

// 1. Versión de Node: la indicada, o la LTS 22 más reciente.
let version = process.argv[2]?.replace(/^v/, "");
if (!version) {
  const lista = await (await fetch("https://nodejs.org/dist/index.json")).json();
  version = lista.find((v) => v.version.startsWith("v22.") && v.lts && v.files.includes("win-x64-zip")).version.slice(1);
}
console.log(`Node para Windows: ${version}`);

// 2. Copia limpia de lo guardado en git.
fs.rmSync(obra, { recursive: true, force: true });
fs.mkdirSync(carpeta, { recursive: true });
const tarFile = path.join(obra, "repo.tar");
run("git", ["archive", "--format=tar", "-o", tarFile, "HEAD"]);
run("tar", ["-xf", tarFile, "-C", carpeta]);
fs.rmSync(tarFile);
for (const f of fuera) fs.rmSync(path.join(carpeta, f), { recursive: true, force: true });

// 3. Dependencias, y better-sqlite3 ya compilado para Windows x64 con esa versión de Node.
run("npm", ["ci", "--omit=dev", "--ignore-scripts", "--no-audit", "--no-fund"], carpeta);
const sqlite = path.join(carpeta, "node_modules", "better-sqlite3");
run(process.execPath, [path.join(carpeta, "node_modules", "prebuild-install", "bin.js"), "--platform=win32", "--arch=x64", "--runtime=node", `--target=${version}`, "--verbose"], sqlite);
const binario = path.join(sqlite, "build", "Release", "better_sqlite3.node");
if (fs.readFileSync(binario).subarray(0, 2).toString() !== "MZ") throw Error("better_sqlite3.node no es un binario de Windows.");
fs.rmSync(path.join(sqlite, "deps"), { recursive: true, force: true });
fs.rmSync(path.join(sqlite, "src"), { recursive: true, force: true });
// De Phaser el servidor solo sirve dist/phaser.esm.min.js con su licencia (src/app.js, phaserModule).
const phaser = path.join(carpeta, "node_modules", "phaser");
for (const f of fs.readdirSync(phaser)) if (!["package.json", "LICENSE.md", "dist"].includes(f)) fs.rmSync(path.join(phaser, f), { recursive: true, force: true });
for (const f of fs.readdirSync(path.join(phaser, "dist"))) if (f !== "phaser.esm.min.js") fs.rmSync(path.join(phaser, "dist", f), { recursive: true, force: true });

// 4. Node portátil, comprobado con la suma SHA-256 oficial.
const nombre = `node-v${version}-win-x64`;
const zipNode = await bajar(`https://nodejs.org/dist/v${version}/${nombre}.zip`);
const sumas = (await bajar(`https://nodejs.org/dist/v${version}/SHASUMS256.txt`)).toString();
const esperada = sumas.split("\n").find((l) => l.endsWith(` ${nombre}.zip`))?.split(" ")[0];
if (crypto.createHash("sha256").update(zipNode).digest("hex") !== esperada) throw Error("La suma SHA-256 de Node no coincide.");
const zipPath = path.join(obra, `${nombre}.zip`);
fs.writeFileSync(zipPath, zipNode);
const nodeDir = path.join(carpeta, "node");
fs.mkdirSync(nodeDir);
for (const f of ["node.exe", "LICENSE"]) {
  const dentro = `${nombre}/${f}`;
  if (tiene("unzip")) fs.writeFileSync(path.join(nodeDir, f), execFileSync("unzip", ["-p", zipPath, dentro], { maxBuffer: 1 << 30 }));
  else { run("tar", ["-xf", zipPath, "-C", obra, dentro]); fs.renameSync(path.join(obra, dentro), path.join(nodeDir, f)); }
}
fs.rmSync(zipPath);

// 5. La guía para los DM, a la vista al abrir la carpeta.
fs.copyFileSync(path.join(root, "docs", "DEMO-WINDOWS.txt"), path.join(carpeta, "LEEME.txt"));
fs.writeFileSync(path.join(carpeta, "VERSION.txt"), `Ariadna ${execFileSync("git", ["rev-parse", "--short", "HEAD"], { cwd: root }).toString().trim()} · Node ${version} para Windows de 64 bits · armado el ${new Date().toISOString().slice(0, 10)}\r\n`);

// 6. El ZIP final, con una sola carpeta «Ariadna» dentro.
fs.rmSync(salida, { force: true });
if (tiene("zip")) run("zip", ["-qr9", salida, "Ariadna"], obra);
else run("tar", ["-a", "-c", "-f", salida, "Ariadna"], obra);
fs.rmSync(obra, { recursive: true, force: true });
console.log(`Listo: ${path.relative(root, salida)} (${(fs.statSync(salida).size / 1048576).toFixed(1)} MB)`);
