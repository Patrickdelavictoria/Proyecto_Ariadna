"""Desde la raíz del proyecto: python3 -B arte3d/objetos/generar.py"""
from armas import papel, pistolagrapadora, escudo
from micelunara import micelunara
from carton import caja
from libros import habilidad, clases, magia, tableta

if __name__ == '__main__':
    papel().guardar(13,'Espada de Papel')
    micelunara().guardar(51,'Espada de Micelunara')
    pistolagrapadora(False).guardar(61,'Pistolagrapadora Six')
    pistolagrapadora(True).guardar(62,'Pistolagrapadora Seven')
    escudo().guardar(58,'Escudo de Plástico')
    habilidad().guardar(28,'Libro de Habilidad')
    clases().guardar(34,'Libro de Clases')
    magia().guardar(84,'Libro de Magia Básica')
    tableta().guardar(82,'Bestiario de Explorador')
    for abierta in [False,True]:
        clave = 'caja-carton'
        caja(abierta).guardar(clave+('-abierta' if abierta else ''),'Caja de Cartón de Oficina',
                             dict(contenedor=clave,abierta=abierta))
