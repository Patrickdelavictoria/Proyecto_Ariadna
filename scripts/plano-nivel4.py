#!/usr/bin/env python3
"""Plano oficial del Nivel 4, Oficinas Abandonadas.

Genera lore/niveles/4.json, que carga src/maps.js. Para cambiarlo, edita este archivo y vuelve a correrlo:
    python3 scripts/plano-nivel4.py
También se puede construir en el editor del juego: este archivo solo es el plano de partida.

Sale de la descripción del nivel en db/schema.sql, de su imagen (media/niveles/nivel-4.webp) y del bestiario
(lore/maple.json): cubículos vacíos, cajas selladas y papeles por el suelo; columnas cuadradas con estandartes de
la Alianza; letreros hacia la zona de entrenamiento, el Campamento A y la cafetería; salas de impresión y
archivos (donde ronda Don Codo, jefe del área). 144 × 96 casillas. El cuarto noroeste (72 × 48) es el núcleo:

- Oeste: vestíbulo de llegada con la puerta de vuelta al Nivel 0, y la sala de juntas al norte.
- Centro: la gran planta de cubículos, con columnas, estandartes y un pasillo principal este-oeste.
- Norte: zona de entrenamiento (muñecos, armero, mesa de mapas).
- Noreste: cafetería (mesas, máquinas expendedoras, mostrador).
- Sureste: Campamento A, un puesto pequeño de la Alianza (supuesto: el letrero de la imagen no dice qué es).
- Sur: sala de impresión (fotocopiadoras) y archivo (estanterías que forman pasillos).

Alrededor, la oficina sigue: la planta este y la planta sur (más cubículos), un pasillo de despachos al este,
el archivo muerto al suroeste (estanterías en laberinto, casi a oscuras) y la bodega de suministros al sureste.
"""
import json
import pathlib
import random

W, H = 144, 96
T = [["w"] * W for _ in range(H)]
P = [["."] * W for _ in range(H)]
labels, tokens = [], []
R = random.Random(20261217)
WALLS = "wkluqgpxyNOP"
BLOCK = set("CDABMNXYZGR12347890UFpkbtywzvohu8qanHcjlr")


def carve(x0, y0, x1, y1, k="o"):
    for y in range(y0, y1 + 1):
        for x in range(x0, x1 + 1):
            T[y][x] = k


def prop(x, y, k):
    P[y][x] = k


def free(x, y):
    return T[y][x] not in WALLS and P[y][x] == "."


def put(x, y, k):
    if 0 < x < W - 1 and 0 < y < H - 1 and free(x, y):
        P[y][x] = k


def label(x, y, text):
    labels.append({"x": x, "y": y, "text": text})


def container(x, y, key, name):
    assert free(x, y), (x, y, key)
    tokens.append({"container": key, "name": name, "x": x, "y": y})


# =====================  OESTE: VESTÍBULO Y SALA DE JUNTAS  =====================
carve(1, 17, 10, 37, "o")                    # vestíbulo de llegada
carve(1, 1, 10, 15, "o")                     # sala de juntas
T[16][5] = "d"                               # puerta entre la sala de juntas y el vestíbulo
door = {"x": 1, "y": 24, "code": "0"}
prop(door["x"], door["y"], "J")
spawn = {"x": 2, "y": 24}
label(4, 22, "Puerta al Nivel 0")
label(3, 29, "Vestíbulo de llegada")
for (x, y, k) in [(4, 17, "G"), (8, 17, "t"), (1, 17, "P"), (10, 37, "P"), (1, 37, "B"), (2, 37, "B"), (10, 17, "P")]:
    put(x, y, k)
# Mesa larga de juntas con sillas.
for x in range(3, 9):
    prop(x, 7, "0")
    prop(x, 8, "0")
    put(x, 6, "S")
    put(x, 9, "S")
put(2, 7, "S")
put(9, 8, "S")
put(5, 1, "t")
for (x, y, k) in [(1, 1, "P"), (10, 1, "P"), (1, 15, "B"), (10, 14, "A"), (10, 15, "A")]:
    put(x, y, k)
label(3, 3, "Sala de juntas")

# =====================  CENTRO: PLANTA DE CUBÍCULOS  =====================
carve(12, 9, 48, 37, "m")
carve(11, 20, 11, 27, "o")                   # gran boca entre el vestíbulo y la planta


def cubicles(x0, y0, n):
    """Fila doble de n cubículos por lado: tabique central y divisiones cada 4 casillas.
    Cada cubículo se abre al pasillo de arriba o de abajo."""
    w = n * 4 + 1
    for i in range(w):
        T[y0 + 2][x0 + i] = "y"                  # tabique central
    for c in range(n + 1):
        x = x0 + c * 4
        for dy in (0, 1, 3, 4):
            T[y0 + dy][x] = "y"                  # divisiones
    for c in range(n):
        x = x0 + c * 4
        for (desk, chair) in (((y0 + 1), (y0)), ((y0 + 3), (y0 + 4))):
            prop(x + 1, desk, "D")
            if R.random() < 0.8:
                prop(x + 1, chair, "S")
            extra = R.choice(["A", "P", "B", ".", ".", "5"])
            prop(x + 3, desk, extra)
            if R.random() < 0.3:
                prop(x + 2, chair, "5")


for (x0, y0) in [(14, 11), (30, 11), (14, 19), (30, 19), (14, 29), (30, 29)]:
    cubicles(x0, y0, 3)
# Columnas cuadradas con estandartes de la Alianza, como en la imagen del nivel.
for y in (12, 21, 31):
    prop(28, y, "C")
    prop(28, y + 1, "G" if y != 21 else ".")
for x in (20, 36):
    prop(x, 26, "C")
prop(46, 13, "C")
prop(46, 14, "G")
prop(46, 33, "C")
prop(46, 34, "G")
# Pasillo este: cajas selladas y plantas contra la pared.
for y in range(10, 37, 3):
    put(48, y, R.choice(["B", "B", "P", "c"]))
label(13, 25, "Zona de entrenamiento · Campamento A · Cafetería")
label(22, 9, "Cubículos")

# =====================  NORTE: ZONA DE ENTRENAMIENTO  =====================
carve(12, 1, 48, 7, "c")
for x0 in (20, 33, 45):
    carve(x0, 8, x0 + 2, 8, "c")             # bocas hacia la planta
for x in (16, 20, 24, 28):
    prop(x, 3, "Z")
prop(13, 1, "Y")
prop(14, 1, "Y")
prop(36, 3, "X")
for x in (34, 35, 37, 38):
    put(x, 5, "S")
for x in (16, 20, 24, 28):
    put(x, 6, "Q")
put(42, 1, "G")
put(47, 1, "k")
put(48, 1, "k")
label(14, 6, "Zona de entrenamiento")

# =====================  NORESTE: CAFETERÍA  =====================
carve(50, 1, 70, 19, "b")
carve(49, 3, 49, 4, "c")                     # paso desde la zona de entrenamiento
carve(49, 12, 49, 15, "b")                   # paso desde la planta
for x in range(61, 67):
    prop(x, 1, "M")                          # máquinas expendedoras
for y in range(6, 12):
    prop(68, y, "N")                         # mostrador
for ty in (5, 9, 13, 17):
    for tx in (53, 57, 61):
        prop(tx, ty, "0")
        put(tx - 1, ty, "S")
        put(tx + 1, ty, "S")
for (x, y) in [(50, 1), (70, 1), (50, 19), (70, 19)]:
    put(x, y, "P")
label(51, 3, "Cafetería")

# =====================  SURESTE: CAMPAMENTO A  =====================
carve(50, 21, 70, 46, "a")
carve(58, 20, 61, 20, "a")                   # paso desde la cafetería
carve(49, 30, 49, 34, "a")                   # paso desde la planta
carve(59, 21, 60, 46, "s")                   # calle de tablones del puesto
for (x, y) in [(52, 23), (52, 28), (52, 33), (66, 23), (66, 28), (66, 33)]:
    prop(x, y, "7")                          # carpas
    put(x + 2, y, "V")
prop(58, 37, "G")
prop(61, 37, "G")
for (x, y) in [(58, 24), (61, 24), (58, 32), (61, 32), (58, 41), (61, 41)]:
    put(x, y, "9")                           # faroles junto a la calle
prop(54, 40, "X")
for (x, y) in [(52, 43), (53, 43), (55, 43)]:
    prop(x, y, "z")                          # catres
for (x, y, k) in [(68, 40, "k"), (69, 40, "k"), (68, 41, "b"), (70, 44, "b"), (64, 44, "t"), (50, 46, "k")]:
    put(x, y, k)
label(55, 21, "Campamento A")
label(56, 38, "Puesto de la Alianza")

# =====================  SUR: IMPRESIÓN Y ARCHIVO  =====================
carve(1, 39, 22, 46, "o")
carve(24, 39, 48, 46, "o")
T[38][5] = "d"                               # puerta entre el vestíbulo y la sala de impresión
carve(16, 38, 17, 38, "m")                   # boca desde la planta
carve(36, 38, 37, 38, "m")                   # boca hacia el archivo
carve(23, 42, 23, 43, "o")                   # paso entre impresión y archivo
carve(49, 43, 49, 43, "o")                   # paso del archivo al Campamento A
for x in (3, 6, 9, 12, 15):
    prop(x, 39, "j")                         # fotocopiadoras contra la pared
for (x, y, k) in [(19, 39, "c"), (21, 39, "B"), (22, 39, "B"), (1, 46, "B"), (2, 46, "B"), (22, 46, "A"), (21, 46, "A")]:
    put(x, y, k)
for y in (41, 44):
    for x in range(26, 47):
        if x in (32, 33, 40):
            continue
        prop(x, y, "H")                      # estanterías del archivo
for x in range(25, 47, 3):
    put(x, 39, "A")
label(2, 43, "Sala de impresión")
label(26, 42, "Archivo")

# =====================  ALREDEDOR DEL NÚCLEO: LA OFICINA SIGUE  =====================
# Planta este: más cubículos, columnas y estandartes.
carve(72, 1, 120, 46, "m")
carve(71, 9, 71, 10, "b")                    # paso desde la cafetería
carve(71, 33, 71, 35, "a")                   # paso desde el Campamento A
for (x0, y0) in [(75, y) for y in (3, 12, 21, 30, 39)] + [(97, y) for y in (3, 12, 21, 30, 39)]:
    cubicles(x0, y0, 4)
for y in (9, 18, 27, 36):
    prop(94, y, "C")
    prop(94, y + 1, "G")
for y in (5, 23, 41):
    put(118, y, "C")
for y in range(2, 46, 4):
    put(72, y, R.choice(["B", "P", "c", "k"]))
label(74, 1, "Planta este")

# Despachos: un pasillo con oficinas cerradas a un lado.
carve(122, 1, 124, 46, "o")
for y0 in (6, 24, 40):
    carve(121, y0, 121, y0 + 1, "o")         # pasos desde la planta este
y0, n = 1, 0
while y0 <= 43:
    y1 = min(y0 + 5, 46)
    carve(126, y0, 142, y1, "u" if n == 0 else "o")
    T[y0 + 2][125] = "d"
    prop(132, y0 + 2, "D")
    put(133, y0 + 2, "S")
    put(141, y0, "P")
    put(141, y1, "H")
    put(127, y1, R.choice(["B", "A", "5"]))
    y0, n = y1 + 2, n + 1
label(127, 1, "Despacho del gerente")
label(122, 1, "Despachos")

# Archivo muerto: estanterías en laberinto, casi sin luz.
carve(1, 48, 48, 94, "c")
carve(10, 47, 11, 47, "o")                   # paso desde la sala de impresión
carve(30, 47, 31, 47, "o")                   # paso desde el archivo
for y in range(51, 93, 4):
    gaps = set(R.sample(range(4, 44), 3))
    for x in range(3, 47):
        if not any(g <= x <= g + 1 for g in gaps):
            prop(x, y, "H")
label(2, 49, "Archivo muerto")

# Planta sur: más cubículos entre el archivo muerto y la bodega.
carve(50, 48, 120, 94, "m")
carve(59, 47, 60, 47, "s")                   # la calle del Campamento A sigue al sur
carve(100, 47, 102, 47, "m")                 # paso desde la planta este
for (x0, y0) in [(x, y) for x in (53, 75, 97) for y in (51, 60, 69, 78, 87)]:
    cubicles(x0, y0, 4)
for y in (57, 75):
    for x in (72, 94):
        prop(x, y, "C")
        prop(x, y + 1, "G")
for (x0, x1, y) in [(49, 49, 60), (49, 49, 80)]:
    carve(x0, y, x1, y + 1, "c")             # pasos al archivo muerto
label(52, 48, "Planta sur")

# Bodega de suministros: cajas apiladas en hileras.
carve(122, 48, 142, 94, "c")
carve(122, 47, 124, 47, "o")                 # paso desde los despachos
carve(121, 70, 121, 72, "c")                 # paso desde la planta sur
for y in range(51, 93, 5):
    for x in range(125, 141):
        if x not in (132, 133):
            prop(x, y, "k" if (x + y) % 3 else "B")
label(124, 49, "Bodega de suministros")

# Papeles por el suelo y luz de techo.
for y in range(1, H - 1):
    for x in range(1, W - 1):
        if not free(x, y):
            continue
        if T[y][x] in "mo" and R.random() < 0.035:
            P[y][x] = "5"
        elif x % 6 == 3 and y % 5 == 2 and not (x <= 48 and y >= 48 and (x + y) % 4):
            P[y][x] = "L"                    # en el archivo muerto solo queda una de cada cuatro

# Contenedores para buscar loot: junto a la llegada y en las zonas de oficina.
for (x, y, key, name) in [
    (3, 22, "archivero", "Archivero de Metal de Oficina"),
    (3, 26, "caja-carton", "Caja de Cartón de Oficina"),
    (6, 19, "maquina-expendedora", "Máquina expendedora"),
    (27, 43, "archivero", "Archivero de Metal de Oficina"),
    (11, 45, "caja-carton", "Caja de Cartón de Oficina"),
    (44, 36, "caja-carton", "Caja de Cartón de Oficina"),
]:
    if P[y][x] in "5L":
        P[y][x] = "."
    container(x, y, key, name)


def cerca(x, y):
    """La casilla libre más cercana a (x, y), para dejar un contenedor sin pisar muebles."""
    for r in range(0, 8):
        for yy in range(y - r, y + r + 1):
            for xx in range(x - r, x + r + 1):
                if 0 < xx < W - 1 and 0 < yy < H - 1 and T[yy][xx] not in WALLS and P[yy][xx] in ".5L":
                    P[yy][xx] = "."
                    return xx, yy
    raise AssertionError(("sin hueco", x, y))


for (x, y, key, name) in [
    (93, 25, "caja-carton", "Caja de Cartón de Oficina"),
    (140, 3, "archivero", "Archivero de Metal de Oficina"),
    (24, 70, "archivero", "Archivero de Metal de Oficina"),
    (73, 66, "maquina-expendedora", "Máquina expendedora"),
    (132, 80, "caja-carton", "Caja de Cartón de Oficina"),
]:
    container(*cerca(x, y), key, name)


def walk(x, y):
    return T[y][x] not in WALLS and P[y][x] not in BLOCK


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
        assert walk(t["x"], t["y"]) and P[t["y"]][t["x"]] == ".", t
    assert walk(door["x"], door["y"]) and P[door["y"]][door["x"]] == "J"
    for y in range(H):
        for x in range(W):
            if x in (0, W - 1) or y in (0, H - 1):
                assert T[y][x] == "w", ("borde abierto", x, y)


check()
out = {
    "code": "4",
    "name": "Nivel 4 — Oficinas Abandonadas",
    "note": "Plano de partida generado por scripts/plano-nivel4.py (descripción del nivel, su imagen y el bestiario).",
    "cols": W,
    "rows": H,
    "tiles": "".join("".join(r) for r in T),
    "props": "".join("".join(r) for r in P),
    "labels": labels,
    "doors": [door],
    "tokens": tokens,
    "spawn": spawn,
}
path = pathlib.Path(__file__).resolve().parent.parent / "lore" / "niveles" / "4.json"
path.write_text(json.dumps(out, ensure_ascii=False, indent=1) + "\n", encoding="utf8")
print("Plano escrito en", path, "·", len(labels), "rótulos ·", len(tokens), "fichas")
for y in range(H):
    print("".join(P[y][x] if P[y][x] != "." else T[y][x] for x in range(W)))
