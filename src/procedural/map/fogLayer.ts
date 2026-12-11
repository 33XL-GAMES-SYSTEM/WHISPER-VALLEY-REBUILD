import Phaser from 'phaser';
import { createProceduralTexture, MAP_DEPTH, WORLD_HEIGHT, WORLD_WIDTH } from './worldConfig';
import { tileableFbm } from './pixelArtUtils';

export interface FogLayerHandle {
  update: (time: number) => void;
}

const FOG_TEXTURE_SIZE = 512;
const FOG_PADDING = 480;
const FOG_HEIGHT = WORLD_HEIGHT + FOG_PADDING * 2;

function smoothstep(edge0: number, edge1: number, value: number): number {
  const t = Math.max(0, Math.min(1, (value - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/** Cria um campo de névoa periódico em X, com dissipação ampla e irregular em Y. */
function renderMist(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  seed: number,
  color: readonly [number, number, number]
): void {
  const image = ctx.createImageData(width, height);
  const data = image.data;
  const [red, green, blue] = color;

  for (let y = 0; y < height; y++) {
    const v = y / (height - 1);
    for (let x = 0; x < width; x++) {
      const u = x / width;
      const index = (y * width + x) * 4;

      // Mantém a cor do nevoeiro também nos pixels transparentes para evitar
      // halos escuros causados pela interpolação linear da textura.
      data[index] = red;
      data[index + 1] = green;
      data[index + 2] = blue;

      const edgeNoise = tileableFbm(u, 0.37, 4, 3, seed + 307);
      const fadeStart = 0.30 + (edgeNoise - 0.5) * 0.12;
      const fadeEnd = fadeStart + 0.30;
      const topFade = smoothstep(0.015, 0.095, v);
      const bottomFade = 1 - smoothstep(fadeStart, fadeEnd, v);
      const edgeFade = topFade * bottomFade;
      if (edgeFade <= 0) continue;

      const warpX = (tileableFbm(u, v * 0.65, 3, 2, seed + 41) - 0.5) * 0.16;
      const warpY = (tileableFbm(u, v, 3, 2, seed + 89) - 0.5) * 0.10;
      const broadCloud = tileableFbm(u + warpX, v + warpY, 4, 3, seed);
      const fineCloud = tileableFbm(u - warpX * 0.5, v, 8, 3, seed + 211);
      const density = smoothstep(0.34, 0.78, broadCloud * 0.68 + fineCloud * 0.32);
      data[index + 3] = Math.round(density * edgeFade * 42);
    }
  }

  ctx.putImageData(image, 0, 0);
}

/** Névoa sutil, com as extremidades da textura fora dos limites do mapa. */
export function buildFogLayer(scene: Phaser.Scene): FogLayerHandle {
  createProceduralTexture(
    scene,
    'world_mist_a',
    FOG_TEXTURE_SIZE,
    FOG_TEXTURE_SIZE,
    (ctx, width, height) => renderMist(ctx, width, height, 5107, [212, 226, 236]),
    true
  );
  createProceduralTexture(
    scene,
    'world_mist_b',
    FOG_TEXTURE_SIZE,
    FOG_TEXTURE_SIZE,
    (ctx, width, height) => renderMist(ctx, width, height, 7331, [198, 216, 230]),
    true
  );

  const mistA = scene.add
    .tileSprite(0, -FOG_PADDING, WORLD_WIDTH, FOG_HEIGHT, 'world_mist_a')
    .setOrigin(0, 0)
    .setTileScale(3.5, FOG_HEIGHT / FOG_TEXTURE_SIZE)
    .setAlpha(0.72)
    .setDepth(MAP_DEPTH.FOG);

  const mistB = scene.add
    .tileSprite(0, -FOG_PADDING, WORLD_WIDTH, FOG_HEIGHT, 'world_mist_b')
    .setOrigin(0, 0)
    .setTileScale(4.2, FOG_HEIGHT / FOG_TEXTURE_SIZE)
    .setAlpha(0.62)
    .setDepth(MAP_DEPTH.FOG + 1);

  return {
    update(time: number): void {
      mistA.tilePositionX = time * 0.008;
      mistB.tilePositionX = -time * 0.005;
    },
  };
}
