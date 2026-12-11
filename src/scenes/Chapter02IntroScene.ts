import Phaser from 'phaser';
import MusicManager from '../systems/MusicManager';

export default class Chapter02IntroScene extends Phaser.Scene {
  private textTime?: Phaser.GameObjects.Text;
  private textLore?: Phaser.GameObjects.Text;
  private btn?: Phaser.GameObjects.Text;

  private readonly handleResize = () => {
    this.layoutScene();
  };

  constructor() {
    super('Chapter02IntroScene');
  }

  create() {
    MusicManager.stop(4);
    this.cameras.main.setBackgroundColor('#040a05');

    this.textTime = this.add.text(0, 0, '5 ANOS DEPOIS...', {
      fontFamily: 'monospace',
      fontSize: '32px',
      color: '#ffffff',
      align: 'center'
    }).setOrigin(0.5).setAlpha(0);

    this.textLore = this.add.text(
      0,
      0,
      'Ethan nunca conseguiu esquecer os horrores de Whisper Valley.\nO pesadelo o chamou de volta para o Capítulo 02.',
      {
        fontFamily: 'monospace',
        fontSize: '20px',
        color: '#aaaaaa',
        align: 'center',
        lineSpacing: 6
      }
    ).setOrigin(0.5).setAlpha(0);

    this.btn = this.add.text(0, 0, '[ VOLTAR AO MENU ]', {
      fontFamily: 'monospace',
      fontSize: '24px',
      color: '#22c55e',
      backgroundColor: 'rgba(8, 28, 14, 0.8)',
      padding: { left: 16, right: 16, top: 12, bottom: 12 }
    }).setOrigin(0.5).setAlpha(0).setInteractive({ useHandCursor: true });

    this.btn.on('pointerdown', () => {
      window.location.reload();
    });

    this.layoutScene();
    this.scale.on('resize', this.handleResize);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off('resize', this.handleResize);
    });

    this.tweens.add({
      targets: this.textTime,
      alpha: 1,
      duration: 2500,
      ease: 'Power2',
      onComplete: () => {
        this.tweens.add({
          targets: [this.textLore, this.btn],
          alpha: 1,
          duration: 2000,
          delay: 1500,
          ease: 'Power2'
        });
      }
    });
  }

  private layoutScene() {
    const width = this.scale.width;
    const height = this.scale.height;
    const isCompact = width < 640 || height < 500;
    const wrapW = Math.max(240, Math.min(width - 40, 720));

    this.textTime?.setFontSize(isCompact ? '22px' : '32px');
    this.textTime?.setPosition(width / 2, height * 0.36);

    this.textLore?.setFontSize(isCompact ? '14px' : '20px');
    this.textLore?.setWordWrapWidth(wrapW, true);
    this.textLore?.setPosition(width / 2, height * 0.54);

    this.btn?.setFontSize(isCompact ? '16px' : '24px');
    this.btn?.setPosition(width / 2, height - (isCompact ? 62 : 96));
  }
}
