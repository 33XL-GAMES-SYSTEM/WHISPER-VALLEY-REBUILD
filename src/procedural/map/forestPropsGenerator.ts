import Phaser from 'phaser';
import { createProceduralTexture } from './worldConfig';
import { drawGrassTuft, hash2D, PixelSurface } from './pixelArtUtils';

/**
 * Gerador 100% Procedural dos Objetos da Clareira Secreta da Relíquia (NE):
 * - `map_ne_chest` (70x55 art px @ 2x = 140x110 world px):
 *   • Baú antigo gótico de carvalho escuro com tampa arqueada, cintas de ferro rebitado,
 *     cantoneiras metálicas, fechadura dourada oxidada, leve geada/musgo e sombra no solo.
 * - `map_ne_stump` (95x83 art px @ 2x = 190x165 world px):
 *   • Toco ancestral de pinheiro nodoso com raízes espessas, casca sulcada azul-ardósia,
 *     anéis concêntricos de crescimento, rachaduras radiais, musgo e cogumelos lunares pálidos.
 */

export const FOREST_PROP_KEYS = {
  chest: 'map_ne_chest',
  stump: 'map_ne_stump',
} as const;

export type ForestPropTextureKey =
  (typeof FOREST_PROP_KEYS)[keyof typeof FOREST_PROP_KEYS];

const CHEST_WOOD = {
  outline: 0x10131c,
  deep: 0x1f222e,
  dark: 0x2f313e,
  midDark: 0x42404d,
  mid: 0x57525e,
  light: 0x706a75,
  highlight: 0x8b8691,
  warmDark: 0x3b2c2a,
  warmMid: 0x543e38,
  warmLight: 0x6e5449,
} as const;

const IRON = {
  outline: 0x0d1018,
  dark: 0x262f40,
  mid: 0x435169,
  light: 0x677996,
  spec: 0x95aac7,
} as const;

const GOLD_LOCK = {
  outline: 0x24190a,
  dark: 0x7a571e,
  mid: 0xb88930,
  light: 0xe6be5c,
  bright: 0xfff09e,
} as const;

const STUMP_BARK = {
  outline: 0x101521,
  deep: 0x1c2436,
  dark: 0x29354d,
  midDark: 0x384866,
  mid: 0x4a5e82,
  light: 0x61789e,
  highlight: 0x7f96bd,
} as const;

const STUMP_RING = {
  outline: 0x1d2330,
  dark: 0x3b4457,
  midDark: 0x546075,
  mid: 0x6f7d94,
  light: 0x8a99b0,
  bright: 0xaab9cf,
  heart: 0x4b4a5e,
} as const;

const MOSS = {
  outline: 0x0d1715,
  dark: 0x1c362e,
  mid: 0x2e5444,
  light: 0x49755d,
  tip: 0x6d997c,
} as const;

function drawSoftShadow(
  surf: PixelSurface,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  maxAlpha: number
): void {
  const x0 = Math.max(0, Math.floor(cx - rx - 1));
  const x1 = Math.min(surf.w - 1, Math.ceil(cx + rx + 1));
  const y0 = Math.max(0, Math.floor(cy - ry - 1));
  const y1 = Math.min(surf.h - 1, Math.ceil(cy + ry + 1));
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const d = Math.hypot((x - cx) / rx, (y - cy) / ry);
      if (d >= 1) continue;
      const a = Math.round((1 - d) * (1 - d * 0.35) * maxAlpha);
      if (a > 4) surf.setPixel(x, y, 0x0b1017, a);
    }
  }
}

// ============================================================================
// 1. BAÚ ANTIGO GÓTICO (`map_ne_chest`, 70x55 art px -> 140x110 world px)
// ============================================================================

function drawAncientChest(surf: PixelSurface, w: number): void {
  const cx = Math.floor(w * 0.5); // 35
  const left = 10;
  const right = w - 11; // 59 (width = 50)
  const lidTop = 10;
  const seamY = 26;
  const botY = 47;

  // 1. Sombra suave no chão
  drawSoftShadow(surf, cx + 1, botY + 2, 29, 6.5, 155);

  // 2. Corpo inferior do baú em pranchas horizontais de carvalho antigo (y = seamY..botY)
  for (let y = seamY; y <= botY; y++) {
    for (let x = left; x <= right; x++) {
      if (x === left || x === right || y === botY) {
        surf.setPixel(x, y, CHEST_WOOD.outline);
        continue;
      }
      const g = hash2D(x, y, 9103);
      const nx = (x - left) / (right - left); // 0..1
      const plankRow = (y - seamY) % 5;

      let col: number;
      if (plankRow === 0) {
        col = CHEST_WOOD.deep; // junta entre pranchas
      } else if (y === seamY + 1) {
        col = CHEST_WOOD.deep; // sombra direta sob a borda da tampa
      } else {
        const shade = (1 - nx) * 0.5 + (g - 0.5) * 0.18 - ((y - seamY) / 22) * 0.28;
        if (shade > 0.44) col = CHEST_WOOD.warmLight;
        else if (shade > 0.24) col = CHEST_WOOD.warmMid;
        else if (shade > 0.06) col = CHEST_WOOD.midDark;
        else col = CHEST_WOOD.dark;
      }
      surf.setPixel(x, y, col);
    }
  }

  // 3. Tampa arqueada cilíndrica (y = lidTop..seamY)
  for (let y = lidTop; y <= seamY; y++) {
    const t = (y - lidTop) / (seamY - lidTop); // 0 = crista, 1 = junta
    // Recorte arredondado nas extremidades da tampa arqueada
    const inset = t < 0.25 ? Math.round((0.25 - t) * 14) : 0;
    const x0 = left - 1 + inset;
    const x1 = right + 1 - inset;

    // Curvatura de luz cilíndrica na tampa (topo-esquerda recebe luar!)
    const arcLight = Math.sin((1 - t * 0.85) * Math.PI * 0.65);

    for (let x = x0; x <= x1; x++) {
      if (y === lidTop || y === seamY || x === x0 || x === x1) {
        surf.setPixel(x, y, CHEST_WOOD.outline);
        continue;
      }
      const g = hash2D(x, y, 9127);
      const nx = (x - left) / (right - left);
      const plankSeam = (y - lidTop) % 4 === 0 && y > lidTop + 1;

      let col: number;
      if (plankSeam) {
        col = CHEST_WOOD.deep;
      } else {
        const lum = arcLight * 0.72 + (1 - nx) * 0.34 + (g - 0.5) * 0.14;
        if (lum > 0.92) col = CHEST_WOOD.highlight;
        else if (lum > 0.72) col = CHEST_WOOD.light;
        else if (lum > 0.52) col = CHEST_WOOD.warmLight;
        else if (lum > 0.34) col = CHEST_WOOD.warmMid;
        else col = CHEST_WOOD.warmDark;
      }

      // Leve toque de musgo úmido repousando no canto sombreado da tampa
      if (y <= lidTop + 3 && nx > 0.62 && hash2D(Math.floor(x / 2), y, 9151) > 0.68) {
        col = g > 0.45 ? MOSS.light : MOSS.mid;
      }
      surf.setPixel(x, y, col);
    }
  }

  // 4. Cintas verticais de ferro forjado com rebites + cantoneiras reforçadas
  const strapXs = [left + 1, left + 12, right - 14, right - 3];
  for (const sx of strapXs) {
    const sw = 3;
    for (let y = lidTop + 1; y <= botY - 1; y++) {
      // Respeita o recorte arredondado no topo da tampa
      const t = Math.max(0, (y - lidTop) / (seamY - lidTop));
      const inset = y < seamY && t < 0.25 ? Math.round((0.25 - t) * 14) : 0;
      if (sx < left - 1 + inset || sx + sw - 1 > right + 1 - inset) continue;

      for (let dx = 0; dx < sw; dx++) {
        const px = sx + dx;
        if (y === seamY) {
          surf.setPixel(px, y, IRON.outline);
          continue;
        }
        const isRivet = dx === 1 && (y === lidTop + 5 || y === seamY - 5 || y === seamY + 6 || y === botY - 5);
        if (isRivet) {
          surf.setPixel(px, y, IRON.spec);
        } else if (dx === 0) {
          surf.setPixel(px, y, y < seamY ? IRON.light : IRON.mid);
        } else if (dx === 1) {
          surf.setPixel(px, y, y < lidTop + 7 ? IRON.spec : IRON.light);
        } else {
          surf.setPixel(px, y, IRON.dark);
        }
      }
      // Sombra lateral da cinta sobre a madeira
      surf.setPixel(sx + sw, y, CHEST_WOOD.outline, 190);
    }
  }

  // Friso metálico horizontal na base inferior do baú
  for (let x = left + 1; x <= right - 1; x++) {
    surf.setPixel(x, botY - 2, x < cx ? IRON.mid : IRON.dark);
    surf.setPixel(x, botY - 1, IRON.dark);
  }

  // 5. Fechadura dourada ornamentada no centro da junta (cx, y = 23..33)
  for (let y = 23; y <= 33; y++) {
    const hw = y <= 24 || y >= 32 ? 3 : 4;
    for (let dx = -hw; dx <= hw; dx++) {
      const px = cx + dx;
      if (y === 23 || y === 33 || Math.abs(dx) === hw) {
        surf.setPixel(px, y, GOLD_LOCK.outline);
        continue;
      }
      const col =
        dx < 0 && y < 28
          ? GOLD_LOCK.bright
          : dx <= 0
            ? GOLD_LOCK.light
            : y > 29
              ? GOLD_LOCK.dark
              : GOLD_LOCK.mid;
      surf.setPixel(px, y, col);
    }
  }
  // Buraco da fechadura escuro no centro
  surf.setPixel(cx, 27, GOLD_LOCK.outline);
  surf.setPixel(cx, 28, GOLD_LOCK.outline);
  surf.setPixel(cx, 29, GOLD_LOCK.outline);
  surf.setPixel(cx - 1, 27, GOLD_LOCK.outline);
  surf.setPixel(cx + 1, 27, GOLD_LOCK.outline);

  // 6. Tufos de grama escura e musgo abraçando os cantos da base do baú
  const grassPal = { root: MOSS.dark, mid: MOSS.mid, tip: MOSS.tip };
  drawGrassTuft(surf, left + 2, botY + 1, 0, grassPal);
  drawGrassTuft(surf, right - 3, botY + 1, 1, grassPal);
  drawGrassTuft(surf, cx + 10, botY + 2, 2, grassPal);
}

// ============================================================================
// 2. TOCO ANCESTRAL MUSGOSO (`map_ne_stump`, 95x83 art px -> 190x165 world px)
// ============================================================================

function drawAncientStump(surf: PixelSurface, w: number, h: number): void {
  const cx = Math.floor(w * 0.5); // 47
  const topCy = 26;
  const topRx = 26;
  const topRy = 12;
  const botY = 67;

  // 1. Sombra ambiente ampla sob as raízes
  drawSoftShadow(surf, cx + 1, botY + 2, 41, 11, 150);

  // 2. Tronco nodoso + raízes em contra-forte abrindo até o solo (y = topCy..botY + 6)
  const mask = new Uint8Array(w * h);
  for (let y = topCy; y <= botY + 6; y++) {
    const t = Math.max(0, (y - topCy) / (botY - topCy)); // 0..1+
    // Alargamento progressivo das raízes próximo ao chão
    const flare = Math.pow(Math.min(1.12, t), 2.35) * 18;
    const halfW = topRx + flare;

    for (let x = 2; x < w - 2; x++) {
      const dx = x - cx;
      const nx = dx / Math.max(1, halfW);
      if (Math.abs(nx) > 1.0) continue;

      // Ondulação de raízes grandes saindo na base (4 raízes principais)
      const rootWave =
        Math.sin(nx * Math.PI * 3.5 + 0.4) * 3.8 +
        Math.cos(nx * Math.PI * 5.0 - 0.8) * 2.2;
      const maxLocalY = botY + Math.round(rootWave * Math.min(1, t * 1.4));
      if (y > maxLocalY) continue;

      // Recorta cavidades orgânicas entre as raízes inferiores
      if (t > 0.78 && Math.abs(Math.sin(nx * Math.PI * 2.6)) < 0.16 && y > botY - 3) {
        continue;
      }

      mask[y * w + x] = 1;
    }
  }

  // Renderiza casca sulcada azul-ardósia com luz topo-esquerda e musgo
  for (let y = topCy; y <= botY + 6; y++) {
    const t = Math.max(0, (y - topCy) / (botY - topCy));
    for (let x = 2; x < w - 2; x++) {
      const idx = y * w + x;
      if (!mask[idx]) continue;

      const isBorder = !mask[idx - 1] || !mask[idx + 1] || !mask[idx + w];
      if (isBorder) {
        surf.setPixel(x, y, STUMP_BARK.outline);
        continue;
      }

      const nx = (x - cx) / (topRx + 14);
      const g = hash2D(x, y, 9311);
      // Sulcos verticais profundos acompanhando o flare das raízes
      const warpedX = (x - cx) / (1 + t * 0.42);
      const ridge = Math.sin(warpedX * 0.72 + Math.sin(y * 0.16) * 0.9);
      const groove = ridge < -0.52;
      const crest = ridge > 0.58;

      let lum = 0.52 - nx * 0.42 - t * 0.14 + (g - 0.5) * 0.12;
      if (groove) lum -= 0.34;
      else if (crest) lum += 0.18;

      let col: number;
      if (lum > 0.78) col = STUMP_BARK.highlight;
      else if (lum > 0.6) col = STUMP_BARK.light;
      else if (lum > 0.44) col = STUMP_BARK.mid;
      else if (lum > 0.28) col = STUMP_BARK.midDark;
      else if (lum > 0.14) col = STUMP_BARK.dark;
      else col = STUMP_BARK.deep;

      // Musgo verde-esmeralda crescendo nas fendas e raízes sombreadas
      const mossNoise = hash2D(Math.floor(x / 4), Math.floor(y / 3), 9341);
      if (t > 0.48 && mossNoise > 0.62 && (groove || t > 0.76)) {
        col = g < 0.35 ? MOSS.dark : g < 0.7 ? MOSS.mid : MOSS.light;
      }

      surf.setPixel(x, y, col);
    }
  }

  // 3. Superfície cortada elíptica no topo (anéis concêntricos + rachaduras radiais!)
  for (let y = topCy - topRy - 2; y <= topCy + topRy + 2; y++) {
    for (let x = cx - topRx - 2; x <= cx + topRx + 2; x++) {
      const nx = (x - cx) / topRx;
      const ny = (y - topCy) / topRy;
      const ang = Math.atan2(ny, nx);
      const barkBump = Math.sin(ang * 9 + 0.5) * 0.045 + Math.cos(ang * 5) * 0.03;
      const d = Math.hypot(nx, ny) + barkBump;
      if (d > 1.0) continue;

      const g = hash2D(x, y, 9403);

      if (d > 0.92) {
        // Contorno escuro da borda da casca
        surf.setPixel(x, y, STUMP_BARK.outline);
        continue;
      }
      if (d > 0.82) {
        // Anel externo da casca visto de cima
        surf.setPixel(x, y, nx + ny < 0 ? STUMP_BARK.light : STUMP_BARK.dark);
        continue;
      }

      // Anéis anuais de crescimento da madeira cortada
      const ringWave = Math.sin(d * 26 + Math.sin(ang * 3) * 0.8);
      const isRingLine = ringWave > 0.66;
      const lightDir = 0.56 - nx * 0.24 - ny * 0.22 + (g - 0.5) * 0.1;

      let col: number;
      if (d < 0.16) {
        col = STUMP_RING.heart; // cerne central
      } else if (isRingLine) {
        col = lightDir > 0.5 ? STUMP_RING.midDark : STUMP_RING.dark;
      } else if (lightDir > 0.68) {
        col = STUMP_RING.bright;
      } else if (lightDir > 0.52) {
        col = STUMP_RING.light;
      } else {
        col = STUMP_RING.mid;
      }

      // 3 rachaduras radiais saindo do cerne
      const crack1 = Math.abs(ang - 0.35) < 0.06 && d > 0.1 && d < 0.78;
      const crack2 = Math.abs(ang + 2.15) < 0.055 && d > 0.12 && d < 0.72;
      const crack3 = Math.abs(ang - 2.4) < 0.05 && d > 0.15 && d < 0.65;
      if (crack1 || crack2 || crack3) {
        col = STUMP_RING.outline;
      }

      // Mancha de musgo subindo pela beirada leste do corte
      if (d > 0.58 && nx > 0.32 && hash2D(Math.floor(x / 3), Math.floor(y / 2), 9437) > 0.52) {
        col = g > 0.45 ? MOSS.light : MOSS.mid;
      }

      surf.setPixel(x, y, col);
    }
  }

  // 4. Pequenos cogumelos pálidos de floresta crescendo na lateral sombreada do toco
  const drawMushroom = (mx: number, my: number, capW: number) => {
    // Haste clara
    surf.setPixel(mx, my + 1, 0xcfd6de);
    surf.setPixel(mx, my + 2, 0x9aa5b5);
    surf.setPixel(mx + 1, my + 1, 0x768396);
    // Chapéu arredondado pálido com contorno escuro
    for (let dx = -capW; dx <= capW; dx++) {
      surf.setPixel(mx + dx, my, dx < 0 ? 0xeef2f7 : 0xb5c2d4);
      if (Math.abs(dx) < capW) surf.setPixel(mx + dx, my - 1, dx <= 0 ? 0xffffff : 0xd4dfeb);
      surf.setPixel(mx + dx, my - 2, STUMP_BARK.outline);
    }
    surf.setPixel(mx - capW - 1, my, STUMP_BARK.outline);
    surf.setPixel(mx + capW + 1, my, STUMP_BARK.outline);
  };
  drawMushroom(cx + 15, 53, 3);
  drawMushroom(cx + 21, 56, 2);
  drawMushroom(cx - 19, 57, 2);

  // 5. Tufos de grama escura abraçando as raízes
  const grassPal = { root: MOSS.dark, mid: MOSS.mid, tip: MOSS.tip };
  drawGrassTuft(surf, 14, botY + 2, 0, grassPal);
  drawGrassTuft(surf, 32, botY + 5, 2, grassPal);
  drawGrassTuft(surf, 66, botY + 4, 1, grassPal);
  drawGrassTuft(surf, 80, botY + 1, 0, grassPal);
}

/**
 * Registra as texturas procedurais do Baú Antigo e do Toco Ancestral da clareira NE.
 */
export function registerProceduralForestPropTextures(scene: Phaser.Scene): void {
  createProceduralTexture(scene, FOREST_PROP_KEYS.chest, 70, 55, (ctx, w, h) => {
    const surf = new PixelSurface(ctx, w, h);
    drawAncientChest(surf, w);
    surf.commit(ctx);
  });

  createProceduralTexture(scene, FOREST_PROP_KEYS.stump, 95, 83, (ctx, w, h) => {
    const surf = new PixelSurface(ctx, w, h);
    drawAncientStump(surf, w, h);
    surf.commit(ctx);
  });
}
