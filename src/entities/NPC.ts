import Phaser from 'phaser';
import Player from './Player';
import UISoundManager from '../systems/UISoundManager';
import {
  getNPCConfig,
  NPC_FRAMES,
  NPC_SCALE,
  NPCDefaultFacing,
  registerNPCTexture,
} from '../procedural/npcSprites';
import { MAP_DEPTH } from '../procedural/map/worldConfig';
import { MobileInputSystem } from '../systems/MobileInputSystem';

export default class NPC extends Phaser.Physics.Arcade.Sprite {
  private dialogSequences: string[][];
  private sequenceIndex = 0;
  private falas: string[] = [];
  private indiceFala = 0;
  public interagindo = false;

  private textureKey: string;
  private defaultFacing: NPCDefaultFacing;

  private promptText: Phaser.GameObjects.Text;
  private promptFrame: Phaser.GameObjects.Graphics;
  private shadow: Phaser.GameObjects.Ellipse;

  // Caixa de diálogo DOM responsiva (nítida em qualquer zoom de câmera e tocável no mobile)
  private dialogOverlay?: HTMLDivElement;
  private dialogSpeakerEl?: HTMLDivElement;
  private dialogBodyEl?: HTMLDivElement;
  private dialogContinueEl?: HTMLDivElement;
  private activePlayer?: Player;

  private typingTimer?: Phaser.Time.TimerEvent;
  private isTyping = false;
  private fullText = '';

  // AI properties
  private anchorX: number;
  private anchorY: number;
  private wanderRadius = 150;
  private aiState: 'idle' | 'wandering' = 'idle';
  private stateTimer = Number.MAX_SAFE_INTEGER; // Não anda até ser abordado
  private targetX = 0;
  private targetY = 0;
  private hasSpoken = false; // Libera a IA após a primeira conversa

  constructor(scene: Phaser.Scene, x: number, y: number, texture: string, dialogSequences: string[][] = []) {
    // Garante que a spritesheet procedural do NPC esteja registrada em código puro
    registerNPCTexture(scene, texture);
    super(scene, x, y, texture, NPC_FRAMES.IDLE);

    this.textureKey = texture;
    this.defaultFacing = getNPCConfig(texture)?.defaultFacing ?? 'front';
    this.dialogSequences = dialogSequences;
    this.falas = this.dialogSequences[this.sequenceIndex] || [];

    this.anchorX = x;
    this.anchorY = y;

    // Configurações do Sprite (escala uniforme 1.7x para manter pixels quadrados idênticos ao Ethan)
    this.setOrigin(0.5, 1); // Centro horizontal, base nos pés
    this.setScale(NPC_SCALE);

    scene.add.existing(this);
    scene.physics.add.existing(this, false); // false = corpo dinâmico

    const body = this.body as Phaser.Physics.Arcade.Body;
    if (body) {
      body.setImmovable(true);
      const hitW = Math.round(this.width * 0.48);
      const hitH = Math.round(this.height * 0.24);
      body.setSize(hitW, hitH);
      body.setOffset((this.width - hitW) / 2, this.height - hitH);
    }

    // Configura a profundidade baseada no Y dos pés
    this.setDepth(this.y);

    // Sombra no chão (posicionada nos pés, origin 0.5,1 = base)
    this.shadow = scene.add.ellipse(this.x, this.y - 4, 60, 24, 0x000000, 0.4);
    this.shadow.setDepth(this.depth - 1);

    // Texto flutuante de dica (sempre acima de prédios e copas Y-sorted)
    this.promptFrame = scene.add
      .graphics()
      .setDepth(MAP_DEPTH.PROMPT - 1)
      .setVisible(false);
    this.promptText = scene.add
      .text(this.x, this.y - this.displayHeight - 20, 'E  ·  FALAR', {
        fontFamily: 'monospace',
        fontSize: '13px',
        fontStyle: 'bold',
        color: '#e1f2d9',
        stroke: '#061008',
        strokeThickness: 2,
        shadow: { offsetX: 0, offsetY: 2, color: '#000000', blur: 4, fill: true },
        padding: { x: 8, y: 5 },
      })
      .setOrigin(0.5)
      .setDepth(MAP_DEPTH.PROMPT)
      .setVisible(false);

    this.createAnimations(scene);
    this.anims.play(`${this.textureKey}-idle`, true);

    this.once(Phaser.GameObjects.Events.DESTROY, () => {
      if (this.typingTimer) this.typingTimer.remove();
      this.destroyDialogOverlay();
      this.shadow.destroy();
      this.promptFrame.destroy();
      this.promptText.destroy();
    });
  }

  private ensureDialogOverlay(): void {
    if (this.dialogOverlay) return;
    const parent = document.getElementById('app') || document.body;

    const overlay = document.createElement('div');
    overlay.className =
      'fixed inset-x-0 bottom-0 z-40 flex justify-center px-3 sm:px-6 pb-4 sm:pb-6 pointer-events-none';
    overlay.style.paddingBottom = 'max(16px, env(safe-area-inset-bottom))';
    overlay.style.display = 'none';

    const card = document.createElement('div');
    card.className =
      'pointer-events-auto relative w-full max-w-[660px] overflow-hidden rounded-xl border-2 border-[#47734a] bg-[#07120b]/[.97] px-4 pb-3 pt-4 sm:px-6 sm:pb-4 sm:pt-5 shadow-[0_10px_36px_rgba(0,0,0,.88),0_0_0_1px_rgba(168,139,79,.62),0_0_30px_rgba(34,111,52,.18)] cursor-pointer select-none backdrop-blur-sm';

    const topTrim = document.createElement('div');
    topTrim.className = 'pointer-events-none absolute inset-x-6 top-0 h-[2px] bg-gradient-to-r from-transparent via-[#b59b62] to-transparent';

    const speaker = document.createElement('div');
    speaker.className = 'mb-2 inline-flex min-h-[26px] items-center rounded-md border border-[#4b7045] bg-[#122719] px-2.5 font-pixel text-[9px] sm:text-[10px] tracking-[.16em] text-[#b8d99d] shadow-[inset_0_1px_rgba(210,235,184,.08)] hidden';

    const body = document.createElement('div');
    body.className = 'min-h-[44px] font-title text-[14px] sm:min-h-[52px] sm:text-[16px] leading-relaxed text-[#f0eee3]';

    const footer = document.createElement('div');
    footer.className = 'mt-3 flex items-center justify-end gap-2 border-t border-[#29432e] pt-2.5 font-mono text-[10px] sm:text-[11px] text-[#a9c99c] tracking-wide';
    footer.style.visibility = 'hidden';

    card.appendChild(topTrim);
    card.appendChild(speaker);
    card.appendChild(body);
    card.appendChild(footer);
    overlay.appendChild(card);
    parent.appendChild(overlay);

    card.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (this.interagindo && this.activePlayer) {
        this.interagir(this.activePlayer);
      }
    });

    this.dialogOverlay = overlay;
    this.dialogSpeakerEl = speaker;
    this.dialogBodyEl = body;
    this.dialogContinueEl = footer;
  }

  private destroyDialogOverlay(): void {
    if (this.dialogOverlay?.parentNode) {
      this.dialogOverlay.parentNode.removeChild(this.dialogOverlay);
    }
    this.dialogOverlay = undefined;
    this.dialogSpeakerEl = undefined;
    this.dialogBodyEl = undefined;
    this.dialogContinueEl = undefined;
  }

  private createAnimations(scene: Phaser.Scene) {
    const anims = scene.anims;
    const idleKey = `${this.textureKey}-idle`;
    const walkKey = `${this.textureKey}-walk`;

    if (!anims.exists(idleKey)) {
      const idOffset = (parseInt(this.textureKey.replace(/\D/g, ''), 10) || 1) * 370;
      anims.create({
        key: idleKey,
        frames: [
          { key: this.textureKey, frame: NPC_FRAMES.IDLE, duration: 2800 + idOffset },
          { key: this.textureKey, frame: NPC_FRAMES.BLINK, duration: 40 },
        ],
        frameRate: 10,
        repeat: -1,
      });
    }

    if (!anims.exists(walkKey)) {
      anims.create({
        key: walkKey,
        frames: [
          { key: this.textureKey, frame: NPC_FRAMES.STEP_LEFT },
          { key: this.textureKey, frame: NPC_FRAMES.IDLE },
          { key: this.textureKey, frame: NPC_FRAMES.STEP_RIGHT },
          { key: this.textureKey, frame: NPC_FRAMES.IDLE },
        ],
        frameRate: 6,
        repeat: -1,
      });
    }
  }

  private faceTowardsX(targetX: number) {
    const dx = targetX - this.x;
    if (Math.abs(dx) < 6 || this.defaultFacing === 'front') return;
    if (this.defaultFacing === 'left') {
      this.setFlipX(dx > 0);
    } else {
      this.setFlipX(dx < 0);
    }
  }

  public isPlayerNear(player: Player): boolean {
    const centerX = this.x;
    const centerY = this.y - this.displayHeight / 2;
    return Phaser.Math.Distance.Between(centerX, centerY, player.x, player.y) < 200;
  }

  update(_time: number, delta: number, player: Player, interactKey?: Phaser.Input.Keyboard.Key) {
    const near = this.isPlayerNear(player);
    const profile = MobileInputSystem.getViewportProfile(
      this.scene.scale.width,
      this.scene.scale.height
    );

    if (near) {
      if (!this.interagindo) {
        const promptLabel = profile.showTouchControls ? 'TOQUE  ·  FALAR' : 'E  ·  FALAR';
        if (this.promptText.text !== promptLabel) {
          this.promptText.setText(promptLabel);
        }
        const promptScale = Math.min(1.45, 1 / Math.max(0.65, this.scene.cameras.main.zoom));
        this.promptText.setScale(promptScale);
        this.promptText.setVisible(true);
        this.promptFrame.setVisible(true);
      } else {
        this.promptText.setVisible(false);
        this.promptFrame.setVisible(false);
      }

      if (MobileInputSystem.consumeInteract(interactKey)) {
        this.interagir(player);
      }
    } else {
      this.promptText.setVisible(false);
      this.promptFrame.setVisible(false);
      if (this.interagindo) {
        this.fecharDialogo(player);
      }
    }

    this.updateAI(delta);

    // Atualiza profundidade 2.5D, sombra e texto de dica (origin 0.5, 1 = base nos pés)
    const footY = Math.round(this.y);
    this.setDepth(footY);
    const isStepping =
      this.aiState === 'wandering' &&
      (Number(this.frame.name) === NPC_FRAMES.STEP_LEFT ||
        Number(this.frame.name) === NPC_FRAMES.STEP_RIGHT);
    this.shadow.setScale(isStepping ? 1.04 : 1, isStepping ? 0.95 : 1);
    this.shadow.setPosition(this.x, this.y - 4);
    this.shadow.setDepth(footY - 1);
    this.promptText.setPosition(this.x, this.y - this.displayHeight - 20);
    this.updatePromptFrame();
  }

  private updatePromptFrame(): void {
    if (!this.promptText.visible) return;
    const bounds = this.promptText.getBounds();
    const x = bounds.x - 2;
    const y = bounds.y - 2;
    const width = bounds.width + 4;
    const height = bounds.height + 4;
    this.promptFrame.clear();
    this.promptFrame.fillStyle(0x050d08, 0.96);
    this.promptFrame.fillRect(x, y, width, height);
    this.promptFrame.lineStyle(1.5, 0x4e8b54, 0.96);
    this.promptFrame.strokeRect(x + 0.5, y + 0.5, width - 1, height - 1);
    this.promptFrame.lineStyle(1, 0xb09a5c, 0.72);
    this.promptFrame.strokeRect(x + 3, y + 3, width - 6, height - 6);
    this.promptFrame.fillStyle(0x4e8b54, 0.96);
    this.promptFrame.fillRect(this.promptText.x - 3, y + height - 1, 6, 4);
  }

  private updateAI(delta: number) {
    if (this.interagindo || !this.body) {
      (this.body as Phaser.Physics.Arcade.Body)?.setVelocity(0);
      this.anims.play(`${this.textureKey}-idle`, true);
      return;
    }

    // Só ativa a IA após o jogador ter conversado com o NPC ao menos uma vez
    if (!this.hasSpoken) {
      this.anims.play(`${this.textureKey}-idle`, true);
      return;
    }

    if (this.aiState === 'idle') {
      this.anims.play(`${this.textureKey}-idle`, true);
      this.stateTimer -= delta;
      if (this.stateTimer <= 0) {
        this.aiState = 'wandering';
        this.targetX = this.anchorX + (Math.random() * 2 - 1) * this.wanderRadius;
        this.targetY = this.anchorY + (Math.random() * 2 - 1) * this.wanderRadius;
        this.faceTowardsX(this.targetX);
        this.scene.physics.moveTo(this, this.targetX, this.targetY, 40);
        this.anims.play(`${this.textureKey}-walk`, true);
      }
    } else if (this.aiState === 'wandering') {
      this.anims.play(`${this.textureKey}-walk`, true);
      const dist = Phaser.Math.Distance.Between(this.x, this.y, this.targetX, this.targetY);
      if (dist < 10) {
        this.aiState = 'idle';
        this.stateTimer = 2000 + Math.random() * 3000;
        (this.body as Phaser.Physics.Arcade.Body).setVelocity(0);
        this.anims.play(`${this.textureKey}-idle`, true);
      }
    }

    // Atualiza o Z-index dinamicamente baseado no Y dos pés
    this.setDepth(this.y);
  }

  private interagir(player: Player) {
    this.activePlayer = player;
    if (!this.interagindo) {
      UISoundManager.playOpen();
      this.interagindo = true;
      this.indiceFala = 0;
      this.faceTowardsX(player.x);
      this.anims.play(`${this.textureKey}-idle`, true);
      this.mostrarCaixaDialogo();
      player.active = false;
      (player.body as Phaser.Physics.Arcade.Body).setVelocity(0);
      MobileInputSystem.resetMovement();
    } else {
      if (this.isTyping) {
        if (this.typingTimer) this.typingTimer.remove();
        this.setDialogBodyText(this.fullText);
        this.isTyping = false;
        if (this.dialogContinueEl) this.dialogContinueEl.style.visibility = 'visible';
      } else {
        this.indiceFala++;
        if (this.indiceFala >= this.falas.length) {
          this.fecharDialogo(player);
        } else {
          UISoundManager.playConfirm();
          this.mostrarCaixaDialogo();
        }
      }
    }
  }

  private splitSpeaker(raw: string): { speaker: string | null; text: string } {
    const colonIdx = raw.indexOf(':');
    if (colonIdx > 0 && colonIdx < 24) {
      return {
        speaker: raw.slice(0, colonIdx).trim(),
        text: raw.slice(colonIdx + 1).trim(),
      };
    }
    return { speaker: null, text: raw };
  }

  private setDialogBodyText(raw: string): void {
    const { speaker, text } = this.splitSpeaker(raw);
    if (this.dialogSpeakerEl) {
      if (speaker) {
        this.dialogSpeakerEl.textContent = speaker.toUpperCase();
        this.dialogSpeakerEl.classList.remove('hidden');
      } else {
        this.dialogSpeakerEl.classList.add('hidden');
      }
    }
    if (this.dialogBodyEl) {
      this.dialogBodyEl.textContent = text;
    }
  }

  private mostrarCaixaDialogo() {
    this.ensureDialogOverlay();
    if (!this.dialogOverlay || !this.dialogBodyEl || !this.dialogContinueEl) return;

    const profile = MobileInputSystem.getViewportProfile(
      this.scene.scale.width,
      this.scene.scale.height
    );
    this.dialogContinueEl.textContent = profile.showTouchControls
      ? 'TOQUE PARA CONTINUAR  ›'
      : 'E  ·  CONTINUAR  ›';
    this.dialogContinueEl.style.visibility = 'hidden';
    this.dialogOverlay.style.display = 'flex';

    this.fullText = this.falas[this.indiceFala] ?? '';
    const { speaker, text } = this.splitSpeaker(this.fullText);
    if (this.dialogSpeakerEl) {
      if (speaker) {
        this.dialogSpeakerEl.textContent = speaker.toUpperCase();
        this.dialogSpeakerEl.classList.remove('hidden');
      } else {
        this.dialogSpeakerEl.classList.add('hidden');
      }
    }
    this.dialogBodyEl.textContent = '';

    UISoundManager.setSpeakerFromText(this.fullText);

    if (this.typingTimer) this.typingTimer.remove();
    this.isTyping = true;
    let charIndex = 0;

    if (text.length === 0) {
      this.isTyping = false;
      this.dialogContinueEl.style.visibility = 'visible';
      return;
    }

    this.typingTimer = this.scene.time.addEvent({
      delay: 32,
      callback: () => {
        if (!this.isTyping || !this.dialogBodyEl || !this.dialogContinueEl) return;
        const char = text[charIndex];
        this.dialogBodyEl.textContent += char;
        if (char !== ' ') {
          UISoundManager.playTyping();
        }
        charIndex++;
        if (charIndex >= text.length) {
          this.isTyping = false;
          this.dialogContinueEl.style.visibility = 'visible';
        }
      },
      repeat: text.length - 1,
    });
  }

  getHasSpoken() { return this.hasSpoken; }
  setHasSpoken(v: boolean) {
    this.hasSpoken = v;
    if (v && this.stateTimer === Number.MAX_SAFE_INTEGER) {
      this.stateTimer = 1500 + Math.random() * 2000;
    }
  }
  getSequenceIndex() { return this.sequenceIndex; }
  setSequenceIndex(v: number) { this.sequenceIndex = v; this.falas = this.dialogSequences[this.sequenceIndex] || []; }
  getAnchorX() { return this.anchorX; }
  getAnchorY() { return this.anchorY; }

  private fecharDialogo(player: Player) {
    if (this.typingTimer) this.typingTimer.remove();
    this.isTyping = false;
    UISoundManager.playClose();
    this.interagindo = false;
    if (this.dialogOverlay) {
      this.dialogOverlay.style.display = 'none';
    }
    player.active = true;
    if (!this.hasSpoken) {
      this.hasSpoken = true;
      this.stateTimer = 1500 + Math.random() * 2000;
    }

    if (this.sequenceIndex < this.dialogSequences.length - 1) {
      this.sequenceIndex++;
      this.falas = this.dialogSequences[this.sequenceIndex];
    }
  }
}
