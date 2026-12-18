"""Hojas de la Viruta a partir del dibujo de Patrick. Ejecutar con Python 3 y Pillow desde la raíz.

Entrada: media/chibi/viruta/hoja-original.png, 3 columnas x 4 filas con fondo transparente.
Filas: de frente, mirando a la izquierda, mirando a la derecha y de espaldas. Columnas: de pie y dos pasos.

Salida en media/chibi/viruta/ con cuadros de 48 x 48, como el resto del bestiario:
- caminar.png: 3 x 4 cuadros, en el mismo orden que la hoja. El mapa elige la fila por la dirección.
- quieto, ataque, magia, golpe, esquiva y caer: tiras de 3 cuadros mirando a la izquierda (el juego las voltea).
"""
from PIL import Image, ImageEnhance, ImageFilter
from pathlib import Path

carpeta = Path("media/chibi/viruta")
hoja = Image.open(carpeta / "hoja-original.png").convert("RGBA")
CUADRO = 48
ALTO = 33     # alto del cuerpo de frente, el mismo que tenía la viruta anterior
PISO = 43     # fila donde apoyan las patas


def tramos(valores):
    out, ini = [], None
    for i, v in enumerate(valores):
        if v and ini is None: ini = i
        if not v and ini is not None: out.append((ini, i)); ini = None
    if ini is not None: out.append((ini, len(valores)))
    return out


# Busca cada dibujo por los huecos transparentes de la hoja, sin suponer una cuadrícula exacta.
alfa = hoja.getchannel("A").point(lambda v: 255 if v > 40 else 0)
W, H = hoja.size
filas_ocupadas = tramos([alfa.crop((0, y, W, y + 1)).getbbox() is not None for y in range(H)])
assert len(filas_ocupadas) == 4, filas_ocupadas
dibujos = []
for y0, y1 in filas_ocupadas:
    banda = alfa.crop((0, y0, W, y1))
    cols = tramos([banda.crop((x, 0, x + 1, y1 - y0)).getbbox() is not None for x in range(W)])
    assert len(cols) == 3, cols
    fila = []
    for x0, x1 in cols:
        bx = alfa.crop((x0, y0, x1, y1)).getbbox()
        fila.append(hoja.crop((x0 + bx[0], y0 + bx[1], x0 + bx[2], y0 + bx[3])))
    dibujos.append(fila)

escala = ALTO / dibujos[0][0].height


def reducir(im):
    w, h = max(1, round(im.width * escala)), max(1, round(im.height * escala))
    # Promedia el color y deja el borde nítido, como pixel art.
    chico = im.resize((w, h), Image.LANCZOS)
    a = chico.getchannel("A").point(lambda v: 255 if v >= 110 else 0)
    chico.putalpha(a)
    return chico


chicos = [[reducir(d) for d in fila] for fila in dibujos]


def cuadro(fila, col, dx=0, dy=0, alto=1.0, ajuste=None):
    d = chicos[fila][col]
    if alto != 1.0:
        d = d.resize((d.width, max(1, round(d.height * alto))), Image.NEAREST)
    w, h = d.size
    if ajuste: d = ajuste(d)
    # Un halo agranda el dibujo por igual en cada lado: las patas siguen en el piso.
    m = (d.height - h) // 2
    im = Image.new("RGBA", (CUADRO, CUADRO))
    im.alpha_composite(d, (round(CUADRO / 2 - w / 2 + dx) - m, PISO - h + dy - m))
    return im


def tira(cuadros):
    out = Image.new("RGBA", (CUADRO * len(cuadros), CUADRO))
    for i, c in enumerate(cuadros): out.alpha_composite(c, (CUADRO * i, 0))
    return out


def tinte(color, fuerza):
    def f(d):
        capa = Image.new("RGBA", d.size, color + (0,))
        capa.putalpha(d.getchannel("A").point(lambda v: int(v * fuerza)))
        out = d.copy(); out.alpha_composite(capa); return out
    return f


def brillo(color, radio):
    def f(d):
        lienzo = Image.new("RGBA", (d.width + radio * 4, d.height + radio * 4))
        halo = Image.new("RGBA", lienzo.size, color + (0,))
        sombra = Image.new("L", lienzo.size); sombra.paste(d.getchannel("A"), (radio * 2, radio * 2))
        halo.putalpha(sombra.filter(ImageFilter.GaussianBlur(radio)).point(lambda v: min(170, v)))
        lienzo.alpha_composite(halo); lienzo.alpha_composite(d, (radio * 2, radio * 2))
        return lienzo
    return f


def transparente(k):
    def f(d):
        out = d.copy(); out.putalpha(d.getchannel("A").point(lambda v: int(v * k))); return out
    return f


def apagar(k):
    def f(d):
        out = ImageEnhance.Brightness(d).enhance(k); out.putalpha(d.getchannel("A")); return out
    return f


IZQ = 1  # fila que mira a la izquierda
caminar = Image.new("RGBA", (CUADRO * 3, CUADRO * 4))
for f in range(4):
    for c in range(3): caminar.alpha_composite(cuadro(f, c), (CUADRO * c, CUADRO * f))
caminar.save(carpeta / "caminar.png", optimize=True)

tiras = {
    "quieto": [cuadro(IZQ, 0), cuadro(IZQ, 0, dy=-1), cuadro(IZQ, 0)],
    "ataque": [cuadro(IZQ, 1, dx=-2), cuadro(IZQ, 2, dx=-6, dy=-2), cuadro(IZQ, 0, dx=-3)],
    "magia": [cuadro(IZQ, 0, ajuste=brillo((214, 40, 60), 1)), cuadro(IZQ, 0, dy=-1, ajuste=brillo((214, 40, 60), 2)), cuadro(IZQ, 0, ajuste=brillo((214, 40, 60), 1))],
    "golpe": [cuadro(IZQ, 0, dx=2, ajuste=tinte((255, 255, 255), .4)), cuadro(IZQ, 0, dx=3, ajuste=tinte((230, 50, 50), .35)), cuadro(IZQ, 0, dx=1)],
    "esquiva": [cuadro(IZQ, 1, dx=3, dy=-2, ajuste=transparente(.8)), cuadro(IZQ, 2, dx=6, dy=-4, ajuste=transparente(.65)), cuadro(IZQ, 0, dx=2, dy=-1)],
    "caer": [cuadro(IZQ, 0, alto=.85, ajuste=apagar(.8)), cuadro(IZQ, 0, alto=.55, ajuste=apagar(.6)), cuadro(IZQ, 0, alto=.3, ajuste=apagar(.45))],
}
for nombre, cuadros in tiras.items():
    tira(cuadros).save(carpeta / f"{nombre}.png", optimize=True)
print("Listo:", ", ".join(["caminar", *tiras]))
