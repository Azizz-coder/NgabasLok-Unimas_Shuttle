/**
 * Persistent theme system. Themes are applied via [data-theme] on <html> and
 * resolved by the CSS custom-property layers in index.css; light is the
 * default and the fallback for any unknown/missing stored value.
 */

export const THEME_STORAGE_KEY = 'ngabas_theme';

export type ThemeId = 'light' | 'dark' | 'spacy' | 'cyberpunk' | 'botanical';

export const THEME_IDS: readonly ThemeId[] = [
  'light',
  'dark',
  'spacy',
  'cyberpunk',
  'botanical',
];

/** Translation key suffix for each theme's display name. */
export const THEME_NAME_KEYS: Record<ThemeId, string> = {
  light: 'themeNameLight',
  dark: 'themeNameDark',
  spacy: 'themeNameSpacy',
  cyberpunk: 'themeNameCyberpunk',
  botanical: 'themeNameBotanical',
};

/** Hex preview swatches (surface, accent) for the switcher chips. */
export const THEME_SWATCH: Record<ThemeId, { surface: string; accent: string }> = {
  light: { surface: '#FFFFFF', accent: '#F4C430' },
  dark: { surface: '#1F1F1F', accent: '#F4C430' },
  spacy: { surface: '#121729', accent: '#8B9DF5' },
  cyberpunk: { surface: '#14181D', accent: '#00E5D0' },
  botanical: { surface: '#18231C', accent: '#8FCE91' },
};

export function isThemeId(value: unknown): value is ThemeId {
  return typeof value === 'string' && (THEME_IDS as readonly string[]).includes(value);
}

/**
 * Storage access seam: resolved once per call so tests (and restricted
 * environments like sandboxed iframes) can swap or drop the localStorage
 * global between calls without re-importing the module.
 */
function getStorage(): Storage | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    return window.localStorage;
  } catch {
    return null;
  }
}

/** Reads the persisted theme; light when unset, unknown, or storage is unavailable. */
export function getInitialTheme(): ThemeId {
  const storage = getStorage();
  if (!storage) return 'light';
  try {
    return isThemeId(storage.getItem(THEME_STORAGE_KEY)) ? (storage.getItem(THEME_STORAGE_KEY) as ThemeId) : 'light';
  } catch {
    return 'light';
  }
}

/** Sets data-theme on <html> and persists the choice. Storage failures are ignored. */
export function applyTheme(theme: ThemeId): void {
  if (typeof document !== 'undefined') {
    document.documentElement.setAttribute('data-theme', theme);
  }
  const storage = getStorage();
  if (!storage) return;
  try {
    storage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Ignore storage quota / restricted iframe storage errors
  }
}
