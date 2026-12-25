const fs = require('fs');
const path = require('path');

const DEFAULT_WIDTH = 1240;
const DEFAULT_HEIGHT = 800;
const MIN_WIDTH = 760;
const MIN_HEIGHT = 520;
const VISIBLE_MARGIN_X = 160;
const VISIBLE_MARGIN_Y = 100;
const TITLEBAR_SAFE_HEIGHT = 44;

function isFiniteNumber(value) {
  return typeof value === 'number' && Number.isFinite(value);
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function normalizeWorkArea(display) {
  const wa = display && display.workArea ? display.workArea : display;
  if (
    wa &&
    isFiniteNumber(wa.x) &&
    isFiniteNumber(wa.y) &&
    isFiniteNumber(wa.width) &&
    isFiniteNumber(wa.height) &&
    wa.width > 0 &&
    wa.height > 0
  ) {
    return {
      x: Math.round(wa.x),
      y: Math.round(wa.y),
      width: Math.round(wa.width),
      height: Math.round(wa.height)
    };
  }
  return { x: 0, y: 0, width: 1440, height: 900 };
}

function isFullWorkAreaSize(bounds, workArea) {
  if (
    !bounds ||
    !isFiniteNumber(bounds.width) ||
    !isFiniteNumber(bounds.height)
  ) {
    return false;
  }
  const wa = normalizeWorkArea({ workArea });
  if (!(wa.width > MIN_WIDTH + 16 || wa.height > MIN_HEIGHT + 16)) {
    return false;
  }
  return bounds.width >= wa.width - 4 && bounds.height >= wa.height - 4;
}

function computeCenteredBounds(workArea, preferredSize = null) {
  const wa = normalizeWorkArea({ workArea });
  const minW = Math.min(MIN_WIDTH, wa.width);
  const minH = Math.min(MIN_HEIGHT, wa.height);
  let width;
  let height;
  if (
    preferredSize &&
    isFiniteNumber(preferredSize.width) &&
    isFiniteNumber(preferredSize.height) &&
    preferredSize.width > 0 &&
    preferredSize.height > 0 &&
    !isFullWorkAreaSize(preferredSize, wa)
  ) {
    width = clamp(Math.round(preferredSize.width), minW, wa.width);
    height = clamp(Math.round(preferredSize.height), minH, wa.height);
  } else {
    const maxInitialW = Math.max(minW, Math.round(wa.width * 0.9));
    const maxInitialH = Math.max(minH, Math.round(wa.height * 0.9));
    width = clamp(DEFAULT_WIDTH, minW, maxInitialW);
    height = clamp(DEFAULT_HEIGHT, minH, maxInitialH);
  }
  return {
    x: wa.x + Math.round((wa.width - width) / 2),
    y: wa.y + Math.round((wa.height - height) / 2),
    width,
    height
  };
}

function findMatchingDisplay(bounds, displays) {
  if (
    !bounds ||
    !Array.isArray(displays) ||
    !isFiniteNumber(bounds.x) ||
    !isFiniteNumber(bounds.y) ||
    !isFiniteNumber(bounds.width) ||
    !isFiniteNumber(bounds.height) ||
    bounds.width <= 0 ||
    bounds.height <= 0
  ) {
    return null;
  }
  let bestDisplay = null;
  let bestArea = 0;
  for (const display of displays) {
    const wa = normalizeWorkArea(display);
    const overlapW = Math.min(bounds.x + bounds.width, wa.x + wa.width) - Math.max(bounds.x, wa.x);
    const overlapH = Math.min(bounds.y + bounds.height, wa.y + wa.height) - Math.max(bounds.y, wa.y);
    const requiredW = Math.min(VISIBLE_MARGIN_X, wa.width);
    const requiredH = Math.min(VISIBLE_MARGIN_Y, wa.height);
    if (overlapW >= requiredW && overlapH >= requiredH) {
      const area = overlapW * overlapH;
      if (area > bestArea) {
        bestArea = area;
        bestDisplay = display;
      }
    }
  }
  return bestDisplay;
}

function resolveRestoredBounds(savedBounds, displays, fallbackDisplay) {
  const fallbackWa = normalizeWorkArea(fallbackDisplay || (Array.isArray(displays) ? displays[0] : null));
  if (
    !savedBounds ||
    !isFiniteNumber(savedBounds.width) ||
    !isFiniteNumber(savedBounds.height) ||
    savedBounds.width <= 0 ||
    savedBounds.height <= 0
  ) {
    return { bounds: computeCenteredBounds(fallbackWa), hasCustomBounds: false };
  }
  if (isFiniteNumber(savedBounds.x) && isFiniteNumber(savedBounds.y)) {
    const matched = findMatchingDisplay(savedBounds, displays);
    if (matched) {
      const wa = normalizeWorkArea(matched);
      if (isFullWorkAreaSize(savedBounds, wa)) {
        return { bounds: computeCenteredBounds(wa), hasCustomBounds: false };
      }
      const width = clamp(Math.round(savedBounds.width), Math.min(MIN_WIDTH, wa.width), wa.width);
      const height = clamp(Math.round(savedBounds.height), Math.min(MIN_HEIGHT, wa.height), wa.height);
      const minX = wa.x - width + Math.min(VISIBLE_MARGIN_X, width);
      const maxX = wa.x + wa.width - Math.min(VISIBLE_MARGIN_X, width);
      const x = clamp(Math.round(savedBounds.x), minX, Math.max(minX, maxX));
      const minY = wa.y;
      const maxY = Math.max(wa.y, wa.y + wa.height - Math.min(TITLEBAR_SAFE_HEIGHT, height));
      const y = clamp(Math.round(savedBounds.y), minY, maxY);
      return { bounds: { x, y, width, height }, hasCustomBounds: true };
    }
  }
  return {
    bounds: computeCenteredBounds(fallbackWa, savedBounds),
    hasCustomBounds: !isFullWorkAreaSize(savedBounds, fallbackWa)
  };
}

function readWindowStateSync(stateFilePath) {
  if (!stateFilePath) return null;
  try {
    const parsed = JSON.parse(fs.readFileSync(stateFilePath, 'utf8'));
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
    return parsed;
  } catch {
    return null;
  }
}

function writeJsonFileAtomicSync(targetPath, data) {
  if (!targetPath) return false;
  const payload = JSON.stringify(data, null, 2);
  const nonce = `${process.hrtime.bigint()}-${Math.floor(Math.random() * 1e6)}`;
  const tmpPath = `${targetPath}.${process.pid}.${nonce}.tmp`;
  const dir = path.dirname(targetPath);
  const retryableCodes = new Set(['EPERM', 'EACCES', 'EBUSY']);
  const waitMs = ms => {
    const end = Date.now() + ms;
    while (Date.now() < end) { /* short synchronous backoff for Windows AV/indexer locks */ }
  };
  try {
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(tmpPath, payload, 'utf8');
    let lastErr = null;
    for (let attempt = 0; attempt < 4; attempt++) {
      try {
        fs.renameSync(tmpPath, targetPath);
        return true;
      } catch (err) {
        lastErr = err;
        if (!retryableCodes.has(err?.code) || attempt === 3) break;
        waitMs(15 * (attempt + 1));
      }
    }
    throw lastErr || new Error('Atomic rename failed');
  } catch {
    return false;
  } finally {
    try {
      if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath);
    } catch { /* ignore cleanup error */ }
  }
}

function writeWindowStateSync(stateFilePath, data) {
  return writeJsonFileAtomicSync(stateFilePath, data);
}

function createWindowStateManager({ stateFilePath, getDisplays, getPrimaryDisplay }) {
  const safeDisplays = () => {
    try {
      const list = typeof getDisplays === 'function' ? getDisplays() : [];
      return Array.isArray(list) ? list : [];
    } catch {
      return [];
    }
  };
  const safePrimary = () => {
    try {
      return typeof getPrimaryDisplay === 'function' ? getPrimaryDisplay() : null;
    } catch {
      return null;
    }
  };

  const raw = readWindowStateSync(stateFilePath);
  const initialDisplays = safeDisplays();
  const initialPrimary = safePrimary();
  const rawHasCustom = raw?.hasUserConfiguredBounds === true;
  const resolved = rawHasCustom && raw.bounds
    ? resolveRestoredBounds(raw.bounds, initialDisplays, initialPrimary)
    : { bounds: computeCenteredBounds(normalizeWorkArea(initialPrimary)), hasCustomBounds: false };

  const state = {
    bounds: { ...resolved.bounds },
    isMaximized: raw?.isMaximized === true,
    hasUserConfiguredBounds: rawHasCustom && resolved.hasCustomBounds === true
  };

  let saveTimer = null;
  let releaseTimer = null;
  let pendingMaximizeTimer = null;
  let applyingProgrammaticBounds = false;
  let pendingMaximizeTarget = false;
  let inProgrammaticUnmaximize = false;

  const clearSaveTimer = () => {
    if (saveTimer !== null) {
      clearTimeout(saveTimer);
      saveTimer = null;
    }
  };

  const clearReleaseTimer = () => {
    if (releaseTimer !== null) {
      clearTimeout(releaseTimer);
      releaseTimer = null;
    }
  };

  const clearPendingMaximize = () => {
    pendingMaximizeTarget = false;
    if (pendingMaximizeTimer !== null) {
      clearTimeout(pendingMaximizeTimer);
      pendingMaximizeTimer = null;
    }
  };

  const scheduleReleaseProgrammatic = () => {
    clearReleaseTimer();
    releaseTimer = setTimeout(() => {
      releaseTimer = null;
      applyingProgrammaticBounds = false;
      clearSaveTimer();
    }, 90);
  };

  const schedulePendingMaximizeTimeout = () => {
    if (pendingMaximizeTimer !== null) clearTimeout(pendingMaximizeTimer);
    pendingMaximizeTimer = setTimeout(() => {
      pendingMaximizeTimer = null;
      pendingMaximizeTarget = false;
    }, 300);
  };

  const writeStateSync = () => writeWindowStateSync(stateFilePath, {
    bounds: { ...state.bounds },
    isMaximized: state.isMaximized,
    hasUserConfiguredBounds: state.hasUserConfiguredBounds
  });

  const getTargetRestoredBounds = (win) => {
    const displays = safeDisplays();
    const currentDisplay = (win && !win.isDestroyed() ? findMatchingDisplay(win.getBounds(), displays) : null) || safePrimary();
    if (state.hasUserConfiguredBounds) {
      return resolveRestoredBounds(state.bounds, displays, currentDisplay).bounds;
    }
    return computeCenteredBounds(normalizeWorkArea(currentDisplay));
  };

  const captureNormalBounds = (win) => {
    if (
      applyingProgrammaticBounds ||
      pendingMaximizeTarget ||
      !win ||
      win.isDestroyed() ||
      win.isMaximized() ||
      win.isMinimized() ||
      win.isFullScreen()
    ) {
      return false;
    }
    const b = win.getBounds();
    const displays = safeDisplays();
    const wa = normalizeWorkArea(findMatchingDisplay(b, displays) || safePrimary());
    if (!(b.width > 0 && b.height > 0) || isFullWorkAreaSize(b, wa)) {
      return false;
    }
    const next = {
      x: Math.round(b.x),
      y: Math.round(b.y),
      width: Math.round(b.width),
      height: Math.round(b.height)
    };
    if (!state.hasUserConfiguredBounds) {
      const movedOrResized =
        Math.abs(next.x - state.bounds.x) > 2 ||
        Math.abs(next.y - state.bounds.y) > 2 ||
        Math.abs(next.width - state.bounds.width) > 2 ||
        Math.abs(next.height - state.bounds.height) > 2;
      if (!movedOrResized) return false;
      state.hasUserConfiguredBounds = true;
    }
    state.bounds = next;
    return true;
  };

  const scheduleSave = (win) => {
    if (applyingProgrammaticBounds || pendingMaximizeTarget) return;
    clearSaveTimer();
    saveTimer = setTimeout(() => {
      saveTimer = null;
      if (applyingProgrammaticBounds || pendingMaximizeTarget || !win || win.isDestroyed()) return;
      captureNormalBounds(win);
      if (!win.isMinimized()) state.isMaximized = win.isMaximized();
      writeStateSync();
    }, 120);
  };

  const manage = (win) => {
    if (!win || win.isDestroyed()) return;
    if (state.isMaximized) {
      win.maximize();
      win.show();
    }

    win.on('resize', () => scheduleSave(win));
    win.on('move', () => scheduleSave(win));

    win.on('maximize', () => {
      clearSaveTimer();
      clearPendingMaximize();
      clearReleaseTimer();
      applyingProgrammaticBounds = false;
      state.isMaximized = true;
      writeStateSync();
    });

    win.on('unmaximize', () => {
      clearSaveTimer();
      clearPendingMaximize();
      state.isMaximized = false;
      if (!inProgrammaticUnmaximize && !win.isDestroyed()) {
        const b = win.getBounds();
        const displays = safeDisplays();
        const matched = findMatchingDisplay(b, displays);
        const wa = normalizeWorkArea(matched || safePrimary());
        if (!matched || isFullWorkAreaSize(b, wa)) {
          const target = getTargetRestoredBounds(win);
          applyingProgrammaticBounds = true;
          state.bounds = { ...target };
          win.setBounds(target);
          scheduleReleaseProgrammatic();
        }
      }
      writeStateSync();
    });

    win.on('close', () => {
      clearSaveTimer();
      clearReleaseTimer();
      if (!pendingMaximizeTarget && !win.isDestroyed() && !win.isMaximized() && !win.isMinimized() && !win.isFullScreen()) {
        captureNormalBounds(win);
      }
      if (!pendingMaximizeTarget && !win.isDestroyed() && !win.isMinimized()) {
        state.isMaximized = win.isMaximized();
      }
      clearPendingMaximize();
      writeStateSync();
    });

    win.on('closed', () => {
      clearSaveTimer();
      clearReleaseTimer();
      clearPendingMaximize();
      applyingProgrammaticBounds = false;
      inProgrammaticUnmaximize = false;
    });
  };

  const toggleMaximize = (win) => {
    if (!win || win.isDestroyed()) return;
    clearSaveTimer();
    if (!win.isMaximized()) {
      clearReleaseTimer();
      applyingProgrammaticBounds = false;
      if (!win.isMinimized() && !win.isFullScreen()) {
        captureNormalBounds(win);
      }
      pendingMaximizeTarget = true;
      schedulePendingMaximizeTimeout();
      state.isMaximized = true;
      win.maximize();
      writeStateSync();
      return;
    }
    clearPendingMaximize();
    const target = getTargetRestoredBounds(win);
    applyingProgrammaticBounds = true;
    inProgrammaticUnmaximize = true;
    state.isMaximized = false;
    state.bounds = { ...target };
    try {
      win.unmaximize();
      win.setBounds(target);
    } finally {
      inProgrammaticUnmaximize = false;
    }
    writeStateSync();
    scheduleReleaseProgrammatic();
  };

  return {
    getInitialState: () => ({
      bounds: { ...state.bounds },
      isMaximized: state.isMaximized,
      hasUserConfiguredBounds: state.hasUserConfiguredBounds
    }),
    manage,
    toggleMaximize
  };
}

module.exports = {
  DEFAULT_WIDTH,
  DEFAULT_HEIGHT,
  MIN_WIDTH,
  MIN_HEIGHT,
  VISIBLE_MARGIN_X,
  VISIBLE_MARGIN_Y,
  TITLEBAR_SAFE_HEIGHT,
  normalizeWorkArea,
  isFullWorkAreaSize,
  computeCenteredBounds,
  findMatchingDisplay,
  resolveRestoredBounds,
  readWindowStateSync,
  writeJsonFileAtomicSync,
  writeWindowStateSync,
  createWindowStateManager
};
