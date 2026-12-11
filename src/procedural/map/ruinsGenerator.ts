import Phaser from 'phaser';
import { createProceduralTexture } from './worldConfig';
import { drawBeveledStone, drawGrassTuft, hash2D, PixelSurface, StonePalette } from './pixelArtUtils';

/**
 * Gerador 100% Procedural das Ruínas Antigas de Whisper Valley (escala 3x):
 * - `map_ruins_altar` (227x153): Altar circular de pedra radial chanfrada em perspectiva 3/4,
 *   aro externo de blocos pesados com musgo, anel de runas antigas em ouro envelhecido,
 *   medalhão central com estrela/bússola arcana esculpida, canais rituais e rachaduras.
 * - `map_ruins_col_l_0`, `map_ruins_col_l_1` (72x133): Colunas clássicas caneladas altas (lado esquerdo)
 *   com pedestal escalonado, fratura diagonal, capitel moldurado, friso dourado desgastado,
 *   fragmento quebrado de arquitrave à esquerda, hera trepadeira e escombros na base.
 * - `map_ruins_col_r_0`, `map_ruins_col_r_1` (72x133): Colunas clássicas caneladas altas (lado direito)
 *   com fragmento quebrado de arquitrave à direita e desgaste/hera orgânicos distintos.
 * - `map_ruins_col_s_0`, `map_ruins_col_s_1` (65x90): Pedestais/colunas quebradas baixas com topo
 *   fraturado em corte diagonal expondo a pedra lascada, rachadura no fuste e musgo.
 * - `map_ruins_fern_0`, `map_ruins_fern_1`, `map_ruins_fern_2` (100x82): Touceiras densas de
 *   samambaias góticas das ruínas com frondes serrilhadas em camadas, brotos espiralados,
 *   pedrinhas musgosas e discretas flores/esporos pálidos.
 */

export const RUINS_TEXTURE_KEYS = {
  altar: 'map_ruins_altar',
  colL0: 'map_ruins_col_l_0',
  colL1: 'map_ruins_col_l_1',
  colR0: 'map_ruins_col_r_0',
  colR1: 'map_ruins_col_r_1',
  colS0: 'map_ruins_col_s_0',
  colS1: 'map_ruins_col_s_1',
  fern0: 'map_ruins_fern_0',
  fern1: 'map_ruins_fern_1',
  fern2: 'map_ruins_fern_2',
} as const;

export type RuinsColumnTextureKey =
  | typeof RUINS_TEXTURE_KEYS.colL0
  | typeof RUINS_TEXTURE_KEYS.colL1
  | typeof RUINS_TEXTURE_KEYS.colR0
  | typeof RUINS_TEXTURE_KEYS.colR1
  | typeof RUINS_TEXTURE_KEYS.colS0
  | typeof RUINS_TEXTURE_KEYS.colS1;

export type RuinsFernTextureKey =
  | typeof RUINS_TEXTURE_KEYS.fern0
  | typeof RUINS_TEXTURE_KEYS.fern1
  | typeof RUINS_TEXTURE_KEYS.fern2;

export const RUINS_FERN_KEYS: readonly RuinsFernTextureKey[] = [
  RUINS_TEXTURE_KEYS.fern0,
  RUINS_TEXTURE_KEYS.fern1,
  RUINS_TEXTURE_KEYS.fern2,
];

// Paleta de ardósia lunar envelhecida harmonizada com o Cemitério e Templo de Whisper Valley
const SLATE = {
  outline: 0x111520,
  deep: 0x1d2332,
  shadowDark: 0x2a3347,
  shadow: 0x38445c,
  midDark: 0x4b5b78,
  mid: 0x607394,
  midLight: 0x778cae,
  light: 0x90a6c7,
  highlight: 0xaabed9,
  specular: 0xc9d9ec,
  cutInner: 0x8295b2,
  cutBright: 0xb7c9de,
} as const;

const SLATE_STONE_PAL: StonePalette = {
  outline: SLATE.outline,
  shadow: SLATE.shadow,
  midDark: SLATE.midDark,
  mid: SLATE.mid,
  midLight: SLATE.midLight,
  highlight: SLATE.light,
  specular: SLATE.specular,
  mossDark: 0x1e352d,
  mossLight: 0x3b5c49,
};

// Ouro antigo oxidado/envelhecido (elo visual com o Templo do norte)
const GOLD = {
  outline: 0x261d0e,
  dark: 0x6b5326,
  mid: 0x9c7b38,
  light: 0xc9a554,
  bright: 0xe6cb7e,
} as const;

// Musgo e hera gótica das ruínas
const MOSS = {
  outline: 0x0c1513,
  deep: 0x152822,
  dark: 0x203b31,
  mid: 0x305444,
  light: 0x487059,
  tip: 0x668f73,
} as const;

// Paleta dedicada às samambaias das ruínas
const FERN = {
  outline: 0x0b1213,
  deep: 0x142222,
  backDark: 0x1b2f2d,
  backMid: 0x243f39,
  midDark: 0x28473e,
  mid: 0x365d4e,
  light: 0x4a7862,
  tip: 0x699679,
  highlight: 0x88b393,
  stem: 0x1d332c,
  spore: 0xd2e6e8,
  sporeGlow: 0x8eb8c4,
} as const;

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

function drawSoftEllipseShadow(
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
      const nx = (x - cx) / rx;
      const ny = (y - cy) / ry;
      const d = Math.hypot(nx, ny);
      if (d >= 1) continue;
      const falloff = (1 - d) * (1 - d * 0.35);
      const a = Math.round(falloff * maxAlpha);
      if (a > 4) surf.setPixel(x, y, 0x0b1116, a);
    }
  }
}

/**
 * Desenha uma vinha de hera pixel-art com folhas em losango e contornos escuros.
 */
function drawIvyVine(
  surf: PixelSurface,
  points: readonly (readonly [number, number])[],
  seed: number,
  leafDensity = 0.72
): void {
  for (let i = 0; i < points.length - 1; i++) {
    const [x0, y0] = points[i];
    const [x1, y1] = points[i + 1];
    const steps = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0)));
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      const px = Math.round(x0 + (x1 - x0) * t);
      const py = Math.round(y0 + (y1 - y0) * t);
      surf.setPixel(px, py, MOSS.deep);
      surf.setPixel(px, py + 1, MOSS.outline);

      const h = hash2D(px, py, seed + i * 19);
      if (s % 2 === 0 && h < leafDensity) {
        const side = hash2D(px + 3, py, seed + 41) > 0.5 ? 1 : -1;
        const lx = px + side;
        const ly = py + (hash2D(px, py + 5, seed + 67) > 0.5 ? 1 : 0);
        surf.setPixel(lx, ly + 1, MOSS.outline);
        surf.setPixel(lx + side, ly, MOSS.outline);
        surf.setPixel(lx, ly, h < leafDensity * 0.45 ? MOSS.mid : MOSS.light);
        surf.setPixel(lx, ly - 1, h < leafDensity * 0.25 ? MOSS.tip : MOSS.light);
      }
    }
  }
}

/**
 * Desenha uma rachadura orgânica em pedra com borda iluminada sutil.
 */
function drawStoneCrack(
  surf: PixelSurface,
  startX: number,
  startY: number,
  dxDir: number,
  dyDir: number,
  length: number,
  seed: number,
  highlightSide = true
): void {
  let x = startX;
  let y = startY;
  for (let i = 0; i < length; i++) {
    const ix = Math.round(x);
    const iy = Math.round(y);
    surf.setPixel(ix, iy, SLATE.outline);
    if (highlightSide && i % 2 === 0) {
      surf.setPixel(ix + 1, iy, SLATE.light, 150);
    }
    const jitter = (hash2D(ix, iy, seed + i * 13) - 0.5) * 0.9;
    x += dxDir + jitter * 0.55;
    y += dyDir + (hash2D(iy, ix, seed + 71) - 0.5) * 0.4;
  }
}

/**
 * Desenha um pequeno fragmento/escombro chanfrado de pedra caído ao redor das ruínas.
 */
function drawRubbleChunk(
  surf: PixelSurface,
  x: number,
  y: number,
  w: number,
  h: number,
  seed: number
): void {
  // Sombra de contato
  for (let dx = 0; dx < w + 2; dx++) {
    surf.setPixel(x + dx - 1, y + h, 0x0b1015, 130);
  }
  drawBeveledStone(surf, x, y, w, h, SLATE_STONE_PAL, {
    rounded: true,
    moss: hash2D(x, y, seed) > 0.45 ? 0.55 : 0.2,
    toneShift: hash2D(x + 7, y, seed) > 0.5 ? 0 : -1,
    seed,
  });
}

// ============================================================================
// 1. ALTAR CIRCULAR ANTIGO (`map_ruins_altar`, 227x153 art px -> 680x460)
// ============================================================================

function drawRuinsAltar(surf: PixelSurface, w: number, h: number): void {
  const cx = w * 0.5;
  const topCy = 66.5;
  const rx = 104.5;
  const ry = 59.5;
  const rimDepth = 20;

  // 1. Sombra ambiente ampla sob a base do altar circular
  drawSoftEllipseShadow(surf, cx + 2, topCy + rimDepth + 4, rx + 7, ry + 5, 145);

  // 2. Base vertical (aro cilíndrico de blocos pesados de cantaria em perspectiva 3/4)
  // Pré-calcula bordas de bloco ao longo do ângulo [0..PI] (metade frontal visível)
  const rimBlocks = 15;
  const xMin = Math.max(0, Math.floor(cx - rx - 2));
  const xMax = Math.min(w - 1, Math.ceil(cx + rx + 2));

  for (let x = xMin; x <= xMax; x++) {
    const nx = (x - cx) / rx;
    if (Math.abs(nx) > 1) continue;
    const sinTheta = Math.sqrt(Math.max(0, 1 - nx * nx));
    const yTopRim = Math.round(topCy + ry * sinTheta);
    // Leve ondulação orgânica do solo na base do aro
    const angle = Math.atan2(sinTheta, nx); // 0..PI
    const blockFloat = (angle / Math.PI) * rimBlocks;
    const blockIdx = Math.floor(blockFloat);
    const blockFrac = blockFloat - blockIdx;
    const chipOffset = hash2D(blockIdx, 11, 3001) > 0.78 ? -1 : 0;
    const yBotRim = Math.round(yTopRim + rimDepth + chipOffset);

    // Sombreamento cilíndrico da parede lateral (luz vindo do topo-esquerda)
    const sideLight = clamp(0.45 - nx * 0.52, 0, 1);
    const blockShift = (hash2D(blockIdx, 3, 3011) - 0.5) * 0.16;

    // Junta vertical entre blocos pesados do aro
    const isSeam = blockFrac < 0.085 || blockFrac > 0.935;
    const isBevelLeft = blockFrac >= 0.085 && blockFrac < 0.17;
    const isBevelRight = blockFrac > 0.84 && blockFrac <= 0.935;

    for (let y = yTopRim; y <= yBotRim + 1; y++) {
      if (y < 0 || y >= h) continue;
      const dy = y - yTopRim;
      const vFrac = dy / Math.max(1, rimDepth);
      const grain = hash2D(x, y, 3023);

      // Contorno externo inferior e bordas extremas esquerda/direita
      if (y >= yBotRim || Math.abs(nx) > 0.985) {
        surf.setPixel(x, y, SLATE.outline);
        continue;
      }
      if (dy === 0) {
        surf.setPixel(x, y, SLATE.outline);
        continue;
      }

      if (isSeam && Math.abs(nx) < 0.9) {
        // Fenda de argamassa escura com musgo na base
        if (vFrac > 0.58 && grain < 0.65) {
          surf.setPixel(x, y, grain < 0.35 ? MOSS.dark : MOSS.mid);
        } else {
          surf.setPixel(x, y, SLATE.outline);
        }
        continue;
      }

      // Escolhe cor do bloco lateral
      let lum = sideLight + blockShift - vFrac * 0.36 + (grain - 0.5) * 0.12;
      if (dy === 1 || dy === 2) lum += 0.24; // chanfro superior da borda frontal
      if (isBevelLeft) lum += 0.12;
      if (isBevelRight) lum -= 0.16;
      if (dy >= rimDepth - 2) lum -= 0.24; // oclusão de contato com a grama

      // Ranhura horizontal decorativa gravada no meio do aro
      if (dy === 9 && blockFrac > 0.14 && blockFrac < 0.86) {
        surf.setPixel(x, y, SLATE.shadowDark);
        continue;
      }
      if (dy === 10 && blockFrac > 0.14 && blockFrac < 0.86 && sideLight > 0.3) {
        lum += 0.12;
      }

      let col: number;
      if (lum > 0.72) col = SLATE.light;
      else if (lum > 0.55) col = SLATE.midLight;
      else if (lum > 0.38) col = SLATE.mid;
      else if (lum > 0.22) col = SLATE.midDark;
      else if (lum > 0.08) col = SLATE.shadow;
      else col = SLATE.shadowDark;

      // Musgo subindo pela base do aro de pedra
      const mossPatch = hash2D(Math.floor(x / 5), Math.floor(y / 4), 3049);
      if (vFrac > 0.66 && mossPatch > 0.46 && grain < (vFrac - 0.55) * 2.0) {
        col = grain < 0.26 ? MOSS.deep : grain < 0.52 ? MOSS.dark : MOSS.mid;
      }

      surf.setPixel(x, y, col);
    }
  }

  // 3. Superfície elíptica superior do altar: 5 anéis concêntricos de lajes radiais + medalhão central
  // Raios normalizados (0 = centro, 1 = borda externa)
  const ringRadii = [0.0, 0.23, 0.43, 0.64, 0.84, 1.0];
  const ringSegments = [1, 10, 14, 18, 24]; // número de lajes radiais em cada anel
  const ringAngleOffsets = [0, 0.18, 0.07, 0.25, 0.11];

  const yMinTop = Math.max(0, Math.floor(topCy - ry - 2));
  const yMaxTop = Math.min(h - 1, Math.ceil(topCy + ry + 2));

  for (let y = yMinTop; y <= yMaxTop; y++) {
    for (let x = xMin; x <= xMax; x++) {
      const nx = (x - cx) / rx;
      const ny = (y - topCy) / ry;
      const r = Math.hypot(nx, ny);
      if (r > 1.015) continue;

      const angleRaw = Math.atan2(ny, nx); // -PI..PI
      const angle = angleRaw < 0 ? angleRaw + Math.PI * 2 : angleRaw;
      const grain = hash2D(x, y, 3109);

      // Leve recorte orgânico/lasca na borda externa
      const edgeNoise = (hash2D(Math.floor(angle * 18), 7, 3119) - 0.5) * 0.014;
      const rEff = r + edgeNoise;
      if (rEff > 1.0) continue;

      // Contorno externo escuro nítido do tampo circular
      if (rEff > 0.978) {
        surf.setPixel(x, y, SLATE.outline);
        continue;
      }

      // Determina em qual anel radial estamos
      let ringIdx = 0;
      for (let i = 0; i < ringRadii.length - 1; i++) {
        if (rEff >= ringRadii[i] && rEff < ringRadii[i + 1]) {
          ringIdx = i;
          break;
        }
      }

      const r0 = ringRadii[ringIdx];
      const r1 = ringRadii[ringIdx + 1];
      const rFrac = (rEff - r0) / Math.max(0.001, r1 - r0);

      // Luz global do topo-esquerda sobre o disco
      const globalLight = clamp(0.54 - nx * 0.22 - ny * 0.26, 0.1, 0.95);

      // Anel 0: Medalhão ritual central em ardósia polida com estrela arcana de 8 pontas + ouro antigo
      if (ringIdx === 0) {
        // Aro rebaixado ao redor do medalhão
        if (rFrac > 0.88) {
          surf.setPixel(x, y, SLATE.outline);
          continue;
        }
        if (rFrac > 0.78) {
          // Canal circular com filete dourado desgastado
          const goldIntact = hash2D(Math.floor(angle * 14), 19, 3137) > 0.28;
          if (goldIntact) {
            surf.setPixel(x, y, globalLight > 0.55 ? GOLD.light : GOLD.mid);
          } else {
            surf.setPixel(x, y, SLATE.shadowDark);
          }
          continue;
        }

        // Estrela arcana de 8 pontas gravada no medalhão central
        const starAngle = ((angle + Math.PI / 8) % (Math.PI / 4)) - Math.PI / 8;
        const starDist = Math.abs(starAngle) * rEff;
        const onStarRay = starDist < 0.015 && rEff > 0.045 && rEff < 0.18;
        const onInnerRing = Math.abs(rEff - 0.115) < 0.014;
        const onCoreSocket = rEff < 0.052;

        if (onCoreSocket) {
          if (rEff > 0.038) {
            surf.setPixel(x, y, SLATE.outline);
          } else if (nx < -0.008 && ny < -0.008) {
            surf.setPixel(x, y, GOLD.bright);
          } else if (rEff < 0.025) {
            surf.setPixel(x, y, GOLD.light);
          } else {
            surf.setPixel(x, y, GOLD.dark);
          }
          continue;
        }

        if (onStarRay || onInnerRing) {
          const worn = hash2D(x, y, 3163) > 0.22;
          surf.setPixel(x, y, worn ? (globalLight > 0.52 ? GOLD.light : GOLD.mid) : SLATE.shadowDark);
          continue;
        }

        // Corpo do medalhão de ardósia esculpida
        const medLum = globalLight + (grain - 0.5) * 0.12 - (rEff < 0.07 ? 0.15 : 0);
        let col: number;
        if (medLum > 0.72) col = SLATE.highlight;
        else if (medLum > 0.56) col = SLATE.light;
        else if (medLum > 0.42) col = SLATE.midLight;
        else col = SLATE.mid;
        surf.setPixel(x, y, col);
        continue;
      }

      // Anéis 1..4: Lajes de pedra chanfradas em disposição radial
      const segCount = ringSegments[ringIdx];
      const angShifted = (angle + ringAngleOffsets[ringIdx]) % (Math.PI * 2);
      const segFloat = (angShifted / (Math.PI * 2)) * segCount;
      const segIdx = Math.floor(segFloat);
      const segFrac = segFloat - segIdx;

      // Espessura da junta de argamassa (em coordenadas radiais e angulares)
      const radialSeamWidth = ringIdx === 4 ? 0.095 : 0.085;
      const angularSeamWidth = 0.068 / Math.max(0.45, rEff * 1.15);

      const onRingSeam = rFrac < radialSeamWidth || rFrac > 1 - radialSeamWidth * 0.65;
      const onRadialSeam = segFrac < angularSeamWidth || segFrac > 1 - angularSeamWidth;

      // 4 canais rituais cardeais (N, S, L, O) com espessura equilibrada em pixels reais nos anéis 1..3
      const absPxX = Math.abs(x - cx);
      const absPxY = Math.abs(y - topCy);
      const onNSChannel = ringIdx >= 1 && ringIdx <= 3 && absPxX <= 2.1 && absPxY > 13;
      const onEWChannel = ringIdx >= 1 && ringIdx <= 3 && absPxY <= 1.7 && absPxX > 23;

      if (onNSChannel || onEWChannel) {
        const inGoldCore = (onNSChannel && absPxX <= 1.05) || (onEWChannel && absPxY <= 0.85);
        if (inGoldCore) {
          const goldHint = hash2D(x, y, 3191) > 0.25;
          surf.setPixel(x, y, goldHint ? (globalLight > 0.52 ? GOLD.light : GOLD.mid) : SLATE.shadowDark);
        } else {
          surf.setPixel(x, y, SLATE.outline);
        }
        continue;
      }

      if (onRingSeam || onRadialSeam) {
        // Junta escura entre lajes com musgo ocasional nos cantos
        const mossSeed = hash2D(segIdx + ringIdx * 31, ringIdx * 17, 3203);
        const cornerBoost = onRingSeam && onRadialSeam ? 0.26 : 0;
        if (mossSeed + cornerBoost > 0.72 && grain < 0.7) {
          surf.setPixel(x, y, grain < 0.34 ? MOSS.dark : MOSS.mid);
        } else {
          surf.setPixel(x, y, SLATE.outline);
        }
        continue;
      }

      // Chanfros individuais de cada laje (iluminação direcional topo-esquerda)
      const nearInner = rFrac < radialSeamWidth + 0.14;
      const nearOuter = rFrac > 1 - radialSeamWidth * 0.65 - 0.13;
      const nearSegStart = segFrac < angularSeamWidth + 0.11;
      const nearSegEnd = segFrac > 1 - angularSeamWidth - 0.11;

      const slabTone = (hash2D(segIdx, ringIdx, 3221) - 0.5) * 0.24;
      let lum = globalLight + slabTone + (grain - 0.5) * 0.14;

      // Direção normal da borda da laje para aplicar luz de chanfro coerente com topo-esquerda
      const cosA = Math.cos(angle);
      const sinA = Math.sin(angle);
      // Vetor radial apontando para fora é (cosA, sinA); luz vem de (-0.65, -0.76)
      const outerLit = -cosA * 0.65 - sinA * 0.76;
      const tanLit = sinA * 0.65 - cosA * 0.76;

      if (nearOuter) lum += outerLit > 0 ? 0.22 : -0.22;
      if (nearInner) lum += outerLit < 0 ? 0.2 : -0.18;
      if (nearSegStart) lum += tanLit > 0 ? 0.16 : -0.15;
      if (nearSegEnd) lum += tanLit < 0 ? 0.16 : -0.15;

      // Destaque especial na borda externa chanfrada superior-esquerda do tampo
      if (ringIdx === 4 && rFrac > 0.74 && outerLit > 0.1) {
        lum += 0.2;
      }

      // Runas antigas gravadas no anel 2 (r ∈ [0.43, 0.64]) no centro de cada laje
      if (
        ringIdx === 2 &&
        rFrac > 0.28 &&
        rFrac < 0.72 &&
        segFrac > 0.26 &&
        segFrac < 0.74
      ) {
        const u = Math.floor(((segFrac - 0.26) / 0.48) * 5);
        const v = Math.floor(((rFrac - 0.28) / 0.44) * 5);
        const glyphType = segIdx % 4;
        const isGlyph =
          glyphType === 0
            ? u === 2 || (v === 1 && u >= 1 && u <= 3) || (v === 3 && (u === 1 || u === 3))
            : glyphType === 1
              ? ((u === 1 || u === 3) && v >= 1 && v <= 3) || (v === 2 && u === 2) || (v === 0 && u === 2)
              : glyphType === 2
                ? Math.abs(u - 2) + Math.abs(v - 2) === 2 || (u === 2 && v === 2)
                : (v === 1 && u >= 1 && u <= 3) || (v === 3 && u >= 1 && u <= 3) || u === 2;
        if (isGlyph) {
          const intact = hash2D(segIdx, u * 7 + v, 3251) > 0.22;
          if (intact) {
            surf.setPixel(x, y, globalLight > 0.5 ? GOLD.light : GOLD.mid);
            continue;
          } else {
            surf.setPixel(x, y, SLATE.shadowDark);
            continue;
          }
        }
      }

      // Converte luminosidade em paleta de ardósia lunar
      let col: number;
      if (lum > 0.82) col = SLATE.specular;
      else if (lum > 0.68) col = SLATE.highlight;
      else if (lum > 0.55) col = SLATE.light;
      else if (lum > 0.42) col = SLATE.midLight;
      else if (lum > 0.29) col = SLATE.mid;
      else if (lum > 0.17) col = SLATE.midDark;
      else col = SLATE.shadow;

      // Manchas orgânicas de musgo rastejando pelas bordas das lajes externas
      const mossRegion = hash2D(Math.floor(x / 6), Math.floor(y / 5), 3271);
      if (ringIdx >= 3 && mossRegion > 0.72 && (nearOuter || nearInner || nearSegStart)) {
        if (grain < 0.62) {
          col = grain < 0.25 ? MOSS.dark : grain < 0.48 ? MOSS.mid : MOSS.light;
        }
      }

      surf.setPixel(x, y, col);
    }
  }

  // 4. Rachaduras antigas atravessando algumas lajes do altar
  drawStoneCrack(surf, 56, 36, 0.85, 0.55, 22, 3301);
  drawStoneCrack(surf, 168, 44, -0.75, 0.6, 20, 3313);
  drawStoneCrack(surf, 148, 92, 0.8, 0.45, 24, 3329);
  drawStoneCrack(surf, 68, 96, -0.8, 0.35, 19, 3343);

  // 5. Detalhes vivos de acabamento: tufos de musgo e pedrinhas lascadas ao redor do aro
  const altarGrassPal = { root: MOSS.deep, mid: MOSS.mid, tip: MOSS.tip };
  drawGrassTuft(surf, 20, 95, 0, altarGrassPal);
  drawGrassTuft(surf, 31, 110, 1, altarGrassPal);
  drawGrassTuft(surf, 198, 108, 0, altarGrassPal);
  drawGrassTuft(surf, 207, 94, 2, altarGrassPal);
  drawGrassTuft(surf, 104, 146, 2, altarGrassPal);
  drawGrassTuft(surf, 152, 140, 0, altarGrassPal);
  drawRubbleChunk(surf, 16, 101, 8, 5, 3359);
  drawRubbleChunk(surf, 200, 100, 9, 5, 3371);
  drawRubbleChunk(surf, 178, 130, 7, 4, 3389);
}

// ============================================================================
// 2. COLUNAS QUEBRADAS CANELADAS (`col_l`, `col_r` 72x133 e `col_s` 65x90)
// ============================================================================

/**
 * Desenha um fuste cilíndrico canelado clássico com luz lunar topo-esquerda,
 * caneluras verticais côncavas, filetes iluminados e corte/fratura superior opcional.
 */
function drawFlutedShaft(
  surf: PixelSurface,
  cx: number,
  halfW: number,
  yTopFn: (x: number) => number,
  yBot: number,
  crackYFn: ((x: number) => number) | null,
  seed: number
): void {
  const x0 = Math.round(cx - halfW);
  const x1 = Math.round(cx + halfW);
  const flutes = 5;

  for (let x = x0; x <= x1; x++) {
    const nx = (x - cx) / halfW; // -1..1
    const yStart = Math.round(yTopFn(x));
    const crackY = crackYFn ? Math.round(crackYFn(x)) : -999;

    // Forma cilíndrica + perfil de caneluras (sulcos côncavos alternando com arestas vivas)
    const cylBase = clamp(0.62 - nx * 0.42, 0.08, 0.96);
    const flutePos = ((nx + 1) * 0.5) * flutes;
    const fluteFrac = flutePos - Math.floor(flutePos);
    // Aresta entre caneluras fica próxima a 0 / 1; sulco côncavo no meio
    const isRidge = fluteFrac < 0.16 || fluteFrac > 0.84;
    const grooveShade = Math.sin(fluteFrac * Math.PI); // 0 nas arestas, 1 no centro do sulco
    // Dentro da canelura côncava, o lado direito do sulco pega luz vinda da esquerda
    const grooveDirectional = (fluteFrac - 0.5) * 0.34;

    for (let y = yStart; y <= yBot; y++) {
      if (y < 0 || y >= surf.h) continue;
      const grain = hash2D(x, y, seed + 17);

      // Contorno externo esquerdo/direito do fuste
      if (x === x0 || x === x1) {
        surf.setPixel(x, y, SLATE.outline);
        continue;
      }

      // Fratura diagonal atravessando o fuste (com fenda escura + borda inferior iluminada)
      if (crackY > 0) {
        if (y === crackY || y === crackY + 1) {
          surf.setPixel(x, y, SLATE.outline);
          continue;
        }
        if (y === crackY + 2 && nx < 0.65) {
          surf.setPixel(x, y, SLATE.highlight);
          continue;
        }
        if (y === crackY - 1) {
          surf.setPixel(x, y, SLATE.shadowDark);
          continue;
        }
      }

      // Tambor inferior (abaixo da fratura) ligeiramente mais desgastado e liso no centro
      const belowCrack = crackY > 0 && y > crackY + 2;
      let lum = cylBase + (grain - 0.5) * 0.1;

      if (belowCrack) {
        // Caneluras parcialmente erodidas no tambor inferior
        lum += isRidge ? 0.08 : -grooveShade * 0.14 + grooveDirectional * 0.5;
        // Sombra de contato próxima ao pedestal
        if (yBot - y < 5) lum -= (5 - (yBot - y)) * 0.05;
      } else {
        // Caneluras profundas e nítidas no tambor superior
        if (isRidge) {
          lum += 0.18;
        } else {
          lum += -grooveShade * 0.24 + grooveDirectional;
        }
      }

      // Escurecimento de oclusão logo abaixo do capitel / topo
      if (y - yStart < 4 && crackY > 0) {
        lum -= (4 - (y - yStart)) * 0.07;
      }

      let col: number;
      if (lum > 0.84) col = SLATE.specular;
      else if (lum > 0.7) col = SLATE.highlight;
      else if (lum > 0.56) col = SLATE.light;
      else if (lum > 0.43) col = SLATE.midLight;
      else if (lum > 0.3) col = SLATE.mid;
      else if (lum > 0.18) col = SLATE.midDark;
      else col = SLATE.shadow;

      // Musgo sutil acumulado junto à fenda ou base do fuste
      if (
        (crackY > 0 && Math.abs(y - crackY) <= 3 && hash2D(x, y, seed + 53) > 0.78) ||
        (yBot - y <= 4 && hash2D(x, y, seed + 71) > 0.66)
      ) {
        col = grain < 0.4 ? MOSS.dark : MOSS.mid;
      }

      surf.setPixel(x, y, col);
    }
  }
}

/**
 * Desenha o pedestal escalonado clássico (plinto duplo + base moldurada em toro duplo).
 */
function drawColumnPlinth(
  surf: PixelSurface,
  cx: number,
  baseBottomY: number,
  plinthW: number,
  seed: number
): void {
  // Sombra de contato no chão
  drawSoftEllipseShadow(surf, cx + 1, baseBottomY + 1, plinthW * 0.58, 7.5, 140);

  // Degrau inferior do plinto (bloco largo chanfrado)
  const w1 = plinthW;
  const x1 = Math.round(cx - w1 * 0.5);
  drawBeveledStone(surf, x1, baseBottomY - 9, w1, 10, SLATE_STONE_PAL, {
    rounded: false,
    crack: true,
    moss: 0.52,
    seed: seed + 11,
  });
  // Junta central sutil de alvenaria no plinto inferior
  const seamX = Math.round(cx + (hash2D(seed, 5, 4001) > 0.5 ? 4 : -5));
  for (let dy = 2; dy < 8; dy++) {
    surf.setPixel(seamX, baseBottomY - 9 + dy, SLATE.shadowDark);
  }

  // Segundo degrau do plinto
  const w2 = plinthW - 8;
  const x2 = Math.round(cx - w2 * 0.5);
  drawBeveledStone(surf, x2, baseBottomY - 15, w2, 7, SLATE_STONE_PAL, {
    rounded: false,
    moss: 0.35,
    toneShift: 1,
    seed: seed + 29,
  });

  // Moldura ática arredondada (toro inferior + escócia + toro superior)
  const w3 = plinthW - 14;
  const x3 = Math.round(cx - w3 * 0.5);
  drawBeveledStone(surf, x3, baseBottomY - 20, w3, 6, SLATE_STONE_PAL, {
    rounded: true,
    moss: 0.2,
    toneShift: 1,
    seed: seed + 47,
  });
  // Friso fino sombreado no meio da moldura
  for (let x = x3 + 2; x < x3 + w3 - 2; x++) {
    surf.setPixel(x, baseBottomY - 18, SLATE.shadow);
  }
}

/**
 * Desenha uma coluna alta quebrada (72x133 art px) com capitel moldurado,
 * friso dourado desgastado e fragmento quebrado de arquitrave voltado para a esquerda (`dir = -1`)
 * ou direita (`dir = 1`).
 */
function drawTallRuinsColumn(
  surf: PixelSurface,
  w: number,
  h: number,
  dir: -1 | 1,
  variant: 0 | 1
): void {
  const seed = (dir === -1 ? 4100 : 4500) + variant * 173;
  // Desloca ligeiramente o eixo da coluna para dar espaço ao fragmento de arquitrave quebrada
  const cx = dir === -1 ? 41 : 31;
  const baseBottomY = h - 7; // 126
  const plinthW = 46;

  // 1. Pedestal escalonado clássico
  drawColumnPlinth(surf, cx, baseBottomY, plinthW, seed);

  // 2. Fuste cilíndrico canelado com fratura diagonal
  const shaftHalfW = 12;
  const shaftTopY = 39;
  const shaftBotY = baseBottomY - 20; // 106
  const crackBaseY = variant === 0 ? 79 : 73;
  const crackSlope = dir === -1 ? 0.32 : -0.32;

  drawFlutedShaft(
    surf,
    cx,
    shaftHalfW,
    () => shaftTopY,
    shaftBotY,
    (x) => crackBaseY + (x - cx) * crackSlope + Math.sin(x * 0.45 + variant) * 1.4,
    seed + 31
  );

  // 3. Colarinho decorativo (astrágalo) com filete dourado antigo desgastado
  const collarW = 28;
  const collarX = Math.round(cx - collarW * 0.5);
  drawBeveledStone(surf, collarX, shaftTopY - 4, collarW, 5, SLATE_STONE_PAL, {
    rounded: false,
    seed: seed + 61,
  });
  for (let x = collarX + 2; x < collarX + collarW - 2; x++) {
    const intact = hash2D(x, shaftTopY, seed + 67) > 0.25;
    if (intact) {
      const bright = x < cx;
      surf.setPixel(x, shaftTopY - 2, bright ? GOLD.light : GOLD.mid);
    }
  }

  // 4. Capitel clássico moldurado (equino escalonado + ábaco largo)
  const capW1 = 34;
  const capX1 = Math.round(cx - capW1 * 0.5);
  drawBeveledStone(surf, capX1, shaftTopY - 10, capW1, 7, SLATE_STONE_PAL, {
    rounded: false,
    moss: 0.22,
    seed: seed + 79,
  });
  // Dentículos esculpidos no equino
  for (let x = capX1 + 3; x < capX1 + capW1 - 3; x += 3) {
    surf.setPixel(x, shaftTopY - 7, SLATE.shadowDark);
    surf.setPixel(x + 1, shaftTopY - 7, SLATE.highlight);
  }

  const abacusW = 44;
  const abacusX = Math.round(cx - abacusW * 0.5);
  drawBeveledStone(surf, abacusX, shaftTopY - 17, abacusW, 8, SLATE_STONE_PAL, {
    rounded: false,
    crack: true,
    moss: 0.28,
    toneShift: 1,
    seed: seed + 97,
  });
  // Sombra profunda sob o ábaco
  for (let x = capX1 + 1; x < capX1 + capW1 - 1; x++) {
    surf.setPixel(x, shaftTopY - 10, SLATE.outline);
  }

  // 5. Bloco quebrado de entablamento / coroa no topo do capitel (silhueta irregular de ruína)
  const crownTopY = variant === 0 ? 10 : 12;
  const crownBotY = shaftTopY - 17; // 22
  const crownLeft = abacusX + 3;
  const crownRight = abacusX + abacusW - 4;
  for (let x = crownLeft; x <= crownRight; x++) {
    const t = (x - crownLeft) / Math.max(1, crownRight - crownLeft);
    // Perfil quebrado inclinado/escalonado
    const jagged =
      Math.round(
        (dir === -1 ? (1 - t) * 5 : t * 5) +
          Math.sin(t * Math.PI * 3 + variant * 2.1) * 2.2 +
          (hash2D(x, 1, seed + 109) - 0.5) * 1.4
      );
    const yStart = clamp(crownTopY + jagged, 7, crownBotY - 3);
    for (let y = yStart; y <= crownBotY; y++) {
      if (x === crownLeft || x === crownRight || y === yStart || y === crownBotY) {
        surf.setPixel(x, y, SLATE.outline);
        continue;
      }
      const grain = hash2D(x, y, seed + 113);
      let lum = 0.68 - t * 0.34 - ((y - yStart) / 14) * 0.2 + (grain - 0.5) * 0.14;
      if (y === yStart + 1 || y === yStart + 2) lum += 0.24;
      if (x === crownLeft + 1) lum += 0.16;
      if (x === crownRight - 1) lum -= 0.18;

      let col: number;
      if (lum > 0.8) col = SLATE.specular;
      else if (lum > 0.64) col = SLATE.highlight;
      else if (lum > 0.48) col = SLATE.light;
      else if (lum > 0.34) col = SLATE.midLight;
      else col = SLATE.mid;

      // Musgo coroado nas frestas do topo quebrado
      if (y <= yStart + 2 && hash2D(Math.floor(x / 3), y, seed + 127) > 0.58) {
        col = grain < 0.45 ? MOSS.mid : MOSS.light;
      }
      surf.setPixel(x, y, col);
    }
  }

  // 6. Fragmento quebrado de arquitrave/cornija clássica projetando-se para o lado externo (`dir`)
  const beamY0 = shaftTopY - 16; // 23 (alinhado ao topo do ábaco)
  const beamH = 12;
  const beamStart = dir === -1 ? 4 : abacusX + abacusW - 3;
  const beamEnd = dir === -1 ? abacusX + 3 : w - 5;
  const beamSpan = Math.max(1, beamEnd - beamStart);

  for (let y = beamY0; y <= beamY0 + beamH; y++) {
    const dy = y - beamY0;
    // Corte escalonado/quebrado na ponta externa: parte superior avança mais que a inferior
    const stepFrac =
      dy <= 3
        ? 1.0
        : dy <= 6
          ? 0.86 - variant * 0.08
          : dy <= 9
            ? 0.68 + variant * 0.1
            : 0.54;
    const jagged = Math.round((hash2D(dy, 13, seed + 139) - 0.5) * 2.0);
    const maxDist = Math.max(4, Math.round(beamSpan * stepFrac) + jagged);

    const rowX0 = dir === -1 ? Math.max(2, beamEnd - maxDist) : beamStart;
    const rowX1 = dir === -1 ? beamEnd : Math.min(w - 3, beamStart + maxDist);

    for (let x = rowX0; x <= rowX1; x++) {
      const isOuterEdge = (dir === -1 && x === rowX0) || (dir === 1 && x === rowX1);
      const isTopOrBot = dy === 0 || dy === beamH;
      if (isTopOrBot || isOuterEdge) {
        surf.setPixel(x, y, SLATE.outline);
        continue;
      }

      const grain = hash2D(x, y, seed + 149);
      const distFromOuter = dir === -1 ? x - rowX0 : rowX1 - x;
      let col: number;
      if (dy === 1 || dy === 2) {
        // Beiral superior da cornija banhado pelo luar
        col = grain > 0.4 ? SLATE.specular : SLATE.highlight;
      } else if (dy === 3) {
        // Sombra fina sob a moldura superior
        col = SLATE.shadowDark;
      } else if (dy >= 4 && dy <= 7) {
        // Friso central da arquitrave com discreto detalhe dourado perto do capitel
        if (dy === 5 && distFromOuter > 4 && (x % 3 === 0)) {
          col = GOLD.mid;
        } else {
          col = grain > 0.45 ? SLATE.light : SLATE.midLight;
        }
      } else if (dy === 8) {
        col = SLATE.midDark;
      } else {
        // Face inferior sombreada da viga quebrada
        col = SLATE.shadow;
      }

      // Face de pedra lascada na extremidade partida
      if (distFromOuter <= 2) {
        col = distFromOuter === 1 ? SLATE.cutBright : SLATE.cutInner;
      }
      // Musgo sutil pousado no topo da cornija quebrada
      if (dy === 1 && hash2D(Math.floor(x / 3), y, seed + 163) > 0.68) {
        col = grain > 0.5 ? MOSS.light : MOSS.mid;
      }
      surf.setPixel(x, y, col);
    }
  }

  // 7. Hera trepadeira orgânica escalando o fuste e contornando a fratura
  if (variant === 0) {
    drawIvyVine(
      surf,
      [
        [cx - 10 * dir, baseBottomY - 6],
        [cx - 8 * dir, baseBottomY - 24],
        [cx - 2 * dir, crackBaseY + 12],
        [cx + 6 * dir, crackBaseY - 4],
        [cx + 8 * dir, shaftTopY + 14],
        [cx + 3 * dir, shaftTopY + 2],
      ],
      seed + 211,
      0.78
    );
  } else {
    drawIvyVine(
      surf,
      [
        [cx + 12 * dir, baseBottomY - 5],
        [cx + 7 * dir, baseBottomY - 22],
        [cx - 4 * dir, crackBaseY + 4],
        [cx - 9 * dir, shaftTopY + 20],
      ],
      seed + 227,
      0.82
    );
    // Galho secundário pendente do capitel
    drawIvyVine(
      surf,
      [
        [cx + 10 * dir, shaftTopY - 12],
        [cx + 12 * dir, shaftTopY + 1],
        [cx + 8 * dir, shaftTopY + 12],
      ],
      seed + 241,
      0.75
    );
  }

  // 8. Escombros caídos e tufos de grama musgosa junto ao pedestal
  const grassPal = { root: MOSS.deep, mid: MOSS.mid, tip: MOSS.tip };
  if (dir === -1) {
    drawRubbleChunk(surf, 6, baseBottomY - 5, 9, 5, seed + 307);
    if (variant === 1) drawRubbleChunk(surf, 56, baseBottomY - 4, 8, 4, seed + 313);
    drawGrassTuft(surf, 16, baseBottomY, 0, grassPal);
    drawGrassTuft(surf, 62, baseBottomY - 1, 2, grassPal);
  } else {
    drawRubbleChunk(surf, w - 16, baseBottomY - 5, 9, 5, seed + 317);
    if (variant === 1) drawRubbleChunk(surf, 7, baseBottomY - 4, 8, 4, seed + 331);
    drawGrassTuft(surf, 10, baseBottomY - 1, 2, grassPal);
    drawGrassTuft(surf, w - 17, baseBottomY, 0, grassPal);
  }
}

/**
 * Desenha uma coluna/pedestal baixo quebrado (65x90 art px) com topo fraturado diagonal
 * expondo o corte interno de pedra lascada, rachadura transversal, musgo e escombros.
 */
function drawShortRuinsColumn(
  surf: PixelSurface,
  w: number,
  h: number,
  variant: 0 | 1
): void {
  const seed = 5100 + variant * 191;
  const cx = Math.floor(w * 0.5);
  const baseBottomY = h - 7; // 83
  const plinthW = 44;

  // 1. Pedestal escalonado
  drawColumnPlinth(surf, cx, baseBottomY, plinthW, seed);

  // 2. Fuste quebrado na metade com corte diagonal irregular
  const shaftHalfW = 12;
  const shaftBotY = baseBottomY - 20; // 63
  const slopeDir = variant === 0 ? 1 : -1;
  const breakMidY = variant === 0 ? 25 : 22;

  const topBreakY = (x: number): number => {
    const nx = (x - cx) / shaftHalfW; // -1..1
    const diag = nx * 5.5 * slopeDir;
    const step = Math.sin(nx * 5.2 + variant * 1.7) * 1.8;
    return breakMidY + diag + step;
  };

  drawFlutedShaft(
    surf,
    cx,
    shaftHalfW,
    topBreakY,
    shaftBotY,
    (x) => 45 - (x - cx) * 0.28 * slopeDir,
    seed + 37
  );

  // 3. Plano de fratura superior em perspectiva 3/4 (interior lascado da pedra quebrada)
  const x0 = Math.round(cx - shaftHalfW);
  const x1 = Math.round(cx + shaftHalfW);
  for (let x = x0; x <= x1; x++) {
    const nx = (x - cx) / shaftHalfW;
    const frontY = Math.round(topBreakY(x));
    const ellipseLift = Math.round(Math.sqrt(Math.max(0, 1 - nx * nx)) * 5.5);
    const backY = frontY - ellipseLift - 1;

    for (let y = backY; y <= frontY; y++) {
      if (y < 0 || y >= h) continue;
      if (x === x0 || x === x1 || y === backY || y === frontY) {
        surf.setPixel(x, y, SLATE.outline);
        continue;
      }
      const grain = hash2D(x, y, seed + 83);
      const frac = (y - backY) / Math.max(1, frontY - backY);
      // Facetas quebradas em pedra clara/fresca
      const facet = hash2D(Math.floor(x / 3), Math.floor(y / 2), seed + 89);
      let col: number;
      if (frac > 0.72) {
        col = SLATE.specular; // aresta frontal iluminada do corte
      } else if (facet > 0.62) {
        col = SLATE.cutBright;
      } else if (facet > 0.3) {
        col = SLATE.cutInner;
      } else {
        col = SLATE.mid;
      }
      // Trinca interna na face quebrada
      if (Math.abs(nx - 0.15 * slopeDir) < 0.08 && grain > 0.35) {
        col = SLATE.shadowDark;
      }
      surf.setPixel(x, y, col);
    }
  }

  // 4. Musgo e hera caindo pela borda quebrada e abraçando a base
  drawIvyVine(
    surf,
    [
      [cx + 6 * slopeDir, breakMidY + 3],
      [cx + 9 * slopeDir, breakMidY + 14],
      [cx + 5 * slopeDir, 47],
      [cx - 3 * slopeDir, 59],
    ],
    seed + 131,
    0.76
  );

  const grassPal = { root: MOSS.deep, mid: MOSS.mid, tip: MOSS.tip };
  drawRubbleChunk(surf, 6, baseBottomY - 5, 9, 5, seed + 151);
  drawRubbleChunk(surf, w - 15, baseBottomY - 4, 8, 4, seed + 163);
  drawGrassTuft(surf, 15, baseBottomY, 0, grassPal);
  drawGrassTuft(surf, w - 16, baseBottomY, 1, grassPal);
}

// ============================================================================
// 3. SAMAMBAIAS GÓTICAS DAS RUÍNAS (`map_ruins_fern_0..2`, 100x82 art px)
// ============================================================================

interface FrondConfig {
  readonly baseX: number;
  readonly baseY: number;
  readonly angle: number; // radianos (-PI/2 = cima)
  readonly length: number;
  readonly bend: number; // curvatura lateral
  readonly maxLeafW: number;
  readonly layer: 'back' | 'mid' | 'front';
}

function drawSerratedFernFrond(
  surf: PixelSurface,
  cfg: FrondConfig,
  seed: number
): void {
  const steps = Math.ceil(cfg.length * 1.4);
  const cosA = Math.cos(cfg.angle);
  const sinA = Math.sin(cfg.angle);
  const perpX = -sinA;
  const perpY = cosA;

  const colDark =
    cfg.layer === 'back' ? FERN.deep : cfg.layer === 'mid' ? FERN.midDark : FERN.mid;
  const colMid =
    cfg.layer === 'back' ? FERN.backDark : cfg.layer === 'mid' ? FERN.mid : FERN.light;
  const colBright =
    cfg.layer === 'back' ? FERN.backMid : cfg.layer === 'mid' ? FERN.light : FERN.tip;
  const colTip =
    cfg.layer === 'back' ? FERN.backMid : cfg.layer === 'mid' ? FERN.tip : FERN.highlight;

  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const dist = t * cfg.length;
    const curve = cfg.bend * t * t * cfg.length * 0.45;
    const sx = cfg.baseX + cosA * dist + perpX * curve;
    const sy = cfg.baseY + sinA * dist + perpY * curve;

    // Largura dos folíolos (pinnae) afinando na base e na ponta, com recorte emplumado de samambaia!
    const envelope = Math.sin(Math.pow(t, 0.68) * Math.PI);
    const pinnaWave = Math.abs(Math.sin(t * cfg.length * 0.95));
    const serration = 0.36 + 0.64 * Math.pow(pinnaWave, 0.75);
    const halfLeaf = Math.max(0.55, envelope * serration * cfg.maxLeafW);

    // Desenha folíolos para os dois lados da nervura central
    const rMax = Math.ceil(halfLeaf + 1);
    for (let side = -rMax; side <= rMax; side++) {
      const absS = Math.abs(side);
      if (absS > halfLeaf + 0.9) continue;

      // Leve inclinação dos folíolos para a frente ao longo da fronde
      const px = Math.round(sx + perpX * side + cosA * absS * 0.25);
      const py = Math.round(sy + perpY * side + sinA * absS * 0.25);

      if (absS > halfLeaf - 0.15) {
        // Contorno escuro nítido somente em bordas externas
        if (cfg.layer !== 'back' || absS > halfLeaf + 0.35) {
          surf.setPixel(px, py, FERN.outline);
        }
        continue;
      }

      const grain = hash2D(px, py, seed);
      let col: number;
      if (absS <= 0.6 && t < 0.78) {
        // Nervura central (ráquis) mais escura/definida
        col = cfg.layer === 'front' ? FERN.midDark : FERN.stem;
      } else if (t > 0.76) {
        col = grain > 0.4 ? colTip : colBright;
      } else if (t > 0.4) {
        // Lado voltado para cima-esquerda recebe luz lunar
        const litSide = (perpX * side + perpY * side) < 0;
        col = litSide ? (grain > 0.55 ? colTip : colBright) : colMid;
      } else {
        col = grain > 0.5 ? colMid : colDark;
      }

      surf.setPixel(px, py, col);
    }
  }
}

function drawRuinsFernCluster(
  surf: PixelSurface,
  w: number,
  h: number,
  variant: 0 | 1 | 2
): void {
  const seed = 6100 + variant * 211;
  const cx = w * 0.5 + (variant === 1 ? -2 : variant === 2 ? 2 : 0);
  const baseY = h - 10; // 72

  // 1. Sombra suave no solo e montinho de terra musgosa na base
  drawSoftEllipseShadow(surf, cx, baseY + 3, 41, 10, 145);
  for (let y = baseY - 4; y <= baseY + 4; y++) {
    for (let x = Math.round(cx - 28); x <= Math.round(cx + 28); x++) {
      const nx = (x - cx) / 27;
      const ny = (y - baseY) / 5.5;
      if (nx * nx + ny * ny > 1) continue;
      const g = hash2D(x, y, seed + 7);
      surf.setPixel(x, y, g > 0.55 ? FERN.backDark : FERN.deep);
    }
  }

  // 2. Camada de fundo (frondes grandes e arqueadas com assimetria orgânica por variante)
  const backFronds: FrondConfig[] =
    variant === 0
      ? [
          { baseX: cx - 12, baseY: baseY - 2, angle: -2.35, length: 48, bend: -0.68, maxLeafW: 7.4, layer: 'back' },
          { baseX: cx - 6, baseY: baseY - 3, angle: -1.92, length: 58, bend: -0.45, maxLeafW: 7.8, layer: 'back' },
          { baseX: cx + 1, baseY: baseY - 4, angle: -1.52, length: 61, bend: 0.32, maxLeafW: 8.0, layer: 'back' },
          { baseX: cx + 9, baseY: baseY - 3, angle: -1.12, length: 55, bend: 0.56, maxLeafW: 7.6, layer: 'back' },
          { baseX: cx + 14, baseY: baseY - 2, angle: -0.78, length: 46, bend: 0.72, maxLeafW: 7.2, layer: 'back' },
        ]
      : variant === 1
        ? [
            { baseX: cx - 13, baseY: baseY - 2, angle: -2.28, length: 52, bend: -0.74, maxLeafW: 7.6, layer: 'back' },
            { baseX: cx - 5, baseY: baseY - 4, angle: -1.78, length: 62, bend: -0.34, maxLeafW: 8.2, layer: 'back' },
            { baseX: cx + 4, baseY: baseY - 3, angle: -1.32, length: 56, bend: 0.46, maxLeafW: 7.8, layer: 'back' },
            { baseX: cx + 12, baseY: baseY - 2, angle: -0.84, length: 48, bend: 0.74, maxLeafW: 7.2, layer: 'back' },
          ]
        : [
            { baseX: cx - 14, baseY: baseY - 2, angle: -2.4, length: 47, bend: -0.72, maxLeafW: 7.4, layer: 'back' },
            { baseX: cx - 7, baseY: baseY - 3, angle: -1.98, length: 54, bend: -0.52, maxLeafW: 7.6, layer: 'back' },
            { baseX: cx, baseY: baseY - 4, angle: -1.6, length: 60, bend: -0.22, maxLeafW: 8.0, layer: 'back' },
            { baseX: cx + 7, baseY: baseY - 4, angle: -1.24, length: 60, bend: 0.42, maxLeafW: 8.0, layer: 'back' },
            { baseX: cx + 14, baseY: baseY - 2, angle: -0.74, length: 45, bend: 0.78, maxLeafW: 7.2, layer: 'back' },
          ];
  for (let i = 0; i < backFronds.length; i++) {
    drawSerratedFernFrond(surf, backFronds[i], seed + 20 + i * 13);
  }

  // 3. Camada intermediária (frondes frondosas arqueando graciosamente para fora)
  const midFronds: FrondConfig[] = [
    { baseX: cx - 16, baseY: baseY, angle: -2.56, length: 39, bend: -0.78, maxLeafW: 6.8, layer: 'mid' },
    { baseX: cx - 10, baseY: baseY - 1, angle: -2.14 + variant * 0.04, length: 50, bend: -0.56, maxLeafW: 7.2, layer: 'mid' },
    { baseX: cx - 3, baseY: baseY - 2, angle: -1.72, length: 53, bend: -0.34, maxLeafW: 7.4, layer: 'mid' },
    { baseX: cx + 4, baseY: baseY - 2, angle: -1.36, length: 52, bend: 0.38, maxLeafW: 7.4, layer: 'mid' },
    { baseX: cx + 11, baseY: baseY - 1, angle: -0.96 - variant * 0.04, length: 48, bend: 0.62, maxLeafW: 7.0, layer: 'mid' },
    { baseX: cx + 16, baseY: baseY, angle: -0.58, length: 38, bend: 0.78, maxLeafW: 6.6, layer: 'mid' },
  ];
  for (let i = 0; i < midFronds.length; i++) {
    drawSerratedFernFrond(surf, midFronds[i], seed + 120 + i * 17);
  }

  // 4. Camada frontal iluminada pelo luar (frondes mais baixas caindo em arco suave à frente)
  const frontFronds: FrondConfig[] = [
    { baseX: cx - 12, baseY: baseY + 1, angle: -2.28, length: 36, bend: -0.82, maxLeafW: 6.4, layer: 'front' },
    { baseX: cx - 4, baseY: baseY + 1, angle: -1.82, length: 40, bend: -0.48, maxLeafW: 6.6, layer: 'front' },
    { baseX: cx + 5, baseY: baseY + 1, angle: -1.28, length: 39, bend: 0.52, maxLeafW: 6.6, layer: 'front' },
    { baseX: cx + 12, baseY: baseY + 1, angle: -0.82, length: 35, bend: 0.82, maxLeafW: 6.2, layer: 'front' },
  ];
  for (let i = 0; i < frontFronds.length; i++) {
    drawSerratedFernFrond(surf, frontFronds[i], seed + 240 + i * 19);
  }

  // 5. Brotos espiralados (fiddleheads) no coração da samambaia
  const drawFiddlehead = (bx: number, by: number, dir: -1 | 1) => {
    for (let dy = 0; dy < 10; dy++) {
      surf.setPixel(bx, by - dy, FERN.light);
      surf.setPixel(bx - dir, by - dy, FERN.outline);
    }
    // Espiral no topo
    surf.setPixel(bx + dir, by - 10, FERN.highlight);
    surf.setPixel(bx + dir * 2, by - 9, FERN.tip);
    surf.setPixel(bx + dir * 2, by - 8, FERN.light);
    surf.setPixel(bx + dir, by - 8, FERN.mid);
    surf.setPixel(bx + dir, by - 11, FERN.outline);
    surf.setPixel(bx + dir * 3, by - 9, FERN.outline);
  };
  drawFiddlehead(Math.round(cx - 2), baseY - 2, -1);
  if (variant !== 1) drawFiddlehead(Math.round(cx + 4), baseY - 1, 1);

  // 6. Pedrinha antiga musgosa e discretos botões/esporos lunares pálidos
  if (variant === 0 || variant === 2) {
    drawRubbleChunk(surf, Math.round(cx + (variant === 0 ? -24 : 15)), baseY - 2, 8, 5, seed + 311);
  }
  const sporeSpots: readonly (readonly [number, number])[] =
    variant === 0
      ? [
          [cx - 18, baseY - 26],
          [cx + 6, baseY - 38],
          [cx + 21, baseY - 18],
        ]
      : variant === 1
        ? [
            [cx - 12, baseY - 34],
            [cx + 14, baseY - 28],
            [cx - 2, baseY - 20],
          ]
        : [
            [cx - 20, baseY - 19],
            [cx - 3, baseY - 40],
            [cx + 17, baseY - 24],
          ];

  for (const [sx, sy] of sporeSpots) {
    const ix = Math.round(sx);
    const iy = Math.round(sy);
    surf.setPixel(ix - 1, iy, FERN.sporeGlow);
    surf.setPixel(ix + 1, iy, FERN.sporeGlow);
    surf.setPixel(ix, iy - 1, FERN.sporeGlow);
    surf.setPixel(ix, iy + 1, FERN.sporeGlow);
    surf.setPixel(ix, iy, FERN.spore);
  }
}

/**
 * Registra todas as texturas procedurais das Ruínas Antigas de Whisper Valley.
 */
export function registerProceduralRuinsTextures(scene: Phaser.Scene): void {
  // 1. Altar circular (227x153 art px -> 680x460 world px)
  createProceduralTexture(scene, RUINS_TEXTURE_KEYS.altar, 227, 153, (ctx, w, h) => {
    const surf = new PixelSurface(ctx, w, h);
    drawRuinsAltar(surf, w, h);
    surf.commit(ctx);
  });

  // 2. Colunas altas esquerda (2 variantes, 72x133 art px -> 215x400 world px)
  createProceduralTexture(scene, RUINS_TEXTURE_KEYS.colL0, 72, 133, (ctx, w, h) => {
    const surf = new PixelSurface(ctx, w, h);
    drawTallRuinsColumn(surf, w, h, -1, 0);
    surf.commit(ctx);
  });
  createProceduralTexture(scene, RUINS_TEXTURE_KEYS.colL1, 72, 133, (ctx, w, h) => {
    const surf = new PixelSurface(ctx, w, h);
    drawTallRuinsColumn(surf, w, h, -1, 1);
    surf.commit(ctx);
  });

  // 3. Colunas altas direita (2 variantes, 72x133 art px -> 215x400 world px)
  createProceduralTexture(scene, RUINS_TEXTURE_KEYS.colR0, 72, 133, (ctx, w, h) => {
    const surf = new PixelSurface(ctx, w, h);
    drawTallRuinsColumn(surf, w, h, 1, 0);
    surf.commit(ctx);
  });
  createProceduralTexture(scene, RUINS_TEXTURE_KEYS.colR1, 72, 133, (ctx, w, h) => {
    const surf = new PixelSurface(ctx, w, h);
    drawTallRuinsColumn(surf, w, h, 1, 1);
    surf.commit(ctx);
  });

  // 4. Pedestais/colunas quebradas baixas (2 variantes, 65x90 art px -> 195x270 world px)
  createProceduralTexture(scene, RUINS_TEXTURE_KEYS.colS0, 65, 90, (ctx, w, h) => {
    const surf = new PixelSurface(ctx, w, h);
    drawShortRuinsColumn(surf, w, h, 0);
    surf.commit(ctx);
  });
  createProceduralTexture(scene, RUINS_TEXTURE_KEYS.colS1, 65, 90, (ctx, w, h) => {
    const surf = new PixelSurface(ctx, w, h);
    drawShortRuinsColumn(surf, w, h, 1);
    surf.commit(ctx);
  });

  // 5. Samambaias góticas das ruínas (3 variantes, 100x82 art px)
  const fernDefs: readonly (readonly [RuinsFernTextureKey, 0 | 1 | 2])[] = [
    [RUINS_TEXTURE_KEYS.fern0, 0],
    [RUINS_TEXTURE_KEYS.fern1, 1],
    [RUINS_TEXTURE_KEYS.fern2, 2],
  ];
  for (const [key, variant] of fernDefs) {
    createProceduralTexture(scene, key, 100, 82, (ctx, w, h) => {
      const surf = new PixelSurface(ctx, w, h);
      drawRuinsFernCluster(surf, w, h, variant);
      surf.commit(ctx);
    });
  }
}
