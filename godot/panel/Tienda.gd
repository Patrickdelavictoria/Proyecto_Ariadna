extends RefCounted
# El mostrador de una tienda del campamento. El precio y el alcance los comprueba la mesa.
const Tema=preload("res://Tema.gd")

static func pintar(p,d):
 p.texto("Llevas   "+p.monedas(d.dinero),18,Tema.ORO,Tema.cifras())
 if d.compro:p.texto(d.compro+" ya está en tu mochila.",16)
 for o in d.lista:
  var b=p.pulsador("Comprar  ·  "+p.monedas(o.precio),func():p.pedido.emit({"accion":"comprar","item":o.item,"x":d.x,"y":d.y}),float(d.dinero)>=float(o.precio))
  p.renglon(o.get("img",""),str(o.name).get_slice(" · ",1),"   ·   ".join([o.get("rareza",""),o.get("descripcion","")].filter(func(x):return x)),b,null,56)
