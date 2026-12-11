import Phaser from 'phaser';

export type FrameOp =
  | {
      readonly kind: 'direct';
      readonly ox: number;
      readonly oy: number;
      readonly w: number;
      readonly h: number;
    }
  | {
      readonly kind: 'mirror';
      readonly src: number;
      readonly ox: number;
      readonly oy: number;
    }
  | {
      readonly kind: 'mirrorDelta';
      readonly src: number;
      readonly ox: number;
      readonly oy: number;
      readonly patch: readonly number[]; // [x, y, paletteIdx, ...]
    }
  | {
      readonly kind: 'clonePatch';
      readonly src: number;
      readonly copyRect?: {
        readonly fromFrame: number;
        readonly sx: number;
        readonly sy: number;
        readonly dx: number;
        readonly dy: number;
        readonly w: number;
        readonly h: number;
      };
      readonly fillRects?: readonly (readonly [number, number, number, number, number])[]; // [x, y, w, h, paletteIdx]
      readonly pixels?: readonly number[]; // [x, y, paletteIdx, ...]
    }
  | {
      readonly kind: 'stepPose';
      readonly src: number;
      readonly waistY: number;
      readonly splitX: number;
      readonly liftSide: 'left' | 'right';
      readonly liftPx?: number;
      readonly shiftX?: number;
      readonly bobY?: number;
    };

export interface ProceduralSpritesheetDef {
  readonly key: string;
  readonly frameWidth: number;
  readonly frameHeight: number;
  readonly cols: number;
  /** 24-bit RGB hex integers (index 0 is implicitly transparent; palette[0] maps to index 1). */
  readonly palette: readonly number[];
  /** Base64-encoded LZ+RLE bytecode stream for all 'direct' frames. */
  readonly stream: string;
  /** Ordered frame descriptors; array index becomes the Phaser frame number (0, 1, 2, ...). */
  readonly frames: readonly FrameOp[];
}

interface DecodedGrid {
  readonly ox: number;
  readonly oy: number;
  readonly w: number;
  readonly h: number;
  readonly data: Uint8Array;
}

const MAX_LITERAL = 40;
const ZERO_RUN_START = 41;
const ZERO_RUN_END = 103;
const PREV_RUN_START = 104;
const PREV_RUN_END = 127;
const SHORT_LZ_START = 128;
const SHORT_LZ_END = 191;

function decodeBase64(b64: string): Uint8Array {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

/**
 * Synchronously decodes our compact LZ+RLE procedural pixel bytecode into
 * palette indices (0 = transparent, 1..40 = palette color).
 */
export function decodePixelStream(b64: string, expectedLength: number): Uint8Array {
  const enc = decodeBase64(b64);
  const out = new Uint8Array(expectedLength);
  let i = 0;
  let o = 0;

  while (i < enc.length && o < expectedLength) {
    const b = enc[i++];
    if (b <= MAX_LITERAL) {
      out[o++] = b;
    } else if (b <= ZERO_RUN_END) {
      const count = b - ZERO_RUN_START + 2;
      // Uint8Array is zero-initialized, simply advance cursor
      o += count;
    } else if (b <= PREV_RUN_END) {
      const count = b - PREV_RUN_START + 2;
      const prev = out[o - 1];
      for (let k = 0; k < count; k++) {
        out[o++] = prev;
      }
    } else if (b <= SHORT_LZ_END) {
      const len = b - SHORT_LZ_START + 3;
      const dist = enc[i++];
      const src = o - dist;
      for (let k = 0; k < len; k++) {
        out[o++] = out[src + k];
      }
    } else {
      const len = b - (SHORT_LZ_END + 1) + 4;
      const dist = (enc[i++] << 8) | enc[i++];
      const src = o - dist;
      for (let k = 0; k < len; k++) {
        out[o++] = out[src + k];
      }
    }
  }

  return out;
}

function buildPaletteLUT(palette: readonly number[]): Uint32Array {
  const lut = new Uint32Array(palette.length + 1);
  lut[0] = 0;
  // Little-endian ABGR layout for fast ImageData Uint32Array writes
  for (let i = 0; i < palette.length; i++) {
    const rgb = palette[i];
    const r = (rgb >> 16) & 0xff;
    const g = (rgb >> 8) & 0xff;
    const b = rgb & 0xff;
    lut[i + 1] = (0xff << 24) | (b << 16) | (g << 8) | r;
  }
  return lut;
}

/**
 * Materializes a procedural spritesheet definition onto an offscreen HTMLCanvasElement.
 */
export function buildProceduralSpritesheet(def: ProceduralSpritesheetDef): HTMLCanvasElement {
  const { frameWidth, frameHeight, cols, palette, stream, frames } = def;
  const rows = Math.ceil(frames.length / cols);
  const canvasW = cols * frameWidth;
  const canvasH = rows * frameHeight;

  let expectedBytes = 0;
  for (const op of frames) {
    if (op.kind === 'direct') {
      expectedBytes += op.w * op.h;
    }
  }

  const raw = decodePixelStream(stream, expectedBytes);
  const resolved: DecodedGrid[] = new Array(frames.length);
  let cursor = 0;

  for (let idx = 0; idx < frames.length; idx++) {
    const op = frames[idx];
    if (op.kind === 'direct') {
      const size = op.w * op.h;
      resolved[idx] = {
        ox: op.ox,
        oy: op.oy,
        w: op.w,
        h: op.h,
        data: raw.subarray(cursor, cursor + size),
      };
      cursor += size;
    } else if (op.kind === 'mirror') {
      const src = resolved[op.src];
      const mirrored = new Uint8Array(src.w * src.h);
      for (let y = 0; y < src.h; y++) {
        const rowOffset = y * src.w;
        for (let x = 0; x < src.w; x++) {
          mirrored[rowOffset + x] = src.data[rowOffset + (src.w - 1 - x)];
        }
      }
      resolved[idx] = {
        ox: op.ox,
        oy: op.oy,
        w: src.w,
        h: src.h,
        data: mirrored,
      };
    } else if (op.kind === 'mirrorDelta') {
      const src = resolved[op.src];
      const mirrored = new Uint8Array(src.w * src.h);
      for (let y = 0; y < src.h; y++) {
        const rowOffset = y * src.w;
        for (let x = 0; x < src.w; x++) {
          mirrored[rowOffset + x] = src.data[rowOffset + (src.w - 1 - x)];
        }
      }
      const patch = op.patch;
      for (let p = 0; p < patch.length; p += 3) {
        const px = patch[p];
        const py = patch[p + 1];
        const pv = patch[p + 2];
        mirrored[py * src.w + px] = pv;
      }
      resolved[idx] = {
        ox: op.ox,
        oy: op.oy,
        w: src.w,
        h: src.h,
        data: mirrored,
      };
    } else if (op.kind === 'clonePatch') {
      const src = resolved[op.src];
      const cloned = new Uint8Array(src.data);
      if (op.copyRect) {
        const { fromFrame, sx, sy, dx, dy, w, h } = op.copyRect;
        const donor = resolved[fromFrame];
        for (let ry = 0; ry < h; ry++) {
          const donorY = sy + ry - donor.oy;
          const targetY = dy + ry - src.oy;
          if (donorY < 0 || donorY >= donor.h || targetY < 0 || targetY >= src.h) continue;
          for (let rx = 0; rx < w; rx++) {
            const donorX = sx + rx - donor.ox;
            const targetX = dx + rx - src.ox;
            if (donorX < 0 || donorX >= donor.w || targetX < 0 || targetX >= src.w) continue;
            const val = donor.data[donorY * donor.w + donorX];
            if (val !== 0) {
              cloned[targetY * src.w + targetX] = val;
            }
          }
        }
      }
      if (op.fillRects) {
        for (const [rx, ry, rw, rh, pv] of op.fillRects) {
          for (let dy = 0; dy < rh; dy++) {
            const ly = ry + dy - src.oy;
            if (ly < 0 || ly >= src.h) continue;
            for (let dx = 0; dx < rw; dx++) {
              const lx = rx + dx - src.ox;
              if (lx < 0 || lx >= src.w) continue;
              cloned[ly * src.w + lx] = pv;
            }
          }
        }
      }
      if (op.pixels) {
        for (let p = 0; p < op.pixels.length; p += 3) {
          const lx = op.pixels[p] - src.ox;
          const ly = op.pixels[p + 1] - src.oy;
          const pv = op.pixels[p + 2];
          if (lx >= 0 && lx < src.w && ly >= 0 && ly < src.h) {
            cloned[ly * src.w + lx] = pv;
          }
        }
      }
      resolved[idx] = {
        ox: src.ox,
        oy: src.oy,
        w: src.w,
        h: src.h,
        data: cloned,
      };
    } else {
      const src = resolved[op.src];
      const stepped = new Uint8Array(src.w * src.h);
      const liftPx = op.liftPx ?? 2;
      const shiftX = op.shiftX ?? 0;
      const bobY = op.bobY ?? 1;
      const localWaist = Math.max(0, Math.min(src.h, op.waistY - src.oy));
      const localSplit = Math.max(0, Math.min(src.w, op.splitX - src.ox));

      // 1. Lower legs/feet: planted side stays grounded, lifted side raises cleanly
      for (let y = localWaist; y < src.h; y++) {
        for (let x = 0; x < src.w; x++) {
          const isLeft = x < localSplit;
          const isLifted = (op.liftSide === 'left') === isLeft;
          if (!isLifted) {
            stepped[y * src.w + x] = src.data[y * src.w + x];
          } else {
            const srcY = y + liftPx;
            const srcX = x - shiftX;
            if (srcY >= 0 && srcY < src.h && srcX >= 0 && srcX < src.w) {
              stepped[y * src.w + x] = src.data[srcY * src.w + srcX];
            }
          }
        }
      }

      // 2. Upper body: subtle downward stride bob, composited cleanly over waist
      for (let y = 0; y < localWaist + 2 && y < src.h; y++) {
        const dstY = y + bobY;
        if (dstY < 0 || dstY >= src.h) continue;
        for (let x = 0; x < src.w; x++) {
          const val = src.data[y * src.w + x];
          if (val !== 0) {
            stepped[dstY * src.w + x] = val;
          }
        }
      }

      resolved[idx] = {
        ox: src.ox,
        oy: src.oy,
        w: src.w,
        h: src.h,
        data: stepped,
      };
    }
  }

  const canvas = document.createElement('canvas');
  canvas.width = canvasW;
  canvas.height = canvasH;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  const imageData = ctx.createImageData(canvasW, canvasH);
  const pixels32 = new Uint32Array(imageData.data.buffer);
  const lut = buildPaletteLUT(palette);

  for (let idx = 0; idx < resolved.length; idx++) {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    const frameX = col * frameWidth;
    const frameY = row * frameHeight;
    const grid = resolved[idx];
    const baseX = frameX + grid.ox;
    const baseY = frameY + grid.oy;

    for (let y = 0; y < grid.h; y++) {
      const dstRow = (baseY + y) * canvasW + baseX;
      const srcRow = y * grid.w;
      for (let x = 0; x < grid.w; x++) {
        const palIdx = grid.data[srcRow + x];
        if (palIdx !== 0) {
          pixels32[dstRow + x] = lut[palIdx];
        }
      }
    }
  }

  ctx.putImageData(imageData, 0, 0);
  return canvas;
}

/**
 * Registers a procedural spritesheet into Phaser's TextureManager with full frame indexing.
 * Safe to call multiple times across scene restarts (no-op if texture already exists).
 */
export function registerProceduralSpritesheet(
  scene: Phaser.Scene,
  def: ProceduralSpritesheetDef
): void {
  if (scene.textures.exists(def.key)) {
    return;
  }

  const canvas = buildProceduralSpritesheet(def);
  const texture = scene.textures.addCanvas(def.key, canvas);
  if (!texture) return;

  texture.setFilter(Phaser.Textures.FilterMode.NEAREST);

  for (let idx = 0; idx < def.frames.length; idx++) {
    const col = idx % def.cols;
    const row = Math.floor(idx / def.cols);
    texture.add(
      idx,
      0,
      col * def.frameWidth,
      row * def.frameHeight,
      def.frameWidth,
      def.frameHeight
    );
  }
}

/**
 * Definição compacta de sprite/camada procedural em código puro.
 * Suporta até 127 cores RGBA (índice 0 = transparente; palette[i] = 0xAARRGGBB ou 0xRRGGBB opaco).
 */
export interface ProceduralSpriteDef {
  readonly key: string;
  readonly width: number;
  readonly height: number;
  /** Cores da paleta (0xRRGGBB implica alfa 0xFF; 0xAARRGGBB com AA > 0 usa o canal alfa). */
  readonly palette: readonly number[];
  /** Fluxo LZ77+RLE codificado em Base64 (síncrono, sem dependências externas). */
  readonly stream: string;
  /** Se true, usa filtragem LINEAR (ideal para campos suaves de terreno/névoa); padrão NEAREST (pixel art). */
  readonly linear?: boolean;
}

const SPR_MAX_LIT = 127;
const SPR_ZERO_START = 128;
const SPR_ZERO_END = 159;
const SPR_PREV_START = 160;
const SPR_PREV_END = 191;
const SPR_SHORT_LZ_START = 192;
const SPR_SHORT_LZ_END = 223;

/**
 * Decodifica de forma síncrona o bytecode LZ77+RLE de 127 cores para índices de paleta.
 */
export function decodeIndexedSpriteStream(b64: string, expectedLength: number): Uint8Array {
  const enc = decodeBase64(b64);
  const out = new Uint8Array(expectedLength);
  let i = 0;
  let o = 0;

  while (i < enc.length && o < expectedLength) {
    const b = enc[i++];
    if (b <= SPR_MAX_LIT) {
      out[o++] = b;
    } else if (b <= SPR_ZERO_END) {
      o += b - SPR_ZERO_START + 2;
    } else if (b <= SPR_PREV_END) {
      const count = b - SPR_PREV_START + 2;
      const prev = o > 0 ? out[o - 1] : 0;
      for (let k = 0; k < count && o < expectedLength; k++) {
        out[o++] = prev;
      }
    } else if (b <= SPR_SHORT_LZ_END) {
      const len = b - SPR_SHORT_LZ_START + 3;
      const dist = enc[i++];
      const src = o - dist;
      for (let k = 0; k < len && o < expectedLength; k++) {
        out[o++] = out[src + k];
      }
    } else {
      const len = b - (SPR_SHORT_LZ_END + 1) + 4;
      const dist = (enc[i++] << 8) | enc[i++];
      const src = o - dist;
      for (let k = 0; k < len && o < expectedLength; k++) {
        out[o++] = out[src + k];
      }
    }
  }

  return out;
}

function buildRgbaPaletteLUT(palette: readonly number[]): Uint32Array {
  const lut = new Uint32Array(palette.length + 1);
  lut[0] = 0;
  for (let i = 0; i < palette.length; i++) {
    const val = palette[i] >>> 0;
    const a = val > 0xffffff ? (val >>> 24) & 0xff : 0xff;
    const r = (val >>> 16) & 0xff;
    const g = (val >>> 8) & 0xff;
    const b = val & 0xff;
    lut[i + 1] = ((a << 24) | (b << 16) | (g << 8) | r) >>> 0;
  }
  return lut;
}

export function buildProceduralSpriteCanvas(def: ProceduralSpriteDef): HTMLCanvasElement {
  const { width, height, palette, stream } = def;
  const total = width * height;
  const indices = decodeIndexedSpriteStream(stream, total);
  const lut = buildRgbaPaletteLUT(palette);

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  const imageData = ctx.createImageData(width, height);
  const pixels32 = new Uint32Array(imageData.data.buffer);
  for (let i = 0; i < total; i++) {
    const idx = indices[i];
    if (idx !== 0) {
      pixels32[i] = lut[idx];
    }
  }
  ctx.putImageData(imageData, 0, 0);
  return canvas;
}

/**
 * Registra uma textura procedural única (construção, árvore, estrada, terreno, etc.) no Phaser.
 */
export function registerProceduralSprite(
  scene: Phaser.Scene,
  def: ProceduralSpriteDef
): void {
  if (scene.textures.exists(def.key)) {
    return;
  }
  const canvas = buildProceduralSpriteCanvas(def);
  const tex = scene.textures.addCanvas(def.key, canvas);
  if (tex) {
    tex.setFilter(
      def.linear ? Phaser.Textures.FilterMode.LINEAR : Phaser.Textures.FilterMode.NEAREST
    );
  }
}
