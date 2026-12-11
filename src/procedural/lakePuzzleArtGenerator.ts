import { hash2D, PixelSurface } from './map/pixelArtUtils';

/**
 * Gerador 100% Procedural da Ilustração "Pedra do Lago" (160x160 art px -> 16 peças 40x40)
 * para o Puzzle do Lago (`lakePuzzle.ts`):
 * - Céu noturno estrelado com lua crescente, névoa prateada e silhuetas de pinheiros
 * - Monólito antigo de basalto cinza-azulado emergindo do Lago Negro com musgo e flores noturnas
 * - Selo Celestial de Abraxas gravado em ouro e ciano luminoso no centro (anéis rúnicos, triângulos, olho)
 * - Base submersa nas águas espelhadas do Lago Negro com reflexos cintilantes, juncos e vitória-régia
 *
 * Cada quadrante possui marcos visuais únicos e bem legíveis para tornar o quebra-cabeça 4x4
 * tanto belíssimo quanto gostoso de montar!
 */

export const LAKE_PUZZLE_ART_SIZE = 160;
export const LAKE_PUZZLE_ROWS = 4;
export const LAKE_PUZZLE_COLS = 4;

let cachedTileUrls: string[] | null = null;

function lerpRgb(c1: number, c2: number, t: number): number {
  const k = Math.max(0, Math.min(1, t));
  const r1 = (c1 >> 16) & 255;
  const g1 = (c1 >> 8) & 255;
  const b1 = c1 & 255;
  const r2 = (c2 >> 16) & 255;
  const g2 = (c2 >> 8) & 255;
  const b2 = c2 & 255;
  const r = Math.round(r1 + (r2 - r1) * k);
  const g = Math.round(g1 + (g2 - g1) * k);
  const b = Math.round(b1 + (b2 - b1) * k);
  return (r << 16) | (g << 8) | b;
}

function drawGlowSegment(
  surf: PixelSurface,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  coreRgb: number,
  glowRgb: number,
  thick = 1.15
): void {
  const dist = Math.hypot(x1 - x0, y1 - y0);
  const steps = Math.max(1, Math.ceil(dist * 2.2));
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const cx = x0 + (x1 - x0) * t;
    const cy = y0 + (y1 - y0) * t;
    const ix = Math.round(cx);
    const iy = Math.round(cy);
    for (let dy = -2; dy <= 2; dy++) {
      for (let dx = -2; dx <= 2; dx++) {
        const d = Math.hypot(dx, dy);
        if (d <= thick) {
          surf.setPixel(ix + dx, iy + dy, coreRgb, 255);
        } else if (d <= thick + 1.1) {
          surf.setPixel(ix + dx, iy + dy, glowRgb, 105);
        }
      }
    }
  }
}

function drawPineSilhouette(
  surf: PixelSurface,
  baseX: number,
  baseY: number,
  height: number,
  maxHalfW: number,
  rgbDark: number,
  rgbRim: number
): void {
  const topY = baseY - height;
  for (let y = topY; y <= baseY; y++) {
    const t = (y - topY) / Math.max(1, height);
    const tierWave = ((y - topY) % 8) / 8;
    const hw = Math.round((t * 0.72 + tierWave * 0.28 * t) * maxHalfW);
    for (let dx = -hw; dx <= hw; dx++) {
      const col = dx <= -hw + 1 && t < 0.85 ? rgbRim : rgbDark;
      surf.setPixel(baseX + dx, y, col);
    }
  }
}

/** Desenha a pintura completa 160x160 da "Pedra do Lago" em um PixelSurface */
export function drawLakeMonolithArtwork(surf: PixelSurface): void {
  const W = LAKE_PUZZLE_ART_SIZE;
  const H = LAKE_PUZZLE_ART_SIZE;
  const cx = 80;
  const waterY = 124;

  // =========================================================================
  // 1. CÉU NOTURNO ESTRELADO + NÉVOA DE WHISPER VALLEY (y = 0..waterY)
  // =========================================================================
  for (let y = 0; y < waterY; y++) {
    const t = y / waterY;
    const baseSky =
      t < 0.55
        ? lerpRgb(0x060b16, 0x101c2e, t / 0.55)
        : lerpRgb(0x101c2e, 0x1b3042, (t - 0.55) / 0.45);
    for (let x = 0; x < W; x++) {
      // Dither sutil no gradiente + faixas suaves de bruma azulada
      const mistWave =
        Math.sin(x * 0.055 + y * 0.08) * 0.5 + Math.cos(x * 0.03 - y * 0.04) * 0.5;
      const nearHorizon = Math.max(0, (y - 68) / (waterY - 68));
      let col = baseSky;
      if (mistWave > 0.35 && nearHorizon > 0.15) {
        col = lerpRgb(col, 0x2c4b5e, nearHorizon * 0.38);
      }
      // Halo suave ao redor da lua (24, 22)
      const moonDist = Math.hypot(x - 24, y - 22);
      if (moonDist < 26) {
        col = lerpRgb(col, 0x5c8ab5, Math.pow(1 - moonDist / 26, 2) * 0.45);
      }
      // Halo místico tênue atrás do topo do monólito (80, 74)
      const monolithAura = Math.hypot((x - cx) * 0.85, (y - 74) * 0.9);
      if (monolithAura < 68) {
        col = lerpRgb(col, 0x235269, Math.pow(1 - monolithAura / 68, 2) * 0.36);
      }
      surf.setPixel(x, y, col);
    }
  }

  // Estrelas cintilantes no céu noturno (mais densas na metade superior)
  for (let y = 3; y < 74; y++) {
    for (let x = 3; x < W - 3; x++) {
      const h = hash2D(x, y, 777);
      if (h > 0.9935) {
        const bright = h > 0.9975;
        surf.setPixel(x, y, bright ? 0xf2fbff : 0x9ec5e6);
        if (bright) {
          surf.setPixel(x - 1, y, 0x6ea3cf, 140);
          surf.setPixel(x + 1, y, 0x6ea3cf, 140);
          surf.setPixel(x, y - 1, 0x6ea3cf, 140);
          surf.setPixel(x, y + 1, 0x6ea3cf, 140);
        }
      }
    }
  }

  // Lua Crescente luminosa no quadrante superior esquerdo (24, 22)
  for (let y = 11; y <= 33; y++) {
    for (let x = 13; x <= 35; x++) {
      const d1 = Math.hypot(x - 24, y - 22);
      const d2 = Math.hypot(x - 28.5, y - 19.5);
      if (d1 <= 9.2 && d2 >= 7.6) {
        const rim = d1 > 7.4 || d2 < 8.6;
        surf.setPixel(x, y, rim ? 0xfff8db : 0xd8ecff);
      }
    }
  }

  // Constelação dourada sutil no quadrante superior direito (x = 122..148, y = 14..38)
  const constellation: readonly (readonly [number, number])[] = [
    [125, 18], [134, 14], [144, 22], [138, 32], [128, 28],
  ];
  for (let i = 0; i < constellation.length - 1; i++) {
    const [x0, y0] = constellation[i];
    const [x1, y1] = constellation[i + 1];
    const steps = 16;
    for (let s = 1; s < steps; s++) {
      const px = Math.round(x0 + ((x1 - x0) * s) / steps);
      const py = Math.round(y0 + ((y1 - y0) * s) / steps);
      if (s % 2 === 0) surf.setPixel(px, py, 0x5c85ab, 120);
    }
  }
  for (const [sx, sy] of constellation) {
    surf.setPixel(sx, sy, 0xfff3c4);
    surf.setPixel(sx - 1, sy, 0x8cc2e8, 160);
    surf.setPixel(sx + 1, sy, 0x8cc2e8, 160);
    surf.setPixel(sx, sy - 1, 0x8cc2e8, 160);
    surf.setPixel(sx, sy + 1, 0x8cc2e8, 160);
  }

  // Silhuetas de pinheiros enevoados nas margens laterais do lago
  drawPineSilhouette(surf, 10, waterY, 72, 16, 0x0b161d, 0x203b4a);
  drawPineSilhouette(surf, 24, waterY, 52, 13, 0x0f1f26, 0x294a59);
  drawPineSilhouette(surf, 149, waterY, 76, 17, 0x0b161d, 0x1e3847);
  drawPineSilhouette(surf, 134, waterY, 50, 12, 0x0f1f26, 0x264654);

  // =========================================================================
  // 2. MONÓLITO ANTIGO DA PEDRA DO LAGO (x = 26..134, y = 14..132)
  // =========================================================================
  const ST = {
    outline: 0x091017,
    deep: 0x192530,
    dark: 0x263745,
    mid: 0x394f61,
    light: 0x546e82,
    bright: 0x7b98ad,
    rim: 0xa6c4d6,
    mossDark: 0x1a3827,
    mossMid: 0x2e5e3d,
    mossLight: 0x568c58,
  } as const;

  const monolithHalfW = (y: number): number => {
    if (y < 14 || y > 132) return 0;
    if (y < 26) {
      // Ápice pontiagudo em arco gótico
      const t = (y - 14) / 12;
      return Math.round(4 + Math.pow(t, 0.78) * 34);
    }
    if (y < 36) {
      // Ombros escalonados do monólito
      return 42 + Math.round(((y - 26) / 10) * 6);
    }
    if (y <= 118) {
      // Corpo principal levemente irregular esculpido na rocha
      const chip = Math.round(Math.sin(y * 0.21) * 1.4);
      return 48 + chip;
    }
    // Base/plinto largo entrando na água (y = 119..132)
    return 54 + Math.min(4, Math.floor((y - 119) * 0.4));
  };

  for (let y = 14; y <= 132; y++) {
    const hw = monolithHalfW(y);
    if (hw <= 0) continue;
    for (let dx = -hw; dx <= hw; dx++) {
      const x = cx + dx;
      const g = hash2D(x, y, 503);
      const blockV = hash2D(Math.floor(x / 6), Math.floor(y / 6), 509);
      const edgeDist = hw - Math.abs(dx);
      const isLeft = dx < 0;

      let col: number;
      if (edgeDist === 0 || y === 14 || y === 132) {
        col = ST.outline;
      } else if (edgeDist <= 2) {
        col = isLeft ? (y < 95 ? ST.rim : ST.bright) : ST.deep;
      } else if (edgeDist <= 5 && y >= 34 && y <= 116) {
        // Moldura lateral canelada em alto-relevo
        col = edgeDist === 5 ? ST.outline : isLeft ? ST.bright : ST.dark;
      } else if (y === 35 || y === 118 || y === 123) {
        // Frisos horizontais gravados
        col = ST.outline;
      } else if (y === 36 || y === 119) {
        col = dx < 12 ? ST.bright : ST.light;
      } else {
        // Face principal da pedra com textura de ardósia antiga
        const distCenter = Math.hypot(dx / 44, (y - 78) / 42);
        const shadeBias = -dx * 0.008 - (y - 60) * 0.004 + (blockV - 0.5) * 0.35;
        if (distCenter < 0.78) {
          // Fundo rebaixado do medalhão central (mais escuro para fazer o selo brilhar!)
          col = shadeBias + g * 0.2 > 0.25 ? ST.mid : shadeBias > -0.15 ? ST.dark : ST.deep;
        } else {
          col =
            shadeBias + g * 0.25 > 0.35
              ? ST.bright
              : shadeBias + g * 0.2 > 0.05
                ? ST.light
                : shadeBias > -0.25
                  ? ST.mid
                  : ST.dark;
        }
      }
      surf.setPixel(x, y, col);
    }
  }

  // Rachaduras orgânicas sutis na pedra
  const cracks: readonly (readonly [number, number][])[] = [
    [[44, 24], [47, 30], [45, 36], [49, 43]],
    [[118, 42], [113, 47], [115, 53]],
    [[37, 102], [43, 107], [41, 114]],
    [[112, 108], [118, 113], [122, 121]],
  ];
  for (const pts of cracks) {
    for (let i = 0; i < pts.length - 1; i++) {
      const [x0, y0] = pts[i];
      const [x1, y1] = pts[i + 1];
      const steps = 12;
      for (let s = 0; s <= steps; s++) {
        const px = Math.round(x0 + ((x1 - x0) * s) / steps);
        const py = Math.round(y0 + ((y1 - y0) * s) / steps);
        surf.setPixel(px, py, ST.outline);
        surf.setPixel(px + 1, py, ST.bright, 120);
      }
    }
  }

  // =========================================================================
  // 3. SELO CELESTIAL DE ABRAXAS NO CENTRO DO MONÓLITO (cx=80, cy=77)
  // =========================================================================
  const sealY = 77;
  const CYAN_CORE = 0x9ef5ff;
  const CYAN_GLOW = 0x2ea8c9;
  const GOLD_CORE = 0xffe485;
  const GOLD_MID = 0xd4962a;
  const GOLD_GLOW = 0x9e6718;

  // Anel externo gravado (r = 33..37) com 12 marcas rúnicas douradas
  for (let y = sealY - 39; y <= sealY + 39; y++) {
    for (let x = cx - 39; x <= cx + 39; x++) {
      const dx = x - cx;
      const dy = y - sealY;
      const r = Math.hypot(dx, dy);
      if (r >= 35.6 && r <= 37.8) {
        surf.setPixel(x, y, GOLD_CORE);
      } else if (r >= 34.4 && r <= 38.8) {
        surf.setPixel(x, y, GOLD_GLOW, 130);
      } else if (r >= 27.6 && r <= 29.4) {
        surf.setPixel(x, y, CYAN_CORE);
      } else if (r >= 26.6 && r <= 30.4) {
        surf.setPixel(x, y, CYAN_GLOW, 115);
      }
    }
  }

  // 12 runas radiais no anel entre r=29 e r=36 (criam marcos distintos em cada setor!)
  for (let i = 0; i < 12; i++) {
    const ang = (i * Math.PI * 2) / 12 - Math.PI / 2;
    const rx = Math.round(cx + Math.cos(ang) * 32.5);
    const ry = Math.round(sealY + Math.sin(ang) * 32.5);
    const col = i % 2 === 0 ? GOLD_CORE : CYAN_CORE;
    surf.setPixel(rx, ry, col);
    surf.setPixel(rx + Math.round(Math.cos(ang)), ry + Math.round(Math.sin(ang)), GOLD_MID);
    surf.setPixel(rx - Math.round(Math.sin(ang)), ry + Math.round(Math.cos(ang)), col);
  }

  // 8 pontas cardeais e diagonais saindo do anel
  for (let i = 0; i < 8; i++) {
    const ang = (i * Math.PI) / 4;
    const isCardinal = i % 2 === 0;
    const r0 = 37.5;
    const r1 = isCardinal ? 43.5 : 41.0;
    drawGlowSegment(
      surf,
      cx + Math.cos(ang) * r0,
      sealY + Math.sin(ang) * r0,
      cx + Math.cos(ang) * r1,
      sealY + Math.sin(ang) * r1,
      isCardinal ? GOLD_CORE : CYAN_CORE,
      isCardinal ? GOLD_GLOW : CYAN_GLOW,
      isCardinal ? 1.15 : 0.9
    );
  }

  // Triângulo ascendente dourado (Fogo/Aurora) inscrito no círculo (r = 27)
  const upTri: readonly (readonly [number, number])[] = [
    [cx, sealY - 26],
    [cx + 22.5, sealY + 13],
    [cx - 22.5, sealY + 13],
  ];
  for (let i = 0; i < 3; i++) {
    const [x0, y0] = upTri[i];
    const [x1, y1] = upTri[(i + 1) % 3];
    drawGlowSegment(surf, x0, y0, x1, y1, GOLD_CORE, GOLD_GLOW, 1.15);
  }

  // Triângulo descendente ciano (Água/Lago) formando a estrela sagrada
  const dnTri: readonly (readonly [number, number])[] = [
    [cx, sealY + 26],
    [cx + 22.5, sealY - 13],
    [cx - 22.5, sealY - 13],
  ];
  for (let i = 0; i < 3; i++) {
    const [x0, y0] = dnTri[i];
    const [x1, y1] = dnTri[(i + 1) % 3];
    drawGlowSegment(surf, x0, y0, x1, y1, CYAN_CORE, CYAN_GLOW, 0.95);
  }

  // Olho Luminoso de Abraxas bem no coração do monólito (cx=80, cy=77)
  for (let dy = -9; dy <= 9; dy++) {
    for (let dx = -15; dx <= 15; dx++) {
      // Forma amendoada do olho
      const xNorm = dx / 14.5;
      const arch = (1 - xNorm * xNorm) * 7.8;
      if (Math.abs(dy) > arch) continue;
      const rEye = Math.hypot(dx, dy);
      if (Math.abs(Math.abs(dy) - arch) < 1.25) {
        surf.setPixel(cx + dx, sealY + dy, GOLD_CORE);
      } else if (rEye < 6.4) {
        // Íris safira-ciano com pupila dourada vertical
        if (Math.abs(dx) <= 1 && Math.abs(dy) <= 4) {
          surf.setPixel(cx + dx, sealY + dy, 0x09131f);
        } else if (dx === -2 && dy === -2) {
          surf.setPixel(cx + dx, sealY + dy, 0xffffff);
        } else if (rEye < 3.2) {
          surf.setPixel(cx + dx, sealY + dy, 0xb8fcff);
        } else if (rEye < 5.2) {
          surf.setPixel(cx + dx, sealY + dy, 0x35b8e0);
        } else {
          surf.setPixel(cx + dx, sealY + dy, 0x165e85);
        }
      } else {
        // Esclera suave lunar
        surf.setPixel(cx + dx, sealY + dy, 0xd8f0f7);
      }
    }
  }

  // Ornamento da coroa no topo do monólito (y = 20..32) — Lua + Sol dourado
  drawGlowSegment(surf, cx - 8, 29, cx + 8, 29, GOLD_CORE, GOLD_GLOW, 0.85);
  for (let dy = -3; dy <= 3; dy++) {
    for (let dx = -3; dx <= 3; dx++) {
      if (Math.hypot(dx, dy) <= 2.6) {
        surf.setPixel(cx + dx, 24 + dy, Math.hypot(dx, dy) < 1.3 ? 0xfff8d6 : GOLD_CORE);
      }
    }
  }

  // Pequenos glifos gravados nos 4 cantos da face do monólito (ajudam a identificar peças de borda!)
  // Canto sup-esq: Lua crescente pequena (42, 46)
  for (let dy = -3; dy <= 3; dy++) {
    for (let dx = -3; dx <= 3; dx++) {
      if (Math.hypot(dx, dy) <= 3.1 && Math.hypot(dx - 1.5, dy) >= 2.2) {
        surf.setPixel(43 + dx, 46 + dy, CYAN_CORE);
      }
    }
  }
  // Canto sup-dir: Sol pequeno (117, 46)
  for (let dy = -3; dy <= 3; dy++) {
    for (let dx = -3; dx <= 3; dx++) {
      const r = Math.hypot(dx, dy);
      if (r <= 2.1 || (Math.abs(dx) === 0 || Math.abs(dy) === 0)) {
        surf.setPixel(117 + dx, 46 + dy, GOLD_CORE);
      }
    }
  }
  // Canto inf-esq: Folha/Musgo esmeralda (43, 108)
  for (let dy = -3; dy <= 3; dy++) {
    surf.setPixel(43, 108 + dy, 0x7be08d);
    if (Math.abs(dy) < 2) {
      surf.setPixel(41, 108 + dy, 0x52ba68);
      surf.setPixel(45, 108 + dy, 0x52ba68);
    }
  }
  // Canto inf-dir: Ondas duplas ciano (117, 108)
  for (let dx = -4; dx <= 4; dx++) {
    const wy = Math.round(Math.sin(dx * 0.9) * 1.1);
    surf.setPixel(117 + dx, 106 + wy, CYAN_CORE);
    surf.setPixel(117 + dx, 110 + wy, CYAN_GLOW);
  }

  // Musgo verdejante e pequenas flores-da-lua lilases abraçando as bordas do monólito
  const mossClusters: readonly (readonly [number, number, number])[] = [
    [34, 62, 5], [35, 92, 6], [125, 58, 5], [124, 96, 6], [46, 121, 7], [112, 121, 7],
  ];
  for (const [mx, my, rad] of mossClusters) {
    for (let dy = -rad; dy <= rad; dy++) {
      for (let dx = -rad; dx <= rad; dx++) {
        const d = Math.hypot(dx, dy);
        if (d > rad) continue;
        const h = hash2D(mx + dx, my + dy, 811);
        if (d > rad * 0.65 && h < 0.45) continue;
        const col = dy < 0 && h > 0.55 ? ST.mossLight : h > 0.35 ? ST.mossMid : ST.mossDark;
        surf.setPixel(mx + dx, my + dy, col);
      }
    }
  }
  // Flores-da-lua lilás/rosa delicadas no musgo (toques de cor que enriquecem os cantos!)
  for (const [fx, fy] of [[34, 61], [36, 91], [126, 95], [47, 120], [113, 120]] as const) {
    surf.setPixel(fx, fy, 0xffe680);
    surf.setPixel(fx - 1, fy, 0xd896ff);
    surf.setPixel(fx + 1, fy, 0xd896ff);
    surf.setPixel(fx, fy - 1, 0xf2c9ff);
    surf.setPixel(fx, fy + 1, 0xa864d4);
  }

  // =========================================================================
  // 4. ÁGUA DO LAGO NEGRO + REFLEXOS LUMINOSOS + JUNCOS & VITÓRIA-RÉGIA (y = waterY..H)
  // =========================================================================
  for (let y = waterY; y < H; y++) {
    const wt = (y - waterY) / (H - waterY);
    const baseWater = lerpRgb(0x0b1c29, 0x040b12, wt);
    for (let x = 0; x < W; x++) {
      // Base da pedra submersa desaparecendo suavemente nos primeiros 9px de água
      const hw = monolithHalfW(y);
      if (y <= 132 && Math.abs(x - cx) <= hw) {
        const sub = (y - waterY) / 9;
        const idx = (y * surf.w + x) * 4;
        const curr = (surf.data[idx] << 16) | (surf.data[idx + 1] << 8) | surf.data[idx + 2];
        const wetCol = lerpRgb(curr, 0x0a1e2b, 0.35 + sub * 0.55);
        surf.setPixel(x, y, wetCol);
        continue;
      }

      const wave = Math.sin(x * 0.22 + y * 0.85) + Math.cos(x * 0.11 - y * 0.5);
      let col = baseWater;

      // Reflexo cintilante da lua no lago (x ~ 16..34)
      const moonRefDist = Math.abs(x - (24 + Math.sin(y * 0.65) * 3.5));
      if (moonRefDist < 9 - wt * 4 && wave > 0.35) {
        col = lerpRgb(col, 0xbfe6ff, (1 - moonRefDist / 9) * (0.75 - wt * 0.35));
      }

      // Reflexo místico dourado-ciano do Selo de Abraxas na água central (x ~ 54..106)
      const sealRefDist = Math.abs(x - (cx + Math.sin(y * 0.72) * 4));
      if (sealRefDist < 26 - wt * 8 && y > 130 && wave > 0.2) {
        const refHue = Math.abs(x - cx) < 10 ? 0xffe485 : 0x52d6f0;
        col = lerpRgb(col, refHue, (1 - sealRefDist / 26) * (0.52 - wt * 0.28));
      }

      // Ondulações sutis prateadas na superfície
      if (wave > 1.35) {
        col = lerpRgb(col, 0x3b6e87, 0.45);
      }

      surf.setPixel(x, y, col);
    }
  }

  // Linha de espuma / menisco luminoso onde a água abraça a base do monólito
  for (let x = cx - 55; x <= cx + 55; x++) {
    const wy = 132 + Math.round(Math.sin(x * 0.28) * 1);
    const shimmer = hash2D(x, wy, 907) > 0.3;
    surf.setPixel(x, wy, shimmer ? 0x7bd4e8 : 0x2f6980, shimmer ? 210 : 160);
  }

  // Juncos e taboas no canto inferior esquerdo (x = 4..26, y = 112..159)
  const reeds: readonly (readonly [number, number, number])[] = [
    [7, 159, 44], [11, 159, 36], [15, 159, 48], [20, 159, 32], [24, 159, 26],
  ];
  for (const [rx, ry, rh] of reeds) {
    for (let i = 0; i <= rh; i++) {
      const sway = Math.round(Math.sin(i * 0.08) * 2.2);
      const px = rx + sway;
      const py = ry - i;
      surf.setPixel(px, py, i > rh - 10 ? 0x3a6e47 : 0x183022);
      if (i < rh * 0.5) surf.setPixel(px + 1, py, 0x0d1c14);
    }
    // Espiga marrom-dourada de taboa nos juncos mais altos
    if (rh >= 36) {
      const tipX = rx + Math.round(Math.sin((rh - 6) * 0.08) * 2.2);
      const tipY = ry - rh + 6;
      for (let dy = -3; dy <= 3; dy++) {
        surf.setPixel(tipX - 1, tipY + dy, 0x5c3720);
        surf.setPixel(tipX, tipY + dy, 0x875632);
        surf.setPixel(tipX + 1, tipY + dy, 0x3d2212);
      }
    }
  }

  // Vitórias-régias e lótus lunar flutuando no canto inferior direito (x = 122..154, y = 136..155)
  const drawLilyPad = (lx: number, ly: number, rx: number, ry: number, withFlower: boolean) => {
    for (let dy = -ry; dy <= ry; dy++) {
      for (let dx = -rx; dx <= rx; dx++) {
        const d = Math.hypot(dx / rx, dy / ry);
        if (d > 1) continue;
        // Recorte em V característico da vitória-régia
        if (dx > 0 && Math.abs(dy) < dx * 0.32) continue;
        const col =
          d > 0.82 ? 0x163322 : dy < 0 ? 0x4b8a55 : 0x2d5c38;
        surf.setPixel(lx + dx, ly + dy, col);
      }
    }
    if (withFlower) {
      surf.setPixel(lx - 1, ly - 2, 0xfff7d6);
      surf.setPixel(lx, ly - 3, 0xffd1e8);
      surf.setPixel(lx - 2, ly - 1, 0xffb3da);
      surf.setPixel(lx + 1, ly - 1, 0xf28fc4);
      surf.setPixel(lx - 1, ly - 1, 0xffe478);
    }
  };
  drawLilyPad(134, 144, 10, 4.5, true);
  drawLilyPad(149, 151, 8, 3.8, false);
  drawLilyPad(124, 153, 6, 3.0, false);
}

/** Renderiza o canvas completo 160x160 da "Pedra do Lago" (útil para fatiamento e preview) */
export function renderLakePuzzleFullCanvas(): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = LAKE_PUZZLE_ART_SIZE;
  canvas.height = LAKE_PUZZLE_ART_SIZE;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.imageSmoothingEnabled = false;
  const surf = new PixelSurface(ctx, LAKE_PUZZLE_ART_SIZE, LAKE_PUZZLE_ART_SIZE);
  drawLakeMonolithArtwork(surf);
  surf.commit(ctx);
  return canvas;
}

/**
 * Fatiamento determinístico 4x4 (16 peças de 40x40 art px) retornando 16 Data URLs PNG nítidos
 * na ordem row-major [row0-col0 .. row3-col3].
 */
export function getLakePuzzleTileDataUrls(): string[] {
  if (cachedTileUrls) return cachedTileUrls;
  const fullCanvas = renderLakePuzzleFullCanvas();
  if (!fullCanvas) return [];

  const tileW = LAKE_PUZZLE_ART_SIZE / LAKE_PUZZLE_COLS; // 40
  const tileH = LAKE_PUZZLE_ART_SIZE / LAKE_PUZZLE_ROWS; // 40
  const urls: string[] = [];

  for (let r = 0; r < LAKE_PUZZLE_ROWS; r++) {
    for (let c = 0; c < LAKE_PUZZLE_COLS; c++) {
      const tileCanvas = document.createElement('canvas');
      tileCanvas.width = tileW;
      tileCanvas.height = tileH;
      const tctx = tileCanvas.getContext('2d');
      if (tctx) {
        tctx.imageSmoothingEnabled = false;
        tctx.drawImage(fullCanvas, c * tileW, r * tileH, tileW, tileH, 0, 0, tileW, tileH);
        urls.push(typeof tileCanvas.toDataURL === 'function' ? tileCanvas.toDataURL('image/png') : '');
      }
    }
  }

  cachedTileUrls = urls;
  return urls;
}
