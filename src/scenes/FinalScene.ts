import Phaser from 'phaser';
import UISoundManager from '../systems/UISoundManager';
import { MobileInputSystem } from '../systems/MobileInputSystem';
import {
  ensureProceduralFinalCutscenes,
  ensureProceduralIntroArtKey,
} from '../procedural/cutscenes/introCutscenes';

interface FinalSceneStep {
  imagem: string;
  falas: string[];
}

type FinalScreenMode = 'none' | 'choice' | 'normal_life' | 'bad_ending';

export default class FinalScene extends Phaser.Scene {
  private inventoryItens: { nome: string; texture: string }[] = [];

  private typeWriterEvent?: Phaser.Time.TimerEvent;
  private currentFullText = "";
  private currentTypedText = "";

  private cenasBom: FinalSceneStep[] = [
    { imagem: "cena-14", falas: ["Ethan: Mas o quê?! Sumiram!", ".", "Ethan: Onde estão...? Os pedestais? As estátuas?", ".", "Ethan: Isto não está certo. De jeito nenhum."] },
    { imagem: "cena-15", falas: [".", "Líder da Seita: Você chegou, viajante. O momento da oferenda se aproxima.", ".", "Ethan: O quê...? Quem são vocês?! Fiquem longe de mim!", ".", "Membro da Seita: O Abraxas aguarda. Sua alma será uma dádiva.", ".", "Ethan: Dádiva? Não! Eu não serei sacrifício para ninguém!", ".", "Líder da Seita: Tola resistência.", ".", "(Ethan, desesperado, saca o talismã que havia pego.)", ".", "(Ele o ergue, e uma luz surge dele)", ".", "(desorientando os membros da seita por um breve momento.)", ".", "Membro da Seita: O que é isso?!", ".", "Líder da Seita: Peguem-no! Não o deixem escapar!"] },
    { imagem: "cena-16", falas: [".", "(Aproveitando a confusão)", ".", "( Ethan se vira e corre, desaparecendo rapidamente entre as árvores da floresta.)", ".", "(enquanto os gritos da seita ficam para trás.)"] }
  ];

  private cenasRuim: FinalSceneStep[] = [
    { imagem: "cena-11", falas: ["Ethan: Mas o quê?! Sumiram!", ".", "Ethan: Onde estão...? Os pedestais? As estátuas?", ".", "Ethan: Isto não está certo. De jeito nenhum."] },
    { imagem: "cena-12", falas: [".", "Líder da Seita: Você chegou, Ethan. No momento certo.", ".", "Ethan: Quem... quem são vocês?! Fiquem longe!", ".", "Membro da Seita: O Abraxas espera. Sua chegada é um sinal.", ".", "Ethan: Sinal de quê?! Não! Eu não tenho nada a ver com isso!", ".", "Ethan: Deixem-me ir!", ".", "Líder da Seita: O sacrifício é necessário. Uma honra.", ".", "Ethan: Sacrifício?! Não! Eu me recuso!", ".", "(Os membros da seita avançam rapidamente sobre Ethan.)", ".", "Ethan: Não! Soltem-me! Eu não quero! NÃO!"] },
    { imagem: "cena-13", falas: [".", "(Gritos de Ethan são abafados enquanto ele é levado para o fogo.)", "Líder da Seita: A oferenda foi aceita. Glória a Abraxas."] }
  ];

  private bgImage?: Phaser.GameObjects.Image;
  private dialogBox?: Phaser.GameObjects.Graphics;
  private dialogText?: Phaser.GameObjects.Text;
  private promptText?: Phaser.GameObjects.Text;
  private finalElements: Phaser.GameObjects.GameObject[] = [];

  private currentSequence: FinalSceneStep[] = [];
  private currentIndex = 0;
  private currentFalaIndex = 0;
  private isGoodEnding = false;
  private isFinished = false;
  private finalMode: FinalScreenMode = 'none';

  private readonly handleResize = () => {
    if (this.isFinished) {
      this.renderFinalScreen(this.finalMode);
    } else {
      this.layoutDialogScene();
    }
  };

  constructor() {
    super('FinalScene');
  }

  init(data: { inventory?: { nome: string; texture: string }[] } = {}) {
    this.inventoryItens = data.inventory || [];
  }

  preload() {
    // Todas as cenas finais (11..16) agora são sintetizadas 100% proceduralmente em alta nitidez
    void ensureProceduralFinalCutscenes(this);
  }

  create() {
    this.isGoodEnding = this.inventoryItens.some(item => item.nome === 'Relíquia');
    this.currentSequence = this.isGoodEnding ? this.cenasBom : this.cenasRuim;
    this.currentIndex = 0;
    this.currentFalaIndex = 0;
    this.isFinished = false;
    this.finalMode = 'none';
    this.finalElements = [];

    const width = this.scale.width;
    const height = this.scale.height;

    this.cameras.main.setBackgroundColor('#000000');

    this.bgImage = this.add.image(width / 2, height / 2, '').setOrigin(0.5);

    this.dialogBox = this.add.graphics().setDepth(10);
    this.dialogText = this.add.text(50, height - 140, '', {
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

    this.tweens.add({
      targets: this.promptText,
      alpha: 0.35,
      yoyo: true,
      repeat: -1,
      duration: 800
    });

    this.input.keyboard?.on('keydown-SPACE', () => {
      if (!this.isFinished) {
        this.advance();
      }
    });

    this.input.on('pointerdown', (_pointer: Phaser.Input.Pointer, currentlyOver: Phaser.GameObjects.GameObject[]) => {
      if (this.isFinished || currentlyOver.length > 0) return;
      this.advance();
    });

    this.scale.on('resize', this.handleResize);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off('resize', this.handleResize);
      if (this.typeWriterEvent) {
        this.typeWriterEvent.remove(false);
        this.typeWriterEvent = undefined;
      }
    });

    this.renderCurrentScene();
  }

  private getPromptLabel(): string {
    return MobileInputSystem.isTouchCapable()
      ? 'TOQUE para avançar'
      : 'ESPAÇO para avançar';
  }

  private layoutDialogScene() {
    const width = this.scale.width;
    const height = this.scale.height;
    const isCompact = width < 680 || height < 520;
    const margin = isCompact ? 14 : 30;
    const boxHeight = isCompact
      ? Math.min(148, Math.max(96, Math.round(height * 0.26)))
      : 128;
    const boxTop = height - boxHeight - margin;

    if (this.bgImage && this.bgImage.visible && this.bgImage.texture.key !== '__DEFAULT') {
      const frame = this.bgImage.frame;
      const texW = frame?.width || 1280;
      const texH = frame?.height || 720;
      const scale = height > width
        ? Math.min(width / texW, height / texH)
        : Math.max(width / texW, height / texH);
      this.bgImage.setPosition(width / 2, height / 2);
      this.bgImage.setDisplaySize(Math.round(texW * scale), Math.round(texH * scale));
    }

    this.dialogBox?.clear();
    this.dialogBox?.fillStyle(0x040d07, 0.86);
    this.dialogBox?.fillRoundedRect(margin, boxTop, width - margin * 2, boxHeight, 6);
    this.dialogBox?.lineStyle(2, 0x3b7a4a, 0.9);
    this.dialogBox?.strokeRoundedRect(margin, boxTop, width - margin * 2, boxHeight, 6);

    const padX = isCompact ? 14 : 22;
    const padY = isCompact ? 12 : 16;
    this.dialogText?.setFontSize(isCompact ? '14px' : '20px');
    this.dialogText?.setWordWrapWidth(Math.max(200, width - (margin + padX) * 2), true);
    this.dialogText?.setPosition(margin + padX, boxTop + padY);

    this.promptText?.setText(this.getPromptLabel());
    this.promptText?.setFontSize(isCompact ? '12px' : '17px');
    this.promptText?.setPosition(width - margin - 10, height - margin - 8);
  }

  advance() {
    if (this.isFinished) {
      window.location.reload();
      return;
    }

    if (this.typeWriterEvent && this.currentTypedText.length < this.currentFullText.length) {
      this.typeWriterEvent.remove(false);
      this.currentTypedText = this.currentFullText;
      this.dialogText?.setText(this.currentTypedText);
      return;
    }

    const current = this.currentSequence[this.currentIndex];
    if (this.currentFalaIndex < current.falas.length - 1) {
      this.currentFalaIndex++;
      this.renderCurrentScene();
    } else {
      this.currentIndex++;
      this.currentFalaIndex = 0;
      if (this.currentIndex >= this.currentSequence.length) {
        this.showFinalScreen();
      } else {
        this.renderCurrentScene();
      }
    }
  }

  renderCurrentScene() {
    const current = this.currentSequence[this.currentIndex];
    const stepIndex = this.currentIndex;
    const pendingArt = ensureProceduralIntroArtKey(this, current.imagem);
    if (pendingArt) {
      this.bgImage?.setVisible(false);
      void pendingArt.then(() => {
        if (!this.scene.isActive() || this.isFinished || this.currentIndex !== stepIndex) return;
        this.bgImage?.setTexture(current.imagem);
        this.bgImage?.setVisible(true);
        this.layoutDialogScene();
      });
    } else {
      this.bgImage?.setTexture(current.imagem);
      this.bgImage?.setVisible(true);
    }
    this.layoutDialogScene();

    const fala = current.falas[this.currentFalaIndex];
    this.currentFullText = fala;
    this.currentTypedText = "";
    this.dialogText?.setText('');

    if (this.typeWriterEvent) this.typeWriterEvent.remove(false);
    UISoundManager.setSpeakerFromText(this.currentFullText);

    let i = 0;
    this.typeWriterEvent = this.time.addEvent({
      delay: 35,
      repeat: Math.max(0, this.currentFullText.length - 1),
      callback: () => {
        if (i >= this.currentFullText.length) return;
        const char = this.currentFullText[i];
        this.currentTypedText += char;
        this.dialogText?.setText(this.currentTypedText);
        if (char !== ' ') UISoundManager.playTyping();
        i++;
      }
    });
  }

  private clearFinalElements() {
    this.finalElements.forEach((obj) => obj.destroy());
    this.finalElements = [];
  }

  showFinalScreen() {
    this.isFinished = true;
    this.bgImage?.setVisible(false);
    this.dialogBox?.clear();
    this.dialogText?.setText('');
    this.promptText?.setText('');
    this.renderFinalScreen(this.isGoodEnding ? 'choice' : 'bad_ending');
  }

  private renderFinalScreen(mode: FinalScreenMode) {
    this.finalMode = mode;
    this.clearFinalElements();
    if (mode === 'none') return;

    const width = this.scale.width;
    const height = this.scale.height;
    const isCompact = width < 640 || height < 500;
    const wrapW = Math.max(240, Math.min(width - 40, 720));

    if (mode === 'choice') {
      const title = this.add.text(width / 2, height * 0.34, "Continuar para o Capítulo 02?", {
        fontFamily: 'monospace',
        fontSize: isCompact ? '20px' : '32px',
        color: '#ffffff',
        align: 'center',
        wordWrap: { width: wrapW }
      }).setOrigin(0.5);

      const btnSim = this.add.text(width / 2, height * 0.52, "[ SIM - O pesadelo não acabou ]", {
        fontFamily: 'monospace',
        fontSize: isCompact ? '15px' : '24px',
        color: '#22c55e',
        align: 'center',
        backgroundColor: 'rgba(10, 32, 16, 0.75)',
        padding: { left: 16, right: 16, top: 14, bottom: 14 },
        wordWrap: { width: wrapW }
      }).setOrigin(0.5).setInteractive({ useHandCursor: true });

      const btnNao = this.add.text(width / 2, height * 0.52 + (isCompact ? 76 : 80), "[ NÃO - Seguir com uma vida normal ]", {
        fontFamily: 'monospace',
        fontSize: isCompact ? '15px' : '24px',
        color: '#ef4444',
        align: 'center',
        backgroundColor: 'rgba(42, 10, 10, 0.75)',
        padding: { left: 16, right: 16, top: 14, bottom: 14 },
        wordWrap: { width: wrapW }
      }).setOrigin(0.5).setInteractive({ useHandCursor: true });

      btnSim.on('pointerdown', () => {
        this.scene.start('Chapter02IntroScene');
      });

      btnNao.on('pointerdown', () => {
        this.renderFinalScreen('normal_life');
      });

      this.finalElements.push(title, btnSim, btnNao);
      return;
    }

    if (mode === 'normal_life') {
      const mensagem = "Depois de retornar, Ethan publica sua matéria, mas ninguém acredita em sua história. O mundo a trata como uma obra de ficção. Por causa do fracasso da publicação, ele abandona o jornalismo e tenta seguir uma vida normal, sendo o único vivo que conhece a verdade.";

      const body = this.add.text(width / 2, height * 0.40, mensagem, {
        fontFamily: 'monospace',
        fontSize: isCompact ? '14px' : '20px',
        color: '#ffffff',
        align: 'center',
        lineSpacing: 6,
        wordWrap: { width: wrapW }
      }).setOrigin(0.5);

      const subtitle = this.add.text(width / 2, height * 0.68, "Fim do Capítulo 01", {
        fontFamily: 'monospace',
        fontSize: isCompact ? '22px' : '32px',
        color: '#ffffff',
        align: 'center'
      }).setOrigin(0.5);

      const btnMenu = this.add.text(width / 2, height - (isCompact ? 54 : 68), "[ VOLTAR AO MENU PRINCIPAL ]", {
        fontFamily: 'monospace',
        fontSize: isCompact ? '15px' : '22px',
        color: '#cbd5e1',
        backgroundColor: 'rgba(12, 24, 16, 0.8)',
        padding: { left: 16, right: 16, top: 12, bottom: 12 }
      }).setOrigin(0.5).setInteractive({ useHandCursor: true });

      btnMenu.on('pointerdown', () => {
        window.location.reload();
      });

      this.finalElements.push(body, subtitle, btnMenu);
      return;
    }

    const badMessage = "O final ruim é direto e brutal.\nSem a Relíquia, Ethan se torna mais um nome nas lápides em branco do cemitério.\nA seita vence, Abraxas é alimentado, e a cidade continua seu ciclo eterno.";

    const title = this.add.text(width / 2, height * 0.30, "GAME OVER", {
      fontFamily: 'monospace',
      fontSize: isCompact ? '34px' : '48px',
      color: '#ef4444',
      fontStyle: 'bold',
      align: 'center'
    }).setOrigin(0.5);

    const body = this.add.text(width / 2, height * 0.54, badMessage, {
      fontFamily: 'monospace',
      fontSize: isCompact ? '14px' : '20px',
      color: '#ffffff',
      align: 'center',
      lineSpacing: 6,
      wordWrap: { width: wrapW }
    }).setOrigin(0.5);

    const btnMenu = this.add.text(width / 2, height - (isCompact ? 54 : 74), "[ VOLTAR AO MENU PRINCIPAL ]", {
      fontFamily: 'monospace',
      fontSize: isCompact ? '15px' : '22px',
      color: '#cbd5e1',
      backgroundColor: 'rgba(24, 12, 12, 0.8)',
      padding: { left: 16, right: 16, top: 12, bottom: 12 }
    }).setOrigin(0.5).setInteractive({ useHandCursor: true });

    btnMenu.on('pointerdown', () => {
      window.location.reload();
    });

    this.finalElements.push(title, body, btnMenu);
  }
}
