# Partes que se repiten entre personajes: mechones, trenzas, monos, cintas, volantes y manos.
from malla import *

SEC5 = ((-1, 0), (-.42, .80), (.16, 1), (1, 0), (.1, -.45))      # perfil de un mechon: lomo descentrado, para que salgan facetas distintas
LENTE = ((-1, 0), (-.55, .62), (0, .86), (.55, .62), (1, 0), (0, -.40))      # mechon liso, sin lomo
SEC4 = ((-1, 0), (-.12, 1), (1, 0), (.05, -.45))
ESP5 = ((-1, 0), (-.16, 1), (.42, .80), (1, 0), (-.1, -.45))      # SEC5 en espejo, para el otro lado del cuerpo


def sale(f, p): return V(f(p)) if callable(f) else V(f)


def camino(ctrl, m, fuera):
    """Reparte una linea de control (x, y, z, ...medidas) en m+1 puntos y da en cada uno: punto, avance, lado y fuera."""
    C = np.array([tuple(c) for c in ctrl], float); fino = curva([c[:3] for c in C], max(40, 10 * len(C))); L = [0.0]
    for a, b in zip(fino, fino[1:]): L.append(L[-1] + (b - a).length)
    u = np.linspace(0, len(C) - 1, len(fino)); med = pchip([(i, *c[3:]) for i, c in enumerate(C)], u) if C.shape[1] > 3 else np.zeros((len(fino), 1)); out = []
    for k in range(m + 1):
        x = L[-1] * k / m; i = min(max(int(np.searchsorted(L, x, 'right')) - 1, 0), len(fino) - 2); f = min(1, (x - L[i]) / max(L[i + 1] - L[i], 1e-9)); p = fino[i].lerp(fino[i + 1], f)
        t = (fino[min(i + 3, len(fino) - 1)] - fino[max(i - 2, 0)]).normalized(); o = sale(fuera, p); o = (o - t * o.dot(t)).normalized(); out.append((p, t, t.cross(o), o, med[i] * (1 - f) + med[i + 1] * f))
    return out


def mecha(M, ctrl, fuera, peso, mat, m=5, sec=SEC5, tapa=False, reparto=1.0, uvf=None):
    """Mechon con lomo y punta. ctrl: (x, y, z, medio ancho, alto) desde la raiz; el ultimo es la punta. fuera: vector o funcion del punto.
    sec: perfil, o funcion de la fila que lo da. uvf(punto, avance de 0 a 1, columna): lugar en la imagen, si va pintado."""
    K = camino(ctrl, 60, fuera); fil = [K[round(60 * (i / m) ** reparto)] for i in range(m)]; se_ = sec if callable(sec) else (lambda i: sec); an = [[p + l * (a * w[0]) + o * (b * w[1]) for a, b in se_(i)] for i, (p, t, l, o, w) in enumerate(fil)]; mf = mat if callable(mat) else (lambda i, j: mat); N = len(se_(0))
    ix = M.tubo(an, peso, mf, tapa0=tapa, tapa1=False, uvf=(lambda p, i, j: uvf(p, i / m, j)) if uvf else None); fin = V(ctrl[-1][:3]); pu = M.vert(fin, peso(fin, m, 0)); c = sum((V(x) for x in an[-1]), V((0, 0, 0))) / N
    for j in range(N): k = (j + 1) % N; M.cara([ix[-1][j], ix[-1][k], pu], mf(m - 1, j), (an[-1][j] + an[-1][k]) / 2 - c, [uvf(an[-1][j], 1 - 1 / m, j), uvf(an[-1][k], 1 - 1 / m, j + 1), uvf(fin, 1, j + .5)] if uvf else None)
    return ix


def panel(M, izq, lomo, der, peso, mat, m=6, n=5, hondo=.007, uvf=None, tapa=False, base=None, aire=.004, uvl=None, dentro=False):
    """Mechon ancho y liso entre dos filos: izq y der (x, y, z), de la raiz a la punta, que es el ultimo punto de los dos; lomo: por donde pasa el centro. n: puntos a lo ancho. hondo: grosor.
    base(x, z): lo que sobresale la piel ahi; el mechon queda siempre aire metros por delante. uvf(punto): lugar en la imagen;
    uvl(avance, ancho), los dos de 0 a 1: lo mismo, con la pintura a lo largo del mechon. dentro: la cara de abajo lleva su propia pintura (ancho de 1 a 5/3)."""
    if uvl: q_ = lambda j: j / (n - 1) if j < n else ((4 if j == n else 5) / 3 if dentro else .5 if j == n else 0.0)
    A, B, C = (curva(l, m + 1) for l in (izq, lomo, der)); an = []
    for i in range(m):
        a, b, c = A[i], B[i], C[i]; k = b * 2 - (a + c) / 2; r = [a * (1 - u) ** 2 + k * (2 * u * (1 - u)) + c * u * u for u in np.linspace(0, 1, n)]
        if base:
            for p in r: p.y = min(p.y, -(base(p.x, p.z) + aire)) if base(p.x, p.z) > 0 else p.y
        o = b - (a + c) / 2; o = o.normalized() if o.length > 1e-5 else V((0, -1, 0)); an.append(r + [(r[0] + r[-1]) / 2 + (r[n // 2] - (r[0] + r[-1]) / 2) * .25 - o * hondo])
    ix = M.tubo(an, peso, mat, tapa0=tapa, tapa1=False, uvf=(lambda p, i, j: uvl(i / m, q_(j))) if uvl else (lambda p, i, j: uvf(p)) if uvf else None); fin = A[-1].copy(); fin.y = min(fin.y, -(base(fin.x, fin.z) + aire)) if base and base(fin.x, fin.z) > 0 else fin.y; pu = M.vert(fin, peso(fin, m, 0)); c = sum(an[-1], V((0, 0, 0))) / (n + 1); no = [(an[-1][(j + 1) % (n + 1)] - an[-1][j]).cross(fin - an[-1][j]) for j in range(n + 1)]; se_ = 1 if sum(x.dot((an[-1][j] + an[-1][(j + 1) % (n + 1)]) / 2 - c) for j, x in enumerate(no)) > 0 else -1      # la punta entera mira al mismo lado, aunque el ultimo anillo se haya apoyado en la piel
    for j in range(n + 1): k = (j + 1) % (n + 1); M.cara([ix[-1][j], ix[-1][k], pu], mat, no[j] * se_, [uvl(1 - 1 / m, q_(j)), uvl(1 - 1 / m, q_(j + 1)), uvl(1, q_(n) if dentro and j >= n - 1 else .5)] if uvl else [uvf(an[-1][j]), uvf(an[-1][k]), uvf(fin)] if uvf else None)
    return ix


def lomos(g, mueve=.30, sube=.22):
    """Perfil de mechon cuyo lomo zigzaguea de una fila a otra: da facetas en rombo. g: generador de azar."""
    k = 1 if g.random() < .5 else -1; q = [(k * (-1) ** i * mueve * g.uniform(.5, 1), g.uniform(1 - sube, 1 + sube), g.uniform(.66, 1.0)) for i in range(12)]
    return lambda i: ((-1, 0), (-.38 + q[i][0], .90 * q[i][1]), (.34 + q[i][0], q[i][2]), (1, 0), (0, -.45))


def hoja(M, a, b, fuera, w, h, peso, mat, medio=.45):
    """Lobulo de trenza: una hoja de seis puntos con lomo."""
    a, b = V(a), V(b); t = (b - a).normalized(); o = sale(fuera, (a + b) / 2); o = (o - t * o.dot(t)).normalized(); l = t.cross(o); c = a.lerp(b, medio); P = [c - l * w, c + o * h, c + l * w, c - o * (h * .5)]; ix = [M.vert(p, peso(p, 0, 0)) for p in [a, *P, b]]; m = mat if callable(mat) else (lambda i, j: mat)
    for j in range(4):
        k = (j + 1) % 4; n = (P[j] + P[k]) / 2 - c; M.cara([ix[0], ix[1 + j], ix[1 + k]], m(0, j), n - t * .3 * w); M.cara([ix[1 + j], ix[1 + k], ix[5]], m(1, j), n + t * .3 * w)


def trenza(M, ctrl, n, fuera, peso, mat, monta=1.75):
    """Trenza de n niveles a lo largo de ctrl (x, y, z, medio ancho, grueso)."""
    K = camino(ctrl, 4 * n, fuera); paso = sum((K[i + 1][0] - K[i][0]).length for i in range(4 * n)) / n
    for k in range(2 * n):
        p, t, l, o, (w, h) = K[min(2 * k + 1, 4 * n)]; s = 1 if k % 2 else -1; hoja(M, p + l * (s * w * .72) - t * (paso * monta * .50) + o * h * .10, p - l * (s * w * .42) + t * (paso * monta * .46) - o * h * .15, o + l * (s * .25), w * .62, h, lambda q, i, j: peso(q, i, j), mat)
    return K


def mono(M, c, ex, ey, ez, a, h, g, peso, mat, dentro=None, seg=6, nudo=(.16, .30, .42), sube=.18, atras=.0, cintura=.34):
    """Mono de dos lazos. a: medio ancho; h: medio alto; g: medio grueso; ex a su izquierda, ey arriba, ez hacia fuera. nudo: medidas respecto de a, h y g. dentro: color del hueco de abajo."""
    c, ex, ey, ez = V(c), V(ex).normalized(), V(ey).normalized(), V(ez).normalized(); P = lambda x, y, z: c + ex * x + ey * y + ez * z; PER = {6: ((-.62, .62), (.10, 1.0), (.95, .38), (1.0, -.45), (.05, -.80), (-1.0, -.35)), 4: ((-1, .1), (0, 1), (1, .1), (0, -.9))}[seg]
    for s in (1, -1):
        an = []
        for x, hh, gg, y in ((.10, cintura, .55, 0), (.42, .70, .95, .30), (.80, 1.0, 1.0, .85), (1.0, .88, .42, 1.0)): an.append([P(s * a * x, h * (hh * v + sube * y), g * gg * w - atras * x * a) for v, w in PER])
        M.tubo(an, peso, lambda i, j: dentro if dentro and j == seg - 1 and i in (0, 1, 2) else mat, tapa0=False)
    n = nudo; M.tubo([[P(a * n[0] * x * k, h * n[1] * y, g * z) for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for z, k in ((-n[2], 1), (n[2] + .55, 1.0), (n[2] + .85, .72))], peso, mat, tapa0=False)


def cinta(M, ctrl, fuera, grosor, peso, mat, m=3, muesca=.0, sec3=None):
    """Tira de tela con grosor; ctrl: (x, y, z, medio ancho). muesca: corte en V de la punta."""
    K = camino(ctrl, m, fuera); an = []
    for i, (p, t, l, o, w) in enumerate(K):
        q = p - t * (muesca if i == m else 0); w = w[0]; b = grosor * (.6 if i < m else .2); an.append([p - l * w, q + o * b, p + l * w, p + l * w - o * grosor, q - o * (grosor + b * .2), p - l * w - o * grosor])
    return M.tubo(an, peso, mat, tapa0=False)


def correa(M, pts, fuera, w, h, peso, mat, cierra=False, uvf=None, hondo=.6):
    """Correa o cinturon: tira plana por fuera, de seccion triangular (3 puntos por paso). pts: por donde va; fuera: hacia donde mira en cada punto (vector, lista o funcion);
    w: medio ancho y h: lo que sobresale (numero o uno por punto). cierra: da la vuelta entera. uvf(paso, borde 0 o 1): lugar en la imagen de la cara de fuera, si va pintada."""
    P = [V(p) for p in pts]; n = len(P); O = [V(fuera[i]) if isinstance(fuera, list) else sale(fuera, p) for i, p in enumerate(P)]; en = lambda v, i: v[i] if isinstance(v, (list, tuple)) else v; an = []
    for i, p in enumerate(P):
        a = P[i - 1] if i or cierra else p; b = P[(i + 1) % n] if i < n - 1 or cierra else p; t = (b - a).normalized(); o = (O[i] - t * O[i].dot(t)).normalized(); l = t.cross(o); an.append([p - l * en(w, i) + o * en(h, i), p + l * en(w, i) + o * en(h, i), p - o * (en(h, i) * hondo)])
    ix = [[M.vert(p, peso(p, i, k)) for k, p in enumerate(r)] for i, r in enumerate(an)]; mf = mat if callable(mat) else (lambda i, k: mat); c = [sum(r, V((0, 0, 0))) / 3 for r in an]
    for i in range(n if cierra else n - 1):
        a = (i + 1) % n
        for k in range(3): b = (k + 1) % 3; m = (an[i][k] + an[i][b] + an[a][k] + an[a][b]) / 4; M.cara([ix[i][k], ix[i][b], ix[a][b], ix[a][k]], mf(i, k), m - (c[i] + c[a]) / 2, [uvf(i, 0), uvf(i, 1), uvf(i + 1, 1), uvf(i + 1, 0)] if uvf and k == 0 else None)
    if not cierra:
        for i, o in ((0, 1), (n - 1, n - 2)): M.cara(ix[i], mf(min(i, n - 2), 1), P[i] - P[o])
    return ix


def tachuela(M, c, ex, ey, ez, r, peso, mat, n=6, alto=.003, pico=1.0, giro=0.0, fondo=False):
    """Boton, remache o cuenta de n lados: un aro y su punta (n + 1 puntos). alto: lo que sobresale hacia ez; pico: cuanto se alarga hacia abajo (-ey)."""
    c, ex, ey, ez = V(c), V(ex).normalized(), V(ey).normalized(), V(ez).normalized(); L = [c + ex * (r * math.sin(a)) + ey * (r * math.cos(a) * (pico if math.cos(a) < 0 else 1)) for a in (TAU * (j + giro) / n for j in range(n))]; ix = [M.vert(p, peso(p, 0, j)) for j, p in enumerate(L)]; m = M.vert(c + ez * alto, peso(c, 1, 0))
    for j in range(n): k = (j + 1) % n; M.cara([ix[j], ix[k], m], mat, ez + (L[j] + L[k]) * .5 - c)
    if fondo: M.cara(ix, mat, -ez)      # el reverso le da contorno
    return ix


def estrella(M, c, ex, ey, ez, n, R, r, alto, peso, mat, giro=0.0, largos=None, fondo=False):
    """Estrella de n puntas con el centro levantado: cada punta queda en dos facetas (2 n + 1 puntos). largos: cuanto mide cada punta respecto de R."""
    c, ex, ey, ez = V(c), V(ex).normalized(), V(ey).normalized(), V(ez).normalized(); L = []
    for j in range(2 * n): a = TAU * (j / 2 + giro) / n; q = r if j % 2 else R * (largos[j // 2 % len(largos)] if largos else 1); L.append(c + ex * (q * math.sin(a)) + ey * (q * math.cos(a)))
    ix = [M.vert(p, peso(p, 0, j)) for j, p in enumerate(L)]; m = M.vert(c + ez * alto, peso(c, 1, 0))
    for j in range(2 * n): k = (j + 1) % (2 * n); M.cara([ix[j], ix[k], m], mat, ez)
    if fondo:
        m = M.vert(c - ez * alto * .4, peso(c, 1, 0))
        for j in range(2 * n): k = (j + 1) % (2 * n); M.cara([ix[j], ix[k], m], mat, -ez)
    return ix


def engrane(M, c, ex, ey, ez, n, R, r, ri, grosor, peso, frente, canto, dentro=None, atras=None, giro=0.0, uvf=None, base=.29, punta=.19):
    """Rueda dentada de n dientes con el eje en ez. R: hasta la punta del diente; r: hasta su raiz; ri: hueco del centro (0 = macizo, con la cara de enfrente entera).
    frente, canto, dentro (canto del hueco), atras: colores; atras=None la deja sin cara de atras. uvf(punto): lugar en la imagen, si la cara va pintada."""
    c, ex, ey, ez = V(c), V(ex).normalized(), V(ey).normalized(), V(ez).normalized(); pa = TAU / n; pt = lambda q, a, z: c + ex * (q * math.sin(a)) + ey * (q * math.cos(a)) + ez * z; F = []
    for z in (grosor, 0) if atras or ri else (grosor, 0):
        l = []
        for k in range(n):
            a = pa * (k + giro); l.append([M.vert(p, peso(p, 0, k)) for p in [pt(r, a - base * pa, z), pt(R, a - punta * pa, z), pt(R, a + punta * pa, z), pt(r, a + base * pa, z)] + ([pt(ri, a - base * pa, z), pt(ri, a + base * pa, z)] if ri else [])])
        F.append(l)
    u = (lambda ids: [uvf(V(M.v[i])) for i in ids]) if uvf else (lambda ids: None)
    for l, h, m in ((F[0], ez, frente), (F[1], -ez, atras)):
        if m is None and not (uvf and h is ez): continue
        if not ri: cen = M.vert(c + ez * (grosor if h is ez else 0), peso(c, 1, 0))
        for k in range(n):
            a, b, d, e = l[k][:4]; s = l[(k + 1) % n]; uu = u if h is ez else (lambda ids: None); q = [a, b, d, e]; M.cara(q, m, h, uu(q))
            for q in ([[a, e, l[k][5], l[k][4]], [e, s[0], s[4], l[k][5]]] if ri else [[cen, a, e], [cen, e, s[0]]]): M.cara(q, m, h, uu(q))
    for k in range(n):
        A, B = F[0][k], F[1][k]; S, T = F[0][(k + 1) % n], F[1][(k + 1) % n]; o = lambda i, j: (V(M.v[i]) + V(M.v[j])) / 2 - c
        for (i, j), (x, y) in (((A[0], A[1]), (B[0], B[1])), ((A[1], A[2]), (B[1], B[2])), ((A[2], A[3]), (B[2], B[3])), ((A[3], S[0]), (B[3], T[0]))):
            t = (V(M.v[j]) - V(M.v[i])).cross(ez); t = t if t.dot(o(i, j)) > 0 else -t; M.cara([i, j, y, x], canto, t)
        if ri:
            for (i, j), (x, y) in (((A[4], A[5]), (B[4], B[5])), ((A[5], S[4]), (B[5], T[4]))): M.cara([i, j, y, x], dentro or canto, -o(i, j))
    return F


def volante(M, pts, fueras, bajadas, ancho, peso, mat, onda=.006, grosor=.008, cerrado=False, atras=None):
    """Volante plisado de seccion triangular. pts: linea donde nace (dos columnas por pliegue); fueras: hacia fuera de la tela; bajadas: hacia donde cae."""
    an = []; n = len(pts); lar = ancho if callable(ancho) else (lambda i: ancho); O = [V(o).normalized() for o in fueras]; B = [V(b).normalized() for b in bajadas]
    for i, (p, o, b) in enumerate(zip(pts, O, B)): p = V(p); q = p + b * lar(i) + o * ((1 if i % 2 else -1) * onda); an.append([p, q, q - o * grosor - b * lar(i) * .10])
    ix = [[M.vert(p, peso(p, i, j)) for j, p in enumerate(r)] for i, r in enumerate(an)]; mf = mat if callable(mat) else (lambda i, j: mat)
    for r in ix: M.li[r[0]] = 0      # sin linea donde nace: ahi va pegado a la tela
    for i in range(n if cerrado else n - 1):      # el doblez va siempre del lomo al valle; si no, el reves asoma por delante
        k = (i + 1) % n; r, v = (i, k) if i % 2 else (k, i); o, b = O[i] + O[k], B[i] + B[k]; m = mf(i, 0)
        M.cara([ix[i][0], ix[k][0], ix[r][1]], m, o); M.cara([ix[v][0], ix[v][1], ix[r][1]], m, o); M.cara([ix[i][1], ix[k][1], ix[k][2], ix[i][2]], m, b)
        M.cara([ix[i][0], ix[k][0], ix[v][2]], m, -o); M.cara([ix[r][0], ix[r][2], ix[v][2]], m, -o)
    if not cerrado:
        for i, k in ((0, 1), (n - 1, n - 2)): M.cara(ix[i], mf(min(i, n - 2), 0), an[i][1] - an[k][1])
    return ix


def mano(M, q, en, d, up, fr, k, piel, muneca, HU=None, seg=4, reposo=(-6, 16, 30)):
    """Mano de persona. en(t, x, y): punto a t de la muneca hacia los dedos, x hacia el dorso, y hacia el pulgar (en metros). k: tamano (1 = adulto de mano de 18 cm).
    Deja en HU los huesos dedos, falange y pulgar."""
    wm = lambda p, i=0, j=0: {'mano' + q: 1.0}; PAL = [(.004, .024, .0215, 0), (.030, .031, .020, .001), (.062, .0385, .0185, .002), (.088, .0375, .0125, .004)]; g = np.hypot
    an = [[en(t * k, k * (yy * b + sube), k * xx * a) for xx, yy in ((-1, -.35), (-.78, -.95), (.55, -1.0), (1, -.40), (1, .35), (.62, .92), (-.62, .92), (-1, .40))] for t, a, b, sube in PAL]
    ix = M.tubo(an, lambda p, i, j: muneca(p) if i == 0 else wm(p), piel, tapa0=False)
    for v in ix[0]: M.li[v] = 0

    def dedo(P0, dirs, largos, radios, lat, h0, h1):
        Q = [V(P0)]
        for dd, l in zip(dirs, largos): Q.append(Q[-1] + dd * l)
        n = len(Q); an = []
        for i, p in enumerate(Q):
            c = (dirs[min(i, n - 2)] + dirs[max(i - 1, 0)]).normalized().cross(lat).normalized(); r = radios[i]; an.append([p + lat * (r * math.cos(TAU * j / seg + .785)) + c * (r * math.sin(TAU * j / seg + .785)) for j in range(seg)])
        M.tubo(an, lambda p, i, j: {h0: 1.0} if i < 1 else mez((h0, .5), (h1, .5)) if i == 1 else {h1: 1.0}, piel, tapa0=False)
    d, up, fr = V(d), V(up), V(fr)
    for t0, w_, ab, La, r in ((.086, .0285, 7, (.034, .040), .0098), (.090, .0097, 2, (.038, .044), .0102), (.088, -.0095, -3, (.035, .041), .0098), (.081, -.0280, -9, (.029, .033), .0088)):
        bas = d * math.cos(rad(ab)) + fr * math.sin(rad(ab)); lat = up.cross(bas).normalized(); di = [(bas * math.cos(rad(a)) - up * math.sin(rad(a))).normalized() for a in reposo[1:]]; dedo(en((t0 - .010) * k, .004 * k, w_ * k), [bas] + di[:1] if False else di, [(La[0] + .010) * k, La[1] * k], [r * k, r * k, r * .72 * k], lat, 'dedos' + q, 'falange' + q)
    b0 = (d * .62 + fr * .70 - up * .34).normalized(); lat = b0.cross(up).normalized(); b1 = (d * .86 + fr * .34 - up * .38).normalized(); dedo(en(.026 * k, -.003 * k, .020 * k), [b0, b1], [.040 * k, .036 * k], [.0125 * k, .0118 * k, .0082 * k], lat, 'pulgar' + q, 'pulgar' + q)
    if HU is not None:
        HU['dedos' + q] = (tuple(en(.083 * k, .004 * k, 0)), tuple(en(.118 * k, -.006 * k, 0)), 'mano' + q); e = en(.118 * k, -.006 * k, 0); HU['falange' + q] = (tuple(e), tuple(V(e) + (d * .85 - up * .5) * (.040 * k)), 'dedos' + q); HU['pulgar' + q] = (tuple(en(.026 * k, -.003 * k, .020 * k)), tuple(V(en(.026 * k, -.003 * k, .020 * k)) + b0 * (.06 * k)), 'mano' + q)


def puno(P, q, g=0, fal=None, pulgar=0):
    """Dobla los dedos hacia la palma (g grados), la segunda articulacion (fal) y el pulgar."""
    m = 1 if q == '.L' else -1; lat = V((0, m, 0)); P.gira('dedos' + q, (lat, g)); P.gira('falange' + q, (lat, g if fal is None else fal)); P.gira('pulgar' + q, (lat, pulgar), ('Z', -m * pulgar * .5))


def tobillos(M, eje, arriba, abajo, sube, mat, NL=9, uvf=None, pieza='tobillos'):
    """La pierna o la media sigue por dentro de la bota hasta el tobillo, y ahi se mueve con ella. Asi su prenda tapa la pierna entera, con cualquier zapato.
    eje(z): centro de la pierna izquierda; arriba: el ultimo anillo (z, rx, ry) de la pierna; abajo: el del tobillo; sube: entre que alturas pasa su bota del pie a la pierna."""
    antes = (M.pieza, M.liso); M.pieza = pieza; M.liso = True
    for l, q in ((1, '.L'), (-1, '.R')):
        w = lambda p, i=0, j=0, q=q: (lambda k: mez(('pie' + q, 1 - k), ('pierna' + q, k)))(float(suave(sube[0], sube[1], p[2])))
        M.tubo([[V((l * (c.x + rx * math.sin(TAU * j / NL)), c.y - ry * math.cos(TAU * j / NL), z)) for j in range(NL)] for z, rx, ry in (arriba, abajo) for c in (eje(z),)], w, mat, uvf=uvf, tapa0=False, tapa1=False)
    M.pieza, M.liso = antes
