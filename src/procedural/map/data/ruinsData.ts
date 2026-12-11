import { RUINS_TEXTURE_KEYS, RuinsColumnTextureKey } from '../ruinsGenerator';

/**
 * Coordenadas exatas das Ruínas Antigas a leste de Whisper Valley.
 * Todos os ativos (altar circular, 8 colunas quebradas e 9 touceiras de samambaias)
 * são gerados 100% proceduralmente em `ruinsGenerator.ts` (sem blobs base64 legados).
 */

export const EXACT_RUINS_ALTAR = { x: 10200, y: 3570, w: 680, h: 460 } as const;

export interface ExactRuinsColumnPlacement {
  readonly key: RuinsColumnTextureKey;
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
  readonly colW: number;
  readonly colH: number;
}

export const EXACT_RUINS_COLUMNS: readonly ExactRuinsColumnPlacement[] = [
  { key: RUINS_TEXTURE_KEYS.colL0, x: 9905, y: 3290, w: 215, h: 400, colW: 135, colH: 135 },
  { key: RUINS_TEXTURE_KEYS.colR1, x: 10945, y: 3290, w: 215, h: 400, colW: 135, colH: 135 },
  { key: RUINS_TEXTURE_KEYS.colL1, x: 9795, y: 3455, w: 215, h: 400, colW: 135, colH: 135 },
  { key: RUINS_TEXTURE_KEYS.colR0, x: 11060, y: 3455, w: 215, h: 400, colW: 135, colH: 135 },
  { key: RUINS_TEXTURE_KEYS.colL0, x: 9868, y: 3725, w: 215, h: 400, colW: 135, colH: 135 },
  { key: RUINS_TEXTURE_KEYS.colR1, x: 10982, y: 3725, w: 215, h: 400, colW: 135, colH: 135 },
  { key: RUINS_TEXTURE_KEYS.colS0, x: 10035, y: 4075, w: 195, h: 270, colW: 120, colH: 105 },
  { key: RUINS_TEXTURE_KEYS.colS1, x: 10815, y: 4075, w: 195, h: 270, colW: 120, colH: 105 },
] as const;

export const EXACT_RUINS_FERNS = [
  { x: 10585, y: 2945, w: 300, h: 245 },
  { x: 10205, y: 2925, w: 240, h: 170 },
  { x: 10240, y: 4235, w: 175, h: 130 },
  { x: 10440, y: 4245, w: 175, h: 130 },
  { x: 10635, y: 4235, w: 175, h: 130 },
  { x: 10160, y: 4380, w: 185, h: 135 },
  { x: 10355, y: 4388, w: 185, h: 135 },
  { x: 10545, y: 4380, w: 185, h: 135 },
  { x: 10735, y: 4388, w: 185, h: 135 },
] as const;
