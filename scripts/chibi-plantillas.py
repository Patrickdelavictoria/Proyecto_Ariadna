"""Genera las plantillas para dibujar los chibis en Clip Studio Paint (u otro programa que abra PSD).

Uso:  python3 scripts/chibi-plantillas.py CARPETA_DE_SALIDA
Necesita: pip install pillow psd-tools numpy

Crea:
  plantilla-chibi.psd    lienzo de 1024 × 1280 con la guía, la referencia y una capa vacía por cada capa del chibi
  guia-esqueleto.png     la guía con los puntos de giro, el orden de capas y las ranuras
  plantilla-jefe.png     tira de 6 cuadros para animaciones dibujadas de jefes
  ejemplo-capas/         las piezas provisionales exportadas, para ver cómo se nombran y se recortan
"""
import json
import os
import shutil
import sys

import numpy as np
from PIL import Image, ImageChops, ImageDraw, ImageFont
from psd_tools import PSDImage
from psd_tools.api.layers import PixelLayer

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, "plantillas-chibi")
KIT = json.load(open(os.path.join(ROOT, "media", "chibi", "kit.json"), encoding="utf-8"))
SC = 2  # se dibuja al doble del tamaño lógico (512 × 640 → 1024 × 1280)
W, H = KIT["size"][0] * SC, KIT["size"][1] * SC
GROUND = KIT["ground"] * SC
FONT = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"
BOLD = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
f = lambda size, bold=False: ImageFont.truetype(BOLD if bold else FONT, size)
COLORS = {"piel": "#f1c9a5", "pelo": "#6b4a8a", "ojos": "#8a55e0", "ropa": "#3d5a80", "ropa2": "#2e2e38", "extra": "#c9a227"}
BONE_COLORS = {"raiz": "#ffffff", "cuerpo": "#ff5a5a", "cabeza": "#ffd23f", "brazo_frente": "#3fd0ff", "brazo_atras": "#3f8bff", "pierna_frente": "#5fe08a", "pierna_atras": "#2fa860", "cola": "#ff8ad8"}
os.makedirs(OUT, exist_ok=True)


def tint(im, color):
    c = Image.new("RGBA", im.size, color)
    m = ImageChops.multiply(im, c)
    m.putalpha(im.getchannel("A"))
    return m


def reference():
    """El chibi provisional completo (pelo corto, ropa básica), al doble de tamaño."""
    order = {l["key"]: i for i, l in enumerate(KIT["layers"])}
    pieces = {p["id"]: p for p in KIT["pieces"]}
    draws = []
    for pid in KIT["default"].values():
        for l in pieces[pid]["layers"]:
            draws.append((order[l["layer"]], l))
    out = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    for _, l in sorted(draws, key=lambda x: x[0]):
        im = Image.open(os.path.join(ROOT, "media", "chibi", l["file"])).convert("RGBA").resize((W, H), Image.LANCZOS)
        if l["tint"]:
            im = tint(im, COLORS[l["tint"]])
        out.alpha_composite(im)
    return out


def guide_layer():
    """Líneas de guía: suelo, centro, cuadrícula, cabeza y puntos de giro de cada hueso."""
    g = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(g)
    for x in range(0, W, 64):
        d.line([(x, 0), (x, H)], fill=(120, 160, 255, 40), width=1)
    for y in range(0, H, 64):
        d.line([(0, y), (W, y)], fill=(120, 160, 255, 40), width=1)
    d.line([(W // 2, 0), (W // 2, H)], fill=(120, 160, 255, 140), width=2)
    d.line([(0, GROUND), (W, GROUND)], fill=(255, 80, 80, 220), width=4)
    d.text((16, GROUND + 8), "SUELO: los pies tocan esta línea", font=f(26, True), fill=(255, 90, 90, 255))
    d.ellipse([112 * SC, 128 * SC, 404 * SC, 418 * SC], outline=(255, 210, 63, 150), width=3)
    d.text((112 * SC, 118 * SC - 34), "Cabeza (guía)", font=f(24), fill=(255, 210, 63, 220))
    for name, b in KIT["bones"].items():
        x, y = b["pivot"][0] * SC, b["pivot"][1] * SC
        col = BONE_COLORS.get(name, "#fff")
        if b["parent"]:
            px, py = KIT["bones"][b["parent"]]["pivot"]
            d.line([(px * SC, py * SC), (x, y)], fill=col, width=3)
        d.ellipse([x - 12, y - 12, x + 12, y + 12], outline=col, width=5)
        d.line([(x - 18, y), (x + 18, y)], fill=col, width=2)
        d.line([(x, y - 18), (x, y + 18)], fill=col, width=2)
    return g


def label_layer():
    """Nombre y coordenadas de cada punto de giro, en los márgenes y con una línea hasta el punto."""
    g = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(g)
    spots = {"cola": ("l", 900), "brazo_frente": ("l", 820), "pierna_frente": ("l", 1010), "cabeza": ("r", 740), "brazo_atras": ("r", 820), "cuerpo": ("r", 900), "pierna_atras": ("r", 1010), "raiz": ("r", 1180)}
    font = f(22, True)
    for name, b in KIT["bones"].items():
        side, ty = spots.get(name, ("r", 60))
        x, y = b["pivot"][0] * SC, b["pivot"][1] * SC
        text = f"{name} ({b['pivot'][0] * SC}, {b['pivot'][1] * SC})"
        tw = d.textlength(text, font=font)
        tx = 16 if side == "l" else W - tw - 16
        col = BONE_COLORS.get(name, "#fff")
        end = (tx + tw + 6, ty + 13) if side == "l" else (tx - 6, ty + 13)
        d.line([end, (x, y)], fill=col, width=2)
        d.text((tx, ty), text, font=font, fill=col, stroke_width=3, stroke_fill=(0, 0, 0, 255))
    return g


# ---------- PSD ----------
ref = reference()
ref_faint = ref.copy()
ref_faint.putalpha(ref.getchannel("A").point(lambda v: v * 35 // 100))
psd = PSDImage.new("RGBA", (W, H))
def add(im, name, visible=True):
    layer = PixelLayer.frompil(im, psd, name)
    layer.visible = visible
    psd.append(layer)
# En el PSD se agregan de abajo hacia arriba, igual que el orden del chibi.
add(Image.new("RGBA", (W, H), (58, 56, 66, 255)), "FONDO (ocultar al exportar)")
add(ref_faint, "REFERENCIA provisional (ocultar al exportar)")
blank = Image.new("RGBA", (W, H), (0, 0, 0, 0))
for l in KIT["layers"]:
    add(blank, l["key"])
add(guide_layer(), "GUIA - huesos y suelo (ocultar al exportar)")
add(label_layer(), "GUIA - textos (ocultar al exportar)")
psd.save(os.path.join(OUT, "plantilla-chibi.psd"))

# ---------- guía en PNG ----------
side = 900
g = Image.new("RGBA", (W + side, H), (30, 29, 36, 255))
g.alpha_composite(ref, (0, 0))
g.alpha_composite(guide_layer(), (0, 0))
g.alpha_composite(label_layer(), (0, 0))
d = ImageDraw.Draw(g)
x0, y = W + 40, 36
d.text((x0, y), "Chibi de Ariadna · guía", font=f(40, True), fill="#f3cf64"); y += 62
d.text((x0, y), f"Lienzo: {W} × {H} px (o {KIT['size'][0]} × {KIT['size'][1]}). Mira a la derecha.", font=f(24), fill="#eee"); y += 36
d.text((x0, y), "Cada capa es un PNG del lienzo completo, fondo transparente.", font=f(24), fill="#eee"); y += 36
d.text((x0, y), "Gris = se tiñe con el color que elige el jugador.", font=f(24), fill="#eee"); y += 52
d.text((x0, y), "Orden de capas (de atrás hacia adelante):", font=f(28, True), fill="#f3cf64"); y += 44
for i, l in enumerate(KIT["layers"], 1):
    col = BONE_COLORS.get(l["bone"], "#fff")
    d.text((x0, y), f"{i:>2}. {l['key']}", font=f(21, True), fill=col)
    d.text((x0 + 300, y), l["label"], font=f(20), fill="#ddd")
    y += 31
g.convert("RGB").save(os.path.join(OUT, "guia-esqueleto.png"), optimize=True)

# ---------- tira para jefes ----------
FW, FH, N = 512, 512, 6
strip = Image.new("RGBA", (FW * N, FH + 70), (36, 34, 42, 255))
d = ImageDraw.Draw(strip)
for i in range(N):
    x = i * FW
    d.rectangle([x, 0, x + FW - 1, FH - 1], outline=(243, 207, 100, 255), width=3)
    d.line([(x, FH - 40), (x + FW, FH - 40)], fill=(255, 80, 80, 220), width=3)
    d.line([(x + FW // 2, 0), (x + FW // 2, FH)], fill=(120, 160, 255, 120), width=2)
    d.text((x + 14, 10), f"Cuadro {i + 1}", font=f(26, True), fill=(243, 207, 100, 255))
d.text((14, FH + 16), "Tira de animación de jefe: 6 cuadros de 512 × 512 en fila. Pies en la línea roja, cuerpo centrado en la azul, mirando a la IZQUIERDA. Una tira por animación (quieto, ataque, magia, golpe, esquiva, caer).", font=f(20), fill="#eee")
strip.convert("RGB").save(os.path.join(OUT, "plantilla-jefe.png"), optimize=True)

# ---------- ejemplos ----------
ex = os.path.join(OUT, "ejemplo-capas")
shutil.rmtree(ex, ignore_errors=True)
shutil.copytree(os.path.join(ROOT, "media", "chibi"), ex, ignore=shutil.ignore_patterns("kit.json"))
print("Plantillas en", OUT)
