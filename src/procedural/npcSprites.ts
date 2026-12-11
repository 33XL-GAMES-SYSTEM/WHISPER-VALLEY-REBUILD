import Phaser from 'phaser';
import {
  decodePixelStream,
  ProceduralSpritesheetDef,
} from './PixelCodec';

export type NPCDefaultFacing = 'left' | 'right' | 'front';

export interface ProceduralNPCConfig {
  readonly name: string;
  readonly defaultFacing: NPCDefaultFacing;
  readonly def: ProceduralSpritesheetDef;
}

export const NPC_FRAMES = {
  IDLE: 0,
  BLINK: 1,
  STEP_LEFT: 2,
  STEP_RIGHT: 3,
} as const;

export const NPC_SCALE = 1.7;

export const NPC_SPRITES: Record<string, ProceduralNPCConfig> = {
  'npc-1': {
    name: 'Sebastian',
    defaultFacing: 'left',
    def: {
      key: 'npc-1',
      frameWidth: 41,
      frameHeight: 100,
      cols: 4,
      palette: [
      0x070203, 0x210103, 0x120a07, 0x241108, 0x291f1a, 0x4a2c1e, 0x433630, 0x683a23,
      0x4e4746, 0x6c4a3b, 0x585a5d, 0x8b5036, 0x766857, 0x6c6b6d, 0xa26143, 0x75777a,
      0x9a6d56, 0xb56e49, 0x8b7d6b, 0x768297, 0x868583, 0x9c8c79, 0xca7f54, 0xd18a5f,
      0x9d9e9b, 0xab9c88, 0xa9aba8, 0xb9a996, 0xb7b6b6, 0xc1c5c5, 0xd1e6f7, 0xdce7f5,
      ],
      stream: [
      'MA4JC24OQRCDJQ5rGRAOFTsZEBAeaxsZahUOgDI5GRAVgyYegiYbHYEKCTgLFRmCJR0dG2iBJGkbG41QCxWGG4RVaR0di3gL',
      'DhUVGYMogEyDnWqBCjILEBkZFRAVbYgngFAyCxAbwAEBEA3BAQ2FJ4JbiycZExEPDxKCA2gNDRWBooGAaA6HKYCcDRESFxJv',
      'ERYbgfJqDsYBFgsOExEXGBgXgQJoGIAwFhmCJICyiCcJCxERGGqALGiAKmgOgfkZgNYLhycAFgjAAc6BUsIB2BEXEIBPHYAm',
      'EA4HMoQnFxgJwQImERcOGRkcgHMQiMIqBoAigm2EdRIOGhoZFhOOJwcFBx6AIRiACB0cgScOEMABG40nBQEJIByASwUBBR8f',
      'gifAAUqUJxcYBQOaJwoKDRqATRiAHIF1FxFogXWLJgAGEhIXDBKBKGmBxMIBtwsGNYAnEoInhfISgScKBDYGEg8XGAwMD4Mk',
      'aRISCAqOJgAHgCeESGoYGBISCmg4BIFOgpASwgFkDxIKOwYKgZBpg3IMCAgGDQnPA9UIgUdsGA8MDAgKCQICATkHBAaFJ4Al',
      'ERMTCwJoAQEFNoAVgJlrEQwMExoWDoASaAMUNAGAEwUGgJIGBwoRFhocHAaBJQSBFjEBA4ERCRMIDIDsDxMWGhobhicCAYWj',
      'AQMDgRALFgqAJxERGmgHBYJzgicCBIIoGQGCJWgJGgyAJ4ByGhwHgyFvgCkBgZhqCRoRDBEWBw0WHBqJTWsphyccGgYRGhMK',
      'DRoaB5knGhoFgL4KBQ2CJop4KYpOgJlohSEEhyopiScTGhyAKITTjifCAREJHByAJ4BOkCcBBYBNgycHhE4WgycEaYcnaYZO',
      'gicWhieIxoknGoEnGhYThXWhJ4EjkicHhSeCIosnA5AngA6D5YpOhuqGTmqfJ5DDgHWHJxYTGhoWFg2T6ognDRZpDp0nGoAn',
      'gAXaATiDToAFkOqLnIAnExaUdYdOgXVonnWDJw7EAoGJJ4F2i+oNgCeDIZEnBAcWE4ZOjcOOJxMTh3WGpZEngXVskScDgScT',
      'aZtOAweASYEnlE4DhCcFEw1shidwgScEhCeEJguGRQNsBGgBgwuCFAEFasMEx2qEJ2gEAQkACAwEgycDgieDNWsEDw8RgAIM',
      'CsAGlZYnBAYSwwaXCB0phieN4QgMwQZ7gCkSBCmHToeThCcSDBKAKYAogHaEJ3GED4BOCoInD4EnAgoDwwEqiFGBBQYGCAjB',
      'BiwPDIB1AATAAWNrh6BowQEJCIDAaAwaK8EBimyMJwOAJxIPCMQHWRTGAceLp8AGd8cHyoYnxwHvagUFBASRJ4xOxgaLLK8n',
      'iyi/J3K7J43EvydyvydyvieKKL8nvyeiJxTDBCybJwHDBHF1iicUlCVpiScOliaBfoYnEAEElihoiXVwA8AFO3CAGtEOhIqB',
      'AQXKATYxwAgicDM='
      ].join(''),
      frames: [
        { kind: 'direct', ox: 1, oy: 1, w: 39, h: 98 },
        {
          kind: 'clonePatch',
          src: 0,
          fillRects: [
            [6, 17, 4, 2, 24],
            [6, 19, 4, 1, 5],
            [14, 17, 5, 2, 24],
            [14, 19, 5, 1, 5],
          ],
        },
        { kind: 'stepPose', src: 0, waistY: 75, splitX: 17, liftSide: 'left', liftPx: 2, shiftX: 0, bobY: 1 },
        { kind: 'stepPose', src: 0, waistY: 75, splitX: 17, liftSide: 'right', liftPx: 2, shiftX: 0, bobY: 1 },
      ],
    },
  },
  'npc-2': {
    name: 'John',
    defaultFacing: 'right',
    def: {
      key: 'npc-2',
      frameWidth: 34,
      frameHeight: 97,
      cols: 4,
      palette: [
      0x030608, 0x17150d, 0x0b1a22, 0x29200d, 0x12262e, 0x3c2808, 0x352f1d, 0x2d2f39,
      0x4e3b1f, 0x433e38, 0x5d4b27, 0x7d4422, 0x57585b, 0x705730, 0x446174, 0x975029,
      0x6d6358, 0x7f6435, 0xa75e32, 0x8d6d3a, 0x627a8a, 0x977540, 0x827e75, 0xbe6e3d,
      0x748691, 0xcc7a44, 0xa49073, 0x909595, 0xc48d5d, 0xb1ab96, 0xb6d1c5, 0xebeeec,
      ],
      stream: [
      'MRkBAm8DOQgEcQINDRE1B4AfBm+BLAoziR1tBAgxApAgBgKFIQgBAo0fgRACBS4Ijz+CjgIBLQWAIIUhggmDywYEhCCBQGqF',
      'OYENAoEUjiCDCIAPAhAMAmiEoYUgaQIQbwKFf4ggAgIQE2gaGBoYGBMCARUuCIJtagITCWkYGhoJCQYxgCCDIQIQGAkHCQkY',
      'GBoHiSAAD4AhExgYBAKAWBsKCYBgHgoEM4EgEBMCEBoaHR8FARoYHR8IAjMBgJkQEwYTGmkLC4GeEcoB4AECBxCAYoEggB5o',
      'gMc0gEEJDBCDIGgTDGiLIACAggIMgmBrGBgMNoEgg0GAPYAqiqAqGQOAw4DBbBgTFzgBGIDkwAFbaQ4JNQIBaAKAIAwTGBNo',
      'EAkONQoLFhQUC4AagboHxAH4MAoLEhZpCQ4TgIMQBgkHi50RCxKCIBYLgEMQEAsJEhIEHDIHFGiCIBQOgEIYCQkUFAeIoBcJ',
      'FAvAAfeAZRQSDhATEAuAIAsLxQNAAgcOFIE9Cw4SEhQWDhMUDhQSgC4HLg0JglwWFIB/aBYWBoGIgJIUg4QchB9oFBJoC4Gm',
      'Dg6BHxIOgsYKCYFdbRQLgA2BBGkOEg4EKQQKg9txgyAUgI6AQQQJkyAUEoBkiSAOhyCBEoYggg5pCYDcbIsghUCFIIDnk0AU',
      'h0AUFhSAIA6LQIgghEAUgeCRIIAKhyCEF4UggICBH4YgkMCCCRQHiSASCwfAAiSCGguASoBABw6IIAsHDoEggiHDAUCKQAmC',
      'IIODgCCAApIgg4CAbxQSFIASjCCAFYUgaIEgxgFAgiBohMCBCxIEkSCCoIIfEoAaCw4AB4MgB4MgahQJhiASBwiEQAeAKG2K',
      'IAqDIBQSCQWQIBSCIBLAAz8OB4ggFIGigSAJCgKCWIEgCw5sEoGLDg4JCYAHCQoDgQdpDgQHgSDAAyOBCQsLBIEwAg0AHASA',
      'CIAxBAN1CgsOwQNjBYI4BwVvA4MLAwgHwQVkB2kICgqPIA4MgkAEGsAFOBMLjiATEIIgB8IFVRCHQWwDExOEQGkTEBOEN2+A',
      'QIKAgiAMDBKFIIDIgwgQCcEEyAITExgaDASIH4QgBg0tBgwQEwwEAoMVAQGEHwXGBQUIBwkJhLYBAIUfiCAAFYA1hSABkSCF',
      'H78ggCCOoIogiAswD78giCCPoJ8ghBSeIAMAD8QBAZEggRTEAQG/IDCMIJaAA4IgmMCcIINAwwEtiyCCE5cgaaAgl+Bph0DR',
      'AcBrhcCAQ4IsLg+BdGqG4IAOyQglgCECAgEBDysBAgEDAcYJ/iyAEAKAIwEZKsQLaMUKACqCFAQEgjXGC4gBxQuIAYEVjiBo',
      'hUMBbYExgGdvAA=='
      ].join(''),
      frames: [
        { kind: 'direct', ox: 1, oy: 1, w: 32, h: 95 },
        {
          kind: 'clonePatch',
          src: 0,
          fillRects: [
            [16, 15, 5, 2, 26],
            [16, 17, 5, 1, 4],
            [22, 15, 5, 2, 26],
            [22, 17, 5, 1, 4],
          ],
        },
        { kind: 'stepPose', src: 0, waistY: 69, splitX: 17, liftSide: 'left', liftPx: 2, shiftX: -1, bobY: 1 },
        { kind: 'stepPose', src: 0, waistY: 69, splitX: 17, liftSide: 'right', liftPx: 2, shiftX: 1, bobY: 1 },
      ],
    },
  },
  'npc-3': {
    name: 'Annie',
    defaultFacing: 'front',
    def: {
      key: 'npc-3',
      frameWidth: 41,
      frameHeight: 97,
      cols: 4,
      palette: [
      0x040201, 0x100f0c, 0x0e1719, 0x1f180f, 0x192725, 0x2e2114, 0x1f2f2a, 0x25372f,
      0x2e343e, 0x2d3c47, 0x4c382b, 0x393f4a, 0x5b3c2c, 0x3c4b55, 0x6e432c, 0x714b37,
      0x79492f, 0x825135, 0x50616c, 0x8a583c, 0x5b6d76, 0x955e40, 0x9f6849, 0x667b87,
      0x767d85, 0xa8714f, 0xa59894, 0xb5a096, 0xb7bcc2, 0xbcc7cf, 0xd0d8df, 0xebeeec,
      ],
      stream: [
      'MwFvQwJrBAQCAgRoAgIBATsVBYEebYIykicCBAZxgTCQKQGAS4UngwmAKAYEjSiSJ2gCNgECghqGSGuAdzWDTAQED4FLDYMN',
      'gzGKd4QnBhECgMoUgc6BEYF2jyeAFhYPDQIEFhYXgsBqjidpERQaFBQSEhoXFxYWgAiBFY8nAgQLDRBoFxpoFBAQDw0LlCdq',
      'BASAJhqAxYQOiSfAATUEAgYRERASEhGBJxYREmgQgnYEAgwvhCcSHR0eAgKAJhcQAgEeHRuAJ4DIAhUvAQKBDwYRHh8fhScC',
      'Hx8chCcOL4QnFIFwaoHGaBfAAUCQdRaDHheBA2kXFpOcgycRaYIKgU5pjCcEBhKDThYWhE6E6oacKYMREoBGgU0PD4AmFNAB',
      'X4ITDRIXGhJqERoXGhCSJ2gEAgIGgUdqFxQQwgGFzALoA8IDWA9tBoMPzAK+KQcFgReBmQ8RDxGAJwEOCgo8AQIDEoHDaBKA',
      'JwM5A2sWaBQSFILFFBYUC4IVxwEPCQIHCGkDwgEvFxQXaIAIDQOCFYbEDgMDgicFgEuAImoaFxAQCAWCFWjDAiMCg01ogBPD',
      'AddoBQWEFQjCARQBgiUHhSoHFsABY4NfCAeBUQUFAoDyAoKDBweFPgcLF4IeaQcFgQkHBwMTKQKDC4BxhScWhQuFFAOAnoMn',
      'BQcDhScIDYYnA4JqhicQEBEQhScFkicOgR8QFhQSA4CdgJ+AWAuEJweAJ4KxBQMOAQMIBwMGDw0NEg8DgIxrgqppA2iC2QcD',
      'AYAnDxIWFxQUEhAPwgGzahTAAWgUFAWAOoFigicFDxIUEg8GaIBCB2iB+MAC6WmBsoCBgicHAw3AAtmBOmiElRbAAzUXFxIQ',
      'A4G7g07AASDEAVyDswUHEhaAhw8EA8EBdoEngS6D2m2BwAMNaAeA6IM+hSeGTGuBJwgHgD2AqsMBQAEBwAFfxgIibIHuhSRp',
      'gCcpAoYea4Ejgs6AUGqBPYEnAAGQJ4EpgCaEEywBAsYBWG+IOcYDPcUBqG+FMcAHPS+Mn3LIBy+PTW/GA1opA4SsaMUBZYbS',
      'jifFAShvgBeHJ4Dpgf2PJmjBASAHLBWBmpEkaYFmhFATvyeIJw6/J4wnkudpjCeTJWjAAiWIw5UnaL8ncq0nwAGtvyeFJxi6',
      'J8QD8pwnxgUMhpzSApKEVYMnDgWbJ4BOwAa4AsADCZknaIFQAoCbghKMVIAggRGNJ41UBcIGeJ0nl06Kd6QnhA+RJ4vqvydw',
      'hBCgTrsnyQOuvE7DAVBuhyfDAkvDBlSQJwcHAwLGBS8TaMIGQ8cFM8QFjg4OEzIBgVMDxwVbBcIGVDYCBg8QERENAsUGcQQP',
      'EhEUEAY1xQ05L4YRxwmZABmGFsQLgcIMVWoxAcYNZMMMvIgRBMIF8CrBDRdswwqaiScJL8ILRmuFJ4gSxgttciyJEiw='
      ].join(''),
      frames: [
        { kind: 'direct', ox: 1, oy: 1, w: 39, h: 95 },
        {
          kind: 'clonePatch',
          src: 0,
          fillRects: [
            [13, 15, 5, 1, 26],
            [13, 16, 5, 1, 6],
            [23, 15, 4, 1, 26],
            [23, 16, 4, 1, 6],
          ],
        },
        { kind: 'stepPose', src: 0, waistY: 86, splitX: 20, liftSide: 'left', liftPx: 2, shiftX: -1, bobY: 1 },
        { kind: 'stepPose', src: 0, waistY: 86, splitX: 20, liftSide: 'right', liftPx: 2, shiftX: 1, bobY: 1 },
      ],
    },
  },
  'npc-4': {
    name: 'Weverton',
    defaultFacing: 'right',
    def: {
      key: 'npc-4',
      frameWidth: 45,
      frameHeight: 104,
      cols: 4,
      palette: [
      0x0e0c0b, 0x191311, 0x1d1d1d, 0x271c1b, 0x262c31, 0x3d281e, 0x513224, 0x364046,
      0x5e3a2a, 0x404d5a, 0x6f4533, 0x465865, 0x7f4d36, 0x4e616f, 0x5b6064, 0x755d51,
      0x8d563f, 0x5a6c78, 0x995f45, 0x647683, 0xa26950, 0x8b7166, 0xa56f56, 0x6e818d,
      0x937b73, 0x7a8d99, 0x8396a4, 0x8b9daa, 0xafb6c6, 0xbdc9d9, 0xcadaec, 0xebeeec,
      ],
      stream: [
      'OQFuSYYrGxxoQQWAIgJxAQEUPRyLKAKBDoA8AzoYiSsEgytpATgUiFAEaoc0NhqKU2qFKWiMWBiLqHCAGIorCsIBIIJDaBMR',
      'FRUXFwICBxUTE4EVjSuHfQYVExVoFw0RgQcHBo4rhO4BBg0NERdogSxpgAcNk4FpBg2ATIMsaIEIC4BAM4ErhIAGExcNa4It',
      'aAkBAQwzhysBARMVAYAGAgGBWYBXC4tVAAyBHGsGDYSnaBUVghTLAdmAK22CK2iCrBcNC2gEmSsXFROAWIAHgAlojSsOgSYN',
      'ERGDKxcfH4C1gCoeHwQCAcsCA4ArAgENDYcrgA+AgpErKYCDDQsJgisVFx4egNGAfhkdBIBEN4EraISswQHaEQ0RCQkVE80C',
      'hILZCwuAKwuBJ2gTExENDQkHExMEjisUwQGEAQEECQ0RFRcNDcQDNQ2PKynFATANERPKA404GsICNAICBwcJAgEJCQ0LC8AC',
      'gmk5G4QrwQICgrINgL2AEDyGK3KPgSunKxTAAeHKBDRpkSsOGxsHCYxTAgEFO4ArCwsEgICFLoDfAQ4cN4AgBRQcaBsJB8UB',
      'YWs3wwRRwAUoaA4NDYQnDA4SEgKMgQOCKoQrFBAQwAL/aRIUaAQEMw5pgleDKxwUFIMqCxqADQQCAhIwDoMfgC0CAoKBaMED',
      'hxYSDoAbgRYOLhuDKw4BwAT3gQuAIhfAA7UWgDSCKwSGKxKCdhoSCoFADoBwgCtqFhSBDoJsGoOEhCscEgqA3cABThIbGxIS',
      'gVYUFBiAa4AUGxiNK4IXaIB2gSsVgCsUmCtogFaBDhERFRkbGIMrARQaHAyBLYYrCIIraALBATQbF4ErgqyCK4HbhSsOiysc',
      'FRkchisYG4IrGpQrGBuIK4JWDoMZaAyMK2mGrIMrEsABvmqNKxqAVhKFK4KBhCsYFI0rDhqFKwKPK8MCYIAagRKA95MrFIdW',
      'BIAlaYAgkSsbGxSC7WyAEhtokysbEhIUEooraRQUGINAgSsYhlYSaZArGIJAAgGAC4esgFiHKxKD1xjMAa6AKxoYaIiBAoD7',
      'gC2AKxqOK4AqaKMrahIOhoCAK2gaGoGsiysOhCsPxQflgitoDhQbFMADMQKpK8sBrhIPhYDAAdlqG2rJAYMOGIIsEgyIVhsb',
      'gAMSxQEtgitoDg7BAh0bgSvEAi+EgYArwgGDAhgYGoErFGoSaIGXbIBFgRUMwASygysMDg6CKxgaa4AWhVYPgDpoDA4SD4Ds',
      'gBABDhIaEoAtwgJyHBsYAYYrAQECCAqARwiEvAESGBoSEgwMgkJoDoCsgynBBbYKA4BlgCsBgAfABJ9oEoC6bQ/CBFtqgStq',
      'wwEVBgYPaikJwgkAaAeBK8MJwQIFa4M5CQkRaAkHKQnEB6oNBwNrgHKBAmiAD4B/AYArFRELiSsRCwaBGneBVoArB4crCQmA',
      'K2mPLYRWCSkJDRETgC7ABoSMJ4OEgCsHaBODKw0REZsrgNcVB4ArABAJagcAiSvBBraA3WqAK2k0gBxvhiho0Ae5iYCKNzmN',
      'K4UPniuIuDmMK4YOn4GaK8oBAm/7AQKoVr6B0QGuk1bMCLwrh1YBAYBjhA4BxAg3M4dKiivJDGsui1bEAYOTK4pWqSttAQo6',
      'jIFtoSuFgZMrhSyfK4ZXoiuDWZ+sgR+PKwg60gECA9APn4BWwgWHgAWBrG8UzQ/6gCvGCzbEC27ABcjLDkgqgVHDBg0CgDhq',
      'gw8EAwKMWMcME4BWasEE4moBxgsYLMkLt8IOloYQgVY='
      ].join(''),
      frames: [
        { kind: 'direct', ox: 1, oy: 1, w: 43, h: 102 },
        {
          kind: 'clonePatch',
          src: 0,
          fillRects: [
            [23, 18, 5, 2, 13],
            [23, 20, 5, 1, 4],
            [31, 18, 4, 2, 13],
            [31, 20, 4, 1, 4],
          ],
        },
        { kind: 'stepPose', src: 0, waistY: 74, splitX: 24, liftSide: 'left', liftPx: 2, shiftX: -1, bobY: 1 },
        { kind: 'stepPose', src: 0, waistY: 74, splitX: 24, liftSide: 'right', liftPx: 2, shiftX: 1, bobY: 1 },
      ],
    },
  },
  'npc-5': {
    name: 'Helen',
    defaultFacing: 'right',
    def: {
      key: 'npc-5',
      frameWidth: 39,
      frameHeight: 108,
      cols: 4,
      palette: [
      0x0d1619, 0x202428, 0x2f2f2c, 0x1f353b, 0x294249, 0x72292a, 0x185e29, 0x44473c,
      0x5c4b22, 0x425861, 0x2b7534, 0x754f42, 0x715b28, 0x4b646c, 0x7e652d, 0x358f31,
      0x945d49, 0x89755c, 0x598e6a, 0x987a35, 0x688386, 0xaa7057, 0x8d855d, 0x968c6c,
      0xba8968, 0xb19543, 0xa29a7c, 0xc5ac52, 0xc8ac97, 0xd3c267, 0xcddfe9, 0xddebf3,
      ],
      stream: [
      'Mg92O58lGA8PHhxsFIALa4AJNRcPD4QkHBpokyWHI22DVxqKJg8UhB6DRIULHIdND4wjaBoagw4cHA8PG2grgMmLJRwNDYV3',
      'geYNK4YlhUmAJRRpgk+AmIJyjSWBQBGAFY0lhIUaFIP7ERZogSeBdhoUgm8NhSUcFIElgNOAJGgRgCeBFA2DJQ2AJWgcHA0P',
      'gYsMERYZaINMgiUJK4AlgSaBJWqCJGiAJoNvgUoYGA+DJWqBMBaIJQmAERISKQ1pFICfFIEmDQlogiNrD4AODRgpgTuDxIAl',
      'gPqAQIclFhGDJYFrhSWB+wJrgCEMgQoMgG8XK8IBg4AlDw0RERkSHwsHEx+BRx8HCx8WgIyEJYH4aYIlGSAQBxMggSUgBxAg',
      'GYMlgbcPgrUUDYIlHRcXGB2BJYAJHYElgZQPgAiBJYBuDcMBImqEwIMlK4IngVOIJQwMjiWBcYFviP9sDQ+DJYaWg5RyFhaH',
      'JYAjgASDloMlBmmDbWoqgyUNFBochyVsEQkJDxsbwQIqGIYlgZZoh+ENgCUpCcQCdIAfwAL1iyUJaYclaxpogyVrgSFqEi+D',
      'JcACXWiMJTENEoBTwgKVwgLdaYVKhycVBAQDDQ0JwAGihSVpBGswgCVpCIBOlyWDDgSAJQgECIbcgSUFhyeADWsICAUEBY4l',
      'Ai2EJHCBJIEPgmGCJQIChR+FUgUSGKAlaBkWgwgChJSGJYGEboNKaI5KiCRxArIlkSaLJYHKniUCgcqPJ5Eld6ElAmgrmSWB',
      'FJ5KviWI24YlgxXQAQOJJYIbgiXNASWgJccBA5olBAQODimKJYwmgiUCBCmHJWrNAXCBBSmLJcoBLYIRj0p7KYWxjyADhASE',
      'b4glA3KLJWmWJcADVZ4lDAwpxAUAERG3JWiBlKglFhFogRCWJcAGkYAlDJglEoQlCIIQlCWAS8EIdYMQlSWA5IAonSUBxQFH',
      'lyUBvyVovyVpvyVuvyVu/wFNbb8lbr8lbr8lbr8lbr8lbr8lbv8CK22nJQQDLAqEJ3kKwAY1LA6WJQU0AW0tiw4wuCVowwmI',
      'LaolAQorhyVpMb8lAA=='
      ].join(''),
      frames: [
        { kind: 'direct', ox: 1, oy: 1, w: 37, h: 106 },
        {
          kind: 'clonePatch',
          src: 0,
          fillRects: [
            [18, 19, 5, 1, 25],
            [18, 20, 5, 1, 2],
            [27, 19, 4, 1, 25],
            [27, 20, 4, 1, 2],
          ],
        },
        { kind: 'stepPose', src: 0, waistY: 98, splitX: 19, liftSide: 'left', liftPx: 2, shiftX: -1, bobY: 1 },
        { kind: 'stepPose', src: 0, waistY: 98, splitX: 19, liftSide: 'right', liftPx: 2, shiftX: 1, bobY: 1 },
      ],
    },
  },
};

// ============================================================================
// Whisper Valley Rebuild — 1×1 Native Pixel-Art NPC Mesh & Outfit Overhaul
// Derives directly from the high-detail 1×1 native base sprites (preserving
// 100% of original facial shading, eyes, hair texture, and proportions) while
// applying fresh Rebuild palettes and hand-crafted 1×1 outfit accessories.
// ============================================================================

function rgbToAbgr(rgb: number): number {
  const r = (rgb >> 16) & 0xff;
  const g = (rgb >> 8) & 0xff;
  const b = rgb & 0xff;
  return (0xff << 24) | (b << 16) | (g << 8) | r;
}

interface MeshCanvas {
  readonly w: number;
  readonly h: number;
  readonly idx: Uint8Array;
  readonly rgba: Uint32Array;
  getIdx(x: number, y: number): number;
  isOpaque(x: number, y: number): boolean;
  set(x: number, y: number, hex: number): void;
  setIf(x: number, y: number, hex: number, pred: (palIdx: number) => boolean): void;
}

function createMeshCanvas(w: number, h: number, idx: Uint8Array, rgba: Uint32Array): MeshCanvas {
  return {
    w,
    h,
    idx,
    rgba,
    getIdx(x: number, y: number): number {
      if (x < 0 || x >= w || y < 0 || y >= h) return 0;
      return idx[y * w + x];
    },
    isOpaque(x: number, y: number): boolean {
      if (x < 0 || x >= w || y < 0 || y >= h) return false;
      return idx[y * w + x] !== 0;
    },
    set(x: number, y: number, hex: number): void {
      if (x < 0 || x >= w || y < 0 || y >= h) return;
      rgba[y * w + x] = rgbToAbgr(hex);
    },
    setIf(x: number, y: number, hex: number, pred: (palIdx: number) => boolean): void {
      if (x < 0 || x >= w || y < 0 || y >= h) return;
      const p = idx[y * w + x];
      if (p !== 0 && pred(p)) {
        rgba[y * w + x] = rgbToAbgr(hex);
      }
    },
  };
}

interface NPCRebuildMesh {
  remap(x: number, y: number, palIdx: number, baseHex: number): number;
  paint(c: MeshCanvas): void;
}

const SEBASTIAN_SKIN_HAIR = new Set([8, 11, 12, 14, 15, 17, 18, 21, 23, 24, 25, 27, 30]);
const JOHN_SKIN = new Set([12, 16, 19, 24, 26]);
const JOHN_JACKET_IDX = new Set([7, 9, 11, 14, 18, 20, 22]);
const ANNIE_SKIN = new Set([15, 16, 17, 18, 20, 22, 23, 26]);
const ANNIE_DRESS_IDX = new Set([3, 5, 7, 8]);
const WEVERTON_COAT_IDX = new Set([10, 12, 14, 18, 20, 24, 26, 27, 28]);
const HELEN_BODICE_IDX = new Set([2, 4, 5, 10, 14]);
const HELEN_SKIRT_IDX = new Set([2, 3]);

const NPC_REBUILD_MESHES: Record<string, NPCRebuildMesh> = {
  // ── 1. Sebastian — Slate-Navy Maritime Greatcoat, Olive Vest, Burgundy Scarf & Brass Buttons ──
  'npc-1': {
    remap(x, y, p, baseHex) {
      if (y < 28) return baseHex;
      // Separate trousers (y >= 65) from greatcoat (y = 28..64)
      if (y >= 65 && y <= 91) {
        if (p === 2) {
          const legCrease = (x === 10 || x === 11 || x === 24 || x === 25) && y >= 72 && y <= 88;
          return legCrease ? 0x333036 : 0x262429;
        }
        if (p === 3) return 0x1a181c;
        if (p === 4) return 0x36333a;
        return baseHex;
      }
      if (y > 91) {
        if (p === 2 || p === 3) return 0x171416;
        if (p === 4) return 0x2a2426;
        return baseHex;
      }
      // Greatcoat (y = 28..64)
      if (p === 2) {
        // Subtle 1px fabric sheen along coat folds & shoulder/sleeve
        if ((x === 23 || x === 24 || x === 30 || x === 31) && y >= 35 && y <= 59) return 0x2e3b4d;
        if ((x === 4 || x === 5) && y >= 35 && y <= 58) return 0x2c384a;
        return 0x242f3e;
      }
      if (p === 3) return 0x171e29;
      if (p === 4) return 0x39485e;
      // Inner wool vest (warm weathered olive-ochre)
      if (p === 13) return 0x52493b;
      if (p === 19) return 0x6b604d;
      if (p === 22) return 0x82755e;
      if (p === 26) return 0x998a70;
      if (p === 28) return 0xb0a084;
      return baseHex;
    },
    paint(c) {
      const isCloth = (p: number) => p !== 1 && !SEBASTIAN_SKIN_HAIR.has(p);

      // 1) Crisp coat lapel trim framing the open vest
      for (let y = 34; y <= 60; y++) {
        c.setIf(8, y, 0x3e4f66, isCloth);
        c.setIf(9, y, 0x161c26, isCloth);
        c.setIf(18, y, 0x161c26, isCloth);
        c.setIf(19, y, 0x3e4f66, isCloth);
      }

      // 2) Muted crimson-burgundy wool scarf wrapped at collar (y = 29..34, x = 8..22)
      for (let y = 29; y <= 34; y++) {
        for (let x = 8; x <= 22; x++) {
          const p = c.getIdx(x, y);
          if (p === 0 || p === 1) continue;
          // Preserve beard/chin skin pixels on upper rows
          if (y <= 30 && SEBASTIAN_SKIN_HAIR.has(p)) continue;
          const isBottom = y === 34;
          const isTopEdge = y === 29;
          const fold = (x + y) % 4 === 0;
          const color = isBottom
            ? 0x45121a
            : isTopEdge
              ? 0x96303d
              : fold
                ? 0x631c26
                : 0x7d2531;
          c.set(x, y, color);
        }
      }
      // Folded scarf tail hanging down the olive vest (x = 12..16, y = 35..43)
      for (let y = 35; y <= 43; y++) {
        for (let x = 12; x <= 16; x++) {
          if (!c.isOpaque(x, y)) continue;
          if (y === 43 && (x === 13 || x === 15)) {
            c.set(x, y, 0x3b1017); // subtle fringe notch
            continue;
          }
          const col =
            x === 12
              ? 0x4d151e
              : x === 16
                ? 0x45121a
                : x === 14 && y % 2 === 0
                  ? 0xa33947
                  : 0x7d2531;
          c.set(x, y, col);
        }
        // 1px shadow cast by scarf tail onto vest
        c.setIf(17, y, 0x3d352a, isCloth);
      }

      // 3) Three antique brass greatcoat buttons (2×2 with 1px specular)
      for (const by of [40, 48, 56]) {
        c.setIf(20, by, 0xe8cb78, isCloth);
        c.setIf(21, by, 0xb59142, isCloth);
        c.setIf(20, by + 1, 0x9e7b32, isCloth);
        c.setIf(21, by + 1, 0x5c451a, isCloth);
      }
      // Subtle small vest buttons down center (x = 13)
      for (const vy of [47, 52, 57]) {
        c.setIf(13, vy, 0x3b3328, isCloth);
        c.setIf(14, vy, 0xc2b295, isCloth);
      }

      // 4) Tailored sleeve cuff band above right hand (y = 60..61)
      for (let x = 25; x <= 36; x++) {
        c.setIf(x, 60, 0x161d26, isCloth);
        c.setIf(x, 61, 0x3a4a61, isCloth);
      }
    },
  },

  // ── 2. John — Burnt-Sienna Field Parka, Charcoal Hood Collar, Zipper & Indigo Denim ──
  'npc-2': {
    remap(x, y, p, baseHex) {
      // Never touch face or hair above y = 26
      if (y < 26) return baseHex;
      if (JOHN_SKIN.has(p)) return baseHex;

      // Jacket / parka (y = 26..56)
      if (y <= 57 && JOHN_JACKET_IDX.has(p)) {
        switch (p) {
          case 7:
            return 0x2e1b16;
          case 9:
            return 0x45271e;
          case 11:
            return 0x5c3326;
          case 14:
            return 0x73402f;
          case 18:
            return 0x874d39;
          case 20:
            return 0x9c5b43;
          case 22:
            return 0xb06a4f;
        }
      }
      // Indigo denim jeans (y >= 55)
      if (y >= 55) {
        if (p === 3) return 0x111c2b;
        if (p === 5) {
          // Subtle denim knee wear highlight
          const knee = y >= 70 && y <= 76 && ((x >= 9 && x <= 12) || (x >= 20 && x <= 23));
          return knee ? 0x253b54 : 0x1b2d42;
        }
        if (p === 15) return 0x395675;
        if (p === 21) return 0x507194;
      }
      return baseHex;
    },
    paint(c) {
      const isJacket = (p: number) => JOHN_JACKET_IDX.has(p);

      // 1) Bunched dark charcoal-olive hood/collar rim (y = 26..31, x = 5..25)
      for (let y = 26; y <= 31; y++) {
        for (let x = 5; x <= 25; x++) {
          const p = c.getIdx(x, y);
          if (!isJacket(p)) continue;
          // Taper collar curve across upper shoulders
          if (y === 31 && (x < 9 || x > 22)) continue;
          if (y === 30 && (x < 7 || x > 24)) continue;
          const col =
            y === 31
              ? 0x1d2124
              : y === 27 || y === 28
                ? 0x3d4447
                : 0x2b3033;
          c.set(x, y, col);
        }
      }

      // 2) Metallic front zipper track down jacket split (x = 19..20, y = 31..54)
      for (let y = 31; y <= 54; y++) {
        c.setIf(19, y, y % 2 === 0 ? 0x262a30 : 0x565f6b, isJacket);
        c.setIf(20, y, 0x211410, isJacket);
      }
      // Silver zipper pull near collar
      c.setIf(19, 32, 0xc7d2de, isJacket);
      c.setIf(19, 33, 0x8d99a6, isJacket);

      // 3) Stitched utility chest pocket on left chest (x = 10..15, y = 39..43)
      for (let x = 10; x <= 15; x++) {
        c.setIf(x, 39, 0x45251c, isJacket);
        c.setIf(x, 40, 0xa8644a, isJacket);
        c.setIf(x, 43, 0x4f2b21, isJacket);
      }
      c.setIf(10, 41, 0x4f2b21, isJacket);
      c.setIf(10, 42, 0x4f2b21, isJacket);
      c.setIf(15, 41, 0x4f2b21, isJacket);
      c.setIf(15, 42, 0x4f2b21, isJacket);
      // Small brass pocket snap
      c.setIf(12, 41, 0xd4b26a, isJacket);

      // 4) Weathered leather waist belt & small steel buckle (y = 55..56)
      for (let x = 8; x <= 25; x++) {
        const p = c.getIdx(x, 56);
        if (p !== 0 && p !== 1 && !JOHN_SKIN.has(p)) {
          c.set(x, 56, 0x241914);
        }
        const pTop = c.getIdx(x, 55);
        if (pTop !== 0 && pTop !== 1 && !JOHN_SKIN.has(pTop)) {
          c.set(x, 55, 0x3b2a22);
        }
      }
      c.set(18, 55, 0xa3aeb8);
      c.set(19, 55, 0xd1dce6);
      c.set(18, 56, 0x626c75);
      c.set(19, 56, 0x87929e);
    },
  },

  // ── 3. Annie — Midnight-Plum Victorian Gown, Ivory Lace Collar, Gold Locket & Embroidered Hem ──
  'npc-3': {
    remap(x, y, p, baseHex) {
      if (y < 26) return baseHex;
      if (ANNIE_SKIN.has(p)) return baseHex;

      if (ANNIE_DRESS_IDX.has(p)) {
        if (p === 3) return 0x151021;
        if (p === 5) return 0x231b36;
        if (p === 7) return 0x33274d;
        if (p === 8) {
          // Subtle vertical velvet pleats on long skirt (y = 50..85)
          if (y >= 50 && y <= 85) {
            if (x === 12 || x === 18 || x === 25) return 0x4b3b6e;
            if (x === 14 || x === 21 || x === 28) return 0x2c2242;
          }
          return 0x40325e;
        }
      }
      return baseHex;
    },
    paint(c) {
      const isDress = (p: number) => ANNIE_DRESS_IDX.has(p);

      // 1) Delicate pale ivory Victorian lace collar hugging the neckline (y = 27..33)
      for (let y = 27; y <= 33; y++) {
        for (let x = 10; x <= 28; x++) {
          const p = c.getIdx(x, y);
          if (!isDress(p)) continue;
          // Paint lace collar only right next to her neck/collarbone skin
          let nearSkin = false;
          for (let dy = -2; dy <= 1 && !nearSkin; dy++) {
            for (let dx = -2; dx <= 2 && !nearSkin; dx++) {
              if (ANNIE_SKIN.has(c.getIdx(x + dx, y + dy))) {
                nearSkin = true;
              }
            }
          }
          if (!nearSkin) continue;
          const scallop = (x + y) % 2 === 0;
          c.set(x, y, scallop ? 0xdbd3c5 : 0xb5ab9c);
        }
      }

      // 2) Antique gold locket pendant on fine 1px chain (x = 18..20, y = 32..36)
      c.set(17, 32, 0xb89649);
      c.set(21, 32, 0xb89649);
      c.set(18, 33, 0xc7a352);
      c.set(20, 33, 0xc7a352);
      c.set(19, 34, 0xf2d985);
      c.set(19, 35, 0xc9a144);
      c.setIf(19, 36, 0x1b1429, isDress);

      // 3) Dark velvet waist sash & subtle center ribbon knot (y = 46..48)
      for (let x = 6; x <= 32; x++) {
        c.setIf(x, 46, 0x171124, isDress);
        c.setIf(x, 47, 0x5c4782, isDress);
        c.setIf(x, 48, 0x1d152e, isDress);
      }
      c.setIf(19, 47, 0x8068ad, isDress);
      c.setIf(20, 47, 0x8068ad, isDress);
      c.setIf(18, 48, 0x4d3b6e, isDress);
      c.setIf(21, 48, 0x4d3b6e, isDress);

      // 4) Silver-lavender embroidered hem band along bottom of skirt (y = 82..84)
      for (let x = 4; x <= 34; x++) {
        c.setIf(x, 82, 0x1c152b, isDress);
        c.setIf(x, 83, x % 2 === 0 ? 0x9987bd : 0x625282, isDress);
        c.setIf(x, 84, 0x1c152b, isDress);
      }
    },
  },

  // ── 4. Weverton — Storm-Indigo Trench Coat, Burgundy Turtleneck, Leather Belt & Silver Buckle ──
  'npc-4': {
    remap(x, y, p, baseHex) {
      if (y < 30) return baseHex;

      // Storm-indigo detective trench coat (y = 30..65)
      if (y <= 65 && WEVERTON_COAT_IDX.has(p)) {
        switch (p) {
          case 10:
            return 0x1e2a3b;
          case 12:
            return 0x26354a;
          case 14:
            return 0x2f425c;
          case 18:
            return 0x3b5270;
          case 20:
            return 0x476182;
          case 24:
            return 0x557399;
          case 26:
            return 0x6484ad;
          case 27:
            return 0x7496bf;
          case 28:
            return 0x87a9d1;
        }
      }
      // Inner burgundy-espresso turtleneck visible down center torso (x = 12..21, y = 34..63)
      if (y >= 34 && y <= 63 && x >= 12 && x <= 21 && p === 4) {
        return x % 2 === 0 ? 0x47222b : 0x361920;
      }
      // Sleek dark charcoal-slate trousers (y = 66..97)
      if (y >= 66 && y <= 97 && p === 3) {
        const crease = (x === 17 || x === 18 || x === 28 || x === 29) && y >= 72 && y <= 94;
        return crease ? 0x333945 : 0x252a33;
      }
      return baseHex;
    },
    paint(c) {
      const isCoat = (p: number) => WEVERTON_COAT_IDX.has(p);
      const isTorso = (p: number) => p === 2 || p === 4 || WEVERTON_COAT_IDX.has(p);

      // 1) Tailored dark lapel shading + crisp 1px edge highlight framing turtleneck
      for (let y = 34; y <= 46; y++) {
        c.setIf(12, y, 0x182230, isTorso);
        c.setIf(11, y, 0x91b4db, isCoat);
        c.setIf(21, y, 0x182230, isTorso);
        c.setIf(22, y, 0x91b4db, isCoat);
      }

      // 2) Three brushed-silver trench coat buttons along front placket
      for (const by of [44, 50, 56]) {
        c.setIf(22, by, 0xd8e4f0, isCoat);
        c.setIf(23, by, 0x7c8ea3, isCoat);
        c.setIf(22, by + 1, 0x4c5a6b, isCoat);
      }

      // 3) Subtle side pocket welt on right coat panel (x = 27..31, y = 55..56)
      for (let x = 27; x <= 31; x++) {
        c.setIf(x, 55, 0x1a2433, isCoat);
        c.setIf(x, 56, 0x7ea0c7, isCoat);
      }

      // 4) Dark leather trench waist belt & brushed-silver buckle (y = 61..63)
      for (let x = 4; x <= 38; x++) {
        c.setIf(x, 61, 0x1a1513, isTorso);
        c.setIf(x, 62, 0x362b26, isTorso);
        c.setIf(x, 63, 0x1a1513, isTorso);
      }
      // Silver buckle centered at x = 22..25, y = 61..63
      for (let x = 22; x <= 25; x++) {
        c.set(x, 61, x === 22 || x === 25 ? 0xd9e4f0 : 0x9aa8b8);
        c.set(x, 63, 0x707e8f);
      }
      c.set(22, 62, 0xf0f6fc);
      c.set(23, 62, 0x261f1b);
      c.set(24, 62, 0xc9d6e3);
      c.set(25, 62, 0x8b99a8);
    },
  },

  // ── 5. Helen — Deep Forest-Emerald Tunic, Burgundy Traveler's Shawl, Gold Brooch & Amber Charm ──
  'npc-5': {
    remap(x, y, p, baseHex) {
      if (y < 32) return baseHex;

      // Deep emerald velvet bodice (y = 32..62)
      if (y <= 62) {
        if (p === 4) return 0x183d2d;
        if (p === 5) return 0x235740;
        if (p === 10) return 0x337356;
        if (p === 14) return 0x458f6c;
      }
      // Long twilight-pine skirt (y >= 58)
      if (y >= 58 && HELEN_SKIRT_IDX.has(p)) {
        if (p === 2) return 0x1b2626;
        if (p === 3) {
          // Gentle vertical skirt pleat sheen
          if (y >= 64 && y <= 94 && (x === 11 || x === 18 || x === 25 || x === 31)) {
            return 0x344a47;
          }
          return 0x283837;
        }
      }
      return baseHex;
    },
    paint(c) {
      const isBodice = (p: number) => HELEN_BODICE_IDX.has(p);
      const isSkirt = (p: number) => HELEN_SKIRT_IDX.has(p);

      // 1) Warm burgundy-crimson traveler's shawl draped over shoulders/upper chest (y = 34..42)
      for (let y = 34; y <= 42; y++) {
        for (let x = 2; x <= 34; x++) {
          const p = c.getIdx(x, y);
          if (!isBodice(p)) continue;
          // Curved lower drape contour across chest
          const maxY = x >= 13 && x <= 27 ? 42 : x >= 8 && x <= 31 ? 41 : 40;
          if (y > maxY) continue;
          if (y === maxY) {
            // Delicate woven gold edge along shawl hem
            c.set(x, y, x % 2 === 0 ? 0xc9a554 : 0x5c1a24);
          } else {
            const fold = (x + y) % 5 === 0;
            c.set(x, y, y <= 36 ? 0x993345 : fold ? 0x591924 : 0x782332);
          }
        }
      }

      // 2) Antique gold clasp brooch below collarbone V (x = 20..22, y = 39..41)
      c.setIf(21, 39, 0xf2d980, isBodice);
      c.setIf(20, 40, 0xc79a3b, isBodice);
      c.setIf(21, 40, 0xfff0b3, isBodice);
      c.setIf(22, 40, 0xc79a3b, isBodice);
      c.setIf(21, 41, 0x7a571c, isBodice);

      // 3) Woven crimson-and-gold waist belt (y = 57..59)
      for (let x = 3; x <= 34; x++) {
        const pred = (p: number) => p === 2 || p === 3 || p === 4 || p === 5;
        c.setIf(x, 57, 0x591a24, pred);
        c.setIf(x, 58, x % 2 === 0 ? 0xd4b05d : 0x802635, pred);
        c.setIf(x, 59, 0x45121b, pred);
      }
      // Small glowing amber lantern-charm hanging at right hip (x = 26..28, y = 60..64)
      c.setIf(27, 60, 0x704a21, isSkirt);
      c.setIf(27, 61, 0x99692d, isSkirt);
      c.setIf(26, 62, 0xc77d24, isSkirt);
      c.setIf(27, 62, 0xffe48c, isSkirt);
      c.setIf(28, 62, 0xc77d24, isSkirt);
      c.setIf(26, 63, 0x8c5115, isSkirt);
      c.setIf(27, 63, 0xeb9e34, isSkirt);
      c.setIf(28, 63, 0x8c5115, isSkirt);
      c.setIf(27, 64, 0x4d2c0d, isSkirt);

      // 4) Delicate gold-embroidered trim band near skirt hem (y = 92..94)
      for (let x = 4; x <= 34; x++) {
        c.setIf(x, 92, 0x121a1a, isSkirt);
        c.setIf(x, 93, x % 3 === 0 ? 0xd4b15d : 0x785e27, isSkirt);
        c.setIf(x, 94, 0x121a1a, isSkirt);
      }
    },
  },
};

/**
 * Builds a 4-frame Rebuild NPC spritesheet directly at 1×1 native pixel resolution:
 * decodes frame 0, applies the character's Rebuild palette + 1×1 pixel-art mesh
 * overlays, and derives blink + left/right step poses from the upgraded RGBA frame 0.
 */
function buildRebuildNPCSpritesheet(
  key: string,
  def: ProceduralSpritesheetDef
): HTMLCanvasElement {
  const { frameWidth, frameHeight, cols, palette, stream, frames } = def;
  const rows = Math.ceil(frames.length / cols);
  const canvasW = cols * frameWidth;
  const canvasH = rows * frameHeight;

  const baseOp = frames[0];
  if (baseOp.kind !== 'direct') {
    throw new Error(`Expected direct base frame for ${key}`);
  }
  const { ox, oy, w, h } = baseOp;
  const idxGrid = decodePixelStream(stream, w * h);
  const mesh = NPC_REBUILD_MESHES[key];

  // Frame 0 RGBA buffer (little-endian ABGR)
  const frame0 = new Uint32Array(w * h);
  for (let y = 0; y < h; y++) {
    const rowOff = y * w;
    for (let x = 0; x < w; x++) {
      const palIdx = idxGrid[rowOff + x];
      if (palIdx === 0) continue;
      const baseHex = palette[palIdx - 1];
      const finalHex = mesh ? mesh.remap(x, y, palIdx, baseHex) : baseHex;
      frame0[rowOff + x] = rgbToAbgr(finalHex);
    }
  }

  // Paint hand-crafted 1×1 Rebuild outfit accessories onto frame 0
  if (mesh) {
    mesh.paint(createMeshCanvas(w, h, idxGrid, frame0));
  }

  // Synthesize all 4 frames from upgraded RGBA frame 0
  const resolved: Uint32Array[] = new Array(frames.length);
  resolved[0] = frame0;

  for (let fIdx = 1; fIdx < frames.length; fIdx++) {
    const op = frames[fIdx];
    if (op.kind === 'clonePatch') {
      const cloned = new Uint32Array(resolved[op.src]);
      if (op.fillRects) {
        for (const [rx, ry, rw, rh, pv] of op.fillRects) {
          const abgr = pv === 0 ? 0 : rgbToAbgr(palette[pv - 1]);
          for (let dy = 0; dy < rh; dy++) {
            const ly = ry + dy - oy;
            if (ly < 0 || ly >= h) continue;
            for (let dx = 0; dx < rw; dx++) {
              const lx = rx + dx - ox;
              if (lx < 0 || lx >= w) continue;
              cloned[ly * w + lx] = abgr;
            }
          }
        }
      }
      resolved[fIdx] = cloned;
    } else if (op.kind === 'stepPose') {
      const src = resolved[op.src];
      const stepped = new Uint32Array(w * h);
      const liftPx = op.liftPx ?? 2;
      const shiftX = op.shiftX ?? 0;
      const bobY = op.bobY ?? 1;
      const localWaist = Math.max(0, Math.min(h, op.waistY - oy));
      const localSplit = Math.max(0, Math.min(w, op.splitX - ox));

      // 1. Lower legs/feet: planted side stays grounded, lifted side raises cleanly
      for (let y = localWaist; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const isLeft = x < localSplit;
          const isLifted = (op.liftSide === 'left') === isLeft;
          if (!isLifted) {
            stepped[y * w + x] = src[y * w + x];
          } else {
            const srcY = y + liftPx;
            const srcX = x - shiftX;
            if (srcY >= 0 && srcY < h && srcX >= 0 && srcX < w) {
              stepped[y * w + x] = src[srcY * w + srcX];
            }
          }
        }
      }

      // 2. Upper body: subtle downward stride bob, composited cleanly over waist
      for (let y = 0; y < localWaist + 2 && y < h; y++) {
        const dstY = y + bobY;
        if (dstY < 0 || dstY >= h) continue;
        for (let x = 0; x < w; x++) {
          const val = src[y * w + x];
          if (val !== 0) {
            stepped[dstY * w + x] = val;
          }
        }
      }
      resolved[fIdx] = stepped;
    } else {
      resolved[fIdx] = new Uint32Array(frame0);
    }
  }

  const canvas = document.createElement('canvas');
  canvas.width = canvasW;
  canvas.height = canvasH;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  const imageData = ctx.createImageData(canvasW, canvasH);
  const pixels32 = new Uint32Array(imageData.data.buffer);

  for (let fIdx = 0; fIdx < resolved.length; fIdx++) {
    const col = fIdx % cols;
    const row = Math.floor(fIdx / cols);
    const baseX = col * frameWidth + ox;
    const baseY = row * frameHeight + oy;
    const grid = resolved[fIdx];

    for (let y = 0; y < h; y++) {
      const dstRow = (baseY + y) * canvasW + baseX;
      const srcRow = y * w;
      for (let x = 0; x < w; x++) {
        const px = grid[srcRow + x];
        if (px !== 0) {
          pixels32[dstRow + x] = px;
        }
      }
    }
  }

  ctx.putImageData(imageData, 0, 0);
  return canvas;
}

function registerRebuildNPCTexture(
  scene: Phaser.Scene,
  key: string,
  def: ProceduralSpritesheetDef
): void {
  if (scene.textures.exists(def.key)) {
    return;
  }

  const canvas = buildRebuildNPCSpritesheet(key, def);
  const texture = scene.textures.addCanvas(def.key, canvas);
  if (!texture) return;

  texture.setFilter(Phaser.Textures.FilterMode.NEAREST);

  for (let idx = 0; idx < def.frames.length; idx++) {
    const col = idx % def.cols;
    const row = Math.floor(idx / def.cols);
    texture.add(
      idx,
      0,
      col * def.frameWidth,
      row * def.frameHeight,
      def.frameWidth,
      def.frameHeight
    );
  }
}

export function getNPCConfig(key: string): ProceduralNPCConfig | undefined {
  return NPC_SPRITES[key];
}

export function registerNPCTexture(scene: Phaser.Scene, key: string): void {
  const entry = NPC_SPRITES[key];
  if (entry) {
    registerRebuildNPCTexture(scene, key, entry.def);
  }
}

export function registerAllNPCTextures(scene: Phaser.Scene): void {
  for (const key of Object.keys(NPC_SPRITES)) {
    registerRebuildNPCTexture(scene, key, NPC_SPRITES[key].def);
  }
}
