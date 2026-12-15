"""Genera el juego de piezas PROVISIONAL en pixel art (48 × 48, 4 direcciones) y media/chibi/kit.json.

Sirve para que el sistema funcione mientras se dibuja el arte de verdad, y como referencia de
posición. Cada pieza es una hoja de 3 columnas: 4 filas para caminar (como RPG Maker: abajo,
izquierda, derecha, arriba) y 4 filas opcionales de pelea; ver docs/CHIBI.md.

Uso:  python3 scripts/chibi-provisional.py
"""
import colorsys
import json
import os
import shutil

from PIL import Image, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "media", "chibi")
F = 48            # tamaño del cuadro
COLS, ROWS = 3, 8
FOOT = (24, 45)   # punto donde el personaje toca el suelo dentro del cuadro

# ---------- hoja: qué hay en cada fila y columna ----------
# Orden de RPG Maker MV/MZ: abajo, izquierda, derecha, arriba; 3 cuadros (paso, de pie, paso).
DIRS = {"abajo": 0, "izquierda": 1, "derecha": 2, "arriba": 3}
ANIMS = {
    "quieto": {"dir": True, "seq": [1], "fps": 1, "loop": True, "label": "Quieto"},
    "caminar": {"dir": True, "seq": [0, 1, 2, 1], "fps": 6, "loop": True, "label": "Caminar"},
    # Filas de pelea (opcionales): si la hoja del cuerpo no las trae, el juego anima el cuadro «de pie» mirando a la derecha.
    "ataque": {"row": 4, "seq": [0, 1, 2], "fps": 8, "optional": True, "label": "Ataque"},
    "magia": {"row": 5, "seq": [0, 1, 2], "fps": 6, "optional": True, "label": "Magia"},
    "golpe": {"row": 6, "seq": [0], "fps": 6, "optional": True, "label": "Recibe golpe"},
    "esquiva": {"row": 6, "seq": [1], "fps": 6, "optional": True, "label": "Esquiva"},
    "caer": {"row": 6, "seq": [0, 2], "fps": 4, "optional": True, "label": "Cae (el último cuadro se queda)"},
    "victoria": {"row": 7, "seq": [0, 1, 2, 1], "fps": 6, "loop": True, "optional": True, "label": "Victoria"},
}

# ---------- capas (de atrás hacia adelante) y ranuras ----------
LAYERS = [
    ["cola", "Cola (detrás del cuerpo)"], ["capa_atras", "Capa o alas, detrás"], ["pelo_atras", "Pelo largo, detrás"],
    ["arma_atras", "Arma detrás del cuerpo (mirando arriba)"], ["escudo_atras", "Escudo detrás del cuerpo"],
    ["cuerpo", "Cuerpo y piel"], ["cara", "Ojos y boca"], ["calzado", "Calzado"], ["pantalon", "Pantalón o falda"],
    ["camisa", "Camisa o armadura"], ["guantes", "Guantes"], ["accesorio", "Cinturón o collar"], ["orejas", "Orejas de raza"],
    ["pelo", "Pelo"], ["lentes", "Lentes o máscara"], ["sombrero", "Sombrero o casco"], ["cola_frente", "Cola, delante (mirando arriba)"],
    ["capa_frente", "Capa o alas, delante (mirando arriba)"], ["escudo", "Escudo"], ["arma", "Arma"],
]
SLOTS = [
    ["cuerpo", "Cuerpo", True, ["cuerpo"]], ["cara", "Ojos y cara", False, ["cara"]], ["pelo", "Pelo", False, ["pelo_atras", "pelo"]],
    ["orejas", "Orejas", False, ["orejas"]], ["cola", "Cola", False, ["cola", "cola_frente"]], ["camisa", "Camisa o torso", False, ["camisa"]],
    ["pantalon", "Pantalón o falda", False, ["pantalon"]], ["calzado", "Calzado", False, ["calzado"]], ["guantes", "Guantes", False, ["guantes"]],
    ["accesorio", "Accesorio", False, ["accesorio"]], ["lentes", "Lentes o máscara", False, ["lentes"]], ["sombrero", "Sombrero o casco", False, ["sombrero"]],
    ["capa", "Capa o alas", False, ["capa_atras", "capa_frente"]], ["arma", "Arma", False, ["arma_atras", "arma"]], ["escudo", "Escudo", False, ["escudo_atras", "escudo"]],
]


# ---------- paletas ----------
def ramp(hex_mid, n=4, spread=(0.42, 0.22, 0, -0.22)):
    """Rampa de oscuro a claro a partir del tono medio."""
    r, g, b = (int(hex_mid[i:i + 2], 16) / 255 for i in (1, 3, 5))
    h, l, s = colorsys.rgb_to_hls(r, g, b)
    out = []
    for d in spread[:n] if n == 4 else (0.32, 0, -0.24):
        hue = (h + (0.012 if d > 0 else -0.006 if d < 0 else 0)) % 1  # sombras un poco más cálidas
        ll = max(0.04, min(0.95, l - d * (l if d > 0 else (1 - l))))
        rr, gg, bb = colorsys.hls_to_rgb(hue, ll, min(1, s * (0.9 if d > 0.3 else 1.0 if d > 0 else 0.92)))
        out.append("#%02x%02x%02x" % (round(rr * 255), round(gg * 255), round(bb * 255)))
    return out


CHANNELS = [
    ["piel", "Piel", 4, [["clara", "Clara", "#e8a97e"], ["media", "Media", "#c98856"], ["morena", "Morena", "#9a6038"], ["oscura", "Oscura", "#6b3e24"], ["palida", "Pálida", "#f2cfb5"], ["verde", "Verde", "#7fb069"], ["azul", "Azul", "#6f8fc9"], ["gris", "Gris metal", "#8d939c"]]],
    ["pelo", "Pelo", 4, [["morado", "Morado", "#6d4aa0"], ["negro", "Negro", "#3a3346"], ["castano", "Castaño", "#7a4a2b"], ["rubio", "Rubio", "#d8b04c"], ["rojo", "Rojo", "#b8402f"], ["blanco", "Blanco", "#d9d6e0"], ["rosa", "Rosa", "#e07aa8"], ["azul", "Azul", "#3f7fc4"], ["verde", "Verde", "#4f9a5a"]]],
    ["ojos", "Ojos", 3, [["violeta", "Violeta", "#8a55e0"], ["cafe", "Café", "#7a4a2b"], ["azul", "Azul", "#3f8fd9"], ["verde", "Verde", "#3fa55a"], ["ambar", "Ámbar", "#e0a030"], ["rojo", "Rojo", "#d23c3c"], ["gris", "Gris", "#8c8c99"]]],
    ["ropa", "Ropa principal", 4, [["azul", "Azul", "#3d66a3"], ["rojo", "Rojo", "#a33d4a"], ["verde", "Verde", "#3d8a5a"], ["morado", "Morado", "#6d4aa0"], ["negro", "Negro", "#3b3a45"], ["blanco", "Blanco", "#c9c6d2"], ["naranja", "Naranja", "#c9702f"], ["amarillo", "Amarillo", "#c9a227"]]],
    ["ropa2", "Ropa secundaria", 4, [["gris", "Gris oscuro", "#4b4659"], ["cafe", "Café", "#6e4a30"], ["azul", "Azul marino", "#2f3d66"], ["negro", "Negro", "#2a2830"], ["beige", "Beige", "#a8936e"], ["rojo", "Vino", "#6b2a33"]]],
    ["extra", "Detalles", 4, [["dorado", "Dorado", "#c9952a"], ["plata", "Plata", "#9aa3b0"], ["cobre", "Cobre", "#b0623a"], ["negro", "Negro", "#3a3640"], ["verde", "Jade", "#3fa57a"]]],
]
PALETTES = {}
KEYS = {}
for key, label, n, presets in CHANNELS:
    PALETTES[key] = {"label": label, "presets": [{"id": pid, "name": name, "colors": ramp(mid, n)} for pid, name, mid in presets]}
    KEYS[key] = PALETTES[key]["presets"][0]["colors"]  # la primera paleta de cada canal son los colores clave
allkeys = [c for v in KEYS.values() for c in v]
assert len(allkeys) == len(set(allkeys)), "Hay colores clave repetidos entre canales"
OUTLINE = "#1a1420"
WHITE = "#f4f1ea"
STEEL = ["#4a5060", "#8e96a6", "#d0d6e0"]
WOOD = ["#5a3a22", "#8a5a34"]
assert not set(STEEL + WOOD + [OUTLINE, WHITE]) & set(allkeys)


def k(ch, i):
    return KEYS[ch][i]


# ---------- poses ----------
def pose_for(row, col):
    p = {"dir": "abajo", "bob": 0, "legs": (0, 0), "arm": "side", "dx": 0, "dy": 0, "eyes": "open", "lying": False, "spark": False}
    if row < 4:
        p["dir"] = ["abajo", "derecha", "derecha", "arriba"][row]  # la izquierda se dibuja como derecha y se voltea
        p["legs"] = [(-2, 2), (0, 0), (2, -2)][col]
        p["bob"] = [-1, 0, -1][col]
        return p
    p["dir"] = "derecha"
    if row == 4:
        p["arm"] = ["back", "forward", "side"][col]
        p["dx"] = [-1, 2, 1][col]
        p["legs"] = [(-1, 1), (2, -2), (1, -1)][col]
    elif row == 5:
        p["arm"] = ["side", "up", "up"][col]
        p["bob"] = [0, -1, -2][col]
        p["spark"] = col > 0
    elif row == 6:
        p.update([dict(dx=-2, eyes="closed"), dict(dx=-3, dy=-4, legs=(-2, 2)), dict(lying=True, eyes="closed")][col])
    else:
        p.update(arm="up", bob=[0, -2, 0][col])
    return p


# ---------- dibujo de un cuadro ----------
class Px:
    def __init__(self, img, ox, oy, p):
        self.d = ImageDraw.Draw(img)
        self.ox, self.oy, self.p = ox, oy, p

    def rect(self, x0, y0, x1, y1, fill, outline=True, upper=True):
        """Rectángulo en coordenadas del cuadro; upper=True aplica el balanceo del torso."""
        dy = self.p["dy"] + (self.p["bob"] if upper else 0)
        dx = self.p["dx"]
        box = [self.ox + x0 + dx, self.oy + y0 + dy, self.ox + x1 + dx, self.oy + y1 + dy]
        if outline:
            self.d.rectangle(box, fill=OUTLINE)
            if x1 - x0 >= 2 and y1 - y0 >= 2:
                self.d.rectangle([box[0] + 1, box[1] + 1, box[2] - 1, box[3] - 1], fill=fill)
        else:
            self.d.rectangle(box, fill=fill)

    def px(self, x, y, color, upper=True):
        dy = self.p["dy"] + (self.p["bob"] if upper else 0)
        self.d.point((self.ox + x + self.p["dx"], self.oy + y + dy), fill=color)


def legs_rects(p):
    a, b = p["legs"]
    if p["dir"] == "derecha":
        return [(21 + a, 36, 24 + a, 44, "atras"), (24 + b, 36, 27 + b, 44, "frente")]
    return [(19, 36 + min(0, a), 22, 44 + min(0, a) , "izq"), (25, 36 + min(0, b), 28, 44 + min(0, b), "der")]


def arm_rects(p):
    """Brazos: (x0, y0, x1, y1, cuál)."""
    if p["dir"] != "derecha":
        if p["arm"] == "up":
            return [(15, 18, 17, 27, "izq"), (30, 18, 32, 27, "der")]
        return [(15, 27, 17, 34, "izq"), (30, 27, 32, 34, "der")]
    return {"side": [(23, 27, 26, 34, "frente")], "back": [(18, 27, 21, 33, "frente")], "forward": [(25, 28, 33, 31, "frente")], "up": [(23, 17, 26, 27, "frente")]}[p["arm"]]


def hand_of(p):
    r = arm_rects(p)[-1]
    if p["dir"] == "derecha" and p["arm"] == "forward":
        return (r[2], r[1] + 1)
    if p["arm"] == "up":
        return (r[0] + 1, r[1])
    return (r[0] + 1, r[3])


def draw_piece(piece, layer, img, ox, oy, p):
    g = Px(img, ox, oy, p)
    d = p["dir"]
    if piece == "cuerpo-humano" and layer == "cuerpo":
        for x0, y0, x1, y1, _ in legs_rects(p):
            g.rect(x0, y0, x1, y1, k("piel", 1), upper=False)
        g.rect(18 if d != "derecha" else 19, 26, 29 if d != "derecha" else 28, 37, k("piel", 2))
        g.rect(13, 9, 34, 27, k("piel", 2))
        g.rect(15, 11, 32, 13, k("piel", 3), outline=False)
        if d == "abajo":
            g.rect(16, 22, 17, 23, k("piel", 1), outline=False)
            g.rect(30, 22, 31, 23, k("piel", 1), outline=False)
        for x0, y0, x1, y1, _ in arm_rects(p):
            g.rect(x0, y0, x1, y1, k("piel", 2))
    elif piece == "cara-basica" and layer == "cara":
        if d == "arriba":
            return
        closed = p["eyes"] == "closed"
        eyes = [(18, 17), (27, 17)] if d == "abajo" else [(27, 17)]
        for ex, ey in eyes:
            if closed:
                g.rect(ex, ey + 3, ex + 3, ey + 3, OUTLINE, outline=False)
            else:
                g.rect(ex, ey, ex + 3, ey + 4, OUTLINE, outline=False)
                g.rect(ex + 1, ey + 1, ex + 2, ey + 4, k("ojos", 1), outline=False)
                g.px(ex + 1, ey + 1, WHITE)
                g.px(ex + 2, ey + 4, k("ojos", 2))
        mx = 23 if d == "abajo" else 30
        g.rect(mx, 23, mx + 1, 23, OUTLINE, outline=False)
    elif piece in ("pelo-corto", "pelo-largo"):
        long = piece == "pelo-largo"
        if layer == "pelo_atras" and long and d != "arriba":
            g.rect(12 if d == "abajo" else 12, 14, 35 if d == "abajo" else 24, 35, k("pelo", 1))
        if layer == "pelo":
            if d == "arriba":
                g.rect(12, 7, 35, 27 if not long else 35, k("pelo", 2))
                g.rect(14, 9, 33, 10, k("pelo", 3), outline=False)
            elif d == "abajo":
                g.rect(12, 7, 35, 16, k("pelo", 2))
                g.rect(12, 14, 15, 24 if not long else 30, k("pelo", 2))
                g.rect(32, 14, 35, 24 if not long else 30, k("pelo", 2))
                for x in (17, 22, 27):
                    g.rect(x, 16, x + 3, 17, k("pelo", 2), outline=False)
                g.rect(15, 9, 26, 10, k("pelo", 3), outline=False)
            else:
                g.rect(12, 7, 35, 15, k("pelo", 2))
                g.rect(12, 13, 22, 24 if not long else 30, k("pelo", 2))
                g.rect(30, 15, 34, 17, k("pelo", 2), outline=False)
                g.rect(16, 9, 30, 10, k("pelo", 3), outline=False)
    elif piece == "orejas-neko" and layer == "orejas":
        spots = [(13, 2), (29, 2)] if d != "derecha" else [(17, 2), (25, 3)]
        for x, y in spots:
            g.rect(x, y + 3, x + 5, y + 7, k("pelo", 2))
            g.rect(x + 1, y + 1, x + 4, y + 3, k("pelo", 2))
            g.rect(x + 2, y, x + 3, y, OUTLINE, outline=False)
            if d != "arriba":
                g.rect(x + 2, y + 4, x + 3, y + 6, k("piel", 3), outline=False)
    elif piece == "cola-neko":
        want = "cola_frente" if d == "arriba" else "cola"
        if layer == want:
            if d == "derecha":
                g.rect(11, 30, 19, 33, k("pelo", 2))
                g.rect(9, 24, 12, 32, k("pelo", 2))
            else:
                g.rect(31, 31, 38, 34, k("pelo", 2))
                g.rect(36, 24, 39, 33, k("pelo", 2))
    elif piece == "camisa-basica" and layer == "camisa":
        g.rect(17 if d != "derecha" else 18, 26, 30 if d != "derecha" else 29, 37, k("ropa", 2))
        g.rect(19 if d != "derecha" else 20, 27, 28 if d != "derecha" else 27, 28, k("ropa", 3), outline=False)
        if d == "abajo":
            g.rect(23, 28, 24, 36, k("ropa", 1), outline=False)
        for x0, y0, x1, y1, _ in arm_rects(p):
            if p["arm"] == "forward" and d == "derecha":
                g.rect(x0, y0, x0 + 4, y1, k("ropa", 2))
            elif p["arm"] == "up":
                g.rect(x0, y1 - 4, x1, y1, k("ropa", 2))
            else:
                g.rect(x0, y0, x1, y0 + 4, k("ropa", 2))
    elif piece == "pantalon-basico" and layer == "pantalon":
        g.rect(18 if d != "derecha" else 19, 34, 29 if d != "derecha" else 28, 38, k("ropa2", 2))
        for x0, y0, x1, y1, _ in legs_rects(p):
            g.rect(x0, y0 + 1, x1, y1 - 3, k("ropa2", 2), upper=False)
    elif piece in ("botas-basicas", "botas-excalibur") and layer == "calzado":
        exc = piece == "botas-excalibur"
        for x0, y0, x1, y1, _ in legs_rects(p):
            top = y1 - (6 if exc else 3)
            fwd = 2 if d == "derecha" else 0
            g.rect(x0 - (0 if d == "derecha" else 1), top, x1 + fwd, y1 + 1, "#3550b0" if exc else k("extra", 1), upper=False)
            if exc:
                g.rect(x0, top - 2, x1, top, "#e9ecf4", upper=False)
                g.rect(x0 + 1, top + 1, x1 - 1, top + 1, "#f0c040", outline=False, upper=False)
            else:
                g.rect(x0, top + 1, x1 - 1, top + 1, k("extra", 2), outline=False, upper=False)
    elif piece == "espada-simple":
        hx, hy = hand_of(p)
        if d == "arriba":
            if layer == "arma_atras":
                g.rect(32, 14, 34, 30, STEEL[1])
                g.rect(30, 29, 36, 30, WOOD[1])
            return
        if layer != "arma":
            return
        if d == "abajo":
            g.rect(31, 24, 33, 40, STEEL[1])
            g.rect(32, 25, 32, 38, STEEL[2], outline=False)
            g.rect(29, 33, 35, 34, WOOD[1])
        elif p["arm"] == "forward":
            g.rect(hx, hy - 1, hx + 13, hy + 1, STEEL[1])
            g.rect(hx + 1, hy, hx + 12, hy, STEEL[2], outline=False)
            g.rect(hx - 1, hy - 3, hx, hy + 3, WOOD[1])
        elif p["arm"] == "back":
            g.rect(hx - 9, hy - 13, hx - 7, hy - 1, STEEL[1])
            g.rect(hx - 10, hy - 1, hx - 5, hy, WOOD[1])
        else:
            g.rect(hx, hy - 15, hx + 2, hy, STEEL[1])
            g.rect(hx + 1, hy - 14, hx + 1, hy - 2, STEEL[2], outline=False)
            g.rect(hx - 2, hy - 2, hx + 4, hy - 1, WOOD[1])
    elif piece == "capa-viaje":
        want = "capa_frente" if d == "arriba" else "capa_atras"
        if layer == want:
            if d == "derecha":
                g.rect(14, 26, 23, 40, k("ropa", 1))
            else:
                g.rect(16, 26, 31, 41, k("ropa", 1 if d == "abajo" else 2))
    if layer == "cuerpo" and piece == "cuerpo-humano" and p["spark"]:
        sx, sy = hand_of(p)
        for dx, dy in ((0, -3), (-2, -1), (2, -1), (0, -5)):
            g.px(sx + dx, sy + dy, "#bfe8ff")


PIECES = [
    ["cuerpo-humano", "Cuerpo humano (provisional)", "cuerpo", ["cuerpo"], []],
    ["cara-basica", "Cara básica (provisional)", "cara", ["cara"], []],
    ["pelo-corto", "Pelo corto (provisional)", "pelo", ["pelo"], []],
    ["pelo-largo", "Pelo largo (provisional)", "pelo", ["pelo_atras", "pelo"], []],
    ["orejas-neko", "Orejas de gato", "orejas", ["orejas"], ["Neko’s"]],
    ["cola-neko", "Cola de gato", "cola", ["cola", "cola_frente"], ["Neko’s"]],
    ["camisa-basica", "Camisa básica (provisional)", "camisa", ["camisa"], []],
    ["pantalon-basico", "Pantalón básico (provisional)", "pantalon", ["pantalon"], []],
    ["botas-basicas", "Botas básicas (provisional)", "calzado", ["calzado"], []],
    ["botas-excalibur", "Botas Excalibur (provisional)", "calzado", ["calzado"], []],
    ["espada-simple", "Espada simple (provisional)", "arma", ["arma_atras", "arma"], []],
    ["capa-viaje", "Capa de viaje (provisional)", "capa", ["capa_atras", "capa_frente"], []],
]


def sheet(piece, layer):
    img = Image.new("RGBA", (F * COLS, F * ROWS), (0, 0, 0, 0))
    for row in range(ROWS):
        for col in range(COLS):
            p = pose_for(row, col)
            if not p:
                continue
            if p["lying"]:
                tmp = Image.new("RGBA", (F, F), (0, 0, 0, 0))
                q = dict(p, lying=False)
                draw_piece(piece, layer, tmp, 0, 0, q)
                tmp = tmp.rotate(90, expand=False)  # cae hacia atrás: la cabeza queda a la izquierda
                # mismo desplazamiento para todas las capas, para que sigan alineadas: el cuerpo queda en el suelo
                tmp = tmp.transform(tmp.size, Image.AFFINE, (1, 0, 0, 0, 1, -10))
                img.alpha_composite(tmp, (col * F, row * F))
            elif row == 1:
                tmp = Image.new("RGBA", (F, F), (0, 0, 0, 0))
                draw_piece(piece, layer, tmp, 0, 0, p)
                img.alpha_composite(tmp.transpose(Image.FLIP_LEFT_RIGHT), (col * F, row * F))
            else:
                draw_piece(piece, layer, img, col * F, row * F, p)
    return img


if os.path.isdir(OUT):
    for name in os.listdir(OUT):
        full = os.path.join(OUT, name)
        if os.path.isdir(full):
            shutil.rmtree(full)
os.makedirs(OUT, exist_ok=True)
pieces = []
for pid, name, slot, layers, razas in PIECES:
    files = []
    for layer in layers:
        im = sheet(pid, layer)
        if not im.getbbox():
            continue
        os.makedirs(os.path.join(OUT, pid), exist_ok=True)
        im.save(os.path.join(OUT, pid, layer + ".png"), optimize=True)
        files.append({"layer": layer, "file": pid + "/" + layer + ".png"})
    pieces.append({"id": pid, "name": name, "slot": slot, "razas": razas, "layers": files})

# ---------- arte de personajes (no provisional) ----------
# Hojas dibujadas que viven en lore/sprites/<pieza>/<capa>.png; se copian a media/chibi tal cual.
ART = [
    ["dranx", "Dranx (Morfeus) · sprite completo", "cuerpo", ["Tora"], ["cuerpo"]],
    ["vincere", "Vincere (Patrick) · sprite completo", "cuerpo", ["Ex-Machina"], ["cuerpo"]],
    ["sakury", "Sakury (Sofy) · sprite completo", "cuerpo", ["Ninfa"], ["cuerpo"]],
    ["shiro-lin", "Shiro Lin (Diana) · sprite completo", "cuerpo", ["Buki"], ["cuerpo"]],
]
for pid, name, slot, razas, layers in ART:
    os.makedirs(os.path.join(OUT, pid), exist_ok=True)
    files = []
    for layer in layers:
        shutil.copyfile(os.path.join(ROOT, "lore", "sprites", pid, layer + ".png"), os.path.join(OUT, pid, layer + ".png"))
        files.append({"layer": layer, "file": pid + "/" + layer + ".png"})
    pieces.append({"id": pid, "name": name, "slot": slot, "razas": razas, "layers": files})

kit = {
    "version": 2,
    "style": "pixel",
    "note": "Juego de piezas PROVISIONAL generado por scripts/chibi-provisional.py. Guía: docs/CHIBI.md.",
    "frame": [F, F], "cols": COLS, "rows": ROWS, "foot": list(FOOT),
    "dirs": DIRS, "izquierda": "dibujada",
    "anims": ANIMS,
    "layers": [{"key": k_, "label": l} for k_, l in LAYERS],
    "slots": [{"key": k_, "label": l, "required": r, "layers": ls} for k_, l, r, ls in SLOTS],
    "outline": OUTLINE,
    "palettes": PALETTES,
    "default": {"parts": {"cuerpo": "cuerpo-humano", "cara": "cara-basica", "pelo": "pelo-corto", "camisa": "camisa-basica", "pantalon": "pantalon-basico", "calzado": "botas-basicas"},
                "colors": {c: PALETTES[c]["presets"][0]["id"] for c in PALETTES}},
    "pieces": pieces,
}
with open(os.path.join(OUT, "kit.json"), "w", encoding="utf-8") as fh:
    json.dump(kit, fh, ensure_ascii=False, indent=1)
print(len(pieces), "piezas en", OUT)
