import Phaser from 'phaser';
import PauseMenuUI from '../ui/PauseMenuUI';
import InventoryUI, { type InventoryLocation } from '../ui/InventoryUI';
import SaveSlotUI from '../save/SaveSlotUI';
import SaveManager from '../save/SaveManager';
import MobileControlsUI from '../ui/MobileControlsUI';
import { MobileInputSystem } from '../systems/MobileInputSystem';
import { registerProceduralItemTextures } from '../procedural/itemSprites';
import type GameScene from './GameScene';

export default class UIScene extends Phaser.Scene {
  // Pause Menu DOM
  private pauseMenuUI!: PauseMenuUI;
  private isPaused = false;

  // Save / Load
  private saveSlotUI!: SaveSlotUI;
  private isSaveMenuOpen = false;

  // Inventory DOM
  private backpackBtn!: Phaser.GameObjects.Image;
  private gearContainer!: Phaser.GameObjects.DOMElement;
  private inventoryUI!: InventoryUI;
  private isInvOpen = false;
  private itemsData: { nome: string; texture: string }[] = [];

  // Mobile Touch Controls
  private mobileControls?: MobileControlsUI;
  private hudVisible = true;

  // Notifications
  private notifBg!: Phaser.GameObjects.Graphics;
  private notifText!: Phaser.GameObjects.Text;
  private notifTimer?: Phaser.Time.TimerEvent;

  // Health Bar
  private healthBarBg!: Phaser.GameObjects.Graphics;
  private healthBarFill!: Phaser.GameObjects.Graphics;
  private hpLabel!: Phaser.GameObjects.Text;
  private hpValueText!: Phaser.GameObjects.Text;
  private hpBarX = 12;
  private hpBarY = 12;
  private hpBarW = 180;
  private hpBarH = 20;

  // MiniMapa 1:1 (nunca distorcido pelo zoom adaptativo da câmera do GameScene)
  private mmBg!: Phaser.GameObjects.Graphics;
  private mmImg!: Phaser.GameObjects.Image;
  private mmDots!: Phaser.GameObjects.Graphics;
  private mmBorder!: Phaser.GameObjects.Graphics;
  private mmTitle!: Phaser.GameObjects.Text;
  private mmCompass!: Phaser.GameObjects.Text;
  private mmZone!: Phaser.GameObjects.Zone;
  private mmCX = 0;
  private mmCY = 0;
  private mmDispW = 160;
  private mmDispH = 90;

  public bigMinimapOpen = false;
  private bigMMBg!: Phaser.GameObjects.Graphics;
  private bigMMImg!: Phaser.GameObjects.Image;
  private bigMMBorder!: Phaser.GameObjects.Graphics;
  private bigMMDots!: Phaser.GameObjects.Graphics;
  private bigMMTitle!: Phaser.GameObjects.Text;
  private bigMMLegend!: Phaser.GameObjects.Text;
  private bigCloseText!: Phaser.GameObjects.Text;
  private bigCloseZone!: Phaser.GameObjects.Zone;
  private bigMMW = 320;
  private bigMMH = 180;
  private selectedDestination: InventoryLocation | null = null;

  constructor() {
    super({ key: 'UIScene', active: false });
  }

  private getGameScene(): GameScene | null {
    return (this.scene.get('GameScene') as GameScene | undefined) ?? null;
  }

  create() {
    this.isPaused = false;
    this.isInvOpen = false;
    this.isSaveMenuOpen = false;
    this.bigMinimapOpen = false;
    this.hudVisible = true;

    // 1. Botão de Configurações (Engrenagem Pixel Art verde) no canto superior direito
    this.gearContainer = this.add.dom(this.scale.width - 36, 36).createFromHTML(`
      <div id="gear-settings-btn" style="cursor:pointer; width:44px; height:44px; display:flex; align-items:center; justify-content:center; filter: drop-shadow(0 0 6px rgba(34,197,94,0.5)); transition: transform 0.25s ease, filter 0.25s ease; touch-action: manipulation;">
        <svg xmlns="http://www.w3.org/2000/svg" width="34" height="34" viewBox="0 0 16 16" shape-rendering="crispEdges">
          <rect x="6" y="0" width="4" height="2" fill="#22c55e"/>
          <rect x="6" y="14" width="4" height="2" fill="#22c55e"/>
          <rect x="0" y="6" width="2" height="4" fill="#22c55e"/>
          <rect x="14" y="6" width="2" height="4" fill="#22c55e"/>
          <rect x="2" y="2" width="2" height="2" fill="#22c55e"/>
          <rect x="12" y="2" width="2" height="2" fill="#22c55e"/>
          <rect x="2" y="12" width="2" height="2" fill="#22c55e"/>
          <rect x="12" y="12" width="2" height="2" fill="#22c55e"/>
          <rect x="4" y="2" width="8" height="2" fill="#16a34a"/>
          <rect x="4" y="12" width="8" height="2" fill="#16a34a"/>
          <rect x="2" y="4" width="2" height="8" fill="#16a34a"/>
          <rect x="12" y="4" width="2" height="8" fill="#16a34a"/>
          <rect x="4" y="4" width="8" height="8" fill="#15803d"/>
          <rect x="6" y="6" width="4" height="4" fill="#052e16"/>
        </svg>
      </div>
    `);
    this.gearContainer.setScrollFactor(0).setDepth(100);

    const gearEl = this.gearContainer.getChildByID('gear-settings-btn') as HTMLElement | null;
    if (gearEl) {
      gearEl.addEventListener('mouseenter', () => {
        gearEl.style.transform = 'rotate(90deg) scale(1.12)';
        gearEl.style.filter = 'drop-shadow(0 0 12px rgba(34,197,94,0.8))';
      });
      gearEl.addEventListener('mouseleave', () => {
        gearEl.style.transform = 'rotate(0deg) scale(1)';
        gearEl.style.filter = 'drop-shadow(0 0 6px rgba(34,197,94,0.5))';
      });
      gearEl.addEventListener('click', () => this.togglePauseMenu());
    }

    // 2. Botão da Mochila (textura 100% procedural + alvo >= 44x44px para toque confortável)
    registerProceduralItemTextures(this);
    this.backpackBtn = this.add
      .image(46, 52, 'mochila')
      .setDisplaySize(46, 46)
      .setInteractive({ useHandCursor: true })
      .setScrollFactor(0)
      .setDepth(100);
    this.backpackBtn.on('pointerover', () => {
      this.backpackBtn.setTint(0xf4fff8);
    });
    this.backpackBtn.on('pointerout', () => {
      this.backpackBtn.clearTint();
    });
    this.backpackBtn.on('pointerdown', () => this.toggleInventory());

    // Escuta tecla ESC para pausar/fechar sobreposições
    this.input.keyboard?.on('keydown-ESC', () => {
      if (this.bigMinimapOpen) {
        this.setBigMinimapOpen(false);
        return;
      }
      if (this.isInvOpen) {
        this.toggleInventory();
        return;
      }
      if (this.isSaveMenuOpen) return;
      this.togglePauseMenu();
    });

    // Escuta evento de coleta de item (vindo do GameScene)
    const gameScene = this.getGameScene();
    const onItemCollected = (itens: { nome: string; texture: string }[], itemName: string) => {
      this.itemsData = itens;
      this.showNotification(`Você encontrou: ${itemName}`);
      this.updateInventoryView();
    };
    gameScene?.events.on('item-coletado', onItemCollected);

    // Visibilidade do HUD durante cutscenes de zona de evento
    this.events.on('set-hud-visible', (visible: boolean) => {
      this.setHudVisible(visible);
    });

    this.createPauseMenu();
    this.saveSlotUI = new SaveSlotUI(this, {
      onClose: () => {
        this.isSaveMenuOpen = false;
        this.togglePauseMenu();
      },
      onSaveCompleted: (slot) => {
        const gs = this.getGameScene();
        if (!gs) return;
        const data = gs.getSaveData();
        SaveManager.save(slot, data);
        this.isSaveMenuOpen = false;
        this.showNotification(`Save salvo no Slot ${slot + 1}!`);
      },
      onLoadSelected: (_slot, data) => {
        const gs = this.getGameScene();
        if (!gs) return;
        gs.applySaveData(data);
        this.isSaveMenuOpen = false;
        this.showNotification('Jogo carregado!');
        this.resumeAfterLoad();
      },
    });
    this.createInventoryUI();
    this.createNotificationUI();
    this.createHealthBar();
    this.createMinimapUI();
    this.inventoryUI.updateItems(this.itemsData);

    // Controles táteis Mobile (Joystick + Ação + Câmera)
    this.mobileControls = new MobileControlsUI();

    this.layoutHUD();
    this.scale.on('resize', this.layoutHUD, this);

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off('resize', this.layoutHUD, this);
      gameScene?.events.off('item-coletado', onItemCollected);
      this.mobileControls?.destroy();
      this.mobileControls = undefined;
    });
  }

  update() {
    this.updateHealthBar();
    this.updateMinimapDots();

    // Suprime automaticamente joystick/ação quando qualquer modal, menu ou diálogo estiver aberto
    const gs = this.getGameScene();
    const shouldSuppressControls =
      !this.hudVisible ||
      this.isPaused ||
      this.isInvOpen ||
      this.isSaveMenuOpen ||
      this.bigMinimapOpen ||
      Boolean(gs?.isOverlayInteractionActive());

    this.mobileControls?.setSuppressed(shouldSuppressControls);
  }

  private setHudVisible(visible: boolean): void {
    this.hudVisible = visible;
    this.gearContainer?.setVisible(visible);
    this.backpackBtn?.setVisible(visible);
    this.healthBarBg?.setVisible(visible);
    this.healthBarFill?.setVisible(visible);
    this.hpLabel?.setVisible(visible);
    this.hpValueText?.setVisible(visible);
    this.mmBg?.setVisible(visible);
    this.mmImg?.setVisible(visible);
    this.mmDots?.setVisible(visible);
    this.mmBorder?.setVisible(visible);
    this.mmTitle?.setVisible(visible);
    this.mmCompass?.setVisible(visible);
    if (visible) {
      this.mmZone?.setInteractive({ useHandCursor: true });
    } else {
      this.mmZone?.disableInteractive();
      this.setBigMinimapOpen(false);
    }
    this.mobileControls?.setSuppressed(!visible);
  }

  /**
   * Reposiciona todo o HUD responsivamente para Desktop, Mobile Retrato e Mobile Paisagem:
   * - Mobile: Barra de HP e Mochila no topo-esquerdo; Engrenagem e Minimapa no topo-direito,
   *   deixando 100% da zona inferior livre para o joystick analógico e botão de ação!
   * - Desktop: Mantém o layout clássico (Mochila topo-esquerdo, HP base-esquerda, Minimapa base-direita).
   */
  private layoutHUD(): void {
    const w = this.scale.width;
    const h = this.scale.height;
    const profile = MobileInputSystem.getViewportProfile(w, h);
    const isMobile = profile.showTouchControls;

    // 1. Engrenagem (sempre topo-direito)
    const topMargin = isMobile ? 12 : 16;
    const rightMargin = isMobile ? 12 : 16;
    this.gearContainer?.setPosition(w - rightMargin - 22, topMargin + 22);

    // 2. Barra de HP + Mochila
    if (isMobile) {
      this.hpBarW = profile.isPortrait ? 128 : 148;
      this.hpBarH = 16;
      this.hpBarX = 12;
      this.hpBarY = 24;
      this.backpackBtn?.setPosition(34, 68).setDisplaySize(42, 42);
    } else {
      this.hpBarW = 180;
      this.hpBarH = 20;
      this.hpBarX = 12;
      this.hpBarY = h - 12 - this.hpBarH;
      this.backpackBtn?.setPosition(48, 52).setDisplaySize(44, 44);
    }

    this.healthBarBg?.clear();
    this.healthBarBg?.fillStyle(0x000000, 0.45);
    this.healthBarBg?.fillRect(this.hpBarX - 2, this.hpBarY + 3, this.hpBarW + 4, this.hpBarH + 3);
    this.healthBarBg?.fillStyle(0x07110b, 0.96);
    this.healthBarBg?.fillRect(this.hpBarX - 2, this.hpBarY - 2, this.hpBarW + 4, this.hpBarH + 4);
    this.healthBarBg?.lineStyle(1, 0x9a8051, 0.9);
    this.healthBarBg?.strokeRect(this.hpBarX - 2.5, this.hpBarY - 2.5, this.hpBarW + 5, this.hpBarH + 5);
    this.healthBarBg?.fillStyle(0x15251a, 1);
    this.healthBarBg?.fillRect(this.hpBarX + 2, this.hpBarY + 2, this.hpBarW - 4, this.hpBarH - 4);
    this.healthBarBg?.lineStyle(1, 0x35543b, 0.9);
    this.healthBarBg?.strokeRect(this.hpBarX + 1.5, this.hpBarY + 1.5, this.hpBarW - 3, this.hpBarH - 3);
    this.hpLabel?.setText(isMobile ? 'HP' : 'VITALIDADE').setPosition(this.hpBarX, this.hpBarY - 17);
    this.hpValueText?.setPosition(this.hpBarX + this.hpBarW, this.hpBarY - 17);

    // 3. Minimapa compacto (topo-direito abaixo da engrenagem no mobile; base-direita no desktop)
    const snap = this.getGameScene()?.getMinimapSnapshot();
    const texW = snap?.texW ?? 200;
    const texH = snap?.texH ?? 116;

    const mmW = isMobile ? (profile.isPortrait ? 108 : 124) : 180;
    const mmScale = mmW / texW;
    const mmH = Math.floor(texH * mmScale);
    const framePad = 5;
    const headerH = 17;
    this.mmDispW = mmW;
    this.mmDispH = mmH;

    if (isMobile) {
      this.mmCX = w - rightMargin - mmW / 2;
      this.mmCY = topMargin + 52 + headerH + framePad + mmH / 2;
    } else {
      this.mmCX = w - 12 - mmW / 2;
      this.mmCY = h - 12 - framePad - mmH / 2;
    }

    const mapLeft = this.mmCX - mmW / 2;
    const mapTop = this.mmCY - mmH / 2;
    const panelLeft = mapLeft - framePad;
    const panelTop = mapTop - headerH - framePad;
    const panelW = mmW + framePad * 2;
    const panelH = mmH + headerH + framePad * 2;

    this.mmBg?.clear();
    this.mmBg?.fillStyle(0x000000, 0.55);
    this.mmBg?.fillRect(panelLeft + 3, panelTop + 4, panelW, panelH);
    this.mmBg?.fillStyle(0x080c0a, 0.97);
    this.mmBg?.fillRect(panelLeft, panelTop, panelW, panelH);
    this.mmBg?.fillStyle(0x1a241e, 0.98);
    this.mmBg?.fillRect(panelLeft + 2, panelTop + 2, panelW - 4, headerH + framePad - 1);
    this.mmBg?.fillStyle(0x090e0c, 1);
    this.mmBg?.fillRect(mapLeft - 1, mapTop - 1, mmW + 2, mmH + 2);

    this.mmImg?.setPosition(this.mmCX, this.mmCY).setDisplaySize(mmW, mmH);
    this.mmTitle?.setPosition(panelLeft + 7, panelTop + 3);
    this.mmCompass?.setPosition(panelLeft + panelW - 8, panelTop + 3);

    this.mmBorder?.clear();
    this.mmBorder?.lineStyle(1, 0x9a8051, 0.95);
    this.mmBorder?.strokeRect(panelLeft + 0.5, panelTop + 0.5, panelW - 1, panelH - 1);
    this.mmBorder?.lineStyle(1, 0x425b48, 0.9);
    this.mmBorder?.strokeRect(panelLeft + 2.5, panelTop + 2.5, panelW - 5, panelH - 5);
    this.mmBorder?.lineStyle(1, 0xb9a06c, 0.85);
    this.mmBorder?.strokeRect(mapLeft - 1, mapTop - 1, mmW + 2, mmH + 2);

    this.mmZone?.setPosition(panelLeft + panelW / 2, panelTop + panelH / 2).setSize(panelW, panelH);
    if (this.mmZone?.input) {
      this.mmZone.input.hitArea.setSize(panelW, panelH);
    }

    // 4. Minimapa Expandido (encaixa 100% em qualquer celular retrato ou paisagem!)
    const maxBigW = Math.max(180, w - 32);
    const maxBigH = Math.max(100, h - 156);
    const bigScale = Math.min(maxBigW / texW, maxBigH / texH, 3);
    this.bigMMW = Math.floor(texW * bigScale);
    this.bigMMH = Math.floor(texH * bigScale);

    const cx = w / 2;
    const cy = h / 2 - 8;

    this.bigMMBg?.clear();
    this.bigMMBg?.fillStyle(0x07100c, 0.86);
    this.bigMMBg?.fillRect(0, 0, w, h);
    this.bigMMBg?.fillStyle(0x090f0c, 0.98);
    this.bigMMBg?.fillRect(
      cx - this.bigMMW / 2 - 7,
      cy - this.bigMMH / 2 - 35,
      this.bigMMW + 14,
      this.bigMMH + 70
    );

    this.bigMMImg?.setPosition(cx, cy).setDisplaySize(this.bigMMW, this.bigMMH);

    this.bigMMBorder?.clear();
    this.bigMMBorder?.lineStyle(2, 0x9a8051, 0.95);
    this.bigMMBorder?.strokeRect(
      cx - this.bigMMW / 2 - 7,
      cy - this.bigMMH / 2 - 35,
      this.bigMMW + 14,
      this.bigMMH + 70
    );
    this.bigMMBorder?.lineStyle(1, 0xb9a06c, 0.8);
    this.bigMMBorder?.strokeRect(
      cx - this.bigMMW / 2 - 2,
      cy - this.bigMMH / 2 - 2,
      this.bigMMW + 4,
      this.bigMMH + 4
    );
    this.bigMMTitle?.setPosition(cx, cy - this.bigMMH / 2 - 27);
    this.bigMMLegend?.setPosition(cx, cy + this.bigMMH / 2 + 18);

    this.bigCloseText
      ?.setText(isMobile ? 'TOQUE PARA FECHAR' : 'CLIQUE OU ESC PARA FECHAR')
      .setPosition(cx, cy + this.bigMMH / 2 + 44);

    this.bigCloseZone?.setPosition(w / 2, h / 2).setSize(w, h);
    if (this.bigCloseZone?.input) {
      this.bigCloseZone.input.hitArea.setSize(w, h);
    }

    this.mobileControls?.syncVisibilityAndLayout();
  }

  private createMinimapUI(): void {
    this.mmBg = this.add.graphics().setScrollFactor(0).setDepth(150);
    this.mmImg = this.add.image(0, 0, 'mm_tex').setScrollFactor(0).setDepth(151);
    this.mmDots = this.add.graphics().setScrollFactor(0).setDepth(152);
    this.mmBorder = this.add.graphics().setScrollFactor(0).setDepth(153);
    this.mmTitle = this.add
      .text(0, 0, 'WHISPER VALLEY', {
        fontFamily: 'monospace',
        fontSize: '8px',
        color: '#e4d3ad',
        fontStyle: 'bold',
        letterSpacing: 1,
      })
      .setOrigin(0, 0)
      .setScrollFactor(0)
      .setDepth(154);
    this.mmCompass = this.add
      .text(0, 0, 'N ↑', {
        fontFamily: 'monospace',
        fontSize: '8px',
        color: '#9fc29a',
        fontStyle: 'bold',
      })
      .setOrigin(1, 0)
      .setScrollFactor(0)
      .setDepth(154);
    this.mmZone = this.add.zone(0, 0, 120, 80).setScrollFactor(0).setDepth(155);
    this.mmZone.setInteractive({ useHandCursor: true });
    this.mmZone.on('pointerdown', () => {
      if (this.isPaused || this.isInvOpen || this.isSaveMenuOpen) return;
      this.setBigMinimapOpen(!this.bigMinimapOpen);
    });

    // Minimapa expandido
    this.bigCloseZone = this.add.zone(0, 0, this.scale.width, this.scale.height).setScrollFactor(0).setDepth(2499);
    this.bigCloseZone.on('pointerdown', () => {
      if (this.bigMinimapOpen) {
        this.setBigMinimapOpen(false);
      }
    });

    this.bigMMBg = this.add.graphics().setScrollFactor(0).setDepth(2500).setVisible(false);
    this.bigMMImg = this.add.image(0, 0, 'mm_tex').setScrollFactor(0).setDepth(2501).setVisible(false);
    this.bigMMBorder = this.add.graphics().setScrollFactor(0).setDepth(2502).setVisible(false);
    this.bigMMDots = this.add.graphics().setScrollFactor(0).setDepth(2503).setVisible(false);
    this.bigMMTitle = this.add
      .text(0, 0, 'MAPA DE WHISPER VALLEY', {
        fontFamily: 'monospace',
        fontSize: '12px',
        color: '#e2c77f',
        fontStyle: 'bold',
        letterSpacing: 2,
      })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(2504)
      .setVisible(false);
    this.bigMMLegend = this.add
      .text(0, 0, 'ETHAN  ·  MORADORES  ·  ITENS  ·  DESTINO', {
        fontFamily: 'monospace',
        fontSize: '10px',
        color: '#bdd0b8',
        letterSpacing: 1,
      })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(2504)
      .setVisible(false);
    this.bigCloseText = this.add
      .text(0, 0, 'TOQUE PARA FECHAR', {
        fontFamily: 'monospace',
        fontSize: '13px',
        color: '#e4d3ad',
      })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(2505)
      .setVisible(false);
  }

  private setBigMinimapOpen(open: boolean): void {
    this.bigMinimapOpen = open;
    this.bigMMBg.setVisible(open);
    this.bigMMImg.setVisible(open);
    this.bigMMBorder.setVisible(open);
    this.bigMMDots.setVisible(open);
    this.bigMMTitle.setVisible(open);
    this.bigMMLegend.setVisible(open);
    this.bigCloseText.setVisible(open);
    if (open) {
      MobileInputSystem.resetMovement();
      this.bigCloseZone.setInteractive({ useHandCursor: true });
      this.updateMinimapDots();
    } else {
      this.bigMMDots.clear();
      this.bigCloseZone.disableInteractive();
    }
  }

  private updateMinimapDots(): void {
    if (!this.hudVisible) return;
    const snap = this.getGameScene()?.getMinimapSnapshot();
    if (!snap) return;

    const drawDotsOn = (
      g: Phaser.GameObjects.Graphics,
      cx: number,
      cy: number,
      dispW: number,
      dispH: number,
      playerRadius: number,
      markerRadius: number
    ) => {
      g.clear();
      const tlX = cx - dispW / 2;
      const tlY = cy - dispH / 2;
      const toPt = (wx: number, wy: number) => ({
        x: tlX + (wx / snap.worldW) * dispW,
        y: tlY + (wy / snap.worldH) * dispH,
      });

      const pp = toPt(snap.playerX, snap.playerY);
      g.fillStyle(0x8bd59a, 0.28);
      g.fillCircle(pp.x, pp.y, playerRadius + 2.2);
      g.fillStyle(0x122019, 1);
      g.fillCircle(pp.x, pp.y, playerRadius + 1);
      g.fillStyle(0xfff0c6, 1);
      g.fillCircle(pp.x, pp.y, playerRadius);

      for (const npc of snap.npcs) {
        const np = toPt(npc.x, npc.y);
        g.fillStyle(0x171712, 0.9);
        g.fillCircle(np.x, np.y, markerRadius + 1);
        g.fillStyle(0xe8b85f, 1);
        g.fillCircle(np.x, np.y, markerRadius);
      }

      for (const item of snap.items) {
        if (item.coletado || item.nome === 'Relíquia') continue;
        const ip = toPt(item.x, item.y);
        let color = 0x38bdf8;
        if (item.nome === 'Pedra') color = 0x888888;
        else if (item.nome === 'Flor') color = 0xe879f9;
        else if (item.nome === 'Cálice') color = 0xfbbf24;
        else if (item.nome === 'Pena') color = 0x38bdf8;
        g.fillStyle(0x111813, 0.9);
        g.fillCircle(ip.x, ip.y, markerRadius + 1);
        g.fillStyle(color, 1);
        g.fillCircle(ip.x, ip.y, markerRadius);
      }

      if (this.selectedDestination?.x !== undefined && this.selectedDestination.y !== undefined) {
        const target = toPt(this.selectedDestination.x, this.selectedDestination.y);
        const radius = Math.max(playerRadius + 1.5, markerRadius + 1.5);
        g.fillStyle(0x0b120b, 0.95);
        g.fillCircle(target.x, target.y, radius + 1.5);
        g.fillStyle(0xf0cc72, 1);
        g.fillCircle(target.x, target.y, radius);
        g.fillStyle(0x4b3c18, 1);
        g.fillCircle(target.x, target.y, Math.max(1, radius - 1.5));
      }
    };

    drawDotsOn(this.mmDots, this.mmCX, this.mmCY, this.mmDispW, this.mmDispH, 3, 2);

    if (this.bigMinimapOpen) {
      const cx = this.scale.width / 2;
      const cy = this.scale.height / 2 - 8;
      drawDotsOn(this.bigMMDots, cx, cy, this.bigMMW, this.bigMMH, 5, 3.5);
    }
  }

  private resumeAfterLoad() {
    this.isPaused = false;
    this.isSaveMenuOpen = false;
    this.scene.resume('GameScene');
  }

  private togglePauseMenu() {
    if (this.bigMinimapOpen) this.setBigMinimapOpen(false);
    if (this.isInvOpen) this.toggleInventory();

    this.isPaused = !this.isPaused;
    if (this.isPaused) {
      MobileInputSystem.resetMovement();
      this.scene.pause('GameScene');
      this.pauseMenuUI.show();
    } else {
      this.scene.resume('GameScene');
      this.pauseMenuUI.hide();
    }
  }

  private createPauseMenu() {
    this.pauseMenuUI = new PauseMenuUI(this, this, {
      onResume: () => {
        this.togglePauseMenu();
      },
      onSettings: () => {
        this.showNotification('Configurações em breve...');
      },
      onSave: () => {
        this.isPaused = false;
        this.isSaveMenuOpen = true;
        this.scene.resume('GameScene');
        this.saveSlotUI.show('save');
      },
      onLoad: () => {
        this.isPaused = false;
        this.isSaveMenuOpen = true;
        this.scene.resume('GameScene');
        this.saveSlotUI.show('load');
      },
      onMainMenu: () => {
        this.isPaused = false;
        this.scene.stop('GameScene');
        this.scene.start('PreloadScene');
      },
    });
  }

  private toggleInventory() {
    if (this.isPaused || this.isSaveMenuOpen) return;
    if (this.bigMinimapOpen) this.setBigMinimapOpen(false);

    this.isInvOpen = !this.isInvOpen;

    if (this.isInvOpen) {
      MobileInputSystem.resetMovement();
      this.scene.pause('GameScene');
      this.inventoryUI.show();
    } else {
      this.scene.resume('GameScene');
      this.inventoryUI.hide();
    }
  }

  private createInventoryUI() {
    this.inventoryUI = new InventoryUI(this, this, {
      onClose: () => {
        this.toggleInventory();
      },
      onSelectLocation: (location) => {
        this.selectedDestination = location;
        this.inventoryUI.setSelectedLocation(location);
        this.updateMinimapDots();
        this.showNotification(location ? `Destino marcado: ${location.name}` : 'Marcação removida do mapa.');
      },
    });
    this.inventoryUI.setSelectedLocation(this.selectedDestination);
  }

  private updateInventoryView() {
    this.inventoryUI.updateItems(this.itemsData);
  }

  private createNotificationUI() {
    this.notifBg = this.add.graphics();
    this.notifBg.setDepth(3000).setVisible(false);

    this.notifText = this.add
      .text(this.scale.width / 2, this.scale.height - 80, '', {
        font: '16px monospace',
        color: '#ffffff',
        align: 'center',
      })
      .setOrigin(0.5)
      .setDepth(3001)
      .setVisible(false);
  }

  private createHealthBar() {
    this.healthBarBg = this.add.graphics().setDepth(2000);
    this.healthBarFill = this.add.graphics().setDepth(2001);
    this.hpLabel = this.add
      .text(12, 8, 'VITALIDADE', {
        fontFamily: 'monospace',
        fontSize: '10px',
        color: '#d9e9d4',
        fontStyle: 'bold',
        letterSpacing: 1,
      })
      .setOrigin(0, 0)
      .setDepth(2002);
    this.hpValueText = this.add
      .text(192, 8, '100%', {
        fontFamily: 'monospace',
        fontSize: '10px',
        color: '#c9d8b8',
        align: 'right',
      })
      .setOrigin(1, 0)
      .setDepth(2002);
  }

  private updateHealthBar() {
    if (!this.hudVisible) return;
    const player = this.getGameScene()?.getPlayer();
    if (!player) return;

    const ratio = Phaser.Math.Clamp(player.hp / player.maxHp, 0, 1);
    this.healthBarFill.clear();

    const color = ratio > 0.5 ? 0x75b75d : ratio > 0.25 ? 0xd4a94e : 0xc95f4c;
    const fillX = this.hpBarX + 4;
    const fillY = this.hpBarY + 4;
    const fillW = Math.max(0, (this.hpBarW - 8) * ratio);
    const fillH = this.hpBarH - 8;
    if (fillW > 0) {
      this.healthBarFill.fillStyle(0x070d08, 0.6);
      this.healthBarFill.fillRect(fillX + 1, fillY + 1, fillW, fillH);
      this.healthBarFill.fillStyle(color, 1);
      this.healthBarFill.fillRect(fillX, fillY, fillW, fillH);
      this.healthBarFill.fillStyle(0xffffff, 0.14);
      this.healthBarFill.fillRect(fillX, fillY, fillW, Math.max(2, Math.floor(fillH * 0.3)));
      this.healthBarFill.fillStyle(0x182219, 0.38);
      for (let x = fillX + 9; x < fillX + fillW; x += 10) {
        this.healthBarFill.fillRect(x, fillY, 1, fillH);
      }
    }
    this.hpValueText?.setText(`${Math.round(ratio * 100)}%`);
  }

  private showNotification(texto: string) {
    const w = this.scale.width;
    const h = this.scale.height;
    const profile = MobileInputSystem.getViewportProfile(w, h);
    const largura = Math.min(460, w - 28);
    const altura = profile.showTouchControls ? 50 : 58;
    const px = w / 2 - largura / 2;
    const py = profile.showTouchControls ? 14 : h - altura - 50;

    this.notifBg.clear();
    this.notifBg.fillStyle(0x0b1c12, 0.94);
    this.notifBg.fillRect(px, py, largura, altura);
    this.notifBg.lineStyle(2, 0x22c55e, 0.8);
    this.notifBg.strokeRect(px, py, largura, altura);
    this.notifBg.setVisible(true);

    this.notifText.setStyle({
      font: profile.showTouchControls ? '14px monospace' : '18px monospace',
      color: '#ffffff',
      align: 'center',
      wordWrap: { width: largura - 24 },
    });
    this.notifText.setText(texto);
    this.notifText.setPosition(w / 2, py + altura / 2);
    this.notifText.setVisible(true);

    if (this.notifTimer) this.notifTimer.remove(false);

    this.notifTimer = this.time.addEvent({
      delay: 2500,
      callback: () => {
        this.notifBg.setVisible(false);
        this.notifText.setVisible(false);
      },
    });
  }
}
