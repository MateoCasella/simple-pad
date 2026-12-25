/* Local version history. The metadata and the corresponding document are committed
   together, so concurrent windows never prune or replace another writer's version. */
const noteVersions = (() => {
  const limits = Object.freeze({ perNote: 20, days: 30, bytes: 16 * 1024 * 1024, interval: 120000 });
  const day = 86400000;
  const writer = crypto.randomUUID();
  const pending = new Set();
  const failures = new Map();
  const widgetAttrs = {
    'diagram-widget': 'data-diagram-id',
    'table-widget': 'data-table-id',
    'code-widget': 'data-code-id',
    'math-widget': 'data-math-id'
  };
  let opening;
  let currentNoteId = null;
  let currentKey = null;
  let selectedVersion = null;
  let view = 0;

  function strings(es, en) { return appState.lang === 'en' ? en : es; }

  // Older local notes have a stable tab ID. An imported session can reuse the
  // very same IDs for unrelated documents, so allocate a fresh local identity.
  function keyOf(note) { return note.versionKey || note.tabId || note.id; }

  function separateImportedSession(tabs, trash) {
    for (const note of [...tabs, ...trash]) note.versionKey = crypto.randomUUID();
  }

  function database() {
    if (!opening) {
      opening = new Promise((resolve, reject) => {
        const request = indexedDB.open('SimplePadNoteVersions', 1);
        request.onupgradeneeded = () => {
          const db = request.result;
          const meta = db.createObjectStore('versions', { keyPath: 'id', autoIncrement: true });
          meta.createIndex('note', 'noteId');
          db.createObjectStore('content');
        };
        request.onsuccess = () => {
          const db = request.result;
          db.onversionchange = () => { db.close(); opening = null; };
          resolve(db);
        };
        request.onblocked = () => { opening = null; reject(new Error('IndexedDB blocked')); };
        request.onerror = () => { opening = null; reject(request.error); };
      });
    }
    return opening;
  }

  function requestValue(request) {
    return new Promise((resolve, reject) => {
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  async function transaction(mode, action) {
    const db = await database();
    const tx = db.transaction(['versions', 'content'], mode);
    const finished = new Promise((resolve, reject) => {
      tx.oncomplete = resolve;
      tx.onabort = () => reject(tx.error || new Error('Transaction aborted'));
    });
    let value;
    try {
      value = await action(tx.objectStore('versions'), tx.objectStore('content'));
    } catch (error) {
      try { tx.abort(); } catch (_) { /* The failed request may already have aborted it. */ }
      await finished.catch(() => {});
      throw error;
    }
    await finished;
    return value;
  }

  function bodyOf(html, renewIds = false) {
    if (!html || !html.includes('-widget')) return html || '';
    const template = document.createElement('template');
    template.innerHTML = html || '';
    for (const [type, attr] of Object.entries(widgetAttrs)) {
      for (const widget of template.content.querySelectorAll('.' + type)) {
        // An older widget without a serialized state still needs its original content.
        if (!widget.hasAttribute('data-state')) continue;
        const clean = document.createElement('div');
        clean.className = type;
        clean.contentEditable = 'false';
        if (renewIds) clean.setAttribute(attr, crypto.randomUUID());
        else if (widget.hasAttribute(attr)) clean.setAttribute(attr, widget.getAttribute(attr));
        clean.dataset.state = widget.dataset.state;
        widget.replaceWith(clean);
      }
    }
    return template.innerHTML;
  }

  function prune(list, meta, bodies, now) {
    const counts = new Map();
    let used = 0;
    const retained = [];
    list.sort((a, b) => b.date - a.date || b.id - a.id);
    for (const record of list) {
      const count = counts.get(record.noteId) || 0;
      if (record.date < now - limits.days * day || count >= limits.perNote || used + record.bytes > limits.bytes) {
        meta.delete(record.id);
        bodies.delete(record.id);
      } else {
        retained.push(record);
        counts.set(record.noteId, count + 1);
        used += record.bytes;
      }
    }
    return retained;
  }

  async function write(note, reason) {
    const html = bodyOf(note.html);
    const bytes = new Blob([html, note.title, note.id]).size + 192;
    if (bytes > limits.bytes) throw new RangeError('version-size');
    return transaction('readwrite', async (meta, bodies) => {
      const now = Date.now();
      const list = await requestValue(meta.getAll());
      // Insertion order is also deterministic when the clock has identical milliseconds.
      const last = list.filter(v => v.noteId === note.id).at(-1);
      const recent = last && last.date >= now - limits.days * day;
      const identical = recent && last.title === note.title && await requestValue(bodies.get(last.id)) === html;
      if (identical) {
        if (reason === 'manual' && last.reason !== 'manual') {
          Object.assign(last, { reason, date: now });
          meta.put(last);
        } else if (last.reason === 'auto' && (reason === 'start' || reason === 'close')) {
          // The saved state at a close/reopen boundary must survive subsequent typing.
          last.reason = reason;
          meta.put(last);
        }
        prune(list, meta, bodies, now);
        return last.id;
      }
      const grouped = recent && reason === 'auto' && last.reason === 'auto' &&
        last.writer === writer && now >= last.started && now - last.started < limits.interval;
      const row = { noteId: note.id, title: note.title, date: now, started: grouped ? last.started : now,
        bytes, reason, writer, ...(Array.isArray(note.ignoredWords) && note.ignoredWords.length ? { ignoredWords: [...note.ignoredWords] } : {}) };
      if (grouped) row.id = last.id;
      const id = await requestValue(meta.put(row));
      row.id = id;
      bodies.put(html, id);
      if (grouped) list.splice(list.indexOf(last), 1);
      list.push(row);
      prune(list, meta, bodies, now);
      return id;
    });
  }

  function capture(note, reason) {
    // Take a copy now: during an async transaction the editor can switch panes or notes.
    const snapshot = {
      id: keyOf(note),
      title: note.title,
      html: note.html,
      ...(Array.isArray(note.ignoredWords) && note.ignoredWords.length ? { ignoredWords: [...note.ignoredWords] } : {})
    };
    const job = write(snapshot, reason).then(id => {
      failures.delete(snapshot.id);
      return id;
    }, error => {
      failures.set(snapshot.id, error instanceof RangeError ? 'size' : 'storage');
      return null;
    });
    pending.add(job);
    job.finally(() => pending.delete(job));
    return job;
  }

  function seed(tabs, trash) {
    const liveIds = new Set(tabs.map(keyOf));
    for (const tab of tabs) capture(tab, 'start');
    for (const item of trash) {
      if ((item.tabId || item.versionKey) && !liveIds.has(keyOf(item))) capture(item, 'start');
    }
  }

  function changed(previous, local) {
    if (!previous) return;
    const oldTabs = new Map(previous.tabs.map(tab => [tab.id, tab]));
    for (const tab of local.tabs) {
      const before = oldTabs.get(tab.id);
      const sameNote = before && keyOf(before) === keyOf(tab);
      if (!sameNote || tab.html !== before.html || tab.title !== before.title) capture(tab, sameNote ? 'auto' : 'start');
    }
    const formerTrash = new Set(previous.trash.map(item => item.id));
    for (const item of local.trash) {
      if ((item.tabId || item.versionKey) && !formerTrash.has(item.id)) capture(item, 'close');
    }
  }

  async function listKey(noteId) {
    await Promise.all([...pending]);
    return transaction('readwrite', async (meta, bodies) =>
      prune(await requestValue(meta.getAll()), meta, bodies, Date.now()).filter(v => v.noteId === noteId));
  }

  function list(tabId) {
    const tab = appState.tabs.find(note => note.id === tabId);
    return listKey(tab ? keyOf(tab) : tabId);
  }

  function read(id) {
    return transaction('readonly', async (meta, bodies) => {
      const row = await requestValue(meta.get(id));
      return row && { ...row, html: await requestValue(bodies.get(id)) };
    });
  }

  const element = id => document.getElementById(id);
  function problem(noteId) {
    if (failures.get(noteId) === 'size') return strings(
      'Esta versión supera el límite de 16 MiB. Tu nota sigue abierta.',
      'This version exceeds the 16 MiB limit. Your note is still open.');
    if (failures.has(noteId)) return strings(
      'No se pudo guardar la versión en este dispositivo.',
      'This device could not save the version.');
    return '';
  }

  async function preview() {
    const id = Number(element('versionChoices').value);
    selectedVersion = null;
    element('versionRestore').disabled = true;
    element('versionPreview').textContent = '';
    if (!id) return;
    const generation = ++view;
    try {
      const entry = await read(id);
      if (generation !== view || !entry || entry.noteId !== currentKey) return;
      selectedVersion = entry;
      const doc = document.createElement('template');
      doc.innerHTML = restoreNoteMarkup(entry.html);
      const plain = getPlainTextFromEditor(doc.content);
      element('versionPreview').textContent = plain.slice(0, 12000) +
        (plain.length > 12000 ? '…' : '') || strings('(Nota vacía)', '(Empty note)');
      element('versionRestore').disabled = false;
    } catch (_) {
      if (generation === view) element('versionMessage').textContent = strings('No se pudo leer esta versión.', 'Could not read this version.');
    }
  }

  async function refresh(selectedId) {
    const noteId = currentNoteId;
    if (!noteId) return;
    const generation = ++view;
    try {
      const rows = await listKey(currentKey);
      if (generation !== view || currentNoteId !== noteId) return;
      const choices = element('versionChoices');
      const dateFormat = new Intl.DateTimeFormat(appState.lang === 'en' ? 'en' : 'es-AR', { dateStyle: 'medium', timeStyle: 'medium' });
      choices.replaceChildren(...rows.map(row => new Option(dateFormat.format(row.date) + ' · ' +
        (row.reason === 'manual' ? strings('Manual', 'Manual') : strings('Automática', 'Automatic')), String(row.id))));
      if (rows.length) choices.value = String(rows.some(row => row.id === selectedId) ? selectedId : rows[0].id);
      element('versionMessage').textContent = problem(currentKey) || (rows.length ? '' : strings('Aún no hay versiones.', 'No versions yet.'));
      await preview();
    } catch (_) {
      if (generation === view) element('versionMessage').textContent = strings('No se pudo abrir el historial local.', 'Could not open local history.');
    }
  }

  async function syncActiveTab() {
    const dialog = element('noteVersionsDialog');
    if (!dialog || !dialog.open) return;
    const tab = getActiveTab();
    if (!tab) return;
    const nextKey = keyOf(tab);
    if (currentNoteId === tab.id && currentKey === nextKey) return;
    currentNoteId = tab.id;
    currentKey = nextKey;
    selectedVersion = null;
    element('versionNoteName').textContent = tab.title;
    element('versionChoices').replaceChildren();
    element('versionRestore').disabled = true;
    element('versionPreview').textContent = '';
    element('versionMessage').textContent = strings('Cargando…', 'Loading…');
    await refresh();
  }

  async function open() {
    const tab = getActiveTab();
    if (!tab) return;
    closeAllMenus();
    saveTabsToStorage();
    currentNoteId = tab.id;
    currentKey = keyOf(tab);
    const dialog = element('noteVersionsDialog');
    element('versionHeading').textContent = strings('Historial de versiones', 'Version history');
    element('versionNoteName').textContent = tab.title;
    element('versionListLabel').textContent = strings('Versiones guardadas', 'Saved versions');
    element('versionPreviewLabel').textContent = strings('Vista previa', 'Preview');
    element('versionSave').textContent = strings('Guardar versión ahora', 'Save version now');
    element('versionRestore').textContent = strings('Restaurar como copia', 'Restore as a copy');
    element('versionClose').textContent = strings('Cerrar', 'Close');
    element('versionPolicy').textContent = strings('Hasta 20 versiones por nota durante 30 días. El historial comparte 16 MiB.',
      'Up to 20 versions per note for 30 days. History shares a 16 MiB limit.');
    element('versionChoices').replaceChildren();
    selectedVersion = null;
    element('versionRestore').disabled = true;
    element('versionPreview').textContent = '';
    element('versionMessage').textContent = strings('Cargando…', 'Loading…');
    if (!dialog.open) dialog.showModal();
    await refresh();
  }

  async function save() {
    const id = currentNoteId;
    const note = appState.tabs.find(tab => tab.id === id);
    if (!note || keyOf(note) !== currentKey) return;
    const itemId = await capture(note, 'manual');
    if (id === currentNoteId) await refresh(itemId);
  }

  function restore() {
    const item = selectedVersion;
    if (!item || item.noteId !== currentKey) return;
    const suffix = strings(' (copia)', ' (copy)');
    const title = item.title.replace(/(?<=.)(\.[a-z][a-z0-9]{0,9})?$/i, match => suffix + match);
    const sourceNote = appState.tabs.find(n => keyOf(n) === currentKey) || appState.trash.find(n => keyOf(n) === currentKey);
    const ignored = Array.isArray(item.ignoredWords) && item.ignoredWords.length
      ? [...item.ignoredWords]
      : (Array.isArray(sourceNote?.ignoredWords) && sourceNote.ignoredWords.length ? [...sourceNote.ignoredWords] : null);
    const tab = {
      id: 'tab-' + crypto.randomUUID(),
      title,
      filePath: null,
      html: bodyOf(restoreNoteMarkup(item.html), true),
      ...(ignored ? { ignoredWords: ignored } : {})
    };
    appState.tabs.push(tab);
    element('noteVersionsDialog').close();
    switchTab(tab.id);
  }

  const dialog = element('noteVersionsDialog');
  dialog.addEventListener('close', () => {
    if (dialog.open) return;
    currentNoteId = null;
    currentKey = null;
    selectedVersion = null;
    view++;
  });
  dialog.addEventListener('keydown', event => event.stopPropagation());
  return { limits, keyOf, separateImportedSession, seed, changed, list, open, save, preview, restore, syncActiveTab,
    captureManual: note => capture(note, 'manual') };
})();

