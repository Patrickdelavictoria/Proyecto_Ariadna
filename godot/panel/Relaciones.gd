extends RefCounted
# A quién conoce el personaje y qué los une, agrupado por el vínculo. Quién conoce a quién lo decide el DM:
# desde aquí solo se puede despedir a quien acompaña. Pedirle a alguien que venga se hace hablándole en persona.
const Tema=preload("res://Tema.gd")
const Charla=preload("res://panel/Charla.gd")
const GRUPOS=[["Aliado","Aliados"],["Amistoso","Amistades"],["Neutral","Conocidos"],["Desconocida","Por conocer"],["Desconfiado","Con recelo"],["Hostil","Enemistades"]]
static var abiertos={}      # de quién se está leyendo lo que se sabe

# Un dato que puede venir vacío de la mesa.
static func dato(n,k):
 var v=n.get(k)
 return str(v) if v!=null else ""

static func pintar(p,d):
 var gente=d.get("gente",[])
 if gente.is_empty():
  p.texto("Todavía no conoces a nadie. Cuando conozcas a alguien en la historia, aparecerá aquí con lo que los une.",17)
  return
 var sabidos=GRUPOS.map(func(g):return g[0])
 for g in GRUPOS+[["","Otros"]]:
  var lista=gente.filter(func(n):return dato(n,"relation")==g[0] if g[0] else not dato(n,"relation") in sabidos)
  if lista.is_empty():continue
  p.texto("%s   %d"%[g[1].to_upper(),lista.size()],14,Tema.ORO,Tema.cifras())
  for n in lista:ficha(p,d,n)

static func ficha(p,d,n):
 var id=int(n.id)
 var nombre=dato(n,"name")
 var datos=func():
  p.texto(nombre,18,Tema.ORO)
  var quien="   ·   ".join([dato(n,"raza"),dato(n,"title")].filter(func(x):return x!=""))
  if quien:p.texto(quien,14,Tema.TENUE)
  p.pastillas([dato(n,"relation")],Charla.lazo(dato(n,"relation")))
  var sigue=n.get("sigue")
  var puede=n.get("puede")
  if sigue!=null and sigue.get("mio"):
   p.texto("Te acompaña   ·   "+Charla.plazo(sigue.get("hasta")),14,Tema.ORO_SUAVE)
   p.confirmar("Despedirme…","¿Despedirte de %s? Se quedará donde está."%nombre,"Que siga conmigo","Sí, despedirme",func():p.pedido.emit({"accion":"acompanar","modo":"leave","npc":id,"desde":"Relaciones"}))
  elif sigue!=null:p.texto("Acompaña a alguien.",14,Tema.TENUE)
  elif n.get("caido"):p.texto("Fuera de combate.",14,Tema.TENUE)
  elif puede!=null and (puede.get("contratar")!=null or puede.get("convencer")):p.texto("Podría acompañarte: háblale en persona.",14,Tema.TENUE)
  if dato(n,"note"):p.texto(dato(n,"note"),15)
  if n.get("place")!=null and int(n.place)==int(d.get("aqui",-1)):p.texto("Está en tu nivel.",14,Tema.TENUE)
  var sabe=dato(n,"description")
  if sabe=="":return
  var leer=func():
   if abiertos.has(id):abiertos.erase(id)
   else:abiertos[id]=true
   p.mostrar(d)
  var b=p.pulsador("Ocultar lo que sabes" if abiertos.has(id) else "Lo que sabes",leer)
  b.name="sabe %d"%id
  b.add_theme_font_size_override("font_size",14)
  b.size_flags_horizontal=Control.SIZE_SHRINK_BEGIN
  p.cuerpo.add_child(b)
  if abiertos.has(id):p.texto(sabe,15)
 var dentro=func():
  var fila=HBoxContainer.new()
  fila.add_theme_constant_override("separation",12)
  p.cuerpo.add_child(fila)
  if dato(n,"img"):
   var foto=p.estampa(null,Vector2(64,64))
   foto.texture_filter=CanvasItem.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS
   foto.size_flags_vertical=Control.SIZE_SHRINK_BEGIN
   fila.add_child(foto)
   retrato(p,foto,n.img)
  var caja=VBoxContainer.new()
  caja.size_flags_horizontal=Control.SIZE_EXPAND_FILL
  caja.add_theme_constant_override("separation",4)
  fila.add_child(caja)
  p.en(caja,datos)
 p.tarjeta(dentro,false,Charla.lazo(dato(n,"relation")))

# El retrato llega de la mesa. Suele ser de cuerpo entero y en vertical: de ahí se toma el cuadro de arriba, donde está la cara.
static func retrato(p,foto,ruta):
 if not await p.pintar(foto,ruta) or not is_instance_valid(foto) or foto.texture==null:return
 var lado=minf(foto.texture.get_width(),foto.texture.get_height())
 var corte=AtlasTexture.new()
 corte.atlas=foto.texture
 corte.region=Rect2((foto.texture.get_width()-lado)/2.,0,lado,lado)
 foto.texture=corte
