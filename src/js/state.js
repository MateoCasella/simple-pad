const STORAGE_KEY = 'notepad_pro_single_live_v12';
    const TRASH_RETENTION_MS = 15 * 24 * 60 * 60 * 1000; // 15 days in milliseconds

    const SAMPLE_DIAGRAM_STATE = JSON.stringify({
      canvasW: 660,
      canvasH: 300,
      shapes: [
        { id: 'sh-1', type: 'square', x: 34, y: 74, w: 120, h: 120, html: '<div><strong>Inicio</strong></div><div class="txt-chico">(Cuadrado)</div>' },
        { id: 'sh-2', type: 'rect', x: 225, y: 90, w: 168, h: 88, html: '<div>Proceso <span style="background-color:#fef08a;color:#0f172a;">Activo</span></div>' },
        { id: 'sh-3', type: 'circle', x: 470, y: 74, w: 120, h: 120, html: '<div><em>Salida</em></div>' }
      ],
      connectors: [
        { id: 'conn-1', from: 'sh-1', to: 'sh-2', type: 'arrow' },
        { id: 'conn-2', from: 'sh-2', to: 'sh-3', type: 'double-arrow' }
      ]
    });

    const SAMPLE_TABLE_STATE = JSON.stringify({
      headers: ['Módulo', 'Estado', 'Detalle'],
      rows: [
        ['Pizarra y Formas', 'Listo', 'Redimensionables + formato interno'],
        ['Tablas (+)', 'Listo', 'Botón verde + para filas y columnas'],
        ['Papelera .md', 'Listo', 'Recuperación dentro de 15 días']
      ]
    });

    const SAMPLE_CODE_STATE = JSON.stringify({
      lang: 'javascript',
      code: `// Seleccioná el lenguaje arriba para resaltar la sintaxis\nfunction calcularRetencion(diasTranscurridos) {\n  const PLAZO_MAXIMO = 15;\n  if (diasTranscurridos <= PLAZO_MAXIMO) {\n    return "Archivo recuperable en Papelera";\n  }\n  return null;\n}`
    });

    const INITIAL_TABS = [
      {
        id: 'tab-1',
        title: 'notas_rapidas.md',
        html: `<div class="txt-grande">Bloc de Notas con Pestañas, Diagramas y Código</div>
<div class="txt-mediano">Probá elegir formas y tipos de conexiones desde las listas de la pizarra, arrastrar los bordes para cambiar su tamaño, aplicar formato dentro de las figuras, sumar/borrar filas o columnas en la tabla o cambiar el lenguaje del código:</div>
<div class="diagram-widget" contenteditable="false" data-diagram-id="diag-initial" data-state='${SAMPLE_DIAGRAM_STATE.replace(/'/g, "&#39;")}'></div>
<div class="table-widget" contenteditable="false" data-table-id="tbl-initial" data-state='${SAMPLE_TABLE_STATE.replace(/'/g, "&#39;")}'></div>
<div class="code-widget" contenteditable="false" data-code-id="code-initial" data-state='${SAMPLE_CODE_STATE.replace(/'/g, "&#39;")}'></div>`
      },
      {
        id: 'tab-3',
        title: 'borrador_codigo.md',
        html: `<div class="txt-grande">Borrador de Scripts y Consultas</div><div class="txt-mediano">Notas rápidas de arquitectura y pruebas de sintaxis coloreada por lenguaje.</div>`
      },
      {
        id: 'tab-2',
        title: 'apuntes_reunion.md',
        html: `<div class="txt-grande">Apuntes de Reunión — Producto</div>
<div class="txt-chico">Seguimiento semanal del proyecto</div>
<div><br></div>
<ol class="list-decimal-style">
  <li>Pizarra y figuras redimensionables con soporte completo de formato de texto adentro de cada figura.</li>
  <li>Tablas interactivas con botones verdes <strong>+</strong> para insertar filas y columnas.</li>
  <li>Papelera con retención de <strong>15 días</strong> para restaurar cualquier <code>.md</code> eliminado.</li>
</ol>`
      }
    ];

    const INITIAL_TRASH = [
      {
        id: 'trash-sample-1',
        title: 'borrador_anterior.md',
        html: `<div class="txt-grande">Borrador de arquitectura previa</div><div>Este archivo .md fue eliminado hace 2 días y puede restaurarse desde la Papelera dentro del plazo de 15 días.</div>`,
        deletedAt: Date.now() - (2 * 24 * 60 * 60 * 1000)
      }
    ];

    let appState = {
      tabs: JSON.parse(JSON.stringify(INITIAL_TABS)),
      trash: JSON.parse(JSON.stringify(INITIAL_TRASH)),
      activeTabId: 'tab-1',
      contextMenuTabId: null,
      renamingTabId: null,
      activeDiagramId: null,
      activeShapeContext: null, // { diagId, shapeId, textEl }
      activeSize: 'mediano',
      highlightTypingActive: false,
      savedRange: null,
      zoomPercent: 100,
      wordWrap: true,
      wordAutocomplete: true,
      autocorrect: true,
      spellingMode: 'correct',
      personalDictionary: [],
      showSpellingUnderlines: true,
      showStatusBar: true,
      darkMode: false,
      lang: 'es',
      findCaseSensitive: false,
      findUseRegex: false,
      splitView: false,
      splitTabId: null,
      globalSearchCase: false
    };

    const diagramRuntime = {};
    const tabHistory = {}; // tabId -> { undo: string[], redo: string[] }
    const pendingHistory = new Map();
    let isRestoringHistory = false;

    function getTabHistory(tabId) {
      if (!tabHistory[tabId]) {
        const t = appState.tabs.find(x => x.id === tabId);
        tabHistory[tabId] = {
          undo: [t ? (t.html || '') : ''],
          redo: []
        };
      }
      return tabHistory[tabId];
    }

    function recordHistorySnapshotNow(tabId, htmlStr) {
      if (isRestoringHistory || !tabId) return;
      const hist = getTabHistory(tabId);
      const val = htmlStr || '';
      if (hist.undo.length > 0 && hist.undo[hist.undo.length - 1] === val) return;
      hist.undo.push(val);
      if (hist.undo.length > 60) hist.undo.shift();
      hist.redo = [];
    }

    function scheduleHistorySnapshot(tabId, immediate) {
      if (isRestoringHistory || !tabId) return;
      const activeEd = getActiveEditor();
      const liveEd = document.getElementById('liveSheetEditor');
      const splitEd = document.getElementById('splitSheetEditor');
      const editor = (activeEd && activeEd.dataset.tabId === tabId)
        ? activeEd
        : (liveEd && liveEd.dataset.tabId === tabId)
          ? liveEd
          : (splitEd && appState.splitView && splitEd.dataset.tabId === tabId)
            ? splitEd
            : null;
      const tab = appState.tabs.find(t => t.id === tabId);
      if (!tab) return;
      const html = editor ? editor.innerHTML : (tab.html || '');
      const previous = pendingHistory.get(tabId);
      if (previous) clearTimeout(previous.timer);
      const hist = getTabHistory(tabId);
      // A widget can save its model before rebuilding its editable controls.
      // Persist the same finished edit that undo/redo will restore.
      if (tab.html !== html) {
        tab.html = html;
        scheduleSaveTabsToStorage();
      }
      if (hist.undo[hist.undo.length - 1] !== html) hist.redo = [];
      if (immediate) {
        flushPendingHistory(tabId);
        recordHistorySnapshotNow(tabId, html);
      } else {
        pendingHistory.set(tabId, { html, timer: setTimeout(() => flushPendingHistory(tabId), 380) });
      }
    }

    function flushPendingHistory(tabId = getActiveTab()?.id) {
      const pending = pendingHistory.get(tabId);
      if (!pending) return;
      clearTimeout(pending.timer);
      pendingHistory.delete(tabId);
      if (!appState.tabs.some(t => t.id === tabId)) return;
      recordHistorySnapshotNow(tabId, pending.html);
    }

    function clearTabHistory(tabId) {
      if (!tabId) return;
      const pending = pendingHistory.get(tabId);
      if (pending) {
        clearTimeout(pending.timer);
        pendingHistory.delete(tabId);
      }
      delete tabHistory[tabId];
    }

    function resetSessionHistory() {
      for (const entry of pendingHistory.values()) clearTimeout(entry.timer);
      pendingHistory.clear();
      for (const id of Object.keys(tabHistory)) delete tabHistory[id];
    }

    function applyHistoryHtmlToActiveTab(targetHtml) {
      closeCommandPalette();
      closeWordAutocomplete();
      appState.activeShapeContext = null;
      if (appState.activeDiagramId && typeof diagramRuntime !== 'undefined') {
        const rt = diagramRuntime[appState.activeDiagramId];
        if (rt) rt.editingShapeId = null;
      }
      const tab = getActiveTab();
      const editor = getActiveEditor();
      if (!tab || !editor) return;
      isRestoringHistory = true;
      tab.html = targetHtml || '<div><br></div>';
      renderSheetContent(editor, tab);
      tab.html = editor.innerHTML;
      saveTabsToStorage();
      updateCursorMetrics();
      const history = getTabHistory(tab.id);
      history.undo[history.undo.length - 1] = editor.innerHTML;
      isRestoringHistory = false;
    }

    function undoEdit() {
      const tab = getActiveTab();
      const editor = getActiveEditor();
      if (!tab || !editor) return;
      flushPendingHistory(tab.id);
      const hist = getTabHistory(tab.id);
      // Opening or closing a widget menu changes its DOM without editing the note.
      const currentHtml = tab.html;
      if (hist.undo.length > 0 && hist.undo[hist.undo.length - 1] !== currentHtml) {
        hist.undo.push(currentHtml);
      }
      if (hist.undo.length <= 1) {
        showToast('Nada para deshacer');
        return;
      }
      const popped = hist.undo.pop();
      hist.redo.push(popped);
      const prevHtml = hist.undo[hist.undo.length - 1];
      applyHistoryHtmlToActiveTab(prevHtml);
      showToast('Deshacer (Ctrl+Z)');
    }

    function redoEdit() {
      const tab = getActiveTab();
      if (!tab) return;
      const hist = getTabHistory(tab.id);
      if (hist.redo.length === 0) {
        showToast('Nada para rehacer');
        return;
      }
      const nextHtml = hist.redo.pop();
      hist.undo.push(nextHtml);
      applyHistoryHtmlToActiveTab(nextHtml);
      showToast('Rehacer (Ctrl+Y)');
    }
    const tableActiveCell = {}; // tblId -> { rowIdx, colIdx }
    let activeDrag = null; // shape move, shape resize, or board resize
    appState.copiedWidget = null; // { type: 'diagram'|'table', state: {...}, plainText: '...' }
    appState.copiedDiagramItem = null; // { type: 'shape'|'connector', value, diagramId }
    appState.diagramContext = null; // { diagId, targetType, targetId, canvasX, canvasY }

    function purgeExpiredTrash() {
      const now = Date.now();
      appState.trash = (appState.trash || []).filter(item => {
        const age = now - (item.deletedAt || now);
        return age <= TRASH_RETENTION_MS;
      });
    }

    function getSessionSnapshot() {
      return {
        tabs: appState.tabs, trash: appState.trash, activeTabId: appState.activeTabId,
        zoomPercent: appState.zoomPercent, wordWrap: appState.wordWrap,
        autocorrect: appState.autocorrect, wordAutocomplete: appState.wordAutocomplete,
        spellingMode: appState.spellingMode, personalDictionary: appState.personalDictionary,
        showSpellingUnderlines: appState.showSpellingUnderlines !== false,
        lang: appState.lang,
        showStatusBar: appState.showStatusBar,
        darkMode: appState.darkMode, splitView: appState.splitView,
        splitTabId: appState.splitTabId, tokenProfile: document.getElementById('tokenCalcProfile').value
      };
    }

    function isValidSessionSnapshot(snapshot) {
      const validId = id => typeof id === 'string' && /^[a-zA-Z0-9_.:-]+$/.test(id);
      const validNote = t => t && validId(t.id) && typeof t.title === 'string' && typeof t.html === 'string' &&
        (t.ignoredWords === undefined || (Array.isArray(t.ignoredWords) && t.ignoredWords.every(w => typeof w === 'string')));
      const validDeletedAt = ts => Number.isFinite(ts) && ts >= 0 && ts <= 8.64e15 && !Number.isNaN(new Date(ts).getTime());
      if (!snapshot || !Array.isArray(snapshot.tabs) || !snapshot.tabs.length ||
          !snapshot.tabs.every(validNote) || new Set(snapshot.tabs.map(t => t.id)).size !== snapshot.tabs.length) return false;
      if (snapshot.trash !== undefined && (!Array.isArray(snapshot.trash) ||
          !snapshot.trash.every(t => validNote(t) && validDeletedAt(t.deletedAt)) ||
          new Set(snapshot.trash.map(t => t.id)).size !== snapshot.trash.length)) return false;
      return true;
    }

    function applySessionSnapshot(snapshot) {
      if (!isValidSessionSnapshot(snapshot)) return false;
      appState.tabs = snapshot.tabs.map(t => normalizeNoteIgnoredWords({ ...t }));
      appState.trash = (snapshot.trash || []).map(t => normalizeNoteIgnoredWords({ ...t }));
      const hasTab = id => appState.tabs.some(t => t.id === id);
      appState.activeTabId = hasTab(snapshot.activeTabId) ? snapshot.activeTabId : appState.tabs[0].id;
      appState.splitTabId = hasTab(snapshot.splitTabId) ? snapshot.splitTabId : null;
      appState.splitView = snapshot.splitView === true;
      appState.zoomPercent = Number.isFinite(snapshot.zoomPercent) ? Math.min(200, Math.max(70, snapshot.zoomPercent)) : 100;
      appState.wordWrap = snapshot.wordWrap !== false;
      appState.wordAutocomplete = snapshot.wordAutocomplete !== false;
      appState.spellingMode = ['off', 'suggest', 'correct'].includes(snapshot.spellingMode)
        ? snapshot.spellingMode : snapshot.autocorrect === false ? 'off' : 'correct';
      appState.autocorrect = appState.spellingMode === 'correct';
      appState.personalDictionary = normalizedSessionWords(snapshot.personalDictionary);
      appState.showSpellingUnderlines = snapshot.showSpellingUnderlines !== false;
      appState.lang = snapshot.lang === 'en' ? 'en' : 'es';
      appState.showStatusBar = snapshot.showStatusBar !== false;
      appState.darkMode = snapshot.darkMode === true;
      document.getElementById('tokenCalcProfile').value = Object.hasOwn(AI_TOKEN_PROFILES, snapshot.tokenProfile)
        ? snapshot.tokenProfile : 'openai';
      return true;
    }

    // Compare each window's edits with the note versions it actually opened.
    const sessionWriter = crypto.randomUUID();
    let sessionRevision = 0;
    let lastSessionView = null;
    let lastWindowWrite = null;

    function rememberStoredSession(snapshot) {
      lastSessionView = structuredClone(snapshot);
    }

    function sameSessionValue(a, b) {
      if (a === b) return true;
      if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return false;
      // JSON omits undefined fields (e.g. an unlinked note's disk checkpoint).
      const keys = Object.keys(a).filter(key => a[key] !== undefined);
      return keys.length === Object.keys(b).filter(key => b[key] !== undefined).length &&
        keys.every(key => sameSessionValue(a[key], b[key]));
    }

    function normalizedSessionWords(words) {
      if (!Array.isArray(words)) return [];
      return [...new Set(words.filter(word => typeof word === 'string')
        .map(word => word.trim().normalize('NFC').toLowerCase()).filter(Boolean))];
    }

    function normalizeNoteIgnoredWords(note) {
      if (!note || typeof note !== 'object') return note;
      if (note.ignoredWords !== undefined) {
        const clean = normalizedSessionWords(note.ignoredWords).sort();
        if (clean.length) note.ignoredWords = clean;
        else delete note.ignoredWords;
      }
      return note;
    }

    function mergeSessionWords(previous, local, stored) {
      const before = new Set(normalizedSessionWords(previous));
      const edited = new Set(normalizedSessionWords(local));
      const merged = new Set(normalizedSessionWords(stored));
      for (const word of before) if (!edited.has(word)) merged.delete(word);
      for (const word of edited) if (!before.has(word)) merged.add(word);
      return [...merged];
    }

    function mergeSessionNotes(previous, edited, stored, revision, recovered) {
      if (sameSessionValue(previous, stored)) return edited;
      const before = new Map(previous.map(note => [note.id, note]));
      const mine = new Map(edited.map(note => [note.id, note]));
      const merged = new Map(stored.map(note => [note.id, note]));
      for (const id of new Set([...before.keys(), ...mine.keys()])) {
        const old = before.get(id), local = mine.get(id), other = merged.get(id);
        if (sameSessionValue(local, old)) continue;
        if (!local) {
          // If the other window edited a note while we closed it, retain its edits.
          if (sameSessionValue(other, old)) merged.delete(id);
          continue;
        }
        if (old && other && noteVersions.keyOf(old) === noteVersions.keyOf(local) &&
            noteVersions.keyOf(other) !== noteVersions.keyOf(local)) {
          // A different document was imported under the same tab ID. Preserve the
          // local edit as an unlinked copy so two tabs never overwrite the same file.
          const copyId = id + '-conflict-' + sessionWriter + '-' + revision;
          const title = local.title.replace(/(\.(?:md|txt|html?|json))?$/i, ' (otra ventana)$1');
          const copy = { ...local, id: copyId, versionKey: noteVersions.keyOf(local), title };
          delete copy.filePath;
          delete copy.diskCheckpoint;
          delete copy.diskConflict;
          merged.set(copyId, copy);
          recovered.push(copyId);
          continue;
        }
        if (!other || sameSessionValue(other, old) || sameSessionValue(other, local)) {
          merged.set(id, local);
          continue;
        }
        const combined = { ...other };
        const mergedIgnored = mergeSessionWords(old?.ignoredWords, local.ignoredWords, other.ignoredWords).sort();
        if (mergedIgnored.length) combined.ignoredWords = mergedIgnored;
        else delete combined.ignoredWords;
        let conflicting = false;
        const allFields = new Set([...Object.keys(local), ...Object.keys(old || {}), ...Object.keys(other || {})]);
        for (const field of allFields) {
          if (field === 'ignoredWords') continue;
          if (sameSessionValue(local[field], old?.[field])) continue;
          if (!sameSessionValue(other[field], old?.[field]) && !sameSessionValue(other[field], local[field])) conflicting = true;
          if (local[field] === undefined) delete combined[field];
          else combined[field] = local[field];
        }
        if (conflicting) {
          const copyId = id + '-conflict-' + sessionWriter + '-' + revision;
          const title = other.title.replace(/(\.(?:md|txt|html?|json))?$/i, ' (otra ventana)$1');
          const copy = { ...other, id: copyId, versionKey: copyId, title };
          delete copy.filePath;
          delete copy.diskCheckpoint;
          delete copy.diskConflict;
          merged.set(copyId, copy);
          recovered.push(copyId);
        }
        merged.set(id, combined);
      }
      // A backup or a new trash entry can change the order as well as the contents.
      if (edited.length === previous.length && edited.every((note, i) => note.id === previous[i].id)) {
        return [...merged.values()];
      }
      const ordered = [];
      for (const note of edited) {
        if (merged.has(note.id)) {
          ordered.push(merged.get(note.id));
          merged.delete(note.id);
        }
      }
      return ordered.concat([...merged.values()]);
    }

    function readStoredSession() {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      try {
        const stored = JSON.parse(raw);
        if (isValidSessionSnapshot(stored)) return { ...stored, trash: stored.trash || [] };
      } catch (_) {}
      return null;
    }

    const NOTE_WIDGET_ID_ATTRS = {
      'diagram-widget': 'data-diagram-id',
      'table-widget': 'data-table-id',
      'code-widget': 'data-code-id',
      'math-widget': 'data-math-id'
    };

    function collectWidgetIdsFromTabs(tabs) {
      const ids = new Set();
      if (!Array.isArray(tabs)) return ids;
      for (const tab of tabs) {
        if (!tab?.html || !tab.html.includes('-widget')) continue;
        const tmpl = document.createElement('template');
        tmpl.innerHTML = tab.html;
        for (const [cls, attr] of Object.entries(NOTE_WIDGET_ID_ATTRS)) {
          for (const el of tmpl.content.querySelectorAll('.' + cls)) {
            const val = el.getAttribute(attr);
            if (val) ids.add(val);
          }
        }
      }
      return ids;
    }

    function noteHtmlHasCollidingWidgetId(html, existingIds) {
      if (!html || !html.includes('-widget') || !existingIds || !existingIds.size) return false;
      const tmpl = document.createElement('template');
      tmpl.innerHTML = html;
      for (const [cls, attr] of Object.entries(NOTE_WIDGET_ID_ATTRS)) {
        for (const el of tmpl.content.querySelectorAll('.' + cls)) {
          const val = el.getAttribute(attr);
          if (val && existingIds.has(val)) return true;
        }
      }
      return false;
    }

    function renewNoteWidgetIds(html) {
      if (!html || !html.includes('-widget')) return html || '';
      const tmpl = document.createElement('template');
      tmpl.innerHTML = html;
      const prefixMap = {
        'diagram-widget': 'diag',
        'table-widget': 'tbl',
        'code-widget': 'code',
        'math-widget': 'math'
      };
      for (const [cls, attr] of Object.entries(NOTE_WIDGET_ID_ATTRS)) {
        for (const el of tmpl.content.querySelectorAll('.' + cls)) {
          el.setAttribute(attr, `${prefixMap[cls]}-${crypto.randomUUID()}`);
        }
      }
      return tmpl.innerHTML;
    }

    function commitSessionChanges(base, local, stored, revision) {
      const merged = { ...local };
      const recovered = [];
      if (stored) {
        merged.tabs = mergeSessionNotes(base.tabs, local.tabs, stored.tabs, revision, recovered);
        merged.trash = mergeSessionNotes(base.trash, local.trash, stored.trash, revision, recovered);
        if (!merged.tabs.length) merged.tabs.push({ id: 'tab-' + crypto.randomUUID(), title: 'Sin título.md', html: '<div><br></div>' });
        for (const key of Object.keys(local)) {
          if (key !== 'tabs' && key !== 'trash' && Object.hasOwn(stored, key) && local[key] === base[key]) merged[key] = stored[key];
        }
        merged.personalDictionary = mergeSessionWords(base.personalDictionary, local.personalDictionary, stored.personalDictionary);
      }
      if (!merged.tabs.some(t => t.id === merged.activeTabId)) merged.activeTabId = merged.tabs[0].id;
      // Only recent writers can still have writes awaiting verification.
      const writers = Object.fromEntries(Object.entries(stored?._writers || {}).filter(([,stamp]) => stamp > Date.now() - 86400000));
      writers[sessionWriter] = revision;
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...merged, _writers: writers }));
      if (revision !== sessionRevision) return;
      const prevUnderlines = appState.showSpellingUnderlines;
      appState.showSpellingUnderlines = merged.showSpellingUnderlines !== false;
      let shouldRefreshSpelling = prevUnderlines !== appState.showSpellingUnderlines;
      if (!sameSessionValue(appState.personalDictionary, merged.personalDictionary)) {
        appState.personalDictionary = merged.personalDictionary;
        shouldRefreshSpelling = true;
      }
      if (Object.hasOwn(merged, 'spellingMode') && merged.spellingMode !== appState.spellingMode) {
        appState.spellingMode = ['off', 'suggest', 'correct'].includes(merged.spellingMode) ? merged.spellingMode : 'correct';
        appState.autocorrect = appState.spellingMode === 'correct';
        shouldRefreshSpelling = true;
      } else if (Object.hasOwn(merged, 'autocorrect') && Boolean(merged.autocorrect) !== Boolean(appState.autocorrect)) {
        appState.autocorrect = Boolean(merged.autocorrect);
        shouldRefreshSpelling = true;
      }
      if (Object.hasOwn(merged, 'darkMode') && Boolean(merged.darkMode) !== Boolean(appState.darkMode)) {
        appState.darkMode = Boolean(merged.darkMode);
        if (typeof applyTheme === 'function') applyTheme();
      }
      if (Object.hasOwn(merged, 'lang')) {
        const nextLang = merged.lang === 'en' ? 'en' : 'es';
        if (nextLang !== appState.lang) {
          appState.lang = nextLang;
          if (typeof applyLanguage === 'function') applyLanguage(appState.lang, true);
        }
      }
      let shouldRefreshVisuals = false;
      for (const key of ['zoomPercent', 'wordWrap', 'wordAutocomplete', 'showStatusBar']) {
        if (Object.hasOwn(merged, key) && !sameSessionValue(appState[key], merged[key])) {
          appState[key] = merged[key];
          shouldRefreshVisuals = true;
        }
      }
      const profileEl = document.getElementById('tokenCalcProfile');
      if (profileEl && typeof merged.tokenProfile === 'string' && profileEl.value !== merged.tokenProfile) {
        profileEl.value = merged.tokenProfile;
        shouldRefreshVisuals = true;
      }
      if (shouldRefreshVisuals) {
        if (typeof applyVisualPreferences === 'function') applyVisualPreferences();
        if (typeof updateCursorMetrics === 'function') updateCursorMetrics({ skipSaveSelection: true });
      }
      const previousTabs = appState.tabs;
      const previousActiveId = appState.activeTabId;
      if (!sameSessionValue(previousTabs, merged.tabs)) {
        appState.tabs = merged.tabs;
        shouldRefreshSpelling = true;
        if (!merged.tabs.some(t => t.id === appState.activeTabId)) appState.activeTabId = merged.activeTabId;
        const leftTab = merged.tabs.find(t => t.id === appState.activeTabId);
        const formerLeft = previousTabs.find(t => t.id === previousActiveId);
        if (leftTab && (leftTab.id !== previousActiveId || leftTab.html !== formerLeft?.html)) {
          renderSheetContent(document.getElementById('liveSheetEditor'), leftTab);
        }
        renderTabsStrip();
        if (appState.splitView) {
          const previousRight = previousTabs.find(t => t.id === appState.splitTabId);
          const nextRight = merged.tabs.find(t => t.id === appState.splitTabId);
          renderSplitPane(!nextRight || nextRight.html !== previousRight?.html);
        }
      }
      if (shouldRefreshSpelling && typeof refreshSpellingPreferences === 'function') refreshSpellingPreferences();
      if (!sameSessionValue(appState.trash, merged.trash)) {
        appState.trash = merged.trash;
        updateTrashBadge();
        if (!document.getElementById('trashModal').classList.contains('hidden')) renderTrashList();
      }
      if (recovered.length) showToast('Se conservaron ambas versiones. Buscá la copia «otra ventana».');
      rememberStoredSession(getSessionSnapshot());
    }

    function verifySessionWrite(write) {
      // Independent renderer processes can read the same value before either writes.
      // Serialize retries. Also verify if a delayed write arrives after our first check.
      const check = () => {
        if (write.revision !== sessionRevision) return;
        const stored = readStoredSession();
        if (stored && !(stored._writers?.[sessionWriter] >= write.revision)) {
          let localToCommit = write.local;
          const liveEd = document.getElementById('liveSheetEditor');
          const splitEd = document.getElementById('splitSheetEditor');
          const mountedEditors = [liveEd, appState.splitView ? splitEd : null].filter(Boolean);
          const hasUnflushedDom = mountedEditors.some(ed => {
            if (!ed.dataset?.tabId) return false;
            const localTab = write.local.tabs?.find(t => t.id === ed.dataset.tabId);
            return Boolean(localTab && ed.innerHTML !== localTab.html);
          });
          if (saveStorageTimer !== null || hasUnflushedDom) {
            for (const ed of mountedEditors) {
              if (!ed.dataset?.tabId) continue;
              const memTab = appState.tabs.find(t => t.id === ed.dataset.tabId);
              if (memTab && memTab.html !== ed.innerHTML) memTab.html = ed.innerHTML;
            }
            localToCommit = structuredClone(getSessionSnapshot());
            write.local = localToCommit;
          }
          commitSessionChanges(write.base, localToCommit, stored, write.revision);
        }
      };
      if (navigator.locks) return navigator.locks.request(STORAGE_KEY, check);
      return Promise.resolve().then(check);
    }

    function checkWindowWrite(write) {
      verifySessionWrite(write).catch(() => { document.getElementById('sessionSaveWarning').hidden = false; });
    }

    window.addEventListener('storage', event => {
      if (event.key === STORAGE_KEY && event.newValue && lastWindowWrite) checkWindowWrite(lastWindowWrite);
    });

    function persistSessionChanges(snapshot) {
      const local = structuredClone(snapshot);
      noteVersions.changed(lastSessionView, local);
      const stored = readStoredSession();
      const previousWriteMissing = lastWindowWrite && stored && !(stored._writers?.[sessionWriter] >= lastWindowWrite.revision);
      const base = previousWriteMissing ? lastWindowWrite.base : lastSessionView || local;
      const revision = sessionRevision = Math.max(Date.now(), sessionRevision + 1);
      commitSessionChanges(base, local, stored, revision);
      lastWindowWrite = { base, local, revision };
      checkWindowWrite(lastWindowWrite);
    }

    function saveImportedSession() {
      // Opening a backup replaces everything that was stored when the user opened it.
      noteVersions.separateImportedSession(appState.tabs, appState.trash);
      lastWindowWrite = null;
      try {
        rememberStoredSession(readStoredSession() || getSessionSnapshot());
      } catch (_) {}
      saveTabsToStorage();
    }

    function loadSavedTabs() {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) {
          let parsed = null;
          let valid = false;
          try {
            parsed = JSON.parse(raw);
            valid = applySessionSnapshot(parsed);
          } catch (_) {
            valid = false;
          }
          if (!valid) {
            try { localStorage.setItem(STORAGE_KEY + '_corrupt_backup', raw); } catch (_) {}
            const warn = document.getElementById('sessionSaveWarning');
            if (warn) warn.hidden = false;
          }
        }
      } catch (e) {
        const warn = document.getElementById('sessionSaveWarning');
        if (warn) warn.hidden = false;
      }
      rememberStoredSession(getSessionSnapshot());
      purgeExpiredTrash();
      noteVersions.seed(appState.tabs, appState.trash);
    }

    function saveTabsToStorage() {
      refreshFileIndicators();
      clearTimeout(saveStorageTimer);
      saveStorageTimer = null;
      purgeExpiredTrash();
      const warning = document.getElementById('sessionSaveWarning');
      try {
        persistSessionChanges(getSessionSnapshot());
        warning.hidden = true;
      } catch (e) {
        warning.hidden = false;
      }
      updateTrashBadge();
      syncMatchingPane();
    }

    let saveStorageTimer = null;
    function scheduleSaveTabsToStorage(delayMs = 350) {
      refreshFileIndicators();
      syncMatchingPane();
      if (saveStorageTimer) clearTimeout(saveStorageTimer);
      saveStorageTimer = setTimeout(() => {
        saveStorageTimer = null;
        saveTabsToStorage();
      }, delayMs);
    }

    window.addEventListener('beforeunload', () => {
      if (saveStorageTimer) {
        clearTimeout(saveStorageTimer);
        saveStorageTimer = null;
        saveTabsToStorage();
      }
    });

    let editingSplitPane = false;

    function getActiveEditor() {
      return document.getElementById(editingSplitPane && appState.splitView ? 'splitSheetEditor' : 'liveSheetEditor');
    }

    function getActiveTab() {
      const tabId = editingSplitPane && appState.splitView ? appState.splitTabId : appState.activeTabId;
      return appState.tabs.find(t => t.id === tabId) || appState.tabs[0];
    }

    function selectEditingPane(right) {
      if (editingSplitPane === right) return;
      editingSplitPane = right;
      refreshFileIndicators();
      appState.savedRange = null;
      appState.activeShapeContext = null;
      appState.activeDiagramId = null;
      closeCommandPalette();
      closeWordAutocomplete();
      closeScienceAutocomplete();
      if (typeof updateCursorMetrics === 'function') updateCursorMetrics({ skipSaveSelection: true });
      if (typeof refreshSpellingPreferences === 'function') refreshSpellingPreferences();
    }

    for (const eventType of ['pointerdown', 'mousedown', 'focusin', 'input']) {
      document.addEventListener(eventType, event => {
        const editor = event.target.closest?.('#liveSheetEditor, #splitSheetEditor');
        if (editor) selectEditingPane(editor.id === 'splitSheetEditor');
      }, true);
    }

    function escapeHtml(str) {
      return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
    }

    const SAFE_ID_PATTERN = /^[a-zA-Z0-9_.:-]+$/;
    const ALLOWED_DIAGRAM_SHAPE_TYPES = new Set(['square', 'rect', 'circle', 'text']);
    const ALLOWED_CONNECTOR_TYPES = new Set(['arrow', 'double-arrow', 'none', '1-n', 'n-1', '1-1']);
    const ALLOWED_PROSE_CLASSES = new Set([
      'txt-grande', 'txt-mediano', 'txt-chico',
      'inline-grande', 'inline-mediano', 'inline-chico',
      'hl-yellow',
      'list-disc-style', 'list-circle-style', 'list-square-style', 'list-dash-style',
      'list-decimal-style', 'list-alpha-style', 'list-roman-style',
      'pl-6', 'my-1', 'tab-mention-chip'
    ]);
    const SAFE_COLOR_VALUE_PATTERN = /^(#[0-9a-fA-F]{3,8}|rgb\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*\)|rgba\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*(?:0|1|0?\.\d+)\s*\)|transparent)$/i;
    const WIDGET_CLASSES = ['diagram-widget', 'table-widget', 'code-widget', 'math-widget'];
    const FORBIDDEN_RICH_TAGS = 'script, style, link, meta, base, iframe, frame, frameset, object, embed, applet, form, input, button, textarea, select, option, dialog, template, audio, video, source, track, svg, math, img, picture, canvas, map, area, noscript, marquee';

    function isValidSafeId(val) {
      return typeof val === 'string' && val.length > 0 && val.length <= 128 && SAFE_ID_PATTERN.test(val);
    }

    function escapeHtmlAttr(str) {
      return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
    }

    function ensureSafeWidgetId(widget, attrName, prefix) {
      let id = widget.getAttribute(attrName);
      if (!isValidSafeId(id)) {
        id = `${prefix}-${crypto.randomUUID()}`;
        widget.setAttribute(attrName, id);
      }
      return id;
    }

    function sanitizeInlineStyle(styleStr) {
      if (typeof styleStr !== 'string' || !styleStr.trim()) return '';
      const kept = [];
      for (const decl of styleStr.split(';')) {
        const colonIdx = decl.indexOf(':');
        if (colonIdx === -1) continue;
        const prop = decl.slice(0, colonIdx).trim().toLowerCase();
        const val = decl.slice(colonIdx + 1).trim();
        if ((prop === 'color' || prop === 'background-color') && SAFE_COLOR_VALUE_PATTERN.test(val)) {
          kept.push(`${prop}:${val}`);
        }
      }
      return kept.join(';');
    }

    function sanitizeRichHtml(rawHtml, mode = 'sheet') {
      if (rawHtml === null || rawHtml === undefined) return '';
      const doc = new DOMParser().parseFromString(String(rawHtml), 'text/html');
      const template = document.createElement('template');
      template.innerHTML = doc.body ? doc.body.innerHTML : '';

      template.content.querySelectorAll(FORBIDDEN_RICH_TAGS).forEach(el => el.remove());

      const inlineBase = ['B', 'STRONG', 'I', 'EM', 'U', 'S', 'STRIKE', 'DEL', 'MARK', 'CODE', 'SPAN', 'SUB', 'SUP', 'SMALL', 'BR', 'A'];
      const modeTags = {
        cell: new Set([...inlineBase, 'DIV']),
        shape: new Set([...inlineBase, 'DIV', 'P', 'UL', 'OL', 'LI']),
        list: new Set([...inlineBase, 'UL', 'OL', 'LI']),
        sheet: new Set([...inlineBase, 'DIV', 'P', 'UL', 'OL', 'LI', 'BLOCKQUOTE', 'PRE', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6'])
      };
      const allowed = modeTags[mode] || modeTags.sheet;

      const elements = Array.from(template.content.querySelectorAll('*'));
      for (const el of elements) {
        if (!el.isConnected && !template.content.contains(el)) continue;
        const hadState = el.hasAttribute('data-state');
        let hadWidgetClass = false;
        for (const cls of WIDGET_CLASSES) {
          if (el.classList.contains(cls)) {
            el.classList.remove(cls);
            hadWidgetClass = true;
          }
        }
        if (hadState) el.removeAttribute('data-state');
        if ((hadState || hadWidgetClass) && !el.textContent.trim() && !el.querySelector('br')) {
          el.remove();
          continue;
        }
        const tag = el.tagName;
        if (!allowed.has(tag)) {
          const parent = el.parentNode;
          if (!parent) continue;
          const addSpace = (tag === 'TD' || tag === 'TH') && el.nextElementSibling;
          const addBr = tag === 'TR' && el.nextElementSibling;
          while (el.firstChild) parent.insertBefore(el.firstChild, el);
          if (addSpace) parent.insertBefore(document.createTextNode(' '), el);
          if (addBr) parent.insertBefore(document.createElement('br'), el);
          el.remove();
          continue;
        }

        let targetTabId = '';
        if (el.classList.contains('tab-mention-chip')) {
          targetTabId = el.getAttribute('data-target-tab-id') || '';
        }

        for (const name of el.getAttributeNames()) {
          if (name === 'href' && tag === 'A') {
            const href = (el.getAttribute('href') || '').trim();
            if (!/^(https?:|mailto:|#)/i.test(href)) el.removeAttribute('href');
            else el.setAttribute('href', href);
            continue;
          }
          if (name === 'class') {
            const safeClasses = Array.from(el.classList).filter(c => ALLOWED_PROSE_CLASSES.has(c));
            if (safeClasses.length) el.setAttribute('class', safeClasses.join(' '));
            else el.removeAttribute('class');
            continue;
          }
          if (name === 'style') {
            const safeStyle = sanitizeInlineStyle(el.getAttribute('style') || '');
            if (safeStyle) el.setAttribute('style', safeStyle);
            else el.removeAttribute('style');
            continue;
          }
          el.removeAttribute(name);
        }

        if (el.classList.contains('tab-mention-chip')) {
          if (isValidSafeId(targetTabId)) {
            el.setAttribute('contenteditable', 'false');
            el.setAttribute('data-target-tab-id', targetTabId);
            el.setAttribute('onclick', `openMentionedTab('${targetTabId}')`);
          } else {
            el.classList.remove('tab-mention-chip');
            if (!el.classList.length) el.removeAttribute('class');
          }
        }
      }
      return template.innerHTML;
    }

    function extractSafePlainTextFromHtml(rawHtml, brAsSpace = true) {
      const tmpl = document.createElement('template');
      tmpl.innerHTML = String(rawHtml || '');
      tmpl.content.querySelectorAll('script, style').forEach(el => el.remove());
      if (brAsSpace) {
        tmpl.content.querySelectorAll('br').forEach(br => br.replaceWith(document.createTextNode(' ')));
        tmpl.content.querySelectorAll('div, p, li').forEach(block => {
          if (block.previousSibling) block.before(document.createTextNode(' '));
        });
      }
      return tmpl.content.textContent || '';
    }

    function sanitizeDiagramStateObject(rawState) {
      const fallback = { canvasW: 660, canvasH: 300, shapes: [], connectors: [] };
      if (!rawState || typeof rawState !== 'object') return fallback;
      const canvasW = Number.isFinite(Number(rawState.canvasW)) && Number(rawState.canvasW) > 0 ? Number(rawState.canvasW) : 660;
      const canvasH = Number.isFinite(Number(rawState.canvasH)) && Number(rawState.canvasH) > 0 ? Number(rawState.canvasH) : 300;
      const idMap = new Map();
      const shapes = [];
      if (Array.isArray(rawState.shapes)) {
        for (const sh of rawState.shapes) {
          if (!sh || typeof sh !== 'object') continue;
          const rawId = sh.id;
          const safeId = isValidSafeId(rawId) ? rawId : 'sh-' + crypto.randomUUID();
          if (typeof rawId === 'string' && rawId !== safeId) idMap.set(rawId, safeId);
          const clean = {
            id: safeId,
            type: ALLOWED_DIAGRAM_SHAPE_TYPES.has(sh.type) ? sh.type : 'square',
            x: Number.isFinite(Number(sh.x)) ? Number(sh.x) : 20,
            y: Number.isFinite(Number(sh.y)) ? Number(sh.y) : 20
          };
          if (Number.isFinite(Number(sh.w)) && Number(sh.w) > 0) clean.w = Number(sh.w);
          if (Number.isFinite(Number(sh.h)) && Number(sh.h) > 0) clean.h = Number(sh.h);
          if (typeof sh.html === 'string') clean.html = sanitizeRichHtml(sh.html, 'shape');
          if (typeof sh.text === 'string') clean.text = sh.text;
          shapes.push(clean);
        }
      }
      const connectors = [];
      if (Array.isArray(rawState.connectors)) {
        for (const c of rawState.connectors) {
          if (!c || typeof c !== 'object') continue;
          const mappedFrom = idMap.get(c.from) || c.from;
          const mappedTo = idMap.get(c.to) || c.to;
          if (!isValidSafeId(mappedFrom) || !isValidSafeId(mappedTo)) continue;
          connectors.push({
            id: isValidSafeId(c.id) ? c.id : 'conn-' + crypto.randomUUID(),
            from: mappedFrom,
            to: mappedTo,
            type: ALLOWED_CONNECTOR_TYPES.has(c.type) ? c.type : 'arrow'
          });
        }
      }
      return { canvasW, canvasH, shapes, connectors };
    }

    function getActiveEditableRoot() {
      // If user is currently editing text inside a diagram shape, return that shape's text element!
      if (appState.activeShapeContext && appState.activeShapeContext.textEl && document.body.contains(appState.activeShapeContext.textEl)) {
        return appState.activeShapeContext.textEl;
      }
      const sel = window.getSelection();
      if (sel && sel.rangeCount > 0 && sel.anchorNode) {
        const el = sel.anchorNode.nodeType === 3 ? sel.anchorNode.parentElement : sel.anchorNode;
        if (el) {
          const shapeText = el.closest('.diagram-shape-text');
          if (shapeText) return shapeText;
          const tableCell = el.closest('.table-widget th, .table-widget td');
          if (tableCell) return tableCell;
        }
      }
      return getActiveEditor();
    }

    function saveCurrentSelection() {
      const sel = window.getSelection();
      if (sel && sel.rangeCount > 0 && sel.anchorNode) {
        const el = sel.anchorNode.nodeType === 3 ? sel.anchorNode.parentElement : sel.anchorNode;
        if (el) {
          const shapeText = el.closest('.diagram-shape-text');
          if (shapeText) {
            const widget = shapeText.closest('.diagram-widget');
            const shapeEl = shapeText.closest('.diagram-shape');
            if (widget && shapeEl) {
              appState.activeShapeContext = {
                diagId: widget.getAttribute('data-diagram-id'),
                shapeId: shapeEl.getAttribute('data-shape-id'),
                textEl: shapeText
              };
            }
            appState.savedRange = sel.getRangeAt(0).cloneRange();
            return;
          }
        }
        const editor = getActiveEditor();
        if (editor && editor.contains(sel.anchorNode)) {
          appState.savedRange = sel.getRangeAt(0).cloneRange();
        }
      }
    }

    function restoreSavedSelection() {
      const targetRoot = getActiveEditableRoot();
      const sel = window.getSelection();
      const hasLiveSelectionInTarget = Boolean(
        targetRoot && sel && sel.rangeCount > 0 &&
        targetRoot.contains(sel.anchorNode) && targetRoot.contains(sel.focusNode) &&
        document.activeElement && (document.activeElement === targetRoot || targetRoot.contains(document.activeElement))
      );
      if (hasLiveSelectionInTarget) return;
      if (targetRoot) targetRoot.focus();
      if (appState.savedRange && targetRoot && appState.savedRange.startContainer.isConnected && targetRoot.contains(appState.savedRange.startContainer)) {
        try {
          sel.removeAllRanges();
          sel.addRange(appState.savedRange);
        } catch (e) {}
      }
    }

    function persistShapeTextIfActive() {
      if (appState.activeShapeContext && appState.activeShapeContext.textEl) {
        const { diagId, shapeId, textEl } = appState.activeShapeContext;
        const widget = getDiagramWidgetById(diagId);
        if (widget && document.body.contains(textEl)) {
          const st = parseDiagramState(widget);
          const sh = st.shapes.find(s => s.id === shapeId);
          if (sh) {
            sh.html = textEl.innerHTML;
            sh.text = textEl.innerText;
            saveDiagramState(widget, st);
          }
        }
      }
    }
