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
 * Gerador 100% Procedural de Poços Góticos Artesanais de Whisper Valley (escala 3x):
 * - Poço Azul (`map_well_blue`): telhado de ardósia azul-crepúsculo, alvenaria cilíndrica chanfrada,
 *   sarilho com corda de cânhamo, balde suspenso e pequena lanterna âmbar no pilar esquerdo.
 * - Poço Vermelho (`map_well_red`): telhado íngreme bordô/carmesim com frontão enxaimel e crista de ferro,
 *   corrente forjada no sarilho, hera escalando o pilar e balde apoiado na calçada de pedra.
 * - Poço de Palha (`map_well_straw`): telhado rústico de colmo/palha envelhecida em camadas com varas de amarração,
 *   franja orgânica de palha, musgo abundante, flores silvestres na base e balde inclinado.
 */

export const WELL_TEXTURE_KEYS = {
  blue: 'map_well_blue',
  red: 'map_well_red',
  straw: 'map_well_straw',
} as const;

interface WellRoofPalette {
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

const BLUE_WELL_ROOF: WellRoofPalette = {
  outline: 0x0c131d,
  deepShadow: 0x16283c,
  dark: 0x203e5c,
  mid: 0x2f5b82,
  light: 0x447ba5,
  highlight: 0x67a0c8,
  specular: 0x98cae6,
  mossDark: 0x1f3630,
  mossMid: 0x335045,
  mossLight: 0x4f715d,
};

const RED_WELL_ROOF: WellRoofPalette = {
  outline: 0x150a11,
  deepShadow: 0x2d1320,
  dark: 0x4b1e32,
  mid: 0x6b2b44,
  light: 0x8b3d59,
  highlight: 0xae5874,
  specular: 0xd0819b,
  mossDark: 0x23352f,
  mossMid: 0x384f44,
  mossLight: 0x526d5c,
};

const STRAW_WELL_ROOF: WellRoofPalette = {
  outline: 0x18130c,
  deepShadow: 0x342a1c,
  dark: 0x4f412b,
  mid: 0x6e5d3e,
  light: 0x8e7c55,
  highlight: 0xb19e70,
  specular: 0xd4c393,
  mossDark: 0x25382c,
  mossMid: 0x3c5440,
  mossLight: 0x5a7558,
};

const TIMBER = {
  outline: 0x0e0d15,
  deepShadow: 0x1b1622,
  shadow: 0x2b2333,
  midDark: 0x3c3246,
  mid: 0x4e4259,
  midLight: 0x635670,
  highlight: 0x7c6f8a,
  specular: 0x9a8ea8,
} as const;

const OAK = {
  outline: 0x120c10,
  deepShadow: 0x25171b,
  shadow: 0x392528,
  midDark: 0x503637,
  mid: 0x684846,
  midLight: 0x825e57,
  highlight: 0xa17c70,
} as const;

const IRON = {
  outline: 0x0c0e14,
  dark: 0x222733,
  mid: 0x3f485b,
  light: 0x606c82,
  spec: 0x8f9db3,
} as const;

const ROPE = {
  outline: 0x1e1811,
  shadow: 0x534532,
  mid: 0x7e6b4d,
  light: 0xa7916c,
  highlight: 0xcab68f,
} as const;

const WATER = {
  abyss: 0x091119,
  deep: 0x112230,
  mid: 0x1b374a,
  ripple: 0x366278,
  glint: 0x6da1b5,
  spec: 0xa8d4e3,
} as const;

const IVY = {
  outline: 0x0e1815,
  dark: 0x1c2e28,
  mid: 0x2f4b3e,
  light: 0x4a6d58,
  tip: 0x6c9174,
} as const;

const LANTERN = {
  glowRgb: 0xe69c42,
  deep: 0x78401c,
  warm: 0xd68e3b,
  bright: 0xf7cb6a,
  core: 0xffefb8,
} as const;

/**
 * Sombra elíptica orgânica de contato no terreno ao redor da base do poço.
 */
function drawWellGroundShadow(
  surf: PixelSurface,
  cx: number,
  cy: number,
  rx: number,
  ry: number
): void {
  const x0 = Math.floor(cx - rx - 2);
  const x1 = Math.ceil(cx + rx + 4);
  const y0 = Math.floor(cy - ry - 2);
  const y1 = Math.ceil(cy + ry + 3);
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      // Leve deslocamento para baixo-direita acompanhando a luz topo-esquerda
      const nx = (x - (cx + 2.5)) / rx;
      const ny = (y - (cy + 1.5)) / ry;
      const d = Math.hypot(nx, ny);
      if (d >= 1) continue;
      const falloff = (1 - d) * (1 - d);
      const alpha = Math.round(falloff * 145);
      if (alpha > 5) surf.setPixel(x, y, 0x080d10, alpha);
    }
  }
}

/**
 * Anel semicircular de lajes chanfradas assentando o tambor de pedra no terreno,
 * com leve umidade e tufos de grama/musgo nas junções.
 */
function drawBaseCobbleApron(
  surf: PixelSurface,
  cx: number,
  baseY: number,
  drumRx: number,
  seed: number,
  wetPuddle: boolean
): void {
  // Poça d'água rasa opcional derramada ao lado das lajes
  if (wetPuddle) {
    const px = cx + 22;
    const py = baseY + 4;
    for (let dy = -3; dy <= 3; dy++) {
      for (let dx = -8; dx <= 8; dx++) {
        const d = Math.hypot(dx / 8, dy / 3);
        if (d >= 1) continue;
        if (d > 0.82) {
          surf.setPixel(px + dx, py + dy, WATER.abyss, 140);
        } else {
          const isGlint = dy === -1 && dx >= -3 && dx <= 1;
          surf.setPixel(px + dx, py + dy, isGlint ? WATER.glint : WATER.mid, 175);
        }
      }
    }
  }

  const stoneCount = 11;
  for (let i = 0; i < stoneCount; i++) {
    // Arco frontal contínuo envolvendo a base do tambor de pedra sem falhas
    const angle = Math.PI * (0.06 + (i / (stoneCount - 1)) * 0.88);
    const sx = Math.round(cx - Math.cos(angle) * (drumRx + 1.5));
    const sy = Math.round(baseY - 4 + Math.sin(angle) * 9.5);
    const sw = 9 + Math.floor(hash2D(i, 1, seed + 11) * 4);
    const sh = 6 + Math.floor(hash2D(i, 2, seed + 23) * 2);
    drawBeveledStone(surf, sx - Math.floor(sw / 2), sy - Math.floor(sh / 2), sw, sh, WHISPER_STONE_PALETTE, {
      rounded: true,
      moss: 0.48 + hash2D(i, 3, seed + 37) * 0.28,
      crack: hash2D(i, 4, seed + 53) > 0.74,
      toneShift: (hash2D(i, 5, seed + 71) - 0.5) * 0.42 - 0.16,
      seed: seed + i * 43,
    });
  }
}

/**
 * Tambor cilíndrico de alvenaria de pedra chanfrada em perspectiva 3/4:
 * - 4 fiadas curvas de blocos individuais com sombreamento cilíndrico (luz topo-esquerda, sombra direita)
 * - Argamassa nítida, micro-rachaduras, respingos úmidos e musgo rastejando da base
 * - Anel superior saliente (coping) em aduelas radiais + boca escura com água cintilante!
 */
function drawStoneWellDrum(
  surf: PixelSurface,
  opts: {
    readonly cx: number;
    readonly rimY: number;
    readonly drumH: number;
    readonly drumRx: number;
    readonly drumRy: number;
    readonly mossBias: number;
    readonly seed: number;
  }
): void {
  const { cx, rimY, drumH, drumRx, drumRy, mossBias, seed } = opts;
  const pal = WHISPER_STONE_PALETTE;
  const courses = 4;
  const courseH = drumH / courses;

  // 1. Corpo cilíndrico de alvenaria de pedra (da altura da borda até a base curva)
  for (let dy = 0; dy <= drumH + Math.ceil(drumRy); dy++) {
    for (let dx = -drumRx; dx <= drumRx; dx++) {
      const nx = dx / drumRx;
      if (Math.abs(nx) > 1) continue;
      const curveDrop = Math.sqrt(Math.max(0, 1 - nx * nx)) * drumRy;
      const minY = Math.round(curveDrop * 0.45);
      const maxY = Math.round(drumH + curveDrop);
      if (dy < minY || dy > maxY) continue;

      const px = cx + dx;
      const py = rimY + dy;

      const isSideOutline = Math.abs(dx) >= drumRx - 1;
      const isBottomOutline = dy >= maxY - 1;
      if (isSideOutline || isBottomOutline) {
        surf.setPixel(px, py, pal.outline);
        continue;
      }

      // Coordenada cilíndrica ao longo da curva da fiada
      const courseY = dy - curveDrop;
      const courseIdx = Math.max(0, Math.min(courses - 1, Math.floor(courseY / courseH)));
      const localY = courseY - courseIdx * courseH;

      // Ângulo horizontal no cilindro (-PI/2 .. +PI/2) para dividir pedras com escorço real!
      const theta = Math.asin(Math.max(-1, Math.min(1, nx))); // -1.57 .. +1.57
      const blocksPerArc = 6;
      const stagger = (courseIdx % 2) * 0.5;
      const blockCoord = ((theta / Math.PI) + 0.5) * blocksPerArc + stagger;
      const blockIdx = Math.floor(blockCoord);
      const blockU = blockCoord - blockIdx; // 0..1 dentro da pedra
      const blockV = localY / courseH; // 0..1 verticalmente dentro da fiada

      const blockTone = (hash2D(blockIdx, courseIdx, seed + 17) - 0.5) * 0.28;
      const grain = hash2D(px, py, seed + 59);
      const crackSeed = hash2D(blockIdx, courseIdx, seed + 97);

      // Juntas horizontais e verticais (argamassa escura)
      const isHorizJoint = localY < 1.15 && courseIdx > 0;
      const seamWidth = 0.085 + Math.abs(nx) * 0.05;
      const isVertJoint = blockU < seamWidth || blockU > 1 - seamWidth * 0.45;

      // Iluminação cilíndrica: luz forte vinda da esquerda (-0.65), sombra na direita (+0.85)
      const cylLight = Math.cos(theta + 0.52); // pico em theta = -0.52 (esquerda-frente)
      // Sombra projetada pelo anel saliente (coping) no topo da 1ª fiada
      const overhangShade = courseY < 2.6 ? -0.38 : courseY < 4.5 ? -0.16 : 0;

      let col: number;
      if (isHorizJoint || isVertJoint) {
        col = cylLight > 0.35 && grain > 0.55 ? pal.shadow : pal.outline;
      } else {
        // Chanfros individuais por pedra (topo e esquerda iluminados, base e direita sombreados)
        const isTopBevel = blockV >= 0.14 && blockV < 0.32;
        const isBotBevel = blockV > 0.80;
        const isLeftBevel = blockU >= seamWidth && blockU < seamWidth + 0.14;
        const isRightBevel = blockU > 0.84;

        let lum = 0.44 + cylLight * 0.34 + blockTone + overhangShade + (grain - 0.5) * 0.12;
        if (isTopBevel) lum += 0.18;
        if (isLeftBevel && nx < 0.45) lum += 0.11;
        if (isBotBevel) lum -= 0.17;
        if (isRightBevel) lum -= 0.12;

        // Micro-rachadura vertical ocasional em pedras mais velhas
        if (
          crackSeed > 0.78 &&
          Math.abs(blockU - 0.52) < 0.06 &&
          blockV > 0.25 &&
          blockV < 0.78
        ) {
          col = pal.outline;
        } else if (lum > 0.84) {
          col = pal.specular;
        } else if (lum > 0.68) {
          col = pal.highlight;
        } else if (lum > 0.52) {
          col = pal.midLight;
        } else if (lum > 0.36) {
          col = pal.mid;
        } else if (lum > 0.22) {
          col = pal.midDark;
        } else {
          col = pal.shadow;
        }

        // Musgo úmido subindo da base e pelas frestas sombreadas
        const distFromBot = maxY - dy;
        const mossCluster = hash2D(Math.floor(px / 4), Math.floor(py / 3), seed + 173);
        const mossChance =
          (distFromBot < 9 ? (1 - distFromBot / 9) * (0.68 + mossBias * 0.35) : 0) +
          (courseY < 5 && nx < 0.2 ? mossBias * 0.32 : 0);
        if (mossChance > 0.12 && mossCluster > 0.42 && grain < mossChance) {
          col =
            isTopBevel || cylLight > 0.55
              ? pal.mossLight
              : pal.mossDark;
        }
      }

      surf.setPixel(px, py, col);
    }
  }

  // 2. Anel superior saliente (coping stone rim) + boca escura do poço com água reflexiva!
  const outerRx = drumRx + 3;
  const outerRy = drumRy + 1.4;
  const innerRx = drumRx - 6.5;
  const innerRy = drumRy - 3.0;
  const lipThickness = 4;

  // 2a. Borda vertical frontal do coping (dá espessura de pedra maciça à boca do poço)
  for (let dy = 0; dy <= lipThickness; dy++) {
    for (let dx = -outerRx; dx <= outerRx; dx++) {
      const nx = dx / outerRx;
      if (Math.abs(nx) > 1) continue;
      const frontArcY = Math.round(rimY + Math.sqrt(Math.max(0, 1 - nx * nx)) * outerRy);
      const py = frontArcY + dy;
      const px = cx + dx;

      const theta = Math.asin(Math.max(-1, Math.min(1, nx)));
      const cylLight = Math.cos(theta + 0.5);
      const slabCoord = ((theta / Math.PI) + 0.5) * 8;
      const isSlabSeam = (slabCoord - Math.floor(slabCoord)) < 0.08;

      let col: number;
      if (dy === lipThickness || Math.abs(dx) >= outerRx - 1) {
        col = pal.outline;
      } else if (isSlabSeam) {
        col = pal.outline;
      } else if (dy === 0) {
        col = cylLight > 0.4 ? pal.highlight : pal.mid;
      } else if (dy === lipThickness - 1) {
        col = cylLight > 0.3 ? pal.midDark : pal.shadow;
      } else {
        col = cylLight > 0.55 ? pal.midLight : cylLight > 0.1 ? pal.mid : pal.midDark;
      }
      surf.setPixel(px, py, col);
    }
  }

  // 2b. Face superior elíptica do coping (pedras radiais chanfradas) + interior do poço
  for (let dy = -Math.ceil(outerRy) - 1; dy <= Math.ceil(outerRy) + 1; dy++) {
    for (let dx = -outerRx - 1; dx <= outerRx + 1; dx++) {
      const px = cx + dx;
      const py = rimY + dy;
      const dOuter = Math.hypot(dx / outerRx, dy / outerRy);
      if (dOuter > 1.03) continue;

      const dInner = Math.hypot(dx / innerRx, (dy - 0.5) / innerRy);

      if (dInner < 1.0) {
        // INTERIOR DO POÇO: parede molhada no fundo + espelho d'água escuro com reflexo de luar!
        if (dInner > 0.87) {
          surf.setPixel(px, py, pal.outline);
          continue;
        }
        // Parede de pedra interna molhada na parte superior da abertura
        const innerShaftDepth = (dy + innerRy) / (innerRy * 2);
        if (innerShaftDepth < 0.42) {
          const brickSeam = (Math.floor(dx / 5) + Math.floor(dy / 2)) % 2 === 0;
          const darkStone =
            innerShaftDepth < 0.22
              ? brickSeam
                ? pal.shadow
                : pal.midDark
              : WATER.deep;
          surf.setPixel(px, py, darkStone);
        } else {
          // Superfície escura da água com ondulações frias de luar
          const waterDist = Math.hypot((dx + 2) / (innerRx * 0.78), (dy - 2.2) / (innerRy * 0.52));
          const wave = Math.sin(waterDist * 8.5 + dx * 0.25);
          const grain = hash2D(px, py, seed + 313);
          let col: number;
          if (waterDist < 0.38 && wave > 0.42 && dy >= 1) {
            col = grain > 0.65 ? WATER.spec : WATER.glint;
          } else if (waterDist < 0.72 && wave > 0.52) {
            col = WATER.ripple;
          } else if (waterDist < 0.85) {
            col = WATER.mid;
          } else if (innerShaftDepth > 0.72) {
            col = WATER.deep;
          } else {
            col = WATER.abyss;
          }
          surf.setPixel(px, py, col);
        }
        continue;
      }

      // Contorno externo/interno da borda superior de pedra
      if (dOuter > 0.92 || dInner < 1.09) {
        surf.setPixel(px, py, pal.outline);
        continue;
      }

      // Pedras radiais do topo do anel (coping slabs)
      const angle = Math.atan2(dy / outerRy, dx / outerRx); // -PI..PI
      const radSlabs = 14;
      const normA = ((angle + Math.PI) / (Math.PI * 2)) * radSlabs;
      const slabIdx = Math.floor(normA);
      const fracA = normA - slabIdx;
      const isRadialJoint = fracA < 0.085;
      const slabVar = (hash2D(slabIdx, 7, seed + 221) - 0.5) * 0.2;
      const grain = hash2D(px, py, seed + 257);

      // Luz topo-esquerda sobre o topo plano das pedras
      const topLight = 0.66 - (dx / outerRx) * 0.24 - (dy / outerRy) * 0.14 + slabVar + (grain - 0.5) * 0.1;

      let col: number;
      if (isRadialJoint) {
        col = pal.shadow;
      } else if (dOuter < 0.85 && dInner > 1.18 && topLight > 0.74) {
        col = pal.specular;
      } else if (topLight > 0.58) {
        col = pal.highlight;
      } else if (topLight > 0.42) {
        col = pal.midLight;
      } else {
        col = pal.mid;
      }

      // Musgo sutil pousado nas juntas do anel superior
      if (mossBias > 0.25 && isRadialJoint && grain < mossBias * 0.55) {
        col = pal.mossLight;
      }

      surf.setPixel(px, py, col);
    }
  }
}

/**
 * Pilar vertical de carvalho gótico com sapata de ferro forjado apoiada na borda de pedra.
 */
function drawSupportPost(
  surf: PixelSurface,
  x0: number,
  yTop: number,
  yBot: number,
  w: number,
  isLeft: boolean,
  seed: number
): void {
  // Sombra sutil do pilar sobre a pedra
  for (let sy = yBot; sy <= yBot + 2; sy++) {
    for (let sx = x0; sx <= x0 + w + 2; sx++) {
      surf.setPixel(sx, sy, 0x0a0d12, 115);
    }
  }

  for (let y = yTop; y <= yBot; y++) {
    for (let dx = 0; dx < w; dx++) {
      const px = x0 + dx;
      const isBorder = dx === 0 || dx === w - 1 || y === yTop || y === yBot;
      const grain = hash2D(px, Math.floor(y / 3), seed + 17);
      let col: number;
      if (isBorder) {
        col = TIMBER.outline;
      } else if (y > yBot - 5) {
        // Sapata de ferro forjado fixando o pilar no anel de pedra
        col = dx === 1 ? IRON.spec : dx === w - 2 ? IRON.dark : IRON.mid;
      } else if (dx === 1) {
        col = isLeft ? (grain > 0.45 ? TIMBER.specular : TIMBER.highlight) : TIMBER.midLight;
      } else if (dx === w - 2) {
        col = isLeft ? TIMBER.midDark : TIMBER.deepShadow;
      } else {
        col = isLeft
          ? grain > 0.55
            ? TIMBER.midLight
            : TIMBER.mid
          : grain > 0.6
            ? TIMBER.midDark
            : TIMBER.shadow;
      }
      surf.setPixel(px, y, col);
    }
  }

  // Rebite de ferro na sapata
  surf.setPixel(x0 + Math.floor(w / 2), yBot - 2, IRON.spec);
}

/**
 * Viga travessa superior (lintel) e forro sombreado sob o beiral unindo os dois pilares.
 */
function drawRoofTieBeam(
  surf: PixelSurface,
  leftPostX: number,
  rightPostX: number,
  postW: number,
  yTop: number
): void {
  const x0 = leftPostX;
  const x1 = rightPostX + postW - 1;
  // Forro profundo sombreado do interior do telhado entre os pilares
  for (let dy = -2; dy <= 1; dy++) {
    for (let x = x0 + 1; x < x1; x++) {
      surf.setPixel(x, yTop + dy, TIMBER.deepShadow);
    }
  }
  // Viga horizontal de amarração com contorno e rebites nos cantos
  for (let dy = 0; dy < 4; dy++) {
    for (let x = x0; x <= x1; x++) {
      const isB = dy === 0 || dy === 3 || x === x0 || x === x1;
      const col = isB
        ? TIMBER.outline
        : dy === 1
          ? TIMBER.midLight
          : TIMBER.shadow;
      surf.setPixel(x, yTop + dy, col);
    }
  }
  // Rebites de encaixe nos dois pilares
  surf.setPixel(leftPostX + Math.floor(postW / 2), yTop + 1, IRON.spec);
  surf.setPixel(rightPostX + Math.floor(postW / 2), yTop + 1, IRON.light);
}

/**
 * Mão-francesa diagonal conectando cada pilar ao beiral do telhado.
 */
function drawKneeBrace(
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
    surf.setPixel(cx, cy - 1, TIMBER.outline);
    surf.setPixel(cx, cy, TIMBER.midLight);
    surf.setPixel(cx, cy + 1, TIMBER.shadow);
    surf.setPixel(cx, cy + 2, TIMBER.outline);
  }
}

/**
 * Sarilho de madeira com aros de ferro, manivela forjada à direita e corda (ou corrente) enrolada descendo ao poço.
 */
function drawWindlassAndRope(
  surf: PixelSurface,
  opts: {
    readonly leftPostX: number;
    readonly rightPostX: number;
    readonly postW: number;
    readonly axleY: number;
    readonly ropeBottomY: number;
    readonly useChain: boolean;
    readonly seed: number;
  }
): void {
  const { leftPostX, rightPostX, postW, axleY, ropeBottomY, useChain, seed } = opts;
  const rollerL = leftPostX + postW - 1;
  const rollerR = rightPostX;
  const cx = Math.round((rollerL + rollerR) / 2);

  // 1. Eixo / cilindro principal do sarilho (5px de altura)
  for (let x = rollerL; x <= rollerR; x++) {
    const isIronCollar = x <= rollerL + 2 || x >= rollerR - 2;
    const isCoilZone = Math.abs(x - cx) <= 6;

    for (let dy = -2; dy <= 2; dy++) {
      const y = axleY + dy;
      const isEdge = dy === -2 || dy === 2;
      let col: number;

      if (isEdge) {
        col = isCoilZone && !useChain ? ROPE.outline : TIMBER.outline;
      } else if (isIronCollar) {
        col = dy === -1 ? IRON.spec : dy === 0 ? IRON.mid : IRON.dark;
      } else if (isCoilZone) {
        if (useChain) {
          // Elo de corrente metálica enrolada
          const link = (x + dy) % 3 === 0;
          col = link ? IRON.spec : dy === -1 ? IRON.light : IRON.dark;
        } else {
          // Voltas diagonais de corda de cânhamo enrolada
          const strand = ((x * 2 + dy) % 4 + 4) % 4;
          col =
            dy === -1
              ? strand < 2
                ? ROPE.highlight
                : ROPE.light
              : dy === 0
                ? strand < 2
                  ? ROPE.light
                  : ROPE.mid
                : ROPE.shadow;
        }
      } else {
        const grain = hash2D(Math.floor(x / 3), y, seed + 41);
        col =
          dy === -1
            ? grain > 0.5
              ? OAK.highlight
              : OAK.midLight
            : dy === 0
              ? OAK.mid
              : OAK.shadow;
      }
      surf.setPixel(x, y, col);
    }
  }

  // 2. Manivela de ferro forjado + cabo de madeira no pilar direito
  const crankX = rightPostX + postW;
  // Pino saindo do pilar
  surf.fillRect(crankX - 1, axleY - 1, 5, 3, IRON.outline);
  surf.fillRect(crankX, axleY, 3, 1, IRON.spec);
  // Braço descendo em L
  surf.fillRect(crankX + 2, axleY, 3, 8, IRON.outline);
  surf.fillRect(crankX + 3, axleY + 1, 1, 6, IRON.light);
  // Cabo de madeira para girar
  surf.fillRect(crankX + 4, axleY + 5, 6, 4, OAK.outline);
  surf.fillRect(crankX + 5, axleY + 6, 4, 1, OAK.highlight);
  surf.fillRect(crankX + 5, axleY + 7, 4, 1, OAK.midDark);

  // 3. Corda ou corrente descendo do centro do sarilho até o balde / água
  for (let y = axleY + 3; y <= ropeBottomY; y++) {
    if (useChain) {
      const isHorizontalLink = y % 3 === 0;
      surf.setPixel(cx - 1, y, IRON.outline);
      surf.setPixel(cx + 1, y, IRON.outline);
      surf.setPixel(cx, y, isHorizontalLink ? IRON.spec : IRON.mid);
      if (isHorizontalLink) {
        surf.setPixel(cx - 1, y, IRON.dark);
        surf.setPixel(cx + 1, y, IRON.light);
      }
    } else {
      const twist = y % 3;
      surf.setPixel(cx - 1, y, ROPE.outline);
      surf.setPixel(cx, y, twist === 0 ? ROPE.highlight : twist === 1 ? ROPE.light : ROPE.mid);
      surf.setPixel(cx + 1, y, twist === 2 ? ROPE.shadow : ROPE.outline);
    }
  }
}

/**
 * Balde artesanal de aduelas de carvalho com aros de ferro e alça (pode ficar suspenso ou apoiado no chão).
 */
function drawWoodenBucket(
  surf: PixelSurface,
  cx: number,
  topY: number,
  opts: {
    readonly withWater?: boolean;
    readonly tilted?: boolean;
    readonly withHandle?: boolean;
  } = {}
): void {
  const withWater = opts.withWater ?? true;
  const tilted = opts.tilted ?? false;
  const withHandle = opts.withHandle ?? true;
  const h = 11;
  const topHalfW = 6;
  const botHalfW = 4;

  // Alça arqueada de ferro acima do balde
  if (withHandle) {
    for (let dx = -topHalfW + 1; dx <= topHalfW - 1; dx++) {
      const archY = topY - Math.round(Math.sqrt(Math.max(0, 1 - (dx / topHalfW) ** 2)) * 4.5);
      surf.setPixel(cx + dx, archY - 1, IRON.outline);
      surf.setPixel(cx + dx, archY, dx < 0 ? IRON.spec : IRON.mid);
    }
  }

  for (let dy = 0; dy < h; dy++) {
    const t = dy / Math.max(1, h - 1);
    const halfW = Math.round(topHalfW + (botHalfW - topHalfW) * t);
    const tiltShift = tilted ? Math.round((t - 0.5) * 1.5) : 0;

    for (let dx = -halfW; dx <= halfW; dx++) {
      const px = cx + dx + tiltShift;
      const py = topY + dy;
      const isBorder = dx === -halfW || dx === halfW || dy === 0 || dy === h - 1;
      const isHoop = dy === 3 || dy === h - 3;
      const isInterior = dy === 1 || dy === 2;

      let col: number;
      if (isBorder) {
        col = OAK.outline;
      } else if (isInterior) {
        if (withWater && Math.abs(dx) < halfW - 1) {
          col = dx < 0 ? WATER.glint : WATER.ripple;
        } else {
          col = OAK.deepShadow;
        }
      } else if (isHoop) {
        col = dx < -1 ? IRON.spec : dx < 2 ? IRON.mid : IRON.dark;
      } else {
        const isStaveSeam = (dx + halfW) % 3 === 0;
        if (isStaveSeam) {
          col = OAK.shadow;
        } else if (dx < -1) {
          col = OAK.highlight;
        } else if (dx < 2) {
          col = OAK.mid;
        } else {
          col = OAK.midDark;
        }
      }
      surf.setPixel(px, py, col);
    }
  }
}

/**
 * Pequena lanterna de ferro forjado pendurada no pilar do poço azul com halo âmbar quente.
 */
function drawHangingWellLantern(surf: PixelSurface, cx: number, cy: number): void {
  // Suporte de ferro preso ao pilar
  surf.fillRect(cx - 2, cy - 5, 5, 2, IRON.outline);
  surf.setPixel(cx, cy - 5, IRON.spec);
  surf.setPixel(cx, cy - 3, IRON.mid);

  // Halo quente sutil irradiando sobre a pedra e a madeira
  for (let dy = -8; dy <= 9; dy++) {
    for (let dx = -8; dx <= 8; dx++) {
      const d = Math.hypot(dx, dy) / 8.5;
      if (d >= 1) continue;
      const a = Math.round((1 - d) * (1 - d) * 68);
      if (a > 3) surf.setPixel(cx + dx, cy + dy, LANTERN.glowRgb, a);
    }
  }

  // Corpo da lanterna
  surf.fillRect(cx - 2, cy - 2, 5, 6, IRON.outline);
  surf.fillRect(cx - 1, cy - 1, 3, 4, LANTERN.warm);
  surf.fillRect(cx - 1, cy, 3, 2, LANTERN.bright);
  surf.setPixel(cx, cy, LANTERN.core);
  surf.setPixel(cx - 2, cy - 2, IRON.spec);
  surf.setPixel(cx, cy + 4, IRON.outline);
}

/**
 * Hera escura trepadeira abraçando o pilar do poço vermelho.
 */
function drawPostIvy(surf: PixelSurface, xAnchor: number, yTop: number, yBot: number, seed: number): void {
  for (let y = yTop; y <= yBot; y++) {
    const t = (y - yTop) / Math.max(1, yBot - yTop);
    const wave = Math.round(Math.sin(t * Math.PI * 3) * 2.2);
    for (let dx = -2; dx <= 3; dx++) {
      const n = hash2D(xAnchor + dx, y, seed + 17);
      if (n < 0.42) continue;
      const col = n > 0.82 ? IVY.tip : n > 0.65 ? IVY.light : n > 0.52 ? IVY.mid : IVY.dark;
      surf.setPixel(xAnchor + wave + dx, y, col);
      if (n > 0.72) surf.setPixel(xAnchor + wave + dx, y + 1, IVY.outline);
    }
  }
}

/**
 * Telhado de duas águas em telhas de ardósia (Poço Azul) ou telhas bordô (Poço Vermelho),
 * com fileiras intercaladas, chanfro iluminado, cumeeira esculpida, frontão de madeira e remate metálico.
 */
function drawTiledWellRoof(
  surf: PixelSurface,
  opts: {
    readonly cx: number;
    readonly yRidge: number;
    readonly yEave: number;
    readonly ridgeHalfW: number;
    readonly eaveHalfW: number;
    readonly pal: WellRoofPalette;
    readonly mossAmount: number;
    readonly ornateCrest: boolean;
    readonly seed: number;
  }
): void {
  const { cx, yRidge, yEave, ridgeHalfW, eaveHalfW, pal, mossAmount, ornateCrest, seed } = opts;
  const roofH = Math.max(1, yEave - yRidge);
  const courseH = 6;
  const tileW = 7;

  const boundsAtY = (y: number): [number, number] => {
    const t = Math.max(0, Math.min(1, (y - yRidge) / roofH));
    // Suave curva gótica (bell-cast) abrindo nos beirais inferiores
    const curve = t * t * 0.24 + t * 0.76;
    const hw = Math.round(ridgeHalfW + (eaveHalfW - ridgeHalfW) * curve);
    return [cx - hw, cx + hw];
  };

  // 1. Sombra interna do telhado sobre os pilares/vão do poço logo abaixo do beiral
  for (let dy = 1; dy <= 5; dy++) {
    const a = Math.round((1 - dy / 6) * 140);
    for (let x = cx - eaveHalfW + 5; x <= cx + eaveHalfW - 5; x++) {
      surf.setPixel(x, yEave + dy, 0x090b12, a);
    }
  }

  // 2. Fileiras intercaladas de telhas individuais chanfradas
  for (let y = yRidge + 4; y <= yEave - 2; y++) {
    const [xl, xr] = boundsAtY(y);
    const relY = y - (yRidge + 4);
    const courseIdx = Math.floor(relY / courseH);
    const rowInCourse = relY % courseH;
    const slopeNorm = (y - yRidge) / roofH;
    const stagger = (courseIdx % 2) * Math.floor(tileW / 2);

    for (let x = xl + 3; x <= xr - 3; x++) {
      const horizNorm = (x - xl) / Math.max(1, xr - xl);
      const localX = x + stagger;
      const tileIdx = Math.floor(localX / tileW);
      const colInTile = ((localX % tileW) + tileW) % tileW;
      const tileRand = hash2D(tileIdx, courseIdx, seed + 19);
      const micro = hash2D(x, y, seed + 73);

      const isSeam = colInTile === 0;
      const isBottomEdge = rowInCourse === courseH - 1;
      const isDropShadow = rowInCourse === 0 && courseIdx > 0;
      const isTopBevel = rowInCourse === 1;

      let col: number;
      if (isBottomEdge) {
        col = tileRand > 0.75 ? pal.deepShadow : pal.outline;
      } else if (isDropShadow) {
        col = isSeam ? pal.outline : pal.deepShadow;
      } else if (isSeam) {
        col = rowInCourse < 2 ? pal.outline : pal.deepShadow;
      } else if (isTopBevel) {
        const topLight = 1 - horizNorm * 0.45 - slopeNorm * 0.22 + (tileRand - 0.5) * 0.32;
        col = topLight > 0.76 ? pal.specular : topLight > 0.48 ? pal.highlight : pal.light;
      } else if (colInTile === 1 && rowInCourse < courseH - 2) {
        col = horizNorm < 0.58 ? pal.highlight : pal.light;
      } else if (colInTile === tileW - 1) {
        col = pal.dark;
      } else {
        const v = 0.56 - horizNorm * 0.30 - slopeNorm * 0.14 + (tileRand - 0.5) * 0.30 + (micro - 0.5) * 0.12;
        col = v > 0.68 ? pal.light : v > 0.44 ? pal.mid : v > 0.24 ? pal.dark : pal.deepShadow;
      }

      // Musgo orgânico espalhado pelas telhas úmidas
      if (mossAmount > 0 && !isBottomEdge && !isSeam) {
        const mCluster = hash2D(Math.floor(x / 5), Math.floor(y / 5), seed + 211);
        const mDetail = hash2D(x, y, seed + 283);
        if (mCluster > 0.72 - mossAmount * 0.25 && mDetail < mossAmount * (0.55 + slopeNorm * 0.4)) {
          col = rowInCourse <= 2 ? pal.mossLight : mDetail < 0.25 ? pal.mossDark : pal.mossMid;
        }
      }

      surf.setPixel(x, y, col);
    }
  }

  // 3. Tábuas laterais esculpidas (bargeboards)
  for (let y = yRidge + 1; y <= yEave; y++) {
    const [xl, xr] = boundsAtY(y);
    // Lateral esquerda (iluminada)
    surf.setPixel(xl, y, TIMBER.outline);
    surf.setPixel(xl + 1, y, y < yRidge + 16 ? TIMBER.specular : TIMBER.highlight);
    surf.setPixel(xl + 2, y, TIMBER.midLight);
    surf.setPixel(xl + 3, y, TIMBER.outline);
    // Lateral direita (sombreada)
    surf.setPixel(xr - 3, y, TIMBER.outline);
    surf.setPixel(xr - 2, y, TIMBER.midDark);
    surf.setPixel(xr - 1, y, TIMBER.shadow);
    surf.setPixel(xr, y, TIMBER.outline);
  }

  // 4. Cumeeira arredondada no topo
  const ridgeL = cx - ridgeHalfW;
  const ridgeR = cx + ridgeHalfW;
  for (let x = ridgeL; x <= ridgeR; x++) {
    const inCap = (x - ridgeL) % 6;
    const hNorm = (x - ridgeL) / Math.max(1, ridgeR - ridgeL);
    const isJoint = inCap === 0;
    surf.setPixel(x, yRidge, pal.outline);
    surf.setPixel(x, yRidge + 1, isJoint ? pal.dark : hNorm < 0.58 ? pal.specular : pal.highlight);
    surf.setPixel(x, yRidge + 2, isJoint ? pal.deepShadow : pal.light);
    surf.setPixel(x, yRidge + 3, isJoint ? pal.outline : pal.mid);
    surf.setPixel(x, yRidge + 4, pal.outline);
  }

  // Remates de madeira ou crista gótica de ferro forjado no topo da cumeeira
  for (const rx of [ridgeL, ridgeR]) {
    surf.fillRect(rx - 1, yRidge - 2, 3, 5, TIMBER.outline);
    surf.setPixel(rx, yRidge - 1, rx === ridgeL ? TIMBER.specular : TIMBER.highlight);
    surf.setPixel(rx, yRidge, rx === ridgeL ? TIMBER.highlight : TIMBER.mid);
    surf.setPixel(rx, yRidge + 1, TIMBER.shadow);
  }

  if (ornateCrest) {
    // Crista ornamental gótica de ferro forjado (exclusiva do Poço Vermelho!)
    for (let x = ridgeL + 4; x <= ridgeR - 4; x += 6) {
      surf.setPixel(x, yRidge - 1, IRON.outline);
      surf.setPixel(x, yRidge - 2, IRON.mid);
      surf.setPixel(x, yRidge - 3, IRON.spec);
      surf.setPixel(x, yRidge - 4, IRON.outline);
      surf.setPixel(x - 1, yRidge - 2, IRON.outline);
      surf.setPixel(x + 1, yRidge - 2, IRON.outline);
    }
    // Pináculo central ligeiramente mais alto
    for (let fy = yRidge - 6; fy < yRidge; fy++) {
      surf.setPixel(cx - 1, fy, IRON.outline);
      surf.setPixel(cx, fy, fy <= yRidge - 4 ? IRON.spec : IRON.mid);
      surf.setPixel(cx + 1, fy, IRON.outline);
    }
    surf.fillRect(cx - 2, yRidge - 4, 5, 1, IRON.spec);
    surf.setPixel(cx, yRidge - 7, IRON.outline);
  } else {
    // Pináculo central discreto de ferro forjado (Poço Azul)
    for (let fy = yRidge - 5; fy < yRidge; fy++) {
      surf.setPixel(cx - 1, fy, IRON.outline);
      surf.setPixel(cx, fy, fy < yRidge - 2 ? IRON.spec : IRON.mid);
      surf.setPixel(cx + 1, fy, IRON.outline);
    }
    surf.setPixel(cx, yRidge - 6, IRON.outline);
  }

  // 5. Borda inferior do beiral (eave fascia + viga horizontal de suporte)
  const eaveL = cx - eaveHalfW;
  const eaveR = cx + eaveHalfW;
  for (let x = eaveL; x <= eaveR; x++) {
    const notch = (x - eaveL) % tileW === 0;
    surf.setPixel(x, yEave - 2, notch ? pal.outline : pal.highlight);
    surf.setPixel(x, yEave - 1, TIMBER.midLight);
    surf.setPixel(x, yEave, TIMBER.shadow);
    surf.setPixel(x, yEave + 1, TIMBER.outline);
    if ((x - eaveL) % 6 < 2 && x > eaveL + 4 && x < eaveR - 4) {
      surf.setPixel(x, yEave + 2, TIMBER.outline);
    }
  }
}

/**
 * Telhado rústico artesanal de colmo/palha em camadas (exclusivo do Poço de Palha):
 * - Feixes verticais de palha dourada-envelhecida com sobreposição em 4 camadas macias
 * - Franja orgânica irregular na borda inferior do beiral
 * - Cumeeira de colmo amarrado com varas de madeira cruzadas (ridge pins) e tufos de musgo
 */
function drawThatchedWellRoof(
  surf: PixelSurface,
  opts: {
    readonly cx: number;
    readonly yRidge: number;
    readonly yEave: number;
    readonly ridgeHalfW: number;
    readonly eaveHalfW: number;
    readonly seed: number;
  }
): void {
  const { cx, yRidge, yEave, ridgeHalfW, eaveHalfW, seed } = opts;
  const pal = STRAW_WELL_ROOF;
  const roofH = Math.max(1, yEave - yRidge);

  const boundsAtY = (y: number): [number, number] => {
    const t = Math.max(0, Math.min(1, (y - yRidge) / roofH));
    // Silhueta levemente abaulada típica de telhado de palha espesso
    const curve = Math.pow(t, 0.82);
    const hw = Math.round(ridgeHalfW + (eaveHalfW - ridgeHalfW) * curve);
    return [cx - hw, cx + hw];
  };

  // 1. Sombra de contato sob o beiral grosso de palha
  for (let dy = 1; dy <= 6; dy++) {
    const a = Math.round((1 - dy / 7) * 145);
    for (let x = cx - eaveHalfW + 4; x <= cx + eaveHalfW - 4; x++) {
      surf.setPixel(x, yEave + dy, 0x0a0d10, a);
    }
  }

  // 2. Corpo do telhado de palha em 4 camadas de feixes fibrosos
  const layers = 4;
  const layerH = (roofH - 5) / layers;

  for (let y = yRidge + 3; y <= yEave + 3; y++) {
    const clampedY = Math.min(y, yEave);
    const [xl, xr] = boundsAtY(clampedY);

    for (let x = xl; x <= xr; x++) {
      // Franja orgânica irregular na borda inferior do colmo (yEave..yEave+3)
      const fringeLen = Math.floor(hash2D(x, 0, seed + 11) * 4);
      if (y > yEave + fringeLen) continue;

      const horizNorm = (x - xl) / Math.max(1, xr - xl);
      const slopeNorm = Math.min(1, (y - yRidge) / roofH);

      // Borda externa irregular das laterais de palha
      const sideJagged = hash2D(0, Math.floor(y / 2), seed + 37) > 0.65 ? 1 : 0;
      const isSideBorder = x <= xl + sideJagged || x >= xr - sideJagged;
      const isBottomTip = y === yEave + fringeLen;

      if (isSideBorder || isBottomTip) {
        surf.setPixel(x, y, pal.outline);
        continue;
      }

      // Camada de sobreposição de feixes de palha
      const relY = y - (yRidge + 3);
      const waveOffset = Math.sin(x * 0.45 + seed) * 1.1;
      const layerCoord = (relY + waveOffset) / layerH;
      const layerIdx = Math.floor(layerCoord);
      const inLayer = layerCoord - layerIdx; // 0..1

      // Estrias finas verticais/inclinadas simulando os fios individuais de palha
      const slopeShift = Math.round((x - cx) * (y - yRidge) * 0.008);
      const strandKey = x - slopeShift;
      const strandHash = hash2D(strandKey, layerIdx, seed + 83);
      const micro = hash2D(x, y, seed + 149);

      let col: number;
      if (inLayer > 0.84 && layerIdx < layers - 1) {
        // Sombra profunda sob a sobreposição da camada de feixes
        col = strandHash > 0.5 ? pal.deepShadow : pal.outline;
      } else if (inLayer < 0.16 && layerIdx > 0) {
        // Topo claro do feixe que emerge de baixo
        col = horizNorm < 0.62 ? pal.highlight : pal.light;
      } else {
        let v =
          0.56 -
          horizNorm * 0.28 -
          slopeNorm * 0.12 +
          (strandHash - 0.5) * 0.40 +
          (micro - 0.5) * 0.16;
        if (y >= yEave - 1) v -= 0.22; // beiral inferior ligeiramente escurecido

        if (v > 0.80) col = pal.specular;
        else if (v > 0.62) col = pal.highlight;
        else if (v > 0.44) col = pal.light;
        else if (v > 0.28) col = pal.mid;
        else if (v > 0.14) col = pal.dark;
        else col = pal.deepShadow;
      }

      // Tufos generosos de musgo úmido aninhados na palha envelhecida
      const mossPatch = hash2D(Math.floor(x / 5), Math.floor(y / 4), seed + 307);
      if (mossPatch > 0.72 && micro < 0.58 + slopeNorm * 0.25 && y < yEave) {
        col = horizNorm < 0.5 ? pal.mossLight : micro < 0.28 ? pal.mossDark : pal.mossMid;
      }

      surf.setPixel(x, y, col);
    }
  }

  // 3. Cumeeira espessa de colmo amarrado com varas de carvalho em X
  const ridgeL = cx - ridgeHalfW - 1;
  const ridgeR = cx + ridgeHalfW + 1;
  for (let x = ridgeL; x <= ridgeR; x++) {
    const hNorm = (x - ridgeL) / Math.max(1, ridgeR - ridgeL);
    const knot = (x - ridgeL) % 8 === 0;
    surf.setPixel(x, yRidge, pal.outline);
    surf.setPixel(x, yRidge + 1, knot ? OAK.shadow : hNorm < 0.55 ? pal.specular : pal.highlight);
    surf.setPixel(x, yRidge + 2, knot ? OAK.midDark : pal.light);
    surf.setPixel(x, yRidge + 3, knot ? OAK.outline : pal.mid);
    surf.setPixel(x, yRidge + 4, pal.deepShadow);
  }

  // Varas cruzadas rústicas prendendo a cumeeira de palha (ridge spars)
  for (const sx of [ridgeL + 3, cx, ridgeR - 3]) {
    for (let d = -2; d <= 2; d++) {
      surf.setPixel(sx + d, yRidge - 2 + Math.abs(d), OAK.outline);
      surf.setPixel(sx + d, yRidge - 1 + Math.abs(d), d <= 0 ? OAK.highlight : OAK.mid);
    }
    surf.setPixel(sx - 2, yRidge - 3, OAK.highlight);
    surf.setPixel(sx + 2, yRidge - 3, OAK.midDark);
  }
}

/**
 * Pequenas flores silvestres pálidas brotando junto às pedras da base do Poço de Palha.
 */
function drawBaseWildflower(surf: PixelSurface, cx: number, cy: number, petalCol: number): void {
  surf.setPixel(cx, cy + 1, IVY.dark);
  surf.setPixel(cx, cy, IVY.mid);
  surf.setPixel(cx - 1, cy - 1, petalCol);
  surf.setPixel(cx + 1, cy - 1, petalCol);
  surf.setPixel(cx, cy - 2, petalCol);
  surf.setPixel(cx, cy - 1, 0xf2d98d);
}

/**
 * Registra as 3 texturas procedurais artesanais dos poços da vila:
 * - `map_well_blue`  (98x112 art px @ 3x = 294x336 world px)
 * - `map_well_red`   (100x122 art px @ 3x = 300x366 world px)
 * - `map_well_straw` (100x117 art px @ 3x = 300x351 world px)
 */
export function registerProceduralWellTextures(scene: Phaser.Scene): void {
  // 1. POÇO AZUL (Vila Oeste — Ardósia Azul-Crepúsculo + Lanterna Âmbar + Balde Suspenso)
  createProceduralTexture(scene, WELL_TEXTURE_KEYS.blue, 98, 112, (ctx, w, h) => {
    const surf = new PixelSurface(ctx, w, h);
    const cx = 49;
    const drumRx = 26;
    const drumRy = 8.5;
    const rimY = 71;
    const drumH = 26;
    const baseY = rimY + drumH + Math.round(drumRy); // ~106

    drawWellGroundShadow(surf, cx, baseY - 2, drumRx + 15, 13);
    drawBaseCobbleApron(surf, cx, baseY, drumRx, 4101, true);
    drawStoneWellDrum(surf, {
      cx,
      rimY,
      drumH,
      drumRx,
      drumRy,
      mossBias: 0.42,
      seed: 4127,
    });

    // Pilares de madeira de carvalho + viga superior + mãos-francesas
    const leftPostX = cx - 22;
    const rightPostX = cx + 16;
    const postW = 6;
    drawSupportPost(surf, leftPostX, 41, rimY + 1, postW, true, 4153);
    drawSupportPost(surf, rightPostX, 41, rimY + 1, postW, false, 4177);
    drawRoofTieBeam(surf, leftPostX, rightPostX, postW, 44);
    drawKneeBrace(surf, leftPostX + postW - 1, 53, leftPostX + postW + 6, 47);
    drawKneeBrace(surf, rightPostX, 53, rightPostX - 6, 47);

    // Sarilho + corda de cânhamo + balde suspenso acima do espelho d'água
    drawWindlassAndRope(surf, {
      leftPostX,
      rightPostX,
      postW,
      axleY: 54,
      ropeBottomY: 62,
      useChain: false,
      seed: 4201,
    });
    // Reflexo sutil de sombra do balde na superfície da água
    for (let dx = -5; dx <= 5; dx++) {
      surf.setPixel(cx + dx, rimY + 3, WATER.abyss, 160);
    }
    drawWoodenBucket(surf, cx, 62, { withWater: true, tilted: false, withHandle: true });

    // Pequena lanterna âmbar pendurada no pilar esquerdo
    drawHangingWellLantern(surf, leftPostX - 2, 57);

    // Telhado de ardósia azul-crepúsculo (caminhável por trás!)
    drawTiledWellRoof(surf, {
      cx,
      yRidge: 10,
      yEave: 44,
      ridgeHalfW: 25,
      eaveHalfW: 42,
      pal: BLUE_WELL_ROOF,
      mossAmount: 0.34,
      ornateCrest: false,
      seed: 4259,
    });

    // Tufos de grama abraçando as pedras da base
    drawGrassTuft(surf, cx - 29, baseY - 2, 0, { root: IVY.dark, mid: IVY.mid, tip: IVY.light });
    drawGrassTuft(surf, cx + 28, baseY - 1, 1, { root: IVY.dark, mid: IVY.mid, tip: IVY.light });
    drawGrassTuft(surf, cx - 18, baseY + 3, 2, { root: IVY.dark, mid: IVY.mid, tip: IVY.light });

    surf.commit(ctx);
  });

  // 2. POÇO VERMELHO (Vila Centro-Leste — Telhado Bordô Gótico com Crista de Ferro + Corrente + Hera + Balde no Chão)
  createProceduralTexture(scene, WELL_TEXTURE_KEYS.red, 100, 122, (ctx, w, h) => {
    const surf = new PixelSurface(ctx, w, h);
    const cx = 50;
    const drumRx = 27;
    const drumRy = 8.8;
    const rimY = 78;
    const drumH = 28;
    const baseY = rimY + drumH + Math.round(drumRy); // ~115

    drawWellGroundShadow(surf, cx, baseY - 2, drumRx + 16, 13.5);
    drawBaseCobbleApron(surf, cx, baseY, drumRx, 5107, false);
    drawStoneWellDrum(surf, {
      cx,
      rimY,
      drumH,
      drumRx,
      drumRy,
      mossBias: 0.32,
      seed: 5147,
    });

    // Pilares robustos + viga superior + mãos-francesas + hera escalando o pilar esquerdo
    const leftPostX = cx - 23;
    const rightPostX = cx + 17;
    const postW = 6;
    drawSupportPost(surf, leftPostX, 46, rimY + 1, postW, true, 5171);
    drawSupportPost(surf, rightPostX, 46, rimY + 1, postW, false, 5189);
    drawRoofTieBeam(surf, leftPostX, rightPostX, postW, 49);
    drawKneeBrace(surf, leftPostX + postW - 1, 58, leftPostX + postW + 6, 52);
    drawKneeBrace(surf, rightPostX, 58, rightPostX - 6, 52);
    drawPostIvy(surf, leftPostX + 2, 50, rimY + 8, 5213);

    // Sarilho com corrente de ferro descendo profundamente no poço
    drawWindlassAndRope(surf, {
      leftPostX,
      rightPostX,
      postW,
      axleY: 59,
      ropeBottomY: rimY + 4,
      useChain: true,
      seed: 5237,
    });

    // Telhado bordô/carmesim mais imponente com crista ornamental de ferro forjado
    drawTiledWellRoof(surf, {
      cx,
      yRidge: 11,
      yEave: 49,
      ridgeHalfW: 25,
      eaveHalfW: 44,
      pal: RED_WELL_ROOF,
      mossAmount: 0.28,
      ornateCrest: true,
      seed: 5279,
    });

    // Balde de carvalho cheio d'água apoiado no chão ao lado direito da base (com sua própria sombra!)
    const bCx = cx + 25;
    const bTopY = baseY - 12;
    for (let sy = bTopY + 9; sy <= bTopY + 13; sy++) {
      for (let sx = bCx - 7; sx <= bCx + 8; sx++) {
        const d = Math.hypot((sx - bCx) / 7.5, (sy - (bTopY + 11)) / 2.6);
        if (d < 1) surf.setPixel(sx, sy, 0x080d10, Math.round((1 - d) * 140));
      }
    }
    drawWoodenBucket(surf, bCx, bTopY, { withWater: true, tilted: false, withHandle: true });

    // Tufos de grama na base
    drawGrassTuft(surf, cx - 30, baseY - 2, 1, { root: IVY.dark, mid: IVY.mid, tip: IVY.light });
    drawGrassTuft(surf, cx - 16, baseY + 3, 0, { root: IVY.dark, mid: IVY.mid, tip: IVY.light });
    drawGrassTuft(surf, cx + 12, baseY + 4, 2, { root: IVY.dark, mid: IVY.mid, tip: IVY.light });

    surf.commit(ctx);
  });

  // 3. POÇO DE PALHA (Clareira Sudeste — Telhado Rústico de Colmo + Musgo + Flores Silvestres + Balde Inclinado)
  createProceduralTexture(scene, WELL_TEXTURE_KEYS.straw, 100, 117, (ctx, w, h) => {
    const surf = new PixelSurface(ctx, w, h);
    const cx = 50;
    const drumRx = 27;
    const drumRy = 8.6;
    const rimY = 74;
    const drumH = 27;
    const baseY = rimY + drumH + Math.round(drumRy); // ~110

    drawWellGroundShadow(surf, cx, baseY - 2, drumRx + 16, 13.5);
    drawBaseCobbleApron(surf, cx, baseY, drumRx, 6101, true);
    drawStoneWellDrum(surf, {
      cx,
      rimY,
      drumH,
      drumRx,
      drumRy,
      mossBias: 0.72,
      seed: 6133,
    });

    // Pilares de madeira rústica + viga superior + mãos-francesas
    const leftPostX = cx - 22;
    const rightPostX = cx + 16;
    const postW = 6;
    drawSupportPost(surf, leftPostX, 44, rimY + 1, postW, true, 6163);
    drawSupportPost(surf, rightPostX, 44, rimY + 1, postW, false, 6197);
    drawRoofTieBeam(surf, leftPostX, rightPostX, postW, 47);
    drawKneeBrace(surf, leftPostX + postW - 1, 56, leftPostX + postW + 6, 50);
    drawKneeBrace(surf, rightPostX, 56, rightPostX - 6, 50);

    // Sarilho + corda grossa + balde levemente inclinado suspenso sobre a boca do poço
    drawWindlassAndRope(surf, {
      leftPostX,
      rightPostX,
      postW,
      axleY: 57,
      ropeBottomY: 64,
      useChain: false,
      seed: 6221,
    });
    for (let dx = -5; dx <= 5; dx++) {
      surf.setPixel(cx + dx, rimY + 3, WATER.abyss, 160);
    }
    drawWoodenBucket(surf, cx, 64, { withWater: true, tilted: true, withHandle: true });

    // Ponta solta de corda descansando sobre a borda frontal esquerda de pedra
    for (let s = 0; s < 10; s++) {
      const rx = cx - 10 - Math.floor(s * 0.4);
      const ry = rimY + 6 + s;
      surf.setPixel(rx - 1, ry, ROPE.outline);
      surf.setPixel(rx, ry, s % 2 === 0 ? ROPE.light : ROPE.mid);
      surf.setPixel(rx + 1, ry, ROPE.outline);
    }

    // Telhado rústico de colmo/palha em camadas com varas cruzadas na cumeeira
    drawThatchedWellRoof(surf, {
      cx,
      yRidge: 10,
      yEave: 46,
      ridgeHalfW: 24,
      eaveHalfW: 44,
      seed: 6269,
    });

    // Tufos mais exuberantes de grama e flores silvestres abraçando o poço da clareira
    drawGrassTuft(surf, cx - 31, baseY - 2, 1, { root: IVY.dark, mid: IVY.mid, tip: IVY.tip });
    drawGrassTuft(surf, cx + 29, baseY - 2, 0, { root: IVY.dark, mid: IVY.mid, tip: IVY.tip });
    drawGrassTuft(surf, cx - 20, baseY + 3, 0, { root: IVY.dark, mid: IVY.mid, tip: IVY.light });
    drawGrassTuft(surf, cx + 19, baseY + 3, 2, { root: IVY.dark, mid: IVY.mid, tip: IVY.light });
    drawBaseWildflower(surf, cx - 27, baseY - 4, 0xd9e3f0);
    drawBaseWildflower(surf, cx + 25, baseY - 3, 0xe8d08c);

    surf.commit(ctx);
  });
}
