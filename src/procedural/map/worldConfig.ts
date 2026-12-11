import Phaser from 'phaser';

export const WORLD_WIDTH = 11431;
export const WORLD_HEIGHT = 6236;

/**
 * Profundidades (depth) padronizadas para renderização 2.5D verdadeira (Y-Sorting):
 * - Camadas de chão/água/estradas ficam abaixo de 0 (-500..-350).
 * - Todas as entidades verticais (Ethan, NPCs, Itens, Casas, Pousada, Templo, Poços,
 *   Cercas, Lápides, Colunas e Pinheiros) usam depth dinâmico igual ao Y da sua base no chão (0..6236),
 *   permitindo andar por trás dos telhados com oclusão real e colidir apenas na base/parede!
 * - Copa do corredor secreto (6500), névoa (6600), prompts (7500), minimapa (8000+) e diálogos (8500+)
 *   ficam sempre acima do mundo Y-sorted.
 */
export const MAP_DEPTH = {
  TERRAIN_BASE: -500,
  TERRAIN_OVERLAY: -480,
  LAKE_WATER: -450,
  LAKE_SHORE: -435,
  ROADS: -410,
  LAKE_PIER: -390,
  RUINS_FLOOR: -360,
  CANOPY_OVERHANG: 6500,
  FOG: 6600,
  PROMPT: 7500,
  MINIMAP_BASE: 8000,
  DIALOG_BASE: 8500,
} as const;

/**
 * Helper para gerar texturas procedurais leves via Canvas 2D.
 */
export function createProceduralTexture(
  scene: Phaser.Scene,
  key: string,
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  linear = false
): void {
  if (scene.textures.exists(key)) return;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.imageSmoothingEnabled = linear;
  draw(ctx, width, height);

  const tex = scene.textures.addCanvas(key, canvas);
  if (tex) {
    tex.setFilter(
      linear ? Phaser.Textures.FilterMode.LINEAR : Phaser.Textures.FilterMode.NEAREST
    );
  }
}
