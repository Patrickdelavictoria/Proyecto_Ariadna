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

-- Códigos de un solo uso para vincular Godot con la cuenta de la web (src/enlace.js). Solo se guarda su huella.
CREATE TABLE IF NOT EXISTS godot_links (
 digest TEXT PRIMARY KEY,
 discord_id TEXT NOT NULL,
 email TEXT NOT NULL UNIQUE,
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

-- Niveles del mundo. Los seis primeros se crean una sola vez (marcador en meta).
CREATE TABLE IF NOT EXISTS places (
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 code TEXT NOT NULL,
 name TEXT NOT NULL,
 description TEXT NOT NULL DEFAULT '',
 image TEXT,
 updated INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS meta (
 key TEXT PRIMARY KEY,
 value TEXT
);

INSERT OR IGNORE INTO places(id,code,name,description,image,updated)
SELECT column1,column2,column3,column4,column5,1 FROM (VALUES
 (1,'0','El Lobby','Un complejo de interiores sin fin que recuerda a oficinas abandonadas: paredes amarillentas, alfombra húmeda, columnas cuadradas y el zumbido constante de los fluorescentes. Su arquitectura no sigue ninguna lógica. La Alianza de Criaturas tiene aquí sus campamentos, donde recibe a los recién llegados. En este nivel nadie muere.','nivel-0.webp'),
 (2,'4','Oficinas Abandonadas','Cubículos vacíos, cajas selladas y papeles por el suelo. Los letreros señalan una zona de entrenamiento, el Campamento A y la cafetería.','nivel-4.webp'),
 (3,'6','La Cafetería Infinita','Un diner de neón que se repite hasta perderse de vista. La rocola sigue sonando, aunque no hay nadie.','nivel-6.webp'),
 (4,'8','Sistema de cuevas','Galerías húmedas iluminadas por hongos violetas. Un río oscuro corre entre las rocas y algo observa desde el fondo.','nivel-8.webp'),
 (5,'12','El Santuario de las Mareas Celestiales','Una catedral de vitrales bajo una aurora. Ballenas de luz nadan por el cielo y el agua cubre el suelo.','nivel-12.webp'),
 (6,'62','El Faro de las Promesas','Una isla bajo la luna llena. Siluetas de luz recorren los senderos hacia el faro.','nivel-62.webp')
) WHERE NOT EXISTS(SELECT 1 FROM meta WHERE key='places_seeded');

INSERT OR IGNORE INTO meta(key,value) VALUES('places_seeded','1');

-- Peleas (src/combat.js). El estado completo va en JSON; rev evita que dos clics pisen la misma jugada.
CREATE TABLE IF NOT EXISTS fights (
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 director INTEGER NOT NULL,
 status TEXT NOT NULL,
 mode TEXT NOT NULL,
 place INTEGER,
 name TEXT NOT NULL,
 state TEXT NOT NULL,
 rev INTEGER NOT NULL DEFAULT 1,
 created INTEGER NOT NULL,
 updated INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS fight_director ON fights(director,status);

-- Gachas (src/gachas.js): ruletas por temporada o evento. entries = [{n, item, cant}].
CREATE TABLE IF NOT EXISTS gachas (
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 name TEXT NOT NULL,
 season TEXT NOT NULL DEFAULT '',
 description TEXT NOT NULL DEFAULT '',
 banner TEXT,
 die INTEGER NOT NULL DEFAULT 100,
 entries TEXT NOT NULL,
 active INTEGER NOT NULL DEFAULT 0,
 starts INTEGER,
 ends INTEGER,
 updated INTEGER NOT NULL
);

-- Historial de tiradas de gacha (para el jugador y las estadísticas del DM).
CREATE TABLE IF NOT EXISTS gacha_pulls (
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 player INTEGER NOT NULL,
 gacha INTEGER NOT NULL,
 gacha_name TEXT NOT NULL,
 roll INTEGER NOT NULL,
 item TEXT NOT NULL,
 nombre TEXT NOT NULL,
 rareza TEXT NOT NULL DEFAULT '',
 cant INTEGER NOT NULL,
 reroll INTEGER NOT NULL DEFAULT 0,
 created INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS gacha_pulls_player ON gacha_pulls(player,id);

-- Tiradas de dados de la bandeja (públicas para el grupo o privadas del DM).
CREATE TABLE IF NOT EXISTS dice (
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 seat INTEGER NOT NULL,
 director INTEGER NOT NULL,
 label TEXT NOT NULL,
 expr TEXT NOT NULL,
 total INTEGER NOT NULL,
 detail TEXT NOT NULL,
 private INTEGER NOT NULL DEFAULT 0,
 created INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS dice_director ON dice(director,id);

-- Tiradas que un DM pide a un jugador. El jugador solo tira con la bandeja si tiene una pendiente.
-- roll: id de la tirada en «dice» cuando ya se hizo (NULL mientras espera).
CREATE TABLE IF NOT EXISTS dice_requests (
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 player INTEGER NOT NULL,
 director INTEGER NOT NULL,
 count INTEGER NOT NULL,
 sides INTEGER NOT NULL,
 mod INTEGER NOT NULL DEFAULT 0,
 label TEXT NOT NULL,
 created INTEGER NOT NULL,
 roll INTEGER
);
CREATE INDEX IF NOT EXISTS dice_requests_player ON dice_requests(player,roll);

-- Mapas de exploración (src/maps.js): una cuadrícula por nivel del mundo.
-- fog: una cifra por casilla (1 = explorada). tokens: fichas en JSON.
CREATE TABLE IF NOT EXISTS maps (
 place INTEGER PRIMARY KEY,
 cols INTEGER NOT NULL,
 rows INTEGER NOT NULL,
 fog TEXT NOT NULL,
 tiles TEXT NOT NULL DEFAULT '',
 props TEXT NOT NULL DEFAULT '',
 labels TEXT NOT NULL DEFAULT '',
 tokens TEXT NOT NULL,
 doors TEXT NOT NULL DEFAULT '',
 spawn TEXT NOT NULL DEFAULT '',
 locked INTEGER NOT NULL DEFAULT 0,
 vision INTEGER NOT NULL DEFAULT 1,
 rev INTEGER NOT NULL DEFAULT 1,
 updated INTEGER NOT NULL
);

-- Módulos de nivel que guardan los DM (src/maps.js): piezas reutilizables de suelo, paredes y objetos.
-- tiles/props: w×h letras de src/tiles.js («.» = nada).
CREATE TABLE IF NOT EXISTS map_modules (
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 name TEXT NOT NULL,
 w INTEGER NOT NULL,
 h INTEGER NOT NULL,
 tiles TEXT NOT NULL,
 props TEXT NOT NULL,
 by INTEGER,
 updated INTEGER NOT NULL
);

-- NPCs (src/npcs.js). npc_links: qué jugador conoce a qué NPC y su relación.
CREATE TABLE IF NOT EXISTS npcs (
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 name TEXT NOT NULL,
 title TEXT NOT NULL DEFAULT '',
 raza TEXT NOT NULL DEFAULT '',
 img TEXT,
 description TEXT NOT NULL DEFAULT '',
 secret TEXT NOT NULL DEFAULT '',
 dialog TEXT NOT NULL DEFAULT '',
 faces TEXT NOT NULL DEFAULT '',
 ficha TEXT NOT NULL DEFAULT '',
 place INTEGER,
 updated INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS npc_links (
 npc INTEGER NOT NULL,
 player INTEGER NOT NULL,
 relation TEXT NOT NULL,
 note TEXT NOT NULL DEFAULT '',
 updated INTEGER NOT NULL,
 PRIMARY KEY(npc, player)
);
-- Personajes que acompañan a un jugador (src/companeros.js): modo dm, carisma o contrato; hasta NULL = sin plazo.
CREATE TABLE IF NOT EXISTS npc_companions (
 npc INTEGER PRIMARY KEY,
 player INTEGER NOT NULL,
 modo TEXT NOT NULL,
 hasta INTEGER,
 creado INTEGER NOT NULL
);
-- Un intento de convencer por personaje, jugador y día.
CREATE TABLE IF NOT EXISTS npc_tries (
 npc INTEGER NOT NULL,
 player INTEGER NOT NULL,
 dia TEXT NOT NULL,
 PRIMARY KEY(npc, player, dia)
);
-- Un jugador pide atacar a otro o a un personaje; su DM acepta o rechaza.
CREATE TABLE IF NOT EXISTS attack_requests (
 id TEXT NOT NULL,
 player INTEGER PRIMARY KEY,
 target INTEGER,
 npc INTEGER,
 place INTEGER NOT NULL,
 created INTEGER NOT NULL
);

-- Contenido editado por los DM (src/content.js): objetos, criaturas, recetas, ruletas y reglas.
-- Es una capa sobre lore/*.json: data=NULL oculta el original; borrar la fila lo restaura.
CREATE TABLE IF NOT EXISTS content (
 type TEXT NOT NULL,
 key TEXT NOT NULL,
 data TEXT,
 updated INTEGER NOT NULL,
 by INTEGER,
 PRIMARY KEY(type, key)
);

-- Mundo vivo (src/mundo/). Cada vez que ocurre un acontecimiento de lore/eventos.json. «datos» guarda dónde está cada
-- efecto: el mapa no se modifica. jugador: dueño de uno personal. termina NULL = en pausa porque su dueño se fue.
CREATE TABLE IF NOT EXISTS mundo_eventos (
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 evento TEXT NOT NULL,
 place INTEGER NOT NULL,
 sector TEXT NOT NULL,
 alcance TEXT NOT NULL,
 jugador INTEGER,
 causa TEXT NOT NULL,
 estado TEXT NOT NULL,
 datos TEXT NOT NULL,
 empezo INTEGER NOT NULL,
 termina INTEGER,
 acabo INTEGER,
 resultado TEXT NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS mundo_activos ON mundo_eventos(estado,place);
CREATE INDEX IF NOT EXISTS mundo_acabados ON mundo_eventos(place,acabo);
CREATE INDEX IF NOT EXISTS mundo_lugar ON mundo_eventos(place,empezo);
-- Quién vivió cada uno, qué decidió y qué cobró. La clave impide decidir o cobrar dos veces.
CREATE TABLE IF NOT EXISTS mundo_vividos (
 suceso INTEGER NOT NULL,
 jugador INTEGER NOT NULL,
 evento TEXT NOT NULL,
 visto INTEGER NOT NULL,
 decision TEXT,
 premio TEXT,
 PRIMARY KEY(suceso,jugador)
);
CREATE INDEX IF NOT EXISTS mundo_vividos_jugador ON mundo_vividos(jugador,evento);
-- Lo vivido hace más de un mes se resume aquí (src/mundo/mundo.js, podar): cuántas veces y cuándo fue la última.
CREATE TABLE IF NOT EXISTS mundo_vividos_cuenta (
 jugador INTEGER NOT NULL,
 evento TEXT NOT NULL,
 veces INTEGER NOT NULL,
 ultimo INTEGER NOT NULL,
 PRIMARY KEY(jugador,evento)
);
-- Bandadas de Virutas (src/ecologia.js): qué hacen, dónde viven y cuánto confían en cada jugador (-100 a 100).
CREATE TABLE IF NOT EXISTS mundo_bandadas (
 place INTEGER NOT NULL,
 bandada TEXT NOT NULL,
 datos TEXT NOT NULL,
 PRIMARY KEY(place,bandada)
);
CREATE TABLE IF NOT EXISTS mundo_confianza (
 place INTEGER NOT NULL,
 bandada TEXT NOT NULL,
 jugador INTEGER NOT NULL,
 confianza INTEGER NOT NULL,
 ganado INTEGER NOT NULL,
 dia TEXT NOT NULL,
 motivo TEXT NOT NULL,
 visto INTEGER NOT NULL,
 PRIMARY KEY(place,bandada,jugador)
);
-- Tablón de expediciones (src/expediciones/). estado: ofrecida, en_curso, cumplida, pagada, fallida, caducada o retirada.
-- «datos» lleva el texto, la paga y los objetivos con su avance: cambiar la plantilla no altera un encargo ya escrito.
CREATE TABLE IF NOT EXISTS expediciones (
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 place INTEGER NOT NULL,
 plantilla TEXT NOT NULL,
 origen TEXT NOT NULL,
 creador INTEGER,
 estado TEXT NOT NULL,
 datos TEXT NOT NULL,
 creada INTEGER NOT NULL,
 caduca INTEGER,
 aceptada INTEGER,
 acabo INTEGER,
 resultado TEXT NOT NULL DEFAULT '',
 rev INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS expediciones_estado ON expediciones(estado,place);
CREATE INDEX IF NOT EXISTS expediciones_acabo ON expediciones(place,acabo);
-- Quién va en cada una. La clave impide aceptar o cobrar dos veces. salio: cuándo la dejó.
CREATE TABLE IF NOT EXISTS expedicion_gente (
 expedicion INTEGER NOT NULL,
 jugador INTEGER NOT NULL,
 entro INTEGER NOT NULL,
 salio INTEGER,
 premio TEXT,
 cobro INTEGER,
 PRIMARY KEY(expedicion,jugador)
);
CREATE INDEX IF NOT EXISTS expedicion_gente_jugador ON expedicion_gente(jugador);
-- Ritmo que lleva el director con cada jugador (calma, tensión, peligro, recuperación) y marcas de lo que decidió.
CREATE TABLE IF NOT EXISTS mundo_ritmo (
 jugador INTEGER PRIMARY KEY,
 datos TEXT NOT NULL,
 visto INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS mundo_marcas (
 jugador INTEGER NOT NULL,
 marca TEXT NOT NULL,
 valor TEXT NOT NULL,
 creado INTEGER NOT NULL,
 PRIMARY KEY(jugador,marca)
);
