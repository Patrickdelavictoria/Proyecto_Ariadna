extends CanvasLayer
signal libre
var cam
var velo=ColorRect.new()
var franjas=[ColorRect.new(),ColorRect.new()]
var frase=Label.new()
var ayuda=Label.new()
var enfoque=ColorRect.new()
var cola=[]
var activos=[]
var actual={}
var audio
var decorado=preload("res://Decorado.gd").new()
var reducir=false
var pulsado=0.0
var edad=0.0
var grabar=false
var cuadro=-1
var ocupado:bool:
 get:return not actual.is_empty()

func instalar(sonido,captura):
 audio=sonido
 grabar=captura
 layer=10
 reducir=OS.get_cmdline_user_args().has("--reducir") or FileAccess.file_exists("user://reducir")
 cam=get_parent().escenario.lente
 add_child(decorado)
 for n in [enfoque,velo,franjas[0],franjas[1],frase,ayuda]:
  n.mouse_filter=Control.MOUSE_FILTER_IGNORE
  add_child(n)
 for f in franjas:f.color=Color("06050d")
 for n in [velo,enfoque]:n.size=Vector2(1280,720)
 var shader=Shader.new()
 shader.code="""shader_type canvas_item;
 uniform sampler2D pantalla:hint_screen_texture,filter_linear_mipmap;
 uniform float nivel;
 void fragment(){COLOR=textureLod(pantalla,SCREEN_UV,nivel);}"""
 enfoque.material=ShaderMaterial.new()
 enfoque.material.shader=shader
 for l in [frase,ayuda]:
  l.horizontal_alignment=HORIZONTAL_ALIGNMENT_CENTER
  l.vertical_alignment=VERTICAL_ALIGNMENT_CENTER
  l.size=Vector2(1280,48)
  l.add_theme_color_override("font_outline_color",Color("100c18"))
  l.add_theme_constant_override("outline_size",8)
 # Una frase larga ocupa dos líneas.
 frase.autowrap_mode=TextServer.AUTOWRAP_WORD_SMART
 frase.position=Vector2(110,556)
 frase.size=Vector2(1060,88)
 frase.add_theme_font_size_override("font_size",27)
 ayuda.position.y=675
 ayuda.add_theme_color_override("font_color",Color("ead4a5"))
 hide()

func cambiar():
 reducir=not reducir
 if reducir:FileAccess.open("user://reducir",FileAccess.WRITE).store_8(1)
 else:DirAccess.remove_absolute(ProjectSettings.globalize_path("user://reducir"))
 if ocupado:terminar()

func agregar(lista):
 cola.append_array(lista)
 if not ocupado:siguiente()

func animar():
 var t=create_tween()
 activos.append(t)
 return t

func siguiente():
 if cola.is_empty():
  libre.emit()
  return
 actual=cola.pop_front()
 edad=0
 cuadro=-1
 show()
 velo.color=Color.TRANSPARENT
 enfoque.hide()
 frase.text=""
 ayuda.text="Mantén espacio o pulsa sin soltar para omitir"
 var dura=2.8 if reducir else float(actual.duracion)
 for p in actual.pasos:
  if reducir:
   if p.tipo=="dice":
    frase.text=p.texto
    dura=maxf(dura,p.texto.length()*.055)
   elif p.tipo=="camara" and p.t<=0. and Vector2(p.x,p.y).length()>=1.:
    cam.ensenar(Vector2(p.x,p.y),4.2/p.zoom)
    cam.toma=1.
  elif p.t<=0:paso(p)      # lo primero se ve ya: ni un cuadro de lo que viene después
  else:animar().tween_callback(paso.bind(p)).set_delay(p.t)
 animar().tween_callback(terminar).set_delay(dura)

func paso(p):
 match p.tipo:
  "origen":
   decorado.efecto=p
   decorado.caida.play("hundimiento")
  "anda_a","puertas","premio":
   decorado.efecto=p
   decorado.avance=0
   animar().tween_property(decorado,"avance",1.,p.d)
   if p.tipo=="puertas":
    # Se abre sobre el campamento visto desde arriba, hacia la plaza, y al final baja con quien juega.
    cam.planta=true
    cam.modo=1.
    if p.has("hacia"):animar().tween_property(cam,"corrimiento",Vector2(p.hacia[0],p.hacia[1])*.7,3.6).set_trans(Tween.TRANS_SINE).set_ease(Tween.EASE_IN_OUT).set_delay(.6)
    animar().tween_callback(func():cam.planta=false).set_delay(p.d-1.2)
   if p.tipo=="anda_a":
    # De lado y desde abajo, con los dos en cuadro. El destello tapa el corte.
    var a=Vector2(p.desde[0],p.desde[1])
    var b=Vector2(p.hasta[0],p.hasta[1])
    cam.ensenar(b.lerp(a,.12)*.6,3.,.85,-.02,true)
    cam.toma=1.
    animar().tween_property(cam,"toma",0.,.6).set_trans(Tween.TRANS_SINE).set_delay(p.d+.3)
  "barras":
   for i in 2:
    var f=franjas[i]
    f.position.y=i*720
    f.size=Vector2(1280,0)
    var t=animar().set_parallel().set_trans(Tween.TRANS_SINE)
    t.tween_property(f,"size:y",72.,.32)
    t.tween_property(f,"position:y",i*648.,.32)
    t.tween_property(f,"size:y",0.,.32).set_delay(p.d-.32)
    t.tween_property(f,"position:y",i*720.,.32).set_delay(p.d-.32)
  "camara":
   var t=animar().set_parallel().set_trans(Tween.TRANS_SINE).set_ease(Tween.EASE_IN_OUT)
   var v=Vector2(p.x,p.y)
   if v.length()>=1.:cam.ensenar(v,4.2/p.zoom)
   t.tween_property(cam,"toma",1. if v.length()>=1. else 0.,p.d)
   if v!=cam.corrimiento:t.tween_property(cam,"corrimiento",v,p.d)
   t.tween_property(cam,"aumento",float(p.zoom),p.d)
  "sonido":audio.sonar(p.clave)
  "sacudida":
   animar().tween_method(func(x):cam.temblor=Vector2(sin(x*50),cos(x*59))*p.fuerza*(1-x),0.,1.,p.d)
  "fundido":
   velo.color=Color(p.color,p.desde)
   animar().tween_property(velo,"color:a",p.hasta,p.d)
  "enfoque":
   enfoque.show()
   animar().tween_method(func(x):enfoque.material.set_shader_parameter("nivel",x),4.,0.,p.d).finished.connect(enfoque.hide)
  "dice":
   frase.text=p.texto
   if p.descifrar:
    animar().tween_method(func(k):
     var s=p.texto.left(k)
     for i in range(k,p.texto.length()):
      s+=" " if p.texto[i]==" " else "ΔΩ◆ϟ"[i%4]
     frase.text=s,0,p.texto.length(),p.d*.67)
   animar().tween_callback(func():frase.text="").set_delay(p.d)

func terminar():
 decorado.caida.stop()
 decorado.efecto={}
 decorado.modulate=Color.WHITE
 decorado.avance=0
 for t in activos:
  if t.is_valid():t.kill()
 activos.clear()
 cam.aumento=1.
 cam.corrimiento=Vector2.ZERO
 cam.temblor=Vector2.ZERO
 cam.toma=0.
 cam.escena=null
 cam.planta=false
 for f in franjas:f.size.y=0
 hide()
 actual={}
 pulsado=0
 siguiente()

func _process(dt):
 if not ocupado:return
 edad+=dt
 if Input.is_key_pressed(KEY_SPACE) or Input.is_mouse_button_pressed(MOUSE_BUTTON_LEFT):
  pulsado+=dt
  ayuda.text="Omitir   %d %%"%min(100,int(pulsado*140))
  if pulsado>=.72:
   terminar()
   return
 elif pulsado>0:
  ayuda.text="Mantén espacio o pulsa sin soltar para omitir"
  pulsado=0
 if grabar and int(edad*10)>cuadro:
  cuadro=int(edad*10)
  var archivo="%s/%s-%04d.jpg"%[OS.get_environment("ARIADNA_FOTOS"),actual.id,cuadro]
  await RenderingServer.frame_post_draw
  get_viewport().get_texture().get_image().save_jpg(archivo,.9)
