#!/bin/sh
# sh haz.sh brando   rehace el proyecto de Blockbench y el .glb desde el codigo.
# Si el .bbmodel se edito a mano, no lo toca. Para rehacerlo de todos modos: PISA=si sh haz.sh brando
cd "$(dirname "$0")" || exit 1
for n in "$@"; do
  node huella.mjs mira "$n" "$PISA" || exit 1
  "/c/Program Files/Blender Foundation/Blender 5.1/blender.exe" --background --factory-startup --python-exit-code 7 --python "$n.py" > ".$n.log" 2>&1; mal=$?
  grep -vE "^Blender 5|^Read|^$|Blender quit" ".$n.log"; rm -f ".$n.log"
  [ "$mal" = 0 ] || { echo "FALLO: $n no se guardo"; exit 1; }
  node huella.mjs guarda "$n"
  node a_glb.mjs "$n"
done
