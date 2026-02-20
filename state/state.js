import { PRESETS } from '../definitions/presets.js';
import { EFFECTS } from '../definitions/effects.js';
import { getDefaults } from '../engine/defaults.js';

/**
 * Build the initial default state from definitions.
 */
export function createDefaultState() {
  return {
    // Text
    text: 'myapp',
    font: 'Big Shoulders Display',
    textColor: '#FFFFFF',
    weight: 100,
    spacing: 3,
    fontSize: 180,

    // Background
    color1: '#0A1D1D',
    color2: '#2A614A',
    preset: 0,
    presetParams: {},  // { [presetIndex]: { key: value } }

    // Texture
    texture: null,     // texture key string, or null for none
    textureParams: {}, // { [textureKey]: { key: value } }

    // Shape
    shape: 'squircle',

    // Icon / Logo overlay
    iconImage: null,
    iconSize: 60,
    iconOffsetX: 0,
    iconOffsetY: 0,
    iconRotate: 0,
    iconOpacity: 100,
    iconShadowEnabled: false,
    iconShadowX: 2,
    iconShadowY: 2,
    iconShadowBlur: 8,
    iconShadowColor: '#000000',
    iconShadowOpacity: 50,
    iconGlowEnabled: false,
    iconGlowBlur: 15,
    iconGlowColor: '#FFFFFF',
    iconGlowOpacity: 60,
    iconBrightness: 100,
    iconContrast: 100,
    iconSaturate: 100,
    iconHueRotate: 0,

    // Effects — one entry per available effect, all disabled by default
    effects: EFFECTS.map((effect) => ({
      key: effect.key,
      enabled: false,
      params: getDefaults(effect.params),
    })),
  };
}

/** The single app state object. */
let state = createDefaultState();

/** Listeners called on every state change. */
const listeners = [];

export function getState() {
  return state;
}

/**
 * Update state fields (shallow merge at top level).
 * Notifies all listeners after update.
 */
export function setState(partial) {
  state = { ...state, ...partial };
  for (const fn of listeners) fn(state);
}

/**
 * Replace the entire state (used by undo/redo and persistence restore).
 * Notifies all listeners after replace.
 */
export function replaceState(newState) {
  state = newState;
  for (const fn of listeners) fn(state);
}

/**
 * Subscribe to state changes. Returns an unsubscribe function.
 */
export function subscribe(fn) {
  listeners.push(fn);
  return () => {
    const index = listeners.indexOf(fn);
    if (index >= 0) listeners.splice(index, 1);
  };
}
