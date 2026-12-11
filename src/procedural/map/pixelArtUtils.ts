/**
 * Utilitários determinísticos de Pixel Art Procedural para o mapa de Whisper Valley.
 * Permite gerar terrenos sem costura (tileable fBm), dithering ordenado 4x4 (Bayer),
 * pedras chanfradas com contorno gótico, rachaduras, musgo e tufos de grama nítidos.
 */

export const BAYER_4X4: readonly (readonly number[])[] = [
  [0 / 16, 8 / 16, 2 / 16, 10 / 16],
  [12 / 16, 4 / 16, 14 / 16, 6 / 16],
  [3 / 16, 11 / 16, 1 / 16, 9 / 16],
  [15 / 16, 7 / 16, 13 / 16, 5 / 16],
];

export function createRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hash2D(ix: number, iy: number, seed: number): number {
  let h = Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(seed, 1442695041);
  h = (h ^ (h >>> 13)) >>> 0;
  h = Math.imul(h, 1274126177) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function smoothstep(t: number): number {
  return t * t * (3 - 2 * t);
}

/**
 * Ruído 2D suave e 100% periódico (toroidal) para texturas que repetem sem nenhuma emenda visível.
 */
export function tileableValueNoise(
  x: number,
  y: number,
  periodX: number,
  periodY: number,
  seed: number
): number {
  const fx = ((x % periodX) + periodX) % periodX;
  const fy = ((y % periodY) + periodY) % periodY;
  const ix0 = Math.floor(fx);
  const iy0 = Math.floor(fy);
  const ix1 = (ix0 + 1) % periodX;
  const iy1 = (iy0 + 1) % periodY;
  const tx = smoothstep(fx - ix0);
  const ty = smoothstep(fy - iy0);

  const v00 = hash2D(ix0, iy0, seed);
  const v10 = hash2D(ix1, iy0, seed);
  const v01 = hash2D(ix0, iy1, seed);
  const v11 = hash2D(ix1, iy1, seed);

  const a = v00 + (v10 - v00) * tx;
  const b = v01 + (v11 - v01) * tx;
  return a + (b - a) * ty;
}

/**
 * fBm (Fractal Brownian Motion) 100% periódico em [0, 1].
 */
export function tileableFbm(
  u: number,
  v: number,
  baseFreq: number,
  octaves: number,
  seed: number
): number {
  let amp = 0.5;
  let freq = baseFreq;
  let sum = 0;
  let norm = 0;
  for (let o = 0; o < octaves; o++) {
    sum += tileableValueNoise(u * freq, v * freq, freq, freq, seed + o * 97) * amp;
    norm += amp;
    freq *= 2;
    amp *= 0.5;
  }
  return sum / norm;
}

/**
 * Pixel buffer auxiliar (Uint8ClampedArray via ImageData) para pixel art super rápida e nítida.
 */
export class PixelSurface {
  public readonly w: number;
  public readonly h: number;
  public readonly data: Uint8ClampedArray;
  private readonly imgData: ImageData;

  constructor(ctx: CanvasRenderingContext2D, w: number, h: number) {
    this.w = w;
    this.h = h;
    this.imgData = ctx.createImageData(w, h);
    this.data = this.imgData.data;
  }

  public setPixel(x: number, y: number, rgb: number, alpha = 255): void {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    if (ix < 0 || ix >= this.w || iy < 0 || iy >= this.h) return;
    const i = (iy * this.w + ix) * 4;
    const r = (rgb >> 16) & 0xff;
    const g = (rgb >> 8) & 0xff;
    const b = rgb & 0xff;
    if (alpha >= 255) {
      this.data[i] = r;
      this.data[i + 1] = g;
      this.data[i + 2] = b;
      this.data[i + 3] = 255;
    } else if (alpha > 0) {
      const sa = alpha / 255;
      const da = this.data[i + 3] / 255;
      const outA = sa + da * (1 - sa);
      if (outA > 0) {
        this.data[i] = Math.round((r * sa + this.data[i] * da * (1 - sa)) / outA);
        this.data[i + 1] = Math.round((g * sa + this.data[i + 1] * da * (1 - sa)) / outA);
        this.data[i + 2] = Math.round((b * sa + this.data[i + 2] * da * (1 - sa)) / outA);
        this.data[i + 3] = Math.round(outA * 255);
      }
    }
  }

  public setPixelWrapped(x: number, y: number, rgb: number, alpha = 255): void {
    const ix = ((Math.floor(x) % this.w) + this.w) % this.w;
    const iy = ((Math.floor(y) % this.h) + this.h) % this.h;
    this.setPixel(ix, iy, rgb, alpha);
  }

  public fillRect(x: number, y: number, rw: number, rh: number, rgb: number, alpha = 255): void {
    const x0 = Math.floor(x);
    const y0 = Math.floor(y);
    for (let dy = 0; dy < rh; dy++) {
      for (let dx = 0; dx < rw; dx++) {
        this.setPixel(x0 + dx, y0 + dy, rgb, alpha);
      }
    }
  }

  public commit(ctx: CanvasRenderingContext2D): void {
    ctx.putImageData(this.imgData, 0, 0);
  }
}

export interface StonePalette {
  readonly outline: number;
  readonly shadow: number;
  readonly midDark: number;
  readonly mid: number;
  readonly midLight: number;
  readonly highlight: number;
  readonly specular: number;
  readonly mossDark: number;
  readonly mossLight: number;
}

export const WHISPER_STONE_PALETTE: StonePalette = {
  outline: 0x1a202b,
  shadow: 0x354052,
  midDark: 0x4c596e,
  mid: 0x627187,
  midLight: 0x77889f,
  highlight: 0x93a5bc,
  specular: 0xb1c1d4,
  mossDark: 0x2d4039,
  mossLight: 0x496154,
};

export const FROST_STONE_PALETTE: StonePalette = {
  outline: 0x263242,
  shadow: 0x4b5d73,
  midDark: 0x677b93,
  mid: 0x8094ac,
  midLight: 0x99adc4,
  highlight: 0xb6c8dc,
  specular: 0xd4e2ef,
  mossDark: 0x5c7282,
  mossLight: 0x7a92a2,
};

export interface StoneOptions {
  readonly rounded?: boolean;
  readonly crack?: boolean;
  readonly moss?: number; // 0..1
  readonly frost?: number; // 0..1
  readonly toneShift?: number; // -1, 0, +1
  readonly wrapped?: boolean;
  readonly seed?: number;
}

/**
 * Desenha uma pedra chanfrada artesanal em pixel art com contorno escuro,
 * luz no chanfro superior-esquerdo, sombra no chanfro inferior-direito,
 * textura de granulação, rachadura opcional e musgo/geada.
 */
export function drawBeveledStone(
  surf: PixelSurface,
  x0: number,
  y0: number,
  w: number,
  h: number,
  pal: StonePalette,
  opts: StoneOptions = {}
): void {
  if (w < 4 || h < 4) return;
  const rounded = opts.rounded ?? true;
  const moss = opts.moss ?? 0;
  const frost = opts.frost ?? 0;
  const toneShift = opts.toneShift ?? 0;
  const wrapped = opts.wrapped ?? false;
  const seed = opts.seed ?? (x0 * 73 + y0 * 137);
  const put = (px: number, py: number, col: number) =>
    wrapped ? surf.setPixelWrapped(px, py, col) : surf.setPixel(px, py, col);

  const isInside = (dx: number, dy: number): boolean => {
    if (dx < 0 || dx >= w || dy < 0 || dy >= h) return false;
    if (rounded) {
      const atLeft = dx === 0;
      const atRight = dx === w - 1;
      const atTop = dy === 0;
      const atBot = dy === h - 1;
      if ((atLeft || atRight) && (atTop || atBot)) return false;
      // Arredondamento extra sutil em pedras maiores
      if (w >= 12 && h >= 10) {
        if ((dx === 1 && dy === 0 && hash2D(x0, y0, seed) > 0.55) ||
            (dx === w - 2 && dy === h - 1 && hash2D(x0 + 3, y0 + 7, seed) > 0.55)) {
          return false;
        }
      }
    }
    return true;
  };

  for (let dy = 0; dy < h; dy++) {
    for (let dx = 0; dx < w; dx++) {
      if (!isInside(dx, dy)) continue;

      // Contorno externo (qualquer vizinho ortogonal fora da pedra)
      const isBorder =
        !isInside(dx - 1, dy) ||
        !isInside(dx + 1, dy) ||
        !isInside(dx, dy - 1) ||
        !isInside(dx, dy + 1);

      if (isBorder) {
        put(x0 + dx, y0 + dy, pal.outline);
        continue;
      }

      // Chanfros internos (luz vindo do topo-esquerda, sombra embaixo-direita)
      const nearTop = !isInside(dx, dy - 2);
      const nearLeft = !isInside(dx - 2, dy);
      const nearBot = !isInside(dx, dy + 2);
      const nearRight = !isInside(dx + 2, dy);

      const grain = hash2D(x0 + dx, y0 + dy, seed + 19);
      let col: number;

      if (nearBot || nearRight) {
        col = nearBot && nearRight ? pal.shadow : grain > 0.65 ? pal.midDark : pal.shadow;
      } else if (nearTop && nearLeft) {
        col = frost > 0.35 || grain > 0.45 ? pal.specular : pal.highlight;
      } else if (nearTop) {
        col = frost > 0.25 && grain > 0.35 ? pal.specular : grain > 0.72 ? pal.specular : pal.highlight;
      } else if (nearLeft) {
        col = grain > 0.5 ? pal.highlight : pal.midLight;
      } else {
        // Corpo central com variação de grão + tom individual da pedra
        const v = grain + toneShift * 0.16 - (dy / h) * 0.14;
        if (v > 0.78) col = pal.midLight;
        else if (v > 0.36) col = pal.mid;
        else col = pal.midDark;
      }

      // Musgo sutil rastejando pelas bordas inferiores/laterais da pedra
      if (moss > 0 && (nearBot || nearLeft || nearRight) && grain < moss * 0.62) {
        col = grain < moss * 0.3 ? pal.mossDark : pal.mossLight;
      }

      // Geada sutil pousada no topo da pedra
      if (frost > 0 && dy <= 2 && grain < frost * 0.55) {
        col = pal.specular;
      }

      put(x0 + dx, y0 + dy, col);
    }
  }

  // Rachadura fina opcional em pedras maiores
  if (opts.crack && w >= 9 && h >= 7) {
    const startX = Math.floor(w * (0.28 + hash2D(x0, y0, seed + 41) * 0.44));
    const startY = 2;
    const len = Math.min(h - 4, 3 + Math.floor(hash2D(x0 + 5, y0, seed + 53) * 4));
    let cx = startX;
    for (let s = 0; s < len; s++) {
      const cy = startY + s;
      if (isInside(cx, cy) && isInside(cx, cy + 1)) {
        put(x0 + cx, y0 + cy, pal.outline);
        if (isInside(cx + 1, cy)) put(x0 + cx + 1, y0 + cy, pal.highlight);
      }
      if (hash2D(cx, cy, seed + 71) > 0.55) cx += hash2D(cx + 1, cy, seed + 83) > 0.5 ? 1 : -1;
    }
  }
}

/**
 * Desenha um tufo artesanal de grama pixel-art (3 a 5 lâminas curvadas com raiz sombreada e ponta clara).
 */
export function drawGrassTuft(
  surf: PixelSurface,
  cx: number,
  cy: number,
  variant: number,
  palette: {
    readonly root: number;
    readonly mid: number;
    readonly tip: number;
  },
  wrapped = false
): void {
  const put = (x: number, y: number, c: number) =>
    wrapped ? surf.setPixelWrapped(x, y, c) : surf.setPixel(x, y, c);

  if (variant === 0) {
    // Tufo clássico de 3 lâminas abertas
    put(cx - 1, cy, palette.root);
    put(cx, cy, palette.root);
    put(cx + 1, cy, palette.root);
    put(cx - 2, cy - 1, palette.mid);
    put(cx, cy - 1, palette.mid);
    put(cx + 2, cy - 1, palette.mid);
    put(cx - 3, cy - 2, palette.tip);
    put(cx, cy - 2, palette.tip);
    put(cx + 3, cy - 2, palette.tip);
    put(cx, cy - 3, palette.tip);
  } else if (variant === 1) {
    // Tufo denso de 4 lâminas inclinadas
    put(cx - 2, cy, palette.root);
    put(cx - 1, cy, palette.root);
    put(cx + 1, cy, palette.root);
    put(cx + 2, cy, palette.root);
    put(cx - 2, cy - 1, palette.mid);
    put(cx, cy - 1, palette.mid);
    put(cx + 1, cy - 1, palette.mid);
    put(cx + 3, cy - 1, palette.mid);
    put(cx - 3, cy - 2, palette.tip);
    put(cx - 1, cy - 2, palette.tip);
    put(cx + 2, cy - 2, palette.tip);
    put(cx + 4, cy - 2, palette.tip);
  } else {
    // Pequeno broto de 2 lâminas
    put(cx, cy, palette.root);
    put(cx + 1, cy, palette.root);
    put(cx - 1, cy - 1, palette.mid);
    put(cx + 1, cy - 1, palette.mid);
    put(cx - 1, cy - 2, palette.tip);
    put(cx + 2, cy - 2, palette.tip);
  }
}
