import Phaser from 'phaser';
import { hash2D, PixelSurface } from './map/pixelArtUtils';

/**
 * Gerador 100% Procedural de Itens Colecionáveis e Ícone da Mochila de Whisper Valley (40x40 art px):
 * - `pedra`: Pedra rúnica basáltica esculpida em facetas com musgo e runa lunar brilhante
 * - `flor`: Buquê silvestre gótico com laço azul-prateado e flores ricas de 5 pétalas
 * - `calice`: Cálice dourado sagrado com filigrana gravada, rubi central e cintilações
 * - `pena`: Pena escarlate cerimonial com haste escura, barbas recortadas e pintas douradas
 * - `reliquia`: Relíquia alada de ouro com safira lapidada, asas duplas e águia com rubi
 * - `mochila`: Mochila de explorador em lona e couro com alças carmesim e fivelas de latão
 *
 * Também exporta `getProceduralItemDataUrl(key)` para renderizar exatamente o mesmo ícone
 * pixel-art nítido dentro do Inventário DOM (`InventoryUI.ts`) sem carregar PNGs externos!
 */

export const ITEM_TEXTURE_KEYS = [
  'pedra',
  'flor',
  'calice',
  'pena',
  'reliquia',
  'mochila',
] as const;

export type ItemTextureKey = (typeof ITEM_TEXTURE_KEYS)[number];

const ITEM_ART_SIZE = 40;
const dataUrlCache = new Map<string, string>();

function setSymmetric(surf: PixelSurface, cx: number, dx: number, y: number, rgb: number, a = 255): void {
  surf.setPixel(cx - dx, y, rgb, a);
  surf.setPixel(cx + dx, y, rgb, a);
}

function drawFilledEllipse(
  surf: PixelSurface,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  colorFn: (x: number, y: number, nx: number, ny: number, d: number) => number | null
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
      if (d > 1) continue;
      const col = colorFn(x, y, nx, ny, d);
      if (col !== null) surf.setPixel(x, y, col);
    }
  }
}

/**
 * Adiciona contorno escuro pixel-art nítido ao redor de pixels opacos existentes numa máscara.
 */
function applyOutline(surf: PixelSurface, outlineRgb: number, minAlpha = 200): void {
  const w = surf.w;
  const h = surf.h;
  const solid = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) {
    if (surf.data[i * 4 + 3] >= minAlpha) solid[i] = 1;
  }
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const idx = y * w + x;
      if (solid[idx]) continue;
      if (solid[idx - 1] || solid[idx + 1] || solid[idx - w] || solid[idx + w]) {
        surf.setPixel(x, y, outlineRgb);
      }
    }
  }
}

// ============================================================================
// 1. PEDRA (`pedra`) — Rocha Rúnica Basáltica Empilhada com Musgo e Runa Lunar
// ============================================================================

function drawPedraItem(surf: PixelSurface): void {
  const ROCK = {
    outline: 0x11121a,
    deep: 0x222230,
    dark: 0x333447,
    midDark: 0x47495e,
    mid: 0x5c5f78,
    light: 0x777b96,
    highlight: 0x999eb8,
    spec: 0xc2c8de,
    mossDark: 0x1f3a2f,
    mossMid: 0x325b47,
    mossLight: 0x4f8262,
    runeGlow: 0x6ac7e0,
    runeBright: 0xc9f4ff,
  } as const;

  // Desenha um bloco poligonal facetado (face superior iluminada + frente média + lado sombreado)
  const drawFacetRock = (
    cx: number,
    cy: number,
    rx: number,
    ry: number,
    topSplitY: number,
    seed: number
  ) => {
    const x0 = Math.max(2, Math.floor(cx - rx - 1));
    const x1 = Math.min(37, Math.ceil(cx + rx + 1));
    const y0 = Math.max(2, Math.floor(cy - ry - 1));
    const y1 = Math.min(37, Math.ceil(cy + ry + 1));
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const nx = (x - cx) / rx;
        const ny = (y - cy) / ry;
        // Forma poligonal levemente angular (rocha lascada)
        const d = Math.pow(Math.abs(nx), 2.35) + Math.pow(Math.abs(ny), 2.25);
        if (d > 1.0) continue;

        const g = hash2D(x, y, seed);
        let col: number;
        const ridgeY = topSplitY + Math.round((nx + 0.15) * 1.4);
        if (y < ridgeY) {
          // Face superior recebendo luz lunar
          if (ny < -0.55 && nx < 0.25) col = g > 0.4 ? ROCK.spec : ROCK.highlight;
          else if (nx < 0.35) col = g > 0.5 ? ROCK.highlight : ROCK.light;
          else col = ROCK.mid;
        } else if (y === ridgeY) {
          // Aresta viva entre o topo e a face frontal
          col = nx < 0.3 ? ROCK.spec : ROCK.light;
        } else if (nx < 0.15) {
          // Face frontal esquerda
          col = ny > 0.55 ? ROCK.dark : g > 0.45 ? ROCK.mid : ROCK.midDark;
        } else {
          // Face lateral direita sombreada
          col = ny > 0.45 || nx > 0.55 ? ROCK.deep : ROCK.dark;
        }

        // Borda interna entre rochas empilhadas
        if (d > 0.84) col = ROCK.outline;
        surf.setPixel(x, y, col);
      }
    }
  };

  // Pilha icônica de rochas basálticas (trás -> meio -> frente)
  drawFacetRock(20, 13, 6.8, 5.2, 12, 101); // bloco do topo arredondado
  drawFacetRock(20, 21, 12.2, 8.2, 19, 107); // corpo central maciço
  drawFacetRock(28, 25, 7.4, 6.4, 23, 113); // bloco lateral direito
  drawFacetRock(11, 26, 7.1, 6.4, 24, 127); // bloco lateral esquerdo
  drawFacetRock(19, 30, 7.0, 5.4, 28, 131); // bloco frontal central

  // Contorno externo unificado
  applyOutline(surf, ROCK.outline);

  // Musgo esmeralda rastejando na junção esquerda e inferior
  const mossPts: readonly (readonly [number, number, number])[] = [
    [13, 22, ROCK.mossLight], [14, 22, ROCK.mossMid], [12, 23, ROCK.mossMid],
    [15, 23, ROCK.mossDark], [25, 21, ROCK.mossLight], [26, 22, ROCK.mossMid],
    [27, 22, ROCK.mossDark], [16, 28, ROCK.mossLight], [17, 29, ROCK.mossMid],
  ];
  for (const [mx, my, mc] of mossPts) surf.setPixel(mx, my, mc);

  // Canal gravado + runa antiga brilhando em ciano-prateado no centro da pedra
  const runeBg: readonly (readonly [number, number])[] = [
    [20, 15], [19, 16], [21, 16], [18, 17], [22, 17], [19, 18], [21, 18], [20, 21],
  ];
  for (const [rx, ry] of runeBg) surf.setPixel(rx, ry, ROCK.deep);
  const runePts: readonly (readonly [number, number])[] = [
    [20, 16], [20, 17], [20, 18], [20, 19], [20, 20],
    [19, 17], [21, 17], [19, 19], [21, 19],
  ];
  for (const [rx, ry] of runePts) {
    surf.setPixel(rx, ry, ry <= 17 ? ROCK.runeBright : ROCK.runeGlow);
  }
}

// ============================================================================
// 2. FLOR (`flor`) — Buquê Silvestre Gótico com Laço Azul-Prateado
// ============================================================================

function drawFlorItem(surf: PixelSurface): void {
  const LEAF = {
    outline: 0x0d1712,
    dark: 0x1a3826,
    mid: 0x2b5938,
    light: 0x457d4d,
    tip: 0x6ca668,
  } as const;
  const RIBBON = {
    outline: 0x162438,
    dark: 0x4b749e,
    mid: 0x7db1de,
    light: 0xb6dcf7,
    bright: 0xe6f5ff,
  } as const;

  // 1. Caules amarrados inclinados na diagonal inferior-esquerda
  for (let i = -2; i <= 2; i++) {
    for (let s = 0; s <= 10; s++) {
      const x = Math.round(13 - s * 0.55 + i * 1.15);
      const y = Math.round(27 + s * 0.85 + i * 0.35);
      surf.setPixel(x, y, i <= 0 ? LEAF.mid : LEAF.dark);
      surf.setPixel(x + 1, y, LEAF.light);
    }
  }

  // 2. Base arredondada de folhagem esmeralda em volta do buquê (centro em 23, 17)
  const cx = 23;
  const cy = 17;
  drawFilledEllipse(surf, cx, cy, 13.2, 12.2, (x, y, nx, ny, d) => {
    const ang = Math.atan2(ny, nx);
    const serrate = Math.sin(ang * 12) * 0.08;
    if (d + serrate > 1.0) return null;
    const g = hash2D(x, y, 211);
    if (d > 0.8) return g > 0.45 ? LEAF.tip : LEAF.light;
    return nx + ny < 0 ? (g > 0.5 ? LEAF.light : LEAF.mid) : g > 0.5 ? LEAF.mid : LEAF.dark;
  });

  // 3. Flores coloridas artesanais (5 pétalas com miolo dourado brilhante)
  const drawTinyBlossom = (
    bx: number,
    by: number,
    dark: number,
    mid: number,
    bright: number,
    center = 0xfae175
  ) => {
    // Sombra sutil sob a flor
    surf.setPixel(bx, by + 2, LEAF.outline, 190);
    // Pétalas em cruz + diagonais
    surf.setPixel(bx, by - 2, bright);
    surf.setPixel(bx - 2, by, bright);
    surf.setPixel(bx + 2, by, mid);
    surf.setPixel(bx, by + 2, dark);
    surf.setPixel(bx - 1, by - 1, bright);
    surf.setPixel(bx + 1, by - 1, mid);
    surf.setPixel(bx - 1, by + 1, mid);
    surf.setPixel(bx + 1, by + 1, dark);
    surf.setPixel(bx, by - 1, mid);
    surf.setPixel(bx - 1, by, mid);
    surf.setPixel(bx + 1, by, dark);
    surf.setPixel(bx, by + 1, dark);
    surf.setPixel(bx, by, center);
  };

  const blossoms: readonly (readonly [number, number, number, number, number])[] = [
    // Vermelho carmesim
    [19, 10, 0x821926, 0xc72c3c, 0xf25c6b],
    [25, 15, 0x821926, 0xc72c3c, 0xf25c6b],
    [22, 24, 0x821926, 0xc72c3c, 0xf25c6b],
    [31, 16, 0x821926, 0xc72c3c, 0xf25c6b],
    // Rosa-blush
    [14, 14, 0x9c3c68, 0xdb6798, 0xffa6c9],
    [27, 10, 0x9c3c68, 0xdb6798, 0xffa6c9],
    [29, 22, 0x9c3c68, 0xdb6798, 0xffa6c9],
    // Azul miosótis / não-me-esqueças
    [13, 20, 0x265996, 0x458cd4, 0x87c6ff],
    [21, 19, 0x265996, 0x458cd4, 0x87c6ff],
    [32, 11, 0x265996, 0x458cd4, 0x87c6ff],
    // Lavanda-lunar
    [23, 11, 0x5c3480, 0x8e59bd, 0xc996f2],
    [17, 23, 0x5c3480, 0x8e59bd, 0xc996f2],
    // Amarelo-ouro (calêndula)
    [29, 13, 0xb56d18, 0xe8a52c, 0xffd966],
    [16, 17, 0xb56d18, 0xe8a52c, 0xffd966],
    [26, 25, 0xb56d18, 0xe8a52c, 0xffd966],
  ];
  for (const [bx, by, d, m, b] of blossoms) {
    drawTinyBlossom(bx, by, d, m, b);
  }

  // Folhas pontudas delicadas rompendo a silhueta circular do buquê
  const leafTips: readonly (readonly [number, number, number, number])[] = [
    [12, 9, -1, -1],
    [23, 4, 0, -1],
    [34, 8, 1, -1],
    [36, 19, 1, 0],
    [32, 27, 1, 1],
  ];
  for (const [lx, ly, dx, dy] of leafTips) {
    surf.setPixel(lx, ly, LEAF.light);
    surf.setPixel(lx + dx, ly + dy, LEAF.tip);
    surf.setPixel(lx - dy, ly + dx, LEAF.mid);
  }

  // 4. Laço de fita azul-prateado amarrando os caules (14, 28)
  // Pontas pendentes da fita esvoaçando para baixo-direita
  for (let s = 0; s <= 4; s++) {
    surf.setPixel(16 + Math.round(s * 0.7), 30 + s, s < 3 ? RIBBON.light : RIBBON.mid);
    surf.setPixel(15 + Math.round(s * 0.7), 30 + s, RIBBON.dark);
  }
  // Alça esquerda do laço
  drawFilledEllipse(surf, 11, 25, 3.6, 2.4, (_x, _y, nx, ny, d) => {
    if (d < 0.35) return RIBBON.outline;
    return ny < 0 && nx < 0.3 ? RIBBON.bright : ny < 0.2 ? RIBBON.light : RIBBON.mid;
  });
  // Alça direita do laço
  drawFilledEllipse(surf, 17, 30, 3.6, 2.4, (_x, _y, nx, ny, d) => {
    if (d < 0.35) return RIBBON.outline;
    return ny < 0 && nx < 0.3 ? RIBBON.light : ny < 0.2 ? RIBBON.mid : RIBBON.dark;
  });
  // Nó central do laço
  for (let dy = -1; dy <= 2; dy++) {
    for (let dx = -1; dx <= 2; dx++) {
      surf.setPixel(14 + dx, 27 + dy, dy <= 0 ? RIBBON.bright : RIBBON.mid);
    }
  }

  applyOutline(surf, LEAF.outline);
}

// ============================================================================
// 3. CÁLICE (`calice`) — Cálice Dourado Sagrado com Rubi e Cintilações
// ============================================================================

function drawCaliceItem(surf: PixelSurface): void {
  const G = {
    outline: 0x1c1208,
    deep: 0x5c3610,
    dark: 0x8a5417,
    mid: 0xc28123,
    light: 0xebb23b,
    bright: 0xffdc75,
    spec: 0xfff5bd,
    innerDark: 0x45200e,
    innerMid: 0x753c1a,
    rubyDark: 0x6e0e1e,
    rubyMid: 0xc71f37,
    rubyBright: 0xff7088,
  } as const;

  const cx = 20;

  // Função de sombreamento cilíndrico metálico dourado (luz forte à esquerda + reflexo secundário à direita)
  const goldCyl = (dx: number, halfW: number, y: number, bandAccent = false): number => {
    const nx = dx / Math.max(1, halfW); // -1..1
    if (bandAccent && Math.abs(Math.round(dx)) % 3 === 0) return G.deep;
    if (nx > -0.68 && nx < -0.22) return y % 2 === 0 ? G.spec : G.bright;
    if (nx < 0.08) return G.light;
    if (nx < 0.45) return G.mid;
    if (nx > 0.62 && nx < 0.82) return G.light; // reflexo secundário de metal polido
    return nx >= 0.82 ? G.deep : G.dark;
  };

  // 1. Abertura elíptica superior da taça (y = 7..10)
  for (let y = 7; y <= 10; y++) {
    const hw = y === 7 ? 10 : 11;
    for (let dx = -hw; dx <= hw; dx++) {
      if (y === 7) {
        surf.setPixel(cx + dx, y, Math.abs(dx) < 8 ? G.bright : G.light);
      } else if (y === 8 || y === 9) {
        const inner = Math.abs(dx) < hw - 2;
        if (inner) {
          surf.setPixel(cx + dx, y, dx < 1 ? G.innerDark : G.innerMid);
        } else {
          surf.setPixel(cx + dx, y, dx < 0 ? G.spec : G.mid);
        }
      } else {
        // Borda frontal dourada da boca do cálice
        surf.setPixel(cx + dx, y, goldCyl(dx, hw, y));
      }
    }
  }

  // 2. Corpo da taça (y = 11..22) afilando graciosamente até a haste
  for (let y = 11; y <= 22; y++) {
    const t = (y - 11) / 11; // 0..1
    const hw = Math.round(10.5 - Math.pow(t, 1.85) * 7.8);
    for (let dx = -hw; dx <= hw; dx++) {
      let col = goldCyl(dx, hw, y, y === 13 || y === 14);
      // Moldura horizontal gravada abaixo do friso
      if (y === 12 || y === 15) col = dx < 0 ? G.bright : G.dark;
      if (y === 16) col = G.deep;
      surf.setPixel(cx + dx, y, col);
    }
  }

  // 3. Rubi central engastado no peito do cálice (cx, y = 17..19)
  surf.setPixel(cx - 2, 18, G.deep);
  surf.setPixel(cx + 2, 18, G.deep);
  surf.setPixel(cx, 16, G.deep);
  surf.setPixel(cx, 20, G.deep);
  surf.setPixel(cx - 1, 17, G.rubyBright);
  surf.setPixel(cx, 17, G.rubyMid);
  surf.setPixel(cx + 1, 17, G.rubyDark);
  surf.setPixel(cx - 1, 18, G.rubyMid);
  surf.setPixel(cx, 18, G.rubyMid);
  surf.setPixel(cx + 1, 18, G.rubyDark);
  surf.setPixel(cx, 19, G.rubyDark);

  // 4. Haste torneada com nó central (y = 23..30)
  for (let y = 23; y <= 30; y++) {
    const hw = y === 25 || y === 26 ? 4 : y === 24 || y === 27 ? 3 : 2;
    for (let dx = -hw; dx <= hw; dx++) {
      let col = goldCyl(dx, hw, y);
      if (y === 25 && Math.abs(dx) < 3) col = dx < 0 ? G.spec : G.bright;
      if (y === 27) col = G.dark;
      surf.setPixel(cx + dx, y, col);
    }
  }

  // 5. Base escalonada larga (y = 31..35)
  const baseWidths = [4, 6, 8, 9, 9];
  for (let i = 0; i < baseWidths.length; i++) {
    const y = 31 + i;
    const hw = baseWidths[i];
    for (let dx = -hw; dx <= hw; dx++) {
      let col = goldCyl(dx, hw, y);
      if (i === 3) col = dx < 0 ? G.spec : G.light;
      if (i === 4) col = dx < 0 ? G.mid : G.deep;
      surf.setPixel(cx + dx, y, col);
    }
  }

  applyOutline(surf, G.outline);

  // 6. Pequenas cintilações douradas ao redor do cálice sagrado
  const drawSparkle = (sx: number, sy: number, big: boolean) => {
    surf.setPixel(sx, sy, G.spec);
    if (big) {
      surf.setPixel(sx - 1, sy, G.bright);
      surf.setPixel(sx + 1, sy, G.bright);
      surf.setPixel(sx, sy - 1, G.bright);
      surf.setPixel(sx, sy + 1, G.bright);
    } else {
      surf.setPixel(sx + 1, sy, G.light, 190);
    }
  };
  drawSparkle(6, 11, true);
  drawSparkle(34, 9, true);
  drawSparkle(33, 21, false);
  drawSparkle(7, 23, false);
  drawSparkle(9, 6, false);
}

// ============================================================================
// 4. PENA (`pena`) — Pena Escarlate Cerimonial com Pintas Douradas
// ============================================================================

function drawPenaItem(surf: PixelSurface): void {
  const P = {
    outline: 0x1c080a,
    quillTip: 0x5c1922,
    shaftDark: 0x8f4d2e,
    shaftMid: 0xd9a15b,
    shaftBright: 0xfff0c2,
    crimsonDeep: 0x6e101c,
    crimsonDark: 0x9e1824,
    crimsonMid: 0xd1262f,
    crimsonBright: 0xf2463d,
    crimsonTip: 0xff7e5f,
    goldDark: 0xc97b16,
    goldMid: 0xf5b82e,
    goldBright: 0xfff49c,
  } as const;

  // Pena diagonal elegante indo de (5, 35) [ponta do cálamo] até (34, 6) [ponta afilada]
  const steps = 80;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps; // 0 = base do cálamo, 1 = ponta superior-direita
    // Suave arco natural da haste central (ráquis)
    const curve = Math.sin(t * Math.PI) * 2.1;
    const sx = 5 + t * 29 - curve * 0.72;
    const sy = 35 - t * 29 - curve * 0.72;

    // Barbas começam após o cálamo exposto (t >= 0.24)
    if (t >= 0.24) {
      const ft = (t - 0.24) / 0.76;
      const env = Math.sin(Math.pow(ft, 0.78) * Math.PI);
      const halfSpan = env * 6.5;

      // Recortes nítidos de separação entre barbas (fendas características de pena)
      const notchUpper =
        (ft > 0.20 && ft < 0.26) || (ft > 0.54 && ft < 0.60) ? 0.34 : 1.0;
      const notchLower =
        (ft > 0.36 && ft < 0.42) || (ft > 0.70 && ft < 0.76) ? 0.36 : 1.0;

      const rMax = Math.ceil(halfSpan);
      for (let side = -rMax; side <= rMax; side++) {
        if (side === 0) continue;
        const limit = halfSpan * (side < 0 ? notchUpper : notchLower);
        if (Math.abs(side) > limit) continue;

        // Barbas inclinam-se em ângulo suave na direção da ponta da pena
        const bx = Math.round(sx + side * 0.68 + Math.abs(side) * 0.36);
        const by = Math.round(sy + side * 0.68 - Math.abs(side) * 0.36);

        const edgeRatio = Math.abs(side) / Math.max(1, limit);
        const barbStriation = ((Math.round(ft * 26) + (side > 0 ? 1 : 0)) & 1) === 0;
        let col: number;
        if (side < 0) {
          col =
            edgeRatio > 0.76
              ? P.crimsonTip
              : barbStriation
                ? P.crimsonBright
                : P.crimsonMid;
        } else {
          col =
            edgeRatio > 0.78
              ? P.crimsonDeep
              : barbStriation
                ? P.crimsonMid
                : P.crimsonDark;
        }
        surf.setPixel(bx, by, col);
      }
    }
  }

  // Haste central (ráquis) em marfim-dourado desenhada limpa por cima das barbas
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    if (t > 0.91) continue;
    const curve = Math.sin(t * Math.PI) * 2.1;
    const ix = Math.round(5 + t * 29 - curve * 0.72);
    const iy = Math.round(35 - t * 29 - curve * 0.72);
    if (t < 0.14) {
      surf.setPixel(ix, iy, P.quillTip);
      surf.setPixel(ix + 1, iy, P.shaftDark);
    } else if (t < 0.25) {
      surf.setPixel(ix, iy, P.shaftBright);
      surf.setPixel(ix + 1, iy, P.shaftMid);
    } else {
      surf.setPixel(ix, iy, t < 0.72 ? P.shaftBright : P.shaftMid);
      if (t < 0.62) surf.setPixel(ix, iy + 1, P.shaftDark);
    }
  }

  // Pintas douradas delicadas nas barbas
  const goldSpots: readonly (readonly [number, number])[] = [
    [17, 17], [21, 13], [26, 9],
    [22, 20], [26, 16], [30, 12],
  ];
  for (const [gx, gy] of goldSpots) {
    surf.setPixel(gx, gy, P.goldBright);
    surf.setPixel(gx + 1, gy, P.goldMid);
  }

  applyOutline(surf, P.outline);
}

// ============================================================================
// 5. RELÍQUIA (`reliquia`) — Amuleto Alado de Ouro com Safira, Corrente e Águia
// ============================================================================

function drawReliquiaItem(surf: PixelSurface): void {
  const G = {
    outline: 0x1a1109,
    dark: 0x7d4c14,
    mid: 0xbf8022,
    light: 0xebb53b,
    bright: 0xffe47a,
    spec: 0xfff8c9,
  } as const;
  const SAPPHIRE = {
    outline: 0x0c2142,
    deep: 0x134c8f,
    mid: 0x1c7ed6,
    light: 0x4dabf7,
    bright: 0x99e0ff,
    spec: 0xe6f9ff,
  } as const;
  const RUBY = {
    dark: 0x780c24,
    mid: 0xd61c44,
    bright: 0xff7091,
  } as const;

  const cx = 20;

  // 1. Corrente de ouro dupla subindo do topo (y = 1..8)
  for (let y = 1; y <= 8; y++) {
    const dx = Math.round(9 - y * 0.55);
    const linkCol = y % 2 === 0 ? G.bright : G.mid;
    setSymmetric(surf, cx, dx, y, linkCol);
    setSymmetric(surf, cx, dx - 1, y, G.dark);
  }

  // 2. Asas douradas superiores em 3 fileiras de penas (y = 10..23)
  for (let row = 0; row < 3; row++) {
    const yBase = 13 + row * 4;
    const maxReach = 15 - row * 2;
    for (let dx = 6; dx <= maxReach; dx++) {
      const lift = Math.round(((dx - 6) / Math.max(1, maxReach - 6)) * (4 - row));
      const py = yBase - lift;
      const col = dx > maxReach - 3 ? G.bright : row === 0 ? G.light : G.mid;
      setSymmetric(surf, cx, dx, py, col);
      setSymmetric(surf, cx, dx, py + 1, row === 2 ? G.dark : G.mid);
      if (dx < maxReach - 1) setSymmetric(surf, cx, dx, py + 2, G.dark);
    }
  }

  // Volutas/espirais ornamentais ladeando a moldura
  for (const [vx, vy] of [[8, 22], [9, 21], [9, 23], [7, 23]] as const) {
    setSymmetric(surf, cx, vx, vy, G.bright);
    setSymmetric(surf, cx, vx, vy + 1, G.dark);
  }

  // 3. Coroa superior com gema azul pequena (cx, y = 5..11)
  surf.setPixel(cx, 5, G.spec);
  surf.setPixel(cx, 6, G.bright);
  setSymmetric(surf, cx, 1, 6, G.light);
  setSymmetric(surf, cx, 3, 7, G.bright);
  setSymmetric(surf, cx, 4, 8, G.light);
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      surf.setPixel(cx + dx, 9 + dy, dx <= 0 && dy <= 0 ? SAPPHIRE.bright : SAPPHIRE.mid);
    }
  }
  setSymmetric(surf, cx, 2, 9, G.light);
  surf.setPixel(cx, 11, G.mid);

  // 4. Moldura oval dourada + Grande Safira Azul Lapidada (centro em 20, 19)
  drawFilledEllipse(surf, cx, 19, 6.2, 8.0, (_x, _y, nx, ny, d) => {
    if (d > 0.72) {
      // Aro dourado chanfrado
      return nx + ny < -0.2 ? G.spec : nx + ny < 0.35 ? G.bright : G.dark;
    }
    // Safira multifacetada brilhante
    if (d > 0.62) return SAPPHIRE.outline;
    if (ny < -0.22 && Math.abs(nx) < 0.42) return nx < 0 ? SAPPHIRE.spec : SAPPHIRE.bright;
    if (nx < -0.25 && ny < 0.25) return SAPPHIRE.light;
    if (ny > 0.32 || nx > 0.32) return SAPPHIRE.deep;
    return SAPPHIRE.mid;
  });

  // 5. Brasão inferior de águia dourada com asas menores + rubi carmesim (y = 27..36)
  for (let dx = 4; dx <= 10; dx++) {
    const py = 29 - Math.round((dx - 4) * 0.45);
    setSymmetric(surf, cx, dx, py, dx > 7 ? G.bright : G.light);
    setSymmetric(surf, cx, dx, py + 1, G.mid);
    setSymmetric(surf, cx, dx, py + 2, G.dark);
  }
  // Cabeça e plumagem da águia
  for (let y = 27; y <= 36; y++) {
    const hw = y <= 29 ? 3 : y <= 33 ? 4 - (y - 30) : Math.max(0, 36 - y);
    for (let dx = -hw; dx <= hw; dx++) {
      surf.setPixel(cx + dx, y, dx < 0 ? G.bright : dx === 0 ? G.light : G.mid);
    }
  }
  // Olhos da águia e bico
  setSymmetric(surf, cx, 2, 28, G.spec);
  surf.setPixel(cx, 29, G.spec);
  surf.setPixel(cx, 30, G.dark);
  // Rubi engastado na base (cx, y = 32..34)
  surf.setPixel(cx, 32, RUBY.bright);
  surf.setPixel(cx - 1, 33, RUBY.mid);
  surf.setPixel(cx, 33, RUBY.mid);
  surf.setPixel(cx + 1, 33, RUBY.dark);
  surf.setPixel(cx, 34, RUBY.dark);

  applyOutline(surf, G.outline);
}

// ============================================================================
// 6. MOCHILA (`mochila`) — Mochila de Explorador em Lona & Couro com Alças Carmesim
// ============================================================================

function drawMochilaItem(surf: PixelSurface): void {
  const BAG = {
    outline: 0x1a130c,
    deep: 0x5c4324,
    dark: 0x826137,
    mid: 0xa8824d,
    light: 0xc9a369,
    highlight: 0xe3c288,
    stitch: 0x6b4f2b,
    strapDark: 0x691820,
    strapMid: 0xa82834,
    strapBright: 0xd94854,
    brassDark: 0x9c7224,
    brassLight: 0xfae078,
  } as const;

  const cx = 20;

  // 1. Alça superior vermelha de transporte + tiras dos ombros (y = 5..11)
  for (let dx = -2; dx <= 2; dx++) {
    surf.setPixel(cx + dx, 5, BAG.strapBright);
    surf.setPixel(cx + dx, 6, Math.abs(dx) === 2 ? BAG.strapMid : 0x000000);
  }
  // Limpa o miolo vazado da alça
  surf.fillRect(cx - 1, 6, 3, 2, 0x000000, 0);
  surf.setPixel(cx - 2, 7, BAG.strapDark);
  surf.setPixel(cx + 2, 7, BAG.strapDark);

  // Alças dos ombros atrás da aba
  for (let y = 6; y <= 11; y++) {
    setSymmetric(surf, cx, 5, y, BAG.light);
    setSymmetric(surf, cx, 6, y, BAG.mid);
    setSymmetric(surf, cx, 7, y, BAG.dark);
  }

  // 2. Bolsos laterais arredondados (x = 4..8 e 31..35, y = 21..32)
  for (let y = 21; y <= 32; y++) {
    for (let dx = 11; dx <= 15; dx++) {
      if ((y === 21 || y === 32) && dx === 15) continue;
      const leftCol = dx === 15 ? BAG.dark : y < 25 ? BAG.light : BAG.mid;
      const rightCol = dx === 15 ? BAG.deep : y < 25 ? BAG.mid : BAG.dark;
      surf.setPixel(cx - dx, y, leftCol);
      surf.setPixel(cx + dx, y, rightCol);
    }
  }

  // 3. Corpo principal da mochila (y = 11..34)
  for (let y = 11; y <= 34; y++) {
    const t = (y - 11) / 23;
    const hw = Math.round(9.5 + Math.sin(Math.min(1, t * 1.15) * Math.PI * 0.5) * 3.8);
    for (let dx = -hw; dx <= hw; dx++) {
      const g = hash2D(cx + dx, y, 607);
      let col: number;
      if (y > 31) col = dx < 0 ? BAG.dark : BAG.deep;
      else if (dx < -hw + 2) col = BAG.highlight;
      else if (dx > hw - 3) col = BAG.dark;
      else if (dx < 2) col = g > 0.55 ? BAG.light : BAG.mid;
      else col = g > 0.55 ? BAG.mid : BAG.dark;
      surf.setPixel(cx + dx, y, col);
    }
  }

  // 4. Aba superior arredondada cobrindo a boca (y = 9..20)
  for (let y = 9; y <= 20; y++) {
    const hw = y === 9 ? 7 : y === 10 ? 9 : y >= 18 ? 10 - (y - 18) : 10;
    for (let dx = -hw; dx <= hw; dx++) {
      const g = hash2D(cx + dx, y, 619);
      let col: number;
      if (y === 9 || y === 10) col = dx < 3 ? BAG.highlight : BAG.light;
      else if (y === 19) col = BAG.stitch;
      else if (y === 20) col = BAG.outline;
      else if (dx < -hw + 2) col = BAG.highlight;
      else if (dx > hw - 2) col = BAG.dark;
      else col = dx < 2 ? (g > 0.45 ? BAG.light : BAG.mid) : BAG.mid;
      surf.setPixel(cx + dx, y, col);
    }
  }
  // Sombra projetada pela aba superior sobre o corpo
  for (let dx = -9; dx <= 9; dx++) surf.setPixel(cx + dx, 21, BAG.deep);

  // 5. Dois bolsos frontais gêmeos com abas e costuras (y = 23..33)
  const drawFrontPocket = (pcx: number, litSide: boolean) => {
    for (let y = 23; y <= 33; y++) {
      const hw = y === 23 || y === 33 ? 4 : 5;
      for (let dx = -hw; dx <= hw; dx++) {
        let col: number;
        if (y === 23) col = BAG.outline;
        else if (y === 24 || y === 25) col = litSide ? BAG.highlight : BAG.light;
        else if (y === 27) col = BAG.outline;
        else if (y === 28) col = BAG.deep;
        else if (y === 32) col = BAG.dark;
        else col = litSide ? BAG.light : BAG.mid;
        if (dx === -hw || dx === hw) col = BAG.outline;
        surf.setPixel(pcx + dx, y, col);
      }
    }
    // Tira de couro carmesim + fivela de latão do bolso
    for (let y = 25; y <= 30; y++) {
      surf.setPixel(pcx, y, y === 25 ? BAG.strapBright : BAG.strapMid);
      surf.setPixel(pcx + 1, y, BAG.strapDark);
    }
    surf.setPixel(pcx, 28, BAG.brassLight);
    surf.setPixel(pcx + 1, 28, BAG.brassDark);
  };
  drawFrontPocket(cx - 7, true);
  drawFrontPocket(cx + 7, false);

  // 6. Fecho central em tira carmesim + fivela dourada de latão (cx, y = 16..23)
  for (let y = 16; y <= 23; y++) {
    surf.setPixel(cx - 1, y, BAG.outline);
    surf.setPixel(cx, y, y < 18 ? BAG.strapBright : BAG.strapMid);
    surf.setPixel(cx + 1, y, BAG.strapDark);
    surf.setPixel(cx + 2, y, BAG.outline);
  }
  // Fivela de latão brilhante
  surf.setPixel(cx, 19, BAG.brassLight);
  surf.setPixel(cx + 1, 19, BAG.brassLight);
  surf.setPixel(cx, 20, BAG.brassDark);
  surf.setPixel(cx + 1, 20, BAG.brassDark);

  applyOutline(surf, BAG.outline);
}

const ITEM_DRAWERS: Record<ItemTextureKey, (surf: PixelSurface) => void> = {
  pedra: drawPedraItem,
  flor: drawFlorItem,
  calice: drawCaliceItem,
  pena: drawPenaItem,
  reliquia: drawReliquiaItem,
  mochila: drawMochilaItem,
};

function renderItemCanvas(key: ItemTextureKey): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = ITEM_ART_SIZE;
  canvas.height = ITEM_ART_SIZE;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.imageSmoothingEnabled = false;
  const surf = new PixelSurface(ctx, ITEM_ART_SIZE, ITEM_ART_SIZE);
  ITEM_DRAWERS[key](surf);
  surf.commit(ctx);
  return canvas;
}

/**
 * Registra as 6 texturas procedurais de itens/mochila no gerenciador de texturas do Phaser
 * e pré-gera os data URLs em cache para uso imediato no DOM do Inventário (`InventoryUI.ts`).
 */
export function registerProceduralItemTextures(scene: Phaser.Scene): void {
  for (const key of ITEM_TEXTURE_KEYS) {
    if (!scene.textures.exists(key)) {
      const canvas = renderItemCanvas(key);
      if (canvas) {
        const tex = scene.textures.addCanvas(key, canvas);
        if (tex) {
          tex.setFilter(Phaser.Textures.FilterMode.NEAREST);
        }
        if (typeof canvas.toDataURL === 'function' && !dataUrlCache.has(key)) {
          dataUrlCache.set(key, canvas.toDataURL('image/png'));
        }
      }
    }
  }
}

/**
 * Retorna a imagem pixel-art procedural em formato Data URL para exibir no Inventário HTML.
 */
export function getProceduralItemDataUrl(key: string): string | null {
  if (dataUrlCache.has(key)) {
    return dataUrlCache.get(key) ?? null;
  }
  if ((ITEM_TEXTURE_KEYS as readonly string[]).includes(key)) {
    const canvas = renderItemCanvas(key as ItemTextureKey);
    if (canvas && typeof canvas.toDataURL === 'function') {
      const url = canvas.toDataURL('image/png');
      dataUrlCache.set(key, url);
      return url;
    }
  }
  return null;
}
