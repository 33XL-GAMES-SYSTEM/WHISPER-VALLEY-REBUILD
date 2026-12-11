import Phaser from 'phaser';
import { createProceduralTexture, MAP_DEPTH } from './worldConfig';
import {
  createRng,
  drawBeveledStone,
  drawGrassTuft,
  PixelSurface,
  StonePalette,
  WHISPER_STONE_PALETTE,
} from './pixelArtUtils';

/**
 * Desenha uma faixa contínua de paralelepípedos góticos chanfrados com bordas orgânicas
 * (meio-fio irregular + musgo nas frestas + tufos sutis nas extremidades) que encaixa sem emenda.
 */
function buildVerticalRoadTexture(scene: Phaser.Scene): void {
  // 98x192 art px @ 3x = 294x576 world px (ciclo longo para zero repetição aparente)
  createProceduralTexture(scene, 'map_road_v_hq', 98, 192, (ctx, w, h) => {
    const surf = new PixelSurface(ctx, w, h);
    const rng = createRng(3101);

    // Leito escuro de argamassa/terra sob as pedras (deixando margem orgânica de 4px nas laterais)
    for (let y = 0; y < h; y++) {
      const jitterL = Math.round(Math.sin((y / h) * Math.PI * 6) * 1.3);
      const jitterR = Math.round(Math.cos((y / h) * Math.PI * 8 + 1) * 1.3);
      const x0 = 4 + jitterL;
      const x1 = w - 4 + jitterR;
      for (let x = x0; x < x1; x++) {
        const edge = x < x0 + 2 || x >= x1 - 2;
        surf.setPixel(x, y, edge ? 0x202b28 : 0x1e242f);
      }
    }

    // Fileiras horizontais de paralelepípedos: 18 fileiras (par!) cuja soma de (rh - 1) = 192 exatos -> ZERO emenda!
    const rowHeights = [11, 12, 11, 13, 11, 12, 11, 12, 12, 11, 13, 11, 12, 11, 12, 12, 11, 12];
    let curY = 0;
    for (let rowIdx = 0; rowIdx < rowHeights.length; rowIdx++) {
      const rh = rowHeights[rowIdx];
      const stagger = (rowIdx & 1) ? 7 : 0;

      // Pedra de meio-fio esquerda
      const curbLW = 13 + Math.floor(rng() * 4);
      const curbLX = 3 + ((rowIdx % 3) === 0 ? -1 : (rowIdx % 3) === 1 ? 1 : 0);
      drawBeveledStone(surf, curbLX, curY, curbLW, rh, WHISPER_STONE_PALETTE, {
        rounded: true,
        moss: 0.48,
        crack: rng() < 0.22,
        toneShift: -0.35,
        wrapped: true,
        seed: 400 + rowIdx * 17,
      });

      // Pedra de meio-fio direita
      const curbRW = 13 + Math.floor(rng() * 4);
      const curbRX = w - 3 - curbRW + (((rowIdx + 1) % 3) === 0 ? 1 : -1);
      drawBeveledStone(surf, curbRX, curY, curbRW, rh, WHISPER_STONE_PALETTE, {
        rounded: true,
        moss: 0.48,
        crack: rng() < 0.22,
        toneShift: -0.35,
        wrapped: true,
        seed: 700 + rowIdx * 19,
      });

      // Miolo de paralelepípedos entre os meios-fios
      let x = curbLX + curbLW - 1;
      const maxX = curbRX + 1;
      let colIdx = 0;
      while (x < maxX - 4) {
        const rem = maxX - x;
        const isLast = rem <= 17;
        const baseW = colIdx === 0 && stagger ? 10 + stagger : 11 + Math.floor(rng() * 8);
        const sw = isLast ? rem : Math.max(6, Math.min(baseW, rem - 8));
        const centerDist = Math.abs(x + sw / 2 - w / 2) / (w / 2);
        // Centro levemente mais gasto/claro pelo tráfego
        const tone = (0.35 - centerDist * 0.55) + (rng() - 0.5) * 0.7;
        drawBeveledStone(surf, x, curY, sw, rh, WHISPER_STONE_PALETTE, {
          rounded: true,
          moss: centerDist > 0.55 ? 0.35 : 0.10,
          crack: rng() < 0.16,
          toneShift: tone,
          wrapped: true,
          seed: 1000 + rowIdx * 97 + colIdx * 31,
        });
        if (isLast) break;
        x += sw - 1;
        colIdx++;
      }

      curY += rh - 1;
    }

    // Tufinhos de grama abraçando as bordas externas do meio-fio
    for (let i = 0; i < 24; i++) {
      const gy = Math.floor((i / 24) * h + rng() * 5);
      const isRight = i % 2 === 1;
      drawGrassTuft(
        surf,
        isRight ? w - 3 : 2,
        gy,
        2,
        { root: 0x24332e, mid: 0x3f544a, tip: 0x627968 },
        true
      );
    }

    surf.commit(ctx);
  });
}

function buildHorizontalRoadTexture(scene: Phaser.Scene): void {
  // 192x66 art px @ 3x = 576x198 world px (zero faixa preta no topo, bordas orgânicas!)
  createProceduralTexture(scene, 'map_road_h_hq', 192, 66, (ctx, w, h) => {
    const surf = new PixelSurface(ctx, w, h);
    const rng = createRng(5209);

    // Leito escuro de argamassa
    for (let x = 0; x < w; x++) {
      const jitterT = Math.round(Math.sin((x / w) * Math.PI * 6) * 1.2);
      const jitterB = Math.round(Math.cos((x / w) * Math.PI * 8 + 0.7) * 1.2);
      const y0 = 4 + jitterT;
      const y1 = h - 4 + jitterB;
      for (let y = y0; y < y1; y++) {
        const edge = y < y0 + 2 || y >= y1 - 2;
        surf.setPixel(x, y, edge ? 0x202b28 : 0x1e242f);
      }
    }

    // Faixas horizontais (meio-fio superior, 4 fileiras centrais de pedras, meio-fio inferior)
    const bands: readonly { y: number; bh: number; isCurb: boolean }[] = [
      { y: 3, bh: 11, isCurb: true },
      { y: 13, bh: 11, isCurb: false },
      { y: 23, bh: 12, isCurb: false },
      { y: 34, bh: 11, isCurb: false },
      { y: 44, bh: 10, isCurb: false },
      { y: 53, bh: 10, isCurb: true },
    ];

    for (let bi = 0; bi < bands.length; bi++) {
      const band = bands[bi];
      const offset = (bi & 1) ? 7 : 0;
      let x = -offset;
      let idx = 0;
      while (x < w - offset) {
        const rem = w - offset - x;
        if (rem < 5) break;
        const isLast = rem <= 19;
        const baseW = band.isCurb ? 14 + Math.floor(rng() * 7) : 12 + Math.floor(rng() * 9);
        // Última pedra ganha +1px para sobrepor a borda esquerda da primeira pedra com wrapped: true (zero linha dupla!)
        const sw = isLast ? rem + 1 : Math.max(6, Math.min(baseW, rem - 9));
        const dyJitter = band.isCurb ? ((idx % 3 === 0 ? -1 : idx % 3 === 1 ? 1 : 0)) : 0;
        const centerDist = Math.abs(band.y + band.bh / 2 - h / 2) / (h / 2);
        const tone = band.isCurb ? -0.35 : (0.3 - centerDist * 0.45) + (rng() - 0.5) * 0.7;

        drawBeveledStone(surf, x, band.y + dyJitter, sw, band.bh, WHISPER_STONE_PALETTE, {
          rounded: true,
          moss: band.isCurb ? 0.45 : centerDist > 0.5 ? 0.25 : 0.08,
          crack: rng() < 0.16,
          toneShift: tone,
          wrapped: true,
          seed: 2200 + bi * 131 + idx * 29,
        });
        if (isLast) break;
        x += sw - 1;
        idx++;
      }
    }

    // Tufos sutis de grama abraçando as bordas superior e inferior
    for (let i = 0; i < 22; i++) {
      const gx = Math.floor((i / 22) * w + rng() * 5);
      const isBot = i % 2 === 1;
      drawGrassTuft(
        surf,
        gx,
        isBot ? h - 2 : 4,
        2,
        { root: 0x24332e, mid: 0x3f544a, tip: 0x627968 },
        true
      );
    }

    surf.commit(ctx);
  });
}

function buildCrossroadTexture(scene: Phaser.Scene): void {
  // 106x74 art px @ 3x = 318x222 world px — braços com largura exata das estradas (90x58 miolo)
  // e cantos externos transparentes com meios-fios internos arredondados (zero caixa escura!)
  createProceduralTexture(scene, 'map_road_cross_hq', 106, 74, (ctx, w, h) => {
    const surf = new PixelSurface(ctx, w, h);
    const rng = createRng(7717);
    const cx = w / 2;
    const cy = h / 2;

    // Máscara exata da interseção (faixa vertical x=8..97, faixa horizontal y=8..65 + chanfro curvo nos 4 cantos)
    const inJunction = (x: number, y: number): boolean => {
      const inV = x >= 8 && x < w - 8;
      const inH = y >= 8 && y < h - 8;
      if (inV || inH) return true;
      const dx = x < 8 ? 8 - x : x - (w - 9);
      const dy = y < 8 ? 8 - y : y - (h - 9);
      return dx + dy <= 5;
    };

    // Argamassa escura apenas no miolo (nunca nas pontas abertas x<4, x>=w-4, y<4, y>=h-4 para zero faixa escura na emenda!)
    for (let y = 4; y < h - 4; y++) {
      for (let x = 4; x < w - 4; x++) {
        if (inJunction(x, y)) surf.setPixel(x, y, 0x1e242f);
      }
    }

    // Paralelepípedos preenchendo toda a cruz com encaixe orgânico nas 4 saídas
    const rowHeights = [10, 11, 11, 12, 11, 11, 10];
    let y = 0;
    for (let r = 0; r < rowHeights.length && y < h; r++) {
      const rh = Math.min(rowHeights[r], h - y);
      if (rh < 6) break;
      // Nas fileiras ímpares começa em x=-5 para nunca deixar fresta escura na borda esquerda!
      let x = (r & 1) ? -5 : 0;
      let c = 0;
      while (x < w - 3) {
        const remX = w - x;
        const isLastCol = remX <= 16;
        const sw = isLastCol ? remX : Math.min(13 + Math.floor(rng() * 5), remX - 6);
        const mx = Math.max(0, Math.min(w - 1, Math.floor(x + sw / 2)));
        const my = Math.max(0, Math.min(h - 1, Math.floor(y + rh / 2)));
        if (inJunction(mx, my) && sw >= 6) {
          drawBeveledStone(surf, x, y, sw, rh, WHISPER_STONE_PALETTE, {
            rounded: true,
            moss: 0.14,
            crack: rng() < 0.14,
            toneShift: (rng() - 0.5) * 0.45,
            seed: 4100 + r * 71 + c * 23,
          });
        }
        if (isLastCol) break;
        x += Math.max(5, sw - 1);
        c++;
      }
      y += Math.max(5, rh - 1);
    }

    // Recorta apenas os 4 cantos de grama externos mantendo as 4 saídas totalmente limpas
    for (let py = 0; py < h; py++) {
      for (let px = 0; px < w; px++) {
        if (!inJunction(px, py)) {
          const i = (py * w + px) * 4;
          surf.data[i + 3] = 0;
        }
      }
    }

    // Medalhão central de lajes radiais antigas
    const ringCount = 12;
    const ringRadius = 20;
    for (let i = 0; i < ringCount; i++) {
      const ang = (i / ringCount) * Math.PI * 2;
      const sx = Math.round(cx + Math.cos(ang) * ringRadius - 6);
      const sy = Math.round(cy + Math.sin(ang) * (ringRadius * 0.85) - 5);
      drawBeveledStone(surf, sx, sy, 12, 10, WHISPER_STONE_PALETTE, {
        rounded: true,
        moss: 0.16,
        toneShift: 0.32,
        seed: 4900 + i * 23,
      });
    }
    drawBeveledStone(surf, Math.round(cx - 10), Math.round(cy - 9), 20, 18, WHISPER_STONE_PALETTE, {
      rounded: true,
      crack: true,
      moss: 0.08,
      toneShift: 0.42,
      seed: 4999,
    });

    // Tufinhos de grama nos 4 cantos arredondados externos
    const corners: readonly [number, number][] = [[4, 6], [w - 5, 6], [4, h - 4], [w - 5, h - 4]];
    for (let i = 0; i < corners.length; i++) {
      drawGrassTuft(surf, corners[i][0], corners[i][1], 2, {
        root: 0x24332e,
        mid: 0x3f544a,
        tip: 0x627968,
      });
    }

    surf.commit(ctx);
  });
}

function buildRoadEndCapTexture(scene: Phaser.Scene): void {
  // 80x76 art px @ 3x = 240x228 world px (extremidade esquerda; flipX para a direita!)
  createProceduralTexture(scene, 'map_road_cap_hq', 80, 76, (ctx, w, h) => {
    const surf = new PixelSurface(ctx, w, h);
    const rng = createRng(8831);

    // Transição orgânica da estrada (direita -> esquerda) dissolvendo-se em pedras soltas na grama
    const stones: readonly [number, number, number, number, number][] = [
      // Conexão cheia à direita (x=46..79)
      [64, 8, 15, 11, 0.3],
      [63, 18, 16, 12, 0.15],
      [65, 29, 14, 12, 0.1],
      [63, 40, 16, 11, 0.15],
      [64, 50, 15, 11, 0.35],
      [50, 11, 15, 11, 0.35],
      [48, 21, 16, 12, 0.2],
      [51, 32, 15, 12, 0.15],
      [48, 43, 16, 11, 0.25],
      [52, 53, 13, 10, 0.45],
      // Pedras intermediárias espaçando-se
      [36, 15, 14, 10, 0.5],
      [33, 26, 15, 11, 0.3],
      [35, 38, 14, 11, 0.35],
      [38, 49, 13, 10, 0.5],
      // Lajes soltas na ponta oeste
      [21, 22, 13, 10, 0.55],
      [23, 35, 14, 10, 0.45],
      [18, 46, 11, 9, 0.65],
      // Pedras de marco laterais (mais encorpadas e musgosas)
      [8, 14, 14, 12, 0.72],
      [10, 50, 15, 12, 0.75],
      [6, 31, 12, 10, 0.6],
    ];

    for (let i = 0; i < stones.length; i++) {
      const [sx, sy, sw, sh, moss] = stones[i];
      drawBeveledStone(surf, sx, sy, sw, sh, WHISPER_STONE_PALETTE, {
        rounded: true,
        moss,
        crack: i % 4 === 0,
        toneShift: (rng() - 0.5) * 0.6,
        seed: 8900 + i * 37,
      });
    }

    // Tufinhos de grama nascendo entre as pedras da extremidade
    const tufts: readonly [number, number][] = [
      [16, 26], [28, 18], [32, 48], [46, 10], [45, 62], [20, 42], [12, 30],
    ];
    for (let i = 0; i < tufts.length; i++) {
      drawGrassTuft(surf, tufts[i][0], tufts[i][1], i % 3, {
        root: 0x22302b,
        mid: 0x41564b,
        tip: 0x677e6c,
      });
    }

    surf.commit(ctx);
  });
}

/**
 * Gera tiras artesanais de lajes antigas (horizontais, diagonais em degrau e agrupamentos soltos),
 * tanto na paleta padrão da vila quanto na paleta com geada do Cemitério.
 */
function buildFlagstoneTextures(scene: Phaser.Scene): void {
  const drawWeatheredSlab = (
    surf: PixelSurface,
    x: number,
    y: number,
    sw: number,
    sh: number,
    pal: StonePalette,
    moss: number,
    frost: number,
    crack: boolean,
    toneShift: number,
    seed: number
  ) => {
    // Sombra suave de contato no chão logo abaixo da laje
    surf.fillRect(x + 1, y + sh - 1, Math.max(2, sw - 2), 2, 0x10181b, 120);
    drawBeveledStone(surf, x, y, sw, sh, pal, {
      rounded: true,
      moss,
      frost,
      crack,
      toneShift,
      seed,
    });
  };

  const buildHorizontalStrip = (key: string, pal: StonePalette, frost: number, seedBase: number) => {
    // 260x68 art px @ 3x = 780x204 world px
    createProceduralTexture(scene, key, 260, 68, (ctx, w, h) => {
      const surf = new PixelSurface(ctx, w, h);
      const rng = createRng(seedBase);

      const courses: readonly { y: number; ch: number; density: number }[] = [
        { y: 6, ch: 16, density: 0.74 },
        { y: 20, ch: 18, density: 0.94 },
        { y: 37, ch: 16, density: 0.76 },
      ];

      for (let ci = 0; ci < courses.length; ci++) {
        const c = courses[ci];
        let x = 6 + (ci === 1 ? 0 : 10);
        let idx = 0;
        while (x < w - 18) {
          const sw = 18 + Math.floor(rng() * 20);
          const sh = c.ch - Math.floor(rng() * 3);
          const keep = rng() < c.density;
          if (keep && x + sw < w - 4) {
            const dy = Math.floor(rng() * 4) - 1;
            drawWeatheredSlab(
              surf,
              x,
              c.y + dy,
              sw,
              sh,
              pal,
              frost > 0 ? 0.14 : 0.42,
              frost,
              rng() < 0.28,
              (rng() - 0.5) * 0.65,
              seedBase + ci * 211 + idx * 43
            );
            // Pequena pedra de encaixe desgastada ao lado para quebrar qualquer rigidez retangular
            if (rng() < 0.35 && sh >= 13) {
              drawWeatheredSlab(
                surf,
                x + sw - 6,
                c.y + dy + Math.floor(sh * 0.42),
                10 + Math.floor(rng() * 6),
                Math.ceil(sh * 0.62),
                pal,
                frost > 0 ? 0.12 : 0.48,
                frost * 0.7,
                false,
                -0.25,
                seedBase + ci * 313 + idx * 59
              );
            }
          }
          x += sw + (keep ? 2 : 7);
          idx++;
        }
      }

      if (frost < 0.3) {
        for (let i = 0; i < 22; i++) {
          const tx = 14 + Math.floor(rng() * (w - 28));
          const ty = i % 2 === 0 ? 9 + Math.floor(rng() * 8) : h - 12 + Math.floor(rng() * 6);
          drawGrassTuft(surf, tx, ty, i % 3, {
            root: 0x22302b,
            mid: 0x3e5348,
            tip: 0x627866,
          });
        }
      }

      surf.commit(ctx);
    });
  };

  buildHorizontalStrip('map_flagstone_h_hq', WHISPER_STONE_PALETTE, 0, 9101);

  // Segmento diagonal em curva orgânica (muralha curva do lago + degraus do cemitério)
  const buildDiagonalStrip = (key: string, pal: StonePalette, frost: number, seedBase: number) => {
    createProceduralTexture(scene, key, 256, 146, (ctx, w, h) => {
      const surf = new PixelSurface(ctx, w, h);
      const rng = createRng(seedBase);

      const steps = 12;
      for (let s = 0; s < steps; s++) {
        const t = s / (steps - 1);
        const bx = Math.round(6 + t * (w - 46));
        const by = Math.round(h - 44 - t * (h - 60));

        for (let layer = 0; layer < 3; layer++) {
          if (layer === 2 && rng() > 0.68) continue;
          const sw = 18 + Math.floor(rng() * 18);
          const sh = 12 + Math.floor(rng() * 5);
          const ox = bx + (layer === 1 ? 7 : layer === 2 ? -5 : 0) + Math.floor(rng() * 4 - 2);
          const oy = by + layer * 12 - 7;
          drawWeatheredSlab(
            surf,
            ox,
            oy,
            sw,
            sh,
            pal,
            frost > 0 ? 0.12 : 0.44,
            frost,
            rng() < 0.25,
            (rng() - 0.5) * 0.6,
            seedBase + s * 97 + layer * 31
          );
        }
      }

      if (frost < 0.3) {
        for (let i = 0; i < 14; i++) {
          const t = (i + 0.5) / 14;
          const gx = Math.round(16 + t * (w - 40));
          const gy = Math.round(h - 22 - t * (h - 58) + (i % 2 === 0 ? 15 : -17));
          drawGrassTuft(surf, gx, gy, i % 3, {
            root: 0x22302b,
            mid: 0x3e5348,
            tip: 0x627866,
          });
        }
      }

      surf.commit(ctx);
    });
  };

  buildDiagonalStrip('map_flagstone_diag_hq', WHISPER_STONE_PALETTE, 0, 9407);

  // Agrupamento natural de lajes desgastadas (leste do poço azul + soleiras da Pousada e Templo)
  createProceduralTexture(scene, 'map_flagstone_patch_hq', 168, 56, (ctx, w, h) => {
    const surf = new PixelSurface(ctx, w, h);
    const rng = createRng(9719);
    const blocks: readonly [number, number, number, number][] = [
      [10, 12, 24, 14],
      [33, 15, 19, 13],
      [53, 8, 26, 15],
      [79, 14, 22, 14],
      [102, 10, 24, 15],
      [127, 16, 19, 13],
      [20, 26, 23, 14],
      [44, 29, 27, 14],
      [72, 23, 22, 15],
      [95, 28, 25, 14],
      [121, 26, 22, 14],
      [144, 22, 14, 12],
    ];
    for (let i = 0; i < blocks.length; i++) {
      const [bx, by, bw, bh] = blocks[i];
      drawWeatheredSlab(
        surf,
        bx,
        by,
        bw,
        bh,
        WHISPER_STONE_PALETTE,
        0.46,
        0,
        i % 3 === 0,
        (rng() - 0.5) * 0.65,
        9800 + i * 29
      );
    }
    for (let i = 0; i < 10; i++) {
      drawGrassTuft(surf, 14 + i * 16, i % 2 === 0 ? 11 : 46, i % 3, {
        root: 0x22302b,
        mid: 0x3e5348,
        tip: 0x627866,
      });
    }
    surf.commit(ctx);
  });
}

/**
 * Camada de Caminhos de Pedra, Paralelepípedos e Terraços de Lajes Antigas (100% Pixel-Art Artesanal):
 * - Estrada vertical central (porta do Templo até o Píer do Lago)
 * - Avenida horizontal principal (spawn oeste até a entrada das Ruínas a leste)
 * - Praça central da encruzilhada com medalhão de pedras
 * - Pontas orgânicas de paralelepípedos dissolvendo na grama
 * - Muralha curva de lajes ao norte do Lago Negro + terraço nevado do Cemitério + soleiras
 */
export function buildRoadsLayer(scene: Phaser.Scene): void {
  buildVerticalRoadTexture(scene);
  buildHorizontalRoadTexture(scene);
  buildCrossroadTexture(scene);
  buildRoadEndCapTexture(scene);
  buildFlagstoneTextures(scene);

  // 1. Terraços de lajes de pedra (muralha curva do lago, detalhe do poço azul, soleiras e cemitério)
  const flagstonePlacements: readonly {
    key: string;
    x: number;
    y: number;
    w: number;
    h: number;
    flipX?: boolean;
    alpha?: number;
  }[] = [
    // Curva oeste subindo até o arco central do lago
    { key: 'map_flagstone_diag_hq', x: 2210, y: 5340, w: 690, h: 400 },
    { key: 'map_flagstone_diag_hq', x: 2640, y: 5035, w: 768, h: 438 },
    // Faixa horizontal norte do lago (lado esquerdo do píer)
    { key: 'map_flagstone_h_hq', x: 3320, y: 4945, w: 780, h: 204 },
    { key: 'map_flagstone_h_hq', x: 4060, y: 4940, w: 780, h: 204, flipX: true },
    { key: 'map_flagstone_h_hq', x: 4780, y: 4945, w: 675, h: 204 },
    // Faixa horizontal norte do lago (lado direito do píer)
    { key: 'map_flagstone_h_hq', x: 5700, y: 4945, w: 780, h: 204, flipX: true },
    { key: 'map_flagstone_h_hq', x: 6440, y: 4950, w: 780, h: 204 },
    // Curva leste descendo em direção ao poço de palha
    { key: 'map_flagstone_diag_hq', x: 7180, y: 5035, w: 768, h: 438, flipX: true },
    { key: 'map_flagstone_diag_hq', x: 7660, y: 5315, w: 690, h: 396, flipX: true },
    // Lajes desgastadas a leste do poço azul (fiel ao original!)
    { key: 'map_flagstone_patch_hq', x: 2945, y: 4380, w: 504, h: 168 },
    // Soleiras discretas na porta da Pousada e na entrada do Templo
    { key: 'map_flagstone_patch_hq', x: 6020, y: 2745, w: 460, h: 150, alpha: 0.85 },
    { key: 'map_flagstone_patch_hq', x: 5345, y: 970, w: 480, h: 154, alpha: 0.88 },
    // Terraço de lajes antigas musgosas do Cemitério ao norte (envolto pela neblina)
    { key: 'map_flagstone_diag_hq', x: 2820, y: 740, w: 740, h: 420, flipX: true, alpha: 0.80 },
    { key: 'map_flagstone_h_hq', x: 3140, y: 1125, w: 780, h: 204, alpha: 0.92 },
    { key: 'map_flagstone_h_hq', x: 3890, y: 1135, w: 780, h: 204, flipX: true, alpha: 0.90 },
    { key: 'map_flagstone_h_hq', x: 4640, y: 1130, w: 780, h: 204, alpha: 0.88 },
  ];

  for (const f of flagstonePlacements) {
    const img = scene.add
      .image(f.x, f.y, f.key)
      .setOrigin(0, 0)
      .setDisplaySize(f.w, f.h)
      .setDepth(MAP_DEPTH.ROADS - 4);
    if (f.flipX) img.setFlipX(true);
    if (f.alpha !== undefined) img.setAlpha(f.alpha);
  }

  // 2. Estrada vertical central (Templo y=1030 até o Píer y=5145)
  scene.add
    .tileSprite(5436, 1030, 294, 5145 - 1030, 'map_road_v_hq')
    .setOrigin(0, 0)
    .setTileScale(3, 3)
    .setDepth(MAP_DEPTH.ROADS);

  // 3. Avenida horizontal principal (x=1840 até x=9640)
  scene.add
    .tileSprite(1840, 2970, 9640 - 1840, 198, 'map_road_h_hq')
    .setOrigin(0, 0)
    .setTileScale(3, 3)
    .setDepth(MAP_DEPTH.ROADS + 1);

  // 4. Praça central da encruzilhada (encaixe exato sem borda escura excedente!)
  scene.add
    .image(5424, 2958, 'map_road_cross_hq')
    .setOrigin(0, 0)
    .setDisplaySize(318, 222)
    .setDepth(MAP_DEPTH.ROADS + 2);

  // 5. Extremidades orgânicas da avenida (oeste no spawn e leste na entrada das Ruínas)
  scene.add
    .image(1624, 2955, 'map_road_cap_hq')
    .setOrigin(0, 0)
    .setDisplaySize(240, 228)
    .setDepth(MAP_DEPTH.ROADS + 3);

  scene.add
    .image(9616, 2955, 'map_road_cap_hq')
    .setOrigin(0, 0)
    .setDisplaySize(240, 228)
    .setFlipX(true)
    .setDepth(MAP_DEPTH.ROADS + 3);
}
