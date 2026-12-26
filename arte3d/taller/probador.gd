extends SceneTree
# Probador: uno o varios personajes con lo que se les diga puesto, vistos desde varios lados, en una sola imagen. Se corre desde la raíz del repositorio y necesita ventana:
#   godot --path godot -s ../arte3d/taller/probador.gd -- quien=vincere,alice viste=153@armadura,140@casco manos=97,117 giros=0,45,90,180 salida=<ruta>.png
# quien: archivos de media/3d · viste: prendas y «id@casilla», como los manda la mesa · manos: los ids de mano1 y mano2 · mov y t: un movimiento parado en ese segundo
# zoom y sube: para acercarse a una parte (con zoom conviene un solo personaje) · fondo: color · Dice por cada quien los tramos de su malla, sus caras y lo que quedó puesto.
const P=preload("res://Personaje3D.gd")
const ANCHO=400
const ALTO=600
const CELDA=2.3      # metros de alto de cada casilla de la hoja

func _initialize():
 hacer.call_deferred()

func hacer():
 var a={}
 for x in OS.get_cmdline_user_args():
  var p=x.split("=",true,1)
  a[p[0]]=p[1] if p.size()>1 else ""
 var carpeta=ProjectSettings.globalize_path("res://").path_join("../media/3d").simplify_path()
 var quienes=a.get("quien","vincere").split(",")
 var giros=Array(a.get("giros","0,45,90,180").split(",")).map(func(s):return deg_to_rad(float(s)))
 var viste=Array(a.get("viste","").split(",",false))
 var manos=Array(a.get("manos","0,0").split(",")).map(func(s):return int(s))
 var mov=a.get("mov","reposo")
 var t=float(a.get("t","0"))
 var zoom=float(a.get("zoom","1"))
 var sube=float(a.get("sube","0"))
 var vista=SubViewport.new()
 vista.size=Vector2i(ANCHO*giros.size(),ALTO*quienes.size())
 vista.own_world_3d=true
 vista.msaa_3d=Viewport.MSAA_4X
 vista.render_target_update_mode=SubViewport.UPDATE_ALWAYS
 root.add_child(vista)
 var aire=WorldEnvironment.new()
 aire.environment=Environment.new()
 aire.environment.background_mode=Environment.BG_COLOR
 aire.environment.background_color=Color(a.get("fondo","6d6a8f"))
 vista.add_child(aire)
 var estudio=Node3D.new()
 estudio.position.y=-1000.
 vista.add_child(estudio)
 var sol=DirectionalLight3D.new()
 sol.rotation_degrees=Vector3(-57,-35,0)
 vista.add_child(sol)
 var ojo=Camera3D.new()
 var alto=CELDA*quienes.size()/zoom
 ojo.set_orthogonal(alto,.1,40.)
 ojo.position=Vector3(0,0,12)
 estudio.add_child(ojo)
 var ancho=CELDA*ANCHO/ALTO/zoom
 var fila=0
 for q in quienes:
  for i in giros.size():
   var n=P.new()
   estudio.add_child(n)
   if not n.poner(carpeta.path_join(q+".glb")):
    printerr("no abre ",q)
    continue
   n.vestir(viste)
   n.equipar(manos)
   n.anim.play(mov)
   n.anim.seek(t,true)
   n.anim.pause()
   n.transform=Transform3D(Basis(Vector3.UP,giros[i]),Vector3((i-(giros.size()-1)*.5)*ancho,alto*.5-(fila+1)*CELDA/zoom+.12/zoom-sube,0))
   if i==0:
    var caras=0
    for s in n.figura.mesh.get_surface_count():caras+=n.figura.mesh.surface_get_arrays(s)[Mesh.ARRAY_INDEX].size()/3
    print(q," · tramos ",n.figura.mesh.get_surface_count()," · caras ",caras," · puesto ",n.puesto," · soportes ",n.soportes.size())
  fila+=1
 for i in 4:await process_frame
 await RenderingServer.frame_post_draw
 var img=vista.get_texture().get_image()
 img.save_png(a.get("salida","probador.png"))
 print("hecho ",a.get("salida","probador.png"))
 P.soltar()
 quit()
