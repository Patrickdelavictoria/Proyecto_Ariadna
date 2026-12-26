# Los emblemas que llevan pintados las piezas: el sello de la Alianza y los iconos de cada edificio. Se dibujan sobre un Lienzo de pieza.py.
from malla import *

def ruta(t, m=7):
    """Una silueta escrita como en SVG: M x y, L x y y Q control x y. Devuelve sus puntos."""
    v = t.replace(',', ' ').split(); r = []; k = 0
    while k < len(v):
        if v[k] == 'Q': a, b, c = r[-1], (float(v[k + 1]), float(v[k + 2])), (float(v[k + 3]), float(v[k + 4])); r += [tuple((1 - s) ** 2 * a[i] + 2 * s * (1 - s) * b[i] + s * s * c[i] for i in (0, 1)) for s in (np.arange(1, m + 1) / m)]; k += 5
        else: r.append((float(v[k + 1]), float(v[k + 2]))); k += 3
    return r


# El dragon del sello, de perfil y con las fauces abiertas (en public/tiles.js va a cuadros). Medidas de aquel dibujo: 18 de ancho y 12 de alto, hacia abajo.
CUERNO = 'M 7.9 4.4 Q 4.6 3.9 2.2 -.6 Q 6.2 .6 9.6 2.8 Z'
CUERNO2 = 'M 10.2 3.4 Q 9.6 1.2 11.6 -1.4 Q 11.9 1.0 13.0 3.3 Z'
CRIN = 'M 9.0 2.9 Q 6.6 3.1 5.4 4.3 Q 3.4 3.7 1.0 4.0 Q 2.8 4.9 3.7 6.2 Q 1.6 6.3 -.9 8.0 Q 1.6 7.7 3.2 8.4 Q 1.7 9.4 1.0 11.4 Q 2.9 10.0 4.4 10.4 Q 4.0 11.7 4.4 13.4 Q 5.4 12.0 7.0 12.0 Q 9.6 11.4 10.6 8.6 L 10.4 5.0 Z'
CARA = 'M 7.2 5.0 Q 8.4 2.9 11.0 3.0 Q 12.4 3.9 14.6 3.6 Q 15.6 2.8 16.9 3.5 Q 18.8 4.3 18.9 6.2 Q 18.2 6.9 17.4 6.5 L 16.9 8.1 L 16.0 6.5 Q 14.6 6.4 13.9 6.9 L 13.4 8.0 L 12.7 7.0 Q 11.0 7.6 10.2 9.0 Q 11.8 9.7 13.5 9.4 L 14.0 8.3 L 14.7 9.4 Q 15.5 9.3 16.0 8.6 L 16.5 9.6 Q 16.8 10.7 15.6 11.4 Q 14.0 12.1 12.6 11.7 Q 12.4 12.8 11.0 13.8 Q 11.0 12.5 10.2 11.9 Q 7.6 12.1 6.4 10.6 Q 5.2 8.0 7.2 5.0 Z'
SOMBRA_ = 'M 8.2 9.2 Q 9.8 10.8 12.6 10.6 Q 14.9 10.8 16.5 9.7 Q 16.8 10.7 15.6 11.4 Q 14.0 12.1 12.6 11.7 Q 12.4 12.8 11.0 13.8 Q 11.0 12.5 10.2 11.9 Q 7.6 12.1 6.4 10.6 Q 5.6 9.2 6.0 7.4 Q 6.8 8.6 8.2 9.2 Z'
CEJA = 'M 8.6 5.3 Q 10.4 4.1 13.0 5.0 Q 11.6 5.2 11.0 6.0 Q 9.8 6.3 8.6 5.3 Z'


def emblema(c, x=0., y=0., R=.4):
    """El sello de la Alianza, con centro en x, y."""
    k = 46 / R; X, Y = (c.X - x) * k, (c.Y - y) * k; r = np.hypot(X, Y) + 1e-6; a = np.arctan2(-Y, X); p = c.px * k; L = lambda d: np.clip(.5 + d / p, 0, 1); aro = lambda r0, r1: L(np.minimum(r - r0, r1 - r))
    c.tinta(L(46 - r), '#794020'); c.tinta(L(45 - r), '#fff2b5'); c.tinta(L(43 - r), '#c58126'); c.tinta(aro(41, 42), '#8d5a1f'); c.tinta(L(40 - r), '#30213b'); c.tinta(L(37 - r), '#171226')
    c.tinta(aro(21.6, 25.4), '#c58126'); c.tinta(aro(23.9, 25), '#fff2b5')
    l = 4 * np.cos(6 * a); g = np.hypot(1, 24 * np.sin(6 * a) / r)
    for s in (1, -1): c.tinta(L(1.5 - np.abs(r - 17 - s * l) / g) * L(21.6 - r), '#ffcb55')
    z = np.cos(3 * a + r * .54); c.tinta(L((z - .05) / np.hypot(3 / r, .54)) * L(11 - r), '#c58126'); c.tinta(L((z - .30) / np.hypot(3 / r, .54)) * L(9.6 - r), '#ffcb55'); c.tinta(L(3.6 - r), '#fff2b5')
    for n in range(12):
        t = (n + .5) * TAU / 12; c.tinta(L(1.5 - np.hypot(X - 31 * math.cos(t), Y - 31 * math.sin(t))), '#c58126'); t = n * TAU / 12; dx, dy = X - 31 * math.cos(t), Y - 31 * math.sin(t); d = np.abs(dx) + np.abs(dy); c.tinta(L((6.3 - d) * .7), '#171226'); c.tinta(L((5.3 - d) * .7), '#c58126'); c.tinta(L((5.3 - d) * .7) * L(dy - dx), '#ffcb55'); c.tinta(L((1.9 - d) * .7), '#fff2b5')
    dragon(c, x + .2 / k, y + 31 / k, 2.05 / k)


def dragon(c, x, y, e):
    """Con centro en x, y. e: metros por unidad del dibujo."""
    q = lambda t: [(x + (a - 9) * e, y - (b - 6) * e) for a, b in ruta(t.replace('Z', ''))]; tinta_, oro, claro, cobre = '#171226', '#ffcb55', '#ffe9a4', '#c58126'; todo = [CUERNO, CUERNO2, CRIN, CARA]
    for t in todo: p = q(t); c.linea(p + p[:1], e * 1.15, tinta_)
    for t, a in ((CUERNO2, cobre), (CRIN, cobre), (CUERNO, claro)): p = q(t); c.poli(p, a); c.linea(p + p[:1], e * .22, tinta_)
    p = q(CARA); c.linea(p + p[:1], e * .62, tinta_); c.poli(p, oro); c.poli(q(SOMBRA_), cobre); c.poli(q(CEJA), tinta_); P = lambda a, b: (x + (a - 9) * e, y - (b - 6) * e)
    c.poli([P(9.7, 5.35), P(11.2, 5.0), P(10.9, 5.75)], '#fff2b5'); c.linea([P(10.55, 5.05), P(10.6, 5.75)], e * .28, '#a3262e'); c.elipse(*P(17.4, 4.7), e * .42, e * .26, tinta_); [c.linea([P(*a), P(*b)], e * .24, cobre) for a, b in (((13.6, 4.6), (15.2, 4.5)), ((12.4, 5.9), (15.6, 5.6)), ((8.2, 7.2), (9.2, 6.6)))]; c.linea([P(4.0, 5.0), P(6.0, 6.2)], e * .22, tinta_, .6); c.linea([P(2.6, 8.0), P(5.4, 8.2)], e * .22, tinta_, .6); c.linea([P(4.6, 11.2), P(6.2, 10.2)], e * .22, tinta_, .6)


def _arco(x, y, r, a0, a1, n=14): return [(x + r * math.cos(rad(a0 + (a1 - a0) * k / n)), y + r * math.sin(rad(a0 + (a1 - a0) * k / n))) for k in range(n + 1)]


# Los edificios del campamento, en el orden de sus placas (A a H), con el fondo de cada una.
FONDOS = {'a': '#285a86', 'b': '#73335a', 'c': '#a5521f', 'd': '#8f3a22', 'e': '#bb2a3c', 'f': '#5f4132', 'g': '#40324e', 'h': '#264666'}


def icono(c, k, x=0., y=0., R=.3, t='#fff2ce', o=None):
    """k: a informacion, b dormir, c comida, d compras, e salud, f reunion, g administracion, h guardia. o: color de los huecos."""
    P = lambda pts, q=t: c.poli([(x + a * R, y + b * R) for a, b in pts], q); E = lambda a, b, rx, ry=None, q=t: c.elipse(x + a * R, y + b * R, rx * R, (ry or rx) * R, q); B = lambda a, b, d, e, q=t, r=.04: c.caja(x + a * R, y + b * R, x + d * R, y + e * R, q, 1., r * R); T = lambda pts, g, q=t: c.linea([(x + a * R, y + b * R) for a, b in pts], g * R, q); o = o or FONDOS[k]
    if k == 'a': E(.04, .66, .20); B(-.30, .06, .20, .30); B(-.14, -.60, .20, .30); B(-.40, -.84, .46, -.58)
    if k == 'b':
        B(-.90, -.62, -.74, .56); B(-.80, -.34, .90, -.02); B(.76, -.62, .92, -.10); P([(-.30, -.05), (-.30, .26), (.50, .26), *_arco(.56, -.04, .30, 80, 0, 6), (.86, -.05)]); B(-.68, .02, -.38, .24, t, .10)
    if k == 'c':
        P([(.86, -.02), *_arco(0, -.02, .86, 0, -180)[1:]]); B(-.34, -.94, .34, -.78); B(-.94, -.06, .94, .08, t, .06)
        for a in (-.42, 0, .42): T([(a - .05, .26), (a + .08, .42), (a - .08, .60), (a + .05, .80)], .13)
    if k == 'd':
        T([(-.95, .62), (-.66, .62), (-.38, -.26), (.62, -.26)], .13); P([(-.56, .42), (.92, .42), (.70, -.10), (-.42, -.10)]); [T([(-.50 + a, .36), (-.38 + a * .86, -.10)], .055, o) for a in (.36, .72, 1.08)]; T([(-.5, .16), (.8, .16)], .055, o); E(-.24, -.60, .17); E(.50, -.60, .17); E(-.24, -.60, .06, q=o); E(.50, -.60, .06, q=o)
    if k == 'e': B(-.27, -.80, .27, .80); B(-.80, -.27, .80, .27)
    if k == 'f':
        for a, b, s in ((-.58, .22, .82), (.58, .22, .82), (0, .40, 1.)):
            E(a, b + .10 * s, .27 * s, q=o); P([(a - .44 * s, b - .72 * s), (a + .44 * s, b - .72 * s), *_arco(a, b - .55 * s, .44 * s, 0, 180)], o); E(a, b + .10 * s, .21 * s); P([(a - .36 * s, b - .72 * s), (a + .36 * s, b - .72 * s), *_arco(a, b - .55 * s, .36 * s, 0, 180)])
        B(-.96, -.70, .96, -.42, o); B(-.92, -.72, .92, -.50, t, .06); B(-.66, -.90, -.48, -.6); B(.48, -.90, .66, -.6)
    if k == 'g': P([p for n in range(8) for p in [(r * math.cos(rad(n * 45 + q)), r * math.sin(rad(n * 45 + q))) for q, r in ((-14, .62), (-10, .92), (10, .92), (14, .62), (22.5, .63))]]); E(0, 0, .28, q=o)
    if k == 'h': P([(0, .92), (.36, .74), (.76, .66), (.74, .10), (.56, -.40), (0, -.92), (-.56, -.40), (-.74, .10), (-.76, .66), (-.36, .74)]); P([(0, .72), (.30, .57), (.58, .51), (.56, .10), (.42, -.30), (0, -.68)], o)


def rombo(c, x=0., y=0., R=.15, borde_='#c9973f', dentro='#1a2b57', cruz='#ffda76'):
    """La marca corta de la Alianza: una cruz dentro de un rombo."""
    for r, q in ((1., '#6b4417'), (.94, borde_), (.76, '#6b4417'), (.70, dentro)): c.poli([(x + a * R * r, y + b * R * r) for a, b in ((0, 1), (1, 0), (0, -1), (-1, 0))], q)
    c.caja(x - .10 * R, y - .38 * R, x + .10 * R, y + .38 * R, cruz); c.caja(x - .38 * R, y - .10 * R, x + .38 * R, y + .10 * R, cruz)
