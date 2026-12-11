import Phaser from 'phaser';
import { WORLD_HEIGHT, WORLD_WIDTH } from './worldConfig';

export interface ColliderRect {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
  readonly category:
    | 'border'
    | 'forest'
    | 'house'
    | 'pousada'
    | 'temple'
    | 'fence'
    | 'well'
    | 'lake'
    | 'ruins'
    | 'tombstone';
  /** Se true, não é desenhado no minimapa (usado para manter o corredor secreto oculto). */
  readonly hiddenOnMinimap?: boolean;
}

/**
 * Registro geométrico de colisões do mundo procedural.
 * Substitui completamente a matriz legada 178x98 de src/data/colisoes.ts.
 */
export class WorldCollisionRegistry {
  private rects: ColliderRect[] = [];

  add(rect: ColliderRect): void {
    if (rect.w <= 0 || rect.h <= 0) return;
    this.rects.push(rect);
  }

  getRects(): readonly ColliderRect[] {
    return this.rects;
  }

  /**
   * Cria um StaticGroup enxuto no Phaser Arcade Physics com uma caixa AABB exata por estrutura.
   */
  buildStaticGroup(scene: Phaser.Scene): Phaser.Physics.Arcade.StaticGroup {
    const group = scene.physics.add.staticGroup();

    for (const r of this.rects) {
      const zone = scene.add.zone(r.x + r.w / 2, r.y + r.h / 2, r.w, r.h);
      scene.physics.add.existing(zone, true);
      const body = zone.body as Phaser.Physics.Arcade.StaticBody;
      body.setSize(r.w, r.h);
      body.updateFromGameObject();
      group.add(zone);
    }

    return group;
  }

  /** Gera uma textura cartográfica discreta a partir da geometria do mundo. */
  buildMinimapTexture(
    scene: Phaser.Scene,
    textureKey: string,
    texW = 178,
    texH = 97
  ): void {
    if (scene.textures.exists(textureKey)) {
      scene.textures.remove(textureKey);
    }

    const canvas = document.createElement('canvas');
    canvas.width = texW;
    canvas.height = texH;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#1a2823';
    ctx.fillRect(0, 0, texW, texH);

    // Pontos de textura bem discretos para o solo não parecer um bloco chapado.
    for (let i = 0; i < 340; i++) {
      const x = (i * 73 + 19) % texW;
      const y = (i * 47 + 11) % texH;
      ctx.fillStyle = i % 3 === 0 ? 'rgba(174, 190, 157, 0.14)' : 'rgba(7, 14, 12, 0.18)';
      ctx.fillRect(x, y, 1, 1);
    }

    const sx = texW / WORLD_WIDTH;
    const sy = texH / WORLD_HEIGHT;
    const palette: Record<ColliderRect['category'], { fill: string; shade: string }> = {
      border: { fill: '#46574b', shade: '#26352d' },
      forest: { fill: '#344b3d', shade: '#17241e' },
      house: { fill: '#82766a', shade: '#423e39' },
      pousada: { fill: '#c09a5d', shade: '#594529' },
      temple: { fill: '#aaa38b', shade: '#514f46' },
      fence: { fill: '#766b55', shade: '#37352e' },
      well: { fill: '#91ad91', shade: '#44584b' },
      lake: { fill: '#416d83', shade: '#1c3442' },
      ruins: { fill: '#8c856d', shade: '#464438' },
      tombstone: { fill: '#a0a79c', shade: '#515850' },
    };

    for (const r of this.rects) {
      if (r.hiddenOnMinimap) continue;

      const x = Math.floor(r.x * sx);
      const y = Math.floor(r.y * sy);
      const w = Math.max(1, Math.ceil(r.w * sx));
      const h = Math.max(1, Math.ceil(r.h * sy));

      const colors = palette[r.category];
      ctx.fillStyle = colors.shade;
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = colors.fill;
      ctx.fillRect(x, y, Math.max(1, w - 1), Math.max(1, h - 1));
      ctx.strokeStyle = 'rgba(8, 15, 12, 0.55)';
      ctx.lineWidth = 0.65;
      if (w > 2 && h > 2) ctx.strokeRect(x + 0.35, y + 0.35, w - 0.7, h - 0.7);
    }

    // Oculta exatamente o corredor L invertido secreto + entrada (preservando casas e floresta NE no minimapa)
    ctx.fillStyle = '#17231e';
    ctx.fillRect(Math.floor(texW * (105 / 178)), 1, Math.ceil(texW * (73 / 178)), Math.ceil(texH * (5 / 97)));
    ctx.fillRect(Math.floor(texW * (172 / 178)), Math.floor(texH * (6 / 97)), Math.ceil(texW * (6 / 178)), Math.ceil(texH * (46 / 97)));

    const tex = scene.textures.addCanvas(textureKey, canvas);
    if (tex) {
      tex.setFilter(Phaser.Textures.FilterMode.NEAREST);
    }
  }
}
