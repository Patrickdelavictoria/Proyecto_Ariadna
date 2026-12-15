"""Convierte una hoja de sprite de ejemplo (3 columnas × 4 filas, estilo RPG Maker, sobre fondo liso)
y una vista de cuerpo completo en los archivos que usa Ariadna, y genera un GIF para revisarlas.

Uso:
  python3 scripts/importar-sprite.py PIEZA HOJA.png VISTA.png [--gif SALIDA.gif]

Crea:
  lore/sprites/PIEZA/cuerpo.png   hoja de 144 × 192 (cuadros de 48 × 48, pies en la fila 45)
  media/vistas/PIEZA.png          vista sin fondo, reducida a su tamaño de pixel art aproximado

Pensado para imágenes de ejemplo (ampliadas o generadas): detecta el fondo por el color de las
esquinas, encuentra los 12 personajes y los reduce a 46 px de alto. El arte dibujado a tamaño real
no necesita este paso: se sube tal cual desde Catálogo → Chibi.
Después: agrega la pieza a ART en scripts/chibi-provisional.py, el personaje a lore/apariencias.json
y corre python3 scripts/chibi-provisional.py.
"""
import os
import sys
from collections import deque

import numpy as np
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
F, TALL = 48, 46


def without_background(path, tol=40):
    """Quita el fondo conectado a los bordes (color parecido al de las esquinas)."""
    a = np.asarray(Image.open(path).convert("RGB")).astype(int)
    bg = np.median(np.concatenate([a[:12, :12], a[:12, -12:], a[-12:, :12], a[-12:, -12:]]).reshape(-1, 3), axis=0)
    dist = np.abs(a - bg).sum(2)
    h, w = dist.shape
    isbg = np.zeros((h, w), bool)
    q = deque([(0, x) for x in range(w)] + [(h - 1, x) for x in range(w)] + [(y, 0) for y in range(h)] + [(y, w - 1) for y in range(h)])
    while q:
        y, x = q.popleft()
        if isbg[y, x] or dist[y, x] > tol:
            continue
        isbg[y, x] = True
        for ny, nx in ((y + 1, x), (y - 1, x), (y, x + 1), (y, x - 1)):
            if 0 <= ny < h and 0 <= nx < w and not isbg[ny, nx]:
                q.append((ny, nx))
    # Huecos encerrados (por ejemplo, dentro de un aro o un halo): se quitan si son casi del color del fondo.
    isbg |= dist <= tol // 2
    return Image.fromarray(np.dstack([a, np.where(isbg, 0, 255)]).astype(np.uint8), "RGBA")


def drop_specks(im, min_px=8):
    """Quita manchitas sueltas (ruido de la imagen original) de menos de min_px píxeles."""
    a = np.asarray(im).copy()
    on = a[:, :, 3] > 0
    seen = np.zeros_like(on)
    h, w = on.shape
    for y in range(h):
        for x in range(w):
            if on[y, x] and not seen[y, x]:
                comp, q = [], deque([(y, x)])
                seen[y, x] = True
                while q:
                    cy, cx = q.popleft()
                    comp.append((cy, cx))
                    for ny, nx in ((cy + 1, cx), (cy - 1, cx), (cy, cx + 1), (cy, cx - 1)):
                        if 0 <= ny < h and 0 <= nx < w and on[ny, nx] and not seen[ny, nx]:
                            seen[ny, nx] = True
                            q.append((ny, nx))
                if len(comp) < min_px:
                    for cy, cx in comp:
                        a[cy, cx, 3] = 0
    return Image.fromarray(a)


def groups(mask_1d, gap=15):
    idx = np.where(mask_1d)[0]
    out = [[idx[0], idx[0]]]
    for v in idx[1:]:
        if v - out[-1][1] > gap:
            out.append([v, v])
        else:
            out[-1][1] = v
    return out


def hard_alpha(im, cut=120):
    a = np.asarray(im).copy()
    a[:, :, 3] = np.where(a[:, :, 3] > cut, 255, 0)
    return Image.fromarray(a)


def sheet(path):
    im = without_background(path)
    alpha = np.asarray(im)[:, :, 3] > 0
    cols, rows = groups(alpha.any(0)), groups(alpha.any(1))
    if len(cols) != 3 or len(rows) != 4:
        sys.exit(f"Esperaba 3 columnas y 4 filas de personajes; encontré {len(cols)} × {len(rows)}.")
    tall = max(r[1] - r[0] for r in rows) + 6
    scale = TALL / tall
    out = Image.new("RGBA", (F * 3, F * 4), (0, 0, 0, 0))
    for r, (y0, y1) in enumerate(rows):
        for c, (x0, x1) in enumerate(cols):
            cx = (x0 + x1) // 2
            half = int(F / scale / 2)
            cell = im.crop((cx - half, y1 - tall + 3, cx + half, y1 + 3))
            cell = hard_alpha(cell.resize((round(cell.width * scale), TALL), Image.LANCZOS))
            out.alpha_composite(cell, (c * F + F // 2 - cell.width // 2, r * F))
    return drop_specks(out)


def vista(path, factor=4.4):
    im = without_background(path)
    bb = im.getbbox()
    im = im.crop((bb[0] - 8, bb[1] - 8, bb[2] + 8, bb[3] + 8))
    return drop_specks(hard_alpha(im.resize((round(im.width / factor), round(im.height / factor)), Image.LANCZOS), 128))


def preview_gif(name, sh, vi, path):
    """La vista y el sprite caminando en las 4 direcciones (cuadros 1-2-3-2), ampliados."""
    z = 5
    font = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 20)
    vz = vi.resize((vi.width * 2, vi.height * 2), Image.NEAREST)
    dirs = [("Abajo", 0), ("Izquierda", 1), ("Derecha", 2), ("Arriba", 3)]
    w = vz.width + 40 + len(dirs) * (F * z + 20) + 20
    h = max(vz.height, F * z + 40) + 70
    frames = []
    for col in [0, 1, 2, 1] * 3:
        im = Image.new("RGBA", (w, h), (30, 22, 44, 255))
        d = ImageDraw.Draw(im)
        d.text((20, 14), f"{name} · vista y sprite caminando", font=font, fill="#f3cf64")
        im.alpha_composite(vz, (20, 56))
        x = vz.width + 40
        for label, row in dirs:
            cell = sh.crop((col * F, row * F, col * F + F, row * F + F)).resize((F * z, F * z), Image.NEAREST)
            d.ellipse([x + F * z // 2 - 60, 56 + F * z - 30, x + F * z // 2 + 60, 56 + F * z - 6], fill=(0, 0, 0, 110))
            im.alpha_composite(cell, (x, 56))
            d.text((x + F * z // 2 - len(label) * 6, 56 + F * z + 4), label, font=font, fill="#ddd")
            x += F * z + 20
        frames.append(im.convert("RGB"))
    frames[0].save(path, save_all=True, append_images=frames[1:], duration=166, loop=0, optimize=True)


if __name__ == "__main__":
    if len(sys.argv) < 4:
        sys.exit(__doc__)
    piece, sheet_path, vista_path = sys.argv[1:4]
    sh, vi = sheet(sheet_path), vista(vista_path)
    os.makedirs(os.path.join(ROOT, "lore", "sprites", piece), exist_ok=True)
    os.makedirs(os.path.join(ROOT, "media", "vistas"), exist_ok=True)
    sh.save(os.path.join(ROOT, "lore", "sprites", piece, "cuerpo.png"), optimize=True)
    vi.save(os.path.join(ROOT, "media", "vistas", piece + ".png"), optimize=True)
    if "--gif" in sys.argv:
        preview_gif(piece.capitalize(), sh, vi, sys.argv[sys.argv.index("--gif") + 1])
    print("Listo:", piece, sh.size, vi.size)
