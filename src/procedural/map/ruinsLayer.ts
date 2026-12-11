import Phaser from 'phaser';
import { MAP_DEPTH } from './worldConfig';
import { WorldCollisionRegistry } from './worldCollisions';
import {
  EXACT_RUINS_ALTAR,
  EXACT_RUINS_COLUMNS,
  EXACT_RUINS_FERNS,
} from './data/ruinsData';
import {
  registerProceduralRuinsTextures,
  RUINS_FERN_KEYS,
  RUINS_TEXTURE_KEYS,
} from './ruinsGenerator';

/**
 * Camada das Ruínas Antigas a leste (100% Pixel-Art Procedural + 2.5D Y-Sorted):
 * - Altar circular de pedra radial esculpida com runas douradas antigas (caminhável para o Puzzle das Ruínas)
 * - 6 colunas caneladas altas quebradas + 2 pedestais curtos quebrados (com variantes orgânicas),
 *   Y-sorting real pela base e colisão apenas no pedestal inferior, permitindo caminhar atrás dos fustes
 * - Touceiras densas de samambaias góticas das ruínas (3 variantes orgânicas) ao norte e ao sul do altar
 */
export function buildRuinsLayer(
  scene: Phaser.Scene,
  collisions: WorldCollisionRegistry
): void {
  registerProceduralRuinsTextures(scene);

  // 1. Altar circular central (sem colisão, permite Ethan pisar na zona do puzzle)
  scene.add
    .image(EXACT_RUINS_ALTAR.x, EXACT_RUINS_ALTAR.y, RUINS_TEXTURE_KEYS.altar)
    .setOrigin(0, 0)
    .setDisplaySize(EXACT_RUINS_ALTAR.w, EXACT_RUINS_ALTAR.h)
    .setDepth(MAP_DEPTH.RUINS_FLOOR);

  // 2. Fileiras de samambaias góticas das ruínas (alternando as 3 variantes + espelhamento natural)
  for (let i = 0; i < EXACT_RUINS_FERNS.length; i++) {
    const f = EXACT_RUINS_FERNS[i];
    const fernKey = RUINS_FERN_KEYS[i % RUINS_FERN_KEYS.length];
    scene.add
      .image(f.x, f.y, fernKey)
      .setOrigin(0, 0)
      .setDisplaySize(f.w, f.h)
      .setFlipX(i % 2 === 1)
      .setDepth(MAP_DEPTH.RUINS_FLOOR + 2);
  }

  // 3. As 8 colunas/pedestais quebrados com Y-sorting real e colisão somente na base do pedestal
  for (const col of EXACT_RUINS_COLUMNS) {
    scene.add
      .image(col.x, col.y, col.key)
      .setOrigin(0, 0)
      .setDisplaySize(col.w, col.h)
      .setDepth(col.y + col.h - 14);

    const baseColW = Math.max(76, col.colW - 18);
    const baseColH = Math.min(col.colH, 74);
    collisions.add({
      x: col.x + Math.floor((col.w - baseColW) / 2),
      y: col.y + col.h - baseColH - 12,
      w: baseColW,
      h: baseColH,
      category: 'ruins',
    });
  }
}
