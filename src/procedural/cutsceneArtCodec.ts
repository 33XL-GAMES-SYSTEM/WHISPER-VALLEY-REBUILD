import Phaser from 'phaser';

/**
 * Reusable high-definition procedural cutscene canvas synthesizer.
 * Decodes compact 256-color indexed deflate-raw streams into crisp native
 * pixel-art canvases upscaled by an exact integer factor (NEAREST) with
 * optional procedural micro-detail post-passes (zero blur, zero PNG fetch).
 */
export interface ProceduralCutsceneArtDef {
  readonly key: string;
  readonly baseWidth: number;
  readonly baseHeight: number;
  readonly scale: number;
  readonly palette: readonly number[];
  readonly deflateBase64: string;
  readonly postDraw?: (ctx: CanvasRenderingContext2D, width: number, height: number) => void;
}

function decodeBase64(b64: string): Uint8Array {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function inflateRawBytes(compressed: Uint8Array): Promise<Uint8Array> {
  const ds = new DecompressionStream('deflate-raw');
  const writer = ds.writable.getWriter();
  const writePromise = writer.write(new Uint8Array(compressed)).then(() => writer.close());

  const chunks: Uint8Array[] = [];
  let total = 0;
  const reader = ds.readable.getReader();
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    if (value) {
      chunks.push(value);
      total += value.byteLength;
    }
  }
  await writePromise;

  const out = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return out;
}

export async function buildProceduralCutsceneCanvas(
  def: ProceduralCutsceneArtDef
): Promise<HTMLCanvasElement> {
  const compressed = decodeBase64(def.deflateBase64);
  const indices = await inflateRawBytes(compressed);

  const baseCanvas = document.createElement('canvas');
  baseCanvas.width = def.baseWidth;
  baseCanvas.height = def.baseHeight;
  const bCtx = baseCanvas.getContext('2d');

  if (bCtx) {
    const img = bCtx.createImageData(def.baseWidth, def.baseHeight);
    const pixels32 = new Uint32Array(img.data.buffer);
    const lut = new Uint32Array(def.palette.length);
    for (let i = 0; i < def.palette.length; i++) {
      const rgb = def.palette[i];
      const r = (rgb >> 16) & 0xff;
      const g = (rgb >> 8) & 0xff;
      const b = rgb & 0xff;
      lut[i] = (0xff << 24) | (b << 16) | (g << 8) | r;
    }
    const len = Math.min(indices.length, pixels32.length);
    for (let i = 0; i < len; i++) {
      pixels32[i] = lut[indices[i]];
    }
    bCtx.putImageData(img, 0, 0);
  }

  const outW = def.baseWidth * def.scale;
  const outH = def.baseHeight * def.scale;
  const canvas = document.createElement('canvas');
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(baseCanvas, 0, 0, outW, outH);

  if (def.postDraw) {
    def.postDraw(ctx, outW, outH);
  }

  return canvas;
}

const pendingRegistrations = new Map<string, Promise<void>>();

/**
 * Asynchronously synthesizes and registers a procedural cutscene texture into
 * Phaser's global TextureManager (safe to await multiple times).
 */
export function ensureProceduralCutsceneArt(
  scene: Phaser.Scene,
  def: ProceduralCutsceneArtDef
): Promise<void> {
  if (scene.textures.exists(def.key)) {
    return Promise.resolve();
  }
  let pending = pendingRegistrations.get(def.key);
  if (!pending) {
    pending = buildProceduralCutsceneCanvas(def)
      .then((canvas) => {
        if (!scene.textures.exists(def.key)) {
          const tex = scene.textures.addCanvas(def.key, canvas);
          if (tex) {
            tex.setFilter(Phaser.Textures.FilterMode.LINEAR);
          }
        }
      })
      .finally(() => {
        pendingRegistrations.delete(def.key);
      });
    pendingRegistrations.set(def.key, pending);
  }
  return pending;
}
