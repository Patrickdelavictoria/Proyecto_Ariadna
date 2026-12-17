// Importar y exportar niveles para Tiled (https://www.mapeditor.org): los ayudantes hacen el mapa en su computadora
// con las piezas de la mesa y mandan el archivo. Guía para ellos: docs/TILED.md. El servidor vuelve a validar el plano.
const tiled = (() => {
  // Cada pieza tiene un número fijo para siempre, aunque se añadan otras: los suelos del 0 al 61 y los objetos desde el 64.
  const ABC = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789", PROPS_AT = 64, COLS = 16, COUNT = 128, CELL = 48;
  const idOf = (layer, k) => ABC.indexOf(k) + (layer === "props" ? PROPS_AT : 0);
  const pieceOf = id => { const k = ABC[id % PROPS_AT]; return k && id >= 0 && id < COUNT ? { layer: id < PROPS_AT ? "tiles" : "props", k } : null; };
  const FILE = "ariadna-piezas", FLIPS = 0x1fffffff, MAX = 500;
  const prop = (name, value, type = typeof value === "boolean" ? "bool" : "string") => ({ name, type, value });

  function tileset(defs) {
    const tiles = [];
    for (const layer of ["tiles", "props"]) for (const d of defs[layer]) if (d.k !== ".") tiles.push({ id: idOf(layer, d.k), type: layer === "tiles" ? "Suelo" : "Objeto", properties: [prop("pieza", layer === "tiles" ? "suelo:" + d.k : "objeto:" + d.k), prop("nombre", d.name), prop("se_pasa", !!d.walk), prop("deja_ver", !!d.sight)] });
    return { name: FILE, type: "tileset", version: "1.10", tiledversion: "1.11.0", image: FILE + ".png", imagewidth: COLS * CELL, imageheight: COUNT / COLS * CELL, tilewidth: CELL, tileheight: CELL, columns: COLS, tilecount: COUNT, margin: 0, spacing: 0, tiles: tiles.sort((a, b) => a.id - b.id) };
  }
  // map: el nivel como lo ve el DM; codes: número de cada nivel por su id; npcNames: nombre de cada personaje por su id.
  function exportMap(map, codes = {}, npcNames = {}) {
    const n = map.cols * map.rows, layer = (id, name, key) => ({ id, name, type: "tilelayer", x: 0, y: 0, width: map.cols, height: map.rows, opacity: 1, visible: true, data: Array.from({ length: n }, (_, i) => { const k = map[key]?.[i] || "."; return k === "." ? 0 : idOf(key, k) + 1; }) });
    let id = 1;
    const at = (type, o, name, properties) => ({ id: id++, name: name || "", type, x: (o.x + .5) * CELL, y: (o.y + .5) * CELL, width: 0, height: 0, point: true, rotation: 0, visible: true, ...(properties ? { properties } : {}) });
    const objects = [
      ...(map.labels || []).map(l => at("rotulo", l, l.text)),
      ...(map.spawn ? [at("aparicion", map.spawn, "Aquí aparecen")] : []),
      ...(map.doors || []).map(d => at("puerta", d, "", [prop("nivel", String(codes[d.to] ?? "")), prop("cerrada", !!d.locked)])),
      ...(map.tokens || []).filter(t => t.kind === "npc" && !t.sigue || t.kind === "object" && t.container).map(t => t.kind === "npc" ? at("personaje", t, npcNames[t.npc] || t.name) : at("contenedor", t, t.name, [prop("clave", t.container.key)]))
    ];
    return { type: "map", version: "1.10", tiledversion: "1.11.0", orientation: "orthogonal", renderorder: "right-down", infinite: false, compressionlevel: -1, width: map.cols, height: map.rows, tilewidth: CELL, tileheight: CELL, nextlayerid: 4, nextobjectid: id, tilesets: [{ firstgid: 1, source: FILE + ".tsj" }], layers: [layer(1, "Suelos", "tiles"), layer(2, "Objetos", "props"), { id: 3, name: "Detalles", type: "objectgroup", draworder: "topdown", x: 0, y: 0, opacity: 1, visible: true, objects }] };
  }

  // ---------- leer lo que manda el ayudante ----------
  const fail = m => { throw Error(m); };
  // Un .tmx (XML) se pasa a la misma forma que el .tmj (JSON).
  function fromXml(text) {
    const doc = new DOMParser().parseFromString(text, "text/xml"), root = doc.querySelector("map");
    if (!root || doc.querySelector("parsererror")) fail("El archivo .tmx no se puede leer.");
    const num = (e, k) => Number(e.getAttribute(k)) || 0;
    const props = e => [...e.children].filter(c => c.tagName === "properties").flatMap(c => [...c.children]).map(p => ({ name: p.getAttribute("name"), value: p.getAttribute("type") === "bool" ? p.getAttribute("value") === "true" : p.getAttribute("value") ?? p.textContent }));
    const data = e => {
      const enc = e.getAttribute("encoding"), read = x => enc === "csv" ? x.textContent.split(",").map(Number) : enc ? x.textContent.trim() : [...x.children].filter(c => c.tagName === "tile").map(c => num(c, "gid"));
      const chunks = [...e.children].filter(c => c.tagName === "chunk");
      return { encoding: enc || "csv", compression: e.getAttribute("compression") || "", ...(chunks.length ? { chunks: chunks.map(c => ({ x: num(c, "x"), y: num(c, "y"), width: num(c, "width"), height: num(c, "height"), data: read(c) })) } : { data: read(e) }) };
    };
    const layers = e => [...e.children].flatMap(l => l.tagName === "group" ? [{ type: "group", layers: layers(l) }] :
      l.tagName === "layer" ? [{ type: "tilelayer", name: l.getAttribute("name"), width: num(l, "width"), height: num(l, "height"), ...data(l.querySelector("data")) }] :
      l.tagName === "objectgroup" ? [{ type: "objectgroup", objects: [...l.children].filter(o => o.tagName === "object").map(o => ({ name: o.getAttribute("name") || "", type: o.getAttribute("type") || o.getAttribute("class") || "", x: num(o, "x"), y: num(o, "y"), width: num(o, "width"), height: num(o, "height"), gid: num(o, "gid") || undefined, properties: props(o) })) }] : []);
    return { width: num(root, "width"), height: num(root, "height"), tilewidth: num(root, "tilewidth"), tileheight: num(root, "tileheight"), orientation: root.getAttribute("orientation"), infinite: root.getAttribute("infinite") === "1",
      tilesets: [...root.children].filter(c => c.tagName === "tileset").map(t => ({ firstgid: num(t, "firstgid"), source: t.getAttribute("source") || undefined, name: t.getAttribute("name") || "", tiles: [...t.children].filter(c => c.tagName === "tile").map(c => ({ id: num(c, "id"), properties: props(c) })) })), layers: layers(root) };
  }
  async function numbers(data, compression) {
    if (Array.isArray(data)) return data;
    let bytes;
    try { bytes = Uint8Array.from(atob(String(data).trim()), c => c.charCodeAt(0)); } catch { fail("Una capa del archivo está dañada."); }
    if (compression) {
      const kind = { zlib: "deflate", gzip: "gzip" }[compression] || fail("La capa está comprimida con " + compression + ". En Tiled, elige «CSV» en Mapa → Propiedades → Formato de capa.");
      bytes = new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream(kind))).arrayBuffer());
    }
    return [...new Uint32Array(bytes.buffer.slice(0, bytes.length & ~3))];
  }
  // Devuelve { plan, notes }: el plano listo para el servidor y lo que se dejó fuera.
  async function importMap(text, defs) {
    let m;
    if (/^\s*</.test(text)) m = fromXml(text);
    else { try { m = JSON.parse(text); } catch { fail("El archivo no es un mapa de Tiled (.tmj o .tmx)."); } }
    if (!m || !Array.isArray(m.layers) || !Array.isArray(m.tilesets)) fail("El archivo no es un mapa de Tiled. Guárdalo como .tmj o .tmx.");
    if (m.orientation && m.orientation !== "orthogonal") fail("El mapa tiene que ser «Ortogonal».");
    const valid = { tiles: new Set(defs.tiles.map(d => d.k)), props: new Set(defs.props.map(d => d.k)) }, flat = list => list.flatMap(l => l.type === "group" ? flat(l.layers || []) : [l]), layers = flat(m.layers).filter(l => l.visible !== false);
    // Qué pieza es cada número: por la propiedad «pieza» o, si el archivo solo nombra la plantilla, por su número fijo.
    const sets = m.tilesets.map(t => ({ ...t, own: (t.source || t.name || "").includes(FILE), by: new Map((t.tiles || []).map(x => [x.id, /^(suelo|objeto):(.)$/.exec((x.properties || []).find(p => p.name === "pieza")?.value || "")])) })).sort((a, b) => b.firstgid - a.firstgid);
    const piece = raw => {
      const gid = raw & FLIPS, t = sets.find(s => gid >= s.firstgid);
      if (!t) return null;
      const id = gid - t.firstgid, tag = t.by.get(id), p = tag ? { layer: tag[1] === "suelo" ? "tiles" : "props", k: tag[2] } : t.own ? pieceOf(id) : null;
      return p && valid[p.layer].has(p.k) ? p : null;
    };
    const cells = [];
    for (const l of layers) if (l.type === "tilelayer") for (const c of l.chunks || [{ x: l.x || 0, y: l.y || 0, width: l.width, height: l.height, data: l.data }]) {
      const data = await numbers(c.data, l.compression);
      for (let i = 0; i < data.length; i++) if (data[i] & FLIPS) cells.push([c.x + i % c.width, c.y + Math.floor(i / c.width), data[i]]);
    }
    if (!cells.length) fail("El mapa está vacío: no hay ninguna pieza puesta.");
    // Un mapa infinito se recorta a lo que tiene dibujado.
    let ox = 0, oy = 0, cols = m.width, rows = m.height;
    if (m.infinite) {
      ox = oy = Infinity; let mx = -Infinity, my = -Infinity;
      for (const [x, y] of cells) { ox = Math.min(ox, x); oy = Math.min(oy, y); mx = Math.max(mx, x); my = Math.max(my, y); }
      cols = Math.max(6, mx - ox + 1); rows = Math.max(4, my - oy + 1);
    }
    if (!(cols >= 6 && rows >= 4 && cols <= MAX && rows <= MAX)) fail("El mapa mide " + cols + " × " + rows + ". Tiene que ir de 6 × 4 a " + MAX + " × " + MAX + " casillas.");
    const out = { tiles: Array(cols * rows).fill("."), props: Array(cols * rows).fill(".") }, inside = (x, y) => x >= 0 && y >= 0 && x < cols && y < rows;
    let odd = 0;
    for (const [x, y, gid] of cells) { const p = piece(gid); if (!p) odd++; else if (inside(x - ox, y - oy)) out[p.layer][(y - oy) * cols + x - ox] = p.k; }
    if (odd === cells.length) fail("Las piezas del mapa no son las de la mesa. Usa la plantilla «" + FILE + "» del paquete para Tiled.");
    const plan = { cols, rows, tiles: out.tiles.join(""), props: out.props.join(""), labels: [], doors: [], tokens: [], spawn: null }, notes = [];
    if (odd) notes.push(odd + " casilla" + (odd === 1 ? "" : "s") + " con piezas que no son de la mesa quedaron vacías.");
    let lost = 0;
    for (const l of layers) if (l.type === "objectgroup") for (const o of l.objects || []) {
      const x = Math.floor((o.x + (o.width || 0) / 2) / m.tilewidth) - ox, y = Math.floor((o.y + (o.gid ? -1 : 1) * (o.height || 0) / 2) / m.tileheight) - oy, get = k => (o.properties || []).find(p => p.name === k)?.value;
      const kind = String(o.type || o.class || "").trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, ""), name = String(o.name || o.text?.text || "").trim();
      if (!inside(x, y)) { lost++; continue; }
      if (kind === "aparicion") plan.spawn = { x, y };
      else if (kind === "puerta") plan.doors.push({ x, y, code: String(get("nivel") ?? "").trim(), locked: get("cerrada") === true || get("cerrada") === "true" });
      else if (kind === "personaje" && name) plan.tokens.push({ npc: name, x, y });
      else if (kind === "contenedor") plan.tokens.push({ container: String(get("clave") || name), x, y });
      else if (name) plan.labels.push({ x, y, text: name.slice(0, 60) });
      else lost++;
    }
    if (lost) notes.push(lost + " detalle" + (lost === 1 ? "" : "s") + " sin nombre o fuera del mapa no se usaron.");
    return { plan, notes };
  }

  // ---------- archivos ----------
  // Zip sin comprimir: basta para juntar los cuatro archivos del paquete sin añadir librerías.
  const CRC = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ n >>> 1 : n >>> 1; return n; });
  function zip(files) {
    const parts = [], dir = [], enc = new TextEncoder();
    let at = 0, size = 0;
    for (const [name, body] of files) {
      const data = typeof body === "string" ? enc.encode(body) : body, title = enc.encode(name);
      let crc = -1;
      for (const b of data) crc = CRC[(crc ^ b) & 255] ^ crc >>> 8;
      const head = central => { const b = new DataView(new ArrayBuffer(central ? 46 : 30)), o = central ? 2 : 0; b.setUint32(0, central ? 0x02014b50 : 0x04034b50, true); if (central) b.setUint16(4, 20, true); b.setUint16(4 + o, 20, true); b.setUint16(6 + o, 0x800, true); b.setUint16(12 + o, 0x21, true); b.setUint32(14 + o, ~crc >>> 0, true); b.setUint32(18 + o, data.length, true); b.setUint32(22 + o, data.length, true); b.setUint16(26 + o, title.length, true); if (central) b.setUint32(42, at, true); return new Uint8Array(b.buffer); };
      const c = head(true);
      dir.push(c, title); size += c.length + title.length;
      const h = head(false);
      parts.push(h, title, data); at += h.length + title.length + data.length;
    }
    const end = new DataView(new ArrayBuffer(22));
    end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true); end.setUint32(12, size, true); end.setUint32(16, at, true);
    return new Blob([...parts, ...dir, new Uint8Array(end.buffer)], { type: "application/zip" });
  }
  async function sheetPng(defs) {
    const el = document.createElement("canvas"); el.width = COLS * CELL; el.height = COUNT / COLS * CELL;
    const g = el.getContext("2d"); g.imageSmoothingEnabled = false;
    for (const layer of ["tiles", "props"]) for (const d of defs[layer]) if (d.k !== ".") {
      const id = idOf(layer, d.k), x = id % COLS * CELL, y = Math.floor(id / COLS) * CELL;
      g.drawImage(layer === "props" ? propImg(d.k) : d.wall ? wallImg(d.k, 1, 1, 15, true) : tileImg(d.k, 1, 1), x, y, CELL, CELL);
    }
    return new Uint8Array(await (await new Promise(done => el.toBlob(done, "image/png"))).arrayBuffer());
  }
  const README = `Mapas para la mesa

1. Instala Tiled (gratis): https://www.mapeditor.org
2. Descomprime esta carpeta y abre «mapa.tmj» con Tiled. No separes los archivos.
3. Pinta con las piezas de «ariadna-piezas»: los suelos y las paredes en la capa «Suelos», y los muebles en «Objetos».
   Para cambiar el tamaño: Mapa > Redimensionar mapa (hasta 500 x 500 casillas).
4. En la capa «Detalles» puedes insertar puntos. Escribe en «Clase» lo que es:
   rotulo       el nombre es el texto que se lee en el suelo
   aparicion    donde aparecen quienes llegan al nivel
   puerta       propiedades: nivel (el numero del nivel al que lleva) y cerrada
   personaje    el nombre de un personaje que ya exista en la mesa
   contenedor   propiedad: clave (copia uno de los que ya vienen)
5. Guarda y manda solo «mapa.tmj». Quien dirige lo carga en Mapa > Construir el nivel > Importar de Tiled.
`;
  const save = (blob, name) => { const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); };
  async function download(map, codes, npcNames, label) {
    save(zip([["mapa.tmj", JSON.stringify(exportMap(map, codes, npcNames))], [FILE + ".tsj", JSON.stringify(tileset(map.defs))], [FILE + ".png", await sheetPng(map.defs)], ["LEEME.txt", README]]), "nivel-" + label + "-tiled.zip");
  }
  return { exportMap, importMap, tileset, download, zip };
})();

// ---------- botones del constructor ----------
function tiledDownload(){
 const codes=Object.fromEntries(places.map(p=>[p.id,p.code])),names=Object.fromEntries(npcs.map(n=>[n.id,n.name]))
 return tiled.download(worldMap,codes,names,String(placeOf(worldMap.place)?.code??worldMap.place).replace(/[^\w-]+/g,'-'))
}
async function tiledUpload(input){
 const file=input.files[0],place=worldMap?.place;input.value='';if(!file)return
 const say=t=>{if($('tiledState'))$('tiledState').textContent=t}
 try{
  say('Leyendo '+file.name+'…')
  const{plan,notes}=await tiled.importMap(await file.text(),worldMap.defs)
  const bad=[...new Set(plan.doors.filter(d=>d.code&&!places.some(p=>String(p.code)===d.code)).map(d=>d.code))],who=plan.tokens.filter(t=>t.npc&&!npcs.some(n=>n.name.toLowerCase()===t.npc.toLowerCase())).map(t=>t.npc)
  if(bad.length)notes.push('No existe el nivel '+bad.join(', ')+': esas puertas quedan sin destino.')
  if(who.length)notes.push('No existe el personaje '+who.join(', ')+'.')
  const used=/[^.]/.test((worldMap.tiles||'')+(worldMap.props||''))
  if(!confirm('Mapa de '+plan.cols+' × '+plan.rows+' casillas'+(plan.labels.length?', '+plan.labels.length+' rótulos':'')+(plan.doors.length?', '+plan.doors.length+' puertas':'')+'.'+(notes.length?'\n\nAviso: '+notes.join(' '):'')+'\n\n¿Ponerlo en este nivel? Reemplaza lo construido y lo cubre con niebla.'+(used?' Antes se descarga una copia de lo que hay ahora.':''))){say('');return}
  if(used)await tiledDownload()
  if(worldMap?.place!==place)throw Error('Cambiaste de nivel. Vuelve a importar el archivo.')
  say('Guardando…')
  await mesa({kind:'map',op:'import',place,plan})
  mapBuilt='';await sync();say('Mapa importado.'+(notes.length?' '+notes.join(' '):''))
 }catch(e){say(e.name==='TimeoutError'?'Sin respuesta. Vuelve a intentarlo.':e.message)}
}
