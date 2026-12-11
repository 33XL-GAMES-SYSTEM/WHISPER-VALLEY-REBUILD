import { TOMBSTONE_TEXTURE_KEYS, TombstoneTextureKey } from '../tombstoneGenerator';

export interface ExactTombstonePlacement {
  readonly key: TombstoneTextureKey;
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

/**
 * Posicionamento exato das 7 lápides do Cemitério ao noroeste (74x66 art px @ 3x = 222x198),
 * distribuindo os 5 arquétipos góticos procedurais para máxima variedade visual.
 */
export const EXACT_TOMBSTONES: readonly ExactTombstonePlacement[] = [
  { key: TOMBSTONE_TEXTURE_KEYS.tomb1, x: 2995, y: 276, w: 222, h: 198 },
  { key: TOMBSTONE_TEXTURE_KEYS.tomb2, x: 3245, y: 302, w: 222, h: 198 },
  { key: TOMBSTONE_TEXTURE_KEYS.tomb3, x: 3535, y: 324, w: 222, h: 198 },
  { key: TOMBSTONE_TEXTURE_KEYS.tomb4, x: 2935, y: 417, w: 222, h: 198 },
  { key: TOMBSTONE_TEXTURE_KEYS.tomb5, x: 3185, y: 456, w: 222, h: 198 },
  { key: TOMBSTONE_TEXTURE_KEYS.tomb1, x: 3710, y: 494, w: 222, h: 198 },
  { key: TOMBSTONE_TEXTURE_KEYS.tomb2, x: 3495, y: 537, w: 222, h: 198 },
] as const;
