"""Genera las plantillas para dibujar los chibis en pixel art en Clip Studio Paint (u otro programa que abra PSD).

Uso:  python3 scripts/chibi-plantillas.py CARPETA_DE_SALIDA
Necesita: pip install pillow psd-tools

Crea:
  plantilla-hoja.psd     hoja de 144 × 816 (3 × 17 cuadros de 48 × 48) con una capa vacía por cada capa del chibi,
                         la cuadrícula, los puntos de apoyo y una referencia transparente
  guia-hoja.png          la hoja ampliada ×4 con qué va en cada fila y columna, y el orden de capas
  paleta-clave.png       los colores clave de cada canal (para tomarlos con el cuentagotas)
  plantilla-jefe.psd     tira de 6 cuadros de 96 × 96 para animaciones de jefes
  ejemplo-capas/         las piezas provisionales, para ver cómo se ve una hoja terminada
"""
import json
import os
import shutil
import sys

from PIL import Image, ImageDraw, ImageFont
from psd_tools import PSDImage
from psd_tools.api.layers import PixelLayer

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, "plantillas-chibi")
KIT = json.load(open(os.path.join(ROOT, "media", "chibi", "kit.json"), encoding="utf-8"))
FW, FH = KIT["frame"]
COLS, ROWS = KIT["cols"], KIT["rows"]
W, H = FW * COLS, FH * ROWS
FOOT = KIT["foot"]
FONT = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"
BOLD = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
f = lambda size, bold=False: ImageFont.truetype(BOLD if bold else FONT, size)
os.makedirs(OUT, exist_ok=True)


def cell_label(row, col):
    """Qué va en cada cuadro de la hoja."""
    names = {v: k for k, v in KIT["dirs"].items()}
    found = []
    for name, a in KIT["anims"].items():
        if name=="nivel" and row in (15,16):
            return ["agacharse","impulso","salto","brillo","aterrizar","pose"][(row-15)*3+col], "nivel · frente"
        rows = [a.get("row",0)+v for v in KIT["dirs"].values()] if a.get("dir") else [a["row"]]
        seq = a.get("seq", [0])
        if row in rows and col in seq:
            pos = [i + 1 for i, c in enumerate(seq) if c == col]
            found.append(f"{name} {pos[0]}" if len(set(seq)) > 1 else name)
    if not found:
        return "", ""
    sub = names.get(row-8 if 8<=row<12 else row, "pelea, mirando →" + (" (opcional)" if row >= 4 else ""))
    if row in names and names[row] == "izquierda" and KIT.get("izquierda") == "espejo":
        sub += " (espejo: vacía)"
    return " / ".join(found), sub


def reference():
    order = {l["key"]: i for i, l in enumerate(KIT["layers"])}
    pieces = {p["id"]: p for p in KIT["pieces"]}
    draws = []
    for pid in KIT["default"]["parts"].values():
        for l in pieces[pid]["layers"]:
            draws.append((order[l["layer"]], l["file"]))
    out = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    for _, file in sorted(draws):
        out.alpha_composite(Image.open(os.path.join(ROOT, "media", "chibi", file)).convert("RGBA"))
    return out


def grid_layer(w, h, fw, fh, foot):
    g = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(g)
    for x in range(0, w + 1, fw):
        d.line([(min(x, w - 1), 0), (min(x, w - 1), h)], fill=(243, 207, 100, 200))
    for y in range(0, h + 1, fh):
        d.line([(0, min(y, h - 1)), (w, min(y, h - 1))], fill=(243, 207, 100, 200))
    for cy in range(0, h, fh):
        for cx in range(0, w, fw):
            d.line([(cx + 2, cy + foot[1] + 1), (cx + fw - 3, cy + foot[1] + 1)], fill=(255, 80, 80, 150))
            d.point((cx + foot[0], cy + foot[1] + 1), fill=(255, 255, 255, 255))
            d.line([(cx + foot[0], cy + 2), (cx + foot[0], cy + 6)], fill=(120, 160, 255, 160))
    return g


# ---------- PSD de la hoja ----------
ref = reference()
faint = ref.copy()
faint.putalpha(ref.getchannel("A").point(lambda v: v * 30 // 100))
psd = PSDImage.new("RGBA", (W, H))


def add(target, im, name, visible=True):
    layer = PixelLayer.frompil(im, target, name)
    layer.visible = visible
    target.append(layer)


add(psd, Image.new("RGBA", (W, H), (58, 56, 66, 255)), "FONDO (ocultar al exportar)")
add(psd, faint, "REFERENCIA provisional (ocultar al exportar)")
blank = Image.new("RGBA", (W, H), (0, 0, 0, 0))
for l in KIT["layers"]:
    add(psd, blank, l["key"])
add(psd, grid_layer(W, H, FW, FH, FOOT), "GUIA cuadros y suelo (ocultar al exportar)")
psd.save(os.path.join(OUT, "plantilla-hoja.psd"))

# ---------- guía ampliada ----------
Z = 4
side = 760
g = Image.new("RGBA", (W * Z + side, max(H * Z, 1500)), (30, 29, 36, 255))
g.alpha_composite(ref.resize((W * Z, H * Z), Image.NEAREST), (0, 0))
g.alpha_composite(grid_layer(W, H, FW, FH, FOOT).resize((W * Z, H * Z), Image.NEAREST), (0, 0))
d = ImageDraw.Draw(g)
for row in range(ROWS):
    for col in range(COLS):
        a, b = cell_label(row, col)
        if a:
            x, y = col * FW * Z + 6, row * FH * Z + 4
            d.text((x, y), a, font=f(15, True), fill="#f3cf64", stroke_width=3, stroke_fill="#000")
            d.text((x, y + 18), b, font=f(13), fill="#ddd", stroke_width=3, stroke_fill="#000")
x0, y = W * Z + 36, 30
d.text((x0, y), "Hoja de chibi · pixel art", font=f(34, True), fill="#f3cf64"); y += 52
for line in [f"Hoja: {W} × {H} px = {COLS} × {ROWS} cuadros de {FW} × {FH}.",
             f"Pies sobre la línea roja (y = {FOOT[1]} de cada cuadro),",
             f"centrados en la marca blanca (x = {FOOT[0]}).",
             "Filas 1–4 (obligatorias), como RPG Maker:",
             "abajo, izquierda, derecha, arriba.",
             "Columnas: paso, de pie, paso (caminar = 1-2-3-2).",
             "Filas 5–8 (opcionales): pelea, mirando a la derecha.",
             "Filas 9–12 · reposo en las cuatro direcciones.",
             "13–15 · distancia, crítico y defensa.",
             "16–17 · subida de nivel de frente.",
             "Sin antialias: lápiz de píxel, borrador duro.",
             "Lo recoloreable, solo con los colores clave."]:
    d.text((x0, y), line, font=f(20), fill="#eee"); y += 30
y += 20
d.text((x0, y), "Capas (de atrás hacia adelante):", font=f(24, True), fill="#f3cf64"); y += 38
for i, l in enumerate(KIT["layers"], 1):
    d.text((x0, y), f"{i:>2}. {l['key']}", font=f(18, True), fill="#cfe3ff")
    d.text((x0 + 250, y), l["label"], font=f(17), fill="#ddd")
    y += 27
g.convert("RGB").save(os.path.join(OUT, "guia-hoja.png"), optimize=True)

# ---------- paleta clave ----------
S = 56
pal = KIT["palettes"]
rows = len(pal) + 2
pw = 260 + S * 4 + 40
p_img = Image.new("RGB", (pw + 330, rows * (S + 22) + 80), (30, 29, 36))
d = ImageDraw.Draw(p_img)
d.text((16, 14), "Colores clave: dibuja con estos (el juego los cambia por la paleta del jugador)", font=f(18, True), fill="#f3cf64")
y = 60
for ch, p in pal.items():
    d.text((16, y + S // 2 - 12), p["label"], font=f(20, True), fill="#eee")
    for i, c in enumerate(p["presets"][0]["colors"]):
        x = 260 + i * (S + 8)
        d.rectangle([x, y, x + S, y + S], fill=c)
        d.text((x, y + S + 1), c, font=f(11), fill="#bbb")
    y += S + 22
d.text((16, y + S // 2 - 12), "Fijos", font=f(20, True), fill="#eee")
for i, c in enumerate([KIT["outline"], "#f4f1ea"]):
    x = 260 + i * (S + 8)
    d.rectangle([x, y, x + S, y + S], fill=c, outline="#666")
    d.text((x, y + S + 1), c, font=f(11), fill="#bbb")
d.text((260 + 2 * (S + 8), y + 8), "contorno y brillo: no cambian", font=f(16), fill="#bbb")
d.text((pw + 10, 60), "De oscuro a claro.\nOjos usa 3 tonos.\nCualquier otro color\n(metal, oro, madera)\nse queda tal cual.", font=f(18), fill="#ddd")
p_img.save(os.path.join(OUT, "paleta-clave.png"), optimize=True)

# ---------- tira de jefe ----------
BF, N = 96, 6
boss = PSDImage.new("RGBA", (BF * N, BF))
add(boss, Image.new("RGBA", (BF * N, BF), (58, 56, 66, 255)), "FONDO (ocultar al exportar)")
add(boss, Image.new("RGBA", (BF * N, BF), (0, 0, 0, 0)), "jefe")
add(boss, grid_layer(BF * N, BF, BF, BF, (BF // 2, BF - 4)), "GUIA cuadros y suelo (ocultar al exportar)")
boss.save(os.path.join(OUT, "plantilla-jefe.psd"))

# ---------- ejemplos ----------
ex = os.path.join(OUT, "ejemplo-capas")
shutil.rmtree(ex, ignore_errors=True)
shutil.copytree(os.path.join(ROOT, "media", "chibi"), ex, ignore=shutil.ignore_patterns("kit.json"))
print("Plantillas en", OUT)
