#!/usr/bin/env python3
"""Plano oficial del Nivel 0, El Lobby: primera sede de la Alianza de Criaturas.

Genera lore/niveles/0.json (lo carga src/maps.js). Para cambiar el plano, edita este archivo y vuelve a correrlo:
    python3 scripts/plano-lobby.py
(o constrúyelo en el editor del juego; este archivo solo es el plano de partida).

Idea del plano (sacada del documento de la facción):
- Alrededor quedan los pasillos amarillos de siempre del Lobby. La Alianza tomó el nivel y le cambió el nombre,
  pero el nivel conserva su forma original fuera de la sede.
- Seis umbrales en los bordes: «posee múltiples entradas que permiten acceder desde numerosos niveles».
- En el centro está la sede, con muros azul profundo y dorado, y tres portones con puesto de seguridad.
- Dentro:
  - Recepción de recién llegados: la Manzana de las Esencias y el paquete de ayuda. El Lobby es por donde
    entran los humanos a los Backrooms.
  - Invernadero del Árbol de las Esencias, de cristal y con acceso restringido: las manzanas se producen en la
    sede principal.
  - Archivos de los Backrooms y Administración.
  - Inteligencia (Morrath) y Cuartel de las fuerzas generales (Sharaak).
"""
import json
import pathlib
import random

W, H = 50, 34
tiles = [["a"] * W for _ in range(H)]
props = [["."] * W for _ in range(H)]
labels = []


def T(x, y, k):
    tiles[y][x] = k


def P(x, y, k):
    props[y][x] = k


def rect(x0, y0, x1, y1, k, layer=tiles):
    for y in range(y0, y1 + 1):
        for x in range(x0, x1 + 1):
            layer[y][x] = k


def walls(x0, y0, x1, y1, k="u"):
    for x in range(x0, x1 + 1):
        T(x, y0, k)
        T(x, y1, k)
    for y in range(y0, y1 + 1):
        T(x0, y, k)
        T(x1, y, k)


def label(x, y, text):
    labels.append({"x": x, "y": y, "text": text})


# ---------- el Lobby de siempre (anillo exterior) ----------
walls(0, 0, W - 1, H - 1, "w")
R = random.Random(20261215)
CX0, CY0, CX1, CY1 = 10, 7, 39, 26          # muro exterior de la sede
keep_clear = set()
for (x, y) in [(2, 2), (47, 2), (2, 31), (47, 31), (24, 1), (25, 32), (1, 16), (48, 17)]:
    for dy in range(-2, 3):
        for dx in range(-2, 3):
            keep_clear.add((x + dx, y + dy))


def ring(x, y):
    """Casilla del anillo exterior (ni borde, ni sede, ni junto a sus muros)."""
    return 0 < x < W - 1 and 0 < y < H - 1 and not (CX0 - 2 <= x <= CX1 + 2 and CY0 - 2 <= y <= CY1 + 2)


def connected():
    walk = lambda x, y: tiles[y][x] not in "wu" and props[y][x] not in "CHNXYZGR"
    start = (2, 16)
    seen, q = {start}, [start]
    while q:
        x, y = q.pop()
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            n = (x + dx, y + dy)
            if 0 <= n[0] < W and 0 <= n[1] < H and n not in seen and walk(*n):
                seen.add(n)
                q.append(n)
    return all((x, y) in seen for y in range(H) for x in range(W) if walk(x, y) and tiles[y][x] != ".")


# Tramos de papel tapiz sueltos, como en el Lobby original (sin encerrar ninguna zona).
for _ in range(70):
    horiz = R.random() < 0.5
    n = R.randint(2, 4)
    x, y = R.randint(1, W - 2), R.randint(1, H - 2)
    cells = [(x + i, y) if horiz else (x, y + i) for i in range(n)]
    cells = [c for c in cells if ring(*c) and c not in keep_clear]
    if not cells:
        continue
    for c in cells:
        T(*c, "w")
    if not connected():
        for c in cells:
            T(*c, "a")
# Moqueta húmeda en manchas y fluorescentes cada cuatro casillas.
for _ in range(45):
    x, y = R.randint(1, W - 3), R.randint(1, H - 3)
    for dx in (0, 1):
        for dy in (0, 1):
            if ring(x + dx, y + dy) and tiles[y + dy][x + dx] == "a" and R.random() < 0.7:
                T(x + dx, y + dy, "m")
for y in range(2, H - 1, 4):
    for x in range(2 + (2 if (y // 4) % 2 else 0), W - 1, 4):
        if ring(x, y) and tiles[y][x] in "am":
            P(x, y, "L")
for _ in range(10):
    x, y = R.randint(1, W - 2), R.randint(1, H - 2)
    if ring(x, y) and tiles[y][x] in "am" and props[y][x] == "." and (x, y) not in keep_clear:
        P(x, y, R.choice("TW"))

# Umbrales: entradas desde otros niveles.
for (x, y) in [(2, 2), (47, 2), (2, 31), (47, 31), (24, 1), (25, 32)]:
    T(x, y, "a")
    P(x, y, "O")
label(5, 2, "Umbral")
label(44, 2, "Umbral")
label(5, 31, "Umbral")
label(44, 31, "Umbral")

# ---------- la sede de la Alianza ----------
rect(CX0 - 1, CY0 - 1, CX1 + 1, CY1 + 1, "a")          # pasillo despejado alrededor del muro
for x in range(CX0 - 1, CX1 + 2, 4):                      # lámparas del pasillo perimetral
    P(x, CY0 - 1, "L")
    P(x, CY1 + 1, "L")
rect(CX0, CY0, CX1, CY1, "j")
walls(CX0, CY0, CX1, CY1)
# Portones dorados: sur (principal), oeste y este, con banderas y explanada de mármol.
for x in (24, 25):
    T(x, CY1, "y")
for y in (16, 17):
    T(CX0, y, "y")
    T(CX1, y, "y")
rect(22, CY1 + 1, 27, CY1 + 2, "j")
P(22, CY1 + 1, "G")
P(27, CY1 + 1, "G")
P(CX0 - 1, 14, "G")
P(CX0 - 1, 19, "G")
P(CX1 + 1, 14, "G")
P(CX1 + 1, 19, "G")
label(24, CY1 + 2, "Sede de la Alianza")
label(6, 16, "Puesto de seguridad")
label(43, 16, "Puesto de seguridad")

# Pasillo central (alfombra esmeralda) de portón a portón, y el eje norte-sur.
rect(CX0 + 1, 16, CX1 - 1, 17, "f")
rect(24, 14, 25, 19, "f")

# Alas: muros interiores.
for y in range(CY0, CY1 + 1):
    T(18, y, "u")
    T(31, y, "u")
for x in list(range(CX0, 19)) + list(range(31, CX1 + 1)):
    T(x, 15, "u")
    T(x, 18, "u")
rect(CX0 + 1, 16, 17, 17, "f")
rect(32, 16, CX1 - 1, 17, "f")
for (x, y) in [(18, 16), (18, 17), (31, 16), (31, 17)]:
    T(x, y, "f")

# Noroeste: Archivos de los Backrooms (estanterías en hileras; tapan la vista).
for (x, y) in [(14, 15), (35, 15), (14, 18), (35, 18)]:
    T(x, y, "d")
for y in (9, 11, 13):
    for x in range(12, 17):
        if x != 14:
            P(x, y, "H")
P(11, 8, "L")
P(17, 8, "L")
label(14, 10, "Archivos de los Backrooms")

# Suroeste: Administración.
for (x, y) in [(12, 20), (15, 20), (12, 23), (15, 23)]:
    P(x, y, "D")
    P(x, y + 1, "S")
P(11, 25, "A")
P(17, 25, "A")
P(17, 19, "P")
P(14, 22, "L")
label(14, 19, "Administración")

# Noreste: Inteligencia (Morrath).
rect(32, 8, 38, 14, "o")
P(35, 11, "X")
P(34, 11, "S")
P(36, 11, "S")
for x in (32, 33, 37, 38):
    P(x, 8, "A")
P(35, 9, "L")
label(35, 13, "Inteligencia · Morrath")

# Sureste: Cuartel de las fuerzas generales (Sharaak).
rect(32, 19, 38, 25, "c")
for x in (32, 34, 36, 38):
    P(x, 19, "Y")
for (x, y) in [(33, 23), (35, 23), (37, 23)]:
    P(x, y, "Z")
P(38, 25, "G")
P(35, 21, "L")
label(35, 25, "Cuartel · Sharaak")

# Centro norte: Invernadero del Árbol de las Esencias (cristal, una sola puerta, acceso restringido).
rect(19, 8, 30, 13, "j")
walls(20, 8, 29, 13, "g")
rect(21, 9, 28, 12, "n")
T(24, 13, "d")
T(25, 13, "d")
for (x, y) in [(24, 10), (25, 10), (24, 11), (25, 11)]:
    P(x, y, "R")
for (x, y) in [(21, 9), (28, 9), (21, 12), (28, 12)]:
    P(x, y, "P")
P(22, 14, "G")
P(27, 14, "G")
label(24, 14, "Árbol de las Esencias")

# Centro sur: Recepción de recién llegados (Manzana de las Esencias y paquete de ayuda).
for x in range(19, 31):
    T(x, 18, "u")
for x in (24, 25):
    T(x, 18, "f")
rect(24, 19, 25, CY1 - 1, "f")
for x in list(range(20, 23)) + list(range(27, 30)):
    P(x, 21, "N")
P(24, 23, "I")
for x in (20, 21, 28, 29):
    P(x, 24, "Q")
for x in (19, 30):
    P(x, 19, "B")
    P(x, 20, "B")
P(21, 20, "L")
P(28, 20, "L")
P(19, 25, "P")
P(30, 25, "P")
label(24, 22, "Recepción de recién llegados")

# Lámparas del pasillo central.
for x in (12, 20, 29, 37):
    P(x, 16, "L")

spawn = {"x": 2, "y": 16}
assert connected(), "el plano dejó zonas sin salida"
out = {
    "code": "0",
    "name": "El Lobby — Primera sede de la Alianza de Criaturas",
    "note": "Plano de partida generado por scripts/plano-lobby.py.",
    "cols": W,
    "rows": H,
    "tiles": "".join("".join(r) for r in tiles),
    "props": "".join("".join(r) for r in props),
    "labels": labels,
    "spawn": spawn,
}
path = pathlib.Path(__file__).resolve().parent.parent / "lore" / "niveles" / "0.json"
path.parent.mkdir(parents=True, exist_ok=True)
path.write_text(json.dumps(out, ensure_ascii=False, indent=1) + "\n", encoding="utf8")
print("Plano escrito en", path)
for y in range(H):
    print("".join(props[y][x] if props[y][x] != "." else tiles[y][x] for x in range(W)))
