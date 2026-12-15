# Pendientes para una experiencia de rol completa

Lista de revisión. Primero lo que necesita una decisión del grupo (reglas y lore), luego lo que falta construir.

## 1. Decisiones de reglas (necesitan al grupo o a la DM)

- [ ] **Regla de esquiva.** Hoy compara un d100 contra el número de daño, así que los golpes pequeños (12 o menos) se esquivan casi el 90 % de las veces y una pelea de nivel 0 pasa de 30 rondas. Propuesta: que dependa de la Esquiva del defensor contra la Precisión del atacante.
- [ ] **Ruleta Especial: el cartel no cuadra.** La lista del 1 al 100 da 14 % a Caramelo de Punto Libre (11–12 % a varios caramelos), pero el resumen del cartel dice 20 % y 10 %. El sistema usa la lista. Decidir cuál es la buena y corregir la otra.
- [ ] **Ruletas de loot: cuatro carteles no cuadran con su resumen** (el sistema usa la lista numerada):
  - Bolsa / Mochila Olvidada: la lista repite los números 36 y 39 y da 34 % de Vacío (el resumen dice 40 %).
  - Mochila Dorada: la lista da 37 % de cobre, 18 % de plata y 13 % de oro (el resumen: 48 %, 15 % y 10 %).
  - Caja de Cartón: 11 % de monedas y 2 % de arma rara (resumen: 9 % y 3 %). Además dice «1–10 monedas de cobre (1d20)»; se usa 1d10.
  - Caja de Cobre: 43 % de plata y 21 % de consumible raro (resumen: 50 % y 13 %).
  - La Máquina expendedora y el Archivero sí coinciden exactamente.
- [ ] **Ruletas de loot por definir:** qué criatura es cada Mimic (hoy: Archivoro en el archivero, Cartomimic en el resto; el Mimic de Cobre +3 niveles y el Dorado +5), la tabla de la Caja de Oficina de Plata, los efectos de Maldición y Bendición permanente, y si el coste se cobra aunque salga «Vacío».
- [ ] **Premios de gacha interpretados sin confirmar:**
  - Caramelo de atributo = +1 permanente.
  - Caramelo de Nivel = +1 nivel (sin tocar la experiencia).
  - «Dado de Segunda Jugada (1d4)», «(1d10)» y JoJoJo «6d7» = cuántos dados recibes.
  - Al usar el Dado de la Segunda Jugada se devuelve el premio anterior y se tira otra vez, una sola vez por tirada.
- [ ] **Efectos sin definir:** Dado del Juego Absoluto, Carta creativa de habilidad racial y Carta de aprendizaje racial externa adaptativa (hoy solo quedan en el inventario).
- [ ] **Bono racial:** cuándo se aplica otro avance (hoy, a mano con un botón del DM).
- [ ] **Experiencia:** cuánto crece `xpMax` por nivel (hoy queda fijo en 100) y qué da cada nivel (puntos libres, PA, habilidades).
- [ ] **Razas pendientes de 6 personajes** (por su tirada en el catálogo): Richard → Hamusuta, Mirec → Shika, Sakury → Ninfa, tapsy → Vampir, Wallers → Wani, Yanj → Phantasma. Maple tiene tirada 38 (Koizoku) pero su hoja dice Humano Alterado.
- [ ] **Rangos y evolución:** rango 6, raíz espiritual y las tres rutas de evolución siguen sin reglas.
- [ ] **Clases** (máximo 3 por hoja): no tienen sistema.
- [ ] **Creación de personaje nuevo:** cómo se reparten las estadísticas base (hoy empiezan en 10).
- [ ] **Muerte:** Maple tenía tiradas de supervivencia (5 intentos); aquí un personaje a 0 PV solo queda «caído» hasta que el DM lo cure.
- [ ] **Monedas:** el lore usa C, P, O, Pt, E y D (cada una vale 100 de la anterior); la ficha solo muestra cobre.

## 2. Combate

- [ ] Usar consumibles normales (curitas, pociones) durante la pelea.
- [ ] Filas vanguardia / retaguardia (Maple las tenía en los datos pero las desactivó).
- [ ] Invocaciones: las criaturas que invocan algunos objetos (Espíritu Tiburón, Brando) no están en el bestiario.
- [ ] Efectos de los niveles del mundo en la pelea (oscuridad, gravedad rara…).
- [ ] 10 de las 11 criaturas solo tienen el golpe básico: faltan sus habilidades.
- [x] Mapa de exploración por nivel con niebla, y escena de combate animada.
- [ ] Posiciones del mapa dentro de la pelea (alcance, cobertura, movimiento en combate).
- [ ] Mapas propios por nivel (hoy la cuadrícula va sobre la ilustración del nivel) y muros que bloqueen el paso o la visión.
- [ ] Sprites o animaciones propias por personaje y criatura (hoy se animan sus retratos).

## 3. Contenido y catálogo

- [ ] Editar desde la página el catálogo: criaturas, objetos, recetas, fórmulas y reglas (hoy viven en `lore/maple.json`).
- [ ] Recetas: solo hay una, y su ingrediente «Sustancia (veneno / combustible)» no existe como objeto.
- [ ] Inventario incompleto en algunas hojas: «Objetos: x15… (los nombres no vienen en el texto exportado)».
- [ ] Más niveles del mundo (hay arte hasta el 62); las descripciones de los 6 actuales son provisionales.
- [ ] Facciones (Alianza de Criaturas y otras) y su efecto en el juego.
- [ ] Catálogo con más objetos por rareza: hoy no hay consumibles comunes ni excepcionales, ni armas excepcionales, así que esos premios salen «por definir».
- [ ] Editar las tablas de loot desde la página (hoy viven en `lore/loot.json`).
- [ ] Tienda o comercio entre jugadores.

## 4. Narración y mesa

- [ ] Narrador por voz en Discord (el foco que definiste el 12 de diciembre): aún no existe.
- [ ] Borradores de narración: las plantillas locales solo describen el Nivel 0.
- [ ] Chat de la mesa y avisos en tiempo real (hoy la página consulta cada 2 segundos).
- [ ] Historial de tiradas de gacha por jugador y estadísticas para el DM.

## 5. Técnico y publicación

- [ ] Probar el acceso real con Discord y la imagen de Docker en el servidor.
- [ ] Migrar los datos reales de la base D1 de Cloudflare, si se quieren conservar.
- [ ] Copias de seguridad automáticas de `data/`.
- [ ] Enviar solo las fichas que cambiaron (hoy se envían completas en cada consulta).
- [ ] Pasar `desarrollo` a `main` cuando el grupo lo apruebe.
- [ ] **Permiso del grupo:** el repositorio es público y ahora incluye las hojas, el arte y el lore del grupo de Maple. Pedir permiso a Maple y a la DM, o hacer el repositorio privado.
