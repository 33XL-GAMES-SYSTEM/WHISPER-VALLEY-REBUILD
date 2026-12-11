import * as Tone from 'tone';
import { GenerativeTrack, chance, mtof, pick, randRange } from '../musicCore';

/**
 * FAIXA 1 — "Névoa do Vale"
 * Ré menor, andamento de respiração. Um pad largo e escuro sobe e desce como neblina sobre as casas,
 * com sinos agudos esparsos soando de muito longe e um vento que nunca para completamente.
 * É a faixa "âncora" do jogo: tensa, mas contemplativa.
 */

interface Chord {
  bass: number;
  pad: number[];
  /** Notas permitidas para os sinos neste acorde */
  bells: number[];
}

// Dm9 → Bbmaj7 → Gm(add9) → Asus4  (D eólio/dórico)
const CHORDS: Chord[] = [
  { bass: 38, pad: [50, 53, 57, 60, 64], bells: [74, 77, 81, 84, 86] },
  { bass: 46, pad: [53, 57, 62, 65, 69], bells: [74, 77, 81, 82, 86] },
  { bass: 43, pad: [55, 58, 62, 65, 69], bells: [74, 79, 82, 86, 89] },
  { bass: 45, pad: [52, 57, 62, 64, 67], bells: [74, 76, 81, 86, 88] },
];

export class NevoaDoValeTrack extends GenerativeTrack {
  readonly id = 'nevoa-do-vale';
  readonly title = 'Névoa do Vale';
  readonly mood = 'tensa · contemplativa';
  protected readonly barSeconds = 9;
  protected readonly trimDb = 2;

  private pad!: Tone.PolySynth;
  private sub!: Tone.Synth;
  private subHarm!: Tone.Synth;
  private bell!: Tone.FMSynth;
  private bellPan!: Tone.Panner;
  private windNoise!: Tone.Noise;
  private windFilter!: Tone.Filter;
  private windGain!: Tone.Gain;
  private lfos: Tone.LFO[] = [];

  protected build(): void {
    // Pad largo: três serras desafinadas através de um passa-baixa que respira
    const padFilter = this.own(new Tone.Filter(520, 'lowpass', -24));
    padFilter.Q.value = 1.4;
    this.pad = this.own(
      new Tone.PolySynth(Tone.Synth, {
        oscillator: { type: 'fatsawtooth', count: 3, spread: 28 },
        envelope: { attack: 3.4, decay: 1.5, sustain: 0.85, release: 5 },
        volume: -27,
      })
    );
    this.pad.maxPolyphony = 14;
    this.pad.connect(padFilter);
    this.route(padFilter, { dry: 0.9, rev: 0.55 });

    const padLfo = this.own(new Tone.LFO({ frequency: 0.045, min: 300, max: 980, type: 'sine' }));
    padLfo.connect(padFilter.frequency);
    this.lfos.push(padLfo);

    // Sub-grave: sine na fundamental + triângulo uma oitava acima (audível em alto-falantes pequenos)
    this.sub = this.own(
      new Tone.Synth({
        oscillator: { type: 'sine' },
        envelope: { attack: 2.6, decay: 1, sustain: 0.9, release: 3.5 },
        volume: -17,
      })
    );
    this.route(this.sub, { dry: 1, rev: 0.25 });
    this.subHarm = this.own(
      new Tone.Synth({
        oscillator: { type: 'triangle' },
        envelope: { attack: 3, decay: 1, sustain: 0.7, release: 3.5 },
        volume: -27,
      })
    );
    this.route(this.subHarm, { dry: 0.8, rev: 0.4 });

    // Sinos distantes
    this.bellPan = this.own(new Tone.Panner(0));
    this.bell = this.own(
      new Tone.FMSynth({
        harmonicity: 3.5,
        modulationIndex: 5,
        oscillator: { type: 'sine' },
        modulation: { type: 'sine' },
        envelope: { attack: 0.01, decay: 3.4, sustain: 0, release: 4.5 },
        modulationEnvelope: { attack: 0.01, decay: 1.3, sustain: 0, release: 2 },
        volume: -25,
      })
    );
    this.bell.connect(this.bellPan);
    this.route(this.bellPan, { dry: 0.35, rev: 1, dly: 0.55 });

    // Vento: ruído rosa filtrado, com cutoff e volume oscilando lentamente
    this.windNoise = this.own(new Tone.Noise('pink'));
    this.windFilter = this.own(new Tone.Filter(520, 'bandpass'));
    this.windFilter.Q.value = 2.6;
    this.windGain = this.own(new Tone.Gain(0));
    this.windNoise.connect(this.windFilter);
    this.windFilter.connect(this.windGain);
    this.route(this.windGain, { dry: 0.9, rev: 0.6 });

    const windFreq = this.own(new Tone.LFO({ frequency: 0.037, min: 260, max: 1150, type: 'sine' }));
    windFreq.connect(this.windFilter.frequency);
    const windVol = this.own(new Tone.LFO({ frequency: 0.026, min: 0.015, max: 0.1, type: 'sine' }));
    windVol.connect(this.windGain.gain);
    this.lfos.push(windFreq, windVol);
  }

  protected onStart(): void {
    this.windNoise.start();
    for (const l of this.lfos) l.start();
  }

  protected scheduleBar(barIndex: number, t: number): void {
    const rng = this.rng;
    const chord = CHORDS[barIndex % CHORDS.length];
    const len = this.barSeconds + 2.2; // legato: um acorde começa antes do anterior morrer

    // Pad (cada nota com ligeiro atraso → "abre" como uma respiração)
    chord.pad.forEach((m, i) => {
      if (i >= 3 && chance(rng, 0.25)) return; // às vezes deixa o acorde mais nu
      this.pad.triggerAttackRelease(mtof(m), len, t + i * 0.35, randRange(rng, 0.7, 1));
    });

    // Sub
    this.sub.triggerAttackRelease(mtof(chord.bass), len, t);
    this.subHarm.triggerAttackRelease(mtof(chord.bass + 12), len, t + 0.4);

    // Intervalo "errado" ocasional: a 4ª do acorde vira tritono por um compasso (mal-estar sutil)
    if (chance(rng, 0.12)) {
      this.pad.triggerAttackRelease(mtof(chord.bass + 18), len * 0.7, t + 2.5, 0.5);
    }

    // Sinos: 0 a 3 por compasso, em momentos aleatórios
    // (instrumentos monofônicos do Tone exigem eventos em ordem cronológica → ordena os horários)
    const bells = pick(rng, [0, 1, 1, 2, 2, 3]);
    const bellTimes = Array.from({ length: bells }, () => t + randRange(rng, 0.4, this.barSeconds - 0.8)).sort(
      (a, b) => a - b
    );
    for (const at of bellTimes) {
      let note = pick(rng, chord.bells);
      if (chance(rng, 0.07)) note = 80; // Láb: nota estranha à tonalidade
      this.bellPan.pan.setValueAtTime(randRange(rng, -0.75, 0.75), at);
      this.bell.triggerAttackRelease(mtof(note), 3, at, randRange(rng, 0.25, 0.6));
    }
  }
}
