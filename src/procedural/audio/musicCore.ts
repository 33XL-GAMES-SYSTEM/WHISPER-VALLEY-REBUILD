import * as Tone from 'tone';

/**
 * Núcleo da música procedural de Whisper Valley.
 *
 * - `MusicBus`   : cadeia de masterização compartilhada (reverb enorme, eco escuro, compressor, limiter).
 * - `GenerativeTrack` : classe-base de uma faixa generativa. Cada faixa só descreve seus instrumentos
 *   (`build`) e o que acontece em cada compasso (`scheduleBar`); o agendamento com antecipação,
 *   fade, descarte de nós e variação aleatória ficam aqui.
 *
 * Nenhum arquivo de áudio é carregado: tudo é síntese em tempo real com Tone.js.
 */

// ───────────────────────────── utilidades musicais ─────────────────────────────

/** MIDI → Hz */
export const mtof = (midi: number): number => 440 * Math.pow(2, (midi - 69) / 12);

export type Rng = () => number;

/** PRNG determinístico (mulberry32) */
export function createRng(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const randRange = (rng: Rng, a: number, b: number): number => a + (b - a) * rng();
export const chance = (rng: Rng, p: number): boolean => rng() < p;
export function pick<T>(rng: Rng, arr: readonly T[]): T {
  return arr[Math.floor(rng() * arr.length) % arr.length];
}

// ───────────────────────────── barramento master ─────────────────────────────

export class MusicBus {
  readonly context: Tone.BaseContext;
  /** Entrada "seca" */
  readonly input: Tone.Gain;
  /** Envio para o reverb longo */
  readonly reverbIn: Tone.Gain;
  /** Envio para o eco escuro */
  readonly delayIn: Tone.Gain;
  /** Volume do usuário (0..1) */
  readonly master: Tone.Volume;
  /** Resolve quando a resposta ao impulso do reverb termina de ser gerada */
  readonly ready: Promise<void>;

  constructor() {
    this.context = Tone.getContext();

    const limiter = new Tone.Limiter(-2).toDestination();
    this.master = new Tone.Volume(Tone.gainToDb(0.7)).connect(limiter);
    const compressor = new Tone.Compressor({
      threshold: -26,
      ratio: 3,
      attack: 0.15,
      release: 0.5,
    }).connect(this.master);
    // Corta o brilho digital: tudo soa um pouco "abafado pela névoa"
    const fog = new Tone.Filter(7200, 'lowpass').connect(compressor);

    this.input = new Tone.Gain(1).connect(fog);

    const reverb = new Tone.Reverb({ decay: 11, preDelay: 0.06 });
    reverb.wet.value = 1;
    reverb.connect(fog);
    this.ready = reverb.ready;
    this.reverbIn = new Tone.Gain(1).connect(reverb);

    // Eco longo e escuro, cujas repetições também passam pelo reverb
    const delay = new Tone.FeedbackDelay({ delayTime: 0.78, feedback: 0.46, wet: 1 });
    const delayDark = new Tone.Filter(1500, 'lowpass');
    delay.connect(delayDark);
    delayDark.connect(fog);
    delayDark.connect(this.reverbIn);
    this.delayIn = new Tone.Gain(1).connect(delay);
  }

  setVolume(linear: number, rampSec = 0.4): void {
    this.master.volume.rampTo(Tone.gainToDb(Math.max(0.0001, Math.min(1, linear))), rampSec);
  }
}

let busInstance: MusicBus | undefined;

/** Retorna o barramento (recriado se o contexto de áudio do Tone mudou, ex.: render offline) */
export function getMusicBus(): MusicBus {
  if (!busInstance || busInstance.context !== Tone.getContext()) {
    busInstance = new MusicBus();
  }
  return busInstance;
}

// ───────────────────────────── contrato das faixas ─────────────────────────────

export interface ProceduralTrack {
  readonly id: string;
  readonly title: string;
  readonly mood: string;
  start(fadeInSec: number): void;
  stop(fadeOutSec: number): void;
  dispose(): void;
}

export interface SendLevels {
  /** Nível direto (padrão 1) */
  dry?: number;
  /** Nível enviado ao reverb */
  rev?: number;
  /** Nível enviado ao eco */
  dly?: number;
}

type Disposable = { dispose: () => unknown };

const LOOKAHEAD_SEC = 2.4;
const PUMP_MS = 250;

export abstract class GenerativeTrack implements ProceduralTrack {
  abstract readonly id: string;
  abstract readonly title: string;
  abstract readonly mood: string;
  /** Duração (s) de cada compasso/unidade harmônica */
  protected abstract readonly barSeconds: number;
  /** Ajuste fino de volume da faixa (dB) para equilibrar a sonoridade entre as faixas */
  protected readonly trimDb: number = 0;

  protected rng: Rng;
  protected bus!: MusicBus;

  private dryOut!: Tone.Gain;
  private revOut!: Tone.Gain;
  private dlyOut!: Tone.Gain;
  private readonly owned: Disposable[] = [];
  private timer?: ReturnType<typeof setInterval>;
  private disposeTimer?: ReturnType<typeof setTimeout>;
  private nextBarTime = 0;
  private barIndex = 0;
  private running = false;
  private built = false;
  private disposed = false;

  constructor(seed: number = Math.floor(Math.random() * 0xffffffff)) {
    this.rng = createRng(seed);
  }

  // ── a implementar nas faixas ──
  /** Cria instrumentos e efeitos (use `this.own` e `this.route`) */
  protected abstract build(): void;
  /** Agenda os eventos de um compasso a partir do tempo absoluto `t` */
  protected abstract scheduleBar(barIndex: number, t: number): void;
  /** Chamado ao iniciar (ex.: começar ruídos contínuos e LFOs) */
  protected onStart(): void {}

  // ── helpers para as faixas ──
  /** Registra um nó/instrumento para ser descartado junto com a faixa */
  protected own<T extends Disposable>(node: T): T {
    this.owned.push(node);
    return node;
  }

  /** Liga `node` às saídas da faixa com os níveis desejados */
  protected route(node: Tone.ToneAudioNode, levels: SendLevels = {}): void {
    const { dry = 1, rev = 0, dly = 0 } = levels;
    if (dry > 0) node.connect(this.own(new Tone.Gain(dry)).connect(this.dryOut));
    if (rev > 0) node.connect(this.own(new Tone.Gain(rev)).connect(this.revOut));
    if (dly > 0) node.connect(this.own(new Tone.Gain(dly)).connect(this.dlyOut));
  }

  // ── ciclo de vida ──
  start(fadeInSec = 6): void {
    if (this.running || this.disposed) return;
    this.setup(fadeInSec);
    this.running = true;
    this.onStart();
    this.nextBarTime = Tone.now() + 0.2;
    this.pump();
    this.timer = setInterval(() => this.pump(), PUMP_MS);
  }

  /** Renderização offline (testes): agenda `bars` compassos de uma vez, sem timers */
  primeOffline(bars: number): void {
    this.setup(0);
    this.running = true;
    this.onStart();
    let t = 0.1;
    for (let i = 0; i < bars; i++) {
      this.scheduleBar(i, t);
      t += this.barSeconds;
    }
  }

  private setup(fadeInSec: number): void {
    if (this.built) return;
    this.built = true;
    this.bus = getMusicBus();
    this.dryOut = this.own(new Tone.Gain(0)).connect(this.bus.input);
    this.revOut = this.own(new Tone.Gain(0)).connect(this.bus.reverbIn);
    this.dlyOut = this.own(new Tone.Gain(0)).connect(this.bus.delayIn);
    this.build();
    const target = Tone.dbToGain(this.trimDb);
    for (const g of [this.dryOut, this.revOut, this.dlyOut]) {
      if (fadeInSec > 0) g.gain.rampTo(target, fadeInSec);
      else g.gain.value = target;
    }
  }

  private pump(): void {
    if (!this.running) return;
    const now = Tone.now();
    // Aba em segundo plano / contexto suspenso: não empilha compassos atrasados
    if (this.nextBarTime < now - 0.5) this.nextBarTime = now + 0.1;
    while (this.nextBarTime < now + LOOKAHEAD_SEC) {
      this.scheduleBar(this.barIndex++, this.nextBarTime);
      this.nextBarTime += this.barSeconds;
    }
  }

  stop(fadeOutSec = 6): void {
    if (!this.running) {
      this.dispose();
      return;
    }
    this.running = false;
    if (this.timer) clearInterval(this.timer);
    this.timer = undefined;
    if (this.built) {
      for (const g of [this.dryOut, this.revOut, this.dlyOut]) g.gain.rampTo(0, fadeOutSec);
    }
    this.disposeTimer = setTimeout(() => this.dispose(), (fadeOutSec + 0.6) * 1000);
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.running = false;
    if (this.timer) clearInterval(this.timer);
    if (this.disposeTimer) clearTimeout(this.disposeTimer);
    this.timer = this.disposeTimer = undefined;
    // Descarta em ordem inversa (consumidores antes de fontes)
    for (const n of this.owned.reverse()) {
      try {
        n.dispose();
      } catch {
        /* nó já descartado / contexto encerrado */
      }
    }
    this.owned.length = 0;
  }
}
