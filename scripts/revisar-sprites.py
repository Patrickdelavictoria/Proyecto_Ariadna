"""Audita hojas y genera una lámina de control del taller sin alterar los recursos."""
from pathlib import Path
import json,subprocess,sys
from PIL import Image
root=Path(__file__).resolve().parents[1]
out=root/'media/chibi'
kit=json.loads((out/'kit.json').read_text())
pieces={p['id']:p for p in kit['pieces']}
order={l['key']:i for i,l in enumerate(kit['layers'])}
profiles={**kit['muestras'],**kit['npc']}
assert len(profiles)==70
colors=json.loads(subprocess.check_output(['node','--input-type=module','-e',"""import './public/tonos.js';import fs from 'node:fs'
let k=JSON.parse(fs.readFileSync('media/chibi/kit.json'));
console.log(JSON.stringify(Object.values({...k.muestras,...k.npc}).map(a=>Object.fromEntries(Object.entries(a.colors).map(([ch,c])=>[ch,tonosChibi(c)])))))"""],cwd=root))
def rgb(c):return tuple(bytes.fromhex(c[1:]))+(255,)
def layers(a):
    return sorted([l for p in a['parts'].values() for l in pieces[p]['layers']],key=lambda l:order[l['layer']])
seen=set()
sheet=Image.new('RGBA',(480,336),'#464152')
issues=[]
for i,(name,a) in enumerate(profiles.items()):
    whole=Image.new('RGBA',(144,816))
    for l in layers(a):
        src=Image.open(out/l['file'])
        assert src.size==whole.size
        whole.alpha_composite(src)
    if len(sys.argv)>2:
        dst=Path(sys.argv[2])/('Razas' if i<50 else 'NPC')
        dst.mkdir(parents=True,exist_ok=True)
        swap={rgb(a):rgb(b) for ch,v in colors[i].items() for a,b in zip(kit['palettes'][ch]['presets'][0]['colors'],v)}
        data=whole.get_flattened_data() if hasattr(whole,'get_flattened_data') else whole.getdata()
        ready=whole.copy()
        ready.putdata([swap.get(p,p) for p in data])
        ready.save(dst/(name+'.png'), optimize=True)
    for row in range(17):
        frames=[]
        for col in range(3):
            f=whole.crop((48*col,48*row,48*(col+1),48*(row+1)))
            box=f.getbbox()
            assert box and all(p[3] in (0,255) for _,p in f.getcolors(4096))
            if 0 in box[:2] or 48 in box[2:]:issues.append((name,row+1,col+1))
            frames.append(f.tobytes())
            if row==0 and col==1:
                swap={rgb(a):rgb(b) for ch,v in colors[i].items() for a,b in zip(kit['palettes'][ch]['presets'][0]['colors'],v)}
                f.putdata([swap.get(p,p) for p in (f.get_flattened_data() if hasattr(f,"get_flattened_data") else f.getdata())])
                assert f.tobytes() not in seen,name
                seen.add(f.tobytes())
                sheet.alpha_composite(f,(48*(i%10),48*(i//10)))
        if row<4 and len(set(frames))!=3:issues.append((name,'pasos repetidos',row))
print('Revisadas',len(seen),'composiciones. Bordes o pasos para revisar',len(issues),issues[:8])
assert not issues, issues[:12]
files=list((root/'media/vistas').glob('raza-*.png'))+list((root/'media/npcs').glob('*-retro.png'))
assert len(files)==70
assert len({f.read_bytes() for f in files})==70
for f in files:
    im=Image.open(f)
    assert im.size==(96,96) and im.mode=='RGBA'
    assert len(im.getcolors(256))<=17
    assert all(c[3] in [0,255] for _,c in im.getcolors())
    assert 0 not in im.getbbox() and 96 not in im.getbbox(), f
art=list((out/'taller').glob('*.png'))
assert len(art)==len({f.read_bytes() for f in art}), 'Capas duplicadas'
print('Vistas 96 × 96 distintas con hasta 16 colores opacos:',len(files),'· Capas distintas:',len(art))
sheet.resize((960,672),Image.Resampling.NEAREST).save(sys.argv[1])
