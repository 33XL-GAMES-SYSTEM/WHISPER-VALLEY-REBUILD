import { hash2D, PixelSurface } from './map/pixelArtUtils';

/**
 * Gerador 100% Procedural de Imagens dos Puzzles de Whisper Valley:
 * - Igreja (64x64): `chave`, `fragmento`, `sol`, `triangulo` — medalhões dourados pixel-art com transparência
 * - Ruínas (64x64): `eco`, `terra`, `vento`, `vida` — pedestais octogonais de pedra antiga com relevos elementais
 * - Cemitério (48x56): `sophie`, `danny`, `johnathan` — lápides góticas com emblemas sutis das histórias da vila
 *
 * Tudo é renderizado sob demanda em Canvas 2D offscreen e salvo em cache como Data URL PNG nítido.
 */

export type ChurchSymbolId = 'chave' | 'fragmento' | 'sol' | 'triangulo';
export type RuinsPedestalId = 'eco' | 'terra' | 'vento' | 'vida';
export type CemeteryTombstoneId = 'sophie' | 'danny' | 'johnathan';

export type PuzzleSymbolId =
  | `church_${ChurchSymbolId}`
  | `ruins_${RuinsPedestalId}`
  | `cemetery_${CemeteryTombstoneId}`;

const dataUrlCache = new Map<PuzzleSymbolId, string>();

const GOLD = {
  outline: 0x261408,
  deep: 0x63330c,
  dark: 0x945214,
  mid: 0xc97f1d,
  light: 0xebb134,
  bright: 0xffdc6b,
  spec: 0xfff8c4,
} as const;

function applyOutline(surf: PixelSurface, outlineRgb: number, minAlpha = 200): void {
  const { w: width, h: height, data } = surf;
  const solid = new Uint8Array(width * height);
  for (let i = 0; i < width * height; i++) {
    solid[i] = data[i * 4 + 3] >= minAlpha ? 1 : 0;
  }
  const dirs: readonly (readonly [number, number])[] = [
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1],
  ];
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (solid[y * width + x]) continue;
      let touches = false;
      for (const [dx, dy] of dirs) {
        const nx = x + dx;
        const ny = y + dy;
        if (nx >= 0 && nx < width && ny >= 0 && ny < height && solid[ny * width + nx]) {
          touches = true;
          break;
        }
      }
      if (touches) surf.setPixel(x, y, outlineRgb, 255);
    }
  }
}

function drawThickLine(
  surf: PixelSurface,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  radius: number,
  colorFn: (x: number, y: number, t: number) => number
): void {
  const dist = Math.hypot(x1 - x0, y1 - y0);
  const steps = Math.max(1, Math.ceil(dist * 2.2));
  const rCeil = Math.ceil(radius);
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const cx = x0 + (x1 - x0) * t;
    const cy = y0 + (y1 - y0) * t;
    const ix = Math.round(cx);
    const iy = Math.round(cy);
    for (let dy = -rCeil; dy <= rCeil; dy++) {
      for (let dx = -rCeil; dx <= rCeil; dx++) {
        if (Math.hypot(dx, dy) <= radius) {
          surf.setPixel(ix + dx, iy + dy, colorFn(ix + dx, iy + dy, t));
        }
      }
    }
  }
}

function goldShade(nx: number, ny: number, ridge = 0): number {
  const l = -nx * 0.55 - ny * 0.55 + ridge;
  if (l > 0.65) return GOLD.spec;
  if (l > 0.34) return GOLD.bright;
  if (l > 0.05) return GOLD.light;
  if (l > -0.26) return GOLD.mid;
  if (l > -0.58) return GOLD.dark;
  return GOLD.deep;
}

// ============================================================================
// 1. SÍMBOLOS DA IGREJA (64x64)
// ============================================================================

/** CHAVE: Chave dourada cerimonial com cabeça redonda em filigrana, haste polida e 3 dentes */
function drawChurchChave(surf: PixelSurface): void {
  const cx = 32;
  const bowY = 17;

  // 1. Cabeça circular em filigrana (r = 12.5)
  for (let y = bowY - 13; y <= bowY + 13; y++) {
    for (let x = cx - 13; x <= cx + 13; x++) {
      const dx = x - cx;
      const dy = y - bowY;
      const r = Math.hypot(dx, dy);
      if (r > 12.6) continue;
      const nx = dx / 13;
      const ny = dy / 13;
      const ang = Math.atan2(dy, dx);

      // Furo central octogonal vazado
      if (r < 2.5) continue;

      if (r >= 9.6) {
        // Aro externo chanfrado brilhante
        const bevel = Math.abs(r - 11.1) < 0.85 ? 0.28 : -0.15;
        surf.setPixel(x, y, goldShade(nx, ny, bevel));
      } else if (r <= 4.1) {
        // Aro interno ao redor do olho central
        surf.setPixel(x, y, goldShade(nx, ny, 0.22));
      } else {
        // Filigrana interna barroca (4 raios principais + espirais ornamentais)
        const spoke = Math.abs(Math.sin(ang * 2));
        const diag = Math.abs(Math.cos(ang * 2));
        const scroll = Math.sin(ang * 8 + r * 0.9);
        if (spoke < 0.22 || (diag < 0.2 && r > 5.5)) {
          surf.setPixel(x, y, goldShade(nx, ny, 0.16));
        } else if (scroll > 0.28) {
          surf.setPixel(x, y, goldShade(nx, ny, -0.05));
        } else {
          surf.setPixel(x, y, GOLD.deep);
        }
      }
    }
  }

  // Contorno interno do furo central
  for (let y = bowY - 3; y <= bowY + 3; y++) {
    for (let x = cx - 3; x <= cx + 3; x++) {
      const r = Math.hypot(x - cx, y - bowY);
      if (r >= 2.2 && r < 3.1) surf.setPixel(x, y, GOLD.outline);
    }
  }

  // 2. Colarinho duplo torneado sob a cabeça (y = 29..34)
  const collars: readonly (readonly [number, number])[] = [
    [30, 4],
    [31, 4],
    [32, 3],
    [33, 5],
    [34, 5],
    [35, 3],
  ];
  for (const [y, hw] of collars) {
    for (let dx = -hw; dx <= hw; dx++) {
      const ridge = y === 30 || y === 33 ? 0.3 : -0.15;
      surf.setPixel(cx + dx, y, goldShade(dx / Math.max(1, hw), -0.2, ridge));
    }
  }

  // 3. Haste cilíndrica polida (y = 35..59)
  for (let y = 35; y <= 59; y++) {
    const hw = y === 59 ? 2 : 3;
    for (let dx = -hw; dx <= hw; dx++) {
      let col: number;
      if (dx === -1) col = y % 2 === 0 ? GOLD.spec : GOLD.bright;
      else if (dx === 0) col = GOLD.bright;
      else if (dx === -2) col = GOLD.light;
      else if (dx === 1) col = GOLD.mid;
      else col = GOLD.dark;
      if (y === 59) col = dx <= 0 ? GOLD.mid : GOLD.deep;
      surf.setPixel(cx + dx, y, col);
    }
  }

  // 4. Palhetão lateral esquerdo com 3 dentes esculpidos (x = 20..29, y = 47..57)
  for (let y = 47; y <= 57; y++) {
    // Barra vertical ligando os 3 dentes à haste
    for (let x = 26; x <= 29; x++) {
      surf.setPixel(x, y, x === 27 ? GOLD.bright : x === 26 ? GOLD.light : GOLD.mid);
    }
  }
  const teethYs = [47, 51, 55];
  for (const ty of teethYs) {
    for (let dy = 0; dy < 3; dy++) {
      for (let x = 20; x <= 26; x++) {
        let col: number;
        if (dy === 0) col = x < 23 ? GOLD.spec : GOLD.bright;
        else if (dy === 1) col = x < 23 ? GOLD.light : GOLD.mid;
        else col = GOLD.dark;
        surf.setPixel(x, ty + dy, col);
      }
    }
  }

  applyOutline(surf, GOLD.outline);
}

/** FRAGMENTO: Anel dourado sagrado partido ao meio com lascas flutuando no centro */
function drawChurchFragmento(surf: PixelSurface): void {
  const cx = 32;
  const cy = 32;

  for (let y = 6; y <= 58; y++) {
    for (let x = 6; x <= 58; x++) {
      const dx = x - cx;
      const dy = y - cy;
      const r = Math.hypot(dx, dy);
      if (r < 16.5 || r > 23.2) continue;

      // Fenda diagonal limpa partindo o anel em duas metades (topo-direita e base-esquerda)
      const diagVal = dx * 0.72 + dy * 0.68;
      const jag = Math.sin(y * 0.48) * 1.8;
      if (Math.abs(diagVal - jag) < 3.0) continue;

      // Metade superior-direita levemente deslocada para fora (+2, -1) para evidenciar a quebra
      const upperRight = diagVal > jag;
      const nx = dx / 23;
      const ny = dy / 23;
      const bevel = Math.abs(r - 19.8) < 1.35 ? 0.36 : -0.1;
      const col = goldShade(nx, ny, bevel + (upperRight ? -0.08 : 0.1));
      const tx = upperRight ? x + 2 : x - 1;
      const ty = upperRight ? y - 1 : y + 1;
      surf.setPixel(tx, ty, col);
    }
  }

  // Pontas irregulares quebradas apontando para o miolo da fratura
  const fractureSpurs: readonly (readonly [number, number, number, number])[] = [
    [35, 16, 40, 21],
    [22, 40, 27, 45],
    [43, 25, 48, 28],
    [16, 33, 21, 37],
  ];
  for (const [x0, y0, x1, y1] of fractureSpurs) {
    drawThickLine(surf, x0, y0, x1, y1, 1.3, (x, y) =>
      goldShade((x - cx) / 22, (y - cy) / 22, 0.25)
    );
  }

  // Lascas angulares elegantes desprendendo-se ao longo da linha de fratura diagonal
  const drawShard = (sx: number, sy: number, r: number) => {
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        if (Math.abs(dx) + Math.abs(dy) > r) continue;
        const col =
          dx <= 0 && dy <= 0 ? GOLD.spec : dy <= 0 ? GOLD.bright : dx <= 0 ? GOLD.light : GOLD.dark;
        surf.setPixel(sx + dx, sy + dy, col);
      }
    }
  };
  drawShard(37, 25, 3);
  drawShard(31, 31, 2);
  drawShard(26, 37, 3);
  drawShard(35, 35, 1);
  drawShard(28, 26, 1);

  applyOutline(surf, GOLD.outline);
}

/** SOL: Roda Solar Dourada da Aurora com 8 raios principais, 8 contas secundárias e aro duplo */
function drawChurchSol(surf: PixelSurface): void {
  const cx = 32;
  const cy = 32;

  // 1. 8 raios principais (pontas com esfera dourada nas extremidades)
  for (let i = 0; i < 8; i++) {
    const ang = (i * Math.PI) / 4;
    const cos = Math.cos(ang);
    const sin = Math.sin(ang);
    // Haste do raio do aro interno até a esfera externa
    drawThickLine(
      surf,
      cx + cos * 7,
      cy + sin * 7,
      cx + cos * 25.5,
      cy + sin * 25.5,
      1.35,
      (x, y) => goldShade((x - cx) / 26, (y - cy) / 26, 0.25)
    );
    // Esfera/ponta dourada na extremidade do raio
    const bx = Math.round(cx + cos * 26.5);
    const by = Math.round(cy + sin * 26.5);
    for (let dy = -3; dy <= 3; dy++) {
      for (let dx = -3; dx <= 3; dx++) {
        if (Math.hypot(dx, dy) <= 2.75) {
          surf.setPixel(bx + dx, by + dy, goldShade(dx / 3, dy / 3, 0.35));
        }
      }
    }
  }

  // 2. 8 contas/raios curtos nos ângulos intermediários (22.5°)
  for (let i = 0; i < 8; i++) {
    const ang = (i * Math.PI) / 4 + Math.PI / 8;
    const bx = Math.round(cx + Math.cos(ang) * 22.0);
    const by = Math.round(cy + Math.sin(ang) * 22.0);
    for (let dy = -2; dy <= 2; dy++) {
      for (let dx = -2; dx <= 2; dx++) {
        if (Math.hypot(dx, dy) <= 2.15) {
          surf.setPixel(bx + dx, by + dy, goldShade(dx / 2.2, dy / 2.2, 0.25));
        }
      }
    }
  }

  // 3. Aro externo da roda solar (r = 16.5..20.5) e aro central (r = 5.5..8.8)
  for (let y = 6; y <= 58; y++) {
    for (let x = 6; x <= 58; x++) {
      const dx = x - cx;
      const dy = y - cy;
      const r = Math.hypot(dx, dy);
      const nx = dx / 22;
      const ny = dy / 22;
      if (r >= 16.4 && r <= 20.5) {
        const bevel = Math.abs(r - 18.4) < 1.1 ? 0.38 : -0.12;
        surf.setPixel(x, y, goldShade(nx, ny, bevel));
      } else if (r >= 5.6 && r <= 8.9) {
        const bevel = Math.abs(r - 7.2) < 0.9 ? 0.35 : -0.1;
        surf.setPixel(x, y, goldShade(nx, ny, bevel));
      }
    }
  }

  // Contorno interno nos vãos e no olho central
  applyOutline(surf, GOLD.outline);
}

/** TRIÂNGULO: Pirâmide/Chama Dourada Alquímica com Disco Solar e Olho Central */
function drawChurchTriangulo(surf: PixelSurface): void {
  const cx = 32;
  const topY = 8;
  const botY = 55;
  const maxHalfW = 26;

  // 1. Corpo triangular dourado escalonado com reflexo vertical
  for (let y = topY; y <= botY; y++) {
    const t = (y - topY) / (botY - topY); // 0 no ápice, 1 na base
    const hw = Math.round(t * maxHalfW);
    for (let dx = -hw; dx <= hw; dx++) {
      const edgeDist = Math.min(hw - Math.abs(dx), botY - y);
      let col: number;
      if (edgeDist <= 1) {
        // Borda chanfrada reluzente
        col = dx <= 0 ? GOLD.spec : GOLD.bright;
      } else if (edgeDist === 2) {
        col = y > botY - 4 ? GOLD.bright : GOLD.light;
      } else {
        // Gradiente solar dourado (mais luminoso no topo onde "a chama ascende")
        const bands = t + Math.sin(dx * 0.14) * 0.04;
        if (bands < 0.3) col = GOLD.spec;
        else if (bands < 0.48) col = GOLD.bright;
        else if (bands < 0.68) col = GOLD.light;
        else if (bands < 0.84) col = GOLD.mid;
        else col = GOLD.dark;
      }
      surf.setPixel(cx + dx, y, col);
    }
  }

  // 2. Disco solar circular gravado no centro (cx, 37, r = 10.5)
  const discY = 38;
  for (let y = discY - 12; y <= discY + 12; y++) {
    for (let x = cx - 12; x <= cx + 12; x++) {
      const dx = x - cx;
      const dy = y - discY;
      const r = Math.hypot(dx, dy);
      if (r > 11.2) continue;
      if (r >= 9.6) {
        surf.setPixel(x, y, GOLD.outline);
      } else if (r >= 8.5) {
        surf.setPixel(x, y, dy < 0 ? GOLD.spec : GOLD.dark);
      } else if (r <= 3.1 && r >= 2.1) {
        surf.setPixel(x, y, GOLD.outline);
      } else if (r < 2.1) {
        surf.setPixel(x, y, dx <= 0 && dy <= 0 ? GOLD.spec : GOLD.bright);
      } else {
        // Interior do disco com gradiente quente
        const t = (dy + 9) / 18;
        surf.setPixel(x, y, t < 0.3 ? GOLD.bright : t < 0.62 ? GOLD.light : GOLD.mid);
      }
    }
  }

  applyOutline(surf, GOLD.outline);
}

// ============================================================================
// 2. PEDESTAIS DAS RUÍNAS (64x64) — Pedra Antiga Esculpida + Glifo Elemental
// ============================================================================

const STONE = {
  outline: 0x10141c,
  deep: 0x29313d,
  dark: 0x424d5c,
  mid: 0x627082,
  light: 0x8695a8,
  bright: 0xb1bfcf,
  spec: 0xd5e0eb,
  mossDark: 0x22402b,
  mossMid: 0x3b6944,
  mossLight: 0x659960,
} as const;

function drawAncientPedestalBase(surf: PixelSurface, seed: number, withMoss: boolean): void {
  const cx = 32;

  // Sombra suave no chão
  for (let y = 52; y <= 60; y++) {
    for (let x = 8; x <= 56; x++) {
      const d = Math.hypot((x - cx) / 24, (y - 56) / 4.2);
      if (d < 1) surf.setPixel(x, y, 0x070a0f, Math.round((1 - d) * 140));
    }
  }

  // 1. Tampo superior octogonal plano em perspectiva (y = 10..23)
  for (let y = 10; y <= 23; y++) {
    let hw: number;
    if (y < 15) hw = 15 + (y - 10) * 2;
    else if (y <= 19) hw = 23;
    else hw = 23 - (y - 19) * 1.4;
    const hwInt = Math.round(hw);

    for (let dx = -hwInt; dx <= hwInt; dx++) {
      const x = cx + dx;
      const g = hash2D(x, y, seed + 11);
      let col: number;
      if (y <= 16) {
        // Face superior plana iluminada
        if (y === 11 && Math.abs(dx) < hwInt - 2) col = STONE.spec;
        else if (y === 16) col = dx < 4 ? STONE.spec : STONE.bright;
        else col = g > 0.65 ? STONE.bright : STONE.light;
      } else {
        // Borda chanfrada frontal da cornija (y = 17..23)
        if (y === 23) col = STONE.deep;
        else if (dx < -13) col = y < 20 ? STONE.bright : STONE.light;
        else if (dx > 13) col = y < 20 ? STONE.dark : STONE.deep;
        else col = y === 17 ? STONE.bright : y < 21 ? STONE.mid : STONE.dark;
      }
      surf.setPixel(x, y, col);
    }
  }
  // Rachadura vertical natural na cornija
  for (let y = 16; y <= 23; y++) {
    surf.setPixel(cx - 5 + (y > 19 ? 1 : 0), y, STONE.outline);
  }

  // 2. Corpo central em alvenaria + pilares laterais (y = 24..45)
  for (let y = 24; y <= 45; y++) {
    for (let dx = -19; dx <= 19; dx++) {
      const x = cx + dx;
      const g = hash2D(x, y, seed + 29);
      let col: number;
      if (Math.abs(dx) >= 13) {
        // Pilares laterais chanfrados
        const leftSide = dx < 0;
        if (Math.abs(dx) === 13) col = STONE.outline;
        else if (y === 34 && leftSide) col = STONE.outline;
        else if (y === 37 && !leftSide) col = STONE.outline;
        else if (leftSide) col = dx < -16 ? STONE.light : g > 0.6 ? STONE.bright : STONE.mid;
        else col = dx > 16 ? STONE.deep : g > 0.6 ? STONE.mid : STONE.dark;
      } else {
        // Placa central rebaixada para o glifo elemental
        if (y === 24 || y === 45) col = STONE.deep;
        else if (dx === -12 || dx === 12) col = STONE.dark;
        else if (y === 25) col = STONE.dark;
        else if (y === 44) col = STONE.light;
        else {
          const edgeShadow = Math.abs(dx) > 10 || y < 27 || y > 42;
          col = edgeShadow ? STONE.mid : g > 0.72 ? STONE.bright : STONE.light;
        }
      }
      surf.setPixel(x, y, col);
    }
  }

  // 3. Base escalonada octogonal pesada (y = 44..56)
  for (let y = 44; y <= 56; y++) {
    let hw: number;
    if (y < 47) hw = 20 + (y - 44);
    else if (y <= 52) hw = 24;
    else hw = 24 - (y - 52) * 1.8;
    const hwInt = Math.round(hw);

    for (let dx = -hwInt; dx <= hwInt; dx++) {
      const x = cx + dx;
      const g = hash2D(x, y, seed + 47);
      let col: number;
      if (y <= 47 && Math.abs(dx) < 13) continue; // deixa o fundo da placa central visível até y=45
      if (y === 46 || y === 47) {
        col = dx < 2 ? STONE.spec : STONE.bright;
      } else if (y >= 54) {
        col = dx < 0 ? STONE.dark : STONE.deep;
      } else if (dx < -14) {
        col = STONE.light;
      } else if (dx > 14) {
        col = STONE.deep;
      } else {
        col = g > 0.62 ? STONE.light : STONE.mid;
      }
      surf.setPixel(x, y, col);
    }
  }
  // Junta central e rachadura na base
  for (let y = 47; y <= 55; y++) surf.setPixel(cx, y, STONE.outline);
  for (let y = 48; y <= 55; y++) surf.setPixel(cx - 10 + Math.floor((y - 48) * 0.5), y, STONE.outline);

  // Musgo opcional nas frestas da pedra antiga
  if (withMoss) {
    const mossSpots: readonly (readonly [number, number, number])[] = [
      [14, 15, STONE.mossMid], [15, 15, STONE.mossLight], [15, 16, STONE.mossDark],
      [48, 16, STONE.mossDark], [49, 17, STONE.mossMid], [47, 17, STONE.mossLight],
      [15, 47, STONE.mossLight], [16, 48, STONE.mossMid], [14, 48, STONE.mossDark],
      [48, 48, STONE.mossMid], [49, 49, STONE.mossDark], [47, 49, STONE.mossLight],
    ];
    for (const [mx, my, mc] of mossSpots) surf.setPixel(mx, my, mc);
  }

  applyOutline(surf, STONE.outline);
}

/** Grava um pixel de glifo em relevo negativo (sombra em cima, brilho mágico no centro, bisel claro embaixo) */
function carveGlyphPixel(
  surf: PixelSurface,
  x: number,
  y: number,
  glowRgb: number,
  deepRgb = 0x161b24
): void {
  surf.setPixel(x, y + 1, STONE.spec, 160);
  surf.setPixel(x, y - 1, deepRgb, 220);
  surf.setPixel(x, y, glowRgb, 255);
}

function drawRuinsEco(surf: PixelSurface): void {
  drawAncientPedestalBase(surf, 101, true);
  // Espiral dupla de ressonância / eco (ondas concêntricas em vórtice dourado-âmbar)
  const cx = 32;
  const cy = 35;
  for (let arm = 0; arm < 2; arm++) {
    const baseAng = arm * Math.PI;
    for (let i = 0; i <= 75; i++) {
      const t = i / 75;
      const ang = baseAng + t * Math.PI * 2.35;
      const rad = 1.4 + t * 7.6;
      const gx = Math.round(cx + Math.cos(ang) * rad);
      const gy = Math.round(cy + Math.sin(ang) * rad * 0.92);
      carveGlyphPixel(surf, gx, gy, t < 0.35 ? 0xf7d070 : 0xc7923a, 0x241a0d);
    }
  }
}

function drawRuinsTerra(surf: PixelSurface): void {
  drawAncientPedestalBase(surf, 207, true);
  // Símbolo alquímico da Terra: triângulo invertido cortado por barra horizontal (brilho esmeralda-mineral)
  const cx = 32;
  const topY = 29;
  const botY = 41;
  const halfW = 7;
  const glow = 0x76d69d;
  const deep = 0x10291b;

  // Barra superior do triângulo
  for (let dx = -halfW; dx <= halfW; dx++) carveGlyphPixel(surf, cx + dx, topY, glow, deep);
  // Lados inclinados descendo até o vértice inferior
  for (let i = 0; i <= 32; i++) {
    const t = i / 32;
    const y = Math.round(topY + t * (botY - topY));
    const dx = Math.round(halfW * (1 - t));
    carveGlyphPixel(surf, cx - dx, y, glow, deep);
    carveGlyphPixel(surf, cx + dx, y, glow, deep);
  }
  // Barra horizontal alquímica atravessando o triângulo em y = 36
  for (let dx = -9; dx <= 9; dx++) {
    carveGlyphPixel(surf, cx + dx, 36, 0x9ef0be, deep);
  }
}

function drawRuinsVento(surf: PixelSurface): void {
  drawAncientPedestalBase(surf, 313, false);
  // Espiral quadrada clássica do Vento (brilho prata-celeste)
  const glow = 0x8fd6ff;
  const deep = 0x102233;
  const pts: readonly (readonly [number, number])[] = [
    [39, 41], [25, 41], [25, 29], [39, 29], [39, 38],
    [28, 38], [28, 32], [36, 32], [36, 35], [31, 35],
  ];
  for (let s = 0; s < pts.length - 1; s++) {
    const [x0, y0] = pts[s];
    const [x1, y1] = pts[s + 1];
    const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
    for (let i = 0; i <= steps; i++) {
      const t = steps === 0 ? 0 : i / steps;
      const gx = Math.round(x0 + (x1 - x0) * t);
      const gy = Math.round(y0 + (y1 - y0) * t);
      carveGlyphPixel(surf, gx, gy, s > 5 ? 0xd0f0ff : glow, deep);
    }
  }
}

function drawRuinsVida(surf: PixelSurface): void {
  drawAncientPedestalBase(surf, 419, true);
  // Broto botânico de 3 folhas gravado na pedra (brilho verde-lua / rosa-flor suave)
  const cx = 32;
  const deep = 0x132619;
  const leafBright = 0x99f29b;
  const leafMid = 0x57ba68;

  // Caule central vertical (y = 33..42)
  for (let y = 33; y <= 42; y++) carveGlyphPixel(surf, cx, y, leafMid, deep);

  // Folha central superior em forma de gota (y = 27..34)
  for (let y = 27; y <= 34; y++) {
    const hw = y === 27 ? 0 : y === 28 || y === 34 ? 1 : y === 29 || y === 33 ? 2 : 3;
    for (let dx = -hw; dx <= hw; dx++) {
      const isVein = dx === 0 && y > 28;
      carveGlyphPixel(surf, cx + dx, y, isVein ? 0xdfffe0 : dx <= 0 ? leafBright : leafMid, deep);
    }
  }

  // Duas folhas laterais brotando (y = 35..39)
  for (const side of [-1, 1] as const) {
    for (let dx = 2; dx <= 6; dx++) {
      const yMid = 38 - Math.floor((dx - 2) * 0.45);
      carveGlyphPixel(surf, cx + side * dx, yMid - 1, leafBright, deep);
      carveGlyphPixel(surf, cx + side * dx, yMid, leafMid, deep);
      if (dx < 6) carveGlyphPixel(surf, cx + side * dx, yMid + 1, leafMid, deep);
    }
  }
}

// ============================================================================
// 3. LÁPIDES DO CEMITÉRIO (48x56) — Retratos Memoriais (Sophie, Danny, Johnathan)
// ============================================================================

function drawCemeteryTombstone(surf: PixelSurface, variant: CemeteryTombstoneId): void {
  const cx = 24;
  const botY = 48;

  // Sombra suave na relva do cemitério
  for (let y = 46; y <= 53; y++) {
    for (let x = 6; x <= 42; x++) {
      const d = Math.hypot((x - cx) / 17, (y - 49.5) / 3.4);
      if (d < 1) surf.setPixel(x, y, 0x060a0d, Math.round((1 - d) * 150));
    }
  }

  // Corpo da lápide (silhuetas distintas para cada falecido)
  for (let y = 8; y <= botY; y++) {
    let hw: number;
    if (variant === 'sophie') {
      // Arco gótico clássico suave
      if (y < 18) hw = Math.round(Math.sqrt(Math.max(0, 1 - Math.pow((18 - y) / 10, 2))) * 13);
      else hw = y >= 43 ? 15 : 13;
    } else if (variant === 'danny') {
      // Lápide com ombros escalonados + topo arredondado
      if (y < 14) hw = Math.round(Math.sqrt(Math.max(0, 1 - Math.pow((14 - y) / 6, 2))) * 9);
      else if (y < 18) hw = 10;
      else hw = y >= 43 ? 15 : 13;
    } else {
      // Obelisco pontiagudo gótico (Johnathan)
      if (y < 17) hw = Math.max(1, Math.round(((y - 8) / 9) * 13));
      else hw = y >= 43 ? 15 : 13;
    }
    if (hw < 1) continue;

    for (let dx = -hw; dx <= hw; dx++) {
      const x = cx + dx;
      const g = hash2D(x, y, variant.charCodeAt(0) * 17);
      let col: number;
      if (y === 43) col = STONE.bright;
      else if (y >= 46) col = dx < 0 ? STONE.dark : STONE.deep;
      else if (dx <= -hw + 1) col = STONE.spec; // luz do luar na borda esquerda
      else if (dx >= hw - 1) col = STONE.deep;
      else if (Math.abs(dx) === hw - 3 && y > 18 && y < 41) col = STONE.dark; // moldura gravada
      else col = dx < 2 ? (g > 0.65 ? STONE.bright : STONE.light) : g > 0.65 ? STONE.mid : STONE.dark;
      surf.setPixel(x, y, col);
    }
  }

  // Emblema sutil gravado em cada lápide (pista visual fiel aos diálogos dos NPCs!)
  if (variant === 'sophie') {
    // Sophie: "morreu entre as árvores" — pequeno pinheiro gravado em prata-esmeralda
    for (let tier = 0; tier < 3; tier++) {
      const ty = 21 + tier * 4;
      for (let dy = 0; dy <= 4; dy++) {
        const hw = Math.min(5, dy + tier);
        for (let dx = -hw; dx <= hw; dx++) {
          carveGlyphPixel(surf, cx + dx, ty + dy, 0x8de8a8, 0x17291e);
        }
      }
    }
    for (let y = 34; y <= 37; y++) carveGlyphPixel(surf, cx, y, 0x5da877, 0x17291e);
  } else if (variant === 'danny') {
    // Danny: "o lago o levou" — ondas do lago + lua crescente gravadas em azul-ciano lunar
    for (let wRow = 0; wRow < 3; wRow++) {
      const wy = 28 + wRow * 4;
      for (let dx = -7; dx <= 7; dx++) {
        const waveY = wy + Math.round(Math.sin(dx * 0.75 + wRow) * 1.1);
        carveGlyphPixel(surf, cx + dx, waveY, wRow === 0 ? 0xa3e6ff : 0x5ab8e8, 0x0f2436);
      }
    }
    // Lua crescente acima das ondas
    for (let dy = -3; dy <= 3; dy++) {
      for (let dx = -3; dx <= 3; dx++) {
        const d1 = Math.hypot(dx, dy);
        const d2 = Math.hypot(dx - 1.6, dy + 0.5);
        if (d1 <= 3.1 && d2 >= 2.3) {
          carveGlyphPixel(surf, cx + dx, 21 + dy, 0xd8f3ff, 0x0f2436);
        }
      }
    }
  } else {
    // Johnathan: "acreditou demais em Abraxas" — olho no triângulo dourado gravado
    for (let i = 0; i <= 24; i++) {
      const t = i / 24;
      const y = Math.round(20 + t * 14);
      const dx = Math.round(t * 7);
      carveGlyphPixel(surf, cx - dx, y, 0xf2c96b, 0x2b1d0b);
      carveGlyphPixel(surf, cx + dx, y, 0xf2c96b, 0x2b1d0b);
    }
    for (let dx = -7; dx <= 7; dx++) carveGlyphPixel(surf, cx + dx, 34, 0xf2c96b, 0x2b1d0b);
    // Olho central
    for (let dx = -3; dx <= 3; dx++) carveGlyphPixel(surf, cx + dx, 29, 0xfff0b8, 0x2b1d0b);
    surf.setPixel(cx, 29, 0x2b1d0b);
  }

  // Musgo na base da lápide
  for (const [mx, my, mc] of [
    [11, 46, STONE.mossLight], [12, 47, STONE.mossMid], [13, 47, STONE.mossDark],
    [35, 46, STONE.mossMid], [36, 47, STONE.mossLight],
  ] as const) {
    surf.setPixel(mx, my, mc);
  }

  applyOutline(surf, STONE.outline);
}

// ============================================================================
// RENDERIZAÇÃO & EXPORTAÇÃO EM DATA URL (PNG)
// ============================================================================

export function renderPuzzleSymbolCanvas(id: PuzzleSymbolId): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const isTombstone = id.startsWith('cemetery_');
  const w = isTombstone ? 48 : 64;
  const h = isTombstone ? 56 : 64;

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.imageSmoothingEnabled = false;
  const surf = new PixelSurface(ctx, w, h);

  switch (id) {
    case 'church_chave':
      drawChurchChave(surf);
      break;
    case 'church_fragmento':
      drawChurchFragmento(surf);
      break;
    case 'church_sol':
      drawChurchSol(surf);
      break;
    case 'church_triangulo':
      drawChurchTriangulo(surf);
      break;
    case 'ruins_eco':
      drawRuinsEco(surf);
      break;
    case 'ruins_terra':
      drawRuinsTerra(surf);
      break;
    case 'ruins_vento':
      drawRuinsVento(surf);
      break;
    case 'ruins_vida':
      drawRuinsVida(surf);
      break;
    case 'cemetery_sophie':
      drawCemeteryTombstone(surf, 'sophie');
      break;
    case 'cemetery_danny':
      drawCemeteryTombstone(surf, 'danny');
      break;
    case 'cemetery_johnathan':
      drawCemeteryTombstone(surf, 'johnathan');
      break;
  }

  surf.commit(ctx);
  return canvas;
}

export function getPuzzleSymbolDataUrl(id: PuzzleSymbolId): string {
  const cached = dataUrlCache.get(id);
  if (cached) return cached;
  const canvas = renderPuzzleSymbolCanvas(id);
  if (!canvas || typeof canvas.toDataURL !== 'function') return '';
  const url = canvas.toDataURL('image/png');
  dataUrlCache.set(id, url);
  return url;
}

/** Retorna os 4 símbolos da Igreja na ordem canônica: [chave, fragmento, sol, triangulo] */
export function getChurchSymbolDataUrls(): string[] {
  return [
    getPuzzleSymbolDataUrl('church_chave'),
    getPuzzleSymbolDataUrl('church_fragmento'),
    getPuzzleSymbolDataUrl('church_sol'),
    getPuzzleSymbolDataUrl('church_triangulo'),
  ];
}

/** Retorna os 4 pedestais das Ruínas na ordem canônica: [eco, terra, vento, vida] */
export function getRuinsPedestalDataUrls(): string[] {
  return [
    getPuzzleSymbolDataUrl('ruins_eco'),
    getPuzzleSymbolDataUrl('ruins_terra'),
    getPuzzleSymbolDataUrl('ruins_vento'),
    getPuzzleSymbolDataUrl('ruins_vida'),
  ];
}

/** Retorna as 3 lápides memoriais do Cemitério na ordem: [sophie, danny, johnathan] */
export function getCemeteryTombstoneDataUrls(): string[] {
  return [
    getPuzzleSymbolDataUrl('cemetery_sophie'),
    getPuzzleSymbolDataUrl('cemetery_danny'),
    getPuzzleSymbolDataUrl('cemetery_johnathan'),
  ];
}
