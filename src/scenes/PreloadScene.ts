import Phaser from 'phaser';
import LoadingUI from '../ui/LoadingUI';
import { ensureProceduralIntroArt } from '../procedural/cutscenes/introCutscenes';
import { getProceduralForestBgDataUrl } from '../procedural/cutscenes/forestBgArt';
import MusicManager from '../systems/MusicManager';

export default class PreloadScene extends Phaser.Scene {
  private loadingUI!: LoadingUI;
  private proceduralReady?: Promise<void[]>;

  constructor() {
    super('PreloadScene');
  }

  preload() {
    this.loadingUI = new LoadingUI(this);

    this.load.on('progress', (value: number) => {
        this.loadingUI.updateProgress(value);
    });
    
    this.load.on('complete', () => {
        // O transition da cena será tratado no create()
    });

    // Gera tela inicial ('logo'), 'instrucoes', Cenas 01..04 e fundo do menu 100% proceduralmente
    this.proceduralReady = ensureProceduralIntroArt(this);
    void getProceduralForestBgDataUrl();

    this.load.audio('intro', 'assets/audio/intro.mp3');
    // Todas as imagens de telas e cutscenes agora são 100% procedurais em código puro.
  }

  create() {
    // Voltando ao menu (ou 1ª carga): garante que a trilha procedural do jogo não continue tocando
    MusicManager.stop(2.5);

    // Aguarda o fade-out do LoadingUI e a síntese procedural da intro antes da CutsceneScene
    Promise.all([
      this.loadingUI.finish(),
      this.proceduralReady ?? ensureProceduralIntroArt(this),
    ]).then(() => {
        this.scene.start('CutsceneScene');
    });
  }
}
