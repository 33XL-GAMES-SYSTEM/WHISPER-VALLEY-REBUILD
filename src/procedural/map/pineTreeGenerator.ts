import Phaser from 'phaser';
import { createProceduralTexture } from './worldConfig';
import { createRng, hash2D, PixelSurface } from './pixelArtUtils';

interface PinePalette {
  readonly outline: number;
  readonly foliage: readonly [number, number, number, number, number, number];
  readonly barkOutline: number;
  readonly barkDark: number;
  readonly barkMid: number;
  readonly barkLight: number;
  readonly barkHighlight: number;
  readonly moss: number;
  readonly shadowRgb: number;
}

const DARK_PINE_PALETTE: PinePalette = {
  outline: 0x091114,
  // 6 tons nítidos de verde-pinheiro gótico sombrio até pontas iluminadas pela luz fria do vale
  foliage: [
    0x0d181c, // 0: sombra abissal sob os galhos
    0x142429, // 1: sombra profunda
    0x1d3335, // 2: pinheiro escuro base
    0x294442, // 3: pinheiro médio gótico
    0x395952, // 4: tufos de agulhas iluminadas
    0x4f7366, // 5: destaque nítido topo-esquerda
  ],
  barkOutline: 0x0c0a10,
  barkDark: 0x1b151a,
  barkMid: 0x2c2227,
  barkLight: 0x403338,
  barkHighlight: 0x55474b,
  moss: 0x334d43,
  shadowRgb: 0x0a1313,
};

// Segunda variação natural de pinheiro verde-escuro para a mata alta (a neblina passa por cima em fogLayer)
const TALL_PINE_PALETTE: PinePalette = {
  outline: 0x081013,
  foliage: [
    0x0c171b, // 0: sombra profunda sob a copa
    0x132327, // 1: abeto escuro profundo
    0x1b3132, // 2: pinheiro verde-escuro base
    0x27413e, // 3: folhagem média gótica
    0x36564d, // 4: tufos de agulhas iluminadas
    0x4c6f62, // 5: destaque suave topo-esquerda
  ],
  barkOutline: 0x0c0a10,
  barkDark: 0x1a1419,
  barkMid: 0x2a2126,
  barkLight: 0x3e3237,
  barkHighlight: 0x524549,
  moss: 0x314b41,
  shadowRgb: 0x0a1313,
};

interface PineArchetype {
  readonly seed: number;
  readonly tiers: number;
  readonly widthScale: number;
  readonly topYRatio: number;
  readonly skirtBottomRatio: number;
  readonly leanX: number;
  readonly boughSweep: number; // quanto os galhos laterais descem em diagonal
  readonly trunkWidth: number;
}

const DARK_ARCHETYPES: readonly PineArchetype[] = [
  // 0: Abeto gótico clássico (silhueta cônica firme, 6 andares + topo pontudo)
  {
    seed: 1011,
    tiers: 6,
    widthScale: 0.96,
    topYRatio: 0.04,
    skirtBottomRatio: 0.77,
    leanX: 0,
    boughSweep: 1.0,
    trunkWidth: 14,
  },
  // 1: Pinheiro ancião largo (5 andares densos e imponentes, leve inclinação pelo vento)
  {
    seed: 2027,
    tiers: 5,
    widthScale: 1.05,
    topYRatio: 0.07,
    skirtBottomRatio: 0.76,
    leanX: 2.0,
    boughSweep: 1.15,
    trunkWidth: 16,
  },
  // 2: Pinheiro esguio de Whisper Valley (6 andares afilados e altos)
  {
    seed: 3049,
    tiers: 6,
    widthScale: 0.85,
    topYRatio: 0.02,
    skirtBottomRatio: 0.78,
    leanX: -1.6,
    boughSweep: 0.92,
    trunkWidth: 12,
  },
];

const TALL_ARCHETYPES: readonly PineArchetype[] = [
  {
    seed: 4111,
    tiers: 6,
    widthScale: 0.96,
    topYRatio: 0.04,
    skirtBottomRatio: 0.78,
    leanX: 0,
    boughSweep: 1.0,
    trunkWidth: 15,
  },
  {
    seed: 5153,
    tiers: 5,
    widthScale: 1.04,
    topYRatio: 0.07,
    skirtBottomRatio: 0.77,
    leanX: -2.0,
    boughSweep: 1.14,
    trunkWidth: 16,
  },
  {
    seed: 6197,
    tiers: 6,
    widthScale: 0.86,
    topYRatio: 0.03,
    skirtBottomRatio: 0.79,
    leanX: 1.5,
    boughSweep: 0.92,
    trunkWidth: 13,
  },
];

/**
 * Renderiza um pinheiro gótico artesanal em pixel art com:
 * - Sombra orgânica de contato no solo (copa + tronco)
 * - Tronco robusto e visível com casca sulcada, raízes abertas e sombra sob a saia da copa
 * - Andares cônicos de galhos inclinados em diagonal (silhueta verdadeira de abeto/pinheiro,
 *   nunca bolinhas redondas nem topo solto!) com pontas de agulhas serrilhadas
 * - Sombra projetada entre cada andar para forte volume 3D + tufos de agulhas iluminadas topo-esquerda
 * - Contorno gótico limpo de 1px
 */
function renderPineTree(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  pal: PinePalette,
  arch: PineArchetype
): void {
  const surf = new PixelSurface(ctx, w, h);
  const rng = createRng(arch.seed);
  const cx = Math.floor(w / 2);
  const groundY = h - 10;
  const topY = Math.floor(h * arch.topYRatio);
  const skirtY = Math.floor(h * arch.skirtBottomRatio);
  const trunkTopY = skirtY - 12;

  // 0 = vazio, 1 = tronco, 2 = folhagem
  const mask = new Uint8Array(w * h);
  const shadeBuf = new Int8Array(w * h).fill(-1);

  // -------------------------------------------------------------------------
  // 1. SOMBRA ORGÂNICA DE CONTATO NO SOLO (elipse da copa + núcleo do tronco)
  // -------------------------------------------------------------------------
  const shadowRx = Math.floor(w * 0.40 * arch.widthScale);
  const shadowRy = 11;
  for (let y = groundY - shadowRy; y <= groundY + shadowRy; y++) {
    for (let x = cx - shadowRx; x <= cx + shadowRx; x++) {
      if (x < 0 || x >= w || y < 0 || y >= h) continue;
      const nx = (x - cx) / shadowRx;
      const ny = (y - (groundY + 1)) / shadowRy;
      const d = Math.hypot(nx, ny);
      if (d >= 1) continue;
      const soft = (1 - d) * (1 - d);
      const rootBoost = Math.hypot((x - cx) / (arch.trunkWidth * 1.2), (y - groundY) / 5.5) < 1 ? 0.36 : 0;
      const alpha = Math.min(138, Math.round((soft * 0.50 + rootBoost) * 225));
      if (alpha > 4) surf.setPixel(x, y, pal.shadowRgb, alpha);
    }
  }

  // -------------------------------------------------------------------------
  // 2. TRONCO VISÍVEL COM CASCA SULCADA E RAÍZES ABERTAS NO SOLO
  // -------------------------------------------------------------------------
  const trunkBaseY = groundY + 2;
  for (let y = trunkTopY; y <= trunkBaseY; y++) {
    const t = Math.max(0, Math.min(1, (y - trunkTopY) / Math.max(1, trunkBaseY - trunkTopY)));
    const flare = t > 0.60 ? Math.pow((t - 0.60) / 0.40, 1.7) * 6.5 : 0;
    const halfW = arch.trunkWidth * (0.44 + t * 0.12) + flare;
    const sway = Math.sin(t * Math.PI) * (arch.leanX * 0.25);
    const xL = Math.round(cx + sway - halfW);
    const xR = Math.round(cx + sway + halfW);

    for (let x = xL; x <= xR; x++) {
      if (x < 1 || x >= w - 1 || y < 0 || y >= h) continue;
      // 3 dedos sutis de raiz na base
      if (t > 0.87) {
        const rel = (x - (cx + sway)) / Math.max(1, halfW);
        if (Math.sin(rel * Math.PI * 3 + 0.4) > 0.50 && t > 0.91) continue;
      }

      const relX = (x - xL) / Math.max(1, xR - xL);
      const isEdge = x === xL || x === xR || y === trunkBaseY;
      let col: number;
      if (isEdge) {
        col = pal.barkOutline;
      } else {
        const groove = hash2D(Math.floor(x / 1.4), Math.floor(y / 3.5), arch.seed + 71);
        // Sombra profunda projetada pelos galhos mais baixos sobre a parte alta do tronco
        const underCanopy = t < 0.44;
        if (underCanopy) {
          col = relX < 0.30 && groove > 0.52 ? pal.barkMid : pal.barkDark;
        } else if (relX < 0.22) {
          col = groove > 0.48 ? pal.barkHighlight : pal.barkLight;
        } else if (relX < 0.48) {
          col = groove > 0.68 ? pal.barkLight : groove < 0.24 ? pal.barkDark : pal.barkMid;
        } else if (relX < 0.74) {
          col = groove > 0.72 ? pal.barkMid : pal.barkDark;
        } else {
          col = pal.barkDark;
        }
        if (t > 0.78 && hash2D(x, y, arch.seed + 131) > 0.72) {
          col = pal.moss;
        }
      }
      surf.setPixel(x, y, col);
      mask[y * w + x] = 1;
    }
  }

  // -------------------------------------------------------------------------
  // 3. ANDARES CÔNICOS DE GALHOS EM DIAGONAL (SILHUETA DE ABETO VERDADEIRO!)
  // -------------------------------------------------------------------------
  // Desenha um andar inteiro de pinheiro:
  // - Topo estreito conectado ao tronco, abrindo em diagonal até pontas laterais afiadas
  // - Borda inferior dividida em sub-boughs (lobos) com pontas serrilhadas de agulhas
  // - Forte sombra projetada sobre o andar inferior imediatamente abaixo
  const drawConicalTier = (
    tierCenterX: number,
    apexY: number,
    tierH: number,
    halfW: number,
    subLobes: number,
    progress: number, // 0 = andar inferior, 1 = coroa superior
    tierSeed: number
  ) => {
    const minX = Math.max(2, Math.floor(tierCenterX - halfW - 3));
    const maxX = Math.min(w - 3, Math.ceil(tierCenterX + halfW + 3));
    const minY = Math.max(2, Math.floor(apexY));
    const maxY = Math.min(h - 6, Math.ceil(apexY + tierH + 10));

    // Função de borda superior inclinada em V suave (cone de abeto real — nunca topo chato ou redondo!)
    const getTopEdge = (nx: number): number => {
      const ax = Math.abs(nx);
      // Desce diagonalmente a partir do centro, com leve curvatura orgânica côncava de pinheiro
      const diagSlope = Math.pow(ax, 1.08) * (tierH * 0.72 * arch.boughSweep);
      const barkBump = (hash2D(Math.floor((nx + 1) * 9), tierSeed, 401) - 0.5) * 2.2;
      return apexY + diagSlope + barkBump * ax;
    };

    const lobePhaseOffset = (tierSeed % 2 === 0 ? 0.0 : 0.36) + (hash2D(tierSeed, 17, 55) - 0.5) * 0.24;

    // Função de borda inferior em lobos pendentes com agulhas serrilhadas (defasados por andar!)
    const getBotEdge = (nx: number): number => {
      const ax = Math.abs(nx);
      const baseCurve = Math.cos(ax * Math.PI * 0.44);
      const lobePhase = (nx + 1) * 0.5 * subLobes + lobePhaseOffset;
      const lobeLocal = ((lobePhase % 1) + 1) % 1;
      const lobeDip = Math.sin(lobeLocal * Math.PI) * (5.2 + (1 - progress) * 3.5);
      const needlePhase = lobePhase * 3.0 + (tierSeed % 5) * 0.27;
      const nFrac = ((needlePhase % 1) + 1) % 1;
      const needleSpike = (1 - Math.abs(nFrac - 0.5) * 2) * (2.6 + (1 - progress) * 1.4);
      const taper = Math.pow(Math.max(0, 1 - ax * ax), 0.38);
      return (
        apexY +
        tierH * (0.64 + 0.34 * baseCurve) +
        (lobeDip + needleSpike) * taper
      );
    };

    // 3a. Escurece a sombra projetada sobre a folhagem logo abaixo deste andar (profundidade 3D!)
    for (let x = minX; x <= maxX; x++) {
      const nx = (x - tierCenterX) / Math.max(1, halfW);
      if (Math.abs(nx) > 1.02) continue;
      const bot = getBotEdge(nx);
      const shadowDepth = 5 + Math.round((1 - progress) * 3);
      for (let y = Math.max(2, Math.floor(bot - 2)); y <= Math.min(h - 4, Math.ceil(bot + shadowDepth)); y++) {
        const idx = y * w + x;
        if (mask[idx] !== 2) continue;
        const distBelow = y - bot;
        const drop = distBelow < shadowDepth * 0.55 ? 2 : 1;
        const cur = shadeBuf[idx];
        if (cur > 0) {
          const next = Math.max(0, cur - drop);
          shadeBuf[idx] = next;
          surf.setPixel(x, y, pal.foliage[next]);
        }
      }
    }

    // 3b. Pinta o corpo do andar com tufos de agulhas direcionais + sub-lobos sombreados + neve
    for (let x = minX; x <= maxX; x++) {
      const nx = (x - tierCenterX) / Math.max(1, halfW);
      if (Math.abs(nx) > 1.0) continue;

      const topE = getTopEdge(nx);
      const botE = getBotEdge(nx);
      if (botE <= topE + 1.2) continue;

      // Posição dentro do sub-lobo atual (defasada entre andares para zero coluna vertical!)
      const lobePhase = (nx + 1) * 0.5 * subLobes + lobePhaseOffset;
      const lobeLocal = ((lobePhase % 1) + 1) % 1;
      const lobeCrest = Math.sin(lobeLocal * Math.PI);
      const lobeLeftLight = (0.5 - lobeLocal) * 0.9;

      const yStart = Math.max(minY, Math.floor(topE));
      const yEnd = Math.min(maxY, Math.ceil(botE));

      for (let y = yStart; y <= yEnd; y++) {
        const vy = (y - topE) / Math.max(1, botE - topE);

        const slantX = Math.round(x - Math.sign(nx || 1) * (y * 0.42));
        const needleGrain = hash2D(slantX, Math.floor(y * 0.72), tierSeed + 31);
        const micro = hash2D(x, y, tierSeed + 109);

        const leftLight = -nx * 1.15 + lobeLeftLight * 0.65;
        const topLight = (1 - vy) * 2.95 + progress * 0.95;
        const lobeVolume = (lobeCrest - 0.42) * 1.45;

        let shadeVal =
          1.25 +
          topLight +
          leftLight +
          lobeVolume +
          (needleGrain - 0.5) * 1.35 +
          (micro - 0.5) * 0.45;

        if (vy > 0.78) shadeVal -= 1.5;
        else if (vy > 0.62) shadeVal -= 0.65;
        if (lobeCrest < 0.22 && vy > 0.35) shadeVal -= 0.95;

        if (vy < 0.28 && nx < 0.30 && lobeCrest > 0.45 && needleGrain > 0.44) {
          shadeVal += 0.85;
        }

        const shadeIdx = Math.max(0, Math.min(5, Math.round(shadeVal)));
        const idx = y * w + x;
        mask[idx] = 2;
        shadeBuf[idx] = shadeIdx;
        surf.setPixel(x, y, pal.foliage[shadeIdx]);
      }
    }
  };

  // Distribui os andares com sobreposição firme (ZERO fresta ou topo flutuante!)
  const canopyH = skirtY - topY;
  for (let t = 0; t < arch.tiers; t++) {
    const progress = t / Math.max(1, arch.tiers - 1);
    const ySpan = canopyH * 0.82;
    const apexY = Math.round(
      topY + (1 - progress) * ySpan + (rng() - 0.5) * 1.8
    );
    const tierCenterX = cx + arch.leanX * Math.pow(progress, 1.3) + (rng() - 0.5) * 1.6;

    const halfW = Math.max(
      11,
      Math.round((w * 0.45 * arch.widthScale) * Math.pow(1 - progress * 0.78, 0.96))
    );
    const tierH = Math.round(
      (canopyH / arch.tiers) * (1.72 - progress * 0.24)
    );
    const subLobes = progress > 0.78 ? 3 : progress > 0.48 ? 5 : 7;

    drawConicalTier(
      tierCenterX,
      apexY,
      tierH,
      halfW,
      subLobes,
      progress,
      arch.seed + t * 257
    );
  }

  // Coroa terminal afiada com textura orgânica de agulhas e neve (sem "ponta de lápis" chapada!)
  drawConicalTier(
    cx + arch.leanX,
    Math.max(2, topY - 6),
    19,
    7.5,
    2,
    1.0,
    arch.seed + 997
  );

  // -------------------------------------------------------------------------
  // 4. CONTORNO GÓTICO NÍTIDO DE 1PX AO REDOR DA FOLHAGEM
  // -------------------------------------------------------------------------
  const outlinePts: [number, number][] = [];
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      if (mask[y * w + x] !== 0) continue;
      if (
        mask[y * w + (x - 1)] === 2 ||
        mask[y * w + (x + 1)] === 2 ||
        mask[(y - 1) * w + x] === 2 ||
        mask[(y + 1) * w + x] === 2
      ) {
        outlinePts.push([x, y]);
      }
    }
  }
  for (const [ox, oy] of outlinePts) {
    surf.setPixel(ox, oy, pal.outline);
  }

  surf.commit(ctx);
}

export const PINE_DARK_KEYS = ['map_pine_dark_0', 'map_pine_dark_1', 'map_pine_dark_2'] as const;
export const PINE_MIST_KEYS = ['map_pine_mist_0', 'map_pine_mist_1', 'map_pine_mist_2'] as const;

/**
 * Registra as 6 variantes artesanais de pinheiros góticos verde-escuros normais
 * (3 da vila + 3 altos da mata norte/sul, onde a neblina atmosférica passa por cima).
 */
export function registerProceduralPineTextures(scene: Phaser.Scene): void {
  for (let i = 0; i < DARK_ARCHETYPES.length; i++) {
    createProceduralTexture(scene, PINE_DARK_KEYS[i], 116, 178, (ctx, w, h) => {
      renderPineTree(ctx, w, h, DARK_PINE_PALETTE, DARK_ARCHETYPES[i]);
    });
  }

  for (let i = 0; i < TALL_ARCHETYPES.length; i++) {
    createProceduralTexture(scene, PINE_MIST_KEYS[i], 128, 192, (ctx, w, h) => {
      renderPineTree(ctx, w, h, TALL_PINE_PALETTE, TALL_ARCHETYPES[i]);
    });
  }
}
