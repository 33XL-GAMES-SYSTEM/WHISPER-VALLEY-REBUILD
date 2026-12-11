import Phaser from 'phaser';
import { WorldCollisionRegistry } from './worldCollisions';
import { TEMPLE_PLACEMENT } from './data/templeData';
import { registerProceduralTempleTexture, TEMPLE_TEXTURE_KEY } from './templeGenerator';

/**
 * Camada do Templo / Igreja de Abraxas ao norte (2.5D Y-Sorted — 100% Procedural):
 * - Textura artesanal em pixel art procedural (pináculo carmesim com cruz dourada,
 *   campanário, grande vitral do Olho que Tudo Vê, pilastras rúnicas douradas,
 *   os 4 símbolos dourados do Puzzle da Igreja e portal duplo com arandelas)
 * - Colisão geométrica na base/fachada do Templo, mantendo a porta do Puzzle da Igreja,
 *   o Cálice (6030, 700) e a passagem pelas laterais/traseira livres.
 */
export function buildTempleLayer(
  scene: Phaser.Scene,
  collisions: WorldCollisionRegistry
): void {
  registerProceduralTempleTexture(scene);

  const templeBaseY = TEMPLE_PLACEMENT.y + TEMPLE_PLACEMENT.h - 24;
  scene.add
    .image(TEMPLE_PLACEMENT.x, TEMPLE_PLACEMENT.y, TEMPLE_TEXTURE_KEY)
    .setOrigin(0, 0)
    .setDisplaySize(TEMPLE_PLACEMENT.w, TEMPLE_PLACEMENT.h)
    .setDepth(templeBaseY);

  // Colisão na base/fachada do Templo (deixa frente y>=875, Cálice em x=6030 e contorno superior livres)
  collisions.add({
    x: 5255,
    y: 460,
    w: 650,
    h: 415,
    category: 'temple',
  });
}
