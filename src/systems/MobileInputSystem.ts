import Phaser from 'phaser';

export type InteractContextType = 'none' | 'talk' | 'collect' | 'inspect' | 'advance';
export type MobileZoomPreset = 'auto' | 'close' | 'wide';

export interface ViewportProfile {
  readonly width: number;
  readonly height: number;
  readonly isTouchDevice: boolean;
  readonly isCompactViewport: boolean;
  readonly isPortrait: boolean;
  readonly showTouchControls: boolean;
  readonly cameraZoom: number;
  readonly followOffsetY: number;
  readonly followLerp: number;
}

export interface InteractContextState {
  readonly type: InteractContextType;
  readonly label: string;
}

type ContextListener = (state: InteractContextState) => void;
type ZoomListener = (preset: MobileZoomPreset) => void;

const ZOOM_MULTIPLIER: Record<MobileZoomPreset, number> = {
  auto: 1.0,
  close: 1.24,
  wide: 0.80,
};

const ZOOM_ORDER: readonly MobileZoomPreset[] = ['auto', 'close', 'wide'];

/**
 * Sistema central de entrada Mobile/Touch e Câmera Adaptativa para Whisper Valley.
 * Unifica o joystick analógico virtual, botão de interação contextual, toque em diálogos
 * e o cálculo responsivo de zoom/enquadramento da câmera em retrato, paisagem e desktop.
 */
class MobileInputManager {
  private moveX = 0;
  private moveY = 0;
  private interactQueued = false;
  private interactConsumedThisTick = false;

  private zoomPreset: MobileZoomPreset = 'auto';
  private interactContext: InteractContextState = { type: 'none', label: 'AÇÃO' };

  private contextListeners = new Set<ContextListener>();
  private zoomListeners = new Set<ZoomListener>();

  public isTouchCapable(): boolean {
    if (typeof window === 'undefined') return false;
    const coarsePointer =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(pointer: coarse)').matches;
    return 'ontouchstart' in window || navigator.maxTouchPoints > 0 || coarsePointer;
  }

  /**
   * Calcula o perfil de tela e parâmetros ideais de câmera para qualquer resolução/orientação.
   * - Desktop (>900px sem touch): zoom 1.0, lerp suave 0.05, sem controles na tela.
   * - Mobile Retrato (ex: 390x844): zoom ~0.52 para exibir casa inteira + ruas + NPCs ao redor de Ethan,
   *   com leve deslocamento vertical da câmera para posicionar Ethan acima da zona dos polegares.
   * - Mobile Paisagem (ex: 844x390): zoom ~0.62 para campo visual amplo sem espremer o cenário.
   */
  public getViewportProfile(width: number, height: number): ViewportProfile {
    const safeW = Math.max(240, width);
    const safeH = Math.max(240, height);
    const isTouchDevice = this.isTouchCapable();
    const isPortrait = safeH > safeW;
    const shortSide = Math.min(safeW, safeH);
    const isCompactViewport = safeW <= 900 || shortSide <= 620;
    const showTouchControls = isTouchDevice || isCompactViewport;

    // Zoom adaptativo contínuo (mantém 1.0 em desktop >= 900x640)
    const widthFit = safeW / 760;
    const heightFit = safeH / 630;
    const baseZoom = Phaser.Math.Clamp(Math.min(widthFit, heightFit), 0.48, 1.0);

    const presetMult = showTouchControls ? ZOOM_MULTIPLIER[this.zoomPreset] : 1.0;
    const cameraZoom = Number(Phaser.Math.Clamp(baseZoom * presetMult, 0.42, 1.15).toFixed(3));

    // Em retrato mobile, eleva levemente o enquadramento para Ethan não ficar atrás do joystick/botões
    const followOffsetY =
      showTouchControls && isPortrait ? Math.round((safeH * 0.065) / cameraZoom) : 0;

    // Follow um pouco mais ágil em telas menores para Ethan nunca encostar na borda ao virar
    const followLerp = showTouchControls ? 0.10 : 0.05;

    return {
      width: safeW,
      height: safeH,
      isTouchDevice,
      isCompactViewport,
      isPortrait,
      showTouchControls,
      cameraZoom,
      followOffsetY,
      followLerp,
    };
  }

  /**
   * Atualiza o vetor analógico do joystick virtual (-1..1 em cada eixo).
   */
  public setMoveVector(x: number, y: number): void {
    const mag = Math.hypot(x, y);
    if (mag < 0.12) {
      this.moveX = 0;
      this.moveY = 0;
      return;
    }
    const clampedMag = Math.min(1, mag);
    this.moveX = (x / mag) * clampedMag;
    this.moveY = (y / mag) * clampedMag;
  }

  public resetMovement(): void {
    this.moveX = 0;
    this.moveY = 0;
  }

  public getMoveVector(): { readonly x: number; readonly y: number } {
    return { x: this.moveX, y: this.moveY };
  }

  /**
   * Dispara uma interação equivalente à tecla E (consumida no próximo tick do GameScene).
   */
  public triggerInteract(): void {
    this.interactQueued = true;
  }

  /**
   * Verifica se E foi pressionado ou se o botão de ação/toque mobile foi acionado neste frame.
   * Garante consumo único por frame para não disparar dois objetos ao mesmo tempo.
   */
  public consumeInteract(interactKey?: Phaser.Input.Keyboard.Key): boolean {
    if (this.interactConsumedThisTick) return false;
    const keyHit = interactKey ? Phaser.Input.Keyboard.JustDown(interactKey) : false;
    if (keyHit || this.interactQueued) {
      this.interactQueued = false;
      this.interactConsumedThisTick = true;
      return true;
    }
    return false;
  }

  /**
   * Deve ser chamado ao final de cada frame do GameScene para liberar o estado de consumo do frame.
   */
  public endFrame(): void {
    this.interactConsumedThisTick = false;
    this.interactQueued = false;
  }

  public setInteractContext(type: InteractContextType, label?: string): void {
    const resolvedLabel =
      label ??
      (type === 'talk'
        ? 'FALAR'
        : type === 'collect'
          ? 'COLETAR'
          : type === 'inspect'
            ? 'EXAMINAR'
            : type === 'advance'
              ? 'AVANÇAR'
              : 'AÇÃO');

    if (
      this.interactContext.type === type &&
      this.interactContext.label === resolvedLabel
    ) {
      return;
    }

    this.interactContext = { type, label: resolvedLabel };
    this.contextListeners.forEach((cb) => cb(this.interactContext));
  }

  public getInteractContext(): InteractContextState {
    return this.interactContext;
  }

  public onInteractContextChange(cb: ContextListener): () => void {
    this.contextListeners.add(cb);
    cb(this.interactContext);
    return () => {
      this.contextListeners.delete(cb);
    };
  }

  public getZoomPreset(): MobileZoomPreset {
    return this.zoomPreset;
  }

  public cycleZoomPreset(): MobileZoomPreset {
    const idx = ZOOM_ORDER.indexOf(this.zoomPreset);
    this.zoomPreset = ZOOM_ORDER[(idx + 1) % ZOOM_ORDER.length];
    this.zoomListeners.forEach((cb) => cb(this.zoomPreset));
    return this.zoomPreset;
  }

  public onZoomPresetChange(cb: ZoomListener): () => void {
    this.zoomListeners.add(cb);
    cb(this.zoomPreset);
    return () => {
      this.zoomListeners.delete(cb);
    };
  }
}

export const MobileInputSystem = new MobileInputManager();
