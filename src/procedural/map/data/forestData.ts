import { FOREST_PROP_KEYS } from '../forestPropsGenerator';

/**
 * Objetos da clareira secreta da Relíquia (NE) — texturas geradas 100% proceduralmente
 * em `src/procedural/map/forestPropsGenerator.ts`.
 */
export const EXACT_NE_PROPS = [
  { key: FOREST_PROP_KEYS.chest, x: 8425, y: 155, w: 140, h: 110 },
  { key: FOREST_PROP_KEYS.stump, x: 8515, y: 240, w: 190, h: 165 },
] as const;
