import Phaser from 'phaser';
import {
  createProceduralTexture,
  MAP_DEPTH,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from './worldConfig';
import {
  BAYER_4X4,
  createRng,
  drawGrassTuft,
  hash2D,
  PixelSurface,
  tileableFbm,
} from './pixelArtUtils';
import { EXACT_HOUSES, HOUSE_WORLD_H, HOUSE_WORLD_W, POUSADA_PLACEMENT } from './data/housesData';
import { TEMPLE_PLACEMENT } from './data/templeData';

/**
 * Camada de Terreno, Grama, Solo das Ruínas e Detalhes do Chão (100% Pixel-Art Artesanal):
 * - Grama gótica musgosa 100% sem costura (256x256 @ 3x = 768x768 world) cobrindo todo o vale
 * - Clareira das Ruínas com solo musgoso e borda orgânica fBm contínua (zero retângulo duro!)
 * - Clareiras de relva clara, trilhas gastas e musgo escuro com transição suave orgânica
 * - Micro-detalhes artesanais (tufos de grama, pedrinhas, flores pálidas do vale) e sombras de contato
 */
export function buildTerrainLayer(scene: Phaser.Scene): void {
  // 1. TILE DE GRAMA MUSGOSA DA VILA (256x256 -> 768x768 world, 100% sem emenda!)
  createProceduralTexture(scene, 'map_grass_hq', 256, 256, (ctx, w, h) => {
    const surf = new PixelSurface(ctx, w, h);
    const grassRamp = [
      0x2c3b36, // sombra profunda de musgo
      0x34463f, // musgo escuro
      0x3d5148, // grama base escura
      0x475c51, // grama média gótica
      0x516759, // grama suave
      0x5c7262, // relva iluminada
      0x687e6b, // destaque de relva
    ];

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const u = x / w;
        const v = y / h;
        const macro = tileableFbm(u, v, 4, 3, 101);
        const detail = tileableFbm(u, v, 16, 2, 211);
        // O grão precisa ser periódico como as outras frequências do tile. Um hash
        // independente por pixel fazia a borda inferior divergir da superior e
        // aparecia como uma linha horizontal a cada repetição do chão.
        const micro = tileableFbm(u, v, 64, 1, 307);
        const val = macro * 0.56 + detail * 0.30 + micro * 0.14;

        // Dithering muito sutil entre tons vizinhos para acabamento pixel-art limpo
        const bayer = BAYER_4X4[y & 3][x & 3];
        const scaled = Math.max(0, Math.min(0.999, (val - 0.18) / 0.64)) * (grassRamp.length - 1);
        const idx = Math.min(grassRamp.length - 1, Math.floor(scaled + (bayer - 0.5) * 0.45));
        surf.setPixel(x, y, grassRamp[Math.max(0, idx)]);
      }
    }

    // Tufos artesanais de grama agrupados organicamente
    const rng = createRng(4099);
    for (let i = 0; i < 360; i++) {
      const tx = Math.floor(rng() * w);
      const ty = Math.floor(rng() * h);
      const localN = tileableFbm(tx / w, ty / h, 4, 2, 101);
      const bright = localN > 0.52;
      drawGrassTuft(
        surf,
        tx,
        ty,
        i % 3,
        bright
          ? { root: 0x31423c, mid: 0x556b5c, tip: 0x748a74 }
          : { root: 0x24322e, mid: 0x3d5047, tip: 0x5b7162 },
        true
      );
    }

    // Raras pedrinhas cinzentas e pontinhos de trevo/orvalho gótico
    for (let i = 0; i < 46; i++) {
      const px = Math.floor(rng() * w);
      const py = Math.floor(rng() * h);
      if (i % 4 === 0) {
        surf.setPixelWrapped(px, py, 0x2a333d);
        surf.setPixelWrapped(px + 1, py, 0x2a333d);
        surf.setPixelWrapped(px, py - 1, 0x6f7e8c);
        surf.setPixelWrapped(px + 1, py - 1, 0x53606e);
      } else {
        surf.setPixelWrapped(px, py, 0x293833);
        surf.setPixelWrapped(px, py - 1, i % 2 === 0 ? 0x99aba6 : 0xb5c4be);
      }
    }

    surf.commit(ctx);
  });

  // 2. TAPETE BASE DE GRAMA MUSGOSA COBRINDO TODO O VALE (a neblina atmosférica do norte/sul flutua em fogLayer)
  scene.add
    .tileSprite(0, 0, WORLD_WIDTH, WORLD_HEIGHT, 'map_grass_hq')
    .setOrigin(0, 0)
    .setTileScale(3, 3)
    .setDepth(MAP_DEPTH.TERRAIN_BASE);

  // 4. CLAREIRA ORGÂNICA COMPLETA DAS RUÍNAS (textura única 560x580 @ 3x = 1680x1740, ZERO borda reta!)
  createProceduralTexture(scene, 'map_ruins_clearing_hq', 560, 580, (ctx, w, h) => {
    const surf = new PixelSurface(ctx, w, h);
    const ruinsRamp = [
      0x293637,
      0x334243,
      0x3d4e4e,
      0x475958,
      0x526563,
      0x5e716d,
    ];

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const nx = (x - w * 0.50) / (w * 0.46);
        const ny = (y - h * 0.50) / (h * 0.46);
        const warp = (tileableFbm(x / 128, y / 128, 4, 3, 773) - 0.5) * 0.34;
        const dist = Math.hypot(nx * 0.94, ny) + warp;
        if (dist >= 1.05) continue;

        // Transição suave orgânica em camadas de opacidade (zero pontilhado quadriculado!)
        const edgeAlpha = dist < 0.72 ? 1 : Math.max(0, (1.05 - dist) / 0.33);
        const alpha = Math.round(edgeAlpha * edgeAlpha * (3 - 2 * edgeAlpha) * 255);
        if (alpha < 10) continue;

        const macro = tileableFbm(x / 160, y / 160, 4, 3, 811);
        const detail = tileableFbm(x / 160, y / 160, 16, 2, 919);
        const micro = hash2D(x, y, 937);
        const val = macro * 0.56 + detail * 0.30 + micro * 0.14;
        const ci = Math.min(ruinsRamp.length - 1, Math.max(0, Math.floor(((val - 0.18) / 0.64) * ruinsRamp.length)));
        surf.setPixel(x, y, ruinsRamp[ci], alpha);
      }
    }

    // Tufos sombrios e lascas de pedra antiga dentro da clareira das Ruínas
    const rng = createRng(9923);
    for (let i = 0; i < 420; i++) {
      const tx = 40 + Math.floor(rng() * (w - 80));
      const ty = 40 + Math.floor(rng() * (h - 80));
      const nx = (tx - w * 0.50) / (w * 0.42);
      const ny = (ty - h * 0.50) / (h * 0.42);
      if (Math.hypot(nx, ny) > 0.92) continue;
      drawGrassTuft(surf, tx, ty, i % 3, {
        root: 0x1e292a,
        mid: 0x354746,
        tip: 0x516663,
      });
    }
    for (let i = 0; i < 140; i++) {
      const sx = 55 + Math.floor(rng() * (w - 110));
      const sy = 55 + Math.floor(rng() * (h - 110));
      const nx = (sx - w * 0.50) / (w * 0.40);
      const ny = (sy - h * 0.50) / (h * 0.40);
      if (Math.hypot(nx, ny) > 0.88) continue;
      surf.setPixel(sx, sy, 0x222a33);
      surf.setPixel(sx + 1, sy, 0x222a33);
      surf.setPixel(sx, sy - 1, 0x7c8da0);
      if (i % 2 === 0) surf.setPixel(sx + 1, sy - 1, 0x5e6f82);
    }

    surf.commit(ctx);
  });

  scene.add
    .image(9650, 2860, 'map_ruins_clearing_hq')
    .setOrigin(0, 0)
    .setDisplaySize(1680, 1740)
    .setDepth(MAP_DEPTH.TERRAIN_BASE + 1);

  // 4. CLAREIRAS DE RELVA CLARA, TRILHAS GASTAS E MUSGO ESCURO (BORDA ORGÂNICA SUAVE, ZERO POLKA-DOT!)
  const createOrganicGroundPatch = (
    key: string,
    colors: readonly number[],
    maxAlpha: number,
    seed: number,
    tuftPal?: { root: number; mid: number; tip: number }
  ) => {
    createProceduralTexture(scene, key, 192, 192, (ctx, w, h) => {
      const surf = new PixelSurface(ctx, w, h);
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const nx = (x - w / 2) / (w * 0.45);
          const ny = (y - h / 2) / (h * 0.45);
          const warp = (tileableFbm(x / w, y / h, 4, 3, seed) - 0.5) * 0.44;
          const dist = Math.hypot(nx, ny) + warp;
          if (dist >= 1.0) continue;
          const t = Math.max(0, 1 - dist);
          const soft = t * t * (3 - 2 * t);
          const grain = (hash2D(x, y, seed + 53) - 0.5) * 0.12;
          const alpha = Math.round(Math.max(0, Math.min(1, soft + grain)) * maxAlpha);
          if (alpha < 8) continue;
          const n = tileableFbm(x / w, y / h, 8, 2, seed + 109);
          const ci = Math.min(colors.length - 1, Math.floor((t * 0.45 + n * 0.55) * colors.length));
          surf.setPixel(x, y, colors[ci], alpha);
        }
      }
      if (tuftPal) {
        const rng = createRng(seed + 311);
        for (let i = 0; i < 42; i++) {
          const tx = Math.floor(w * 0.24 + rng() * w * 0.52);
          const ty = Math.floor(h * 0.24 + rng() * h * 0.52);
          drawGrassTuft(surf, tx, ty, i % 3, tuftPal);
        }
      }
      surf.commit(ctx);
    });
  };

  createOrganicGroundPatch(
    'map_meadow_organic',
    [0x5d7362, 0x697f6b, 0x748a73, 0x80947b],
    185,
    1301,
    { root: 0x3f5347, mid: 0x677d69, tip: 0x8aa083 }
  );

  createOrganicGroundPatch(
    'map_worn_path_organic',
    [0x4b5349, 0x575f53, 0x636b5c, 0x707766],
    170,
    1601
  );

  createOrganicGroundPatch(
    'map_dark_moss_organic',
    [0x192824, 0x22332e, 0x2b3e37],
    175,
    1801
  );

  // Clareiras de relva clara (fiéis às manchas suaves do mapa original)
  const meadowPatches: readonly (readonly [number, number, number, number])[] = [
    [2980, 4880, 780, 560], // clareira da Helen ao sul do poço azul
    [2520, 4430, 540, 380], // entorno da Pena
    [3520, 2650, 740, 540], // praça do John
    [4450, 2320, 580, 420], // clareira entre casas NW
    [4520, 3660, 660, 480], // clareira SW
    [6200, 2860, 740, 460], // largo em frente à Pousada
    [7140, 2840, 820, 440], // clareira NE
    [7040, 3620, 680, 460], // clareira SE próximo ao poço vermelho
    [8060, 4680, 960, 620], // clareira SE próximo à Flor
    [6060, 1540, 760, 500], // entorno da Annie
    [10520, 3760, 860, 720], // clareira suave em volta do altar das Ruínas
  ];
  for (const [cx, cy, rw, rh] of meadowPatches) {
    scene.add
      .image(cx, cy, 'map_meadow_organic')
      .setOrigin(0.5, 0.5)
      .setDisplaySize(rw, rh)
      .setDepth(MAP_DEPTH.TERRAIN_OVERLAY);
  }

  // Trilhas suaves gastas por passos em frente aos pontos de interesse
  const wornPaths: readonly (readonly [number, number, number, number])[] = [
    [6240, 2830, 520, 260], // frente da Pousada até avenida
    [5580, 975, 580, 240], // frente do Templo
    [2780, 4390, 460, 280], // em torno do poço azul
    [6640, 4120, 460, 280], // em torno do poço vermelho
    [8740, 5500, 480, 300], // em torno do poço de palha
    [3520, 3020, 420, 260], // saída da praça do John para a avenida
  ];
  for (const [cx, cy, rw, rh] of wornPaths) {
    scene.add
      .image(cx, cy, 'map_worn_path_organic')
      .setOrigin(0.5, 0.5)
      .setDisplaySize(rw, rh)
      .setDepth(MAP_DEPTH.TERRAIN_OVERLAY + 1);
  }

  // Manchas orgânicas de musgo úmido sombreado
  const mossPatches: readonly (readonly [number, number, number, number])[] = [
    [2250, 4880, 580, 480],
    [4080, 4680, 640, 420],
    [6400, 4720, 680, 440],
    [8200, 4220, 600, 420],
    [3180, 3720, 560, 420],
    [5080, 2620, 480, 380],
    [7760, 3680, 520, 400],
    [4060, 740, 880, 520], // solo musgoso antigo no interior do Cemitério
    [2620, 860, 620, 440], // entorno sombreado de Weverton
  ];
  for (const [cx, cy, rw, rh] of mossPatches) {
    scene.add
      .image(cx, cy, 'map_dark_moss_organic')
      .setOrigin(0.5, 0.5)
      .setDisplaySize(rw, rh)
      .setDepth(MAP_DEPTH.TERRAIN_OVERLAY + 1);
  }

  // 7. SUB-BOSQUE ESCURO SOB A MATA DENSA (sempre recuado sob a mata fechada para nunca expor borda reta!)
  const forestFloors: readonly (readonly [number, number, number, number, number])[] = [
    [0, 0, 1520, 2740, 0.48],    // mata oeste norte completa (acima do recuo do spawn)
    [0, 2740, 1280, 620, 0.50],  // mata oeste recuada no spawn de Ethan
    [0, 3360, 1520, 2876, 0.48], // mata oeste sul completa
    [6880, 0, 4551, 1860, 0.46], // mata nordeste densa
    [9120, 1980, 2140, 680, 0.44],
    [9060, 3360, 480, 1920, 0.44],
    [9900, 4740, 1400, 1340, 0.44],
  ];
  const forestFloorGfx = scene.add.graphics().setDepth(MAP_DEPTH.TERRAIN_BASE + 1);
  for (const [x, y, w, h, alpha] of forestFloors) {
    forestFloorGfx.fillStyle(0x13221d, alpha);
    forestFloorGfx.fillRect(x, y, w, h);
  }

  // 8. MICRO-DETALHES ARTESANAIS DE SOLO (tufos altos, pedrinhas musgosas e flores pálidas do vale)
  createProceduralTexture(scene, 'map_ground_tuft_a', 16, 12, (ctx, w, h) => {
    const s = new PixelSurface(ctx, w, h);
    drawGrassTuft(s, 7, 10, 1, { root: 0x1c2824, mid: 0x3b5046, tip: 0x6d846f });
    drawGrassTuft(s, 11, 11, 2, { root: 0x1f2d28, mid: 0x475e52, tip: 0x7b927a });
    s.commit(ctx);
  });

  createProceduralTexture(scene, 'map_ground_pebbles', 16, 12, (ctx, w, h) => {
    const s = new PixelSurface(ctx, w, h);
    s.fillRect(3, 6, 5, 3, 0x1e2530);
    s.fillRect(4, 6, 3, 2, 0x657489);
    s.setPixel(4, 6, 0x9aaac0);
    s.fillRect(9, 8, 4, 2, 0x1e2530);
    s.fillRect(10, 8, 2, 1, 0x7a8a9e);
    s.setPixel(2, 9, 0x2c3c36);
    s.setPixel(8, 7, 0x455a50);
    s.commit(ctx);
  });

  createProceduralTexture(scene, 'map_ground_wildflower', 16, 14, (ctx, w, h) => {
    const s = new PixelSurface(ctx, w, h);
    drawGrassTuft(s, 7, 12, 1, { root: 0x1a2824, mid: 0x355046, tip: 0x5c7c69 });
    // Flor lilás-lunar esquerda (3x3 com miolo dourado)
    s.setPixel(4, 6, 0x7b5b99);
    s.setPixel(3, 7, 0xa886c9);
    s.setPixel(5, 7, 0xd8c2f0);
    s.setPixel(4, 8, 0x7b5b99);
    s.setPixel(4, 7, 0xf2d985);
    // Flor pálida direita
    s.setPixel(10, 7, 0x94a8c7);
    s.setPixel(9, 8, 0xd2e0f5);
    s.setPixel(11, 8, 0xeef5fc);
    s.setPixel(10, 9, 0x7e92b0);
    s.setPixel(10, 8, 0xf5e096);
    // Pequeno botão no alto
    s.setPixel(7, 5, 0xc99bd4);
    s.commit(ctx);
  });

  const detailRng = createRng(202612);
  const scatterKeys = ['map_ground_tuft_a', 'map_ground_tuft_a', 'map_ground_pebbles', 'map_ground_wildflower'];
  for (let i = 0; i < 240; i++) {
    const x = 1980 + Math.floor(detailRng() * 6950);
    const y = 1520 + Math.floor(detailRng() * 3550);
    if (x > 5380 && x < 5770) continue;
    if (y > 2920 && y < 3210) continue;
    const key = scatterKeys[i % scatterKeys.length];
    const texW = key === 'map_ground_wildflower' ? 42 : 48;
    const texH = 36;
    scene.add
      .image(x, y, key)
      .setOrigin(0.5, 0.5)
      .setDisplaySize(texW, texH)
      .setFlipX(i % 2 === 1)
      .setDepth(MAP_DEPTH.TERRAIN_OVERLAY + 2);
  }

  // 9. SOMBRAS DE CONTATO SUAVES SOB A BASE DAS CASAS, POUSADA E TEMPLO
  createProceduralTexture(scene, 'map_building_ao', 64, 16, (ctx, w, h) => {
    const s = new PixelSurface(ctx, w, h);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const nx = (x - w / 2) / (w * 0.48);
        const ny = (y - h / 2) / (h * 0.48);
        const d = Math.hypot(nx, ny);
        if (d >= 1) continue;
        const a = Math.round((1 - d) * 115);
        s.setPixel(x, y, 0x0c1414, a);
      }
    }
    s.commit(ctx);
  });

  for (const h of EXACT_HOUSES) {
    scene.add
      .image(h.x + HOUSE_WORLD_W / 2, h.y + HOUSE_WORLD_H - 16, 'map_building_ao')
      .setOrigin(0.5, 0.5)
      .setDisplaySize(HOUSE_WORLD_W - 60, 68)
      .setDepth(MAP_DEPTH.TERRAIN_OVERLAY + 3);
  }
  scene.add
    .image(
      POUSADA_PLACEMENT.x + POUSADA_PLACEMENT.w / 2,
      POUSADA_PLACEMENT.y + POUSADA_PLACEMENT.h - 24,
      'map_building_ao'
    )
    .setOrigin(0.5, 0.5)
    .setDisplaySize(POUSADA_PLACEMENT.w - 80, 84)
    .setDepth(MAP_DEPTH.TERRAIN_OVERLAY + 3);
  scene.add
    .image(
      TEMPLE_PLACEMENT.x + TEMPLE_PLACEMENT.w / 2,
      TEMPLE_PLACEMENT.y + TEMPLE_PLACEMENT.h - 48,
      'map_building_ao'
    )
    .setOrigin(0.5, 0.5)
    .setDisplaySize(TEMPLE_PLACEMENT.w - 140, 90)
    .setDepth(MAP_DEPTH.TERRAIN_OVERLAY + 3);
}
