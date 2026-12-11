import * as Tone from 'tone';
import { EXACT_PIER } from '../map/data/lakeData';
import { EXACT_RUINS_ALTAR } from '../map/data/ruinsData';
import { TEMPLE_PLACEMENT } from '../map/data/templeData';

/**
 * Passos do Ethan 100% procedurais (zero arquivo de áudio).
 *
 * Cada passo é sintetizado na hora a partir de três camadas:
 *  - `thud`   : o peso do corpo/bota (MembraneSynth grave com queda de pitch)
 *  - `crunch` : o material sob a bota (ruído filtrado: folhas/terra, madeira oca ou pedra seca)
 *  - `grit`   : micro-estalos de cascalho/gravetos (rajadas curtíssimas de ruído agudo)
 *
 * Cada passo varia aleatoriamente em ganho, tom e filtro, e alterna o pé esquerdo/direito
 * com um leve deslocamento estéreo — assim nunca soa como o mesmo sample repetido.
 */

export type FootstepSurface = 'earth' | 'wood' | 'stone';

interface SurfaceProfile {
  /** Frequência (Hz) do "baque" do corpo — sorteada entre min e max */
  thudHz: [number, number];
  thudDecay: number;
  thudOctaves: number;
  thudGain: number;
  /** Banda do ruído principal */
  crunchHz: [number, number];
  crunchQ: number;
  crunchDecay: number;
  crunchGain: number;
  crunchNoise: 'white' | 'pink' | 'brown';
  /** Número de micro-estalos (mín, máx), brilho e ganho */
  gritCount: [number, number];
  gritHz: number;
  gritGain: number;
}

const PROFILES: Record<FootstepSurface, SurfaceProfile> = {
  // Terra batida + folhas secas + grama úmida
  earth: {
    thudHz: [62, 84],
    thudDecay: 0.12,
    thudOctaves: 2.2,
    thudGain: 0.9,
    crunchHz: [700, 1250],
    crunchQ: 0.9,
    crunchDecay: 0.13,
    crunchGain: 0.75,
    crunchNoise: 'pink',
    gritCount: [1, 4],
    gritHz: 4200,
    gritGain: 0.32,
  },
  // Deck do píer: toc oco de madeira velha
  wood: {
    thudHz: [118, 150],
    thudDecay: 0.19,
    thudOctaves: 1.3,
    thudGain: 1.0,
    crunchHz: [520, 760],
    crunchQ: 3.2,
    crunchDecay: 0.09,
    crunchGain: 0.6,
    crunchNoise: 'pink',
    gritCount: [0, 1],
    gritHz: 2600,
    gritGain: 0.18,
  },
  // Ruínas e templo: batida seca e estalo de pedra
  stone: {
    thudHz: [88, 108],
    thudDecay: 0.075,
    thudOctaves: 1.6,
    thudGain: 0.7,
    crunchHz: [2100, 3100],
    crunchQ: 1.6,
    crunchDecay: 0.05,
    crunchGain: 0.7,
    crunchNoise: 'white',
    gritCount: [1, 3],
    gritHz: 5600,
    gritGain: 0.26,
  },
};

const MIN_STEP_INTERVAL_MS = 110;

export class ProceduralFootsteps {
  private thud?: Tone.MembraneSynth;
  private thudFilter?: Tone.Filter;
  private crunch?: Tone.NoiseSynth;
  private crunchFilter?: Tone.Filter;
  private grit?: Tone.NoiseSynth;
  private gritFilter?: Tone.Filter;
  private panner?: Tone.Panner;
  private out?: Tone.Volume;
  private foot = 0;
  private lastStepMs = 0;
  private disposed = false;

  /** Volume geral dos passos, em dB */
  constructor(private readonly volumeDb = -16) {}

  private build(): void {
    this.out = new Tone.Volume(this.volumeDb).toDestination();
    this.panner = new Tone.Panner(0).connect(this.out);

    this.thudFilter = new Tone.Filter(260, 'lowpass').connect(this.panner);
    this.thud = new Tone.MembraneSynth({
      pitchDecay: 0.035,
      octaves: 2.2,
      oscillator: { type: 'sine' },
      envelope: { attack: 0.002, decay: 0.12, sustain: 0, release: 0.05 },
    }).connect(this.thudFilter);

    this.crunchFilter = new Tone.Filter(900, 'bandpass').connect(this.panner);
    this.crunchFilter.Q.value = 0.9;
    this.crunch = new Tone.NoiseSynth({
      noise: { type: 'pink' },
      envelope: { attack: 0.003, decay: 0.13, sustain: 0, release: 0.04 },
    }).connect(this.crunchFilter);

    this.gritFilter = new Tone.Filter(4200, 'highpass').connect(this.panner);
    this.grit = new Tone.NoiseSynth({
      noise: { type: 'white' },
      envelope: { attack: 0.001, decay: 0.012, sustain: 0, release: 0.005 },
    }).connect(this.gritFilter);
  }

  /**
   * Dispara um único passo. Chame no frame de contato do pé com o chão.
   * Ignora silenciosamente se o contexto de áudio ainda não foi liberado pelo navegador.
   */
  public step(surface: FootstepSurface = 'earth', intensity = 1, when?: number): void {
    if (this.disposed) return;

    const nowMs = performance.now();
    if (nowMs - this.lastStepMs < MIN_STEP_INTERVAL_MS) return;
    this.lastStepMs = nowMs;

    if (Tone.getContext().state !== 'running') {
      Tone.start().catch(() => undefined);
      return;
    }

    if (!this.thud) this.build();
    const { thud, thudFilter, crunch, crunchFilter, grit, gritFilter, panner } = this;
    if (!thud || !thudFilter || !crunch || !crunchFilter || !grit || !gritFilter || !panner) return;

    const p = PROFILES[surface];
    const t = when ?? Tone.now();
    const rand = Math.random;
    const range = (a: number, b: number): number => a + (b - a) * rand();

    // Alterna pé esquerdo/direito com um leve deslocamento estéreo
    this.foot ^= 1;
    panner.pan.setValueAtTime((this.foot ? 1 : -1) * range(0.08, 0.2), t);

    // Variação natural de peso: ora um passo firme, ora um passo mais leve
    const weight = intensity * range(0.72, 1.0);

    // 1) Baque do corpo
    thud.octaves = p.thudOctaves;
    thud.envelope.decay = p.thudDecay * range(0.9, 1.15);
    thudFilter.frequency.setValueAtTime(p.thudHz[1] * 3.2, t);
    thud.triggerAttackRelease(range(p.thudHz[0], p.thudHz[1]), 0.05, t, p.thudGain * weight);

    // 2) Material sob a bota
    crunch.noise.type = p.crunchNoise;
    crunch.envelope.decay = p.crunchDecay * range(0.85, 1.2);
    crunchFilter.Q.setValueAtTime(p.crunchQ, t);
    const crunchHz = range(p.crunchHz[0], p.crunchHz[1]);
    crunchFilter.frequency.setValueAtTime(crunchHz, t);
    // O ruído "desliza" para baixo no fim: soa como folhas/cascalho se acomodando
    crunchFilter.frequency.exponentialRampToValueAtTime(crunchHz * 0.62, t + p.crunchDecay);
    crunch.triggerAttackRelease(p.crunchDecay * 0.6, t, p.crunchGain * weight);

    // 3) Micro-estalos (gravetos, cascalho, grãos de areia)
    const gritCount = Math.round(range(p.gritCount[0], p.gritCount[1]));
    gritFilter.frequency.setValueAtTime(p.gritHz * range(0.8, 1.25), t);
    // (NoiseSynth é monofônico: os estalos precisam ser agendados em ordem cronológica)
    let gritAt = t + 0.004;
    for (let i = 0; i < gritCount; i++) {
      gritAt += 0.012 + rand() * 0.02;
      grit.triggerAttackRelease(0.008, gritAt, p.gritGain * weight * range(0.4, 1));
    }
  }

  public dispose(): void {
    this.disposed = true;
    const nodes: Array<{ dispose: () => unknown } | undefined> = [
      this.thud,
      this.thudFilter,
      this.crunch,
      this.crunchFilter,
      this.grit,
      this.gritFilter,
      this.panner,
      this.out,
    ];
    for (const n of nodes) {
      try {
        n?.dispose();
      } catch {
        /* contexto já encerrado */
      }
    }
    this.thud = this.thudFilter = undefined;
    this.crunch = this.crunchFilter = undefined;
    this.grit = this.gritFilter = undefined;
    this.panner = this.out = undefined;
  }
}

// ───────────────────────── Detecção de superfície por posição no mundo ─────────────────────────

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

const inRect = (r: Rect, px: number, py: number, pad = 0): boolean =>
  px >= r.x - pad && px <= r.x + r.w + pad && py >= r.y - pad && py <= r.y + r.h + pad;

/**
 * Retorna o tipo de piso sob os pés do Ethan (coordenadas de mundo da linha dos pés).
 * Píer = madeira oca; altar das ruínas e templo = pedra; resto = terra/folhas.
 */
export function footstepSurfaceAt(footX: number, footY: number): FootstepSurface {
  if (inRect(EXACT_PIER, footX, footY)) return 'wood';
  if (inRect(EXACT_RUINS_ALTAR, footX, footY, 140)) return 'stone';
  if (inRect(TEMPLE_PLACEMENT, footX, footY, 60)) return 'stone';
  return 'earth';
}
