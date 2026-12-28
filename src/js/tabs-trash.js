// ==========================================
    // 4. 15-DAY TRASH BIN (PAPELERA DE .TXT BORRADOS)
    // ==========================================
    function updateTrashBadge() {
      purgeExpiredTrash();
      const badge = document.getElementById('trashCountBadge');
      if (badge) {
        badge.textContent = (appState.trash || []).length;
      }
    }

    let selectedTrashId = null;

    function openTrashModal() {
      purgeExpiredTrash();
      selectedTrashId = null;
      const searchEl = document.getElementById('trashSearchInput');
      if (searchEl) searchEl.value = '';
      renderTrashList();
      document.getElementById('trashModal').classList.remove('hidden');
    }

    function closeTrashModal() {
      selectedTrashId = null;
      document.getElementById('trashModal').classList.add('hidden');
    }

    function selectTrashItem(trashId) {
      selectedTrashId = trashId;
      renderTrashList();
    }

    function formatTrashDate(ts) {
      const d = new Date(ts || Date.now());
      const pad = n => String(n).padStart(2, '0');
      return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
    }

    function formatTrashSize(htmlStr) {
      const bytes = new Blob([htmlStr || '']).size;
      if (bytes < 1024) return `${bytes} B`;
      const num = (bytes / 1024).toFixed(1);
      return `${appState.lang === 'en' ? num : num.replace('.', ',')} KB`;
    }

    function updateTrashToolbarState(filteredCount) {
      const total = (appState.trash || []).length;
      const hasSel = Boolean(selectedTrashId && (appState.trash || []).some(t => t.id === selectedTrashId));
      const btnEmpty = document.getElementById('btnTrashEmpty');
      const btnRestSel = document.getElementById('btnTrashRestoreSel');
      const btnRestAll = document.getElementById('btnTrashRestoreAll');
      const btnDelSel = document.getElementById('btnTrashDeleteSel');
      if (btnEmpty) btnEmpty.disabled = total === 0;
      if (btnRestAll) btnRestAll.disabled = total === 0;
      if (btnRestSel) btnRestSel.disabled = !hasSel;
      if (btnDelSel) btnDelSel.disabled = !hasSel;

      const statusLeft = document.getElementById('trashStatusLeft');
      if (statusLeft) {
        const unit = t(filteredCount === 1 ? 'elemento' : 'elementos', filteredCount === 1 ? 'item' : 'items');
        const base = `${filteredCount} ${unit}`;
        statusLeft.textContent = hasSel ? `${base}  |  ${t('1 elemento seleccionado', '1 item selected')}` : base;
      }
    }

    function renderTrashList() {
      const container = document.getElementById('trashListContainer');
      if (!container) return;
      purgeExpiredTrash();
      const trashFlip = window.spMotion
        ? window.spMotion.captureListFlip(container, 'tr[data-trash-id]', 'data-trash-id')
        : null;

      const query = ((document.getElementById('trashSearchInput') || {}).value || '').trim().toLowerCase();
      const allItems = appState.trash || [];
      const items = query
        ? allItems.filter(it => (it.title || '').toLowerCase().includes(query))
        : allItems;

      if (selectedTrashId && !items.some(it => it.id === selectedTrashId)) {
        selectedTrashId = null;
      }

      updateTrashToolbarState(items.length);

      if (items.length === 0) {
        container.innerHTML = `<div class="h-full flex items-center justify-center text-slate-400 dark:text-zinc-500 text-xs select-none">${
          allItems.length === 0 ? t('Esta carpeta está vacía.', 'Recycle Bin is empty.') : t('No se encontraron elementos.', 'No items found.')
        }</div>`;
        return;
      }

      const now = Date.now();
      const rowsHtml = items.map(item => {
        const elapsedMs = Math.max(0, now - (item.deletedAt || now));
        const remainingDays = Math.max(1, Math.ceil((TRASH_RETENTION_MS - elapsedMs) / (24 * 60 * 60 * 1000)));
        const dayWord = t(remainingDays === 1 ? 'día' : 'días', remainingDays === 1 ? 'day' : 'days');
        const isSel = selectedTrashId === item.id;
        return `
          <tr
            data-trash-id="${item.id}"
            onclick="selectTrashItem('${item.id}')"
            ondblclick="restoreTabFromTrash('${item.id}')"
            title="${t('Clic para seleccionar · Doble clic para restaurar', 'Click to select · Double-click to restore')}"
            class="trash-row cursor-default border-b border-slate-100 dark:border-zinc-800/60 transition ${
              isSel
                ? 'bg-sky-100/80 dark:bg-sky-900/40 text-slate-900 dark:text-white'
                : 'hover:bg-slate-50 dark:hover:bg-zinc-800/50 text-slate-700 dark:text-zinc-200'
            }"
          >
            <td class="py-1.5 pl-3 pr-2 font-mono text-[11.5px]">
              <div class="flex items-center gap-2 min-w-0">
                <svg class="w-3.5 h-3.5 text-slate-400 dark:text-zinc-500 shrink-0" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"/></svg>
                <span class="truncate">${escapeHtml(item.title || 'Sin título.md')}</span>
              </div>
            </td>
            <td class="py-1.5 px-2 text-[11px] text-slate-500 dark:text-zinc-400 whitespace-nowrap">${formatTrashDate(item.deletedAt)}</td>
            <td class="py-1.5 px-2 text-[11px] text-slate-500 dark:text-zinc-400 whitespace-nowrap">${remainingDays} ${dayWord}</td>
            <td class="py-1.5 pl-2 pr-3 text-[11px] text-slate-500 dark:text-zinc-400 text-right whitespace-nowrap">${formatTrashSize(item.html)}</td>
          </tr>
        `;
      }).join('');

      container.innerHTML = `
        <table class="w-full border-collapse text-left select-none">
          <thead class="sticky top-0 bg-white dark:bg-[#1e1e22] border-b border-slate-200 dark:border-zinc-800 text-[11px] text-slate-500 dark:text-zinc-400 font-normal">
            <tr>
              <th class="py-1.5 pl-3 pr-2 font-normal">${t('Nombre', 'Name')}</th>
              <th class="py-1.5 px-2 font-normal w-36">${t('Fecha de eliminación', 'Date deleted')}</th>
              <th class="py-1.5 px-2 font-normal w-24">${t('Vence en', 'Expires in')}</th>
              <th class="py-1.5 pl-2 pr-3 font-normal text-right w-20">${t('Tamaño', 'Size')}</th>
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
        </table>
      `;
      if (trashFlip && window.spMotion) {
        window.spMotion.playListFlip(trashFlip, container, 'tr[data-trash-id]', 'data-trash-id');
      }
    }

    function restoreSelectedTrashItem() {
      if (!selectedTrashId) return;
      restoreTabFromTrash(selectedTrashId);
    }

    function deleteSelectedTrashItem() {
      if (!selectedTrashId) return;
      deletePermanentlyFromTrash(selectedTrashId);
    }

    function recoverTrashTab(item) {
      const id = typeof item.tabId === 'string' && /^[a-zA-Z0-9_.:-]+$/.test(item.tabId) &&
        !appState.tabs.some(tab => tab.id === item.tabId) ? item.tabId : 'tab-' + crypto.randomUUID();
      let html = item.html || '<div><br></div>';
      const existingIds = typeof collectWidgetIdsFromTabs === 'function' ? collectWidgetIdsFromTabs(appState.tabs) : new Set();
      const hasWidgetCollision = typeof noteHtmlHasCollidingWidgetId === 'function' && noteHtmlHasCollidingWidgetId(html, existingIds);
      if ((id !== item.tabId || hasWidgetCollision) && typeof renewNoteWidgetIds === 'function') {
        html = renewNoteWidgetIds(html);
      }
      const hasPathCollision = Boolean(item.filePath && appState.tabs.some(tab => tab.filePath && tab.filePath === item.filePath));
      return {
        id,
        title: item.title || 'Restaurado.md',
        html,
        filePath: hasPathCollision ? null : (item.filePath || null),
        diskCheckpoint: hasPathCollision ? undefined : item.diskCheckpoint,
        diskConflict: hasPathCollision ? undefined : item.diskConflict,
        versionKey: item.versionKey || (item.tabId && id !== item.tabId ? item.tabId : undefined),
        ...(Array.isArray(item.ignoredWords) && item.ignoredWords.length ? { ignoredWords: [...item.ignoredWords] } : {})
      };
    }

    function restoreAllFromTrash() {
      purgeExpiredTrash();
      if (!appState.trash || appState.trash.length === 0) return;
      const count = appState.trash.length;
      appState.trash.forEach(item => appState.tabs.push(recoverTrashTab(item)));
      appState.trash = [];
      selectedTrashId = null;
      appState.activeTabId = appState.tabs[appState.tabs.length - 1].id;
      saveTabsToStorage();
      renderAll();
      renderTrashList();
      closeTrashModal();
      showToast(t(`${count} archivo${count === 1 ? '' : 's'} restaurado${count === 1 ? '' : 's'}`, `${count} file${count === 1 ? '' : 's'} restored`));
    }

    function restoreTabFromTrash(trashId) {
      purgeExpiredTrash();
      const idx = (appState.trash || []).findIndex(t => t.id === trashId);
      if (idx === -1) return;
      const restored = appState.trash.splice(idx, 1)[0];
      const newTab = recoverTrashTab(restored);
      appState.tabs.push(newTab);
      appState.activeTabId = newTab.id;
      selectedTrashId = null;
      saveTabsToStorage();
      renderAll();
      renderTrashList();
      closeTrashModal();
      showToast(t(`"${newTab.title}" restaurado`, `"${newTab.title}" restored`));
    }

    function deletePermanentlyFromTrash(trashId) {
      appState.trash = (appState.trash || []).filter(t => t.id !== trashId);
      if (selectedTrashId === trashId) selectedTrashId = null;
      saveTabsToStorage();
      renderTrashList();
      showToast(t('Archivo eliminado definitivamente', 'File permanently deleted'));
    }

    function emptyAllTrash() {
      appState.trash = [];
      selectedTrashId = null;
      saveTabsToStorage();
      renderTrashList();
      showToast(t('Papelera vaciada', 'Recycle Bin emptied'));
    }

    // ==========================================
    // TABS MANAGEMENT (CLOSING SENDS TO 15-DAY TRASH)
    // ==========================================
    function scrollTabIntoView(tabId) {
      if (!tabId) return;
      const el = document.querySelector(`#tabsStrip [data-tab-id="${tabId}"]`);
      if (el && typeof el.scrollIntoView === 'function') {
        el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      }
    }

    function initTabsBarInteractions() {
      const track = document.getElementById('tabsBarTrack');
      if (!track || track.dataset.tabsInit === '1') return;
      track.dataset.tabsInit = '1';
      track.addEventListener('wheel', (ev) => {
        if (Math.abs(ev.deltaY) <= Math.abs(ev.deltaX)) return;
        const strip = document.getElementById('tabsStrip');
        const scroller = (strip && strip.scrollWidth > strip.clientWidth + 1) ? strip : track;
        if (scroller.scrollWidth <= scroller.clientWidth + 1) return;
        ev.preventDefault();
        scroller.scrollLeft += ev.deltaY;
      }, { passive: false });
      track.addEventListener('dblclick', (ev) => {
        if (document.documentElement.classList.contains('is-desktop')) return;
        if (ev.target && ev.target.closest && ev.target.closest('[data-tab-id], button, input, [title="Simple Pad"]')) return;
        createNewTab();
      });
    }

    function nextUntitledTabTitle() {
      const existing = new Set((appState.tabs || []).map(tab => (tab.title || '').toLowerCase()));
      let num = (appState.tabs || []).length + 1;
      let candidate = `Sin título ${num}.md`;
      while (existing.has(candidate.toLowerCase())) {
        num += 1;
        candidate = `Sin título ${num}.md`;
      }
      return candidate;
    }

    function pushTabToTrash(targetTab, closedIndex) {
      appState.trash = appState.trash || [];
      appState.trash.unshift({
        id: 'trash-' + crypto.randomUUID(),
        tabId: targetTab.id,
        versionKey: targetTab.versionKey,
        filePath: targetTab.filePath || null,
        diskCheckpoint: targetTab.diskCheckpoint,
        diskConflict: targetTab.diskConflict,
        title: targetTab.title || 'Sin título.md',
        html: targetTab.html || '',
        deletedAt: Date.now(),
        ...(typeof closedIndex === 'number' && Number.isFinite(closedIndex) ? { closedIndex } : {}),
        ...(Array.isArray(targetTab.ignoredWords) && targetTab.ignoredWords.length ? { ignoredWords: [...targetTab.ignoredWords] } : {})
      });
    }

    function renderTabsStrip() {
      initTabsBarInteractions();
      const strip = document.getElementById('tabsStrip');
      if (!strip) return;
      const tabsFlip = window.spMotion
        ? window.spMotion.captureTabsSnapshot(strip)
        : null;
      strip.innerHTML = '';

      appState.tabs.forEach(tab => {
        const isActive = tab.id === appState.activeTabId;
        const tabEl = document.createElement('div');
        tabEl.className = `group flex items-center gap-1.5 px-2.5 py-1.5 rounded-t-lg text-[11.5px] cursor-pointer border-t border-x transition shrink-0 max-w-[210px] font-mono ${
          isActive
            ? 'bg-[#f9fafc] dark:bg-[#24262b] text-slate-900 dark:text-white font-semibold border-[#dce3ec] dark:border-[#30333b] shadow-2xs'
            : 'bg-transparent text-slate-600 dark:text-slate-400 border-transparent hover:bg-white/60 dark:hover:bg-[#24262b]/60 hover:text-slate-800 dark:hover:text-slate-200'
        }`;
        tabEl.setAttribute('data-tab-id', tab.id);
        if (isActive) {
          tabEl.setAttribute('data-active', 'true');
          const activeBar = document.createElement('span');
          activeBar.className = 'sp-tab-active-bar';
          activeBar.setAttribute('aria-hidden', 'true');
          tabEl.appendChild(activeBar);
        }
        tabEl.title = (typeof t === 'function')
          ? t('Doble clic para renombrar · Clic central para cerrar', 'Double-click to rename · Middle-click to close')
          : 'Doble clic para renombrar · Clic central para cerrar';
        tabEl.onmousedown = (ev) => {
          if (ev.button === 1) ev.preventDefault();
        };
        tabEl.onauxclick = (ev) => {
          if (ev.button === 1) {
            ev.preventDefault();
            ev.stopPropagation();
            closeTabById(tab.id);
          }
        };
        tabEl.onclick = (ev) => {
          if (ev.target && ev.target.classList && ev.target.classList.contains('inline-tab-rename-input')) return;
          switchTab(tab.id);
        };
        tabEl.ondblclick = (ev) => {
          ev.preventDefault();
          ev.stopPropagation();
          startInlineTabRename(tab.id);
        };
        tabEl.oncontextmenu = (ev) => {
          ev.preventDefault();
          ev.stopPropagation();
          openTabContextMenu(ev.clientX, ev.clientY, tab.id);
        };

        const titleSpan = document.createElement('span');
        titleSpan.className = 'tab-title truncate select-none';
        titleSpan.textContent = tab.title || 'Sin título.md';
        tabEl.appendChild(titleSpan);

        const closeBtn = document.createElement('button');
        closeBtn.type = 'button';
        closeBtn.className = 'tab-close-btn w-[18px] h-[18px] rounded flex items-center justify-center shrink-0 hover:bg-slate-300/80 dark:hover:bg-zinc-700 text-slate-400 hover:text-slate-900 dark:hover:text-white transition';
        const closeTitle = t('Cerrar pestaña · Papelera (15 días)', 'Close tab · Recycle Bin (15 days)');
        closeBtn.title = closeTitle;
        closeBtn.setAttribute('aria-label', t('Cerrar pestaña', 'Close tab'));
        closeBtn.innerHTML = '<svg class="w-3 h-3 pointer-events-none" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><line x1="2.75" y1="2.75" x2="9.25" y2="9.25"></line><line x1="9.25" y1="2.75" x2="2.75" y2="9.25"></line></svg>';
        closeBtn.onmousedown = (ev) => ev.stopPropagation();
        closeBtn.ondblclick = (ev) => {
          ev.preventDefault();
          ev.stopPropagation();
        };
        closeBtn.onclick = (ev) => {
          ev.stopPropagation();
          closeTabById(tab.id);
        };
        tabEl.appendChild(closeBtn);

        strip.appendChild(tabEl);
      });
      refreshFileIndicators();
      updateTrashBadge();
      if (tabsFlip && window.spMotion) {
        window.spMotion.playTabsFlip(strip, tabsFlip);
      }
    }

    function openTabContextMenu(x, y, tabId) {
      appState.contextMenuTabId = tabId;
      const menu = document.getElementById('tabContextMenu');
      if (!menu) return;
      const idx = appState.tabs.findIndex(tab => tab.id === tabId);
      const reopenBtn = document.getElementById('ctxReopenClosedTabBtn');
      const closeOthersBtn = document.getElementById('ctxCloseOtherTabsBtn');
      const closeRightBtn = document.getElementById('ctxCloseRightTabsBtn');
      if (reopenBtn) reopenBtn.disabled = !(appState.trash && appState.trash.length);
      if (closeOthersBtn) closeOthersBtn.disabled = appState.tabs.length <= 1;
      if (closeRightBtn) closeRightBtn.disabled = idx === -1 || idx >= appState.tabs.length - 1;
      menu.classList.remove('hidden');
      const menuWidth = menu.offsetWidth || 228;
      const menuHeight = menu.offsetHeight || 260;
      const clampedX = Math.min(window.innerWidth - menuWidth - 8, Math.max(8, x));
      const clampedY = Math.min(window.innerHeight - menuHeight - 8, Math.max(8, y));
      menu.style.left = `${clampedX}px`;
      menu.style.top = `${clampedY}px`;
    }

    function closeTabContextMenu() {
      const menu = document.getElementById('tabContextMenu');
      if (menu) menu.classList.add('hidden');
    }

    function triggerNewTabNextFromContextMenu() {
      const targetId = appState.contextMenuTabId || appState.activeTabId;
      closeTabContextMenu();
      createNewTab({ afterTabId: targetId });
    }

    function triggerDuplicateFromContextMenu() {
      const targetId = appState.contextMenuTabId || appState.activeTabId;
      closeTabContextMenu();
      duplicateTabById(targetId);
    }

    function triggerRenameFromContextMenu() {
      const targetId = appState.contextMenuTabId || appState.activeTabId;
      closeTabContextMenu();
      closeDiagramContextMenu();
      openRenameTabModal(targetId);
    }

    function triggerReopenClosedFromContextMenu() {
      closeTabContextMenu();
      reopenLastClosedTab();
    }

    function triggerCloseFromContextMenu() {
      const targetId = appState.contextMenuTabId || appState.activeTabId;
      closeTabContextMenu();
      closeTabById(targetId);
    }

    function triggerCloseOthersFromContextMenu() {
      const targetId = appState.contextMenuTabId || appState.activeTabId;
      closeTabContextMenu();
      closeOtherTabs(targetId);
    }

    function triggerCloseRightFromContextMenu() {
      const targetId = appState.contextMenuTabId || appState.activeTabId;
      closeTabContextMenu();
      closeTabsToRight(targetId);
    }

    function switchTab(tabId) {
      if (!appState.tabs.some(tab => tab.id === tabId)) return;
      closeCommandPalette();
      closeWordAutocomplete();
      appState.activeTabId = tabId;
      appState.savedRange = null;
      appState.activeDiagramId = null;
      appState.activeShapeContext = null;
      saveTabsToStorage();
      renderAll();
      scrollTabIntoView(tabId);
      if (typeof noteVersions !== 'undefined' && typeof noteVersions.syncActiveTab === 'function') {
        noteVersions.syncActiveTab();
      }
      const editor = document.getElementById('liveSheetEditor');
      if (editor) editor.focus();
    }

    function createNewTab(options = {}) {
      closeCommandPalette();
      closeWordAutocomplete();
      const newTab = {
        id: 'tab-' + crypto.randomUUID(),
        title: nextUntitledTabTitle(),
        html: '<div><br></div>'
      };
      const afterIdx = options && options.afterTabId
        ? appState.tabs.findIndex(tab => tab.id === options.afterTabId)
        : -1;
      if (afterIdx >= 0) appState.tabs.splice(afterIdx + 1, 0, newTab);
      else appState.tabs.push(newTab);
      appState.activeTabId = newTab.id;
      appState.savedRange = null;
      appState.activeDiagramId = null;
      appState.activeShapeContext = null;
      saveTabsToStorage();
      renderAll();
      scrollTabIntoView(newTab.id);
      const editor = document.getElementById('liveSheetEditor');
      if (editor) editor.focus();
    }

    function reconcileClosedTabsState({ closedIds = [], wasActiveClosed = false, wasSplitClosed = false }) {
      if (typeof clearTabHistory === 'function') {
        for (const cid of closedIds) clearTabHistory(cid);
      }
      if (wasSplitClosed) {
        if (appState.splitView) {
          appState.splitTabId = appState.tabs.find(t => t.id !== appState.activeTabId)?.id || appState.tabs[0]?.id || null;
        } else {
          appState.splitTabId = null;
        }
        if (typeof editingSplitPane !== 'undefined' && editingSplitPane && typeof selectEditingPane === 'function') {
          selectEditingPane(false);
        }
        appState.savedRange = null;
        appState.activeDiagramId = null;
        appState.activeDiagramPane = null;
        appState.activeShapeContext = null;
        closeCommandPalette();
        closeWordAutocomplete();
      } else if (wasActiveClosed) {
        appState.savedRange = null;
        appState.activeDiagramId = null;
        appState.activeDiagramPane = null;
        appState.activeShapeContext = null;
        closeCommandPalette();
        closeWordAutocomplete();
      }
    }

    function duplicateTabById(tabId) {
      const idx = appState.tabs.findIndex(t => t.id === tabId);
      if (idx === -1) return null;
      if (typeof persistShapeTextIfActive === 'function') persistShapeTextIfActive();
      const source = appState.tabs[idx];
      const liveEd = document.getElementById('liveSheetEditor');
      const splitEd = document.getElementById('splitSheetEditor');
      if (liveEd && liveEd.dataset.tabId === source.id) source.html = liveEd.innerHTML;
      else if (splitEd && appState.splitView && splitEd.dataset.tabId === source.id) source.html = splitEd.innerHTML;
      const origTitle = source.title || 'Sin título.md';
      const extMatch = origTitle.match(/(\.[a-z0-9]+)$/i);
      const ext = extMatch ? extMatch[1] : '';
      const base = ext ? origTitle.slice(0, -ext.length) : origTitle;
      const copyWord = t('copia', 'copy');
      const existing = new Set(appState.tabs.map(tab => (tab.title || '').toLowerCase()));
      let title = `${base} (${copyWord})${ext}`;
      let n = 2;
      while (existing.has(title.toLowerCase())) {
        title = `${base} (${copyWord} ${n})${ext}`;
        n += 1;
      }
      const rawHtml = source.html || '<div><br></div>';
      const copy = {
        id: 'tab-' + crypto.randomUUID(),
        title,
        html: typeof renewNoteWidgetIds === 'function' ? renewNoteWidgetIds(rawHtml) : rawHtml,
        versionKey: crypto.randomUUID(),
        ...(Array.isArray(source.ignoredWords) && source.ignoredWords.length ? { ignoredWords: [...source.ignoredWords] } : {})
      };
      closeCommandPalette();
      closeWordAutocomplete();
      appState.tabs.splice(idx + 1, 0, copy);
      appState.activeTabId = copy.id;
      appState.savedRange = null;
      appState.activeDiagramId = null;
      appState.activeDiagramPane = null;
      appState.activeShapeContext = null;
      saveTabsToStorage();
      renderAll();
      scrollTabIntoView(copy.id);
      const editor = document.getElementById('liveSheetEditor');
      if (editor) editor.focus();
      return copy;
    }

    function reopenLastClosedTab() {
      purgeExpiredTrash();
      if (!appState.trash || !appState.trash.length) return null;
      const item = appState.trash.shift();
      const newTab = recoverTrashTab(item);
      const targetIdx = (typeof item.closedIndex === 'number' && Number.isFinite(item.closedIndex))
        ? Math.max(0, Math.min(item.closedIndex, appState.tabs.length))
        : appState.tabs.length;
      closeCommandPalette();
      closeWordAutocomplete();
      appState.tabs.splice(targetIdx, 0, newTab);
      appState.activeTabId = newTab.id;
      appState.savedRange = null;
      appState.activeDiagramId = null;
      appState.activeDiagramPane = null;
      appState.activeShapeContext = null;
      saveTabsToStorage();
      renderAll();
      scrollTabIntoView(newTab.id);
      const editor = document.getElementById('liveSheetEditor');
      if (editor) editor.focus();
      return newTab;
    }

    function closeTabById(tabId) {
      const idx = appState.tabs.findIndex(t => t.id === tabId);
      if (idx === -1) return;
      const targetTab = appState.tabs[idx];
      const wasActive = appState.activeTabId === tabId;
      const wasSplit = appState.splitTabId === tabId;
      pushTabToTrash(targetTab, idx);

      if (appState.tabs.length <= 1) {
        appState.tabs[0] = {
          id: 'tab-' + crypto.randomUUID(),
          title: 'Sin título 1.md',
          html: '<div><br></div>'
        };
        appState.activeTabId = appState.tabs[0].id;
        reconcileClosedTabsState({ closedIds: [tabId], wasActiveClosed: true, wasSplitClosed: wasSplit });
        saveTabsToStorage();
        renderAll();
        const editor = document.getElementById('liveSheetEditor');
        if (editor) editor.focus();
        return;
      }

      appState.tabs = appState.tabs.filter(t => t.id !== tabId);
      if (wasActive) {
        const nextTab = appState.tabs[Math.min(idx, appState.tabs.length - 1)];
        appState.activeTabId = nextTab.id;
        reconcileClosedTabsState({ closedIds: [tabId], wasActiveClosed: true, wasSplitClosed: wasSplit });
        saveTabsToStorage();
        renderAll();
        scrollTabIntoView(appState.activeTabId);
        const editor = document.getElementById('liveSheetEditor');
        if (editor) editor.focus();
        return;
      }

      reconcileClosedTabsState({ closedIds: [tabId], wasActiveClosed: false, wasSplitClosed: wasSplit });
      saveTabsToStorage();
      renderTabsStrip();
      if (appState.splitView) renderSplitPane(wasSplit);
    }

    function closeOtherTabs(keepTabId) {
      const keep = appState.tabs.find(t => t.id === keepTabId);
      if (!keep || appState.tabs.length <= 1) return;
      const prevActiveId = appState.activeTabId;
      const prevSplitId = appState.splitTabId;
      const closedIds = [];
      appState.tabs.forEach((tab, idx) => {
        if (tab.id !== keepTabId) {
          closedIds.push(tab.id);
          pushTabToTrash(tab, idx);
        }
      });
      appState.tabs = [keep];
      appState.activeTabId = keep.id;
      const wasActiveClosed = prevActiveId !== keep.id;
      const wasSplitClosed = Boolean(prevSplitId && prevSplitId !== keep.id);
      reconcileClosedTabsState({ closedIds, wasActiveClosed, wasSplitClosed });
      saveTabsToStorage();
      if (!wasActiveClosed) {
        renderTabsStrip();
        if (appState.splitView) renderSplitPane(wasSplitClosed);
      } else {
        renderAll();
        const editor = document.getElementById('liveSheetEditor');
        if (editor) editor.focus();
      }
      scrollTabIntoView(keep.id);
    }

    function closeTabsToRight(fromTabId) {
      const idx = appState.tabs.findIndex(t => t.id === fromTabId);
      if (idx === -1 || idx >= appState.tabs.length - 1) return;
      const toClose = appState.tabs.slice(idx + 1);
      toClose.forEach((tab, offset) => pushTabToTrash(tab, idx + 1 + offset));
      const closedIds = new Set(toClose.map(tab => tab.id));
      const wasActiveClosed = closedIds.has(appState.activeTabId);
      const wasSplitClosed = closedIds.has(appState.splitTabId);
      appState.tabs = appState.tabs.slice(0, idx + 1);
      if (wasActiveClosed) {
        appState.activeTabId = appState.tabs[idx].id;
        reconcileClosedTabsState({ closedIds: [...closedIds], wasActiveClosed: true, wasSplitClosed });
        saveTabsToStorage();
        renderAll();
        scrollTabIntoView(appState.activeTabId);
        const editor = document.getElementById('liveSheetEditor');
        if (editor) editor.focus();
        return;
      }
      reconcileClosedTabsState({ closedIds: [...closedIds], wasActiveClosed: false, wasSplitClosed });
      saveTabsToStorage();
      renderTabsStrip();
      if (appState.splitView) renderSplitPane(wasSplitClosed);
    }

    function cycleActiveTab(step = 1) {
      if (!appState.tabs || appState.tabs.length <= 1) return;
      const idx = appState.tabs.findIndex(tab => tab.id === appState.activeTabId);
      const base = idx === -1 ? 0 : idx;
      const nextIdx = (base + step + appState.tabs.length) % appState.tabs.length;
      switchTab(appState.tabs[nextIdx].id);
    }

    function closeActiveTab() {
      closeTabById(getActiveTab().id);
    }

    if (typeof document !== 'undefined') initTabsBarInteractions();

    function resolveValidatedTabRename(tab, rawInput, origTitle) {
      const val = String(rawInput || '').trim();
      if (!val) return null;
      if (/^\.+$/.test(val) || /[\\/:\x00-\x1f*?"<>|]/.test(val) || /^\.(?:md|txt|html?|json)$/i.test(val)) {
        if (typeof showToast === 'function') {
          showToast(t('Nombre de archivo inválido', 'Invalid file name'));
        }
        return null;
      }
      const extRe = /\.[a-z][a-z0-9]{0,9}$/i;
      const origExtMatch = String(origTitle || '').match(/(\.[a-z][a-z0-9]{0,9})$/i);
      const hasExt = extRe.test(val) && !val.startsWith('.');
      const candidate = hasExt ? val : (val + (origExtMatch ? origExtMatch[1] : '.md'));
      if (candidate.startsWith('.') && /^\.(?:md|txt|html?|json)$/i.test(candidate)) {
        if (typeof showToast === 'function') {
          showToast(t('Nombre de archivo inválido', 'Invalid file name'));
        }
        return null;
      }
      const duplicate = (appState.tabs || []).some(other =>
        other.id !== tab.id && (other.title || '').toLowerCase() === candidate.toLowerCase()
      );
      if (duplicate) {
        if (typeof showToast === 'function') {
          showToast(t('Ya existe una pestaña con ese nombre', 'A tab with that name already exists'));
        }
        return null;
      }
      return candidate;
    }

    function applyTabRename(tab, nextTitle) {
      const pathExtMatch = tab.filePath ? String(tab.filePath).match(/(\.[a-z][a-z0-9]{0,9})$/i) : null;
      const nextExtMatch = String(nextTitle || '').match(/(\.[a-z][a-z0-9]{0,9})$/i);
      const pathExt = pathExtMatch ? pathExtMatch[1].toLowerCase() : '';
      const nextExt = nextExtMatch ? nextExtMatch[1].toLowerCase() : '';
      if (tab.filePath && pathExt && nextExt && pathExt !== nextExt) {
        tab.filePath = null;
        delete tab.diskCheckpoint;
        delete tab.diskConflict;
      }
      tab.title = nextTitle;
      syncMentionChipsForTab(tab.id, tab.title);
      saveTabsToStorage();
    }

    function startInlineTabRename(tabId) {
      const targetId = tabId || appState.activeTabId;
      const tab = appState.tabs.find(x => x.id === targetId) || getActiveTab();
      if (!tab) return;

      const tabEl = document.querySelector(`#tabsStrip [data-tab-id="${targetId}"]`);
      if (!tabEl) return;
      if (tabEl.querySelector('.inline-tab-rename-input')) return;

      const titleSpan = tabEl.querySelector('span.tab-title') || tabEl.querySelector('span:not(.file-change-dot):not(.sp-tab-active-bar)');
      if (!titleSpan) return;

      const origTitle = tab.title || 'Sin título.md';
      const input = document.createElement('input');
      input.type = 'text';
      input.value = origTitle;
      input.className = 'inline-tab-rename-input w-28 sm:w-36 px-1 py-0 bg-white dark:bg-zinc-900 text-slate-900 dark:text-white border border-sky-500 rounded-xs text-[11px] font-mono focus:outline-none';
      input.setAttribute('aria-label', 'Renombrar pestaña');

      let finished = false;
      const commit = (save, fromBlur = false) => {
        if (finished) return;
        finished = true;
        if (save) {
          const val = input.value.trim();
          if (val && val !== origTitle) {
            const candidate = resolveValidatedTabRename(tab, val, origTitle);
            if (candidate) {
              applyTabRename(tab, candidate);
              if (typeof showToast === 'function') {
                showToast(t(`Renombrado a ${tab.title}`, `Renamed to ${tab.title}`));
              }
            }
          }
        }
        if (fromBlur) {
          titleSpan.textContent = tab.title || origTitle;
          if (input.isConnected) input.replaceWith(titleSpan);
          if (typeof refreshFileIndicators === 'function') refreshFileIndicators();
          renderSplitPane(false);
        } else {
          renderTabsStrip();
          renderSplitPane(false);
        }
      };

      input.onclick = (e) => e.stopPropagation();
      input.ondblclick = (e) => e.stopPropagation();
      input.onkeydown = (e) => {
        e.stopPropagation();
        if (e.key === 'Enter') {
          e.preventDefault();
          commit(true, false);
        } else if (e.key === 'Escape') {
          e.preventDefault();
          commit(false, false);
        }
      };
      input.onblur = () => commit(true, true);

      titleSpan.replaceWith(input);
      input.focus();
      const dotIdx = origTitle.lastIndexOf('.');
      if (dotIdx > 0) {
        input.setSelectionRange(0, dotIdx);
      } else {
        input.select();
      }
    }

    function syncMentionChipsForTab(tabId, newTitle) {
      if (!tabId || !newTitle) return;
      const chipText = '@' + newTitle;
      const chipTitle = (typeof t === 'function' ? t('Ir a ', 'Go to ') : 'Ir a ') + newTitle;
      const updateChipsIn = (root) => {
        let changed = false;
        root.querySelectorAll('.tab-mention-chip').forEach(chip => {
          if (chip.getAttribute('data-target-tab-id') !== tabId) return;
          if (chip.textContent !== chipText) { chip.textContent = chipText; changed = true; }
          if (chip.title !== chipTitle) { chip.title = chipTitle; changed = true; }
        });
        return changed;
      };
      for (const ed of document.querySelectorAll('#liveSheetEditor, #splitSheetEditor')) {
        updateChipsIn(ed);
      }
      const tmpl = document.createElement('template');
      for (const list of [appState.tabs || [], appState.trash || []]) {
        for (const item of list) {
          if (!item || typeof item.html !== 'string' || !item.html.includes(tabId)) continue;
          tmpl.innerHTML = item.html;
          if (updateChipsIn(tmpl.content)) item.html = tmpl.innerHTML;
        }
      }
    }

    function openRenameTabModal(tabId) {
      startInlineTabRename(tabId);
      return;
      const targetId = tabId || appState.activeTabId;
      appState.renamingTabId = targetId;
      const tab = appState.tabs.find(t => t.id === targetId) || getActiveTab();
      if (!tab) return;
      const input = document.getElementById('renameTabInput');
      input.value = tab.title || '';
      document.getElementById('renameTabModal').classList.remove('hidden');
      input.focus();
      input.select();
    }

    function closeRenameTabModal() {
      document.getElementById('renameTabModal').classList.add('hidden');
    }

    function confirmRenameTab() {
      const val = document.getElementById('renameTabInput').value.trim();
      if (!val) return;
      const targetId = appState.renamingTabId || appState.activeTabId;
      const tab = appState.tabs.find(t => t.id === targetId) || getActiveTab();
      if (tab) {
        const origTitle = tab.title || 'Sin título.md';
        const candidate = resolveValidatedTabRename(tab, val, origTitle);
        if (!candidate) return;
        applyTabRename(tab, candidate);
        renderTabsStrip();
        renderSplitPane(false);
        showToast(t('Pestaña renombrada', 'Tab renamed'));
      }
      closeRenameTabModal();
    }
