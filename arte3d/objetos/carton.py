"""Caja de oficina del nivel 0. El origen queda en el centro de la base."""
from math import cos, sin, radians
from malla import Malla, rect

KRAFT = 'c48a51'
CANTO = '895436'
CARAMELO = 'daa467'
CINTA = 'f6c980'
TINTA = '593533'
PAPEL = 'f8e8be'
SELLO = 'a94030'


def girar(m, desde, angulo, centro, eje):
    """Pliega el cartón en torno al canto y lleva también sus etiquetas."""
    c,s = cos(radians(angulo)),sin(radians(angulo))
    a,b = (eje+1)%3,(eje+2)%3

    def rotar(p):
        q = list(p)
        q[a], q[b] = c*p[a]-s*p[b], s*p[a]+c*p[b]
        return q

    for i in range(desde,len(m.vertices)):
        p,n,col = m.vertices[i]
        m.vertices[i] = tuple(v+d/1000 for v,d in zip(rotar(p),centro)), rotar(n), col


def etiqueta(m,x,y,z):
    m.caja(x,y,z,153,93,3,PAPEL,5,borde=.2)
    for dy,ancho in [(31,68),(18,103),(6,46)]:
        m.linea((x-61,y+dy),(x-61+ancho,y+dy),z+1,6,TINTA)
    m.caja(x+47,y+24,z+1,34,25,1,SELLO,2,borde=0)
    a=x-60
    for w in (4,2,7,5,2,2,6,3,2,6,3,2,4,7,2,4):
        m.linea((a,y-8),(a,y-32),z+1,w,TINTA)
        a += w+4


def flechas(m,x,y,z):
    m.linea((x-40,y-31),(x+40,y-31),z,8,TINTA)
    for i in (x-19,x+19):
        m.linea((i,y-23),(i,y+18),z,10,TINTA)
        m.plano([(i-17,y+12),(i+17,y+12),(i,y+36)],z,TINTA)


def caja(abierta):
    m = Malla()
    m.caja(0,11,248,637,22,496,CANTO,9,bisel=4)
    # Paredes independientes. Al abrirse quedan a la vista el interior y los cantos.
    for lado in (-1,1):
        i = len(m.vertices)
        m.caja(0,218,250,640,426,15,KRAFT,6,canto=CANTO,bisel=2)
        m.caja(0,17,251,624,17,3,CANTO,borde=0)
        m.caja(0,421,251,626,12,4,CARAMELO,borde=.18)
        # Pestaña de cinta rasgada y sello de manipulación.
        m.placa([(-58,435),(58,435),(58,301),(17,283),(-58,300)],253,5,CINTA,borde=.26)
        m.linea((-43,309),(-43,424),254,6,'ffe5a1')
        m.linea((0,295),(0,425),254,3,'b27643')
        if lado==1:
            etiqueta(m,-185,221,254)
            flechas(m,223,100,252)
        else:
            flechas(m,-211,116,252)
            m.caja(156,241,252,171,47,2,'ab633e',4,borde=.25)
        girar(m,i,90-90*lado,(0,0,0),1)

        i = len(m.vertices)
        m.caja(0,218,319,472,426,14,'b47a46',5,canto=CANTO,bisel=2)
        m.caja(0,334,321,155,42,5,'e0ac70',18,borde=.28)
        m.caja(0,330,323,148,33,4,'4d2a23',15,borde=.3)
        # Sello de frágil estampado en un costado.
        m.caja(-104,131,322,100,111,4,SELLO,5,borde=.3)
        m.placa([(-131,171),(-77,171),(-83,142),(-104,128),(-125,142)],324,3,PAPEL,borde=.05)
        m.linea((-104,101),(-104,135),325,7,PAPEL)
        m.linea((-123,99),(-85,99),325,8,PAPEL)
        for y in (54,68):
            m.linea((81,y),(198,y),320,6,TINTA)
        girar(m,i,90*lado,(0,0,0),1)

    if abierta:
        m.caja(0,24,232,606,7,464,'764930',6,borde=.15)
        m.caja(0,240,-234,606,377,4,'885435',3,borde=0)
        for lado in (-1,1):
            # Las cuatro solapas caben en la casilla, incluso en planta.
            i = len(m.vertices)
            m.caja(0,118,6,608,237,12,CARAMELO,7,canto=CANTO,bisel=2,borde=.53)
            m.caja(0,212,8,112,49,4,CINTA,2,borde=.16)
            m.linea((-289,13),(289,13),7,4,CANTO)
            girar(m,i, (119 if lado==1 else -38),(0,428,242*lado),0)
            i = len(m.vertices)
            m.caja(0,115,6,450,231,12,'e0ad70',7,canto=CANTO,bisel=2,borde=.5)
            girar(m,i,90,(0,0,0),1)
            girar(m,i,-lado*(39 if lado==1 else 32),(312*lado,429,0),2)
    else:
        for lado in (-1,1):
            m.caja(159*lado,437,250,314,16,500,CARAMELO,6,canto=CANTO,bisel=3,borde=.4)
        m.caja(0,445,254,116,6,508,CINTA,2,borde=.25)
        m.caja(0,448,251,4,2,502,CANTO,borde=.05)
        m.caja(-43,448,241,6,2,481,'ffe5a1',borde=0)
        i = len(m.vertices)
        etiqueta(m,0,0,3)
        girar(m,i,-8,(0,0,0),2)
        girar(m,i,-90,(175,446,86),0)
    return m
