import * as Tone from 'tone';
import { GenerativeTrack, chance, mtof, pick, randRange } from '../musicCore';

/**
 * FAIXA 5 — "Vozes na Floresta"
 * Fá# menor, cluster de semitons. Sussurros sibilantes cruzam o estéreo de um lado a outro,
 * um bordão tremulante de vozes sobrepostas paira sobre a mata, e uma canção de ninar
 * de caixa de música retorna de tempos em tempos — a cada volta mais lenta, mais desafinada
 * e com mais notas faltando, como se a memória estivesse se apagando.
 */

// Canção de ninar (MIDI) — Fá# menor
const LULLABY = [78, 81, 85, 83, 81, 78, 76, 78];

export class VozesNaFlorestaTrack extends GenerativeTrack {
  readonly id = 'vozes-na-floresta';
  readonly title = 'Vozes na Floresta';
  readonly mood = 'inquietante · sussurrante';
  protected readonly barSeconds = 8;
  protected readonly trimDb = 8;

  private choir!: Tone.PolySynth;
  private box!: Tone.FMSynth;
  private boxPan!: Tone.Panner;
  private whisper!: Tone.NoiseSynth;
  private whisperBp!: Tone.Filter;
  private whisperPan!: Tone.Panner;
  private rumble!: Tone.Noise;
  private lfos: Tone.LFO[] = [];
  private lullabyPlays = 0;
  private lullabyDrift = 0;
  /** Último instante já agendado em cada instrumento monofônico (o Tone exige ordem cronológica) */
  private whisperCursor = -Infinity;
  private boxCursor = -Infinity;

  protected build(): void {
    // Bordão de vozes: senoides largas e desafinadas com tremolo lento
    const trem = this.own(new Tone.Tremolo(0.13, 0.5).start());
    const choirFilter = this.own(new Tone.Filter(1400, 'lowpass'));
    this.choir = this.own(
      new Tone.PolySynth(Tone.Synth, {
        oscillator: { type: 'fatsine', count: 4, spread: 42 },
        envelope: { attack: 3.6, decay: 1, sustain: 0.8, release: 5 },
        volume: -25,
      })
    );
    this.choir.maxPolyphony = 10;
    this.choir.connect(trem);
    trem.connect(choirFilter);
    this.route(choirFilter, { dry: 0.8, rev: 0.9, dly: 0.2 });

    // Caixa de música da canção de ninar
    this.boxPan = this.own(new Tone.Panner(0));
    this.box = this.own(
      new Tone.FMSynth({
        harmonicity: 5.01,
        modulationIndex: 3,
        oscillator: { type: 'sine' },
        modulation: { type: 'sine' },
        envelope: { attack: 0.002, decay: 1.2, sustain: 0, release: 2.6 },
        modulationEnvelope: { attack: 0.002, decay: 0.25, sustain: 0, release: 0.5 },
        volume: -22,
      })
    );
    this.box.connect(this.boxPan);
    this.route(this.boxPan, { dry: 0.5, rev: 1, dly: 0.75 });

    // Sussurros: ruído branco → passa-banda móvel → pan estéreo
    this.whisperBp = this.own(new Tone.Filter(3500, 'bandpass'));
    this.whisperBp.Q.value = 1.3;
    const whisperHp = this.own(new Tone.Filter(1200, 'highpass'));
    this.whisperPan = this.own(new Tone.Panner(0));
    this.whisper = this.own(
      new Tone.NoiseSynth({
        noise: { type: 'white' },
        envelope: { attack: 0.1, decay: 0.32, sustain: 0, release: 0.35 },
        volume: -19,
      })
    );
    this.whisper.connect(this.whisperBp);
    this.whisperBp.connect(whisperHp);
    whisperHp.connect(this.whisperPan);
    this.route(this.whisperPan, { dry: 0.7, rev: 0.9, dly: 0.5 });

    // Rumor grave da mata
    this.rumble = this.own(new Tone.Noise('brown'));
    const rumbleFilter = this.own(new Tone.Filter(220, 'lowpass'));
    const rumbleGain = this.own(new Tone.Gain(0));
    this.rumble.connect(rumbleFilter);
    rumbleFilter.connect(rumbleGain);
    this.route(rumbleGain, { dry: 1, rev: 0.3 });
    const rLfo = this.own(new Tone.LFO({ frequency: 0.04, min: 0.05, max: 0.22, type: 'sine' }));
    rLfo.connect(rumbleGain.gain);
    this.lfos.push(rLfo);
  }

  protected onStart(): void {
    this.rumble.start();
    for (const l of this.lfos) l.start();
  }

  /** Uma frase sussurrada de 3 a 6 sílabas, deslizando no espectro */
  private whisperPhrase(t: number, gain: number): void {
    const rng = this.rng;
    const syllables = pick(rng, [3, 4, 4, 5, 6]);
    t = Math.max(t, this.whisperCursor + 0.15);
    this.whisperPan.pan.setValueAtTime(randRange(rng, -0.9, 0.9), t);
    // Frequências de "sss", "shh", "ha" — formantes de sussurro
    const bands = [3800, 4600, 2400, 3100, 1700, 5200];
    let at = t;
    for (let i = 0; i < syllables; i++) {
      const f0 = pick(rng, bands);
      const f1 = f0 * randRange(rng, 0.6, 1.5);
      this.whisperBp.frequency.setValueAtTime(f0, at);
      this.whisperBp.frequency.exponentialRampToValueAtTime(Math.max(900, Math.min(7000, f1)), at + 0.3);
      this.whisper.triggerAttackRelease(randRange(rng, 0.12, 0.34), at, randRange(rng, 0.3, 0.9) * gain);
      at += randRange(rng, 0.2, 0.46);
    }
    this.whisperCursor = at;
  }

  private playLullaby(t: number): void {
    const rng = this.rng;
    t = Math.max(t, this.boxCursor + 0.5);
    this.lullabyPlays++;
    // Cada volta: mais lenta, mais desafinada, com mais notas perdidas
    const spacing = 0.78 + Math.min(0.55, this.lullabyPlays * 0.06);
    const dropProb = Math.min(0.55, 0.08 + this.lullabyPlays * 0.06);
    const transpose = chance(rng, 0.25) ? -12 : 0;
    this.lullabyDrift = Math.max(-45, this.lullabyDrift - randRange(rng, 0, 4));
    this.boxPan.pan.setValueAtTime(randRange(rng, -0.5, 0.5), t);
    LULLABY.forEach((m, i) => {
      if (i > 1 && chance(rng, dropProb)) return;
      const when = t + i * spacing + randRange(rng, 0, 0.04);
      this.box.detune.setValueAtTime(this.lullabyDrift + randRange(rng, -8, 8), when);
      this.box.triggerAttackRelease(mtof(m + transpose), 0.5, when, randRange(rng, 0.4, 0.8));
      this.boxCursor = when;
    });
    // Depois de 9 voltas a canção "reinicia" (a memória volta, e se perde de novo)
    if (this.lullabyPlays > 9) {
      this.lullabyPlays = 0;
      this.lullabyDrift = 0;
    }
  }

  protected scheduleBar(barIndex: number, t: number): void {
    const rng = this.rng;
    const len = this.barSeconds + 2.4;

    // Cluster de semitons ancorado no Fá#
    const voicings: number[][] = [
      [42, 49, 54, 55],
      [42, 48, 54, 57],
      [42, 49, 53, 56],
      [42, 49, 54, 61],
    ];
    const v = voicings[barIndex % voicings.length];
    v.forEach((m, i) => {
      this.choir.triggerAttackRelease(mtof(m), len, t + i * 0.6, randRange(rng, 0.55, 0.95));
    });

    // Sussurros: 0, 1 ou 2 frases por compasso (a segunda mais distante)
    if (chance(rng, 0.6)) {
      this.whisperPhrase(t + randRange(rng, 0.3, 2.4), 1);
      if (chance(rng, 0.35)) this.whisperPhrase(t + randRange(rng, 5.8, 7), 0.55);
    }

    // Canção de ninar volta a cada 3–5 compassos
    if (barIndex >= 2 && (barIndex + Math.floor(rng() * 2)) % 4 === 0 && chance(rng, 0.8)) {
      this.playLullaby(t + randRange(rng, 0.6, 1.4));
    }
  }
}
