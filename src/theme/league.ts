import type { LeagueId, PathId } from '@/domain/progression';

/**
 * The one material the app owns: the panda's armor metal. It shows up in a few deliberate
 * places (the panda, its frame on Today, the power bar, the league emblem and the tab
 * indicator) so the whole app quietly changes as the user climbs from Iron to Diamond.
 */
export interface Metal {
  name: string;
  base: string;
  light: string;
  dark: string;
  /** Rivets, edges and engraved lines. */
  detail: string;
  /** Readable text on the metal. */
  ink: string;
  /** Gradient stops for plates and bars, dark → light → base. */
  sheen: [string, string, string];
}

export const METALS: Record<LeagueId, Metal> = {
  iron: {
    name: 'Iron',
    base: '#7C868F',
    light: '#B5BEC6',
    dark: '#3F464D',
    detail: '#D3D9DE',
    ink: '#11161A',
    sheen: ['#4A525A', '#AEB7BF', '#7C868F'],
  },
  silver: {
    name: 'Silver',
    base: '#C4CCD4',
    light: '#F3F6F9',
    dark: '#7D8894',
    detail: '#FFFFFF',
    ink: '#141A20',
    sheen: ['#8C97A2', '#F3F6F9', '#C4CCD4'],
  },
  gold: {
    name: 'Gold',
    base: '#E8B84A',
    light: '#FFE6A3',
    dark: '#9A6B12',
    detail: '#FFF4D1',
    ink: '#2A1C02',
    sheen: ['#A97714', '#FFE6A3', '#E8B84A'],
  },
  platinum: {
    name: 'Platinum',
    base: '#B8E2DE',
    light: '#F0FFFD',
    dark: '#5E8E8A',
    detail: '#FFFFFF',
    ink: '#0C1F1D',
    sheen: ['#6E9E9A', '#F0FFFD', '#B8E2DE'],
  },
  diamond: {
    name: 'Diamond',
    base: '#92D8FF',
    light: '#EAF8FF',
    dark: '#3A80B5',
    detail: '#FFFFFF',
    ink: '#06192A',
    sheen: ['#4A93C8', '#EAF8FF', '#92D8FF'],
  },
};

export interface PathLook {
  /** The aura and the path's gear accent. */
  aura: string;
  icon: 'sword' | 'auto-fix' | 'meditation' | 'bow-arrow';
}

export const PATH_LOOKS: Record<PathId, PathLook> = {
  warrior: { aura: '#FF8A3D', icon: 'sword' },
  mage: { aura: '#7FB8FF', icon: 'auto-fix' },
  monk: { aura: '#FFE08A', icon: 'meditation' },
  ranger: { aura: '#7BD88F', icon: 'bow-arrow' },
};
