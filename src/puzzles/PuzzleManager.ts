import Phaser from 'phaser';
import Player from '../entities/Player';
import UISoundManager from '../systems/UISoundManager';
import { CemeteryPuzzle } from './cemeteryPuzzle';
import { ChurchPuzzle } from './churchPuzzle';
import { LakePuzzle } from './lakePuzzle';
import { RuinsPuzzle } from './ruinsPuzzle';
import { MAP_DEPTH } from '../procedural/map/worldConfig';
import { MobileInputSystem } from '../systems/MobileInputSystem';
import { getChurchSymbolDataUrls } from '../procedural/puzzleSymbolsGenerator';

interface IPuzzle {
  isCompleted: () => boolean;
  playerInArea: (player: Player, map: unknown) => boolean;
  isModalOpen?: () => boolean;
  showModal: () => void;
  forceComplete?: () => void;
}

export default class PuzzleManager {
  private scene: Phaser.Scene;
  private promptText: Phaser.GameObjects.Text;

  private puzzles = [
    { name: 'Cemetery', obj: CemeteryPuzzle },
    { name: 'Church', obj: ChurchPuzzle },
    { name: 'Ruins', obj: RuinsPuzzle },
    { name: 'Lake', obj: LakePuzzle },
  ];
  private completedStates: boolean[] = [false, false, false, false];

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
    CemeteryPuzzle.init({ x: 2900, y: 200, w: 1100, h: 600 });
    ChurchPuzzle.init({
      x: 5450,
      y: 800,
      w: 300,
      h: 300,
      orientationVisible: false,
      symbols: getChurchSymbolDataUrls(),
      correctSequence: [1, 3, 0, 2],
    });
    RuinsPuzzle.init({ x: 10250, y: 3373, w: 600, h: 600 });
    LakePuzzle.init({ x: 5440, y: 5470, w: 400, h: 200 });

    this.promptText = scene.add
      .text(0, 0, 'E para interagir', {
        font: '20px monospace',
        color: '#ffffff',
        backgroundColor: '#000000aa',
        padding: { x: 8, y: 4 },
      })
      .setOrigin(0.5)
      .setVisible(false)
      .setDepth(MAP_DEPTH.PROMPT);
  }

  public isPlayerNearAnyPuzzle(player: Player): boolean {
    for (const p of this.puzzles) {
      if (!p.obj.isCompleted() && p.obj.playerInArea(player, null)) {
        return true;
      }
    }
    return false;
  }

  update(player: Player, interactKey?: Phaser.Input.Keyboard.Key) {
    let nearPuzzle = false;
    let activePuzzleObj: IPuzzle | null = null;

    for (const p of this.puzzles) {
      if (!p.obj.isCompleted() && p.obj.playerInArea(player, null)) {
        nearPuzzle = true;
        activePuzzleObj = p.obj;
        this.promptText.setPosition(player.x, player.y - 72);
        break;
      }
    }

    if (nearPuzzle && !activePuzzleObj!.isModalOpen?.()) {
      const profile = MobileInputSystem.getViewportProfile(
        this.scene.scale.width,
        this.scene.scale.height
      );
      const label = profile.showTouchControls ? 'EXAMINAR' : 'E para interagir';
      if (this.promptText.text !== label) {
        this.promptText.setText(label);
      }
      const promptScale = Math.min(1.45, 1 / Math.max(0.65, this.scene.cameras.main.zoom));
      this.promptText.setScale(promptScale);
      this.promptText.setVisible(true);

      if (MobileInputSystem.consumeInteract(interactKey)) {
        UISoundManager.playOpen();
        MobileInputSystem.resetMovement();
        activePuzzleObj!.showModal();
      }
    } else {
      this.promptText.setVisible(false);
    }

    for (let i = 0; i < this.puzzles.length; i++) {
      const isCompletedNow = this.puzzles[i].obj.isCompleted();
      if (isCompletedNow && !this.completedStates[i]) {
        this.completedStates[i] = true;
        UISoundManager.playSuccess();
      }
    }
  }

  isAnyModalOpen(): boolean {
    for (const p of this.puzzles) {
      if ((p.obj as unknown as IPuzzle).isModalOpen?.()) return true;
    }
    return (
      document.getElementById('cemetery-puzzle-modal')?.style.visibility === 'visible' ||
      document.getElementById('church-puzzle-modal')?.style.display === 'flex' ||
      document.getElementById('ruins-puzzle-modal')?.style.display === 'flex' ||
      document.getElementById('lake-puzzle-modal')?.style.display === 'flex'
    );
  }

  isCompleted(index: number): boolean {
    return this.puzzles[index]?.obj.isCompleted() ?? false;
  }

  setCompleted(index: number, value: boolean): void {
    if (value) {
      this.puzzles[index]?.obj.forceComplete?.();
      this.completedStates[index] = true;
    }
  }

  areAllCompleted(): boolean {
    return this.puzzles.every((p) => p.obj.isCompleted());
  }
}
