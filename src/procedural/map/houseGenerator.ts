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
 * Paletas artesanais das construções góticas de Whisper Valley:
 * Harmonia cromática direta com os pisos de paralelepípedo, pinheiros e cercas (escala 3x).
 */
interface RoofPalette {
  readonly outline: number;
  readonly deepShadow: number;
  readonly dark: number;
  readonly mid: number;
  readonly light: number;
  readonly highlight: number;
  readonly specular: number;
  readonly mossDark: number;
  readonly mossMid: number;
  readonly mossLight: number;
}

interface PlasterPalette {
  readonly outline: number;
  readonly shadow: number;
  readonly stain: number;
  readonly midDark: number;
  readonly mid: number;
  readonly light: number;
  readonly highlight: number;
}

const SLATE_A_ROOF: RoofPalette = {
  outline: 0x0d111a,
  deepShadow: 0x1a2232,
  dark: 0x26344a,
  mid: 0x364964,
  light: 0x4b6282,
  highlight: 0x6782a4,
  specular: 0x8ea9c8,
  mossDark: 0x213630,
  mossMid: 0x344f44,
  mossLight: 0x4f6d5c,
};

const SLATE_B_ROOF: RoofPalette = {
  outline: 0x0c0d15,
  deepShadow: 0x181a28,
  dark: 0x25283b,
  mid: 0x353952,
  light: 0x4a4f6d,
  highlight: 0x656c8c,
  specular: 0x8a92b2,
  mossDark: 0x233534,
  mossMid: 0x374f4c,
  mossLight: 0x526e68,
};

const BROWN_ROOF: RoofPalette = {
  outline: 0x120d14,
  deepShadow: 0x241923,
  dark: 0x382733,
  mid: 0x4f3846,
  light: 0x694c5c,
  highlight: 0x866677,
  specular: 0xa88898,
  mossDark: 0x263830,
  mossMid: 0x3c5346,
  mossLight: 0x58705e,
};

const POUSADA_ROOF: RoofPalette = {
  outline: 0x140b12,
  deepShadow: 0x2a1622,
  dark: 0x422333,
  mid: 0x5c3346,
  light: 0x78465d,
  highlight: 0x976178,
  specular: 0xba849a,
  mossDark: 0x263830,
  mossMid: 0x3b5245,
  mossLight: 0x566e5c,
};

const PLASTER_COOL: PlasterPalette = {
  outline: 0x12131c,
  shadow: 0x4a5060,
  stain: 0x5b6273,
  midDark: 0x6f7687,
  mid: 0x868e9f,
  light: 0x9ea6b7,
  highlight: 0xb7bfd0,
};

const PLASTER_WARM: PlasterPalette = {
  outline: 0x141118,
  shadow: 0x534c56,
  stain: 0x645c66,
  midDark: 0x797078,
  mid: 0x92888f,
  light: 0xaaa0a5,
  highlight: 0xc2b9bc,
};

const TIMBER = {
  outline: 0x0e0d15,
  deepShadow: 0x1a1622,
  shadow: 0x282232,
  midDark: 0x373044,
  mid: 0x483f56,
  midLight: 0x5c526c,
  highlight: 0x756a85,
  specular: 0x9186a2,
  ironOutline: 0x0d0f16,
  ironDark: 0x232834,
  ironMid: 0x3e4758,
  ironSpec: 0x738096,
} as const;

const OAK = {
  outline: 0x100c12,
  deepShadow: 0x20151b,
  shadow: 0x302127,
  midDark: 0x432f35,
  mid: 0x583e44,
  midLight: 0x6f5156,
  highlight: 0x8b6a6e,
} as const;

const GLASS_DARK = {
  frame: 0x11121b,
  deep: 0x131a28,
  mid: 0x1f2b40,
  light: 0x334766,
  glint: 0x6481a8,
} as const;

const GLASS_LIT = {
  frame: 0x181114,
  deep: 0x62351b,
  mid: 0x9c5a27,
  warm: 0xd18a3a,
  bright: 0xf4c362,
  core: 0xffe6a3,
  glowRgb: 0xe69c42,
} as const;

const IVY = {
  outline: 0x0e1815,
  dark: 0x1c2e28,
  mid: 0x2e493d,
  light: 0x496b57,
  tip: 0x688c70,
} as const;

export const HOUSE_TEXTURE_KEYS = {
  slate_a: ['map_house_slate_a_0_hq', 'map_house_slate_a_1_hq'] as const,
  slate_b: ['map_house_slate_b_0_hq', 'map_house_slate_b_1_hq'] as const,
  brown: ['map_house_brown_0_hq', 'map_house_brown_1_hq'] as const,
  pousada: 'map_pousada_hq',
} as const;

/**
 * Sombra retangular translúcida suave para projeção de beirais, sacadas e chaminés.
 */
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
      surf.setPixel(x0 + dx, y0 + dy, 0x0b0c14, alpha);
    }
  }
}

/**
 * Parede de reboco envelhecido com variação orgânica de umidade, manchas sutis e pequenas fissuras.
 */
function drawPlasterWall(
  surf: PixelSurface,
  x0: number,
  y0: number,
  w: number,
  h: number,
  pal: PlasterPalette,
  seed: number
): void {
  for (let dy = 0; dy < h; dy++) {
    const vNorm = dy / Math.max(1, h - 1);
    for (let dx = 0; dx < w; dx++) {
      const uNorm = dx / Math.max(1, w - 1);
      const px = x0 + dx;
      const py = y0 + dy;

      const patch = hash2D(Math.floor(dx / 5), Math.floor(dy / 4), seed + 13);
      const fine = hash2D(dx, dy, seed + 59);
      const streak = hash2D(Math.floor(dx / 2), Math.floor(dy / 9), seed + 101);

      // Iluminação topo-esquerda + escurecimento úmido perto da base e lado direito
      let shade = 0.62 - uNorm * 0.22 - vNorm * 0.20 + (patch - 0.5) * 0.22 + (fine - 0.5) * 0.12;
      if (vNorm > 0.72 && streak < 0.45) shade -= 0.16; // umidade subindo do rodapé

      let col: number;
      if (shade > 0.68) col = pal.highlight;
      else if (shade > 0.52) col = pal.light;
      else if (shade > 0.36) col = pal.mid;
      else if (shade > 0.22) col = pal.midDark;
      else col = pal.stain;

      // Micro-fissura eventual no reboco antigo
      if (fine > 0.987 && dy > 4 && dy < h - 4 && dx > 4 && dx < w - 4) {
        col = pal.shadow;
      }

      surf.setPixel(px, py, col);
    }
  }
}

/**
 * Viga horizontal de madeira enxaimel com contorno 1px, chanfro superior claro e veios.
 */
function drawTimberH(
  surf: PixelSurface,
  x0: number,
  y0: number,
  w: number,
  thickness: number,
  seed: number
): void {
  for (let dy = 0; dy < thickness; dy++) {
    for (let dx = 0; dx < w; dx++) {
      const px = x0 + dx;
      const py = y0 + dy;
      const isBorder = dy === 0 || dy === thickness - 1 || dx === 0 || dx === w - 1;
      const grain = hash2D(Math.floor(dx / 4), py, seed + 17);
      let col: number;
      if (isBorder) {
        col = TIMBER.outline;
      } else if (dy === 1) {
        col = grain > 0.58 ? TIMBER.highlight : TIMBER.midLight;
      } else if (dy === thickness - 2) {
        col = grain > 0.65 ? TIMBER.midDark : TIMBER.shadow;
      } else {
        col = grain > 0.7 ? TIMBER.midLight : grain > 0.32 ? TIMBER.mid : TIMBER.midDark;
      }
      surf.setPixel(px, py, col);
    }
  }
}

/**
 * Pilar vertical de madeira enxaimel com iluminação lateral esquerda e veios verticais.
 */
function drawTimberV(
  surf: PixelSurface,
  x0: number,
  y0: number,
  thickness: number,
  h: number,
  seed: number
): void {
  for (let dy = 0; dy < h; dy++) {
    for (let dx = 0; dx < thickness; dx++) {
      const px = x0 + dx;
      const py = y0 + dy;
      const isBorder = dx === 0 || dx === thickness - 1 || dy === 0 || dy === h - 1;
      const grain = hash2D(px, Math.floor(dy / 4), seed + 31);
      let col: number;
      if (isBorder) {
        col = TIMBER.outline;
      } else if (dx === 1) {
        col = grain > 0.52 ? TIMBER.highlight : TIMBER.midLight;
      } else if (dx === thickness - 2) {
        col = grain > 0.65 ? TIMBER.midDark : TIMBER.shadow;
      } else {
        col = grain > 0.68 ? TIMBER.midLight : grain > 0.32 ? TIMBER.mid : TIMBER.midDark;
      }
      surf.setPixel(px, py, col);
    }
  }
}

/**
 * Mão-francesa diagonal de enxaimel entre dois pontos (espessura 4px com contorno).
 */
function drawTimberDiag(
  surf: PixelSurface,
  x0: number,
  y0: number,
  x1: number,
  y1: number
): void {
  const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
  if (steps <= 0) return;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const cx = Math.round(x0 + (x1 - x0) * t);
    const cy = Math.round(y0 + (y1 - y0) * t);
    surf.setPixel(cx - 2, cy, TIMBER.outline);
    surf.setPixel(cx - 1, cy, TIMBER.midLight);
    surf.setPixel(cx, cy, TIMBER.mid);
    surf.setPixel(cx + 1, cy, TIMBER.shadow);
    surf.setPixel(cx + 2, cy, TIMBER.outline);
  }
}

/**
 * Pino de madeira / rebite metálico nas junções de vigas enxaimel.
 */
function drawTimberPeg(surf: PixelSurface, cx: number, cy: number): void {
  surf.setPixel(cx, cy, TIMBER.outline);
  surf.setPixel(cx - 1, cy, TIMBER.deepShadow);
  surf.setPixel(cx, cy - 1, TIMBER.specular);
}

/**
 * Desenha um telhado de duas águas visto em perspectiva 3/4 com:
 * - Fileiras intercaladas de telhas individuais chanfradas (ardósia ou cedro)
 * - Sombras de sobreposição entre fileiras e variação individual por telha
 * - Cumeeira esculpida no topo e tábuas de beiral laterais (bargeboards)
 * - Musgo úmido orgânico e leve desnível artesanal nas bordas
 */
function drawShingledRoof(
  surf: PixelSurface,
  opts: {
    readonly yRidge: number;
    readonly yEave: number;
    readonly ridgeL: number;
    readonly ridgeR: number;
    readonly eaveL: number;
    readonly eaveR: number;
    readonly pal: RoofPalette;
    readonly courseH: number;
    readonly tileW: number;
    readonly mossAmount: number;
    readonly seed: number;
  }
): void {
  const {
    yRidge,
    yEave,
    ridgeL,
    ridgeR,
    eaveL,
    eaveR,
    pal,
    courseH,
    tileW,
    mossAmount,
    seed,
  } = opts;
  const roofH = Math.max(1, yEave - yRidge);

  const boundsAtY = (y: number): [number, number] => {
    const t = Math.max(0, Math.min(1, (y - yRidge) / roofH));
    // Curvatura gótica muito sutil (leve "bell-cast" nos beirais inferiores)
    const curve = t * t * 0.25 + t * 0.75;
    const xl = Math.round(ridgeL + (eaveL - ridgeL) * curve);
    const xr = Math.round(ridgeR + (eaveR - ridgeR) * curve);
    return [xl, xr];
  };

  // 1. Preenchimento das telhas por fileiras escalonadas (de cima para baixo)
  for (let y = yRidge + 4; y <= yEave - 2; y++) {
    const [xl, xr] = boundsAtY(y);
    const relY = y - (yRidge + 4);
    const courseIdx = Math.floor(relY / courseH);
    const rowInCourse = relY % courseH;
    const slopeNorm = (y - yRidge) / roofH;

    // Deslocamento horizontal alternado por fileira (telhas intercaladas)
    const stagger = (courseIdx % 2) * Math.floor(tileW / 2);

    for (let x = xl + 3; x <= xr - 3; x++) {
      const horizNorm = (x - xl) / Math.max(1, xr - xl);
      const localX = x + stagger;
      const tileIdx = Math.floor(localX / tileW);
      const colInTile = ((localX % tileW) + tileW) % tileW;

      const tileRand = hash2D(tileIdx, courseIdx, seed + 17);
      const micro = hash2D(x, y, seed + 89);
      const isChipped =
        rowInCourse === courseH - 1 &&
        tileRand > 0.84 &&
        (colInTile === tileW - 2 || colInTile === tileW - 1);

      // Fenda vertical sutil entre telhas adjacentes + sombreamento de borda
      const isSeam = colInTile === 0;
      const isBottomEdge = rowInCourse === courseH - 1 && !isChipped;
      const isDropShadow = rowInCourse === 0 && courseIdx > 0;
      const isTopBevel = rowInCourse === 1 || (rowInCourse === 2 && tileRand > 0.65);

      let col: number;
      if (isBottomEdge) {
        // Borda inferior nítida da telha projetando contraste sobre a fileira abaixo
        col = tileRand > 0.72 ? pal.deepShadow : pal.outline;
      } else if (isDropShadow) {
        // Sombra lançada pela fileira de cima
        col = colInTile === 0 ? pal.outline : pal.deepShadow;
      } else if (isSeam) {
        col = rowInCourse < 2 ? pal.outline : pal.deepShadow;
      } else if (isTopBevel) {
        // Brilho frio da luz superior-esquerda pegando o degrau da telha
        const topLight = 1 - horizNorm * 0.45 - slopeNorm * 0.25 + (tileRand - 0.5) * 0.35;
        if (topLight > 0.78 && colInTile <= 3) col = pal.specular;
        else if (topLight > 0.50) col = pal.highlight;
        else col = pal.light;
      } else if (colInTile === 1 && rowInCourse < courseH - 2) {
        // Chanfro esquerdo de cada telha
        col = horizNorm < 0.55 ? pal.highlight : pal.light;
      } else if (colInTile === tileW - 1) {
        // Borda direita sombreada de cada telha
        col = pal.dark;
      } else {
        // Corpo da telha com variação individual de tom + leve gradiente de luz topo-esquerda
        const v =
          0.56 -
          horizNorm * 0.28 -
          slopeNorm * 0.16 +
          (tileRand - 0.5) * 0.34 +
          (micro - 0.5) * 0.14;
        if (v > 0.68) col = pal.light;
        else if (v > 0.44) col = pal.mid;
        else if (v > 0.24) col = pal.dark;
        else col = pal.deepShadow;
      }

      // Musgo orgânico espalhado em manchas nas telhas úmidas (principalmente metade inferior/esquerda)
      if (mossAmount > 0 && !isBottomEdge && !isSeam) {
        const mossCluster = hash2D(Math.floor(x / 7), Math.floor(y / 6), seed + 233);
        const mossDetail = hash2D(x, y, seed + 307);
        const mossBias = slopeNorm * 0.45 + (1 - horizNorm) * 0.25;
        if (mossCluster > 0.76 - mossAmount * 0.24 && mossDetail < mossAmount * (0.52 + mossBias)) {
          col =
            rowInCourse <= 2
              ? pal.mossLight
              : mossDetail < 0.24
                ? pal.mossDark
                : pal.mossMid;
        }
      }

      surf.setPixel(x, y, col);
    }
  }

  // 2. Tábuas esculpidas laterais do beiral (bargeboards) com contorno 1px e chanfro iluminado
  for (let y = yRidge + 1; y <= yEave; y++) {
    const [xl, xr] = boundsAtY(y);
    // Borda esquerda (iluminada)
    surf.setPixel(xl, y, TIMBER.outline);
    surf.setPixel(xl + 1, y, y < yRidge + 24 ? TIMBER.specular : TIMBER.highlight);
    surf.setPixel(xl + 2, y, TIMBER.midLight);
    surf.setPixel(xl + 3, y, TIMBER.outline);
    // Borda direita (sombreada)
    surf.setPixel(xr - 3, y, TIMBER.outline);
    surf.setPixel(xr - 2, y, TIMBER.midDark);
    surf.setPixel(xr - 1, y, TIMBER.shadow);
    surf.setPixel(xr, y, TIMBER.outline);
  }

  // 3. Cumeeira esculpida no topo do telhado (telhas de cumeeira arredondadas)
  for (let x = ridgeL; x <= ridgeR; x++) {
    const capIdx = Math.floor((x - ridgeL) / 7);
    const inCap = (x - ridgeL) % 7;
    const hNorm = (x - ridgeL) / Math.max(1, ridgeR - ridgeL);
    const rand = hash2D(capIdx, 0, seed + 401);
    const isJoint = inCap === 0;

    surf.setPixel(x, yRidge, pal.outline);
    surf.setPixel(
      x,
      yRidge + 1,
      isJoint
        ? pal.dark
        : hNorm < 0.55 || rand > 0.45
          ? pal.specular
          : pal.highlight
    );
    surf.setPixel(x, yRidge + 2, isJoint ? pal.deepShadow : pal.light);
    surf.setPixel(x, yRidge + 3, isJoint ? pal.outline : pal.mid);
    surf.setPixel(x, yRidge + 4, pal.outline);
  }

  // Remates de madeira nas pontas esquerda e direita da cumeeira
  surf.fillRect(ridgeL - 1, yRidge - 1, 3, 5, TIMBER.outline);
  surf.setPixel(ridgeL, yRidge, TIMBER.specular);
  surf.setPixel(ridgeL, yRidge + 1, TIMBER.highlight);
  surf.fillRect(ridgeR - 1, yRidge - 1, 3, 5, TIMBER.outline);
  surf.setPixel(ridgeR, yRidge, TIMBER.midLight);
  surf.setPixel(ridgeR, yRidge + 1, TIMBER.shadow);

  // 4. Borda inferior do beiral (eave fascia + goteira sombreada)
  for (let x = eaveL; x <= eaveR; x++) {
    const notch = (x - eaveL) % tileW === 0;
    surf.setPixel(x, yEave - 2, notch ? pal.outline : pal.highlight);
    surf.setPixel(x, yEave - 1, TIMBER.midDark);
    surf.setPixel(x, yEave, TIMBER.outline);
    // Dentículos sutis sob a calha para profundidade arquitetônica
    if ((x - eaveL) % 6 < 2 && x > eaveL + 3 && x < eaveR - 3) {
      surf.setPixel(x, yEave + 1, TIMBER.shadow);
      surf.setPixel(x, yEave + 2, TIMBER.outline);
    }
  }
}

/**
 * Chaminé de pedra cinzelada saindo do telhado com capitel escalonado, sombra lateral e fumaça sutil.
 */
function drawStoneChimney(
  surf: PixelSurface,
  x0: number,
  yTop: number,
  yBot: number,
  w: number,
  seed: number,
  withSmoke: boolean
): void {
  // Sombra projetada pela chaminé sobre as telhas à direita/abaixo
  const h = yBot - yTop;
  for (let dy = 6; dy < h + 5; dy++) {
    const shW = Math.min(9, Math.floor(dy * 0.28) + 2);
    for (let dx = 0; dx < shW; dx++) {
      const alpha = Math.round((1 - dx / (shW + 1)) * 125);
      surf.setPixel(x0 + w + dx, yTop + dy, 0x0a0b12, alpha);
    }
  }

  // Corpo de alvenaria de pedra em fiadas
  const courseH = 5;
  for (let y = yTop + 5; y < yBot; y += courseH) {
    const row = Math.floor((y - yTop) / courseH);
    const ch = Math.min(courseH, yBot - y);
    if (ch < 4) break;
    const split = Math.floor(w * (row % 2 === 0 ? 0.56 : 0.42));
    drawBeveledStone(surf, x0, y, split + 1, ch + 1, WHISPER_STONE_PALETTE, {
      rounded: false,
      moss: y > yBot - 12 ? 0.45 : 0.12,
      toneShift: row % 2 === 0 ? 0.1 : -0.1,
      seed: seed + row * 31,
    });
    drawBeveledStone(surf, x0 + split, y, w - split, ch + 1, WHISPER_STONE_PALETTE, {
      rounded: false,
      moss: y > yBot - 12 ? 0.45 : 0.12,
      toneShift: -0.2,
      seed: seed + row * 31 + 11,
    });
  }

  // Base metálica (rufo de chumbo) assentando a chaminé nas telhas do telhado
  for (let x = x0 - 1; x <= x0 + w; x++) {
    surf.setPixel(x, yBot - 1, TIMBER.ironDark);
    surf.setPixel(x, yBot, TIMBER.ironOutline);
    surf.setPixel(x, yBot + 1, 0x090b12, 130);
  }

  // Capitel largo de pedra no topo da chaminé
  drawBeveledStone(surf, x0 - 2, yTop + 1, w + 4, 6, WHISPER_STONE_PALETTE, {
    rounded: true,
    toneShift: 0.25,
    seed: seed + 199,
  });

  // Boca escura da chaminé (fuligem)
  surf.fillRect(x0 + 2, yTop, w - 4, 2, 0x0e0f15);
  surf.fillRect(x0 + 3, yTop + 1, w - 6, 1, 0x1c1e29);

  // Sutil fio de fumaça pálida subindo (se ativado)
  if (withSmoke) {
    const cx = x0 + Math.floor(w / 2);
    const puffs = [
      { dx: 0, dy: -2, r: 2.4, a: 72 },
      { dx: 2, dy: -5, r: 3.1, a: 55 },
      { dx: 4, dy: -9, r: 3.6, a: 36 },
    ];
    for (const p of puffs) {
      for (let sy = -4; sy <= 4; sy++) {
        for (let sx = -4; sx <= 4; sx++) {
          const d = Math.hypot(sx, sy) / p.r;
          if (d >= 1) continue;
          const a = Math.round((1 - d) * p.a);
          surf.setPixel(cx + p.dx + sx, yTop + p.dy + sy, 0xb8c3d4, a);
        }
      }
    }
  }
}

/**
 * Janela gótica com moldura de madeira, peitoril de pedra chanfrado, caixilhos em cruz/losango,
 * vidro escuro reflexivo ou brilho âmbar de vela + venezianas opcionais.
 */
function drawGothicWindow(
  surf: PixelSurface,
  x: number,
  y: number,
  w: number,
  h: number,
  lit: boolean,
  opts: {
    readonly arched?: boolean;
    readonly shutters?: boolean;
    readonly flowerBox?: boolean;
    readonly seed?: number;
  } = {}
): void {
  const arched = opts.arched ?? false;
  const shutters = opts.shutters ?? false;
  const seed = opts.seed ?? (x * 19 + y * 37);

  // Brilho suave ao redor da janela acesa sobre o reboco
  if (lit) {
    const cx = x + w / 2;
    const cy = y + h / 2;
    const rx = w * 0.85;
    const ry = h * 0.85;
    for (let py = Math.floor(y - 5); py <= Math.ceil(y + h + 6); py++) {
      for (let px = Math.floor(x - 5); px <= Math.ceil(x + w + 5); px++) {
        const d = Math.hypot((px - cx) / rx, (py - cy) / ry);
        if (d >= 1) continue;
        const a = Math.round((1 - d) * (1 - d) * 46);
        if (a > 3) surf.setPixel(px, py, GLASS_LIT.glowRgb, a);
      }
    }
  }

  // Venezianas laterais abertas (opcionais)
  if (shutters) {
    const shW = 5;
    for (const sx of [x - shW, x + w]) {
      for (let dy = 1; dy < h - 1; dy++) {
        for (let dx = 0; dx < shW; dx++) {
          const isB = dx === 0 || dx === shW - 1 || dy === 1 || dy === h - 2;
          const louver = dy % 3 === 0;
          const col = isB
            ? TIMBER.outline
            : louver
              ? TIMBER.shadow
              : sx < x
                ? dx === 1
                  ? TIMBER.highlight
                  : TIMBER.mid
                : dx === shW - 2
                  ? TIMBER.midDark
                  : TIMBER.mid;
          surf.setPixel(sx + dx, y + dy, col);
        }
      }
    }
  }

  // Corpo e arco da moldura + vidraça
  const archR = Math.floor(w / 2);
  const insideShape = (dx: number, dy: number): boolean => {
    if (dx < 0 || dx >= w || dy < 0 || dy >= h) return false;
    if (arched && dy < archR) {
      const nx = (dx - (w - 1) / 2) / Math.max(1, archR);
      const ny = (archR - dy) / Math.max(1, archR);
      return nx * nx + ny * ny <= 1.04;
    }
    return true;
  };

  for (let dy = 0; dy < h; dy++) {
    for (let dx = 0; dx < w; dx++) {
      if (!insideShape(dx, dy)) continue;

      const isOuter =
        !insideShape(dx - 1, dy) ||
        !insideShape(dx + 1, dy) ||
        !insideShape(dx, dy - 1) ||
        !insideShape(dx, dy + 1);
      const isFrame =
        !insideShape(dx - 2, dy) ||
        !insideShape(dx + 2, dy) ||
        !insideShape(dx, dy - 2) ||
        !insideShape(dx, dy + 2);

      if (isOuter) {
        surf.setPixel(x + dx, y + dy, TIMBER.outline);
        continue;
      }
      if (isFrame) {
        const lightSide = dx < w / 2 && dy < h - 3;
        surf.setPixel(x + dx, y + dy, lightSide ? TIMBER.midLight : TIMBER.shadow);
        continue;
      }

      // Vidro interior
      const midX = Math.floor(w / 2);
      const midY = Math.floor(h * 0.52);
      const isMullion =
        dx === midX ||
        (w >= 18 && (dx === Math.floor(w / 3) || dx === Math.floor((w * 2) / 3))) ||
        dy === midY ||
        (h >= 22 && dy === Math.floor(h * 0.28));

      if (isMullion) {
        surf.setPixel(x + dx, y + dy, lit ? GLASS_LIT.frame : GLASS_DARK.frame);
      } else if (lit) {
        // Gradiente quente de chama de vela no interior da casa
        const nx = (dx - w / 2) / Math.max(1, w / 2);
        const ny = (dy - h * 0.64) / Math.max(1, h * 0.55);
        const dist = Math.hypot(nx * 0.9, ny);
        const flicker = hash2D(dx, dy, seed + 47) * 0.14;
        const val = dist - flicker;
        let col: number;
        if (val < 0.28) col = GLASS_LIT.core;
        else if (val < 0.52) col = GLASS_LIT.bright;
        else if (val < 0.78) col = GLASS_LIT.warm;
        else if (val < 1.02) col = GLASS_LIT.mid;
        else col = GLASS_LIT.deep;
        surf.setPixel(x + dx, y + dy, col);
      } else {
        // Vidro escuro gótico com reflexo diagonal sutil de céu nublado
        const diag = dx + dy;
        const isGlint = diag === Math.floor((w + h) * 0.36) || diag === Math.floor((w + h) * 0.36) + 1;
        const isSoftRefl = dy < h * 0.45 && dx < w * 0.65;
        let col: number;
        if (isGlint && dy < h * 0.65) col = GLASS_DARK.glint;
        else if (isSoftRefl) col = GLASS_DARK.light;
        else if (dy < h * 0.72) col = GLASS_DARK.mid;
        else col = GLASS_DARK.deep;
        surf.setPixel(x + dx, y + dy, col);
      }
    }
  }

  // Peitoril de pedra chanfrado sob a janela + sombra de projeção
  const sillW = w + 4;
  const sillX = x - 2;
  const sillY = y + h - 1;
  blendShadowRect(surf, sillX + 1, sillY + 3, sillW - 1, 3, 95, true);
  drawBeveledStone(surf, sillX, sillY, sillW, 4, WHISPER_STONE_PALETTE, {
    rounded: false,
    toneShift: 0.15,
    seed: seed + 91,
  });

  // Floreira rústica de ervas/musgo opcional sob o peitoril
  if (opts.flowerBox) {
    for (let dx = 1; dx < sillW - 1; dx++) {
      const hLeaf = 2 + Math.floor(hash2D(dx, sillY, seed + 141) * 3);
      for (let ly = 0; ly < hLeaf; ly++) {
        const col = ly === 0 ? IVY.light : ly === 1 ? IVY.mid : IVY.dark;
        surf.setPixel(sillX + dx, sillY - ly, col);
      }
    }
  }
}

/**
 * Porta gótica de carvalho (simples ou dupla para a Pousada) com tábuas verticais,
 * arco ou verga de madeira, dobradiças de ferro forjado, argola e degrau de pedra.
 */
function drawGothicDoor(
  surf: PixelSurface,
  x: number,
  y: number,
  w: number,
  h: number,
  opts: {
    readonly doubleDoor?: boolean;
    readonly arched?: boolean;
    readonly warmThreshold?: boolean;
    readonly seed?: number;
  } = {}
): void {
  const doubleDoor = opts.doubleDoor ?? false;
  const arched = opts.arched ?? true;
  const seed = opts.seed ?? (x * 23 + y * 53);

  // Moldura externa espessa (3px) em pedra ou madeira escura
  const framePad = 3;
  const fx = x - framePad;
  const fy = y - framePad;
  const fw = w + framePad * 2;
  const fh = h + framePad;
  const archR = Math.floor(fw / 2);

  const inOuter = (dx: number, dy: number): boolean => {
    if (dx < 0 || dx >= fw || dy < 0 || dy >= fh) return false;
    if (arched && dy < Math.floor(archR * 0.65)) {
      const nx = (dx - (fw - 1) / 2) / Math.max(1, archR);
      const ny = (archR * 0.65 - dy) / Math.max(1, archR * 0.65);
      return nx * nx + ny * ny <= 1.05;
    }
    return true;
  };

  for (let dy = 0; dy < fh; dy++) {
    for (let dx = 0; dx < fw; dx++) {
      if (!inOuter(dx, dy)) continue;
      const isB =
        !inOuter(dx - 1, dy) ||
        !inOuter(dx + 1, dy) ||
        !inOuter(dx, dy - 1) ||
        dy === fh - 1;
      if (isB) {
        surf.setPixel(fx + dx, fy + dy, TIMBER.outline);
      } else {
        // Aduelas de pedra na moldura da porta da Pousada ou madeira robusta nas casas
        const block = Math.floor((dx + dy) / 5);
        const shade = dx < fw / 2 ? WHISPER_STONE_PALETTE.midLight : WHISPER_STONE_PALETTE.midDark;
        const seam = (dy % 6 === 0 && (dx < framePad || dx >= fw - framePad));
        surf.setPixel(
          fx + dx,
          fy + dy,
          doubleDoor
            ? seam
              ? WHISPER_STONE_PALETTE.outline
              : block % 2 === 0
                ? shade
                : WHISPER_STONE_PALETTE.mid
            : dx < framePad
              ? TIMBER.highlight
              : TIMBER.shadow
        );
      }
    }
  }

  // Folha(s) da porta em tábuas verticais de carvalho
  const inDoor = (dx: number, dy: number): boolean => {
    if (dx < 0 || dx >= w || dy < 0 || dy >= h) return false;
    if (arched && dy < Math.floor((w / 2) * 0.62)) {
      const r = w / 2;
      const nx = (dx - (w - 1) / 2) / Math.max(1, r);
      const ny = (r * 0.62 - dy) / Math.max(1, r * 0.62);
      return nx * nx + ny * ny <= 1.02;
    }
    return true;
  };

  const plankW = doubleDoor ? 5 : 4;
  const centerSplit = Math.floor(w / 2);

  for (let dy = 0; dy < h; dy++) {
    for (let dx = 0; dx < w; dx++) {
      if (!inDoor(dx, dy)) continue;
      const isEdge =
        !inDoor(dx - 1, dy) ||
        !inDoor(dx + 1, dy) ||
        !inDoor(dx, dy - 1) ||
        dy === h - 1;
      const isCenterSeam = doubleDoor && (dx === centerSplit || dx === centerSplit - 1);
      const isPlankSeam = dx % plankW === 0;
      const grain = hash2D(dx, Math.floor(dy / 4), seed + 61);

      let col: number;
      if (isEdge || isCenterSeam) {
        col = OAK.outline;
      } else if (dy < 3 || !inDoor(dx, dy - 2)) {
        // Sombra do batente superior
        col = OAK.deepShadow;
      } else if (isPlankSeam) {
        col = OAK.shadow;
      } else if (dx % plankW === 1) {
        col = grain > 0.55 ? OAK.highlight : OAK.midLight;
      } else {
        const v = grain - (dy / h) * 0.18;
        col = v > 0.65 ? OAK.midLight : v > 0.32 ? OAK.mid : OAK.midDark;
      }

      surf.setPixel(x + dx, y + dy, col);
    }
  }

  // Travessas e dobradiças de ferro forjado + maçaneta/argola
  const strapYs = [Math.floor(h * 0.34), Math.floor(h * 0.72)];
  for (const sy of strapYs) {
    const strapLen = doubleDoor ? Math.floor(w * 0.28) : Math.floor(w * 0.45);
    // Dobradiça esquerda
    for (let dx = 1; dx < strapLen; dx++) {
      surf.setPixel(x + dx, y + sy - 1, TIMBER.ironOutline);
      surf.setPixel(x + dx, y + sy, dx % 3 === 1 ? TIMBER.ironSpec : TIMBER.ironMid);
      surf.setPixel(x + dx, y + sy + 1, TIMBER.ironDark);
    }
    // Dobradiça direita (para porta dupla)
    if (doubleDoor) {
      for (let dx = w - strapLen; dx < w - 1; dx++) {
        surf.setPixel(x + dx, y + sy - 1, TIMBER.ironOutline);
        surf.setPixel(x + dx, y + sy, dx % 3 === 1 ? TIMBER.ironSpec : TIMBER.ironMid);
        surf.setPixel(x + dx, y + sy + 1, TIMBER.ironDark);
      }
    }
  }

  // Argola(s) de ferro forjado
  const handleY = y + Math.floor(h * 0.56);
  if (doubleDoor) {
    for (const hx of [x + centerSplit - 4, x + centerSplit + 3]) {
      surf.fillRect(hx - 1, handleY - 1, 3, 3, TIMBER.ironOutline);
      surf.setPixel(hx, handleY - 1, TIMBER.ironSpec);
      surf.setPixel(hx, handleY, OAK.midDark);
      surf.setPixel(hx, handleY + 1, TIMBER.ironMid);
    }
  } else {
    const hx = x + w - 5;
    surf.fillRect(hx - 1, handleY - 1, 3, 3, TIMBER.ironOutline);
    surf.setPixel(hx, handleY - 1, TIMBER.ironSpec);
    surf.setPixel(hx, handleY + 1, TIMBER.ironMid);
  }

  // Pequena fresta de luz quente na soleira (opcional, muito sutil)
  if (opts.warmThreshold) {
    for (let dx = 2; dx < w - 2; dx++) {
      surf.setPixel(x + dx, y + h - 1, GLASS_LIT.warm, 140);
    }
  }
}

/**
 * Empena / trapeira frontal triangular projetada sobre o telhado (cross-gable dormer).
 */
function drawGableDormer(
  surf: PixelSurface,
  opts: {
    readonly cx: number;
    readonly yApex: number;
    readonly yBase: number;
    readonly halfW: number;
    readonly roofPal: RoofPalette;
    readonly plasterPal: PlasterPalette;
    readonly litWindow: boolean;
    readonly withFinial?: boolean;
    readonly withCrossBrace?: boolean;
    readonly seed: number;
  }
): void {
  const {
    cx,
    yApex,
    yBase,
    halfW,
    roofPal,
    plasterPal,
    litWindow,
    withFinial = true,
    withCrossBrace = true,
    seed,
  } = opts;
  const h = Math.max(1, yBase - yApex);

  // 1. Sombra projetada pela trapeira para a direita e abaixo sobre o telhado principal
  for (let y = yApex + 4; y <= yBase + 3; y++) {
    const t = Math.min(1, (y - yApex) / h);
    const rx = Math.round(cx + halfW * t);
    const shW = Math.round(4 + t * 8);
    for (let dx = 1; dx <= shW; dx++) {
      const a = Math.round((1 - dx / (shW + 1)) * 130);
      surf.setPixel(rx + dx, y, 0x090b12, a);
    }
  }
  blendShadowRect(surf, cx - halfW + 1, yBase + 1, halfW * 2 - 1, 4, 135, true);

  // 2. Triângulo de reboco interno da empena
  for (let y = yApex + 5; y <= yBase; y++) {
    const t = (y - (yApex + 4)) / Math.max(1, h - 4);
    const span = Math.max(0, Math.floor((halfW - 4) * t));
    for (let x = cx - span; x <= cx + span; x++) {
      const patch = hash2D(Math.floor(x / 4), Math.floor(y / 4), seed + 19);
      const u = (x - (cx - span)) / Math.max(1, span * 2);
      const v = 0.62 - u * 0.24 + (patch - 0.5) * 0.18;
      const col =
        v > 0.62
          ? plasterPal.highlight
          : v > 0.46
            ? plasterPal.light
            : v > 0.30
              ? plasterPal.mid
              : plasterPal.midDark;
      surf.setPixel(x, y, col);
    }
  }

  // 3. Estrutura enxaimel dentro do triângulo (viga base + pendural central + diagonais)
  drawTimberH(surf, cx - halfW + 2, yBase - 3, (halfW - 2) * 2 + 1, 4, seed + 37);
  drawTimberV(surf, cx - 2, yApex + 7, 4, h - 9, seed + 53);
  if (withCrossBrace && halfW >= 24) {
    const midY = yApex + Math.floor(h * 0.52);
    const midSpan = Math.floor((halfW - 5) * 0.52);
    drawTimberH(surf, cx - midSpan, midY, midSpan * 2 + 1, 3, seed + 71);
    drawTimberDiag(surf, cx - Math.floor(halfW * 0.72), yBase - 3, cx - 3, midY + 2);
    drawTimberDiag(surf, cx + Math.floor(halfW * 0.72), yBase - 3, cx + 3, midY + 2);
  }

  // 4. Janela gótica do sótão no centro da empena
  const winW = halfW >= 34 ? 18 : 11;
  const winH = halfW >= 34 ? 22 : 14;
  const winY = yBase - winH - 5;
  if (winY > yApex + 9) {
    drawGothicWindow(surf, cx - Math.floor(winW / 2), winY, winW, winH, litWindow, {
      arched: true,
      shutters: false,
      seed: seed + 127,
    });
  }

  // 5. Abas de beiral inclinadas da empena (com telhas na borda superior + madeira esculpida)
  for (let y = yApex; y <= yBase + 2; y++) {
    const t = Math.min(1.06, (y - yApex) / h);
    const xl = Math.round(cx - halfW * t);
    const xr = Math.round(cx + halfW * t);

    // Asa esquerda (luz)
    surf.setPixel(xl - 2, y, TIMBER.outline);
    surf.setPixel(xl - 1, y, roofPal.specular);
    surf.setPixel(xl, y, roofPal.highlight);
    surf.setPixel(xl + 1, y, TIMBER.highlight);
    surf.setPixel(xl + 2, y, TIMBER.mid);
    surf.setPixel(xl + 3, y, TIMBER.outline);
    // Sombra interna projetada pelo beiral esquerdo sobre o reboco
    if (y > yApex + 4 && y <= yBase) {
      surf.setPixel(xl + 4, y, 0x0b0c14, 105);
      surf.setPixel(xl + 5, y, 0x0b0c14, 60);
    }

    // Asa direita (sombra)
    surf.setPixel(xr - 3, y, TIMBER.outline);
    surf.setPixel(xr - 2, y, TIMBER.midDark);
    surf.setPixel(xr - 1, y, TIMBER.shadow);
    surf.setPixel(xr, y, roofPal.mid);
    surf.setPixel(xr + 1, y, roofPal.dark);
    surf.setPixel(xr + 2, y, TIMBER.outline);
  }

  // Ápice e pináculo gótico de ferro forjado opcional
  surf.fillRect(cx - 2, yApex - 1, 5, 4, TIMBER.outline);
  surf.setPixel(cx - 1, yApex, TIMBER.specular);
  surf.setPixel(cx, yApex, TIMBER.highlight);
  surf.setPixel(cx + 1, yApex, TIMBER.mid);
  if (withFinial) {
    for (let fy = yApex - 8; fy < yApex; fy++) {
      surf.setPixel(cx, fy, fy < yApex - 5 ? TIMBER.ironSpec : TIMBER.ironMid);
      surf.setPixel(cx - 1, fy, TIMBER.ironOutline);
      surf.setPixel(cx + 1, fy, TIMBER.ironOutline);
    }
    surf.fillRect(cx - 2, yApex - 5, 5, 2, TIMBER.ironOutline);
    surf.setPixel(cx - 1, yApex - 5, TIMBER.ironSpec);
    surf.setPixel(cx, yApex - 5, TIMBER.ironSpec);
    surf.setPixel(cx, yApex - 9, TIMBER.ironOutline);
  }
}

/**
 * Alicerce / embasamento de pedras cinzeladas com musgo úmido, opcionalmente aberto para o degrau da porta.
 */
function drawStonePlinth(
  surf: PixelSurface,
  x0: number,
  x1: number,
  yTop: number,
  yBot: number,
  seed: number,
  gapX0?: number,
  gapX1?: number
): void {
  const h = yBot - yTop;
  const row1H = Math.ceil(h * 0.52);
  const row2H = h - row1H + 1;

  // Divide em 1 ou 2 segmentos exatos para que as pedras encostem perfeitamente na porta/escada sem frestas
  const segments: readonly (readonly [number, number])[] =
    gapX0 !== undefined && gapX1 !== undefined
      ? [
          [x0, Math.max(x0, gapX0)],
          [Math.min(x1, gapX1), x1],
        ]
      : [[x0, x1]];

  const drawSegmentRow = (segL: number, segR: number, ry: number, rh: number, rowIdx: number, segIdx: number) => {
    const span = segR - segL;
    if (span < 4) return;
    let cx = segL;
    let idx = 0;
    while (cx < segR) {
      const rem = segR - cx;
      let bw = 10 + Math.floor(hash2D(idx + segIdx * 17, rowIdx, seed + 17) * 7);
      if (rem <= 15) bw = rem;
      else if (rem - bw < 6) bw = Math.floor(rem / 2);
      if (bw < 4) break;
      drawBeveledStone(surf, cx, ry, bw + 1, rh, WHISPER_STONE_PALETTE, {
        rounded: rowIdx === 1,
        moss: rowIdx === 1 ? 0.62 : 0.24,
        crack: hash2D(idx + segIdx * 13, rowIdx, seed + 73) > 0.72,
        toneShift: (hash2D(idx + segIdx * 11, rowIdx, seed + 41) - 0.5) * 0.5,
        seed: seed + segIdx * 193 + rowIdx * 97 + idx * 19,
      });
      cx += bw;
      idx++;
    }
  };

  for (let si = 0; si < segments.length; si++) {
    const [segL, segR] = segments[si];
    drawSegmentRow(segL, segR, yTop, row1H + 1, 0, si);
    drawSegmentRow(segL, segR, yTop + row1H - 1, row2H, 1, si);
    for (let x = segL; x <= segR; x++) {
      surf.setPixel(x, yTop - 1, TIMBER.outline);
      surf.setPixel(x, yTop, WHISPER_STONE_PALETTE.highlight);
    }
  }
}

/**
 * Lanterna de parede de ferro forjado com halo âmbar quente.
 */
function drawWallLantern(surf: PixelSurface, cx: number, cy: number): void {
  // Halo de luz âmbar quente sobre a parede
  for (let dy = -9; dy <= 10; dy++) {
    for (let dx = -9; dx <= 9; dx++) {
      const d = Math.hypot(dx, dy) / 9.5;
      if (d >= 1) continue;
      const a = Math.round((1 - d) * (1 - d) * 82);
      if (a > 3) surf.setPixel(cx + dx, cy + dy, GLASS_LIT.glowRgb, a);
    }
  }
  // Suporte e lanterna
  surf.fillRect(cx - 2, cy - 4, 5, 2, TIMBER.ironOutline);
  surf.setPixel(cx - 1, cy - 4, TIMBER.ironSpec);
  surf.fillRect(cx - 2, cy - 2, 5, 5, TIMBER.ironOutline);
  surf.fillRect(cx - 1, cy - 1, 3, 3, GLASS_LIT.bright);
  surf.setPixel(cx, cy, GLASS_LIT.core);
  surf.setPixel(cx, cy + 3, TIMBER.ironOutline);
}

/**
 * Hera escura escalando o canto da parede enxaimel.
 */
function drawClimbingIvy(
  surf: PixelSurface,
  xAnchor: number,
  yTop: number,
  yBot: number,
  dir: 1 | -1,
  seed: number
): void {
  for (let y = yTop; y <= yBot; y++) {
    const t = (y - yTop) / Math.max(1, yBot - yTop);
    const maxSpread = Math.round(3 + (1 - Math.abs(t - 0.55)) * 9);
    for (let s = 0; s < maxSpread; s++) {
      const x = xAnchor + s * dir;
      const n = hash2D(x, y, seed + 13);
      const cluster = hash2D(Math.floor(x / 3), Math.floor(y / 3), seed + 53);
      if (cluster < 0.35 + (s / maxSpread) * 0.42) continue;
      const col =
        n > 0.78
          ? IVY.tip
          : n > 0.52
            ? IVY.light
            : n > 0.25
              ? IVY.mid
              : IVY.dark;
      surf.setPixel(x, y, col);
      if (n < 0.2) surf.setPixel(x, y + 1, IVY.outline);
    }
  }
}

/**
 * Barril de carvalho com aros de ferro apoiado na parede da casa/pousada.
 */
function drawWoodBarrel(surf: PixelSurface, x: number, y: number): void {
  const w = 12;
  const h = 15;
  for (let dy = 0; dy < h; dy++) {
    const bulge = dy < 2 || dy > h - 3 ? 1 : 0;
    for (let dx = bulge; dx < w - bulge; dx++) {
      const isB =
        dx === bulge || dx === w - 1 - bulge || dy === 0 || dy === h - 1;
      const isHoop = dy === 3 || dy === 4 || dy === h - 4 || dy === h - 5;
      const isTop = dy === 1 || dy === 2;
      let col: number;
      if (isB) {
        col = OAK.outline;
      } else if (isTop) {
        col = dx < w / 2 ? OAK.highlight : OAK.mid;
      } else if (isHoop) {
        col = dx < 4 ? TIMBER.ironSpec : dx < 8 ? TIMBER.ironMid : TIMBER.ironDark;
      } else if (dx % 3 === 0) {
        col = OAK.shadow;
      } else {
        col = dx < 4 ? OAK.midLight : dx < 8 ? OAK.mid : OAK.midDark;
      }
      surf.setPixel(x + dx, y + dy, col);
    }
  }
}

/**
 * Pilha compacta de lenha cortada sob uma janela.
 */
function drawFirewoodStack(surf: PixelSurface, x: number, y: number, cols: number, rows: number): void {
  for (let r = 0; r < rows; r++) {
    const count = cols - (r % 2);
    const offsetX = (r % 2) * 2;
    const ly = y - r * 3;
    for (let c = 0; c < count; c++) {
      const lx = x + offsetX + c * 4;
      surf.fillRect(lx, ly, 4, 4, OAK.outline);
      surf.setPixel(lx + 1, ly + 1, OAK.highlight);
      surf.setPixel(lx + 2, ly + 1, OAK.midLight);
      surf.setPixel(lx + 1, ly + 2, OAK.mid);
      surf.setPixel(lx + 2, ly + 2, OAK.shadow);
    }
  }
}

/**
 * Placa suspensa de ferro forjado da Pousada (com suporte ornamental e emblema dourado).
 */
function drawHangingInnSign(surf: PixelSurface, x: number, y: number): void {
  // Braço horizontal de ferro forjado com voluta ornamental
  for (let dx = 0; dx < 30; dx++) {
    surf.setPixel(x + dx, y, TIMBER.ironOutline);
    surf.setPixel(x + dx, y + 1, dx % 4 === 0 ? TIMBER.ironSpec : TIMBER.ironMid);
    surf.setPixel(x + dx, y + 2, TIMBER.ironOutline);
  }
  // Voluta na ponta direita do braço de ferro
  surf.setPixel(x + 29, y - 1, TIMBER.ironSpec);
  surf.setPixel(x + 30, y, TIMBER.ironOutline);
  surf.setPixel(x + 29, y + 3, TIMBER.ironMid);
  // Correntes de suspensão
  for (const cx of [x + 6, x + 23]) {
    surf.setPixel(cx, y + 3, TIMBER.ironSpec);
    surf.setPixel(cx, y + 4, TIMBER.ironOutline);
  }
  // Sombra da placa na parede
  blendShadowRect(surf, x + 4, y + 7, 24, 15, 120, false);

  // Tabuleta de carvalho escuro com moldura de ferro e tachas douradas nos cantos
  const sx = x + 3;
  const sy = y + 5;
  const sw = 24;
  const sh = 15;
  for (let dy = 0; dy < sh; dy++) {
    for (let dx = 0; dx < sw; dx++) {
      const isB = dx === 0 || dx === sw - 1 || dy === 0 || dy === sh - 1;
      const isTrim = dx === 1 || dx === sw - 2 || dy === 1 || dy === sh - 2;
      let col: number;
      if (isB) col = TIMBER.ironOutline;
      else if (isTrim) col = dy === 1 || dx === 1 ? TIMBER.ironSpec : TIMBER.ironMid;
      else col = dy < 4 ? OAK.midDark : OAK.deepShadow;
      surf.setPixel(sx + dx, sy + dy, col);
    }
  }
  // Tachas douradas nos 4 cantos internos
  surf.setPixel(sx + 2, sy + 2, GLASS_LIT.bright);
  surf.setPixel(sx + sw - 3, sy + 2, GLASS_LIT.warm);
  surf.setPixel(sx + 2, sy + sh - 3, GLASS_LIT.warm);
  surf.setPixel(sx + sw - 3, sy + sh - 3, GLASS_LIT.mid);

  // Emblema nítido de lanterna acesa de pousada no centro da placa
  const ecx = sx + 12;
  const ecy = sy + 7;
  // Halo sutil no fundo escuro da placa
  for (let dy = -4; dy <= 4; dy++) {
    for (let dx = -5; dx <= 5; dx++) {
      const d = Math.hypot(dx / 5, dy / 4.5);
      if (d < 1) surf.setPixel(ecx + dx, ecy + dy, GLASS_LIT.glowRgb, Math.round((1 - d) * 75));
    }
  }
  // Argola superior + teto pontudo da lanterna
  surf.setPixel(ecx, ecy - 4, TIMBER.ironSpec);
  surf.fillRect(ecx - 2, ecy - 3, 5, 1, GLASS_LIT.warm);
  surf.fillRect(ecx - 3, ecy - 2, 7, 1, GLASS_LIT.bright);
  // Vidro aceso central
  surf.fillRect(ecx - 2, ecy - 1, 5, 4, GLASS_LIT.warm);
  surf.fillRect(ecx - 1, ecy - 1, 3, 3, GLASS_LIT.bright);
  surf.setPixel(ecx, ecy, GLASS_LIT.core);
  // Hastes laterais e base da lanterna
  surf.setPixel(ecx - 2, ecy, TIMBER.ironOutline);
  surf.setPixel(ecx + 2, ecy, TIMBER.ironOutline);
  surf.fillRect(ecx - 3, ecy + 3, 7, 1, GLASS_LIT.warm);
  surf.fillRect(ecx - 2, ecy + 4, 5, 1, GLASS_LIT.mid);
}

/**
 * Pequeno alpendre / cobertura de chuva acima da porta principal (para casas sem trapeira central).
 */
function drawDoorCanopy(surf: PixelSurface, doorX: number, doorY: number, doorW: number, roofPal: RoofPalette): void {
  const cx = doorX + Math.floor(doorW / 2);
  const halfW = Math.floor(doorW / 2) + 6;
  const yApex = doorY - 12;
  const yEave = doorY - 3;

  // Sombra projetada sobre o topo da porta
  blendShadowRect(surf, cx - halfW + 1, yEave + 1, halfW * 2 - 1, 5, 145, true);

  // Pequeno telhado em duas águas
  for (let y = yApex; y <= yEave; y++) {
    const t = (y - yApex) / Math.max(1, yEave - yApex);
    const span = Math.max(1, Math.round(halfW * t));
    for (let x = cx - span; x <= cx + span; x++) {
      const isEdge = x === cx - span || x === cx + span || y === yApex || y === yEave;
      const isLeft = x < cx;
      const col = isEdge
        ? TIMBER.outline
        : y === yEave - 1
          ? TIMBER.midDark
          : isLeft
            ? roofPal.highlight
            : roofPal.mid;
      surf.setPixel(x, y, col);
    }
  }
  // Mãos-francesas de madeira sustentando o alpendre
  surf.fillRect(doorX - 4, yEave + 1, 3, 5, TIMBER.outline);
  surf.setPixel(doorX - 3, yEave + 2, TIMBER.highlight);
  surf.fillRect(doorX + doorW + 1, yEave + 1, 3, 5, TIMBER.outline);
  surf.setPixel(doorX + doorW + 2, yEave + 2, TIMBER.midDark);
}

interface CottageConfig {
  readonly key: string;
  readonly roofPal: RoofPalette;
  readonly plasterPal: PlasterPalette;
  readonly seed: number;
  readonly chimneySide: 'left' | 'right';
  readonly chimneySmoke: boolean;
  readonly dormerStyle: 'none' | 'center' | 'offset_left' | 'twin_small';
  readonly doorPos: 'center' | 'right' | 'left';
  readonly litLeftWin: boolean;
  readonly litRightWin: boolean;
  readonly shutters: boolean;
  readonly prop: 'barrel_left' | 'firewood_left' | 'barrel_right' | 'firewood_right';
  readonly ivySide: 'left' | 'right';
  readonly lanternByDoor: boolean;
  readonly mossAmount: number;
}

/**
 * Gera uma casa enxaimel gótica artesanal (200x163 art px @ 3x = 600x490 world px).
 * Alinhamento garantido com a colisão frontal em y+278..y+472 (y=93..157 art px):
 * - Telhado caminhável por trás: y = 6..96 art px
 * - Parede frontal enxaimel + porta + janelas + alicerce de pedra: y = 94..157 art px
 */
function registerCottageTexture(scene: Phaser.Scene, cfg: CottageConfig): void {
  createProceduralTexture(scene, cfg.key, 200, 163, (ctx, w, h) => {
    const surf = new PixelSurface(ctx, w, h);

    const wallL = 22;
    const wallR = 177;
    const wallW = wallR - wallL + 1; // 156 art px
    const yWallTop = 94;
    const yPlinthTop = 144;
    const yBase = 157;

    // 1. Sombra rasa de contato colada diretamente na base das pedras (complementa AO do terreno)
    for (let sy = yBase - 1; sy <= yBase + 3; sy++) {
      const a = sy <= yBase ? 115 : Math.max(0, 105 - (sy - yBase) * 32);
      for (let sx = wallL - 3; sx <= wallR + 3; sx++) {
        surf.setPixel(sx, sy, 0x0a0d12, a);
      }
    }

    // 2. Parede frontal de reboco envelhecido
    drawPlasterWall(surf, wallL + 1, yWallTop, wallW - 2, yPlinthTop - yWallTop + 2, cfg.plasterPal, cfg.seed);

    // 3. Estrutura enxaimel (pilares nos cantos, divisórias e vigas horizontais + mãos-francesas)
    drawTimberH(surf, wallL, yWallTop, wallW, 5, cfg.seed + 11);
    drawTimberH(surf, wallL, yWallTop + 23, wallW, 4, cfg.seed + 19);
    drawTimberH(surf, wallL, yPlinthTop - 3, wallW, 4, cfg.seed + 29);

    // Pilares principais e intermediários
    const doorW = 24;
    const doorH = 34;
    const doorX =
      cfg.doorPos === 'center'
        ? Math.floor((wallL + wallR - doorW) / 2)
        : cfg.doorPos === 'right'
          ? wallR - 46
          : wallL + 22;
    const doorY = yBase - doorH - 4;

    const posts = [wallL, wallR - 4, doorX - 5, doorX + doorW + 1];
    // Mãos-francesas nos cantos superiores
    drawTimberDiag(surf, wallL + 4, yWallTop + 22, wallL + 16, yWallTop + 5);
    drawTimberDiag(surf, wallR - 4, yWallTop + 22, wallR - 16, yWallTop + 5);

    for (let i = 0; i < posts.length; i++) {
      const px = posts[i];
      if (px < wallL || px > wallR - 4) continue;
      drawTimberV(surf, px, yWallTop, 5, yPlinthTop - yWallTop + 1, cfg.seed + 41 + i * 13);
      drawTimberPeg(surf, px + 2, yWallTop + 2);
      drawTimberPeg(surf, px + 2, yWallTop + 24);
    }

    // 4. Alicerce de pedras chanfradas com musgo (aberto sob o degrau da porta)
    drawStonePlinth(surf, wallL - 1, wallR + 1, yPlinthTop, yBase, cfg.seed + 71, doorX - 2, doorX + doorW + 2);

    // 5. Porta gótica de carvalho + degrau de pedra frontal (+ alpendre se não houver trapeira central)
    drawGothicDoor(surf, doorX, doorY, doorW, doorH, {
      doubleDoor: false,
      arched: true,
      warmThreshold: cfg.litLeftWin || cfg.litRightWin,
      seed: cfg.seed + 109,
    });
    if (cfg.dormerStyle === 'none') {
      drawDoorCanopy(surf, doorX, doorY, doorW, cfg.roofPal);
    }
    // Degrau de pedra sob a porta
    drawBeveledStone(surf, doorX - 3, yBase - 5, doorW + 6, 6, WHISPER_STONE_PALETTE, {
      rounded: true,
      moss: 0.35,
      toneShift: 0.2,
      seed: cfg.seed + 131,
    });

    // 6. Janelas góticas posicionadas de acordo com o lado da porta
    const winW = 19;
    const winH = 21;
    const winY = yWallTop + 13;
    if (cfg.doorPos === 'center') {
      drawGothicWindow(surf, wallL + 18, winY, winW, winH, cfg.litLeftWin, {
        shutters: cfg.shutters,
        flowerBox: !cfg.shutters,
        seed: cfg.seed + 151,
      });
      drawGothicWindow(surf, wallR - 18 - winW, winY, winW, winH, cfg.litRightWin, {
        shutters: cfg.shutters,
        flowerBox: !cfg.shutters,
        seed: cfg.seed + 167,
      });
    } else if (cfg.doorPos === 'right') {
      drawGothicWindow(surf, wallL + 16, winY, winW, winH, cfg.litLeftWin, {
        shutters: cfg.shutters,
        seed: cfg.seed + 151,
      });
      drawGothicWindow(surf, wallL + 56, winY, winW, winH, cfg.litRightWin, {
        shutters: false,
        flowerBox: true,
        seed: cfg.seed + 167,
      });
    } else {
      drawGothicWindow(surf, wallR - 75, winY, winW, winH, cfg.litLeftWin, {
        shutters: false,
        flowerBox: true,
        seed: cfg.seed + 151,
      });
      drawGothicWindow(surf, wallR - 35, winY, winW, winH, cfg.litRightWin, {
        shutters: cfg.shutters,
        seed: cfg.seed + 167,
      });
    }

    // 7. Sombra profunda lançada pelo beiral do telhado sobre o topo da parede frontal
    blendShadowRect(surf, wallL, yWallTop, wallW, 9, 155, true);

    // 8. Micro-props de fachada (lanterna, hera, barril ou pilha de lenha)
    if (cfg.lanternByDoor) {
      const lx = cfg.doorPos === 'right' ? doorX - 9 : doorX + doorW + 7;
      drawWallLantern(surf, lx, doorY + 12);
    }
    if (cfg.ivySide === 'left') {
      drawClimbingIvy(surf, wallL + 1, yWallTop + 5, yPlinthTop + 3, 1, cfg.seed + 211);
    } else {
      drawClimbingIvy(surf, wallR - 1, yWallTop + 5, yPlinthTop + 3, -1, cfg.seed + 211);
    }
    if (cfg.prop === 'barrel_left' && cfg.doorPos !== 'left') {
      drawWoodBarrel(surf, wallL + 6, yBase - 16);
    } else if (cfg.prop === 'barrel_right' && cfg.doorPos !== 'right') {
      drawWoodBarrel(surf, wallR - 18, yBase - 16);
    } else if (cfg.prop === 'firewood_left' && cfg.doorPos !== 'left') {
      drawFirewoodStack(surf, wallL + 8, yBase - 6, 5, 3);
    } else if (cfg.prop === 'firewood_right' && cfg.doorPos !== 'right') {
      drawFirewoodStack(surf, wallR - 29, yBase - 6, 5, 3);
    }

    // 9. Telhado principal de ardósia/cedro com beiral largo em 3/4
    drawShingledRoof(surf, {
      yRidge: 16,
      yEave: 95,
      ridgeL: 24,
      ridgeR: 175,
      eaveL: 6,
      eaveR: 193,
      pal: cfg.roofPal,
      courseH: 9,
      tileW: 9,
      mossAmount: cfg.mossAmount,
      seed: cfg.seed + 301,
    });

    // 10. Chaminé de pedra cinzelada
    const chX = cfg.chimneySide === 'left' ? 38 : 144;
    drawStoneChimney(surf, chX, 5, 42, 16, cfg.seed + 409, cfg.chimneySmoke);

    // 11. Empenas / trapeiras frontais conforme o estilo arquitetônico da variante
    if (cfg.dormerStyle === 'center') {
      drawGableDormer(surf, {
        cx: 100,
        yApex: 26,
        yBase: 95,
        halfW: 36,
        roofPal: cfg.roofPal,
        plasterPal: cfg.plasterPal,
        litWindow: cfg.litLeftWin || cfg.litRightWin,
        withFinial: true,
        withCrossBrace: true,
        seed: cfg.seed + 503,
      });
    } else if (cfg.dormerStyle === 'offset_left') {
      drawGableDormer(surf, {
        cx: 68,
        yApex: 34,
        yBase: 95,
        halfW: 30,
        roofPal: cfg.roofPal,
        plasterPal: cfg.plasterPal,
        litWindow: cfg.litLeftWin,
        withFinial: true,
        withCrossBrace: true,
        seed: cfg.seed + 521,
      });
    } else if (cfg.dormerStyle === 'twin_small') {
      drawGableDormer(surf, {
        cx: 62,
        yApex: 46,
        yBase: 84,
        halfW: 18,
        roofPal: cfg.roofPal,
        plasterPal: cfg.plasterPal,
        litWindow: cfg.litLeftWin,
        withFinial: false,
        withCrossBrace: false,
        seed: cfg.seed + 541,
      });
      drawGableDormer(surf, {
        cx: 138,
        yApex: 46,
        yBase: 84,
        halfW: 18,
        roofPal: cfg.roofPal,
        plasterPal: cfg.plasterPal,
        litWindow: cfg.litRightWin,
        withFinial: false,
        withCrossBrace: false,
        seed: cfg.seed + 557,
      });
    }

    // 12. Tufinhos de grama assentando os cantos do alicerce no terreno do vale
    const tuftPalette = { root: IVY.dark, mid: IVY.mid, tip: IVY.light };
    drawGrassTuft(surf, wallL - 2, yBase + 1, 0, tuftPalette);
    drawGrassTuft(surf, wallL + 14, yBase + 2, 2, tuftPalette);
    drawGrassTuft(surf, wallR + 1, yBase + 1, 1, tuftPalette);
    drawGrassTuft(surf, wallR - 15, yBase + 2, 2, tuftPalette);

    surf.commit(ctx);
  });
}

/**
 * Gera a Pousada principal de Whisper Valley (257x242 art px @ 3x = 770x725 world px):
 * - Construção imponente de 2 andares com sacada enxaimel saliente (jetty),
 *   grande empena central + duas trapeiras laterais, chaminé dupla fumegante,
 *   janelas âmbar iluminadas, tabuleta suspensa de ferro forjado,
 *   portão duplo sob pórtico com duas lanternas e escadaria larga de pedra!
 */
function registerPousadaTexture(scene: Phaser.Scene): void {
  createProceduralTexture(scene, HOUSE_TEXTURE_KEYS.pousada, 257, 242, (ctx, w, h) => {
    const surf = new PixelSurface(ctx, w, h);
    const cx = 128;

    // Coordenadas arquitetônicas alinhadas ao collider (x=21..235, y=130..203) e escadaria acessível (y=204..234)
    const wallL = 22;
    const wallR = 234;
    const wallW = wallR - wallL + 1; // 213 art px
    const upperL = 18;
    const upperR = 238;
    const upperW = upperR - upperL + 1; // 221 art px (sacada medieval saliente!)

    const yUpperTop = 122;
    const yJetty = 162;
    const yPlinthTop = 204;
    const yBase = 222;

    // 1. Sombra de contato colada à base da alvenaria e dos degraus frontais
    for (let sy = yBase - 1; sy <= yBase + 4; sy++) {
      const a = sy <= yBase ? 120 : Math.max(0, 110 - (sy - yBase) * 26);
      for (let sx = wallL - 4; sx <= wallR + 4; sx++) {
        surf.setPixel(sx, sy, 0x0a0d12, a);
      }
    }

    // 2. ANDAR TÉRREO (reboco quente + pilares enxaimel robustos)
    drawPlasterWall(surf, wallL + 1, yJetty + 2, wallW - 2, yPlinthTop - yJetty, PLASTER_WARM, 9101);

    // Vigas horizontais e pilares do térreo
    drawTimberH(surf, wallL, yPlinthTop - 3, wallW, 4, 9111);
    const groundPosts = [wallL, wallL + 40, wallL + 72, wallR - 76, wallR - 44, wallR - 4];
    for (let i = 0; i < groundPosts.length; i++) {
      drawTimberV(surf, groundPosts[i], yJetty + 2, 5, yPlinthTop - yJetty, 9120 + i * 17);
    }

    // Alicerce pesado de pedra cinzelada (aberto no centro para a escadaria da entrada!)
    const porchL = cx - 32;
    const porchR = cx + 32;
    drawStonePlinth(surf, wallL - 1, wallR + 1, yPlinthTop, yBase, 9150, porchL, porchR);

    // Janelas amplas da taverna no térreo (iluminadas em âmbar quente!)
    drawGothicWindow(surf, wallL + 16, yJetty + 12, 24, 24, true, {
      shutters: true,
      flowerBox: false,
      seed: 9201,
    });
    drawGothicWindow(surf, wallR - 40, yJetty + 12, 24, 24, true, {
      shutters: true,
      flowerBox: false,
      seed: 9219,
    });

    // Barris de cerveja à esquerda e pilha de lenha à direita junto ao alicerce
    drawWoodBarrel(surf, wallL + 5, yBase - 16);
    drawWoodBarrel(surf, wallL + 16, yBase - 14);
    drawFirewoodStack(surf, wallR - 30, yBase - 6, 6, 3);
    drawClimbingIvy(surf, wallL + 1, yJetty + 5, yPlinthTop + 3, 1, 9241);
    drawClimbingIvy(surf, wallR - 1, yJetty + 5, yPlinthTop + 3, -1, 9257);

    // Sombra forte lançada pela sacada do 2º andar (jetty) sobre o térreo
    blendShadowRect(surf, wallL, yJetty + 3, wallW, 8, 165, true);

    // 3. PORTÃO DUPLO + PÓRTICO DE ENTRADA + ESCADARIA DE PEDRA
    const doorW = 38;
    const doorH = 38;
    const doorX = cx - Math.floor(doorW / 2);
    const doorY = yPlinthTop - doorH + 5;
    drawGothicDoor(surf, doorX, doorY, doorW, doorH, {
      doubleDoor: true,
      arched: true,
      warmThreshold: true,
      seed: 9301,
    });

    // Pilares do pórtico flanqueando o portão com pedestais de pedra + duas lanternas acesas
    drawTimberV(surf, porchL + 2, yJetty + 2, 6, yPlinthTop - yJetty + 6, 9321);
    drawTimberV(surf, porchR - 8, yJetty + 2, 6, yPlinthTop - yJetty + 6, 9337);
    // Pedestais cinzelados na base dos pilares do pórtico
    drawBeveledStone(surf, porchL, yPlinthTop + 3, 10, 7, WHISPER_STONE_PALETTE, {
      rounded: true,
      moss: 0.35,
      toneShift: 0.15,
      seed: 9351,
    });
    drawBeveledStone(surf, porchR - 10, yPlinthTop + 3, 10, 7, WHISPER_STONE_PALETTE, {
      rounded: true,
      moss: 0.35,
      toneShift: 0.1,
      seed: 9367,
    });
    drawWallLantern(surf, porchL - 5, doorY + 14);
    drawWallLantern(surf, porchR + 5, doorY + 14);

    // 3 degraus largos de pedra chanfrada descendo para a praça (y = 207..233)
    const steps = [
      { y: 207, w: 62, h: 9 },
      { y: 215, w: 68, h: 9 },
      { y: 223, w: 74, h: 9 },
    ];
    for (let si = 0; si < steps.length; si++) {
      const st = steps[si];
      const sx0 = cx - Math.floor(st.w / 2);
      // Sombra sob o último degrau
      if (si === steps.length - 1) {
        blendShadowRect(surf, sx0 - 2, st.y + st.h - 1, st.w + 4, 5, 130, true);
      }
      // Divide cada degrau em 3 lajes chanfradas para textura rica de cantaria
      const slabW = Math.floor(st.w / 3);
      for (let k = 0; k < 3; k++) {
        const sw = k === 2 ? st.w - slabW * 2 : slabW + 1;
        drawBeveledStone(surf, sx0 + k * slabW, st.y, sw, st.h, WHISPER_STONE_PALETTE, {
          rounded: k === 0 || k === 2,
          moss: si === 2 ? 0.42 : 0.18,
          toneShift: 0.18 - si * 0.06,
          seed: 9400 + si * 31 + k * 13,
        });
      }
    }

    // 4. SEGUNDO ANDAR SALIENTE (JETTY ENXAIMEL)
    drawPlasterWall(surf, upperL + 1, yUpperTop, upperW - 2, yJetty - yUpperTop, PLASTER_WARM, 9501);

    // Mãos-francesas e vigas do 2º andar
    drawTimberDiag(surf, upperL + 5, yJetty - 3, upperL + 22, yUpperTop + 6);
    drawTimberDiag(surf, upperR - 5, yJetty - 3, upperR - 22, yUpperTop + 6);
    drawTimberDiag(surf, cx - 34, yJetty - 3, cx - 18, yUpperTop + 6);
    drawTimberDiag(surf, cx + 34, yJetty - 3, cx + 18, yUpperTop + 6);

    drawTimberH(surf, upperL, yUpperTop, upperW, 5, 9511);
    drawTimberH(surf, upperL - 1, yJetty - 2, upperW + 2, 6, 9523);

    // Cachorros (mísulas esculpidas de madeira) sustentando a sacada saliente
    for (let bx = upperL + 8; bx <= upperR - 12; bx += 22) {
      surf.fillRect(bx, yJetty + 3, 5, 5, TIMBER.outline);
      surf.fillRect(bx + 1, yJetty + 3, 2, 4, TIMBER.midLight);
      surf.fillRect(bx + 3, yJetty + 3, 1, 3, TIMBER.shadow);
    }

    const upperPosts = [upperL, upperL + 46, cx - 36, cx + 31, upperR - 51, upperR - 5];
    for (let i = 0; i < upperPosts.length; i++) {
      drawTimberV(surf, upperPosts[i], yUpperTop, 5, yJetty - yUpperTop + 1, 9530 + i * 19);
      drawTimberPeg(surf, upperPosts[i] + 2, yUpperTop + 2);
      drawTimberPeg(surf, upperPosts[i] + 2, yJetty);
    }

    // 4 janelas iluminadas no 2º andar (duas laterais + par central)
    drawGothicWindow(surf, upperL + 18, yUpperTop + 11, 18, 20, true, { shutters: false, flowerBox: true, seed: 9601 });
    drawGothicWindow(surf, cx - 26, yUpperTop + 11, 18, 20, true, { shutters: false, seed: 9613 });
    drawGothicWindow(surf, cx + 8, yUpperTop + 11, 18, 20, true, { shutters: false, seed: 9629 });
    drawGothicWindow(surf, upperR - 36, yUpperTop + 11, 18, 20, false, { shutters: false, flowerBox: true, seed: 9643 });

    // Sombra lançada pelo beiral do telhado principal sobre o topo do 2º andar
    blendShadowRect(surf, upperL, yUpperTop, upperW, 9, 160, true);

    // 5. TELHADO PRINCIPAL IMPONENTE DA POUSADA (telhas bordô-ameixa envelhecidas)
    drawShingledRoof(surf, {
      yRidge: 24,
      yEave: 123,
      ridgeL: 28,
      ridgeR: 228,
      eaveL: 6,
      eaveR: 250,
      pal: POUSADA_ROOF,
      courseH: 9,
      tileW: 9,
      mossAmount: 0.32,
      seed: 9701,
    });

    // 6. Chaminé dupla de pedra fumegante no telhado esquerdo
    drawStoneChimney(surf, 46, 11, 64, 22, 9751, true);

    // 7. Duas trapeiras laterais + grande empena central imponente com pináculo de ferro!
    drawGableDormer(surf, {
      cx: 52,
      yApex: 66,
      yBase: 112,
      halfW: 20,
      roofPal: POUSADA_ROOF,
      plasterPal: PLASTER_WARM,
      litWindow: true,
      withFinial: false,
      withCrossBrace: false,
      seed: 9801,
    });
    drawGableDormer(surf, {
      cx: 204,
      yApex: 66,
      yBase: 112,
      halfW: 20,
      roofPal: POUSADA_ROOF,
      plasterPal: PLASTER_WARM,
      litWindow: false,
      withFinial: false,
      withCrossBrace: false,
      seed: 9817,
    });
    drawGableDormer(surf, {
      cx,
      yApex: 18,
      yBase: 123,
      halfW: 46,
      roofPal: POUSADA_ROOF,
      plasterPal: PLASTER_WARM,
      litWindow: true,
      withFinial: true,
      withCrossBrace: true,
      seed: 9851,
    });

    // 8. Tabuleta suspensa de ferro forjado da Pousada (na sacada direita do pórtico)
    drawHangingInnSign(surf, porchR - 4, yJetty - 12);

    // 9. Tufos sutis de grama abraçando os cantos e os degraus da Pousada
    const tuftPalette = { root: IVY.dark, mid: IVY.mid, tip: IVY.light };
    drawGrassTuft(surf, wallL - 2, yBase + 2, 0, tuftPalette);
    drawGrassTuft(surf, porchL - 8, yBase + 2, 2, tuftPalette);
    drawGrassTuft(surf, porchR + 7, yBase + 2, 1, tuftPalette);
    drawGrassTuft(surf, wallR + 2, yBase + 2, 0, tuftPalette);

    surf.commit(ctx);
  });
}

/**
 * Registra todas as texturas 100% procedurais de alta qualidade das Casas e Pousada de Whisper Valley:
 * - 6 arquétipos únicos de casas enxaimel (2 variações artesanais para cada cor: slate_a, slate_b e brown)
 * - 1 Pousada principal de 2 andares com sacada saliente, 3 empenas, tabuleta suspensa e escadaria de pedra
 */
export function registerProceduralHouseTextures(scene: Phaser.Scene): void {
  const cottages: readonly CottageConfig[] = [
    {
      key: HOUSE_TEXTURE_KEYS.slate_a[0],
      roofPal: SLATE_A_ROOF,
      plasterPal: PLASTER_COOL,
      seed: 1103,
      chimneySide: 'left',
      chimneySmoke: true,
      dormerStyle: 'none',
      doorPos: 'center',
      litLeftWin: true,
      litRightWin: false,
      shutters: true,
      prop: 'firewood_left',
      ivySide: 'right',
      lanternByDoor: true,
      mossAmount: 0.42,
    },
    {
      key: HOUSE_TEXTURE_KEYS.slate_a[1],
      roofPal: SLATE_A_ROOF,
      plasterPal: PLASTER_COOL,
      seed: 2207,
      chimneySide: 'right',
      chimneySmoke: false,
      dormerStyle: 'twin_small',
      doorPos: 'right',
      litLeftWin: false,
      litRightWin: false,
      shutters: false,
      prop: 'barrel_left',
      ivySide: 'left',
      lanternByDoor: false,
      mossAmount: 0.56,
    },
    {
      key: HOUSE_TEXTURE_KEYS.slate_b[0],
      roofPal: SLATE_B_ROOF,
      plasterPal: PLASTER_COOL,
      seed: 3313,
      chimneySide: 'left',
      chimneySmoke: true,
      dormerStyle: 'center',
      doorPos: 'center',
      litLeftWin: true,
      litRightWin: true,
      shutters: false,
      prop: 'barrel_right',
      ivySide: 'left',
      lanternByDoor: true,
      mossAmount: 0.38,
    },
    {
      key: HOUSE_TEXTURE_KEYS.slate_b[1],
      roofPal: SLATE_B_ROOF,
      plasterPal: PLASTER_WARM,
      seed: 4421,
      chimneySide: 'right',
      chimneySmoke: false,
      dormerStyle: 'offset_left',
      doorPos: 'right',
      litLeftWin: false,
      litRightWin: true,
      shutters: true,
      prop: 'firewood_left',
      ivySide: 'right',
      lanternByDoor: false,
      mossAmount: 0.52,
    },
    {
      key: HOUSE_TEXTURE_KEYS.brown[0],
      roofPal: BROWN_ROOF,
      plasterPal: PLASTER_WARM,
      seed: 5527,
      chimneySide: 'right',
      chimneySmoke: true,
      dormerStyle: 'center',
      doorPos: 'center',
      litLeftWin: true,
      litRightWin: false,
      shutters: true,
      prop: 'firewood_right',
      ivySide: 'left',
      lanternByDoor: true,
      mossAmount: 0.34,
    },
    {
      key: HOUSE_TEXTURE_KEYS.brown[1],
      roofPal: BROWN_ROOF,
      plasterPal: PLASTER_WARM,
      seed: 6637,
      chimneySide: 'left',
      chimneySmoke: false,
      dormerStyle: 'twin_small',
      doorPos: 'left',
      litLeftWin: false,
      litRightWin: true,
      shutters: false,
      prop: 'barrel_right',
      ivySide: 'right',
      lanternByDoor: true,
      mossAmount: 0.46,
    },
  ];

  for (const cfg of cottages) {
    registerCottageTexture(scene, cfg);
  }

  registerPousadaTexture(scene);
}
