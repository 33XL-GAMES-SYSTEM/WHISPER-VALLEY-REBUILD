import Phaser from 'phaser';
import { ensureProceduralLogo, LOGO_TEXTURE_KEY } from '../logoTitleGenerator';
import { INSTRUCOES_TEXTURE_KEY, ensureProceduralInstrucoes } from './instrucoesArt';
import { CENA_1_TEXTURE_KEY, ensureProceduralCena1 } from './cena1Art';
import { CENA_2_TEXTURE_KEY, ensureProceduralCena2 } from './cena2Art';
import { CENA_3_TEXTURE_KEY, ensureProceduralCena3 } from './cena3Art';
import { CENA_4_TEXTURE_KEY, ensureProceduralCena4 } from './cena4Art';
import { CENA_5_TEXTURE_KEY, ensureProceduralCena5 } from './cena5Art';
import { CENA_6_TEXTURE_KEY, ensureProceduralCena6 } from './cena6Art';
import { CENA_7_TEXTURE_KEY, ensureProceduralCena7 } from './cena7Art';
import { CENA_8_TEXTURE_KEY, ensureProceduralCena8 } from './cena8Art';
import { CENA_9_TEXTURE_KEY, ensureProceduralCena9 } from './cena9Art';
import { CENA_10_TEXTURE_KEY, ensureProceduralCena10 } from './cena10Art';
import { CENA_11_TEXTURE_KEY, ensureProceduralCena11 } from './cena11Art';
import { CENA_12_TEXTURE_KEY, ensureProceduralCena12 } from './cena12Art';
import { CENA_13_TEXTURE_KEY, ensureProceduralCena13 } from './cena13Art';
import { CENA_14_TEXTURE_KEY, ensureProceduralCena14 } from './cena14Art';
import { CENA_15_TEXTURE_KEY, ensureProceduralCena15 } from './cena15Art';
import { CENA_16_TEXTURE_KEY, ensureProceduralCena16 } from './cena16Art';

const INTRO_ART_ENSURERS: Record<string, (scene: Phaser.Scene) => Promise<void>> = {
  [LOGO_TEXTURE_KEY]: ensureProceduralLogo,
  [INSTRUCOES_TEXTURE_KEY]: ensureProceduralInstrucoes,
  [CENA_1_TEXTURE_KEY]: ensureProceduralCena1,
  [CENA_2_TEXTURE_KEY]: ensureProceduralCena2,
  [CENA_3_TEXTURE_KEY]: ensureProceduralCena3,
  [CENA_4_TEXTURE_KEY]: ensureProceduralCena4,
};

const GAME_CUTSCENE_ENSURERS: Record<string, (scene: Phaser.Scene) => Promise<void>> = {
  [CENA_5_TEXTURE_KEY]: ensureProceduralCena5,
  [CENA_6_TEXTURE_KEY]: ensureProceduralCena6,
  [CENA_7_TEXTURE_KEY]: ensureProceduralCena7,
  [CENA_8_TEXTURE_KEY]: ensureProceduralCena8,
  [CENA_9_TEXTURE_KEY]: ensureProceduralCena9,
  [CENA_10_TEXTURE_KEY]: ensureProceduralCena10,
};

const FINAL_CUTSCENE_ENSURERS: Record<string, (scene: Phaser.Scene) => Promise<void>> = {
  [CENA_11_TEXTURE_KEY]: ensureProceduralCena11,
  [CENA_12_TEXTURE_KEY]: ensureProceduralCena12,
  [CENA_13_TEXTURE_KEY]: ensureProceduralCena13,
  [CENA_14_TEXTURE_KEY]: ensureProceduralCena14,
  [CENA_15_TEXTURE_KEY]: ensureProceduralCena15,
  [CENA_16_TEXTURE_KEY]: ensureProceduralCena16,
};

const ALL_CUTSCENE_ENSURERS: Record<string, (scene: Phaser.Scene) => Promise<void>> = {
  ...INTRO_ART_ENSURERS,
  ...GAME_CUTSCENE_ENSURERS,
  ...FINAL_CUTSCENE_ENSURERS,
};

/**
 * Synthesizes and registers the logo, instructions screen, and intro cutscenes
 * (cena-1 .. cena-4) in parallel without any external PNG downloads.
 */
export function ensureProceduralIntroArt(scene: Phaser.Scene): Promise<void[]> {
  return Promise.all(Object.values(INTRO_ART_ENSURERS).map((fn) => fn(scene)));
}

/**
 * Synthesizes and registers in-game procedural cutscenes (cena-5 .. cena-10)
 * in parallel without any external PNG downloads.
 */
export function ensureProceduralGameCutscenes(scene: Phaser.Scene): Promise<void[]> {
  return Promise.all(Object.values(GAME_CUTSCENE_ENSURERS).map((fn) => fn(scene)));
}

/**
 * Synthesizes and registers all final-ending procedural cutscenes (cena-11 .. cena-16)
 * in parallel without any external PNG downloads.
 */
export function ensureProceduralFinalCutscenes(scene: Phaser.Scene): Promise<void[]> {
  return Promise.all(Object.values(FINAL_CUTSCENE_ENSURERS).map((fn) => fn(scene)));
}

/**
 * Ensures any registered procedural cutscene texture is ready by key.
 */
export function ensureProceduralIntroArtKey(
  scene: Phaser.Scene,
  key: string
): Promise<void> | undefined {
  const fn = ALL_CUTSCENE_ENSURERS[key];
  if (!fn || scene.textures.exists(key)) {
    return undefined;
  }
  return fn(scene);
}
