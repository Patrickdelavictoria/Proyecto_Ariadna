extends SceneTree
# godot --headless --path godot --script ../test/ropa-3d.gd
# Cuerpo y ropa separados: cada modelo trae su cuerpo base por trozos y su ropa por prendas, y Personaje3D cose lo que se ve.
const P=preload("res://Personaje3D.gd")

func _initialize():
 probar.call_deferred()

func puntos(malla):
 var n=0
 for i in malla.get_surface_count():n+=malla.surface_get_arrays(i)[Mesh.ARRAY_VERTEX].size()
 return n

func de_partes(h,nombres):
 var n=0
 for k in nombres:
  for t in h.partes.get(k,[]):n+=t[1][Mesh.ARRAY_VERTEX].size()
 return n

func sano(malla,uniones):
 for i in malla.get_surface_count():
  var a=malla.surface_get_arrays(i)
  for p in a[Mesh.ARRAY_VERTEX]:
   if not p.is_finite() or p.length()>6.:return false
  for b in a[Mesh.ARRAY_BONES]:
   if b<0 or b>=uniones:return false
 return true

func probar():
 var carpeta=ProjectSettings.globalize_path("res://").path_join("../media/3d").simplify_path()
 var ropa=JSON.parse_string(FileAccess.get_file_as_string(carpeta.path_join("../../lore/ropa.json").simplify_path())).personajes
 var gente={}
 for f in DirAccess.get_files_at(carpeta):
  if f.get_extension()!="glb":continue
  var quien=f.get_basename()
  var n=P.new()
  root.add_child(n)
  assert(n.poner(carpeta.path_join(f)),quien+" no abre")
  gente[quien]=n
  var h=P.hechuras[n.archivo]
  # El archivo trae el cuerpo, el cuerpo base por trozos y cada prenda de la tabla.
  assert(h.partes.has("cuerpo") and h.partes.has("maniqui_torso") and h.partes.has("maniqui_cintura") and h.partes.has("maniqui_cadera"),quien+" sin cuerpo base")
  for lado in ["_izq","_der"]:
   for t in ["brazo","muslo","pierna","tobillo","pie"]:assert(h.partes.has("maniqui_"+t+lado),quien+" sin "+t+lado)
  assert(ropa.has(quien),quien+" no está en lore/ropa.json")
  for p in ropa[quien].prendas:
   assert(h.partes.has(p.id) and h.ropa.has(p.id),quien+" no trae "+p.id)
   assert(h.ropa[p.id].ranura==p.ranura and P.prenda(p.id).de==quien)
   for t in h.ropa[p.id].tapa:assert(h.partes.has("maniqui_"+t) or ropa[quien].get("sin",[]).any(func(s):return t.begins_with(s)),p.id+" tapa «"+t+"», que no existe")
   assert(h.partes.has("piel_"+p.id)==p.has("piel") and h.ropa[p.id].has("piel")==p.has("piel"),p.id+": su piel no es la de la tabla")
  assert(h.ropa.size()==ropa[quien].prendas.size())
  # De origen se ve el cuerpo, toda su ropa y solo los trozos que ninguna prenda tapa: una sola malla.
  var origen=P.a_la_vista(h,h.ropa.keys(),{})
  # La piel que alguien enseña con una prenda va en lugar de esos trozos del cuerpo base.
  for id in h.ropa:
   for t in h.ropa[id].get("piel",[]):assert("piel_"+id in origen and not ("maniqui_"+t in origen),id+": su piel y el cuerpo base se enciman en "+t)
  assert(n.figura.mesh.get_surface_count()==h.pinturas.size())
  assert(puntos(n.figura.mesh)==de_partes(h,origen))
  assert(sano(n.figura.mesh,h.piel.get_bind_count()))
  assert(modelos_sueltos(n)==1,quien+" debería dibujarse como una sola malla")
  n.vestir(null)
  n.vestir([])
  n.vestir(["no_existe",7,"bag"])
  assert(n.puesto==[] and puntos(n.figura.mesh)==de_partes(h,origen))
  # Equipar lo que ya traía no cambia nada.
  n.vestir(h.ropa.keys())
  assert(puntos(n.figura.mesh)==de_partes(h,origen))
  # El cuerpo base entero mide lo que sus trozos.
  var base=P.coser(h,P.a_la_vista(h,[],{}))
  assert(puntos(base)==de_partes(h,h.partes.keys().filter(func(k):return k=="cuerpo" or k.begins_with("maniqui_"))))
 assert(gente.size()>=9)

 # Una prenda de otro: ocupa su ranura, quita la de origen y se ajusta a los huesos de quien la lleva.
 var dranx=gente["dranx"]
 var h=P.hechuras[dranx.archivo]
 var de_origen=puntos(dranx.figura.mesh)
 dranx.vestir(["boina_de_vincere"])
 assert(dranx.puesto==["boina_de_vincere"])
 var sin_capucha=h.ropa.keys().filter(func(k):return k!="capucha_de_dranx")
 var boina=P.hechuras[gente["vincere"].archivo]
 assert(puntos(dranx.figura.mesh)==de_partes(h,P.a_la_vista(h,sin_capucha,{}))+de_partes(boina,["boina_de_vincere"]))
 assert(dranx.figura.mesh.get_surface_count()==h.pinturas.size()+1,"la boina trae la pintura de su modelo")
 assert(sano(dranx.figura.mesh,h.piel.get_bind_count()))
 dranx.marcar(.8,0.,0.)
 dranx.vestir(["boina_de_vincere","tenis_de_caldemora"])
 assert(sano(dranx.figura.mesh,h.piel.get_bind_count()))
 dranx.vestir([])
 assert(puntos(dranx.figura.mesh)==de_origen)

 # Lo que va en la cabeza se ajusta a la cara de quien lo lleva: los lentes de Sebastián, que tiene la cara más angosta, quedan delante de los ojos de Dranx y a su ancho.
 var ojo=(h.huesos.get_bone_global_rest(h.huesos.find_bone("parpado_izq")).origin+h.huesos.get_bone_global_rest(h.huesos.find_bone("parpado2_izq")).origin)/2.
 var lentes=caja(P.ajena(h,"lentes_de_sebastian",dranx.archivo.get_base_dir().path_join("sebastian.glb")))
 assert(lentes!=null and lentes.end.z>ojo.z+.01 and lentes.position.y<ojo.y and lentes.end.y>ojo.y,"los lentes de Sebastián no quedan delante de los ojos de Dranx")
 assert(lentes.end.x>absf(ojo.x)+.02 and lentes.position.x<-absf(ojo.x)-.02,"los lentes de Sebastián le quedan angostos a Dranx")
 var gorro=caja(P.ajena(h,"boina_de_vincere",dranx.archivo.get_base_dir().path_join("vincere.glb")))
 assert(gorro.position.y>ojo.y and gorro.size.x>h.cabeza.ancho*2.,"la boina de Vincere no le queda a Dranx por encima de los ojos")
 for quien in gente:assert(P.hechuras[gente[quien].archivo].get("cabeza")!=null,quien+" no dice dónde tiene la cara")

 # La piel no pasa con la prenda: del abrigo de Brando a Dranx le llega la tela, y debajo se le ve su propio torso.
 var brando=gente["brando"]
 var hb=P.hechuras[brando.archivo]
 assert(hb.partes.has("piel_abrigo_de_brando") and hb.ropa["abrigo_de_brando"].piel.has("torso"))
 dranx.vestir(["abrigo_de_brando"])
 var tela={}
 for t in hb.ropa["abrigo_de_brando"].tapa:tela[t]=true
 var con_abrigo=P.a_la_vista(h,h.ropa.keys().filter(func(k):return k!="sudadera_de_dranx"),tela)
 assert("maniqui_torso" in con_abrigo and not ("maniqui_brazo_izq" in con_abrigo))
 assert(puntos(dranx.figura.mesh)==de_partes(h,con_abrigo)+de_partes(hb,["abrigo_de_brando"]),"a Dranx le llega algo más que la tela del abrigo de Brando")
 dranx.vestir([])
 # Y si Brando se cambia el abrigo, se queda con el torso liso de todos.
 brando.vestir(["chaqueta_de_vincere"])
 var sin_abrigo=P.a_la_vista(hb,hb.ropa.keys().filter(func(k):return k!="abrigo_de_brando"),{})
 assert(not ("piel_abrigo_de_brando" in sin_abrigo))
 assert(puntos(brando.figura.mesh)==de_partes(hb,P.a_la_vista(hb,hb.ropa.keys().filter(func(k):return k!="abrigo_de_brando"),{"torso":true,"brazo_izq":true,"brazo_der":true,"antebrazo_izq":true,"antebrazo_der":true}))+de_partes(P.hechuras[gente["vincere"].archivo],["chaqueta_de_vincere"]))
 brando.vestir([])

 # Donde caben varias cosas, lo de origen se queda mientras haya sitio: la bufanda de Vincere y la cadena de Alice son talismanes.
 var vincere=gente["vincere"]
 var hv=P.hechuras[vincere.archivo]
 var antes=puntos(vincere.figura.mesh)
 vincere.vestir(["cadena_de_alice"])
 assert(puntos(vincere.figura.mesh)==antes+de_partes(P.hechuras[gente["alice"].archivo],["cadena_de_alice"]))
 # Lo que tapa una prenda ajena también esconde el cuerpo base: las botas de Alice tapan pie y tobillo.
 var caldemora=gente["caldemora"]
 var hc=P.hechuras[caldemora.archivo]
 caldemora.vestir(["botas_de_alice"])
 var sin_tenis=hc.ropa.keys().filter(func(k):return k!="tenis_de_caldemora")
 assert(puntos(caldemora.figura.mesh)==de_partes(hc,P.a_la_vista(hc,sin_tenis,{"tobillo_izq":true,"tobillo_der":true,"pie_izq":true,"pie_der":true}))+de_partes(P.hechuras[gente["alice"].archivo],["botas_de_alice"]))
 # Dos del mismo modelo comparten las mallas cosidas.
 var otro=P.new()
 root.add_child(otro)
 otro.poner(vincere.archivo)
 otro.vestir(["cadena_de_alice"])
 assert(otro.figura.mesh==vincere.figura.mesh)
 otro.vestir([])
 assert(otro.figura.mesh!=vincere.figura.mesh)
 for n in gente.values():n.free()
 otro.free()
 P.soltar()
 print("ropa-3d: bien")
 quit()

func modelos_sueltos(n):return n.modelo.find_children("*","MeshInstance3D",true,false).size()

# La caja que ocupa una prenda ajena ya ajustada a quien la lleva.
func caja(tramos):
 var c=null
 for t in tramos:
  for p in t[1][Mesh.ARRAY_VERTEX]:c=AABB(p,Vector3.ZERO) if c==null else c.expand(p)
 return c
