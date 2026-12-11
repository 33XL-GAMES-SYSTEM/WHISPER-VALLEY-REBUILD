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
 * Gerador 100% Procedural do Píer de Madeira e Pedra Submersa do Lago Negro (escala 3x):
 * - `map_pier` (87x210 art px @ 3x = 261x630):
 *   • Encontro de margem em pedras chanfradas e grama na entrada norte (y=0..53)
 *   • 25 pranchas horizontais de madeira envelhecida individualmente texturizadas com veios,
 *     nós, pregos de ferro, variação tonal, manchas úmidas e musgo nas beiradas
 *   • Longarinas laterais chanfradas e 5 pares de estacas/cabeços de amarração cilíndricos
 *     com anéis de ferro, corda de cânhamo enrolada e cordame lateral
 *   • Lanterna de cais acesa em latão/ferro no cabeço sudoeste projetando reflexo âmbar na água
 *   • Viga frontal + 4 estacas submersas com algas úmidas, sombra na água e espuma de marola
 * - `map_lake_rock` (100x63 art px @ 3x = 300x189):
 *   • Rocha lacustre gótica musgosa parcialmente submersa com linha úmida escura e espuma na água.
 */

export const PIER_TEXTURE_KEY = 'map_pier';
export const LAKE_ROCK_TEXTURE_KEY = 'map_lake_rock';

const DECK_WOOD = {
  outline: 0x100e16,
  deepShadow: 0x1c1721,
  shadow: 0x2b232e,
  midDark: 0x3d323e,
  mid: 0x524450,
  midLight: 0x675762,
  highlight: 0x7f6e77,
  specular: 0x99888f,
  warmDark: 0x45322e,
  warmMid: 0x5d453d,
  warmLight: 0x765a4e,
  wetDark: 0x212430,
  wetMid: 0x313646,
  mossDark: 0x1e332b,
  mossMid: 0x314e3e,
  mossLight: 0x4a6c54,
} as const;

const POST_WOOD = {
  outline: 0x0e0c14,
  deepShadow: 0x1b151e,
  dark: 0x2c222a,
  mid: 0x41323a,
  light: 0x5a474d,
  highlight: 0x766164,
  capSpec: 0x968180,
} as const;

const IRON = {
  outline: 0x0b0e15,
  dark: 0x202736,
  mid: 0x3d485e,
  light: 0x647491,
  spec: 0x92a4c2,
} as const;

const ROPE = {
  outline: 0x1c150e,
  dark: 0x52402b,
  mid: 0x7b6344,
  light: 0xa68961,
  highlight: 0xcbb086,
} as const;

const WATER_FX = {
  deepShadow: 0x0d1a2e,
  algaeDark: 0x172b2c,
  algaeMid: 0x24423f,
  foamMid: 0x7ba4c4,
  foamBright: 0xb7d6ec,
  foamSpec: 0xdef0fc,
} as const;

const GRASS_PAL = {
  root: 0x182b24,
  mid: 0x2d4b3d,
  tip: 0x4b705a,
} as const;

function drawWarmGlow(
  surf: PixelSurface,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  maxAlpha: number,
  rgb = 0xf2ab3a
): void {
  for (let dy = -ry; dy <= ry; dy++) {
    for (let dx = -rx; dx <= rx; dx++) {
      const d = Math.hypot(dx / rx, dy / ry);
      if (d >= 1) continue;
      const a = Math.round(maxAlpha * (1 - d) * (1 - d));
      if (a > 2) surf.setPixel(cx + dx, cy + dy, rgb, a);
    }
  }
}

/**
 * Desenha anéis sutis de espuma de marola ao redor de uma estaca submersa na água.
 */
function drawWaterRippleRing(
  surf: PixelSurface,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  seed: number
): void {
  for (let dy = -ry - 2; dy <= ry + 2; dy++) {
    for (let dx = -rx - 2; dx <= rx + 2; dx++) {
      const d = Math.hypot(dx / rx, dy / ry);
      const px = cx + dx;
      const py = cy + dy;
      const g = hash2D(px, py, seed);
      if (d >= 0.85 && d <= 1.12 && g > 0.28) {
        surf.setPixel(
          px,
          py,
          dy < 0 || g > 0.72 ? WATER_FX.foamBright : WATER_FX.foamMid,
          dy > 0 ? 175 : 210
        );
      } else if (d >= 1.25 && d <= 1.42 && Math.abs(dy) <= ry && g > 0.62) {
        surf.setPixel(px, py, WATER_FX.foamMid, 115);
      }
    }
  }
}

/**
 * Estaca / cabeço cilíndrico de amarração do píer com anéis de topo, cinta de ferro e corda opcional.
 */
function drawDockBollard(
  surf: PixelSurface,
  cx: number,
  topY: number,
  hasRopeCoil: boolean,
  inWater: boolean,
  seed: number
): void {
  const rx = 5;
  const bodyH = 12;

  // Sombra projetada pelo cabeço sobre o deck/água
  for (let dy = 2; dy <= bodyH + 5; dy++) {
    for (let dx = -rx + 1; dx <= rx + 4; dx++) {
      const dist = Math.hypot((dx - 2) / (rx + 2), (dy - bodyH) / 5);
      if (dist < 1) {
        surf.setPixel(cx + dx, topY + dy, 0x0b0e18, Math.round(95 * (1 - dist)));
      }
    }
  }

  // Corpo cilíndrico vertical da estaca
  for (let dy = 0; dy <= bodyH; dy++) {
    const py = topY + dy;
    const isWet = inWater && dy >= bodyH - 3;
    for (let dx = -rx; dx <= rx; dx++) {
      const px = cx + dx;
      const absDx = Math.abs(dx);
      const atBotEdge = dy === bodyH && absDx <= rx - 1;
      if (absDx === rx || atBotEdge) {
        surf.setPixel(px, py, POST_WOOD.outline);
        continue;
      }
      const g = hash2D(px, Math.floor(py / 2), seed + 17);
      let col: number;
      if (isWet) {
        col = dx < 0 ? WATER_FX.algaeMid : WATER_FX.algaeDark;
      } else if (dx <= -3) {
        col = g > 0.5 ? POST_WOOD.highlight : POST_WOOD.light;
      } else if (dx <= 0) {
        col = g > 0.55 ? POST_WOOD.light : POST_WOOD.mid;
      } else if (dx <= 2) {
        col = g > 0.5 ? POST_WOOD.mid : POST_WOOD.dark;
      } else {
        col = POST_WOOD.deepShadow;
      }
      surf.setPixel(px, py, col);
    }
  }

  // Cinta de ferro forjado logo abaixo do topo da estaca
  const bandY = topY + 3;
  for (let dx = -rx; dx <= rx; dx++) {
    const px = cx + dx;
    surf.setPixel(px, bandY - 1, IRON.outline);
    surf.setPixel(px, bandY + 2, IRON.outline);
    if (Math.abs(dx) === rx) {
      surf.setPixel(px, bandY, IRON.outline);
      surf.setPixel(px, bandY + 1, IRON.outline);
    } else {
      surf.setPixel(px, bandY, dx < -1 ? IRON.spec : dx < 2 ? IRON.light : IRON.mid);
      surf.setPixel(px, bandY + 1, dx < 1 ? IRON.mid : IRON.dark);
    }
  }

  // Corda de cânhamo grossa enrolada em 3 voltas ao redor do cabeço
  if (hasRopeCoil) {
    for (let turn = 0; turn < 3; turn++) {
      const ry = topY + 6 + turn * 2;
      for (let dx = -rx - 1; dx <= rx + 1; dx++) {
        const px = cx + dx;
        const twist = (dx + turn * 2 + 10) % 3;
        if (Math.abs(dx) === rx + 1) {
          surf.setPixel(px, ry, ROPE.outline);
          surf.setPixel(px, ry + 1, ROPE.outline);
        } else {
          const topCol =
            dx < 0 ? (twist === 0 ? ROPE.highlight : ROPE.light) : twist === 0 ? ROPE.light : ROPE.mid;
          const botCol = dx < 1 ? ROPE.mid : ROPE.dark;
          surf.setPixel(px, ry, topCol);
          surf.setPixel(px, ry + 1, botCol);
        }
      }
    }
  }

  // Topo arredondado em corte transversal com anéis de madeira iluminados pela lua
  for (let dy = -3; dy <= 2; dy++) {
    for (let dx = -rx; dx <= rx; dx++) {
      const d = Math.hypot(dx / rx, (dy + 0.5) / 2.9);
      if (d > 1.05) continue;
      const px = cx + dx;
      const py = topY + dy;
      if (d > 0.85) {
        surf.setPixel(px, py, POST_WOOD.outline);
      } else if (d > 0.62) {
        surf.setPixel(px, py, dx <= 0 && dy <= 0 ? POST_WOOD.capSpec : POST_WOOD.highlight);
      } else if (d > 0.35) {
        surf.setPixel(px, py, dx <= 0 ? POST_WOOD.light : POST_WOOD.mid);
      } else {
        surf.setPixel(px, py, POST_WOOD.dark);
      }
    }
  }
}

/**
 * Corda de cânhamo em catenária suave ligando dois cabeços consecutivos na lateral do píer.
 */
function drawSideRopeSwag(surf: PixelSurface, x: number, y0: number, y1: number, side: -1 | 1): void {
  const len = y1 - y0;
  for (let i = 0; i <= len; i++) {
    const t = i / Math.max(1, len);
    // Leve curvatura para fora formando catenária orgânica
    const bulge = Math.sin(t * Math.PI) * 2.4 * side;
    const px = Math.round(x + bulge);
    const py = y0 + i;
    surf.setPixel(px - side, py, ROPE.outline, 190);
    surf.setPixel(px, py, i % 3 === 0 ? ROPE.highlight : i % 3 === 1 ? ROPE.light : ROPE.mid);
    surf.setPixel(px + side, py, ROPE.dark);
  }
}

/**
 * Lanterna náutica de latão/ferro acesa no cabeço da ponta sudoeste do píer,
 * iluminando as tábuas finais e refletindo dourado na água escura do Lago Negro.
 */
function drawPierLantern(surf: PixelSurface, cx: number, cy: number): void {
  // Brilho quente irradiando sobre as tábuas e a água
  drawWarmGlow(surf, cx, cy, 20, 18, 72, 0xf2a638);
  // Reflexo alongado cintilante descendo na água abaixo da lanterna
  for (let dy = 14; dy <= 34; dy += 2) {
    const spread = Math.max(2, Math.round(8 - (dy - 14) * 0.25));
    const waveShift = Math.round(Math.sin(dy * 0.65) * 2);
    const alpha = Math.round(95 * (1 - (dy - 14) / 22));
    for (let dx = -spread; dx <= spread; dx++) {
      const falloff = 1 - Math.abs(dx) / (spread + 1);
      surf.setPixel(
        cx + dx + waveShift,
        cy + dy,
        Math.abs(dx) <= 1 ? 0xffe494 : 0xe59c38,
        Math.round(alpha * falloff)
      );
    }
  }

  // Base de ferro/latão apoiada no topo do cabeço
  surf.fillRect(cx - 4, cy + 3, 9, 2, IRON.outline);
  surf.fillRect(cx - 3, cy + 3, 7, 1, 0xb88435);
  // Gaiola de vidro acesa (7x8)
  surf.fillRect(cx - 4, cy - 5, 9, 8, IRON.outline);
  surf.fillRect(cx - 3, cy - 4, 7, 6, 0xd47c22);
  surf.fillRect(cx - 2, cy - 3, 5, 4, 0xf9cf5c);
  surf.fillRect(cx - 1, cy - 2, 3, 2, 0xfff7c2);
  // Barras verticais da gaiola de latão
  surf.setPixel(cx - 3, cy - 2, IRON.dark);
  surf.setPixel(cx + 3, cy - 2, IRON.dark);
  // Chapéu/tampa cônica de ferro com alça superior
  surf.fillRect(cx - 5, cy - 6, 11, 2, IRON.outline);
  surf.fillRect(cx - 4, cy - 6, 9, 1, IRON.light);
  surf.fillRect(cx - 3, cy - 8, 7, 2, IRON.outline);
  surf.fillRect(cx - 2, cy - 7, 5, 1, 0xc7923a);
  surf.fillRect(cx - 1, cy - 10, 3, 2, IRON.outline);
  surf.setPixel(cx, cy - 9, 0xf5cb63);
}

/**
 * Gera a textura completa do Píer de Madeira (`map_pier`, 87x210 art px @ 3x = 261x630).
 */
function buildPierSurface(surf: PixelSurface, w: number, h: number): void {
  const deckLeft = 10;
  const deckRight = 76; // largura 67 art px
  const deckTop = 10;
  const deckBot = 192;
  const shoreY = 53; // linha exata onde a margem do Lago Negro encontra o píer

  // 1. Sombra projetada do píer sobre a água abaixo (y >= shoreY)
  for (let py = shoreY; py <= h - 3; py++) {
    const fadeBottom = py > deckBot ? Math.max(0, 1 - (py - deckBot) / 16) : 1;
    for (let px = deckLeft - 4; px <= deckRight + 7; px++) {
      const edgeL = Math.min(1, Math.max(0, (px - (deckLeft - 4)) / 6));
      const edgeR = Math.min(1, Math.max(0, (deckRight + 7 - px) / 8));
      const a = Math.round(92 * fadeBottom * Math.min(edgeL, edgeR));
      if (a > 2) surf.setPixel(px, py, WATER_FX.deepShadow, a);
    }
  }

  // 2. Estacas submersas frontais na ponta sul (y=192..205) mergulhando no Lago Negro
  const frontPilingXs = [14, 33, 53, 72];
  for (const pxCenter of frontPilingXs) {
    drawWaterRippleRing(surf, pxCenter, 203, 7, 3, 2001 + pxCenter);
    for (let dy = 0; dy <= 12; dy++) {
      const py = deckBot + dy;
      const isWaterline = dy >= 8;
      for (let dx = -3; dx <= 3; dx++) {
        const px = pxCenter + dx;
        if (Math.abs(dx) === 3 || dy === 12) {
          surf.setPixel(px, py, POST_WOOD.outline);
        } else if (isWaterline) {
          surf.setPixel(px, py, dx < 0 ? WATER_FX.algaeMid : WATER_FX.algaeDark);
        } else if (dx <= -1) {
          surf.setPixel(px, py, POST_WOOD.mid);
        } else if (dx === 0) {
          surf.setPixel(px, py, POST_WOOD.dark);
        } else {
          surf.setPixel(px, py, POST_WOOD.deepShadow);
        }
      }
    }
  }

  // 3. Espuma sutil de marola ao longo da borda submersa esquerda e direita do píer
  for (let py = shoreY + 4; py <= deckBot + 2; py += 16) {
    drawWaterRippleRing(surf, deckLeft - 1, py, 5, 2, 2050 + py);
    drawWaterRippleRing(surf, deckRight + 1, py + 6, 5, 2, 2090 + py);
  }

  // 4. Viga frontal espessa sob a última prancha sul (dá volume 3D ao deck elevado sobre a água!)
  for (let dy = 0; dy < 7; dy++) {
    const py = deckBot + dy;
    for (let px = deckLeft + 1; px <= deckRight - 1; px++) {
      if (dy === 0 || dy === 6 || px === deckLeft + 1 || px === deckRight - 1) {
        surf.setPixel(px, py, DECK_WOOD.outline);
      } else if (dy === 1) {
        surf.setPixel(px, py, DECK_WOOD.shadow);
      } else if (dy <= 3) {
        const g = hash2D(Math.floor(px / 3), py, 2111);
        surf.setPixel(px, py, g > 0.5 ? DECK_WOOD.midDark : DECK_WOOD.shadow);
      } else {
        surf.setPixel(px, py, DECK_WOOD.deepShadow);
      }
    }
  }

  // 5. Base de pedras de transição contínuas na entrada norte do píer (ancorando o deck na margem)
  const entryStones: readonly (readonly [number, number, number, number])[] = [
    [10, 3, 18, 9],
    [27, 2, 18, 10],
    [44, 3, 18, 9],
    [60, 2, 17, 10],
  ];
  for (const [sx, sy, sw, sh] of entryStones) {
    drawBeveledStone(surf, sx, sy, sw, sh, WHISPER_STONE_PALETTE, {
      rounded: true,
      moss: 0.48,
      toneShift: 0,
      seed: 2131 + sx,
    });
  }

  // 6. Pranchas horizontais artesanais do deck (24 tábuas de 7-8px cada, de y=10 até y=192)
  let curY = deckTop;
  let plankIdx = 0;
  while (curY < deckBot) {
    const pSeed = hash2D(plankIdx, 7, 2203);
    const pH = curY + 8 > deckBot ? deckBot - curY : pSeed > 0.55 ? 8 : 7;
    const isWarm = pSeed > 0.68;
    const isDark = pSeed < 0.24;
    const trimL = Math.round((hash2D(plankIdx, 11, 2213) - 0.5) * 2); // variação sutil nas pontas
    const trimR = Math.round((hash2D(plankIdx, 13, 2221) - 0.5) * 2);
    const x0 = deckLeft + Math.max(0, trimL);
    const x1 = deckRight - Math.max(0, trimR);
    const nearWaterWet = curY > deckBot - 22 || (curY >= shoreY - 4 && curY <= shoreY + 14);

    // Nó de madeira discreto e orgânico em poucas pranchas selecionadas
    const hasKnot = hash2D(plankIdx, 19, 2237) > 0.78;
    const knotX = Math.round(x0 + 14 + hash2D(plankIdx, 23, 2243) * (x1 - x0 - 28));
    const knotY = curY + Math.floor(pH / 2);

    // Fenda entre pranchas (1px escuro, deixando filete azul-marinho sutil sobre a água)
    for (let px = x0; px <= x1; px++) {
      surf.setPixel(px, curY, DECK_WOOD.outline);
      if (curY > shoreY && hash2D(px, plankIdx, 2251) > 0.68) {
        surf.setPixel(px, curY, 0x162944);
      }
    }

    // Corpo da prancha
    for (let dy = 1; dy < pH; dy++) {
      const py = curY + dy;
      for (let px = x0; px <= x1; px++) {
        if (px === x0 || px === x1) {
          surf.setPixel(px, py, DECK_WOOD.outline);
          continue;
        }
        const uNorm = (px - x0) / Math.max(1, x1 - x0);
        // Veios horizontais alongados da madeira
        const grainBand = hash2D(Math.floor(px / 5), py, 2267 + plankIdx * 13);
        const fine = hash2D(px, py, 2273);

        let col: number;
        if (dy === 1) {
          // Borda chanfrada superior iluminada pela lua
          col = isWarm
            ? DECK_WOOD.warmLight
            : isDark
              ? DECK_WOOD.mid
              : uNorm < 0.72
                ? DECK_WOOD.highlight
                : DECK_WOOD.midLight;
        } else if (dy === pH - 1) {
          // Sombra inferior da prancha
          col = isDark ? DECK_WOOD.deepShadow : DECK_WOOD.shadow;
        } else {
          // Miolo da prancha com veios + leve desgaste mais claro no corredor central onde se caminha
          const centerWear = 1 - Math.abs(uNorm - 0.5) * 1.4;
          const shade =
            0.48 + centerWear * 0.16 + (grainBand - 0.5) * 0.28 + (fine - 0.5) * 0.12 - (isDark ? 0.14 : 0);

          if (isWarm) {
            col = shade > 0.6 ? DECK_WOOD.warmLight : shade > 0.36 ? DECK_WOOD.warmMid : DECK_WOOD.warmDark;
          } else {
            if (shade > 0.68) col = DECK_WOOD.highlight;
            else if (shade > 0.52) col = DECK_WOOD.midLight;
            else if (shade > 0.36) col = DECK_WOOD.mid;
            else if (shade > 0.22) col = DECK_WOOD.midDark;
            else col = DECK_WOOD.shadow;
          }
        }

        // Nó de madeira sutil com anel fibroso
        if (hasKnot && dy > 1 && dy < pH - 1) {
          const kd = Math.hypot((px - knotX) / 1.8, (py - knotY) / 1.1);
          if (kd < 0.75) col = DECK_WOOD.shadow;
          else if (kd < 1.25) col = isWarm ? DECK_WOOD.warmDark : DECK_WOOD.midDark;
        }

        // Umidade e musgo rastejando pelas bordas laterais e ponta molhada
        const edgeDist = Math.min(px - x0, x1 - px);
        if (edgeDist < 8 && nearWaterWet && fine < (8 - edgeDist) * 0.085) {
          col = fine < 0.22 ? DECK_WOOD.mossDark : fine < 0.48 ? DECK_WOOD.mossMid : DECK_WOOD.mossLight;
        } else if (curY > deckBot - 16 && grainBand < 0.35 && dy > 1) {
          col = DECK_WOOD.wetMid;
        }

        surf.setPixel(px, py, col);
      }
    }

    // 4 cabeças de pregos de ferro alinhados sobre as longarinas internas (x=18, 22, 64, 68)
    const nailY = curY + Math.max(2, Math.floor(pH / 2));
    for (const nx of [18, 68]) {
      surf.setPixel(nx, nailY, IRON.outline);
      surf.setPixel(nx, nailY - 1, IRON.light);
      surf.setPixel(nx + 1, nailY, IRON.dark);
    }

    curY += pH;
    plankIdx++;
  }

  // 7. Longarinas laterais chanfradas (guias de madeira esquerda e direita emoldurando o deck)
  for (const railX of [deckLeft - 2, deckRight - 2]) {
    const isLeft = railX < w / 2;
    for (let py = deckTop; py <= deckBot + 1; py++) {
      for (let dx = 0; dx < 5; dx++) {
        const px = railX + dx;
        if (dx === 0 || dx === 4 || py === deckTop || py === deckBot + 1) {
          surf.setPixel(px, py, POST_WOOD.outline);
        } else if (dx === 1) {
          surf.setPixel(px, py, isLeft ? POST_WOOD.highlight : POST_WOOD.light);
        } else if (dx === 2) {
          const g = hash2D(px, Math.floor(py / 4), 2309);
          surf.setPixel(px, py, g > 0.5 ? POST_WOOD.mid : POST_WOOD.light);
        } else {
          surf.setPixel(px, py, POST_WOOD.dark);
        }
      }
      // Emendas de viga a cada 44px
      if (py > deckTop + 4 && py < deckBot - 4 && (py - deckTop) % 44 === 0) {
        surf.setPixel(railX + 1, py, POST_WOOD.outline);
        surf.setPixel(railX + 2, py, POST_WOOD.outline);
        surf.setPixel(railX + 3, py, POST_WOOD.outline);
      }
    }
  }

  // 8. Cordame lateral em catenária conectando os cabeços ao longo das duas margens do píer
  const bollardYs = [22, 64, 106, 148, 186];
  for (let i = 0; i < bollardYs.length - 1; i++) {
    drawSideRopeSwag(surf, 7, bollardYs[i] + 6, bollardYs[i + 1] + 2, -1);
    drawSideRopeSwag(surf, w - 8, bollardYs[i] + 6, bollardYs[i + 1] + 2, 1);
  }

  // 9. 5 pares de estacas/cabeços cilíndricos de amarração com cintas de ferro e cordas enroladas
  for (let i = 0; i < bollardYs.length; i++) {
    const by = bollardYs[i];
    const overWater = by >= shoreY;
    const ropeL = i === 1 || i === 3;
    const ropeR = i === 2 || i === 4;
    drawDockBollard(surf, 8, by, ropeL, overWater, 2400 + i * 31);
    drawDockBollard(surf, w - 9, by, ropeR, overWater, 2500 + i * 37);
  }

  // 10. Corda enrolada (aduche) pousada no canto sudeste do deck para toque náutico artesanal
  const coilCx = 63;
  const coilCy = 179;
  for (let dy = -5; dy <= 5; dy++) {
    for (let dx = -6; dx <= 6; dx++) {
      const r = Math.hypot(dx / 6, dy / 4.6);
      if (r > 1.05 || r < 0.25) continue;
      const px = coilCx + dx;
      const py = coilCy + dy;
      if (r > 0.9 || Math.abs(r - 0.6) < 0.08) {
        surf.setPixel(px, py, ROPE.outline);
      } else if (dy < 0 && dx < 2) {
        surf.setPixel(px, py, ROPE.highlight);
      } else if (dy <= 1) {
        surf.setPixel(px, py, ROPE.light);
      } else {
        surf.setPixel(px, py, ROPE.dark);
      }
    }
  }

  // 11. Lanterna náutica acesa no cabeço sudoeste (y=186, x=8) — destaque visual noturno do píer!
  drawPierLantern(surf, 8, 181);

  // 12. Tufos de grama abraçando os cantos da entrada norte na margem
  drawGrassTuft(surf, 9, 12, 0, GRASS_PAL);
  drawGrassTuft(surf, 78, 12, 1, GRASS_PAL);
  drawGrassTuft(surf, 16, 4, 2, GRASS_PAL);
  drawGrassTuft(surf, 70, 5, 2, GRASS_PAL);
}

/**
 * Gera a pedra submersa musgosa do Lago Negro (`map_lake_rock`, 100x63 art px @ 3x = 300x189).
 */
function buildLakeRockSurface(surf: PixelSurface, w: number, h: number): void {
  const cx = 50;
  const cy = 33;

  // Anéis de espuma e sombra na água ao redor da rocha submersa
  for (let dy = -25; dy <= 25; dy++) {
    for (let dx = -44; dx <= 44; dx++) {
      const d = Math.hypot(dx / 43, dy / 23);
      if (d > 1.06) continue;
      const px = cx + dx;
      const py = cy + dy + 4;
      const g = hash2D(px, py, 2701);
      if (d > 0.86 && d <= 1.02 && g > 0.35) {
        surf.setPixel(px, py, g > 0.7 ? WATER_FX.foamBright : WATER_FX.foamMid, 190);
      } else if (d <= 0.88) {
        surf.setPixel(px, py, WATER_FX.deepShadow, Math.round(115 * (1 - d * 0.5)));
      }
    }
  }

  // Silhueta orgânica rochosa (dois blocos principais fundidos + calombo lateral)
  const inRock = (x: number, y: number): boolean => {
    const a = Math.hypot((x - 45) / 28, (y - 31) / 18);
    const b = Math.hypot((x - 66) / 19, (y - 35) / 13);
    const c = Math.hypot((x - 27) / 14, (y - 37) / 11);
    const wobble = (hash2D(Math.floor(x / 5), Math.floor(y / 4), 2713) - 0.5) * 0.16;
    return Math.min(a, b, c) + wobble < 0.96;
  };

  for (let y = 6; y < h - 4; y++) {
    for (let x = 6; x < w - 6; x++) {
      if (!inRock(x, y)) continue;
      const border = !inRock(x - 1, y) || !inRock(x + 1, y) || !inRock(x, y - 1) || !inRock(x, y + 1);
      if (border) {
        surf.setPixel(x, y, WHISPER_STONE_PALETTE.outline);
        continue;
      }

      const g = hash2D(x, y, 2729);
      const facet = hash2D(Math.floor(x / 6), Math.floor(y / 5), 2741);
      const ny = (y - 14) / 34;
      const nx = (x - 15) / 70;
      const isWetBase = y > 41;

      let col: number;
      if (isWetBase) {
        col = g > 0.55 ? WATER_FX.algaeMid : WATER_FX.algaeDark;
      } else if (!inRock(x, y - 2) || !inRock(x - 2, y)) {
        col = nx < 0.65 ? WHISPER_STONE_PALETTE.specular : WHISPER_STONE_PALETTE.highlight;
      } else {
        const shade = 0.72 - nx * 0.28 - ny * 0.34 + (facet - 0.5) * 0.24 + (g - 0.5) * 0.12;
        if (shade > 0.64) col = WHISPER_STONE_PALETTE.highlight;
        else if (shade > 0.46) col = WHISPER_STONE_PALETTE.midLight;
        else if (shade > 0.3) col = WHISPER_STONE_PALETTE.mid;
        else if (shade > 0.16) col = WHISPER_STONE_PALETTE.midDark;
        else col = WHISPER_STONE_PALETTE.shadow;
      }

      // Musgo úmido no topo e fendas da pedra lacustre
      if (!isWetBase && ny < 0.58 && facet > 0.62 && g < 0.55) {
        col = g < 0.25 ? WHISPER_STONE_PALETTE.mossDark : WHISPER_STONE_PALETTE.mossLight;
      }

      surf.setPixel(x, y, col);
    }
  }

  // Linha de espuma brilhante lambendo a base frontal da rocha
  for (let x = 14; x <= 84; x++) {
    if (inRock(x, 45) && !inRock(x, 47)) {
      const g = hash2D(x, 46, 2767);
      if (g > 0.25) {
        surf.setPixel(x, 46, g > 0.65 ? WATER_FX.foamSpec : WATER_FX.foamBright, 225);
        if (g > 0.5) surf.setPixel(x, 47, WATER_FX.foamMid, 165);
      }
    }
  }
}

/**
 * Registra as texturas procedurais de alta qualidade do Píer (`map_pier`) e da Pedra Submersa (`map_lake_rock`).
 */
export function registerProceduralLakePropTextures(scene: Phaser.Scene): void {
  createProceduralTexture(scene, PIER_TEXTURE_KEY, 87, 210, (ctx, w, h) => {
    const surf = new PixelSurface(ctx, w, h);
    buildPierSurface(surf, w, h);
    surf.commit(ctx);
  });

  createProceduralTexture(scene, LAKE_ROCK_TEXTURE_KEY, 100, 63, (ctx, w, h) => {
    const surf = new PixelSurface(ctx, w, h);
    buildLakeRockSurface(surf, w, h);
    surf.commit(ctx);
  });
}
