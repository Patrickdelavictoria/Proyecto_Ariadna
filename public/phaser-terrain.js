// Adaptador de presentación. Solo consume el mapa ya filtrado de MapScene.
// No importa la red, la base de datos, el catálogo ni los planos oficiales.
// Tope de la escena (2560 × 1440). Por encima baja la densidad, nunca por debajo de 1:
// subir la niebla a resolución 4K en cada cuadro hacía perder fluidez.
const MAX_PIXELS = 2560*1440;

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
      const texture = this.scene.textures.addCanvas(key, source);
      const image = this.scene.add.image(0, 0, key).setOrigin(0).setDepth(depth);
      this.parts.set(key, { image, source, texture, version:source.version });
    } else {
      const part = this.parts.get(key);
      if (part.version !== source.version) {
        part.texture.refresh();
        part.version = source.version;
      }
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
      const CHUNK = m.chunkSize || 16;
      const across = Math.floor(x1/CHUNK)-Math.floor(x0/CHUNK)+1;
      const down = Math.floor(y1/CHUNK)-Math.floor(y0/CHUNK)+1;
      m._chunkMax = Math.max(24, across*down+12);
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
// los controles, los nombres y el ambiente. Characters (public/phaser-characters.js) es opcional:
// sin esa capa, las fichas se siguen pintando en Canvas. Particles (public/phaser-particles.js) también es opcional. La misma instancia se recupera si el piloto falla.
export function mountTerrain(Phaser, surface, ready, fail, Characters = null, Particles = null) {
  const host = document.createElement("div");
  host.className = "phaserTerrain";
  host.setAttribute("aria-hidden","true");
  host.style.visibility = "hidden";
  surface.el.prepend(host);
  let game, disposed = false, started = false;
  // La escena se dibuja a la densidad de la pantalla, como el lienzo original, hasta MAX_PIXELS.
  // El zoom de la cámara mantiene el mundo en píxeles CSS.
  const size = () => {
    const dpr = Math.min(surface.dpr || 1, Math.max(1, Math.sqrt(MAX_PIXELS/(surface.w*surface.h))));
    return { dpr, width:Math.floor(surface.w*dpr), height:Math.floor(surface.h*dpr) };
  };
  const lost = () => fail(new Error("Se perdió el contexto gráfico."));
  function dispose() {
    if (disposed) return;
    disposed = true;
    game?.canvas?.removeEventListener("webglcontextlost", lost);
    host.remove();
    if (surface.fx) surface.fx = null;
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
      this.characters = Characters ? new Characters(this) : null;
      // Con «reducir movimiento» o sin WebGL (no hay color por partícula) no se crean.
      if (Particles && this.game.renderer.type === Phaser.WEBGL && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
        this.particles = new Particles(this);
        this.particles.surface = surface;
        surface.fx = this.particles;
      }
      this.cameras.main.setOrigin(0).setZoom(size().dpr);
      this.game.canvas.addEventListener("webglcontextlost", lost, {once:true});
    }

    update(time, delta) {
      if (disposed || document.hidden || !surface.el.isConnected) return;
      try {
        if (!surface.data || surface.dm) throw new Error("La vista ya no pertenece al jugador.");
        if (!started) {
          started = true;
          surface.externalLoop(true);
        }
        surface.resize();
        const { dpr, width, height } = size(), cam = this.cameras.main;
        if (this.scale.width !== width || this.scale.height !== height) {
          this.scale.resize(width, height);
          cam.setSize(width, height);
        }
        if (cam.zoom !== dpr) cam.setZoom(dpr);
        surface.t = performance.now();
        surface.draw(surface.t, frame => this.terrain.render(frame), this.characters);
        this.particles?.render(surface, surface.t, delta);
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
      type: Phaser.AUTO, parent: host, width: size().width, height: size().height,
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
