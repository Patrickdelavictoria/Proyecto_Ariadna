# Lo que se abre o se usa: maquinas, gachas, el tablon de encargos y lo que alguien dejo tirado.
#   sh piezas.sh aparatos             todas
#   sh piezas.sh aparatos maquina     solo esa
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pieza import *
from simbolos import rombo

NOGAL, OSCURA, ROBLE = madera('#6d4027'), madera('#4a2c22', canto=1.3), madera('#8a5a36'); ORO, ACERO, HIERRO = metal('#c9973f', canto=1.35), metal('#a9afb5'), metal('#3b3d48', canto=1.4); NEGRO = plastico('#2c2e39')


def estrella(c, x, y, r, q, n=5): c.poli([(x + (r if k % 2 == 0 else r * .46) * math.sin(math.pi * k / n), y + (r if k % 2 == 0 else r * .46) * math.cos(math.pi * k / n)) for k in range(2 * n)], q)


# ---------- maquina expendedora
def _maquina(nombre, titulo, color, franja, oxido):
    P = Pieza(nombre, titulo, 512); M = metal(color, oxido, 1.25); P.parte = 'mueble'; y = -.02      # el frente queda en y -.36
    P.caja(0, .16, .05, .88, .40, 1.80, M, .012, quita='u'); P.caja(0, 0, 0, .80, .62, .05, HIERRO, 0, quita='tu')
    P.caja(-.415, y - .19, .05, .05, .30, 1.80, M, .008, quita='bu'); r = P.caja(.300, y - .19, .05, .28, .30, 1.80, M, .010, quita='bu'); P.caja(-.115, y - .19, 1.62, .55, .30, .23, M, .010, quita='lr'); b = P.caja(-.115, y - .19, .05, .55, .30, .40, M, .010, quita='lru')
    P.parte = 'luz_rotulo'
    def rotulo(c): c.C = c.base * (.86 + .3 * np.exp(-(c.Y / c.h * 2.4) ** 2))[..., None]; c.caja(-9, -.050, 9, .050, franja); [estrella(c, x, 0, .036, '#fff6d8') for x in (-.33, -.20, -.07, .07, .20, .33)]
    P.caja(0, -.367, 1.665, .80, .012, .150, liso('#ffe9a8'), .004, quita='b')['f'].pon(rotulo)
    P.parte = 'luz_vitrina'; P.plana([(-.39, -.03, .45), (.16, -.03, .45), (.16, -.03, 1.62), (-.39, -.03, 1.62)], liso('#dff1f2')).pon(lambda c: c.tinta(suave(.10, .0, c.D), '#7fb3c4', .55))
    g = np.random.default_rng(9); col = ['#e04a46', '#f0c040', '#4fa85a', '#e889aa', '#4f8fc0', '#8a5ab0', '#f08a3c', '#efe9d6']
    for k in range(5):
        z = .47 + k * .228; P.parte = 'charolas'; P.caja(-.115, -.155, z - .014, .55, .25, .014, ACERO, 0, quita='lrbu'); P.parte = 'luz_productos'; q = [int(x) for x in g.permutation(8)[:5]]
        for i in range(5):
            if g.random() < .16: continue
            x = -.335 + i * .110; lata = (k + i) % 3 == 0; m = liso(col[q[i]])
            if lata: P.torno([(.030, 0), (.034, .012), (.034, .098), (.028, .110)], m, 7, x, -.20, z)[1].pon(lambda c: (c.caja(-9, -.012, 9, .012, '#fff6d8'),))
            else: P.caja(x, -.20, z, .078, .050, .130 + .02 * ((k + i) % 2), m, 0, quita='bu')['f'].pon(lambda c: (c.caja(-.028, -.018, .028, .022, '#fff6d8'), c.elipse(0, .002, .013, .013, '#3a2a3a', .75)))
    P.parte = 'vidrio_frente'; P.plana([(-.39, -.350, .45), (.16, -.350, .45), (.16, -.350, 1.62), (-.39, -.350, 1.62)], liso('#dff1f2')); P.parte = 'marco'
    for x, w in ((-.398, .022), (.166, .022)): P.caja(x, -.360, .45, w, .022, 1.17, ACERO, .004, quita='b')
    for z in (.440, 1.612): P.caja(-.115, -.360, z, .55, .022, .022, ACERO, .004, quita='lrb')
    P.parte = 'trampilla'; P.caja(-.115, -.366, .13, .42, .016, .20, HIERRO, .004, quita='b')['f'].pon(lambda c: (c.caja(-.17, -.070, .17, .055, '#17161f'), c.linea([(-.16, .038), (.16, .038)], .006, '#5a5c69')))
    P.parte = 'panel'; P.caja(.300, -.368, 1.02, .19, .016, .46, NEGRO, .005, quita='b'); P.parte = 'luz_pantalla'; P.caja(.300, -.380, 1.37, .14, .008, .065, liso('#2f6a4a'), 0, quita='b')['f'].pon(lambda c: [c.caja(-.052 + i * .024, -.016, -.052 + i * .024 + .014, .016, '#9af0b0') for i in (0, 1, 3, 4)]); P.parte = 'botones'
    for i in range(3):
        for j in range(4): P.caja(.255 + i * .045, -.378, 1.17 + j * .042, .032, .010, .028, liso('#d8d2c0' if (i, j) != (2, 0) else '#c23b34'), 0, quita='b')
    P.caja(.300, -.380, 1.085, .075, .012, .030, ACERO, .003, quita='b')['f'].pon(lambda c: c.caja(-.022, -.004, .022, .004, '#17161f')); P.caja(.300, -.376, .62, .10, .030, .13, HIERRO, .006, quita='b')['f'].pon(lambda c: c.caja(-.034, -.045, .034, .030, '#17161f')); r['f'].pon(lambda c: c.caja(-9, c.h / 2 - .29, 9, c.h / 2 - .265, franja, .9)); b['f'].pon(lambda c: c.tinta(suave(-.05, -.2, c.Y), '#2a2030', .3)); P.guarda()


def maquina(): _maquina('maquina', 'Máquina expendedora', '#2f5f8c', '#c23b56', .28)
def maquina_2(): _maquina('maquina-2', 'Máquina con premios', '#9a3a42', '#2f6a8c', .10)


# ---------- gachas: una por color
def _gacha(n, titulo, c1, c2, claro):
    P = Pieza('gacha-%d' % n, titulo, 512); C = plastico(c1, 1.35, .10); C2 = plastico(c2, 1.3, .08); P.parte = 'base'; P.caja(0, 0, 0, .70, .64, .06, HIERRO, .012, quita='u'); P.parte = 'cuerpo'; r = P.caja(0, 0, .06, .62, .56, .64, C, .045, 2, quita='u')
    P.caja(0, 0, .70, .68, .62, .05, ORO, .014); P.parte = 'frente'; P.caja(0, -.286, .30, .46, .022, .35, plastico('#efe4cc', 1.08, .05), .010, quita='b')['f'].pon(lambda c: (c.marco(-.215, -.160, .215, .160, .010, c1), [estrella(c, s * .155, .105, .034, '#d9a53c') for s in (-1, 1)]))
    P.parte = 'manivela'; P.torno([(.092, 0), (.092, .014), (.080, .024), (1e-6, .026)], ORO, 14, 0, -.296, .475, 'y', tapas=False); P.torno([(.044, .02), (.044, .050), (.036, .058), (1e-6, .060)], C2, 12, 0, -.296, .475, 'y', tapas=False)
    with P.en(0, -.362, .475, ladea=32): P.caja(0, 0, -.018, .185, .026, .036, C2, .010); [P.torno([(.024, -.02), (.028, 0), (.024, .02)], ORO, 8, s * .092, 0, 0, 'y') for s in (-1, 1)]
    P.parte = 'monedero'; P.caja(.165, -.300, .335, .060, .014, .070, ACERO, .004, quita='b')['f'].pon(lambda c: c.caja(-.005, -.022, .005, .022, '#17161f')); P.parte = 'salida'; P.caja(0, -.286, .10, .26, .030, .165, ORO, .010, quita='b')['f'].pon(lambda c: (c.caja(-.105, -.062, .105, .058, '#1a1420', 1., .02), c.tinta(suave(-.02, -.07, c.Y) * (np.abs(c.X) < .10), '#4a3a4a', .6))); P.caja(0, -.330, .095, .24, .075, .018, ORO, .006)
    P.torno([(.030, 0), (.040, .016), (.040, .040), (.030, .056), (1e-6, .062)], liso(claro), 7, .045, -.335, .113, tapas=False)
    P.parte = 'collar'; P.torno([(.300, .75), (.310, .775), (.300, .80), (.268, .815)], C2, 16, tapas=False); P.torno([(.268, .815), (1e-6, .820)], liso('#3a2a3a'), 16, tapas=False)
    g = np.random.default_rng(20 + n); col = ['#e04a46', '#f0c040', '#4fa85a', '#e889aa', '#4f8fc0', '#8a5ab0', '#f08a3c']; P.parte = 'luz_capsulas'; R = .072; sitios = [(a * math.cos(t + f), a * math.sin(t + f), z) for a, m, f, z in ((.150, 7, .2, .895), (.208, 8, .6, .990), (.075, 3, .4, 1.010), (.140, 5, .9, 1.100)) for t in [TAU * k / m for k in range(m)]]; b1 = liso('#f6f0e2')
    for k, (x, yy, z) in enumerate(sitios):
        with P.en(x, yy, z, g.uniform(0, 360), g.uniform(-70, 70), g.uniform(-40, 40)): q = liso(col[(k * 3 + n) % 7]); P.torno([(1e-6, -R), (R * .88, -R * .42), (R * .90, R * .38), (1e-6, R)], b1, 6, tapas=False, mats={0: q, 1: q})
    P.parte = 'vidrio_globo'; Z = [(.292 * math.cos(rad(a)), 1.075 + .292 * math.sin(rad(a))) for a in (-62, -38, -14, 10, 34, 58)]; P.torno([(.270, .812), *Z[0:]], liso('#e6f6fa'), 16, tapas=False); P.parte = 'tapa'; h = 1.322; P.torno([(.150, h - .010), (.200, h), (.200, h + .030), (.150, h + .075), (.060, h + .100), (1e-6, h + .102)], C, 14, tapas=False); P.torno([(.206, h + .002), (.206, h + .018)], ORO, 14, tapas=False)
    P.parte = 'luz_estrella'; E = [((.085 if k % 2 == 0 else .040) * math.sin(math.pi * k / 5), (.085 if k % 2 == 0 else .040) * math.cos(math.pi * k / 5)) for k in range(10)]; am, bl = liso('#ffd766'), liso('#fff0b0'); zc = h + .182
    for k in range(10):
        a, b = E[k], E[(k + 1) % 10]
        for s in (-1, 1): v = [(0, s * .028, zc), (b[0], 0, zc + b[1]), (a[0], 0, zc + a[1])]; P._cara(v if s < 0 else v[::-1], bl if (k % 2 == 0) == (s < 0) else am)
    P.guarda()


for _n, _v in enumerate((('Gacha roja', '#b23a44', '#f0d9a0', '#e04a46'), ('Gacha azul', '#2f6aa8', '#f0d9a0', '#4f8fc0'), ('Gacha morada', '#66409c', '#f0d9a0', '#8a5ab0'), ('Gacha verde', '#2f8658', '#f0d9a0', '#4fa85a'), ('Gacha dorada', '#a8742c', '#7a2f3a', '#f0c040'))): globals()['gacha_%d' % _n] = (lambda n, v: lambda: _gacha(n, *v))(_n, _v)


# ---------- el tablon y lo que se encuentra
def tablon():
    P = Pieza('tablon', 'Tablón de encargos', 512); P.parte = 'postes'
    for x in (-.50, .50): P.caja(x, .02, 0, .075, .075, 1.92, NOGAL, .010, quita='u'); P.caja(x, .02, 0, .15, .30, .07, OSCURA, .010, quita='u')
    P.parte = 'tejado'
    for s in (-1, 1):
        with P.en(0, .02, 2.045, inclina=s * 32): P.caja(0, s * -.135, -.012, 1.24, .30, .026, madera('#5a3524', 1.1, .075), .005)
    P.parte = 'tablero'; P.caja(0, .02, .78, 1.00, .045, 1.02, ROBLE, .010); f = P.caja(0, -.008, .83, .90, .014, .92, liso('#b58a55'), 0, quita='btulr')['f']
    def corcho(c): c.tinta(suave(.55, .70, nubes(c.X * 60, c.Y * 60, c.s, 2)), '#8d6638', .5); c.tinta(suave(.05, 0, c.D), '#5a3a22', .5)
    f.pon(corcho); P.parte = 'papeles'; g = np.random.default_rng(6); hojas = ((-.28, 1.52, .23, .30, 4, '#f3ecd6'), (.02, 1.56, .22, .24, -5, '#e9d9ae'), (.29, 1.50, .24, .32, 3, '#f3ecd6'), (-.27, 1.12, .25, .24, -4, '#e9d9ae'), (.03, 1.12, .24, .33, 5, '#f3ecd6'), (.31, 1.08, .20, .22, -7, '#f0d3c4'))
    for k, (x, z, w, h, a, q) in enumerate(hojas):
        def pinta(c, k=k):
            c.caja(-c.w * .36, c.h * .22, c.w * .36, c.h * .34, '#7a2f3a' if k % 2 else '#3a2a3a', .85); [c.caja(-c.w * .36, c.h * (.08 - i * .10), -c.w * .36 + c.w * (.72 if i % 3 else .5), c.h * (.11 - i * .10), '#6d6a78', .7) for i in range(4 if c.h > .27 else 2)]
            if k in (0, 4): rombo(c, c.w * .22, -c.h * .32, .040)
            if k == 5: estrella(c, 0, -c.h * .18, .050, '#c98a2f')
        with P.en(x, -.022 - .002 * k, z, ladea=a): P.caja(0, 0, -h / 2, w, .004, h, papel(q), 0, quita='btulr')['f'].pon(pinta); P.torno([(.011, 0), (.013, .008), (1e-6, .014)], plastico(['#c23b34', '#2f6aa8', '#d8a531'][k % 3]), 6, 0, -.003, h / 2 - .022, 'y', tapas=False)
    P.parte = 'letrero'; P.caja(0, -.020, 1.745, .46, .030, .115, ORO, .006)['f'].pon(lambda c: (c.caja(-.215, -.045, .215, .045, '#3a2027'), rombo(c, 0, 0, .044), [estrella(c, s * .13, 0, .028, '#ffda76') for s in (-1, 1)])); P.parte = 'luz_farol'; P.torno([(.030, 0), (.040, .05), (.030, .10)], liso('#ffd98a'), 6, .60, .02, 1.50); P.parte = 'farol'; P.torno([(.046, 0), (.030, .035), (1e-6, .05)], HIERRO, 6, .60, .02, 1.60); P.torno([(.040, 0), (.040, .014)], HIERRO, 6, .60, .02, 1.488); P.tubo([(.53, .02, 1.70), (.60, .02, 1.70), (.60, .02, 1.64)], .008, HIERRO, 4, False); P.guarda()


def mochila():
    P = Pieza('mochila', 'Mochila abandonada', 256); T, T2, C = tela('#5f7046'), tela('#4c5a3a'), tela('#7a4a2c', .008); P.parte = 'bolsa'
    with P.en(0, .03, 0, 0, inclina=-7):
        P.caja(0, 0, 0, .36, .22, .40, T, .055, 2); P.parte = 'tapa'; P.caja(0, -.015, .30, .375, .245, .135, T2, .045, 2, infla=.01); P.parte = 'bolsillo'; P.caja(0, -.130, .045, .25, .075, .19, T2, .026, 2); P.caja(0, -.135, .175, .262, .082, .060, T, .016, 1); P.parte = 'correas'
        for x in (-.095, .095): P.caja(x, -.133, .235, .030, .014, .125, C, .003, quita='b'); P.caja(x, -.146, .268, .040, .010, .030, ORO, .003, quita='b')
        P.parte = 'cobija'; P.torno([(.070, -.21), (.074, -.19), (.074, .19), (.070, .21)], tela('#a5523c'), 10, 0, .02, .495, 'x')['t'].pon(lambda c: [c.elipse(0, 0, r, r, q) for r, q in ((.060, '#7c3a2c'), (.045, '#a5523c'), (.030, '#7c3a2c'), (.015, '#a5523c'))]); [P.torno([(.078, -.012), (.078, .012)], C, 10, x, .02, .495, 'x', tapas=False) for x in (-.11, .11)]
        P.parte = 'tirante'; P.tubo([(-.17, .10, .33), (-.26, .12, .22), (-.27, .06, .05), (-.20, -.02, .02)], .016, C, 4)
    P.guarda()


def radio():
    P = Pieza('radio', 'Radio portátil', 256); B = plastico('#8a3a34', 1.3, .10); P.parte = 'cuerpo'
    def bocina(c):
        c.caja(-c.w / 2 + .018, -c.h / 2 + .018, -c.w / 2 + .160, c.h / 2 - .018, '#2a2430', 1., .012); u, v = (c.X + c.w / 2 - .089) / .0155, c.Y / .0155; c.tinta(np.clip(.30 - np.hypot(u - np.round(u), v - np.round(v)), 0, .1) * 10 * (np.hypot(u, v) < 4.3), '#8b8790')
        c.caja(.012, .014, c.w / 2 - .018, c.h / 2 - .018, '#e8dcb4'); [c.linea([(.022 + k * .0128, .030), (.022 + k * .0128, .044 if k % 3 else .054)], .0022, '#4a3a3a') for k in range(9)]; c.linea([(.088, .018), (.088, .068)], .003, '#c23b34')
    P.caja(0, 0, .006, .34, .11, .20, B, .018, 2)['f'].pon(bocina); [P.torno([(.022, 0), (.020, .016), (1e-6, .018)], ACERO, 10, x, -.055, .060, 'y', tapas=False) for x in (.055, .115)]; P.parte = 'luz_foco'; P.torno([(.007, 0), (1e-6, .006)], liso('#ff6a4a'), 6, .148, -.055, .100, 'y', tapas=False)
    P.parte = 'asa'; P.tubo([(-.14, 0, .20), (-.13, 0, .245), (.13, 0, .245), (.14, 0, .20)], .009, HIERRO, 5, False); P.parte = 'antena'; P.tubo([(.13, .035, .20), (.27, .035, .52)], [.006, .003], ACERO, 5); P.torno([(1e-6, -.008), (.008, 0), (1e-6, .008)], ACERO, 6, .27, .035, .522, tapas=False); P.guarda()


if __name__ == '__main__': construye(globals())
