# Los muebles del Nivel 0. Cada funcion es una pieza y su nombre es el del archivo.
#   sh piezas.sh oficina                todas
#   sh piezas.sh oficina escritorio     solo esa
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pieza import *

NOGAL, ROBLE = madera('#6d4027'), madera('#8a5a36'); OSCURA = madera('#4a2c22', canto=1.3)
GRIS, ACERO, HIERRO = metal('#7f868e', .25), metal('#a9afb5'), metal('#3b3d48', canto=1.4)
NEGRO, BEIGE = plastico('#2c2e39'), plastico('#c9bd9c', 1.1, .06); HOJA = papel(); LATON = metal('#c9973f', canto=1.3)


def tirador(P, x, y, z, w=.12): P.caja(x, y, z, w, .022, .018, HIERRO, .005)


def pantalla(c):
    """Un monitor encendido: renglones de texto sobre azul."""
    c.C = c.base * (.62 + .5 * np.exp(-((c.X / c.w * 1.7) ** 2 + (c.Y / c.h * 1.7) ** 2)))[..., None]; g = np.random.default_rng(7)
    for k in range(7): y = c.h * (.36 - k * .115); c.caja(-c.w * .40, y, -c.w * .40 + c.w * g.uniform(.25, .75), y + c.h * .045, '#d8f2ff', .85)
    c.tinta((np.sin(c.Y / c.px * 1.6) > .2) * 1., '#16324a', .16)


def escritorio():
    P = Pieza('escritorio', 'Escritorio', 512); P.parte = 'tablero'; P.caja(0, 0, .705, .98, .66, .042, ROBLE, .008)
    P.parte = 'cajonera'; P.caja(.30, .02, .03, .33, .56, .675, NOGAL, .006, quita='tu')
    for k, (z, h) in enumerate(((.055, .27), (.335, .165), (.51, .165))): P.caja(.30, -.268, z, .29, .024, h, NOGAL, .006, quita='bu'); tirador(P, .30, -.29, z + h * .62)
    P.parte = 'costado'; P.caja(-.455, .02, 0, .036, .56, .705, NOGAL, .006, quita='tu'); P.caja(-.15, .25, .20, .60, .024, .505, NOGAL, .005, quita='tu')
    P.parte = 'monitor'
    with P.en(-.17, .06, .747, -14):
        P.caja(0, .02, 0, .24, .20, .022, BEIGE, .006, quita='u'); P.caja(0, .02, .02, .09, .09, .03, BEIGE, 0, quita='tu'); P.caja(0, 0, .045, .37, .14, .315, BEIGE, .012); P.prisma([(-.15, .075), (.15, .075), (.12, .30), (-.12, .30)], .17, BEIGE, 'y', 0, .15, 0, .02)
        P.caja(.13, -.075, .058, .03, .01, .014, NEGRO, 0, quita='bu'); P.parte = 'luz_pantalla'; P.caja(0, -.071, .088, .305, .008, .235, liso('#4f8fc0'), .003, quita='b')['f'].pon(pantalla)
    P.parte = 'teclado'
    with P.en(-.15, -.21, .747, -5):
        def teclas(c): c.tinta(((np.abs(c.X / .0212 % 1 - .5) < .38) & (np.abs(c.Y / .0215 % 1 - .5) < .36) & (c.D > .008)) * 1., '#e4dabd', .9)
        P.caja(0, 0, 0, .34, .125, .020, plastico('#8f866f'), .004, quita='u')['t'].pon(teclas)
    P.parte = 'papeles'
    for x, y, z, g in ((.29, .10, 0, 8), (.30, .09, .006, -11), (.28, .11, .012, 3)):
        with P.en(x, y, .747 + z, g): P.caja(0, 0, 0, .21, .29, .005, HOJA, 0, quita='u')
    P.parte = 'taza'; P.torno([(.031, 0), (.036, .085), (.029, .085), (.027, .02)], plastico('#a63f3c'), 8, .33, -.20, .747, tapas=False); P.torno([(.028, .065)] * 1 + [(1e-6, .066)], liso('#3a2118'), 8, .33, -.20, .747, tapas=False); P.guarda()


def silla():
    P = Pieza('silla', 'Silla de oficina', 256); T = tela('#3d4152', canto=1.35); P.parte = 'base'
    for k in range(5):
        a = TAU * k / 5 + .3; x, y = math.sin(a), -math.cos(a); P.tubo([(x * .04, y * .04, .115), (x * .24, y * .24, .075)], [.026, .016], HIERRO, 4); P.torno([(.024, -.014), (.024, .014)], NEGRO, 6, x * .25, y * .25, .026, 'x')
    P.torno([(.030, .10), (.030, .27)], HIERRO, 7, tapas=False); P.torno([(.018, .27), (.018, .40)], ACERO, 6, tapas=False); P.caja(0, 0, .385, .22, .22, .03, HIERRO, .006, quita='t')
    P.parte = 'asiento'; P.caja(0, -.01, .41, .47, .46, .075, T, .026, 2, infla=.014)
    P.parte = 'respaldo'; P.prisma([(.13, .40), (.215, .43), (.255, .60), (.225, .60), (.19, .46), (.12, .435)], .06, HIERRO, 'x', 0, 0, 0, .004)
    with P.en(0, .225, .56, inclina=-9): P.caja(0, 0, 0, .43, .065, .43, T, .024, 2)
    P.parte = 'brazos'
    for x in (-.255, .255): P.tubo([(x * .8, .02, .42), (x, .03, .43), (x, .05, .60)], .012, HIERRO, 4, False); P.caja(x, -.01, .60, .05, .25, .026, NEGRO, .009)
    P.guarda()


def _archivero(nombre, titulo, abierto=None, mat=GRIS):
    P = Pieza(nombre, titulo, 512); P.parte = 'mueble'; P.caja(0, .02, 0, .47, .60, 1.30, mat, .008, quita='u'); P.caja(0, -.01, 0, .43, .58, .05, HIERRO, 0, quita='tu')
    for k in range(4):
        z = .065 + k * .305; fuera = .30 if k == abierto else 0; y = -.287 - fuera; P.parte = 'cajon%d' % (k + 1); f = P.caja(0, y, z, .42, .028, .285, mat, .007, quita='' if fuera else 'b')['f']
        f.pon(lambda c: (c.marco(-.055, .015, .055, .075, .006, '#4a4d55'), c.caja(-.048, .022, .048, .068, '#e8dfc4'), c.linea([(-.035, .053), (.03, .053)], .005, '#6d6a78'), c.linea([(-.035, .038), (.012, .038)], .005, '#6d6a78'))); P.caja(0, y - .024, z + .085, .13, .024, .020, ACERO, .005, quita='b')
        if fuera:
            for x in (-.195, .195): P.caja(x, y + .16, z + .02, .012, .30, .20, mat, 0, quita='u')
            P.caja(0, y + .16, z + .015, .38, .30, .01, HIERRO, 0, quita='u'); g = np.random.default_rng(3)
            for j in range(9): P.caja(g.uniform(-.01, .01), y + .035 + j * .029, z + .03, .345, .012, g.uniform(.19, .235), carton(['#c9a15c', '#d3b47c', '#a65a48', '#5f7f86'][j * 7 % 4]), 0, quita='u')
    P.guarda()


def archivero(): _archivero('archivero', 'Archivero')
def archivero_2(): _archivero('archivero-2', 'Archivero abierto', 2, metal('#8d8672', .5))


def bulto(P, x, y, z, a, f, h, g, mat, abierta=False, marca=0):
    """Una caja de carton con su cinta. marca: que lleva pintado."""
    with P.en(x, y, z, g):
        cinta = lambda c: c.caja(-.028, -9, .028, 9, '#d8c08c', .85)
        def lado(c):
            c.caja(-.028, c.h / 2 - .05, .028, 9, '#d8c08c', .85)
            if marca == 1: [c.poli([(q - .022, -.05), (q + .022, -.05), (q + .022, -.02), (q + .036, -.02), (q, .02), (q - .036, -.02), (q - .022, -.02)], '#5b3a26', .85) for q in (c.w * .28 - .045, c.w * .28 + .045)]
            if marca == 2: c.caja(-c.w * .38, -c.h * .30, -c.w * .06, c.h * .06, '#eee4c8'); [c.linea([(-c.w * .34, -c.h * .24 + k * .025), (-c.w * .12, -c.h * .24 + k * .025)], .006, '#6d6a78') for k in range(3)]
        r = P.caja(0, 0, 0, a, f, h, mat, .007, quita='tu' if abierta else 'u'); r['f'].pon(lado); r['b'].pon(lado)
        if not abierta: r['t'].pon(cinta); return
        P._cara([(-a / 2 + .01, -f / 2 + .01, h - .05), (a / 2 - .01, -f / 2 + .01, h - .05), (a / 2 - .01, f / 2 - .01, h - .05), (-a / 2 + .01, f / 2 - .01, h - .05)], liso('#3d2a22'))
        for sx, sy, w, l, gi in ((0, -1, a, f, 0), (0, 1, a, f, 180), (-1, 0, f, a, -90), (1, 0, f, a, 90)):
            with P.en(sx * a / 2, sy * f / 2, h, gi, inclina=-38 if sy else -20): P.caja(0, -l * .22, -.004, w - .012, l * .44, .008, mat, 0)


def cajas():
    P = Pieza('cajas', 'Cajas de cartón', 512); P.parte = 'grande'; bulto(P, -.17, .10, 0, .52, .48, .42, 4, carton(), marca=1); P.parte = 'lado'; bulto(P, .27, -.12, 0, .36, .42, .34, -9, carton('#a87a4c'), marca=2); P.parte = 'arriba'; bulto(P, -.14, .10, .42, .38, .34, .28, 17, carton('#c4935d')); P.guarda()


def cajas_2():
    P = Pieza('cajas-2', 'Cajas de cartón abiertas', 512); P.parte = 'abierta'; bulto(P, -.12, -.10, 0, .50, .44, .34, -8, carton('#c4935d'), True, 2); P.parte = 'alta'; bulto(P, .24, .22, 0, .36, .36, .56, 6, carton(), marca=1)
    P.parte = 'dentro'
    for k, (x, g) in enumerate(((-.22, 9), (-.13, -6), (-.03, 12))):
        with P.en(x, -.08, .20, g, ladea=(-9, 4, 12)[k]): P.caja(0, 0, 0, .035, .24, .24, carton(['#5f7f86', '#a65a48', '#c9a15c'][k]), 0, quita='u')
    P.guarda()


def _sofa(nombre, titulo, ancho, color, plazas):
    T = tela(color); P = Pieza(nombre, titulo, 512); a = ancho / 2; P.parte = 'cuerpo'; P.caja(0, .03, .07, ancho - .10, .66, .20, T, .02, quita='u')
    for x in (-a + .07, a - .07):
        for y in (-.26, .30): P.caja(x, y, 0, .05, .05, .075, OSCURA, 0, quita='tu')
    P.parte = 'respaldo'
    with P.en(0, .29, .20, inclina=-8): P.caja(0, 0, 0, ancho - .12, .17, .60, T, .05, 2)
    P.parte = 'brazos'
    for x in (-a + .075, a - .075): P.caja(x, 0, .07, .15, .74, .46, T, .045, 2, quita='u')
    w = (ancho - .30) / plazas; P.parte = 'cojines'
    for k in range(plazas):
        x = (k - (plazas - 1) / 2) * w; P.caja(x, -.05, .265, w - .008, .56, .145, T, .035, 2, infla=.02)
        with P.en(x, .19, .405, inclina=-14): P.caja(0, 0, 0, w - .012, .11, .31, T, .035, 2)
    P.guarda()


def sofa(): _sofa('sofa', 'Sofá', .98, '#8a3b40', 2)
def sillon(): _sofa('sillon', 'Sillón', .84, '#3f5f8a', 1)


def lampara():
    P = Pieza('lampara', 'Lámpara fluorescente', 256, suelo=False); M = metal('#d9d6c6', canto=1.05); P.parte = 'marco'      # cuelga: su techo es z = 0
    for y in (-.262, .262): P.caja(0, y, -.032, 1.08, .034, .032, M, .005, quita='t')
    for x in (-.522, .522): P.caja(x, 0, -.032, .034, .49, .032, M, .005, quita='t')
    P.parte = 'luz_difusor'
    def rejilla(c): d = np.minimum(np.abs(c.Y - .11), np.abs(c.Y + .11)); c.C = c.base * (.86 + .16 * np.exp(-(d / .055) ** 2) - .05 * ((np.abs(c.X / .042 % 1 - .5) > .43) | (np.abs(c.Y / .042 % 1 - .5) > .43)))[..., None]
    P.plana([(-.51, .25, -.012), (.51, .25, -.012), (.51, -.25, -.012), (-.51, -.25, -.012)], liso('#fffbe4')).pon(rejilla); P.guarda()


def sillas():
    P = Pieza('sillas', 'Sillas apiladas', 256); T = plastico('#3f4354', 1.35, .06)
    for k in range(5):
        P.parte = 'silla%d' % (k + 1)
        with P.en((k % 2) * .012, .03 - k * .022, k * .105, (k % 3 - 1) * 2.5):
            P.caja(0, -.02, .435, .44, .42, .022, T, .008); P.prisma([(.18, .44), (.205, .44), (.285, .86), (.262, .86)], .42, T, 'x', 0, 0, 0, .008)
            if k in (0, 4) or 1:
                for x in (-.20, .20):
                    P.tubo([(x, -.21, .43), (x * 1.08, -.25, 0 if k == 0 else .34)], .010, ACERO, 4, False); P.tubo([(x, .17, .43), (x * 1.08, .24, 0 if k == 0 else .34)], .010, ACERO, 4, False)
    P.guarda()


def estanteria():
    P = Pieza('estanteria', 'Estantería de archivos', 512); g = np.random.default_rng(11); P.parte = 'mueble'
    for x in (-.475, .475): P.caja(x, 0, 0, .036, .40, 2.02, NOGAL, .006, quita='u')
    P.caja(0, .185, .04, .92, .016, 1.94, OSCURA, 0, quita='btulr')
    for k in range(6): P.caja(0, 0, .05 + k * .385, .92, .385, .030, NOGAL, .004, quita='lr')
    lomos = ['#8f3f3a', '#3f5f8a', '#b8893e', '#3f7a58', '#8d8f96', '#6f5088', '#c9b98d']; P.parte = 'carpetas'
    for k in range(5):
        x = -.445
        while x < .40:
            w = g.choice([.034, .046, .062, .075]); h = g.uniform(.25, .325); c = lomos[g.integers(7)]
            if g.random() < .13: x += w; continue
            f = P.caja(x + w / 2, .02 + g.uniform(-.012, .012), .08 + k * .385, w - .003, .29, h, carton(c, 1.2), 0, quita='bu')['f']
            if w > .05: f.pon(lambda c: (c.caja(-c.w * .32, c.h * .10, c.w * .32, c.h * .34, '#e9dfc6'), c.elipse(0, -c.h * .30, .010, .010, '#2b2430')))
            else: f.pon(lambda c: (c.caja(-9, c.h * .26, 9, c.h * .31, '#e6c778', .8), c.caja(-9, -c.h * .34, 9, -c.h * .30, '#e6c778', .8)))
            x += w
    P.guarda()


def carrito():
    P = Pieza('carrito', 'Carrito de archivo', 256); M = metal('#6d7a86', .35); P.parte = 'carro'
    for x in (-.36, .36):
        for y in (-.18, .18): P.torno([(.045, -.018), (.045, .018)], NEGRO, 8, x, y, .045, 'x'); P.caja(x, y, .08, .03, .03, .70, ACERO, 0, quita='tu')
    for z in (.10, .46): P.caja(0, 0, z, .78, .44, .025, M, .005); P.caja(0, -.215, z + .02, .78, .014, .10, M, .004); P.caja(0, .215, z + .02, .78, .014, .10, M, .004); P.caja(-.385, 0, z + .02, .014, .42, .10, M, .004); P.caja(.385, 0, z + .02, .014, .42, .10, M, .004)
    P.parte = 'asa'; P.tubo([(-.36, .18, .76), (-.42, .18, .92), (-.42, -.18, .92), (-.36, -.18, .76)], .014, ACERO, 6); g = np.random.default_rng(4); P.parte = 'carpetas'
    for z, n in ((.125, 7), (.485, 8)):
        x = -.33
        for k in range(n): w = g.uniform(.045, .085); P.caja(x + w / 2, 0, z, w - .004, .33, g.uniform(.22, .30), carton(['#c9a15c', '#a65a48', '#5f7f86', '#d8c08c'][g.integers(4)]), 0, quita='u'); x += w
    P.guarda()


def mesa():
    P = Pieza('mesa', 'Mesa', 256); P.parte = 'tablero'; P.caja(0, 0, .70, 1.0, .74, .04, ROBLE, .008); P.caja(0, 0, .64, .88, .60, .06, NOGAL, 0, quita='tu'); P.parte = 'patas'
    for x in (-.43, .43):
        for y in (-.30, .30): P.caja(x, y, 0, .055, .055, .70, NOGAL, .005, quita='tu')
    P.parte = 'cosas'
    with P.en(-.20, -.08, .74, 12): P.caja(0, 0, 0, .21, .29, .004, HOJA, 0, quita='u')
    with P.en(-.17, -.06, .744, -7): P.caja(0, 0, 0, .21, .29, .004, HOJA, 0, quita='u')
    P.torno([(.030, 0), (.038, .10), (.031, .10), (.028, .03)], liso('#e8e0cf'), 8, .24, .10, .74, tapas=False); P.guarda()


def planta():
    P = Pieza('planta', 'Planta de oficina', 256); V1, V2 = liso('#3f8a45', 1.25), liso('#2f6f3d', 1.3); P.parte = 'maceta'; P.torno([(.15, 0), (.20, .30), (.225, .30), (.225, .36), (.19, .36)], plastico('#a9583a', 1.2, .05), 10); P.torno([(.19, .335), (1e-6, .34)], liso('#3a2520'), 10, tapas=False); P.parte = 'hojas'; g = np.random.default_rng(8)
    for k in range(17):
        a = k * 2.4; f = k / 16; l = .52 - f * .12; e = rad(18 + f * 62); d = V((math.cos(a), math.sin(a), 0)); lado = V((-d.y, d.x, 0)); w = .062; L = [V((0, 0, .34)) + d * (l * t * math.cos(e) + .02) + V((0, 0, 1)) * (l * 1.55 * t * math.sin(e) - .30 * t ** 2.6 * (1.15 - f)) for t in (0, .33, .66, 1)]; W = [.010, w, w * .85, .004]; m = V2 if k % 3 == 0 else V1
        for i in range(3):
            c0, c1 = L[i], L[i + 1]; q = V((0, 0, .022)); a0, b0, a1, b1 = c0 - lado * W[i] + q * (i > 0), c0 + lado * W[i] + q * (i > 0), c1 - lado * W[i + 1] + q * (i < 2), c1 + lado * W[i + 1] + q * (i < 2)
            P._cara([c0, c1, a1, a0][::-1], m); P._cara([c0, b0, b1, c1][::-1], V1 if m is V2 else V2); P._cara([c0, c1, a1, a0], V2); P._cara([c0, b0, b1, c1], V2)
    P.guarda()



def fotocopiadora():
    P = Pieza('fotocopiadora', 'Fotocopiadora', 512); B, D, O = plastico('#cdc8ba', 1.12, .05), plastico('#b7b2a4', 1.15, .05), plastico('#4a5261', 1.3, .06); P.parte = 'mueble'
    P.caja(0, .02, 0, .68, .50, .05, NEGRO, 0, quita='tu'); P.caja(0, .02, .05, .76, .56, .70, B, .014, quita='u'); P.parte = 'cajones'
    for k, z in enumerate((.085, .305, .525)):
        P.caja(0, -.262, z, .68, .022, .195, D, .007, quita='b')['f'].pon(lambda c, k=k: (c.caja(-.31, .045, -.245, .075, '#eee7d2'), c.linea([(-.30, .06), (-.27 + k * .008, .06)], .006, '#5a5c69'), c.tinta(suave(.012, .0, c.D), '#7d7a70', .5)))
        P.caja(0, -.276, z + .135, .24, .016, .026, O, .005, quita='b')
    P.parte = 'salida'; P.caja(-.03, .03, .75, .64, .50, .13, liso('#23222c'), 0, quita='tu')['f'].pon(lambda c: c.tinta(suave(-.01, .06, c.Y), '#0f0e15', .8)); P.caja(-.355, .02, .75, .05, .56, .13, B, .008, quita='tu'); P.caja(.335, .02, .75, .09, .56, .13, B, .008, quita='tu'); P.caja(-.03, -.10, .75, .62, .34, .012, O, .004, quita='u')
    P.parte = 'copias'; g = np.random.default_rng(5)
    for k in range(4):
        with P.en(-.05, -.15, .764 + k * .005, g.uniform(-7, 7)): P.caja(0, 0, 0, .30, .212, .004, HOJA, 0, quita='u' if not k else 'ub')
    P.parte = 'escaner'; P.caja(0, .02, .88, .78, .58, .105, B, .016); P.parte = 'luz_barrido'; P.caja(-.05, -.215, .981, .60, .012, .009, liso('#bff2ff'), 0, quita='ub'); P.parte = 'tapa'; P.caja(-.05, .05, .987, .66, .50, .040, O, .012, quita='u'); P.parte = 'alimentador'
    P.prisma([(-.20, 1.025), (.24, 1.025), (.24, 1.075), (.17, 1.115), (-.13, 1.115), (-.20, 1.075)], .23, B, 'x', -.26, .03, 0, .010, quita='u')
    with P.en(-.155, .05, 1.060, ladea=-13):
        P.caja(.16, 0, 0, .34, .34, .012, O, .004)
        for k in range(3): P.caja(.135 + k * .004, .004 * k, .012 + k * .004, .297, .212, .004, HOJA, 0, quita='u' if not k else 'ulrb')
    P.parte = 'panel'
    with P.en(.185, -.300, .945, inclina=24):
        P.caja(0, 0, 0, .36, .135, .030, NEGRO, .008)['t'].pon(lambda c: [c.caja(-.005 + i * .030, -.040 + j * .027, .017 + i * .030, -.022 + j * .027, '#d8d2c0') for i in range(3) for j in range(3)]); P.parte = 'luz_pantalla'; P.caja(-.090, .004, .029, .135, .080, .005, liso('#8fdcc0'), 0, quita='u')['t'].pon(lambda c: [c.linea([(-.055, .024 - k * .016), (.0 + .018 * (k % 3), .024 - k * .016)], .006, '#1f4a42') for k in range(4)]); P.parte = 'luz_boton'; P.torno([(.017, .029), (.015, .037), (1e-6, .038)], liso('#63e089'), 8, .135, .010, 0, tapas=False)
    P.guarda()


def hojas():
    P = Pieza('hojas', 'Hojas en blanco', 256, afuera=.12); g = np.random.default_rng(21); B = papel('#f1ecdc')
    for k, (x, y, a, z) in enumerate(((-.24, .18, 20, 0), (-.10, .10, -14, .004), (.18, .24, 52, 0), (.26, -.12, 8, 0), (.14, -.24, -34, .004), (-.26, -.20, 71, 0), (-.02, -.05, 38, .008))):
        P.parte = 'hoja%d' % (k + 1)
        with P.en(x, y, .004 + z, a):
            if k % 3 == 1: P.isla([([(-.105, -.148, 0), (.105, -.148, 0), (.105, .06, 0), (-.105, .06, 0)], [(-.105, -.148), (.105, -.148), (.105, .06), (-.105, .06)]), ([(-.105, .06, 0), (.105, .06, 0), (.105, .14, .045), (-.105, .14, .03)], [(-.105, .06), (.105, .06), (.105, .148), (-.105, .148)])], B)
            else: P.caja(0, 0, 0, .21, .297, .003, B, 0, quita='ufblr')
    P.parte = 'bola'; P.torno([(.018, 0), (.048, .022), (.052, .052), (.030, .085)], papel('#e6dfcb'), 6, .02, .33, 0); P.torno([(.016, 0), (.040, .02), (.040, .045), (.02, .07)], papel('#e6dfcb'), 6, -.36, -.02, 0); P.guarda()


def baliza():
    P = Pieza('baliza', 'Baliza de orientación', 256, suelo=False); P.parte = 'placa'; P.caja(0, 0, 0, .66, .66, .022, metal('#3a2b34', canto=1.5), .008, quita='u')
    def rombo(c): [c.poli([(0, r), (r, 0), (0, -r), (-r, 0)], q) for r, q in ((.295, '#8a5a2a'), (.283, '#f0c25e'), (.243, '#a8702f'), (.235, '#2c2030'))]; [c.elipse(x, y, .022, .022, '#c9973f') for x in (-.27, .27) for y in (-.27, .27)]
    P.caras[0][3] and P.caras[0][3].pinta; [i for i in P.islas if i.polis[0][2].z > .9][0].pon(rombo)
    P.parte = 'luz_cruz'
    for x, y, w, h in ((0, 0, .30, .055), (0, .0891, .055, .1232), (0, -.0891, .055, .1232)): P.caja(x, y, .018, w, h, .014, liso('#ffdf86'), .004, quita='u')
    P.guarda()


def _llanta(P, x, y, r=.205, plana=False):
    P.parte = 'llantas'
    with P.en(x, y, r * (.86 if plana else 1)): P.torno([(r * .82, -.075), (r, -.045), (r, .045), (r * .82, .075)], plastico('#26252d', 1.5, 0), 12, eje='y', tapas=False); P.torno([(r * .60, -.07), (r * .60, .07)], NEGRO, 8, eje='y', tapas=False); [P.torno([(r * .82, s * .072), (r * .60, s * .055), (.04, s * .068), (1e-6, s * .072)][::s], metal('#9a9aa0', .6), 12, eje='y', tapas=False) for s in (1, -1)]


def auto():
    P = Pieza('auto', 'Auto destartalado', 512, suelo=True); R = metal('#94403a', .62, 1.22); C = metal('#a9a59b', .5); P.parte = 'carroceria'; f = 1.04
    def costado(c):
        for x in (-.02, .62): c.linea([(x, -.13), (x, .24)], .008, '#4a2226')
        c.linea([(-9, -.02), (9, -.02)], .012, '#6f2c2c', .7); c.linea([(-9, -.004), (9, -.004)], .005, '#c77262', .6); c.caja(.45, .06, .57, .085, '#d9d4c6'); c.caja(-.20, .06, -.08, .085, '#d9d4c6')
        c.tinta(suave(.50, .62, nubes(c.X * 5, c.Y * 9, 3, 4) + .30 * suave(.0, -.20, c.Y)), '#6f3d26', .85)
    b = P.prisma([(-1.10, .22), (-1.10, .47), (-1.02, .60), (-.50, .665), (.84, .665), (1.06, .60), (1.10, .44), (1.10, .22)], f, R, 'y', bisel=.035)
    for l in 'fb': b[l].pon(costado)
    P.parte = 'cabina'; V_ = [(-.56, .66), (-.27, 1.06), (.50, 1.09), (.90, .66)]
    def ventanas(c):
        m = .5 * (c.h); k = lambda q: [(x * (1 if c.lado else -1) + c.dx, y - .875) for x, y in q]
        for q in ([(-.44, .70), (-.23, 1.01), (.09, 1.02), (.09, .70)], [(.15, .70), (.15, 1.02), (.46, 1.03), (.74, .70)]): c.poli(k(q), '#2d3d4d'); c.poli(k([(q[0][0] + .06, .70), (q[1][0] + .10, q[1][1]), (q[1][0] + .17, q[1][1]), (q[0][0] + .15, .70)]), '#7f9bab', .5)
    b = P.prisma(V_, .90, R, 'y', bisel=.03)
    for l, s in (('f', 1), ('b', 0)): b[l].pon(lambda c, s=s: (setattr(c, 'lado', s), setattr(c, 'dx', -(.17 if s else -.17)), ventanas(c)))
    vid = Mat('#33465a', lambda c: c.base * (.9 + .5 * suave(.06, 0, np.abs(c.X * .8 + c.Y - .02) - .06))[..., None]); P.parte = 'parabrisas'
    for (x0, z0), (x1, z1), s in (((-.575, .69), (-.300, 1.055), -1), ((.905, .69), (.535, 1.075), 1)):
        p = [(x0, -.36, z0), (x0, .36, z0), (x1, .33, z1 - .03), (x1, -.33, z1 - .03)]; p = [(a + s * .012, b, c + .012) for a, b, c in p]; i = P.plana(p if s > 0 else p[::-1], vid)
        if s < 0: i.pon(lambda c: [c.linea([(.10, .04), (.10 + .22 * math.cos(a), .04 + .20 * math.sin(a))], .006, '#c9d8e0', .8) for a in (.3, 1.2, 2.2, 3.1, 4.0, 5.2)] and c.elipse(.10, .04, .022, .022, '#c9d8e0'))
    P.parte = 'defensas'
    for x in (-1.12, 1.12): P.caja(x, 0, .24, .07, 1.06, .10, C, .02)
    P.parte = 'faros'
    for y in (-.36, .36): P.torno([(.085, 0), (.085, .03), (.06, .045)], C, 10, -1.075, y, .50, 'x'); P.torno([(.062, .0), (.045, .012)], liso('#e9dfb2'), 10, -1.09, y, .50, 'x'); P.caja(1.10, y, .46, .03, .15, .085, liso('#a4302c'), .006)
    [i for i in P.islas][-1]; P.parte = 'parrilla'; P.caja(-1.085, 0, .43, .03, .50, .12, NEGRO, .005)['l'].pon(lambda c: [c.caja(-9, y, 9, y + .010, '#8f8d8a') for y in (-.04, -.015, .01, .035)])
    for x, y, pl in ((-.66, -.47, 0), (.68, -.47, 1), (-.66, .47, 0), (.68, .47, 0)): _llanta(P, x, y, plana=pl)
    P.guarda()


def pilar():
    """Mide 3 metros: el juego lo estira hasta el techo que le toque."""
    P = Pieza('pilar', 'Pilar de refuerzo', 512, afuera=.3); A, B = liso('#c9a55c', 1.2), madera('#8a6238', canto=1.3); P.parte = 'fuste'; r = P.caja(0, 0, .30, .56, .56, 2.40, A, .02, quita='tu')
    def cara(c): c.caja(-.19, -1.10, .19, 1.10, '#b28d47'); c.marco(-.19, -1.10, .19, 1.10, .012, '#8d6a34'); c.marco(-.205, -1.115, .205, 1.115, .012, '#e2c581'); c.tinta(suave(.60, .74, nubes(c.X * 3, c.Y * 3, 5, 4)), '#8d6a34', .35); c.tinta(suave(-.7, -1.2, c.Y), '#7a5a34', .5)
    r['f'].pon(cara)
    for l in 'blr': r[l].como = r['f']
    P.parte = 'base'; P.caja(0, 0, 0, .74, .74, .18, B, .014, quita='u'); P.caja(0, 0, .18, .65, .65, .12, B, .03, quita='u'); P.parte = 'remate'; P.caja(0, 0, 2.70, .65, .65, .12, B, .03, quita='t'); P.caja(0, 0, 2.82, .74, .74, .18, B, .014, quita='t'); P.guarda()


# ---------- puertas. La hoja va de la bisagra (x 0) al canto (x 1); el juego la estira a lo ancho de cada hueco.
def _puerta(nombre, titulo, color, panel, metalico, luz=False):
    M_ = madera(color, .8, canto=1.22); P = Pieza(nombre, titulo, 512, suelo=False); P.parte = 'hoja'; r = P.caja(.5, 0, .012, 1., .046, 2.05, M_, .006)
    def cara(c, s=1):
        for y0, y1 in ((-.90, -.12), (.06, .90)):
            c.caja(-.355, y0, .355, y1, tono(panel, .82)); c.marco(-.355, y0, .355, y1, .012, tono(color, .55)); c.marco(-.372, y0 - .017, .372, y1 + .017, .010, tono(color, 1.32)); c.caja(-.30, y0 + .055, .30, y1 - .055, tono(panel, 1.06)); c.marco(-.30, y0 + .055, .30, y1 - .055, .010, tono(panel, 1.30)); c.tinta((np.abs(c.X) < .29) * (c.Y > y0 + .07) * (c.Y < y1 - .07) * nubes(c.X * 4, c.Y * 46, 3, 2), tono(panel, .72), .5)
        c.tinta(suave(-.80, -1.02, c.Y + .05 * nubes(c.X * 9, c.Y * 9, 2)), '#3a2420', .45); c.tinta(np.exp(-((c.X - s * .40) ** 2 / .004 + (c.Y - .0) ** 2 / .02)), '#3a2420', .35)
    r['f'].pon(lambda c: cara(c, 1)); r['b'].pon(lambda c: cara(c, -1)); P.parte = 'herrajes'
    for s in (-1, 1): P.caja(.905, s * .027, .93, .062, .010, .20, metalico, .003); P.torno([(.012, 0), (.012, .035), (.030, .045), (.033, .062), (.022, .076)], metalico, 8, .905, 0, 1.03, 'y') if s < 0 else None
    with P.en(.905, 0, 1.03, 180): P.torno([(.012, 0), (.012, .035), (.030, .045), (.033, .062), (.022, .076)], metalico, 8, 0, 0, 0, 'y')
    if luz: P.parte = 'luz_marco'; [P.caja(.5, s * .026, z, .60, .006, .022, liso('#d9b8ff'), 0) for s in (-1, 1) for z in (.19, .87, 1.13, 1.85)]
    P.guarda()


def puerta(): _puerta('puerta', 'Puerta', '#7d4d2e', '#8f5a36', LATON)
def portal(): _puerta('portal', 'Puerta a otro nivel', '#4d2f78', '#6a45a0', LATON, True)


def _marco(nombre, titulo, color, medio, luz=False):
    """Un hueco de una casilla. «medio»: la mitad izquierda de una puerta doble."""
    M_ = madera(color, .8, canto=1.25); P = Pieza(nombre, titulo, 256, suelo=False); P.parte = 'marco'
    for x in ((-.468,) if medio else (-.468, .468)): P.caja(x, 0, 0, .066, .22, 2.10, M_, .008, quita='tu')
    P.caja(0, 0, 2.045, 1.0, .22, .075, M_, .008, quita='lr')
    if luz: P.parte = 'luz_umbral'; P.caja(0, 0, 0, 1.0 if medio else .87, .10, .010, liso('#c99cff'), 0, quita='u')
    P.guarda()


def marco(): _marco('marco', 'Marco de puerta', '#5f3a24', False)
def marco_medio(): _marco('marco-medio', 'Marco de puerta doble', '#5f3a24', True)
def marco_portal(): _marco('marco-portal', 'Marco de la puerta a otro nivel', '#3d2360', False, True)
def marco_portal_medio(): _marco('marco-portal-medio', 'Marco doble de la puerta a otro nivel', '#3d2360', True, True)


if __name__ == '__main__': construye(globals())
