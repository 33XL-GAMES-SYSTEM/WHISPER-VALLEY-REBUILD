import Phaser from 'phaser';
import {
  ETHAN_FRAMES,
  ETHAN_TEXTURE_KEY,
  registerEthanTexture,
} from '../procedural/ethanSprite';
import { MobileInputSystem } from '../systems/MobileInputSystem';
import { ProceduralFootsteps, footstepSurfaceAt } from '../procedural/audio/footsteps';

export type FacingDirection = 'down' | 'left' | 'right' | 'up';

export default class Player extends Phaser.Physics.Arcade.Sprite {
  public maxHp = 100;
  public hp = 100;
  private cursors?: Phaser.Types.Input.Keyboard.CursorKeys;
  private wasdKeys?: {
    W: Phaser.Input.Keyboard.Key;
    A: Phaser.Input.Keyboard.Key;
    S: Phaser.Input.Keyboard.Key;
    D: Phaser.Input.Keyboard.Key;
  };
  private jumpKey?: Phaser.Input.Keyboard.Key;
  private sprintKey?: Phaser.Input.Keyboard.Key;
  private speed = 400; // Phaser uses pixels per second, 7 * 60FPS ~= 420
  private readonly sprintSpeed = 620;
  private readonly jumpDuration = 520;
  private readonly jumpHeightMax = 72;
  private jumpStartedAt = -1;
  private jumpHeight = 0;
  private readonly visualSprite: Phaser.GameObjects.Sprite;
  private shadow: Phaser.GameObjects.Ellipse;
  private footsteps?: ProceduralFootsteps;
  private lastStepFrame = -1;
  private facing: FacingDirection = 'down';

  takeDamage(amount: number) {
    this.hp = Math.max(0, this.hp - amount);
  }

  heal(amount: number) {
    this.hp = Math.min(this.maxHp, this.hp + amount);
  }

  getFacing(): FacingDirection {
    return this.facing;
  }

  constructor(scene: Phaser.Scene, x: number, y: number) {
    // Garante que a spritesheet procedural do Ethan esteja registrada em código puro
    registerEthanTexture(scene);
    super(scene, x, y, ETHAN_TEXTURE_KEY, ETHAN_FRAMES.IDLE_DOWN);

    // Sombra no chão
    this.shadow = scene.add.ellipse(x, y + 75, 60, 25, 0x000000, 0.4);

    scene.add.existing(this);
    scene.physics.add.existing(this);

    // O sprite visual fica separado do corpo de colisão para o pulo elevar Ethan
    // sem deslocar o collider nem a posição usada pela câmera e pelos NPCs.
    this.visualSprite = scene.add.sprite(x, y, ETHAN_TEXTURE_KEY, ETHAN_FRAMES.IDLE_DOWN);
    this.visualSprite.setScale(1.7);
    this.setVisible(false);

    // Hitbox 2.5D ajustada estritamente aos pés/botas do Ethan (escala 1.7x -> ~48x31 px no mundo)
    // permitindo que a cabeça e o tronco passem atrás de copas, telhados e cercas com Y-sorting natural
    this.setScale(1.7);
    this.body?.setSize(28, 18);
    this.body?.setOffset(37, 77);

    this.setCollideWorldBounds(true);

    if (scene.input.keyboard) {
      this.cursors = scene.input.keyboard.createCursorKeys();
      this.wasdKeys = scene.input.keyboard.addKeys('W,A,S,D') as unknown as {
        W: Phaser.Input.Keyboard.Key;
        A: Phaser.Input.Keyboard.Key;
        S: Phaser.Input.Keyboard.Key;
        D: Phaser.Input.Keyboard.Key;
      };
      this.jumpKey = scene.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE);
      this.sprintKey = scene.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.SHIFT);
    }

    // Passos sintetizados proceduralmente (sem arquivo de áudio)
    this.footsteps = new ProceduralFootsteps();

    this.createAnimations(scene);
    this.anims.play('idle-down', true);
    this.syncDepthAndShadow();

    this.once(Phaser.GameObjects.Events.DESTROY, () => {
      this.shadow.destroy();
      this.visualSprite.destroy();
      this.footsteps?.dispose();
      this.footsteps = undefined;
    });
  }

  private createAnimations(scene: Phaser.Scene) {
    const anims = scene.anims;

    // 4 direções de caminhada (6 quadros cada: 0..5 baixo, 6..11 esquerda, 12..17 direita, 18..23 cima)
    if (!anims.exists('walk-down')) {
      anims.create({
        key: 'walk-down',
        frames: anims.generateFrameNumbers(ETHAN_TEXTURE_KEY, { start: 0, end: 5 }),
        frameRate: 10,
        repeat: -1,
      });
    }
    if (!anims.exists('walk-left')) {
      anims.create({
        key: 'walk-left',
        frames: anims.generateFrameNumbers(ETHAN_TEXTURE_KEY, { start: 6, end: 11 }),
        frameRate: 10,
        repeat: -1,
      });
    }
    if (!anims.exists('walk-right')) {
      anims.create({
        key: 'walk-right',
        frames: anims.generateFrameNumbers(ETHAN_TEXTURE_KEY, { start: 12, end: 17 }),
        frameRate: 10,
        repeat: -1,
      });
    }
    if (!anims.exists('walk-up')) {
      anims.create({
        key: 'walk-up',
        frames: anims.generateFrameNumbers(ETHAN_TEXTURE_KEY, { start: 18, end: 23 }),
        frameRate: 10,
        repeat: -1,
      });
    }

    // Animações de idle com piscar natural procedural (quadros 24, 25 e 26)
    if (!anims.exists('idle-down')) {
      anims.create({
        key: 'idle-down',
        frames: [
          { key: ETHAN_TEXTURE_KEY, frame: ETHAN_FRAMES.IDLE_DOWN, duration: 2700 },
          { key: ETHAN_TEXTURE_KEY, frame: ETHAN_FRAMES.BLINK_DOWN, duration: 40 },
        ],
        frameRate: 10,
        repeat: -1,
      });
    }
    if (!anims.exists('idle-left')) {
      anims.create({
        key: 'idle-left',
        frames: [
          { key: ETHAN_TEXTURE_KEY, frame: ETHAN_FRAMES.IDLE_LEFT, duration: 2800 },
          { key: ETHAN_TEXTURE_KEY, frame: ETHAN_FRAMES.BLINK_LEFT, duration: 40 },
        ],
        frameRate: 10,
        repeat: -1,
      });
    }
    if (!anims.exists('idle-right')) {
      anims.create({
        key: 'idle-right',
        frames: [
          { key: ETHAN_TEXTURE_KEY, frame: ETHAN_FRAMES.IDLE_RIGHT, duration: 2800 },
          { key: ETHAN_TEXTURE_KEY, frame: ETHAN_FRAMES.BLINK_RIGHT, duration: 40 },
        ],
        frameRate: 10,
        repeat: -1,
      });
    }
    if (!anims.exists('idle-up')) {
      anims.create({
        key: 'idle-up',
        frames: [{ key: ETHAN_TEXTURE_KEY, frame: ETHAN_FRAMES.IDLE_UP }],
        frameRate: 1,
        repeat: -1,
      });
    }
  }

  /**
   * Mantém profundidade (Y-sorting 2.5D) e sombra sincronizadas com a linha dos pés do Ethan.
   */
  public syncDepthAndShadow() {
    const footY = Math.round(this.y + 75);
    this.setDepth(footY);
    this.visualSprite
      .setPosition(this.x, this.y - this.jumpHeight)
      .setDepth(footY + Math.round(this.jumpHeight * 0.25));
    this.shadow.setPosition(this.x, this.y + 75);
    this.shadow.setDepth(footY - 1);
  }

  /**
   * Para Ethan suavemente na direção atual (usado durante diálogos de NPCs e modais de puzzle).
   */
  public setIdle() {
    this.setVelocity(0);
    this.visualSprite.anims.play(`idle-${this.facing}`, true);
    this.shadow.setScale(1, 1);
    this.syncDepthAndShadow();
    this.lastStepFrame = -1;
  }

  update() {
    let vx = 0;
    let vy = 0;
    let usingAnalog = false;
    const now = this.scene.time.now;
    if (this.jumpKey && Phaser.Input.Keyboard.JustDown(this.jumpKey) && this.jumpStartedAt < 0) {
      this.jumpStartedAt = now;
    }
    if (this.jumpStartedAt >= 0) {
      const progress = (now - this.jumpStartedAt) / this.jumpDuration;
      if (progress >= 1) {
        this.jumpStartedAt = -1;
        this.jumpHeight = 0;
      } else {
        this.jumpHeight = Math.sin(Math.PI * progress) * this.jumpHeightMax;
      }
    }
    const moveSpeed = this.sprintKey?.isDown ? this.sprintSpeed : this.speed;

    if (this.cursors?.left.isDown || this.wasdKeys?.A.isDown) {
      vx = -moveSpeed;
      this.facing = 'left';
    } else if (this.cursors?.right.isDown || this.wasdKeys?.D.isDown) {
      vx = moveSpeed;
      this.facing = 'right';
    }

    if (this.cursors?.up.isDown || this.wasdKeys?.W.isDown) {
      vy = -moveSpeed;
      if (vx === 0) this.facing = 'up';
    } else if (this.cursors?.down.isDown || this.wasdKeys?.S.isDown) {
      vy = moveSpeed;
      if (vx === 0) this.facing = 'down';
    }

    // Caso o teclado não esteja sendo usado, lê o joystick analógico virtual mobile
    if (vx === 0 && vy === 0) {
      const joy = MobileInputSystem.getMoveVector();
      if (joy.x !== 0 || joy.y !== 0) {
        usingAnalog = true;
        vx = joy.x * moveSpeed;
        vy = joy.y * moveSpeed;
        if (Math.abs(joy.x) >= Math.abs(joy.y)) {
          this.facing = joy.x < 0 ? 'left' : 'right';
        } else {
          this.facing = joy.y < 0 ? 'up' : 'down';
        }
      }
    }

    const moved = vx !== 0 || vy !== 0;

    if (!moved) {
      this.setIdle();
      return;
    }

    this.setVelocity(vx, vy);
    // No teclado normaliza diagonal para manter velocidade uniforme; no analógico preserva controle de intensidade
    if (!usingAnalog) {
      this.body?.velocity.normalize().scale(moveSpeed);
    }

    this.visualSprite.anims.play(`walk-${this.facing}`, true);

    // Pulso sutil na sombra e profundidade 2.5D sincronizados com o passo da caminhada
    const frameIdx = Number(this.visualSprite.frame.name) % 6;

    // Um som de passo a cada contato do pé (quadros 0 e 3 do ciclo de 6 quadros)
    if (frameIdx !== this.lastStepFrame) {
      this.lastStepFrame = frameIdx;
      if (frameIdx === 0 || frameIdx === 3) {
        this.footsteps?.step(footstepSurfaceAt(this.x, this.y + 75));
      }
    }
    const strideOpen = frameIdx === 2 || frameIdx === 4;
    this.shadow.setScale(strideOpen ? 1.06 : 0.96, strideOpen ? 1.0 : 0.94);
    this.syncDepthAndShadow();
  }
}

