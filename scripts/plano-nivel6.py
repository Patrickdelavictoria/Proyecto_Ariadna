#!/usr/bin/env python3
"""Plano oficial del Nivel 6, La Cafetería Infinita.

Genera lore/niveles/6.json, que carga src/maps.js. Para cambiarlo, edita este archivo y vuelve a correrlo:
    python3 scripts/plano-nivel6.py
También se puede construir en el editor del juego: este archivo solo es el plano de partida.

Sale de la descripción del nivel en db/schema.sql y de su imagen (media/niveles/nivel-6.webp): un diner de neón
que se repite hasta perderse de vista, con damero blanco y negro, gabinetes turquesa, mesas redondas, barra con
taburetes y la rocola que sigue sonando, todo con neón de los 80 (rosa, cian y letreros). 126 × 51 casillas: el
mismo diner repetido cuatro veces (2 × 2), unido por pasos en las paredes. La única puerta, de vuelta al Nivel 0,
está en el primero, al oeste; al este el diner se sigue repitiendo tras un ventanal que no se cruza.
"""
import json
import pathlib
import random

MW, MH = 62, 25                                # un diner: interior de 61 × 24 entre paredes compartidas
W, H = 2 * MW + 2, 2 * MH + 1
T = [["l"] * W for _ in range(H)]
P = [["."] * W for _ in range(H)]
labels, tokens = [], []
R = random.Random(20261217)
WALLS = "wkluqgpxyNOP"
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


def diner(ox, oy, n):
    """Un diner completo con su esquina superior izquierda (pared) en (ox, oy). n: cuántas veces se ha repetido."""
    carve(ox + 1, oy + 1, ox + MW - 1, oy + MH - 1)
    # Gabinetes contra las paredes norte y sur: asiento, mesa, asiento.
    for x in range(ox + 5, ox + 60, 4):
        for (a, b, c) in ((1, 2, 3), (23, 22, 21)):
            P[oy + a][x] = P[oy + c][x] = "l"
            P[oy + b][x] = "0"
    # Barra con taburetes en el centro; detrás, la cocina de azulejo blanco.
    carve(ox + 22, oy + 7, ox + 40, oy + 8, "b")
    for x in range(ox + 22, ox + 41):
        P[oy + 9][x] = "N"
    for x in range(ox + 23, ox + 41, 2):
        P[oy + 10][x] = "S"
    P[oy + 7][ox + 31] = P[oy + 7][ox + 32] = "M"
    put(ox + 24, oy + 8, "L")
    put(ox + 38, oy + 8, "L")
    # Mesas redondas con sillas por el pasillo central.
    for x in range(ox + 8, ox + 58, 6):
        for y in (oy + 14, oy + 18):
            if ox + 20 <= x <= ox + 42 and y == oy + 14:
                continue
            P[y][x] = "0"
            put(x - 1, y, "S")
            put(x + 1, y, "S")
    # Rocolas y plantas.
    for (x, y) in [(3, 4), (44, 12), (59, 19)]:
        P[oy + y][ox + x] = "r"
    for (x, y) in [(1, 1), (1, 24), (61, 1), (61, 24), (20, 12), (42, 12)]:
        put(ox + x, oy + y, "P")
    # Neón colgado del techo sobre los dos pasillos de mesas.
    for y in (oy + 11, oy + 16):
        for x in range(ox + 3, ox + 60, 6):
            put(x, y, "x")
    label(ox + 26, oy + 6, ["Barra", "La misma barra", "Otra vez la misma barra", "La barra, de nuevo"][n])


for n, (ox, oy) in enumerate([(0, 0), (MW, 0), (0, MH), (MW, MH)]):
    diner(ox, oy, n)
# Pasos entre los cuatro diners: por los pasillos de las mesas y entre gabinetes.
for (x0, y0, x1, y1) in [(MW, 11, MW, 13), (MW, MH + 11, MW, MH + 13), (MW, 16, MW, 17), (MW, MH + 16, MW, MH + 17),
                         (10, MH, 11, MH), (50, MH, 51, MH), (MW + 10, MH, MW + 11, MH), (MW + 50, MH, MW + 51, MH)]:
    carve(x0, y0, x1, y1)
# Al este, el diner se repite tras un ventanal: se ve, pero no se cruza.
for y in range(1, H - 1):
    T[y][W - 2] = "g"
for y in (MH,):
    T[y][W - 2] = "l"
# Ventanas y neón en las paredes que se ven de frente (la del norte y la que parte los diners por la mitad):
# tubos rosas y cian por pares, y un letrero de neón sobre cada barra.
for i, x in enumerate(range(2, W - 4, 8)):
    T[0][x] = T[0][x + 1] = "NO"[i % 2]
    T[0][x + 4] = T[0][x + 5] = "g"
    if T[MH][x] == "l" and T[MH][x + 1] == "l":
        T[MH][x] = T[MH][x + 1] = "ON"[i % 2]
for (ox, oy) in [(0, 0), (MW, 0), (0, MH), (MW, MH)]:
    T[oy][ox + 29] = "P"

door = {"x": 1, "y": 12, "code": "0"}
P[door["y"]][door["x"]] = "J"
spawn = {"x": 2, "y": 12}
label(4, 10, "Puerta al Nivel 0")
label(W - 30, H - 9, "El diner se repite hasta perderse de vista")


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
