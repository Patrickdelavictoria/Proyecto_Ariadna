extends SceneTree
# Iconos de los objetos que no tienen ilustración: la foto de su modelo, sin fondo, en media/items/3d/<id>.webp.
# Los pide el catálogo: cada objeto de lore/maple.json cuya imagen apunta ahí. Se corre desde la raíz y abre una ventana un momento:
#   godot --path godot -s ../arte3d/objetos/iconos.gd               todos
#   godot --path godot -s ../arte3d/objetos/iconos.gd -- 97 113     solo esos
#   ... -- --hoja=ruta.png                                           además, todos juntos en una hoja para revisarlos
# Usa el visor de la mochila: el icono es lo que se ve al abrir el objeto en el juego.
const O=preload("res://Objeto3D.gd")
const Visor=preload("res://VisorObjeto.gd")
const LADO=128
const FOTO=512

func _initialize():
 hacer.call_deferred()

func hacer():
 var raiz=ProjectSettings.globalize_path("res://..").simplify_path()
 var catalogo=JSON.parse_string(FileAccess.get_file_as_string(raiz.path_join("lore/maple.json")))
 var solo=[]
 var hoja=""
 for a in OS.get_cmdline_user_args():
  if a.begins_with("--hoja="):hoja=a.trim_prefix("--hoja=")
  else:solo.append(a)
 var hechos=[]
 for it in catalogo.items:
  var k=O.clave(it.id)
  if k=="" or str(it.get("img",""))!="/media/items/3d/%s.webp"%k or (solo and k not in solo):continue
  var mesh=O.cargar(it.id)
  if mesh==null:
   printerr("SIN MODELO: ",k," ",it.nombre)
   continue
  var v=Visor.new()
  root.add_child(v)
  v.preparar(O.numero(it.id),mesh,Callable(),Vector2i(FOTO,FOTO))
  v.vista.render_target_update_mode=SubViewport.UPDATE_ALWAYS
  for i in 3:await process_frame
  await RenderingServer.frame_post_draw
  var img=v.vista.get_texture().get_image()
  v.free()
  img.convert(Image.FORMAT_RGBA8)
  var caja=img.get_used_rect()
  if caja.size.x<2 or caja.size.y<2:
   printerr("NO DIBUJA: ",k," ",it.nombre)
   continue
  var lado=int(maxi(caja.size.x,caja.size.y)*1.1)
  var cuadro=Image.create(lado,lado,false,Image.FORMAT_RGBA8)
  cuadro.blit_rect(img,caja,Vector2i((lado-caja.size.x)/2,(lado-caja.size.y)/2))
  # Sin esto el borde se oscurece al encoger: lo transparente es negro por dentro.
  cuadro.fix_alpha_edges()
  cuadro.resize(LADO,LADO,Image.INTERPOLATE_LANCZOS)
  cuadro.save_webp(raiz.path_join("media/items/3d/%s.webp"%k),true,.92)
  hechos.append([k,cuadro])
 if hoja!="" and hechos.size()>0:
  var col=10
  var junta=Image.create(col*(LADO+8)+8,ceili(hechos.size()/float(col))*(LADO+8)+8,false,Image.FORMAT_RGBA8)
  junta.fill(Color("56507a"))
  for i in hechos.size():
   junta.blend_rect(hechos[i][1],Rect2i(0,0,LADO,LADO),Vector2i(8+i%col*(LADO+8),8+int(i/col)*(LADO+8)))
  junta.save_png(hoja)
  print("Hoja: ",", ".join(hechos.map(func(h):return h[0])))
 print(hechos.size()," iconos en media/items/3d")
 quit()
