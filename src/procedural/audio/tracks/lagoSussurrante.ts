import * as Tone from 'tone';
import { GenerativeTrack, chance, mtof, pick, randRange } from '../musicCore';

/**
 * FAIXA 2 — "Lago Sussurrante"
 * Lá menor com sétima sensível (Sol#) — o acorde de Mi maior dá o "puxão" inquietante.
 * Uma caixa de música levemente desafinada faz arpejos em 6/8, perdendo notas pelo caminho,
 * enquanto gotas d'água pingam na escuridão e um sub-grave respira sob a superfície.
 */

interface Chord {
  /** Notas do arpejo (MIDI), de baixo para cima */
  arp: number[];
  bass: number;
  pad: number[];
}

// Am → F → Dm → E  |  Am → Fmaj7 → Bdim → E(b9)
const CHORDS: Chord[] = [
  { arp: [69, 72, 76, 81], bass: 45, pad: [57, 64, 67] },
  { arp: [65, 69, 72, 77], bass: 41, pad: [53, 60, 69] },
  { arp: [62, 65, 69, 74], bass: 38, pad: [57, 62, 65] },
  { arp: [64, 68, 71, 76], bass: 40, pad: [56, 59, 64] },
  { arp: [69, 72, 76, 84], bass: 45, pad: [57, 64, 67] },
  { arp: [65, 69, 72, 76], bass: 41, pad: [57, 60, 64] },
  { arp: [59, 62, 65, 71], bass: 47, pad: [59, 62, 65] },
  { arp: [64, 68, 71, 74], bass: 40, pad: [56, 62, 64] },
];

// Padrões de arpejo (índices em `arp`) — 12 passos por compasso, 6/8
const PATTERNS: number[][] = [
  [0, 1, 2, 3, 2, 1, 0, 2, 3, 2, 1, 2],
  [0, 2, 1, 3, 2, 1, 0, 1, 2, 3, 2, 0],
  [3, 2, 1, 0, 1, 2, 3, 2, 1, 0, 2, 1],
];

export class LagoSussurranteTrack extends GenerativeTrack {
  readonly id = 'lago-sussurrante';
  readonly title = 'Lago Sussurrante';
  readonly mood = 'melancólica · aquática';
  protected readonly barSeconds = 6.6;
  protected readonly trimDb = 2;
  private readonly step = 0.55;

  private box!: Tone.FMSynth;
  private boxPan!: Tone.Panner;
  private pad!: Tone.PolySynth;
  private sub!: Tone.Synth;
  private drip!: Tone.Synth;
  private dripPan!: Tone.Panner;
  private lfo!: Tone.LFO;
  private detuneDrift = 0;

  protected build(): void {
    // Caixa de música (metal inarmônico, decaimento longo)
    this.boxPan = this.own(new Tone.Panner(0.15));
    this.box = this.own(
      new Tone.FMSynth({
        harmonicity: 5.01,
        modulationIndex: 3.2,
        oscillator: { type: 'sine' },
        modulation: { type: 'sine' },
        envelope: { attack: 0.002, decay: 1.0, sustain: 0, release: 2.2 },
        modulationEnvelope: { attack: 0.002, decay: 0.22, sustain: 0, release: 0.4 },
        volume: -21,
      })
    );
    this.box.connect(this.boxPan);
    this.route(this.boxPan, { dry: 0.7, rev: 0.9, dly: 0.5 });

    // Pad fantasma: senoidas largas com leve "mar" de tremolo
    const trem = this.own(new Tone.Tremolo(0.18, 0.55).start());
    this.pad = this.own(
      new Tone.PolySynth(Tone.Synth, {
        oscillator: { type: 'fatsine', count: 3, spread: 35 },
        envelope: { attack: 3, decay: 1, sustain: 0.8, release: 5 },
        volume: -26,
      })
    );
    this.pad.maxPolyphony = 8;
    this.pad.connect(trem);
    this.route(trem, { dry: 0.8, rev: 0.85, dly: 0.25 });

    // Sub-grave que respira
    this.sub = this.own(
      new Tone.Synth({
        oscillator: { type: 'sine' },
        envelope: { attack: 2.4, decay: 1, sustain: 0.85, release: 3.2 },
        volume: -17,
      })
    );
    this.route(this.sub, { dry: 1, rev: 0.3 });

    // Gotas d'água: senoide curtíssima com glissando para cima ("plip")
    this.dripPan = this.own(new Tone.Panner(0));
    this.drip = this.own(
      new Tone.Synth({
        oscillator: { type: 'sine' },
        envelope: { attack: 0.002, decay: 0.09, sustain: 0, release: 0.08 },
        volume: -26,
      })
    );
    this.drip.connect(this.dripPan);
    this.route(this.dripPan, { dry: 0.5, rev: 1, dly: 0.7 });

    // O som todo "balança" levemente, como na água
    this.lfo = this.own(new Tone.LFO({ frequency: 0.07, min: -14, max: 14, type: 'sine' }));
    this.lfo.connect(this.box.detune);
  }

  protected onStart(): void {
    this.lfo.start();
  }

  protected scheduleBar(barIndex: number, t: number): void {
    const rng = this.rng;
    const chord = CHORDS[barIndex % CHORDS.length];
    const pattern = PATTERNS[Math.floor(barIndex / CHORDS.length + (barIndex % 3)) % PATTERNS.length];
    const len = this.barSeconds + 1.6;

    // Caixa de música: arpejo com notas que se perdem (probabilidade varia a cada ciclo)
    const dropProb = 0.12 + 0.22 * ((Math.floor(barIndex / 8) % 3) / 2);
    for (let i = 0; i < pattern.length; i++) {
      if (chance(rng, dropProb)) continue;
      const jitter = randRange(rng, -0.018, 0.022);
      const when = t + i * this.step + (i % 2 === 1 ? 0.03 : 0) + Math.max(0, jitter);
      let note = chord.arp[pattern[i]];
      // Rara "nota errada": semitom abaixo, como engrenagem gasta
      if (chance(rng, 0.035)) note -= 1;
      // Mola da caixa de música vai desafinando devagar
      this.detuneDrift = Math.max(-30, Math.min(30, this.detuneDrift + randRange(rng, -3, 3)));
      this.box.detune.setValueAtTime(this.detuneDrift, when);
      this.boxPan.pan.setValueAtTime(randRange(rng, -0.35, 0.45), when);
      this.box.triggerAttackRelease(mtof(note), 0.4, when, randRange(rng, 0.35, 0.8) * (i % 3 === 0 ? 1 : 0.72));
    }

    // Pad e sub
    chord.pad.forEach((m, i) => {
      this.pad.triggerAttackRelease(mtof(m), len, t + i * 0.45, randRange(rng, 0.6, 1));
    });
    this.sub.triggerAttackRelease(mtof(chord.bass), len, t);

    // Gotas aleatórias
    const drops = pick(rng, [0, 1, 1, 2, 3]);
    const dropTimes = Array.from({ length: drops }, () => t + randRange(rng, 0.2, this.barSeconds - 0.3)).sort(
      (a, b) => a - b
    );
    for (let i = 0; i < dropTimes.length; i++) {
      const at = dropTimes[i] + i * 0.12; // espaça para as gotas não se sobreporem
      const f = mtof(pick(rng, [88, 91, 93, 95, 98]));
      this.dripPan.pan.setValueAtTime(randRange(rng, -0.8, 0.8), at);
      this.drip.triggerAttackRelease(f, 0.08, at, randRange(rng, 0.3, 0.9));
      this.drip.frequency.exponentialRampToValueAtTime(f * 1.75, at + 0.07);
    }
  }
}
