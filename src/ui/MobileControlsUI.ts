import UISoundManager from '../systems/UISoundManager';
import {
  InteractContextState,
  InteractContextType,
  MobileInputSystem,
  MobileZoomPreset,
} from '../systems/MobileInputSystem';

const ACTION_ICONS: Record<InteractContextType, string> = {
  none: `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/></svg>`,
  talk: `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/></svg>`,
  collect: `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l2.6 5.3 5.9.9-4.3 4.2 1 5.9L12 16.5l-5.2 2.8 1-5.9-4.3-4.2 5.9-.9L12 3z"/></svg>`,
  inspect: `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z"/><circle cx="12" cy="12" r="3"/></svg>`,
  advance: `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="9 6 15 12 9 18"/></svg>`,
};

const ZOOM_LABELS: Record<MobileZoomPreset, string> = {
  auto: 'AUTO',
  close: 'PERTO',
  wide: 'AMPLO',
};

/**
 * Controles táteis de Whisper Valley para dispositivos móveis e telas compactas:
 * - Joystick analógico virtual multi-touch na zona do polegar esquerdo
 * - Botão contextual de Ação/Interação (>= 72px) na zona do polegar direito
 * - Botão compacto de ajuste rápido de Câmera (AUTO / PERTO / AMPLO)
 */
export default class MobileControlsUI {
  private root: HTMLDivElement;
  private joyZone!: HTMLDivElement;
  private joyBase!: HTMLDivElement;
  private joyKnob!: HTMLDivElement;
  private actionBtn!: HTMLButtonElement;
  private actionIconEl!: HTMLSpanElement;
  private actionLabelEl!: HTMLSpanElement;
  private zoomBtn!: HTMLButtonElement;
  private zoomLabelEl!: HTMLSpanElement;

  private activePointerId: number | null = null;
  private joyCenterX = 0;
  private joyCenterY = 0;
  private joyMaxRadius = 40;
  private suppressed = false;

  private unsubContext?: () => void;
  private unsubZoom?: () => void;
  private resizeHandler: () => void;
  private blurHandler: () => void;

  constructor() {
    const existing = document.getElementById('mobile-controls-overlay');
    if (existing?.parentNode) existing.parentNode.removeChild(existing);

    this.root = document.createElement('div');
    this.root.id = 'mobile-controls-overlay';
    this.root.className = 'mobile-controls-root';
    this.buildDOM();

    const parent = document.getElementById('app') || document.body;
    parent.appendChild(this.root);

    this.bindJoystickEvents();
    this.bindActionEvents();

    this.unsubContext = MobileInputSystem.onInteractContextChange((ctx) => {
      this.applyActionContext(ctx);
    });
    this.unsubZoom = MobileInputSystem.onZoomPresetChange((preset) => {
      this.applyZoomPreset(preset);
    });

    this.resizeHandler = () => this.syncVisibilityAndLayout();
    this.blurHandler = () => this.releaseJoystick();

    window.addEventListener('resize', this.resizeHandler);
    window.addEventListener('orientationchange', this.resizeHandler);
    window.addEventListener('blur', this.blurHandler);

    this.syncVisibilityAndLayout();
  }

  private buildDOM(): void {
    this.root.innerHTML = `
      <div class="mc-left-cluster">
        <div id="mc-joy-zone" class="mc-joy-zone" role="slider" aria-label="Controle direcional">
          <div id="mc-joy-base" class="mc-joy-base">
            <span class="mc-dir mc-dir-up" aria-hidden="true"></span>
            <span class="mc-dir mc-dir-down" aria-hidden="true"></span>
            <span class="mc-dir mc-dir-left" aria-hidden="true"></span>
            <span class="mc-dir mc-dir-right" aria-hidden="true"></span>
            <div id="mc-joy-knob" class="mc-joy-knob"></div>
          </div>
        </div>
      </div>

      <div class="mc-right-cluster">
        <button id="mc-zoom-btn" type="button" class="mc-zoom-btn" aria-label="Ajustar zoom da câmera">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <circle cx="11" cy="11" r="7"/>
            <line x1="21" y1="21" x2="16.65" y2="16.65"/>
            <line x1="11" y1="8" x2="11" y2="14"/>
            <line x1="8" y1="11" x2="14" y2="11"/>
          </svg>
          <span id="mc-zoom-label" class="mc-zoom-label">AUTO</span>
        </button>

        <button id="mc-action-btn" type="button" class="mc-action-btn" aria-label="Interagir">
          <span id="mc-action-icon" class="mc-action-icon"></span>
          <span id="mc-action-label" class="mc-action-label">AÇÃO</span>
        </button>
      </div>
    `;

    this.joyZone = this.root.querySelector('#mc-joy-zone') as HTMLDivElement;
    this.joyBase = this.root.querySelector('#mc-joy-base') as HTMLDivElement;
    this.joyKnob = this.root.querySelector('#mc-joy-knob') as HTMLDivElement;
    this.actionBtn = this.root.querySelector('#mc-action-btn') as HTMLButtonElement;
    this.actionIconEl = this.root.querySelector('#mc-action-icon') as HTMLSpanElement;
    this.actionLabelEl = this.root.querySelector('#mc-action-label') as HTMLSpanElement;
    this.zoomBtn = this.root.querySelector('#mc-zoom-btn') as HTMLButtonElement;
    this.zoomLabelEl = this.root.querySelector('#mc-zoom-label') as HTMLSpanElement;
  }

  private bindJoystickEvents(): void {
    const onPointerDown = (e: PointerEvent) => {
      if (this.activePointerId !== null) return;
      e.preventDefault();
      e.stopPropagation();

      this.activePointerId = e.pointerId;
      try {
        this.joyZone.setPointerCapture(e.pointerId);
      } catch {
        // Ignora se o navegador não permitir captura neste ponteiro
      }

      const rect = this.joyBase.getBoundingClientRect();
      this.joyCenterX = rect.left + rect.width / 2;
      this.joyCenterY = rect.top + rect.height / 2;
      this.joyMaxRadius = Math.max(28, rect.width * 0.36);

      this.joyBase.classList.add('is-active');
      this.updateJoystickFromPoint(e.clientX, e.clientY);
    };

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerId !== this.activePointerId) return;
      e.preventDefault();
      this.updateJoystickFromPoint(e.clientX, e.clientY);
    };

    const onPointerUp = (e: PointerEvent) => {
      if (e.pointerId !== this.activePointerId) return;
      e.preventDefault();
      this.releaseJoystick();
    };

    this.joyZone.addEventListener('pointerdown', onPointerDown, { passive: false });
    this.joyZone.addEventListener('pointermove', onPointerMove, { passive: false });
    this.joyZone.addEventListener('pointerup', onPointerUp, { passive: false });
    this.joyZone.addEventListener('pointercancel', onPointerUp, { passive: false });
    this.joyZone.addEventListener('lostpointercapture', () => this.releaseJoystick());
  }

  private updateJoystickFromPoint(clientX: number, clientY: number): void {
    const dx = clientX - this.joyCenterX;
    const dy = clientY - this.joyCenterY;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(dist, this.joyMaxRadius);
    const angle = Math.atan2(dy, dx);

    const knobX = Math.cos(angle) * clamped;
    const knobY = Math.sin(angle) * clamped;

    this.joyKnob.style.transform = `translate3d(${knobX.toFixed(1)}px, ${knobY.toFixed(1)}px, 0)`;

    const normX = knobX / this.joyMaxRadius;
    const normY = knobY / this.joyMaxRadius;
    MobileInputSystem.setMoveVector(normX, normY);
  }

  private releaseJoystick(): void {
    this.activePointerId = null;
    this.joyBase.classList.remove('is-active');
    this.joyKnob.style.transform = 'translate3d(0px, 0px, 0px)';
    MobileInputSystem.resetMovement();
  }

  private bindActionEvents(): void {
    this.actionBtn.addEventListener(
      'pointerdown',
      (e: PointerEvent) => {
        e.preventDefault();
        e.stopPropagation();
        this.actionBtn.classList.add('is-pressed');
        MobileInputSystem.triggerInteract();
      },
      { passive: false }
    );

    const clearPress = () => this.actionBtn.classList.remove('is-pressed');
    this.actionBtn.addEventListener('pointerup', clearPress);
    this.actionBtn.addEventListener('pointercancel', clearPress);
    this.actionBtn.addEventListener('pointerleave', clearPress);

    this.zoomBtn.addEventListener(
      'pointerdown',
      (e: PointerEvent) => {
        e.preventDefault();
        e.stopPropagation();
        UISoundManager.playSelect();
        MobileInputSystem.cycleZoomPreset();
      },
      { passive: false }
    );
  }

  private applyActionContext(ctx: InteractContextState): void {
    this.actionIconEl.innerHTML = ACTION_ICONS[ctx.type];
    this.actionLabelEl.textContent = ctx.label;
    this.actionBtn.classList.toggle('has-context', ctx.type !== 'none');
  }

  private applyZoomPreset(preset: MobileZoomPreset): void {
    this.zoomLabelEl.textContent = ZOOM_LABELS[preset];
  }

  public setSuppressed(suppressed: boolean): void {
    if (this.suppressed === suppressed) return;
    this.suppressed = suppressed;
    if (suppressed) {
      this.releaseJoystick();
    }
    this.syncVisibilityAndLayout();
  }

  public syncVisibilityAndLayout(): void {
    const profile = MobileInputSystem.getViewportProfile(window.innerWidth, window.innerHeight);
    const shouldShow = profile.showTouchControls && !this.suppressed;

    this.root.style.display = shouldShow ? 'flex' : 'none';
    this.root.classList.toggle('is-landscape', !profile.isPortrait);
    this.root.classList.toggle('is-portrait', profile.isPortrait);

    if (!shouldShow && this.activePointerId !== null) {
      this.releaseJoystick();
    }
  }

  public destroy(): void {
    this.releaseJoystick();
    this.unsubContext?.();
    this.unsubZoom?.();
    window.removeEventListener('resize', this.resizeHandler);
    window.removeEventListener('orientationchange', this.resizeHandler);
    window.removeEventListener('blur', this.blurHandler);
    if (this.root.parentNode) {
      this.root.parentNode.removeChild(this.root);
    }
  }
}
