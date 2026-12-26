# El cuerpo base de todos: un maniqui liso y sin rasgos, armado sobre el esqueleto de cada quien con las mismas proporciones.
# Va debajo de la ropa, partido en trozos: torso, cintura, cadera y, por lado, brazo, antebrazo, muslo, pierna, tobillo y pie. El juego ensena solo los que la ropa puesta no tapa.
# La cintura va aparte porque un pantalon tapa la cadera y casi nunca llega tan arriba: sin ella quedaria un hueco entre el pantalon y el torso.
# Sus medidas salen del esqueleto y de dos cosas que ya trae cada modelo: la muneca de su mano y su cuello. Lo demas lo dice lore/ropa.json:
#   «cabe»: piezas ajustadas dentro de las que tiene que quedar el trozo que llevan debajo. Mejor que no haga falta: una prenda que tapa un trozo entero no la necesita.
#   «color»: trozos que no son del color de su piel (un brazo de metal).
#   «sin»: trozos que no lleva, porque ahi su cuerpo ya es otra cosa (un antebrazo de metal).
#   Si una mano es parte de una prenda (un guante), el maniqui lleva debajo su propia mano, del color de la piel: «mano_izq» y «mano_der».
# Dos cosas se le parecen y no salen de aqui, sino de la receta de cada quien:
#   «maniqui_coronilla»: el pelo que alguien guarda bajo su capucha. Solo se ve si nada le tapa toda la cabeza (una prenda lo dice con «tapa»: coronilla).
#   La «piel» de una prenda en lore/ropa.json: lo que su dueno ensena con ella y no es tela (las piernas bajo una falda). Va en lugar de esos trozos mientras la lleve, y a otro no le pasa.
import json, os, unicodedata
from malla import *

LADOS = ((1, '.L', '_izq'), (-1, '.R', '_der'))
TROZOS = ('torso', 'cintura', 'cadera') + tuple(t + s for t in ('brazo', 'antebrazo', 'mano', 'muslo', 'pierna', 'tobillo', 'pie') for s in ('_izq', '_der'))
ROPA = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))), 'lore', 'ropa.json')


def apodo(s): return '-'.join(''.join(c for c in unicodedata.normalize('NFD', s) if unicodedata.category(c) != 'Mn').lower().split())      # el mismo de a_glb.mjs


def trozos(l):
    """«brazo» son los dos brazos; «brazo_izq», solo ese."""
    return {t for x in l for t in TROZOS if t == x or t in (x + '_izq', x + '_der')}


def vestuario(titulo):
    """Lo que lore/ropa.json dice de alguien: (piezas ajustadas sobre cada trozo, color de cada trozo, piezas que son de alguna prenda)."""
    try: d = json.load(open(ROPA, encoding='utf-8')).get('personajes', {}).get(apodo(titulo), {})
    except FileNotFoundError: d = {}
    r = {}
    for pieza, l in d.get('cabe', {}).items():
        for t in trozos(l): r.setdefault(t, set()).add(pieza)
    return r, {t: c for k, c in d.get('color', {}).items() for t in trozos([k])}, {z.split(':')[0] for p in d.get('prendas', []) for z in p.get('piezas', [])}, trozos(d.get('sin', []))


def _corte(M, piezas, c, eje, u, v, cerca=.014):
    """Medio ancho, hacia u y hacia v, de lo que esas piezas tienen junto al plano que pasa por c y mira hacia eje."""
    c, eje, u, v = V(c), V(eje).normalized(), V(u).normalized(), V(v).normalized(); usa = {i for q, (n, _) in zip(M.f, M.fp) if n in piezas for i in q}; a, b = [], []
    for i in usa:
        d = V(M.v[i]) - c
        if abs(d.dot(eje)) < cerca: a.append(abs(d.dot(u))); b.append(abs(d.dot(v)))
    return (float(np.percentile(a, 92)), float(np.percentile(b, 92))) if len(a) >= 4 else None


def _perfil(M, piezas, pone, caja=.012):
    """Lo que miden esas piezas a lo largo de un eje. pone(punto) da (avance, a lo ancho, a lo hondo) o None. Devuelve f(avance) -> (medio ancho, medio fondo), o None donde no llegan."""
    usa = {i for q, (n, _) in zip(M.f, M.fp) if n in piezas for i in q}; C = {}
    for i in usa:
        r = pone(V(M.v[i]))
        if r: a = C.setdefault(round(r[0] / caja), [0, 0]); a[0] = max(a[0], abs(r[1])); a[1] = max(a[1], abs(r[2]))
    T = sorted((k * caja, a, b) for k, (a, b) in C.items())

    def f(t):
        if not T or t < T[0][0] - caja or t > T[-1][0] + caja: return None
        if len(T) == 1: return T[0][1:]
        i = max(0, min(len(T) - 2, int(np.searchsorted([x[0] for x in T], t, 'right')) - 1)); u = min(1, max(0, (t - T[i][0]) / (T[i + 1][0] - T[i][0]))); return T[i][1] + (T[i + 1][1] - T[i][1]) * u, T[i][2] + (T[i + 1][2] - T[i][2]) * u
    return f


def maniqui(P, color=None):
    M, H = P.M, P.HU; ya, tonos, de_prenda, sin = vestuario(P.titulo); pos = lambda b: V(H[b][0]); fin = lambda b: V(H[b][1]); DENTRO, HOLGURA = .88, .009      # la holgura deja sitio a su linea de tinta
    if color is None: de_mano = [m for m, (n, _) in zip(M.mat, M.fp) if n == 'mano_izq' and m]; color = 'piel' if 'piel' in P.col else max(set(de_mano), key=de_mano.count)      # el cuerpo es del color de su piel
    for c in {color, *tonos.values()}: assert c in P.col, 'el maniqui necesita el color «%s»' % c
    antes = (M.pieza, M.liso, M.linea); M.liso = True; M.linea = .8; hechas = set()

    def son(f0, nombre):
        """Las caras hechas desde f0 son de ese trozo. nombre: uno, o funcion del numero de cara."""
        for k in range(f0, len(M.f)): t = nombre(k - f0) if callable(nombre) else nombre; M.fp[k] = ('maniqui_' + t, True); M.mat[k] = tonos.get(t, color); hechas.add('maniqui_' + t)

    def dentro(trozo, pone):
        """Encoge un anillo (avance, ancho, fondo) para que quepa dentro de la piel propia que va encima de ese trozo."""
        f = _perfil(M, ya[trozo], pone) if trozo in ya else None
        return lambda t, a, b: (lambda m: (min(a, max(m[0] * .5, min(m[0] * DENTRO, m[0] - HOLGURA))), min(b, max(m[1] * .5, min(m[1] * DENTRO, m[1] - HOLGURA)))) if m else (a, b))(f(t) if f else None)

    # ---- medidas
    zc = sum(pos('muslo' + q).z for _, q, _ in LADOS) / 2; zw, zp, zn = pos('torso').z, pos('pecho').z, pos('cuello').z; hx = abs(pos('muslo.L').x); sx = abs(pos('brazo.L').x); zs = pos('brazo.L').z; yc = pos('cadera').y; yp = pos('pecho').y
    BR = {}
    for l, q, s in LADOS:
        S, E, W = pos('brazo' + q), pos('antebrazo' + q), pos('mano' + q); d = (W - S).normalized(); fr = V((0, -1, 0)); fr = (fr - d * fr.dot(d)).normalized(); la = d.cross(fr).normalized()
        m = _corte(M, {'mano' + s}, W, d, la, fr) or ((W - E).length * .085, (W - E).length * .105); BR[q] = dict(S=S, E=E, W=W, d=d, fr=fr, la=la, ra=m[0], rb=m[1])
    rw = float(np.mean([math.sqrt(b['ra'] * b['rb']) for b in BR.values()])); TBm = float(np.mean([(b['E'] - b['S']).length for b in BR.values()])); r0 = min(max(rw * 2.0, TBm * .14), TBm * .19)      # el hombro, segun la muneca y el largo del brazo
    nk = _corte(M, {'cuello'}, (0, pos('cuello').y, zn + .030), (0, 0, 1), (1, 0, 0), (0, 1, 0), .022); rn = (nk[0] + nk[1]) / 2 if nk else sx * .27
    PI = {}
    for l, q, s in LADOS:
        C, K, A = pos('muslo' + q), pos('pierna' + q), pos('pie' + q); B, T = pos('puntera' + q), fin('puntera' + q); L = (K - C).length; fd = V((T.x - A.x, T.y - A.y, 0)).normalized()
        PI[q] = dict(C=C, K=K, A=A, L=L, fd=fd, la=V((fd.y, -fd.x, 0)), bola=(B - A).dot(fd), pun=(T - A).dot(fd), alto=min(A.z * .78, (T - A).dot(fd) * .50))
    rt = min(float(np.mean([p['L'] for p in PI.values()])) * .18, hx * .97); suyas = set().union(*(ya.get('muslo' + s, set()) for _, _, s in LADOS))
    if suyas:      # quien ya tiene sus piernas a la vista: la cadera y el muslo se hacen a su medida
        usa = {i for c, (n, _) in zip(M.f, M.fp) if n in suyas for i in c}; xs = [M.v[i][0] for i in usa if M.v[i][0] > 0 and abs(M.v[i][2] - (zc - .06)) < .03]
        if len(xs) >= 4: rt = min(max((max(xs) - min(xs)) / 2, rt * .7), rt * 1.6)
    hip = hx + rt * 1.04; dh = max(hip * .60, rt * 1.10); cx = max(sx - r0 * .55, hip * .72); cin = min(hip, cx) * .90

    # ---- tronco: de la ingle al nacimiento del cuello, cerrado arriba
    zt = max(zn + .012, zs + r0 * .75 + .020); NT = 16
    FIL = [(zc - rt * .45, hip * .985, dh, yc), (zc + rt * .15, hip, dh, yc), (zc + (zw - zc) * .55, (hip + cin) / 2, (dh + cin * .64) / 2, yc), (zw, cin, cin * .64, yc),
           (zp, cx * .97, cx * .64, yp), (zs - r0 * 1.2, cx, cx * .62, yp), (zs + r0 * .15, max(sx - r0 * .10, cx), cx * .50, yp), (zs + r0 * .75, max(sx * .62, rn * 1.5), max(cx * .40, rn * 1.3), yp), (zt, rn * 1.30, rn * 1.25, pos('cuello').y)]
    assert all(a[0] < b[0] for a, b in zip(FIL, FIL[1:])), 'el tronco del maniqui no sale ordenado: %s' % [round(f[0], 3) for f in FIL]
    cabe = {t: dentro(t, lambda p: (p.z, p.x, p.y - yp)) for t in ('cadera', 'cintura', 'torso')}; FIL = [(z, *cabe['cadera' if i < 2 else 'cintura' if i < 4 else 'torso'](z, rx, ry), y) for i, (z, rx, ry, y) in enumerate(FIL)]

    def w_tronco(p, i=0, j=0): z = p[2]; a = float(suave(zw - .030, zw + .040, z)); b = float(suave(zp - .050, zp + .030, z)); c = float(suave(zn - .005, zn + .030, z)) * .4; return mez(('cadera', 1 - a), ('torso', a * (1 - b)), ('pecho', a * b * (1 - c)), ('cuello', a * b * c))
    f0 = len(M.f); tr = M.tubo([[V((*(lambda e: (e[0], e[1] + y))(se(TAU * j / NT, rx, ry, 2.3)), z)) for j in range(NT)] for z, rx, ry, y in FIL], w_tronco, color, tapa0=False); son(f0, lambda k: 'cadera' if k < 2 * NT else 'cintura' if k < 3 * NT else 'torso')
    # faldones: la cintura y el torso siguen hacia abajo por dentro del trozo que tienen debajo, cada vez mas estrechos. Asi el borde de un pantalon o de una falda que no llegue justo a su altura no deja ver un hueco.
    M.linea = 0
    for fila, t in ((2, 'cintura'), (3, 'torso')):
        z, rx, ry, y = FIL[fila]; f0 = len(M.f); M.tubo([[V((*(lambda e: (e[0], e[1] + y))(se(TAU * j / NT, rx * k, ry * k, 2.3)), zz)) for j in range(NT)] for zz, k in ((FIL[fila - 1][0], .75), (z, 1))], w_tronco, color, tapa0=False, tapa1=False); son(f0, t)
    M.linea = .8

    # ---- brazos: del hombro a la muneca, donde entra la mano
    for l, q, s in LADOS:
        b = BR[q]; S, E, W, la, fr = b['S'], b['E'], b['W'], b['la'], b['fr']; TB, TA = (E - S).length, (W - E).length; en = lambda t, S=S, E=E, W=W, TB=TB, TA=TA: S + (E - S) * (t / TB) if t <= TB else E + (W - E) * ((t - TB) / TA); ma, mb = b['ra'] + .0018, b['rb'] + .0018
        AN = [(-r0 * .90, r0 * .45, r0 * .45), (-r0 * .45, r0 * .86, r0 * .86), (0, r0, r0), (TB * .30, r0 * .93, r0 * .93), (TB * .62, r0 * .82, r0 * .82), (TB * .88, r0 * .74, r0 * .74), (TB, r0 * .72, r0 * .72),
              (TB + TA * .18, r0 * .76, r0 * .78), (TB + TA * .50, (r0 * .66 + ma) / 2, (r0 * .66 + mb) / 2), (TB + TA * .82, ma * 1.06, mb * 1.06), (TB + TA, ma, mb), (TB + TA + .012, ma, mb)]
        pone = lambda p, l=l, S=S, E=E, W=W, la=la, fr=fr, TB=TB, TA=TA, en=en: (lambda t: (t, (p - en(t)).dot(la), (p - en(t)).dot(fr)))((p - S).dot((E - S) / TB) if (p - E).dot(W - E) < 0 else TB + (p - E).dot((W - E) / TA)) if p.x * l > 0 else None
        cabe = {t: dentro(t + s, pone) for t in ('brazo', 'antebrazo')}; AN = [(t, *cabe['brazo' if i < 6 else 'antebrazo'](t, ra, rb)) for i, (t, ra, rb) in enumerate(AN)]

        def w(p, i=0, j=0, q=q, TB=TB, TA=TA, AN=AN): t = AN[i][0]; a = float(suave(-.045, .035, t)); u = float(suave(TB - .030, TB + .030, t)); c = float(suave(TB + TA - .012, TB + TA + .010, t)); return mez(('hombro' + q, 1 - a), ('brazo' + q, a * (1 - u)), ('antebrazo' + q, a * u * (1 - c)), ('mano' + q, a * u * c))
        f0 = len(M.f); M.tubo([[en(t) + la * (ra * math.cos(TAU * j / 8)) + fr * (rb * math.sin(TAU * j / 8)) for j in range(8)] for t, ra, rb in AN], w, color, tapa1=False); son(f0, lambda k, s=s: 'antebrazo' + s if 6 * 8 <= k < 11 * 8 else 'brazo' + s)

    # ---- piernas: salen de la cadera en una sola piel, sin costura, y bajan hasta meterse en el pie
    zent = zc - rt * .95; ENT = [V((0, yc - dh * .58, zent + rt * .22)), V((0, yc, zent)), V((0, yc + dh * .58, zent + rt * .24))]; ie = [M.vert(p, mez(('cadera', .7), ('muslo.L', .15), ('muslo.R', .15))) for p in ENT]
    AP = [-38, -10, 16, 44, 80, 114, 143, 170, 204, 240, 270, 300]      # grados alrededor de la pierna: 0 al frente, 90 hacia fuera
    for l, q, s in LADOS:
        p = PI[q]; C, K, A = p['C'], p['K'], p['A']; eje = lambda z, C=C, K=K, A=A: C.lerp(K, (C.z - z) / (C.z - K.z)) if z > K.z else K.lerp(A, (K.z - z) / (K.z - A.z))
        AN = [(zent - rt * .12, 1), (C.lerp(K, .30).z, .95), (C.lerp(K, .52).z, .86), (C.lerp(K, .75).z, .75), (C.lerp(K, .92).z, .68), (K.z, .66), (K.lerp(A, .16).z, .69), (K.lerp(A, .36).z, .66), (K.lerp(A, .60).z, .54), (K.lerp(A, .85).z, .46), (A.z, .44), (p['alto'] * .55, .42)]
        pone = lambda pt, l=l, eje=eje, C=C, A=A: (pt.z, pt.x - eje(pt.z).x, pt.y - eje(pt.z).y) if pt.x * l > 0 and A.z * .3 < pt.z < C.z + .08 else None
        cabe = {t: dentro(t + s, pone) for t in ('muslo', 'pierna')}; AN = [(z, *cabe['muslo' if i < 5 else 'pierna'](z, rt * f, rt * f * 1.06)) for i, (z, f) in enumerate(AN)]

        def w(pt, q=q, C=C, K=K, A=A): z = pt[2]; m = float(suave(C.z + .030, C.z - .060, z)); k = float(suave(K.z + .042, K.z - .042, z)); f = float(suave(A.z + .035, A.z - .015, z)); return mez(('cadera', 1 - m), ('muslo' + q, m * (1 - k)), ('pierna' + q, m * k * (1 - f)), ('pie' + q, m * k * f))
        G = [[V((l * (abs(c.x) + (rx if math.sin(rad(a)) > 0 else min(rx, abs(c.x) - .006)) * math.sin(rad(a))), c.y - ry * math.cos(rad(a)), z)) for a in AP] for z, rx, ry in AN for c in (eje(z),)]
        ix = [[tr[0][(j if l > 0 else -j) % NT] for j in range(9)] + ie[::-1]] + [[M.vert(pt, w(pt)) for pt in r] for r in G]; G = [[V(M.v[i]) for i in ix[0]]] + G; f0 = len(M.f)
        for i in range(len(G) - 1):
            e = V((l * hx * .9, yc, 0)) if i == 0 else eje(AN[i - 1][0])
            for j in range(12): k = (j + 1) % 12; c = (G[i][j] + G[i][k] + G[i + 1][k] + G[i + 1][j]) / 4; M.cara([ix[i][j], ix[i][k], ix[i + 1][k], ix[i + 1][j]], color, V((c.x - e.x, c.y - e.y, 0)))
        son(f0, lambda k, s=s: 'cadera' if k < 12 else 'muslo' + s if k < 6 * 12 else 'pierna' + s if k < 10 * 12 else 'tobillo' + s)      # el tobillo va aparte: una bota lo tapa y un zapato bajo no

    # ---- pies: lisos, sin dedos, apoyados en el suelo
    for l, q, s in LADOS:
        p = PI[q]; A, fd, la, pun, h0 = p['A'], p['fd'], p['la'], p['pun'], p['alto']; O = V((A.x, A.y, 0)); an_ = pun * .27; tal = pun * .30
        FI = [(-tal, .40, .55), (-tal * .6, .72, .92), (0, .80, 1), (pun * .25, .92, .80), (pun * .50, 1, .56), (pun * .75, .92, .40), (pun * .93, .60, .26)]
        corte = lambda w_, h: [(-w_ * .86, .003), (-w_, h * .38), (-w_ * .72, h * .84), (-w_ * .28, h), (w_ * .28, h), (w_ * .72, h * .84), (w_, h * .38), (w_ * .86, .003)]

        def w(pt, i=0, j=0, q=q, A=A, O=O, fd=fd, bola=p['bola']): k = float(suave(A.z * .85, A.z * 1.4, pt[2])); t = float(suave(bola - .028, bola + .024, (V(pt) - O).dot(fd))); return mez(('pie' + q, (1 - k) * (1 - t)), ('puntera' + q, (1 - k) * t), ('pierna' + q, k))
        f0 = len(M.f); M.tubo([[O + fd * f + la * x + V((0, 0, z)) for x, z in corte(an_ * a, h0 * b)] for f, a, b in FI], w, color); son(f0, 'pie' + s)

    # ---- manos: quien lleva guantes tiene debajo su mano, igual pero del color de la piel
    for _, _, s in LADOS:
        if 'mano' + s not in de_prenda: continue
        for k in [k for k, (n, _) in enumerate(M.fp) if n == 'mano' + s]: M.f.append(M.f[k]); M.mat.append(M.mat[k] and tonos.get('mano' + s, color)); M.uv.append(M.uv[k]); M.fp.append(('maniqui_mano' + s, M.fp[k][1])); hechas.add('maniqui_mano' + s)
        for grupo in (P.suaves, P.limpias):
            if 'mano' + s in grupo: grupo.add('maniqui_mano' + s)

    for k in [k for k, (n, _) in enumerate(M.fp) if n[:8] == 'maniqui_' and n[8:] in sin][::-1]: del M.f[k], M.mat[k], M.uv[k], M.fp[k]
    hechas -= {'maniqui_' + t for t in sin}
    P.suaves |= {h for h in hechas if 'mano' not in h}; M.pieza, M.liso, M.linea = antes
    print('MANIQUI %s: color %s, muneca %.1f cm, hombro %.1f cm, cuello %.1f cm, muslo %.1f cm, trozos %d%s' % (P.nombre, color, rw * 200, r0 * 200, rn * 200, rt * 200, len(hechas), ya and ' (cabe dentro de lo que lleva en: %s)' % ', '.join(sorted(ya)) or ''))
    return hechas
