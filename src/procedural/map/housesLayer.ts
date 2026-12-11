import Phaser from 'phaser';
import { WorldCollisionRegistry } from './worldCollisions';
import {
  EXACT_HOUSES,
  HOUSE_WORLD_H,
  HOUSE_WORLD_W,
  POUSADA_PLACEMENT,
} from './data/housesData';
import { HOUSE_TEXTURE_KEYS, registerProceduralHouseTextures } from './houseGenerator';

/**
 * Camada de Casas da Vila e Pousada de Whisper Valley (2.5D Y-Sorted — 100% Procedural):
 * - 27 casas enxaimel góticas artesanais (6 arquétipos distintos distribuídos entre slate_a, slate_b e brown)
 * - Pousada principal de 2 andares com sacada enxaimel saliente, 3 empenas, tabuleta suspensa e escadaria
 * - Profundidade baseada no Y da base frontal (depth = y + h - 12) para oclusão 2.5D real:
 *   Ethan pode caminhar livremente por trás de todos os telhados (ficando atrás do telhado!)
 *   e colide apenas com a parede frontal/base inferior de cada construção.
 */
export function buildHousesLayer(
  scene: Phaser.Scene,
  collisions: WorldCollisionRegistry
): void {
  registerProceduralHouseTextures(scene);

  const variantCounters: Record<'slate_a' | 'slate_b' | 'brown', number> = {
    slate_a: 0,
    slate_b: 0,
    brown: 0,
  };

  for (let i = 0; i < EXACT_HOUSES.length; i++) {
    const h = EXACT_HOUSES[i];
    const variants = HOUSE_TEXTURE_KEYS[h.variant];
    const count = variantCounters[h.variant]++;
    const subIdx = count % variants.length;
    const textureKey = variants[subIdx];

    // Profundidade 2.5D pela linha da base frontal da casa
    const groundBaseY = h.y + HOUSE_WORLD_H - 12;
    scene.add
      .image(h.x, h.y, textureKey)
      .setOrigin(0, 0)
      .setDisplaySize(HOUSE_WORLD_W, HOUSE_WORLD_H)
      .setDepth(groundBaseY);

    // Colisão APENAS na parede frontal / base inferior da casa (y+304..y+468),
    // alinhada exatamente à alvenaria (wallL=66..wallR=534) para zero parede invisível
    collisions.add({
      x: h.x + 66,
      y: h.y + 304,
      w: HOUSE_WORLD_W - 132,
      h: 164,
      category: 'house',
    });
  }

  // Pousada principal: telhado caminhável por trás + parede frontal sólida
  // mantendo a zona de evento em x=6100..6300, y=2600..2800 acessível na porta!
  const pousadaBaseY = POUSADA_PLACEMENT.y + POUSADA_PLACEMENT.h - 14;
  scene.add
    .image(POUSADA_PLACEMENT.x, POUSADA_PLACEMENT.y, HOUSE_TEXTURE_KEYS.pousada)
    .setOrigin(0, 0)
    .setDisplaySize(POUSADA_PLACEMENT.w, POUSADA_PLACEMENT.h)
    .setDepth(pousadaBaseY);

  collisions.add({
    x: POUSADA_PLACEMENT.x + 64,
    y: POUSADA_PLACEMENT.y + 390,
    w: POUSADA_PLACEMENT.w - 128,
    h: 220,
    category: 'pousada',
  });
}
