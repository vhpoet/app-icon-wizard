import { PRESETS } from './definitions/presets.js';
import { TEXTURES } from './definitions/textures.js';
import { EFFECTS } from './definitions/effects.js';
import { resolveParams } from './engine/defaults.js';
import { composeStyles, resetEffectStyles, applyStyles } from './engine/compose.js';
import { getState, setState, subscribe } from './state/state.js';
import { initHistory, pushHistory, undo, redo, canUndo, canRedo, isUndoRedoChange } from './state/history.js';
import { persist, restore, loadUIPrefs, saveUIPrefs } from './state/persistence.js';
import { EXPORT_TARGETS, SPLASH_TARGETS, downloadIcon, downloadSplash } from './export/capture.js';
import {
  buildBackgroundSection,
  buildFontSection,
  buildEffectsSection,
  buildIconSection,
  renderPresetGrid,
  renderPresetParams,
  renderTextureGrid,
  renderTextureParams,
  renderEffectList,
  renderIconControls,
} from './ui/layout.js';

// ─── Export Mode (Puppeteer) ────────────────────────────────────────
// When ?export=splash is in the URL, render only a full-viewport splash
// for Puppeteer to screenshot. Skip the normal UI entirely.

const exportMode = new URLSearchParams(location.search).get('export');

if (exportMode === 'splash') {
  initSplashExport();
} else {
  initApp();
}

function initSplashExport() {
  restore();
  const state = getState();

  // Hide all normal UI
  document.querySelector('.header').style.display = 'none';
  document.querySelector('.main').style.display = 'none';

  // Build full-viewport splash
  const splash = document.createElement('div');
  splash.id = 'export-splash';
  splash.style.cssText = `
    position: fixed; inset: 0;
    display: flex; align-items: center; justify-content: center;
    overflow: hidden;
  `;

  const preset = PRESETS[state.preset];
  const presetValues = resolveParams(preset.params, state.presetParams[state.preset]);
  splash.style.background = preset.render(state.color1, state.color2, presetValues);

  // Texture overlay
  if (state.texture) {
    const texture = TEXTURES.find((t) => t.key === state.texture);
    if (texture) {
      const textureValues = resolveParams(texture.params, state.textureParams[state.texture]);
      const textureStyle = texture.render(textureValues);
      const textureEl = document.createElement('div');
      textureEl.style.cssText = `
        position: absolute; inset: 0; pointer-events: none;
        background-image: ${textureStyle.backgroundImage};
        background-size: ${textureStyle.backgroundSize};
        ${textureStyle.backgroundPosition ? `background-position: ${textureStyle.backgroundPosition};` : ''}
        opacity: ${textureStyle.opacity};
      `;
      splash.appendChild(textureEl);
    }
  }

  // The preview splash frame is ~504px wide (520px phone mockup minus insets)
  // and uses data-size="200", so text scale = 200/512.
  // For the export viewport, scale up proportionally to preserve the same ratio.
  const previewFrameWidth = 504;
  const scale = (200 / 512) * (window.innerWidth / previewFrameWidth);
  const textEl = document.createElement('span');
  textEl.textContent = state.text;
  textEl.style.cssText = `
    position: relative; z-index: 1; white-space: nowrap; line-height: 1;
    font-size: ${state.fontSize * scale}px;
    letter-spacing: ${state.spacing * scale}px;
    font-family: "${state.font}", sans-serif;
    font-weight: ${state.weight};
    color: ${state.textColor};
  `;

  // Apply effects
  const enabledEffects = state.effects.filter((e) => e.enabled);
  const partials = enabledEffects.map((effectState) => {
    const definition = EFFECTS.find((e) => e.key === effectState.key);
    if (!definition) return {};
    const params = resolveParams(definition.params, effectState.params);
    return definition.render(params, state.fontSize * scale);
  });
  applyStyles(textEl, composeStyles(partials));

  splash.appendChild(textEl);
  document.body.appendChild(splash);
}

// ─── Main App ───────────────────────────────────────────────────────

function initApp() {

// ─── Visual Text Centering ──────────────────────────────────────────
// Fonts include ascender/descender space in their line box, which makes
// CSS flex centering look off. Measure actual glyph bounds via Canvas
// and return the offset needed to visually center the text.

const measureCtx = document.createElement('canvas').getContext('2d');

function getVisualCenterOffset(text, fontFamily, weight, fontSize) {
  measureCtx.font = `${weight} ${fontSize}px "${fontFamily}", sans-serif`;
  const m = measureCtx.measureText(text);
  // How far the visible glyph center sits below the line box center
  return (m.fontBoundingBoxAscent - m.fontBoundingBoxDescent
        - m.actualBoundingBoxAscent + m.actualBoundingBoxDescent) / 2;
}
/** Convert hex color + opacity (0–100) to rgba string. */
const hexToRgba = (hex, opacity) => {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgba(${r},${g},${b},${opacity / 100})`;
};
// ─── Initialize ────────────────────────────────────────────────────

restore();
initHistory();

const configSections = document.getElementById('config-sections');
// Place Icon upload first for easier access
buildIconSection(configSections);
buildBackgroundSection(configSections);
buildFontSection(configSections);
buildEffectsSection(configSections);

// Build all dynamic grids/lists
renderPresetGrid();
renderPresetParams();
renderTextureGrid();
renderTextureParams();
renderEffectList();
renderIconControls();

// ─── Text Input ────────────────────────────────────────────────────

const textInput = document.getElementById('text-input');
textInput.value = getState().text;
textInput.addEventListener('input', () => {
  setState({ text: textInput.value });
});
textInput.addEventListener('change', () => pushHistory());

// ─── Icon Upload ──────────────────────────────────────────────────────

const iconUploadArea = document.getElementById('icon-upload-area');
const iconFileInput = document.getElementById('icon-file-input');
const uploadPlaceholder = document.getElementById('upload-placeholder');
const uploadPreview = document.getElementById('upload-preview');
const uploadPreviewImg = document.getElementById('upload-preview-img');
const uploadRemove = document.getElementById('upload-remove');

iconUploadArea.addEventListener('click', (e) => {
  if (e.target === uploadRemove || uploadRemove.contains(e.target)) return;
  iconFileInput.click();
});

iconUploadArea.addEventListener('dragover', (e) => {
  e.preventDefault();
  iconUploadArea.classList.add('dragover');
});

iconUploadArea.addEventListener('dragleave', () => {
  iconUploadArea.classList.remove('dragover');
});

iconUploadArea.addEventListener('drop', (e) => {
  e.preventDefault();
  iconUploadArea.classList.remove('dragover');
  const file = e.dataTransfer.files[0];
  if (file && file.type.startsWith('image/')) handleIconFile(file);
});

iconFileInput.addEventListener('change', () => {
  if (iconFileInput.files[0]) handleIconFile(iconFileInput.files[0]);
  iconFileInput.value = '';
});

uploadRemove.addEventListener('click', (e) => {
  e.stopPropagation();
  setState({ iconImage: null });
  pushHistory();
  renderIconControls();
  updateUploadPreview();
});

function handleIconFile(file) {
  const reader = new FileReader();
  reader.onload = () => {
    setState({ iconImage: reader.result });
    pushHistory();
    renderIconControls();
    updateUploadPreview();
  };
  reader.readAsDataURL(file);
}

function updateUploadPreview() {
  const state = getState();
  if (state.iconImage) {
    uploadPlaceholder.hidden = true;
    uploadPreview.hidden = false;
    uploadPreviewImg.src = state.iconImage;
  } else {
    uploadPlaceholder.hidden = false;
    uploadPreview.hidden = true;
    uploadPreviewImg.src = '';
  }
}

// ─── Font Picker (simplified — type to set) ────────────────────────

const fontSearch = document.getElementById('font-search');
const fontDropdown = document.getElementById('font-dropdown');
let fontList = [];
let fontDebounce = null;

fontSearch.value = getState().font;

fontSearch.addEventListener('input', () => {
  clearTimeout(fontDebounce);
  fontDebounce = setTimeout(() => {
    const query = fontSearch.value.trim();
    if (query.length < 2) {
      fontDropdown.hidden = true;
      return;
    }
    searchFonts(query);
  }, 300);
});

fontSearch.addEventListener('change', () => {
  const value = fontSearch.value.trim();
  if (value) {
    loadFont(value);
    setState({ font: value });
    pushHistory();
    fontDropdown.hidden = true;
  }
});

async function searchFonts(query) {
  // Load the font list once from the bundled JSON
  if (fontList.length === 0) {
    try {
      const response = await fetch('./data/google-fonts.json');
      fontList = await response.json();
    } catch {
      fontList = ['Big Shoulders Display', 'Inter', 'Roboto', 'Open Sans', 'Montserrat', 'Poppins', 'Lato', 'Oswald'];
    }
  }

  const matches = fontList.filter((f) => f.toLowerCase().includes(query.toLowerCase())).slice(0, 20);

  fontDropdown.innerHTML = '';
  fontDropdown.hidden = matches.length === 0;

  for (const family of matches) {
    const option = document.createElement('div');
    option.className = 'font-option';
    option.textContent = family;
    option.addEventListener('click', () => {
      fontSearch.value = family;
      loadFont(family);
      setState({ font: family });
      pushHistory();
      fontDropdown.hidden = true;
    });
    fontDropdown.appendChild(option);
  }
}

function loadFont(family) {
  // Check if already loaded
  const existingLinks = document.querySelectorAll('link[data-font]');
  for (const link of existingLinks) {
    if (link.dataset.font === family) return;
  }

  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(family)}:wght@100;200;300;400;500;600;700;800;900&display=swap`;
  link.dataset.font = family;
  document.head.appendChild(link);
}

// Close font dropdown on outside click
document.addEventListener('click', (e) => {
  if (!fontSearch.contains(e.target) && !fontDropdown.contains(e.target)) {
    fontDropdown.hidden = true;
  }
});

// ─── Theme Toggle ──────────────────────────────────────────────────

const btnTheme = document.getElementById('btn-theme');
const uiPrefs = loadUIPrefs();

if (uiPrefs.lightMode) {
  document.body.classList.add('light');
  btnTheme.textContent = '☽';
}

btnTheme.addEventListener('click', () => {
  document.body.classList.toggle('light');
  const isLight = document.body.classList.contains('light');
  btnTheme.textContent = isLight ? '☽' : '☀';
  saveUIPrefs({ ...loadUIPrefs(), lightMode: isLight });
});

// ─── Undo / Redo ───────────────────────────────────────────────────

const btnUndo = document.getElementById('btn-undo');
const btnRedo = document.getElementById('btn-redo');

btnUndo.addEventListener('click', () => undo());
btnRedo.addEventListener('click', () => redo());

document.addEventListener('keydown', (e) => {
  const mod = e.metaKey || e.ctrlKey;
  if (mod && e.key === 'z' && !e.shiftKey) {
    e.preventDefault();
    undo();
  } else if (mod && e.key === 'z' && e.shiftKey) {
    e.preventDefault();
    redo();
  }
});

// ─── Render Everything ─────────────────────────────────────────────

function updateAll() {
  const state = getState();

  // Update undo/redo buttons
  btnUndo.disabled = !canUndo();
  btnRedo.disabled = !canRedo();

  // Resolve current preset background
  const preset = PRESETS[state.preset];
  const presetValues = resolveParams(preset.params, state.presetParams[state.preset]);
  const background = preset.render(state.color1, state.color2, presetValues);

  // Resolve current texture
  let textureStyle = null;
  if (state.texture) {
    const texture = TEXTURES.find((t) => t.key === state.texture);
    if (texture) {
      const textureValues = resolveParams(texture.params, state.textureParams[state.texture]);
      textureStyle = texture.render(textureValues);
    }
  }

  // Compose text effects
  const enabledEffects = state.effects.filter((e) => e.enabled);
  const effectPartials = enabledEffects.map((effectState) => {
    const definition = EFFECTS.find((e) => e.key === effectState.key);
    if (!definition) return {};
    const params = resolveParams(definition.params, effectState.params);
    return definition.render(params, state.fontSize);
  });
  const mergedEffects = composeStyles(effectPartials);

  // Apply to all icons
  const icons = document.querySelectorAll('.icon');
  for (const icon of icons) {
    const size = parseInt(icon.dataset.size, 10) || 512;
    const scale = size / 512;

    icon.style.background = background;
    icon.style.fontFamily = `"${state.font}", sans-serif`;
    icon.style.fontWeight = state.weight;
    icon.style.color = state.textColor;

    // Texture overlay
    const textureEl = icon.querySelector('.icon-texture');
    if (textureEl) {
      if (textureStyle) {
        textureEl.style.backgroundImage = textureStyle.backgroundImage;
        textureEl.style.backgroundSize = textureStyle.backgroundSize;
        textureEl.style.backgroundPosition = textureStyle.backgroundPosition || '';
        textureEl.style.opacity = textureStyle.opacity;
      } else {
        textureEl.style.backgroundImage = '';
        textureEl.style.opacity = '';
      }
    }

    // Icon image overlay
    let iconImg = icon.querySelector('.icon-image');
    if (state.iconImage) {
      if (!iconImg) {
        iconImg = document.createElement('img');
        iconImg.className = 'icon-image';
        const txtEl = icon.querySelector('.icon-text');
        icon.insertBefore(iconImg, txtEl);
      }
      iconImg.src = state.iconImage;
      iconImg.hidden = false;
      iconImg.style.width = state.iconSize + '%';
      iconImg.style.height = state.iconSize + '%';

      const offsetX = state.iconOffsetX * scale;
      const offsetY = state.iconOffsetY * scale;
      let imgTransform = `translate(${offsetX}px, ${offsetY}px)`;
      if (state.iconRotate !== 0) imgTransform += ` rotate(${state.iconRotate}deg)`;
      iconImg.style.transform = imgTransform;

      iconImg.style.opacity = state.iconOpacity / 100;

      // Build CSS filters
      const filters = [];
      if (state.iconBrightness !== 100) filters.push(`brightness(${state.iconBrightness / 100})`);
      if (state.iconContrast !== 100) filters.push(`contrast(${state.iconContrast / 100})`);
      if (state.iconSaturate !== 100) filters.push(`saturate(${state.iconSaturate / 100})`);
      if (state.iconHueRotate !== 0) filters.push(`hue-rotate(${state.iconHueRotate}deg)`);

      if (state.iconShadowEnabled) {
        const sx = Math.round(state.iconShadowX * scale);
        const sy = Math.round(state.iconShadowY * scale);
        const sb = Math.round(state.iconShadowBlur * scale);
        filters.push(`drop-shadow(${sx}px ${sy}px ${sb}px ${hexToRgba(state.iconShadowColor, state.iconShadowOpacity)})`);
      }

      if (state.iconGlowEnabled) {
        const gb = Math.round(state.iconGlowBlur * scale);
        const rgba = hexToRgba(state.iconGlowColor, state.iconGlowOpacity);
        filters.push(`drop-shadow(0 0 ${gb}px ${rgba})`);
        filters.push(`drop-shadow(0 0 ${Math.round(gb / 2)}px ${rgba})`);
      }

      iconImg.style.filter = filters.length > 0 ? filters.join(' ') : '';
    } else if (iconImg) {
      iconImg.hidden = true;
      iconImg.style.filter = '';
    }
  }

  // Apply to all icon text elements
  const textElements = document.querySelectorAll('.icon-text');
  for (const textEl of textElements) {
    textEl.textContent = state.text;

    // Determine the base size from the parent icon
    const parentIcon = textEl.closest('.icon');
    const parentSize = parentIcon ? parseInt(parentIcon.dataset.size, 10) || 512 : 512;
    const scale = parentSize / 512;

    textEl.style.fontSize = (state.fontSize * scale) + 'px';
    textEl.style.letterSpacing = (state.spacing * scale) + 'px';
    textEl.style.fontFamily = `"${state.font}", sans-serif`;
    textEl.style.fontWeight = state.weight;
    textEl.style.color = state.textColor;

    // Reset and reapply effects
    resetEffectStyles(textEl);

    // Scale effects relative to this element's font size
    const scaledPartials = enabledEffects.map((effectState) => {
      const definition = EFFECTS.find((e) => e.key === effectState.key);
      if (!definition) return {};
      const params = resolveParams(definition.params, effectState.params);
      return definition.render(params, state.fontSize * scale);
    });
    const scaledMerged = composeStyles(scaledPartials);
    applyStyles(textEl, scaledMerged);

    // Shift text up to optically center the visible glyphs
    const vOffset = getVisualCenterOffset(state.text, state.font, state.weight, state.fontSize * scale);
    const existingTransform = textEl.style.transform || '';
    textEl.style.transform = `${existingTransform} translateY(${-vOffset}px)`.trim();
  }

  // Update text input if changed externally (e.g., undo/redo)
  if (textInput.value !== state.text) {
    textInput.value = state.text;
  }

  // Persist
  persist();
}

// ─── Subscribe to State Changes ────────────────────────────────────

subscribe(() => {
  updateAll();

  // Re-render UI controls only on undo/redo (which replaces the whole state)
  if (isUndoRedoChange()) {
    renderPresetGrid();
    renderPresetParams();
    renderTextureGrid();
    renderTextureParams();
    renderEffectList();
    renderIconControls();
    updateUploadPreview();
    fontSearch.value = getState().font;
  }
});

// ─── Download Dropdown ─────────────────────────────────────────────

const btnDownload = document.getElementById('btn-download');
const downloadDropdown = document.getElementById('download-dropdown');

btnDownload.addEventListener('click', () => {
  downloadDropdown.hidden = !downloadDropdown.hidden;
  if (!downloadDropdown.hidden) buildDownloadDropdown();
});

document.addEventListener('click', (e) => {
  if (!btnDownload.contains(e.target) && !downloadDropdown.contains(e.target)) {
    downloadDropdown.hidden = true;
  }
});

function buildDownloadDropdown() {
  downloadDropdown.innerHTML = '';

  // Icon section
  const iconTitle = document.createElement('h4');
  iconTitle.textContent = 'App Icons';
  iconTitle.style.cssText = 'font-size:12px;color:var(--text-muted);margin-bottom:8px;';
  downloadDropdown.appendChild(iconTitle);

  const iconGrid = document.createElement('div');
  iconGrid.style.cssText = 'display:flex;gap:8px;flex-wrap:wrap;margin-bottom:16px;';

  for (const target of EXPORT_TARGETS) {
    const btn = document.createElement('button');
    btn.className = 'btn-icon';
    btn.style.cssText = 'width:auto;height:auto;padding:8px 12px;font-size:11px;';
    btn.textContent = target.label;
    btn.addEventListener('click', async () => {
      btn.textContent = '...';
      await downloadIcon(target);
      btn.textContent = target.label;
    });
    iconGrid.appendChild(btn);
  }
  downloadDropdown.appendChild(iconGrid);

  // Splash section
  const splashTitle = document.createElement('h4');
  splashTitle.textContent = 'Splash Screen';
  splashTitle.style.cssText = 'font-size:12px;color:var(--text-muted);margin-bottom:8px;';
  downloadDropdown.appendChild(splashTitle);

  const splashGrid = document.createElement('div');
  splashGrid.style.cssText = 'display:flex;gap:8px;flex-wrap:wrap;';

  for (const target of SPLASH_TARGETS) {
    const btn = document.createElement('button');
    btn.className = 'btn-icon';
    btn.style.cssText = 'width:auto;height:auto;padding:8px 12px;font-size:11px;';
    btn.textContent = target.label;
    btn.addEventListener('click', async () => {
      btn.textContent = '...';
      await downloadSplash(target);
      btn.textContent = target.label;
    });
    splashGrid.appendChild(btn);
  }
  downloadDropdown.appendChild(splashGrid);
}

// ─── Preload & Initial Render ──────────────────────────────────────

const initialFont = getState().font;
if (initialFont !== 'Big Shoulders Display') {
  loadFont(initialFont);
}

updateAll();
updateUploadPreview();

} // end initApp
