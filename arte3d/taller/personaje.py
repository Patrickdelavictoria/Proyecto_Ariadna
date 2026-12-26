# Un personaje completo: malla, imagen, colores, esqueleto y movimientos. Se guarda como proyecto de Blockbench.
# Lo que Blockbench no sabe guardar (sombras de cada color, grosor de la linea, velocidad al andar) va en nombre.json.
import base64, json, os, struct, sys, uuid, zlib
from malla import *
from pose import *

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); PX = 16      # 16 unidades de Blockbench = 1 metro
ID = uuid.UUID('6ba7b811-9dad-11d1-80b4-00c04fd430c8')

# Sombras comunes: del tono mas oscuro al mas claro, y con cuanta luz (0 a 1) empieza cada uno.
# Se guardan como proporcion del color de luz: si en Blockbench se cambia un color, sus sombras lo siguen.
RAMPAS = {      # tonos, cortes y cual de los tonos es el que se ve en la imagen
    'tela': (['#2b1a38', '#462755', '#72448d', '#936ca6', '#a888ba'], [0, .08, .31, .68, .93], 2),
    'oro': (['#8a5622', '#b9792c', '#e0a93c', '#f3cf6a', '#fbe6a0'], [0, .12, .36, .74, .93], 2),
    'piel': (['#7d749b', '#a79dc0', '#dcd5e4'], [0, .10, .20], 2),
    'hueso': (['#a898ae', '#d6cad2', '#fbf6f0'], [0, .10, .30], 2),
    'garra': (['#1c1c33', '#2f2f50', '#4a4a72', '#8f8fb8'], [0, .20, .60, .90], 2),
    'cuero': (['#1d142b', '#30243e', '#463857', '#6a5880', '#95809e'], [0, .12, .42, .76, .92], 2),
    'fija': (['#ffffff'], [0], 0),
}


def quita(n): return n.replace('.L', '_izq').replace('.R', '_der')
def bb(p): return [round(-float(p[0]) * PX, 4), round(float(p[2]) * PX, 4), round(float(p[1]) * PX, 4)]      # ejes del taller -> ejes de Blockbench (de frente al norte, como abre la camara)


def png(C):
    """Imagen (filas de abajo a arriba, 0 a 1) a PNG chico: prueba tres filtros por fila."""
    a = (np.clip(C[::-1], 0, 1) * 255 + .5).astype(np.uint8); h, w = a.shape[:2]; r = a.reshape(h, -1).astype(np.int16)
    sub = r.copy(); sub[:, 3:] -= r[:, :-3]; arr = r.copy(); arr[1:] -= r[:-1]; o = np.stack([r, sub, arr]) & 255; m = np.where(o > 127, 256 - o, o).sum(2); q = m.argmin(0)
    d = b''.join(bytes([int(k)]) + o[k, i].astype(np.uint8).tobytes() for i, k in enumerate(q)); c = lambda t, x: struct.pack('>I', len(x)) + t + x + struct.pack('>I', zlib.crc32(t + x))
    return b'\x89PNG\r\n\x1a\n' + c(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, 2, 0, 0, 0)) + c(b'IDAT', zlib.compress(d, 9)) + c(b'IEND', b'')


def torcido(p):
    """Un cuadro que Blockbench dibujaria cruzado (cambia el orden de sus puntos): mejor guardarlo como dos triangulos."""
    if len(p) != 4: return False
    lado = lambda a, b, c, d: (a + (b - a) * ((c - a).dot(b - a) / max((b - a).dot(b - a), 1e-18)) - c).dot(d - b) > 0
    return lado(p[1], p[2], p[0], p[3]) or lado(p[0], p[1], p[2], p[3])


def justas(L, tol):
    """Las claves que hacen falta para dibujar la misma linea con tramos rectos."""
    usa = {0, len(L) - 1}

    def parte(a, b):
        if b - a < 2: return
        t = np.arange(a + 1, b); r = L[a] + (L[b] - L[a]) * ((t - a) / (b - a))[:, None]; d = np.abs(L[a + 1:b] - r).max(1); k = int(d.argmax())
        if d[k] > tol: m = a + 1 + k; usa.add(m); parte(a, m); parte(m, b)
    parte(0, len(L) - 1); return sorted(usa)


class Personaje:
    def __init__(s, nombre, titulo, T=1024, muestras=(896, 384, 1024, 768), celda=16, linea=.0085, escala=1.0):
        """escala: agranda o achica al personaje entero al guardar (las medidas del guion no cambian)."""
        s.nombre, s.titulo, s.T, s.linea, s.escala = nombre, titulo, T, linea, escala; s.M = Malla(); s.A = np.ones((T, T, 3)) * srgb('#8a7f96'); s.col = {}; s.zonas = []; s.ram = dict(RAMPAS); s.mu, s.ce = muestras, celda; s.limpias = set(); s.suaves = set(); s.redondos = {}; s.tinte = 0; s.alza = None; s.HU = {}; s.clips = {}; s.pie = {}; s.maniqui = True      # maniqui: lleva debajo el cuerpo base de todos (maniqui.py)

    # ---- colores
    def rampa(s, nombre, tonos, cortes, vista=None): s.ram[nombre] = (tonos, cortes, len(tonos) // 2 if vista is None else vista); return nombre

    def color(s, nombre, hexa, rampa='tela'):
        """Una muestra de la paleta: un cuadrito de la imagen que se puede repintar en Blockbench. hexa: su tono a plena luz."""
        x0, y0, x1, y1 = s.mu; n = (x1 - x0) // s.ce; k = len(s.col); r = (x0 + k % n * s.ce, y1 - (k // n + 1) * s.ce); assert r[1] >= y0, 'no caben mas muestras'
        s.col[nombre] = dict(r=(r[0], r[1], r[0] + s.ce, r[1] + s.ce), rampa=rampa); s.A[r[1]:r[1] + s.ce, r[0]:r[0] + s.ce] = srgb(hexa); return nombre

    def tonos(s, nombre, tonos, cortes, vista=None):
        """Muestra con sus propias sombras (del mas oscuro al mas claro)."""
        s.rampa(nombre, tonos, cortes, vista); return s.color(nombre, tonos[-1], nombre)

    def zona(s, nombre, r, G, cerrado, rampa): z = Zona(s.T, r, G, cerrado, rampa, nombre); s.zonas.append(z); return z

    def pinta(s, z, C, vista=False):
        """vista: los colores dados son los que se ven con luz normal; si no, los de plena luz."""
        if vista:
            t, _, v = s.ram[z.rampa]; k = lin(t[v]) / np.maximum(lin(t[-1]), 1e-4); q = lin(C) / np.maximum(k, 1e-4); mal = float((q.max(axis=2) > 1.08).mean()); C = np.clip(np.where(q <= .0031308, q * 12.92, 1.055 * np.maximum(q, 1e-9) ** (1 / 2.4) - .055), 0, 1)
            if mal > .01: print('OJO: la pintura %s pide colores mas claros de los que da su rampa %s (%.0f%% de su lugar; tope %s)' % (z.nombre, z.rampa, mal * 100, '#' + ''.join('%02x' % int(round(255 * (1.055 * float(min(c, 1)) ** (1 / 2.4) - .055))) for c in k)))
        s.A[z.sl] = C

    def vista(s):
        """La imagen que se guarda: cada color en su tono medio, que es el que mas se ve."""
        A = s.A.copy()
        for x0, y0, x1, y1, r in [(*c['r'], c['rampa']) for c in s.col.values()] + [(*z.r, z.rampa) for z in s.zonas]:
            t, _, v = s.ram[r]; k = lin(t[v]) / np.maximum(lin(t[-1]), 1e-4)
            if v < len(t) - 1: q = lin(A[y0:y1, x0:x1]) * k; A[y0:y1, x0:x1] = np.where(q <= .0031308, q * 12.92, 1.055 * np.maximum(q, 1e-9) ** (1 / 2.4) - .055)
        return A

    # ---- guardar
    def carpeta(s):
        d = os.path.join(RAIZ, 'personajes', s.nombre)
        if not os.path.isdir(d): os.makedirs(d); open(os.path.join(d, '.gitignore'), 'w').write('*\n')      # nace como borrador: a_glb.mjs --aprueba
        return d

    def clip(s, nombre, fn, dur, claves, bucle=True, vel=None, suave=True, gesto=None):
        """gesto(postura, avance de 0 a 1): lo que hace la cara. Va aparte, a 30 cuadros por segundo: un parpadeo no cabe entre las claves del cuerpo."""
        s.clips[nombre] = (fn, dur, claves, bucle, vel, suave, gesto)

    def guarda(s):
        ES = s.escala; bb = lambda p: [round(-float(p[0]) * PX * ES, 4), round(float(p[2]) * PX * ES, 4), round(float(p[1]) * PX * ES, 4)]; M, T = s.M, s.T; idd = lambda *a: str(uuid.uuid5(ID, 'ariadna/' + s.nombre + '/' + '/'.join(map(str, a)))); el, ramas = [], []
        if s.maniqui: from maniqui import maniqui; maniqui(s)
        faltan = {b for w in M.w for b in w} - set(s.HU); assert not faltan, 'huesos sin definir: %s' % faltan
        # ---- piezas: una malla de Blockbench por nombre y tipo de cara
        grupos = {}
        for k, fp in enumerate(M.fp): grupos.setdefault(fp, []).append(k)
        rep = {}
        for n, l in grupos: rep[n] = rep.get(n, 0) + 1
        pesos = {b: {} for b in s.HU}; piezas = {}; tot = tri = 0
        for (n, liso), caras in grupos.items():
            nom = n if rep[n] == 1 else n + ('_lisa' if liso else '_plana'); u = idd('malla', nom); usa = sorted({i for k in caras for i in M.f[k]}); key = {i: 'v' + np.base_repr(j, 36).lower() for j, i in enumerate(usa)}
            vs = np.array([M.v[i] for i in usa]); o = np.round((vs.min(0) + vs.max(0)) / 2, 3); fs = {}; tot += len(usa); li = {}
            for k in caras:
                q = M.f[k]; m = M.mat[k]
                if m is not None: r = s.col[m]['r']; c = [round((r[0] + r[2]) / 2, 2), round(T - (r[1] + r[3]) / 2, 2)]; uv = [c] * len(q)
                else: uv = [[round(x, 2), round(T - y, 2)] for x, y in M.uv[k]]
                tri += len(q) - 2
                for a in ([range(len(q))] if len(q) <= 4 and not torcido([V(M.v[i]) for i in q]) else [(0, i, i + 1) for i in range(1, len(q) - 1)]): fs['f' + np.base_repr(len(fs), 36).lower()] = {'uv': {key[q[i]]: uv[i] for i in a}, 'vertices': [key[q[i]] for i in a], 'texture': 0}
            el.append({'name': nom, 'color': len(piezas) % 10, 'origin': bb(o), 'rotation': [0, 0, 0], 'shading': 'smooth' if liso else 'flat', 'export': True, 'visibility': True, 'locked': False, 'render_order': 'default', 'allow_mirror_modeling': True,
                       'vertices': {key[i]: bb(V(M.v[i]) - V(o)) for i in usa}, 'faces': fs, 'type': 'mesh', 'uuid': u}); ramas.append(u)
            for i in usa:
                w = sorted(M.w[i].items(), key=lambda x: -x[1])[:4]; t = sum(x for _, x in w)
                for b, x in w:
                    if x / t > .004: pesos[b][u[:6] + ':' + key[i]] = round(x / t, 3)
                li.setdefault(round(M.li[i], 2), []).append(key[i])
            comun = max(li, key=lambda x: len(li[x])); piezas[nom] = {'linea': comun, **({'limpia': True} if n in s.limpias else {}), **({'suave': True} if n in s.suaves else {})}
            if n in s.redondos: c, r, k = s.redondos[n]; piezas[nom]['redondo'] = {'centro': [round(x * ES, 4) for x in (c[0], c[2], -c[1])], 'radio': [round(x * ES, 4) for x in (r[0], r[2], r[1])], 'cuanto': k}
            if len(li) > 1: piezas[nom]['puntos'] = {str(k): v for k, v in li.items() if k != comun}
        assert len({r[:6] for r in ramas}) == len(ramas)
        # ---- huesos
        hijos = {}
        for b, (h, t, p) in s.HU.items(): hijos.setdefault(p, []).append(b)
        for b, (h, t, p) in s.HU.items():
            o = V(h) - (V(s.HU[p][0]) if p else V((0, 0, 0))); l = (V(t) - V(h)).length * PX * ES
            el.append({'name': quita(b), 'origin': bb(o), 'rotation': [0, 0, 0], 'length': round(max(l * .5, .4) if b not in hijos else l, 2), 'width': 1.2 if b in hijos else .7, 'connected': True, 'color': len(el) % 10, 'vertex_weights': pesos[b], 'visibility': True, 'locked': False, 'export': True, 'type': 'armature_bone', 'uuid': idd('hueso', b), 'isOpen': False})
        rama = lambda b: {'uuid': idd('hueso', b), 'isOpen': False, 'children': [rama(c) for c in hijos.get(b, [])]}; raiz = idd('esqueleto')
        el.append({'name': 'esqueleto', 'export': True, 'locked': False, 'visibility': True, 'type': 'armature', 'uuid': raiz, 'isOpen': True})
        # ---- movimientos
        an = []; vel = {}
        for n, (fn, dur, cl, bucle, v_, sv, gesto) in s.clips.items():
            tm = cl if isinstance(cl, (list, tuple)) else [k / cl for k in range(cl + 1)]; P = [fn(t % 1 if bucle else t) for t in tm] if fn else []; ani = {}
            if gesto: ng = round(dur * 30); tg = [k / ng for k in range(ng + 1)]; G = [Pose(s.HU) for _ in tg]; [gesto(g, t) for g, t in zip(G, tg)]
            for b in s.HU:
                kf = []; prev = None; E = []; D = []; fino = gesto and any(b in g.q or b in g.mv for g in G)
                for p in G if fino else P:
                    q = p.q.get(b, Quaternion()); q = Quaternion((q.w, -q.x, q.z, q.y)); prev = q.to_euler('XYZ', prev) if prev else q.to_euler('XYZ'); E.append([math.degrees(x) for x in prev]); D.append(bb(p.mv.get(b, (0, 0, 0))))
                if not E: continue
                for canal, L, tol in (('rotation', np.array(E), .06), ('position', np.array(D), .004 if fino else .01)):
                    if np.abs(L).max() < tol: continue
                    if np.ptp(L, axis=0).max() < tol: L = L[:1]
                    corte = b.startswith('boca_')      # las bocas de recambio aparecen de golpe, sin viaje
                    for t, x in [(tg[k], L[k]) for k in ([k for k in range(len(L)) if not k or np.abs(L[k] - L[k - 1]).max() > tol] if corte else justas(L, tol))] if fino else zip(tm, L): kf.append({'channel': canal, 'data_points': [{'x': round(float(x[0]), 3), 'y': round(float(x[1]), 3), 'z': round(float(x[2]), 3)}], 'uuid': idd('clave', n, b, canal, round(t, 5)), 'time': round(t * dur, 4), 'color': -1, 'interpolation': 'step' if corte else 'catmullrom' if sv and not fino else 'linear'})
                if gesto and any(b in g.es for g in G):      # objetos que solo salen en su gesto
                    L = np.array([[g.es.get(b, 1.0)] * 3 for g in G]); L = L[:1] if np.ptp(L) < .002 else L
                    for k in justas(L, .008): kf.append({'channel': 'scale', 'data_points': [{c: round(float(v), 4) for c, v in zip('xyz', L[k])}], 'uuid': idd('clave', n, b, 'scale', round(tg[k], 5)), 'time': round(tg[k] * dur, 4), 'color': -1, 'interpolation': 'linear'})
                if kf: ani[idd('hueso', b)] = {'name': quita(b), 'type': 'armature_bone', 'keyframes': kf}
            an.append({'uuid': idd('clip', n), 'name': n, 'loop': 'loop' if bucle else 'once', 'override': False, 'length': dur, 'snapping': 30, 'selected': False, 'anim_time_update': '', 'blend_weight': '', 'start_delay': '', 'loop_delay': '', 'animators': ani}); vel[n] = v_ and round(v_ * ES, 3)
        im = png(s.vista()); tex = {'path': '', 'name': s.nombre + '.png', 'folder': '', 'namespace': '', 'id': '0', 'group': '', 'width': T, 'height': T, 'uv_width': T, 'uv_height': T, 'particle': False, 'use_as_default': False, 'layers_enabled': False, 'sync_to_project': '', 'render_mode': 'default', 'render_sides': 'auto', 'wrap_mode': 'limited', 'pbr_channel': 'color',
                              'frame_time': 1, 'frame_order_type': 'loop', 'frame_order': '', 'frame_interpolate': False, 'visible': True, 'internal': True, 'saved': False, 'uuid': idd('imagen'), 'source': 'data:image/png;base64,' + base64.b64encode(im).decode()}
        pro = {'meta': {'format_version': '5.0', 'model_format': 'free', 'box_uv': False}, 'name': s.titulo, 'model_identifier': '', 'visible_box': [3, 3, 0], 'variable_placeholders': '', 'variable_placeholder_buttons': [], 'timeline_setups': [], 'unhandled_root_fields': {}, 'resolution': {'width': T, 'height': T},
               'elements': el, 'groups': [], 'outliner': [{'uuid': raiz, 'isOpen': True, 'children': ramas + [rama(b) for b in hijos[None]]}], 'textures': [tex], 'animations': an}
        d = s.carpeta(); f = os.path.join(d, s.nombre + '.bbmodel'); open(f, 'w', encoding='utf-8', newline='\n').write(json.dumps(pro, ensure_ascii=False, separators=(',', ':')))
        usadas = {c['rampa'] for c in s.col.values()} | {z.rampa for z in s.zonas}; arriba = lambda r: [r[0], T - r[3], r[2], T - r[1]]
        est = {'nombre': s.titulo, 'frente': 'norte', 'linea': s.linea, 'tinte': s.tinte, **({} if s.alza is None else {'alza': s.alza}), 'andar': {k: v for k, v in vel.items() if v}, 'pie': {k: round(v * ES, 4) if k in ('tal', 'bola', 'pun', 'alto') else v for k, v in s.pie.items()}, 'colores': {n: {'lugar': arriba(c['r']), 'sombra': c['rampa']} for n, c in s.col.items()}, 'pinturas': {z.nombre: {'lugar': arriba(z.r), 'sombra': z.rampa} for z in s.zonas},
               'sombras': {n: {'tonos': s.ram[n][0], 'cortes': s.ram[n][1], 'vista': s.ram[n][2]} for n in sorted(usadas)}, 'piezas': piezas}
        open(os.path.join(d, s.nombre + '.json'), 'w', encoding='utf-8', newline='\n').write(json.dumps(est, ensure_ascii=False, indent=1))
        print('GUARDADO', f, os.path.getsize(f) // 1024, 'KB | vertices', tot, '| triangulos', tri, '| piezas', len(piezas), '| huesos', len(s.HU), '| imagen', len(im) // 1024, 'KB | colores', len(s.col)); return s
