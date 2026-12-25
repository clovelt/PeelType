const ATTACHMENT_SYNC_KEY = 'tirita.attachmentSync.v1';
const ATTACHMENT_LAST_SETTINGS_KEY = 'tirita.attachmentLastSettings.v1';
const MAIN_LOCALE_KEY = 'tirita.mainLocale';
const DEFAULT_MAIN_LOCALE = 'en';
const BLOCK_SYNC_FIELDS = [
  'transform', 'style', 'peel', 'peelPoints', 'hint', 'clipShape',
  'drawPath', 'timedButton', 'triggers', 'hidden'
];

export function normalizeIllustrationPath(src) {
  return typeof src === 'string'
    ? src.replace(/^illustrations\/(t_[^/]+)$/i, 'illustrations/tirita/$1')
    : src;
}

export function normalizeAttachmentPaths(attachment) {
  if (!attachment) return attachment;
  const next = structuredClone(attachment);
  next.src = normalizeIllustrationPath(next.src);
  if (next.loose) next.loose.src = normalizeIllustrationPath(next.loose.src);
  return next;
}

function normalizeConfigIllustrationPaths(config) {
  for (const block of config?.blocks || []) {
    if (block.attachment) block.attachment = normalizeAttachmentPaths(block.attachment);
  }
  return config;
}

// Network half of loadPoemsFromManifest: fetches poems.json, then every poem JSON in
// parallel. main.js starts it early so the downloads overlap the rest of the boot.
// 'no-cache' still revalidates every load (always fresh), but answers 304 when unchanged.
export function fetchPoemSources() {
  return fetch('./js/poems.json', { cache: 'no-cache' })
    .then((res) => {
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return res.json();
    })
    .then((manifest) => {
      if (!Array.isArray(manifest)) throw new Error('Invalid manifest');
      return manifest.map((entry) => {
        const json = fetch(entry.src, { cache: 'no-cache' }).then((res) => {
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          return res.json();
        });
        json.catch(() => {}); // reported per poem below
        return { ...entry, json };
      });
    });
}

export async function loadPoemsFromManifest(defaultPieceConfig, version, sources = fetchPoemSources()) {
  let manifest;
  try {
    manifest = await sources;
  } catch (err) {
    console.warn('Tirita: poems.json unavailable.', err);
    return {};
  }

  const entries = await Promise.all(
    manifest.map(async ({ key, label, src, json }) => {
      try {
        const config = await json;
        if (!Array.isArray(config.blocks)) throw new Error('Missing blocks');
        config.version = version ?? defaultPieceConfig.version;
        return [key, { label, config: normalizeConfigIllustrationPaths(config) }];
      } catch (err) {
        console.warn(`Tirita: failed to load poem "${key}" from ${src}.`, err);
        return null;
      }
    })
  );

  return Object.fromEntries(entries.filter(Boolean));
}

export async function loadBundledTiritaConfig(defaultPieceConfig) {
  try {
    const response = await fetch('./js/peel-after-reading.json?v=1', { cache: 'no-store' });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const config = await response.json();
    if (config?.id !== 'tirita-poema' || !Array.isArray(config.blocks)) {
      throw new Error('Invalid tirita default config');
    }
    config.version = defaultPieceConfig.version;
    return normalizeConfigIllustrationPaths(config);
  } catch (error) {
    console.warn('Tirita: bundled poem JSON unavailable, using generated fallback.', error);
    return null;
  }
}

export function resolveSceneKey(rawValue, scenePresets) {
  if (!rawValue) return null;
  const value = String(rawValue).trim();
  if (!value) return null;
  if (scenePresets[value]) return value;
  const normalized = value.toLocaleLowerCase('es').replace(/[^a-z0-9]+/g, '');
  const directKey = Object.keys(scenePresets).find(key => key.toLocaleLowerCase('es') === normalized);
  if (directKey) return directKey;
  const labelKey = Object.entries(scenePresets).find(([, scene]) => (
    scene.label.toLocaleLowerCase('es').replace(/[^a-z0-9]+/g, '') === normalized
  ))?.[0];
  if (labelKey) return labelKey;
  const sceneNumber = Number(value);
  if (Number.isInteger(sceneNumber)) {
    const keys = Object.keys(scenePresets);
    return keys[sceneNumber - 1] || keys[sceneNumber] || null;
  }
  return null;
}

// The scene this tab shows. localStorage's 'tirita.scene' is shared by every tab of the site: a tab with no
// scene in its address showed, on a reload, the scene another tab had opened last, and could save its own
// changes under that scene's name. So each tab keeps its own (sessionStorage): every change of scene goes
// through setCurrentScene and every question about it through currentSceneKey. The shared name is still
// written, for a new tab with a bare address: it opens the scene shown last.
const TAB_SCENE_KEY = 'tirita.tabScene';
let tabScene = null;
export function currentSceneKey() {
  if (tabScene) return tabScene;
  let own = null; try { own = sessionStorage.getItem(TAB_SCENE_KEY); } catch {}
  return own || localStorage.getItem('tirita.scene') || 'default';
}
export function setCurrentScene(key) {
  tabScene = key || 'default';
  try { sessionStorage.setItem(TAB_SCENE_KEY, tabScene); } catch {}
  localStorage.setItem('tirita.scene', tabScene);
  return tabScene;
}

export function getSceneKeyFromQuery(scenePresets) {
  const params = new URLSearchParams(window.location.search);
  if (params.has('tirita') && scenePresets.tirita) return 'tirita';
  const namedValue = params.get('scene') || params.get('preset') || params.get('s');
  const namedKey = resolveSceneKey(namedValue, scenePresets);
  if (namedKey) return namedKey;
  const raw = window.location.search.replace(/^\?/, '').trim();
  if (!raw || raw.includes('=')) return null;
  return resolveSceneKey(decodeURIComponent(raw), scenePresets);
}

export function consumeClearSceneStorageQuery(sceneKey = currentSceneKey()) {
  const params = new URLSearchParams(window.location.search);
  if (!params.has('clearSceneStorage') && !params.has('clearScene')) return false;
  removeStoredSceneConfig(sceneKey);
  clearLocaleSyncStores();
  params.delete('clearSceneStorage');
  params.delete('clearScene');
  const nextQuery = params.toString();
  const nextUrl = `${window.location.pathname}${nextQuery ? `?${nextQuery}` : ''}${window.location.hash || ''}`;
  window.history.replaceState(null, '', nextUrl);
  return true;
}

// A link to a scene (?scene=…) shows its bundled version, but only once per tab: the ?scene= stays in
// the address bar, and every editor action (apply, undo, redo…) reloads the page, so applying it on
// each load wrote the preset over the local edits (people lost their work on Ctrl+Z). And before the
// preset replaces a local copy that differs from it, that copy goes into the editor's History.
const SCENE_LINK_APPLIED_KEY = 'tirita.sceneLinkApplied';
export function applySceneQueryOverride(scenePresets) {
  const sceneKey = getSceneKeyFromQuery(scenePresets);
  const cleared = sceneKey ? consumeClearSceneStorageQuery(sceneKey) : false;
  if (!sceneKey) return null;
  const params = new URLSearchParams(window.location.search);
  let applied = null; try { applied = sessionStorage.getItem(SCENE_LINK_APPLIED_KEY); } catch {}
  setCurrentScene(sceneKey);
  if (applied === sceneKey && !cleared && !params.has('reset')) return sceneKey; // a reload in this tab: keep the edits
  if (params.has('reset')) clearLocaleSyncStores();
  const config = structuredClone(scenePresets[sceneKey].config);
  config.version = scenePresets[sceneKey].config.version;
  // ?draw=empty: the Objects page with no parts on it (and it stays so: stock marks it as emptied by hand)
  if (params.get('draw') === 'empty' && config.objects) { delete config.objects.world; delete config.objects.marks; config.objects.source = null; config.objects.stock = 0; }
  const configStr = JSON.stringify(config), existing = getStoredSceneConfigString(sceneKey);
  if (existing && existing !== configStr) backupToEditorHistory(existing);
  persistPieceConfig(configStr, sceneKey);
  try { sessionStorage.setItem(SCENE_LINK_APPLIED_KEY, sceneKey); } catch {}
  return sceneKey;
}
// A link that names a file for the Objects page (?draw=folder/scene.json) plays that file alone: a preset's
// own parts, untouched, are not laid over it. Its old revision brings them back once the link is left. The
// stored copy is written the same way, so that Undo never goes back to a page that was not on screen.
function withoutStockParts(config, sceneKey, preset) {
  const o = config.objects, linked = /\.(json|png)$/i.test(new URLSearchParams(window.location.search).get('draw') || '');
  if (linked && o?.world && preset?.untouched?.(o)) {
    delete o.world; delete o.stock; o.rev = 0;
    persistPieceConfig(JSON.stringify(config), sceneKey);
  }
  return config;
}

// keeps a config in the editor's History list (Editor → History), so it can be restored
export function backupToEditorHistory(configStr) {
  try {
    const key = 'tirita.editorHistory', h = JSON.parse(localStorage.getItem(key) || '{"snapshots":[]}');
    if (h.snapshots.some(s => s.config === configStr)) return;
    h.snapshots.push({ ts: Date.now(), config: configStr });
    while (h.snapshots.length > 20) h.snapshots.shift(); // the editor keeps 20
    try { localStorage.setItem(key, JSON.stringify(h)); } catch { h.snapshots.shift(); localStorage.setItem(key, JSON.stringify(h)); }
  } catch {}
}

export function getSceneConfigStorageKey(sceneKey = currentSceneKey()) {
  return `tirita.sceneConfig.${sceneKey || 'default'}`;
}

export function getStoredSceneConfigString(sceneKey = currentSceneKey()) {
  try { return localStorage.getItem(getSceneConfigStorageKey(sceneKey)); }
  catch { return null; }
}

export function persistPieceConfig(config, sceneKey = currentSceneKey()) {
  const configStr = typeof config === 'string' ? config : JSON.stringify(config);
  localStorage.setItem('tirita.pieceConfig', configStr);
  if (sceneKey) localStorage.setItem(getSceneConfigStorageKey(sceneKey), configStr);
  return configStr;
}

export function removeStoredSceneConfig(sceneKey = currentSceneKey()) {
  localStorage.removeItem(getSceneConfigStorageKey(sceneKey));
  localStorage.removeItem('tirita.pieceConfig');
}

export function getStoredSceneConfig(scenePresets, defaultPieceConfig) {
  const sceneKey = currentSceneKey();
  return structuredClone(scenePresets[sceneKey]?.config || defaultPieceConfig);
}

export function cloneAttachmentForSync(attachment) {
  return attachment ? normalizeAttachmentPaths(attachment) : null;
}

export function attachmentSignature(attachment) {
  return JSON.stringify(attachment || null);
}

export function loadAttachmentSyncStore() {
  try {
    const parsed = JSON.parse(localStorage.getItem(ATTACHMENT_SYNC_KEY) || 'null');
    if (parsed && typeof parsed === 'object') {
      parsed.blocks ||= {};
      return parsed;
    }
  } catch {}
  return { version: 1, blocks: {} };
}

export function saveAttachmentSyncStore(store) {
  localStorage.setItem(ATTACHMENT_SYNC_KEY, JSON.stringify(store));
}

export function getAttachmentSyncBlockKey(block, idx) {
  return block?.id || `idx-${idx}`;
}

export function clearLocaleSyncStores() {
  localStorage.removeItem(ATTACHMENT_SYNC_KEY);
  localStorage.removeItem(ATTACHMENT_LAST_SETTINGS_KEY);
}

export function getMainLocale() {
  return localStorage.getItem(MAIN_LOCALE_KEY) || DEFAULT_MAIN_LOCALE;
}

export function setMainLocale(locale = DEFAULT_MAIN_LOCALE) {
  const nextLocale = locale || DEFAULT_MAIN_LOCALE;
  localStorage.setItem(MAIN_LOCALE_KEY, nextLocale);
  return nextLocale;
}

export function promoteLocaleToMain(locale = DEFAULT_MAIN_LOCALE) {
  const nextLocale = setMainLocale(locale);
  const store = loadAttachmentSyncStore();
  let changed = false;
  for (const record of Object.values(store.blocks || {})) {
    if (record.locales?.[nextLocale]?.diverged) {
      record.shared = cloneAttachmentForSync(record.locales[nextLocale].attachment);
      delete record.locales[nextLocale];
      changed = true;
    }
    record.ownerLocale = nextLocale;
    for (const fieldRecord of Object.values(record.fields || {})) {
      if (fieldRecord.locales?.[nextLocale]?.diverged) {
        fieldRecord.shared = structuredClone(fieldRecord.locales[nextLocale].value ?? null);
        delete fieldRecord.locales[nextLocale];
        changed = true;
      }
      fieldRecord.ownerLocale = nextLocale;
    }
  }
  if (changed) saveAttachmentSyncStore(store);
  return nextLocale;
}

export function loadLastAttachmentSettings() {
  try {
    const parsed = JSON.parse(localStorage.getItem(ATTACHMENT_LAST_SETTINGS_KEY) || 'null');
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function saveLastAttachmentSettings(attachment) {
  if (!attachment?.type) return;
  const reusable = {
    type: attachment.type,
    width: attachment.width,
    height: attachment.height,
    scale: attachment.scale,
    opacity: attachment.opacity,
    gap: attachment.gap,
    opticalOffsetY: attachment.opticalOffsetY,
    x: attachment.x,
    y: attachment.y,
    svgOpacity: attachment.svgOpacity,
    strokeResistance: attachment.strokeResistance,
    roughPreset: attachment.roughPreset,
    lineQuantity: attachment.lineQuantity,
    linePrecision: attachment.linePrecision,
    initialPeeled: attachment.initialPeeled,
    lineWidth: attachment.lineWidth
  };
  try { localStorage.setItem(ATTACHMENT_LAST_SETTINGS_KEY, JSON.stringify(reusable)); } catch {}
}

export function seedAttachmentSyncFromConfig(config, locale = localStorage.getItem('tirita.locale') || 'es') {
  if (config?.id !== 'tirita-poema') return;
  const store = loadAttachmentSyncStore();
  const mainLocale = getMainLocale();
  let changed = false;
  for (const [idx, block] of (config.blocks || []).entries()) {
    const key = getAttachmentSyncBlockKey(block, idx);
    store.blocks[key] ||= { ownerLocale: mainLocale, shared: null, locales: {}, fields: {} };
    const record = store.blocks[key];
    record.fields ||= {};
    record.ownerLocale ||= mainLocale;
    for (const field of BLOCK_SYNC_FIELDS) {
      if (block?.[field] !== undefined && !record.fields[field]) {
        record.fields[field] = { ownerLocale: mainLocale, shared: structuredClone(block[field]), locales: {} };
        changed = true;
      }
    }
    if (block?.attachment && !record.shared) {
      record.ownerLocale = record.ownerLocale || mainLocale;
      record.shared = cloneAttachmentForSync(block.attachment);
      record.locales ||= {};
      changed = true;
    }
  }
  if (changed) saveAttachmentSyncStore(store);
}

export function applyAttachmentSyncToConfig(config, locale = localStorage.getItem('tirita.locale') || 'es') {
  if (config?.id !== 'tirita-poema') return config;
  const store = loadAttachmentSyncStore();
  for (const [idx, block] of (config.blocks || []).entries()) {
    const record = store.blocks[getAttachmentSyncBlockKey(block, idx)];
    if (!record) continue;
    const override = record.locales?.[locale];
    const attachment = override?.diverged ? override.attachment : record.shared;
    if (attachment) block.attachment = cloneAttachmentForSync(attachment);
    else delete block.attachment;
    for (const field of BLOCK_SYNC_FIELDS) {
      const fieldRecord = record.fields?.[field];
      if (!fieldRecord) continue;
      const fieldOverride = fieldRecord.locales?.[locale];
      const value = fieldOverride?.diverged ? fieldOverride.value : fieldRecord.shared;
      if (value !== null && value !== undefined) block[field] = structuredClone(value);
      else delete block[field];
    }
  }
  return config;
}

export function recordSyncedBlockFieldEdit(block, idx, field, previousValue, nextValue, locale = localStorage.getItem('tirita.locale') || 'es', pieceConfig = null) {
  if (!block || attachmentSignature(previousValue) === attachmentSignature(nextValue)) return;
  if (pieceConfig?.id !== 'tirita-poema') return;
  const store = loadAttachmentSyncStore();
  const key = getAttachmentSyncBlockKey(block, idx);
  const mainLocale = getMainLocale();
  const record = store.blocks[key] || { ownerLocale: mainLocale, shared: null, locales: {}, fields: {} };
  record.fields ||= {};
  const fieldRecord = record.fields[field] || { ownerLocale: mainLocale, shared: structuredClone(previousValue ?? null), locales: {} };
  fieldRecord.locales ||= {};
  if (locale === mainLocale) {
    fieldRecord.ownerLocale = mainLocale;
    fieldRecord.shared = structuredClone(nextValue ?? null);
    delete fieldRecord.locales[locale];
  } else {
    fieldRecord.locales[locale] = { diverged: true, value: structuredClone(nextValue ?? null) };
  }
  record.fields[field] = fieldRecord;
  store.blocks[key] = record;
  saveAttachmentSyncStore(store);
}

export function recordAttachmentEditForLocale(block, previousAttachment, nextAttachment, locale = localStorage.getItem('tirita.locale') || 'es', pieceConfig = null, selectedBlockIdx = 0) {
  if (!block || attachmentSignature(previousAttachment) === attachmentSignature(nextAttachment)) return;
  if (pieceConfig?.id !== 'tirita-poema') return;
  const store = loadAttachmentSyncStore();
  const key = getAttachmentSyncBlockKey(block, selectedBlockIdx);
  const mainLocale = getMainLocale();
  const record = store.blocks[key] || { ownerLocale: mainLocale, shared: cloneAttachmentForSync(previousAttachment), locales: {} };
  record.locales ||= {};
  if (locale === mainLocale) {
    record.ownerLocale = mainLocale;
    record.shared = cloneAttachmentForSync(nextAttachment);
    delete record.locales[locale];
  } else {
    record.locales[locale] = {
      diverged: true,
      attachment: cloneAttachmentForSync(nextAttachment)
    };
  }
  store.blocks[key] = record;
  saveAttachmentSyncStore(store);
}

export function persistAttachmentSyncFromConfig(config, locale = localStorage.getItem('tirita.locale') || 'es') {
  if (config?.id !== 'tirita-poema') return;
  const store = loadAttachmentSyncStore();
  const mainLocale = getMainLocale();
  let changed = false;
  for (const [idx, block] of (config.blocks || []).entries()) {
    const key = getAttachmentSyncBlockKey(block, idx);
    const record = store.blocks[key] || { ownerLocale: mainLocale, shared: null, locales: {} };
    record.fields ||= {};
    record.locales ||= {};
    const currentVisible = record.locales[locale]?.diverged ? record.locales[locale].attachment : record.shared;
    const nextAttachment = cloneAttachmentForSync(block.attachment);
    if (attachmentSignature(currentVisible) !== attachmentSignature(nextAttachment)) {
      if (locale === mainLocale) {
        record.ownerLocale = mainLocale;
        record.shared = nextAttachment;
        delete record.locales[locale];
      } else {
        record.locales[locale] = {
          diverged: true,
          attachment: nextAttachment
        };
      }
      store.blocks[key] = record;
      changed = true;
    }
    for (const field of BLOCK_SYNC_FIELDS) {
      const value = block?.[field] !== undefined ? structuredClone(block[field]) : null;
      const fieldRecord = record.fields[field] || { ownerLocale: mainLocale, shared: null, locales: {} };
      fieldRecord.locales ||= {};
      const currentVisible = fieldRecord.locales[locale]?.diverged ? fieldRecord.locales[locale].value : fieldRecord.shared;
      if (attachmentSignature(currentVisible) !== attachmentSignature(value)) {
        if (locale === mainLocale) {
          fieldRecord.ownerLocale = mainLocale;
          fieldRecord.shared = value;
          delete fieldRecord.locales[locale];
        } else {
          fieldRecord.locales[locale] = { diverged: true, value };
        }
        record.fields[field] = fieldRecord;
        store.blocks[key] = record;
        changed = true;
      }
    }
  }
  if (changed) saveAttachmentSyncStore(store);
}

export function migrateStoredConfig(parsed, baseConfig, defaultOptimization = {}) {
  const next = structuredClone(parsed);
  const optimization = next.optimization || {};
  const baseOptimization = baseConfig.optimization || defaultOptimization;
  if (next.id === 'tirita-poema') {
    if ([30, 190].includes(Number(optimization.dynamicLetterLimitDesktop))) optimization.dynamicLetterLimitDesktop = baseOptimization.dynamicLetterLimitDesktop;
    if ([30, 90, 170].includes(Number(optimization.dynamicLetterLimitMobile))) optimization.dynamicLetterLimitMobile = baseOptimization.dynamicLetterLimitMobile;
    if ([30, 90, 170].includes(Number(optimization.dynamicLetterLimitNarrow))) optimization.dynamicLetterLimitNarrow = baseOptimization.dynamicLetterLimitNarrow;
    next.mobileBlocks = [];
    // Deliberately NOT re-seeding block text from baseConfig here: it would
    // overwrite user-edited text with default locale text on every migration.
  }
  if (next.id === 'tirita-cross-block-constraints') {
    next.crossBlockConstraints = structuredClone(baseConfig.crossBlockConstraints || []);
  }
  if (next.id === 'tirita-tangled-lines') {
    // The example was redone (braided pre-peeled strips); stored configs from
    // the old drawPath version carry incompatible layout/physics too.
    next.blocks       = structuredClone(baseConfig.blocks       || []);
    next.tangledLines = structuredClone(baseConfig.tangledLines || []);
    if (baseConfig.layout)  next.layout  = structuredClone(baseConfig.layout);
    if (baseConfig.physics) next.physics = structuredClone(baseConfig.physics);
  }
  next.optimization = optimization;
  return normalizeConfigIllustrationPaths(next);
}

export function loadPieceConfig(scenePresets, defaultPieceConfig, defaultOptimization = {}, locale = localStorage.getItem('tirita.locale') || 'es') {
  const querySceneKey = getSceneKeyFromQuery(scenePresets);
  let ownBefore = null; try { ownBefore = sessionStorage.getItem(TAB_SCENE_KEY); } catch {}
  const sharedKey = localStorage.getItem('tirita.scene') || 'default';
  const sceneKey = querySceneKey || currentSceneKey();
  setCurrentScene(sceneKey);
  consumeClearSceneStorageQuery(sceneKey);
  let stored = getStoredSceneConfigString(sceneKey);
  // A scene with no copy of its own may be in the shared copy of "the scene on screen" (kept there before each
  // scene had its own). Every tab writes that copy, so it counts only if it is this scene: another scene's
  // settings were laid over this one's, and the poem left there by another tab took a reloaded tab to the poem.
  if (!stored && !querySceneKey) {
    const shared = localStorage.getItem('tirita.pieceConfig'), presetId = scenePresets[sceneKey]?.config?.id;
    let sharedId = null; try { sharedId = JSON.parse(shared)?.id; } catch {}
    const asBefore = !ownBefore && sharedKey === sceneKey; // a new tab, and the shared name is this scene
    if (shared && (presetId ? sharedId === presetId || (asBefore && sharedId === 'tirita-poema') : asBefore)) stored = shared;
  }
  let baseConfig = structuredClone(scenePresets[sceneKey]?.config || defaultPieceConfig);
  if (!stored) return applyAttachmentSyncToConfig(withoutStockParts(baseConfig, sceneKey, scenePresets[sceneKey]), locale);
  try {
    const parsed = JSON.parse(stored);
    if (parsed?.id === 'tirita-poema') {
      baseConfig = structuredClone(scenePresets.tirita.config);
      setCurrentScene('tirita');
    }
    if (parsed.version !== defaultPieceConfig.version) {
      removeStoredSceneConfig(sceneKey);
      clearLocaleSyncStores();
      return applyAttachmentSyncToConfig(baseConfig, locale);
    }
    // a whole-scene revision (config.presetRev, e.g. the game scenes): when the preset has a newer
    // one, its stored copy is kept in History and the preset loads instead
    if (baseConfig.presetRev && parsed.presetRev !== baseConfig.presetRev) {
      backupToEditorHistory(stored);
      persistPieceConfig(JSON.stringify(baseConfig), sceneKey);
      return applyAttachmentSyncToConfig(baseConfig, locale);
    }
    const migrated = migrateStoredConfig(parsed, baseConfig, defaultOptimization);
    const isTirita = migrated.id === 'tirita-poema';
    const merged = {
      ...baseConfig,
      ...migrated,
      blocks: migrated.blocks || baseConfig.blocks,
      mobileBlocks: migrated.mobileBlocks || baseConfig.mobileBlocks || [],
      style: { ...baseConfig.style, ...migrated.style },
      layout: { ...baseConfig.layout, ...migrated.layout },
      peel: { ...baseConfig.peel, ...migrated.peel, mode: migrated.peel?.mode || (migrated.peel?.zigzag === false ? 'linear' : 'zigzag') },
      physics: { ...baseConfig.physics, ...migrated.physics },
      optimization: { ...baseConfig.optimization, ...migrated.optimization },
      behaviors: {
        fadeReveal: { ...baseConfig.behaviors.fadeReveal, ...migrated.behaviors?.fadeReveal },
        stepParagraphs: {
          ...baseConfig.behaviors.stepParagraphs,
          ...migrated.behaviors?.stepParagraphs,
          perBlockAdvanceDelayMs: { ...(migrated.behaviors?.stepParagraphs?.perBlockAdvanceDelayMs || {}) },
          perBlockVisibleCount: { ...(migrated.behaviors?.stepParagraphs?.perBlockVisibleCount || {}) }
        },
        layers: { ...baseConfig.behaviors?.layers, ...migrated.behaviors?.layers },
        cablePull: { ...baseConfig.behaviors?.cablePull, ...migrated.behaviors?.cablePull }
      }
    };
    // a scene's tapeworm carries a revision: when the preset has a newer one, a stored copy of the
    // old tapeworm is replaced (stored copies are written just by switching scenes)
    if (baseConfig.tapeworm?.rev && merged.tapeworm?.rev !== baseConfig.tapeworm.rev) { merged.tapeworm = structuredClone(baseConfig.tapeworm); merged.style = structuredClone(baseConfig.style); }
    if (baseConfig.mast?.rev && merged.mast?.rev !== baseConfig.mast.rev) { merged.mast = structuredClone(baseConfig.mast); merged.style = structuredClone(baseConfig.style); }
    if (baseConfig.pasta?.rev && merged.pasta?.rev !== baseConfig.pasta.rev) { merged.pasta = structuredClone(baseConfig.pasta); merged.style = structuredClone(baseConfig.style); }
    // (the Objects page only while nobody has touched it: a person's own parts or file are never replaced)
    if (baseConfig.objects?.rev && merged.objects?.rev !== baseConfig.objects.rev && (!merged.objects || scenePresets[sceneKey].untouched?.(merged.objects))) { merged.objects = structuredClone(baseConfig.objects); merged.style = structuredClone(baseConfig.style); }
    withoutStockParts(merged, sceneKey, scenePresets[sceneKey]);
    if (isTirita) seedAttachmentSyncFromConfig(merged, locale);
    return applyAttachmentSyncToConfig(merged, locale);
  } catch {
    return applyAttachmentSyncToConfig(baseConfig, locale);
  }
}
