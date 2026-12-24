# Movimientos de Shiro Lin. Se ejecuta dentro de shiro.py.
PIE = dict(tal=.0555, bola=.080, pun=.155, alto=.090, yaw=YAW); LR = ('.L', '.R'); BRAZOS = ('brazo.L', 'brazo.R', 'antebrazo.L', 'antebrazo.R')
TELA = [dict(h=['pelo%d_%d' % (c, i) + q for i in (1, 2, 3)], k=(110, 64, 38), c=(9, 7, 5.4), g=.10, aire=(.7, 1.2, 1.7), r=.030, no=BRAZOS) for q in LR for c in (1, 2)] + [dict(h=['mechon' + q], k=230, c=19, g=.5, aire=.5, r=.012) for q in LR]
TELA += [dict(h=['abrigo%d_%d' % (k, i) + q for i in (1, 2)], k=(130, 74), c=(9.5, 7), g=.20, aire=(1.3, 2.0), r=.012) for q in LR for k in (1, 2, 3)] + [dict(h=['falda%d' % k], k=175, c=12, g=.25, aire=1.2, r=.010) for k in range(1, 9)]
TELA += [dict(h=['cinta1' + q, 'cinta2' + q], k=(80, 38), c=(7, 5), g=.25, aire=(1.8, 2.6), r=.014) for q in LR] + [dict(h=['cadena' + q], k=200, c=15, g=.8, aire=.3, r=.010) for q in LR] + [dict(h=['estrella'], k=90, c=6, g=1, aire=.3, r=.008), dict(h=['conejo'], k=80, c=5, g=1, aire=.5, r=.018)]
IT = {c['h'][0]: i for i, c in enumerate(TELA)}; par = lambda a, b: (IT[a], IT[b]); VECINAS = [par('falda%d' % k, 'falda%d' % (k % 8 + 1)) for k in range(1, 9)] + [par('abrigo3_1.L', 'abrigo3_1.R')]
for q, f in (('.L', 3), ('.R', 7)): VECINAS += [par('pelo1_1' + q, 'pelo2_1' + q), par('abrigo1_1' + q, 'abrigo2_1' + q), par('abrigo2_1' + q, 'abrigo3_1' + q), par('falda%d' % f, 'abrigo1_1' + q), par('falda%d' % f, 'abrigo2_1' + q), par('falda5', 'abrigo3_1' + q), par('cinta1' + q, 'abrigo3_1' + q), par('cinta1' + q, 'abrigo2_1' + q)]
CHOQUES = [(h + q, HU[h + q][0], HU[h + q][1], a, b) for q in LR for h, a, b in (('muslo', .068, .052), ('pierna', .052, .064), ('brazo', .046, .040), ('antebrazo', .040, .050))] + [('cadera', (0, -.004, .93), (0, -.002, .80), .098, .116), ('pecho', (0, -.006, 1.04), (0, -.004, 1.19), .094, .098)] + [('mochila', (x, .155, 1.060), (x, .155, .905), .062, .062) for x in (.058, -.058)]
FIRMES = [{**c, 'k': (430, 270, 160), 'c': (26, 20, 15), 'no': (*BRAZOS, 'mochila'), 'pide': True} if c['h'][0].startswith('pelo') else c for c in TELA]      # al correr la melena va mas firme: acompana, no se dobla
TAJO = [{**c, **({'k': 260, 'c': 26, 'g': .8, 'aire': .15} if c['h'][0] == 'conejo' else {'k': 460, 'c': 34} if c['h'][0].startswith('mechon') else {})} for c in FIRMES]      # en el tajo, ademas, ni el conejo ni los mechones de la cara salen volando
SUELTA = (13, 20, 6)      # dedos relajados, como en la lamina
FIRME = {'cad': (0, 0, -.009), 'cadR': (0, 0, 0), 'torR': (0, 0, 0), 'pecR': (-3, 0, 0), 'cab': (0, 0, 0), 'p.L': (.146, .046, .090, 0), 'p.R': (-.146, .046, .090, 0), 'k.L': (.16, -1, 0), 'k.R': (-.16, -1, 0), 'h.L': (0, 0, 0), 'h.R': (0, 0, 0),
         'm.L': (.172, -.034, -.318), 'm.R': (-.172, -.034, -.318), 'c.L': (.50, .85, .10), 'c.R': (-.50, .85, .10), 'd.L': (.34, -.12, -.93), 'd.R': (-.34, -.12, -.93), 'o.L': (.84, -.45, .30), 'o.R': (-.84, -.45, .30), 'f.L': SUELTA, 'f.R': SUELTA}


def engrane_(Q, p, dientes=1, sube=.004):
    """El engrane flota y gira sobre si mismo; en cada vuelta del movimiento avanza un numero entero de dientes, para que no se note el corte."""
    Q.gira('halo', (tuple(EH), 30 * dientes * p)); Q.mv['halo'] = (0, 0, sube * S_(p))


def firme(p):
    """En guardia y tranquila: el peso en las dos piernas, la barbilla arriba y las manos listas."""
    r, l = S_(p), S_(p - .10); e = dict(FIRME); e.update({'cad': (.003 * S_(p - .2), 0, -.010 + .0022 * r), 'pecR': (-3 - 1.5 * l, 0, 0), 'cab': (1.5 * S_(p - .25), -1.5 - 1.1 * S_(p - .16), 0), 'h.L': (0, -1.8 * l, 0), 'h.R': (0, 1.8 * l, 0), 'm.L': (.172, -.034 - .003 * l, -.318 - .003 * l), 'm.R': (-.172, -.034 - .003 * l, -.318 - .003 * l), 'f.L': (13 + 4 * r, 20 + 4 * r, 6), 'f.R': (13 - 4 * r, 20 - 4 * r, 6)}); return arma(HU, e, puno)


def cara_firme(Q, p): r = S_(p - .1); FAZ.gesto(Q, parp=max(.09 + .03 * r, *(guino(p, c, .040) for c in (.46, .52))), parp2=.05, mira=(0, 0), ceja=(-.35 - .2 * r, 2.0 + .6 * r)); engrane_(Q, p)


P.clip('pose', vuela(HU, firme, 3.6, TELA, choques=CHOQUES, pares=VECINAS, vueltas=3, rafaga=.30), 3.6, 18, gesto=cara_firme)


# ================================================= caminar y correr
def marcha(P, p):
    for q, f in (('.L', p - .5), ('.R', p)): puno(P, q, 20 + 5 * C_(f - .12), 28 + 6 * C_(f - .16), 10)
    P.gira('mochila', ('X', 1.2 * S_(2 * p - .22)), ('Y', .7 * S_(p - .15)))


def carrera(P, p):
    for q in LR:
        puno(P, q, 52, 66, 26)
        for k in (1, 2): P.gira('pelo%d_1' % k + q, ('X', 13), ('Y', 12 * C_(p - .08))); P.gira('pelo%d_2' % k + q, ('X', 4)); P.gira('pelo%d_3' % k + q, ('X', 3))      # la melena va hacia atras y acompana a la mochila de lado a lado
    P.gira('mochila', ('X', 2.6 * S_(2 * p - .22)), ('Y', 1.4 * S_(p - .15)))


paso = Andar(HU, PIE, extra=marcha, zancada=1.06, dur=.88, ancho=.074, fuera=9, talon=18, rod=.12, sube=.0145, lado=.019, giro=7, cae=4, pelvis=2, inclina=1, pecho=9, pecho_cae=2.4, hombro=4, cabeza=0, mira=.10, abre=23, brazo=3, amp=27, codo=(18, 20), sale=38, atras=.04, palma=20, muneca=(3, 6), libra=.012); print('camina:', paso.informe())
trote = Andar(HU, PIE, CORRE, extra=carrera, zancada=1.80, dur=.43, ancho=.062, fuera=6, sube=.028, lado=.010, inclina=14, cabeza=1, pecho=13, abre=25, brazo=8, amp=40, codo=(86, 20), sale=30); print('corre: ', trote.informe())
anda = vuela(HU, paso, paso.e['dur'], TELA, vel=paso.vel, choques=CHOQUES, pares=VECINAS, vueltas=6); corr = vuela(HU, trote, trote.e['dur'], FIRMES, vel=trote.vel * .75, choques=CHOQUES, pares=VECINAS, vueltas=10); print('cierre de los ciclos', round(anda.error, 4), anda.peor, round(corr.error, 4), corr.peor)
P.pie = {**PIE, 'apoyo': {'caminar': paso.e['apoyo'], 'correr': trote.e['apoyo']}}
P.clip('caminar', anda, paso.e['dur'], 18, vel=round(paso.vel, 3), gesto=engrane_); P.clip('correr', corr, trote.e['dur'], 14, vel=round(trote.vel, 3), gesto=lambda Q, p: (FAZ.gesto(Q, parp=None, mira=None, ceja=(-1.0, 4)), engrane_(Q, p, 1, .006))); parpadeo(P, FAZ)

# ================================================= reposo: mira a un lado y se acomoda la gorra
GORRA = {**FIRME, 'cad': (.010, 0, -.012), 'cadR': (0, 1.5, 0), 'torR': (0, -1, 0), 'pecR': (-2, 0, 3), 'cab': (3, 9, -4), 'h.R': (0, 12, 0), 'm.R': (-.022, -.186, .150), 'c.R': (-.72, -.10, -.70), 'd.R': (.40, .12, .91), 'o.R': (-.50, -.84, .20), 'f.R': (26, 30, 12)}


def reposo(p):
    r, l, w = S_(2 * p), S_(2 * p - .10), S_(p); m = float(suave(.06, .15, p) * suave(.42, .32, p)); k = float(suave(.46, .60, p) * suave(.92, .78, p)); e = mezcla(FIRME, GORRA, k); t = math.sin(math.pi * k); g = float(suave(.62, .67, p) * suave(.76, .71, p))      # g: el tironcito a la visera
    m0 = V(e['m.R']) + V((-.050, -.055, 0)) * t + V((0, .004, -.007)) * g; e.update({'cad': (e['cad'][0] + .004 * w, 0, e['cad'][2] + .002 * r), 'pecR': tuple(V(e['pecR']) + V((-1.4 * l, 0, 3 * m))), 'cab': (e['cab'][0] + 24 * m, e['cab'][1] - 1.1 * S_(2 * p - .16) + 4 * g, e['cab'][2] + 3 * m), 'h.L': (0, -1.7 * l, 0), 'm.R': tuple(m0)}); return arma(HU, e, puno)


def cara_reposo(Q, p):
    m = float(suave(.06, .15, p) * suave(.42, .32, p)); x = ojeada(saltos(p, [(0, 0), (.045, 30), (.215, 38), (.300, 0)]), 24 * m); g = float(suave(.58, .64, p) * suave(.80, .73, p))
    FAZ.gesto(Q, parp=max(.09, .97 * g, *(guino(p, c, .030) for c in (.060, .315, .93))), parp2=.05 + .06 * g, mira=(x, -.05), ceja=(-.35 + .5 * g, 2.0 - 1.5 * g)); engrane_(Q, p, 2)


calma = vuela(HU, reposo, 5.0, TELA, choques=CHOQUES, pares=VECINAS, vueltas=2, rafaga=.30); print('cierre del reposo', round(calma.error, 4), calma.peor); P.clip('reposo', calma, 5.0, 44, gesto=cara_reposo)

# ================================================= saludo de oficial: la mano a la visera, firme, y abajo
VISERA = {**FIRME, 'cad': (0, 0, -.006), 'pecR': (-6, 0, 0), 'torR': (-1, 0, 0), 'cab': (0, -4, 0), 'h.R': (0, 14, 0), 'm.R': (-.074, -.120, .176), 'c.R': (-.95, -.05, -.42), 'd.R': (.52, -.14, .84), 'o.R': (-.62, -.62, .48), 'f.R': (0, -6, 4), 'm.L': (.112, -.004, -.352), 'd.L': (.18, -.02, -.98), 'o.L': (.96, -.16, .18), 'f.L': (6, 10, 4)}
def saluda(p): k = float(suave(.02, .17, p) * suave(.96, .80, p)); e = mezcla(FIRME, VISERA, k); e['m.R'] = tuple(V(e['m.R']) + V((-.070, -.050, .010)) * math.sin(math.pi * k)); e['pecR'] = tuple(V(e['pecR']) + V((-1.0 * S_(2 * p - .3) * k, 0, 0))); return arma(HU, e, puno)
def cara_saludo(Q, p): k = float(suave(.04, .15, p) * suave(.96, .84, p)); FAZ.gesto(Q, parp=max(.09 * (1 - k), guino(p, .86, .05)), parp2=.05 + .10 * k, mira=(0, 0), ceja=(-.35 + .5 * k, 2.0 + .5 * k), boca='risa' if .30 < p < .72 else None, quijada=2.0 * float(suave(.28, .34, p) * suave(.75, .69, p))); engrane_(Q, p, 1)


P.clip('saludo', vuela(HU, saluda, 2.2, TELA, bucle=False, choques=CHOQUES, pares=VECINAS), 2.2, 34, bucle=False, gesto=cara_saludo)


# ================================================= risa: la postura de frente de la lamina, con los colmillos a la vista
def carcajada(p): h, l = S_(4 * p), S_(4 * p - .12); e = dict(FIRME); e.update({'cad': (0, 0, -.011 + .0024 * h), 'pecR': (-5 - 1.2 * h, 0, 0), 'cab': (2 * S_(p), -5 + 1.5 * l, 2.5 * S_(p - .2)), 'h.L': (0, -1.7 * l, 0), 'h.R': (0, 1.7 * l, 0), 'm.L': (.186, -.046, -.306 - .003 * h), 'm.R': (-.186, -.046, -.306 - .003 * h), 'd.L': (.40, -.34, -.85), 'd.R': (-.40, -.34, -.85)}); return arma(HU, e, puno)
def cara_risa(Q, p): h = S_(4 * p - .08); FAZ.gesto(Q, parp=.0, parp2=.03 + .03 * h, mira=(0, 0), ceja=(-.2 + .3 * h, 3.0), boca='risa', quijada=2.2 + 1.2 * h); engrane_(Q, p, 1)


P.clip('risa', vuela(HU, carcajada, 2.8, TELA, choques=CHOQUES, pares=VECINAS, vueltas=3, rafaga=.30), 2.8, 34, gesto=cara_risa)

# ================================================= golpe: el brazo es el filo. Lo alza, da el paso y corta en diagonal mientras el engrane se dispara
r = FIRME; A = {**r, 'cad': (-.028, .040, -.058), 'cadR': (0, 0, -14), 'torR': (0, 0, -10), 'pecR': (-6, -3, -13), 'cab': (0, 2, 0), 'p.L': (.120, -.075, .090, 0), 'p.R': (-.160, .150, .090, -22), 'h.R': (0, 18, 0), 'h.L': (0, 0, 0),
     'm.R': (-.170, .050, .292), 'c.R': (-.80, .20, .30), 'd.R': (.10, .62, .78), 'o.R': (-.55, .60, -.55), 'f.R': (-4, 2, 0), 'm.L': (.060, -.330, -.050), 'c.L': (.85, .15, -.45), 'd.L': (-.10, -.96, .20), 'o.L': (.80, -.10, .58), 'f.L': (6, 12, 4)}
B = {**r, 'cad': (.024, -.125, -.082), 'cadR': (4, 0, 10), 'torR': (7, 0, 9), 'pecR': (10, 5, 16), 'cab': (2, 2, 0), 'p.L': (.125, -.215, .090, 0), 'p.R': (-.160, .150, .122, -16, 20, 20), 'h.R': (0, 0, 12), 'h.L': (0, 0, -6),
     'm.R': (.120, -.350, -.030), 'c.R': (-.80, -.10, -.50), 'd.R': (.46, -.82, -.34), 'o.R': (-.30, -.48, .82), 'f.R': (-4, 2, 0), 'm.L': (.235, .100, -.255), 'c.L': (.45, .85, 0), 'd.L': (.45, .20, -.87), 'o.L': (.82, .30, .48), 'f.L': (18, 26, 10)}
F = {**B, 'cad': (.034, -.140, -.092), 'cadR': (5, 0, 15), 'torR': (9, 0, 12), 'pecR': (13, 7, 21), 'cab': (4, 3, 0), 'p.R': (-.160, .146, .142, -10, 30, 30), 'm.R': (.215, -.225, -.215), 'c.R': (-.75, -.45, -.10), 'd.R': (.78, -.20, -.60), 'o.R': (-.25, -.90, -.10), 'm.L': (.245, .150, -.235)}
corte = guion([(0, r, ''), (.27, A, 'suave'), (.34, A, 'igual'), (.45, B, 'golpe'), (.55, F, 'frena'), (.66, F, 'igual'), (1.0, r, 'suave')])



def tajo(p):
    """El corte, con la melena llevada hacia donde el giro del pecho empuja la mochila."""
    e = corte(p); Q = arma(HU, e, puno); giro, cae = (sum(e[k][i] for k in ('cadR', 'torR', 'pecR')) for i in (2, 0))
    for q in LR:
        for k in (1, 2): Q.gira('pelo%d_1' % k + q, ('X', max(0, .72 * cae)), ('Y', .42 * (giro - e['cab'][0])))
    return Q


def cara_golpe(Q, p):
    a = float(suave(.04, .24, p) * suave(.46, .38, p)); b = float(suave(.36, .42, p) * suave(.86, .72, p)); k = max(a, b); FAZ.gesto(Q, parp=.09 + .12 * a, parp2=.05 + .14 * k, mira=(.35 * a, 0), ceja=(-.35 - 1.1 * k, 2 + 4 * k), boca='risa' if .385 < p < .78 else None, quijada=3 * b); Q.gira('halo', (tuple(EH), 360 * float(suave(.05, .95, p)) + 30 * p))


P.clip('golpe', vuela(HU, tajo, 1.0, TAJO, bucle=False, choques=CHOQUES, pares=VECINAS), 1.0, 26, bucle=False, gesto=cara_golpe)
if os.environ.get('PRUEBA'): prueba_gestos(P, FAZ, 'risa', 3)
