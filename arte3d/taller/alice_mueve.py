# Movimientos de Alice. Se ejecuta dentro de alice.py.
PIE = dict(tal=.074, bola=.078, pun=.168, alto=.095, yaw=YAW)
TELA = [dict(h=['melena%d_%d' % (c, i) for i in (1, 2, 3)], k=(80, 40, 23), c=(6.5, 4.6, 3.4), g=.10, aire=(.8, 1.4, 2.0), r=.075) for c in (1, 2, 3)] + [dict(h=['trenza1' + q, 'trenza2' + q], k=(110, 62), c=(7, 5), g=.45, aire=(.5, .9), r=.035) for q in ('.L', '.R')]
TELA += [dict(h=['trencita' + q], k=150, c=15, g=.6, aire=.5, r=.018) for q in ('.L', '.R')] + [dict(h=['falda%d' % k], k=120, c=8.5, g=.25, aire=1.6, r=.018) for k in range(1, 9)]
VECINAS = [(0, 1), (1, 2)] + [(7 + i, 7 + (i + 1) % 8) for i in range(8)]
CHOQUES = [(h + q, HU[h + q][0], HU[h + q][1], a, b) for q in ('.L', '.R') for h, a, b in (('muslo', .066, .058), ('pierna', .058, .078), ('brazo', .050, .042), ('antebrazo', .044, .046))] + [('cadera', (0, .02, .80), (0, .03, .58), .085, .165), ('pecho', (0, .005, .90), (0, .005, 1.0), .098, .100)]
G4 = (58, 74, 30)      # punos cerrados
JARRAS = {'cad': (0, .0, -.014), 'cadR': (0, 0, 0), 'torR': (0, 0, 0), 'pecR': (-2, 0, 0), 'cab': (0, 2, 0), 'p.L': (.152, .0, .095, 6), 'p.R': (-.152, .0, .095, -6), 'k.L': (.28, -1, 0), 'k.R': (-.28, -1, 0), 'h.L': (0, 0, 12), 'h.R': (0, 0, -12),
          'm.L': (.074, -.050, -.205), 'm.R': (-.074, -.050, -.205), 'c.L': (.92, .42, .05), 'c.R': (-.92, .42, .05), 'd.L': (-.72, -.36, -.52), 'd.R': (.72, -.36, -.52), 'o.L': (.40, -.88, .10), 'o.R': (-.40, -.88, .10), 'f.L': G4, 'f.R': G4}


def taco(x, y, giro, th, q):
    """Tobillo con el talon clavado y la punta levantada th grados."""
    m = 1 if q == '.L' else -1; off = V((-m * math.sin(rad(YAW)) * PIE['tal'], math.cos(rad(YAW)) * PIE['tal'], -PIE['alto'])); Z = Quaternion((0, 0, 1), rad(giro)); A = V((x, y, PIE['alto'])) + Z @ off - Z @ (Quaternion((1, 0, 0), rad(-th)) @ off); return (A.x, A.y, A.z, giro, -th)


def golpecitos(p, a, n, w):
    """n golpes de pie seguidos desde a, cada uno de duracion w: 0 en el piso, 1 arriba."""
    x = (p % 1 - a) / w; return math.sin(math.pi * (x % 1)) ** 1.5 if 0 <= x < n else 0.0


def enojada(p):
    """Manos en la cintura: respira por la nariz y sube los hombros."""
    r, l = S_(p), S_(p - .10); e = dict(JARRAS); e.update({'cad': (0, 0, -.014 + .0022 * r), 'pecR': (-2 - 1.8 * l, 0, 0), 'cab': (1.5 * S_(p - .2), 2 - 1.4 * S_(p - .16), 0), 'h.L': (0, -2.6 * l, 12), 'h.R': (0, 2.6 * l, -12), 'm.L': (.074, -.050, -.205 - .004 * l), 'm.R': (-.074, -.050, -.205 - .004 * l)}); return arma(HU, e, puno)


def cara_enojada(Q, p): r = S_(p - .10); FAZ.gesto(Q, parp=max(.07 + .05 * r, guino(p, .64, .05)), parp2=.09 + .05 * r, mira=(0, -.05), ceja=(-.5 - .5 * r, 1.5 + 1.2 * r))      # no quita los ojos de encima


P.clip('pose', vuela(HU, enojada, 3.0, TELA, choques=CHOQUES, pares=VECINAS, vueltas=3, rafaga=.30), 3.0, 14, gesto=cara_enojada)


# ================================================= caminar y correr
def marcha(P, p):
    for q in ('.L', '.R'): puno(P, q, *G4)
    P.gira('cruz', ('X', 5 * S_(2 * p + .1)), ('Y', 7 * S_(p + .05)))


paso = Andar(HU, PIE, extra=marcha, zancada=.86, dur=.80, ancho=.078, fuera=12, talon=17, rod=.14, sube=.0125, lado=.017, giro=9, cae=4, inclina=2, pecho=10, pecho_cae=3, hombro=5, cabeza=1, mira=.10, abre=31, brazo=6, amp=25, codo=(26, 22), sale=40, atras=.04, palma=20, muneca=(2, 5), libra=.012); print('camina:', paso.informe())
trote = Andar(HU, PIE, CORRE, extra=marcha, zancada=1.32, dur=.40, ancho=.066, fuera=8, sube=.020, lado=.010, inclina=15, cabeza=1, pecho=13, abre=30, brazo=12, amp=36, codo=(84, 18), sale=30); print('corre: ', trote.informe())
anda = vuela(HU, paso, paso.e['dur'], TELA, vel=paso.vel, choques=CHOQUES, pares=VECINAS, vueltas=6); corr = vuela(HU, trote, trote.e['dur'], TELA, vel=trote.vel * .8, choques=CHOQUES, pares=VECINAS, vueltas=10); print('cierre de los ciclos', round(anda.error, 4), round(corr.error, 4), corr.peor)
P.pie = {**PIE, 'apoyo': {'caminar': paso.e['apoyo'], 'correr': trote.e['apoyo']}}
P.clip('caminar', anda, paso.e['dur'], 20, vel=round(paso.vel, 3)); P.clip('correr', corr, trote.e['dur'], 16, vel=round(trote.vel, 3), gesto=lambda Q, p: FAZ.gesto(Q, parp=None, mira=None, ceja=(-1.2, 4))); parpadeo(P, FAZ)


# ================================================= reposo: impaciente; mira a un lado, golpetea el piso con la punta y resopla
def reposo(p):
    r, l, w = S_(2 * p), S_(2 * p - .10), S_(p); m = float(suave(.10, .20, p) * suave(.46, .34, p)); t = 24 * golpecitos(p, .52, 4, .065); so = float(suave(.80, .87, p) * suave(1.0, .90, p)); lado = float(suave(.44, .54, p) * suave(.90, .80, p)); e = dict(JARRAS)
    e.update({'cad': (.016 * lado + .004 * w, 0, -.015 + .002 * r - .006 * so - .003 * lado), 'cadR': (0, -2.2 * lado, 0), 'torR': (0, 1.8 * lado, 0), 'pecR': (-2 - 1.6 * l - 3 * so, .8 * lado, 4 * m), 'cab': (30 * m - 4 * lado, 2 - 1.2 * S_(2 * p - .16) - 5 * m + 7 * so, 5 * m - 3 * lado), 'p.R': taco(-.152, 0, -6, t, '.R'),
              'h.L': (0, -2.2 * l - 6 * so, 12), 'h.R': (0, 2.2 * l + 6 * so, -12), 'm.L': (.074, -.050, -.205 - .003 * l - .010 * so), 'm.R': (-.074, -.050, -.205 - .003 * l - .010 * so)}); return arma(HU, e, puno)


def cara_reposo(Q, p):
    """Los ojos van antes que la cabeza; al golpetear el piso entrecierra y frunce; resopla con los ojos cerrados."""
    m = float(suave(.10, .20, p) * suave(.46, .34, p)); x = ojeada(saltos(p, [(0, 0), (.085, 37), (.335, 0)]), 30 * m); t = float(suave(.50, .54, p) * suave(.83, .79, p)); so = float(suave(.80, .85, p) * suave(.985, .945, p))
    FAZ.gesto(Q, parp=max(.07 + .16 * t, so, *(guino(p, c, .03) for c in (.100, .350, .66))), parp2=.09 + .10 * t, mira=(x, -.05 + .25 * m), ceja=(-.6 - .9 * t + 1.6 * so, 1.5 + 2.5 * t - 4 * so))


calma = vuela(HU, reposo, 5.0, TELA, choques=CHOQUES, pares=VECINAS, vueltas=2, rafaga=.30); print('cierre del reposo', round(calma.error, 4)); P.clip('reposo', calma, 5.0, 40, gesto=cara_reposo)

# ================================================= golpe: baja la cabeza, embiste con los colmillos y levanta
r = JARRAS; A = {**r, 'cad': (0, .085, -.085), 'cadR': (10, 0, 0), 'torR': (12, 0, 0), 'pecR': (10, 0, 0), 'cab': (0, 34, 0), 'p.L': (.120, -.05, .095, 0), 'p.R': (-.135, .10, .095, -12), 'h.L': (0, 4, 16), 'h.R': (0, -4, -16),
     'm.L': (.150, .165, -.165), 'm.R': (-.150, .165, -.165), 'c.L': (.60, .70, .35), 'c.R': (-.60, .70, .35), 'd.L': (.15, -.30, -.94), 'd.R': (-.15, -.30, -.94), 'o.L': (.90, .30, .10), 'o.R': (-.90, .30, .10)}
B = {**A, 'cad': (0, -.150, -.080), 'cadR': (12, 0, 0), 'torR': (14, 0, 0), 'pecR': (10, 0, 0), 'cab': (0, 20, 0), 'p.L': (.110, -.255, .095, 2), 'p.R': (-.130, .115, .122, -10, 20, 20), 'm.L': (.175, .150, -.150), 'm.R': (-.175, .150, -.150)}
F = {**B, 'cad': (0, -.165, -.045), 'cadR': (2, 0, 0), 'torR': (0, 0, 0), 'pecR': (-8, 0, 0), 'cab': (0, -26, 0), 'p.R': (-.130, .110, .134, -8, 28, 28), 'm.L': (.190, .090, -.190), 'm.R': (-.190, .090, -.190)}
topa = guion([(0, r, ''), (.26, A, 'suave'), (.33, A, 'igual'), (.45, B, 'golpe'), (.55, F, 'frena'), (.64, F, 'igual'), (1.0, r, 'suave')])
def cara_golpe(Q, p):
    a = float(suave(.04, .24, p) * suave(.46, .38, p)); b = float(suave(.36, .42, p) * suave(.82, .68, p)); k = max(a, b); FAZ.gesto(Q, parp=.07 + .13 * a - .05 * b, parp2=.09 + .14 * k, mira=(0, .95 * a + .2 * b), ceja=(-.6 - 1.0 * k, 1.5 + 4 * k), boca='grito' if .385 < p < .735 else None, quijada=7 * b)


P.clip('golpe', vuela(HU, lambda p: arma(HU, topa(p), puno), 1.0, TELA, bucle=False, choques=CHOQUES, pares=VECINAS), 1.0, 24, bucle=False, gesto=cara_golpe)
if os.environ.get('PRUEBA'): prueba_gestos(P, FAZ, 'grito')
