import Phaser from 'phaser';
import { MAP_DEPTH, WORLD_HEIGHT, WORLD_WIDTH } from './worldConfig';
import { WorldCollisionRegistry } from './worldCollisions';
import { EXACT_NE_PROPS } from './data/forestData';
import { registerProceduralForestPropTextures } from './forestPropsGenerator';
import {
  PINE_DARK_KEYS,
  PINE_MIST_KEYS,
  registerProceduralPineTextures,
} from './pineTreeGenerator';
import {
  FLOWER_BUSH_TEXTURE_KEYS,
  FlowerBushTextureKey,
  registerProceduralFlowerBushTextures,
} from './foliageGenerator';

/**
 * Camada de Floresta Completa de Pinheiros (100% Pixel-Art Artesanal Procedural), Tocos/Baú NE e Corredor Secreto:
 * - 6 arquétipos artesanais de pinheiros góticos (3 escuros da vila + 3 gelados/enevoados ao norte/sul)
 * - Arbustos floridos góticos 100% procedurais (lavanda-lunar, rosas do crepúsculo e jasmim-da-lua)
 * - Profundidade Y-Sorted real pela base do tronco (depth = baseY), permitindo Ethan passar atrás das copas
 * - Baú antigo e toco de árvore 100% procedurais na clareira secreta da Relíquia (NE)
 * - Copa semitransparente acima do corredor secreto em L invertido (depth = 6500 > player)
 * - Colisões geométricas limpas preservando 100% da navegabilidade e o segredo da Relíquia
 */
export function buildForestLayer(
  scene: Phaser.Scene,
  collisions: WorldCollisionRegistry
): void {
  registerProceduralPineTextures(scene);
  registerProceduralFlowerBushTextures(scene);
  registerProceduralForestPropTextures(scene);

  const placeFlowerBush = (
    x: number,
    y: number,
    w: number,
    h: number,
    key: FlowerBushTextureKey,
    flipX = false
  ) => {
    scene.add
      .image(x, y, key)
      .setOrigin(0, 0)
      .setDisplaySize(w, h)
      .setFlipX(flipX)
      .setDepth(y + h - 16);
  };

  // Núcleos internos da mata densa (sempre RECUADOS atrás da primeira fileira de troncos reais,
  // impedindo atravessar frestas entre árvores sem gerar nenhuma parede invisível na grama aberta)
  const forestCores: readonly {
    readonly x: number;
    readonly y: number;
    readonly w: number;
    readonly h: number;
  }[] = [
    // Núcleo interno da Floresta Oeste (recuado atrás dos troncos de borda e do spawn em 1770, 3020)
    { x: 0, y: 0, w: 1710, h: 2770 },
    { x: 0, y: 2770, w: 1390, h: 890 },
    { x: 0, y: 3660, w: 1710, h: WORLD_HEIGHT - 3660 },
    // Núcleo do canto extremo NW acima do Weverton (atrás dos troncos x=2040..2435, y<=883)
    { x: 1710, y: 0, w: 500, h: 770 },
    // Núcleo da mata nevada entre Cemitério e Templo (troncos em x=4073..5064, y<=602)
    { x: 4160, y: 0, w: 720, h: 530 },
    // Núcleo interno da Grande Floresta NE (preserva clareira da Relíquia x=8320..8880 e corredor x>11020)
    { x: 6820, y: 0, w: 1440, h: 1850 },
    { x: 8260, y: 720, w: 2620, h: 1130 },
    // Núcleo da extensão sul da mata NE acima da estrada das Ruínas (troncos mais baixos em y=2600..2674)
    { x: 9040, y: 1850, w: 1840, h: 770 },
    // Núcleo da mata divisória Leste entre a vila e as Ruínas (troncos em x=8899..9589, y=3598..4950)
    { x: 9040, y: 3630, w: 480, h: 1270 },
    // Núcleo da mata SE ao sul das Ruínas e a leste do poço/Flor (8500, 5400)
    { x: 9540, y: 4920, w: WORLD_WIDTH - 9540, h: WORLD_HEIGHT - 4920 },
    { x: 9080, y: 5460, w: 520, h: WORLD_HEIGHT - 5460 },
  ];

  const isInsideForestCore = (rx: number, ry: number, rw: number, rh: number): boolean => {
    for (const c of forestCores) {
      if (rx >= c.x && ry >= c.y && rx + rw <= c.x + c.w && ry + rh <= c.y + c.h) {
        return true;
      }
    }
    return false;
  };

  const placePine = (
    x: number,
    y: number,
    variant: 'dark' | 'mist',
    scale = 1,
    fixedDepth?: number,
    alpha = 1
  ) => {
    const h = Math.abs(Math.imul(Math.round(x), 73856093) ^ Math.imul(Math.round(y), 19349663));
    const keys = variant === 'dark' ? PINE_DARK_KEYS : PINE_MIST_KEYS;
    const key = keys[h % keys.length];
    const flipX = ((h >>> 3) & 1) === 1;
    // Leve variação orgânica de porte (±5%) preservando a silhueta e cobertura
    const scaleJitter = 0.96 + ((h >>> 5) % 9) * 0.01;
    const baseW = variant === 'dark' ? 348 : 384;
    const baseH = variant === 'dark' ? 534 : 576;
    const drawW = Math.round(baseW * scale * scaleJitter);
    const drawH = Math.round(baseH * scale * scaleJitter);
    // Mantém a base da árvore ancorada na mesma linha Y mesmo com leve variação de altura
    const anchorY = y + Math.round((baseH * scale - drawH) * 0.85);
    const groundBaseY = anchorY + Math.round(drawH * 0.945);
    const depth = fixedDepth !== undefined ? fixedDepth : groundBaseY;
    scene.add
      .image(x, anchorY, key)
      .setOrigin(0, 0)
      .setDisplaySize(drawW, drawH)
      .setFlipX(flipX)
      .setAlpha(alpha)
      .setDepth(depth);

    // Colisão fiel ao tronco/raízes para toda árvore de borda ou isolada (pula interiores redundantes e copas aéreas)
    if (fixedDepth === undefined) {
      const trunkW = Math.round(drawW * 0.28);
      const trunkH = Math.round(drawH * 0.13);
      const trunkX = Math.round(x + (drawW - trunkW) * 0.5);
      const trunkY = Math.round(anchorY + drawH * 0.82);
      if (!isInsideForestCore(trunkX, trunkY, trunkW, trunkH)) {
        collisions.add({
          x: trunkX,
          y: trunkY,
          w: trunkW,
          h: trunkH,
          category: 'forest',
        });
      }
    }
  };

  // Helper para preencher blocos densos de floresta em fileiras intercaladas fiéis ao mapa original
  const fillForestBlock = (
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    variant: 'dark' | 'mist',
    dx = 225,
    dy = 255,
    scale = 0.96,
    skipFn?: (x: number, y: number) => boolean
  ) => {
    let row = 0;
    for (let y = y0; y <= y1; y += dy) {
      const stagger = (row & 1) ? Math.round(dx * 0.48) : 0;
      for (let x = x0 - stagger; x <= x1; x += dx) {
        if (skipFn && skipFn(x, y)) continue;
        // Variação determinística orgânica sem invadir caminhos ou corredores
        const h1 = Math.abs((x * 31 + y * 17) % 27) - 13;
        const h2 = Math.abs((x * 13 + y * 43) % 21) - 10;
        placePine(x + h1, y + h2, variant, scale);
      }
      row++;
    }
  };

  // 1. Grande Floresta Oeste (do topo norte nevado até a bruma sul, preservando o recuo do spawn de Ethan!)
  fillForestBlock(-120, -140, 1740, 860, 'mist', 235, 260, 0.98);
  fillForestBlock(-120, 1080, 1680, 4820, 'dark', 225, 255, 0.96, (x, y) => {
    // Recuo do spawn de Ethan e início da estrada oeste (x > 1320, y = 2580..3160)
    return x > 1320 && y > 2580 && y < 3160;
  });
  fillForestBlock(-120, 5040, 1720, 5880, 'mist', 235, 265, 0.98);

  // Canto extremo NW acima do Weverton (x=1920..2260, y=-100..440)
  fillForestBlock(1860, -120, 2200, 380, 'mist', 220, 240, 0.94);

  // 2. Pinheiro solitário característico a oeste do Cemitério + arbustos floridos góticos pelo mapa
  placePine(2130, 735, 'mist', 1.0);
  // Par original NW (melhorado proceduralmente)
  placeFlowerBush(2360, 1340, 240, 176, FLOWER_BUSH_TEXTURE_KEYS.lavender, false);
  placeFlowerBush(2610, 1320, 250, 184, FLOWER_BUSH_TEXTURE_KEYS.rose, true);
  // Acentos decorativos sem colisão em bordas seguras de clareiras ao redor do mapa
  placeFlowerBush(3940, 1328, 228, 168, FLOWER_BUSH_TEXTURE_KEYS.moon, false);
  placeFlowerBush(4865, 760, 222, 164, FLOWER_BUSH_TEXTURE_KEYS.rose, false);
  placeFlowerBush(6255, 760, 222, 164, FLOWER_BUSH_TEXTURE_KEYS.moon, true);
  placeFlowerBush(1965, 4520, 228, 168, FLOWER_BUSH_TEXTURE_KEYS.lavender, false);
  placeFlowerBush(8905, 5135, 225, 166, FLOWER_BUSH_TEXTURE_KEYS.rose, true);
  placeFlowerBush(9760, 3040, 220, 162, FLOWER_BUSH_TEXTURE_KEYS.moon, false);
  placeFlowerBush(10945, 3040, 220, 162, FLOWER_BUSH_TEXTURE_KEYS.lavender, true);

  // 3. Fileira de pinheiros escuros logo acima da cerca norte da vila NW (com leve ritmo orgânico)
  for (let x = 1980, i = 0; x <= 5020; x += 245, i++) {
    const dy = ((i * 37) % 25) - 12;
    placePine(x, 1405 + dy, 'dark', 1.0);
  }

  // 4. Mata nevada entre o Cemitério e o Templo (x=4020..4920, y=-120..320)
  fillForestBlock(4040, -140, 4880, 260, 'mist', 230, 230, 0.92);

  // 5. Grande Floresta Nordeste (dividida entre pinheiros enevoados ao norte e escuros junto à vila)
  //    Preserva a clareira secreta da Relíquia (x=8320..8880, y=0..400) e o corredor secreto (x>10940)!
  fillForestBlock(6680, -140, 10720, 740, 'mist', 225, 195, 0.96, (x, y) => {
    // Deixa livre a clareira do baú/Relíquia e o corredor superior
    if (y < 220 && x > 8200) return true;
    return false;
  });
  fillForestBlock(6680, 920, 10740, 1450, 'dark', 225, 250, 0.96);
  // Extensão sul da mata NE a leste das 3 casas nordeste (acima das Ruínas)
  fillForestBlock(8920, 1680, 10740, 2420, 'dark', 225, 250, 0.96);

  // 6. Mata divisória Leste entre a vila e a clareira das Ruínas (sul da estrada)
  fillForestBlock(8900, 3180, 9440, 4660, 'dark', 230, 255, 0.96);
  // Mata SE ao sul das Ruínas e borda leste do Lago
  fillForestBlock(8940, 4920, 11260, 5880, 'mist', 240, 265, 0.96, (x, y) => {
    // Deixa espaço para o poço de palha e a Flor em (8500, 5400)
    return x < 9120 && y > 4980 && y < 5620;
  });
  fillForestBlock(9700, 4460, 11260, 4820, 'dark', 235, 245, 0.95);

  // 7. Baú antigo e toco da clareira secreta da Relíquia (NE) com Y-sorting real
  for (const prop of EXACT_NE_PROPS) {
    scene.add
      .image(prop.x, prop.y, prop.key)
      .setOrigin(0, 0)
      .setDisplaySize(prop.w, prop.h)
      .setDepth(prop.y + prop.h - 12);
  }

  // 8. Copa semitransparente acima do corredor secreto em L invertido (Ethan caminha SOB as árvores!)
  for (let y = 140; y <= 2620; y += 260) {
    const variant = y < 1200 ? 'mist' : 'dark';
    const alpha = y < 1200 ? 0.68 : 0.84;
    placePine(11035, y, variant, 0.94, MAP_DEPTH.CANOPY_OVERHANG, alpha);
  }
  for (let x = 8920; x <= 10960; x += 270) {
    placePine(x, -60, 'mist', 0.84, MAP_DEPTH.CANOPY_OVERHANG, 0.65);
  }

  // =========================================================================
  // BORDAS DO MUNDO + NÚCLEOS INTERNOS DA MATA DENSA
  // =========================================================================
  // Bordas externas
  collisions.add({ x: 0, y: 0, w: WORLD_WIDTH, h: 100, category: 'border' });
  collisions.add({ x: 0, y: WORLD_HEIGHT - 64, w: WORLD_WIDTH, h: 64, category: 'border' });
  collisions.add({ x: 0, y: 0, w: 64, h: WORLD_HEIGHT, category: 'border' });
  collisions.add({
    x: WORLD_WIDTH - 64,
    y: 0,
    w: 64,
    h: WORLD_HEIGHT,
    category: 'border',
    hiddenOnMinimap: true,
  });

  for (const core of forestCores) {
    collisions.add({ ...core, category: 'forest' });
  }
}
