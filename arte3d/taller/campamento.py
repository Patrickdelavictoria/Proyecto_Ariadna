# Lo del campamento de la Alianza: puestos, estandartes, sello, catres, entrenamiento y las placas de sus edificios.
#   sh piezas.sh campamento            todas
#   sh piezas.sh campamento sello      solo esa
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pieza import *
from simbolos import emblema, icono, rombo, FONDOS

ROBLE, NOGAL, OSCURA = madera('#8a5a36'), madera('#6d4027'), madera('#4a2c22', canto=1.3); TABLAS = madera('#9a6a3c', 1.1, .115); CAJON = madera('#8f6238', 1.1, .100)
ORO, ACERO, HIERRO = metal('#c9973f', canto=1.35), metal('#a9afb5'), metal('#3b3d48', canto=1.4); NEGRO = plastico('#2c2e39'); MARINO = madera('#23396f', .40, canto=1.4); CUERDA = tela('#b79a63', 0)


def marmol(base='#e4dfd6'):
    def f(c): v = np.abs(nubes(c.X * 2.2 + 3, c.Y * 2.2, c.s, 4) - .5); return c.base * ((.96 + .05 * nubes(c.X * 5, c.Y * 5, c.s + 2)) * (1 - .15 * suave(.035, .0, v)))[..., None]
    return Mat(base, f, 1.05, .06)


def piedra(base='#8d8577'):
    def f(c): return c.base * (.86 + .22 * nubes(c.X * 7, c.Y * 7, c.s, 4) + .05 * (nubes(c.X * 60, c.Y * 60, c.s + 5, 2) - .5) - .10 * suave(.62, .74, nubes(c.X * 4 + 7, c.Y * 4, c.s + 9)))[..., None]
    return Mat(base, f, 1.22, .12)


def duelas(base='#8a5a32', ancho=.079):
    """Tablas de pie alrededor de un barril."""
    def f(c): k = np.floor(c.X / ancho + 40); q = c.X / ancho + 40 - k; return c.base * ((.84 + .22 * azar2(k, k * 0 + 2, c.s) + .14 * (nubes(c.X * 60, c.Y * 2.5, c.s, 2) - .5)) * (1 - .45 * (1 - suave(0, .09, np.minimum(q, 1 - q)))))[..., None]
    return Mat(base, f, 1.2, .0)


MARMOL, PIEDRA, DUELA = marmol(), piedra(), duelas()


def reves(p3, p2): return [p3[0], *p3[:0:-1]], [p2[0], *p2[:0:-1]]      # la otra cara de una tela, partida por las mismas diagonales


# ---------- mostradores y puestos
def _mostrador(P, frente=None):
    """Un metro justo: puestos en fila forman una sola barra."""
    P.parte = 'cuerpo'; r = P.caja(0, 0, .07, 1., .46, .85, MARINO, .006, quita='tu'); P.caja(0, .015, 0, .985, .40, .07, OSCURA, 0, quita='tu')
    def cara(c): c.marco(-.44, -.355, .44, .355, .014, '#c9973f'); c.marco(-.422, -.337, .422, .337, .008, '#121e42'); c.tinta((np.abs(c.X) < .41) * (np.abs(c.Y) < .325) * suave(.3, -.4, c.Y), '#121e42', .35); (frente or (lambda c: rombo(c, 0, 0, .17)))(c)
    def dentro(c): c.caja(-.45, -.36, .45, .33, '#111830'); c.caja(-.45, -.035, .45, -.005, '#34508f'); [c.caja(-.42 + k * .21, y, -.42 + k * .21 + w, y + h, q) for k, w, y, h, q in ((0, .15, -.35, .20, '#8f6238'), (1, .10, -.35, .24, '#5f7f86'), (2, .16, -.35, .16, '#a65a48'), (3, .13, -.35, .22, '#8f6238'), (0, .12, 0, .18, '#c9a15c'), (1, .16, 0, .13, '#8f6238'), (3, .14, 0, .20, '#73335a'))]
    r['f'].pon(cara); r['b'].pon(dentro); P.parte = 'tapa'; P.caja(0, -.01, .92, 1., .60, .05, MARMOL, .009); P.parte = 'filete'; P.caja(0, -.314, .925, 1., .012, .034, ORO, 0, quita='blr')


def mostrador(): P = Pieza('mostrador', 'Mostrador', 512); _mostrador(P); P.guarda()


def mostrador_2():
    P = Pieza('mostrador-2', 'Mostrador con el libro de registro', 512); _mostrador(P); P.parte = 'libro'
    with P.en(-.16, -.02, .97, 8):
        P.caja(0, 0, 0, .40, .28, .014, tela('#73335a'), .004, quita='u')
        for s in (-1, 1):
            with P.en(s * .094, 0, .014, ladea=s * 3): P.caja(0, 0, 0, .180, .255, .018, papel(), .003, quita='u')
    P.parte = 'campana'; P.torno([(.062, 0), (.062, .012), (.052, .018)], OSCURA, 10, .27, -.08, .97); P.torno([(.048, .018), (.044, .045), (.026, .062), (1e-6, .066)], ORO, 10, .27, -.08, .97, tapas=False); P.torno([(.008, .064), (.010, .080)], ORO, 6, .27, -.08, .97)
    P.parte = 'tintero'; P.torno([(.026, 0), (.030, .022), (.016, .038), (.018, .046)], NEGRO, 8, .18, .13, .97)
    P.parte = 'pluma'; P.isla([([(.18, .13, 1.01), (.195, .128, 1.01), (.262, .15, 1.20), (.225, .152, 1.19)], [(0, 0), (.015, 0), (.08, .19), (.045, .18)]), ([(.195, .128, 1.01), (.18, .13, 1.01), (.225, .152, 1.19), (.262, .15, 1.20)], [(.015, 0), (0, 0), (.045, .18), (.08, .19)])], liso('#f3ead2')); P.guarda()


def _toldo(P, c1, c2, z0=2.30, z1=2.02, y0=.34, y1=-.62, n=7, caida=.13):
    """De atras (z0, y0) hacia el frente (z1, y1), a rayas y con el borde en ondas."""
    P.parte = 'toldo'; w = 1.0 / n; largo = math.hypot(y1 - y0, z1 - z0); arr, aba = [], []; ec = [0, .25, .5, .75, 1]
    for k in range(n):
        a, b = -.5 + k * w, -.5 + (k + 1) * w; p3 = [(a, y1, z1), (b, y1, z1), (b, y0, z0), (a, y0, z0)]; p2 = [(a, 0), (b, 0), (b, largo), (a, largo)]; arr.append((p3, p2)); aba.append(reves(p3, p2))
        x = [a + w * t for t in ec]; f = [caida * (.62 + .38 * math.sin(math.pi * t)) for t in ec]; q = [(b, y1, z1), (a, y1, z1)] + [(u, y1 - .02, z1 - v) for u, v in zip(x, f)]; r = [(b, 0), (a, 0)] + [(u, -v) for u, v in zip(x, f)]; arr.append((q, r)); aba.append(reves(q, r))
    def rayas(c): c.tinta(((np.floor((c.X + .5) / w) % 2) > .5) * 1., c2); c.tinta(suave(.012, .004, np.abs(c.Y - (c.h / 2 - largo))), '#fff2ce', .8)
    def debajo(c): rayas(c); c.C = c.C * .66
    P.isla(arr, tela(c1, 0)).pon(rayas); P.isla(aba, tela(c1, 0)).pon(debajo)
    P.caja(0, y1 + .01, z1 - .028, 1., .026, .026, OSCURA, 0); P.caja(0, y0 - .01, z0 - .030, 1., .026, .026, OSCURA, 0)


def _postes(P, y1=-.27, y0=.29, z1=2.10, z0=2.27, x=.455):
    P.parte = 'postes'
    for s in (-1, 1): P.caja(s * x, y1, .0, .05, .05, z1, NOGAL, .006, quita='tu'); P.caja(s * x, y0, .0, .05, .05, z0, NOGAL, .006, quita='tu')


def _rotulo(P, k, z=2.12, y=-.42):
    """El letrero con su icono, por los dos lados."""
    P.parte = 'letrero'; r = P.caja(0, y, z, .62, .050, .50, ORO, .010); f = lambda c: (c.caja(-.275, -.215, .275, .215, '#3a2027'), c.caja(-.262, -.202, .262, .202, FONDOS[k]), icono(c, k, 0, 0, .165))
    r['f'].pon(f); r['b'].pon(f)


def _frasco(P, x, y, z, color, r=.030, h=.10, tapon=None): P.torno([(r, 0), (r, h * .62), (r * .42, h * .82), (r * .42, h)], plastico(color, 1.3, .12), 7, x, y, z); P.torno([(r * .5, 0), (r * .5, h * .16)], tapon or CUERDA, 6, x, y, z + h * .95)


def _tienda(nombre, titulo, k, c1, c2, cosas):
    P = Pieza(nombre, titulo, 512); _mostrador(P, lambda c: icono(c, k, 0, 0, .18, '#ffda76', '#1a2b57')); _postes(P); _toldo(P, c1, c2); _rotulo(P, k); P.parte = 'cosas'; cosas(P); P.guarda()


def tienda():
    def cosas(P):
        for x, y, g, m in ((-.30, .02, 8, '#8f6238'), (-.10, .10, -12, '#a87a4c')):
            with P.en(x, y, .97, g): P.caja(0, 0, 0, .17, .15, .13, carton(m), .004, quita='u')['f'].pon(lambda c: c.caja(-.012, -9, .012, 9, '#e6d3a2'))
        for i, (x, c) in enumerate(((.10, '#3f8a45'), (.18, '#a63f3c'), (.26, '#4f8fc0'), (.34, '#c9973f'))): _frasco(P, x, .06 - (i % 2) * .05, .97, c)
        P.torno([(.055, -.09), (.055, .09)], tela('#73335a'), 8, .22, -.17, 1.025, 'x')
    _tienda('tienda', 'Tienda de suministros', 'd', '#8a2f38', '#f0dfb4', cosas)


def farmacia():
    def cosas(P):
        for i in range(5): _frasco(P, -.32 + i * .088, .08 - (i % 2) * .05, .97, ('#7a3f8a', '#4f8fc0', '#3f8a45', '#c98a2f', '#a63f3c')[i], .032, .12)
        r = P.caja(.26, .02, .97, .22, .15, .13, plastico('#e9e3d6', 1.05), .012, quita='u'); [r[l].pon(lambda c: (c.caja(-.014, -.040, .014, .040, '#bb2a3c'), c.caja(-.040, -.014, .040, .014, '#bb2a3c'))) for l in 'ft']; P.torno([(.040, -.05), (.040, .05)], tela('#efe9da', 0), 9, .10, -.16, 1.01, 'x')
    _tienda('farmacia', 'Farmacia', 'e', '#b52f40', '#f3ead2', cosas)


def comedor():
    def cosas(P):
        P.torno([(.10, 0), (.125, .03), (.125, .16), (.135, .17)], HIERRO, 12, -.24, .04, .97, tapas=False); P.torno([(.133, .150), (1e-6, .152)], liso('#b5642c'), 12, -.24, .04, .97, tapas=False)
        for s in (-1, 1): P.tubo([(-.24 + s * .13, .04, 1.09), (-.24 + s * .17, .04, 1.11), (-.24 + s * .13, .04, 1.13)], .010, HIERRO, 4, False)
        for x, y in ((.10, .06), (.30, .07), (.20, -.12)): P.torno([(.030, 0), (.070, .045), (.062, .045), (1e-6, .032)], liso('#e8dcc0'), 9, x, y, .97, tapas=False)
        P.torno([(1e-6, -.10), (.045, -.075), (.055, 0), (.045, .075), (1e-6, .10)], liso('#b9793a'), 7, .02, -.18, 1.015, 'x', tapas=False)
    _tienda('comedor', 'Comedor', 'c', '#a5521f', '#f3dfae', cosas)


def puesto():
    P = Pieza('puesto', 'Puesto de comercio', 512); P.parte = 'mesa'; P.caja(0, 0, .16, .94, .56, .56, TABLAS, .006, quita='tu'); P.caja(0, 0, .72, 1., .64, .04, ROBLE, .008); _postes(P, -.27, .27, 2.08, 2.27, .46); _toldo(P, '#1f6f50', '#e3b54e', y0=.36, y1=-.60)
    P.parte = 'huacales'
    for k, (q, r) in enumerate((('#c23b34', .044), ('#d8a531', .040), ('#5d9a3c', .042))):
        with P.en((k - 1) * .315, -.03, .775, inclina=14):
            P.caja(0, 0, 0, .29, .40, .025, CAJON, 0, quita='u')
            for s in (-1, 1): P.caja(s * .138, 0, .02, .014, .40, .075, CAJON, 0, quita='u'); P.caja(0, s * .193, .02, .29, .014, .075, CAJON, 0, quita='u')
            P.caja(0, 0, .02, .26, .37, .035, liso(tono(q, .50)), 0, quita='flbru'); m = liso(q, 1.25); g = np.random.default_rng(k + 2)
            for i in range(3):
                for j in range(4): P.torno([(r * .62, -r * .7), (r, 0), (r * .62, r * .7), (1e-6, r * .92)], m, 6, (i - 1) * .086 + g.uniform(-.006, .006), (j - 1.5) * .090, .060 + g.uniform(-.004, .010), tapas=False, fase=g.random())
    P.guarda()


# ---------- dormitorio, enfermeria y descanso
def _catre(nombre, titulo, color, franja):
    """La cabecera va atras. Se sale medio paso por los pies."""
    P = Pieza(nombre, titulo, 512); P.parte = 'armazon'
    for x in (-.325, .325): P.caja(x, -.23, .27, .045, 1.38, .05, ROBLE, .006)
    for y in (.36, -.84): P.tubo([(-.31, y, 0), (.31, y, .285)], .018, ROBLE, 4); P.tubo([(.31, y, 0), (-.31, y, .285)], .018, ROBLE, 4)
    P.caja(0, .452, .20, .70, .038, .44, ROBLE, .010); P.parte = 'colchon'; P.caja(0, -.235, .315, .63, 1.32, .11, tela('#ddd5c0'), .03, 2, quita='u'); P.parte = 'manta'
    r = P.caja(0, -.53, .29, .690, .76, .160, tela(color), .035, 2, quita='u', infla=.012); r['t'].pon(lambda c: (c.caja(-9, -c.h / 2 + .05, 9, -c.h / 2 + .085, franja), c.caja(-9, -c.h / 2 + .105, 9, -c.h / 2 + .118, franja)))
    for l, s in (('l', 1), ('r', -1)): r[l].pon(lambda c, s=s: (c.caja(s * (c.w / 2 - .185), -9, s * (c.w / 2 - .150), 9, franja), c.caja(s * (c.w / 2 - .218), -9, s * (c.w / 2 - .205), 9, franja)))
    P.caja(0, -.150, .300, .705, .13, .160, tela('#efe6cc'), .030, 2, quita='u'); P.parte = 'almohada'
    with P.en(0, .27, .415, 4, inclina=6): P.caja(0, 0, 0, .46, .27, .095, tela('#f4f0e4', 0), .045, 2, infla=.02)
    P.guarda()


def catre(): _catre('catre', 'Catre', '#2a7a55', '#d9b04a')
def catre_2(): _catre('catre-2', 'Catre de manta azul', '#33508f', '#e6dcc0')



# ---------- de acampada
def carpa():
    """De lona a rayas y con luz dentro. La boca queda en medio de un lado: por eso son nueve."""
    P = Pieza('carpa', 'Carpa de campamento', 512, tope=260); n = 9; LONA = tela('#ece2c8', 0, 1.05); VERDE = '#2d7a5a'; lado = math.cos(math.pi / n)
    def rayas(R, al=0): return lambda c: c.tinta((np.floor(c.X / (TAU * R) * 2 * n + 40.5 + al) % 2 > .5) * 1., VERDE)
    def boca(c):
        y = -c.h / 2; c.tinta(suave(.12, .0, c.Y - y), '#6b5a48', .45); c.poli([(-.225, y), (.225, y), (.035, y + .74), (-.035, y + .74)], '#f4ecd6'); c.poli([(-.175, y), (.175, y), (0, y + .68)], '#241820')
    P.parte = 'lona'; r = P.torno([(.68, 0), (.64, .80)], LONA, n, tapas=False); r[0].pon(rayas(.68)); r[0].pon(boca)
    t = P.torno([(.745, .77), (.42, 1.22), (.17, 1.62), (.035, 1.88)], LONA, n, tapas=False)
    for k, R in enumerate((.745, .42, .17)): t[k].pon(rayas(R))
    P.parte = 'faldon'; arr = []; R = .750
    for i in range(n):
        a, b = (V((R * math.cos(q), R * math.sin(q), 0)) for q in (TAU * j / n + TAU / 4 for j in (i, i + 1)))
        for h in (0, .5): u, v = a.lerp(b, h), a.lerp(b, h + .5); m = u.lerp(v, .5); x = (i + h) * .5; arr.append(([(u.x, u.y, .695), (m.x, m.y, .635), (v.x, v.y, .695), (v.x, v.y, .785), (u.x, u.y, .785)], [(x, .06), (x + .125, 0), (x + .25, .06), (x + .25, .15), (x, .15)]))
    def ondas(c): c.tinta((np.floor((c.X + c.w / 2) / .25) % 2 > .5) * 1., VERDE); c.tinta(suave(.020, .012, c.D), '#d9a53c', .9)
    P.isla(arr, LONA).pon(ondas); P.parte = 'luz_adentro'; y = lambda z: -(.68 - .05 * z) * lado - .006
    P.plana([(-.165, y(0), .012), (.165, y(0), .012), (0, y(.65), .65)], liso('#5c3622')).pon(lambda c: (c.tinta(np.exp(-((c.X / .085) ** 2 + ((c.Y + .10) / .17) ** 2)), '#ffcf7a', .95), c.tinta(suave(.045, .0, c.D), '#241820', .85))); P.parte = 'solapas'
    for s in (-1, 1): q3 = [(s * .175, y(0) + .004, .004), (s * .335, y(0) - .115, .004), (s * .012, y(.68) - .012, .69)]; q2 = [(0, 0), (.20, 0), (.0, .70)]; f, g = (q3, q2), reves(q3, q2); P.isla([f if s > 0 else g], tela(VERDE, 0)); P.isla([g if s > 0 else f], LONA)
    P.parte = 'remate'; P.torno([(.040, 1.87), (.058, 1.90), (.058, 1.935), (1e-6, 1.975)], ORO, 8, tapas=False); P.tubo([(0, 0, 1.95), (0, 0, 2.20)], .008, OSCURA, 5); b3, b2 = [(.008, 0, 2.06), (.23, -.03, 2.13), (.008, 0, 2.19)], [(0, 0), (.22, .065), (0, .13)]; P.isla([(b3, b2), reves(b3, b2)], tela('#c8443f', 0)); P.parte = 'vientos'
    for a in (45, 135, 225, 315): c, s = math.cos(rad(a)), math.sin(rad(a)); P.tubo([(.73 * c, .73 * s, .775), (.93 * c, .93 * s, .03)], .0065, CUERDA, 3); P.caja(.935 * c, .935 * s, 0, .035, .035, .075, NOGAL, .004, quita='u')
    P.guarda()


def farol():
    P = Pieza('farol', 'Farol', 256)
    with P.en(escala=1.5): _farol(P, 0, 0)
    P.guarda()


def saco():
    """Como los catres: la cabecera atras y los pies fuera de su casilla."""
    P = Pieza('saco', 'Saco de dormir', 512); P.parte = 'colchoneta'; P.caja(0, -.36, 0, .70, 1.62, .032, tela('#7c8060'), .010, quita='u'); P.parte = 'saco'; AZUL = tela('#2f5699', 0, 1.08)
    p = [(-.17, -1.13), (.17, -1.13), (.265, -1.05), (.300, -.60), (.325, -.10), (.315, .12), (.24, .20), (-.24, .20), (-.315, .12), (-.325, -.10), (-.300, -.60), (-.265, -1.05)]
    def acolchado(c):
        q = np.abs(((c.Y + 9) / .155) % 1 - .5) * 2; c.C = c.C * (.80 + .28 * suave(0, .55, 1 - np.abs(1 - q)))[..., None]; c.tinta(suave(.10, .0, 1 - q), '#1c3566', .8); c.linea([(.235, -9), (.235, 9)], .012, '#c9ccd2'); c.linea([(.235, -9), (.235, 9)], .004, '#4a4e5a')
    r = P.prisma(p, .15, AZUL, 'z', 0, 0, .107, .05); r['t'].pon(acolchado); P.parte = 'embozo'
    P.prisma([(-.31, .185), (.13, .185), (-.05, -.10), (-.315, -.19)], .030, tela('#e3c98e'), 'z', 0, 0, .196, .010, quita='u'); P.parte = 'almohada'
    with P.en(0, .33, .032, -5, inclina=4): P.caja(0, 0, 0, .46, .25, .085, tela('#f1ecdd', 0), .04, 2, infla=.02, quita='u')
    P.guarda()


def banco():
    P = Pieza('banco', 'Banco', 256); P.parte = 'asiento'; P.caja(0, -.082, .40, .98, .155, .045, ROBLE, .009); P.caja(0, .082, .40, .98, .155, .045, ROBLE, .009); P.parte = 'patas'
    for x in (-.36, .36): P.prisma([(-.15, 0), (.15, 0), (.12, .40), (-.12, .40)], .055, NOGAL, 'x', x, 0, 0, .006, quita='t')
    P.caja(0, 0, .19, .68, .035, .06, NOGAL, .005, quita='lr'); P.guarda()


def botiquin():
    """Va en la pared de atras. Desde arriba el juego lo baja con ella."""
    P = Pieza('botiquin', 'Botiquín mural', 256, suelo=False); R = metal('#b3343c', .15, 1.3); P.parte = 'caja'; P.caja(0, .425, 1.18, .46, .15, .42, R, .012, quita='b'); P.parte = 'puerta'
    P.caja(0, .345, 1.20, .42, .016, .38, R, .006, quita='b')['f'].pon(lambda c: (c.marco(-.195, -.175, .195, .175, .008, '#e7857c', .8), c.elipse(0, 0, .135, .135, '#f3ead2'), c.caja(-.034, -.098, .034, .098, '#b3343c'), c.caja(-.098, -.034, .098, .034, '#b3343c')))
    P.caja(.175, .330, 1.36, .022, .022, .07, ACERO, .004, quita='b'); P.guarda()


# ---------- bodega
def _cajon(P, x, y, z, a, f, h, g):
    with P.en(x, y, z, g):
        r = P.caja(0, 0, 0, a - .02, f - .02, h - .015, CAJON, 0, quita='u'); C = madera('#a97a48', 1.1, canto=1.25)
        for l in 'fblr': r[l].pon(lambda c: (c.linea([(-c.w / 2, -c.h / 2), (c.w / 2, c.h / 2)], .055, '#5e3d22'), c.linea([(-c.w / 2, -c.h / 2), (c.w / 2, c.h / 2)], .046, '#a97a48')))
        r['t'].pon(lambda c: rombo(c, 0, 0, .12, '#4a2c1a', '#8f6238', '#4a2c1a'))
        for sx in (-1, 1):
            for sy in (-1, 1): P.caja(sx * (a / 2 - .024), sy * (f / 2 - .024), 0, .054, .054, h, C, 0, quita='u')
        for z1 in (0, h - .050):
            for s in (-1, 1): P.caja(0, s * (f / 2 - .012), z1, a - .10, .026, .050, C, 0, quita='lru'); P.caja(s * (a / 2 - .012), 0, z1, .026, f - .10, .050, C, 0, quita='fbu')


def cajas_madera(): P = Pieza('cajas-madera', 'Cajas de madera', 512); P.parte = 'grande'; _cajon(P, -.20, .10, 0, .50, .50, .46, 3); P.parte = 'lado'; _cajon(P, .27, -.08, 0, .40, .44, .40, -8); P.parte = 'arriba'; _cajon(P, -.17, .12, .46, .40, .40, .34, 14); P.guarda()


def _barril(P, r=.20, h=.54):
    P.torno([(r * .82, 0), (r * .96, h * .24), (r, h * .5), (r * .96, h * .76), (r * .82, h)], DUELA, 12, tapas=False); [P.torno([(R + .004, h * a), (R2 + .004, h * a + .036)], HIERRO, 12, tapas=False) for a, R, R2 in ((.10, r * .885, r * .925), (.36, r * .975, r * .985), (.58, r * .992, r * .982), (.83, r * .925, r * .885))]
    P.torno([(r * .82, h), (r * .76, h), (r * .76, h - .018), (1e-6, h - .018)], CAJON, 12, tapas=False)


def barriles():
    P = Pieza('barriles', 'Barriles', 512)
    for k, (x, y, g) in enumerate(((-.23, .13, 0), (.22, .17, 40))):
        P.parte = 'barril%d' % (k + 1)
        with P.en(x, y, 0, g): _barril(P)
    P.parte = 'acostado'
    with P.en(-.225, -.20, .17, 78, inclina=90): _barril(P, .165, .46)
    P.guarda()


# ---------- la plaza: el emblema en tela y en el piso
def _pano(P, ancho, alto, z, y, nx, nz, onda, puntas, pinta, base='#2a1f47'):
    """Tela colgada de z, con pliegues y el borde de abajo en picos. Las dos caras llevan el mismo dibujo, al derecho."""
    X = lambda i: (i / nx - .5) * ancho; pico = lambda i: 1 - abs((i / nx * puntas) % 1 * 2 - 1); Z = lambda i, j: -alto * j / nz - (ancho * .20 / puntas * pico(i) if j == nz else 0); Y = lambda i, j: y - onda * (j / nz) ** .7 * math.sin(i * 1.9 + j * .55) - .02 * j / nz
    p = lambda i, j: (X(i), Y(i, j), z + Z(i, j)); q = lambda i, j, s=1: (s * X(i), Z(i, j)); f, b = [], []
    for i in range(nx):
        for j in range(nz):
            e = [(i, j + 1), (i + 1, j + 1), (i + 1, j), (i, j)]
            for t in ((0, 1, 2), (0, 2, 3)): f.append(([p(*e[k]) for k in t], [q(*e[k]) for k in t])); b.append(([p(*e[k]) for k in t[::-1]], [q(*e[k], -1) for k in t[::-1]]))
    a = P.isla(f, tela(base, 0)).pon(pinta); P.isla(b, tela(base, 0)).como = a


def _orla(c, g):
    """El borde dorado de una tela. g: su ancho."""
    c.tinta(suave(-.1, -.5, c.Y / c.h), '#120c22', .45); c.tinta(borde(g - c.D, c.px), '#c9973f'); c.tinta(borde(g * .80 - c.D, c.px) * (c.D > g * .35), '#ffcb55', .55); c.tinta(borde(g * .14 - np.abs(c.D - g * 1.5), c.px), '#c9973f', .85)


def _remate(P, x, y, z, r=.052): P.torno([(r * .42, 0), (r, r * .5), (r, r * 1.2), (1e-6, r * 3.2)], ORO, 8, x, y, z, tapas=False)


def estandarte():
    """De una casilla. Varias casillas seguidas llevan uno grande (gran-estandarte)."""
    P = Pieza('estandarte', 'Estandarte de la Alianza', 512, afuera=.3); P.parte = 'asta'; P.torno([(.19, 0), (.19, .045), (.12, .075), (.05, .16)], HIERRO, 10); P.tubo([(0, 0, .10), (0, 0, 2.50)], .022, ROBLE, 6, False); _remate(P, 0, 0, 2.50); P.tubo([(-.44, -.03, 2.38), (.44, -.03, 2.38)], .016, ROBLE, 6, False)
    for s in (-1, 1): P.torno([(1e-6, 0), (.032, .02), (.032, .045), (1e-6, .07)], ORO, 7, s * .44 - (.07 if s < 0 else 0), -.03, 2.38, 'x', tapas=False)
    def pinta(c): _orla(c, .034); emblema(c, 0, .16, .285); [c.linea([(s * .25, -.24), (0, -.40)], .014, '#c9973f') for s in (-1, 1)]; rombo(c, 0, -.50, .085, dentro='#231a3a')
    P.parte = 'pano'; _pano(P, .78, 1.42, 2.375, -.05, 8, 5, .032, 1, pinta); P.guarda()


def gran_estandarte():
    """Tres casillas de ancho y tres metros de alto: el juego lo ajusta a las casillas que ocupa y al techo."""
    P = Pieza('gran-estandarte', 'Gran estandarte de la Alianza', 1024, tope=300, afuera=.4); P.parte = 'postes'
    for s in (-1, 1):
        x = s * 1.33; P.torno([(.17, 0), (.17, .07), (.12, .10), (.12, .22), (.075, .27)], HIERRO, 8, x, 0, 0, tapas=False); P.torno([(.052, .26), (.042, 2.70)], NOGAL, 8, x, 0, 0, tapas=False); P.torno([(.060, .92), (.060, .97)], ORO, 8, x, 0, 0, tapas=False); P.torno([(.056, 2.48), (.056, 2.53)], ORO, 8, x, 0, 0, tapas=False); _remate(P, x, 0, 2.70, .075)
    P.tubo([(-1.40, 0, 2.585), (1.40, 0, 2.585)], .032, NOGAL, 8); P.parte = 'argollas'
    for k in range(7): P.torno([(.044, -.014), (.044, .014)], ORO, 8, -1.05 + k * .35, 0, 2.585, 'x', tapas=False)
    def pinta(c):
        _orla(c, .075); emblema(c, 0, .14, .66)
        for s in (-1, 1): rombo(c, s * .90, .14, .15, dentro='#231a3a'); c.linea([(s * .90, .34), (s * .90, .58)], .014, '#c9973f'); c.linea([(s * .90, -.06), (s * .90, -.36)], .014, '#c9973f'); c.linea([(s * .98, -.52), (s * .36, -.62), (0, -.60)], .018, '#c9973f')
    P.parte = 'pano'; _pano(P, 2.34, 1.62, 2.545, -.01, 14, 5, .055, 3, pinta); P.guarda()


def _farol(P, x, y):
    P.parte = 'faroles'; P.torno([(.105, 0), (.105, .05), (.055, .085), (.034, .13)], HIERRO, 8, x, y, 0, tapas=False); P.torno([(.026, .13), (.022, .62)], HIERRO, 6, x, y, 0, tapas=False); P.caja(x, y, .62, .17, .17, .025, ORO, .005); P.torno([(.125, .845), (.028, .93), (1e-6, .97)], HIERRO, 4, x, y, 0, tapas=False, fase=.5); P.caja(x, y, .842, .165, .165, .008, HIERRO, 0)
    [P.caja(x + a * .064, y + b * .064, .645, .014, .014, .20, HIERRO, 0, quita='tu') for a in (-1, 1) for b in (-1, 1)]; P.parte = 'luz_faroles'; P.caja(x, y, .648, .112, .112, .194, liso('#ffd98a'), 0, quita='tu')


def sello():
    """Uno solo para sus nueve casillas: el emblema en el piso, sobre una grada de ocho lados como la muralla, y un farol en cada esquina."""
    P = Pieza('sello', 'Sello de la Alianza', 1024, tope=380, afuera=.35); P.parte = 'grada'; k = 1 / math.cos(TAU / 16)
    P.torno([(1.44 * k, 0), (1.44 * k, .055), (1.42 * k, .075), (1.30 * k, .075)], PIEDRA, 8, fase=.5, tapas=False, iguales=True); P.parte = 'cerco'; P.torno([(1.30 * k, .070), (1.30 * k, .105), (1.265 * k, .110), (1.250 * k, .092)], ORO, 8, fase=.5, tapas=False, iguales=True)
    P.parte = 'emblema'; esq = lambda R: [(R * k * math.cos(TAU * (i + .5) / 8 - TAU / 4), R * k * math.sin(TAU * (i + .5) / 8 - TAU / 4)) for i in range(8)]
    def cara(c):
        c.tinta(borde(.006 - np.abs(c.D - .040), c.px), '#c58126', .8); emblema(c, 0, 0, 1.165)
        for x, y in esq(1.165): c.elipse(x, y, .032, .032, '#c58126'); c.elipse(x, y, .017, .017, '#fff2b5')
    P.plana([(x, y, .094) for x, y in esq(1.255)], piedra('#2c2138')).pon(cara)
    [_farol(P, sx * 1.31, sy * 1.31) for sx in (-1, 1) for sy in (-1, 1)]; P.guarda()


def mesa_mapas():
    P = Pieza('mesa-mapas', 'Mesa de mapas', 512); P.parte = 'mesa'; P.caja(0, 0, .78, .98, .82, .06, NOGAL, .010); P.caja(0, 0, .66, .88, .70, .12, MARINO, .006, quita='tu')['f'].pon(lambda c: rombo(c, 0, 0, .05))
    for x in (-.40, .40):
        for y in (-.31, .31): P.torno([(.030, 0), (.045, .06), (.030, .12), (.040, .40), (.045, .66)], NOGAL, 7, x, y, 0, tapas=False)
    P.parte = 'marco'; [P.caja(0, s * .345, .84, .86, .030, .014, ORO, .003, quita='u') for s in (-1, 1)]; [P.caja(s * .415, 0, .84, .030, .66, .014, ORO, .003, quita='u') for s in (-1, 1)]; P.parte = 'luz_mapa'
    def mapa(c):
        c.C = c.base * (.70 + .5 * np.exp(-((c.X / .34) ** 2 + (c.Y / .26) ** 2)))[..., None]; c.tinta((np.minimum(np.abs((c.X + 9) % .055 - .0275), np.abs((c.Y + 9) % .055 - .0275)) < .0014) * 1., '#7fd6ff', .30); s = '#d8f6ff'; pts = [(-.30, -.16), (-.17, .04), (-.02, -.06), (.10, .13), (.27, .08)]
        for (x, y), (a, b, q) in zip(pts, ((.05, .038, 5), (.062, .05, 8), (.046, .05, 6), (.066, .046, 7), (.05, .06, 9))):
            v = [(x + a * (1 + .22 * math.sin(k * 2.7 + q)) * math.cos(TAU * k / q), y + b * (1 + .22 * math.cos(k * 1.9 + q)) * math.sin(TAU * k / q)) for k in range(q)]; c.poli(v, '#3f9fd0', .75); c.linea(v + v[:1], .004, s, .9)
        for a, b in zip(pts, pts[1:]):
            for t in np.arange(.22, .8, .14): c.linea([(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t), (a[0] + (b[0] - a[0]) * (t + .07), a[1] + (b[1] - a[1]) * (t + .07))], .005, '#ffdf86')
        c.elipse(.30, -.20, .055, .055, s, .9); c.elipse(.30, -.20, .048, .048, '#1c5f8a'); c.poli([(.30, -.155), (.312, -.20), (.30, -.245), (.288, -.20)], s)
    P.caja(0, 0, .840, .80, .66, .006, liso('#1f6f9e'), 0, quita='ufblr')['t'].pon(mapa); P.parte = 'alfileres'
    for x, y, q in ((-.17, .04, '#c23b34'), (.10, .13, '#c23b34'), (.27, .08, '#d8a531')): P.torno([(.003, 0), (.003, .045)], ACERO, 4, x, y, .846, tapas=False); P.torno([(1e-6, .040), (.014, .052), (.010, .066), (1e-6, .070)], plastico(q), 6, x, y, .846, tapas=False)
    P.parte = 'rollos'; P.torno([(.026, -.15), (.026, .15)], papel('#e6d9b4'), 8, -.31, .20, .872, 'x'); P.guarda()


# ---------- entrenamiento
def _espada(P, x, z, largo=.80, puno=OSCURA, ladea=0):
    with P.en(x, -.050, z, ladea=ladea):
        P.prisma([(-.026, 0), (.026, 0), (.022, -largo), (0, -largo - .07), (-.022, -largo)], .014, ACERO, bisel=.004)['f'].pon(lambda c: c.linea([(0, -c.h * .3), (0, c.h * .5)], .008, '#7f868e')); P.caja(0, 0, 0, .17, .034, .030, ORO, .006); P.torno([(.016, .03), (.018, .10), (.015, .16)], puno, 6, tapas=False); P.torno([(1e-6, .155), (.026, .172), (.018, .195), (1e-6, .20)], ORO, 6, tapas=False)


def armero():
    P = Pieza('armero', 'Armero', 512); P.parte = 'mueble'
    for x in (-.455, .455): P.caja(x, .05, 0, .07, .24, 1.70, NOGAL, .010, quita='u')
    P.caja(0, .06, 0, .86, .30, .12, NOGAL, .008, quita='lru'); P.caja(0, .06, 1.60, .86, .20, .09, NOGAL, .008, quita='lr'); P.caja(0, .13, .12, .86, .022, 1.48, madera('#5a3524', 1.1, .145), 0, quita='tulr'); P.caja(0, .06, 1.30, .86, .15, .045, ROBLE, .006, quita='lr'); P.caja(0, .04, .52, .86, .10, .035, ROBLE, .006, quita='lr')
    P.parte = 'espadas'; _espada(P, -.31, 1.36); _espada(P, -.11, 1.36, .70, tela('#8a2f38', 0)); P.parte = 'lanza'; P.tubo([(.385, -.02, .12), (.36, .045, 1.64)], .015, ROBLE, 6); P.prisma([(-.036, 0), (.036, 0), (0, .20)], .018, ACERO, 'y', .357, .048, 1.70, .004); P.caja(.359, .046, 1.62, .05, .05, .09, ORO, .006)
    P.parte = 'escudo'; P.torno([(.215, 0), (.210, .026), (.16, .046), (1e-6, .058)], MARINO, 16, .12, -.06, .84, 'y', tapas=False); P.torno([(.222, -.012), (.222, .030), (.196, .036)], ORO, 16, .12, -.06, .84, 'y', tapas=False); P.torno([(.055, .040), (.045, .070), (1e-6, .085)], ORO, 10, .12, -.06, .84, 'y', tapas=False); P.guarda()


def muneco():
    P = Pieza('muneco', 'Muñeco de entrenamiento', 512); base = tela('#c79a5c', 0); P.parte = 'pie'
    for g in (45, -45):
        with P.en(0, 0, 0, g): P.caja(0, 0, 0, .84, .09, .07, OSCURA, .008, quita='u')
    P.caja(0, 0, .05, .085, .085, 1.35, NOGAL, .008, quita='tu')
    def yute(c): c.C = base.fn(c); c.tinta((np.sin(c.X * 420) * np.sin(c.Y * 420) > .55) * 1., '#9a713c', .35); c.tinta(suave(.60, .76, c.nubes(4)), '#8f6a3a', .5); return c.C
    m = Mat(base.base, yute, 1.15, .0); P.parte = 'cuerpo'; P.torno([(.075, .56), (.165, .62), (.200, .78), (.195, 1.00), (.150, 1.14), (.060, 1.20)], m, 12, tapas=False); P.torno([(.070, 1.185), (.074, 1.225)], CUERDA, 10, tapas=False); P.torno([(.176, .640), (.182, .675)], CUERDA, 12, tapas=False)
    # el blanco: cada aro es una banda de su tira
    P.parte = 'blanco'; P.torno([(.140, 0), (.140, .020), (.130, .030), (1e-6, .036)], liso('#e9dfc6'), 16, 0, -.185, .88, 'y', tapas=False)[2].pon(lambda c: [c.caja(-9, -c.h / 2 + .130 - a, 9, -c.h / 2 + .130 - b, '#b3343c') for a, b in ((.118, .088), (.056, .026))])
    P.parte = 'brazos'; P.tubo([(-.46, 0, 1.06), (.46, 0, 1.06)], .034, NOGAL, 6)
    for s in (-1, 1): P.torno([(.050, -.10), (.060, -.05), (.060, .05), (.050, .10)], m, 8, s * .30, 0, 1.06, 'x'); P.torno([(.040, -.012), (.040, .012)], CUERDA, 8, s * .415, 0, 1.06, 'x')
    P.parte = 'cabeza'; h = P.torno([(.060, 1.22), (.118, 1.27), (.140, 1.37), (.118, 1.47), (.050, 1.53), (1e-6, 1.54)], m, 12, tapas=False)
    h[2].pon(lambda c: [c.linea([(s * .052 - .018, .012 * d + .012), (s * .052 + .018, -.012 * d + .012)], .009, '#3a2420') for s in (-1, 1) for d in (-1.4, 1.4)]); h[1].pon(lambda c: (c.linea([(-.055, .012), (.055, .012)], .008, '#3a2420'), [c.linea([(x, -.002), (x, .026)], .006, '#3a2420') for x in (-.04, -.015, .015, .04)])); P.guarda()


# ---------- placas de los edificios: van sobre la pared de atras
NOMBRES = {'a': 'Información', 'b': 'Alojamiento', 'c': 'Comedor', 'd': 'Mercado', 'e': 'Clínica', 'f': 'Reunión', 'g': 'Administración', 'h': 'Seguridad'}
def _placa(k):
    P = Pieza('placa-' + k, 'Placa · ' + NOMBRES[k], 256, suelo=False); P.parte = 'marco'; P.caja(0, .470, 1.46, .84, .060, .84, ORO, .012, quita='b'); P.parte = 'fondo'
    P.caja(0, .437, 1.52, .72, .010, .72, liso(FONDOS[k]), 0, quita='btulr')['f'].pon(lambda c: (c.tinta(suave(.045, .0, c.D), tono(FONDOS[k], .62), .8), icono(c, k, 0, 0, .245)))
    [P.torno([(.022, 0), (.016, .012), (1e-6, .016)], ORO, 6, x, .440, z, 'y', tapas=False) for x in (-.39, .39) for z in (1.49, 2.27)]; P.guarda()


if __name__ == '__main__': construye(globals(), **{'placa_' + k: (lambda k: lambda: _placa(k))(k) for k in NOMBRES})
