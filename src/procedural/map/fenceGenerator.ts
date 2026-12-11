import Phaser from 'phaser';
import { createProceduralTexture } from './worldConfig';
import {
  drawBeveledStone,
  drawGrassTuft,
  hash2D,
  PixelSurface,
  WHISPER_STONE_PALETTE,
} from './pixelArtUtils';

/**
 * Paleta de madeira envelhecida gótica de Whisper Valley (carvalho cinza-ardósia com veios,
 * ferragens forjadas e musgo úmido na base dos mourões).
 */
const WOOD = {
  outline: 0x100f17,
  deepShadow: 0x1e1b27,
  shadow: 0x2c2837,
  midDark: 0x3b3648,
  mid: 0x4c475b,
  midLight: 0x605b70,
  highlight: 0x787389,
  specular: 0x948fa6,
  ironOutline: 0x11131b,
  ironDark: 0x252a36,
  ironMid: 0x3e4657,
  ironSpec: 0x6c778c,
  mossDark: 0x23332d,
  mossMid: 0x384e43,
  mossLight: 0x556d5c,
} as const;

export const FENCE_TILE_KEY = 'map_fence_hq';
export const FENCE_ENDPOST_KEY = 'map_fence_endpost_hq';
export const FENCE_TILE_WORLD_W = 648; // 216 * 3
export const FENCE_TILE_WORLD_H = 114; // 38 * 3
export const FENCE_ENDPOST_WORLD_W = 78; // 26 * 3
export const FENCE_ENDPOST_WORLD_H = 126; // 42 * 3

/**
 * Desenha uma viga horizontal de madeira envelhecida com contorno de 1px,
 * chanfro iluminado no topo, veios horizontais e sombra nas junções com os mourões.
 */
function drawHorizontalRail(
  surf: PixelSurface,
  w: number,
  yTop: number,
  thickness: number,
  postCenters: readonly number[],
  postHalfW: number,
  seed: number
): void {
  const yBot = yTop + thickness - 1;
  for (let x = 0; x < w; x++) {
    // Distância até o mourão mais próximo (com wrap toroidal) para sombra de encaixe
    let minPostDist = 999;
    let isRightOfPost = false;
    for (const pc of postCenters) {
      let dx = x - pc;
      if (dx > w / 2) dx -= w;
      if (dx < -w / 2) dx += w;
      const dist = Math.abs(dx) - postHalfW;
      if (dist < minPostDist) {
        minPostDist = dist;
        isRightOfPost = dx > 0;
      }
    }

    // Lascado sutil eventual na borda superior da régua
    const chip = hash2D(Math.floor(x / 3), yTop, seed + 17) > 0.93 && minPostDist > 4 ? 1 : 0;

    for (let y = yTop + chip; y <= yBot; y++) {
      const dy = y - yTop;
      const grain = hash2D(Math.floor(x / 4), y, seed + 41);
      const fine = hash2D(x, y, seed + 83);

      let col: number;
      if (y === yTop + chip || y === yBot) {
        col = WOOD.outline;
      } else if (dy === 1 + chip) {
        // Chanfro superior iluminado pela luz fria do vale
        col = grain > 0.62 ? WOOD.specular : grain > 0.28 ? WOOD.highlight : WOOD.midLight;
      } else if (dy === thickness - 2) {
        // Borda inferior sombreada da viga
        col = grain > 0.68 ? WOOD.midDark : WOOD.shadow;
      } else {
        // Miolo com veios horizontais da madeira
        const v = grain * 0.65 + fine * 0.35;
        if (v > 0.72) col = WOOD.midLight;
        else if (v > 0.38) col = WOOD.mid;
        else col = WOOD.midDark;
      }

      // Sombra projetada pelo mourão à esquerda da viga (luz vem topo-esquerda!)
      if (y > yTop + chip && y < yBot) {
        if (minPostDist >= 0 && minPostDist <= (isRightOfPost ? 3 : 1)) {
          col = minPostDist <= 1 ? WOOD.deepShadow : WOOD.shadow;
        }
      }

      surf.setPixel(x, y, col);
    }
  }
}

/**
 * Desenha um mourão vertical gótico com topo chanfrado em pirâmide,
 * textura de veios verticais, abraçadeiras/pregos de ferro e musgo na base.
 */
function drawFencePost(
  surf: PixelSurface,
  cx: number,
  yTop: number,
  yBase: number,
  postW: number,
  railYs: readonly number[],
  opts: {
    readonly lean?: number;
    readonly mossLevel: number;
    readonly ironBand?: boolean;
    readonly seed: number;
  }
): void {
  const halfW = Math.floor(postW / 2);
  const lean = opts.lean ?? 0;

  // 1. Sombra suave elíptica no chão sob a base do mourão
  const shRx = halfW + 4;
  const shRy = 3.5;
  for (let sy = Math.floor(yBase - 1); sy <= Math.ceil(yBase + 4); sy++) {
    for (let sx = cx - shRx; sx <= cx + shRx; sx++) {
      const nx = (sx - cx) / shRx;
      const ny = (sy - (yBase + 1)) / shRy;
      const d = Math.hypot(nx, ny);
      if (d >= 1) continue;
      const alpha = Math.round((1 - d) * (1 - d) * 145);
      if (alpha > 6) surf.setPixel(sx, sy, 0x0b1213, alpha);
    }
  }

  // 2. Corpo do mourão + topo chanfrado em pirâmide gótica (4px de cap)
  const capH = 4;
  for (let y = yTop; y <= yBase; y++) {
    const t = (y - yTop) / Math.max(1, yBase - yTop);
    const shiftX = Math.round(lean * (1 - t));
    const inset =
      y === yTop ? 2 : y === yTop + 1 ? 1 : 0;
    const xL = cx + shiftX - halfW + inset;
    const xR = cx + shiftX + halfW - (postW % 2 === 0 ? 1 : 0) - inset;

    for (let x = xL; x <= xR; x++) {
      const relX = (x - xL) / Math.max(1, xR - xL);
      const isBorder =
        x === xL ||
        x === xR ||
        y === yTop ||
        y === yBase ||
        (y === yTop + 1 && (x === xL || x === xR));

      let col: number;
      if (isBorder) {
        col = WOOD.outline;
      } else if (y < yTop + capH) {
        // Face chanfrada iluminada do chapéu do mourão
        if (y === yTop + 1) {
          col = relX < 0.65 ? WOOD.specular : WOOD.highlight;
        } else if (y === yTop + 2) {
          col = relX < 0.35 ? WOOD.specular : relX < 0.72 ? WOOD.highlight : WOOD.mid;
        } else {
          // Vinco escuro logo abaixo do chapéu
          col = relX < 0.30 ? WOOD.mid : WOOD.shadow;
        }
      } else {
        // Corpo principal com iluminação direcional topo-esquerda + veios verticais de madeira
        const groove = hash2D(x, Math.floor(y / 3), opts.seed + 29);
        const micro = hash2D(x, y, opts.seed + 71);
        if (y === yTop + capH) {
          // Borda superior do fuste logo abaixo do cap
          col = relX < 0.45 ? WOOD.highlight : WOOD.midDark;
        } else if (relX < 0.24) {
          col = groove > 0.48 ? WOOD.highlight : WOOD.midLight;
        } else if (relX < 0.52) {
          col = groove > 0.70 ? WOOD.midLight : groove < 0.22 ? WOOD.midDark : WOOD.mid;
        } else if (relX < 0.78) {
          col = groove > 0.65 ? WOOD.mid : WOOD.midDark;
        } else {
          col = micro > 0.65 ? WOOD.midDark : WOOD.shadow;
        }

        // Musgo úmido subindo pela base do mourão
        const fromBase = yBase - y;
        if (fromBase <= 5 && opts.mossLevel > 0) {
          const mossChance = opts.mossLevel * (1 - fromBase / 6);
          if (hash2D(x, y, opts.seed + 193) < mossChance) {
            col = fromBase <= 1 ? WOOD.mossDark : relX < 0.45 ? WOOD.mossLight : WOOD.mossMid;
          }
        }
      }

      surf.setPixel(x, y, col);
    }
  }

  // 3. Ferragens / pregos forjados na altura de cada viga horizontal
  for (let ri = 0; ri < railYs.length; ri++) {
    const ry = railYs[ri] + 2;
    const shiftX = Math.round(lean * (1 - (ry - yTop) / Math.max(1, yBase - yTop)));
    if (opts.ironBand) {
      // Cinta de ferro completa abraçando o mourão
      for (let x = cx + shiftX - halfW + 1; x <= cx + shiftX + halfW - (postW % 2 === 0 ? 1 : 0) - 1; x++) {
        const relX = (x - (cx + shiftX - halfW)) / postW;
        surf.setPixel(x, ry - 1, WOOD.ironOutline);
        surf.setPixel(x, ry, relX < 0.38 ? WOOD.ironSpec : relX < 0.72 ? WOOD.ironMid : WOOD.ironDark);
        surf.setPixel(x, ry + 1, WOOD.ironDark);
      }
    } else {
      // Par de pregos/rebites forjados com brilho metálico
      const nx1 = cx + shiftX - 2;
      const nx2 = cx + shiftX + 1;
      surf.setPixel(nx1, ry, WOOD.ironOutline);
      surf.setPixel(nx1, ry - 1, WOOD.ironSpec);
      surf.setPixel(nx2, ry, WOOD.ironOutline);
      surf.setPixel(nx2, ry - 1, WOOD.ironMid);
    }
  }
}

/**
 * Registra as texturas procedurais artesanais das cercas góticas da vila:
 * - `map_fence_hq` (216x38 @ 3x = 648x114 world px): 6 vãos únicos por ciclo contínuo sem costura!
 * - `map_fence_endpost_hq` (26x42 @ 3x = 78x126 world px): pilares robustos de madeira e pedra nas pontas e entradas da avenida!
 */
export function registerProceduralFenceTextures(scene: Phaser.Scene): void {
  // 1. TRECHO CONTÍNUO DE CERCA COM 6 MOURÕES VARIADOS (216x38 art px @ 3x = 648x114 world px)
  createProceduralTexture(scene, FENCE_TILE_KEY, 216, 38, (ctx, w, h) => {
    const surf = new PixelSurface(ctx, w, h);
    const bayW = 36;
    const postCount = 6;
    const postCenters = Array.from({ length: postCount }, (_, i) => Math.floor(bayW / 2) + i * bayW);
    const yBase = 32;
    const upperRailY = 12;
    const lowerRailY = 22;

    // 1a. Sombra contínua sutil projetada pelas vigas no gramado abaixo da cerca
    for (let x = 0; x < w; x++) {
      for (let sy = 31; sy <= 35; sy++) {
        const dist = Math.abs(sy - 33) / 2.5;
        const alpha = Math.round((1 - dist) * 68);
        if (alpha > 4) surf.setPixel(x, sy, 0x0b1213, alpha);
      }
    }

    // 1b. Duas vigas horizontais de madeira envelhecida (passando atrás dos mourões frontais)
    drawHorizontalRail(surf, w, upperRailY, 6, postCenters, 5, 5101);
    drawHorizontalRail(surf, w, lowerRailY, 6, postCenters, 5, 5209);

    // 1c. Travessa diagonal sutil de reforço em 1 dos 6 vãos para aspecto artesanal autêntico
    const braceX0 = postCenters[2] + 4;
    const braceX1 = postCenters[3] - 5;
    for (let x = braceX0; x <= braceX1; x++) {
      const t = (x - braceX0) / Math.max(1, braceX1 - braceX0);
      const y = Math.round(lowerRailY + 1 - t * (lowerRailY - upperRailY - 3));
      surf.setPixel(x, y - 1, WOOD.outline);
      surf.setPixel(x, y, WOOD.midLight);
      surf.setPixel(x, y + 1, WOOD.midDark);
      surf.setPixel(x, y + 2, WOOD.outline);
    }

    // 1d. Os 6 mourões góticos individuais com variação sutil de altura, musgo e ferragens
    const postTops = [4, 5, 4, 6, 4, 5];
    const postMoss = [0.65, 0.35, 0.78, 0.45, 0.25, 0.72];

    for (let i = 0; i < postCount; i++) {
      drawFencePost(surf, postCenters[i], postTops[i], yBase, 10, [upperRailY, lowerRailY], {
        lean: 0,
        mossLevel: postMoss[i],
        ironBand: i === 0 || i === 3,
        seed: 6100 + i * 137,
      });
    }

    // 1e. Tufinhos de grama abraçando a base de alguns mourões para assentar a cerca no gramado
    const tuftPosts = [0, 2, 3, 5];
    for (let idx = 0; idx < tuftPosts.length; idx++) {
      const pc = postCenters[tuftPosts[idx]];
      const side = idx % 2 === 0 ? -5 : 5;
      drawGrassTuft(surf, pc + side, yBase + 2, idx % 3, {
        root: WOOD.mossDark,
        mid: WOOD.mossMid,
        tip: WOOD.mossLight,
      });
    }

    surf.commit(ctx);
  });

  // 2. PILAR ROBUSTO DE EXTREMIDADE / ENTRADA DA AVENIDA (26x42 art px @ 3x = 78x126 world px)
  createProceduralTexture(scene, FENCE_ENDPOST_KEY, 26, 42, (ctx, w, h) => {
    const surf = new PixelSurface(ctx, w, h);
    const cx = Math.floor(w / 2);
    const baseY = 36;

    // 2a. Sombra orgânica de contato no solo sob o pilar de pedra + madeira
    for (let sy = 33; sy <= 40; sy++) {
      for (let sx = 2; sx < w - 2; sx++) {
        const nx = (sx - cx) / 11;
        const ny = (sy - 36.5) / 3.8;
        const d = Math.hypot(nx, ny);
        if (d >= 1) continue;
        const alpha = Math.round((1 - d) * (1 - d) * 165);
        if (alpha > 6) surf.setPixel(sx, sy, 0x0a1112, alpha);
      }
    }

    // 2b. Pilar principal de carvalho largo com cinta metálica e topo escalonado
    drawFencePost(surf, cx, 4, 32, 14, [15, 25], {
      lean: 0,
      mossLevel: 0.45,
      ironBand: true,
      seed: 8821,
    });

    // 2c. Remate metálico forjado no alto do pilar (finial gótico discreto)
    surf.fillRect(cx - 2, 1, 5, 3, WOOD.ironOutline);
    surf.setPixel(cx - 1, 2, WOOD.ironSpec);
    surf.setPixel(cx, 2, WOOD.ironMid);
    surf.setPixel(cx + 1, 2, WOOD.ironDark);
    surf.setPixel(cx, 1, WOOD.ironSpec);

    // 2d. Base/pedestal de pedra cinzelada com musgo ancorando o pilar no chão
    drawBeveledStone(surf, cx - 9, 30, 18, 8, WHISPER_STONE_PALETTE, {
      rounded: true,
      moss: 0.55,
      crack: true,
      toneShift: -0.15,
      seed: 9103,
    });

    // 2e. Tufos sutis de grama abraçando o pedestal de pedra
    drawGrassTuft(surf, cx - 9, baseY + 1, 0, {
      root: WOOD.mossDark,
      mid: WOOD.mossMid,
      tip: WOOD.mossLight,
    });
    drawGrassTuft(surf, cx + 8, baseY + 1, 2, {
      root: WOOD.mossDark,
      mid: WOOD.mossMid,
      tip: WOOD.mossLight,
    });

    surf.commit(ctx);
  });
}
