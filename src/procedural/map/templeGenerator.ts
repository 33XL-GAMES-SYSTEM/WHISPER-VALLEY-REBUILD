import Phaser from 'phaser';
import { createProceduralTexture } from './worldConfig';
import { drawBeveledStone, drawGrassTuft, hash2D, PixelSurface } from './pixelArtUtils';

/**
 * Gerador 100% Procedural do Templo / Igreja de Abraxas ao norte de Whisper Valley (escala 3x):
 * - Dimensão artística: 314x354 px (@ 3x = 942x1062 no mundo, mantendo alinhamento exato da fachada,
 *   porta do Puzzle da Igreja, área do Cálice e passagem 2.5D pela traseira).
 * - Arquitetura gótica monumental inspirada na referência do santuário:
 *   • Pináculo piramidal em telhas carmesim/bordô com crista e cruz/finial dourado ornamentado
 *   • Campanário com venezianas escuras, sino dourado sutil e pilastras laterais rúnicas douradas
 *   • Torre central com grande vitral gótico em arco ogival exibindo o Olho que Tudo Vê em ouro e ferro
 *   • Telhado principal inclinado em telhas carmesim chanfradas com guarnições douradas e musgo
 *   • Fachada em alvenaria de pedra calcária clara sob luz lunar, com espirais esculpidas e pilastras rúnicas
 *   • Os 4 símbolos dourados rituais do Puzzle da Igreja (Sol, Fragmento, Triângulo com Olho e Chave)
 *     esculpidos em alto-relevo metálico dourado nas posições clássicas da fachada
 *   • Duas janelas ogivais laterais com gradil gótico ornamentado
 *   • Portal monumental com lintel e colunas rúnicas douradas, portas duplas de carvalho com cintas
 *     de ferro cravadas de ouro, aldravas douradas, arandelas âmbar e degraus de pedra com musgo.
 */

export const TEMPLE_TEXTURE_KEY = 'map_temple';

const LIMESTONE = {
  outline: 0x15141c,
  deepShadow: 0x3b3d4a,
  shadow: 0x575966,
  midDark: 0x767884,
  mid: 0x95979f,
  light: 0xb4b6b5,
  highlight: 0xd0d0c7,
  specular: 0xe7e6da,
  warmDark: 0x7a7162,
  warmMid: 0x9c917d,
  warmLight: 0xbab09a,
  mossDark: 0x263b32,
  mossMid: 0x3c5848,
  mossLight: 0x587660,
} as const;

const LIMESTONE_BEVEL_PAL = {
  outline: LIMESTONE.outline,
  shadow: LIMESTONE.shadow,
  midDark: LIMESTONE.midDark,
  mid: LIMESTONE.mid,
  midLight: LIMESTONE.light,
  highlight: LIMESTONE.highlight,
  specular: LIMESTONE.specular,
  mossDark: LIMESTONE.mossDark,
  mossLight: LIMESTONE.mossLight,
} as const;

const CRIMSON_ROOF = {
  outline: 0x16080d,
  deepShadow: 0x310f19,
  dark: 0x541825,
  mid: 0x7a2333,
  light: 0xa13244,
  highlight: 0xc6495b,
  specular: 0xe57584,
  mossDark: 0x22362d,
  mossMid: 0x385243,
  mossLight: 0x53705c,
} as const;

const GOLD = {
  outline: 0x241307,
  deepShadow: 0x59320c,
  dark: 0x8f5815,
  mid: 0xc48622,
  light: 0xe8b33c,
  highlight: 0xfbd868,
  specular: 0xfff5b0,
} as const;

const OAK_DOOR = {
  outline: 0x120b0e,
  deepShadow: 0x261515,
  shadow: 0x3c221d,
  midDark: 0x543127,
  mid: 0x6c4031,
  light: 0x84523e,
  highlight: 0x9e6951,
} as const;

const IRON = {
  outline: 0x0c0e15,
  deep: 0x1b202d,
  dark: 0x2d3547,
  mid: 0x465169,
  light: 0x677591,
  spec: 0x95a5c2,
} as const;

const GLASS = {
  abyss: 0x0d1220,
  deep: 0x172138,
  mid: 0x253454,
  light: 0x3b4f78,
  glint: 0x6c87b5,
} as const;

const GRASS_TUFT_PAL = {
  root: 0x182b24,
  mid: 0x2c4a3c,
  tip: 0x496d57,
} as const;

function blendShadowRect(
  surf: PixelSurface,
  x0: number,
  y0: number,
  w: number,
  h: number,
  maxAlpha: number,
  fadeVertical = true
): void {
  for (let dy = 0; dy < h; dy++) {
    const factor = fadeVertical ? 1 - dy / Math.max(1, h) : 1;
    const alpha = Math.round(maxAlpha * factor);
    if (alpha <= 2) continue;
    for (let dx = 0; dx < w; dx++) {
      surf.setPixel(x0 + dx, y0 + dy, 0x0b0c15, alpha);
    }
  }
}

function drawGoldGlow(
  surf: PixelSurface,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  maxAlpha: number,
  rgb = 0xf0b844
): void {
  for (let dy = -ry; dy <= ry; dy++) {
    for (let dx = -rx; dx <= rx; dx++) {
      const dist = Math.hypot(dx / rx, dy / ry);
      if (dist >= 1) continue;
      const falloff = (1 - dist) * (1 - dist);
      const a = Math.round(maxAlpha * falloff);
      if (a > 2) {
        surf.setPixel(cx + dx, cy + dy, rgb, a);
      }
    }
  }
}

/**
 * Parede de alvenaria em tijolos de pedra calcária clara sob luz lunar,
 * com argamassa sutil, pedras de tons ligeiramente alternados, rachaduras raras e musgo na base.
 */
function drawAshlarWallRegion(
  surf: PixelSurface,
  x0: number,
  y0: number,
  w: number,
  h: number,
  seed: number,
  clipFn?: (px: number, py: number) => boolean,
  mossBottomPx = 12
): void {
  const brickH = 7;
  const brickW = 14;
  const yEnd = y0 + h;

  for (let dy = 0; dy < h; dy++) {
    const py = y0 + dy;
    const rowIdx = Math.floor(dy / brickH);
    const ly = dy % brickH;
    const stagger = (rowIdx % 2) * Math.floor(brickW / 2);
    const vNorm = dy / Math.max(1, h - 1);

    for (let dx = 0; dx < w; dx++) {
      const px = x0 + dx;
      if (clipFn && !clipFn(px, py)) continue;

      const uNorm = dx / Math.max(1, w - 1);
      const shiftedX = dx + stagger;
      const colIdx = Math.floor(shiftedX / brickW);
      const lx = shiftedX % brickW;

      const brickSeed = hash2D(colIdx, rowIdx, seed + 17);
      const grain = hash2D(px, py, seed + 73);
      const isWarmBrick = brickSeed > 0.72;
      const isDarkBrick = brickSeed < 0.2;

      const isMortarH = ly === 0;
      const isMortarV = lx === 0;

      if (isMortarH || isMortarV) {
        // Argamassa entre os blocos de calcário
        const mortarCol =
          isMortarH && isMortarV
            ? LIMESTONE.deepShadow
            : grain > 0.5
              ? LIMESTONE.shadow
              : LIMESTONE.midDark;
        surf.setPixel(px, py, mortarCol);
        continue;
      }

      // Iluminação topo-esquerda + chanfro individual de cada tijolo
      let col: number;
      if (ly === 1 && lx < brickW - 1) {
        col = isWarmBrick
          ? LIMESTONE.warmLight
          : uNorm < 0.65
            ? LIMESTONE.specular
            : LIMESTONE.highlight;
      } else if (lx === 1 && ly < brickH - 1) {
        col = isWarmBrick ? LIMESTONE.warmLight : LIMESTONE.highlight;
      } else if (ly === brickH - 1 || lx === brickW - 1) {
        col = isWarmBrick ? LIMESTONE.warmDark : LIMESTONE.midDark;
      } else {
        const shade =
          0.62 - uNorm * 0.22 - vNorm * 0.14 + (brickSeed - 0.5) * 0.26 + (grain - 0.5) * 0.14;
        if (isWarmBrick) {
          col = shade > 0.55 ? LIMESTONE.warmLight : shade > 0.32 ? LIMESTONE.warmMid : LIMESTONE.warmDark;
        } else if (isDarkBrick) {
          col = shade > 0.45 ? LIMESTONE.mid : LIMESTONE.midDark;
        } else {
          if (shade > 0.68) col = LIMESTONE.highlight;
          else if (shade > 0.48) col = LIMESTONE.light;
          else if (shade > 0.28) col = LIMESTONE.mid;
          else col = LIMESTONE.midDark;
        }
      }

      // Umidade e musgo subindo na base da parede
      const distBottom = yEnd - 1 - py;
      if (mossBottomPx > 0 && distBottom < mossBottomPx) {
        const dampFactor = 1 - distBottom / mossBottomPx;
        const streak = hash2D(Math.floor(px / 2), rowIdx, seed + 211);
        if (dampFactor > 0.42 && streak < dampFactor * 0.62) {
          col =
            grain < 0.35
              ? LIMESTONE.mossDark
              : grain < 0.72
                ? LIMESTONE.mossMid
                : LIMESTONE.mossLight;
        } else if (dampFactor > 0.25 && grain < dampFactor * 0.55) {
          col = LIMESTONE.shadow;
        }
      }

      surf.setPixel(px, py, col);
    }
  }
}

/**
 * Glifos rúnicos ocultos de 7x9 art px gravados em ouro sobre pilastras e lintéis.
 */
const RUNE_PATTERNS: readonly (readonly string[])[] = [
  // 0: Runa de Abraxas (forquilha com diamante)
  [
    '.#...#.',
    '.#...#.',
    '..#.#..',
    '...#...',
    '..###..',
    '.#.#.#.',
    '..###..',
    '...#...',
    '..###..',
  ],
  // 1: Runa de arco & olho vertical
  [
    '..###..',
    '.#...#.',
    '.#.#.#.',
    '.#...#.',
    '..###..',
    '...#...',
    '.#####.',
    '...#...',
    '..#.#..',
  ],
  // 2: Runa angular nórdica-gótica (P/Thurisaz duplo)
  [
    '.####..',
    '.#...#.',
    '.####..',
    '.#..#..',
    '.#...#.',
    '.####..',
    '.#.....',
    '.#.....',
    '###....',
  ],
  // 3: Runa solar cruzada
  [
    '...#...',
    '.#.#.#.',
    '..###..',
    '#######',
    '..###..',
    '.#.#.#.',
    '...#...',
    '..###..',
    '...#...',
  ],
  // 4: Runa de cálice / tridente arcano
  [
    '#..#..#',
    '#..#..#',
    '.#####.',
    '...#...',
    '..###..',
    '...#...',
    '...#...',
    '..#.#..',
    '.#...#.',
  ],
  // 5: Runa de ampulheta / selo
  [
    '.#####.',
    '..#.#..',
    '...#...',
    '..#.#..',
    '.#.#.#.',
    '..#.#..',
    '...#...',
    '..#.#..',
    '.#####.',
  ],
  // 6: Runa espiral / serpente
  [
    '..###..',
    '.#...#.',
    '.....#.',
    '..###..',
    '.#.....',
    '.#..#..',
    '..###..',
    '...#...',
    '.#####.',
  ],
  // 7: Runa de portal / arco rúnico
  [
    '..###..',
    '.#...#.',
    '#..#..#',
    '#..#..#',
    '#.###.#',
    '#..#..#',
    '#.....#',
    '#.....#',
    '##...##',
  ],
];

function drawGildedRune(
  surf: PixelSurface,
  x0: number,
  y0: number,
  patternIdx: number,
  bright = true
): void {
  const pat = RUNE_PATTERNS[patternIdx % RUNE_PATTERNS.length];
  for (let ry = 0; ry < pat.length; ry++) {
    const row = pat[ry];
    for (let rx = 0; rx < row.length; rx++) {
      if (row[rx] !== '#') continue;
      const px = x0 + rx;
      const py = y0 + ry;
      // Entalhe escuro no sulco de baixo-relevo para máximo contraste do ouro sobre a pedra clara
      surf.setPixel(px + 1, py + 1, GOLD.outline, 195);
      surf.setPixel(px, py + 1, GOLD.deepShadow, 155);
      const isTopEdge = ry === 0 || pat[ry - 1][rx] !== '#';
      const isLeftEdge = rx === 0 || row[rx - 1] !== '#';
      let col: number;
      if (bright && isTopEdge && isLeftEdge) col = GOLD.highlight;
      else if (bright && (isTopEdge || isLeftEdge)) col = GOLD.light;
      else if (ry > pat.length - 3) col = GOLD.deepShadow;
      else col = bright ? GOLD.mid : GOLD.dark;
      surf.setPixel(px, py, col);
    }
  }
}

/**
 * Pilastra vertical de pedra esculpida com moldura dourada sutil e coluna de runas douradas.
 */
function drawRunicPilaster(
  surf: PixelSurface,
  x0: number,
  y0: number,
  w: number,
  h: number,
  runeOffset: number,
  seed: number,
  withGoldBands = true
): void {
  // Base de pedra clara chanfrada
  for (let dy = 0; dy < h; dy++) {
    for (let dx = 0; dx < w; dx++) {
      const px = x0 + dx;
      const py = y0 + dy;
      const isOuter = dx === 0 || dx === w - 1 || dy === 0 || dy === h - 1;
      if (isOuter) {
        surf.setPixel(px, py, LIMESTONE.outline);
        continue;
      }
      const grain = hash2D(px, py, seed + 31);
      let col: number;
      if (dx === 1 || dy === 1) col = LIMESTONE.specular;
      else if (dx === 2) col = LIMESTONE.highlight;
      else if (dx === w - 2 || dy === h - 2) col = LIMESTONE.shadow;
      else if (dx === w - 3) col = LIMESTONE.midDark;
      else col = grain > 0.65 ? LIMESTONE.highlight : grain > 0.25 ? LIMESTONE.light : LIMESTONE.mid;

      // Emendas horizontais de bloco a cada 20px
      if (dy > 4 && dy < h - 4 && dy % 20 === 0 && dx > 1 && dx < w - 2) {
        col = LIMESTONE.midDark;
      }
      surf.setPixel(px, py, col);
    }
  }

  // Capitel e base com friso dourado
  if (withGoldBands && h >= 24) {
    for (let dx = 1; dx < w - 1; dx++) {
      surf.setPixel(x0 + dx, y0 + 2, dx < w / 2 ? GOLD.highlight : GOLD.mid);
      surf.setPixel(x0 + dx, y0 + 3, GOLD.dark);
      surf.setPixel(x0 + dx, y0 + h - 4, dx < w / 2 ? GOLD.light : GOLD.dark);
      surf.setPixel(x0 + dx, y0 + h - 3, GOLD.deepShadow);
    }
  }

  // Fileira vertical de runas douradas centralizadas na pilastra
  const runeW = 7;
  const runeH = 9;
  const rx = x0 + Math.floor((w - runeW) / 2);
  const startY = y0 + (withGoldBands ? 7 : 4);
  const availH = h - (withGoldBands ? 14 : 8);
  const stepY = 13;
  const count = Math.max(1, Math.floor((availH + 3) / stepY));
  const usedH = (count - 1) * stepY + runeH;
  const padTop = Math.floor((availH - usedH) / 2);

  for (let i = 0; i < count; i++) {
    drawGildedRune(surf, rx, startY + padTop + i * stepY, runeOffset + i, true);
  }
}

/**
 * Friso horizontal dourado ornamentado (usado em cornijas e lintéis).
 */
function drawStoneCornice(
  surf: PixelSurface,
  x0: number,
  y0: number,
  w: number,
  h: number,
  withGoldFrieze = true
): void {
  for (let dy = 0; dy < h; dy++) {
    for (let dx = 0; dx < w; dx++) {
      const px = x0 + dx;
      const py = y0 + dy;
      const isEdge = dx === 0 || dx === w - 1 || dy === 0 || dy === h - 1;
      if (isEdge) {
        surf.setPixel(px, py, LIMESTONE.outline);
      } else if (dy === 1) {
        surf.setPixel(px, py, dx < w - 3 ? LIMESTONE.specular : LIMESTONE.light);
      } else if (dy === 2) {
        surf.setPixel(px, py, LIMESTONE.highlight);
      } else if (withGoldFrieze && dy === h - 3) {
        // Friso metálico dourado contínuo com pontilhado brilhante
        const col = dx % 6 === 1 ? GOLD.specular : dx % 3 === 0 ? GOLD.dark : GOLD.light;
        surf.setPixel(px, py, col);
      } else if (dy === h - 2) {
        surf.setPixel(px, py, LIMESTONE.shadow);
      } else {
        surf.setPixel(px, py, LIMESTONE.mid);
      }
    }
  }
}

/**
 * Desenha uma telha carmesim/bordô chanfrada individual dentro de uma região recortada.
 */
function drawRoofTilePixel(
  surf: PixelSurface,
  px: number,
  py: number,
  lx: number,
  ly: number,
  tileW: number,
  tileH: number,
  uShade: number,
  tileSeed: number,
  grain: number,
  mossAmount: number
): void {
  let col: number;
  if (ly === tileH - 1) {
    col = CRIMSON_ROOF.outline;
  } else if (lx === 0) {
    col = CRIMSON_ROOF.deepShadow;
  } else if (ly === 0) {
    col = uShade > 0.5 ? CRIMSON_ROOF.highlight : CRIMSON_ROOF.light;
  } else if (lx === 1 && ly < tileH - 2) {
    col = uShade > 0.55 ? CRIMSON_ROOF.specular : CRIMSON_ROOF.highlight;
  } else if (ly === tileH - 2 || lx === tileW - 1) {
    col = CRIMSON_ROOF.dark;
  } else {
    const tone = uShade + (tileSeed - 0.5) * 0.25 + (grain - 0.5) * 0.14;
    if (tone > 0.72) col = CRIMSON_ROOF.highlight;
    else if (tone > 0.5) col = CRIMSON_ROOF.light;
    else if (tone > 0.3) col = CRIMSON_ROOF.mid;
    else col = CRIMSON_ROOF.dark;
  }

  // Musgo discreto em fendas de telhas antigas
  if (mossAmount > 0 && (ly <= 1 || lx <= 2) && tileSeed > 1 - mossAmount && grain < 0.45) {
    col = grain < 0.2 ? CRIMSON_ROOF.mossDark : CRIMSON_ROOF.mossMid;
  }

  surf.setPixel(px, py, col);
}

/**
 * Pináculo piramidal em telhas carmesim/bordô com cristas douradas nas arestas e cruz/finial dourado no topo.
 */
function drawSpireRoof(surf: PixelSurface, cx: number): void {
  const topY = 18;
  const baseY = 88;
  const baseHalfW = 43;
  const tileH = 7;
  const tileW = 9;

  for (let py = topY; py <= baseY; py++) {
    const t = (py - topY) / (baseY - topY);
    // Curva levemente côncava típica de torres góticas
    const halfW = Math.max(1, Math.round(2 + Math.pow(t, 1.08) * (baseHalfW - 2)));
    const xL = cx - halfW;
    const xR = cx + halfW;
    const rowIdx = Math.floor((py - topY) / tileH);
    const ly = (py - topY) % tileH;

    for (let px = xL; px <= xR; px++) {
      const distEdge = Math.min(px - xL, xR - px);
      if (distEdge === 0 || py === topY) {
        surf.setPixel(px, py, CRIMSON_ROOF.outline);
        continue;
      }
      // Filete dourado percorrendo as duas arestas laterais do pináculo
      if (distEdge === 1 || (distEdge === 2 && py > topY + 12)) {
        const isLeft = px < cx;
        const bead = (py - topY) % 6 === 0;
        const goldCol =
          distEdge === 1
            ? isLeft
              ? bead
                ? GOLD.specular
                : GOLD.highlight
              : bead
                ? GOLD.light
                : GOLD.mid
            : isLeft
              ? GOLD.mid
              : GOLD.dark;
        surf.setPixel(px, py, goldCol);
        continue;
      }

      const relX = px - cx;
      const uNorm = (relX + halfW) / Math.max(1, halfW * 2);
      const uShade = 0.72 - uNorm * 0.44 + (1 - t) * 0.08;
      const stagger = (rowIdx % 2) * 4;
      const localX = ((px + stagger) % tileW + tileW) % tileW;
      const colIdx = Math.floor((px + stagger) / tileW);
      const tileSeed = hash2D(colIdx, rowIdx, 401);
      const grain = hash2D(px, py, 419);

      drawRoofTilePixel(surf, px, py, localX, ly, tileW, tileH, uShade, tileSeed, grain, 0.14);
    }
  }

  // Beiral inferior da torre do pináculo com guarnição dourada e sombra projetada
  const eaveX0 = cx - baseHalfW - 3;
  const eaveW = (baseHalfW + 3) * 2 + 1;
  for (let dy = 0; dy < 6; dy++) {
    for (let dx = 0; dx < eaveW; dx++) {
      const px = eaveX0 + dx;
      const py = baseY + dy;
      const isBorder = dx === 0 || dx === eaveW - 1 || dy === 0 || dy === 5;
      if (isBorder) {
        surf.setPixel(px, py, CRIMSON_ROOF.outline);
      } else if (dy === 1) {
        surf.setPixel(px, py, dx < eaveW * 0.6 ? GOLD.highlight : GOLD.mid);
      } else if (dy === 2) {
        surf.setPixel(px, py, GOLD.dark);
      } else if (dy === 3) {
        surf.setPixel(px, py, CRIMSON_ROOF.deepShadow);
      } else {
        surf.setPixel(px, py, IRON.deep);
      }
    }
  }
  // Pequenos florões dourados nas duas pontas do beiral do pináculo
  for (const ex of [eaveX0 - 1, eaveX0 + eaveW]) {
    surf.setPixel(ex, baseY + 1, GOLD.outline);
    surf.setPixel(ex, baseY + 2, GOLD.highlight);
    surf.setPixel(ex, baseY + 3, GOLD.dark);
  }

  // Finial gótico dourado no cume do pináculo (cruz/lança sagrada de ouro)
  drawGoldGlow(surf, cx, 11, 11, 10, 42, 0xf8c848);
  // Haste vertical dourada (y=3..18)
  for (let py = 3; py <= 18; py++) {
    surf.setPixel(cx - 2, py, GOLD.outline);
    surf.setPixel(cx + 2, py, GOLD.outline);
    surf.setPixel(cx - 1, py, py < 10 ? GOLD.specular : GOLD.highlight);
    surf.setPixel(cx, py, GOLD.light);
    surf.setPixel(cx + 1, py, GOLD.dark);
  }
  surf.setPixel(cx, 2, GOLD.outline);
  surf.setPixel(cx - 1, 2, GOLD.outline);
  surf.setPixel(cx + 1, 2, GOLD.outline);
  // Travessa ornamentada da cruz dourada (y=8..10)
  for (let dx = -6; dx <= 6; dx++) {
    surf.setPixel(cx + dx, 7, GOLD.outline);
    surf.setPixel(cx + dx, 11, GOLD.outline);
    surf.setPixel(cx + dx, 8, Math.abs(dx) <= 2 ? GOLD.specular : GOLD.highlight);
    surf.setPixel(cx + dx, 9, GOLD.light);
    surf.setPixel(cx + dx, 10, GOLD.dark);
  }
  surf.setPixel(cx - 7, 8, GOLD.outline);
  surf.setPixel(cx - 7, 9, GOLD.outline);
  surf.setPixel(cx - 7, 10, GOLD.outline);
  surf.setPixel(cx + 7, 8, GOLD.outline);
  surf.setPixel(cx + 7, 9, GOLD.outline);
  surf.setPixel(cx + 7, 10, GOLD.outline);
  // Orbe / esfera dourada na base da haste (y=14..18)
  for (let dy = -2; dy <= 2; dy++) {
    for (let dx = -3; dx <= 3; dx++) {
      const d = Math.hypot(dx, dy);
      if (d > 3.1) continue;
      if (d > 2.2) surf.setPixel(cx + dx, 16 + dy, GOLD.outline);
      else if (dx < 0 && dy < 0) surf.setPixel(cx + dx, 16 + dy, GOLD.specular);
      else if (dx <= 0) surf.setPixel(cx + dx, 16 + dy, GOLD.highlight);
      else surf.setPixel(cx + dx, 16 + dy, GOLD.mid);
    }
  }
}

/**
 * Campanário superior (y=94..148) com janela em arco, venezianas, sino dourado visível e pilastras rúnicas.
 */
function drawBelfryStage(surf: PixelSurface, cx: number): void {
  const x0 = cx - 39; // 118
  const y0 = 94;
  const w = 78;
  const h = 54;

  // Alvenaria de fundo do campanário
  drawAshlarWallRegion(surf, x0, y0, w, h, 503, undefined, 0);
  // Sombra projetada pelo beiral do pináculo
  blendShadowRect(surf, x0, y0, w, 7, 130, true);

  // Pilastras rúnicas esquerda e direita do campanário
  drawRunicPilaster(surf, x0, y0, 14, h, 0, 521, true);
  drawRunicPilaster(surf, x0 + w - 14, y0, 14, h, 3, 541, true);

  // Janela em arco do campanário (cx-17..cx+17, y=101..147)
  const winW = 34;
  const winX0 = cx - 17;
  const winTop = 102;
  const winBot = 147;
  const archR = 17;
  const archCy = winTop + archR;

  // Moldura de pedra + arco externo + contorno dourado
  for (let py = winTop - 4; py <= winBot; py++) {
    for (let px = winX0 - 4; px <= winX0 + winW + 3; px++) {
      const dx = px - cx;
      const inArchOuter = py >= archCy || Math.hypot(dx, py - archCy) <= archR + 4;
      const inArchInner = py >= archCy || Math.hypot(dx, py - archCy) <= archR - 1;
      const insideRectOuter = px >= winX0 - 4 && px <= winX0 + winW + 3;
      const insideRectInner = px >= winX0 + 1 && px <= winX0 + winW - 2;

      if (!inArchOuter || !insideRectOuter) continue;

      if (inArchInner && insideRectInner) {
        // Interior escuro com venezianas horizontais de ferro/madeira
        const relY = py - winTop;
        const slat = relY % 5;
        let col: number;
        if (slat === 0) col = GLASS.abyss;
        else if (slat === 1) col = IRON.dark;
        else if (slat === 2) col = IRON.mid;
        else col = GLASS.deep;
        surf.setPixel(px, py, col);
      } else {
        // Moldura chanfrada de pedra com filete interno dourado
        const distArch = py < archCy ? Math.hypot(dx, py - archCy) : Math.abs(dx);
        if (distArch >= archR + 3 || py === winBot) {
          surf.setPixel(px, py, LIMESTONE.outline);
        } else if (distArch <= archR) {
          surf.setPixel(px, py, dx < 0 ? GOLD.highlight : GOLD.mid);
        } else if (distArch <= archR + 1.1) {
          surf.setPixel(px, py, GOLD.outline);
        } else {
          surf.setPixel(px, py, dx < 0 ? LIMESTONE.specular : LIMESTONE.light);
        }
      }
    }
  }

  // Silhueta sutil de sino dourado antigo visível no topo da abertura do campanário
  for (let dy = 0; dy < 15; dy++) {
    const py = winTop + 9 + dy;
    const bellHalfW = dy < 4 ? 3 + dy : dy < 11 ? 6 + Math.floor((dy - 4) * 0.5) : 9 + (dy - 11);
    for (let dx = -bellHalfW; dx <= bellHalfW; dx++) {
      const px = cx + dx;
      if (Math.abs(dx) === bellHalfW || dy === 0 || dy === 14) {
        surf.setPixel(px, py, GOLD.outline);
      } else if (dx < -bellHalfW * 0.25) {
        surf.setPixel(px, py, GOLD.highlight);
      } else if (dx < bellHalfW * 0.35) {
        surf.setPixel(px, py, GOLD.mid);
      } else {
        surf.setPixel(px, py, GOLD.dark);
      }
    }
  }
  // Badalo dourado do sino
  surf.fillRect(cx - 1, winTop + 24, 3, 3, GOLD.highlight);
  surf.setPixel(cx, winTop + 26, GOLD.outline);

  // Chave de arco dourada no topo do arco do campanário
  surf.fillRect(cx - 2, winTop - 4, 5, 5, GOLD.outline);
  surf.fillRect(cx - 1, winTop - 3, 3, 3, GOLD.highlight);
  surf.setPixel(cx - 1, winTop - 3, GOLD.specular);

  // Cornija escalonada separando o campanário do corpo da torre
  drawStoneCornice(surf, cx - 44, 148, 88, 9, true);
}

/**
 * Estágio intermediário da torre (y=157..230):
 * Grande vitral ogival gótico exibindo o icônico OLHO QUE TUDO VÊ em ferro e ouro,
 * ladeado por duas pilastras largas com runas douradas.
 */
function drawSanctumEyeTower(surf: PixelSurface, cx: number): void {
  const x0 = cx - 43; // 114
  const y0 = 157;
  const w = 86;
  const h = 73;

  // Alvenaria da torre central
  drawAshlarWallRegion(surf, x0, y0, w, h, 607, undefined, 0);
  // Sombra da cornija superior
  blendShadowRect(surf, x0, y0, w, 6, 130, true);

  // Pilastras rúnicas largas esquerda e direita
  drawRunicPilaster(surf, x0, y0, 15, h, 5, 619, true);
  drawRunicPilaster(surf, x0 + w - 15, y0, 15, h, 1, 631, true);

  // Vitral ogival pontiagudo central (cx-22..cx+22, y=164..225)
  const winHalfW = 22;
  const winTop = 164;
  const winBot = 224;
  const springY = 188;

  const halfWidthAtY = (py: number, pad: number): number => {
    const hw = winHalfW + pad;
    if (py >= springY) return hw;
    const t = (springY - py) / Math.max(1, springY - (winTop - pad));
    if (t >= 1) return -1;
    // Arco ogival gótico pontiagudo autêntico
    return Math.round(hw * Math.pow(1 - t, 0.72));
  };

  // Moldura de pedra + vidro azul-noite profundo
  for (let py = winTop - 4; py <= winBot + 2; py++) {
    const hwOuter = halfWidthAtY(py, 4);
    if (hwOuter < 0) continue;
    const hwInner = halfWidthAtY(py, -1);

    for (let dx = -hwOuter; dx <= hwOuter; dx++) {
      const px = cx + dx;
      const absDx = Math.abs(dx);
      const inGlass = py >= winTop + 1 && py <= winBot - 2 && hwInner >= 0 && absDx <= hwInner;

      if (inGlass) {
        // Vitral azul-noite profundo com leve reflexo lunar diagonal
        const diag = (dx + (py - winTop) * 0.55) / 36;
        const grad = (py - winTop) / (winBot - winTop);
        const grain = hash2D(px, py, 653);
        let col: number;
        if (Math.abs(diag + 0.15) < 0.08 && grain > 0.3) col = GLASS.light;
        else if (grad < 0.38) col = GLASS.mid;
        else if (grad < 0.72) col = GLASS.deep;
        else col = GLASS.abyss;
        surf.setPixel(px, py, col);
      } else {
        // Moldura gótica em pedra + filete dourado interno
        if (absDx >= hwOuter - 1 || py >= winBot + 1 || py <= winTop - 3) {
          surf.setPixel(px, py, LIMESTONE.outline);
        } else if (hwInner >= 0 && absDx <= hwInner + 1 && py >= winTop && py <= winBot - 1) {
          surf.setPixel(px, py, dx <= 0 ? GOLD.highlight : GOLD.mid);
        } else if (hwInner >= 0 && absDx <= hwInner + 2 && py >= winTop - 1 && py <= winBot) {
          surf.setPixel(px, py, GOLD.outline);
        } else {
          surf.setPixel(px, py, dx <= 0 ? LIMESTONE.specular : LIMESTONE.light);
        }
      }
    }
  }

  // Brilho dourado místico emanando suavemente do Olho no vitral
  const eyeCy = 197;
  drawGoldGlow(surf, cx, eyeCy, 19, 14, 58, 0xf2ba3d);

  // Traceria gótica de ferro + ouro no vitral (barras verticais, rosácea superior e arcos inferiores)
  const plotTracery = (px: number, py: number, gold = false) => {
    const hwInner = halfWidthAtY(py, -2);
    if (hwInner < 0 || Math.abs(px - cx) > hwInner || py <= winTop + 1 || py >= winBot - 2) return;
    surf.setPixel(px, py, gold ? GOLD.light : IRON.light);
  };

  // Barras verticais de suporte (esquerda, centro, direita)
  for (let py = winTop + 4; py <= winBot - 3; py++) {
    if (py < eyeCy - 9 || py > eyeCy + 9) {
      plotTracery(cx, py, false);
      plotTracery(cx - 1, py, false);
    }
    plotTracery(cx - 11, py, false);
    plotTracery(cx + 11, py, false);
  }
  // Rosácea gótica superior no ápice do arco ogival (y=177)
  const roseCy = 178;
  for (let dy = -8; dy <= 8; dy++) {
    for (let dx = -8; dx <= 8; dx++) {
      const d = Math.hypot(dx, dy);
      if (Math.abs(d - 6.5) < 0.9) {
        plotTracery(cx + dx, roseCy + dy, true);
      } else if (Math.abs(d - 2.2) < 0.8) {
        plotTracery(cx + dx, roseCy + dy, true);
      }
    }
  }
  // Cruz interior da rosácea
  for (let d = -6; d <= 6; d++) {
    plotTracery(cx + d, roseCy, true);
    plotTracery(cx, roseCy + d, true);
  }

  // Arcos góticos inferiores abaixo do Olho (y=211..222)
  for (const arcCx of [cx - 11, cx, cx + 11]) {
    for (let dy = -5; dy <= 0; dy++) {
      for (let dx = -5; dx <= 5; dx++) {
        const d = Math.hypot(dx, dy);
        if (Math.abs(d - 4.6) < 0.85) {
          plotTracery(arcCx + dx, 217 + dy, false);
        }
      }
    }
  }

  // === OLHO QUE TUDO VÊ (All-Seeing Eye) em ferro e ouro no centro do vitral ===
  // Raios dourados sutis irradiando acima e abaixo das pálpebras
  for (let r = 0; r < 8; r++) {
    const ang = (r / 8) * Math.PI * 2;
    for (let dist = 10; dist <= 16; dist++) {
      const rx = Math.round(cx + Math.cos(ang) * dist);
      const ry = Math.round(eyeCy + Math.sin(ang) * dist * 0.72);
      plotTracery(rx, ry, dist % 2 === 0);
    }
  }

  // Pálpebra amendoada do Olho (largura 30, altura 16)
  for (let dx = -15; dx <= 15; dx++) {
    const nx = dx / 15;
    const archH = Math.round((1 - nx * nx) * 8.2);
    for (let dy = -archH; dy <= archH; dy++) {
      const px = cx + dx;
      const py = eyeCy + dy;
      const atRim = Math.abs(dy) >= archH - 1 || Math.abs(dx) >= 14;
      if (atRim) {
        surf.setPixel(px, py, Math.abs(dy) === archH ? GOLD.highlight : GOLD.dark);
      } else {
        // Esclera metálica iluminada
        const distCenter = Math.hypot(dx, dy);
        if (distCenter <= 6.8) {
          if (distCenter >= 5.5) surf.setPixel(px, py, GOLD.outline);
          else if (distCenter >= 3.2) {
            // Íris dourada radiante
            surf.setPixel(px, py, dy < 0 ? GOLD.specular : dx < 0 ? GOLD.highlight : GOLD.light);
          } else {
            // Pupila abissal central com reflexo
            surf.setPixel(px, py, GLASS.abyss);
          }
        } else {
          surf.setPixel(px, py, dy < 0 ? GLASS.glint : GLASS.light);
        }
      }
    }
  }
  // Brilho especular cristalino na pupila do Olho
  surf.setPixel(cx - 1, eyeCy - 1, GOLD.specular);
  surf.setPixel(cx, eyeCy - 1, 0xffffff);

  // Peitoril dourado/pedra na base do vitral
  for (let dx = -winHalfW - 4; dx <= winHalfW + 4; dx++) {
    surf.setPixel(cx + dx, winBot, LIMESTONE.specular);
    surf.setPixel(cx + dx, winBot + 1, GOLD.light);
    surf.setPixel(cx + dx, winBot + 2, LIMESTONE.outline);
  }
}

/**
 * Calcula o Y da linha superior (beiral) da fachada sob o telhado inclinado esquerdo/direito.
 */
function mainRoofYAtX(px: number, cx: number): number {
  const dx = Math.abs(px - cx);
  // Começa em dx=43 (borda da torre central, y=168) e desce até dx=137 (beiral externo, y=236)
  const slope = (236 - 168) / (137 - 43);
  return Math.round(168 + Math.max(0, dx - 43) * slope);
}

/**
 * Telhado principal inclinado em duas águas (asas esquerda e direita da nave)
 * em telhas carmesim/bordô com empena de pedra, filete dourado e florões nas pontas.
 */
function drawMainRoofWings(surf: PixelSurface, cx: number): void {
  const eaveHalfSpan = 138; // x = 19..295
  const tileH = 7;
  const tileW = 10;
  const roofBandDepth = 18; // espessura visual em profundidade 2.5D do telhado acima da fachada

  for (let px = cx - eaveHalfSpan; px <= cx + eaveHalfSpan; px++) {
    const dx = Math.abs(px - cx);
    if (dx < 42) continue; // coberto pela torre central

    const ridgeEdgeY = mainRoofYAtX(px, cx);
    const topY = ridgeEdgeY - roofBandDepth;
    const botY = ridgeEdgeY + 6;
    const isLeft = px < cx;

    for (let py = topY; py <= botY; py++) {
      // Contorno superior do telhado
      if (py === topY || dx === eaveHalfSpan) {
        surf.setPixel(px, py, CRIMSON_ROOF.outline);
        continue;
      }

      // Cumeeira inclinada (faixa superior de 2px em destaque)
      if (py <= topY + 2) {
        surf.setPixel(
          px,
          py,
          py === topY + 1 ? (isLeft ? CRIMSON_ROOF.specular : CRIMSON_ROOF.light) : CRIMSON_ROOF.mid
        );
        continue;
      }

      // Corpo das telhas carmesim chanfradas (entre topY+3 e ridgeEdgeY-1)
      if (py < ridgeEdgeY) {
        const relY = py - topY;
        const rowIdx = Math.floor(relY / tileH);
        const ly = relY % tileH;
        const stagger = (rowIdx % 2) * 5;
        const localX = ((px + stagger) % tileW + tileW) % tileW;
        const colIdx = Math.floor((px + stagger) / tileW);
        const uShade = isLeft ? 0.68 : 0.44;
        const tileSeed = hash2D(colIdx, rowIdx, 709);
        const grain = hash2D(px, py, 727);
        drawRoofTilePixel(surf, px, py, localX, ly, tileW, tileH, uShade, tileSeed, grain, 0.16);
        continue;
      }

      // Beiral frontal inclinado com guarnição metálica dourada e beirada escura
      const eaveDy = py - ridgeEdgeY;
      if (eaveDy === 0) {
        surf.setPixel(px, py, CRIMSON_ROOF.outline);
      } else if (eaveDy === 1) {
        const bead = dx % 8 === 0;
        surf.setPixel(
          px,
          py,
          isLeft ? (bead ? GOLD.specular : GOLD.highlight) : bead ? GOLD.highlight : GOLD.mid
        );
      } else if (eaveDy === 2) {
        surf.setPixel(px, py, isLeft ? GOLD.mid : GOLD.dark);
      } else if (eaveDy === 3) {
        surf.setPixel(px, py, CRIMSON_ROOF.deepShadow);
      } else if (eaveDy === 4) {
        surf.setPixel(px, py, IRON.deep);
      } else {
        surf.setPixel(px, py, CRIMSON_ROOF.outline);
      }
    }
  }

  // Florões dourados e retorno de beiral em madeira escura nas duas pontas externas
  for (const side of [-1, 1]) {
    const fx = cx + side * (eaveHalfSpan + 1);
    const fy = mainRoofYAtX(cx + side * eaveHalfSpan, cx);
    // Retorno sombreado sob o beiral conectando até a pilastra externa da parede
    const innerX = side < 0 ? 38 : 276;
    const xStart = Math.min(fx, innerX);
    const xEnd = Math.max(fx, innerX);
    for (let px = xStart; px <= xEnd; px++) {
      const eaveBot = mainRoofYAtX(px, cx) + 5;
      for (let dy = 0; dy < 4; dy++) {
        surf.setPixel(px, eaveBot + dy, dy === 3 ? CRIMSON_ROOF.outline : IRON.deep);
      }
    }
    surf.fillRect(fx - 2, fy - 2, 5, 7, GOLD.outline);
    surf.fillRect(fx - 1, fy - 1, 3, 5, side < 0 ? GOLD.highlight : GOLD.mid);
    surf.setPixel(fx - 1, fy - 1, GOLD.specular);
    surf.setPixel(fx, fy - 3, GOLD.outline);
    surf.setPixel(fx, fy - 2, GOLD.highlight);
  }
}

/**
 * Voluta / espiral esculpida em relevo na pedra sob o telhado (como na referência do templo).
 */
function drawStoneScrollwork(surf: PixelSurface, x0: number, y0: number, flipX: boolean): void {
  const pat = [
    '......#####......',
    '....##.....##....',
    '...#..#####..#...',
    '..#..#.....#..#..',
    '.#..#..###..#..#.',
    '.#..#.#...#.#..#.',
    '..#..#.##.#..#...',
    '...#..#..#..#....',
    '....##....##.....',
    '.#######.........',
  ];
  const pw = pat[0].length;
  for (let ry = 0; ry < pat.length; ry++) {
    for (let rx = 0; rx < pw; rx++) {
      if (pat[ry][rx] !== '#') continue;
      const sx = flipX ? pw - 1 - rx : rx;
      const px = x0 + sx;
      const py = y0 + ry;
      surf.setPixel(px + 1, py + 1, LIMESTONE.shadow);
      surf.setPixel(px, py, ry < 4 ? LIMESTONE.specular : LIMESTONE.warmLight);
    }
  }
}

/**
 * Janela ogival lateral de pedra com gradil ornamentado em ferro e detalhes dourados.
 */
function drawSideLancetWindow(surf: PixelSurface, cx: number, topY: number): void {
  const halfW = 10;
  const botY = topY + 42;
  const springY = topY + 13;

  const hwAt = (py: number, pad: number): number => {
    const hw = halfW + pad;
    if (py >= springY) return hw;
    const t = (springY - py) / Math.max(1, springY - (topY - pad));
    if (t >= 1) return -1;
    return Math.round(hw * Math.pow(1 - t, 0.72));
  };

  for (let py = topY - 3; py <= botY + 2; py++) {
    const hwOut = hwAt(py, 3);
    if (hwOut < 0) continue;
    const hwIn = hwAt(py, -1);

    for (let dx = -hwOut; dx <= hwOut; dx++) {
      const px = cx + dx;
      const absDx = Math.abs(dx);
      const inGlass = py >= topY + 1 && py <= botY - 2 && hwIn >= 0 && absDx <= hwIn;

      if (inGlass) {
        const diag = (dx + (py - topY) * 0.4) / 18;
        let col: number;
        if (Math.abs(diag + 0.1) < 0.12) col = GLASS.light;
        else if (py < topY + 18) col = GLASS.mid;
        else col = GLASS.deep;
        surf.setPixel(px, py, col);
      } else {
        if (absDx >= hwOut - 1 || py >= botY + 1 || py <= topY - 2) {
          surf.setPixel(px, py, LIMESTONE.outline);
        } else if (hwIn >= 0 && absDx <= hwIn + 1 && py >= topY && py <= botY - 1) {
          surf.setPixel(px, py, dx <= 0 ? GOLD.highlight : GOLD.mid);
        } else {
          surf.setPixel(px, py, dx <= 0 ? LIMESTONE.specular : LIMESTONE.light);
        }
      }
    }
  }

  // Gradil gótico ornamentado (cruz + arabesco em coração/cálice, como na referência)
  for (let py = topY + 3; py <= botY - 3; py++) {
    surf.setPixel(cx, py, py % 5 === 0 ? GOLD.light : IRON.light);
  }
  for (let dx = -6; dx <= 6; dx++) {
    surf.setPixel(cx + dx, topY + 12, GOLD.mid);
    surf.setPixel(cx + dx, botY - 10, IRON.light);
  }
  // Ornamento em losango/coração no centro do vitral lateral
  for (let d = -5; d <= 5; d++) {
    const w = 5 - Math.abs(d);
    surf.setPixel(cx - w, topY + 21 + d, GOLD.light);
    surf.setPixel(cx + w, topY + 21 + d, GOLD.mid);
  }
  surf.setPixel(cx, topY + 21, GOLD.specular);

  // Peitoril chanfrado com detalhe dourado
  for (let dx = -halfW - 3; dx <= halfW + 3; dx++) {
    surf.setPixel(cx + dx, botY, LIMESTONE.specular);
    surf.setPixel(cx + dx, botY + 1, GOLD.light);
    surf.setPixel(cx + dx, botY + 2, LIMESTONE.outline);
  }
}

/**
 * Desenha um pixel de relevo metálico dourado com contorno escuro e iluminação topo-esquerda.
 */
function renderGoldMask(
  surf: PixelSurface,
  cx: number,
  cy: number,
  maskW: number,
  maskH: number,
  filled: Uint8Array,
  addHalo = true
): void {
  const x0 = cx - Math.floor(maskW / 2);
  const y0 = cy - Math.floor(maskH / 2);

  if (addHalo) {
    drawGoldGlow(surf, cx, cy, Math.ceil(maskW * 0.65), Math.ceil(maskH * 0.65), 42, 0xf2ba40);
  }

  const get = (x: number, y: number): boolean =>
    x >= 0 && x < maskW && y >= 0 && y < maskH && filled[y * maskW + x] === 1;

  // Passo 1: sombra esculpida na pedra + contorno escuro 1px ao redor do símbolo
  for (let y = -1; y <= maskH; y++) {
    for (let x = -1; x <= maskW; x++) {
      if (get(x, y)) continue;
      const touchesGold = get(x - 1, y) || get(x + 1, y) || get(x, y - 1) || get(x, y + 1);
      if (touchesGold) {
        surf.setPixel(x0 + x, y0 + y, GOLD.outline);
      } else if (get(x - 1, y - 1) || get(x - 2, y - 1)) {
        surf.setPixel(x0 + x, y0 + y, LIMESTONE.deepShadow, 150);
      }
    }
  }

  // Passo 2: preenchimento metálico dourado com chanfro especular no topo-esquerda e sombra embaixo-direita
  for (let y = 0; y < maskH; y++) {
    for (let x = 0; x < maskW; x++) {
      if (!get(x, y)) continue;
      const topAir = !get(x, y - 1);
      const leftAir = !get(x - 1, y);
      const botAir = !get(x, y + 1);
      const rightAir = !get(x + 1, y);
      const diag = (x / Math.max(1, maskW) + y / Math.max(1, maskH)) * 0.5;

      let col: number;
      if (topAir && leftAir) col = GOLD.specular;
      else if (topAir || leftAir) col = diag < 0.55 ? GOLD.highlight : GOLD.light;
      else if (botAir && rightAir) col = GOLD.deepShadow;
      else if (botAir || rightAir) col = GOLD.dark;
      else if (diag < 0.36) col = GOLD.highlight;
      else if (diag < 0.62) col = GOLD.light;
      else col = GOLD.mid;

      surf.setPixel(x0 + x, y0 + y, col);
    }
  }
}

/**
 * SÍMBOLO 1 (Esquerda Superior): SOL / Roda Solar Dourada (fiel a `sol.jpg`)
 */
function drawSymbolSol(surf: PixelSurface, cx: number, cy: number): void {
  const size = 27;
  const half = 13;
  const mask = new Uint8Array(size * size);
  const set = (x: number, y: number) => {
    const ix = Math.round(x + half);
    const iy = Math.round(y + half);
    if (ix >= 0 && ix < size && iy >= 0 && iy < size) mask[iy * size + ix] = 1;
  };

  for (let dy = -half; dy <= half; dy++) {
    for (let dx = -half; dx <= half; dx++) {
      const r = Math.hypot(dx, dy);
      // Aro externo da roda solar + cubo central
      if ((r >= 6.8 && r <= 9.1) || (r >= 2.2 && r <= 3.7)) {
        set(dx, dy);
      }
    }
  }
  // 8 raios radiais saindo do cubo até as pontas com orbes
  for (let i = 0; i < 8; i++) {
    const ang = (i * Math.PI) / 4;
    const ca = Math.cos(ang);
    const sa = Math.sin(ang);
    const maxR = i % 2 === 0 ? 12.2 : 11.4;
    for (let r = 3; r <= maxR; r += 0.5) {
      set(ca * r, sa * r);
      if (r > 9.8) {
        // Ponta bulbosa dourada do raio solar
        set(ca * r + 0.7, sa * r);
        set(ca * r - 0.7, sa * r);
        set(ca * r, sa * r + 0.7);
        set(ca * r, sa * r - 0.7);
      }
    }
  }

  renderGoldMask(surf, cx, cy, size, size, mask, true);
}

/**
 * SÍMBOLO 2 (Esquerda Inferior): FRAGMENTO / Anel Dourado Quebrado com estilhaços (fiel a `fragmento.jpg`)
 */
function drawSymbolFragmento(surf: PixelSurface, cx: number, cy: number): void {
  const size = 25;
  const half = 12;
  const mask = new Uint8Array(size * size);
  const set = (x: number, y: number) => {
    const ix = Math.round(x + half);
    const iy = Math.round(y + half);
    if (ix >= 0 && ix < size && iy >= 0 && iy < size) mask[iy * size + ix] = 1;
  };

  for (let dy = -half; dy <= half; dy++) {
    for (let dx = -half; dx <= half; dx++) {
      const r = Math.hypot(dx, dy);
      const ang = Math.atan2(dy, dx); // -PI..PI
      // Anel principal quebrado por duas fendas diagonais (topo-direita e baixo-direita)
      const inGapTop = ang > -1.3 && ang < -0.78;
      const inGapBot = ang > 0.92 && ang < 1.38;
      if (r >= 6.8 && r <= 10.2 && !inGapTop && !inGapBot) {
        set(dx, dy);
      }
      // Pontas quebradas voltadas para o centro (como no ícone original)
      if (r >= 4.5 && r <= 7.2 && ang > -2.0 && ang < -1.42) {
        set(dx, dy);
      }
      if (r >= 5.0 && r <= 7.2 && ang > -0.55 && ang < -0.1) {
        set(dx, dy);
      }
    }
  }
  // Estilhaços dourados limpos flutuando no interior da fratura (fiel a `fragmento.jpg`)
  const shards: readonly (readonly [number, number])[] = [
    [-2, -2],
    [2, -1],
    [-1, 2],
    [1, 1],
    [3, 4],
  ];
  for (const [sx, sy] of shards) {
    set(sx, sy);
    set(sx + 1, sy);
    set(sx, sy + 1);
  }

  renderGoldMask(surf, cx, cy, size, size, mask, true);
}

/**
 * SÍMBOLO 3 (Direita Superior): TRIÂNGULO COM OLHO Dourado (fiel a `triangulo.jpg`)
 */
function drawSymbolTriangulo(surf: PixelSurface, cx: number, cy: number): void {
  const w = 27;
  const h = 23;
  const mask = new Uint8Array(w * h);
  const midX = 13;

  // Preenchimento triangular equilátero
  for (let y = 1; y <= 21; y++) {
    const t = (y - 1) / 20;
    const halfSpan = Math.round(t * 12.2);
    for (let dx = -halfSpan; dx <= halfSpan; dx++) {
      mask[y * w + (midX + dx)] = 1;
    }
  }

  renderGoldMask(surf, cx, cy, w, h, mask, true);

  // Grava o círculo do olho e a pupila quadrada/redonda bem definidos sobre o triângulo dourado
  const eyeY = cy + 3;
  for (let dy = -5; dy <= 5; dy++) {
    for (let dx = -5; dx <= 5; dx++) {
      const r = Math.hypot(dx, dy);
      if (Math.abs(r - 4.7) < 0.75) {
        surf.setPixel(cx + dx, eyeY + dy, GOLD.outline);
      } else if (r < 4.2 && r > 1.8) {
        surf.setPixel(cx + dx, eyeY + dy, dy < 0 ? GOLD.specular : GOLD.light);
      }
    }
  }
  // Pupila central emoldurada
  surf.fillRect(cx - 2, eyeY - 2, 5, 5, GOLD.outline);
  surf.fillRect(cx - 1, eyeY - 1, 3, 3, GOLD.highlight);
  surf.setPixel(cx - 1, eyeY - 1, GOLD.specular);
}

/**
 * SÍMBOLO 4 (Direita Inferior): CHAVE DOURADA Ornamentada (fiel a `chave.jpg`)
 */
function drawSymbolChave(surf: PixelSurface, cx: number, cy: number): void {
  const w = 19;
  const h = 31;
  const mask = new Uint8Array(w * h);
  const midX = 9;
  const set = (x: number, y: number) => {
    if (x >= 0 && x < w && y >= 0 && y < h) mask[y * w + x] = 1;
  };

  // Cabeça circular ornamentada da chave (bow) com furo central
  const bowCy = 7;
  for (let dy = -6; dy <= 6; dy++) {
    for (let dx = -6; dx <= 6; dx++) {
      const r = Math.hypot(dx, dy);
      if (r <= 6.2 && r >= 2.2) {
        set(midX + dx, bowCy + dy);
      }
    }
  }
  // Colarinho duplo abaixo da cabeça
  for (let dx = -3; dx <= 3; dx++) {
    set(midX + dx, 14);
    set(midX + dx, 15);
    set(midX + dx, 17);
  }
  // Haste vertical robusta
  for (let y = 13; y <= 29; y++) {
    set(midX - 1, y);
    set(midX, y);
    set(midX + 1, y);
  }
  // 3 dentes da chave voltados para a esquerda (fiel a `chave.jpg`)
  for (const ty of [22, 25, 28]) {
    for (let dx = -5; dx <= -1; dx++) {
      set(midX + dx, ty);
      set(midX + dx, ty + 1);
    }
  }
  // Conexão vertical entre os dentes
  for (let y = 22; y <= 29; y++) {
    set(midX - 2, y);
  }

  renderGoldMask(surf, cx, cy, w, h, mask, true);

  // Detalhe escuro no centro da filigrana da cabeça da chave
  const x0 = cx - Math.floor(w / 2);
  const y0 = cy - Math.floor(h / 2);
  surf.setPixel(x0 + midX, y0 + bowCy, LIMESTONE.midDark);
  surf.setPixel(x0 + midX - 1, y0 + bowCy, LIMESTONE.shadow);
  surf.setPixel(x0 + midX + 1, y0 + bowCy, LIMESTONE.shadow);
  surf.setPixel(x0 + midX, y0 + bowCy - 1, LIMESTONE.shadow);
  surf.setPixel(x0 + midX, y0 + bowCy + 1, LIMESTONE.shadow);
}

/**
 * Arandela / lanterna gótica de parede com chama âmbar-dourada suave ladeando o portal.
 */
function drawWallLantern(surf: PixelSurface, cx: number, cy: number): void {
  drawGoldGlow(surf, cx, cy + 1, 12, 12, 60, 0xf2a838);

  // Topo dourado + suporte compacto (5x7 para encaixar com perfeição nos tímpanos do portal)
  surf.fillRect(cx - 2, cy - 3, 5, 2, IRON.outline);
  surf.fillRect(cx - 1, cy - 3, 3, 1, GOLD.highlight);
  surf.setPixel(cx, cy - 4, GOLD.highlight);

  // Corpo luminoso da arandela
  surf.fillRect(cx - 2, cy - 1, 5, 6, IRON.outline);
  surf.fillRect(cx - 1, cy, 3, 4, 0xd47d24);
  surf.fillRect(cx - 1, cy + 1, 3, 2, 0xfbd363);
  surf.setPixel(cx, cy + 1, 0xfff6bd);

  // Base pontiaguda dourada
  surf.fillRect(cx - 1, cy + 5, 3, 2, IRON.outline);
  surf.setPixel(cx, cy + 5, GOLD.mid);
  surf.setPixel(cx, cy + 7, GOLD.dark);
}

/**
 * Fachada principal do Templo (asas esquerda/direita + portal monumental + portas duplas de carvalho
 * + 4 símbolos dourados do puzzle + janelas ogivais + pilastras rúnicas + degraus e base de pedra).
 */
function drawMainFacadeAndPortal(surf: PixelSurface, cx: number): void {
  const wallLeft = 38;
  const wallRight = 276;
  const wallW = wallRight - wallLeft;
  const plinthY = 335;

  // 1. Parede principal em pedra calcária clara recortada pela linha inclinada do telhado
  drawAshlarWallRegion(
    surf,
    wallLeft,
    180,
    wallW,
    plinthY - 180,
    809,
    (px, py) => {
      const roofLine = mainRoofYAtX(px, cx);
      return py >= roofLine + 2;
    },
    16
  );

  // Sombra suave projetada pelos beirais inclinados do telhado sobre a parede de pedra
  for (let px = wallLeft; px < wallRight; px++) {
    const roofLine = mainRoofYAtX(px, cx);
    for (let dy = 3; dy <= 10; dy++) {
      const a = Math.round(115 * (1 - (dy - 3) / 8));
      surf.setPixel(px, roofLine + dy, 0x0b0c15, a);
    }
  }

  // Contorno externo esquerdo e direito das paredes
  for (let py = mainRoofYAtX(wallLeft, cx) + 2; py <= plinthY; py++) {
    surf.setPixel(wallLeft, py, LIMESTONE.outline);
    surf.setPixel(wallRight - 1, py, LIMESTONE.outline);
  }

  // 2. Pilastras rúnicas externas (extrema esquerda e extrema direita)
  drawRunicPilaster(surf, wallLeft, 236, 14, plinthY - 236, 2, 821, true);
  drawRunicPilaster(surf, wallRight - 14, 236, 14, plinthY - 236, 6, 829, true);

  // 3. Espirais esculpidas sob o telhado (como na referência `casa_1_3d2a8127.png`)
  drawStoneScrollwork(surf, 87, 212, false);
  drawStoneScrollwork(surf, 210, 212, true);

  // 4. Duas janelas góticas ogivais nas laterais externas das asas
  drawSideLancetWindow(surf, 67, 279);
  drawSideLancetWindow(surf, 247, 279);

  // 5. OS 4 SÍMBOLOS DOURADOS DO PUZZLE DA IGREJA (posições fiéis ao templo clássico!)
  // Esquerda superior: SOL | Esquerda inferior: FRAGMENTO
  // Direita superior: TRIÂNGULO COM OLHO | Direita inferior: CHAVE
  drawSymbolSol(surf, 80, 246);
  drawSymbolFragmento(surf, 94, 302);
  drawSymbolTriangulo(surf, 234, 246);
  drawSymbolChave(surf, 220, 302);

  // 6. Rodapé / embasamento chanfrado de pedra ao longo da base das asas
  for (let x = wallLeft - 4; x < wallRight + 4; x += 18) {
    if (x > cx - 48 && x < cx + 36) continue; // área do portal desenhada separadamente
    const sw = Math.min(18, wallRight + 4 - x);
    drawBeveledStone(surf, x, plinthY, sw, 9, LIMESTONE_BEVEL_PAL, {
      rounded: false,
      moss: 0.48,
      toneShift: -1,
      seed: 901 + x,
    });
  }

  // === 7. PORTAL MONUMENTAL CENTRAL (x=108..206, y=228..346) ===
  const lintelX = cx - 51; // 106
  const lintelY = 228;
  const lintelW = 102;
  const lintelH = 14;

  // Sombra sob o lintel e laterais das colunas
  blendShadowRect(surf, lintelX + 2, lintelY + lintelH, lintelW - 4, 6, 130, true);
  blendShadowRect(surf, cx - 49, lintelY + lintelH, 4, 100, 70, false);
  blendShadowRect(surf, cx + 45, lintelY + lintelH, 4, 100, 70, false);

  // Fundo interno do portal (tímpano em pedra calcária ao redor do arco da porta)
  drawAshlarWallRegion(surf, cx - 36, lintelY + lintelH, 72, 102, 953, undefined, 0);
  blendShadowRect(surf, cx - 36, lintelY + lintelH, 72, 7, 120, true);

  // Volutas douradas sutis nos dois tímpanos (cantos superiores acima do arco da porta)
  for (const side of [-1, 1]) {
    const sx = cx + side * 26;
    const sy = 247;
    surf.setPixel(sx, sy, GOLD.highlight);
    surf.setPixel(sx + side * 2, sy, GOLD.mid);
    surf.setPixel(sx + side * 3, sy + 1, GOLD.light);
    surf.setPixel(sx + side * 3, sy + 3, GOLD.mid);
    surf.setPixel(sx + side * 1, sy + 4, GOLD.dark);
    surf.setPixel(sx - side * 1, sy + 2, GOLD.highlight);
    surf.setPixel(sx + side * 4, sy + 5, GOLD.mid);
    surf.setPixel(sx + side * 5, sy + 7, GOLD.dark);
  }

  // Portas duplas em arco ogival suave de carvalho escuro com ferragens & ouro
  const doorHalfW = 26; // x = 131..183 (largura 52)
  const doorTop = 248;
  const doorBot = 338;
  const doorSpringY = 274;

  const doorHwAt = (py: number, pad: number): number => {
    const hw = doorHalfW + pad;
    if (py >= doorSpringY) return hw;
    const t = (doorSpringY - py) / Math.max(1, doorSpringY - (doorTop - pad));
    if (t >= 1) return -1;
    return Math.round(hw * Math.pow(1 - t, 0.68));
  };

  // Moldura do arco do portal + tábuas verticais das portas de carvalho
  for (let py = doorTop - 5; py <= doorBot; py++) {
    const hwOuter = doorHwAt(py, 5);
    if (hwOuter < 0) continue;
    const hwInner = doorHwAt(py, 0);

    for (let dx = -hwOuter; dx <= hwOuter; dx++) {
      const px = cx + dx;
      const absDx = Math.abs(dx);
      const insideDoor = py >= doorTop + 1 && hwInner >= 0 && absDx <= hwInner;

      if (insideDoor) {
        // Profundidade de sombra no topo da porta sob o arco
        const archEdgeDist = hwInner - absDx;
        const underArchShadow = archEdgeDist <= 2 || py < doorTop + 4;

        // Fenda central entre as duas folhas da porta
        if (dx === 0) {
          surf.setPixel(px, py, OAK_DOOR.outline);
          continue;
        }
        if (dx === -1 || dx === 1) {
          surf.setPixel(px, py, OAK_DOOR.deepShadow);
          continue;
        }

        // Tábuas verticais de carvalho com veios sutis
        const plankW = 6;
        const relPlank = Math.abs(dx) % plankW;
        const plankIdx = Math.floor(dx / plankW);
        const grain = hash2D(px, Math.floor(py / 3), 977 + plankIdx);
        let col: number;
        if (relPlank === 0) {
          col = OAK_DOOR.deepShadow;
        } else if (relPlank === 1) {
          col = dx < 0 ? OAK_DOOR.light : OAK_DOOR.mid;
        } else {
          const v = 0.55 - (dx / doorHalfW) * 0.16 - ((py - doorTop) / 90) * 0.14 + (grain - 0.5) * 0.2;
          if (v > 0.62) col = OAK_DOOR.light;
          else if (v > 0.42) col = OAK_DOOR.mid;
          else if (v > 0.24) col = OAK_DOOR.midDark;
          else col = OAK_DOOR.shadow;
        }
        if (underArchShadow) {
          col = OAK_DOOR.deepShadow;
        }
        surf.setPixel(px, py, col);
      } else {
        // Arquivolta de pedra chanfrada + friso dourado no intradorso do arco
        if (absDx >= hwOuter - 1 || py <= doorTop - 4) {
          surf.setPixel(px, py, LIMESTONE.outline);
        } else if (hwInner >= 0 && absDx <= hwInner + 2 && py >= doorTop - 1) {
          surf.setPixel(px, py, dx <= 0 ? GOLD.highlight : GOLD.mid);
        } else if (hwInner >= 0 && absDx <= hwInner + 3 && py >= doorTop - 2) {
          surf.setPixel(px, py, GOLD.outline);
        } else {
          surf.setPixel(px, py, dx <= 0 ? LIMESTONE.specular : LIMESTONE.light);
        }
      }
    }
  }

  // Pedra-chave dourada no ápice do arco da porta
  surf.fillRect(cx - 3, doorTop - 5, 7, 6, GOLD.outline);
  surf.fillRect(cx - 2, doorTop - 4, 5, 4, GOLD.highlight);
  surf.fillRect(cx - 1, doorTop - 4, 2, 2, GOLD.specular);

  // 4 Cintas horizontais de ferro forjado com rebites e guarnição dourada nas duas portas
  for (const strapY of [284, 323]) {
    for (const side of [-1, 1]) {
      const sx0 = side < 0 ? cx - doorHalfW + 1 : cx + 2;
      const sw = doorHalfW - 3;
      for (let dy = 0; dy < 5; dy++) {
        for (let dx = 0; dx < sw; dx++) {
          const px = sx0 + dx;
          const py = strapY + dy;
          if (dy === 0 || dy === 4 || dx === 0 || dx === sw - 1) {
            surf.setPixel(px, py, IRON.outline);
          } else if (dy === 1) {
            surf.setPixel(px, py, IRON.light);
          } else if (dy === 2) {
            surf.setPixel(px, py, IRON.mid);
          } else {
            surf.setPixel(px, py, IRON.dark);
          }
        }
      }
      // Rebites dourados ao longo da cinta de ferro
      for (let rx = sx0 + 4; rx < sx0 + sw - 3; rx += 6) {
        surf.setPixel(rx, strapY + 1, GOLD.specular);
        surf.setPixel(rx, strapY + 2, GOLD.light);
        surf.setPixel(rx + 1, strapY + 2, GOLD.dark);
      }
      // Ponta em flor-de-lis dourada próxima ao centro da porta
      const tipX = side < 0 ? sx0 + sw - 2 : sx0 + 1;
      surf.fillRect(tipX - 1, strapY - 1, 3, 7, GOLD.outline);
      surf.fillRect(tipX, strapY, 1, 5, GOLD.highlight);
      surf.setPixel(tipX, strapY + 1, GOLD.specular);
    }
  }

  // Aldravas / argolas douradas ornamentadas no centro das duas folhas da porta (y=305)
  for (const kx of [cx - 5, cx + 5]) {
    // Escudo de metal dourado
    surf.fillRect(kx - 2, 300, 5, 7, GOLD.outline);
    surf.fillRect(kx - 1, 301, 3, 5, GOLD.highlight);
    surf.setPixel(kx - 1, 301, GOLD.specular);
    // Argola suspensa
    for (let dy = 0; dy <= 5; dy++) {
      for (let dx = -2; dx <= 2; dx++) {
        const isRing = Math.abs(dx) === 2 || dy === 5;
        if (!isRing) continue;
        surf.setPixel(kx + dx, 306 + dy, dy < 3 ? GOLD.highlight : GOLD.mid);
      }
    }
    surf.setPixel(kx, 312, GOLD.outline);
  }

  // Colunas rúnicas esquerda e direita do portal (x=110..124 e x=190..204, y=242..344)
  drawRunicPilaster(surf, cx - 47, lintelY + lintelH, 15, 102, 1, 991, true);
  drawRunicPilaster(surf, cx + 32, lintelY + lintelH, 15, 102, 4, 997, true);

  // Pedestais reforçados das colunas do portal
  drawBeveledStone(surf, cx - 49, 336, 19, 10, LIMESTONE_BEVEL_PAL, {
    rounded: false,
    moss: 0.35,
    seed: 1009,
  });
  drawBeveledStone(surf, cx + 30, 336, 19, 10, LIMESTONE_BEVEL_PAL, {
    rounded: false,
    moss: 0.35,
    seed: 1013,
  });

  // Lintel horizontal rúnico acima do portal (com 7 glifos dourados gravados em linha)
  for (let dy = 0; dy < lintelH; dy++) {
    for (let dx = 0; dx < lintelW; dx++) {
      const px = lintelX + dx;
      const py = lintelY + dy;
      const isBorder = dx === 0 || dx === lintelW - 1 || dy === 0 || dy === lintelH - 1;
      if (isBorder) {
        surf.setPixel(px, py, LIMESTONE.outline);
      } else if (dy === 1) {
        surf.setPixel(px, py, LIMESTONE.specular);
      } else if (dy === 2) {
        surf.setPixel(px, py, GOLD.highlight);
      } else if (dy === lintelH - 2) {
        surf.setPixel(px, py, LIMESTONE.shadow);
      } else if (dy === lintelH - 3) {
        surf.setPixel(px, py, GOLD.dark);
      } else {
        const g = hash2D(px, py, 1021);
        surf.setPixel(px, py, g > 0.55 ? LIMESTONE.highlight : LIMESTONE.light);
      }
    }
  }
  // 7 runas douradas em sequência ao longo do lintel do portal
  for (let i = 0; i < 7; i++) {
    const rx = lintelX + 9 + i * 13;
    drawGildedRune(surf, rx, lintelY + 3, i + 2, true);
  }

  // Duas arandelas góticas acesas encaixadas nos tímpanos do portal (sem cobrir nenhuma runa das colunas!)
  drawWallLantern(surf, cx - 28, 254);
  drawWallLantern(surf, cx + 28, 254);

  // Degraus de soleira de pedra na entrada do portal (y=338..347)
  drawBeveledStone(surf, cx - 32, 338, 64, 5, LIMESTONE_BEVEL_PAL, {
    rounded: false,
    moss: 0.2,
    toneShift: 1,
    seed: 1031,
  });
  drawBeveledStone(surf, cx - 37, 342, 74, 5, LIMESTONE_BEVEL_PAL, {
    rounded: false,
    moss: 0.3,
    toneShift: 0,
    seed: 1039,
  });

  // Tufos discretos de grama/musgo brotando nos cantos do embasamento externo
  const tuftCoords: readonly (readonly [number, number, number])[] = [
    [35, 344, 0],
    [52, 345, 2],
    [84, 345, 1],
    [106, 346, 2],
    [208, 346, 2],
    [232, 345, 1],
    [260, 345, 0],
    [277, 344, 2],
  ];
  for (const [tx, ty, variant] of tuftCoords) {
    drawGrassTuft(surf, tx, ty, variant, GRASS_TUFT_PAL);
  }
}

/**
 * Registra a textura procedural em alta definição do Templo / Igreja de Abraxas (`map_temple`).
 */
export function registerProceduralTempleTexture(scene: Phaser.Scene): void {
  createProceduralTexture(scene, TEMPLE_TEXTURE_KEY, 314, 354, (ctx, w, h) => {
    const surf = new PixelSurface(ctx, w, h);
    const cx = Math.floor(w / 2); // 157

    // 1. Sombra projetada suave na base do santuário
    for (let dy = -7; dy <= 7; dy++) {
      for (let dx = -124; dx <= 124; dx++) {
        const d = Math.hypot(dx / 124, dy / 7);
        if (d >= 1) continue;
        const a = Math.round(78 * (1 - d * d));
        if (a > 2) surf.setPixel(cx + dx, 346 + dy, 0x0a0d14, a);
      }
    }

    // 2. Fachada principal, pilastras rúnicas, os 4 símbolos dourados, janelas laterais e portal
    drawMainFacadeAndPortal(surf, cx);

    // 3. Telhado principal inclinado em duas águas (sobrepõe a empena com beiral e sombra)
    drawMainRoofWings(surf, cx);

    // 4. Estágio central da torre com o grande vitral ogival do Olho que Tudo Vê
    drawSanctumEyeTower(surf, cx);

    // 5. Campanário superior com venezianas, sino dourado e cornija
    drawBelfryStage(surf, cx);

    // 6. Pináculo piramidal em telhas carmesim com cristas e cruz/finial dourado no cume
    drawSpireRoof(surf, cx);

    surf.commit(ctx);
  });
}
