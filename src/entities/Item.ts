import Phaser from 'phaser';
import Player from './Player';
import { MAP_DEPTH } from '../procedural/map/worldConfig';
import { MobileInputSystem } from '../systems/MobileInputSystem';

const ITEM_AURA_COLOR: Readonly<Record<string, number>> = {
  pedra: 0x94d2bd,
  flor: 0xe879f9,
  calice: 0xfbbf24,
  pena: 0xfb7185,
  reliquia: 0x60a5fa,
};

export class Item extends Phaser.GameObjects.Image {
  public nome: string;
  public coletado = false;
  private promptText: Phaser.GameObjects.Text;
  private groundShadow: Phaser.GameObjects.Ellipse;
  private auraGlow: Phaser.GameObjects.Ellipse;
  private auraRing: Phaser.GameObjects.Ellipse;
  private glintCross: Phaser.GameObjects.Graphics;
  private bobPhase: number;
  private auraColor: number;

  constructor(scene: Phaser.Scene, x: number, y: number, nome: string, texture: string) {
    super(scene, x, y, texture);
    this.nome = nome;
    this.auraColor = ITEM_AURA_COLOR[texture] ?? 0xd8f3dc;
    this.bobPhase = ((x * 0.013 + y * 0.017) % (Math.PI * 2));

    const baseDepth = Math.round(y + 24);

    // Sombra suave no chão + halo místico sutil sob o item coletável
    this.groundShadow = scene.add
      .ellipse(x, y + 21, 36, 13, 0x050908, 0.44)
      .setDepth(baseDepth - 3);

    this.auraGlow = scene.add
      .ellipse(x, y + 18, 46, 18, this.auraColor, 0.18)
      .setDepth(baseDepth - 2);

    this.auraRing = scene.add
      .ellipse(x, y + 19, 34, 12)
      .setStrokeStyle(1.5, this.auraColor, 0.45)
      .setFillStyle(this.auraColor, 0.05)
      .setDepth(baseDepth - 1);

    // Pequeno brilho estelar flutuante ao lado do item
    this.glintCross = scene.add.graphics().setDepth(baseDepth + 1);
    this.redrawGlint(0.6);
    this.glintCross.setPosition(x + 15, y - 16);

    // Configurações do item com profundidade 2.5D baseada na base do item
    this.setDisplaySize(56, 56);
    this.setOrigin(0.5, 0.5);
    this.setDepth(baseDepth);
    scene.add.existing(this);

    // Texto flutuante de dica (acima dos prédios e árvores Y-sorted)
    this.promptText = scene.add
      .text(x, y - 54, 'E para coletar', {
        font: '16px monospace',
        color: '#ffffff',
        backgroundColor: '#000000aa',
        padding: { x: 6, y: 3 },
      })
      .setOrigin(0.5)
      .setDepth(MAP_DEPTH.PROMPT)
      .setVisible(false);

    this.once(Phaser.GameObjects.Events.DESTROY, () => {
      this.groundShadow?.destroy();
      this.auraGlow?.destroy();
      this.auraRing?.destroy();
      this.glintCross?.destroy();
      this.promptText?.destroy();
    });
  }

  private redrawGlint(alpha: number): void {
    this.glintCross.clear();
    this.glintCross.fillStyle(0xffffff, alpha);
    this.glintCross.fillRect(-1, -4, 2, 8);
    this.glintCross.fillRect(-4, -1, 8, 2);
    this.glintCross.fillStyle(this.auraColor, alpha * 0.8);
    this.glintCross.fillRect(-2, -2, 4, 4);
  }

  override setPosition(x?: number, y?: number, z?: number, w?: number): this {
    super.setPosition(x, y, z, w);
    this.syncDecorationPositions();
    return this;
  }

  override setDepth(value: number): this {
    super.setDepth(value);
    this.groundShadow?.setDepth(value - 3);
    this.auraGlow?.setDepth(value - 2);
    this.auraRing?.setDepth(value - 1);
    this.glintCross?.setDepth(value + 1);
    return this;
  }

  override setVisible(value: boolean): this {
    super.setVisible(value);
    this.groundShadow?.setVisible(value);
    this.auraGlow?.setVisible(value);
    this.auraRing?.setVisible(value);
    this.glintCross?.setVisible(value);
    if (!value) {
      this.promptText?.setVisible(false);
    }
    return this;
  }

  private syncDecorationPositions(): void {
    this.groundShadow?.setPosition(this.x, this.y + 21);
    this.auraGlow?.setPosition(this.x, this.y + 18);
    this.auraRing?.setPosition(this.x, this.y + 19);
    this.promptText?.setPosition(this.x, this.y - 54);
  }

  public isPlayerNear(player: Player): boolean {
    if (this.coletado) return false;
    return Phaser.Math.Distance.Between(this.x, this.y, player.x, player.y) < 120;
  }

  update(player: Player, interactKey: Phaser.Input.Keyboard.Key | undefined, inventory: Inventory) {
    if (this.coletado) return;

    // Flutuação suave sem alterar (this.x, this.y) para manter saves e distância exatos
    const t = this.scene.time.now * 0.0028 + this.bobPhase;
    const bobPx = Math.sin(t) * 3.4;
    const pulse = 0.5 + 0.5 * Math.sin(t * 1.15);
    this.setOrigin(0.5, 0.5 + bobPx / Math.max(1, this.displayHeight));

    // Sombra acompanha altura da flutuação; aura pulsa suavemente
    const shadowScale = 1 - (bobPx / 28);
    this.groundShadow.setScale(shadowScale, shadowScale);
    this.auraGlow.setAlpha(0.14 + pulse * 0.14);
    this.auraGlow.setScale(0.95 + pulse * 0.14, 0.95 + pulse * 0.14);
    this.auraRing.setAlpha(0.32 + pulse * 0.36);
    this.auraRing.setScale(0.92 + pulse * 0.18, 0.92 + pulse * 0.18);

    // Brilho estelar alterna suavemente no canto superior direito do item
    const glintPulse = Math.max(0, Math.sin(t * 1.9 + 0.9));
    this.glintCross.setPosition(
      this.x + 15 + Math.cos(t * 0.7) * 2.5,
      this.y - 16 - bobPx * 0.8
    );
    this.glintCross.setScale(0.55 + glintPulse * 0.65);
    this.glintCross.setAlpha(0.2 + glintPulse * 0.8);

    if (this.isPlayerNear(player)) {
      const profile = MobileInputSystem.getViewportProfile(
        this.scene.scale.width,
        this.scene.scale.height
      );
      const label = profile.showTouchControls ? 'COLETAR' : 'E para coletar';
      if (this.promptText.text !== label) {
        this.promptText.setText(label);
      }
      const promptScale = Math.min(1.45, 1 / Math.max(0.65, this.scene.cameras.main.zoom));
      this.promptText.setScale(promptScale);
      this.promptText.setVisible(true);

      if (MobileInputSystem.consumeInteract(interactKey)) {
        this.coletar(inventory);
      }
    } else {
      this.promptText.setVisible(false);
    }
  }

  private coletar(inventory: Inventory) {
    this.coletado = true;
    this.setVisible(false);
    this.promptText.setVisible(false);
    inventory.adicionarItem(this.nome, this.texture.key);
  }
}

export class Inventory {
  public itens: { nome: string; texture: string }[] = [];
  private scene: Phaser.Scene;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
  }

  adicionarItem(nome: string, texture: string) {
    this.itens.push({ nome, texture });
    // Dispara um evento global ou na cena atual para a UIScene atualizar
    this.scene.events.emit('item-coletado', this.itens, nome);
  }
}
