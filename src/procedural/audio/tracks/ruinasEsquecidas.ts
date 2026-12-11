import * as Tone from 'tone';
import { GenerativeTrack, chance, mtof, pick, randRange } from '../musicCore';

/**
 * FAIXA 4 — "Ruínas Esquecidas"
 * Dó frígio dominante (Dó Réb Mi Fá Sol Láb Sib) — soa antigo, ritual, quase "de templo".
 * Um alaúde dedilhado em corda grave, uma flauta oca de cerâmica fazendo frases curtas,
 * tambor de pele surdo ao longe e estalos de pedra no eco das colunas.
 */

// Graus da escala (semitons a partir do Dó)
const SCALE = [0, 1, 4, 5, 7, 8, 10];
const ROOT = 60; // Dó4

const scaleNote = (degree: number, octaveBase = ROOT): number => {
  const oct = Math.floor(degree / SCALE.length);
  const idx = ((degree % SCALE.length) + SCALE.length) % SCALE.length;
  return octaveBase + oct * 12 + SCALE[idx];
};

export class RuinasEsquecidasTrack extends GenerativeTrack {
  readonly id = 'ruinas-esquecidas';
  readonly title = 'Ruínas Esquecidas';
  readonly mood = 'ritual · ancestral';
  protected readonly barSeconds = 8;
  protected readonly trimDb = 8;

  private drone!: Tone.PolySynth;
  private pluck!: Tone.PolySynth;
  private flute!: Tone.Synth;
  private fluteBreath!: Tone.NoiseSynth;
  private drum!: Tone.MembraneSynth;
  private click!: Tone.NoiseSynth;
  private clickPan!: Tone.Panner;
  private fluteDegree = 7;

  protected build(): void {
    // Bordão: Dó + Sol, serras largas bem fechadas
    const droneFilter = this.own(new Tone.Filter(380, 'lowpass', -24));
    this.drone = this.own(
      new Tone.PolySynth(Tone.Synth, {
        oscillator: { type: 'fatsawtooth', count: 3, spread: 16 },
        envelope: { attack: 3, decay: 1, sustain: 0.9, release: 4.5 },
        volume: -26,
      })
    );
    this.drone.maxPolyphony = 8;
    this.drone.connect(droneFilter);
    this.route(droneFilter, { dry: 1, rev: 0.4 });

    // Alaúde grave: serra com filtro que "fecha" rápido depois do dedilhado
    // (não usa PluckSynth porque ele depende de AudioWorklet, indisponível fora de https/localhost)
    this.pluck = this.own(
      new Tone.PolySynth(Tone.MonoSynth, {
        oscillator: { type: 'sawtooth' },
        envelope: { attack: 0.004, decay: 1.1, sustain: 0, release: 0.5 },
        filter: { type: 'lowpass', Q: 1.2, rolloff: -24 },
        filterEnvelope: { attack: 0.004, decay: 0.45, sustain: 0.05, release: 0.4, baseFrequency: 170, octaves: 3.2 },
        volume: -17,
      })
    );
    this.pluck.maxPolyphony = 8;
    this.route(this.pluck, { dry: 0.85, rev: 0.7, dly: 0.35 });

    // Flauta de cerâmica: seno + toque de triângulo, vibrato lento, sopro no ataque
    const vib = this.own(new Tone.Vibrato({ frequency: 4.8, depth: 0.1 }));
    this.flute = this.own(
      new Tone.Synth({
        oscillator: { type: 'sine' },
        envelope: { attack: 0.35, decay: 0.3, sustain: 0.65, release: 2 },
        volume: -22,
      })
    );
    this.flute.connect(vib);
    this.route(vib, { dry: 0.55, rev: 1, dly: 0.5 });

    const breathFilter = this.own(new Tone.Filter(2600, 'bandpass'));
    breathFilter.Q.value = 1.1;
    this.fluteBreath = this.own(
      new Tone.NoiseSynth({
        noise: { type: 'pink' },
        envelope: { attack: 0.12, decay: 0.45, sustain: 0, release: 0.3 },
        volume: -36,
      })
    );
    this.fluteBreath.connect(breathFilter);
    this.route(breathFilter, { dry: 0.6, rev: 1 });

    // Tambor de pele
    const drumFilter = this.own(new Tone.Filter(420, 'lowpass'));
    this.drum = this.own(
      new Tone.MembraneSynth({
        pitchDecay: 0.08,
        octaves: 2.6,
        oscillator: { type: 'sine' },
        envelope: { attack: 0.003, decay: 0.55, sustain: 0, release: 0.3 },
        volume: -14,
      })
    );
    this.drum.connect(drumFilter);
    this.route(drumFilter, { dry: 0.9, rev: 0.8, dly: 0.2 });

    // Estalos de pedra
    this.clickPan = this.own(new Tone.Panner(0));
    const clickFilter = this.own(new Tone.Filter(3200, 'bandpass'));
    clickFilter.Q.value = 4;
    this.click = this.own(
      new Tone.NoiseSynth({
        noise: { type: 'white' },
        envelope: { attack: 0.001, decay: 0.035, sustain: 0, release: 0.01 },
        volume: -27,
      })
    );
    this.click.connect(clickFilter);
    clickFilter.connect(this.clickPan);
    this.route(this.clickPan, { dry: 0.4, rev: 1, dly: 0.8 });
  }

  protected scheduleBar(barIndex: number, t: number): void {
    const rng = this.rng;
    const beat = 1; // 60 bpm → 8 tempos por compasso
    const len = this.barSeconds + 2;

    // Bordão (Dó2 + Sol2, às vezes Réb2 por um compasso → tensão "frígia")
    const flat2 = barIndex % 8 === 6 && chance(rng, 0.6);
    this.drone.triggerAttackRelease(mtof(36), len, t, 0.9);
    this.drone.triggerAttackRelease(mtof(flat2 ? 37 : 43), len, t + 0.8, 0.7);
    if (chance(rng, 0.5)) this.drone.triggerAttackRelease(mtof(48), len, t + 1.6, 0.5);

    // Alaúde: ostinato com posições rítmicas fixas e notas sorteadas
    const slots = [0, 0.75, 2, 3.5, 4, 5.25, 6.5];
    const pool = [48, 48, 55, 49, 52, 53, 55, 60];
    for (const s of slots) {
      if (chance(rng, 0.28)) continue;
      const note = s === 0 ? 48 : pick(rng, pool);
      this.pluck.triggerAttackRelease(mtof(note), 0.08, t + s * beat + randRange(rng, 0, 0.03), randRange(rng, 0.5, 1));
    }

    // Tambor surdo: 1 forte no início, resto esparso
    this.drum.triggerAttackRelease(mtof(31), 0.3, t, 0.95);
    for (const s of [3, 4.5, 6]) {
      if (chance(rng, 0.45)) this.drum.triggerAttackRelease(mtof(chance(rng, 0.5) ? 31 : 36), 0.25, t + s, randRange(rng, 0.35, 0.65));
    }

    // Flauta: frase de 2 a 4 notas (passeio aleatório na escala), com pausas longas
    if (chance(rng, 0.55)) {
      const notes = pick(rng, [2, 3, 3, 4]);
      let at = t + randRange(rng, 0.5, 1.8);
      for (let i = 0; i < notes; i++) {
        const step = pick(rng, [-2, -1, -1, 0, 1, 1, 2]);
        this.fluteDegree = Math.max(2, Math.min(11, this.fluteDegree + step));
        const midi = scaleNote(this.fluteDegree, ROOT + 5); // oitava ~Fá4–Sol6
        const dur = randRange(rng, 1.1, 2.8);
        this.fluteBreath.triggerAttackRelease(0.3, at - 0.03, randRange(rng, 0.5, 0.9));
        this.flute.triggerAttackRelease(mtof(midi), dur, at, randRange(rng, 0.5, 0.85));
        at += dur + randRange(rng, 0.2, 0.9);
        if (at > t + this.barSeconds - 0.5) break;
      }
    }

    // Estalos de pedra no eco
    const clicks = pick(rng, [0, 0, 1, 2, 3]);
    const clickTimes = Array.from({ length: clicks }, () => t + randRange(rng, 0.3, this.barSeconds - 0.3)).sort(
      (a, b) => a - b
    );
    for (const at of clickTimes) {
      this.clickPan.pan.setValueAtTime(randRange(rng, -0.85, 0.85), at);
      this.click.triggerAttackRelease(0.03, at, randRange(rng, 0.3, 0.9));
    }
  }
}
