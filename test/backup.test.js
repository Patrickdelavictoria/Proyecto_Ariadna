// Copias de seguridad automáticas: base en caliente, archivos subidos y límite de copias.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import Database from "better-sqlite3";
import { backupNow } from "../src/backup.js";

test("copia la base, los archivos nuevos y conserva solo las más recientes", async () => {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "ariadna-backup-"));
  const db = new Database(path.join(dataDir, "mesa.db"));
  db.pragma("journal_mode = WAL");
  db.exec("CREATE TABLE t (v TEXT); INSERT INTO t VALUES ('hola')");
  fs.mkdirSync(path.join(dataDir, "sonidos"));
  fs.writeFileSync(path.join(dataDir, "sonidos", "snd-a.mp3"), "audio");
  const dir = path.join(dataDir, "copias");
  fs.mkdirSync(dir);
  for (const old of ["mesa-2020-01-01-00-00.db", "mesa-2020-01-02-00-00.db", "mesa-2020-01-03-00-00.db"]) fs.writeFileSync(path.join(dir, old), "");
  const r = await backupNow({ sqlite: db, dataDir, dir, keep: 2 });
  assert.equal(r.copied, 1);
  assert.equal(r.removed, 2);
  const copy = new Database(r.file, { readonly: true });
  assert.equal(copy.prepare("SELECT v FROM t").get().v, "hola");
  copy.close();
  assert.equal(fs.readFileSync(path.join(dir, "archivos", "sonidos", "snd-a.mp3"), "utf8"), "audio");
  assert.deepEqual(fs.readdirSync(dir).filter((n) => n.endsWith(".db")).sort(), ["mesa-2020-01-03-00-00.db", path.basename(r.file)]);
  // La segunda vez no vuelve a copiar los archivos que ya están.
  assert.equal((await backupNow({ sqlite: db, dataDir, dir, keep: 2 })).copied, 0);
  db.close();
});
