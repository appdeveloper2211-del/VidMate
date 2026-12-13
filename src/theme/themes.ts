import { AppThemeId } from '../types';

export interface ThemeDefinition {
  id: AppThemeId;
  name: string;
  subtitle: string;
  isLight: boolean;
  swatches: [string, string, string];
}

export const VIDMATE_THEMES: ThemeDefinition[] = [
  {
    id: 'royal-red',
    name: 'Royal Red',
    subtitle: 'Signature crimson studio & warm gold accents',
    isLight: false,
    swatches: ['#060204', '#e50914', '#f5b82e'],
  },
  {
    id: 'ocean-blue',
    name: 'Ocean Blue',
    subtitle: 'Deep navy depths with electric azure highlights',
    isLight: false,
    swatches: ['#040914', '#0ea5e9', '#38bdf8'],
  },
  {
    id: 'royal-purple',
    name: 'Royal Purple',
    subtitle: 'Velvet violet stage with gilded plum trim',
    isLight: false,
    swatches: ['#090412', '#9333ea', '#f5b82e'],
  },
  {
    id: 'black-gold',
    name: 'Black Gold',
    subtitle: 'Obsidian carbon with 24K champagne gold',
    isLight: false,
    swatches: ['#060606', '#d97706', '#fde68a'],
  },
  {
    id: 'emerald-green',
    name: 'Emerald Green',
    subtitle: 'Botanical night emerald & mint jade glow',
    isLight: false,
    swatches: ['#030d09', '#10b981', '#34d399'],
  },
  {
    id: 'neon-pink',
    name: 'Neon Pink',
    subtitle: 'Afterhours rose magenta with electric coral',
    isLight: false,
    swatches: ['#0f030a', '#ec4899', '#f472b6'],
  },
  {
    id: 'cyber-cyan',
    name: 'Cyber Cyan',
    subtitle: 'Precision midnight teal with crisp cyan edge',
    isLight: false,
    swatches: ['#020c10', '#06b6d4', '#22d3ee'],
  },
  {
    id: 'silver-white',
    name: 'Silver White',
    subtitle: 'Clean daylight alabaster & crimson ink',
    isLight: true,
    swatches: ['#f4f6fa', '#ffffff', '#e50914'],
  },
  {
    id: 'sunset-orange',
    name: 'Sunset Orange',
    subtitle: 'Warm ember dusk & amber tangerine highlights',
    isLight: false,
    swatches: ['#100602', '#f97316', '#fbbf24'],
  },
  {
    id: 'midnight-dark',
    name: 'Midnight Dark',
    subtitle: 'Stealth slate graphite & cool steel contrast',
    isLight: false,
    swatches: ['#05070b', '#6366f1', '#94a3b8'],
  },
];

export function isThemeId(value: unknown): value is AppThemeId {
  return typeof value === 'string' && VIDMATE_THEMES.some((t) => t.id === value);
}

export function getThemeDefinition(id: AppThemeId): ThemeDefinition {
  return VIDMATE_THEMES.find((t) => t.id === id) || VIDMATE_THEMES[0];
}

/**
 * Pure theme precedence rule:
 * - When Super Admin locks personal themes (`allowPersonalThemes === false`),
 *   globalTheme enforces across all devices.
 * - Otherwise user's persisted `personalTheme` overrides `globalTheme`.
 */
export function resolveEffectiveTheme(params: {
  globalTheme: AppThemeId;
  allowPersonalThemes: boolean;
  personalTheme?: AppThemeId | null;
}): AppThemeId {
  if (!params.allowPersonalThemes) {
    return isThemeId(params.globalTheme) ? params.globalTheme : 'royal-red';
  }
  if (params.personalTheme && isThemeId(params.personalTheme)) {
    return params.personalTheme;
  }
  return isThemeId(params.globalTheme) ? params.globalTheme : 'royal-red';
}
