import * as Tone from 'tone';
import { getMusicBus, type ProceduralTrack } from '../procedural/audio/musicCore';

/**
 * Gerenciador da trilha procedural de Whisper Valley (dentro do jogo).
 *
 * - Sorteia uma faixa, toca por ~2–3 minutos e faz crossfade para a próxima (nunca repete a mesma em seguida).
 * - As faixas são carregadas sob demanda (code-splitting), então o menu/intro não pagam o custo.
 * - A música nativa (`intro.mp3`) continua sendo tocada só pela CutsceneScene na intro/cenas iniciais.
 */

interface TrackEntry {
  id: string;
  load: () => Promise<ProceduralTrack>;
}

const TRACKS: TrackEntry[] = [
  {
    id: 'nevoa-do-vale',
    load: async () => new (await import('../procedural/audio/tracks/nevoaDoVale')).NevoaDoValeTrack(),
  },
  {
    id: 'lago-sussurrante',
    load: async () => new (await import('../procedural/audio/tracks/lagoSussurrante')).LagoSussurranteTrack(),
  },
  {
    id: 'cemiterio-velho',
    load: async () => new (await import('../procedural/audio/tracks/cemiterioVelho')).CemiterioVelhoTrack(),
  },
  {
    id: 'ruinas-esquecidas',
    load: async () => new (await import('../procedural/audio/tracks/ruinasEsquecidas')).RuinasEsquecidasTrack(),
  },
  {
    id: 'vozes-na-floresta',
    load: async () => new (await import('../procedural/audio/tracks/vozesNaFloresta')).VozesNaFlorestaTrack(),
  },
];

const CROSSFADE_SEC = 8;
const FIRST_FADE_IN_SEC = 6;
const TRACK_MIN_SEC = 150;
const TRACK_MAX_SEC = 210;
const DEFAULT_VOLUME = 0.7;

export default class MusicManager {
  private static current?: ProceduralTrack;
  private static currentId?: string;
  private static nextTimer?: ReturnType<typeof setTimeout>;
  private static generation = 0;
  private static active = false;
  private static volume = DEFAULT_VOLUME;
  private static visibilityBound = false;

  /** Inicia a trilha do jogo (idempotente: se já estiver tocando, não faz nada) */
  public static start(): void {
    if (this.active) return;
    this.active = true;
    this.bindVisibility();
    const gen = ++this.generation;
    Tone.start().catch(() => undefined);
    void this.playEntry(this.chooseNext(), gen, FIRST_FADE_IN_SEC);
  }

  /** Para a trilha com fade-out (ex.: voltar ao menu, créditos) */
  public static stop(fadeSec = 3): void {
    this.active = false;
    this.generation++;
    if (this.nextTimer) clearTimeout(this.nextTimer);
    this.nextTimer = undefined;
    this.current?.stop(fadeSec);
    this.current = undefined;
    this.currentId = undefined;
  }

  /** Pula para a próxima faixa com crossfade */
  public static next(): void {
    if (!this.active) return;
    const gen = ++this.generation;
    if (this.nextTimer) clearTimeout(this.nextTimer);
    void this.playEntry(this.chooseNext(), gen, CROSSFADE_SEC);
  }

  /** Toca uma faixa específica (por id) com crossfade */
  public static play(id: string): void {
    const entry = TRACKS.find((t) => t.id === id);
    if (!entry) return;
    this.active = true;
    this.bindVisibility();
    const gen = ++this.generation;
    if (this.nextTimer) clearTimeout(this.nextTimer);
    Tone.start().catch(() => undefined);
    void this.playEntry(entry, gen, CROSSFADE_SEC);
  }

  /** Volume da música (0..1) */
  public static setVolume(v: number): void {
    this.volume = Math.max(0, Math.min(1, v));
    getMusicBus().setVolume(this.volume);
  }

  public static getVolume(): number {
    return this.volume;
  }

  public static getCurrentTrackId(): string | undefined {
    return this.currentId;
  }

  public static getTrackIds(): string[] {
    return TRACKS.map((t) => t.id);
  }

  // ───────────────────────────── internos ─────────────────────────────

  private static chooseNext(): TrackEntry {
    const candidates = TRACKS.filter((t) => t.id !== this.currentId);
    return candidates[Math.floor(Math.random() * candidates.length)];
  }

  private static async playEntry(entry: TrackEntry, gen: number, fadeSec: number): Promise<void> {
    let track: ProceduralTrack;
    try {
      track = await entry.load();
    } catch (err) {
      console.error('[MusicManager] falha ao carregar faixa', entry.id, err);
      return;
    }
    // Se durante o carregamento o jogo mandou parar/trocar, descarta
    if (gen !== this.generation || !this.active) {
      track.dispose();
      return;
    }

    getMusicBus().setVolume(this.volume, 0.05);
    this.current?.stop(fadeSec);
    this.current = track;
    this.currentId = entry.id;
    track.start(fadeSec);

    const lengthSec = TRACK_MIN_SEC + Math.random() * (TRACK_MAX_SEC - TRACK_MIN_SEC);
    if (this.nextTimer) clearTimeout(this.nextTimer);
    this.nextTimer = setTimeout(() => {
      if (gen !== this.generation || !this.active) return;
      const nextGen = ++this.generation;
      void this.playEntry(this.chooseNext(), nextGen, CROSSFADE_SEC);
    }, lengthSec * 1000);
  }

  /** Silencia o áudio do Tone quando a aba fica oculta (Phaser já pausa o seu próprio áudio) */
  private static bindVisibility(): void {
    if (this.visibilityBound || typeof document === 'undefined') return;
    this.visibilityBound = true;
    document.addEventListener('visibilitychange', () => {
      Tone.getDestination().mute = document.hidden;
    });
  }
}
