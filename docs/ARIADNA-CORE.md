# Ariadna Core · Auditoría del combate

Fase 0 · 18 de diciembre de 2026 · Fase 1 al final · Base `cb0f70cf25d92856fa92099477449ebc0c589aa9`

**Nota del 21 de diciembre de 2026.** El motor ya está partido: `src/motor.js` es un índice y `engine()` se arma con las piezas de `src/motor/`. Las referencias a `motor.js` de este documento apuntan ahora a esas piezas (las evaluaciones y `M.rolls` están en `src/motor/base.js`).

**Decisión propuesta.** Conservar `engine(f, lore, field)` como punto de entrada. Ya se puede resolver una jugada sin navegador ni SQLite. El primer obstáculo para reproducirla es que el resultado también depende de valores que se generan fuera del estado guardado. Antes de mover archivos conviene hacer visibles esas entradas.

## Cómo comprobar la referencia

En una copia de desarrollo con Node 24, instalar con `npm ci`. Los siguientes comandos usan el catálogo del repositorio y pruebas aisladas. No requieren credenciales ni una partida real.

| Comando | Qué comprueba |
| --- | --- |
| `node --test --test-name-pattern="^Core:" test/razas.test.js` | Cinco cortes de una pelea en memoria |
| `npm test` | Suite completa, incluidas rutas, fórmulas, mapas, modos de pelea y persistencia |
| `npm run razas` | Recorrido aleatorio por raza con base en memoria. Revisar también avisos y cartas sin usar |
| `git diff --check` | Errores de espacios en el cambio local |

Las cinco pruebas nuevas usan la mesa de `test/razas.test.js`. Serializan la pelea y el mapa a JSON y crean otra instancia del motor. Las fórmulas de prueba fijan resultados puntuales. Este procedimiento comprueba la reanudación en memoria. Quedan fuera la restauración del disco y la reproducción desde el primer turno.

| Momento del corte | Resultado que debe conservarse |
| --- | --- |
| Antes de resolver un golpe de 8 con escudo de 3 | Pierde 5 PV. Volver a abrir la pelea no repite el golpe |
| Antes de entrar en una pared | Se rechaza el paso sin cobrar PM. Un paso legal persiste y cuesta 1 PM |
| Tras invocar una planta de Ninfa y calcular la iniciativa | Se conserva el orden y la planta mantiene su dueña |
| Tras vencer a una criatura mientras otra huye | Solo la vencida aporta botín. Al reabrir se conserva el mismo lote y su identificador |
| Frente a un golpe mortal | Dos copias permiten defender o esquivar. Con las reglas del ensayo una acaba en derrota y la otra conserva 1 PV y la esquiva gastada |

## Recorrido de una batalla

1. **Entrada.** `app.js` reúne sesión, permisos, grupo y catálogo efectivo. Envía la orden a `fightAdmin` en `combat.js`. `fightOnce` comprueba la operación y quién controla la ficha. Un personaje del bando B también puede ser humano.
2. **Alta.** `create` prepara los participantes, el campo opcional y la modalidad. Incorpora enemigos, comprueba el tope de 40 luchadores y llama a `newRound`. La emboscada afecta la primera iniciativa. Se guarda el mapa si cambió y se inserta la pelea con revisión inicial 1.
3. **Turnos.** En modo táctico, `advance` y `tacticalFlow` avanzan hasta una decisión humana o una propuesta que debe revisar el DM. En modo declarado, `declare` recoge intenciones y `resolveRound` las procesa al resolver el DM. Mantener ambos caminos y las peleas antiguas sin tablero.
4. **Acción.** El motor determina alcance, objetivos, coste y efectos. `use` puede dejar varios impactos en `S.pending`. `react` consume el primero y `settle` procesa los que corresponden. Una esquiva fallida puede recibir daño sin defensa. La cola y los usos compartidos deben sobrevivir al guardado.
5. **Persistencia.** El campo modifica el mapa. Si está sucio, se guarda antes de `saveFight`, que serializa el estado y comprueba `rev`. `fightsFor` prepara la vista autorizada. Mantener el estado completo en el servidor y enviar al cliente solo lo permitido.
6. **Resultado.** `checkEnd` limpia pendientes y efectos transitorios. Distingue victoria, derrota y PvP. `rollLoot` excluye huidos e invocaciones. La tregua, el cierre forzado del DM y la cancelación siguen caminos diferentes.
7. **Reparto.** En `loot` se vota. `close` divide monedas, sortea objetos entre votantes válidos y aplica XP y cambios de ficha. Se guarda el final y se limpia el campo. Cancelar omite la liquidación. Separar siempre generar botín de adjudicarlo.

## Dependencias en src/

El inventario sigue importaciones locales desde `combat.js`. Que un módulo sea alcanzable no implica que se ejecute en cada golpe.

| Origen | Importaciones locales y responsabilidad |
| --- | --- |
| `combat` | `motor`, `formula`, `rules`, `raciales`, `visual`, `chibi`, `battlefield`, `maps`, `invocaciones`, `companeros`. Coordina también HTTP, SQL y permisos |
| `motor` | `visual`, `formula`, `rules`, `objetos`, `maps`, `battlefield`, `raciales`, `razas/base`. Modifica la pelea recibida y llama al campo |
| `rules` | `visual`, `objetos`, `formula`, `chibi`, `creacion`, `raciales`. Mezcla cálculo con preparación de fichas y lectura del catálogo |
| `raciales` | `razas/a`, `razas/b` y `razas/magia` comparten `razas/base` |
| `battlefield` | `tiles`, `maps`, `invocaciones`. Distancias, obstáculos y colocación. `invocaciones` carga arte y usa `chibi` |
| `maps` | `agujeros`, `campamento`, `virutas`, `sectores`, `rules`, `gachas`, `tiles`. El motor solo importa directamente `radioDe` de este módulo |
| Mundo | `agujeros` y `campamento` usan `tiles`. `sectores` usa `agujeros` y `tiles`. `virutas` usa `tiles` y `rules`. `gachas` usa `formula` y `rules`. `companeros` usa `rules` y `maps` |

El grafo también alcanza `node:fs`, `node:path` y `node:crypto`. Phaser no interviene en los cálculos. El vínculo gráfico está en `visual`, los metadatos de arte y la cola `S.fx`. Mantener la traducción al formato web actual al extraer las reglas. La conexión y las sesiones pertenecen al servidor.

## Qué falta para reproducir una partida

| Fuente | Dónde influye | Qué conservar o aislar |
| --- | --- | --- |
| Dados | `formula.js` usa `crypto.randomInt` en `roll` para dados literales, `d` y `dd`. En el motor hay evaluaciones con y sin registro de tiradas | Una fuente por partida, pasada al evaluar. La caché de `compile` se comparte por expresión y no debe capturar el azar de otra mesa |
| Decisiones aleatorias | `motor.js` elige blancos, desempata iniciativa, activa probabilidades, repeticiones y señuelos, determina lotes y cantidades | Registrar valor, intervalo y orden de consumo. Una tirada extra debe detectarse aunque los PV finales coincidan |
| Entorno y reparto | `battlefield.js` elige casillas libres al entrar. `combat.js` sortea entre votantes. El simulador de razas también toma decisiones al azar | Conservar posiciones iniciales, acciones de bots, decisiones del DM y votos ordenados. Probar el reparto por separado |
| Identidad | `rules.uid` usa bytes aleatorios. Identifica participantes, usos de golpes, invocaciones, copias y objetos | Preservar referencias cruzadas. En ensayos controlar la generación de identificadores por separado de las tiradas |
| Tiempo | `motor.js` usa el reloj para vencimientos, meses y usos diarios. `combat.js` calcula humor según día UTC. `rules.hoy` usa Ciudad de México. El servidor fecha revisiones | Registrar el instante de cada orden y distinguir el reloj de reglas del tiempo de almacenamiento. Probar cerca de medianoche y fin de mes antes de unificar calendarios |
| Orden y mutación | Los empates, la selección de objetivos, `S.pending`, los estados y la lista de acciones de cada efecto dependen del orden. El motor modifica objetos por referencia | Clonar estado y mapa por ejecución. Preservar el orden de listas y la relación entre luchadores y fichas de mapa. Comparar después de cada decisión |
| Contexto externo | Fichas y mapas cambian por revisión. Las ediciones del DM prevalecen sobre los datos base. `maps` mantiene cachés de planos y envíos. `combat` serializa órdenes por proceso con `turnstile` | Conservar la versión del código, las reglas efectivas, el catálogo utilizado y el mapa inicial. Probar con dos partidas alternadas y cachés frías y calientes |

También hay azar en creación de ficha, movimiento del mundo, gachas y compañeros. Al ensayar desde una pelea ya creada, fijar sus resultados de entrada. Para reproducir desde antes del encuentro habría que incluirlos. El alcance de esta revisión es la ruta de combate del servidor.

### Dos riesgos a comprobar

- **Reintentos.** `fightAdmin` puede reintentar hasta cuatro veces tras un 409. El mapa y la pelea tienen escrituras separadas. Antes de extraer persistencia, simular un conflicto entre ambas y durante el reparto. Comprobar que cada orden aceptada descuenta recursos y entrega recompensas una sola vez. Es un riesgo por verificar, no un fallo reproducido.
- **Historial incompleto.** `S.fx` retiene 60 efectos y `S.log` 300 entradas. Para una repetición de principio a fin se necesitará un registro privado completo de entradas y decisiones. Evitar exponer a clientes el estado oculto, las decisiones futuras o el origen de las tiradas.

## Secuencia de extracción propuesta

1. **Primer cambio de la fase 1.** Admitir en `formula.js` una fuente de enteros opcional por evaluación, manteniendo la ruta actual con `crypto.randomInt` por defecto. Conservar la firma existente para todos los consumidores y evitar sustituir funciones globales. Cubrir dados literales, `d`, `dd` y ramas de expresión no ejecutadas. Usar la misma fórmula ya compilada con dos secuencias intercaladas. Cada una debe consumir únicamente sus valores y producir el registro esperado.
2. Pasar ese contexto a todas las evaluaciones de `engine`, también `ev0`. Incorporar después azar directo, reloj e identificadores. Probar mismo estado, órdenes y fuentes en dos ejecuciones y localizar la primera divergencia. Una semilla aislada no basta si cambian la hora, los datos o la secuencia de llamadas.
3. Extraer primero geometría y cálculos sin E/S. Mantener en el servidor los permisos, la lectura de archivos, el guardado, los reintentos y la vista autorizada. Conservar `engine` y su reexportación desde `combat.js` mientras existan consumidores.
4. Antes de cambiar el formato de guardado, cargar muestras sintéticas antiguas con y sin tablero, en modo declarado y táctico, con impacto pendiente y con botín en votación. Verificar apertura, avance, guardado y reapertura. Incorporar versión de formato y migración probada si cambia la estructura. Preservar una copia recuperable previa.
5. Solo después, definir las órdenes y los eventos para otro cliente. Comparar la partida web con una ejecución sin pantalla tras cada orden. El primer cliente de prueba puede ser un script local.

La fase 0 termina con pruebas y documentación. Conserva las reglas, las tablas y los clientes actuales.

## Resultados del 18 de diciembre de 2026

Con Node 24.24.0 y dependencias del archivo de bloqueo, pasaron 192 de 192 pruebas antes del cambio y 197 de 197 después, sin omisiones. Las cinco nuevas pasaron en 20 ejecuciones consecutivas del grupo, 100 comprobaciones de prueba en total. Esta repetición mide estabilidad de los casos elegidos, no determinismo general.

`npm run razas` recorrió 50 razas en 207 segundos con los niveles predeterminados 1 y 20. El informe registró cero fallos, cero avisos y ninguna habilidad sin usar. Usar una habilidad no demuestra que todas sus combinaciones estén bien balanceadas. No se probó carga concurrente, recuperación física de SQLite ni un segundo cliente.

## Fase 1 · 22 de diciembre de 2026

**Hecho.** El azar de las fórmulas viaja con cada evaluación. `evaluate(src, ctx, rolls, azar)` acepta una fuente `azar(n)` que devuelve un entero de 0 a n − 1. Sin ella se usa `crypto.randomInt`, como antes. La fórmula compilada sigue en caché y se comparte entre mesas. La fuente no se guarda en ella, así que dos mesas intercaladas no se roban tiradas. Una fórmula no puede leer la fuente ni el registro, porque sus variables van en mayúsculas.

En el motor, `engine(f, lore, field, { azar })` guarda la fuente en `M.azar`. La usan `ev`, `ev0` (`src/motor/base.js`) y las dos evaluaciones de `src/motor/decisiones.js`. `combat.js` no pasa ninguna, así que el juego tira igual que antes.

`src/formula.js` trae dos fuentes para ensayos. `azarDeLista([caras])` entrega caras fijas y falla si se pide un dado de más o una cara no cabe. `azarDeSemilla(n)` da una secuencia reproducible (mulberry32), que no sirve para nada secreto.

| Prueba | Qué comprueba |
| --- | --- |
| `test/formula-azar.test.js` | Dados literales, `d` y `dd` toman su cara en orden. Las ramas no evaluadas no gastan dados. Dos mesas con la misma fórmula compilada consumen solo lo suyo. La fuente se valida. La misma semilla repite la secuencia |
| «Core fase 1» en `test/razas.test.js` | Dos peleas con la misma semilla dan el mismo registro aunque otra tire en medio. Con caras fijas, un 3d6 quita 3 o 18 y el registro lo muestra. Un dado que no cuenta para el daño se detecta igual |
| `test/conflictos.test.js` | Conflictos de revisión entre mapa, pelea y fichas (ver abajo) |

**Conflictos de revisión.** Se simuló un escritor ajeno justo antes de cada guardado. Si alguien cambia el mapa antes de que la pelea lo guarde, la jugada se repite entera: un solo cobro de PM y se conserva el cambio ajeno. Si el jugador cambia su ficha durante el reparto, la experiencia llega una vez y su cambio se conserva. Había un fallo. Si la ficha se guardaba y la pelea no llegaba a apuntarlo, volver a cerrar premiaba otra vez: Vincere recibía 60 XP en lugar de 30. Ahora cada ficha guarda la marca `cierres` con las últimas 20 peleas que la premiaron, y `close` la salta.

Queda un riesgo sin cambiar. Una jugada en el mapa guarda el mapa y después la pelea. Si la pelea falla entre ambos guardados, el paso queda hecho sin cobrar PM. Hoy solo puede pasar con otro proceso que escriba peleas o con una caída del servidor, porque `fightAdmin` atiende las jugadas de una en una. Antes de correr varios procesos hace falta guardar mapa y pelea juntos.

**Fase 2.** Pasar la misma fuente al azar directo del motor (`crypto.randomInt` directo en `comun.js`, `recibir.js`, `turnos.js` y `usar.js` de `src/motor/`), después al reloj y a los identificadores. Probar dos ejecuciones con las mismas órdenes y localizar la primera divergencia.
