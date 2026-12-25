// Compare the editable note with the last version actually read from or written to its file.
const fileContentCache = new WeakMap();
const recentDiskContent = new Map();
const openingReferences = new Map();
const pendingFileSaves = new Map();
const fileWindowTitle = document.title;
const fileChanges = typeof BroadcastChannel === 'function' ? new BroadcastChannel('simple-pad-file-saves') : null;
const clockFormats = new Map();

function filePathKey(path) {
  const normalized = String(path || '').replace(/\\/g, '/');
  const isWinPath = /^(?:[a-zA-Z]:\/|\/\/)/.test(normalized);
  const platform = (typeof navigator !== 'undefined' && (navigator.userAgentData?.platform || navigator.platform)) || '';
  return (isWinPath || /^(?:Win|Mac)/i.test(platform)) ? normalized.toLowerCase() : normalized;
}

function diskFormat(path) {
  return /\.(html?|md|txt|json)$/i.exec(path || '')?.[1].toLowerCase() || 'md';
}

function comparableFileContent(html, format) {
  const container = document.createElement('template');
  container.innerHTML = html || '';
  // Widget controls, selection highlights, runtime IDs and current theme are not note content.
  const widgetTypes = [
    ['.code-widget', parseCodeWidgetState], ['.math-widget', parseMathWidgetState],
    ['.diagram-widget', parseDiagramState], ['.table-widget', parseTableState]
  ];
  for (const [selector, parse] of widgetTypes) {
    for (const el of container.content.querySelectorAll(selector)) {
      const simple = document.createElement('div');
      simple.className = selector.slice(1);
      simple.dataset.state = JSON.stringify(parse(el));
      el.replaceWith(simple);
    }
  }
  if (format === 'md') return convertTabHtmlToMarkdown(container.innerHTML);
  if (format === 'html' || format === 'htm') {
    normalizeHighlightsInEditor(container.content);
    return container.innerHTML;
  }
  if (format === 'json') {
    const blocks = container.content.querySelectorAll('.code-widget');
    let candidate;
    if (blocks.length === 1) {
      const state = parseCodeWidgetState(blocks[0]);
      if (state.lang === 'json') {
        const original = blocks[0];
        const next = original.nextSibling, parent = original.parentNode;
        original.remove();
        if (!getPlainTextFromEditor(container.content).trim()) candidate = state.code;
        parent.insertBefore(original, next);
      }
    }
    const source = candidate ?? getPlainTextFromEditor(container.content);
    try { return formatJsonText(source); } catch (_) { return source; }
  }
  return getPlainTextFromEditor(container.content);
}

function currentFileContent(tab, format) {
  const previous = fileContentCache.get(tab);
  if (previous?.html === tab.html && previous.format === format) return previous.content;
  const content = comparableFileContent(tab.html, format);
  fileContentCache.set(tab, {html:tab.html, format, content});
  return content;
}

async function digestFileContent(content) {
  const bytes = new TextEncoder().encode(content);
  const result = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(result), byte => byte.toString(16).padStart(2,'0')).join('');
}

async function makeFileCheckpoint(format, content) {
  const digest = await digestFileContent(content);
  recentDiskContent.delete(digest);
  recentDiskContent.set(digest, content);
  if (recentDiskContent.size > 8) recentDiskContent.delete(recentDiskContent.keys().next().value);
  return {format, digest, length:content.length};
}

function setOpeningCheckpoint(tab, format) {
  const content = currentFileContent(tab, format);
  const opening = crypto.randomUUID();
  openingReferences.set(opening, content);
  tab.diskCheckpoint = {format, opening};
  return makeFileCheckpoint(format, content).then(checkpoint => {
    const current = appState.tabs.find(item => item.id === tab.id) || appState.trash.find(item => item.tabId === tab.id);
    if (current?.diskCheckpoint?.opening === opening) {
      current.diskCheckpoint = checkpoint;
      saveTabsToStorage();
    }
  }).finally(() => openingReferences.delete(opening));
}

function noteFileStatus(tab) {
  if (!tab?.filePath) return '';
  const checkpoint = tab.diskCheckpoint;
  if (!checkpoint) return 'unknown';
  const content = currentFileContent(tab, checkpoint.format);
  const known = openingReferences.get(checkpoint.opening) ?? recentDiskContent.get(checkpoint.digest);
  if (typeof known === 'string') return content === known ? 'saved' : 'modified';
  if (!checkpoint.digest) return 'unknown';
  if (checkpoint.length !== content.length) return 'modified';
  const cached = fileContentCache.get(tab);
  if (cached.digest) return cached.digest === checkpoint.digest ? 'saved' : 'modified';
  if (!cached.verifying) {
    cached.verifying = digestFileContent(content).then(digest => {
      cached.digest = digest;
      if (fileContentCache.get(tab) === cached) refreshFileIndicators();
    }).catch(() => { cached.failed = true; refreshFileIndicators(); });
  }
  return cached.failed ? 'unknown' : 'checking';
}

function formatFileStatus(tab, state) {
  if (!state) return '';
  if (state === 'unknown') return t('Estado en disco sin verificar', 'File status unverified');
  if (state === 'checking') return t('Verificando cambios…', 'Checking changes…');
  const time = tab.diskCheckpoint.savedAt;
  const label = state === 'modified' ? t('Cambios sin guardar', 'Unsaved changes') : t('Sin cambios pendientes', 'All changes saved');
  if (!time) return label;
  const locale = appState.lang === 'en' ? 'en' : 'es-AR';
  if (!clockFormats.has(locale)) clockFormats.set(locale,new Intl.DateTimeFormat(locale,{hour:'2-digit', minute:'2-digit', second:'2-digit'}));
  const at = clockFormats.get(locale).format(time);
  return label + ' · ' + t('Guardado', 'Saved') + ' ' + at;
}

function refreshFileIndicators() {
  const active = getActiveTab();
  const tabs = new Map(appState.tabs.map(tab => [tab.id, tab]));
  const setText = (el, value) => { if (el && el.textContent !== value) el.textContent = value; };
  for (const el of document.querySelectorAll('#tabsStrip [data-tab-id], #splitTabSelect option')) {
    const tab = tabs.get(el.dataset.tabId || el.value);
    if (!tab) continue;
    const state = noteFileStatus(tab);
    const changed = state === 'modified', status = formatFileStatus(tab, state);
    el.dataset.fileState = state;
    if (el.tagName === 'OPTION') {
      setText(el, (changed ? '● ' : '') + tab.title);
      el.title = status;
    } else {
      let dot = el.querySelector('.file-change-dot');
      if (changed && !dot) {
        dot = document.createElement('span');
        dot.className = 'file-change-dot';
        dot.setAttribute('aria-hidden','true');
        dot.textContent = '●';
        el.prepend(dot);
      } else if (!changed) {
        dot?.remove();
      }
      const rename = t('Doble clic para renombrar · Clic central para cerrar','Double-click to rename · Middle-click to close');
      el.title = status ? tab.title + ' · ' + status + '\n' + rename : rename;
      el.setAttribute('aria-label', status ? tab.title + ' · ' + status : tab.title);
    }
  }
  const state = noteFileStatus(active), label = formatFileStatus(active, state);
  const statusEl = document.getElementById('fileDiskStatus');
  if (statusEl) {
    statusEl.hidden = !state;
    statusEl.dataset.fileState = state;
    setText(statusEl, label);
    statusEl.title = active?.filePath || '';
  }
  const title = active?.filePath ? (state === 'modified' ? '● ' : '') + active.title + ' — ' + fileWindowTitle : fileWindowTitle;
  if (document.title !== title) document.title = title;
}

function syncSavedFile(path, checkpoint, sourceId, newTitle, versionKey, html) {
  const pathKey = filePathKey(path);
  let touched = false;
  const refreshed = [];
  for (const tab of [...appState.tabs, ...appState.trash]) {
    const source = sourceId && tab.versionKey === versionKey && (tab.id === sourceId || tab.tabId === sourceId);
    if (!source && filePathKey(tab.filePath) !== pathKey) continue;
    if (tab.diskCheckpoint?.savedAt > checkpoint.savedAt && filePathKey(tab.filePath) === pathKey) continue;
    if (source) {
      tab.filePath = path;
      if (newTitle && tab.title !== newTitle) {
        tab.title = newTitle;
        if (typeof syncMentionChipsForTab === 'function') syncMentionChipsForTab(tab.id, newTitle);
      }
      delete tab.diskConflict;
      tab.diskCheckpoint = checkpoint;
      touched = true;
    } else if (typeof html === 'string') {
      // Another tab or window wrote this file: unedited copies follow it, edited ones must not overwrite it silently.
      const status = noteFileStatus(tab);
      if (status === 'saved') {
        tab.html = html;
        delete tab.diskConflict;
        tab.diskCheckpoint = checkpoint;
        refreshed.push(tab);
        touched = true;
      } else if (status === 'checking' && tab.diskCheckpoint?.digest) {
        const oldCheckpoint = tab.diskCheckpoint;
        const snapHtml = tab.html;
        const snapContent = currentFileContent(tab, oldCheckpoint.format);
        digestFileContent(snapContent).then(digest => {
          if (tab.diskCheckpoint !== oldCheckpoint) return;
          if (tab.diskCheckpoint?.savedAt > checkpoint.savedAt) return;
          if (digest === oldCheckpoint.digest && tab.html === snapHtml) {
            tab.html = html;
            delete tab.diskConflict;
            tab.diskCheckpoint = checkpoint;
            for (const editor of document.querySelectorAll('#liveSheetEditor, #splitSheetEditor')) {
              if (editor.dataset.tabId === tab.id && editor.isConnected) renderSheetContent(editor, tab);
            }
          } else if (digest === checkpoint.digest) {
            delete tab.diskConflict;
            tab.diskCheckpoint = checkpoint;
          } else {
            tab.diskConflict = checkpoint.savedAt;
          }
          saveTabsToStorage();
          refreshFileIndicators();
        }).catch(() => {
          if (tab.diskCheckpoint === oldCheckpoint) {
            tab.diskConflict = checkpoint.savedAt;
            saveTabsToStorage();
            refreshFileIndicators();
          }
        });
      } else {
        const incomingKnown = recentDiskContent.get(checkpoint.digest);
        if (typeof incomingKnown === 'string' && currentFileContent(tab, checkpoint.format) === incomingKnown) {
          delete tab.diskConflict;
          tab.diskCheckpoint = checkpoint;
        } else {
          tab.diskConflict = checkpoint.savedAt;
        }
        touched = true;
      }
    } else if (noteFileStatus(tab) === 'saved') {
      tab.diskCheckpoint = checkpoint;
      touched = true;
    }
  }
  if (touched) {
    for (const tab of refreshed) {
      for (const editor of document.querySelectorAll('#liveSheetEditor, #splitSheetEditor')) {
        if (editor.dataset.tabId === tab.id && editor.isConnected) renderSheetContent(editor, tab);
      }
    }
    saveTabsToStorage();
    if (sourceId) renderTabsStrip();
    refreshFileIndicators();
  }
}

fileChanges?.addEventListener('message', event => {
  const {path, checkpoint, html} = event.data || {};
  if (typeof path === 'string' && path && /^[a-f0-9]{64}$/.test(checkpoint?.digest) && Number.isFinite(checkpoint.savedAt)) {
    syncSavedFile(path, checkpoint, null, null, null, typeof html === 'string' ? html : undefined);
  }
});

function queueNoteSave(id, action) {
  const last = pendingFileSaves.get(id) || Promise.resolve();
  const next = last.catch(() => {}).then(action);
  pendingFileSaves.set(id, next);
  return next.finally(() => {
    if (pendingFileSaves.get(id) === next) pendingFileSaves.delete(id);
  });
}
