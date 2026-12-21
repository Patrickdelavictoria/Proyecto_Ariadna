# Arma las hojas de las torretas de Sakury a partir de las piezas dibujadas en Pixelwright.
# Ejecutar desde la raíz con Python 3 y Pillow: python scripts/plantas.py
#
# Piezas (scripts/plantas/), cada una en cinco vistas de 48 × 48: S, SO, O, NO y N. NE, E y SE salen en espejo.
#   lanzaguisantes.png      filas: hojas de atrás, hojas del frente, ambas marchitas, tallo, cabeza, ojos,
#                           ojos cansados, casco y destello del disparo.
#   lanzadora-de-coles.png  filas: collar de hojas, cabeza de col, ojos y ojos cansados. Usa la base, el tallo
#                           y el casco del lanzaguisantes con otros colores.
#   disparos.png            ocho cuadros de 16 × 16: guisante y col en verde, ámbar y rojo, la cuchara
#                           y la col pequeña que espera en ella.
# Salida en media/invocaciones/<planta>/: normal, soldado y marchita (192 × 768), tonos, tiro, quieto y ataque.
import os
from PIL import Image, ImageDraw

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PIEZAS = os.path.join(RAIZ, "scripts", "plantas")
SALIDA = os.path.join(RAIZ, "media", "invocaciones")
T = 48
# Orden de las filas en la hoja: S, SO, O, NO, N, NE, E y SE. (vista dibujada, espejo, paso en pantalla)
FILAS = [(0, False, (0, 1)), (1, False, (-1, 1)), (2, False, (-1, 0)), (3, False, (-1, -1)),
         (4, False, (0, -1)), (3, True, (1, -1)), (2, True, (1, 0)), (1, True, (1, 1))]

def hex3(h):
    h = h.lstrip("#")
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))

TINTA = hex3("21172c")
HOJA = [hex3(h) for h in ("143a2e", "1f5f3a", "2f8a3e", "5cb84a", "a2dc5e")]
GUISANTE = [hex3(h) for h in ("1d5636", "3a9038", "68c23e", "a8e45a", "e4ff96")]
COL = [hex3(h) for h in ("2c1a4a", "523072", "8451ae", "b884dc", "ecd4ff")]
TALLO = [hex3(h) for h in ("12414a", "1d6b5e", "2f9a76", "6fd39a", "b4f0c8")]
SECO = [hex3(h) for h in ("3e2420", "6e4230", "a0683c", "c99a5a", "ead09a")]
MADERA = [hex3(h) for h in ("4a2418", "7c3f24", "ae6a35", "dca25a")]
# La col marchita conserva algo de su morado.
COL_SECA = [tuple(round(a * .35 + b * .65) for a, b in zip(c, s)) for c, s in zip(COL, SECO)]

def recolor(im, mapa):
    im = im.copy()
    px = im.load()
    for y in range(im.height):
        for x in range(im.width):
            r, g, b, a = px[x, y]
            if a and (r, g, b) in mapa:
                px[x, y] = mapa[(r, g, b)] + (a,)
    return im

def rampa(de, a):
    return dict(zip(de, a))

def piezas(nombre, filas):
    hoja = Image.open(os.path.join(PIEZAS, nombre)).convert("RGBA")
    return {k: [hoja.crop((v * T, i * T, v * T + T, i * T + T)) for v in range(5)] for i, k in enumerate(filas)}

LG = piezas("lanzaguisantes.png", ["atras", "frente", "atras_seca", "frente_seca", "tallo", "cabeza", "ojos", "cansados", "casco", "destello"])
LC = piezas("lanzadora-de-coles.png", ["cuello", "cabeza", "ojos", "cansados"])
DISP = Image.open(os.path.join(PIEZAS, "disparos.png")).convert("RGBA")
disparo = lambda i: DISP.crop((i * 16, 0, i * 16 + 16, 16))

def pegar(lienzo, im, dx=0, dy=0):
    capa = Image.new("RGBA", lienzo.size, (0, 0, 0, 0))
    capa.paste(im, (dx, dy))
    lienzo.alpha_composite(capa)

def brazo(lienzo, x0, y0, x1, y1, cargada, seca):
    """Brazo de madera de la catapulta con su cuchara; la col va encima si está cargada."""
    d = ImageDraw.Draw(lienzo)
    d.line((x0, y0, x1, y1), fill=TINTA + (255,), width=4)
    d.line((x0, y0, x1, y1), fill=(SECO[1] if seca else MADERA[1]) + (255,), width=2)
    d.point((round(x0 + (x1 - x0) * .3), round(y0 + (y1 - y0) * .3) - 1), fill=(SECO[3] if seca else MADERA[3]) + (255,))
    cuchara = disparo(6)
    if seca:
        cuchara = recolor(cuchara, rampa(MADERA, SECO[:4]))
    pegar(lienzo, cuchara, round(x1) - 8, round(y1) - 9)
    if cargada:
        col = disparo(7)
        if seca:
            col = recolor(col, rampa(GUISANTE, SECO))
        pegar(lienzo, col, round(x1) - 8, round(y1) - 15)

def cuadro(planta, estado, fila, k, ataque):
    vista, espejo, (sx, sy) = FILAS[fila]
    seca, soldado = estado == "marchita", estado == "soldado"
    col = planta == "lanzadora-de-coles"
    # Reposo: la cabeza respira un píxel. Ataque: se carga hacia atrás y empuja al disparar.
    if ataque:
        empuje = [-2, -3, 2, 1][k]
        hx, hy = round(sx * empuje), round(sy * empuje * .5) + (1 if k == 1 else 0)
        if col:
            hx, hy = round(sx * [0, -1, 2, 1][k]), [1, 1, -1, 0][k]
    else:
        hx, hy = 0, [0, -1, 0, 1][k]
    if seca:
        hy += 3
    if espejo:
        hx = -hx  # se dibuja en espejo y se voltea al final
    lienzo = Image.new("RGBA", (T, T), (0, 0, 0, 0))
    atras, frente = (LG["atras_seca"], LG["frente_seca"]) if seca else (LG["atras"], LG["frente"])
    base_mapa = {} if seca else (rampa(HOJA, TALLO) if col else {})
    pegar(lienzo, recolor(atras[vista], base_mapa))
    tallo = LG["tallo"][vista]
    if seca:
        tallo = recolor(tallo, rampa(HOJA, SECO))
    elif col:
        tallo = recolor(tallo, rampa(HOJA, TALLO))
    pegar(lienzo, tallo, hx // 2, hy)
    pegar(lienzo, recolor(frente[vista], base_mapa))

    if col:
        cabeza = [LC["cuello"][vista], LC["cabeza"][vista], (LC["cansados"] if seca else LC["ojos"])[vista]]
        mapa = {**rampa(TALLO[:4], SECO[:4]), **rampa(COL, COL_SECA)} if seca else {}
    else:
        cabeza = [LG["cabeza"][vista], (LG["cansados"] if seca else LG["ojos"])[vista]]
        mapa = {**rampa(GUISANTE, SECO), **rampa(HOJA, SECO)} if seca else {}
    if soldado:
        cabeza.append(LG["casco"][vista])

    # Brazo de la catapulta: el pivote está en la nuca; la cuchara va de atrás hacia el frente al lanzar.
    if col:
        # De frente y de espaldas la cuchara asoma por un lado para no salirse del cuadro.
        fx = -1 if vista in (1, 2, 3) else 0
        lado = fx or -1
        fy = 1 if vista in (0, 1) else (-1 if vista in (3, 4) else 0)
        px, py = 24 - fx * 5 + hx, 17 + hy
        a, h = [(-15, 1), (-4, 7), (10, 10), (-8, 5)][k] if ataque else (-13, 4)
        cargada = k < 2 if ataque else True
        if seca:
            h -= 4
        cx, cy = px + lado * a, py - h + fy * a * .2
        delante = fy < 0 and a <= 4
        if not delante:
            brazo(lienzo, px, py, cx, cy, cargada, seca)
    for capa in cabeza:
        pegar(lienzo, recolor(capa, mapa) if mapa else capa, hx, hy)
    if col and delante:
        brazo(lienzo, px, py, cx, cy, cargada, seca)
    if ataque and not col and k == 2:
        pegar(lienzo, LG["destello"][vista], hx, hy)
    return lienzo.transpose(Image.FLIP_LEFT_RIGHT) if espejo else lienzo

def hoja(planta, estado):
    out = Image.new("RGBA", (T * 4, T * 16), (0, 0, 0, 0))
    for fila in range(8):
        for k in range(4):
            out.paste(cuadro(planta, estado, fila, k, False), (k * T, fila * T))
            out.paste(cuadro(planta, estado, fila, k, True), (k * T, (fila + 8) * T))
    return out

def guardar(im, *ruta):
    p = os.path.join(SALIDA, *ruta)
    im.save(p, optimize=True)
    print(os.path.relpath(p, RAIZ), im.size)

for planta, primero, ataques in (("planta-lanzaguisantes", 0, 3), ("lanzadora-de-coles", 3, 4)):
    hojas = {e: hoja(planta, e) for e in ("normal", "soldado", "marchita")}
    for e, im in hojas.items():
        guardar(im, planta, e + ".png")
    tonos = Image.new("RGBA", (48, 16), (0, 0, 0, 0))
    for i in range(3):
        tonos.paste(disparo(primero + i), (i * 16, 0))
    guardar(tonos, planta, "tonos.png")
    guardar(disparo(primero), planta, "tiro.png")
    # Tiras de respaldo, mirando a la izquierda, por si faltan las hojas de ocho direcciones.
    n = hojas["normal"]
    quieto = Image.new("RGBA", (T * 4, T), (0, 0, 0, 0))
    for k in range(4):
        quieto.paste(n.crop((k * T, 2 * T, k * T + T, 3 * T)), (k * T, 0))
    guardar(quieto, planta, "quieto.png")
    ataque = Image.new("RGBA", (T * ataques, T), (0, 0, 0, 0))
    for j, k in enumerate([0, 2, 3] if ataques == 3 else range(4)):
        ataque.paste(n.crop((k * T, 10 * T, k * T + T, 11 * T)), (j * T, 0))
    guardar(ataque, planta, "ataque.png")
