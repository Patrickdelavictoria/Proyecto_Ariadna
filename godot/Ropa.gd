extends Node
# Viste a cada personaje con las piezas y los colores de su ficha, sin navegador.
# Sigue a recolored, swapMap y chibiFrame de public/chibi.js y a tonosChibi de public/tonos.js.
# La hoja que arma tiene 4 filas (abajo, izquierda, derecha, arriba) por 3 pasos, como la que hacía la web.
signal lista(clave,textura)
var mesa
var kit=null
var pidiendo:=false
var hechas:={}
var imagenes:={}

func _init(m):mesa=m

static func rgb(h):
 return [("0x"+h.substr(1,2)).hex_to_int()/255.0,("0x"+h.substr(3,2)).hex_to_int()/255.0,("0x"+h.substr(5,2)).hex_to_int()/255.0]

static func hexa(a):
 return "#"+"".join(a.map(func(v):return "%02x"%int(round(clampf(v,0,1)*255))))

static func legible(h):
 var a=rgb(h)
 while maxf(a[0],maxf(a[1],a[2]))<.24:a=a.map(func(v):return v+.02)
 return hexa(a)

# Rampa de cuatro tonos a partir de un color libre. La base es el segundo.
static func tonos(valor):
 if valor is Array:return valor.map(legible)
 var c=rgb(valor)
 var hi=maxf(c[0],maxf(c[1],c[2]))
 var lo=minf(c[0],minf(c[1],c[2]))
 var d=hi-lo
 var h=0.0
 if d:h=fposmod(((c[1]-c[2])/d if hi==c[0] else 2+(c[2]-c[0])/d if hi==c[1] else 4+(c[0]-c[1])/d)*60+360,360)
 var l=(hi+lo)/2
 var s=d/(1-absf(2*l-1)) if d else 0.0
 var tono=func(destino,paso,luz):
  var hue=h+clampf(fposmod(destino-h+540,360)-180,-paso,paso)
  return hexa([0,8,4].map(func(n):
   var k=fposmod(n+hue/30+12,12)
   return luz-s*minf(luz,1-luz)*clampf(minf(k-3,9-k),-1,1)))
 return [tono.call(280,15,l*.57),valor,tono.call(55,10,l+.43*(1-l)),tono.call(h,0,.92+.08*l)].map(legible)

func cambio(colores):
 var m={}
 for canal in kit.palettes:
  var pal=kit.palettes[canal]
  var quiere=colores.get(canal) if colores is Dictionary else null
  var rampa=null
  var base=pal.presets[0]
  for p in pal.presets:
   if p.id==quiere:rampa=p.colors
  if rampa==base.colors:continue
  if rampa==null and (quiere is Array or (quiere is String and RegEx.create_from_string("^#[0-9a-fA-F]{6}$").search(quiere))):rampa=tonos(quiere)
  if rampa==null:continue
  for i in base.colors.size():
   m[Color(base.colors[i]).to_rgba32()]=Color(rampa[mini(i,rampa.size()-1)])
 return m

func imagen(url):
 if imagenes.has(url):return imagenes[url]
 var img=null
 # Las piezas del juego están en esta copia. Las que sube un DM se piden a la mesa.
 if url.begins_with("/media/"):
  img=Image.load_from_file(ProjectSettings.globalize_path("res://../"+url.trim_prefix("/")))
 if img==null and mesa:
  var r=await mesa.http(HTTPClient.METHOD_GET,url)
  if r.estado==200:
   img=Image.new()
   if img.load_png_from_buffer(r.cuerpo)!=OK and img.load_webp_from_buffer(r.cuerpo)!=OK:img=null
 if img:img.convert(Image.FORMAT_RGBA8)
 imagenes[url]=img
 return img

func fila_quieto(dir):
 var a=kit.anims.get("quieto",{"row":0,"seq":[1]})
 var fila=int(a.get("row",0))
 var espejo=false
 if a.get("dir"):
  var d=dir
  if d=="izquierda" and kit.get("izquierda")=="espejo":
   d="derecha"
   espejo=true
  fila=int(a.get("row",0))+int(kit.dirs.get(d,0))
 return [fila+int(a.get("seq",[0])[0]/3),espejo]

func vestir(clave,look):
 if hechas.has(clave):return
 hechas[clave]=true
 while pidiendo:await get_tree().process_frame
 if kit==null:
  pidiendo=true
  # En una mesa se usa el juego de piezas que tenga el DM. En la Llegada, el de esta copia.
  if mesa:
   var r=await mesa.http(HTTPClient.METHOD_GET,"/chibi/kit")
   kit=JSON.parse_string(r.cuerpo.get_string_from_utf8()) if r.estado==200 else null
  else:
   kit=JSON.parse_string(FileAccess.get_file_as_string(ProjectSettings.globalize_path("res://../media/chibi/kit.json")))
   if kit is Dictionary:
    for p in kit.pieces:
     for l in p.layers:l.url="/media/chibi/"+l.file
  pidiendo=false
  if not kit is Dictionary:
   kit=null
   hechas.erase(clave)
   return
  kit.mapa={}
  for p in kit.pieces:kit.mapa[p.id]=p
  kit.orden={}
  for i in kit.layers.size():kit.orden[kit.layers[i].key]=i
 # Sin aspecto propio (un NPC que aún no conoces, por ejemplo) se viste con el de partida del juego de piezas.
 if look==null:look=kit.get("default",{})
 var capas=[]
 for id in look.get("parts",{}).values():
  var pieza=look.get("pieces",{}).get(id,kit.mapa.get(id))
  if pieza==null:continue
  for l in pieza.get("layers",[]):
   if l.get("url"):capas.append([kit.orden.get(l.layer,99),l.url])
 if capas.is_empty():return
 capas.sort_custom(func(a,b):return a[0]<b[0])
 var w=int(kit.frame[0])
 var h=int(kit.frame[1])
 var hoja=Image.create(w*3,h*4,false,Image.FORMAT_RGBA8)
 var cambios=cambio(look.get("colors",{}))
 var dirs=["abajo","izquierda","derecha","arriba"]
 for capa in capas:
  var img=await imagen(capa[1])
  if img==null:return
  for f in 4:
   var q=fila_quieto(dirs[f])
   for col in 3:
    var cuadro=img.get_region(Rect2i(col*w,q[0]*h,w,h))
    # Solo se repintan los cuadros que se usan: la hoja entera tiene muchas filas.
    if cambios:
     for y in h:
      for x in w:
       var c=cuadro.get_pixel(x,y)
       if c.a==0:continue
       var nuevo=cambios.get(Color(c.r,c.g,c.b).to_rgba32())
       if nuevo!=null:cuadro.set_pixel(x,y,Color(nuevo,c.a))
    if q[1]:cuadro.flip_x()
    hoja.blend_rect(cuadro,Rect2i(0,0,w,h),Vector2i(col*w,f*h))
 lista.emit(clave,ImageTexture.create_from_image(hoja))
