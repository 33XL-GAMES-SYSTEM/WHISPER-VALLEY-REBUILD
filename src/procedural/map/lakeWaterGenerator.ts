import Phaser from 'phaser';
import { createProceduralTexture, WORLD_HEIGHT } from './worldConfig';
import {
  BAYER_4X4,
  drawBeveledStone,
  drawGrassTuft,
  hash2D,
  PixelSurface,
  tileableFbm,
  WHISPER_STONE_PALETTE,
} from './pixelArtUtils';

/**
 * Gerador 100% Procedural da Água, Margem Orgânica, Ondas Animadas, Vitórias-Régias
 * e Juncos do Lago Negro de Whisper Valley (escala exata 3x):
 *
 * - `map_lake_body` (2320x339 art px @ 3x = 6960x1017 world px):
 *   • Margem natural suavizada e sinuosa (substituindo os degraus retos legados) com
 *     barranco úmido, pedrinhas chanfradas, tufos de grama e sombra projetada na água
 *   • Plataforma rasa translúcida exibindo seixos submersos, pedras musgosas e espuma orgânica
 *   • 6 faixas de profundidade em azul-ardósia gótico com dithering ordenado 4x4 (Bayer),
 *     rede sutil de cáusticas subaquáticas e reflexo da lua/névoa ao sul
 * - `map_lake_foam_strip`: Faixa animada de espuma lambendo a margem
 * - `map_lake_wavelet_a`, `map_lake_wavelet_b`: Marolas pixel-art animadas de superfície
 * - `map_lake_glint`: Brilho/cintilação lunar de água em cruz pixel-art
 * - `map_lake_ripple_ring`: Anéis concêntricos suaves ao redor do píer e da pedra submersa
 * - `map_lake_lilypad_0..2`: Nenúfares/vitórias-régias flutuantes (com e sem flor lunar)
 * - `map_lake_reeds_0..1`: Touceiras de juncos e taboas à beira d'água
 */

export const LAKE_ORIGIN_X = 2160;
export const LAKE_ORIGIN_Y = 5220;
export const LAKE_WORLD_W = 6960;
export const LAKE_WORLD_H = WORLD_HEIGHT - LAKE_ORIGIN_Y; // 1016
export const LAKE_TEX_SCALE = 3;

export const LAKE_WATER_KEYS = {
  body: 'map_lake_body',
  foamStrip: 'map_lake_foam_strip',
  waveletA: 'map_lake_wavelet_a',
  waveletB: 'map_lake_wavelet_b',
  glint: 'map_lake_glint',
  rippleRing: 'map_lake_ripple_ring',
  lily0: 'map_lake_lilypad_0',
  lily1: 'map_lake_lilypad_1',
  lily2: 'map_lake_lilypad_2',
  reeds0: 'map_lake_reeds_0',
  reeds1: 'map_lake_reeds_1',
} as const;

/**
 * Pontos de controle da margem do Lago Negro fiéis ao formato e às colisões originais,
 * interpolados suavemente (cosine interpolation + micro-ondulação orgânica) para eliminar
 * os degraus quadrados artificiais mantendo o píer (x=5445..5706) perfeitamente alinhado.
 */
const SHORE_CONTROL_POINTS: readonly (readonly [number, number])[] = [
  [2160, 6210],
  [2260, 6148],
  [2390, 6060],
  [2520, 5972],
  [2660, 5880],
  [2800, 5785],
  [2980, 5672],
  [3210, 5575],
  [3520, 5490],
  [3920, 5452],
  [4160, 5386],
  [4360, 5298],
  [4680, 5288],
  [5150, 5288],
  [5440, 5288],
  [5720, 5288],
  [6220, 5288],
  [6840, 5290],
  [7240, 5298],
  [7450, 5376],
  [7740, 5466],
  [7960, 5562],
  [8160, 5648],
  [8380, 5742],
  [8560, 5832],
  [8720, 5935],
  [8860, 6035],
  [9010, 6138],
  [9120, 6215],
];

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

/**
 * Retorna a coordenada Y exata (em coordenadas do mundo) da linha d'água para um dado worldX.
 */
export function getLakeShoreWorldY(worldX: number): number {
  const pts = SHORE_CONTROL_POINTS;
  if (worldX <= pts[0][0]) return pts[0][1];
  if (worldX >= pts[pts.length - 1][0]) return pts[pts.length - 1][1];

  // Busca binária rápida entre os pontos de controle
  let lo = 0;
  let hi = pts.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (pts[mid][0] <= worldX) lo = mid;
    else hi = mid;
  }

  const [x0, y0] = pts[lo];
  const [x1, y1] = pts[hi];
  const t = (worldX - x0) / Math.max(1, x1 - x0);
  // Interpolação cosseno suave para curvas naturais sem quinas secas
  const smooth = (1 - Math.cos(t * Math.PI)) * 0.5;
  let baseY = y0 + (y1 - y0) * smooth;

  // Pequena ondulação orgânica de enseadas naturais — zerada suavemente junto ao píer (5360..5790)
  const pierDist = Math.min(Math.abs(worldX - 5575), 260);
  const pierDamp = clamp((pierDist - 150) / 110, 0, 1);
  const coveWave =
    (Math.sin(worldX * 0.0085 + 0.7) * 7.5 +
      Math.sin(worldX * 0.023 + 2.1) * 3.8 +
      Math.cos(worldX * 0.051) * 1.8) *
    pierDamp;

  baseY += coveWave;
  return baseY;
}

// Paleta gótica do Lago Negro (azul-petróleo raso -> azul-marinho profundo -> bruma prateada ao sul)
const WATER_BANDS: readonly number[] = [
  0x112236, // 0: sombra imediata sob o barranco
  0x183850, // 1: raso costeiro azul-petróleo escuro
  0x1f4560, // 2: plataforma rasa translúcida
  0x1f3d62, // 3: bacia profunda meia-noite
  0x264b78, // 4: azul-ardósia médio
  0x325d8d, // 5: azul-aço iluminado pelo luar
  0x4473a3, // 6: horizonte sul enevoado médio
  0x5c8dba, // 7: bruma lacustre suave
  0x7baad0, // 8: névoa clara ao extremo sul
  0x9bc3de, // 9: brilho difuso da neblina sul
];

const SHORE_BANK = {
  outline: 0x0e151d,
  wetMudDark: 0x1a2328,
  wetMudMid: 0x263237,
  bankEarth: 0x334042,
  bankLight: 0x455452,
  grassEdgeDark: 0x1e3029,
  grassEdgeMid: 0x2e463b,
  grassEdgeTip: 0x496653,
  submergedPebbleDark: 0x1e3c54,
  submergedPebbleMid: 0x2b506c,
  submergedPebbleLight: 0x3f6a87,
  foamSoft: 0x5c8ab0,
  foamMid: 0x8bb6d4,
  foamBright: 0xc9e4f5,
  foamSpec: 0xe8f6ff,
  causticSoft: 0x3a678f,
  causticMid: 0x5384ad,
  moonSoft: 0x79a9cf,
  moonMid: 0xa8d0eb,
  moonBright: 0xd9eefc,
} as const;

const LILY_PAL = {
  outline: 0x0c191b,
  shadow: 0x12262b,
  dark: 0x1c3a34,
  mid: 0x2b5446,
  light: 0x3f705b,
  tip: 0x5e9176,
  petalDark: 0x9aa8c4,
  petalMid: 0xcfdbf0,
  petalBright: 0xf2f7ff,
  blushDark: 0x9e5672,
  blushMid: 0xd48aa6,
  blushBright: 0xf7cddc,
  center: 0xf2d36b,
} as const;

const REED_PAL = {
  outline: 0x0b1414,
  deep: 0x152824,
  dark: 0x213d34,
  mid: 0x315747,
  light: 0x49755d,
  tip: 0x6b9679,
  cattailOutline: 0x1a0f0a,
  cattailDark: 0x3e2418,
  cattailMid: 0x5d3824,
  cattailLight: 0x7c4e35,
} as const;

/**
 * Gera a textura principal de alta fidelidade do Lago Negro (2320x339 art px @ 3x).
 */
function drawLakeBody(surf: PixelSurface, w: number, h: number): void {
  // Pré-calcula a linha da margem em art px para cada coluna X
  const shoreYArr = new Float32Array(w);
  for (let x = 0; x < w; x++) {
    const worldX = LAKE_ORIGIN_X + x * LAKE_TEX_SCALE;
    shoreYArr[x] = (getLakeShoreWorldY(worldX) - LAKE_ORIGIN_Y) / LAKE_TEX_SCALE;
  }

  // Coordenadas em art px de referência para sombras/interação com Píer e Pedra Submersa
  const pierLeftArtX = (5445 - LAKE_ORIGIN_X) / LAKE_TEX_SCALE; // ~1095
  const pierRightArtX = (5445 + 261 - LAKE_ORIGIN_X) / LAKE_TEX_SCALE; // ~1182
  const pierEndArtY = (5130 + 630 - LAKE_ORIGIN_Y) / LAKE_TEX_SCALE; // ~180
  const rockCx = (5025 + 150 - LAKE_ORIGIN_X) / LAKE_TEX_SCALE; // ~1005
  const rockCy = (5495 + 128 - LAKE_ORIGIN_Y) / LAKE_TEX_SCALE; // ~134

  // Centro do caminho de reflexo da lua na superfície sul-leste do lago
  const moonCenterX = w * 0.565;

  for (let y = 0; y < h; y++) {
    const bayerRow = BAYER_4X4[y & 3];
    const vNorm = y / Math.max(1, h - 1);

    for (let x = 0; x < w; x++) {
      const shoreY = shoreYArr[x];
      const dist = y - shoreY; // < 0: margem terrestre | >= 0: dentro do lago

      // Acima do barranco da margem: transparente (mostra o terreno/grama de terrainLayer)
      if (dist < -13) continue;

      const grain = hash2D(x, y, 8101);
      const bayer = bayerRow[x & 3];

      // =====================================================================
      // A. MARGEM ORGÂNICA DE TERRA ÚMIDA, GRAMA PONDENTE E BEIRADA DO BARRANCO
      // =====================================================================
      if (dist < 0) {
        // Borda irregular entre a grama do terreno e o barranco escuro
        const edgeJitter = (hash2D(Math.floor(x / 3), 17, 8111) - 0.5) * 4.5;
        const dEff = dist + edgeJitter * 0.55;
        if (dEff < -10.5) continue;

        if (dEff < -6.8) {
          // Transição suave de grama escura e musgo sobre a terra úmida
          if (grain > 0.42 + (dEff + 10.5) * 0.14) continue;
          surf.setPixel(x, y, grain > 0.25 ? SHORE_BANK.grassEdgeMid : SHORE_BANK.grassEdgeDark, 225);
          continue;
        }

        if (dEff < -4.2) {
          // Crista do barranco (terra escura com gramínea pendente e destaque sutil do luar)
          const col =
            grain > 0.72
              ? SHORE_BANK.grassEdgeTip
              : grain > 0.36
                ? SHORE_BANK.bankLight
                : SHORE_BANK.bankEarth;
          surf.setPixel(x, y, col);
          continue;
        }

        if (dEff < -1.3) {
          // Face inclinada úmida do barranco de argila/ardósia descendo para a água
          const rockPatch = hash2D(Math.floor(x / 5), Math.floor(y / 2), 8123);
          let col: number;
          if (rockPatch > 0.72) {
            col = grain > 0.5 ? 0x596a7d : 0x3b4859; // pedregulho embutido no barranco
          } else {
            col = grain > 0.55 ? SHORE_BANK.wetMudMid : SHORE_BANK.wetMudDark;
          }
          surf.setPixel(x, y, col);
          continue;
        }

        // Linha de contorno nítida onde o barranco encontra a água
        surf.setPixel(x, y, SHORE_BANK.outline);
        continue;
      }

      // =====================================================================
      // B. ESPELHO D'ÁGUA DO LAGO NEGRO (RASO -> FUNDO -> REFLEXOS -> NÉVOA)
      // =====================================================================
      const u = x / 192;
      const v = y / 192;
      const depthFbm = tileableFbm(u * 0.5, v * 0.5, 4, 2, 8147);

      // Profundidade contínua combinando distância da margem + latitude sul (névoa)
      const shoreFactor = clamp(dist / 52, 0, 1);
      const southMist = clamp((vNorm - 0.36) / 0.64, 0, 1);

      let bandFloat: number;
      if (dist < 4.5) {
        // Sombra imediata projetada pelo barranco sobre a beira d'água
        bandFloat = 0.15 + (dist / 4.5) * 0.9;
      } else if (dist < 28) {
        // Plataforma rasa costeira
        bandFloat = 1.05 + ((dist - 4.5) / 23.5) * 1.65 + (depthFbm - 0.5) * 0.65;
      } else {
        // Bacia aberta do lago + transição suave para a neblina prateada ao sul
        const deepCurve = 2.65 + shoreFactor * 1.4 + southMist * southMist * 4.85;
        bandFloat = deepCurve + (depthFbm - 0.5) * 0.85;
      }

      // Brilho luminoso sutil da neblina na parte sudeste (fiel à atmosfera original do vale)
      const seDx = (x - w * 0.72) / (w * 0.28);
      const seDy = (y - h * 0.94) / (h * 0.52);
      const seDist = Math.hypot(seDx, seDy);
      if (seDist < 1) {
        bandFloat += (1 - seDist) * (1 - seDist) * 1.45;
      }

      // Escurecimento realista de sombra sob o Píer de madeira (profundidade 2.5D na água!)
      if (x >= pierLeftArtX - 5 && x <= pierRightArtX + 10 && y <= pierEndArtY + 6) {
        const dxPier = x < pierLeftArtX ? pierLeftArtX - x : x > pierRightArtX ? x - pierRightArtX : 0;
        const dyPier = y > pierEndArtY ? y - pierEndArtY : 0;
        const dPier = Math.hypot(dxPier / 9, dyPier / 6);
        if (dPier < 1) {
          bandFloat -= (1 - dPier) * 1.85;
        }
      }

      // Dithering ordenado 4x4 (Bayer) entre faixas de profundidade
      const maxBand = WATER_BANDS.length - 1;
      const bf = clamp(bandFloat, 0, maxBand);
      const bIdx = Math.floor(bf);
      const bFrac = bf - bIdx;
      const finalIdx = bIdx < maxBand && bFrac > bayer ? bIdx + 1 : bIdx;
      let col = WATER_BANDS[finalIdx];

      // ---------------------------------------------------------------------
      // 1. Seixos submersos translúcidos na faixa rasa costeira (dist 4..26)
      // ---------------------------------------------------------------------
      if (dist >= 4 && dist < 26) {
        const cellX = Math.floor(x / 6);
        const cellY = Math.floor(y / 5);
        const pebbleChance = hash2D(cellX, cellY, 8209);
        if (pebbleChance > 0.56) {
          const lx = (x % 6) - 2.5;
          const ly = (y % 5) - 2.0;
          const pd = Math.hypot(lx / 2.5, ly / 1.9);
          if (pd < 1.0 && dist < 22 + (pebbleChance - 0.56) * 10) {
            const fade = 1 - (dist - 4) / 22;
            if (fade > bayer * 0.68) {
              col =
                lx < 0 && ly < 0
                  ? SHORE_BANK.submergedPebbleLight
                  : pd > 0.72
                    ? SHORE_BANK.submergedPebbleDark
                    : SHORE_BANK.submergedPebbleMid;
            }
          }
        }
      }

      // ---------------------------------------------------------------------
      // 2. Correntes horizontais suaves e micro-marolas pixel-art (sem padrões diagonais!)
      // ---------------------------------------------------------------------
      if (dist >= 6) {
        // Ruído alongado horizontalmente (4:1) para simular reflexos e correntes calmas de lago
        const horizFbm = tileableFbm(x / 160, y / 38, 4, 2, 8237);
        const fineRipple = tileableFbm(x / 72, y / 16, 4, 2, 8269);
        const rowBand = (y % 5);

        if (horizFbm > 0.63 && fineRipple > 0.57 && rowBand === 1 && dist < 230) {
          // Crista horizontal luminosa de marola (1px nítido)
          const hiIdx = Math.min(maxBand, finalIdx + 1);
          col = finalIdx >= 5 ? SHORE_BANK.moonSoft : WATER_BANDS[hiIdx];
        } else if (horizFbm > 0.63 && fineRipple > 0.57 && rowBand === 2 && dist < 230 && finalIdx > 1) {
          // Sulco sombreado logo abaixo da crista (dá relevo 3D real à água!)
          col = WATER_BANDS[Math.max(0, finalIdx - 1)];
        } else if (horizFbm < 0.34 && fineRipple < 0.42 && rowBand === 3 && finalIdx > 1 && finalIdx < 7) {
          // Profundidade suave de corrente escura
          if (bayer < 0.55) col = WATER_BANDS[Math.max(0, finalIdx - 1)];
        }
      }

      // ---------------------------------------------------------------------
      // 3. Caminho da Lua (faixas horizontais quebradas e orgânicas de luar na água)
      // ---------------------------------------------------------------------
      if (dist > 26) {
        const moonSpread = 34 + vNorm * 95;
        const mDx = Math.abs(x - moonCenterX) / moonSpread;
        if (mDx < 1) {
          // Cada faixa horizontal tem comprimento e lacuna próprios (sem ondas curvas!)
          const bandY = Math.floor(y / 3);
          const inRibbonRow = y % 3 === 0;
          const rowActive = hash2D(bandY, 7, 8291);
          if (inRibbonRow && rowActive > 0.34) {
            const segShift = (hash2D(bandY, 19, 8297) - 0.5) * 18;
            const segCell = Math.floor((x + segShift) / 14);
            const segKeep = hash2D(segCell, bandY, 8311);
            const falloff = (1 - mDx * mDx) * (0.42 + vNorm * 0.58);
            if (segKeep < falloff * 0.82) {
              const core = mDx < 0.36 && segKeep < falloff * 0.42;
              col = core
                ? SHORE_BANK.moonBright
                : segKeep < falloff * 0.62
                  ? SHORE_BANK.moonMid
                  : SHORE_BANK.moonSoft;
            }
          }
        }
      }

      // ---------------------------------------------------------------------
      // 4. Reflexo âmbar quebrado da lanterna acesa na ponta sudoeste do Píer
      // ---------------------------------------------------------------------
      const lanternX = pierLeftArtX + 9;
      const lanternWaterY0 = pierEndArtY - 8;
      if (
        y >= lanternWaterY0 &&
        y <= lanternWaterY0 + 34 &&
        Math.abs(x - lanternX) <= 13
      ) {
        const dyL = (y - lanternWaterY0) / 34;
        const halfSpread = 3.5 + dyL * 7.5;
        const dxL = Math.abs(x - lanternX) / halfSpread;
        if (dxL < 1 && (y % 2 === 0)) {
          const shimmer = hash2D(Math.floor(x / 2), y, 8363);
          if (shimmer < (1 - dxL) * (1 - dyL * 0.72) * 0.92) {
            col = dxL < 0.35 && dyL < 0.45 ? 0xffd578 : dxL < 0.68 ? 0xd98f36 : 0x875429;
          }
        }
      }

      // ---------------------------------------------------------------------
      // 5. Espuma delicada orgânica lambendo toda a linha da margem (dist 0..6)
      // ---------------------------------------------------------------------
      const foamWave = Math.sin(x * 0.14 + 0.8) * 1.2 + Math.cos(x * 0.31) * 0.7;
      if (dist >= 0.4 && dist < 3.4 + foamWave) {
        const foamBreak = hash2D(Math.floor(x / 2), Math.floor(dist), 8317);
        if (dist < 1.8 && foamBreak > 0.22) {
          col = foamBreak > 0.72 ? SHORE_BANK.foamBright : SHORE_BANK.foamMid;
        } else if (foamBreak > 0.56) {
          col = SHORE_BANK.foamSoft;
        }
      } else if (dist >= 5.2 + foamWave && dist < 7.0 + foamWave) {
        if (hash2D(Math.floor(x / 4), 3, 8353) > 0.64) {
          col = SHORE_BANK.foamSoft;
        }
      }

      // ---------------------------------------------------------------------
      // 6. Ondinhas estáticas sutis ao redor da base da Pedra Submersa
      // ---------------------------------------------------------------------
      const rDx = (x - rockCx) / 58;
      const rDy = (y - rockCy) / 21;
      const rDist = Math.hypot(rDx, rDy);
      if (rDist > 0.82 && rDist < 1.06 && hash2D(Math.floor(x / 2), y, 8387) > 0.48) {
        col = rDist < 0.94 ? SHORE_BANK.foamMid : SHORE_BANK.foamSoft;
      }

      surf.setPixel(x, y, col);
    }
  }

  // 6. Pedras costeiras chanfradas e tufos de grama espalhados ao longo do barranco
  const bankGrassPal = {
    root: SHORE_BANK.grassEdgeDark,
    mid: SHORE_BANK.grassEdgeMid,
    tip: SHORE_BANK.grassEdgeTip,
  };
  for (let x = 36; x < w - 36; x += 26) {
    // Evita colocar pedras sobre a entrada do píer
    if (x > pierLeftArtX - 18 && x < pierRightArtX + 18) continue;

    const h1 = hash2D(x, 19, 8423);
    const sx = x + Math.round((h1 - 0.5) * 14);
    if (sx < 12 || sx >= w - 12) continue;
    const sy = Math.round(shoreYArr[sx]);

    if (h1 > 0.64) {
      // Pedra costeira musgosa encravada na margem
      const sw = 7 + Math.floor(hash2D(x, 29, 8431) * 6);
      const sh = 5 + Math.floor(hash2D(x, 37, 8443) * 3);
      drawBeveledStone(surf, sx - Math.floor(sw / 2), sy - sh + 1, sw, sh, WHISPER_STONE_PALETTE, {
        rounded: true,
        moss: 0.6,
        toneShift: h1 > 0.82 ? 0 : -1,
        seed: 8500 + x,
      });
      // Reflexinho de espuma sob a pedra
      surf.setPixel(sx - 1, sy + 2, SHORE_BANK.foamMid);
      surf.setPixel(sx, sy + 2, SHORE_BANK.foamBright);
      surf.setPixel(sx + 1, sy + 2, SHORE_BANK.foamMid);
    } else if (h1 < 0.38) {
      // Tufo de grama pendente sobre o barranco
      drawGrassTuft(surf, sx, sy - 4, x % 3, bankGrassPal);
    }
  }
}

/**
 * Faixa de espuma animada que oscila suavemente contra a margem (34x10 art px).
 */
function drawFoamStrip(surf: PixelSurface, w: number, h: number): void {
  const cy = h * 0.5;
  for (let x = 2; x < w - 2; x++) {
    const t = (x - 2) / (w - 5);
    const arch = Math.sin(t * Math.PI);
    const yOff = Math.round(Math.sin(t * Math.PI * 2) * 1.1);
    const y = Math.round(cy + yOff);
    if (arch < 0.15) continue;

    const g = hash2D(x, y, 8609);
    if (arch > 0.45) {
      surf.setPixel(x, y, g > 0.55 ? SHORE_BANK.foamSpec : SHORE_BANK.foamBright, 220);
      surf.setPixel(x, y + 1, SHORE_BANK.foamMid, 160);
    } else {
      surf.setPixel(x, y, SHORE_BANK.foamMid, 175);
    }
    if (arch > 0.62 && g > 0.6) {
      surf.setPixel(x, y - 1, SHORE_BANK.foamSoft, 120);
    }
  }
}

/**
 * Marola horizontal pixel-art animada para o espelho d'água aberto (32x10 art px):
 * Filete horizontal nítido de luz lunar com sulco sombreado imediatamente abaixo.
 */
function drawWaterWavelet(surf: PixelSurface, w: number, h: number, bright: boolean): void {
  const cy = Math.floor(h * 0.5);
  for (let x = 3; x < w - 3; x++) {
    const t = (x - 3) / (w - 7);
    const env = Math.sin(t * Math.PI);
    if (env < 0.14) continue;

    if (bright) {
      // Filete principal horizontal + pequeno reflexo secundário deslocado abaixo
      surf.setPixel(
        x,
        cy - 1,
        env > 0.65 ? SHORE_BANK.moonBright : SHORE_BANK.moonMid,
        Math.round(env * 205)
      );
      if (env > 0.35) {
        surf.setPixel(x, cy, 0x162d4a, Math.round(env * 145));
      }
      if (x > 9 && x < w - 10 && env > 0.55) {
        surf.setPixel(x + 2, cy + 2, SHORE_BANK.moonSoft, Math.round(env * 125));
      }
    } else {
      surf.setPixel(x, cy, SHORE_BANK.foamMid, Math.round(env * 150));
      if (env > 0.3) {
        surf.setPixel(x, cy + 1, 0x12243d, Math.round(env * 165));
      }
    }
  }
}

/**
 * Brilho cintilante lunar em cruz pixel-art (9x9 art px).
 */
function drawMoonGlint(surf: PixelSurface): void {
  const c = 4;
  surf.setPixel(c, c, SHORE_BANK.foamSpec, 245);
  surf.setPixel(c - 1, c, SHORE_BANK.moonBright, 215);
  surf.setPixel(c + 1, c, SHORE_BANK.moonBright, 215);
  surf.setPixel(c - 2, c, SHORE_BANK.moonMid, 150);
  surf.setPixel(c + 2, c, SHORE_BANK.moonMid, 150);
  surf.setPixel(c - 3, c, SHORE_BANK.moonSoft, 85);
  surf.setPixel(c + 3, c, SHORE_BANK.moonSoft, 85);
  surf.setPixel(c, c - 1, SHORE_BANK.moonBright, 195);
  surf.setPixel(c, c + 1, SHORE_BANK.moonBright, 195);
  surf.setPixel(c, c - 2, SHORE_BANK.moonSoft, 100);
  surf.setPixel(c, c + 2, SHORE_BANK.moonSoft, 100);
}

/**
 * Anel concêntrico elíptico de marola para o entorno do píer e da pedra submersa (64x24 art px).
 */
function drawRippleRing(surf: PixelSurface, w: number, h: number): void {
  const cx = w * 0.5;
  const cy = h * 0.5;
  const rx = w * 0.45;
  const ry = h * 0.4;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const nx = (x - cx) / rx;
      const ny = (y - cy) / ry;
      const d = Math.hypot(nx, ny);
      const ringDist = Math.abs(d - 0.92);
      if (ringDist > 0.11) continue;

      const angle = Math.atan2(ny, nx);
      // Quebra orgânica do anel para parecer reflexo real de água
      const gap = Math.sin(angle * 4 + 0.5);
      if (gap < -0.55) continue;

      const a = Math.round((1 - ringDist / 0.11) * (0.55 + gap * 0.3) * 190);
      if (a > 12) {
        surf.setPixel(x, y, ny > 0 ? SHORE_BANK.foamBright : SHORE_BANK.foamMid, a);
      }
    }
  }
}

/**
 * Nenúfar / Vitória-régia gótica flutuante (26x18 art px), com ou sem flor lunar.
 */
function drawLilyPad(
  surf: PixelSurface,
  w: number,
  h: number,
  variant: 0 | 1 | 2
): void {
  const seed = 8700 + variant * 67;
  const cx = w * 0.5;
  const cy = h * 0.55;
  const rx = variant === 2 ? 9.5 : 10.5;
  const ry = variant === 2 ? 6.0 : 6.8;
  const notchAngle = variant === 0 ? 0.45 : variant === 1 ? -2.45 : -0.55;

  // Sombra suave na água sob a folha
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const nx = (x - cx) / (rx + 1.5);
      const ny = (y - (cy + 1.8)) / (ry + 1.2);
      const d = Math.hypot(nx, ny);
      if (d < 1) {
        surf.setPixel(x, y, 0x0b1a29, Math.round((1 - d) * 135));
      }
    }
  }

  // Corpo elíptico recortado da vitória-régia
  const mask = new Uint8Array(w * h);
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const nx = (x - cx) / rx;
      const ny = (y - cy) / ry;
      const d = Math.hypot(nx, ny);
      if (d > 1.0) continue;
      // Entalhe em "V" característico de folha de nenúfar
      const ang = Math.atan2(ny, nx);
      let diff = Math.abs(ang - notchAngle);
      if (diff > Math.PI) diff = Math.PI * 2 - diff;
      if (diff < 0.28 && d > 0.12) continue;
      mask[y * w + x] = 1;
    }
  }

  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const idx = y * w + x;
      if (!mask[idx]) continue;
      const isBorder = !mask[idx - 1] || !mask[idx + 1] || !mask[idx - w] || !mask[idx + w];
      if (isBorder) {
        surf.setPixel(x, y, LILY_PAL.outline);
        continue;
      }
      const nx = (x - cx) / rx;
      const ny = (y - cy) / ry;
      const d = Math.hypot(nx, ny);
      const g = hash2D(x, y, seed);
      const lum = 0.55 - nx * 0.28 - ny * 0.34 + (d > 0.72 ? 0.14 : 0) + (g - 0.5) * 0.14;

      let col: number;
      if (lum > 0.72) col = LILY_PAL.tip;
      else if (lum > 0.52) col = LILY_PAL.light;
      else if (lum > 0.34) col = LILY_PAL.mid;
      else col = LILY_PAL.dark;

      // Nervura radial sutil
      const ang = Math.atan2(ny, nx);
      if (Math.abs(Math.sin(ang * 4)) < 0.08 && d > 0.2 && d < 0.85) {
        col = LILY_PAL.dark;
      }
      surf.setPixel(x, y, col);
    }
  }

  // Flor de lótus lunar / rosada nas variantes 1 e 2
  if (variant === 1 || variant === 2) {
    const fx = Math.round(cx + (variant === 1 ? -1 : 1));
    const fy = Math.round(cy - 2);
    const pDark = variant === 1 ? LILY_PAL.petalDark : LILY_PAL.blushDark;
    const pMid = variant === 1 ? LILY_PAL.petalMid : LILY_PAL.blushMid;
    const pBright = variant === 1 ? LILY_PAL.petalBright : LILY_PAL.blushBright;

    // Pétalas externas abertas
    surf.setPixel(fx - 3, fy + 1, pDark);
    surf.setPixel(fx - 2, fy, pMid);
    surf.setPixel(fx + 3, fy + 1, pDark);
    surf.setPixel(fx + 2, fy, pMid);
    surf.setPixel(fx - 2, fy + 2, pDark);
    surf.setPixel(fx + 2, fy + 2, pDark);
    // Pétalas internas iluminadas
    surf.setPixel(fx - 1, fy - 1, pBright);
    surf.setPixel(fx + 1, fy - 1, pBright);
    surf.setPixel(fx, fy - 2, pBright);
    surf.setPixel(fx - 1, fy + 1, pMid);
    surf.setPixel(fx + 1, fy + 1, pMid);
    surf.setPixel(fx, fy + 1, pMid);
    // Miolo dourado
    surf.setPixel(fx, fy, LILY_PAL.center);
  }
}

/**
 * Touceira de juncos e taboas à beira do lago (34x44 art px).
 */
function drawLakeReeds(surf: PixelSurface, w: number, h: number, variant: 0 | 1): void {
  const seed = 8800 + variant * 89;
  const cx = w * 0.5;
  const baseY = h - 5;

  // Sombra úmida e ondulação de espuma na base dos juncos
  for (let dx = -12; dx <= 12; dx++) {
    const t = Math.abs(dx) / 12;
    surf.setPixel(Math.round(cx + dx), baseY + 1, 0x0b1824, Math.round((1 - t) * 140));
    if (Math.abs(dx) < 10 && hash2D(dx + 20, variant, seed) > 0.45) {
      surf.setPixel(Math.round(cx + dx), baseY + 2, SHORE_BANK.foamMid, Math.round((1 - t) * 155));
    }
  }

  // Lâminas finas e arqueadas de junco
  const blades: readonly {
    readonly bx: number;
    readonly height: number;
    readonly lean: number;
    readonly cattail: boolean;
  }[] =
    variant === 0
      ? [
          { bx: cx - 7, height: 24, lean: -7, cattail: false },
          { bx: cx - 4, height: 32, lean: -3, cattail: true },
          { bx: cx - 1, height: 28, lean: -1, cattail: false },
          { bx: cx + 2, height: 35, lean: 2, cattail: true },
          { bx: cx + 5, height: 26, lean: 5, cattail: false },
          { bx: cx + 8, height: 20, lean: 8, cattail: false },
        ]
      : [
          { bx: cx - 8, height: 21, lean: -7, cattail: false },
          { bx: cx - 4, height: 34, lean: -2, cattail: true },
          { bx: cx, height: 29, lean: 1, cattail: false },
          { bx: cx + 4, height: 30, lean: 4, cattail: true },
          { bx: cx + 7, height: 23, lean: 7, cattail: false },
        ];

  for (const b of blades) {
    const steps = b.height * 2;
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      const px = Math.round(b.bx + b.lean * t * t);
      const py = Math.round(baseY - t * b.height);
      const col =
        t < 0.22 ? REED_PAL.deep : t < 0.5 ? REED_PAL.dark : t < 0.78 ? REED_PAL.mid : t < 0.92 ? REED_PAL.light : REED_PAL.tip;
      surf.setPixel(px, py, col);
      // Espessura de 2px na metade inferior da folha
      if (t < 0.55) {
        surf.setPixel(px + 1, py, REED_PAL.outline);
      }
    }

    // Espiga aveludada marrom (taboa / cattail) perto do topo da haste
    if (b.cattail) {
      const tipX = Math.round(b.bx + b.lean * 0.68);
      const tipY = Math.round(baseY - b.height * 0.82);
      for (let dy = -3; dy <= 3; dy++) {
        surf.setPixel(tipX - 2, tipY + dy, REED_PAL.cattailOutline);
        surf.setPixel(tipX + 2, tipY + dy, REED_PAL.cattailOutline);
        surf.setPixel(tipX - 1, tipY + dy, REED_PAL.cattailLight);
        surf.setPixel(tipX, tipY + dy, REED_PAL.cattailMid);
        surf.setPixel(tipX + 1, tipY + dy, REED_PAL.cattailDark);
      }
      surf.setPixel(tipX - 1, tipY - 4, REED_PAL.cattailOutline);
      surf.setPixel(tipX, tipY - 4, REED_PAL.cattailOutline);
      surf.setPixel(tipX + 1, tipY - 4, REED_PAL.cattailOutline);
      surf.setPixel(tipX - 1, tipY + 4, REED_PAL.cattailOutline);
      surf.setPixel(tipX, tipY + 4, REED_PAL.cattailOutline);
      surf.setPixel(tipX + 1, tipY + 4, REED_PAL.cattailOutline);
      // Haste fina continuando acima da espiga
      surf.setPixel(tipX, tipY - 5, REED_PAL.tip);
      surf.setPixel(tipX, tipY - 6, REED_PAL.light);
    }
  }
}

/**
 * Registra todas as texturas procedurais de água, margem, ondas, nenúfares e juncos do Lago Negro.
 */
export function registerProceduralLakeWaterTextures(scene: Phaser.Scene): void {
  const bodyW = Math.ceil(LAKE_WORLD_W / LAKE_TEX_SCALE); // 2320
  const bodyH = Math.ceil(LAKE_WORLD_H / LAKE_TEX_SCALE); // 339

  createProceduralTexture(scene, LAKE_WATER_KEYS.body, bodyW, bodyH, (ctx, w, h) => {
    const surf = new PixelSurface(ctx, w, h);
    drawLakeBody(surf, w, h);
    surf.commit(ctx);
  });

  createProceduralTexture(scene, LAKE_WATER_KEYS.foamStrip, 34, 10, (ctx, w, h) => {
    const surf = new PixelSurface(ctx, w, h);
    drawFoamStrip(surf, w, h);
    surf.commit(ctx);
  });

  createProceduralTexture(scene, LAKE_WATER_KEYS.waveletA, 32, 10, (ctx, w, h) => {
    const surf = new PixelSurface(ctx, w, h);
    drawWaterWavelet(surf, w, h, true);
    surf.commit(ctx);
  });

  createProceduralTexture(scene, LAKE_WATER_KEYS.waveletB, 32, 10, (ctx, w, h) => {
    const surf = new PixelSurface(ctx, w, h);
    drawWaterWavelet(surf, w, h, false);
    surf.commit(ctx);
  });

  createProceduralTexture(scene, LAKE_WATER_KEYS.glint, 9, 9, (ctx, w, h) => {
    const surf = new PixelSurface(ctx, w, h);
    drawMoonGlint(surf);
    surf.commit(ctx);
  });

  createProceduralTexture(scene, LAKE_WATER_KEYS.rippleRing, 64, 24, (ctx, w, h) => {
    const surf = new PixelSurface(ctx, w, h);
    drawRippleRing(surf, w, h);
    surf.commit(ctx);
  });

  const lilyDefs: readonly (readonly [string, 0 | 1 | 2])[] = [
    [LAKE_WATER_KEYS.lily0, 0],
    [LAKE_WATER_KEYS.lily1, 1],
    [LAKE_WATER_KEYS.lily2, 2],
  ];
  for (const [key, variant] of lilyDefs) {
    createProceduralTexture(scene, key, 26, 18, (ctx, w, h) => {
      const surf = new PixelSurface(ctx, w, h);
      drawLilyPad(surf, w, h, variant);
      surf.commit(ctx);
    });
  }

  const reedDefs: readonly (readonly [string, 0 | 1])[] = [
    [LAKE_WATER_KEYS.reeds0, 0],
    [LAKE_WATER_KEYS.reeds1, 1],
  ];
  for (const [key, variant] of reedDefs) {
    createProceduralTexture(scene, key, 34, 44, (ctx, w, h) => {
      const surf = new PixelSurface(ctx, w, h);
      drawLakeReeds(surf, w, h, variant);
      surf.commit(ctx);
    });
  }
}
