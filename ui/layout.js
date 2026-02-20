import { PRESETS } from '../definitions/presets.js';
import { TEXTURES } from '../definitions/textures.js';
import { EFFECTS } from '../definitions/effects.js';
import { resolveParams } from '../engine/defaults.js';
import { renderParams, createColorInput, createSliderInput } from './controls.js';
import { getState, setState } from '../state/state.js';
import { pushHistory } from '../state/history.js';

// ─── Background Section ────────────────────────────────────────────

export function buildBackgroundSection(container) {
  const section = createSection('Background', container);
  const content = section.querySelector('.section-content');

  // Color inputs
  const colorRow = document.createElement('div');
  colorRow.className = 'color-row';
  colorRow.appendChild(
    createColorInput('Color 1', getState().color1, (v) => setState({ color1: v }))
  );
  const arrow = document.createElement('span');
  arrow.className = 'color-arrow';
  arrow.textContent = '→';
  colorRow.appendChild(arrow);
  colorRow.appendChild(
    createColorInput('Color 2', getState().color2, (v) => setState({ color2: v }))
  );
  content.appendChild(colorRow);

  // Preset grid
  const presetLabel = document.createElement('h4');
  presetLabel.textContent = 'Gradient';
  content.appendChild(presetLabel);

  const presetGrid = document.createElement('div');
  presetGrid.className = 'preset-grid';
  presetGrid.id = 'preset-grid';
  content.appendChild(presetGrid);

  // Preset params (dynamic, below the grid)
  const presetParamsContainer = document.createElement('div');
  presetParamsContainer.id = 'preset-params';
  content.appendChild(presetParamsContainer);

  // Texture selector
  const textureHeader = document.createElement('div');
  textureHeader.className = 'texture-header';
  const textureLabel = document.createElement('h4');
  textureLabel.textContent = 'Texture';
  textureHeader.appendChild(textureLabel);

  const randomButton = document.createElement('button');
  randomButton.className = 'btn-random';
  randomButton.textContent = '🎲';
  randomButton.title = 'Random texture';
  randomButton.addEventListener('click', randomizeTexture);
  textureHeader.appendChild(randomButton);
  content.appendChild(textureHeader);

  const textureGrid = document.createElement('div');
  textureGrid.className = 'texture-grid';
  textureGrid.id = 'texture-grid';
  content.appendChild(textureGrid);

  const textureParamsContainer = document.createElement('div');
  textureParamsContainer.id = 'texture-params';
  content.appendChild(textureParamsContainer);

  return section;
}

// ─── Font Section ──────────────────────────────────────────────────

export function buildFontSection(container) {
  const section = createSection('Font', container);
  const content = section.querySelector('.section-content');

  // Font picker
  const fontRow = document.createElement('div');
  fontRow.className = 'font-picker-row';
  const fontLabel = document.createElement('span');
  fontLabel.className = 'control-label';
  fontLabel.textContent = 'Font';
  const fontInput = document.createElement('input');
  fontInput.type = 'text';
  fontInput.id = 'font-search';
  fontInput.className = 'font-search';
  fontInput.value = getState().font;
  fontInput.placeholder = 'Search fonts...';
  fontRow.appendChild(fontLabel);
  fontRow.appendChild(fontInput);
  content.appendChild(fontRow);

  // Font dropdown (populated lazily)
  const fontDropdown = document.createElement('div');
  fontDropdown.className = 'font-dropdown';
  fontDropdown.id = 'font-dropdown';
  fontDropdown.hidden = true;
  content.appendChild(fontDropdown);

  // Text color
  content.appendChild(
    createColorInput('Text Color', getState().textColor, (v) => setState({ textColor: v }))
  );

  // Sliders
  content.appendChild(
    createSliderInput('Font Weight', getState().weight, { min: 100, max: 900, step: 100, default: 100 }, (v) =>
      setState({ weight: v })
    )
  );
  content.appendChild(
    createSliderInput('Letter Spacing', getState().spacing, { min: -2, max: 20, step: 1, default: 3 }, (v) =>
      setState({ spacing: v })
    )
  );
  content.appendChild(
    createSliderInput('Font Size', getState().fontSize, { min: 60, max: 300, step: 2, default: 180 }, (v) =>
      setState({ fontSize: v })
    )
  );

  return section;
}

// ─── Text Effects Section ──────────────────────────────────────────

export function buildEffectsSection(container) {
  const section = createSection('Text Effects', container);
  const content = section.querySelector('.section-content');

  const effectList = document.createElement('div');
  effectList.className = 'effect-list';
  effectList.id = 'effect-list';
  content.appendChild(effectList);

  return section;
}

// ─── Icon / Logo Section ───────────────────────────────────────────

export function buildIconSection(container) {
  const section = createSection('Icon / Logo', container);
  const content = section.querySelector('.section-content');

  // Upload area
  const uploadArea = document.createElement('div');
  uploadArea.className = 'icon-upload-area';
  uploadArea.id = 'icon-upload-area';

  const placeholder = document.createElement('div');
  placeholder.className = 'upload-placeholder';
  placeholder.id = 'upload-placeholder';
  placeholder.innerHTML = `
    <span class="upload-icon">📁</span>
    <span class="upload-text">Drop PNG, SVG, or WebP here</span>
    <span class="upload-hint">or click to browse</span>
  `;
  uploadArea.appendChild(placeholder);

  const preview = document.createElement('div');
  preview.className = 'upload-preview';
  preview.id = 'upload-preview';
  preview.hidden = true;

  const previewImg = document.createElement('img');
  previewImg.className = 'upload-preview-img';
  previewImg.id = 'upload-preview-img';
  preview.appendChild(previewImg);

  const removeBtn = document.createElement('button');
  removeBtn.className = 'upload-remove';
  removeBtn.id = 'upload-remove';
  removeBtn.title = 'Remove icon';
  removeBtn.textContent = '✕';
  preview.appendChild(removeBtn);

  uploadArea.appendChild(preview);

  const fileInput = document.createElement('input');
  fileInput.type = 'file';
  fileInput.id = 'icon-file-input';
  fileInput.accept = 'image/png,image/svg+xml,image/webp,image/gif';
  fileInput.style.display = 'none';
  uploadArea.appendChild(fileInput);

  content.appendChild(uploadArea);

  // Controls container (shown only when an icon is uploaded)
  const controlsContainer = document.createElement('div');
  controlsContainer.id = 'icon-controls';
  controlsContainer.className = 'icon-controls';
  controlsContainer.hidden = true;
  content.appendChild(controlsContainer);

  return section;
}

/**
 * Render icon transform & effect controls based on current state.
 */
export function renderIconControls() {
  const container = document.getElementById('icon-controls');
  if (!container) return;
  container.innerHTML = '';

  const state = getState();
  if (!state.iconImage) {
    container.hidden = true;
    return;
  }
  container.hidden = false;

  // ── Transform ──
  const transformLabel = document.createElement('h4');
  transformLabel.textContent = 'Transform';
  container.appendChild(transformLabel);

  container.appendChild(
    createSliderInput('Size', state.iconSize, { min: 10, max: 100, step: 1, default: 60 }, (v) => setState({ iconSize: v }))
  );
  container.appendChild(
    createSliderInput('Offset X', state.iconOffsetX, { min: -100, max: 100, step: 1, default: 0 }, (v) => setState({ iconOffsetX: v }))
  );
  container.appendChild(
    createSliderInput('Offset Y', state.iconOffsetY, { min: -100, max: 100, step: 1, default: 0 }, (v) => setState({ iconOffsetY: v }))
  );
  container.appendChild(
    createSliderInput('Rotation', state.iconRotate, { min: -180, max: 180, step: 1, default: 0 }, (v) => setState({ iconRotate: v }))
  );

  // ── Appearance ──
  const appearanceLabel = document.createElement('h4');
  appearanceLabel.textContent = 'Appearance';
  container.appendChild(appearanceLabel);

  container.appendChild(
    createSliderInput('Opacity', state.iconOpacity, { min: 0, max: 100, step: 1, default: 100 }, (v) => setState({ iconOpacity: v }))
  );
  container.appendChild(
    createSliderInput('Brightness', state.iconBrightness, { min: 50, max: 150, step: 1, default: 100 }, (v) => setState({ iconBrightness: v }))
  );
  container.appendChild(
    createSliderInput('Contrast', state.iconContrast, { min: 50, max: 150, step: 1, default: 100 }, (v) => setState({ iconContrast: v }))
  );
  container.appendChild(
    createSliderInput('Saturate', state.iconSaturate, { min: 0, max: 200, step: 1, default: 100 }, (v) => setState({ iconSaturate: v }))
  );
  container.appendChild(
    createSliderInput('Hue Rotate', state.iconHueRotate, { min: 0, max: 360, step: 1, default: 0 }, (v) => setState({ iconHueRotate: v }))
  );

  // ── Shadow Toggle ──
  const shadowToggle = document.createElement('div');
  shadowToggle.className = 'icon-effect-toggle';
  const shadowCheck = document.createElement('input');
  shadowCheck.type = 'checkbox';
  shadowCheck.id = 'icon-shadow-toggle';
  shadowCheck.checked = state.iconShadowEnabled;
  const shadowLbl = document.createElement('label');
  shadowLbl.htmlFor = 'icon-shadow-toggle';
  shadowLbl.textContent = 'Drop Shadow';
  shadowToggle.appendChild(shadowCheck);
  shadowToggle.appendChild(shadowLbl);
  container.appendChild(shadowToggle);

  shadowCheck.addEventListener('change', () => {
    setState({ iconShadowEnabled: shadowCheck.checked });
    pushHistory();
    renderIconControls();
  });

  if (state.iconShadowEnabled) {
    const shadowParams = document.createElement('div');
    shadowParams.className = 'icon-effect-params';
    shadowParams.appendChild(
      createSliderInput('X', state.iconShadowX, { min: -20, max: 20, step: 1, default: 2 }, (v) => setState({ iconShadowX: v }))
    );
    shadowParams.appendChild(
      createSliderInput('Y', state.iconShadowY, { min: -20, max: 20, step: 1, default: 2 }, (v) => setState({ iconShadowY: v }))
    );
    shadowParams.appendChild(
      createSliderInput('Blur', state.iconShadowBlur, { min: 0, max: 40, step: 1, default: 8 }, (v) => setState({ iconShadowBlur: v }))
    );
    shadowParams.appendChild(
      createColorInput('Color', state.iconShadowColor, (v) => setState({ iconShadowColor: v }))
    );
    shadowParams.appendChild(
      createSliderInput('Opacity', state.iconShadowOpacity, { min: 0, max: 100, step: 1, default: 50 }, (v) => setState({ iconShadowOpacity: v }))
    );
    container.appendChild(shadowParams);
  }

  // ── Glow Toggle ──
  const glowToggle = document.createElement('div');
  glowToggle.className = 'icon-effect-toggle';
  const glowCheck = document.createElement('input');
  glowCheck.type = 'checkbox';
  glowCheck.id = 'icon-glow-toggle';
  glowCheck.checked = state.iconGlowEnabled;
  const glowLbl = document.createElement('label');
  glowLbl.htmlFor = 'icon-glow-toggle';
  glowLbl.textContent = 'Glow';
  glowToggle.appendChild(glowCheck);
  glowToggle.appendChild(glowLbl);
  container.appendChild(glowToggle);

  glowCheck.addEventListener('change', () => {
    setState({ iconGlowEnabled: glowCheck.checked });
    pushHistory();
    renderIconControls();
  });

  if (state.iconGlowEnabled) {
    const glowParams = document.createElement('div');
    glowParams.className = 'icon-effect-params';
    glowParams.appendChild(
      createSliderInput('Blur', state.iconGlowBlur, { min: 2, max: 40, step: 1, default: 15 }, (v) => setState({ iconGlowBlur: v }))
    );
    glowParams.appendChild(
      createColorInput('Color', state.iconGlowColor, (v) => setState({ iconGlowColor: v }))
    );
    glowParams.appendChild(
      createSliderInput('Opacity', state.iconGlowOpacity, { min: 0, max: 100, step: 1, default: 60 }, (v) => setState({ iconGlowOpacity: v }))
    );
    container.appendChild(glowParams);
  }
}

/**
 * Render the effect layers list based on current state.
 */
export function renderEffectList() {
  const container = document.getElementById('effect-list');
  if (!container) return;
  container.innerHTML = '';

  const state = getState();

  state.effects.forEach((effectState, index) => {
    const definition = EFFECTS.find((e) => e.key === effectState.key);
    if (!definition) return;

    const layer = document.createElement('div');
    layer.className = 'effect-layer' + (effectState.enabled ? ' enabled' : '');

    // Header with toggle
    const header = document.createElement('div');
    header.className = 'effect-layer-header';

    const toggle = document.createElement('input');
    toggle.type = 'checkbox';
    toggle.checked = effectState.enabled;
    toggle.addEventListener('change', () => {
      const effects = [...state.effects];
      effects[index] = { ...effects[index], enabled: toggle.checked };
      setState({ effects });
      pushHistory();
      renderEffectList();
    });

    const name = document.createElement('span');
    name.className = 'effect-name';
    name.textContent = definition.name;

    header.appendChild(toggle);
    header.appendChild(name);
    layer.appendChild(header);

    // Params (only shown when enabled)
    if (effectState.enabled) {
      const resolved = resolveParams(definition.params, effectState.params);
      const controls = renderParams(definition.params, resolved, (key, value) => {
        const effects = [...getState().effects];
        effects[index] = {
          ...effects[index],
          params: { ...effects[index].params, [key]: value },
        };
        setState({ effects });
      });
      layer.appendChild(controls);
    }

    container.appendChild(layer);
  });
}

// ─── Preset Grid ───────────────────────────────────────────────────

export function renderPresetGrid() {
  const grid = document.getElementById('preset-grid');
  if (!grid) return;
  grid.innerHTML = '';

  const state = getState();

  PRESETS.forEach((preset, index) => {
    const swatch = document.createElement('button');
    swatch.className = 'preset-swatch' + (state.preset === index ? ' active' : '');
    swatch.title = preset.name;

    // Render a mini preview
    const params = resolveParams(preset.params, state.presetParams[index]);
    swatch.style.background = preset.render(state.color1, state.color2, params);

    swatch.addEventListener('click', () => {
      setState({ preset: index });
      pushHistory();
      renderPresetGrid();
      renderPresetParams();
    });

    grid.appendChild(swatch);
  });
}

export function renderPresetParams() {
  const container = document.getElementById('preset-params');
  if (!container) return;
  container.innerHTML = '';

  const state = getState();
  const preset = PRESETS[state.preset];
  if (!preset || preset.params.length === 0) return;

  const resolved = resolveParams(preset.params, state.presetParams[state.preset]);
  const controls = renderParams(preset.params, resolved, (key, value) => {
    const presetParams = { ...getState().presetParams };
    presetParams[state.preset] = { ...(presetParams[state.preset] || {}), [key]: value };
    setState({ presetParams });
  });
  container.appendChild(controls);
}

// ─── Texture Grid ──────────────────────────────────────────────────

export function renderTextureGrid() {
  const grid = document.getElementById('texture-grid');
  if (!grid) return;
  grid.innerHTML = '';

  const state = getState();

  // "None" option
  const noneBtn = document.createElement('button');
  noneBtn.className = 'texture-swatch' + (state.texture === null ? ' active' : '');
  noneBtn.textContent = '∅';
  noneBtn.title = 'None';
  noneBtn.addEventListener('click', () => {
    setState({ texture: null });
    pushHistory();
    renderTextureGrid();
    renderTextureParams();
  });
  grid.appendChild(noneBtn);

  TEXTURES.forEach((texture) => {
    const swatch = document.createElement('button');
    swatch.className = 'texture-swatch' + (state.texture === texture.key ? ' active' : '');
    swatch.title = texture.name;

    // Mini preview of the texture
    const params = resolveParams(texture.params, state.textureParams[texture.key]);
    const rendered = texture.render(params);
    swatch.style.backgroundImage = rendered.backgroundImage;
    swatch.style.backgroundSize = rendered.backgroundSize;
    if (rendered.backgroundPosition) {
      swatch.style.backgroundPosition = rendered.backgroundPosition;
    }
    swatch.style.backgroundColor = '#333';

    swatch.addEventListener('click', () => {
      setState({ texture: texture.key });
      pushHistory();
      renderTextureGrid();
      renderTextureParams();
    });

    grid.appendChild(swatch);
  });
}

export function renderTextureParams() {
  const container = document.getElementById('texture-params');
  if (!container) return;
  container.innerHTML = '';

  const state = getState();
  if (!state.texture) return;

  const texture = TEXTURES.find((t) => t.key === state.texture);
  if (!texture || texture.params.length === 0) return;

  const resolved = resolveParams(texture.params, state.textureParams[state.texture]);
  const controls = renderParams(texture.params, resolved, (key, value) => {
    const textureParams = { ...getState().textureParams };
    textureParams[state.texture] = { ...(textureParams[state.texture] || {}), [key]: value };
    setState({ textureParams });
  });
  container.appendChild(controls);
}

// ─── Randomize Texture ─────────────────────────────────────────────

function randomizeTexture() {
  const texture = TEXTURES[Math.floor(Math.random() * TEXTURES.length)];
  const params = {};

  for (const param of texture.params) {
    if (param.key === 'opacity') {
      params.opacity = Math.round(5 + Math.random() * 25); // 5–30
    } else if (param.key === 'scale') {
      params.scale = Math.round((80 + Math.random() * 70) / 5) * 5; // 80–150, step 5
    } else if (param.type === 'slider') {
      const range = param.max - param.min;
      const raw = param.min + Math.random() * range;
      params[param.key] = Math.round(raw / param.step) * param.step;
    } else if (param.type === 'color') {
      // Random between the two gradient colors or white
      const choices = [getState().color1, getState().color2, '#FFFFFF'];
      params[param.key] = choices[Math.floor(Math.random() * choices.length)];
    } else {
      params[param.key] = param.default;
    }
  }

  const textureParams = { ...getState().textureParams, [texture.key]: params };
  setState({ texture: texture.key, textureParams });
  pushHistory();
  renderTextureGrid();
  renderTextureParams();
}

// ─── Collapsible Section Helper ────────────────────────────────────

function createSection(title, parent) {
  const section = document.createElement('div');
  section.className = 'config-section';

  const header = document.createElement('div');
  header.className = 'section-header';
  header.innerHTML = `<span class="section-title">${title}</span><span class="section-chevron">▾</span>`;

  const content = document.createElement('div');
  content.className = 'section-content';

  header.addEventListener('click', () => {
    section.classList.toggle('collapsed');
  });

  section.appendChild(header);
  section.appendChild(content);
  parent.appendChild(section);

  return section;
}
