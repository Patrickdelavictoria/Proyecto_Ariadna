// Capa opcional de personajes. Solo pinta las fichas que MapScene.tokenViews ya calculó
// a partir de la vista autorizada; no conoce la red, los permisos ni el catálogo.
// Profundidad: terreno (-1 y 0), efectos y niebla (1) y fichas de atrás hacia delante (2 en adelante).
const UNDER = "efectos";

export class CharacterLayer {
  constructor(scene) {
    this.scene = scene;
    this.parts = new Map();
    this.place = null;
  }

  drop(key) {
    const old = this.parts.get(key);
    if (!old) return;
    old.image.destroy();
    this.scene.textures.remove(key);
    this.parts.delete(key);
  }

  // Imagen asociada a un lienzo. Phaser sube el lienzo al crear la textura.
  make(key, canvas) {
    this.drop(key);
    const texture = this.scene.textures.addCanvas(key, canvas);
    const image = this.scene.add.image(0, 0, key).setOrigin(0);
    const part = { canvas, texture, image };
    this.parts.set(key, part);
    return part;
  }

  // Lienzo donde MapScene pinta efectos, rótulos y niebla. Al ir en una textura propia
  // quedan sobre el terreno y debajo de las fichas, igual que en el motor original.
  under(surface) {
    if (this.place !== surface.data.place) {
      for (const key of [...this.parts.keys()]) if (key !== UNDER) this.drop(key);
      this.place = surface.data.place;
    }
    // La luz es suave. No hace falta subir una textura a resolución de pantalla
    // en cada cuadro. Las fichas y el terreno conservan sus píxeles originales.
    this.dpr = this.scene.cameras.main.zoom;
    const dpr = surface.lightingOnly?.() ? Math.min(.5,480/Math.max(surface.w,surface.h)) : this.dpr;
    const width = Math.floor(surface.w*dpr), height = Math.floor(surface.h*dpr);
    if (this.canvas?.width !== width || this.canvas.height !== height) {
      this.drop(UNDER);
      this.canvas = document.createElement("canvas");
      this.canvas.width = width;
      this.canvas.height = height;
      this.ctx = this.canvas.getContext("2d",{willReadFrequently:true});
    }
    this.viewWidth = surface.w; this.viewHeight = surface.h;
    this.ctx.setTransform(dpr,0,0,dpr,0,0);
    this.ctx.clearRect(0,0,surface.w+1,surface.h+1);
    return this.ctx;
  }

  render(views) {
    // La luz y la cámara cambian en cada cuadro, así que esta textura se sube siempre.
    const under = this.parts.get(UNDER);
    if (under) under.texture.refresh();
    else this.make(UNDER, this.canvas).image.setScrollFactor(0).setDepth(1);
    this.parts.get(UNDER).image.setDisplaySize(this.viewWidth, this.viewHeight);

    const keep = new Set([UNDER]);
    let depth = 2;
    for (const view of views) for (const piece of view.pieces) {
      const key = "ficha/" + this.place + "/" + view.id + "/" + piece.key;
      const image = this.piece(key, piece).setDepth(depth++), f = piece.fit;
      // fit: la ficha se encoge hacia un punto (cae por un agujero) sin volver a pintar su textura.
      if (f) image.setPosition(f.x+(piece.x-f.x)*f.q, f.y+(piece.y-f.y)*f.q).setDisplaySize(image.displayWidth*f.q, image.displayHeight*f.q);
      else image.setPosition(piece.x, piece.y);
      keep.add(key);
    }
    for (const key of [...this.parts.keys()]) if (!keep.has(key)) this.drop(key);
  }

  // Vuelve a pintar la textura solo cuando cambia su huella o su tamaño.
  piece(key, piece) {
    const { x, y, w, h, density } = piece;
    // El margen evita una columna de más por el redondeo de coma flotante.
    const width = Math.max(1, Math.ceil(w*density - 1e-6)), height = Math.max(1, Math.ceil(h*density - 1e-6));
    const stamp = [width,height,density.toFixed(6),piece.stamp()].join("|");
    let part = this.parts.get(key);
    if (part?.stamp !== stamp) {
      const fits = part?.canvas.width === width && part.canvas.height === height;
      const canvas = fits ? part.canvas : document.createElement("canvas");
      if (!fits) { canvas.width = width; canvas.height = height; }
      const ctx = canvas.getContext("2d");
      ctx.setTransform(1,0,0,1,0,0);
      ctx.clearRect(0,0,width,height);
      ctx.setTransform(density,0,0,density,-x*density,-y*density);
      piece.paint(ctx);
      if (fits) part.texture.refresh();
      else part = this.make(key, canvas);
      part.stamp = stamp;
    }
    return part.image.setDisplaySize(width/density, height/density);
  }
}
