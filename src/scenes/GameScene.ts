import Phaser from 'phaser';
import Player from '../entities/Player';
import NPC from '../entities/NPC';
import { Item, Inventory } from '../entities/Item';
import PuzzleManager from '../puzzles/PuzzleManager';
import { CutsceneConfig } from './CutsceneScene';
import LoadingUI from '../ui/LoadingUI';
import { SaveData } from '../save/SaveManager';
import { registerEthanTexture } from '../procedural/ethanSprite';
import { ensureProceduralGameCutscenes } from '../procedural/cutscenes/introCutscenes';
import { registerAllNPCTextures } from '../procedural/npcSprites';
import { registerProceduralItemTextures } from '../procedural/itemSprites';
import { ProceduralWorldMap } from '../procedural/map/ProceduralWorldMap';
import { MobileInputSystem } from '../systems/MobileInputSystem';
import MusicManager from '../systems/MusicManager';

interface EventZone {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  triggered: boolean;
  sequence: CutsceneConfig[];
}

export interface MinimapSnapshot {
  readonly worldW: number;
  readonly worldH: number;
  readonly texW: number;
  readonly texH: number;
  readonly playerX: number;
  readonly playerY: number;
  readonly npcs: ReadonlyArray<{ readonly x: number; readonly y: number }>;
  readonly items: ReadonlyArray<{
    readonly x: number;
    readonly y: number;
    readonly nome: string;
    readonly coletado: boolean;
  }>;
}

export default class GameScene extends Phaser.Scene {
  private player!: Player;
  private worldMap!: ProceduralWorldMap;
  private worldColliders!: Phaser.Physics.Arcade.StaticGroup;
  private interactKey?: Phaser.Input.Keyboard.Key;

  private npcs: NPC[] = [];
  private items: Item[] = [];
  private inventory!: Inventory;
  private puzzleManager!: PuzzleManager;
  private eventZones: EventZone[] = [];

  private loadingUI?: LoadingUI;
  private zoomTween?: Phaser.Tweens.Tween;
  private unsubZoomPreset?: () => void;
  private userZoomFactor = 1.0;
  private targetZoom = 1.0;
  private loadingDone = false;

  constructor() {
    super('GameScene');
  }

  preload() {
    this.loadingUI = new LoadingUI(this);

    // Cenas 05..10 (e 11..16 no FinalScene) agora são sintetizadas 100% proceduralmente em alta nitidez
    void ensureProceduralGameCutscenes(this);
    // Mapa principal, colisões, NPCs, itens, passos e trilha sonora in-game são 100% procedurais (src/procedural/)
  }

  create() {
    this.npcs = [];
    this.items = [];
    this.loadingDone = false;
    this.interactKey = this.input.keyboard?.addKey(Phaser.Input.Keyboard.KeyCodes.E);

    // Construir o mapa procedural em camadas + colisões geométricas AABB + textura 'mm_tex'
    this.worldMap = new ProceduralWorldMap(this);
    this.worldColliders = this.worldMap.getColliderGroup();
    this.physics.world.setBounds(0, 0, this.worldMap.width, this.worldMap.height);
    this.cameras.main.setBounds(0, 0, this.worldMap.width, this.worldMap.height);

    // Inicializar Player (spritesheet procedural em código puro)
    registerEthanTexture(this);
    this.player = new Player(this, 1770, 3020);
    this.physics.add.collider(this.player, this.worldColliders);

    // Câmera adaptativa (Desktop, Mobile Retrato e Mobile Paisagem) + Zoom por Scroll
    this.userZoomFactor = 1.0;
    this.applyAdaptiveCamera(false);
    this.scale.on('resize', this.handleResize, this);
    this.game.canvas?.addEventListener('wheel', this.handleCanvasWheel, { passive: false });
    this.unsubZoomPreset = MobileInputSystem.onZoomPresetChange(() => {
      if (this.scene.isActive()) {
        this.userZoomFactor = 1.0;
        this.applyAdaptiveCamera(true);
      }
    });

    // Inicializar NPCs (texturas e animações procedurais em código puro)
    registerAllNPCTextures(this);
    this.npcs.push(
      new NPC(this, 5744, 2750, 'npc-1', [
        [
          'Sebastian: Whisper Valley guarda segredos que nem o vento ousa contar...',
          'Sebastian: À noite, as vozes chamam do lago.',
          'Sebastian: Você escuta se ficar em silêncio por tempo demais.',
        ],
        [
          'Sebastian: Foi assim que Danny se perdeu... o lago o levou.',
          'Sebastian: Cuidado, forasteiro. O lago está com fome.',
        ],
        ['Sebastian: Não olhe para a água por muito tempo.'],
      ])
    );
    this.npcs.push(
      new NPC(this, 3384, 2500, 'npc-2', [
        [
          'John: Os moradores... eles não são mais os mesmos.',
          'John: Olhos que não piscam... sorrisos que não alcançam o rosto.',
        ],
        [
          'John: Dizem que Sophie tentou ir embora... mas acabou morrendo entre as árvores.',
          'John: Não confie nas árvores. Elas sussurram mentiras.',
        ],
        ['John: Eles estão nos observando...'],
      ])
    );
    this.npcs.push(
      new NPC(this, 6064, 1270, 'npc-3', [
        [
          'Annie: Abraxas... esse nome ainda ecoa aqui.',
          'Annie: Alguns o chamam de deus. Outros, de punição.',
        ],
        [
          'Annie: Johnathan... ele acreditou demais. E agora está em silêncio eterno como o resto.',
          'Ethan: Abraxas outra vez...',
          'Ethan: Todos falam desse nome como se fosse uma sombra viva.',
        ],
        [
          'Ethan: Parece que cheguei mais perto do que devia.',
          'Annie: Que os deuses antigos tenham piedade de nós.',
        ],
      ])
    );
    this.npcs.push(
      new NPC(this, 2554, 1010, 'npc-4', [
        [
          'Weverton: Você é novo por aqui, não é?!',
          'Weverton: Então escute bem... há algo que domina essa cidade.',
        ],
        [
          'Weverton: Uma seita... chamam de Abraxas.',
          'Weverton: Eles observam tudo. E não gostam de forasteiros curiosos.',
        ],
        ['Weverton: Tome cuidado... nem todos que sorriem aqui são humanos por completo.'],
      ])
    );
    this.npcs.push(
      new NPC(this, 3064, 4990, 'npc-5', [
        [
          'Helen: A seita pode ser vencida... mas não com força.',
          'Helen: Há um item... antigo. Escondido onde a névoa toca o chão.',
        ],
        [
          'Helen: Mike... ele também o procurava.',
          'Ethan: Mike também...?',
          'Ethan: Então ele realmente esteve aqui.',
        ],
        [
          'Ethan: O que você estava tentando me mostrar, amigo?',
          'Helen: Siga o caminho que ele deixou.',
        ],
      ])
    );

    // Colisão do player com os NPCs e NPCs com o cenário procedural
    this.physics.add.collider(this.player, this.npcs);
    this.physics.add.collider(this.npcs, this.worldColliders);

    // Inicializar Inventário e Itens (texturas pixel-art 100% procedurais)
    registerProceduralItemTextures(this);
    this.inventory = new Inventory(this);
    Object.assign(window, { inventario: this.inventory });
    this.items.push(new Item(this, 2500, 1250, 'Pedra', 'pedra'));
    this.items.push(new Item(this, 8500, 5400, 'Flor', 'flor'));
    this.items.push(new Item(this, 6030, 700, 'Cálice', 'calice'));
    this.items.push(new Item(this, 2300, 4400, 'Pena', 'pena'));
    this.items.push(new Item(this, 8560, 170, 'Relíquia', 'reliquia'));

    // Inicializar Puzzles
    this.puzzleManager = new PuzzleManager(this);

    // Inicializar Zonas de Evento (Cutscenes do mapa)
    this.eventZones = [
      {
        id: 'pousada',
        x: 6100,
        y: 2600,
        w: 200,
        h: 200,
        triggered: false,
        sequence: [
          {
            type: 'image',
            imageKey: 'cena-5',
            texts: [
              'Ethan: Estranho... não há ninguém aqui dentro.',
              'Ethan: É melhor eu me aproximar do balcão.',
            ],
          },
          {
            type: 'image',
            imageKey: 'cena-6',
            texts: [
              'Ethan: Um bilhete...? O que é isso?',
              "Ethan: 'Bem-vindo à Whisper Valley, Ethan... estávamos te esperando'.",
              'Ethan: Quem escreveu isso... e como sabia que eu viria?',
            ],
          },
        ],
      },
      {
        id: 'igreja',
        x: 5450,
        y: 900,
        w: 200,
        h: 200,
        triggered: false,
        sequence: [
          {
            type: 'image',
            imageKey: 'cena-7',
            texts: [
              'Ethan: Que lugar é esse...? Uma igreja...',
              'Ethan: Estranho... não parece uma igreja comum.',
              'Ethan: Esses símbolos... nunca vi nada assim. Tem algo de errado aqui.',
              'Ethan: Hmm... o que é isso? Há uma frase na frente...',
              'Ethan: Parece algum tipo de enigma...',
            ],
          },
        ],
      },
      {
        id: 'cemiterio',
        x: 2900,
        y: 200,
        w: 1100,
        h: 550,
        triggered: false,
        sequence: [
          {
            type: 'image',
            imageKey: 'cena-8',
            texts: [
              'Ethan: Não gosto do aspecto disto.',
              '(Observando o cemitério e a torre ao longe.)',
              'Ethan: Tem sete lápides. Quatro com nomes ilegíveis, e três...',
              'Ethan: ...estas estão completamente em branco.',
              'Ethan: Isto não foi um acidente.',
            ],
          },
        ],
      },
      {
        id: 'lago',
        x: 5400,
        y: 5500,
        w: 400,
        h: 200,
        triggered: false,
        sequence: [
          {
            type: 'image',
            imageKey: 'cena-9',
            texts: [
              'Ethan: A névoa está densa aqui.',
              'Ethan: Silêncio absoluto... não ouço nada.',
              'Ethan: O lago... parece um espelho negro, refletindo nada além da escuridão.',
            ],
          },
        ],
      },
      {
        id: 'ruinas',
        x: 10250,
        y: 3400,
        w: 600,
        h: 600,
        triggered: false,
        sequence: [
          {
            type: 'image',
            imageKey: 'cena-10',
            texts: [
              'Ethan: Mas o que é isso...? Ruínas em meio a este lugar... É de dar calafrios.',
              'Ethan: Essas estátuas... e os pedestais. Eles não parecem estar aqui por acaso.',
              'Ethan: Símbolos em cada um... Um de água, outro de folha ou broto, terra... e um tipo de espiral?',
              'Ethan: Devem ser indicações. Cada pedestal pede por um item específico que corresponda ao seu símbolo.',
              'Ethan: A chave para o que for que esteja aqui deve ser colocar os itens corretos em cada um deles. É o que eu tenho que fazer.',
            ],
          },
        ],
      },
    ];

    // Iniciar UI (que renderiza HUD, minimapa 1:1 e controles táteis mobile acima da câmera)
    this.scene.launch('UIScene');

    // Trilha sonora procedural do jogo (a música nativa fica restrita à intro/cenas iniciais)
    MusicManager.start();

    // Reexibe HUD e controles mobile quando retornar de uma cutscene de evento
    this.events.on(Phaser.Scenes.Events.RESUME, () => {
      MobileInputSystem.resetMovement();
      this.applyAdaptiveCamera(false);
      this.scene.get('UIScene')?.events.emit('set-hud-visible', true);
    });

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off('resize', this.handleResize, this);
      this.game.canvas?.removeEventListener('wheel', this.handleCanvasWheel);
      this.unsubZoomPreset?.();
      this.unsubZoomPreset = undefined;
      this.zoomTween?.stop();
      MobileInputSystem.resetMovement();
      MobileInputSystem.setInteractContext('none');
      this.scene.stop('UIScene');
    });

    // Finalizar o LoadingUI com a transição dramática e revelar a cena
    if (this.input.keyboard) this.input.keyboard.enabled = false;
    if (this.loadingUI) {
      this.loadingUI.finish().then(() => {
        this.loadingDone = true;
        if (this.input.keyboard) this.input.keyboard.enabled = true;
      });
    } else {
      this.loadingDone = true;
      if (this.input.keyboard) this.input.keyboard.enabled = true;
    }
  }

  private handleResize(): void {
    if (!this.cameras?.main || !this.worldMap) return;
    this.cameras.main.setBounds(0, 0, this.worldMap.width, this.worldMap.height);
    this.applyAdaptiveCamera(false);
  }

  private getZoomLimits(): { readonly min: number; readonly max: number } {
    const worldMinW = this.worldMap ? this.scale.width / this.worldMap.width : 0.45;
    const worldMinH = this.worldMap ? this.scale.height / this.worldMap.height : 0.45;
    const min = Math.max(0.45, worldMinW, worldMinH);
    const max = 2.1;
    return { min, max };
  }

  private handleCanvasWheel = (event: WheelEvent): void => {
    if (!this.loadingDone || !this.scene.isActive() || this.scene.isPaused()) return;
    if (this.isOverlayInteractionActive()) return;

    const uiScene = this.scene.get('UIScene') as { bigMinimapOpen?: boolean } | undefined;
    if (uiScene?.bigMinimapOpen) return;

    if (event.deltaY === 0) return;
    event.preventDefault();

    const profile = MobileInputSystem.getViewportProfile(this.scale.width, this.scale.height);
    const { min, max } = this.getZoomLimits();

    // Suporta tanto roda de mouse em passos quanto trackpads contínuos
    const normalizedDelta = Phaser.Math.Clamp(event.deltaY, -180, 180) / 120;
    const zoomStep = Math.pow(1.14, -normalizedDelta);
    const nextZoom = Phaser.Math.Clamp(
      profile.cameraZoom * this.userZoomFactor * zoomStep,
      min,
      max
    );

    this.userZoomFactor = nextZoom / Math.max(0.01, profile.cameraZoom);
    this.targetZoom = nextZoom;
    this.zoomTween?.stop();
    this.zoomTween = undefined;
  };

  /**
   * Adapta zoom, suavidade e enquadramento da câmera automaticamente para
   * Desktop, Mobile Retrato e Mobile Paisagem (com transição suave ao alternar o zoom).
   */
  private applyAdaptiveCamera(animate: boolean): void {
    const cam = this.cameras?.main;
    if (!cam || !this.player) return;

    const profile = MobileInputSystem.getViewportProfile(this.scale.width, this.scale.height);
    const { min, max } = this.getZoomLimits();
    const desiredZoom = Phaser.Math.Clamp(profile.cameraZoom * this.userZoomFactor, min, max);
    this.userZoomFactor = desiredZoom / Math.max(0.01, profile.cameraZoom);
    this.targetZoom = desiredZoom;

    cam.startFollow(this.player, true, profile.followLerp, profile.followLerp);
    cam.setFollowOffset(0, profile.followOffsetY);

    this.zoomTween?.stop();
    if (animate) {
      this.zoomTween = this.tweens.add({
        targets: cam,
        zoom: desiredZoom,
        duration: 220,
        ease: 'Sine.easeOut',
      });
    } else {
      cam.setZoom(desiredZoom);
    }
  }

  public getPlayer(): Player | undefined {
    return this.player;
  }

  public getMinimapSnapshot(): MinimapSnapshot | null {
    if (!this.worldMap || !this.player) return null;
    return {
      worldW: this.worldMap.width,
      worldH: this.worldMap.height,
      texW: this.worldMap.minimapTexW,
      texH: this.worldMap.minimapTexH,
      playerX: this.player.x,
      playerY: this.player.y,
      npcs: this.npcs,
      items: this.items,
    };
  }

  public isOverlayInteractionActive(): boolean {
    if (!this.loadingDone) return true;
    if (this.puzzleManager?.isAnyModalOpen()) return true;
    return this.npcs.some((npc) => npc.interagindo);
  }

  update(time: number, delta: number) {
    // Animações sutis do cenário procedural (ondulação do lago e deriva da névoa)
    this.worldMap.update(time);

    // Interpolação suave do zoom controlado pelo scroll do mouse
    const cam = this.cameras?.main;
    if (cam && !this.zoomTween?.isPlaying() && Math.abs(cam.zoom - this.targetZoom) > 0.0008) {
      const alpha = 1 - Math.exp(-Math.min(delta, 60) * 0.015);
      const nextZoom = Phaser.Math.Linear(cam.zoom, this.targetZoom, alpha);
      cam.setZoom(Math.abs(nextZoom - this.targetZoom) < 0.001 ? this.targetZoom : nextZoom);
    }

    if (!this.loadingDone) {
      this.player.setIdle();
      MobileInputSystem.endFrame();
      return;
    }

    // Se um puzzle modal está aberto, congelar player em idle
    if (this.puzzleManager.isAnyModalOpen()) {
      this.player.active = false;
      this.player.setIdle();
      MobileInputSystem.setInteractContext('none');
      MobileInputSystem.endFrame();
      return;
    }

    let interactingNPC = false;
    let nearAnyNPC = false;
    for (const npc of this.npcs) {
      npc.update(time, delta, this.player, this.interactKey);
      if (npc.interagindo) {
        interactingNPC = true;
      } else if (npc.isPlayerNear(this.player)) {
        nearAnyNPC = true;
      }
    }
    this.player.active = !interactingNPC;

    if (this.player.active) {
      this.player.update();
    } else {
      this.player.setIdle();
    }

    // Atualizar Puzzles
    this.puzzleManager.update(this.player, this.interactKey);

    // Atualizar Itens
    let nearAnyItem = false;
    for (const item of this.items) {
      item.update(this.player, this.interactKey, this.inventory);
      if (item.isPlayerNear(this.player)) {
        nearAnyItem = true;
      }
    }

    // Atualiza o contexto visual do botão de ação mobile
    if (interactingNPC) {
      MobileInputSystem.setInteractContext('advance', 'AVANÇAR');
    } else if (nearAnyNPC) {
      MobileInputSystem.setInteractContext('talk', 'FALAR');
    } else if (this.puzzleManager.isPlayerNearAnyPuzzle(this.player)) {
      MobileInputSystem.setInteractContext('inspect', 'EXAMINAR');
    } else if (nearAnyItem) {
      MobileInputSystem.setInteractContext('collect', 'COLETAR');
    } else {
      MobileInputSystem.setInteractContext('none', 'AÇÃO');
    }

    MobileInputSystem.endFrame();

    // Checar Zonas de Evento
    for (const zone of this.eventZones) {
      if (!zone.triggered) {
        const px = this.player.x;
        const py = this.player.y;
        if (px >= zone.x && px <= zone.x + zone.w && py >= zone.y && py <= zone.y + zone.h) {
          zone.triggered = true;
          MobileInputSystem.resetMovement();
          this.scene.get('UIScene')?.events.emit('set-hud-visible', false);
          this.scene.pause();
          this.scene.launch('CutsceneScene', {
            sequence: zone.sequence,
            isResume: true,
            nextScene: 'GameScene',
          });
          return;
        }
      }
    }

    // Checar condição de final de jogo
    if (this.puzzleManager.areAllCompleted()) {
      this.scene.stop('UIScene');
      this.scene.start('FinalScene', { inventory: this.inventory.itens });
    }
  }

  getSaveData(): SaveData {
    return {
      version: 1,
      timestamp: Date.now(),
      player: { x: this.player.x, y: this.player.y, hp: this.player.hp, maxHp: this.player.maxHp },
      inventory: { itens: [...this.inventory.itens] },
      items: this.items.map((item) => ({
        nome: item.nome,
        coletado: item.coletado,
        x: item.x,
        y: item.y,
        texture: item.texture.key,
      })),
      npcs: this.npcs.map((npc, i) => ({
        id: i,
        hasSpoken: npc.getHasSpoken(),
        sequenceIndex: npc.getSequenceIndex(),
        x: npc.x,
        y: npc.y,
        anchorX: npc.getAnchorX(),
        anchorY: npc.getAnchorY(),
      })),
      eventZones: this.eventZones.map((z) => ({ id: z.id, triggered: z.triggered })),
      puzzles: {
        cemeteryCompleted: this.puzzleManager.isCompleted(0),
        churchCompleted: this.puzzleManager.isCompleted(1),
        ruinsCompleted: this.puzzleManager.isCompleted(2),
        lakeCompleted: this.puzzleManager.isCompleted(3),
      },
    };
  }

  applySaveData(data: SaveData): void {
    this.player.setPosition(data.player.x, data.player.y);
    this.player.syncDepthAndShadow();
    this.player.hp = data.player.hp;
    this.player.maxHp = data.player.maxHp;
    this.inventory.itens = data.inventory.itens;

    for (const item of this.items) {
      const saved = data.items.find((si) => si.nome === item.nome);
      if (saved) {
        item.coletado = saved.coletado;
        item.setPosition(saved.x, saved.y);
        item.setDepth(Math.round(saved.y + 24));
        item.setVisible(!saved.coletado);
      }
    }

    for (let i = 0; i < this.npcs.length; i++) {
      const saved = data.npcs.find((sn) => sn.id === i);
      if (saved) {
        this.npcs[i].setHasSpoken(saved.hasSpoken);
        this.npcs[i].setSequenceIndex(saved.sequenceIndex);
        this.npcs[i].setPosition(saved.x, saved.y);
        this.npcs[i].setDepth(Math.round(saved.y));
      }
    }

    for (const zone of this.eventZones) {
      const saved = data.eventZones.find((sz) => sz.id === zone.id);
      if (saved) zone.triggered = saved.triggered;
    }

    this.puzzleManager.setCompleted(0, data.puzzles.cemeteryCompleted);
    this.puzzleManager.setCompleted(1, data.puzzles.churchCompleted);
    this.puzzleManager.setCompleted(2, data.puzzles.ruinsCompleted);
    this.puzzleManager.setCompleted(3, data.puzzles.lakeCompleted);
  }
}
