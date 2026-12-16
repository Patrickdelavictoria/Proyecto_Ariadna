// Adaptador de presentación. Solo consume el mapa ya filtrado de MapScene.
// No importa la red, la base de datos, el catálogo ni los planos oficiales.
const CHUNK = 16; // Mismo tamaño que MapScene.chunk y drawCached.

export class TerrainLayer {
  constructor(scene, surface) {
    this.scene = scene;
    this.surface = surface;
    this.parts = new Map();
    this.backdrop = null;
  }

  drop(key) {
    const old = this.parts.get(key);
    if (!old) return;
    old.image.destroy();
    this.scene.textures.remove(key);
    this.parts.delete(key);
  }

  put(key, source, x, y, width, height, depth) {
    if (this.parts.get(key)?.source !== source) {
      this.drop(key);
      this.scene.textures.addCanvas(key, source);
      const image = this.scene.add.image(0, 0, key).setOrigin(0).setDepth(depth);
      this.parts.set(key, { image, source });
    }
    this.parts.get(key).image.setPosition(x, y).setDisplaySize(width, height);
  }

  // Proyectar la ilustración sin crear una textura del tamaño del mundo.
  cover(img, width, height) {
    const aspect = width / height;
    if (this.backdrop?.img === img && this.backdrop.aspect === aspect) return this.backdrop.source;
    const w = Math.min(img.naturalWidth, img.naturalHeight * aspect);
    const h = Math.min(img.naturalHeight, img.naturalWidth / aspect);
    const source = document.createElement("canvas");
    source.width = Math.max(1, Math.round(w));
    source.height = Math.max(1, Math.round(h));
    source.getContext("2d").drawImage(img, (img.naturalWidth-w)/2, (img.naturalHeight-h)/2, w, h, 0, 0, source.width, source.height);
    this.backdrop = { img, aspect, source };
    return source;
  }

  render({s, img, W, H, x0, y0, x1, y1}) {
    const m = this.surface;
    const cam = this.scene.cameras.main;
    // Coordenadas en píxeles CSS, igual que cellAt() y la capa de niebla.
    cam.setScroll(Math.round(m.cam.x), Math.round(m.cam.y));
    const keep = new Set();
    if (img) {
      this.put("fondo", this.cover(img, W, H), 0, 0, W, H, -1);
      keep.add("fondo");
    } else this.backdrop = null;

    if (m.data.tiles || m.data.props) {
      for (let cy=Math.floor(y0/CHUNK); cy<=Math.floor(y1/CHUNK); cy++) {
        for (let cx=Math.floor(x0/CHUNK); cx<=Math.floor(x1/CHUNK); cx++) {
          const key = "bloque-" + cx + "-" + cy;
          const block = m.chunk(cx,cy,s);
          this.put(key, block, cx*CHUNK*s, cy*CHUNK*s, block.cells[0]*s, block.cells[1]*s, 0);
          keep.add(key);
        }
      }
    }
    for (const key of this.parts.keys()) if (!keep.has(key)) this.drop(key);
  }
}

// Phaser controla el reloj y la cámara del terreno. MapScene conserva la interpolación,
// los controles y la capa superior. La misma instancia se recupera si el piloto falla.
export function mountTerrain(Phaser, surface, ready, fail) {
  const host = document.createElement("div");
  host.className = "phaserTerrain";
  host.setAttribute("aria-hidden","true");
  host.style.visibility = "hidden";
  surface.el.prepend(host);
  let game, disposed = false, started = false;
  const lost = () => fail(new Error("Se perdió el contexto gráfico."));
  function dispose() {
    if (disposed) return;
    disposed = true;
    game?.canvas?.removeEventListener("webglcontextlost", lost);
    host.remove();
    if (started) {
      surface.externalLoop(false);
      surface.w = 0; // Restablecer también la transformación del contexto si falló un cuadro.
      surface.resize();
    }
    game?.destroy(true);
  }

  class Exploration extends Phaser.Scene {
    constructor() { super("Exploracion"); }

    create() {
      if (disposed) return;
      this.terrain = new TerrainLayer(this, surface);
      this.game.canvas.addEventListener("webglcontextlost", lost, {once:true});
    }

    update() {
      if (disposed || document.hidden || !surface.el.isConnected) return;
      try {
        if (!surface.data || surface.dm) throw new Error("La vista ya no pertenece al jugador.");
        if (!started) {
          started = true;
          surface.externalLoop(true);
        }
        surface.resize();
        if (this.scale.width !== surface.w || this.scale.height !== surface.h) {
          this.scale.resize(surface.w, surface.h);
          this.cameras.main.setSize(surface.w, surface.h);
        }
        surface.t = performance.now();
        surface.draw(surface.t, frame => this.terrain.render(frame));
        if (host.style.visibility === "hidden") {
          host.style.visibility = "visible";
          ready(this.game.renderer.type === Phaser.WEBGL ? "WebGL" : "Canvas");
        }
      } catch (error) {
        host.style.visibility = "hidden";
        queueMicrotask(() => { if (!disposed) fail(error); });
      }
    }
  }

  try {
    surface.resize();
    game = new Phaser.Game({
      type: Phaser.AUTO, parent: host, width: surface.w, height: surface.h,
      scale: { mode: Phaser.Scale.NONE }, backgroundColor: "#090911",
      input: false, audio: { noAudio:true }, autoFocus:false,
      banner:false, pixelArt:true, roundPixels:true, scene: Exploration
    });
  } catch (error) {
    dispose();
    throw error;
  }
  return dispose;
}
