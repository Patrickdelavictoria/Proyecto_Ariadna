extends RefCounted
# Una malla compartida por objeto. Cada copia tiene su propia posición y su propio agarre.
# El modelo de un objeto es media/items/3d/<su id del catálogo>.glb: si está, la mochila lo enseña.
const MICELUNARA=51
const ARMAS=[13,MICELUNARA,61,62]
const ESCUDO=58
const LECTURA=[28,34,84,82]
static var mallas={}
static var patron=RegEx.create_from_string("^[A-Za-z0-9_]{1,40}$")
static var patron_pieza=RegEx.create_from_string("^[A-Za-z0-9_-]{1,40}$")
static var tabla=null      # lore/equipo3d.json: dónde va en cada cuerpo lo que se equipa y tiene figura

static func numero(valor):
 # Los identificadores del catálogo especial también pueden ser palabras.
 if valor is float or valor is int:return int(valor) if int(valor)==valor else 0
 return int(valor) if valor is String and valor.is_valid_int() else 0

static func manos(ficha):
 var ids=[0,0]
 var equipo=ficha.get("equip",{})
 for i in 2:
  var uid=equipo.get("mano"+str(i+1))
  if not uid or (i==1 and uid==equipo.get("mano1")):continue
  for it in ficha.get("inv",[]):
   if it.get("uid")==uid:
    ids[i]=numero(it.get("id"))
    break
 return ids

# El nombre del archivo: el id tal cual, sea número o palabra. Nada más que eso llega al disco.
static func clave(valor):
 if valor is float or valor is int:return str(int(valor)) if int(valor)==valor and valor>0 else ""
 if not (valor is String) or patron.search(valor)==null:return ""
 return str(int(valor)) if valor.is_valid_int() else valor

static func cargar(id):
 var k=clave(id)
 return _leer(k,k==str(MICELUNARA)) if k else null

static func carton(abierta):
 return _leer("caja-carton-abierta" if abierta else "caja-carton")

static func equipo():
 if tabla==null:
  var f=FileAccess.open(ProjectSettings.globalize_path("res://../lore/equipo3d.json").simplify_path(),FileAccess.READ)
  var j=JSON.parse_string(f.get_as_text()) if f else null
  tabla=j if j is Dictionary and j.get("objetos") is Dictionary and j.get("personajes") is Dictionary else {"objetos":{},"personajes":{}}
 return tabla

# Una pieza de lo que se lleva puesto o en la mano (media/items/3d/equipo). No es el modelo de la mochila: está hecha a la medida del cuerpo.
static func pieza(k):
 return _leer("equipo/"+k) if k is String and patron_pieza.search(k)!=null else null

# Una fila de la tabla: [pieza, hueso, las tres columnas de su base, su origen desde el hueso en reposo, variante].
static func sitio(f):
 var b=f[2]
 return Transform3D(Basis(Vector3(b[0],b[1],b[2]),Vector3(b[3],b[4],b[5]),Vector3(b[6],b[7],b[8])),Vector3(f[3][0],f[3][1],f[3][2]))

static func es_escudo(id):
 return id==ESCUDO or equipo().objetos.get(clave(id),{}).get("ranura")=="secundaria"

# Lo que alguien lleva en las manos, de lo que la mesa dice que viste: «13@mano1», «117@mano2».
static func de_viste(l):
 var ids=[0,0]
 for x in l if l is Array else []:
  if not (x is String):continue
  var p=x.split("@")
  if p.size()==2 and p[1] in ["mano1","mano2"]:ids[1 if p[1]=="mano2" else 0]=numero(p[0])
 return ids

static func _leer(clave,con_micelio=false):
 if mallas.has(clave):return mallas[clave]
 var ruta=ProjectSettings.globalize_path("res://../media/items/3d/%s.glb"%clave).simplify_path()
 mallas[clave]=null
 if not FileAccess.file_exists(ruta):return null
 var doc=GLTFDocument.new()
 var datos=GLTFState.new()
 if doc.append_from_file(ruta,datos)!=OK:return null
 # No hace falta guardar una escena viva fuera del árbol.
 var lista=datos.get_meshes()
 if lista.size()!=1 or lista[0].mesh==null:return null
 var mesh=lista[0].mesh.get_mesh()
 if mesh==null or mesh.get_surface_count()!=1:return null
 var mat=ShaderMaterial.new()
 mat.shader=preload("res://Objeto3D.gdshader")
 if con_micelio:mat.set_shader_parameter("micelio",true)
 var trazo=ShaderMaterial.new()
 trazo.shader=preload("res://Linea3D.gdshader")
 trazo.set_shader_parameter("grosor",mesh.get_aabb().size.length()*.006)
 mat.next_pass=trazo
 mesh.surface_set_material(0,mat)
 mallas[clave]=mesh
 return mesh

# quien: el archivo de su cuerpo. Lo que tiene su sitio medido en ese cuerpo (lore/equipo3d.json) va ahí; las armas de antes se colocan por la forma de la mano.
static func sujetar(huesos,id,izquierda,quien=""):
 var nombre="mano_izq" if izquierda else "mano_der"
 var h=huesos.find_bone(nombre)
 if h<0:return null
 var fila=null
 for f in equipo().personajes.get(quien,{}).get(clave(id),[]):
  if f.size()>4 and f[4]==("izq" if izquierda else "der") and huesos.find_bone(f[1])>=0:fila=f
 if fila==null and id not in ARMAS and id!=ESCUDO:return null
 var mesh=pieza(fila[0]) if fila else cargar(id)
 if mesh==null:return null
 var soporte=BoneAttachment3D.new()
 huesos.add_child(soporte)
 soporte.bone_name=fila[1] if fila else nombre
 var pieza=MeshInstance3D.new()
 pieza.mesh=mesh
 soporte.add_child(pieza)
 if fila:
  pieza.transform=sitio(fila)
  return soporte
 # Los nueve esqueletos miran a +Z. El antebrazo da la dirección de la palma en reposo.
 var mano=huesos.get_bone_rest(h).origin
 var dedos=mano.normalized()
 var frente=Vector3.BACK
 var lado=dedos.cross(frente).normalized()
 var signo=-1. if izquierda else 1.
 var giro=Basis(dedos,frente,lado)
 if id==ESCUDO:
  # El antebrazo se inclina hacia la cadera. Abrir el escudo aparta el canto del muslo.
  giro=Basis(frente*signo,-dedos,lado*signo)*Basis(Vector3.RIGHT,-.52)*Basis(Vector3.UP,.24*signo)
 elif id in [61,62]:
  giro=Basis(-frente,-dedos,-lado)
 else:
  giro=giro*Basis(Vector3.BACK,.52)*Basis(Vector3.UP,-.56*signo)
 pieza.transform=Transform3D(giro,dedos*clampf(mano.length()*.16,.027,.049))
 return soporte
