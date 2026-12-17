#!/usr/bin/env python3
"""Plano oficial del Nivel 6, La Cafetería Infinita.

Genera lore/niveles/6.json, que carga src/maps.js. Para cambiarlo, edita este archivo y vuelve a correrlo:
    python3 scripts/plano-nivel6.py
También se puede construir en el editor del juego: este archivo solo es el plano de partida.

Sale de la descripción del nivel en db/schema.sql y de su imagen (media/niveles/nivel-6.webp): un diner de neón
que se repite hasta perderse de vista, con damero blanco y negro, gabinetes turquesa, mesas redondas, barra con
taburetes y la rocola que sigue sonando. 64 × 26 casillas: la puerta de vuelta al Nivel 0 está al oeste y el
diner se pierde al este, tras un ventanal.
"""
import json
import pathlib
import random

W, H = 64, 26
T = [["l"] * W for _ in range(H)]
P = [["."] * W for _ in range(H)]
labels, tokens = [], []
R = random.Random(20261217)
WALLS = "wkluqgpxy"
BLOCK = set("CDABMNXYZGR12347890UFpkbtywzvohu8qanHcjlr")


def carve(x0, y0, x1, y1, k="z"):
    for y in range(y0, y1 + 1):
        for x in range(x0, x1 + 1):
            T[y][x] = k


def free(x, y):
    return T[y][x] not in WALLS and P[y][x] == "."


def put(x, y, k):
    if 0 < x < W - 1 and 0 < y < H - 1 and free(x, y):
        P[y][x] = k


def label(x, y, text):
    labels.append({"x": x, "y": y, "text": text})


carve(1, 1, 62, 24)
# Al este, el diner se repite tras un ventanal: se ve, pero no se cruza.
for y in range(1, 25):
    T[y][62] = "g"
# Ventanas con neón en la pared norte, cada pocos pasos.
for x in range(6, 60, 8):
    T[0][x] = T[0][x + 1] = "g"

door = {"x": 1, "y": 12, "code": "0"}
P[door["y"]][door["x"]] = "J"
spawn = {"x": 2, "y": 12}
label(4, 10, "Puerta al Nivel 0")

# Gabinetes contra las paredes norte y sur: asiento, mesa, asiento.
for x in range(5, 60, 4):
    for (a, b, c) in ((1, 2, 3), (23, 22, 21)):
        P[a][x] = P[c][x] = "l"
        P[b][x] = "0"

# Barra con taburetes en el centro; detrás, la cocina de azulejo blanco.
carve(22, 7, 40, 8, "b")
for x in range(22, 41):
    P[9][x] = "N"
for x in range(23, 41, 2):
    P[10][x] = "S"
P[7][31] = "M"
P[7][32] = "M"

# Mesas redondas con sillas por el pasillo central.
for x in range(8, 58, 6):
    for y in (14, 18):
        if 20 <= x <= 42 and y == 14:
            continue
        P[y][x] = "0"
        put(x - 1, y, "S")
        put(x + 1, y, "S")

# Rocolas y plantas.
for (x, y) in [(3, 4), (44, 12), (59, 19)]:
    P[y][x] = "r"
for (x, y) in [(1, 1), (1, 24), (61, 1), (61, 24), (20, 12), (42, 12)]:
    put(x, y, "P")

# Lámparas del techo.
for y in range(1, H - 1):
    for x in range(1, W - 1):
        if free(x, y) and x % 6 == 3 and y % 5 == 1:
            P[y][x] = "L"

label(26, 6, "Barra")
label(48, 16, "El diner se repite hasta perderse de vista")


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
    assert walk(door["x"], door["y"]) and P[door["y"]][door["x"]] == "J"


check()
out = {
    "code": "6",
    "name": "Nivel 6 — La Cafetería Infinita",
    "note": "Plano de partida generado por scripts/plano-nivel6.py (descripción del nivel y su imagen).",
    "cols": W,
    "rows": H,
    "tiles": "".join("".join(r) for r in T),
    "props": "".join("".join(r) for r in P),
    "labels": labels,
    "doors": [door],
    "tokens": tokens,
    "spawn": spawn,
}
path = pathlib.Path(__file__).resolve().parent.parent / "lore" / "niveles" / "6.json"
path.write_text(json.dumps(out, ensure_ascii=False, indent=1) + "\n", encoding="utf8")
print("Plano escrito en", path, "·", len(labels), "rótulos ·", len(tokens), "fichas")
for y in range(H):
    print("".join(P[y][x] if P[y][x] != "." else T[y][x] for x in range(W)))
