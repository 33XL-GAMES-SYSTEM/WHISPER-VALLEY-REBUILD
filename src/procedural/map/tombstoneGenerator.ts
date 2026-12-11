import Phaser from 'phaser';
import { createProceduralTexture } from './worldConfig';
import { drawBeveledStone, drawGrassTuft, hash2D, PixelSurface } from './pixelArtUtils';

/**
 * Gerador 100% Procedural de Lápides Góticas do Cemitério de Whisper Valley (escala 3x):
 * 5 arquétipos monumentais em granito lunar chanfrado (74x66 art px @ 3x = 222x198):
 *  - `map_tomb_1`: Lápide clássica em arco ogival com cruz esculpida, epitáfio, rachadura e vela derretida acesa
 *  - `map_tomb_2`: Lápide antiga com quina quebrada, caveira/ampulheta erodida, fragmento caído e rosa carmesim murcha
 *  - `map_tomb_3`: Lápide monumental com topo em cruz trifoliada, moldura esculpida e flores azuis silvestres
 *  - `map_tomb_4`: Estela gótica inclinada com nicho em arco, hera escalando a pedra e lanterna de ferro sombria
 *  - `map_tomb_5`: Cruz de pedra gótica esculpida sobre pedestal escalonado de alvenaria com hera e musgo
 */

export const TOMBSTONE_TEXTURE_KEYS = {
  tomb1: 'map_tomb_1',
  tomb2: 'map_tomb_2',
  tomb3: 'map_tomb_3',
  tomb4: 'map_tomb_4',
  tomb5: 'map_tomb_5',
} as const;

export type TombstoneTextureKey =
  (typeof TOMBSTONE_TEXTURE_KEYS)[keyof typeof TOMBSTONE_TEXTURE_KEYS];

const GRANITE = {
  outline: 0x12161f,
  deepShadow: 0x242c3b,
  sideDark: 0x323d52,
  sideMid: 0x425069,
  shadow: 0x4b5a75,
  midDark: 0x5c6d8a,
  mid: 0x7184a3,
  midLight: 0x869ab8,
  highlight: 0x9fb3cf,
  specular: 0xbed0e6,
  carveDark: 0x2e384b,
  carveLight: 0xaec1db,
  mossDark: 0x1e332c,
  mossMid: 0x314e41,
  mossLight: 0x4d6e59,
  lichen: 0x6c8876,
} as const;

const GRANITE_STONE_PAL = {
  outline: GRANITE.outline,
  shadow: GRANITE.sideMid,
  midDark: GRANITE.midDark,
  mid: GRANITE.mid,
  midLight: GRANITE.midLight,
  highlight: GRANITE.highlight,
  specular: GRANITE.specular,
  mossDark: GRANITE.mossDark,
  mossLight: GRANITE.mossLight,
} as const;

const DIRT = {
  outline: 0x14171d,
  deep: 0x22272c,
  dark: 0x30363b,
  mid: 0x3f464b,
  light: 0x51595f,
  highlight: 0x656e75,
} as const;

const CEMETERY_GRASS = {
  outline: 0x0f1a19,
  root: 0x182b27,
  dark: 0x223b35,
  mid: 0x325348,
  light: 0x496e5d,
  tip: 0x678d78,
} as const;

const IVY = {
  outline: 0x0d1714,
  dark: 0x1a2f27,
  mid: 0x2b4a3c,
  light: 0x446b55,
  tip: 0x638c70,
} as const;

const ROSE = {
  outline: 0x1a0b10,
  dark: 0x561626,
  mid: 0x872339,
  light: 0xb83c52,
  highlight: 0xdd6b7d,
} as const;

const CANDLE = {
  outline: 0x1d1615,
  waxDark: 0x9b8f7d,
  waxMid: 0xc8bca5,
  waxLight: 0xeae0cb,
  flameOut: 0xd97321,
  flameMid: 0xf7b940,
  flameCore: 0xfff5b8,
} as const;

const IRON = {
  outline: 0x0d1016,
  dark: 0x222936,
  mid: 0x3d485c,
  light: 0x61708a,
} as const;

function drawGroundAO(surf: PixelSurface, cx: number, cy: number, rx: number, ry: number): void {
  for (let dy = -ry; dy <= ry; dy++) {
    for (let dx = -rx; dx <= rx; dx++) {
      const d = Math.hypot(dx / rx, dy / ry);
      if (d >= 1) continue;
      const a = Math.round(105 * (1 - d * d));
      if (a > 3) surf.setPixel(cx + dx, cy + dy, 0x090d14, a);
    }
  }
}

/**
 * Montículo suave de terra revirada e pedrinhas diante da base da lápide.
 */
function drawGraveMound(
  surf: PixelSurface,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  seed: number
): void {
  for (let dy = -ry; dy <= ry; dy++) {
    for (let dx = -rx; dx <= rx; dx++) {
      const d = Math.hypot(dx / rx, dy / ry);
      if (d > 1) continue;
      const px = cx + dx;
      const py = cy + dy;
      const g = hash2D(px, py, seed + 13);
      if (d > 0.88) {
        if (dy > 0 || g > 0.35) surf.setPixel(px, py, DIRT.outline, 200);
        continue;
      }
      let col: number;
      if (dy < -ry * 0.25 && dx < rx * 0.3) col = g > 0.5 ? DIRT.highlight : DIRT.light;
      else if (dy < ry * 0.2) col = g > 0.55 ? DIRT.light : DIRT.mid;
      else if (dy < ry * 0.65) col = g > 0.5 ? DIRT.mid : DIRT.dark;
      else col = DIRT.deep;
      surf.setPixel(px, py, col);
    }
  }
  // Pequenos seixos pousados na terra
  for (let i = 0; i < 4; i++) {
    const px = cx + Math.round((hash2D(i, 1, seed + 41) - 0.5) * rx * 1.3);
    const py = cy + Math.round((hash2D(i, 2, seed + 47) - 0.5) * ry * 0.9);
    surf.setPixel(px, py, GRANITE.mid);
    surf.setPixel(px - 1, py, GRANITE.highlight);
    surf.setPixel(px, py + 1, GRANITE.outline);
  }
}

/**
 * Tufo denso de grama gótica de cemitério (lâminas altas curvadas com contorno escuro).
 */
function drawGraveGrassCluster(
  surf: PixelSurface,
  cx: number,
  baseY: number,
  spread: number,
  tall: number,
  seed: number
): void {
  const blades = Math.max(5, Math.floor(spread * 0.72));
  for (let i = 0; i < blades; i++) {
    const frac = blades === 1 ? 0 : i / (blades - 1) - 0.5;
    const bx = Math.round(cx + frac * spread * 2);
    const h = Math.max(4, Math.round(tall * (0.62 + hash2D(i, 3, seed) * 0.55)));
    const bendDir = frac < -0.1 ? -1 : frac > 0.1 ? 1 : hash2D(i, 7, seed) > 0.5 ? 1 : -1;
    const bendStrength = 0.25 + hash2D(i, 11, seed) * 0.55;

    for (let step = 0; step < h; step++) {
      const t = step / Math.max(1, h - 1);
      const px = bx + Math.round(bendDir * t * t * h * bendStrength);
      const py = baseY - step;
      // Contorno sutil na lateral sombreada
      surf.setPixel(px + 1, py, CEMETERY_GRASS.outline, 190);
      if (step === 0) surf.setPixel(px, py + 1, CEMETERY_GRASS.outline, 180);

      let col: number;
      if (t < 0.25) col = CEMETERY_GRASS.root;
      else if (t < 0.55) col = CEMETERY_GRASS.mid;
      else if (t < 0.82) col = CEMETERY_GRASS.light;
      else col = CEMETERY_GRASS.tip;
      surf.setPixel(px, py, col);
      if (step < h - 3 && Math.abs(frac) < 0.35) {
        surf.setPixel(px - 1, py, t < 0.4 ? CEMETERY_GRASS.dark : CEMETERY_GRASS.mid);
      }
    }
  }
}

/**
 * Renderiza uma laje 3D de granito a partir de uma máscara booleana da face frontal:
 * - Extrusão lateral 3D à direita e topo (4px) com sombra volumétrica
 * - Contorno gótico 1px ao redor de todo o bloco
 * - Chanfro lunar no topo-esquerda, granulação mineral, rachaduras e musgo nas bordas.
 */
function renderExtrudedGraniteSlab(
  surf: PixelSurface,
  w: number,
  h: number,
  inFront: (x: number, y: number) => boolean,
  depthX: number,
  depthY: number,
  seed: number,
  mossStrength: number
): void {
  const frontMask = new Uint8Array(w * h);
  const sideMask = new Uint8Array(w * h);

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (inFront(x, y)) {
        frontMask[y * w + x] = 1;
      }
    }
  }

  // Extrusão 3D para a direita (+depthX) e ligeiramente para cima (-depthY)
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (!frontMask[y * w + x]) continue;
      for (let d = 1; d <= depthX; d++) {
        const sx = x + d;
        const sy = y - Math.round((d / depthX) * depthY);
        if (sx >= 0 && sx < w && sy >= 0 && sy < h && !frontMask[sy * w + sx]) {
          sideMask[sy * w + sx] = d; // guarda distância da face frontal
        }
      }
    }
  }

  const isAny = (x: number, y: number): boolean =>
    x >= 0 && x < w && y >= 0 && y < h && (frontMask[y * w + x] === 1 || sideMask[y * w + x] > 0);
  const isFront = (x: number, y: number): boolean =>
    x >= 0 && x < w && y >= 0 && y < h && frontMask[y * w + x] === 1;

  // 1. Contorno externo 1px ao redor da silhueta completa (face + lateral 3D)
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (isAny(x, y)) continue;
      if (isAny(x - 1, y) || isAny(x + 1, y) || isAny(x, y - 1) || isAny(x, y + 1)) {
        surf.setPixel(x, y, GRANITE.outline);
      }
    }
  }

  // 2. Desenha a face lateral 3D sombreada (topo iluminado, lateral direita escura)
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const dist = sideMask[y * w + x];
      if (dist === 0) continue;
      const g = hash2D(x, y, seed + 19);
      const isTopFace = !isAny(x, y - 1) || !isAny(x, y - 2);
      const isRightEdge = !isAny(x + 1, y);

      let col: number;
      if (isTopFace && !isRightEdge) {
        col = dist === 1 ? GRANITE.specular : g > 0.45 ? GRANITE.highlight : GRANITE.midLight;
      } else if (isRightEdge || dist >= depthX) {
        col = GRANITE.deepShadow;
      } else if (dist === 1) {
        col = g > 0.45 ? GRANITE.sideMid : GRANITE.sideDark;
      } else {
        col = g > 0.6 ? GRANITE.sideDark : GRANITE.deepShadow;
      }

      if (mossStrength > 0 && isTopFace && g < mossStrength * 0.55) {
        col = g < mossStrength * 0.25 ? GRANITE.mossDark : GRANITE.mossMid;
      }
      surf.setPixel(x, y, col);
    }
  }

  // 3. Desenha a face frontal chanfrada com iluminação lunar topo-esquerda
  let minY = h;
  let maxY = 0;
  let minX = w;
  let maxX = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (!frontMask[y * w + x]) continue;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
    }
  }
  const spanX = Math.max(1, maxX - minX);
  const spanY = Math.max(1, maxY - minY);

  for (let y = minY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      if (!frontMask[y * w + x]) continue;
      const topAir = !isFront(x, y - 1);
      const leftAir = !isFront(x - 1, y);
      const rightAir = !isFront(x + 1, y);
      const botAir = !isFront(x, y + 1);
      const top2 = !isFront(x, y - 2);
      const left2 = !isFront(x - 2, y);

      const u = (x - minX) / spanX;
      const v = (y - minY) / spanY;
      const g = hash2D(x, y, seed + 53);
      const patch = hash2D(Math.floor(x / 4), Math.floor(y / 4), seed + 89);

      let col: number;
      if (rightAir) {
        // Quina viva separando a face frontal da lateral 3D
        col = v < 0.3 ? GRANITE.midLight : GRANITE.shadow;
      } else if (botAir) {
        col = GRANITE.deepShadow;
      } else if (topAir && leftAir) {
        col = GRANITE.specular;
      } else if (topAir || leftAir) {
        col = u < 0.7 ? GRANITE.specular : GRANITE.highlight;
      } else if (top2 || left2) {
        col = g > 0.45 ? GRANITE.highlight : GRANITE.midLight;
      } else {
        const shade = 0.68 - u * 0.24 - v * 0.28 + (patch - 0.5) * 0.22 + (g - 0.5) * 0.14;
        if (shade > 0.68) col = GRANITE.highlight;
        else if (shade > 0.5) col = GRANITE.midLight;
        else if (shade > 0.34) col = GRANITE.mid;
        else if (shade > 0.2) col = GRANITE.midDark;
        else col = GRANITE.shadow;
      }

      // Musgo subindo da base e em pequenas manchas nas bordas
      if (mossStrength > 0) {
        const nearBase = v > 0.74 && g < (v - 0.7) * 2.2 * mossStrength;
        const nearTopEdge = (topAir || top2) && patch > 0.66 && g < mossStrength * 0.55;
        if (nearBase || nearTopEdge) {
          col =
            g < 0.18
              ? GRANITE.mossDark
              : g < 0.45
                ? GRANITE.mossMid
                : g < 0.78
                  ? GRANITE.mossLight
                  : GRANITE.lichen;
        }
      }

      surf.setPixel(x, y, col);
    }
  }
}

/**
 * Grava uma rachadura fina de pedra com sombra escura + micro-borda clara.
 */
function drawStoneCrack(
  surf: PixelSurface,
  x0: number,
  y0: number,
  steps: readonly (readonly [number, number])[]
): void {
  let cx = x0;
  let cy = y0;
  for (const [dx, dy] of steps) {
    cx += dx;
    cy += dy;
    surf.setPixel(cx, cy, GRANITE.carveDark);
    surf.setPixel(cx + 1, cy, GRANITE.carveLight, 160);
  }
}

/**
 * Grava linhas de epitáfio desgastado em baixo-relevo na face da lápide.
 */
function drawEpitaphLines(
  surf: PixelSurface,
  cx: number,
  startY: number,
  widths: readonly number[],
  seed: number
): void {
  for (let row = 0; row < widths.length; row++) {
    const py = startY + row * 4;
    const hw = Math.floor(widths[row] / 2);
    for (let dx = -hw; dx <= hw; dx++) {
      // Pequenas pausas simulando palavras esculpidas
      const wordGap = hash2D(dx + 30, row, seed + 131);
      if (wordGap > 0.84) continue;
      surf.setPixel(cx + dx, py, GRANITE.carveDark);
      surf.setPixel(cx + dx, py + 1, GRANITE.carveLight, 145);
    }
  }
}

/**
 * Desenha uma pequena vela votiva derretida acesa com auréola quente suave.
 */
function drawVotiveCandle(surf: PixelSurface, cx: number, baseY: number): void {
  // Brilho âmbar suave sobre a pedra próxima
  for (let dy = -9; dy <= 5; dy++) {
    for (let dx = -9; dx <= 9; dx++) {
      const d = Math.hypot(dx / 9, dy / 9);
      if (d >= 1) continue;
      const a = Math.round(64 * (1 - d) * (1 - d));
      if (a > 2) surf.setPixel(cx + dx, baseY - 6 + dy, 0xf2a538, a);
    }
  }
  // Poça de cera derretida
  surf.fillRect(cx - 3, baseY, 7, 2, CANDLE.outline);
  surf.fillRect(cx - 2, baseY, 5, 1, CANDLE.waxMid);
  // Corpo da vela
  surf.fillRect(cx - 2, baseY - 5, 5, 5, CANDLE.outline);
  surf.fillRect(cx - 1, baseY - 4, 3, 4, CANDLE.waxMid);
  surf.fillRect(cx - 1, baseY - 4, 1, 3, CANDLE.waxLight);
  surf.setPixel(cx + 1, baseY - 2, CANDLE.waxDark);
  // Pavio + chama
  surf.setPixel(cx, baseY - 6, CANDLE.flameOut);
  surf.setPixel(cx - 1, baseY - 7, CANDLE.flameOut);
  surf.setPixel(cx + 1, baseY - 7, CANDLE.flameOut);
  surf.setPixel(cx, baseY - 7, CANDLE.flameCore);
  surf.setPixel(cx, baseY - 8, CANDLE.flameMid);
  surf.setPixel(cx, baseY - 9, CANDLE.flameOut);
}

/**
 * Pequeno ramo de hera escalando a lateral de uma lápide.
 */
function drawTombIvy(
  surf: PixelSurface,
  nodes: readonly (readonly [number, number])[],
  seed: number
): void {
  for (let i = 0; i < nodes.length; i++) {
    const [x, y] = nodes[i];
    const g = hash2D(x, y, seed + 29);
    // Caule + folha de 3x3 com contorno
    surf.setPixel(x, y + 1, IVY.outline, 200);
    surf.setPixel(x + 1, y, IVY.outline, 180);
    surf.setPixel(x, y, g > 0.55 ? IVY.light : IVY.mid);
    surf.setPixel(x - 1, y, IVY.dark);
    if (i % 2 === 0) {
      surf.setPixel(x - 1, y - 1, IVY.tip);
      surf.setPixel(x, y - 1, IVY.light);
    } else {
      surf.setPixel(x + 1, y - 1, IVY.mid);
      surf.setPixel(x + 2, y - 1, IVY.dark);
    }
  }
}

/**
 * LÁPIDE 1 (`map_tomb_1`): Arco gótico clássico com cruz esculpida, epitáfio, rachadura e vela votiva acesa.
 */
function drawTombstoneClassicArch(surf: PixelSurface, w: number, h: number): void {
  const cx = 35;
  drawGroundAO(surf, cx + 2, 57, 29, 7);
  drawGraveMound(surf, cx - 8, 57, 17, 5, 1101);

  // Laje em arco gótico suave (x=17..53, y=10..52)
  renderExtrudedGraniteSlab(
    surf,
    w,
    h,
    (x, y) => {
      if (y < 10 || y > 51) return false;
      const dx = Math.abs(x - cx);
      if (y >= 24) return dx <= 17;
      const t = (24 - y) / 14;
      return dx <= Math.round(17 * Math.pow(1 - t, 0.62));
    },
    5,
    2,
    1117,
    0.45
  );

  // Moldura interna rebaixada em arco
  for (let y = 16; y <= 46; y++) {
    const hw = y >= 24 ? 13 : Math.round(13 * Math.pow(1 - (24 - y) / 10, 0.62));
    if (hw < 2) continue;
    surf.setPixel(cx - hw, y, GRANITE.carveDark);
    surf.setPixel(cx - hw + 1, y, GRANITE.carveLight, 150);
    surf.setPixel(cx + hw, y, GRANITE.carveLight, 140);
    surf.setPixel(cx + hw - 1, y, GRANITE.carveDark);
  }

  // Cruz latina esculpida em baixo-relevo no topo da face
  for (let dy = -5; dy <= 7; dy++) {
    surf.setPixel(cx, 23 + dy, GRANITE.carveDark);
    surf.setPixel(cx + 1, 23 + dy, GRANITE.carveLight, 175);
  }
  for (let dx = -4; dx <= 4; dx++) {
    surf.setPixel(cx + dx, 21, GRANITE.carveDark);
    surf.setPixel(cx + dx, 22, GRANITE.carveLight, 175);
  }

  // Epitáfio desgastado + rachadura natural
  drawEpitaphLines(surf, cx, 34, [16, 18, 12], 1129);
  drawStoneCrack(surf, cx + 10, 19, [
    [-1, 1],
    [-1, 1],
    [0, 1],
    [-1, 1],
    [-1, 1],
    [0, 1],
    [1, 1],
    [0, 1],
  ]);

  // Pedestal escalonado chanfrado na base
  drawBeveledStone(surf, 13, 50, 48, 7, GRANITE_STONE_PAL, {
    rounded: false,
    moss: 0.55,
    seed: 1151,
  });

  // Vela votiva acesa pousada na ponta esquerda do pedestal
  drawVotiveCandle(surf, 19, 51);

  // Tufos de grama sombria abraçando a base da lápide
  drawGraveGrassCluster(surf, 12, 57, 7, 11, 1163);
  drawGraveGrassCluster(surf, 56, 57, 7, 10, 1171);
  drawGrassTuft(surf, 36, 59, 0, {
    root: CEMETERY_GRASS.root,
    mid: CEMETERY_GRASS.mid,
    tip: CEMETERY_GRASS.tip,
  });
}

/**
 * LÁPIDE 2 (`map_tomb_2`): Lápide antiga com quina quebrada, fragmento caído, musgo denso e rosa carmesim murcha.
 */
function drawTombstoneBroken(surf: PixelSurface, w: number, h: number): void {
  const cx = 36;
  drawGroundAO(surf, cx + 1, 58, 30, 7);
  drawGraveMound(surf, cx + 2, 58, 20, 5, 1201);

  // Laje com canto superior-esquerdo lascado/quebrado em degraus irregulares
  renderExtrudedGraniteSlab(
    surf,
    w,
    h,
    (x, y) => {
      if (y < 9 || y > 52) return false;
      const dx = x - cx;
      if (dx < -17 || dx > 17) return false;
      // Topo arredondado
      if (y < 19) {
        const t = (19 - y) / 10;
        const hw = Math.round(17 * Math.sqrt(Math.max(0, 1 - t * t * 0.85)));
        if (Math.abs(dx) > hw) return false;
      }
      // Fratura diagonal quebrando o canto superior-esquerdo (como no original TOMB_2!)
      if (dx < -1 && y < 19 - Math.round((dx + 1) * 0.45)) {
        // Borda denteada de pedra quebrada
        const jag = (Math.abs(dx * 5) % 3) - 1;
        if (y < 17 + jag) return false;
      }
      return true;
    },
    5,
    2,
    1217,
    0.72
  );

  // Rachadura profunda descendo da quebra
  drawStoneCrack(surf, cx - 2, 16, [
    [1, 1],
    [0, 1],
    [1, 1],
    [1, 1],
    [0, 1],
    [-1, 1],
    [0, 1],
    [1, 1],
    [0, 1],
    [1, 1],
    [0, 1],
  ]);

  // Pequeno emblema de ampulheta / caveira erodida + epitáfio
  for (let dx = -3; dx <= 3; dx++) {
    surf.setPixel(cx + 4 + dx, 22, GRANITE.carveDark);
    surf.setPixel(cx + 4 + dx, 28, GRANITE.carveDark);
  }
  surf.setPixel(cx + 2, 23, GRANITE.carveDark);
  surf.setPixel(cx + 6, 23, GRANITE.carveDark);
  surf.setPixel(cx + 3, 24, GRANITE.carveDark);
  surf.setPixel(cx + 5, 24, GRANITE.carveDark);
  surf.setPixel(cx + 4, 25, GRANITE.carveDark);
  surf.setPixel(cx + 3, 26, GRANITE.carveDark);
  surf.setPixel(cx + 5, 26, GRANITE.carveDark);
  surf.setPixel(cx + 2, 27, GRANITE.carveDark);
  surf.setPixel(cx + 6, 27, GRANITE.carveDark);

  drawEpitaphLines(surf, cx, 34, [18, 15, 19, 10], 1237);

  // Pedestal chanfrado rachado
  drawBeveledStone(surf, 15, 51, 46, 7, GRANITE_STONE_PAL, {
    rounded: false,
    crack: true,
    moss: 0.65,
    seed: 1249,
  });

  // Fragmento de pedra quebrado caído à esquerda na terra
  drawBeveledStone(surf, 7, 52, 14, 9, GRANITE_STONE_PAL, {
    rounded: true,
    moss: 0.55,
    toneShift: -1,
    seed: 1259,
  });

  // Grama alta nas laterais
  drawGraveGrassCluster(surf, 14, 58, 7, 12, 1277);
  drawGraveGrassCluster(surf, 58, 58, 7, 11, 1283);

  // Rosa carmesim murcha depositada sobre a terra do túmulo (bem nítida e destacada!)
  surf.setPixel(cx + 1, 60, IVY.dark);
  surf.setPixel(cx + 3, 60, IVY.mid);
  surf.setPixel(cx + 5, 59, IVY.mid);
  surf.setPixel(cx + 7, 59, IVY.light);
  surf.setPixel(cx + 4, 58, IVY.light);
  surf.setPixel(cx + 6, 60, IVY.dark);
  // Pétalas da rosa
  surf.fillRect(cx + 7, 56, 6, 5, ROSE.outline);
  surf.fillRect(cx + 8, 57, 4, 3, ROSE.mid);
  surf.setPixel(cx + 8, 57, ROSE.highlight);
  surf.setPixel(cx + 9, 57, ROSE.light);
  surf.setPixel(cx + 10, 58, ROSE.dark);
  surf.setPixel(cx + 11, 59, ROSE.dark);
}

/**
 * LÁPIDE 3 (`map_tomb_3`): Lápide monumental com ombros recortados, cruz gótica no topo e flores azuis.
 */
function drawTombstoneOrnateCross(surf: PixelSurface, w: number, h: number): void {
  const cx = 35;
  drawGroundAO(surf, cx + 2, 58, 29, 7);
  drawGraveMound(surf, cx + 1, 58, 19, 5, 1301);

  // Silhueta monumental: pequena cruz/coroa no topo (y=4..14) + arco com ombros (y=15..51)
  renderExtrudedGraniteSlab(
    surf,
    w,
    h,
    (x, y) => {
      const dx = Math.abs(x - cx);
      // Coroa cruciforme no topo
      if (y >= 4 && y <= 14) {
        if (dx <= 2) return true;
        if (y >= 7 && y <= 10 && dx <= 6) return true;
        return false;
      }
      if (y < 15 || y > 51) return false;
      // Ombros recortados + corpo largo
      if (y < 23) {
        const t = (23 - y) / 8;
        return dx <= Math.round(14 * Math.sqrt(Math.max(0, 1 - t * t * 0.7)));
      }
      if (y < 27) return dx <= 16;
      return dx <= 18;
    },
    5,
    2,
    1319,
    0.5
  );

  // Emblema circular com cruz esculpida no peito da lápide
  const medCy = 26;
  for (let dy = -6; dy <= 6; dy++) {
    for (let dx = -6; dx <= 6; dx++) {
      const r = Math.hypot(dx, dy);
      if (Math.abs(r - 5.2) < 0.75) {
        surf.setPixel(cx + dx, medCy + dy, dy < 0 ? GRANITE.carveDark : GRANITE.carveLight);
      }
    }
  }
  for (let d = -4; d <= 4; d++) {
    surf.setPixel(cx + d, medCy, GRANITE.carveDark);
    surf.setPixel(cx, medCy + d, GRANITE.carveDark);
  }
  surf.setPixel(cx + 1, medCy + 1, GRANITE.carveLight);

  drawEpitaphLines(surf, cx, 36, [20, 16, 18], 1327);

  // Pedestal duplo em degraus
  drawBeveledStone(surf, 13, 50, 48, 5, GRANITE_STONE_PAL, {
    rounded: false,
    moss: 0.4,
    seed: 1361,
  });
  drawBeveledStone(surf, 10, 54, 54, 5, GRANITE_STONE_PAL, {
    rounded: false,
    moss: 0.6,
    toneShift: -1,
    seed: 1367,
  });

  // Grama e pequenas flores azul-violeta de cemitério (não-me-esqueças)
  drawGraveGrassCluster(surf, 11, 58, 6, 11, 1373);
  drawGraveGrassCluster(surf, 59, 58, 6, 11, 1381);
  for (const [fx, fy] of [
    [14, 51],
    [18, 53],
    [55, 52],
    [58, 55],
  ] as const) {
    surf.setPixel(fx, fy, 0xa8c6f0);
    surf.setPixel(fx + 1, fy, 0x6f94cc);
    surf.setPixel(fx, fy - 1, 0xd8e8ff);
  }
}

/**
 * LÁPIDE 4 (`map_tomb_4`): Estela inclinada com nicho gótico, hera subindo na direita e lanterna de ferro.
 */
function drawTombstoneTiltedLantern(surf: PixelSurface, w: number, h: number): void {
  const cx = 34;
  drawGroundAO(surf, cx + 2, 58, 30, 7);
  drawGraveMound(surf, cx + 1, 58, 20, 5, 1409);

  // Estela levemente inclinada para a esquerda (~3px ao longo da altura)
  renderExtrudedGraniteSlab(
    surf,
    w,
    h,
    (x, y) => {
      if (y < 11 || y > 52) return false;
      const tilt = Math.round(((52 - y) / 41) * -3);
      const dx = Math.abs(x - (cx + tilt));
      if (y >= 22) return dx <= 15;
      const t = (22 - y) / 11;
      return dx <= Math.round(15 * (1 - t * 0.45));
    },
    5,
    2,
    1423,
    0.58
  );

  // Nicho gótico entalhado + linhas de epitáfio inclinadas acompanhando a pedra
  drawEpitaphLines(surf, cx - 2, 26, [14, 16, 12, 14], 1439);
  drawStoneCrack(surf, cx - 10, 32, [
    [1, 1],
    [1, 1],
    [1, 0],
    [1, 1],
    [1, 1],
  ]);

  // Hera escalando o flanco direito da estela
  drawTombIvy(
    surf,
    [
      [48, 50],
      [47, 46],
      [48, 41],
      [46, 36],
      [47, 31],
      [44, 26],
      [42, 21],
    ],
    1451
  );

  // Base em blocos de pedra
  drawBeveledStone(surf, 14, 51, 44, 7, GRANITE_STONE_PAL, {
    rounded: false,
    moss: 0.62,
    seed: 1459,
  });

  drawGraveGrassCluster(surf, 12, 58, 7, 11, 1471);
  drawGraveGrassCluster(surf, 63, 58, 5, 9, 1481);

  // Pequena lanterna de cemitério de ferro forjado com chama âmbar à direita (à frente da grama!)
  const lx = 57;
  const ly = 52;
  for (let dy = -8; dy <= 8; dy++) {
    for (let dx = -8; dx <= 8; dx++) {
      const d = Math.hypot(dx / 8, dy / 8);
      if (d >= 1) continue;
      const a = Math.round(58 * (1 - d) * (1 - d));
      if (a > 2) surf.setPixel(lx + dx, ly + dy, 0xe89c34, a);
    }
  }
  surf.fillRect(lx - 3, ly - 5, 7, 2, IRON.outline);
  surf.fillRect(lx - 2, ly - 6, 5, 1, IRON.light);
  surf.setPixel(lx, ly - 7, IRON.light);
  surf.fillRect(lx - 3, ly - 3, 7, 8, IRON.outline);
  surf.fillRect(lx - 2, ly - 2, 5, 6, 0x8f501d);
  surf.fillRect(lx - 1, ly - 1, 3, 4, 0xf2b544);
  surf.setPixel(lx, ly, 0xfff3b5);
  surf.fillRect(lx - 3, ly + 5, 7, 2, IRON.dark);
}

/**
 * LÁPIDE 5 (`map_tomb_5`): Cruz de pedra gótica esculpida em pedestal escalonado de alvenaria com hera.
 */
function drawTombstoneGothicCross(surf: PixelSurface, w: number, h: number): void {
  const cx = 35;
  drawGroundAO(surf, cx + 2, 58, 28, 7);
  drawGraveMound(surf, cx + 1, 58, 19, 5, 1511);

  // Cruz de pedra gótica robusta com braços alargados nas pontas e pedestal largo
  renderExtrudedGraniteSlab(
    surf,
    w,
    h,
    (x, y) => {
      const dx = Math.abs(x - cx);
      // Haste vertical da cruz (y=6..45)
      if (y >= 6 && y <= 45) {
        const flaredTop = y <= 10 ? 5 : 4;
        if (dx <= flaredTop) return true;
      }
      // Braço horizontal com extremidades alargadas (y=15..24)
      if (y >= 15 && y <= 24 && dx <= 16) {
        if (dx >= 12) return true;
        if (y >= 16 && y <= 23) return true;
      }
      // Aro circular céltico unindo os braços da cruz
      const r = Math.hypot(x - cx, y - 20);
      if (r >= 6.2 && r <= 9.2) return true;
      // Base da haste alargando sobre o pedestal (y=40..49)
      if (y >= 40 && y <= 49 && dx <= 11 + Math.floor((y - 40) * 0.4)) return true;
      return false;
    },
    5,
    2,
    1523,
    0.55
  );

  // Entalhe central na interseção da cruz
  surf.fillRect(cx - 2, 18, 5, 5, GRANITE.carveDark);
  surf.fillRect(cx - 1, 19, 3, 3, GRANITE.highlight);
  surf.setPixel(cx, 20, GRANITE.carveDark);

  // Hera enroscada na haste da cruz
  drawTombIvy(
    surf,
    [
      [cx - 5, 44],
      [cx - 4, 39],
      [cx - 2, 34],
      [cx + 1, 30],
      [cx + 4, 26],
      [cx + 6, 22],
    ],
    1543
  );

  // Pedestal duplo robusto em pedra
  drawBeveledStone(surf, 16, 48, 42, 6, GRANITE_STONE_PAL, {
    rounded: false,
    moss: 0.5,
    seed: 1553,
  });
  drawBeveledStone(surf, 11, 53, 52, 6, GRANITE_STONE_PAL, {
    rounded: false,
    crack: true,
    moss: 0.65,
    toneShift: -1,
    seed: 1559,
  });

  drawGraveGrassCluster(surf, 11, 58, 7, 11, 1567);
  drawGraveGrassCluster(surf, 59, 58, 7, 10, 1571);
}

/**
 * Registra todas as 5 texturas procedurais de lápides góticas do Cemitério de Whisper Valley.
 */
export function registerProceduralTombstoneTextures(scene: Phaser.Scene): void {
  const defs: readonly (readonly [TombstoneTextureKey, (s: PixelSurface, w: number, h: number) => void])[] = [
    [TOMBSTONE_TEXTURE_KEYS.tomb1, drawTombstoneClassicArch],
    [TOMBSTONE_TEXTURE_KEYS.tomb2, drawTombstoneBroken],
    [TOMBSTONE_TEXTURE_KEYS.tomb3, drawTombstoneOrnateCross],
    [TOMBSTONE_TEXTURE_KEYS.tomb4, drawTombstoneTiltedLantern],
    [TOMBSTONE_TEXTURE_KEYS.tomb5, drawTombstoneGothicCross],
  ];

  for (const [key, drawFn] of defs) {
    createProceduralTexture(scene, key, 74, 66, (ctx, w, h) => {
      const surf = new PixelSurface(ctx, w, h);
      drawFn(surf, w, h);
      surf.commit(ctx);
    });
  }
}
