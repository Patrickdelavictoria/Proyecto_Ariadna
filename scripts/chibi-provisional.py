"""Genera el juego de piezas chibi PROVISIONAL (formas simples) y media/chibi/kit.json.

Sirve para que el sistema funcione mientras se dibuja el arte de verdad, y como
referencia de tamaño y posición. Cuando lleguen las piezas dibujadas, se suben
desde la página (Catálogo → Chibi) o se reemplazan los PNG de media/chibi/.

Uso:  python3 scripts/chibi-provisional.py
"""
import json
import math
import os
from PIL import Image, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "media", "chibi")
W, H, SS = 512, 640, 3  # lienzo lógico y supermuestreo

# ---------- esqueleto (coordenadas en el lienzo de 512 × 640) ----------
BONES = {
    "raiz": {"parent": None, "pivot": [256, 620]},
    "cuerpo": {"parent": "raiz", "pivot": [256, 500]},
    "cabeza": {"parent": "cuerpo", "pivot": [256, 410]},
    "brazo_frente": {"parent": "cuerpo", "pivot": [224, 428]},
    "brazo_atras": {"parent": "cuerpo", "pivot": [290, 424]},
    "pierna_frente": {"parent": "raiz", "pivot": [236, 500]},
    "pierna_atras": {"parent": "raiz", "pivot": [278, 500]},
    "cola": {"parent": "cuerpo", "pivot": [206, 492]},
}
# Capas de atrás hacia adelante: [clave, hueso, nombre para el artista]
LAYERS = [
    ["cola", "cola", "Cola"],
    ["pelo_atras", "cabeza", "Pelo (parte de atrás)"],
    ["capa", "cuerpo", "Capa o alas"],
    ["brazo_atras", "brazo_atras", "Brazo de atrás (piel)"],
    ["brazo_atras_ropa", "brazo_atras", "Manga del brazo de atrás"],
    ["escudo", "brazo_atras", "Escudo u objeto en la mano de atrás"],
    ["brazo_atras_extra", "brazo_atras", "Guante del brazo de atrás"],
    ["pierna_atras", "pierna_atras", "Pierna de atrás (piel)"],
    ["pierna_atras_ropa", "pierna_atras", "Pantalón de la pierna de atrás"],
    ["calzado_atras", "pierna_atras", "Calzado del pie de atrás"],
    ["torso", "cuerpo", "Torso (piel)"],
    ["pierna_frente", "pierna_frente", "Pierna de enfrente (piel)"],
    ["pierna_frente_ropa", "pierna_frente", "Pantalón de la pierna de enfrente"],
    ["calzado_frente", "pierna_frente", "Calzado del pie de enfrente"],
    ["torso_ropa_abajo", "cuerpo", "Cadera del pantalón o falda"],
    ["torso_ropa", "cuerpo", "Camisa o armadura del torso"],
    ["torso_extra", "cuerpo", "Cinturón, collar o accesorio del torso"],
    ["cabeza", "cabeza", "Cabeza y cara (piel)"],
    ["orejas", "cabeza", "Orejas de raza"],
    ["ojos", "cabeza", "Ojos"],
    ["boca", "cabeza", "Boca"],
    ["cara_extra", "cabeza", "Lentes, máscara o marcas"],
    ["pelo_frente", "cabeza", "Pelo (fleco y frente)"],
    ["sombrero", "cabeza", "Sombrero, casco o corona"],
    ["arma", "brazo_frente", "Arma en la mano de enfrente"],
    ["brazo_frente", "brazo_frente", "Brazo de enfrente (piel)"],
    ["brazo_frente_ropa", "brazo_frente", "Manga del brazo de enfrente"],
    ["brazo_frente_extra", "brazo_frente", "Guante del brazo de enfrente"],
]
# Ranuras que elige el jugador y las capas que puede llenar cada una.
SLOTS = [
    ["cuerpo", "Cuerpo", True, ["cabeza", "torso", "brazo_frente", "brazo_atras", "pierna_frente", "pierna_atras"]],
    ["ojos", "Ojos", True, ["ojos"]],
    ["boca", "Boca", False, ["boca"]],
    ["pelo", "Pelo", False, ["pelo_atras", "pelo_frente"]],
    ["orejas", "Orejas", False, ["orejas"]],
    ["cola", "Cola", False, ["cola"]],
    ["camisa", "Camisa o torso", False, ["torso_ropa", "brazo_frente_ropa", "brazo_atras_ropa"]],
    ["pantalon", "Pantalón o falda", False, ["torso_ropa_abajo", "pierna_frente_ropa", "pierna_atras_ropa"]],
    ["calzado", "Calzado", False, ["calzado_frente", "calzado_atras"]],
    ["guantes", "Guantes", False, ["brazo_frente_extra", "brazo_atras_extra"]],
    ["accesorio", "Accesorio del torso", False, ["torso_extra"]],
    ["cara", "Lentes o máscara", False, ["cara_extra"]],
    ["sombrero", "Sombrero o casco", False, ["sombrero"]],
    ["capa", "Capa o alas", False, ["capa"]],
    ["arma", "Arma", False, ["arma"]],
    ["escudo", "Escudo", False, ["escudo"]],
]
TINTS = [
    ["piel", "Piel", "#f1c9a5"], ["pelo", "Pelo", "#4a3560"], ["ojos", "Ojos", "#8a55e0"],
    ["ropa", "Ropa principal", "#3d5a80"], ["ropa2", "Ropa secundaria", "#2e2e38"], ["extra", "Detalles", "#c9a227"],
]

LINE = (34, 30, 38, 255)
FILL = (238, 238, 238, 255)
SHADE = (196, 196, 196, 255)
LW = 5


def canvas():
    im = Image.new("RGBA", (W * SS, H * SS), (0, 0, 0, 0))
    return im, ImageDraw.Draw(im)


def s(v):
    return [round(x * SS) for x in v]


def ellipse(d, box, fill=FILL, line=LINE, lw=LW):
    d.ellipse(s(box), fill=fill, outline=line, width=lw * SS)


def poly(d, pts, fill=FILL, line=LINE, lw=LW):
    d.polygon([tuple(s(p)) for p in pts], fill=fill, outline=line, width=lw * SS)


def rrect(d, box, r, fill=FILL, line=LINE, lw=LW):
    d.rounded_rectangle(s(box), radius=r * SS, fill=fill, outline=line, width=lw * SS)


def capsule(d, a, b, w, fill=FILL, line=LINE, lw=LW):
    ax, ay = a
    bx, by = b
    ang = math.atan2(by - ay, bx - ax)
    nx, ny = -math.sin(ang) * w / 2, math.cos(ang) * w / 2
    for (x, y), extra in (((ax, ay), 0), ((bx, by), 0)):
        ellipse(d, [x - w / 2 - extra, y - w / 2, x + w / 2, y + w / 2], fill, line, lw)
    poly(d, [(ax + nx, ay + ny), (bx + nx, by + ny), (bx - nx, by - ny), (ax - nx, ay - ny)], fill, None, 0)
    d.line([tuple(s((ax + nx, ay + ny))), tuple(s((bx + nx, by + ny)))], fill=line, width=lw * SS)
    d.line([tuple(s((ax - nx, ay - ny))), tuple(s((bx - nx, by - ny)))], fill=line, width=lw * SS)


def save(im, piece, layer, suffix=""):
    folder = os.path.join(OUT, piece)
    os.makedirs(folder, exist_ok=True)
    name = layer + suffix + ".png"
    im.resize((W, H), Image.LANCZOS).save(os.path.join(folder, name), optimize=True)
    return piece + "/" + name


pieces = []


def piece(pid, name, slot, layers, razas=None):
    pieces.append({"id": pid, "name": name, "slot": slot, "razas": razas or [], "layers": layers})


# ---------- cuerpo humano (piel, teñible) ----------
L = []
im, d = canvas(); capsule(d, (290, 424), (304, 530), 34); ellipse(d, [286, 520, 326, 560]); L.append({"layer": "brazo_atras", "file": save(im, "cuerpo-humano", "brazo_atras"), "tint": "piel"})
im, d = canvas(); capsule(d, (278, 500), (282, 606), 40); L.append({"layer": "pierna_atras", "file": save(im, "cuerpo-humano", "pierna_atras"), "tint": "piel"})
im, d = canvas(); rrect(d, [204, 398, 308, 512], 28); L.append({"layer": "torso", "file": save(im, "cuerpo-humano", "torso"), "tint": "piel"})
im, d = canvas(); capsule(d, (236, 500), (232, 608), 42); L.append({"layer": "pierna_frente", "file": save(im, "cuerpo-humano", "pierna_frente"), "tint": "piel"})
im, d = canvas()
ellipse(d, [112, 128, 404, 418])
ellipse(d, [150, 330, 200, 360], fill=(214, 214, 214, 255), line=None, lw=0)  # rubor
ellipse(d, [306, 330, 356, 360], fill=(214, 214, 214, 255), line=None, lw=0)
L.append({"layer": "cabeza", "file": save(im, "cuerpo-humano", "cabeza"), "tint": "piel"})
im, d = canvas(); capsule(d, (224, 428), (212, 532), 36); ellipse(d, [190, 520, 234, 562]); L.append({"layer": "brazo_frente", "file": save(im, "cuerpo-humano", "brazo_frente"), "tint": "piel"})
piece("cuerpo-humano", "Cuerpo humano (provisional)", "cuerpo", L)

# ---------- ojos ----------
im, d = canvas()
for cx in (222, 314):
    ellipse(d, [cx - 22, 262, cx + 22, 330], fill=(150, 150, 150, 255))
    ellipse(d, [cx - 12, 282, cx + 12, 318], fill=(70, 70, 70, 255), line=None, lw=0)
iris = save(im, "ojos-grandes", "ojos")
im, d = canvas()
for cx in (222, 314):
    ellipse(d, [cx - 2, 270, cx + 14, 288], fill=(255, 255, 255, 255), line=None, lw=0)
glint = save(im, "ojos-grandes", "ojos", "-brillo")
piece("ojos-grandes", "Ojos grandes (provisional)", "ojos", [{"layer": "ojos", "file": iris, "tint": "ojos"}, {"layer": "ojos", "file": glint, "tint": ""}])

# ---------- boca ----------
im, d = canvas(); d.arc(s([252, 338, 290, 366]), 20, 160, fill=LINE, width=LW * SS)
piece("boca-sonrisa", "Sonrisa", "boca", [{"layer": "boca", "file": save(im, "boca-sonrisa", "boca"), "tint": ""}])

# ---------- pelo ----------
im, d = canvas(); ellipse(d, [96, 112, 420, 470]); pa = save(im, "pelo-corto", "pelo_atras")
im, d = canvas()
pts = [(110, 250), (120, 170), (170, 118), (256, 100), (340, 116), (396, 170), (408, 250), (370, 214), (344, 252), (312, 206), (276, 246), (244, 204), (206, 246), (176, 210), (142, 258)]
poly(d, pts)
pf = save(im, "pelo-corto", "pelo_frente")
piece("pelo-corto", "Pelo corto (provisional)", "pelo", [{"layer": "pelo_atras", "file": pa, "tint": "pelo"}, {"layer": "pelo_frente", "file": pf, "tint": "pelo"}])

im, d = canvas(); poly(d, [(110, 200), (150, 120), (256, 92), (362, 120), (404, 200), (430, 520), (360, 470), (300, 530), (210, 530), (150, 470), (82, 520)]); pa = save(im, "pelo-largo", "pelo_atras")
im, d = canvas(); poly(d, [(108, 270), (118, 170), (180, 112), (256, 96), (336, 112), (398, 172), (410, 300), (372, 230), (330, 200), (262, 236), (196, 204), (146, 236)]); pf = save(im, "pelo-largo", "pelo_frente")
piece("pelo-largo", "Pelo largo (provisional)", "pelo", [{"layer": "pelo_atras", "file": pa, "tint": "pelo"}, {"layer": "pelo_frente", "file": pf, "tint": "pelo"}])

# ---------- orejas y cola neko ----------
im, d = canvas(); poly(d, [(140, 190), (150, 80), (220, 140)]); poly(d, [(296, 132), (366, 74), (378, 190)])
poly(d, [(156, 170), (160, 108), (200, 142)], fill=SHADE, line=None, lw=0); poly(d, [(312, 136), (358, 98), (364, 168)], fill=SHADE, line=None, lw=0)
piece("orejas-neko", "Orejas de gato", "orejas", [{"layer": "orejas", "file": save(im, "orejas-neko", "orejas"), "tint": "pelo"}], ["Neko’s"])
im, d = canvas()
pts = [(206 - 60 * t + 30 * math.sin(t * 5), 492 - 150 * t) for t in [i / 20 for i in range(21)]]
for i in range(len(pts) - 1):
    capsule(d, pts[i], pts[i + 1], 26)
piece("cola-neko", "Cola de gato", "cola", [{"layer": "cola", "file": save(im, "cola-neko", "cola"), "tint": "pelo"}], ["Neko’s"])

# ---------- ropa ----------
L = []
im, d = canvas(); rrect(d, [196, 394, 316, 500], 26); d.line([tuple(s((256, 404))), tuple(s((256, 496)))], fill=(150, 150, 150, 255), width=4 * SS); L.append({"layer": "torso_ropa", "file": save(im, "camisa-basica", "torso_ropa"), "tint": "ropa"})
im, d = canvas(); capsule(d, (224, 428), (220, 474), 46); L.append({"layer": "brazo_frente_ropa", "file": save(im, "camisa-basica", "brazo_frente_ropa"), "tint": "ropa"})
im, d = canvas(); capsule(d, (290, 424), (294, 470), 44); L.append({"layer": "brazo_atras_ropa", "file": save(im, "camisa-basica", "brazo_atras_ropa"), "tint": "ropa"})
piece("camisa-basica", "Camisa básica (provisional)", "camisa", L)

L = []
im, d = canvas(); rrect(d, [200, 470, 312, 522], 14); L.append({"layer": "torso_ropa_abajo", "file": save(im, "pantalon-basico", "torso_ropa_abajo"), "tint": "ropa2"})
im, d = canvas(); capsule(d, (236, 500), (233, 586), 48); L.append({"layer": "pierna_frente_ropa", "file": save(im, "pantalon-basico", "pierna_frente_ropa"), "tint": "ropa2"})
im, d = canvas(); capsule(d, (278, 500), (281, 584), 46); L.append({"layer": "pierna_atras_ropa", "file": save(im, "pantalon-basico", "pierna_atras_ropa"), "tint": "ropa2"})
piece("pantalon-basico", "Pantalón básico (provisional)", "pantalon", L)

L = []
im, d = canvas(); rrect(d, [208, 582, 262, 624], 14); L.append({"layer": "calzado_frente", "file": save(im, "botas-basicas", "calzado_frente"), "tint": "extra"})
im, d = canvas(); rrect(d, [256, 580, 306, 620], 14); L.append({"layer": "calzado_atras", "file": save(im, "botas-basicas", "calzado_atras"), "tint": "extra"})
piece("botas-basicas", "Botas básicas (provisional)", "calzado", L)

# Botas Excalibur (a color, sin teñir): ejemplo de pieza ligada a un objeto.
WHITE, BLUE, GOLD = (236, 238, 248, 255), (52, 78, 170, 255), (232, 186, 60, 255)
L = []
for side, x0, x1 in (("frente", 206, 266), ("atras", 254, 308)):
    im, d = canvas()
    rrect(d, [x0 + 4, 538, x1 - 4, 600], 10, fill=WHITE)
    rrect(d, [x0 - 2, 586, x1 + 14, 626], 14, fill=BLUE)
    rrect(d, [x0 + 2, 540, x1 - 2, 556], 6, fill=GOLD)
    rrect(d, [x0 + 2, 576, x1 - 2, 590], 6, fill=GOLD)
    L.append({"layer": "calzado_" + side, "file": save(im, "botas-excalibur", "calzado_" + side), "tint": ""})
piece("botas-excalibur", "Botas Excalibur (provisional)", "calzado", L)

# ---------- arma y capa ----------
im, d = canvas()
# Hoja diagonal hacia atrás y arriba, para no tapar la cara; el empuñe queda en la mano (212, 541).
hx, hy, ang = 212, 541, math.radians(-128)
ux, uy = math.cos(ang), math.sin(ang)
px, py = -uy, ux
blade = [(hx + ux * 20 + px * 11, hy + uy * 20 + py * 11), (hx + ux * 190 + px * 11, hy + uy * 190 + py * 11), (hx + ux * 220, hy + uy * 220), (hx + ux * 190 - px * 11, hy + uy * 190 - py * 11), (hx + ux * 20 - px * 11, hy + uy * 20 - py * 11)]
poly(d, blade, fill=(230, 230, 236, 255))
poly(d, [(hx + ux * 14 + px * 32, hy + uy * 14 + py * 32), (hx + ux * 26 + px * 32, hy + uy * 26 + py * 32), (hx + ux * 26 - px * 32, hy + uy * 26 - py * 32), (hx + ux * 14 - px * 32, hy + uy * 14 - py * 32)], fill=(180, 140, 70, 255))
piece("espada-simple", "Espada simple (provisional)", "arma", [{"layer": "arma", "file": save(im, "espada-simple", "arma"), "tint": ""}])
im, d = canvas(); poly(d, [(214, 404), (300, 404), (340, 600), (256, 586), (172, 600)])
piece("capa-viaje", "Capa de viaje (provisional)", "capa", [{"layer": "capa", "file": save(im, "capa-viaje", "capa"), "tint": "ropa"}])

kit = {
    "version": 1,
    "size": [W, H],
    "ground": 620,
    "note": "Juego de piezas PROVISIONAL generado por scripts/chibi-provisional.py. Ver docs/CHIBI.md.",
    "bones": BONES,
    "layers": [{"key": k, "bone": b, "label": l} for k, b, l in LAYERS],
    "slots": [{"key": k, "label": l, "required": r, "layers": ls} for k, l, r, ls in SLOTS],
    "tints": [{"key": k, "label": l, "default": c} for k, l, c in TINTS],
    "default": {"cuerpo": "cuerpo-humano", "ojos": "ojos-grandes", "boca": "boca-sonrisa", "pelo": "pelo-corto", "camisa": "camisa-basica", "pantalon": "pantalon-basico", "calzado": "botas-basicas"},
    "pieces": pieces,
}
with open(os.path.join(OUT, "kit.json"), "w", encoding="utf-8") as f:
    json.dump(kit, f, ensure_ascii=False, indent=1)
print(len(pieces), "piezas en", OUT)
