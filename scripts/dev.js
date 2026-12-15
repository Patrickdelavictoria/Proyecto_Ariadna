// Arranca el servidor en modo demostración local: `npm run dev`.
// `npm run dev:reset` borra antes la base de datos de ejemplo.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const port = process.env.PORT || "3000";

Object.assign(process.env, {
  DEV_LOGIN: "1",
  NODE_ENV: "development",
  HOST: "127.0.0.1",
  PORT: port,
  PUBLIC_URL: `http://localhost:${port}`
});

if (process.argv.includes("--reset")) {
  const base = path.resolve(root, process.env.DATABASE_FILE || "data/demo.db");
  for (const suffix of ["", "-wal", "-shm"]) fs.rmSync(base + suffix, { force: true });
  console.log("Datos de demostración borrados.");
}

await import("../server.js");
