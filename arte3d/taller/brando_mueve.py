# Movimientos de Brando. Se ejecuta dentro de brando.py.
VIENTO = {1: [(-.25, -.17, .80), (-.42, -.22, .58), (-.60, -.24, .36)], 2: [(-.36, -.06, .92), (-.56, -.10, .80), (-.74, -.12, .65)], 3: [(-.43, -.05, .98), (-.66, -.11, .96), (-.84, -.13, .84)], 4: [(-.40, .08, 1.07), (-.64, .06, 1.08), (-.81, .03, .98)],
          5: [(-.16, .28, .92), (-.33, .37, .77), (-.49, .40, .60)], 6: [(.06, .31, .90), (.02, .41, .69), (-.04, .45, .48)], 7: [(.24, .16, .93), (.24, .30, .70), (.19, .37, .47)], 8: [(.27, .12, .93), (.28, .27, .70), (.23, .36, .47)], 9: [(.30, .05, .96), (.34, .20, .74), (.28, .33, .50)]}


def cierra(P, q, g=0, pulgar=0, fal=None):
    """Dobla los cuatro dedos hacia la palma g grados mas, la segunda articulacion fal y el pulgar."""
    m = 1 if q == '.L' else -1; lat = V((0, m, 0)); P.gira('dedos' + q, (lat, g)); P.gira('falange' + q, (lat, g * .7 if fal is None else fal)); P.gira('pulgar' + q, (lat, pulgar))


def lamina_pose(perfil=False, p=None):
    """La postura de la lamina: piernas abiertas, pecho atras, cabeza a su izquierda y abrigo al viento."""
    P = Pose(HU); r, w = (S_(p), 1.0) if p is not None else (0.0, 0.0); P.mv['cadera'] = (.03, -.02, -.185 + .007 * r); P.gira('cadera', ('X', -3), ('Y', -5), ('Z', 10)); P.gira('torso', ('X', -4), ('Y', -5), ('Z', 5)); P.gira('pecho', ('X', -3 - 1.3 * r), ('Y', 3), ('Z', 6))
    cabeza_a(P, (60 if perfil else 35) + 2.5 * w * S_((p or 0) - .12), (0 if perfil else -4) - 1.6 * r, 0); P.gira('mandibula', ('X', -2.5 * w * (1 - C_((p or 0) * 2)) / 2)); P.gira('hombro.R', ('Y', 5)); P.gira('hombro.L', ('Y', -4))
    P.pierna('.R', (-.42, -.10, .125) if perfil else (-.50, -.19, .125), (-.52, -.85, 0), giro=-17); P.pierna('.L', (.42, .10, .125) if perfil else (.48, .08, .125), (.72, -.60, 0), giro=48)
    dz = V((0, 0, .010 * r)); fx = 7 * w * S_((p or 0) * 2 - .1); a = P.pos('brazo.R'); P.brazo('.R', a + V((-.255, -.235, -.275)) + dz, (.05, .52, -.85), dedos=(-.62, -.16, .77), dorso=(-.42, -.78, -.46)); cierra(P, '.R', -6 + fx, 4, 8 + fx)
    a = P.pos('brazo.L'); P.brazo('.L', a + V((.365, -.17, -.300)) + dz, (.10, .45, -.88), dedos=(.95, -.12, .28), dorso=(.14, .64, -.75)); cierra(P, '.L', 6 + fx, 6, 26 + fx)
    for c, l in VIENTO.items():      # el viento: una onda que baja por la tela
        k = (1.0 if c in (2, 3, 4, 5) else .55) * w; P.hacia(['abrigo%d_%d' % (c, i) for i in (1, 2, 3)], [(x - .20 * o, y + .35 * o, z + o) for i, (x, y, z) in enumerate(l) for o in ((.012, .034, .062)[i] * k * S_((p or 0) * 3 - .13 * c - .17 * i),)], mundo=True)
    P.gira('cadena1', ('X', 3 + 1.5 * w * S_((p or 0) * 2)), ('Y', 17 + 2 * w * S_((p or 0) * 3))); return P


P.clip('pose', lambda p: lamina_pose(p=p), 3.6, 18)

# ================================================= caminar y correr
PIE = dict(tal=.098, bola=.112, pun=.235, alto=.125, yaw=14)
TELA = [dict(h=['abrigo%d_%d' % (c, i) for i in (1, 2, 3)], k=(46, 26, 15), c=(3.2, 2.6, 2.2), g=.55, aire=(1.6, 2.2, 2.8), r=.030) for c in AC] + [dict(h=['cadena1', 'cadena2'], k=(130, 90), c=(9, 8), g=1, aire=.15, r=.012)]
CHOQUES = [(h + q, HU[h + q][0], HU[h + q][1], a, b) for q in ('.L', '.R') for h, a, b in (('muslo', .125, .118), ('pierna', .118, .105))] + [('cadera', (-.08, .005, 1.10), (.08, .005, 1.10), .150, .150), ('pecho', (0, -.02, 1.36), (0, -.02, 1.56), .185, .205)]
VECINAS = [(i, i + 1) for i in range(8) if (i, i + 1) not in ((1, 2), (6, 7))]


def manos(P, p, g=14):
    for q, f in (('.L', p - .5), ('.R', p)): cierra(P, q, g + 5 * C_(f - .12), 10, g + 6 + 6 * C_(f - .16))


def camina(P, p): P.gira('mandibula', ('X', -11 + 1.5 * C_(2 * p - .1))); manos(P, p)
def corre(P, p): P.gira('mandibula', ('X', -5 + 2 * C_(2 * p - .1))); manos(P, p, 22)


paso = Andar(HU, PIE, extra=camina, zancada=1.40, dur=1.10, ancho=.105, fuera=11, sube=.019, lado=.036, giro=7, cae=4.5, inclina=2, pecho=9, pecho_cae=3.4, hombro=4, abre=22, brazo=0, amp=22, codo=(24, 18), sale=30, palma=26, cabeza=3); print('camina:', paso.informe())
trote = Andar(HU, PIE, CORRE, extra=corre, zancada=2.75, dur=.52, ancho=.085, inclina=16, abre=22, sale=16); print('corre: ', trote.informe())
anda = vuela(HU, paso, paso.e['dur'], TELA, vel=paso.vel, choques=CHOQUES, pares=VECINAS); corr = vuela(HU, trote, trote.e['dur'], TELA, vel=trote.vel * .8, choques=CHOQUES, pares=VECINAS, vueltas=8); print('cierre de los ciclos', round(anda.error, 4), round(corr.error, 4))
P.pie = {**PIE, 'apoyo': {'caminar': paso.e['apoyo'], 'correr': trote.e['apoyo']}}
P.clip('caminar', anda, paso.e['dur'], 20, vel=round(paso.vel, 3)); P.clip('correr', corr, trote.e['dur'], 16, vel=round(trote.vel, 3))

# ================================================= reposo: respira, cambia el peso de pierna y mira
CALMA = {'cad': (0, .01, -.045), 'cadR': (0, 0, 5), 'torR': (-2, 0, 1), 'pecR': (-1, 0, 2), 'cab': (1, 3, 0), 'p.L': (.215, -.03, .125, 6), 'p.R': (-.215, .05, .125, -12), 'k.L': (.40, -.9, 0), 'k.R': (-.48, -.85, 0),
         'm.L': (.205, -.115, -.445), 'm.R': (-.205, -.115, -.445), 'c.L': (.55, .75, -.2), 'c.R': (-.55, .75, -.2), 'd.L': (.06, -.38, -.92), 'd.R': (-.06, -.38, -.92), 'o.L': (.93, -.25, .16), 'o.R': (-.93, -.25, .16), 'f.L': (4, 8, 6), 'f.R': (4, 8, 6), 'mas': {'mandibula': (-10, 0, 0)}}


def reposo(p):
    r, l, w = S_(2 * p), S_(2 * p - .10), S_(p); e = dict(CALMA)
    e.update({'cad': (.024 * w, .01, -.047 + .005 * r - .004 * C_(2 * p)), 'cadR': (0, -1.8 * w, 5 + 1.5 * w), 'torR': (-2 - .7 * r, 1.4 * w, 1 - w), 'pecR': (-1 - 1.5 * l, .9 * w, 2 - 1.5 * w), 'cab': (1 + 7 * S_(p - .16), 3 + 1.3 * S_(2 * p - .16), -1.2 * w),
              'h.L': (0, -1.4 * l, 0), 'h.R': (0, 1.4 * l, 0), 'm.L': (.205, -.115 + .008 * w, -.445 + .007 * l), 'm.R': (-.205, -.115 - .008 * w, -.445 + .007 * l), 'f.L': (4 + 5 * S_(p * 2 - .2), 8, 6 + 6 * S_(p * 2 - .25)), 'f.R': (4 + 5 * S_(p * 2 + .15), 8, 6 + 6 * S_(p * 2 + .1)), 'mas': {'mandibula': (-10 + 1.6 * l, 0, 0)}})
    return arma(HU, e, lambda P, q, *f: cierra(P, q, *f))


calma = vuela(HU, reposo, 5.0, TELA, choques=CHOQUES, pares=VECINAS, vueltas=2, rafaga=.35); print('cierre del reposo', round(calma.error, 4)); P.clip('reposo', calma, 5.0, 24)

# ================================================= golpe: carga el brazo, zarpazo y vuelve
r = CALMA; A = {**r, 'cad': (-.03, .05, -.105), 'cadR': (-2, 0, -20), 'torR': (-4, 0, -12), 'pecR': (-5, -5, -20), 'cab': (-6, 2, 0), 'mas': {'mandibula': (-4, 0, 0)}, 'h.R': (0, 16, 0), 'p.L': (.19, -.17, .125, -8), 'p.R': (-.24, .17, .125, -24),
     'm.R': (-.265, .12, .245), 'c.R': (-.70, .45, .15), 'd.R': (-.10, .30, .95), 'o.R': (.10, .92, -.30), 'f.R': (-14, -8, -10), 'm.L': (.06, -.40, -.17), 'c.L': (.75, .10, -.65), 'd.L': (-.30, -.80, .50), 'o.L': (.72, -.50, .30), 'f.L': (10, 6, 20)}
B = {**r, 'cad': (.04, -.10, -.125), 'cadR': (4, 0, 16), 'torR': (6, 0, 13), 'pecR': (9, 6, 24), 'cab': (8, 4, 0), 'mas': {'mandibula': (6, 0, 0)}, 'h.R': (0, -6, 12), 'p.L': (.19, -.21, .125, -4), 'p.R': (-.24, .17, .152, -16, 14, 14),
     'm.R': (.16, -.50, -.13), 'c.R': (-.85, -.05, -.45), 'd.R': (.52, -.80, -.30), 'o.R': (-.62, -.18, .76), 'f.R': (-4, -4, 4), 'm.L': (.30, .10, -.36), 'c.L': (.45, .85, -.1), 'd.L': (.35, -.45, -.80), 'o.L': (.88, .10, .40), 'f.L': (14, 8, 18)}
F = {**B, 'cad': (.05, -.11, -.135), 'cadR': (4, 0, 22), 'torR': (7, 0, 17), 'pecR': (10, 8, 30), 'cab': (10, 5, 0), 'mas': {'mandibula': (-2, 0, 0)}, 'h.R': (0, -8, 14), 'p.R': (-.24, .165, .172, -12, 24, 24),
     'm.R': (.30, -.36, -.34), 'c.R': (-.80, -.35, -.20), 'd.R': (.80, -.35, -.50), 'o.R': (-.45, -.60, .60), 'f.R': (16, 10, 24), 'm.L': (.31, .14, -.34)}
zarpa = guion([(0, r, ''), (.27, A, 'suave'), (.40, B, 'golpe'), (.50, F, 'frena'), (.58, F, 'igual'), (1.0, r, 'suave')])
P.clip('golpe', vuela(HU, lambda p: arma(HU, zarpa(p), lambda P, q, *f: cierra(P, q, *f)), 1.0, TELA, bucle=False, choques=CHOQUES, pares=VECINAS), 1.0, 24, bucle=False)
