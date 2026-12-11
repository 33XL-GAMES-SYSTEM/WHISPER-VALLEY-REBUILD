import Phaser from 'phaser';
import { WorldCollisionRegistry } from './worldCollisions';
import { EXACT_TOMBSTONES } from './data/cemeteryData';
import { registerProceduralTombstoneTextures } from './tombstoneGenerator';

/**
 * Camada do Cemitério ao noroeste (2.5D Y-Sorted — 100% Procedural):
 * - 7 lápides góticas monumentais em granito lunar distribuídas em 5 arquétipos distintos
 *   (arco com vela acesa, lápide quebrada com rosa, cruz trifoliada, estela inclinada com
 *   lanterna e cruz celta esculpida) nas posições exatas do cemitério
 * - Profundidade pela base de cada lápide e colisão apenas na metade inferior,
 *   permitindo Ethan caminhar atrás do topo das lápides com oclusão natural.
 */
export function buildCemeteryLayer(
  scene: Phaser.Scene,
  collisions: WorldCollisionRegistry
): void {
  registerProceduralTombstoneTextures(scene);

  for (const t of EXACT_TOMBSTONES) {
    scene.add
      .image(t.x, t.y, t.key)
      .setOrigin(0, 0)
      .setDisplaySize(t.w, t.h)
      .setDepth(t.y + t.h - 16);

    collisions.add({
      x: t.x + 56,
      y: t.y + Math.round(t.h * 0.58),
      w: t.w - 112,
      h: Math.round(t.h * 0.32),
      category: 'tombstone',
    });
  }
}
