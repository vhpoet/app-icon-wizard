import { getState, replaceState, createDefaultState } from './state.js';

const STORAGE_KEY = 'icon-designer-state';
const UI_STORAGE_KEY = 'icon-designer-ui';

/**
 * Serialize state to URL hash (compact JSON in base64).
 */
export function saveToHash() {
  try {
    const { iconImage, ...hashState } = getState();
    const json = JSON.stringify(hashState);
    const encoded = btoa(unescape(encodeURIComponent(json)));
    history.replaceState(null, '', '#' + encoded);
  } catch {
    // Silently fail — URL may be too long
  }
}

/**
 * Restore state from URL hash.
 * Returns true if a valid state was found and restored.
 */
export function loadFromHash() {
  try {
    const hash = location.hash.slice(1);
    if (!hash) return false;
    const json = decodeURIComponent(escape(atob(hash)));
    const parsed = JSON.parse(json);
    if (parsed && typeof parsed === 'object' && parsed.text !== undefined) {
      const merged = { ...createDefaultState(), ...parsed };
      replaceState(merged);
      return true;
    }
  } catch {
    // Invalid hash — fall through
  }
  return false;
}

/**
 * Save state to localStorage.
 */
export function saveToStorage() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(getState()));
  } catch {
    // Storage full or disabled
  }
}

/**
 * Restore state from localStorage.
 * Returns true if a valid state was found and restored.
 */
export function loadFromStorage() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return false;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && parsed.text !== undefined) {
      const merged = { ...createDefaultState(), ...parsed };
      replaceState(merged);
      return true;
    }
  } catch {
    // Invalid or missing
  }
  return false;
}

/**
 * Persist state to both URL hash and localStorage.
 */
export function persist() {
  saveToHash();
  saveToStorage();
}

/**
 * Restore state from the best available source.
 * Priority: URL hash > localStorage > defaults.
 */
export function restore() {
  if (loadFromHash()) return;
  if (loadFromStorage()) return;
  // Defaults are already set by createDefaultState()
}

/**
 * Save/load UI preferences (dark mode, collapsed sections, etc.).
 */
export function saveUIPrefs(prefs) {
  try {
    localStorage.setItem(UI_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore
  }
}

export function loadUIPrefs() {
  try {
    const raw = localStorage.getItem(UI_STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}
