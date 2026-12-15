# Ariadna · Mesa de rol

Mesa de rol compartida para hasta 21 personas: 18 jugadores y 3 directores de juego (DM).
Incluye fichas con inventario, catálogo de 50 razas, tiradas de D20, cola de revisión para
que el DM apruebe cada narración, relevo de partidas entre DM y un registro general de auditoría.
El acceso es con Discord, sin contraseñas.

Este repositorio es la versión para **servidor propio** (Node.js + SQLite) del proyecto que
originalmente corría en Cloudflare Workers + D1. La lógica y la interfaz son las mismas.

## Requisitos

- Node.js 20.12 o superior (se recomienda 22).
- Un dominio con **HTTPS**. Es obligatorio: las cookies de sesión usan el prefijo `__Host-`, que los
  navegadores solo aceptan sobre conexiones seguras (en `localhost` funciona sin HTTPS para pruebas).
- Una aplicación de Discord (gratuita) para el inicio de sesión.

## 1. Crear la aplicación de Discord

1. Entra en <https://discord.com/developers/applications> y crea una aplicación nueva (o reutiliza la existente).
2. En **OAuth2 → Redirects** añade exactamente: `https://TU-DOMINIO/auth/discord/callback`
   (usa el mismo valor de `PUBLIC_URL` más `/auth/discord/callback`).
3. El inicio de sesión usa PKCE y **no necesita client secret**; si Discord te lo pide, activa la opción de
   cliente público (*Public Client*) en la pestaña OAuth2.
4. Copia el **Client ID**.

## 2. Configurar

```bash
cp .env.example .env
```

Edita `.env`:

| Variable | Qué es |
| --- | --- |
| `PUBLIC_URL` | Dirección pública exacta, con `https://` y sin barra final. |
| `DISCORD_CLIENT_ID` | Client ID de la aplicación de Discord. |
| `ADMIN_EMAIL` | Correo **verificado en Discord** de quien administra la mesa. |
| `HOST` / `PORT` | Dónde escucha el servidor (por defecto `127.0.0.1:3000`). |
| `DATABASE_FILE` | Archivo SQLite (por defecto `data/mesa.db`; se crea solo). |
| `OPENAI_API_KEY`, `ARIADNA_MODEL`, `ARIADNA_ENABLE_AI`, `ARIADNA_DAILY_LIMIT` | Opcionales: borradores de narración con OpenAI. Sin ellas se usan plantillas locales. |

## 3. Ejecutar

### Con Node directamente

```bash
npm ci --omit=dev
npm start
```

Para dejarlo como servicio hay un ejemplo de systemd en [`deploy/ariadna.service`](deploy/ariadna.service).

### Con Docker

```bash
docker compose up -d --build
```

La base de datos queda en el volumen `mesa-data`.

### HTTPS con un proxy inverso

El servidor escucha en HTTP local; pon delante un proxy con certificado. Con Caddy basta con
[`deploy/Caddyfile`](deploy/Caddyfile) (cambia el dominio): obtiene y renueva el certificado solo.

## 4. Primer uso

1. Abre `https://TU-DOMINIO/login` («Administración y acceso por correo») e inicia sesión con Discord.
   Tu correo verificado debe coincidir con `ADMIN_EMAIL`.
2. En el panel **Administrar cuentas y grupos**, elige un DM (1, 2 o 3) y pulsa **Asignarme esta plaza**.
3. Crea enlaces de invitación para los jugadores (cada uno sirve una vez y caduca en 7 días).
   Los jugadores los abren, aceptan con Discord y quedan vinculados a su plaza.
4. Los jugadores vuelven a entrar desde `https://TU-DOMINIO/jugador`.

## Datos y copias de seguridad

El estado vive en un archivo SQLite (`data/mesa.db`, más `-wal` y `-shm` mientras corre) y las imágenes de niveles que suben los DM, en `data/niveles/`.
Para una copia consistente con el servidor encendido:

```bash
sqlite3 data/mesa.db ".backup 'copia-$(date +%F).db'"
tar czf niveles-$(date +%F).tgz data/niveles
```

El esquema está en [`db/schema.sql`](db/schema.sql) y se aplica solo al arrancar (es idempotente).
Esta versión empieza con la base vacía; no incluye datos de la mesa original.

## Desarrollo local (modo demostración)

```bash
npm install
npm run dev          # arranca en http://localhost:3000/dev con datos de ejemplo
npm run dev:reset    # igual, pero borra antes los datos de ejemplo
```

Abre <http://localhost:3000/dev> y entra como director o como jugador sin pasar por Discord.
La base de ejemplo vive aparte (`data/demo.db`). Este modo solo se activa con `npm run dev`
(`DEV_LOGIN=1`), únicamente en `localhost` y nunca con `NODE_ENV=production`, así que no existe en el
servidor real ni en la imagen de Docker.

## Niveles del mundo

- Los DM tienen la pestaña **Niveles**: ven todos los niveles, los crean o editan (número, nombre, descripción e imagen) y mueven a sus jugadores entre ellos.
- Cada jugador solo ve el nivel donde está: su imagen, nombre y descripción aparecen en la cabecera de su mesa. El servidor no le envía los demás niveles y la imagen de un nivel (`/nivel/<id>`) solo se sirve a los DM y a quien está en él.
- Los traslados quedan en la actividad de la ficha y en el registro general.
- Las seis imágenes iniciales están en `media/niveles/`. Las que suben los DM se guardan junto a la base de datos, en `data/niveles/` (o `/data/niveles` con Docker), así que entran en la copia de seguridad de esa carpeta.
- Al subir una imagen, el navegador la reduce a 1600 px de ancho; el servidor acepta WebP, PNG o JPG de hasta 4 MB.

## Niveles de personaje y experiencia

- La curva es `50 · n · (n − 1)` XP acumulada: nivel 2 = 100, nivel 3 = 300, nivel 4 = 600, nivel 5 = 1000 (máximo nivel 100).
- Al elegir raza el personaje queda en nivel 1, 0 XP y sin bonos raciales.
- Cada nivel ganado aplica automáticamente un paso de bono racial.
- Solo la dirección (DM) otorga XP; un valor negativo corrige un error sin bajar del inicio del nivel actual.
- "Registrar avance" sigue disponible y sincroniza la XP con el nivel indicado.
- Las constantes están en `src/levels.js`.

## Pruebas

```bash
npm install
npm test
```

La prueba de integración recorre el flujo completo (administración, invitaciones, ficha, raza, turno,
tirada, resolución del DM y auditoría) sin conectarse a Discord.

## Estructura

```
server.js          Servidor HTTP (adapta Node a Request/Response)
src/app.js         Lógica de la mesa: autenticación, API, fichas, turnos, auditoría
src/d1.js          Adaptador SQLite con la interfaz de Cloudflare D1
src/catalog.json   Catálogo de razas
db/schema.sql      Esquema de la base de datos
public/            Interfaz web (HTML, CSS y JavaScript sin dependencias)
deploy/            Ejemplos de Caddy y systemd
test/              Prueba de integración
```

## Notas de seguridad

- Nunca subas `.env` ni `data/` a Git (ya están en `.gitignore`).
- Las sesiones duran 12 horas y se guardan como hash; las invitaciones son de un solo uso.
- Las peticiones a la API exigen una cabecera propia y comprueban el origen frente a `PUBLIC_URL`.
