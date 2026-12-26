"""Micelunara. Nervios curvos, membranas de color y micelio en relieve por ambas caras."""
from math import cos, sin, hypot, tau
from malla import Malla
from armas import NOCHE

HIELO = '8dedff'
NEON = 'ff70ec'

VIOLETA = '793db5'
PERLA = 'ffecfe'


def iluminar(m, inicio, fuerza):
    for i in range(inicio,len(m.vertices)):
        m.brillo[i] = fuerza


def fibra(m, puntos, tono, luz=0., lados=6):
    """Secciones (x, y, z, radio, fondo). La tangente orienta cada anillo."""
    vertices, caras = [], []
    for i,(x,y,z,r,h) in enumerate(puntos):
        a,b = puntos[max(0,i-1)], puntos[min(i+1,len(puntos)-1)]
        dx,dy = b[0]-a[0], b[1]-a[1]
        largo = hypot(dx,dy)
        for j in range(lados):
            angulo = tau*j/lados
            w = r*cos(angulo)/largo
            vertices.append((x-dy*w,y+dx*w,z+h*sin(angulo)))
            if i:
                u,v = (i-1)*lados+j,(i-1)*lados+(j+1)%lados
                caras.append(([u,v,v+lados,u+lados],tono))
    n = len(vertices)
    caras += [(list(reversed(range(lados))),tono),(list(range(n-lados,n)),tono)]
    inicio = len(m.vertices)
    m.solido(vertices,caras,.12 if luz else .46)
    if luz:
        iluminar(m,inicio,luz)


def micelunara():
    m = Malla()
    # Filo ondulado. Cada sección da altura, canto izquierdo, nervio, canto derecho y semiespesor.
    perfil = [(190,-65,0,74,28),(250,-99,-8,116,36),(275,-124,-12,96,34),
              (300,-90,-19,76,36),(342,-74,-23,73,35),(370,-85,-21,87,34),
              (395,-127,-14,133,33),(413,-164,-5,96,32),(434,-125,3,77,31),
              (470,-104,8,73,30),(506,-109,8,95,31),(532,-132,2,129,30),
              (552,-158,-6,92,29),(577,-115,-14,63,29),(612,-92,-19,57,28),
              (641,-99,-17,74,28),(668,-140,-10,122,27),(686,-108,0,91,27),
              (720,-78,11,64,25),(747,-76,14,69,24),(782,-93,11,103,23),
              (804,-144,5,80,22),(829,-95,-3,58,20),(862,-61,-8,33,18),
              (908,-28,-5,12,13),(959,-2,4,9,7),(1010,19,20,21,1)]
    # Dos membranas nacen del mismo nervio, con un filo de color nacarado.
    for lado in (-1,1):
        vertices, caras = [], []
        paleta = ['773dc1','5262dd','42b7e3','596be4','794ecf','b05be0'] if lado<0 else [
                  'ffab62','f69271','f46eae','d947be','e549e3','fc81ed']
        for i,(y,a,x,b,h) in enumerate(perfil):
            canto = a if lado<0 else b
            vertices += [(x,y,h),(x*.28+canto*.72,y,h*.59),(canto,y,0),
                         (x*.28+canto*.72,y,-h*.59),(x,y,-h)]
            if i:
                tono = paleta[min(5,(y-210)//132)]
                for j in range(4):
                    u = (i-1)*5+j
                    cara = [u,u+1,u+6,u+5]
                    caras.append((cara if lado>0 else cara[::-1],tono if j in [0,3] else ('81eaff' if lado<0 else 'ffb2eb')))
        inicio = len(m.vertices)
        m.solido(vertices,caras,.32)
        iluminar(m,inicio,.27)
        # Una franja pálida recorre las medias lunas.
        fibra(m,[(a if lado<0 else b,y,0,min(3.6,h),min(3,h)) for y,a,x,b,h in perfil],
              'c1faff' if lado<0 else 'fff2d9',.85,4)
    nervio = [(x,y,0,h*.6,h*1.37) for y,a,x,b,h in perfil]
    fibra(m,nervio,'54288b')
    for s in [-1,1]:
        # Raíces que se bifurcan hacia cada entrante. Son geometría, no una textura plana.
        fibra(m,[(x,y,s*h*1.23,max(1,h*.23),max(1,h*.17)) for y,a,x,b,h in perfil],PERLA,1.,5)
        for i in (2,7,12,17,21):
            y,a,x,b,h = perfil[i]
            for lado in [-1,1]:
                c = HIELO if lado<0 else 'ffe3ae'
                filo = a if lado<0 else b
                fibra(m,[(x,y-25,s*h*1.12,4,4),(x+lado*25,y-26,s*h,4,3),
                         (filo*.56,y-13,s*h*.74,3,3),(filo*.86,y,s*h*.38,1,1)],c,.88,4)
                fibra(m,[(x+lado*25,y-26,s*h,2.8,2.3),(x+lado*42,y-8,s*h*.83,2,2),
                         (x+lado*47,y+18,s*h*.69,.8,1)],PERLA,.85,4)
    # Filamentos curvados entre los dientes. Las gotas nacen en la punta de cada filamento.
    for lado,y,x,largo in [(1,395,130,61),(-1,552,156,45),(1,668,119,50),(-1,804,140,53)]:
        a = x*lado
        fibra(m,[(a,y,0,5,4),(a+11*lado,y-7,0,3,3),(a+18*lado,y-24,0,2,2),
                 (a+19*lado,y-largo,0,1.5,1.5)],PERLA,.92,5)
        ini = len(m.vertices)
        m.joya(a+19*lado,y-largo,0,8,7,HIELO,PERLA,4)
        iluminar(m,ini,.92)
    # Dos zarcillos nacen de la guarda y se vuelven hacia la empuñadura.
    for s in [-1,1]:
        arco = [(0,174,36),(56,193,36),(101,215,29),(150,214,25),(189,185,21),
                (208,148,15),(209,114,9),(195,83,1)]
        fibra(m,[(x*s,y,0,r,r*1.06) for x,y,r in arco],'69279e',lados=8)
        for cara in [-1,1]:
            fibra(m,[(x*s,y,r*cara,r*.26,r*.22) for x,y,r in arco],NEON if s<0 else HIELO,.94,5)
        fibra(m,[(15*s,132,0,25,20),(57*s,143,0,20,17),(106*s,190,0,11,14),
                 (109*s,246,0,8,8),(126*s,277,0,1,1)],'d577de')
    fibra(m,[(0,-175,0,30,28),(0,-116,0,21,22),(0,41,0,19,19),(0,129,0,36,35)],NOCHE, lados=8)
    for s in [-1,1]:
        fibra(m,[(s*16*sin(i*.61),i*13-144,19*s,6,4) for i in range(21)],'d475ed',.48,5)
        fibra(m,[(-s*16*sin(i*.61),i*13-144,19*s,4,3) for i in range(21)],'9766b9',.22,5)
        for cara in (-1,1):
            fibra(m,[(0,125,cara*14,9,5),(s*54,171,cara*26,8,5),(s*60,211,cara*30,7,4),
                     (s*40,256,cara*33,6,4),(s*28,322,cara*37,1,1)],'ffb5eb',.62,5)
        fibra(m,[(0,-135,0,15,14),(s*44,-146,0,14,13),(s*50,-181,0,14,12),
                 (s*31,-209,0,10,11),(0,-225,0,3,3)],'7f4cb4')
    for y,r in [(112,34),(-136,32)]:
        m.prisma((0,y-10,0),(0,y+10,0),r,'df9bde',10,r+4)
    for y,w in [(192,74),(-172,35)]:
        m.pliegue([(-w,y),(0,y+1.33*w),(w,y),(0,y-w)],(0,y),0,w*.9,
                  ['dc8cec','863fc6','54218d','ae5add'])
        for s in [-1,1]:
            m.joya(0,y,s*w*.8,w*.62,w*.32,NOCHE,VIOLETA,4)
            ini = len(m.vertices)
            m.joya(0,y,s*w,w*.43,w*.33,NEON,PERLA,5)
            iluminar(m,ini,.97)
    return m
