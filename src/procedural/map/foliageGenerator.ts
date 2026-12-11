import Phaser from 'phaser';
import { createProceduralTexture } from './worldConfig';
import { drawGrassTuft, hash2D, PixelSurface } from './pixelArtUtils';

/**
 * Gerador 100% Procedural de Arbustos Floridos Góticos de Whisper Valley (84x62 art px @ 3x):
 * - `map_flower_bush`: Arbusto frondoso de lavanda-lunar e violeta (herdeiro direto do arbusto original)
 * - `map_flower_bush_rose`: Arbusto sombrio com rosas carmesim e botões rosados pálidos
 * - `map_flower_bush_moon`: Arbusto verde-azulado com flores periwinkle e jasmim-da-lua prateado
 *
 * Cada arbusto possui:
 * - Sombra ambiente suave no solo e galhinhos lenhosos escuros na base
 * - Copa volumosa formada por múltiplos lóbulos de folhagem em camadas com recorte nítido de folhas
 * - Iluminação coerente do topo-esquerda (luz lunar) com realces folha-a-folha e sub-sombra profunda
 * - Cachos artesanais de flores de 5 pétalas com miolo dourado/creme, botões fechados e pétalas caídas
 */

export const FLOWER_BUSH_TEXTURE_KEYS = {
  lavender: 'map_flower_bush',
  rose: 'map_flower_bush_rose',
  moon: 'map_flower_bush_moon',
} as const;

export type FlowerBushTextureKey =
  (typeof FLOWER_BUSH_TEXTURE_KEYS)[keyof typeof FLOWER_BUSH_TEXTURE_KEYS];

interface BushLeafPalette {
  readonly outline: number;
  readonly deep: number;
  readonly dark: number;
  readonly mid: number;
  readonly light: number;
  readonly highlight: number;
  readonly tip: number;
  readonly stem: number;
}

interface BlossomPalette {
  readonly outline: number;
  readonly shadow: number;
  readonly mid: number;
  readonly light: number;
  readonly bright: number;
  readonly center: number;
  readonly centerDark: number;
}

interface BushStyle {
  readonly key: FlowerBushTextureKey;
  readonly leaves: BushLeafPalette;
  readonly primaryFlower: BlossomPalette;
  readonly accentFlower: BlossomPalette;
  readonly seed: number;
}

const BUSH_STYLES: readonly BushStyle[] = [
  {
    // 1. Arbusto de Lavanda-Lunar (fiel ao tom lilás/roxo original com folhagem muito mais rica)
    key: FLOWER_BUSH_TEXTURE_KEYS.lavender,
    leaves: {
      outline: 0x0d1519,
      deep: 0x16262b,
      dark: 0x20383b,
      mid: 0x2d4e4c,
      light: 0x3f685f,
      highlight: 0x578374,
      tip: 0x76a28d,
      stem: 0x2a2422,
    },
    primaryFlower: {
      outline: 0x22162e,
      shadow: 0x5a3e73,
      mid: 0x835ea3,
      light: 0xad86cc,
      bright: 0xd6baf0,
      center: 0xf2d985,
      centerDark: 0xb38a39,
    },
    accentFlower: {
      outline: 0x241930,
      shadow: 0x6f4a7a,
      mid: 0x9b6ca6,
      light: 0xc899d1,
      bright: 0xead0f2,
      center: 0xfae7a2,
      centerDark: 0xba9443,
    },
    seed: 7103,
  },
  {
    // 2. Arbusto de Rosas do Crepúsculo (folhagem verde-musgo escura + rosas carmesim/blush)
    key: FLOWER_BUSH_TEXTURE_KEYS.rose,
    leaves: {
      outline: 0x0d1413,
      deep: 0x152520,
      dark: 0x1f382e,
      mid: 0x2d4f3f,
      light: 0x416b53,
      highlight: 0x5b876a,
      tip: 0x7aa584,
      stem: 0x2d211e,
    },
    primaryFlower: {
      outline: 0x260d14,
      shadow: 0x691d30,
      mid: 0x9c2e48,
      light: 0xc9536c,
      bright: 0xeb8da1,
      center: 0xf0cf75,
      centerDark: 0xa6792b,
    },
    accentFlower: {
      outline: 0x29151c,
      shadow: 0x8a485a,
      mid: 0xb86d80,
      light: 0xde9dae,
      bright: 0xf5cdd7,
      center: 0xf7e19c,
      centerDark: 0xb58d3f,
    },
    seed: 7309,
  },
  {
    // 3. Arbusto de Jasmim-da-Lua (folhagem azul-pinho + flores azuis-celeste e prateadas)
    key: FLOWER_BUSH_TEXTURE_KEYS.moon,
    leaves: {
      outline: 0x0c141c,
      deep: 0x152530,
      dark: 0x1e3642,
      mid: 0x2c4d59,
      light: 0x3f6873,
      highlight: 0x59858d,
      tip: 0x7ba7ab,
      stem: 0x262426,
    },
    primaryFlower: {
      outline: 0x152036,
      shadow: 0x435e91,
      mid: 0x6687c2,
      light: 0x93b4e8,
      bright: 0xcfe1fa,
      center: 0xf7e7a1,
      centerDark: 0xbfa149,
    },
    accentFlower: {
      outline: 0x1c2536,
      shadow: 0x6c7c99,
      mid: 0x96a8c4,
      light: 0xc7d5eb,
      bright: 0xedf4fc,
      center: 0xf5d678,
      centerDark: 0xb88f37,
    },
    seed: 7523,
  },
];

interface Lobe {
  readonly cx: number;
  readonly cy: number;
  readonly rx: number;
  readonly ry: number;
  readonly depth: number; // 0 = fundo, 1 = meio, 2 = topo/frente
}

/**
 * Desenha uma flor pixel-art artesanal (5 pétalas ou botão) com contorno suave e miolo luminoso.
 */
function drawBlossom(
  surf: PixelSurface,
  cx: number,
  cy: number,
  pal: BlossomPalette,
  size: 'large' | 'medium' | 'bud',
  seed: number
): void {
  const ix = Math.round(cx);
  const iy = Math.round(cy);

  if (size === 'bud') {
    // Botão delicado de 3x3 com brilho superior
    surf.setPixel(ix - 1, iy, pal.outline);
    surf.setPixel(ix + 1, iy, pal.outline);
    surf.setPixel(ix, iy + 1, pal.outline);
    surf.setPixel(ix, iy, pal.mid);
    surf.setPixel(ix, iy - 1, pal.bright);
    surf.setPixel(ix - 1, iy - 1, pal.light);
    return;
  }

  if (size === 'medium') {
    // Flor de 5 pétalas compacta (5x5 art px)
    const petals: readonly (readonly [number, number, boolean])[] = [
      [0, -2, true],
      [-2, -1, true],
      [2, -1, false],
      [-1, 2, false],
      [1, 2, false],
    ];
    // Sombra/contorno suave sob a flor
    for (const [dx, dy] of petals) {
      surf.setPixel(ix + dx, iy + dy + 1, pal.outline, 195);
    }
    // Corpo das pétalas
    for (const [dx, dy, lit] of petals) {
      surf.setPixel(ix + dx, iy + dy, lit ? pal.bright : pal.light);
      const midX = ix + Math.sign(dx);
      const midY = iy + Math.sign(dy);
      surf.setPixel(midX, midY, lit ? pal.light : pal.mid);
    }
    // Pétalas diagonais extras para volume
    surf.setPixel(ix - 1, iy - 1, pal.light);
    surf.setPixel(ix + 1, iy - 1, pal.mid);
    surf.setPixel(ix - 1, iy + 1, pal.shadow);
    surf.setPixel(ix + 1, iy + 1, pal.shadow);
    // Miolo brilhante
    surf.setPixel(ix, iy, pal.center);
    return;
  }

  // Flor cheia exuberante (7x7 art px) com 5 pétalas bem definidas e sombreadas
  const rot = hash2D(ix, iy, seed) > 0.5 ? 0 : 0.3;
  for (let p = 0; p < 5; p++) {
    const a = -Math.PI * 0.5 + rot + (p * Math.PI * 2) / 5;
    const px = Math.round(Math.cos(a) * 2.1);
    const py = Math.round(Math.sin(a) * 1.9);
    const lit = px <= 0 && py <= 0;
    const midLit = px <= 0 || py < 0;

    // Halo escuro de contraste contra a folha
    surf.setPixel(ix + px, iy + py + 1, pal.outline, 200);
    surf.setPixel(ix + px + Math.sign(px), iy + py, pal.outline, 160);

    // Pétala 2x2 arredondada
    const mainCol = lit ? pal.bright : midLit ? pal.light : pal.mid;
    const shadeCol = lit ? pal.light : midLit ? pal.mid : pal.shadow;
    surf.setPixel(ix + px, iy + py, mainCol);
    surf.setPixel(ix + Math.round(px * 0.55), iy + Math.round(py * 0.55), shadeCol);
    surf.setPixel(ix + px - (px > 0 ? 1 : 0), iy + py, mainCol);
    surf.setPixel(ix + px, iy + py - (py > 0 ? 1 : 0), lit ? pal.bright : shadeCol);
  }
  // Miolo central com destaque
  surf.setPixel(ix, iy + 1, pal.centerDark);
  surf.setPixel(ix, iy, pal.center);
  surf.setPixel(ix - 1, iy, pal.center, 175);
}

function drawFlowerBush(surf: PixelSurface, w: number, h: number, style: BushStyle): void {
  const { leaves, primaryFlower, accentFlower, seed } = style;
  const cx = w * 0.5;
  const baseY = h - 7; // 55

  // 1. Sombra ambiente elíptica sob o arbusto (folhagem assentada direto no solo)
  for (let y = baseY - 6; y < h; y++) {
    for (let x = 2; x < w - 2; x++) {
      const nx = (x - cx) / 38;
      const ny = (y - (baseY + 1)) / 7.2;
      const d = Math.hypot(nx, ny);
      if (d >= 1) continue;
      const a = Math.round((1 - d) * (1 - d * 0.25) * 155);
      if (a > 5) surf.setPixel(x, y, 0x0a1014, a);
    }
  }

  // 2. Estrutura volumosa de lóbulos de folhagem assentados naturalmente sobre o chão
  const lobes: readonly Lobe[] = [
    // Lóbulos de fundo (silhueta traseira e lateral baixa)
    { cx: cx - 24, cy: 39, rx: 15, ry: 13, depth: 0 },
    { cx: cx + 24, cy: 38, rx: 15, ry: 13, depth: 0 },
    { cx: cx - 12, cy: 22, rx: 16, ry: 14, depth: 0 },
    { cx: cx + 11, cy: 21, rx: 17, ry: 14, depth: 0 },
    { cx: cx, cy: 17, rx: 15, ry: 12, depth: 0 },
    // Lóbulos intermediários (corpo cheio do arbusto)
    { cx: cx - 19, cy: 36, rx: 16, ry: 14, depth: 1 },
    { cx: cx + 18, cy: 37, rx: 16, ry: 14, depth: 1 },
    { cx: cx - 5, cy: 29, rx: 18, ry: 15, depth: 1 },
    { cx: cx + 8, cy: 30, rx: 17, ry: 14, depth: 1 },
    // Lóbulos frontais baixos abraçando o solo (sem perninhas aparecendo!)
    { cx: cx - 13, cy: 43, rx: 16, ry: 11, depth: 2 },
    { cx: cx + 13, cy: 43, rx: 16, ry: 11, depth: 2 },
    { cx: cx, cy: 42, rx: 17, ry: 12, depth: 2 },
  ];

  // Constrói máscara de folhagem + mapa de profundidade/iluminação por lóbulo
  const mask = new Uint8Array(w * h);
  const lumMap = new Float32Array(w * h);

  for (const lobe of lobes) {
    const x0 = Math.max(2, Math.floor(lobe.cx - lobe.rx - 2));
    const x1 = Math.min(w - 3, Math.ceil(lobe.cx + lobe.rx + 2));
    const y0 = Math.max(2, Math.floor(lobe.cy - lobe.ry - 2));
    const y1 = Math.min(baseY + 1, Math.ceil(lobe.cy + lobe.ry + 2));

    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const nx = (x - lobe.cx) / lobe.rx;
        const ny = (y - lobe.cy) / lobe.ry;
        const angle = Math.atan2(ny, nx);
        // Recorte orgânico de folhinhas na borda do lóbulo
        const leafEdge =
          Math.sin(angle * 7 + lobe.cx * 0.25) * 0.09 +
          (hash2D(Math.floor(x / 2), Math.floor(y / 2), seed + Math.round(lobe.cx)) - 0.5) * 0.14;
        const d = Math.hypot(nx, ny) + leafEdge;
        if (d > 1.0) continue;

        const idx = y * w + x;
        // Iluminação de cada lóbulo (topo-esquerda recebe luar, base entra em sombra)
        const lobeLight =
          0.56 -
          nx * 0.28 -
          ny * 0.42 +
          lobe.depth * 0.08 -
          ((y - 10) / 48) * 0.28;

        const edgeOcclusion = d > 0.84 && ny > 0.15 ? -0.22 : 0;
        mask[idx] = 1;
        lumMap[idx] = lobeLight + edgeOcclusion;
      }
    }
  }

  // 3. Renderiza folhagem com textura de cachos de folhas e contorno gótico externo
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const idx = y * w + x;
      if (!mask[idx]) continue;

      const isBorder =
        !mask[idx - 1] || !mask[idx + 1] || !mask[idx - w] || !mask[idx + w];
      if (isBorder) {
        surf.setPixel(x, y, leaves.outline);
        continue;
      }

      const cluster = hash2D(Math.floor(x / 3), Math.floor(y / 2), seed + 41);
      const pixelVar = hash2D(x, y, seed + 59);
      let lum = lumMap[idx] + (cluster - 0.5) * 0.28 + (pixelVar - 0.5) * 0.14;

      if (!mask[idx - w * 2] && y < 36) {
        lum += 0.18;
      }
      if (y > baseY - 6) {
        lum -= (y - (baseY - 6)) * 0.07;
      }

      let col: number;
      if (lum > 0.78) col = leaves.tip;
      else if (lum > 0.62) col = leaves.highlight;
      else if (lum > 0.46) col = leaves.light;
      else if (lum > 0.31) col = leaves.mid;
      else if (lum > 0.16) col = leaves.dark;
      else col = leaves.deep;

      surf.setPixel(x, y, col);
    }
  }

  // 4. Folhinhas individuais nítidas saindo pelas beiradas da copa
  const sprigSpots: readonly (readonly [number, number, number])[] = [
    [11, 29, -1],
    [21, 15, -1],
    [35, 10, -1],
    [52, 11, 1],
    [66, 19, 1],
    [72, 33, 1],
    [9, 44, -1],
    [74, 44, 1],
  ];
  for (const [sx, sy, dir] of sprigSpots) {
    surf.setPixel(sx, sy, leaves.light);
    surf.setPixel(sx + dir, sy - 1, leaves.tip);
    surf.setPixel(sx + dir * 2, sy - 1, leaves.outline);
    surf.setPixel(sx + dir, sy - 2, leaves.outline);
    surf.setPixel(sx + dir, sy, leaves.dark);
  }

  // 5. Cachos abundantes de flores de 5 pétalas + botões distribuídos organicamente pela copa
  const flowerSpots: readonly {
    readonly x: number;
    readonly y: number;
    readonly size: 'large' | 'medium' | 'bud';
    readonly accent: boolean;
  }[] = [
    { x: 27, y: 19, size: 'large', accent: false },
    { x: 34, y: 21, size: 'medium', accent: true },
    { x: 45, y: 16, size: 'large', accent: true },
    { x: 57, y: 22, size: 'large', accent: false },
    { x: 17, y: 31, size: 'large', accent: true },
    { x: 29, y: 31, size: 'large', accent: false },
    { x: 42, y: 29, size: 'large', accent: true },
    { x: 52, y: 31, size: 'medium', accent: false },
    { x: 64, y: 33, size: 'large', accent: true },
    { x: 21, y: 42, size: 'large', accent: false },
    { x: 34, y: 42, size: 'large', accent: true },
    { x: 47, y: 41, size: 'large', accent: false },
    { x: 59, y: 42, size: 'medium', accent: true },
    { x: 13, y: 40, size: 'bud', accent: false },
    { x: 37, y: 15, size: 'bud', accent: true },
    { x: 68, y: 27, size: 'bud', accent: false },
    { x: 27, y: 48, size: 'bud', accent: true },
    { x: 52, y: 48, size: 'bud', accent: false },
  ];

  for (let i = 0; i < flowerSpots.length; i++) {
    const f = flowerSpots[i];
    const jx = Math.round((hash2D(i, 11, seed + 89) - 0.5) * 4);
    const jy = Math.round((hash2D(i, 23, seed + 97) - 0.5) * 3);
    drawBlossom(
      surf,
      f.x + jx,
      f.y + jy,
      f.accent ? accentFlower : primaryFlower,
      f.size,
      seed + i * 19
    );
  }

  // 6. Tufos de grama abraçando a base do arbusto + pétalas caídas no chão
  const baseGrassPal = { root: leaves.deep, mid: leaves.mid, tip: leaves.highlight };
  drawGrassTuft(surf, 15, baseY + 1, 0, baseGrassPal);
  drawGrassTuft(surf, 31, baseY + 2, 2, baseGrassPal);
  drawGrassTuft(surf, 53, baseY + 2, 0, baseGrassPal);
  drawGrassTuft(surf, 68, baseY + 1, 1, baseGrassPal);

  surf.setPixel(22, baseY + 2, primaryFlower.light);
  surf.setPixel(23, baseY + 2, primaryFlower.mid);
  surf.setPixel(43, baseY + 3, accentFlower.bright);
  surf.setPixel(44, baseY + 3, accentFlower.light);
  surf.setPixel(61, baseY + 2, primaryFlower.bright);
}

/**
 * Registra as 3 texturas procedurais de arbustos floridos góticos de Whisper Valley.
 */
export function registerProceduralFlowerBushTextures(scene: Phaser.Scene): void {
  for (const style of BUSH_STYLES) {
    createProceduralTexture(scene, style.key, 84, 62, (ctx, w, h) => {
      const surf = new PixelSurface(ctx, w, h);
      drawFlowerBush(surf, w, h, style);
      surf.commit(ctx);
    });
  }
}
