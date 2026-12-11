import Phaser from 'phaser';
import { MAP_DEPTH, WORLD_HEIGHT } from './worldConfig';
import { WorldCollisionRegistry } from './worldCollisions';
import { EXACT_LAKE_ROCK, EXACT_PIER } from './data/lakeData';
import {
  LAKE_ROCK_TEXTURE_KEY,
  PIER_TEXTURE_KEY,
  registerProceduralLakePropTextures,
} from './pierGenerator';
import {
  getLakeShoreWorldY,
  LAKE_ORIGIN_X,
  LAKE_ORIGIN_Y,
  LAKE_WATER_KEYS,
  LAKE_WORLD_H,
  LAKE_WORLD_W,
  registerProceduralLakeWaterTextures,
} from './lakeWaterGenerator';
import { createRng } from './pixelArtUtils';

export interface LakeLayerHandle {
  update: (time: number) => void;
}

interface AnimatedFoamItem {
  readonly sprite: Phaser.GameObjects.Image;
  readonly baseY: number;
  readonly phase: number;
}

interface AnimatedWaveItem {
  readonly sprite: Phaser.GameObjects.Image;
  readonly baseX: number;
  readonly baseY: number;
  readonly phase: number;
  readonly speed: number;
  readonly ampX: number;
  readonly baseAlpha: number;
}

interface AnimatedGlintItem {
  readonly sprite: Phaser.GameObjects.Image;
  readonly phase: number;
  readonly speed: number;
}

interface AnimatedRippleRing {
  readonly sprite: Phaser.GameObjects.Image;
  readonly baseW: number;
  readonly baseH: number;
  readonly phase: number;
}

interface AnimatedLilyItem {
  readonly sprite: Phaser.GameObjects.Image;
  readonly baseY: number;
  readonly phase: number;
}

interface AnimatedReedItem {
  readonly sprite: Phaser.GameObjects.Image;
  readonly phase: number;
}

/**
 * Camada do Lago Negro, Margem Orgânica, Ondas/Reflexos Animados, Nenúfares, Juncos,
 * Píer de Madeira e Pedra Submersa (100% Pixel-Art Procedural em escala 3x):
 * - Espelho d'água em 6 faixas de profundidade com dithering 4x4 (Bayer), cáusticas,
 *   seixos submersos na faixa rasa e caminho de reflexo lunar ao sul
 * - Margem natural sinuosa de terra úmida, pedras costeiras e espuma lambendo a borda
 * - Marolas animadas, cintilações lunares e anéis concêntricos no píer e na pedra submersa
 * - Nenúfares flutuantes com flores lunares e touceiras de juncos/taboas balançando ao vento
 * - Colisões geométricas exatas da margem mantendo o píer e o puzzle do Lago 100% caminháveis
 */
export function buildLakeLayer(
  scene: Phaser.Scene,
  collisions: WorldCollisionRegistry
): LakeLayerHandle {
  registerProceduralLakePropTextures(scene);
  registerProceduralLakeWaterTextures(scene);

  // 1. Espelho d'água principal + margem orgânica em escala exata 3x
  scene.add
    .image(LAKE_ORIGIN_X, LAKE_ORIGIN_Y, LAKE_WATER_KEYS.body)
    .setOrigin(0, 0)
    .setDisplaySize(LAKE_WORLD_W, LAKE_WORLD_H)
    .setDepth(MAP_DEPTH.LAKE_WATER);

  // 2. Faixas animadas de espuma lambendo toda a linha sinuosa da margem
  const foamItems: AnimatedFoamItem[] = [];
  for (let wx = 2620; wx <= 8660; wx += 185) {
    // Pula a faixa coberta diretamente pelo píer
    if (wx > 5390 && wx < 5760) continue;
    const shoreY = getLakeShoreWorldY(wx);
    if (shoreY > WORLD_HEIGHT - 45) continue;

    // Inclinação aproximada da margem para alinhar a espuma com a curva do lago
    const slope = (getLakeShoreWorldY(wx + 60) - getLakeShoreWorldY(wx - 60)) / 120;
    const angle = Math.atan(slope);
    const phase = wx * 0.0045;
    const fy = shoreY + 13;

    const spr = scene.add
      .image(wx, fy, LAKE_WATER_KEYS.foamStrip)
      .setOrigin(0.5, 0.5)
      .setDisplaySize(102, 30)
      .setRotation(angle)
      .setAlpha(0.75)
      .setDepth(MAP_DEPTH.LAKE_WATER + 2);

    foamItems.push({ sprite: spr, baseY: fy, phase });
  }

  // 3. Marolas animadas e cintilações lunares distribuídas estritamente dentro da água aberta
  const rng = createRng(90421);
  const waveItems: AnimatedWaveItem[] = [];
  const glintItems: AnimatedGlintItem[] = [];

  for (let i = 0; i < 64; i++) {
    const wx = 2780 + Math.floor(rng() * 5720);
    const shoreY = getLakeShoreWorldY(wx);
    const minY = shoreY + 62;
    const maxY = WORLD_HEIGHT - 36;
    if (minY >= maxY) continue;
    const wy = minY + Math.floor(rng() * (maxY - minY));

    // Não coloca marola sobre o deck do píer nem em cima da pedra submersa
    if (wx > 5410 && wx < 5740 && wy < 5745) continue;
    if (wx > 5000 && wx < 5355 && wy > 5475 && wy < 5690) continue;

    const bright = rng() > 0.45;
    const scaleW = 78 + Math.floor(rng() * 48);
    const scaleH = 24 + Math.floor(rng() * 10);
    const baseAlpha = bright ? 0.55 + rng() * 0.3 : 0.45 + rng() * 0.25;

    const spr = scene.add
      .image(wx, wy, bright ? LAKE_WATER_KEYS.waveletA : LAKE_WATER_KEYS.waveletB)
      .setOrigin(0.5, 0.5)
      .setDisplaySize(scaleW, scaleH)
      .setAlpha(baseAlpha)
      .setDepth(MAP_DEPTH.LAKE_WATER + 3);

    waveItems.push({
      sprite: spr,
      baseX: wx,
      baseY: wy,
      phase: rng() * Math.PI * 2,
      speed: 0.00055 + rng() * 0.00045,
      ampX: 12 + rng() * 18,
      baseAlpha,
    });
  }

  // Cintilações lunares sutis concentradas no caminho do luar (centro-sul/leste do lago)
  for (let i = 0; i < 34; i++) {
    const spread = (rng() - 0.5) * 2;
    const wx = Math.round(6080 + spread * 1480);
    const shoreY = getLakeShoreWorldY(wx);
    const minY = shoreY + 84;
    const maxY = WORLD_HEIGHT - 44;
    if (minY >= maxY) continue;
    const wy = minY + Math.floor(rng() * (maxY - minY));
    if (wx > 5420 && wx < 5730 && wy < 5750) continue;

    const size = 21 + Math.floor(rng() * 12);
    const spr = scene.add
      .image(wx, wy, LAKE_WATER_KEYS.glint)
      .setOrigin(0.5, 0.5)
      .setDisplaySize(size, size)
      .setAlpha(0.5)
      .setDepth(MAP_DEPTH.LAKE_WATER + 4);

    glintItems.push({
      sprite: spr,
      phase: rng() * Math.PI * 2,
      speed: 0.0014 + rng() * 0.0014,
    });
  }

  // 4. Anéis de ondulação suaves ao redor da Pedra Submersa e das estacas finais do Píer
  const rippleRings: AnimatedRippleRing[] = [];
  const addRipplePair = (cx: number, cy: number, baseW: number, baseH: number, phaseOffset: number) => {
    for (let k = 0; k < 2; k++) {
      const spr = scene.add
        .image(cx, cy, LAKE_WATER_KEYS.rippleRing)
        .setOrigin(0.5, 0.5)
        .setDisplaySize(baseW, baseH)
        .setAlpha(0.55)
        .setDepth(MAP_DEPTH.LAKE_WATER + 5);
      rippleRings.push({
        sprite: spr,
        baseW,
        baseH,
        phase: phaseOffset + k * 0.5,
      });
    }
  };
  // Ondas expandindo suavemente ao redor da Pedra Submersa
  addRipplePair(EXACT_LAKE_ROCK.x + 150, EXACT_LAKE_ROCK.y + 132, 310, 108, 0.0);
  // Ondas suaves na ponta sul das estacas do Píer
  addRipplePair(EXACT_PIER.x + 130, EXACT_PIER.y + 596, 260, 86, 0.35);

  // 5. Nenúfares / vitórias-régias flutuantes em enseadas calmas a leste e oeste do Píer
  const lilyKeys = [LAKE_WATER_KEYS.lily0, LAKE_WATER_KEYS.lily1, LAKE_WATER_KEYS.lily2] as const;
  const lilySpots: readonly (readonly [number, number, number, boolean])[] = [
    // Enseada oeste
    [4380, 62, 0, false],
    [4455, 86, 1, true],
    [4540, 56, 0, false],
    [4740, 74, 2, false],
    [4820, 96, 0, true],
    // Enseada leste (logo após o píer)
    [6060, 64, 1, false],
    [6145, 88, 0, true],
    [6235, 58, 2, false],
    [6720, 70, 0, false],
    [6805, 92, 1, true],
    [7120, 66, 2, false],
    [7200, 88, 0, true],
  ];

  const lilyItems: AnimatedLilyItem[] = [];
  for (let i = 0; i < lilySpots.length; i++) {
    const [lx, depthOff, variantIdx, flipX] = lilySpots[i];
    const ly = getLakeShoreWorldY(lx) + depthOff;
    const spr = scene.add
      .image(lx, ly, lilyKeys[variantIdx])
      .setOrigin(0.5, 0.5)
      .setDisplaySize(78, 54)
      .setFlipX(flipX)
      .setDepth(MAP_DEPTH.LAKE_SHORE + 1);
    lilyItems.push({ sprite: spr, baseY: ly, phase: i * 0.95 });
  }

  // 6. Touceiras de juncos e taboas à beira da margem (fora da entrada do píer!)
  const reedSpots: readonly (readonly [number, number, boolean])[] = [
    [3240, 0, false],
    [3540, 1, true],
    [3960, 0, false],
    [4340, 1, false],
    [4620, 0, true],
    [4950, 1, false],
    [5170, 0, true],
    [5940, 1, false],
    [6340, 0, true],
    [6650, 1, false],
    [7020, 0, false],
    [7360, 1, true],
    [7710, 0, false],
    [8140, 1, true],
  ];

  const reedItems: AnimatedReedItem[] = [];
  for (let i = 0; i < reedSpots.length; i++) {
    const [rx, variantIdx, flipX] = reedSpots[i];
    const ry = getLakeShoreWorldY(rx) + 8;
    const key = variantIdx === 0 ? LAKE_WATER_KEYS.reeds0 : LAKE_WATER_KEYS.reeds1;
    const spr = scene.add
      .image(rx, ry, key)
      .setOrigin(0.5, 0.9)
      .setDisplaySize(102, 132)
      .setFlipX(flipX)
      .setDepth(MAP_DEPTH.LAKE_SHORE + 3);
    reedItems.push({ sprite: spr, phase: i * 0.72 });
  }

  // 7. Pedra submersa musgosa procedural
  scene.add
    .image(EXACT_LAKE_ROCK.x, EXACT_LAKE_ROCK.y, LAKE_ROCK_TEXTURE_KEY)
    .setOrigin(0, 0)
    .setDisplaySize(EXACT_LAKE_ROCK.w, EXACT_LAKE_ROCK.h)
    .setDepth(MAP_DEPTH.LAKE_SHORE + 4);

  // 8. Píer de madeira artesanal procedural (caminhável até a ponta do puzzle do Lago)
  scene.add
    .image(EXACT_PIER.x, EXACT_PIER.y, PIER_TEXTURE_KEY)
    .setOrigin(0, 0)
    .setDisplaySize(EXACT_PIER.w, EXACT_PIER.h)
    .setDepth(MAP_DEPTH.LAKE_PIER);

  // 9. Colisões geométricas suaves acompanhando a curva real da margem (fatias de 80px),
  //    eliminando degraus invisíveis na grama e mantendo o píer (x=5460..5695) 100% livre!
  const addCurvedShoreColliders = (xStart: number, xEnd: number, step = 80) => {
    for (let x = xStart; x < xEnd; x += step) {
      const w = Math.min(step, xEnd - x);
      const midX = x + w * 0.5;
      // Leve margem de +14px para dentro da linha d'água para Ethan pisar até a beira real sem bater no ar
      const topY = Math.round(getLakeShoreWorldY(midX) + 14);
      if (topY >= WORLD_HEIGHT - 16) continue;
      collisions.add({
        x,
        y: topY,
        w,
        h: WORLD_HEIGHT - topY,
        category: 'lake',
      });
    }
  };

  addCurvedShoreColliders(2160, 5460, 80);
  addCurvedShoreColliders(5695, 9120, 80);

  // Barreira logo após a ponta sul do píer (impede Ethan de andar sobre a água além do deck)
  collisions.add({
    x: 5440,
    y: 5755,
    w: 280,
    h: WORLD_HEIGHT - 5755,
    category: 'lake',
  });

  return {
    update(time: number): void {
      // Espuma lambendo suavemente a margem
      for (let i = 0; i < foamItems.length; i++) {
        const f = foamItems[i];
        const s = Math.sin(time * 0.0014 + f.phase);
        f.sprite.y = f.baseY + s * 3.8;
        f.sprite.setAlpha(0.42 + (s + 1) * 0.24);
      }

      // Marolas deslizando suavemente sobre o espelho d'água
      for (let i = 0; i < waveItems.length; i++) {
        const wv = waveItems[i];
        const s = Math.sin(time * wv.speed + wv.phase);
        const c = Math.cos(time * wv.speed * 0.7 + wv.phase);
        wv.sprite.x = wv.baseX + s * wv.ampX;
        wv.sprite.y = wv.baseY + c * 2.5;
        wv.sprite.setAlpha(wv.baseAlpha * (0.58 + (c + 1) * 0.22));
      }

      // Cintilações lunares piscando delicadamente
      for (let i = 0; i < glintItems.length; i++) {
        const g = glintItems[i];
        const pulse = Math.max(0, Math.sin(time * g.speed + g.phase));
        const sharp = pulse * pulse * pulse;
        g.sprite.setAlpha(sharp * 0.85);
      }

      // Anéis concêntricos se expandindo suavemente no píer e na pedra submersa
      for (let i = 0; i < rippleRings.length; i++) {
        const rr = rippleRings[i];
        const t = ((time * 0.00024 + rr.phase) % 1 + 1) % 1;
        const grow = 0.88 + t * 0.34;
        rr.sprite.setDisplaySize(rr.baseW * grow, rr.baseH * grow);
        rr.sprite.setAlpha(Math.sin(t * Math.PI) * 0.58);
      }

      // Nenúfares balançando de leve sobre a água calma
      for (let i = 0; i < lilyItems.length; i++) {
        const l = lilyItems[i];
        l.sprite.y = l.baseY + Math.sin(time * 0.0012 + l.phase) * 2.4;
      }

      // Juncos e taboas inclinando suavemente na brisa noturna do lago
      for (let i = 0; i < reedItems.length; i++) {
        const r = reedItems[i];
        r.sprite.setRotation(Math.sin(time * 0.0011 + r.phase) * 0.045);
      }
    },
  };
}
