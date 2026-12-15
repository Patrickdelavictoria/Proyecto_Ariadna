// Copias de seguridad automáticas de la base de datos (SQLite).
// Usa la copia en caliente de SQLite, así que el servidor sigue funcionando mientras copia.
// Por defecto: una copia al arrancar (tras 1 minuto) y luego cada 24 horas; se guardan las 14 más recientes.
// Los archivos subidos (imágenes de niveles, vistas, sonidos) no cambian una vez subidos, así que se copian
// solo los que falten en la carpeta de copias.
import fs from "node:fs";
import path from "node:path";

const stamp = (d = new Date()) => d.toISOString().slice(0, 16).replace(/[:T]/g, "-");

export async function backupNow({ sqlite, dataDir, dir, keep = 14, folders = ["niveles", "sonidos"] }) {
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, `mesa-${stamp()}.db`);
  await sqlite.backup(file);
  // Archivos subidos: se copian los que falten (nunca se modifican después de subirse).
  let copied = 0;
  for (const folder of folders) {
    const from = path.join(dataDir, folder);
    if (!fs.existsSync(from)) continue;
    const to = path.join(dir, "archivos", folder);
    fs.mkdirSync(to, { recursive: true });
    for (const name of fs.readdirSync(from)) {
      const src = path.join(from, name);
      if (!fs.statSync(src).isFile() || fs.existsSync(path.join(to, name))) continue;
      fs.copyFileSync(src, path.join(to, name));
      copied++;
    }
  }
  // Se conservan solo las `keep` copias más recientes de la base.
  const old = fs.readdirSync(dir).filter((n) => /^mesa-[\d-]+\.db$/.test(n)).sort().reverse().slice(keep);
  for (const n of old) fs.rmSync(path.join(dir, n), { force: true });
  return { file, copied, removed: old.length };
}

export function scheduleBackups({ sqlite, dataDir, env, log = console }) {
  const hours = Number(env.BACKUP_HOURS ?? 24);
  if (!(hours > 0)) return null;
  const dir = path.resolve(dataDir, env.BACKUP_DIR || "copias");
  const keep = Math.max(1, Number(env.BACKUP_KEEP || 14));
  const run = async () => {
    try {
      const r = await backupNow({ sqlite, dataDir, dir, keep });
      log.log(`Copia de seguridad: ${path.basename(r.file)}${r.copied ? `, ${r.copied} archivos nuevos` : ""}.`);
    } catch (error) {
      log.error("No se pudo hacer la copia de seguridad:", error.message);
    }
  };
  const first = setTimeout(run, 60_000);
  const every = setInterval(run, hours * 3600_000);
  first.unref();
  every.unref();
  return { dir, stop: () => (clearTimeout(first), clearInterval(every)) };
}
