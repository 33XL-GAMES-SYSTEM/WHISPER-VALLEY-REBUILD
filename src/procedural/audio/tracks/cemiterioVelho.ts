import * as Tone from 'tone';
import { GenerativeTrack, chance, mtof, pick, randRange } from '../musicCore';

/**
 * FAIXA 3 — "Cemitério Velho"
 * Mi frígio. Cordas graves roçando semitons (Mi/Fá), um coro fantasma vogalizado sussurrando
 * muito alto no escuro, o coração do vale batendo devagar sob a terra e um sino fúnebre
 * que toca de longe sem que ninguém o toque. É a faixa mais sombria.
 */

interface Chord {
  strings: number[];
  /** Notas possíveis para o coro fantasma */
  choir: number[];
  toll: number;
}

const CHORDS: Chord[] = [
  { strings: [40, 47, 52, 55], choir: [64, 67, 71], toll: 52 }, // Em
  { strings: [41, 48, 53, 57], choir: [65, 69, 72], toll: 53 }, // F (♭II) — roça com o Mi
  { strings: [40, 46, 52, 59], choir: [64, 70, 71], toll: 46 }, // Em com tritono (Sib)
  { strings: [36, 48, 55, 59], choir: [67, 71, 72], toll: 48 }, // Dó maj7
];

export class CemiterioVelhoTrack extends GenerativeTrack {
  readonly id = 'cemiterio-velho';
  readonly title = 'Cemitério Velho';
  readonly mood = 'sombria · fúnebre';
  protected readonly barSeconds = 10;
  protected readonly trimDb = 5;

  private strings!: Tone.PolySynth;
  private choir!: Tone.PolySynth;
  private heart!: Tone.MembraneSynth;
  private toll!: Tone.FMSynth;
  private rustle!: Tone.Noise;
  private rustleGain!: Tone.Gain;
  private lfos: Tone.LFO[] = [];

  protected build(): void {
    // Cordas graves ásperas
    const stringsFilter = this.own(new Tone.Filter(430, 'lowpass', -24));
    stringsFilter.Q.value = 2.2;
    this.strings = this.own(
      new Tone.PolySynth(Tone.Synth, {
        oscillator: { type: 'fatsawtooth', count: 3, spread: 22 },
        envelope: { attack: 4, decay: 2, sustain: 0.85, release: 5.5 },
        volume: -25,
      })
    );
    this.strings.maxPolyphony = 14;
    this.strings.connect(stringsFilter);
    this.route(stringsFilter, { dry: 0.95, rev: 0.5 });
    const sLfo = this.own(new Tone.LFO({ frequency: 0.06, min: 260, max: 760, type: 'sine' }));
    sLfo.connect(stringsFilter.frequency);
    this.lfos.push(sLfo);

    // Coro fantasma: serra → vibrato → dois formantes em paralelo (vogal "ah/oh")
    const vib = this.own(new Tone.Vibrato({ frequency: 4.4, depth: 0.14 }));
    this.choir = this.own(
      new Tone.PolySynth(Tone.Synth, {
        oscillator: { type: 'sawtooth' },
        envelope: { attack: 2.4, decay: 1, sustain: 0.8, release: 4 },
        volume: -12,
      })
    );
    this.choir.maxPolyphony = 6;
    this.choir.connect(vib);
    const f1 = this.own(new Tone.Filter(650, 'bandpass'));
    f1.Q.value = 7;
    const f2 = this.own(new Tone.Filter(1080, 'bandpass'));
    f2.Q.value = 8;
    const choirOut = this.own(new Tone.Gain(0.6));
    vib.connect(f1);
    vib.connect(f2);
    f1.connect(choirOut);
    f2.connect(choirOut);
    this.route(choirOut, { dry: 0.4, rev: 1, dly: 0.45 });
    // A vogal desliza lentamente entre "ah" e "oh"
    const vowelLfo = this.own(new Tone.LFO({ frequency: 0.05, min: 540, max: 760, type: 'sine' }));
    vowelLfo.connect(f1.frequency);
    this.lfos.push(vowelLfo);

    // Coração sob a terra
    const heartFilter = this.own(new Tone.Filter(170, 'lowpass'));
    this.heart = this.own(
      new Tone.MembraneSynth({
        pitchDecay: 0.05,
        octaves: 3,
        oscillator: { type: 'sine' },
        envelope: { attack: 0.004, decay: 0.3, sustain: 0, release: 0.1 },
        volume: -13,
      })
    );
    this.heart.connect(heartFilter);
    this.route(heartFilter, { dry: 1, rev: 0.35 });

    // Sino fúnebre: metal inarmônico, decaimento de quase 8 s
    this.toll = this.own(
      new Tone.FMSynth({
        harmonicity: 1.41,
        modulationIndex: 11,
        oscillator: { type: 'sine' },
        modulation: { type: 'sine' },
        envelope: { attack: 0.004, decay: 7, sustain: 0, release: 6 },
        modulationEnvelope: { attack: 0.004, decay: 2.4, sustain: 0, release: 3 },
        volume: -23,
      })
    );
    this.route(this.toll, { dry: 0.35, rev: 1, dly: 0.35 });

    // Farfalhar seco (mato e terra)
    this.rustle = this.own(new Tone.Noise('brown'));
    const rustleFilter = this.own(new Tone.Filter(650, 'lowpass'));
    this.rustleGain = this.own(new Tone.Gain(0));
    this.rustle.connect(rustleFilter);
    rustleFilter.connect(this.rustleGain);
    this.route(this.rustleGain, { dry: 0.8, rev: 0.5 });
    const rLfo = this.own(new Tone.LFO({ frequency: 0.031, min: 0.01, max: 0.075, type: 'sine' }));
    rLfo.connect(this.rustleGain.gain);
    this.lfos.push(rLfo);
  }

  protected onStart(): void {
    this.rustle.start();
    for (const l of this.lfos) l.start();
  }

  protected scheduleBar(barIndex: number, t: number): void {
    const rng = this.rng;
    const chord = CHORDS[barIndex % CHORDS.length];
    const len = this.barSeconds + 2.5;

    // Cordas
    chord.strings.forEach((m, i) => {
      this.strings.triggerAttackRelease(mtof(m), len, t + i * 0.5, randRange(rng, 0.7, 1));
    });

    // Coro: 1 a 2 notas por compasso, tocando bem baixo
    const choirNotes = chance(rng, 0.65) ? 2 : 1;
    for (let i = 0; i < choirNotes; i++) {
      const at = t + randRange(rng, 0.5, 4.5);
      this.choir.triggerAttackRelease(mtof(pick(rng, chord.choir)), randRange(rng, 5, 8), at, randRange(rng, 0.5, 0.9));
    }

    // Coração: "tum-tum" a cada ~1,9 s, em compassos sorteados
    if (chance(rng, 0.62)) {
      const period = 1.9;
      const startAt = t + randRange(rng, 0, 1.2);
      for (let b = startAt; b < t + this.barSeconds - 0.4; b += period) {
        this.heart.triggerAttackRelease(46, 0.2, b, 0.9);
        this.heart.triggerAttackRelease(42, 0.2, b + 0.26, 0.55);
      }
    }

    // Sino fúnebre: 1 a 3 badaladas espaçadas, em ~35% dos compassos
    if (chance(rng, 0.35)) {
      const strikes = pick(rng, [1, 2, 3]);
      const gap = randRange(rng, 2.6, 3.4);
      const at0 = t + randRange(rng, 1, 3);
      for (let i = 0; i < strikes; i++) {
        this.toll.triggerAttackRelease(mtof(chord.toll), 6, at0 + i * gap, 0.75 - i * 0.12);
      }
    }
  }
}
