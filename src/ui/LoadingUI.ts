import Phaser from 'phaser';
import { gsap } from 'gsap';
import DOMUIComponent from './DOMUIComponent';

/**
 * Tela de transição/carregamento de Whisper Valley.
 * Como os assets são gerados proceduralmente em milissegundos, interpola o progresso
 * de forma fluida (0% → 100% em ~420 ms) e faz um fade-out curto e suave (~350 ms)
 * sem travar o jogador em pausas artificiais longas.
 */
export default class LoadingUI extends DOMUIComponent {
    private progressBar!: HTMLDivElement;
    private progressText!: HTMLDivElement;
    private statusText!: HTMLDivElement;

    private displayedProgress = 0;
    private targetProgress = 0;
    private rafId?: number;
    private finished = false;

    constructor(scene: Phaser.Scene) {
        super(scene, null, 'loading-ui-overlay');
        this.createUI();
        this.isVisible = true;
        this.container.classList.remove('hidden');
        this.container.style.opacity = '1';
    }

    private createUI(): void {
        this.container.className = 'absolute inset-0 flex flex-col items-center justify-center bg-black z-[100] overflow-hidden pointer-events-none';

        this.container.innerHTML = `
            <!-- Fundo de Neblina Sombria (Radial Gradient) -->
            <div class="absolute inset-0 bg-[radial-gradient(circle_at_center,_var(--tw-gradient-stops))] from-[#051a08] via-black to-black opacity-90 pointer-events-none"></div>

            <!-- Símbolo Cultista Central -->
            <div class="relative z-20 mb-10 flex flex-col items-center justify-center">
                <div class="w-28 h-28 sm:w-32 sm:h-32 rounded-full border border-green-900/40 flex items-center justify-center animate-spin-slow">
                    <div class="w-20 h-20 sm:w-24 sm:h-24 rounded-full border-2 border-green-700/30 flex items-center justify-center relative">
                        <div class="w-16 h-16 bg-green-900/20 blur-xl rounded-full absolute"></div>
                        <div class="w-0 h-0 border-l-[14px] border-l-transparent border-r-[14px] border-r-transparent border-b-[24px] border-b-green-800 opacity-70"></div>
                    </div>
                </div>
            </div>

            <!-- Informação de Carregamento -->
            <div class="relative z-20 flex flex-col items-center space-y-5 w-full max-w-md px-6 sm:px-8">
                <div id="loading-status" class="text-green-500 font-pixel text-xs sm:text-base tracking-[0.18em] uppercase text-center opacity-85">
                    ADENTRANDO A NEBLINA...
                </div>

                <div class="w-full h-1.5 bg-gray-900 rounded-full overflow-hidden border border-[#020803] relative">
                    <div id="loading-progress-bar" class="h-full bg-green-600 w-0 shadow-[0_0_10px_rgba(21,128,61,0.85)]"></div>
                </div>

                <div id="loading-percentage" class="text-green-700 font-mono text-xs tracking-widest opacity-70">
                    0%
                </div>
            </div>

            <div class="absolute bottom-6 left-6 text-[10px] font-mono text-green-900/40 tracking-tighter pointer-events-none">
                REC • // WHISPER_VALLEY_FILES_
            </div>
        `;

        this.progressBar = this.container.querySelector('#loading-progress-bar') as HTMLDivElement;
        this.progressText = this.container.querySelector('#loading-percentage') as HTMLDivElement;
        this.statusText = this.container.querySelector('#loading-status') as HTMLDivElement;
    }

    private renderProgress(value: number): void {
        const clamped = Math.max(0, Math.min(1, value));
        if (this.progressBar) this.progressBar.style.width = `${(clamped * 100).toFixed(1)}%`;
        if (this.progressText) this.progressText.innerText = `${Math.round(clamped * 100)}%`;

        if (!this.statusText) return;
        if (clamped >= 0.99) {
            this.statusText.innerText = 'BEM-VINDO.';
        } else if (clamped >= 0.65) {
            this.statusText.innerText = 'AS VOZES SE APROXIMAM...';
        } else if (clamped >= 0.32) {
            this.statusText.innerText = 'ATRAVESSANDO A FLORESTA...';
        } else {
            this.statusText.innerText = 'ADENTRANDO A NEBLINA...';
        }
    }

    public updateProgress(value: number): void {
        if (this.finished) return;
        // Limita a 92% durante o carregamento real para evitar salto instantâneo 0% → 100%
        this.targetProgress = Math.max(this.targetProgress, Math.min(0.92, value));
    }

    public async finish(): Promise<void> {
        if (this.finished) return;
        this.finished = true;
        this.targetProgress = 1;

        // Desliza suavemente até 100% mesmo quando o carregamento real durou poucos milissegundos
        const startVal = this.displayedProgress;
        const remaining = 1 - startVal;
        const sweepMs = remaining > 0.02 ? Math.max(220, Math.round(420 * remaining)) : 120;

        await new Promise<void>((resolve) => {
            const t0 = performance.now();
            const tick = (now: number) => {
                const k = Math.min(1, (now - t0) / sweepMs);
                // Ease-out cúbico para chegada natural em 100%
                const eased = 1 - Math.pow(1 - k, 3);
                this.displayedProgress = startVal + remaining * eased;
                this.renderProgress(this.displayedProgress);
                if (k < 1) {
                    this.rafId = requestAnimationFrame(tick);
                } else {
                    this.rafId = undefined;
                    this.renderProgress(1);
                    resolve();
                }
            };
            this.rafId = requestAnimationFrame(tick);
        });

        // Pausa breve para leitura de "BEM-VINDO."
        await new Promise((resolve) => setTimeout(resolve, 220));

        if (this.container && this.container.parentNode) {
            await new Promise<void>((resolve) => {
                gsap.killTweensOf(this.container);
                gsap.to(this.container, {
                    opacity: 0,
                    duration: 0.35,
                    ease: 'power2.out',
                    onComplete: () => {
                        this.destroy();
                        resolve();
                    },
                });
            });
        } else {
            this.destroy();
        }
    }

    public override destroy(): void {
        if (this.rafId !== undefined) {
            cancelAnimationFrame(this.rafId);
            this.rafId = undefined;
        }
        gsap.killTweensOf(this.container);
        super.destroy();
    }
}
