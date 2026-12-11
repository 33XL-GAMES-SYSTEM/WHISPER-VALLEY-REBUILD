import Phaser from 'phaser';
import { WORLD_HEIGHT, WORLD_WIDTH } from './worldConfig';
import { WorldCollisionRegistry } from './worldCollisions';
import { buildTerrainLayer } from './terrainLayer';
import { buildLakeLayer, LakeLayerHandle } from './lakeLayer';
import { buildRoadsLayer } from './roadsLayer';
import { buildTempleLayer } from './templeLayer';
import { buildCemeteryLayer } from './cemeteryLayer';
import { buildHousesLayer } from './housesLayer';
import { buildVillagePropsLayer } from './villagePropsLayer';
import { buildRuinsLayer } from './ruinsLayer';
import { buildForestLayer } from './forestLayer';
import { buildFogLayer, FogLayerHandle } from './fogLayer';

/**
 * Orquestrador do Mapa Procedural Pixel-Idêntico de Whisper Valley.
 *
 * Monta todas as camadas separadas em código puro (terreno/grama, lago/píer,
 * estradas de paralelepípedos, Templo ao norte, cemitério, casas + Pousada,
 * cercas + poços, ruínas a leste, floresta + corredor secreto e névoa),
 * gerando colisões geométricas AABB e a textura do minimapa diretamente da geometria.
 */
export class ProceduralWorldMap {
  public readonly width = WORLD_WIDTH;
  public readonly height = WORLD_HEIGHT;
  public readonly minimapTexW = 178;
  public readonly minimapTexH = 97;

  private readonly collisions: WorldCollisionRegistry;
  private readonly colliderGroup: Phaser.Physics.Arcade.StaticGroup;
  private readonly lakeHandle: LakeLayerHandle;
  private readonly fogHandle: FogLayerHandle;

  constructor(scene: Phaser.Scene) {
    this.collisions = new WorldCollisionRegistry();

    // 1. Terreno base, biomas, sombras e micro-textura de grama
    buildTerrainLayer(scene);

    // 2. Lago Negro animado, pedra submersa e píer de madeira
    this.lakeHandle = buildLakeLayer(scene, this.collisions);

    // 3. Caminhos de paralelepípedos, cruzamento central e arremates
    buildRoadsLayer(scene);

    // 4. Templo / Igreja de Abraxas ao norte
    buildTempleLayer(scene, this.collisions);

    // 5. Cemitério com as 7 lápides
    buildCemeteryLayer(scene, this.collisions);

    // 6. Casas da Vila (27 casas) e Pousada principal
    buildHousesLayer(scene, this.collisions);

    // 7. Cercas de madeira e os 3 poços da vila
    buildVillagePropsLayer(scene, this.collisions);

    // 8. Ruínas Antigas a leste (altar circular, 8 colunas e samambaias)
    buildRuinsLayer(scene, this.collisions);

    // 9. Floresta de pinheiros, baú/toco NE e corredor secreto em L
    buildForestLayer(scene, this.collisions);

    // 10. Névoa atmosférica sutil, com limites fora da área jogável
    this.fogHandle = buildFogLayer(scene);

    // 11. Colisões geométricas AABB + textura do minimapa
    this.colliderGroup = this.collisions.buildStaticGroup(scene);
    this.collisions.buildMinimapTexture(
      scene,
      'mm_tex',
      this.minimapTexW,
      this.minimapTexH
    );
  }

  getColliderGroup(): Phaser.Physics.Arcade.StaticGroup {
    return this.colliderGroup;
  }

  update(time: number): void {
    this.lakeHandle.update(time);
    this.fogHandle.update(time);
  }
}
