// Adaptador mínimo con la misma interfaz que Cloudflare D1, sobre better-sqlite3.
// La lógica de la aplicación (src/app.js) usa prepare().bind().first()/all()/run() y batch(),
// así que basta con replicar esos métodos.
import Database from "better-sqlite3";

const clean = (value) => (value === undefined ? null : typeof value === "boolean" ? +value : value);

class Statement {
  constructor(db, sql, params = []) {
    this.db = db;
    this.sql = sql;
    this.params = params.map(clean);
  }
  bind(...params) {
    return new Statement(this.db, this.sql, params);
  }
  prepared() {
    return this.db.prepare(this.sql);
  }
  async first() {
    return this.prepared().get(...this.params) ?? null;
  }
  async all() {
    return { results: this.prepared().all(...this.params), success: true, meta: { changes: 0 } };
  }
  async run() {
    return this.execute();
  }
  execute() {
    const statement = this.prepared();
    if (statement.reader) return { results: statement.all(...this.params), success: true, meta: { changes: 0 } };
    const info = statement.run(...this.params);
    return { results: [], success: true, meta: { changes: info.changes, last_row_id: Number(info.lastInsertRowid) } };
  }
}

class D1Compatible {
  constructor(db) {
    this.db = db;
  }
  prepare(sql) {
    return new Statement(this.db, sql);
  }
  async batch(statements) {
    return this.db.transaction(() => statements.map((statement) => statement.execute()))();
  }
  close() {
    this.db.close();
  }
}

export function openDatabase(file, schemaSql) {
  const db = new Database(file);
  db.pragma("journal_mode = WAL");
  db.pragma("busy_timeout = 5000");
  db.exec(schemaSql);
  // Columnas agregadas después de crear la tabla (bases de datos que ya existían).
  for (const [table, column, type] of [["npcs", "raza", "TEXT NOT NULL DEFAULT ''"], ["maps", "tiles", "TEXT NOT NULL DEFAULT ''"], ["maps", "props", "TEXT NOT NULL DEFAULT ''"], ["maps", "labels", "TEXT NOT NULL DEFAULT ''"], ["maps", "doors", "TEXT NOT NULL DEFAULT ''"], ["maps", "spawn", "TEXT NOT NULL DEFAULT ''"], ["npcs", "dialog", "TEXT NOT NULL DEFAULT ''"], ["npcs", "faces", "TEXT NOT NULL DEFAULT ''"], ["npcs", "ficha", "TEXT NOT NULL DEFAULT ''"]]) {
    if (db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?").get(table) && !db.prepare("SELECT 1 FROM pragma_table_info(?) WHERE name=?").get(table, column)) {
      db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${type}`);
    }
  }
  return new D1Compatible(db);
}
