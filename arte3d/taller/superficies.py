# Suelos, paredes y techos: cada imagen cubre 2 x 2 metros y sigue sin costura por los cuatro lados. Salen a media/3d/superficies.
# Se pueden repintar en cualquier programa: basta con guardar encima. Para rehacer una desde aqui: sh superficies.sh alfombra (sin nombres, todas)
# Las manchas grandes no van en la imagen (se repetirian cada dos metros): las pone el juego con «manchas».
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from malla import *
import bpy
SALE = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'media', '3d', 'superficies'); T = 512; M = 2.0      # pixeles y metros de lado
X, Y = np.meshgrid((np.arange(T) + .5) / T * M, (np.arange(T) + .5) / T * M); PX = M / T      # Y crece hacia arriba
azar2 = lambda a, b, s: (lambda x: x - np.floor(x))(np.sin(a * 127.1 + b * 311.7 + s * 74.7) * 43758.5453)
def tono(c, k): return srgb(c) * (np.asarray(k)[..., None] if np.ndim(k) else k)


def ruido(n, s=0, m=None, x=X, y=Y, lado=M):
    """Ruido suave que se repite: n celdas a lo ancho y m a lo alto."""
    m = m or n; a, b = x / lado * n, y / lado * m; i, j = np.floor(a), np.floor(b); f, g = a - i, b - j; f, g = f * f * (3 - 2 * f), g * g * (3 - 2 * g); h = lambda p, q: azar2(p % n, q % m, s)
    return (h(i, j) * (1 - f) + h(i + 1, j) * f) * (1 - g) + (h(i, j + 1) * (1 - f) + h(i + 1, j + 1) * f) * g


def nubes(n, s=0, o=3, m=None, **k): return sum(ruido(n * 2 ** i, s + i * 7, (m or n) * 2 ** i, **k) * .5 ** i for i in range(o)) / (2 - .5 ** (o - 1))


def mechas(n, s=0, m=None, ladea=.45):
    """Pelo de alfombra: celdas irregulares, cada una un mechon con su punta clara. Devuelve su altura (0 a 1) y un azar por mechon."""
    m = m or n; a, b = X / M * n, Y / M * m; i, j = np.floor(a), np.floor(b); d0 = np.full(X.shape, 9.); r = np.zeros(X.shape)
    for p in (-1, 0, 1):
        for q in (-1, 0, 1):
            u, v = i + p, j + q; h = lambda k: azar2(u % n, v % m, s + k); dx, dy = u + .15 + .7 * h(1) - a, v + .15 + .7 * h(2) - b; g = (h(3) - .5) * 2.4; c, e = np.cos(g), np.sin(g); d = np.hypot((dx * c + dy * e) * 1.25, (dy * c - dx * e) * .78); z = d < d0; d0 = np.where(z, d, d0); r = np.where(z, h(4), r)
    return 1 - np.clip(d0, 0, 1), r


def alfombra(base, claro=.13, s=1, n=118):
    h, r = mechas(n, s); g, q = mechas(n // 3, s + 40); return tono(base, .80 + claro * h * 1.7 + (r - .5) * .13 + (nubes(6, s, 3) - .5) * .16 + (g - .5) * .05)


def losas(n, junta, s=0, gx=0, gy=0):
    """Cuadricula de n losas por lado. Devuelve la distancia al borde de su losa (m), un azar por losa y las coordenadas dentro de ella (-1 a 1)."""
    L = M / n; a, b = (X + gx) / L, (Y + gy) / L; i, j = np.floor(a), np.floor(b); u, v = (a - i) * 2 - 1, (b - j) * 2 - 1; return (1 - np.maximum(np.abs(u), np.abs(v))) * L / 2 - junta / 2, azar2(i % n, j % n, s), u, v


def canto(d, k=.12, a=.012): return 1 + k * np.exp(-np.maximum(d, 0) / a * 2)      # borde gastado, mas claro
def filo(d): return np.clip(.5 + d / PX, 0, 1)


def grietas(n, s, ancho=.0045, cuanto=.5):
    """Rajaduras: donde dos ruidos se cruzan, y solo por zonas."""
    a = nubes(n, s, 4) - .5; g = np.hypot(*np.gradient(a)) / PX; return np.clip(1.1 - np.abs(a) / np.maximum(g, .05) / ancho, 0, 1) * suave(1 - cuanto, 1.08 - cuanto, nubes(3, s + 50, 2))


# ---------- suelos
def suelo_alfombra(): return alfombra('#c4a648')
def suelo_humeda(): C = alfombra('#ab9440', .10, 5); m = suave(.50, .66, nubes(3, 9, 4)); C = tinta(C, m, tono('#6f6230', .85 + .3 * nubes(20, 3)), .62); return tinta(C, suave(.80, .92, ruido(90, 4)) * m, '#e6dba0', .35)
def suelo_neblina(): return alfombra('#75695f', .12, 8)
def suelo_ciruela(): C = alfombra('#87405f', .12, 12); d, r, u, v = losas(2, 0); C = tinta(C, borde(.006 - np.abs(d - .055), PX), '#5d2844', .75); q = .075 - (np.abs(1 - np.abs(u)) + np.abs(1 - np.abs(v))) * .5; C = tinta(C, borde(q, PX), '#d9a850', .9); return tinta(C, borde(q - .028, PX), '#87405f', .9)


def suelo_tablones():
    n = 9; k = np.floor(Y / M * n); q = Y / M * n - k; r = azar2(k, k * 0 + 1, 3); corte = (r * M + (azar2(k, k * 0, 5) > .5) * .7) % M; a = np.abs((X - corte + M / 2) % M - M / 2); z = azar2(k, np.floor(((X - corte) % M) / M * 1.9999), 8)
    v = nubes(5, 2, 3, 150); l = nubes(3, 21, 2, 60) * 9 % 1; C = tono('#a5703f', .84 + .28 * v + (z - .5) * .20 + .05 * (np.abs(l - .5) < .06) * -2); d = np.minimum(np.minimum(q, 1 - q) * M / n, a); C = C * canto(d, .16, .012)[..., None]; C = tinta(C, 1 - filo(d - .004), '#3a2018')
    for o in (.035, M - .035):
        for t in (.22, .78): C = tinta(C, borde(.0075 - np.hypot(np.abs((X - corte) % M - o), (q - t) * M / n), PX), '#4b3a35'); C = tinta(C, borde(.003 - np.hypot(np.abs((X - corte) % M - o) - .002, (q - t) * M / n - .002), PX), '#b7a795', .8)
    return C


def suelo_ruta():
    d, r, u, v = losas(2, .012, 2); C = tono('#bd9a5e', .90 + .16 * nubes(9, 31, 4) + (r - .5) * .08) * canto(d, .16, .014)[..., None]; C = tinta(C, grietas(4, 77, .003, .45), '#7d5426', .7); f = np.hypot(u, v); a = np.arctan2(v, u)
    C = tinta(C, borde(.007 - np.abs(d - .075), PX), '#8a5a2a', .8); e = .36 * (.34 + .66 * np.abs(np.cos(2 * a)) ** 5) - f; C = tinta(C, borde(e + .02, PX * 2), '#7a4a22'); C = tinta(C, borde(e, PX * 2), np.where((np.sin(4 * a) > 0)[..., None], srgb('#ffe09a'), srgb('#e2ac4c'))); C = tinta(C, borde(.012 - np.abs(f - .46), PX * 2), '#8a5a2a', .8); return tinta(C, 1 - filo(d), '#5a3a22')


def suelo_oficina():
    d, r, u, v = losas(4, .005, 6); C = tono('#a39c8d', .92 + (r - .5) * .10 + .08 * nubes(8, 14, 4)); g = azar2(np.floor(X / .008), np.floor(Y / .008), 3); C = tinta(C, (g > .93) * 1., '#7b7468', .5); C = tinta(C, (g < .05) * 1., '#d8d2c4', .5); C = tinta(C, suave(.70, .80, nubes(4, 60, 3, 22)) * suave(.45, .6, nubes(3, 5)), '#6f675d', .35); C = C * canto(d, .07, .01)[..., None]; return tinta(C, 1 - filo(d), '#5f584f')


def suelo_terracota():
    d, r, u, v = losas(4, .014, 9); e = d - .0; C = tono('#b85f3d', .88 + (r - .5) * .22 + .16 * nubes(10, 41, 4)) * canto(e, .16, .016)[..., None]; C = tinta(C, suave(.66, .8, nubes(7, 88, 3)), '#8d4430', .4); C = tinta(C, 1 - filo(e), '#6d4a3a'); q = .032 - (np.abs((X + .25) % 1 - .25) + np.abs((Y + .25) % 1 - .25)); return tinta(tinta(C, borde(q + .006, PX), '#6d4a3a'), borde(q, PX), '#e0b45c')


def suelo_mojado():
    C = tono('#5d6168', .84 + .22 * nubes(14, 3, 4)); g = azar2(np.floor(X / .006), np.floor(Y / .006), 9); C = tinta(C, (g > .9) * 1., '#84878c', .35); return tinta(C, grietas(4, 13, .005, .5), '#2a2c33', .85)


def suelo_concreto(): C = tono('#8b8981', .86 + .22 * nubes(10, 23, 5)); d, *_ = losas(1, .008); C = tinta(C, suave(.7, .82, nubes(24, 6, 2)), '#6f6d66', .35); C = tinta(C, grietas(5, 31, .004, .45), '#4c4a47', .8); return tinta(C, 1 - filo(d), '#5d5b56')
def suelo_azulejo(): d, r, u, v = losas(8, .008, 4); C = tono('#dde2e2', .95 + (r - .5) * .08 + .05 * nubes(9, 2)) * canto(d, .05, .01)[..., None]; C = tinta(C, borde(.004 - np.abs(np.hypot(u - .2, v - .2) - 9), PX), '#ffffff'); return tinta(C, 1 - filo(d), '#93999b')
def suelo_damero(): d, r, u, v = losas(4, .004, 4); i = (np.floor(X / .5) + np.floor(Y / .5)) % 2; C = np.where(i[..., None] > 0, tono('#2b3546', .94 + .14 * nubes(9, 2)), tono('#e6e0da', .94 + .08 * nubes(9, 5))); C = tinta(C, suave(.72, .8, nubes(4, 60, 3, 22)), '#8d8894', .22); C = C * canto(d, .08, .012)[..., None]; return tinta(C, 1 - filo(d), '#4d4a55')



def suelo_salida():
    '''Una plancha de metal por casilla con un filo de luz verde, bajo los portales.'''
    d, r, u, v = losas(2, .010, 5); C = tono('#39433f', .90 + .16 * nubes(12, 23, 4)) * canto(d, .22, .012)[..., None]; k = 14; a = (X * k) % 1 - .5; b = (Y * k) % 1 - .5; s = np.where((np.floor(X * k) + np.floor(Y * k)) % 2 > 0, 1, -1); z = .16 - np.hypot((a + s * b) * .5, (a - s * b) * 1.7) * .62; C = tinta(C, borde(z / k, PX) * (d > .15), '#66736d', .8)
    C = tinta(C, borde(.030 - np.abs(d - .10), PX * 2), '#1c2624'); C = tinta(C, borde(.030 - np.abs(d - .10), .05) * .55, '#2f8f54', .6); C = tinta(C, borde(.011 - np.abs(d - .10), PX), '#8dffb0'); q = .012 - np.hypot(np.abs(u) - .90, np.abs(v) - .90) * .25; C = tinta(C, borde(q, PX), '#8f9b95'); return tinta(C, 1 - filo(d), '#161c1b')


# ---------- paredes
def pared_papel():
    """Papel tapiz de franjas con una greca de puntas hacia arriba, la del Nivel 0."""
    P = .25; a = X % P - P / 2; C = tono('#d6bf6b', .94 + .10 * nubes(4, 3, 3) + .05 * (nubes(64, 11, 2, 2) - .5)); fr = np.abs(a) > .068; C = tinta(C, borde(np.abs(a) - .068, PX), '#c5ab58', .75)
    for o in (.068, .080): C = tinta(C, borde(.0018 - np.abs(np.abs(a) - o), PX), '#a98c42', .8)
    y = Y % .125 - .0625
    for o, g, al in ((.0, .0042, .85), (-.026, .0028, .6)): C = tinta(C, borde(g - np.abs(y - o - .020 + np.abs(a) * .95) * .72, PX) * (np.abs(a) < .034), '#b29345', al)
    C = tinta(C, borde(.0062 - (np.abs(a) + np.abs(y + .040)), PX), '#b29345', .85); y2 = (Y + .03) % .25 - .125; b = (X + P / 2) % P - P / 2; C = tinta(C, borde(.013 - (np.abs(b) * 1.5 + np.abs(y2) * .62), PX), '#b29345', .55)
    return tinta(C, borde(.0016 - np.abs((X + .5) % 1 - .5), PX), '#8d7337', .6)


def pared_ladrillo():
    n = 24; k = np.floor(Y / M * n); q = Y / M * n - k; L = .25; a = (X + (k % 2) * L / 2) / L; i = np.floor(a); u = a - i; d = np.minimum(np.minimum(u, 1 - u) * L, np.minimum(q, 1 - q) * M / n) - .0055 + (nubes(60, 5, 2) - .5) * .003; r = azar2(i % 8, k, 7); z = azar2(i % 8, k, 17)
    C = tono('#99503a', .82 + .30 * nubes(26, 8, 3) + (r - .5) * .32); C = tinta(C, (z > .86) * 1., '#6c3230', .55); C = tinta(C, (z < .08) * 1., '#c08055', .5); C = C * (canto(d, .20, .010) - .10 * (q < .25))[..., None]; return tinta(C, 1 - filo(d), tono('#5d4038', .8 + .4 * nubes(40, 9)))


def pared_concreto(): C = tono('#83827d', .86 + .20 * nubes(8, 43, 5)); d, r, u, v = losas(2, .008, 3); C = C * (1 + (r - .5) * .08)[..., None]; C = tinta(C, suave(.6, .8, nubes(30, 12, 2, 2)), '#66645f', .30); C = tinta(C, grietas(4, 61, .004, .42), '#46443f', .8); f = .5 - np.hypot(np.abs(u) - .72, np.abs(v) - .72) / .05; C = tinta(C, borde(f * .025, PX), '#55534f', .8); return tinta(C, 1 - filo(d), '#575550')
def pared_azulejo(): d, r, u, v = losas(10, .007, 14); C = tono('#ccd6d6', .94 + (r - .5) * .12 + .06 * nubes(9, 2)) * canto(d, .07, .012)[..., None]; C = tinta(C, borde(.05 - np.abs(u * .7 + v - .55), PX * 8) * (np.abs(u) < .7) * (np.abs(v) < .75), '#ffffff', .25); return tinta(C, 1 - filo(d), '#8b9596')
def pared_mampara(): h, r = mechas(150, 3); C = tono('#7f8792', .86 + .12 * h + (r - .5) * .10 + .08 * nubes(5, 2)); d, *_ = losas(2, .03); C = tinta(C, 1 - filo(d), '#565b66'); return tinta(C, borde(.003 - np.abs(d - .003), PX), '#a4abb6', .8)


# ---------- techos y molduras
def techo_paneles():
    """Placas de 1 x .5 m colgadas de perfiles blancos, corridas un cuarto para que una lampara quede en medio de su casilla."""
    a = np.abs(X % 1); a = np.minimum(a, 1 - a); y = (Y + .25) % .5; b = np.minimum(y, .5 - y); d = np.minimum(a, b); r = azar2(np.floor(X), np.floor((Y + .25) / .5) % 4, 6); C = tono('#d9d0ac', .93 + (r - .5) * .07 + .05 * nubes(6, 5, 3)); h, q = mechas(74, 9); C = tinta(C, borde((h - .74) * .02, PX) * (q > .42), '#a99f7b', .75); C = tinta(C, (azar2(np.floor(X / .0078), np.floor(Y / .0078), 2) > .93) * 1., '#b6ac88', .55)
    C = C * (1 - .16 * np.exp(-np.maximum(d - .013, 0) / .012))[..., None]; C = tinta(C, filo(.013 - d), '#eee8d0'); return tinta(C, borde(.0016 - np.abs(d - .013), PX), '#94896a', .8)


def techo_nave():
    """La nave del campamento: tablas oscuras y vigas."""
    n = 10; k = np.floor(X / M * n); q = X / M * n - k; r = azar2(k, k * 0, 2); C = tono('#5b3c30', .80 + .28 * nubes(150, 3, 3, 4) + (r - .5) * .22); d = np.minimum(q, 1 - q) * M / n; C = C * canto(d, .10, .012)[..., None]; C = tinta(C, 1 - filo(d - .004), '#23151a'); return C


def moldura_madera(): C = tono('#7a4c2c', .84 + .30 * nubes(5, 3, 3, 90)); y = Y / M; C = tinta(C, borde((y - .90) * M, PX), '#a9713f', .8); C = tinta(C, borde(.006 - np.abs(y - .88) * M, PX), '#3f2318', .8); return tinta(C, suave(.16, .0, y), '#3f2318', .55)
def moldura_techo(): C = tono('#cfc39a', .94 + .08 * nubes(5, 3, 2, 40)); y = Y / M; C = tinta(C, borde(.03 - np.abs(y - .42) * M, PX), '#9d9068', .6); return tinta(C, borde(.03 - np.abs(y - .50) * M, PX), '#f1ead0', .8)


def manchas():
    """Tres ruidos en un solo dibujo: rojo, desgaste ancho; verde, humedad; azul, chorreaduras. El juego lo estira a 12 m."""
    e = lambda a: (a - a.min()) / (a.max() - a.min()); return np.stack([e(nubes(5, 101, 5)), e(nubes(7, 202, 5)), e(nubes(64, 303, 3, 3) * .7 + nubes(9, 404, 3) * .5)], -1)


def guarda(n, C):
    os.makedirs(SALE, exist_ok=True); im = bpy.data.images.new(n, T, T); A = np.ones((T, T, 4), np.float32); A[..., :3] = np.clip(C, 0, 1); im.pixels.foreach_set(A.ravel()); im.file_format = 'JPEG'; f = os.path.abspath(os.path.join(SALE, n + '.jpg')); im.filepath_raw = f; im.save(filepath=f, quality=92); print('SUPERFICIE %-18s %4d KB' % (n, os.path.getsize(f) // 1024))


if __name__ == '__main__':
    pedidas = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    for n, f in list(globals().items()):
        if n.split('_')[0] in ('suelo', 'pared', 'techo', 'moldura', 'manchas') and callable(f) and (not pedidas or n.replace('_', '-') in pedidas or n.split('_')[-1] in pedidas): guarda(n.replace('_', '-'), f())
