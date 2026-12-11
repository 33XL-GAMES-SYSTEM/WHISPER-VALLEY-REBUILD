import Phaser from 'phaser';
import { dialogos } from '../data/dialogos';
import type MainMenuUI from '../ui/MainMenuUI';
import UISoundManager from '../systems/UISoundManager';
import { MobileInputSystem } from '../systems/MobileInputSystem';
import { ensureProceduralIntroArtKey } from '../procedural/cutscenes/introCutscenes';

export interface CutsceneConfig {
  type: 'image' | 'text';
  imageKey?: string;
  texts?: string[];
}

export interface CutsceneInitData {
  sequence?: CutsceneConfig[];
  nextScene?: string;
  isResume?: boolean;
}

interface PixelateFX {
  amount: number;
}

interface PostFXImage extends Phaser.GameObjects.Image {
  postFX?: {
    addPixelate: (amount: number) => PixelateFX;
    clear: () => void;
  };
}

const introSequence: CutsceneConfig[] = [
  { type: 'image', imageKey: 'logo' },
  { type: 'image', imageKey: 'instrucoes' },
  {
    type: 'text',
    texts: [
      "O protagonista, Ethan Braves, é um jornalista que costuma\n" +
      "se sair bem em suas matérias, mas tudo muda quando seu\n" +
      "melhor amigo, Mike, desaparece misteriosamente em uma\n" +
      "floresta. Depois desse acontecimento, seu desempenho\n" +
      "cai e ele precisa escrever uma matéria urgente para o\n" +
      "jornal em que trabalha, caso contrário será demitido.\n" +
      "A mando de seu chefe, Ethan viaja para uma cidade\n" +
      "escondida entre as árvores, em busca de desvendar os\n" +
      "mistérios do lugar: Whisper Valley."
    ]
  },
  { type: 'image', imageKey: 'cena-1', texts: dialogos.cena1 },
  { type: 'image', imageKey: 'cena-2', texts: dialogos.cena2 },
  { type: 'image', imageKey: 'cena-3', texts: dialogos.cena3 },
  { type: 'image', imageKey: 'cena-4', texts: dialogos.cena4 },
];

const INTRO_MUSIC_VOLUME = 0.2;

export default class CutsceneScene extends Phaser.Scene {
  private cutsceneSequence: CutsceneConfig[] = [];
  private nextScene: string = 'GameScene';
  private isResume: boolean = false;
  private currentIndex = 0;
  private currentTextIndex = 0;

  private bgImage?: PostFXImage;
  private dialogBox?: Phaser.GameObjects.Graphics;
  private dialogText?: Phaser.GameObjects.Text;
  private promptText?: Phaser.GameObjects.Text;
  private skipButton?: Phaser.GameObjects.Text;

  private typeWriterEvent?: Phaser.Time.TimerEvent;
  private currentFullText = "";
  private currentTypedText = "";
  private backgroundMusic?: Phaser.Sound.BaseSound;
  private mainMenuUI?: MainMenuUI;
  private isTransitioningToMenu = false;

  private readonly handleResize = () => {
    this.layoutScene();
  };

  constructor() {
    super('CutsceneScene');
  }

  init(data: CutsceneInitData = {}) {
    this.cutsceneSequence = data.sequence ?? introSequence;
    this.nextScene = data.nextScene ?? 'GameScene';
    this.isResume = data.isResume ?? false;
    this.isTransitioningToMenu = false;
  }

  create() {
    for (const step of this.cutsceneSequence) {
      if (step.type === 'image' && step.imageKey) {
        const key = step.imageKey;
        const pending = ensureProceduralIntroArtKey(this, key);
        if (pending) {
          void pending.then(() => {
            if (this.scene.isActive() && this.cutsceneSequence[this.currentIndex]?.imageKey === key) {
              this.renderCurrentScene();
            }
          });
        }
      }
    }
    this.scene.bringToTop();
    this.currentIndex = 0;
    this.currentTextIndex = 0;

    const width = this.scale.width;
    const height = this.scale.height;

    this.cameras.main.setBackgroundColor('#000000');

    this.bgImage = this.add.image(width / 2, height / 2, '').setOrigin(0.5) as PostFXImage;
    this.bgImage.setVisible(false);

    this.dialogBox = this.add.graphics().setDepth(10);
    this.dialogText = this.add.text(50, height - 140, ' ', {
      fontFamily: 'monospace',
      fontSize: '20px',
      color: '#ffffff',
      wordWrap: { width: width - 100 }
    }).setDepth(11);

    this.promptText = this.add.text(width - 35, height - 40, this.getPromptLabel(), {
      fontFamily: 'monospace',
      fontSize: '18px',
      color: '#d4f5dc'
    }).setOrigin(1, 1).setDepth(12);

    this.skipButton = this.add.text(width - 20, 20, 'PULAR ›', {
      fontFamily: '"Press Start 2P", monospace',
      fontSize: '11px',
      color: '#d4f5dc',
      backgroundColor: 'rgba(4, 16, 8, 0.82)',
      padding: { left: 14, right: 14, top: 12, bottom: 12 }
    })
      .setOrigin(1, 0)
      .setDepth(20)
      .setInteractive({ useHandCursor: true });

    this.skipButton.on('pointerdown', (
      _pointer: Phaser.Input.Pointer,
      _localX: number,
      _localY: number,
      event: Phaser.Types.Input.EventData
    ) => {
      event.stopPropagation();
      if (this.isMenuActive()) return;
      UISoundManager.playSelect();
      this.skipAll();
    });

    this.scale.on('resize', this.handleResize);

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off('resize', this.handleResize);
      if (this.typeWriterEvent) {
        this.typeWriterEvent.remove(false);
        this.typeWriterEvent = undefined;
      }
      if (this.mainMenuUI) {
        this.mainMenuUI.destroy();
        this.mainMenuUI = undefined;
      }
    });

    this.tweens.add({
      targets: this.promptText,
      alpha: 0.35,
      yoyo: true,
      repeat: -1,
      duration: 800
    });

    this.input.keyboard?.on('keydown-SPACE', () => {
      this.ensureIntroMusic();
      if (this.isMenuActive()) return;
      this.advance();
    });

    this.input.keyboard?.on('keydown-ESC', () => {
      if (this.isMenuActive()) return;
      this.skipAll();
    });

    this.input.on('pointerdown', (_pointer: Phaser.Input.Pointer, currentlyOver: Phaser.GameObjects.GameObject[]) => {
      if (currentlyOver.length > 0) return;
      this.ensureIntroMusic();
      if (this.isMenuActive()) return;
      this.advance();
    });

    this.renderCurrentScene();
  }

  /**
   * A música nativa (intro.mp3) toca somente na intro e nas cenas iniciais.
   * Cutscenes disparadas de dentro do jogo (isResume) não a tocam: lá roda a trilha procedural.
   */
  private ensureIntroMusic() {
    if (this.isResume) return;
    if (!this.backgroundMusic && this.cache.audio.exists('intro')) {
      this.backgroundMusic = this.sound.add('intro', { loop: true, volume: INTRO_MUSIC_VOLUME });
      this.backgroundMusic.play();
    }
  }

  /** Fade-out da música nativa ao sair da intro (independe do ciclo de vida da cena) */
  private fadeOutIntroMusic(fadeMs = 1400) {
    const music = this.backgroundMusic;
    if (!music) return;
    this.backgroundMusic = undefined;
    const startedAt = performance.now();
    const timer = window.setInterval(() => {
      const k = Math.min(1, (performance.now() - startedAt) / fadeMs);
      if (k >= 1) {
        window.clearInterval(timer);
        music.stop();
        music.destroy();
        return;
      }
      (music as Phaser.Sound.WebAudioSound | Phaser.Sound.HTML5AudioSound).setVolume(INTRO_MUSIC_VOLUME * (1 - k));
    }, 40);
  }

  /** Sai da sequência: retoma a cena anterior (cutscene in-game) ou inicia a próxima (fim da intro) */
  private leaveCutscene() {
    if (this.isResume) {
      this.scene.resume(this.nextScene);
      this.scene.stop();
    } else {
      this.fadeOutIntroMusic();
      this.scene.start(this.nextScene);
    }
  }

  private isMenuActive(): boolean {
    return this.isTransitioningToMenu || Boolean(this.mainMenuUI && this.mainMenuUI.isVisibleCheck());
  }

  private getPromptLabel(): string {
    return MobileInputSystem.isTouchCapable()
      ? 'TOQUE para avançar'
      : 'ESPAÇO avançar | ESC pular';
  }

  private getBoxMetrics(width: number, height: number) {
    const isCompact = width < 680 || height < 520;
    const margin = isCompact ? 14 : 30;
    const boxHeight = isCompact
      ? Math.min(148, Math.max(96, Math.round(height * 0.26)))
      : 128;
    const boxTop = height - boxHeight - margin;
    return { isCompact, margin, boxHeight, boxTop };
  }

  private fitBackgroundImage(width: number, height: number, imageKey?: string) {
    if (!this.bgImage || !this.bgImage.visible || this.bgImage.texture.key === '__DEFAULT') return;

    const frame = this.bgImage.frame;
    const texW = frame?.width || 1280;
    const texH = frame?.height || 720;
    const isPortrait = height > width;

    this.bgImage.setPosition(width / 2, height / 2);

    // Em paisagem/desktop, logo e instruções preenchem 100% da tela sem barras pretas e sem cortar texto
    if (!isPortrait && (imageKey === 'logo' || imageKey === 'instrucoes')) {
      this.bgImage.setDisplaySize(width, height);
      return;
    }

    const scale = isPortrait
      ? Math.min(width / texW, height / texH)
      : Math.max(width / texW, height / texH);

    this.bgImage.setDisplaySize(Math.round(texW * scale), Math.round(texH * scale));
  }

  private layoutScene() {
    const width = this.scale.width;
    const height = this.scale.height;
    const current = this.cutsceneSequence[this.currentIndex];
    const { isCompact, margin, boxTop } = this.getBoxMetrics(width, height);

    if (current?.type === 'image') {
      this.fitBackgroundImage(width, height, current.imageKey);
    }

    const hasText = Boolean(current?.texts && current.texts.length > 0);
    const showBox = current?.type === 'image' && hasText;
    this.drawBox(showBox);

    if (this.dialogText) {
      if (current?.type === 'text') {
        const fontSize = isCompact ? 15 : 21;
        this.dialogText.setOrigin(0.5);
        this.dialogText.setAlign('center');
        this.dialogText.setFontSize(`${fontSize}px`);
        this.dialogText.setLineSpacing(isCompact ? 6 : 8);
        this.dialogText.setWordWrapWidth(Math.max(220, Math.min(width - margin * 2 - 16, 760)), true);
        this.dialogText.setPosition(width / 2, height / 2);
      } else {
        const fontSize = isCompact ? 14 : 20;
        const padX = isCompact ? 14 : 22;
        const padY = isCompact ? 12 : 16;
        this.dialogText.setOrigin(0, 0);
        this.dialogText.setAlign('left');
        this.dialogText.setFontSize(`${fontSize}px`);
        this.dialogText.setLineSpacing(isCompact ? 4 : 6);
        this.dialogText.setWordWrapWidth(Math.max(200, width - (margin + padX) * 2), true);
        this.dialogText.setPosition(margin + padX, boxTop + padY);
      }
    }

    if (this.promptText) {
      this.promptText.setText(this.getPromptLabel());
      this.promptText.setFontSize(isCompact ? '12px' : '17px');
      this.promptText.setPosition(width - margin - 10, height - margin - 8);
    }

    if (this.skipButton) {
      this.skipButton.setFontSize(isCompact ? '10px' : '11px');
      this.skipButton.setPosition(width - margin, Math.max(14, margin));
    }
  }

  skipAll() {
    this.leaveCutscene();
  }

  advance() {
    const current = this.cutsceneSequence[this.currentIndex];
    if (!current) return;

    // Se o efeito de digitação ainda não terminou, completa ele imediatamente
    if (this.typeWriterEvent && this.currentTypedText.length < this.currentFullText.length) {
      this.typeWriterEvent.remove(false);
      this.currentTypedText = this.currentFullText;
      this.dialogText?.setText(this.currentTypedText);
      this.layoutScene();
      return;
    }

    if (current.texts && this.currentTextIndex < current.texts.length - 1) {
      this.currentTextIndex++;
      this.showText();
    } else {
      this.currentIndex++;
      this.currentTextIndex = 0;
      if (this.currentIndex >= this.cutsceneSequence.length) {
        this.leaveCutscene();
      } else {
        // Se formos para a cena 1 (instruções) e o menu não foi exibido ainda, exibe o Menu Principal
        if (this.currentIndex === 1 && !this.mainMenuUI && !this.isResume) {
          this.showMainMenu();
        } else {
          this.renderCurrentScene();
        }
      }
    }
  }

  private showMainMenu() {
    this.isTransitioningToMenu = true;
    if (this.input.keyboard) this.input.keyboard.enabled = false;
    this.skipButton?.setVisible(false);
    this.promptText?.setVisible(false);

    const fx = this.bgImage?.postFX?.addPixelate(1);
    if (fx) {
      this.tweens.add({
        targets: fx,
        amount: 40,
        duration: 150,
        ease: 'Power2'
      });
    }

    this.cameras.main.fadeOut(150, 0, 0, 0);

    this.time.delayedCall(75, () => {
      import('../ui/MainMenuUI').then((module) => {
        const MainMenuUIClass = module.default;
        this.mainMenuUI = new MainMenuUIClass(this, {
          onNewGame: () => {
            try {
              if (this.mainMenuUI) {
                this.mainMenuUI.destroy();
                this.mainMenuUI = undefined;
              }
              this.isTransitioningToMenu = false;
              if (this.input.keyboard) this.input.keyboard.enabled = true;
              this.skipButton?.setVisible(true);
              this.promptText?.setVisible(true);

              this.bgImage?.postFX?.clear();
              this.cameras.main.setAlpha(1);
              this.cameras.main.fadeIn(1000, 0, 0, 0);

              this.advance();
            } catch (err) {
              console.error("Error in onNewGame:", err);
              this.isTransitioningToMenu = false;
              this.advance();
            }
          },
          onLoadGame: () => {
            console.log("Load Game não implementado ainda.");
          },
          onSettings: () => {
            console.log("Settings não implementado ainda.");
          }
        });
        this.mainMenuUI.show();
        this.isTransitioningToMenu = false;
        if (this.input.keyboard) this.input.keyboard.enabled = true;
      });
    });
  }

  renderCurrentScene() {
    const current = this.cutsceneSequence[this.currentIndex];
    if (!current) return;

    if (current.type === 'image' && current.imageKey) {
      this.bgImage?.setTexture(current.imageKey);
      this.bgImage?.setVisible(true);
    } else {
      this.bgImage?.setVisible(false);
    }

    if (current.texts && current.texts.length > 0) {
      this.showText();
    } else {
      this.currentFullText = '';
      this.currentTypedText = '';
      this.dialogText?.setText('');
      this.layoutScene();
    }
  }

  showText() {
    const current = this.cutsceneSequence[this.currentIndex];
    const rawText = current.texts![this.currentTextIndex];

    // On narrow mobile screens, unwrap hard line-breaks inside narrative intro blocks so Phaser wordWrap flows naturally
    this.currentFullText = (current.type === 'text' && this.scale.width < 700)
      ? rawText.replace(/\n+/g, ' ')
      : rawText;
    this.currentTypedText = "";

    this.dialogText?.setText('');
    this.layoutScene();

    if (this.typeWriterEvent) this.typeWriterEvent.remove(false);

    UISoundManager.setSpeakerFromText(this.currentFullText);

    let i = 0;
    this.typeWriterEvent = this.time.addEvent({
      delay: current.type === 'text' ? 35 : 25,
      repeat: Math.max(0, this.currentFullText.length - 1),
      callback: () => {
        if (i >= this.currentFullText.length) return;
        const char = this.currentFullText[i];
        this.currentTypedText += char;
        this.dialogText?.setText(this.currentTypedText);

        if (char !== ' ') {
          UISoundManager.playTyping();
        }

        i++;
      }
    });
  }

  drawBox(visible: boolean) {
    const width = this.scale.width;
    const height = this.scale.height;
    this.dialogBox?.clear();
    if (visible) {
      const { margin, boxHeight, boxTop } = this.getBoxMetrics(width, height);
      this.dialogBox?.fillStyle(0x040d07, 0.84);
      this.dialogBox?.fillRoundedRect(margin, boxTop, width - margin * 2, boxHeight, 6);
      this.dialogBox?.lineStyle(2, 0x3b7a4a, 0.9);
      this.dialogBox?.strokeRoundedRect(margin, boxTop, width - margin * 2, boxHeight, 6);
    }
  }
}
