import Phaser from 'phaser';
import {
  decodePixelStream,
  ProceduralSpritesheetDef,
} from './PixelCodec';

/**
 * Ethan Braves — Pure-code procedural pixel-art spritesheet.
 *
 * Replaces /public/assets/images/player/spritesheet.png (150 KB PNG) with a
 * lightweight, zero-network, synchronous procedural texture (~16 KB bytecode).
 *
 * Frame layout (102x101 px per frame, 6 columns):
 *  - 0..5   : walk-down  (frame 0 = idle stance, frame 3 = mid-walk blink)
 *  - 6..11  : walk-left  (frame 6 = idle stance, frame 9 = mid-walk blink)
 *  - 12..17 : walk-right (synthesized via horizontal mirror of walk-left)
 *  - 18..23 : walk-up    (frame 18 = idle stance)
 *  - 24..26 : procedural idle-blink frames (down, left, right)
 */
export const ETHAN_TEXTURE_KEY = 'player';
export const ETHAN_FRAME_WIDTH = 102;
export const ETHAN_FRAME_HEIGHT = 101;

export const ETHAN_FRAMES = {
  IDLE_DOWN: 0,
  IDLE_LEFT: 6,
  IDLE_RIGHT: 12,
  IDLE_UP: 18,
  BLINK_DOWN: 24,
  BLINK_LEFT: 25,
  BLINK_RIGHT: 26,
} as const;

export const ETHAN_PALETTE: readonly number[] = [
  0x020303, 0x05090c, 0x0a1112, 0x1b1309, 0x0f191a, 0x11212e, 0x162520, 0x262112,
  0x172c3b, 0x1d2f27, 0x362c18, 0x52220a, 0x1d3947, 0x343c01, 0x263d2c, 0x46381e,
  0x5f3414, 0x304832, 0x564324, 0x3e563a, 0x634d2e, 0x794620, 0x785730, 0x7a5d40,
  0x936339, 0x896849, 0x9c724d, 0x947a5f, 0xa78620, 0xa77d56, 0xad8660, 0xb88f67,
  0xb3926f, 0xc09c75, 0xc7a57f, 0xcbac88, 0xd5b695, 0xc9c2b6, 0xd7ddda, 0xd7ecf8,
];

const ETHAN_PIXEL_STREAM = [
  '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',
  'DUbJGwXDGxPFGwWAUMMM68QaiGrEKJTFGwYHwhzzgSeApMYNYIJ1xhsHhifCKJXHDWFpxhsICsEpMIEnwhrkyCiUxhsJCsMdHIGF',
  'xxsKgR7IGwqAJwKBCcINO2jBHC1ryRsLgyeC08Qd+8YNi8cbDAACwSiUxRsNxhsHaMcbDSnKDVfCDXEFxAhCxRsOAILbgOrFGzFp',
  'whsQyBsPAMAbECMeF8QbD8INaYFJxRsQgk4lJCLAKEmBaAbWGxEAJSMeHiSBToAhxRsSgQXJGxKAJx8baIInyiiUyRsTgHUfGRUX',
  'wCkJ2BsUKSDAGu8TwSiUgALFKJTLGxUAHsANthDDGxbAC8HRGxYpFxsehSeAbMAYkcAmy8IbF8cG3RYXGRPGGdwDAsIZ9c0bGAAM',
  'DCnGDFuEJ9EbGccMgoUnac4LFIwngyjOF9iTTpsn1ihGrk7AGL+dJ8AcnADCC0tpj+oBgxuKJ4EMN8MdEcAasIQnCQXPCtzCGQTB',
  'C47FKLs6AcQMaIAnwydCywtoLcYaN4QnBponBcUn+JMnxBuawyfRlSeDnYDqgHXAA2aTJ4B2asECvsIat5QnwCdeBMABEZl1gycI',
  'BIMnaJd1whnJnZwDwRsugyfUKQkpgCeBKIQnadIMiQHAMZbAJ/rCKTDBAgY7wg1aKQHEEWXSG1cvwwGGgE/YG1eBfsMbMponAMAa',
  '59MpCjOAJ8EbNMUoyz3GGzXPEGIxxhs2micpxBs33A3IwSEq0xs4AP8bOS3/Gzku/xs5L/8bOTD/Gzkw/xs5Mf8bOTD/Gzkx/xs5',
  'Mf8bOTD/Gzkr/xs5Lv8bOf8bOf8bOf8bOf8bOf8bOWj/Gzlp/xs5/xs5/xs5/xs5/xs5/xs5/xs5B+YbOQfiGzkV4Rs5Iv8bOesb',
  'OSHiGzkh/xs50hs5xBlx/xs5Kf8bOWn/GzkpvyYxvyYx/xs5Mv8bOS//Gzkw/xs5MP8bOTD/Gzkx/xs5Lv8bOTD/Gzku/xs5MP8b',
  'OTr/Gzku/xs5MP8bOTL/Gzky/xs5Mv8bOTLBGznHQ83ZGznADUTCQ83/Gzn/Gzkv/xs5M/8bOS7/Gzkv/xs5/xs5/xs5af8bOf8b',
  'Of8bOWj/Gzlp/xs5/xs5/xs5xUPN/xs5/xs5/xs5/xs5/xs5/xs5/xs5/xs5aP8bOf8bOSv/Gzk3/xs5Mv8bOTL/Gzky/xs5M/8b',
  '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'
].join('');

export const ETHAN_SPRITESHEET: ProceduralSpritesheetDef = {
  key: ETHAN_TEXTURE_KEY,
  frameWidth: ETHAN_FRAME_WIDTH,
  frameHeight: ETHAN_FRAME_HEIGHT,
  cols: 6,
  palette: ETHAN_PALETTE,
  stream: ETHAN_PIXEL_STREAM,
  frames: [
  { kind: 'direct', ox: 32, oy: 4, w: 39, h: 90 }, // [0] walk-down 0
  { kind: 'direct', ox: 32, oy: 4, w: 38, h: 91 }, // [1] walk-down 1
  { kind: 'direct', ox: 32, oy: 4, w: 38, h: 90 }, // [2] walk-down 2
  { kind: 'direct', ox: 30, oy: 4, w: 39, h: 91 }, // [3] walk-down 3
  { kind: 'direct', ox: 31, oy: 4, w: 38, h: 90 }, // [4] walk-down 4
  { kind: 'direct', ox: 29, oy: 4, w: 39, h: 91 }, // [5] walk-down 5
  { kind: 'direct', ox: 37, oy: 4, w: 32, h: 89 }, // [6] walk-left 0
  { kind: 'direct', ox: 27, oy: 4, w: 45, h: 89 }, // [7] walk-left 1
  { kind: 'direct', ox: 30, oy: 3, w: 42, h: 89 }, // [8] walk-left 2
  { kind: 'direct', ox: 26, oy: 4, w: 45, h: 89 }, // [9] walk-left 3
  { kind: 'direct', ox: 28, oy: 3, w: 47, h: 89 }, // [10] walk-left 4
  { kind: 'direct', ox: 24, oy: 4, w: 45, h: 89 }, // [11] walk-left 5
  { kind: 'mirrorDelta', src: 6, ox: 36, oy: 6, patch: [27,1,4,9,2,0,23,2,16,10,4,11,8,5,4,15,5,21,21,6,21,23,6,19,29,7,11,20,8,16,23,8,11,24,8,16,28,8,11,29,8,11,7,9,2,20,9,21,22,9,31,23,9,11,24,9,8,7,10,2,8,10,4,18,10,8,27,10,4,30,10,2,8,11,4,12,11,19,16,11,11,20,11,19,23,11,8,24,11,31,26,11,26,8,12,4,11,12,16,15,12,19,16,12,11,17,12,35,23,12,18,24,12,33,8,13,4,15,13,19,16,13,8,21,13,40,22,13,20,23,13,16,28,13,11,8,14,2,9,14,8,11,14,19,15,14,24,22,14,26,23,14,24,7,15,0,22,15,35,9,16,2,14,16,26,15,16,31,25,16,32,8,17,8,25,17,33,12,18,11,15,18,25,9,19,3,10,19,5,11,19,4,12,19,11,20,19,33,23,19,33,24,19,31,27,19,27,15,20,19,20,20,32,25,20,31,7,21,1,8,21,1,11,21,15,8,22,5,16,22,7,17,22,19,18,22,24,25,22,16,26,22,4,27,22,1,14,23,18,21,23,25,22,23,21,24,23,5,26,23,3,28,23,1,5,24,3,7,24,7,16,24,18,19,24,7,20,24,26,22,24,21,29,24,1,5,25,1,6,25,10,21,25,8,30,25,1,4,26,2,5,26,7,29,26,2,30,26,1,26,27,7,30,27,1,3,28,2,15,28,18,18,28,15,19,28,18,29,28,2,30,28,1,19,29,20,25,29,7,30,29,1,4,30,7,28,30,10,30,30,1,1,31,1,2,31,2,30,31,1,1,32,1,2,32,2,26,32,20,29,32,2,30,32,1,1,33,1,2,33,2,10,33,15,19,33,15,28,33,10,30,33,1,1,34,1,2,34,2,9,34,20,10,34,15,25,34,18,30,34,1,1,35,1,2,35,2,19,35,15,25,35,18,30,35,1,1,36,1,2,36,2,10,36,7,25,36,18,30,36,1,1,37,1,2,37,2,8,37,18,10,37,10,25,37,18,30,37,1,1,38,2,30,38,1,1,39,3,10,39,10,30,39,1,7,40,20,9,40,7,25,40,15,28,40,7,30,40,1,17,41,15,28,41,7,30,41,1,1,42,3,10,42,7,16,42,15,24,42,10,28,42,7,30,42,1,1,43,3,8,43,20,24,43,10,30,43,1,1,44,3,8,44,20,9,44,7,18,44,18,26,44,15,30,44,1,1,45,3,9,45,7,30,45,1,1,46,3,9,46,7,10,46,7,28,46,7,29,46,2,30,46,1,8,47,15,11,47,15,24,47,7,29,47,2,30,47,1,28,48,5,29,48,1,30,48,1,8,49,20,24,49,5,30,49,8,1,50,0,8,50,34,9,50,16,25,50,7,26,50,10,10,51,21,23,51,6,28,51,19,7,52,34,10,52,21,23,52,6,27,52,21,7,53,34,10,53,21,11,53,5,30,53,26,7,54,34,8,54,27,9,54,21,10,54,13,30,54,26,8,55,26,27,55,24,28,55,25,3,56,32,5,56,32,7,56,32,8,56,26,21,56,6,28,56,25,31,56,22,2,57,23,10,57,6,21,57,3,10,58,6,27,58,2,8,59,2,27,59,1,11,60,9,19,61,3,26,61,2,8,63,3,8,64,3,8,65,3,18,65,5,8,66,3,27,66,1,8,67,3,23,67,6,26,67,1,8,68,3,23,68,9,8,69,3,17,69,9,26,69,1,8,70,3,10,70,13,15,70,13,24,70,6,8,71,3,8,72,3,8,73,3,9,73,9,8,74,3,8,75,3,9,75,9,8,77,3,8,78,3,8,79,3,8,80,3,25,80,1,26,80,1,8,81,3,26,81,1,27,81,1,8,82,3,26,82,2,27,82,1,20,83,3,27,83,1,28,83,1,29,83,2,9,84,2,10,84,5,16,84,8,19,84,2,20,84,2,28,84,1,8,85,2,9,85,1,10,85,5,16,85,11,28,85,5,8,86,2,31,86,1,18,88,3] }, // [12] walk-right 0
  { kind: 'mirror', src: 11, ox: 33, oy: 7 }, // [13] walk-right 1
  { kind: 'mirror', src: 8, ox: 31, oy: 6 }, // [14] walk-right 2
  { kind: 'mirror', src: 9, ox: 31, oy: 7 }, // [15] walk-right 3
  { kind: 'mirror', src: 10, ox: 26, oy: 6 }, // [16] walk-right 4
  { kind: 'mirror', src: 7, ox: 30, oy: 7 }, // [17] walk-right 5
  { kind: 'direct', ox: 31, oy: 8, w: 40, h: 89 }, // [18] walk-up 0
  { kind: 'direct', ox: 33, oy: 8, w: 40, h: 89 }, // [19] walk-up 1
  { kind: 'direct', ox: 29, oy: 8, w: 42, h: 89 }, // [20] walk-up 2
  { kind: 'direct', ox: 29, oy: 8, w: 42, h: 89 }, // [21] walk-up 3
  { kind: 'direct', ox: 29, oy: 8, w: 42, h: 89 }, // [22] walk-up 4
  { kind: 'direct', ox: 28, oy: 8, w: 42, h: 89 }, // [23] walk-up 5
  { kind: 'clonePatch', src: 0, copyRect: { fromFrame: 3, sx: 44, sy: 16, dx: 46, dy: 16, w: 12, h: 2 } }, // [24] idle-down blink (procedural)
  { kind: 'clonePatch', src: 6, pixels: [45, 17, 32, 46, 17, 35, 47, 17, 35, 48, 17, 32, 45, 18, 11, 46, 18, 11, 47, 18, 11, 48, 18, 32] }, // [25] idle-left blink (procedural)
  { kind: 'clonePatch', src: 12, pixels: [56, 19, 32, 57, 19, 35, 58, 19, 35, 59, 19, 32, 56, 20, 32, 57, 20, 11, 58, 20, 11, 59, 20, 11] }, // [26] idle-right blink (procedural)
  ],
};

// ============================================================================
// Whisper Valley Rebuild — Ethan Braves Crisp 1×1 Pixel-Art Overhaul
// Upgrades all 27 animation frames (4 walk directions + 3 idle blinks):
//  - Warm chestnut hair & high-contrast warm peach facial modeling + crisp eyes
//  - Open olive-moss field jacket with V-collar, lapels, diagonal pockets & hem
//  - Distinct dark warm chocolate-brown inner shirt clearly framed by the jacket
//  - Crisp slate-indigo blue jeans with modeled thigh highlights & waistband
//  - Warm chestnut-brown leather boots & hue-shifted 1px dark silhouette ink
// ============================================================================

type EthanOrientation = 'front' | 'side-left' | 'side-right' | 'back';

interface DecodedEthanFrame {
  readonly ox: number;
  readonly oy: number;
  readonly w: number;
  readonly h: number;
  readonly data: Uint8Array;
}

const JACKET_BRIGHT_IDX = new Set([14, 15, 18, 20]);
const JACKET_ALL_IDX = new Set([7, 10, 14, 15, 18, 20]);
const JEANS_IDX = new Set([6, 9, 13]);
const SKIN_IDX = new Set([12, 17, 22, 24, 25, 26, 27, 28, 30, 31, 32, 33, 34, 35, 36, 37]);
const OUTLINE_IDX = new Set([1, 2, 3, 5, 7]);
const SHIRT_CANDIDATE_IDX = new Set([5, 7, 10]);

function rgbToAbgr(rgb: number): number {
  const r = (rgb >> 16) & 0xff;
  const g = (rgb >> 8) & 0xff;
  const b = rgb & 0xff;
  return (0xff << 24) | (b << 16) | (g << 8) | r;
}

function getFrameOrientation(frameIdx: number): EthanOrientation {
  if (frameIdx <= 5 || frameIdx === 24) return 'front';
  if ((frameIdx >= 6 && frameIdx <= 11) || frameIdx === 25) return 'side-left';
  if ((frameIdx >= 12 && frameIdx <= 17) || frameIdx === 26) return 'side-right';
  return 'back';
}

/**
 * Region-aware Rebuild color remap for Ethan Braves, matching the reference
 * color sheet while preserving every subtle 1×1 anatomical shading step.
 */
function remapEthanPixel(
  y: number,
  palIdx: number,
  orient: EthanOrientation,
  baseHex: number
): number {
  // 1) Crisp bright eyes & sclera (warm bright white)
  if (palIdx === 38) return 0xebe3d8;
  if (palIdx === 39) return 0xf7f2ea;
  if (palIdx === 40) return 0xfffbf5;

  // 2) Warm golden-peach skin ramp (zero muddy grayish-tan desaturation)
  switch (palIdx) {
    case 12:
      return 0x693c1e;
    case 17:
      return 0x7d4a27;
    case 22:
      return 0x8f5730;
    case 24:
      return 0x996038;
    case 25:
      return 0xa86d42;
    case 26:
      return 0xb07549;
    case 27:
      return 0xb87e51;
    case 28:
      return 0xbf8557;
    case 30:
      return 0xc98f60;
    case 31:
      return 0xd19868;
    case 32:
      return 0xd9a171;
    case 33:
      return 0xdea778;
    case 34:
      return 0xe3ae80;
    case 35:
      return 0xe8b689;
    case 36:
      return 0xedbe93;
    case 37:
      return 0xf2c89f;
  }

  // 3) Warm chestnut-brown leather boots / shoes (y >= 81)
  if (y >= 81) {
    if (palIdx === 1 || palIdx === 2) return 0x140a05;
    if (palIdx === 3) return orient === 'back' ? 0x261309 : 0x1a0d06;
    if (palIdx === 4) return orient === 'back' ? 0x542e16 : 0x2b160a;
    if (palIdx === 5) return orient === 'back' ? 0x422310 : 0x2b160a;
    if (palIdx === 7) return 0x29150a;
    if (palIdx === 8) return 0x4d2912;
    if (palIdx === 11) return 0x66391b;
    if (palIdx === 16 || palIdx === 19 || palIdx === 21) return 0x734221;
  }

  // 4) Hair, eyebrows & pupils (y <= 21)
  if (y <= 21) {
    if (palIdx === 4) return 0x211206;
    if (palIdx === 8) {
      // Razor-sharp espresso pupils on eye rows vs warm dark-brown brows/hair
      if (orient !== 'back' && y >= 12 && y <= 14) return 0x1a0e06;
      return 0x331c0a;
    }
    if (palIdx === 11) return 0x4d2b10;
    if (palIdx === 16) return 0x643b17;
    if (palIdx === 19) return 0x7b4b1f;
    if (palIdx === 21) return 0x915b29;
    if (palIdx === 23) return 0xa46b33;
    if (palIdx === 29) return 0x8f5d28;
  }

  // 5) Slate-indigo blue jeans (y >= 49)
  if (y >= 49) {
    if (palIdx === 5) return 0x161f2c;
    if (palIdx === 6) return 0x1f2b3d;
    if (palIdx === 9) return 0x2d3f57;
    if (palIdx === 13) return 0x405775;
    if (palIdx === 1 || palIdx === 2 || palIdx === 3) return 0x10151f;
  }

  // 6) Olive-moss open field jacket (y = 20..52)
  if (palIdx === 7) return 0x1f2913;
  if (palIdx === 10) return 0x2e3b1c;
  if (palIdx === 14 || palIdx === 15) return 0x405027;
  if (palIdx === 18) return 0x536633;
  if (palIdx === 20) return 0x677d40;
  if (palIdx === 1 || palIdx === 2 || palIdx === 3 || palIdx === 5) return 0x13180c;

  // Fallback for minor warm accents (hair/outline stray pixels in mid-body)
  if (palIdx === 4) return 0x241408;
  if (palIdx === 8) return 0x3a210e;
  if (palIdx === 11) return 0x523014;
  if (palIdx === 16) return 0x663d19;
  if (palIdx === 19) return 0x7a4b20;
  if (palIdx === 21) return 0x8f5b2a;
  if (palIdx === 23) return 0xa16932;

  return baseHex;
}

/**
 * Applies hand-crafted 1×1 Rebuild pixel-art details onto each frame:
 *  - Front frames: warm dark-brown inner shirt, crisp open jacket lapels,
 *    diagonal side pockets, ribbed hem, denim thigh highlights & boot toes.
 *  - Side frames: collar/chest brown shirt peek, olive lapel highlight,
 *    hip pocket seam, denim highlight & boot toe cap.
 *  - Back frames: structured olive shoulder yoke seam, center seam, ribbed hem,
 *    rear jeans pocket accents & brown boot heels.
 *  - All frames: hue-shifted 1px dark silhouette sharpening for razor clarity.
 */
function enhanceEthanFrame(
  frameIdx: number,
  grid: DecodedEthanFrame,
  rgba: Uint32Array
): void {
  const { w, h, data } = grid;
  const orient = getFrameOrientation(frameIdx);

  const getIdx = (x: number, y: number): number => {
    if (x < 0 || x >= w || y < 0 || y >= h) return 0;
    return data[y * w + x];
  };
  const setPx = (x: number, y: number, hex: number): void => {
    if (x < 0 || x >= w || y < 0 || y >= h) return;
    rgba[y * w + x] = rgbToAbgr(hex);
  };
  const setIf = (x: number, y: number, hex: number, pred: (p: number) => boolean): void => {
    const p = getIdx(x, y);
    if (p !== 0 && pred(p)) {
      rgba[y * w + x] = rgbToAbgr(hex);
    }
  };

  if (orient === 'front') {
    const midX = Math.floor(w / 2);
    // Track inner brown shirt bounds per row (y = 24..48)
    let avgL = midX - 3;
    let avgR = midX + 2;
    let sumL = 0;
    let sumR = 0;
    let countRows = 0;

    for (let y = 24; y <= 48; y++) {
      // Find contiguous dark center strip flanked by bright jacket panels
      let leftWall = -1;
      for (let x = midX; x >= Math.max(4, midX - 8); x--) {
        if (JACKET_BRIGHT_IDX.has(getIdx(x, y))) {
          leftWall = x;
          break;
        }
      }
      let rightWall = -1;
      for (let x = midX; x <= Math.min(w - 5, midX + 8); x++) {
        if (JACKET_BRIGHT_IDX.has(getIdx(x, y))) {
          rightWall = x;
          break;
        }
      }

      if (leftWall !== -1 && rightWall !== -1 && rightWall - leftWall >= 4 && rightWall - leftWall <= 11) {
        const sL = leftWall + 1;
        const sR = rightWall - 1;
        sumL += sL;
        sumR += sR;
        countRows++;

        // 1) Paint distinct warm dark-brown inner shirt (matching reference)
        for (let x = sL; x <= sR; x++) {
          const p = getIdx(x, y);
          if (p === 0 || SKIN_IDX.has(p)) continue;
          if (!SHIRT_CANDIDATE_IDX.has(p) && p !== 3 && p !== 2) continue;

          let hex = 0x3d2e27; // warm dark chocolate-brown mid
          if (y <= 25) {
            hex = 0x2a1f1a; // neckline collar shadow
          } else if (y >= 47) {
            hex = 0x241a16; // hem shadow above jeans
          } else if (x === sL || x === sR) {
            hex = 0x271d18; // inner crease under jacket lapels
          } else if (x >= sL + 2 && x <= sR - 2 && y >= 27 && y <= 43) {
            hex = 0x4a3830; // soft warm chest highlight
          }
          setPx(x, y, hex);
        }

        // 2) Crisp open olive jacket lapels framing the brown shirt
        if (y >= 25 && y <= 47) {
          setIf(leftWall, y, 0x1c2510, (p) => JACKET_ALL_IDX.has(p));
          setIf(rightWall, y, 0x1c2510, (p) => JACKET_ALL_IDX.has(p));
        }
        if (y >= 25 && y <= 45) {
          setIf(leftWall - 1, y, 0x6a8042, (p) => JACKET_BRIGHT_IDX.has(p));
          setIf(rightWall + 1, y, 0x6a8042, (p) => JACKET_BRIGHT_IDX.has(p));
        }
      }
    }

    if (countRows > 0) {
      avgL = Math.round(sumL / countRows);
      avgR = Math.round(sumR / countRows);
    }

    // 3) Signature diagonal lower olive jacket pockets (matching reference art)
    for (let step = 0; step < 5; step++) {
      const py = 40 + step;
      // Left jacket panel pocket (slants down-inward toward center)
      const lx = avgL - 7 + step;
      setIf(lx, py, 0x1d2611, (p) => JACKET_ALL_IDX.has(p));
      setIf(lx + 1, py - 1, 0x6c8244, (p) => JACKET_BRIGHT_IDX.has(p));
      // Right jacket panel pocket (slants down-inward toward center)
      const rx = avgR + 7 - step;
      setIf(rx, py, 0x1d2611, (p) => JACKET_ALL_IDX.has(p));
      setIf(rx - 1, py - 1, 0x6c8244, (p) => JACKET_BRIGHT_IDX.has(p));
    }

    // 4) Ribbed dark-olive waist hem along both jacket panels (y = 46..48)
    for (let x = 3; x < w - 3; x++) {
      if (x >= avgL && x <= avgR) continue; // keep brown shirt uninterrupted
      setIf(x, 47, 0x232e15, (p) => JACKET_ALL_IDX.has(p));
      setIf(x, 48, 0x161d0d, (p) => JACKET_ALL_IDX.has(p) || p === 5);
    }

    // 5) Crisp blue jeans waistband & modeled thigh/knee highlight clusters
    for (let x = 6; x < w - 6; x++) {
      setIf(x, 49, x % 4 === 0 ? 0x2c3c52 : 0x17202e, (p) => JEANS_IDX.has(p) || p === 5);
    }
    for (let y = 57; y <= 67; y++) {
      for (let x = 8; x < w - 8; x++) {
        if (getIdx(x, y) === 13 && getIdx(x - 1, y) === 13 && getIdx(x + 1, y) === 13) {
          setPx(x, y, 0x4d6687);
        }
      }
    }
    // Crisp dark denim cuff above brown boots
    for (let x = 6; x < w - 6; x++) {
      setIf(x, 80, 0x192333, (p) => JEANS_IDX.has(p));
    }

    // 6) Chestnut-brown boot toe cap highlights (y = 84..86)
    for (let y = 84; y <= 86; y++) {
      for (let x = 7; x < w - 7; x++) {
        const p = getIdx(x, y);
        if (p === 8 || p === 11) {
          const leftSame = getIdx(x - 1, y) === 8 || getIdx(x - 1, y) === 11;
          const rightSame = getIdx(x + 1, y) === 8 || getIdx(x + 1, y) === 11;
          if (leftSame && rightSame && y <= 85) {
            setPx(x, y, 0x734221);
          }
        }
      }
    }
  } else if (orient === 'side-left' || orient === 'side-right') {
    const facingLeft = orient === 'side-left';
    const isIdleSide = frameIdx === 6 || frameIdx === 12 || frameIdx === 25 || frameIdx === 26;

    // 1) Warm brown inner shirt peek at front collar (y = 22..26)
    for (let y = 22; y <= 26; y++) {
      for (let x = 2; x < w - 2; x++) {
        const p = getIdx(x, y);
        if (!SHIRT_CANDIDATE_IDX.has(p)) continue;
        // Only paint right next to lower neck skin on the front half
        const frontHalf = facingLeft ? x < w * 0.58 : x > w * 0.42;
        if (!frontHalf) continue;
        if (SKIN_IDX.has(getIdx(x, y - 1)) || SKIN_IDX.has(getIdx(x, y - 2))) {
          setPx(x, y, y === 22 ? 0x2b1f1a : 0x3e2f28);
        }
      }
    }

    // 2) On idle side frames, reveal crisp warm brown shirt sliver in open front lapel gap
    if (isIdleSide) {
      for (let y = 27; y <= 46; y++) {
        const startX = facingLeft ? 6 : w - 12;
        const endX = facingLeft ? 12 : w - 7;
        for (let x = startX; x <= endX; x++) {
          if (getIdx(x, y) === 10) {
            const isInner = getIdx(x - 1, y) === 10 && getIdx(x + 1, y) === 10;
            setPx(x, y, isInner ? 0x3d2e27 : 0x291e19);
          }
        }
      }
    }

    // 3) Crisp side-profile olive jacket ribbed hem & thigh denim highlight
    for (let x = 2; x < w - 2; x++) {
      setIf(x, 47, 0x232e15, (p) => JACKET_ALL_IDX.has(p));
    }
    for (let y = 58; y <= 70; y++) {
      for (let x = 3; x < w - 3; x++) {
        if (getIdx(x, y) === 13 && getIdx(x - 1, y) === 13 && getIdx(x + 1, y) === 13) {
          setPx(x, y, 0x4d6687);
        }
      }
    }

    // 4) Chestnut-brown boot toe highlight (y = 83..86)
    for (let y = 83; y <= 86; y++) {
      for (let x = 2; x < w - 2; x++) {
        const p = getIdx(x, y);
        if ((p === 8 || p === 11) && getIdx(x - 1, y) !== 0 && getIdx(x + 1, y) !== 0 && y <= 85) {
          setPx(x, y, 0x703f1f);
        }
      }
    }
  } else {
    // ── Back frames (walk-up 18..23) ──
    const midX = Math.floor(w / 2);

    // 1) Structured olive jacket shoulder yoke seam & upper highlight (y = 27..29)
    for (let x = 6; x < w - 6; x++) {
      setIf(x, 27, 0x6b8243, (p) => JACKET_BRIGHT_IDX.has(p));
      setIf(x, 28, 0x2a361a, (p) => JACKET_ALL_IDX.has(p));
    }
    // Subtle vertical center back seam (y = 29..47)
    for (let y = 29; y <= 47; y++) {
      setIf(midX, y, 0x324020, (p) => JACKET_ALL_IDX.has(p));
    }
    // Ribbed dark-olive back hem (y = 48..50)
    for (let x = 4; x < w - 4; x++) {
      setIf(x, 49, 0x232e15, (p) => JACKET_ALL_IDX.has(p));
      setIf(x, 50, 0x161d0d, (p) => JACKET_ALL_IDX.has(p) || p === 5);
    }
    // Crisp blue jeans rear pocket accents (y = 55..58) & thigh highlights
    for (const px of [midX - 5, midX - 4, midX - 3, midX + 3, midX + 4, midX + 5]) {
      setIf(px, 55, 0x1a2433, (p) => JEANS_IDX.has(p));
      setIf(px, 58, 0x455d7d, (p) => JEANS_IDX.has(p));
    }
    for (let y = 60; y <= 70; y++) {
      for (let x = 8; x < w - 8; x++) {
        if (getIdx(x, y) === 13 && getIdx(x - 1, y) === 13 && getIdx(x + 1, y) === 13) {
          setPx(x, y, 0x4d6687);
        }
      }
    }
    // Warm chestnut-brown boot heel highlight (y = 84..86)
    for (let y = 84; y <= 86; y++) {
      for (let x = 8; x < w - 8; x++) {
        const p = getIdx(x, y);
        if ((p === 4 || p === 5) && getIdx(x - 1, y) !== 0 && getIdx(x + 1, y) !== 0 && y === 85) {
          setPx(x, y, 0x63381b);
        }
      }
    }
  }

  // ── Universal Pass: Hue-shifted 1px crisp silhouette outline sharpening ──
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const p = data[y * w + x];
      if (p === 0 || SKIN_IDX.has(p)) continue;
      if (!OUTLINE_IDX.has(p)) continue;

      const touchesAir =
        x === 0 ||
        x === w - 1 ||
        y === 0 ||
        y === h - 1 ||
        data[y * w + (x - 1)] === 0 ||
        data[y * w + (x + 1)] === 0 ||
        data[(y - 1) * w + x] === 0 ||
        data[(y + 1) * w + x] === 0;

      if (!touchesAir) continue;

      if (y <= 14) {
        setPx(x, y, 0x211206); // crisp dark espresso hair outline
      } else if (y >= 82) {
        setPx(x, y, 0x140a04); // crisp dark leather boot outline
      } else if (y >= 50) {
        setPx(x, y, 0x0f141f); // crisp dark indigo denim outline
      } else {
        setPx(x, y, 0x12170b); // crisp dark olive jacket outline
      }
    }
  }
}

function buildEthanRebuildSpritesheet(def: ProceduralSpritesheetDef): HTMLCanvasElement {
  const { frameWidth, frameHeight, cols, palette, stream, frames } = def;
  const rows = Math.ceil(frames.length / cols);
  const canvasW = cols * frameWidth;
  const canvasH = rows * frameHeight;

  let expectedBytes = 0;
  for (const op of frames) {
    if (op.kind === 'direct') {
      expectedBytes += op.w * op.h;
    }
  }

  const raw = decodePixelStream(stream, expectedBytes);
  const resolved: DecodedEthanFrame[] = new Array(frames.length);
  let cursor = 0;

  for (let idx = 0; idx < frames.length; idx++) {
    const op = frames[idx];
    if (op.kind === 'direct') {
      const size = op.w * op.h;
      resolved[idx] = {
        ox: op.ox,
        oy: op.oy,
        w: op.w,
        h: op.h,
        data: raw.subarray(cursor, cursor + size),
      };
      cursor += size;
    } else if (op.kind === 'mirror') {
      const src = resolved[op.src];
      const mirrored = new Uint8Array(src.w * src.h);
      for (let y = 0; y < src.h; y++) {
        const rowOff = y * src.w;
        for (let x = 0; x < src.w; x++) {
          mirrored[rowOff + x] = src.data[rowOff + (src.w - 1 - x)];
        }
      }
      resolved[idx] = { ox: op.ox, oy: op.oy, w: src.w, h: src.h, data: mirrored };
    } else if (op.kind === 'mirrorDelta') {
      const src = resolved[op.src];
      const mirrored = new Uint8Array(src.w * src.h);
      for (let y = 0; y < src.h; y++) {
        const rowOff = y * src.w;
        for (let x = 0; x < src.w; x++) {
          mirrored[rowOff + x] = src.data[rowOff + (src.w - 1 - x)];
        }
      }
      const patch = op.patch;
      for (let p = 0; p < patch.length; p += 3) {
        mirrored[patch[p + 1] * src.w + patch[p]] = patch[p + 2];
      }
      resolved[idx] = { ox: op.ox, oy: op.oy, w: src.w, h: src.h, data: mirrored };
    } else if (op.kind === 'clonePatch') {
      const src = resolved[op.src];
      const cloned = new Uint8Array(src.data);
      if (op.copyRect) {
        const { fromFrame, sx, sy, dx, dy, w, h } = op.copyRect;
        const donor = resolved[fromFrame];
        for (let ry = 0; ry < h; ry++) {
          const donorY = sy + ry - donor.oy;
          const targetY = dy + ry - src.oy;
          if (donorY < 0 || donorY >= donor.h || targetY < 0 || targetY >= src.h) continue;
          for (let rx = 0; rx < w; rx++) {
            const donorX = sx + rx - donor.ox;
            const targetX = dx + rx - src.ox;
            if (donorX < 0 || donorX >= donor.w || targetX < 0 || targetX >= src.w) continue;
            const val = donor.data[donorY * donor.w + donorX];
            if (val !== 0) {
              cloned[targetY * src.w + targetX] = val;
            }
          }
        }
      }
      if (op.pixels) {
        for (let p = 0; p < op.pixels.length; p += 3) {
          const lx = op.pixels[p] - src.ox;
          const ly = op.pixels[p + 1] - src.oy;
          const pv = op.pixels[p + 2];
          if (lx >= 0 && lx < src.w && ly >= 0 && ly < src.h) {
            cloned[ly * src.w + lx] = pv;
          }
        }
      }
      resolved[idx] = { ox: src.ox, oy: src.oy, w: src.w, h: src.h, data: cloned };
    }
  }

  const canvas = document.createElement('canvas');
  canvas.width = canvasW;
  canvas.height = canvasH;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  const imageData = ctx.createImageData(canvasW, canvasH);
  const pixels32 = new Uint32Array(imageData.data.buffer);

  for (let idx = 0; idx < resolved.length; idx++) {
    const grid = resolved[idx];
    const orient = getFrameOrientation(idx);
    const frameRgba = new Uint32Array(grid.w * grid.h);

    for (let y = 0; y < grid.h; y++) {
      const rowOff = y * grid.w;
      for (let x = 0; x < grid.w; x++) {
        const palIdx = grid.data[rowOff + x];
        if (palIdx === 0) continue;
        const hex = remapEthanPixel(y, palIdx, orient, palette[palIdx - 1]);
        frameRgba[rowOff + x] = rgbToAbgr(hex);
      }
    }

    enhanceEthanFrame(idx, grid, frameRgba);

    const col = idx % cols;
    const row = Math.floor(idx / cols);
    const baseX = col * frameWidth + grid.ox;
    const baseY = row * frameHeight + grid.oy;

    for (let y = 0; y < grid.h; y++) {
      const dstRow = (baseY + y) * canvasW + baseX;
      const srcRow = y * grid.w;
      for (let x = 0; x < grid.w; x++) {
        const px = frameRgba[srcRow + x];
        if (px !== 0) {
          pixels32[dstRow + x] = px;
        }
      }
    }
  }

  ctx.putImageData(imageData, 0, 0);
  return canvas;
}

/**
 * Generates and registers Ethan Braves's upgraded Rebuild procedural spritesheet
 * into Phaser's texture cache with NEAREST pixel-art filtering.
 */
export function registerEthanTexture(scene: Phaser.Scene): void {
  if (scene.textures.exists(ETHAN_SPRITESHEET.key)) {
    return;
  }

  const canvas = buildEthanRebuildSpritesheet(ETHAN_SPRITESHEET);
  const texture = scene.textures.addCanvas(ETHAN_SPRITESHEET.key, canvas);
  if (!texture) return;

  texture.setFilter(Phaser.Textures.FilterMode.NEAREST);

  for (let idx = 0; idx < ETHAN_SPRITESHEET.frames.length; idx++) {
    const col = idx % ETHAN_SPRITESHEET.cols;
    const row = Math.floor(idx / ETHAN_SPRITESHEET.cols);
    texture.add(
      idx,
      0,
      col * ETHAN_SPRITESHEET.frameWidth,
      row * ETHAN_SPRITESHEET.frameHeight,
      ETHAN_SPRITESHEET.frameWidth,
      ETHAN_SPRITESHEET.frameHeight
    );
  }
}
