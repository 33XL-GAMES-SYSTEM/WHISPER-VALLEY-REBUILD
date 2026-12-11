import Phaser from 'phaser';
import { WorldCollisionRegistry } from './worldCollisions';
import { EXACT_WELLS } from './data/villagePropsData';
import {
  FENCE_ENDPOST_KEY,
  FENCE_ENDPOST_WORLD_H,
  FENCE_ENDPOST_WORLD_W,
  FENCE_TILE_KEY,
  FENCE_TILE_WORLD_H,
  registerProceduralFenceTextures,
} from './fenceGenerator';
import { registerProceduralWellTextures } from './wellGenerator';

/**
 * Camada de Cercas de Madeira Artesanais e Poços da Vila (2.5D Y-Sorted — 100% Procedural):
 * - 4 trechos de cerca gótica de madeira envelhecida com ferragens, musgo e pilares de pedra nas pontas
 *   (norte y=1966 e sul y=4542) com Y-sorting real
 * - 3 poços artesanais de alvenaria cilíndrica (ardósia azul, bordô gótico e palha rústica) com colisão
 *   apenas na base de pedra, permitindo que Ethan ande por trás dos telhados dos poços com oclusão natural!
 */
export function buildVillagePropsLayer(
  scene: Phaser.Scene,
  collisions: WorldCollisionRegistry
): void {
  registerProceduralFenceTextures(scene);
  registerProceduralWellTextures(scene);

  // 1. Cercas norte (y=1966) e sul (y=4542) respeitando a abertura da estrada vertical central
  const fenceRuns: readonly (readonly [number, number, number])[] = [
    [2040, 5395, 1966],
    [5750, 8865, 1966],
    [2040, 5395, 4542],
    [5750, 8865, 4542],
  ];

  for (const [xStart, xEnd, y] of fenceRuns) {
    const span = xEnd - xStart;
    const fenceBaseY = y + 68;
    // Alinha a base dos mourões (yBase=32 @ 3x = 96px) exatamente em fenceBaseY + 12 (y + 80), mantendo a colisão perfeita
    const railDrawY = y - 16;

    const fenceTile = scene.add
      .tileSprite(xStart, railDrawY, span, FENCE_TILE_WORLD_H, FENCE_TILE_KEY)
      .setOrigin(0, 0)
      .setTileScale(3, 3)
      .setDepth(fenceBaseY);
    // Desloca o início da repetição em meio vão para manter espaçamento equilibrado junto aos pilares de entrada
    fenceTile.tilePositionX = 18;

    // Pilares robustos de madeira e pedestal de pedra nas duas pontas de cada cerca (emoldurando a avenida central!)
    const endPostY = y - 24;
    scene.add
      .image(xStart, endPostY, FENCE_ENDPOST_KEY)
      .setOrigin(0.5, 0)
      .setDisplaySize(FENCE_ENDPOST_WORLD_W, FENCE_ENDPOST_WORLD_H)
      .setDepth(fenceBaseY + 1);

    scene.add
      .image(xEnd, endPostY, FENCE_ENDPOST_KEY)
      .setOrigin(0.5, 0)
      .setDisplaySize(FENCE_ENDPOST_WORLD_W, FENCE_ENDPOST_WORLD_H)
      .setDepth(fenceBaseY + 1);

    collisions.add({
      x: xStart - 8,
      y: y + 44,
      w: span + 16,
      h: 32,
      category: 'fence',
    });
  }

  // 2. Os 3 poços da vila nas posições exatas com Y-sorting e colisão apenas no anel de pedra
  for (const well of EXACT_WELLS) {
    const wellBaseY = well.y + well.h - 16;
    scene.add
      .image(well.x, well.y, well.key)
      .setOrigin(0, 0)
      .setDisplaySize(well.w, well.h)
      .setDepth(wellBaseY);

    collisions.add({
      x: well.x + 74,
      y: well.y + 214,
      w: well.w - 148,
      h: well.h - 232,
      category: 'well',
    });
  }
}
