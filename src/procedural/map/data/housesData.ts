export type ExactHouseVariant = 'slate_a' | 'slate_b' | 'brown';

export interface ExactHousePlacement {
  readonly variant: ExactHouseVariant;
  readonly x: number;
  readonly y: number;
}

export const HOUSE_WORLD_W = 600;
export const HOUSE_WORLD_H = 490;

export const POUSADA_PLACEMENT = { x: 5865, y: 2042, w: 770, h: 725 } as const;

export const EXACT_HOUSES: readonly ExactHousePlacement[] = [
  { variant: 'slate_a', x: 2039, y: 1978 },
  { variant: 'slate_a', x: 2743, y: 1970 },
  { variant: 'slate_a', x: 3755, y: 1978 },
  { variant: 'slate_b', x: 4701, y: 1990 },
  { variant: 'slate_b', x: 2032, y: 2476 },
  { variant: 'brown', x: 2761, y: 2477 },
  { variant: 'slate_a', x: 3755, y: 2458 },
  { variant: 'brown', x: 4801, y: 2477 },
  { variant: 'slate_b', x: 6745, y: 2286 },
  { variant: 'slate_a', x: 7450, y: 2280 },
  { variant: 'slate_a', x: 8094, y: 2284 },
  { variant: 'slate_a', x: 1975, y: 3174 },
  { variant: 'slate_a', x: 2743, y: 3174 },
  { variant: 'slate_b', x: 3819, y: 3216 },
  { variant: 'brown', x: 4745, y: 3228 },
  { variant: 'slate_a', x: 5765, y: 3175 },
  { variant: 'slate_a', x: 6431, y: 3170 },
  { variant: 'brown', x: 7414, y: 3228 },
  { variant: 'slate_b', x: 8240, y: 3235 },
  { variant: 'slate_b', x: 1976, y: 3816 },
  { variant: 'brown', x: 2761, y: 3751 },
  { variant: 'slate_a', x: 3803, y: 3782 },
  { variant: 'slate_a', x: 4731, y: 3798 },
  { variant: 'slate_b', x: 5764, y: 3814 },
  { variant: 'brown', x: 6854, y: 3833 },
  { variant: 'slate_a', x: 7491, y: 3822 },
  { variant: 'slate_a', x: 8241, y: 3847 },
];
