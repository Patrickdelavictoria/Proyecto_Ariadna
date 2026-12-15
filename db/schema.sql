-- Esquema de la base de datos de Ariadna · Mesa de rol.
-- Se aplica automáticamente al arrancar el servidor (todas las sentencias son idempotentes).

CREATE TABLE IF NOT EXISTS audit (
 event INTEGER PRIMARY KEY AUTOINCREMENT,
 player INTEGER NOT NULL,
 actor INTEGER NOT NULL,
 kind TEXT NOT NULL,
 detail TEXT NOT NULL,
 turn INTEGER,
 created INTEGER DEFAULT (unixepoch()*1000)
);

CREATE TABLE IF NOT EXISTS character_events (
 player INTEGER NOT NULL,
 rev INTEGER NOT NULL,
 sheet TEXT NOT NULL,
 message TEXT NOT NULL,
 actor INTEGER NOT NULL,
 created INTEGER NOT NULL,
 PRIMARY KEY(player,rev)
);

CREATE TABLE IF NOT EXISTS directors (
 player INTEGER PRIMARY KEY,
 director INTEGER NOT NULL,
 home INTEGER,
 rev INTEGER NOT NULL DEFAULT 0,
 actor INTEGER NOT NULL DEFAULT 0,
 reason TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS discord_profiles (
 discord_id TEXT PRIMARY KEY,
 username TEXT NOT NULL,
 registered INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS drafts (
 seq INTEGER PRIMARY KEY,
 day TEXT NOT NULL,
 status TEXT NOT NULL,
 intent TEXT,
 narrative TEXT,
 started INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS invitations (
 player INTEGER PRIMARY KEY CHECK(player BETWEEN 1 AND 18),
 digest TEXT UNIQUE NOT NULL,
 expires INTEGER NOT NULL,
 claim TEXT UNIQUE
);

CREATE TABLE IF NOT EXISTS members (
 email TEXT PRIMARY KEY,
 discord_id TEXT NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS seats (
 seat INTEGER PRIMARY KEY,
 email TEXT NOT NULL UNIQUE,
 seen INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS sessions (
 digest TEXT PRIMARY KEY,
 discord_id TEXT NOT NULL,
 email TEXT NOT NULL,
 expires INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS turns (
 seq INTEGER PRIMARY KEY AUTOINCREMENT,
 id INTEGER NOT NULL,
 action TEXT NOT NULL,
 skill TEXT NOT NULL,
 roll INTEGER,
 final TEXT,
 damage INTEGER DEFAULT 0,
 dm INTEGER
);

CREATE INDEX IF NOT EXISTS audit_kind ON audit(kind,event);
CREATE INDEX IF NOT EXISTS audit_player ON audit(player,event);
CREATE INDEX IF NOT EXISTS draft_day ON drafts(day);
CREATE INDEX IF NOT EXISTS expiry ON sessions(expires);
CREATE INDEX IF NOT EXISTS history ON turns(id,seq);
CREATE UNIQUE INDEX IF NOT EXISTS pending ON turns(id) WHERE final IS NULL;

CREATE TRIGGER IF NOT EXISTS audit_action AFTER INSERT ON turns BEGIN
 INSERT INTO audit(player,actor,kind,detail,turn) VALUES(NEW.id,NEW.id,'action',NEW.action,NEW.seq);
END;

CREATE TRIGGER IF NOT EXISTS audit_assign AFTER INSERT ON directors BEGIN
 INSERT INTO audit(player,actor,kind,detail) VALUES(NEW.player,NEW.actor,'handoff','DM '||(1+CAST((NEW.player-1)/6 AS INTEGER))||' a DM '||(NEW.director-18)||' · '||NEW.reason);
END;

CREATE TRIGGER IF NOT EXISTS audit_decision AFTER UPDATE OF final ON turns WHEN OLD.final IS NULL AND NEW.final IS NOT NULL BEGIN
 INSERT INTO audit(player,actor,kind,detail,turn) VALUES(NEW.id,18+NEW.dm,'decision',NEW.final||' · Daño '||NEW.damage,NEW.seq);
END;

CREATE TRIGGER IF NOT EXISTS audit_enroll AFTER INSERT ON seats WHEN NEW.seat<=18 BEGIN
 INSERT INTO audit(player,actor,kind,detail) VALUES(NEW.seat,0,'account','Plaza ocupada');
END;

CREATE TRIGGER IF NOT EXISTS audit_reseat AFTER UPDATE OF email ON seats WHEN OLD.email<>NEW.email AND NEW.seat<=18 BEGIN
 INSERT INTO audit(player,actor,kind,detail) VALUES(NEW.seat,0,'account','Cuenta de la plaza cambiada');
END;

CREATE TRIGGER IF NOT EXISTS audit_roll AFTER UPDATE OF roll ON turns WHEN OLD.roll IS NULL AND NEW.roll IS NOT NULL BEGIN
 INSERT INTO audit(player,actor,kind,detail,turn) VALUES(NEW.id,NEW.id,'roll',NEW.skill||' · D20 '||NEW.roll||' / 10',NEW.seq);
END;

CREATE TRIGGER IF NOT EXISTS audit_sheet AFTER INSERT ON character_events BEGIN
 INSERT INTO audit(player,actor,kind,detail,created) VALUES(NEW.player,NEW.actor,'sheet',NEW.message,NEW.created);
END;

CREATE TRIGGER IF NOT EXISTS audit_transfer AFTER UPDATE ON directors BEGIN
 INSERT INTO audit(player,actor,kind,detail) VALUES(NEW.player,NEW.actor,'handoff','DM '||(OLD.director-18)||' a DM '||(NEW.director-18)||' · '||NEW.reason);
END;

CREATE TRIGGER IF NOT EXISTS audit_unseat AFTER DELETE ON seats WHEN OLD.seat<=18 BEGIN
 INSERT INTO audit(player,actor,kind,detail) VALUES(OLD.seat,0,'account','Plaza liberada');
END;

CREATE TRIGGER IF NOT EXISTS close_invite AFTER INSERT ON seats BEGIN
 DELETE FROM invitations WHERE player=NEW.seat AND claim IS NULL;
END;
