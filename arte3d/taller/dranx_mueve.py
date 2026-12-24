# Movimientos de Dranx. Se ejecuta dentro de dranx.py.
PIE = dict(tal=.094, bola=.105, pun=.222, alto=.100, yaw=YAW); COLA = ['cola%d' % k for k in range(1, NHC + 1)]
TELA = [dict(h=COLA, k=(130, 95, 70, 52, 40), c=(14, 12, 10.5, 9.2, 8), g=(.02, .02, .03, .04, .05), aire=(.5, .7, .9, 1.1, 1.3), r=.030), dict(h=['colgante'], k=230, c=19, g=.8, aire=.3, r=.012), dict(h=['peluche'], k=210, c=18, g=.8, aire=.3, r=.045)]
TELA += [dict(h=['tira' + q], k=60, c=8, g=1, aire=1.2, r=.010) for q in ('.L', '.R')] + [dict(h=['cinta' + q], k=62, c=7, g=.25, aire=2.0, r=.012) for q in ('.L', '.R')]
CHOQUES = [(h + q, HU[h + q][0], HU[h + q][1], a, b) for q in ('.L', '.R') for h, a, b in (('muslo', .118, .118), ('pierna', .112, .078))] + [('cadera', (0, .0, .82), (0, .0, .66), .122, .122), ('pecho', (0, .0, 1.05), (0, .0, 1.15), .125, .122), ('pecho', (0, .166, 1.14), (0, .166, .98), .122, .122)]
SUELTA = (12, 16, 8)      # dedos relajados
BOLSILLO = {'cad': (0, -.020, -.016), 'cadR': (-3, 0, 0), 'torR': (-4, 0, 0), 'pecR': (-1, 0, 0), 'cab': (0, 3, 0), 'p.L': (.180, -.014, .100, 5), 'p.R': (-.180, -.014, .100, -5), 'k.L': (.34, -1, 0), 'k.R': (-.34, -1, 0), 'h.L': (0, 0, 0), 'h.R': (0, 0, 0),
            'm.L': (.046, -.064, -.418), 'm.R': (-.046, -.064, -.418), 'c.L': (.88, .46, 0), 'c.R': (-.88, .46, 0), 'd.L': (-.56, -.10, -.82), 'd.R': (.56, -.10, -.82), 'o.L': (.90, -.10, -.40), 'o.R': (-.90, -.10, -.40), 'f.L': (10, 14, 14), 'f.R': (10, 14, 14)}


def menea(P, p, a=7, v=1, sube=0):
    """Vaiven de la cola, que nace en la cadera y llega tarde a la punta."""
    for i, h in enumerate(COLA): P.gira(h, ('Z', a * (.55 + .30 * i) * S_(v * p - .11 * i)), ('X', sube * (1 - .15 * i) + .35 * a * S_(2 * v * p - .11 * i - .1)))


def carga(P, p, a=1.6): P.gira('mochila', ('X', a * S_(2 * p - .22)), ('Y', .5 * a * S_(p - .15))); return P      # la mochila pesa y llega tarde


def confiado(p):
    """Manos en los bolsillos, el peso en una pierna y la barbilla arriba; mira a un lado y vuelve a mirarte."""
    r, l, w = S_(2 * p), S_(2 * p - .10), S_(p); m = float(suave(.30, .39, p) * suave(.66, .55, p)); u = sum(math.exp(-((p - c) / .014) ** 2) for c in (.44, .495)); e = dict(BOLSILLO); e.update({'cad': (.022 + .003 * w, -.022, -.022 + .0024 * r), 'cadR': (-4, -3.2, 2), 'torR': (-5 - .5 * r, 2.4, -1), 'pecR': (-3 - 1.5 * l, 1.2, 3 * m),
                                                                                                                           'cab': (-8 + 24 * m, -4 - 1.0 * S_(2 * p - .16) + 1.5 * m, -4 + 8 * m), 'h.L': (0, -1.7 * l, 0), 'h.R': (0, 1.7 * l, 0), 'mas': {'oreja.L': (0, 0, 16 * u)}}); P = arma(HU, e, puno); menea(P, p, 8); return P


def cara_confiado(Q, p):
    m = float(suave(.30, .39, p) * suave(.66, .55, p)); x = ojeada(saltos(p, [(0, 0), (.285, 30), (.545, 0)]), -8 + 24 * m); k = float(suave(.62, .67, p) * suave(.95, .86, p))
    FAZ.gesto(Q, parp=max(.12 - .06 * k, *(guino(p, c, .0375) for c in (.30, .56, .955))), parp2=.10 + .05 * k, mira=(x, -.25 + .2 * m), ceja=((-.3 + 2.4 * k, .5 - 1.5 * k), (-.6 - .3 * k, 1.5)))      # al volver levanta una ceja


def cara_risa(Q, p): h = S_(4 * p - .08); FAZ.gesto(Q, parp=0, parp2=.97, mira=(0, 0), ceja=(2.6 + .4 * h, -2.5), boca='risa', quijada=3.0 + 1.6 * h)


def carcajada(p):
    """La postura de la lamina: manos en los bolsillos y risa a carcajadas."""
    r, h, l = S_(p), S_(4 * p), S_(4 * p - .12); e = dict(BOLSILLO); e.update({'cad': (0, -.020, -.016 + .0026 * h), 'torR': (-4 - .7 * h, 0, 0), 'pecR': (-2 - 1.3 * h, 0, 0), 'cab': (3 * r, -4 + 1.8 * l, 3 * S_(p - .2)), 'h.L': (0, -1.8 * l, 0), 'h.R': (0, 1.8 * l, 0)}); P = arma(HU, e, puno); menea(P, p, 6); return P


P.clip('pose', vuela(HU, confiado, 4.0, TELA, choques=CHOQUES, vueltas=2, rafaga=.20), 4.0, 48, gesto=cara_confiado)


# ================================================= caminar y correr
def suelto(P, p, g=0):
    for q, f in (('.L', p - .5), ('.R', p)): puno(P, q, SUELTA[0] + g + 5 * C_(f - .12), SUELTA[1] + g + 6 * C_(f - .16), SUELTA[2])


def camina(P, p): suelto(P, p); menea(P, p, 6); carga(P, p, 1.4)
def corre(P, p): suelto(P, p, 26); menea(P, p, 5, 1, 16); carga(P, p, 3.2)


paso = Andar(HU, PIE, extra=camina, zancada=.90, dur=.88, ancho=.098, fuera=12, talon=19, rod=.18, sube=.0125, lado=.019, giro=7, cae=4, inclina=2, pecho=8, pecho_cae=3, hombro=4, cabeza=2, abre=30, brazo=1, amp=23, codo=(24, 20), sale=32, palma=22, muneca=(4, 7), libra=.013); print('camina:', paso.informe())
trote = Andar(HU, PIE, CORRE, extra=corre, zancada=1.65, dur=.41, apoyo=.29, medio=.136, bajo=.136, alza=.150, ancho=.082, fuera=8, sube=.026, lado=.011, inclina=15, pecho=12, cabeza=2, abre=28, brazo=8, amp=40, codo=(86, 20), sale=28); print('corre: ', trote.informe())
anda = vuela(HU, paso, paso.e['dur'], TELA, vel=paso.vel, choques=CHOQUES, vueltas=6); corr = vuela(HU, trote, trote.e['dur'], TELA, vel=trote.vel * .7, choques=CHOQUES, vueltas=10); print('cierre de los ciclos', round(anda.error, 4), anda.peor, round(corr.error, 4), corr.peor)
P.pie = {**PIE, 'apoyo': {'caminar': paso.e['apoyo'], 'correr': trote.e['apoyo']}}
P.clip('caminar', anda, paso.e['dur'], 20, vel=round(paso.vel, 3)); P.clip('correr', corr, trote.e['dur'], 16, vel=round(trote.vel, 3), gesto=lambda Q, p: FAZ.gesto(Q, parp=None, mira=None, ceja=(-.8, 3))); parpadeo(P, FAZ)


# ================================================= reposo: manos en los bolsillos, cambia el peso, curiosea y mueve las orejas
def reposo(p):
    r, l, w = S_(2 * p), S_(2 * p - .10), S_(p); m = float(suave(.22, .32, p) * suave(.62, .50, p)); t = sum(math.exp(-((p - c) / .012) ** 2) for c in (.36, .41)); u = sum(math.exp(-((p - c) / .012) ** 2) for c in (.72, .765, .84)); e = dict(BOLSILLO)
    e.update({'cad': (.022 * w, -.020, -.018 + .0028 * r), 'cadR': (-3, -2.2 * w, 1.5 * w), 'torR': (-4 - .5 * r, 1.8 * w, -w), 'pecR': (-1 - 1.5 * l, .8 * w, 3 * m), 'cab': (26 * m - 5 * S_(p - .1), 3 - 1.0 * S_(2 * p - .16) - 5 * m, 7 * m - 1.2 * w), 'h.L': (0, -1.6 * l, 0), 'h.R': (0, 1.6 * l, 0),
              'mas': {'oreja.L': (0, 0, 20 * t + 8 * u), 'oreja.R': (0, 0, -20 * u)}}); P = arma(HU, e, puno); menea(P, p, 9); return P


def cara_reposo(Q, p):
    m = float(suave(.22, .32, p) * suave(.62, .50, p)); x = ojeada(saltos(p, [(0, 0), (.20, 32), (.36, 40), (.485, 0), (.72, -9), (.86, 0)]), 26 * m - 5 * S_(p - .1)); k = float(suave(.34, .37, p) * suave(.50, .46, p))
    FAZ.gesto(Q, parp=max(.10 - .08 * k, *(guino(p, c, .03) for c in (.215, .50, .735, .93))), parp2=.08 - .05 * k, mira=(x, -.10 + .25 * k), ceja=(-.3 + 1.8 * k, 1 - 1.5 * k))


calma = vuela(HU, reposo, 5.0, TELA, choques=CHOQUES, vueltas=2, rafaga=.20); print('cierre del reposo', round(calma.error, 4), calma.peor); P.clip('reposo', calma, 5.0, 60, gesto=cara_reposo)


# ================================================= saludo: saca la mano, saluda en grande y se rie
def saluda(p):
    k = float(suave(0, .18, p) * suave(1, .84, p)); a = S_(3.5 * (p - .16)) * float(suave(.12, .22, p) * suave(.90, .80, p)); b = S_(3.5 * (p - .16) - .10); arriba = float(suave(0, .10, p) * suave(1, .92, p))
    H = {**BOLSILLO, 'cad': (.014, -.018, -.014 + .003 * b), 'cadR': (-3, 2, 0), 'torR': (-3, 3, 0), 'pecR': (-2, 3 + 1.5 * a, -5), 'cab': (-5, -4, 7 + 2 * b), 'h.R': (0, 15, 0), 'm.R': (-.175 - .055 * a, -.080, .262 - .014 * a * a), 'c.R': (-.75, .10, -.65), 'd.R': (-.46 * a - .05, -.05, 1), 'o.R': (.10, 1, .05), 'f.R': (-8 + 4 * b, -6, -10)}
    e = mezcla(BOLSILLO, H, k); m = V(e['m.R']); e['m.R'] = tuple(m + V((-.075, -.10, .02)) * (math.sin(math.pi * k) * arriba)); P = arma(HU, e, puno); menea(P, 2 * p, 9 * k); return P


def cara_saludo(Q, p):
    k = float(suave(.02, .14, p) * suave(.97, .88, p)); r = float(suave(.24, .34, p) * suave(.80, .70, p)); FAZ.gesto(Q, parp=max(.10 * (1 - k), 0 if r > 0 else guino(p, .93, .06)), parp2=.10 + .12 * k + .75 * r, mira=(.35 * k * (1 - r), -.1), ceja=(-.3 + 2.9 * k, 1 - 3 * k), boca='risa' if .13 < p < .88 else None, quijada=k * (2.6 + 1.3 * S_(5 * p)))


P.clip('saludo', vuela(HU, saluda, 2.4, TELA, bucle=False, choques=CHOQUES), 2.4, 44, bucle=False, gesto=cara_saludo)
P.clip('risa', vuela(HU, carcajada, 2.8, TELA, choques=CHOQUES, vueltas=3, rafaga=.20), 2.8, 34, gesto=cara_risa)

# ================================================= golpe: se agacha, zarpazo de lado a lado y vuelve
r = BOLSILLO; A = {**r, 'cad': (-.022, .030, -.085), 'cadR': (4, 0, -18), 'torR': (4, 0, -14), 'pecR': (2, -4, -20), 'cab': (-4, 4, 0), 'p.L': (.165, -.150, .100, 0), 'p.R': (-.190, .130, .100, -18), 'h.R': (0, 12, 0), 'h.L': (0, 0, 6),
     'm.R': (-.215, .080, .185), 'c.R': (-.75, .45, .10), 'd.R': (-.10, .25, .96), 'o.R': (.10, .92, -.30), 'f.R': (-14, 14, -8), 'm.L': (.045, -.305, -.115), 'c.L': (.80, .10, -.60), 'd.L': (-.30, -.85, .35), 'o.L': (.75, -.45, .35), 'f.L': (6, 20, 6)}
B = {**r, 'cad': (.030, -.095, -.100), 'cadR': (6, 0, 14), 'torR': (8, 0, 12), 'pecR': (9, 5, 22), 'cab': (6, 3, 0), 'p.L': (.165, -.205, .100, 2), 'p.R': (-.190, .130, .126, -12, 16, 16), 'h.R': (0, -6, 10), 'h.L': (0, 0, -6),
     'm.R': (.130, -.385, -.090), 'c.R': (-.85, -.05, -.45), 'd.R': (.50, -.80, -.30), 'o.R': (-.62, -.18, .76), 'f.R': (-8, 16, -4), 'm.L': (.250, .080, -.270), 'c.L': (.45, .85, -.10), 'd.L': (.35, -.45, -.80), 'o.L': (.88, .10, .40), 'f.L': (16, 24, 14)}
F = {**B, 'cad': (.042, -.105, -.108), 'cadR': (6, 0, 20), 'torR': (9, 0, 16), 'pecR': (10, 7, 28), 'cab': (8, 4, 0), 'p.R': (-.190, .126, .146, -8, 26, 26), 'm.R': (.235, -.290, -.255), 'c.R': (-.80, -.35, -.20), 'd.R': (.80, -.35, -.50), 'o.R': (-.45, -.60, .60), 'f.R': (14, 26, 10), 'm.L': (.260, .110, -.255)}
zarpa = guion([(0, r, ''), (.27, A, 'suave'), (.32, A, 'igual'), (.43, B, 'golpe'), (.53, F, 'frena'), (.61, F, 'igual'), (1.0, r, 'suave')])


def golpea(p): e = zarpa(p); P = arma(HU, e, puno); menea(P, p, 10, 1, 8 * math.sin(math.pi * p)); return P


def cara_golpe(Q, p):
    a = float(suave(.04, .24, p) * suave(.44, .36, p)); b = float(suave(.34, .40, p) * suave(.80, .66, p)); k = max(a, b); FAZ.gesto(Q, parp=.10 + .14 * a, parp2=.10 + .16 * k, mira=(.55 * a - .2 * b, .1 * a), ceja=(-.4 - 1.1 * k, 1 + 4.5 * k), boca='grunido' if .335 < p < .715 else None, quijada=5 * b)


P.clip('golpe', vuela(HU, golpea, .95, TELA, bucle=False, choques=CHOQUES), .95, 26, bucle=False, gesto=cara_golpe)
if os.environ.get('PRUEBA'): prueba_gestos(P, FAZ, 'risa', 5)
