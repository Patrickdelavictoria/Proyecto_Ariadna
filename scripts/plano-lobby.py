#!/usr/bin/env python3
"""Plano oficial del Nivel 0, El Lobby: documento maestro del nivel y relatos de llegada del rol original.

Genera lore/niveles/0.json, que carga src/maps.js. Para cambiarlo, edita este archivo y vuelve a correrlo:
    python3 scripts/plano-lobby.py
También se puede construir en el editor del juego: este archivo solo es el plano de partida.

Representa un trozo explorado de 96 × 64 casillas de un nivel sin límites.

Oeste, el Lobby de siempre:
- Un salón enorme de columnas, pasillos vacíos donde aparecen los recién llegados, oficinas abandonadas,
  un almacén, una sala de descanso, una sala de sillas apiladas, un salón vacío y un puesto de vigilancia.
- Hay agujeros de desplazamiento repartidos por el nivel.

Este, el campamento principal de la Alianza de Criaturas («un enorme asentamiento bajo el mismo techo amarillo»):
- La calle principal tiene puestos de comercio, guirnaldas y espíritus flotando entre los puestos.
- El Pabellón de la Alianza tiene estandartes verdes con emblemas dorados.
- Los seis distritos del cartel del campamento: Comercio y Suministros (con la forja), Investigación y
  Anomalías, Evolución y Adaptación, Entrenamiento y Exploración, Asistencia a Novatos (registro, alojamiento en
  filas de carpas y carpa médica) y Logística y Comunicación.
- Brando, Jojaro y Edwin reciben a los recién llegados en la entrada; Raegar está en el registro de llegadas;
  Lycoris, Noire y Kairo, en el alojamiento.
- Hay drones de patrulla y espíritus animales sobre el campamento, y carpas de varios colores.
- Las puertas a los niveles 4 y 6, y dos más con destino por registrar.

Sureste, un estacionamiento abandonado: concreto mojado, columnas con franjas de peligro, autos, una furgoneta,
conos y vallas.
"""
import json
import pathlib
import random

W, H = 96, 64
T = [["w"] * W for _ in range(H)]
P = [["."] * W for _ in range(H)]
labels, tokens = [], []
R = random.Random(20261215)


def carve(x0, y0, x1, y1, k="a"):
    for y in range(y0, y1 + 1):
        for x in range(x0, x1 + 1):
            T[y][x] = k


def wall(x0, y0, x1, y1):
    carve(x0, y0, x1, y1, "w")


def prop(x, y, k):
    P[y][x] = k


def free(x, y):
    return T[y][x] not in "wkluqgpx" and P[y][x] == "."


def put(x, y, k):
    if 0 < x < W - 1 and 0 < y < H - 1 and free(x, y):
        P[y][x] = k


def label(x, y, text):
    labels.append({"x": x, "y": y, "text": text})


def block(x, y, w, h, k):
    for j in range(h):
        for i in range(w):
            P[y + j][x + i] = k


# =====================  OESTE: EL LOBBY DE SIEMPRE  =====================
carve(2, 2, 30, 21)                         # salón de las columnas
carve(1, 23, 34, 25)                        # gran pasillo de llegada
carve(8, 22, 9, 22)
carve(21, 22, 22, 22)
carve(31, 18, 35, 21)                       # paso hacia el campamento
carve(33, 22, 34, 22)
carve(32, 26, 34, 61)                       # pasillo norte-sur del oeste
carve(2, 28, 16, 38, "o")                   # oficinas abandonadas
carve(18, 28, 30, 38, "c")                  # almacén
carve(2, 41, 16, 50)                        # sala de descanso
carve(18, 41, 30, 50)                       # sillas apiladas
carve(2, 53, 16, 61)                        # puesto de vigilancia
carve(18, 53, 30, 61)                       # salón vacío
for (x, y) in [(9, 26), (9, 27), (24, 26), (24, 27), (17, 33), (31, 33), (9, 39), (9, 40), (17, 45), (31, 45), (24, 51), (24, 52), (17, 57), (31, 57)]:
    T[y][x] = "d" if x in (17, 31) or y in (27, 40, 52) else "a"
for y in (26, 39, 51):
    pass
# Cubículos y huecos irregulares.
wall(6, 30, 6, 33)
wall(11, 30, 11, 33)
wall(3, 35, 8, 35)
carve(12, 23, 14, 23)
wall(27, 2, 30, 5)
wall(2, 17, 4, 21)

# =====================  ESTE: CAMPAMENTO PRINCIPAL  =====================
CX0, CY0, CX1, CY1 = 37, 2, 93, 40
carve(CX0, CY0, CX1, CY1)
for y in (19, 20, 21):
    T[y][36] = "s"                           # entrada oeste
carve(37, 19, 92, 21, "s")                  # calle principal
carve(63, 6, 65, 39, "s")                   # calle norte-sur
carve(58, 15, 70, 25, "s")                  # plaza central
carve(50, 41, 52, 43)                       # bajada al estacionamiento

# Pabellón de la Alianza, al norte de la plaza.
block(63, 3, 3, 3, "p")
for (x, y) in [(61, 4), (67, 4), (61, 7), (67, 7)]:
    put(x, y, "G")
label(64, 7, "Pabellón de la Alianza")
label(64, 16, "Plaza del campamento")
label(43, 3, "Campamento principal de la Alianza de Criaturas")

# Entrada: estandartes y registro de llegadas.
for (x, y) in [(37, 18), (37, 22), (40, 18), (40, 22)]:
    put(x, y, "G")
for x in range(39, 46):
    put(x, 25, "N")
put(46, 24, "t")
put(38, 24, "t")
put(45, 23, "9")
tokens.append({"npc": "Raegar", "x": 42, "y": 24})
tokens += [{"npc": "Brando", "x": 41, "y": 20}, {"npc": "Jojaro", "x": 42, "y": 19}, {"npc": "Edwin", "x": 42, "y": 21}]
label(42, 27, "Registro de llegadas")

# Calle del mercado: puestos a ambos lados, con cajas y barriles detrás, guirnaldas encima.
for x in list(range(43, 57, 3)) + list(range(72, 91, 3)):
    put(x, 18, "8")
    put(x, 22, "8")
    put(x, 17, R.choice("kb"))
    put(x + 1, 23, R.choice("kb.."))
for x in range(38, 92, 2):
    if T[20][x] == "s":
        put(x, 20, "g")
for x in range(59, 70, 2):
    put(x, 17, "g")
    put(x, 23, "g")
for (x, y) in [(57, 18), (71, 22), (58, 22), (71, 18)]:
    put(x, y, "9")
label(50, 16, "Calle del mercado")
label(81, 16, "Calle del mercado")

# Espíritus flotando entre los puestos.
for (x, y) in [(49, 20), (61, 21), (68, 16), (77, 21), (86, 19), (54, 21)]:
    put(x, y, "e")

# Los seis distritos del cartel del campamento: Comercio y Suministros, Investigación y Anomalías,
# Evolución y Adaptación, Entrenamiento y Exploración, Asistencia a Novatos, Logística y Comunicación.

# Noroeste: Comercio y Suministros (almacén de suministros) y Entrenamiento y Exploración.
for (x, y) in [(39, 6), (41, 6), (43, 6), (39, 10), (41, 10), (39, 13)]:
    put(x, y, "k")
for (x, y) in [(45, 6), (46, 6), (45, 10), (43, 13), (44, 13)]:
    put(x, y, "b")
for (x, y) in [(42, 8), (47, 12)]:
    put(x, y, "w")
put(44, 9, "9")
label(43, 15, "Comercio y Suministros")
for (x, y) in [(52, 7), (55, 7), (58, 7), (52, 11), (55, 11)]:
    put(x, y, "Z")
put(50, 5, "Y")
put(51, 5, "Y")
put(59, 12, "X")
put(60, 12, "X")
label(55, 15, "Entrenamiento y Exploración")

# Noreste: forja (Comercio y Suministros) e Investigación y Anomalías.
for (x, y) in [(70, 6), (74, 6)]:
    put(x, y, "y")
for (x, y) in [(70, 10), (73, 10), (76, 12), (71, 13)]:
    put(x, y, "w")
put(77, 6, "b")
put(77, 7, "k")
label(73, 15, "Forja")
for (x, y) in [(81, 5), (85, 5), (89, 5)]:
    put(x, y, "7")
for (x, y) in [(81, 9), (84, 9), (87, 9), (90, 9)]:
    put(x, y, "q")
for (x, y) in [(83, 12), (88, 12)]:
    put(x, y, "a")
put(86, 7, "9")
label(85, 15, "Investigación y Anomalías")

# Suroeste: Asistencia a Novatos. Alojamiento en filas de carpas (con Lycoris, Noire y Kairo) y carpa médica.
for y in range(29, 39, 3):
    for x in range(41, 58, 3):
        put(x, y, "7")
for (x, y) in [(60, 29), (60, 33)]:
    put(x, y, "n")
put(61, 37, "z")
put(59, 37, "z")
for x in range(42, 58, 6):
    put(x, 35, "9")
tokens += [{"npc": "Lycoris", "x": 50, "y": 27}, {"npc": "Noire", "x": 52, "y": 27}, {"npc": "Kairo", "x": 54, "y": 27}]
label(49, 39, "Asistencia a Novatos · alojamiento")
label(60, 27, "Carpa médica")

# Sureste: Evolución y Adaptación (carpas, sin dar detalles que la DM no definió) y Logística y Comunicación.
for y in range(27, 39, 4):
    for x in range(69, 80, 4):
        put(x, y, "7")
for (x, y) in [(70, 29), (78, 33)]:
    put(x, y, "q")
put(74, 35, "9")
put(68, 25, "e")
label(74, 39, "Evolución y Adaptación")
for (x, y) in [(84, 27), (85, 27), (84, 33), (85, 33)]:
    put(x, y, "k")
put(87, 30, "X")
for (x, y) in [(83, 30), (89, 36), (86, 24)]:
    put(x, y, "d")
label(87, 39, "Logística y Comunicación")

# Drones de patrulla y espíritus animales sobre el campamento.
for (x, y) in [(47, 12), (66, 28), (80, 18)]:
    put(x, y, "d")
for (x, y) in [(58, 9), (75, 24), (45, 33)]:
    put(x, y, "e")

# Puertas a otros niveles (en el campamento, como dice el registro de conexiones).
for (x, y, txt) in [(93, 9, "Puerta al Nivel 4"), (93, 15, "Puerta al Nivel 6"), (93, 30, "Puerta (destino por registrar)"), (93, 36, "Puerta (destino por registrar)")]:
    T[y][x] = "a"
    prop(x, y, "J")
    label(x - 4, y, txt)

# Columnas originales del Lobby que quedaron dentro del campamento.
for y in range(4, 40, 9):
    for x in range(40, 92, 9):
        put(x, y, "C")

# =====================  SURESTE: ESTACIONAMIENTO ABANDONADO  =====================
carve(36, 44, 93, 61, "i")
carve(35, 52, 35, 53, "i")
for y in range(46, 61, 5):
    for x in range(39, 93, 7):
        put(x, y, "h")
for (x, y) in [(43, 48), (57, 54), (71, 49), (82, 57)]:
    block(x, y, 2, 1, "4")
block(86, 46, 2, 1, "u")
block(62, 58, 2, 1, "u")
for (x, y) in [(40, 52), (41, 53), (50, 46), (66, 52), (77, 54), (78, 54), (90, 52)]:
    put(x, y, "o")
for (x, y) in [(47, 52), (48, 52), (49, 52), (74, 46), (75, 46), (88, 58), (89, 58)]:
    put(x, y, "v")
for (x, y) in [(55, 47), (68, 57), (84, 51), (45, 58)]:
    put(x, y, "W")
label(64, 51, "Estacionamiento abandonado")

# =====================  MUEBLES Y DETALLES DEL OESTE  =====================
# Salón de las columnas.
for y in range(4, 21, 4):
    for x in range(4 + (y // 4) % 2 * 2, 30, 5):
        put(x, y, "C")
put(25, 17, "6")
put(13, 12, "5")
put(19, 6, "2")
label(16, 10, "Salón de las columnas")
# Oficinas abandonadas.
for (x, y) in [(3, 29), (8, 29), (13, 29), (3, 37), (9, 36), (14, 36)]:
    put(x, y, "D")
    put(x, y + 1 if y < 37 else y - 1, "S")
for (x, y) in [(15, 28), (15, 29), (2, 33)]:
    put(x, y, "A")
for (x, y) in [(5, 33), (10, 35), (13, 32), (8, 37)]:
    put(x, y, "5")
put(15, 31, "3")
label(9, 32, "Oficinas abandonadas")
tokens.append({"container": "archivero", "name": "Archivero de Metal de Oficina", "x": 16, "y": 37})
# Almacén.
for (x, y) in [(19, 29), (20, 29), (19, 30), (24, 29), (28, 31), (28, 32), (20, 36), (21, 36), (26, 37)]:
    put(x, y, "B")
for (x, y) in [(29, 29), (30, 29), (23, 33)]:
    put(x, y, "A")
put(25, 35, "3")
label(24, 31, "Almacén")
tokens += [
    {"container": "caja-carton", "name": "Caja de Cartón de Oficina", "x": 21, "y": 31},
    {"container": "caja-carton", "name": "Caja de Cartón de Oficina", "x": 27, "y": 34},
    {"container": "archivero", "name": "Archivero de Metal de Oficina", "x": 30, "y": 30},
]
# Sala de descanso.
for x in (4, 5):
    put(x, 43, "1")
put(9, 43, "2")
put(12, 47, "2")
put(7, 46, "0")
put(16, 42, "M")
put(3, 49, "P")
label(9, 49, "Sala de descanso")
# Sillas apiladas.
for (x, y) in [(19, 42), (20, 42), (23, 43), (26, 42), (29, 44), (20, 47), (24, 48), (28, 49), (22, 45)]:
    put(x, y, "3")
label(24, 46, "Sillas apiladas")
# Puesto de vigilancia.
for (x, y) in [(4, 55), (8, 55)]:
    put(x, y, "7")
put(6, 58, "9")
put(3, 60, "G")
put(12, 55, "0")
put(14, 60, "k")
label(9, 60, "Puesto de vigilancia de la Alianza")
# Salón vacío, con un auto que nadie sabe cómo llegó.
block(23, 56, 2, 1, "4")
put(20, 59, "6")
put(28, 54, "C")
label(24, 60, "Salón vacío")
tokens += [
    {"container": "caja-carton", "name": "Caja de Cartón de Oficina", "x": 29, "y": 60},
]
# Pasillos: hojas, escombros, algún sillón fuera de lugar y un agujero.
for (x, y) in [(6, 24), (27, 24), (33, 40), (33, 55)]:
    put(x, y, R.choice("5T"))
put(18, 25, "2")
put(33, 47, "6")

# =====================  HUMEDAD Y LUCES  =====================
for _ in range(260):
    x, y = R.randint(1, W - 3), R.randint(1, H - 3)
    for dx in (0, 1):
        for dy in (0, 1):
            if T[y + dy][x + dx] == "a" and R.random() < 0.55:
                T[y + dy][x + dx] = "m"
for y in range(3, H - 1, 4):
    for x in range(3 + (y // 4) % 3, W - 1, 5):
        if T[y][x] in "amoci" and P[y][x] == ".":
            P[y][x] = "L"

spawn = {"x": 2, "y": 24}
BLOCK = set("CDABMNXYZGR12347890UFpkbtywzvohu8qan")


def walk(x, y):
    return T[y][x] not in "wkluqgpx" and P[y][x] not in BLOCK


def check():
    start = (spawn["x"], spawn["y"])
    seen, q = {start}, [start]
    while q:
        x, y = q.pop()
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            n = (x + dx, y + dy)
            if 0 <= n[0] < W and 0 <= n[1] < H and n not in seen and walk(*n):
                seen.add(n)
                q.append(n)
    lost = [(x, y) for y in range(H) for x in range(W) if walk(x, y) and (x, y) not in seen]
    assert not lost, "casillas a las que no se llega: %s" % lost[:12]
    for t in tokens:
        assert walk(t["x"], t["y"]) and P[t["y"]][t["x"]] in ".L", t


check()
out = {
    "code": "0",
    "name": "Nivel 0 — El Lobby",
    "note": "Plano de partida generado por scripts/plano-lobby.py (documento maestro del nivel y relatos del rol).",
    "cols": W,
    "rows": H,
    "tiles": "".join("".join(r) for r in T),
    "props": "".join("".join(r) for r in P),
    "labels": labels,
    "tokens": tokens,
    "spawn": spawn,
}
path = pathlib.Path(__file__).resolve().parent.parent / "lore" / "niveles" / "0.json"
path.write_text(json.dumps(out, ensure_ascii=False, indent=1) + "\n", encoding="utf8")
print("Plano escrito en", path, "·", len(labels), "rótulos ·", len(tokens), "fichas")
for y in range(H):
    print("".join(P[y][x] if P[y][x] != "." else T[y][x] for x in range(W)))
