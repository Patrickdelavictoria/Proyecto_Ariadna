#!/usr/bin/env python3
"""Plano oficial del Nivel 0, El Lobby (según el documento maestro del nivel).

Genera lore/niveles/0.json, que carga src/maps.js. Para cambiarlo, edita este archivo y vuelve a correrlo:
    python3 scripts/plano-lobby.py
También se puede construir en el editor del juego: este archivo solo es el plano de partida.

Qué representa (60 × 40 casillas, un trozo explorado de un nivel sin límites):
- Un complejo irregular y nada simétrico de oficinas abandonadas: paredes amarillentas, alfombra húmeda,
  columnas cuadradas, fluorescentes, muebles abandonados, hojas en blanco, sofás, sillas apiladas y autos
  destartalados en sitios absurdos.
- El campamento principal de la Alianza de Criaturas, con:
  - Recepción de recién llegados, con Raegar (administrador principal del nivel).
  - Mercado, zona de descanso con carpas y entrenamiento de novatos, con Brando.
  - Las puertas a otros niveles: Nivel 4, Nivel 6 y dos con destino por registrar.
- Un puesto de vigilancia de la Alianza, más pequeño y alejado.
- Áreas de almacenamiento con cajas de cartón y archiveros que se pueden abrir: sus mimics son los del documento.
- Zonas de tránsito, una sala de descanso, un salón de columnas vacío y tres agujeros de desplazamiento.
- Los recién llegados aparecen en un pasillo vacío, cerca del campamento: el contraste entre ambos es parte del nivel.
"""
import json
import pathlib
import random

W, H = 60, 40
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


def label(x, y, text):
    labels.append({"x": x, "y": y, "text": text})


# ---------- espacios (de forma irregular a propósito) ----------
carve(3, 2, 28, 17)            # salón del campamento principal
carve(29, 6, 31, 7)            # pasillo hacia las oficinas
carve(32, 2, 45, 10, "o")      # oficinas abandonadas
carve(46, 5, 48, 6)            # pasillo
carve(49, 2, 57, 10)           # puesto de vigilancia
carve(54, 11, 54, 18)          # bajada del puesto al pasillo
carve(38, 11, 39, 18)          # bajada de las oficinas
carve(1, 20, 30, 21)           # gran pasillo oeste
carve(30, 19, 58, 20)          # gran pasillo este (con escalón)
carve(8, 18, 9, 19)            # entradas sur del campamento
carve(20, 18, 21, 19)
carve(2, 24, 22, 37)           # salón de las columnas
carve(10, 22, 11, 23)
carve(17, 22, 17, 23)
carve(25, 23, 36, 31, "c")     # almacén
carve(29, 22, 30, 22)
carve(25, 33, 36, 38)          # sala de descanso
carve(30, 32, 30, 32)
carve(23, 35, 24, 35)
carve(39, 22, 58, 38)          # bloque este de habitaciones
carve(41, 21, 42, 21)
carve(56, 21, 56, 21)
carve(37, 27, 38, 27)          # paso del almacén al bloque este
# Paredes interiores del bloque este (habitaciones que no encajan entre sí).
wall(45, 22, 45, 38)
wall(39, 29, 44, 29)
wall(46, 27, 58, 27)
wall(52, 28, 52, 38)
for (x, y) in [(45, 25), (45, 34), (42, 29), (50, 27), (52, 33)]:
    T[y][x] = "d"
# Cubículos de las oficinas.
for x in (36, 40):
    wall(x, 3, x, 5)
wall(33, 7, 37, 7)
T[7][35] = "o"
# Huecos en los pasillos y recodos para que nada sea simétrico.
carve(31, 21, 33, 22)
carve(12, 18, 13, 18)
wall(22, 20, 22, 20)
carve(58, 2, 58, 4)

# Alfombra húmeda en manchas.
for _ in range(110):
    x, y = R.randint(1, W - 3), R.randint(1, H - 3)
    for dx in (0, 1):
        for dy in (0, 1):
            if T[y + dy][x + dx] == "a" and R.random() < 0.6:
                T[y + dy][x + dx] = "m"

# Fluorescentes, un poco desalineados.
for y in range(3, H - 1, 4):
    for x in range(3 + (y // 4) % 3, W - 1, 5):
        if T[y][x] in "amoc":
            prop(x, y, "L")

# ---------- campamento principal de la Alianza ----------
label(15, 3, "Campamento principal de la Alianza")
# Recepción de recién llegados (junto a las entradas sur).
for x in range(5, 11):
    prop(x, 14, "N")
prop(4, 16, "G")
prop(13, 16, "G")
label(8, 16, "Recepción de recién llegados")
tokens.append({"npc": "Raegar", "x": 8, "y": 13})
prop(5, 12, "B")
prop(6, 12, "B")
prop(11, 12, "0")
prop(11, 11, "S")
prop(12, 12, "S")
# Zona de descanso: carpas y sacos de dormir.
for (x, y) in [(4, 5), (7, 5), (10, 5), (4, 8), (7, 8)]:
    prop(x, y, "7")
for (x, y) in [(10, 8), (11, 8), (12, 7)]:
    prop(x, y, "V")
prop(9, 10, "9")
label(7, 10, "Zona de descanso")
# Mercado: puestos de comercio.
for (x, y) in [(16, 5), (19, 5), (22, 5), (16, 8), (19, 8), (22, 8)]:
    prop(x, y, "8")
prop(25, 4, "B")
prop(25, 5, "B")
prop(14, 6, "9")
prop(24, 7, "9")
for (x, y) in [(18, 10), (21, 10)]:
    prop(x, y, "Q")
label(19, 7, "Mercado")
# Entrenamiento de novatos.
for x in (20, 23, 26):
    prop(x, 14, "Z")
tokens.append({"npc": "Brando", "x": 23, "y": 13})
prop(27, 16, "G")
label(23, 16, "Entrenamiento de novatos")
# Columnas cuadradas que ya estaban en el salón antes del campamento.
for (x, y) in [(14, 11), (18, 13), (26, 11)]:
    prop(x, y, "C")
# Puertas a otros niveles (en el campamento, como dice el registro de conexiones).
prop(28, 3, "J")
label(26, 2, "Puerta al Nivel 4")
prop(28, 9, "J")
label(26, 10, "Puerta al Nivel 6")
prop(3, 11, "J")
label(5, 11, "Puerta (destino por registrar)")
prop(3, 15, "J")
label(5, 17, "Puerta (destino por registrar)")
prop(16, 12, "9")
prop(21, 12, "9")

# ---------- puesto de vigilancia ----------
for (x, y) in [(51, 4), (55, 4)]:
    prop(x, y, "7")
prop(53, 6, "9")
prop(50, 9, "G")
prop(56, 8, "B")
prop(57, 8, "B")
prop(53, 8, "0")
label(53, 10, "Puesto de vigilancia de la Alianza")

# ---------- oficinas abandonadas ----------
for (x, y) in [(33, 3), (37, 3), (41, 3), (33, 8), (38, 9), (43, 8)]:
    prop(x, y, "D")
    if P[y + 1][x] == "." and T[y + 1][x] != "w":
        prop(x, y + 1, "S")
for (x, y) in [(44, 3), (44, 4), (32, 10)]:
    prop(x, y, "A")
for (x, y) in [(35, 5), (42, 6), (39, 9), (34, 10), (44, 9)]:
    prop(x, y, "5")
prop(42, 2, "3")
label(39, 6, "Oficinas abandonadas")

# ---------- salón de las columnas ----------
for y in (25, 29, 33):
    for x in range(4 + (y // 4) % 2, 22, 4):
        if P[y][x] == ".":
            prop(x, y, "C")
prop(9, 31, "4")
prop(10, 31, "4")
prop(19, 36, "6")
prop(5, 36, "2")
prop(14, 27, "5")
label(12, 35, "Salón de las columnas")

# ---------- almacén ----------
for (x, y) in [(26, 24), (27, 24), (26, 25), (31, 24), (35, 27), (35, 28), (27, 30), (28, 30)]:
    prop(x, y, "B")
for (x, y) in [(33, 24), (34, 24), (29, 28)]:
    prop(x, y, "A")
prop(31, 28, "3")
label(30, 26, "Almacén")
tokens += [
    {"container": "caja-carton", "name": "Caja de Cartón de Oficina", "x": 28, "y": 25},
    {"container": "caja-carton", "name": "Caja de Cartón de Oficina", "x": 33, "y": 29},
    {"container": "archivero", "name": "Archivero de Metal de Oficina", "x": 35, "y": 24},
]

# ---------- sala de descanso ----------
for x in (27, 28):
    prop(x, 34, "1")
prop(26, 37, "2")
prop(33, 34, "2")
prop(30, 36, "0")
prop(36, 33, "M")
prop(35, 38, "P")
label(30, 38, "Sala de descanso")

# ---------- bloque este ----------
prop(41, 24, "D")
prop(41, 25, "S")
prop(43, 23, "A")
prop(40, 27, "5")
label(42, 27, "Oficina individual")
for (x, y) in [(40, 31), (41, 31), (43, 31), (40, 34), (42, 35), (44, 32), (43, 37)]:
    prop(x, y, "3")
label(42, 33, "Sillas apiladas")
prop(49, 24, "4")
prop(50, 24, "4")
prop(55, 23, "1")
label(52, 25, "Pasillo de servicio")
prop(48, 33, "6")
prop(47, 30, "C")
prop(50, 36, "C")
label(48, 37, "Salón vacío")
for (x, y) in [(54, 29), (55, 29), (57, 31), (54, 37), (57, 37)]:
    prop(x, y, "B")
prop(57, 33, "A")
label(55, 34, "Almacenamiento")
tokens += [
    {"container": "caja-carton", "name": "Caja de Cartón de Oficina", "x": 56, "y": 36},
    {"container": "archivero", "name": "Archivero de Metal de Oficina", "x": 57, "y": 29},
]

# ---------- pasillos: objetos fuera de lugar y un agujero ----------
prop(35, 19, "6")
prop(26, 21, "2")
prop(46, 20, "5")
prop(6, 21, "5")
for (x, y) in [(15, 21), (50, 19)]:
    prop(x, y, "T")

spawn = {"x": 2, "y": 20}


def walk(x, y):
    return T[y][x] not in "wkluqgpx" and P[y][x] not in "CDABMNXYZGR12347890UF8"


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
        assert walk(t["x"], t["y"]) or P[t["y"]][t["x"]] == ".", t


check()
out = {
    "code": "0",
    "name": "Nivel 0 — El Lobby",
    "note": "Plano de partida generado por scripts/plano-lobby.py a partir del documento maestro del nivel.",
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
print("Plano escrito en", path)
for y in range(H):
    print("".join(P[y][x] if P[y][x] != "." else T[y][x] for x in range(W)))
