#!/usr/bin/env python3
"""Importa el lore del proyecto de Maple (maplehugs/backrooms-rpg) a Ariadna.

Uso único (ya se ejecutó; el resultado está en lore/):
    python3 scripts/importar-maple.py RUTA/backrooms-rpg

Lee data/state.json (la partida curada: fórmulas, reglas, bestiario, objetos,
recetas y los 12 personajes) y copia sus imágenes reducidas a WebP en lore/img.
El material original de Discord (discord-import/, ~650 MB) no se copia.
Requiere Pillow.
"""
import json, re, sys, subprocess
from pathlib import Path
from PIL import Image

src = Path(sys.argv[1])
root = Path(__file__).resolve().parent.parent
out_img = root / "lore" / "img"
out_img.mkdir(parents=True, exist_ok=True)
state = json.loads((src / "data" / "state.json").read_text(encoding="utf-8"))
catalog = {r["id"]: r for r in json.loads((root / "src" / "catalog.json").read_text(encoding="utf-8"))["races"]}
places = {64: 1, 65: 4, 66: 2}  # niveles de Maple -> niveles de Ariadna (El Lobby, Sistema de cuevas, Oficinas)
done = {}


def image(path, size=512):
    """'/uploads/abc.png' -> 'abc.webp' (reducida); '' si no hay imagen."""
    m = re.fullmatch(r"/uploads/([0-9a-f]{32})\.\w+", path or "")
    if not m:
        return ""
    name = m.group(1)[:16] + ".webp"
    if name not in done:
        im = Image.open(src / "data" / path.lstrip("/").replace("uploads", "uploads", 1))
        im = im.convert("RGBA" if im.mode in ("RGBA", "LA", "P") else "RGB")
        im.thumbnail((size, size), Image.LANCZOS)
        im.save(out_img / name, "WEBP", quality=78, method=6)
        done[name] = True
    return name


def fix(obj):
    """Cambia recursivamente cualquier campo img de /uploads/... al nombre local."""
    if isinstance(obj, list):
        return [fix(x) for x in obj]
    if isinstance(obj, dict):
        return {k: (image(v) if k == "img" else fix(v)) for k, v in obj.items()}
    return obj


chars = []
for c in state["chars"]:
    tirada = re.search(r"tirada\)?:\s*(\d+)", c.get("notas", ""))
    sugerida = None
    if not c.get("raza") and tirada:
        race = catalog.get("raza_%02d" % int(tirada.group(1)))
        sugerida = race and race["name"]
    keep = ["id", "name", "jugador", "img", "raza", "raiz", "clases", "faccion", "desc", "rasgos", "secuelas", "aliados", "notas",
            "res", "deb", "inm", "nivel", "xp", "xpMax", "dinero", "dadosEsq", "stats", "bonos", "abilities", "abEquip", "inv", "equip", "recetas", "cur"]
    x = fix({k: c.get(k) for k in keep})
    x["cur"] = {k: c["cur"][k] for k in ("pv", "pma", "pe")}
    x["place"] = places.get(c.get("nivelId"))
    x["razaSugerida"] = sugerida
    chars.append(x)

commit = subprocess.run(["git", "-C", str(src), "rev-parse", "--short", "HEAD"], capture_output=True, text=True).stdout.strip()
lore = {
    "version": 1,
    "source": "maplehugs/backrooms-rpg@" + commit,
    "formulas": state["formulas"],
    "rules": state["rules"],
    "items": fix(state["items"]),
    "creatures": fix(state["bestiary"]),
    "recipes": state["recipes"],
    "characters": chars,
}
(root / "lore" / "maple.json").write_text(json.dumps(lore, ensure_ascii=False, indent=1), encoding="utf-8")
print(len(done), "imágenes,", len(lore["items"]), "objetos,", len(lore["creatures"]), "criaturas,", len(chars), "personajes")
