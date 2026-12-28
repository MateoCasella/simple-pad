// ==========================================
    // SPLIT VIEW (VISTA DIVIDIDA)
    // ==========================================
    function triggerSplitFromContextMenu() {
      const tid = appState.contextMenuTabId;
      closeTabContextMenu();
      if (!tid) return;
      appState.splitTabId = tid;
      toggleSplitView(true);
    }

    function toggleSplitView(forceState) {
      const next = typeof forceState === 'boolean' ? forceState : !appState.splitView;
      appState.splitView = next;
      if (!next) selectEditingPane(false);
      if (next) {
        if (!appState.splitTabId || !appState.tabs.some(t => t.id === appState.splitTabId)) {
          const other = appState.tabs.find(t => t.id !== appState.activeTabId) || appState.tabs[0];
          appState.splitTabId = other ? other.id : null;
        }
      }
      renderSplitPane();
      saveTabsToStorage();
      const chk = document.getElementById('menuCheckSplit');
      if (chk) chk.textContent = appState.splitView ? '✓' : '';
      showToast(appState.splitView ? 'Vista dividida activada' : 'Vista dividida cerrada');
    }

    function selectSplitTab(tabId) {
      closeCommandPalette();
      closeWordAutocomplete();
      const splitPane = document.getElementById('splitPaneContainer');
      const wasOpenSwap = Boolean(
        splitPane &&
        !splitPane.classList.contains('hidden') &&
        document.getElementById('splitSheetEditor')?.dataset.tabId !== tabId
      );
      appState.splitTabId = tabId;
      selectEditingPane(true);
      appState.savedRange = null;
      appState.activeShapeContext = null;
      appState.activeDiagramId = null;
      renderSplitPane();
      if (wasOpenSwap && window.spMotion) {
        window.spMotion.pulsePaneSwap(document.getElementById('splitScrollWrapper'));
      }
      saveTabsToStorage();
      updateCursorMetrics();
    }

    function renderSplitPane(refreshContent = true) {
      const container = document.getElementById('splitPaneContainer');
      const selectEl = document.getElementById('splitTabSelect');
      const editorEl = document.getElementById('splitSheetEditor');
      const chk = document.getElementById('menuCheckSplit');
      if (chk) chk.textContent = appState.splitView ? '✓' : '';
      if (!container || !selectEl || !editorEl) return;

      if (!appState.splitView) {
        container.classList.add('hidden');
        return;
      }

      if (!appState.splitTabId || !appState.tabs.some(t => t.id === appState.splitTabId)) {
        const fallback = appState.tabs.find(t => t.id !== appState.activeTabId) || appState.tabs[0];
        appState.splitTabId = fallback ? fallback.id : null;
      }

      container.classList.remove('hidden');
      selectEl.innerHTML = appState.tabs.map(t =>
        `<option value="${t.id}" ${t.id === appState.splitTabId ? 'selected' : ''}>${escapeHtml(t.title || 'Sin título.md')}</option>`
      ).join('');

      const targetTab = appState.tabs.find(t => t.id === appState.splitTabId);
      refreshFileIndicators();
      if (targetTab) {
        if (refreshContent || editorEl.dataset.tabId !== targetTab.id) renderSheetContent(editorEl, targetTab);
        editorEl.style.fontSize = Math.round(17 * appState.zoomPercent / 100) + 'px';
        editorEl.style.whiteSpace = appState.wordWrap ? 'pre-wrap' : 'pre';
      }
    }

    // When both panes show the same note, preserve the caret of the pane being edited.
    function syncMatchingPane() {
      if (!appState.splitView || appState.splitTabId !== appState.activeTabId) return;
      const source = getActiveEditor();
      const tab = getActiveTab();
      if (!source || !tab || source.dataset.tabId !== tab.id) return;
      const other = document.getElementById(editingSplitPane ? 'liveSheetEditor' : 'splitSheetEditor');
      if (other.dataset.tabId === tab.id) renderSheetContent(other, tab);
    }

    // ==========================================
    // GLOBAL SEARCH ACROSS ALL TABS (CTRL+SHIFT+F)
    // ==========================================
    function openGlobalSearchModal() {
      closeAllMenus();
      const modal = document.getElementById('globalSearchModal');
      const input = document.getElementById('globalSearchInput');
      if (!modal || !input) return;
      modal.classList.remove('hidden');
      input.focus();
      input.select();
      runGlobalSearch();
    }

    function closeGlobalSearchModal() {
      const modal = document.getElementById('globalSearchModal');
      if (modal) modal.classList.add('hidden');
    }

    function toggleGlobalSearchCase() {
      appState.globalSearchCase = !appState.globalSearchCase;
      const btn = document.getElementById('btnGlobalSearchCase');
      if (btn) {
        btn.classList.toggle('bg-sky-100', appState.globalSearchCase);
        btn.classList.toggle('dark:bg-sky-900/50', appState.globalSearchCase);
        btn.classList.toggle('text-sky-700', appState.globalSearchCase);
        btn.classList.toggle('dark:text-sky-300', appState.globalSearchCase);
      }
      runGlobalSearch();
    }

    // Index each editable line once, retaining DOM offsets across inline formatting.
    function collectSearchLines(root) {
      const lines = [];
      let line = { text: '', segments: [] };
      function finish(force = false, anchor = null) {
        if (!line.segments.length && anchor) line.segments.push(anchor);
        if (force || line.text) lines.push(line);
        line = { text: '', segments: [] };
      }
      function visit(node) {
        if (node.nodeType === Node.TEXT_NODE) {
          const text = node.data;
          if (/^\s*\n\s*$/.test(text) && node.parentNode === root) return;
          if (/^\s+$/.test(text) && node.parentElement?.matches('ul, ol, table, thead, tbody, tfoot, tr')) return;
          let offset = 0;
          const widget = node.parentElement?.closest('.math-widget');
          const input = widget?.querySelector('textarea.math-input-layer');
          for (const piece of text.split('\n')) {
            if (offset) finish(true);
            line.segments.push({ node, offset, start: line.text.length, end: line.text.length + piece.length, input, widget });
            line.text += piece;
            offset += piece.length + 1;
          }
          return;
        }
        if (node.nodeType !== Node.ELEMENT_NODE) return;
        if (node.matches('br')) {
          const offset = Array.prototype.indexOf.call(node.parentNode.childNodes, node);
          finish(true, {node: node.parentNode, offset, start: 0, end: 0});
          return;
        }
        if (node.matches('button, select, input, textarea, svg, script, style, [hidden]')) return;
        if (node.matches('.math-widget')) {
          finish();
          const source = node.querySelector('.math-search-layer');
          if (source) visit(source);
          else {
            const pre = document.createElement('pre');
            pre.append(document.createTextNode(parseMathWidgetState(node).expr));
            visit(pre);
          }
          return;
        }
        if (node.matches('.diagram-widget, .table-widget, .code-widget')) {
          finish();
          const parts = node.querySelectorAll('.diagram-shape-text, th, td, .code-highlight-layer');
          if (parts.length) {
            for (const part of parts) visit(part);
          } else {
            // A newly imported widget may only have its serialized content.
            const block = document.createElement('div');
            if (node.matches('.code-widget')) {
              block.textContent = parseCodeWidgetState(node).code + '\n';
              visit(block);
            } else if (node.matches('.table-widget')) {
              const {headers, rows} = parseTableState(node);
              for (const cell of [...headers, ...rows.flat()]) {
                const tmpl = document.createElement('template');
                tmpl.innerHTML = cell;
                visit(tmpl.content);
              }
            } else {
              for (const shape of parseDiagramState(node).shapes) {
                if (typeof shape.html === 'string') {
                  const tmpl = document.createElement('template');
                  tmpl.innerHTML = shape.html;
                  visit(tmpl.content);
                } else {
                  block.textContent = shape.text || '';
                  visit(block);
                }
              }
            }
          }
          return;
        }
        const block = node.matches('div, p, h1, h2, h3, h4, h5, h6, li, blockquote, th, td, pre, section, article');
        if (block) finish();
        const previous = lines.length;
        for (const child of node.childNodes) visit(child);
        if (block) finish(lines.length === previous, {node, offset: 0, start: 0, end: 0});
      }
      for (const child of root.childNodes) visit(child);
      finish();
      if (!lines.length && root.nodeType === Node.ELEMENT_NODE) finish(true, {node: root, offset: 0, start: 0, end: 0});
      return lines;
    }

    function literalSearchPattern(query) {
      return query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    }

    let lastSearchTimedOut = false;

    function collectSearchMatches(root, regex) {
      lastSearchTimedOut = false;
      if (!root || !regex) return [];
      const matches = [];
      const deadline = (typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now()) + 50;
      const now = () => (typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now());
      const lines = collectSearchLines(root);
      for (let lineIndex = 0; lineIndex < lines.length; lineIndex++) {
        if (now() > deadline) { lastSearchTimedOut = true; return []; }
        const line = lines[lineIndex];
        let lastNonEmptyEnd = -1;
        for (const match of line.text.matchAll(regex)) {
          if (now() > deadline) { lastSearchTimedOut = true; return []; }
          const start = match.index, end = start + match[0].length;
          if (start === end && start === lastNonEmptyEnd) continue;
          if (start < end) lastNonEmptyEnd = end;
          const segments = start === end
            ? [line.segments.find(s => s.start <= start && start <= s.end)].filter(Boolean)
            : line.segments.filter(s => s.start < s.end && s.start < end && s.end > start);
          const parts = segments.map(s => ({
            node: s.node, widget: s.widget, input: s.input,
            start: s.offset + Math.max(start - s.start, 0),
            end: s.offset + Math.min(end, s.end) - s.start
          }));
          if (parts.length) matches.push({ parts, line: line.text, lineIndex, start, end });
        }
      }
      return matches;
    }

    function searchMatchCount(count) {
      return count + ' ' + t(count === 1 ? 'coincidencia' : 'coincidencias', count === 1 ? 'match' : 'matches');
    }

    function runGlobalSearch() {
      const query = document.getElementById('globalSearchInput').value;
      const results = document.getElementById('globalSearchResults');
      const status = document.getElementById('globalSearchStatus');
      const searchFlip = window.spMotion
        ? window.spMotion.captureListFlip(results, '[data-search-tab-id]', 'data-search-tab-id')
        : null;
      results.replaceChildren();
      let total = 0, files = 0;
      if (query.trim()) {
        const regex = new RegExp(literalSearchPattern(query), appState.globalSearchCase ? 'g' : 'gi');
        for (const tab of appState.tabs) {
          const tmpl = document.createElement('template');
          tmpl.innerHTML = tab.html || '';
          const hits = collectSearchMatches(tmpl.content, regex);
          if (!hits.length) continue;
          total += hits.length;
          files++;
          const group = document.createElement('div');
          group.dataset.searchTabId = tab.id;
          group.className = 'border-b border-slate-200/80 dark:border-zinc-800';
          const heading = document.createElement('div');
          heading.className = 'px-3 py-1.5 bg-slate-50 dark:bg-zinc-900 text-[11px] font-semibold';
          heading.textContent = `${tab.title || t('Sin título.md', 'Untitled.md')} · ${searchMatchCount(hits.length)}`;
          group.append(heading);
          hits.forEach((hit, idx) => {
            const button = document.createElement('button');
            button.type = 'button';
            button.className = 'w-full px-3 py-1.5 text-left hover:bg-sky-50 dark:hover:bg-zinc-800 flex items-baseline gap-2.5';
            const label = document.createElement('span');
            label.className = 'text-[10px] text-slate-400 shrink-0';
            label.textContent = `${t('Lín', 'Line')} ${hit.lineIndex + 1}`;
            const snippet = document.createElement('span');
            snippet.className = 'truncate';
            const mark = document.createElement('mark');
            mark.textContent = hit.line.slice(hit.start, hit.end);
            snippet.append(hit.line.slice(Math.max(0, hit.start - 55), hit.start), mark, hit.line.slice(hit.end, hit.end + 80));
            button.append(label, snippet);
            button.onclick = () => jumpToGlobalSearchMatch(tab.id, query, idx);
            group.append(button);
          });
          results.append(group);
        }
        if (total > 0 && searchFlip && window.spMotion) {
          window.spMotion.playListFlip(searchFlip, results, '[data-search-tab-id]', 'data-search-tab-id', { allowInitialInsert: true, enterY: 4 });
        }
      }
      if (!total) {
        const empty = document.createElement('div');
        empty.className = 'h-full flex items-center justify-center text-slate-400 text-xs';
        empty.textContent = query.trim()
          ? t(`Sin coincidencias para “${query}”.`, `No matches for “${query}”.`)
          : t('Ingresá un término para buscar en todas las pestañas.', 'Enter a search term to search all open tabs.');
        results.append(empty);
      }
      status.textContent = query.trim()
        ? `${searchMatchCount(total)} ${t('en', 'in')} ${files} ${t('archivo', 'file')}${files === 1 ? '' : 's'}`
        : `${appState.tabs.length} ${t('pestaña', 'tab')}${appState.tabs.length === 1 ? '' : 's'}`;
    }

    function jumpToGlobalSearchMatch(tabId, query, index) {
      if (!appState.tabs.some(tab => tab.id === tabId)) {
        runGlobalSearch();
        showToast(t('Esa pestaña ya no está abierta', 'That tab is no longer open'));
        return;
      }
      closeGlobalSearchModal();
      switchTab(tabId);
      if (appState.findUseRegex) toggleFindOption('regex');
      if (appState.findCaseSensitive !== appState.globalSearchCase) toggleFindOption('case');
      document.getElementById('findInput').value = query;
      toggleFindReplaceBar(true, false);
      selectFindMatch(index, true);
    }

    function downloadAllTabsBackup() {
      purgeExpiredTrash();
      const payload = JSON.stringify({
        exportedAt: new Date().toISOString(),
        ...getSessionSnapshot(),
        tabs: portableNotes(appState.tabs),
        trash: portableNotes(appState.trash)
      }, null, 2);
      const blob = new Blob([payload], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'sesion_bloc_de_notas.json';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      showToast('⬇ Backup de pestañas descargado');
    }

    // ==========================================
    // FIND & REPLACE ENGINE (ACCESSIBLE ONLY VIA CTRL+F)
    // ==========================================
    let findMatchRanges = [];
    let findCurrentIdx = -1;

    function clearLiveFindHighlights() {
      if (typeof CSS !== 'undefined' && CSS.highlights) {
        CSS.highlights.delete('find-all');
        CSS.highlights.delete('find-current');
      }
      document.querySelectorAll('.diagram-shape.shape-find-match').forEach(el => {
        el.classList.remove('shape-find-match');
      });
      document.querySelectorAll('.math-widget.math-find-current').forEach(el => el.classList.remove('math-find-current'));
    }

    function toggleReplaceSection(forceOpen) {
      const row = document.getElementById('replaceRowContainer');
      const btn = document.getElementById('btnToggleReplaceRow');
      if (!row) return;
      const open = typeof forceOpen === 'boolean' ? forceOpen : row.classList.contains('hidden');
      row.classList.toggle('hidden', !open);
      if (btn) {
        btn.classList.toggle('bg-white', open);
        btn.classList.toggle('dark:bg-zinc-700', open);
        btn.classList.toggle('text-sky-600', open);
        btn.classList.toggle('dark:text-sky-400', open);
      }
      if (open) {
        const rep = document.getElementById('replaceInput');
        if (rep) rep.focus();
      }
    }

    function syncDiagramStateForDomNode(domNode) {
      if (!domNode) return;
      const el = domNode.nodeType === 3 ? domNode.parentElement : domNode;
      if (!el) return;
      const shapeEl = el.closest('.diagram-shape');
      const widget = el.closest('.diagram-widget');
      if (shapeEl && widget) {
        const shapeId = shapeEl.getAttribute('data-shape-id');
        const textEl = shapeEl.querySelector('.diagram-shape-text');
        if (shapeId && textEl) {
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

    function toggleFindReplaceBar(forceOpen, openReplace) {
      const bar = document.getElementById('findReplaceBar');
      if (!bar) return;
      const shouldOpen = typeof forceOpen === 'boolean' ? forceOpen : bar.classList.contains('hidden');
      bar.classList.toggle('hidden', !shouldOpen);
      if (shouldOpen) {
        if (typeof openReplace === 'boolean') toggleReplaceSection(openReplace);
        const input = document.getElementById('findInput');
        if (input) {
          input.focus();
          input.select();
          runFindPreview();
        }
      } else {
        clearLiveFindHighlights();
        findMatchRanges = [];
        findCurrentIdx = -1;
      }
    }

    function toggleFindOption(opt) {
      if (opt === 'case') {
        appState.findCaseSensitive = !appState.findCaseSensitive;
        const btn = document.getElementById('btnToggleCase');
        btn.className = appState.findCaseSensitive
          ? 'px-1 py-0.5 rounded text-[10px] font-bold bg-slate-700 dark:bg-zinc-200 text-white dark:text-zinc-900 shrink-0'
          : 'px-1 py-0.5 rounded text-[10px] font-bold border border-transparent text-slate-500 hover:bg-slate-200/70 dark:hover:bg-zinc-800 shrink-0';
      } else if (opt === 'regex') {
        appState.findUseRegex = !appState.findUseRegex;
        const btn = document.getElementById('btnToggleRegex');
        btn.className = appState.findUseRegex
          ? 'px-1 py-0.5 rounded text-[10px] font-bold bg-slate-700 dark:bg-zinc-200 text-white dark:text-zinc-900 shrink-0'
          : 'px-1 py-0.5 rounded text-[10px] font-bold border border-transparent text-slate-500 hover:bg-slate-200/70 dark:hover:bg-zinc-800 shrink-0';
      }
      runFindPreview();
    }

    function readQuantifierRepeat(pattern, pos) {
      const ch = pattern[pos];
      if (ch === '+' || ch === '*') return { repeated: true, next: pos + 1 + (pattern[pos + 1] === '?' ? 1 : 0) };
      if (ch === '{') {
        const m = pattern.slice(pos).match(/^\{(\d+)(,(\d*))?\}/);
        if (m) {
          const min = Number(m[1]);
          const hasComma = Boolean(m[2]);
          const max = m[3] ? Number(m[3]) : (hasComma ? Infinity : min);
          if (max >= 2 || hasComma) {
            return { repeated: true, next: pos + m[0].length + (pattern[pos + m[0].length] === '?' ? 1 : 0) };
          }
        }
      }
      return { repeated: false, next: pos };
    }

    function hasCatastrophicBacktracking(pattern) {
      const stack = [];
      let inClass = false;
      for (let i = 0; i < pattern.length; i++) {
        const ch = pattern[i];
        if (ch === '\\') { i++; continue; }
        if (inClass) {
          if (ch === ']') inClass = false;
          continue;
        }
        if (ch === '[') { inClass = true; continue; }
        if (ch === '(') {
          let next = i + 1;
          if (pattern[next] === '?' && (pattern[next + 1] === ':' || pattern[next + 1] === '=' || pattern[next + 1] === '!')) {
            next += 2;
          }
          stack.push({ hasRepeat: false, hasAlt: false, altHasRepeat: false, hasOverlapAlt: false, start: next });
          i = next - 1;
          continue;
        }
        if (ch === '|') {
          if (stack.length) {
            const top = stack[stack.length - 1];
            top.hasAlt = true;
            top.hasOverlapAlt = true;
          }
          continue;
        }
        if (ch === ')') {
          const group = stack.pop();
          if (!group) continue;
          const q = readQuantifierRepeat(pattern, i + 1);
          if (q.repeated) {
            if (group.hasRepeat || group.hasAlt) return true;
            if (stack.length) stack[stack.length - 1].hasRepeat = true;
          } else if (group.hasRepeat && stack.length) {
            stack[stack.length - 1].hasRepeat = true;
          }
          continue;
        }
        const q = readQuantifierRepeat(pattern, i);
        if (q.repeated && stack.length) {
          stack[stack.length - 1].hasRepeat = true;
        }
      }
      return false;
    }

    function buildSearchRegex(query, globalFlag) {
      if (!query) return null;
      const flags = (globalFlag ? 'g' : '') + (appState.findCaseSensitive ? '' : 'i');
      try {
        if (appState.findUseRegex && hasCatastrophicBacktracking(query)) return null;
        const pattern = appState.findUseRegex ? query : query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        return new RegExp(pattern, flags);
      } catch (e) {
        return null;
      }
    }

    function findDomRange(match) {
      const r = document.createRange();
      const first = match.parts[0], last = match.parts[match.parts.length - 1];
      r.setStart(first.node, first.start);
      r.setEnd(last.node, last.end);
      return r;
    }

    function selectFindMatch(index, scroll = false) {
      clearLiveFindHighlights();
      const count = findMatchRanges.length;
      findCurrentIdx = count ? Math.min(count - 1, Math.max(0, index)) : -1;
      document.getElementById('findMatchCounter').textContent = count ? `${findCurrentIdx + 1}/${count}` : '0/0';
      const checked = count && findMatchRanges.every(matchIsHighlighted);
      document.getElementById('checkFindMultiHl').textContent = checked ? '✓' : '';
      if (!count) return;
      const current = findMatchRanges[findCurrentIdx];
      const first = current.parts[0].node;
      const el = first.nodeType === Node.ELEMENT_NODE ? first : first.parentElement;
      el.closest('.diagram-shape')?.classList.add('shape-find-match');
      el.closest('.math-widget')?.classList.add('math-find-current');
      if (typeof Highlight !== 'undefined' && CSS.highlights) {
        const all = new Highlight();
        for (const match of findMatchRanges) all.add(findDomRange(match));
        CSS.highlights.set('find-all', all);
        CSS.highlights.set('find-current', new Highlight(findDomRange(current)));
      }
      if (scroll) el.scrollIntoView({block: 'center', behavior: 'smooth'});
    }

    function runFindPreview(index = 0) {
      const query = document.getElementById('findInput').value;
      const regex = buildSearchRegex(query, true);
      findMatchRanges = collectSearchMatches(getActiveEditor(), regex);
      selectFindMatch(index);
      if (query && (!regex || lastSearchTimedOut)) document.getElementById('findMatchCounter').textContent = 'Err';
    }

    function findNextMatch() {
      if (findMatchRanges.length) selectFindMatch((findCurrentIdx + 1) % findMatchRanges.length, true);
    }

    function findPrevMatch() {
      const count = findMatchRanges.length;
      if (count) selectFindMatch((findCurrentIdx - 1 + count) % count, true);
    }

    function matchIsHighlighted(match) {
      return match.start < match.end && match.parts.every(part => getEnclosingHighlightElement(part.node, getActiveEditor()));
    }

    function toggleHighlightPart(part, remove) {
      const {node, start, end} = part;
      const mark = getEnclosingHighlightElement(node, getActiveEditor());
      if (!!mark !== remove) return;
      const range = document.createRange();
      if (!remove) {
        range.setStart(node, start);
        range.setEnd(node, end);
        const span = document.createElement('span');
        span.className = 'hl-yellow';
        range.surroundContents(span);
        return;
      }
      // Retain the formatting and the highlight on either side of the exact match.
      if (end < node.length) node.splitText(end);
      const selected = start ? node.splitText(start) : node;
      range.selectNodeContents(mark);
      range.setStartAfter(selected);
      const right = mark.cloneNode(false);
      right.append(range.extractContents());
      range.selectNodeContents(mark);
      range.setStartBefore(selected);
      const plain = mark.tagName === 'MARK' ? document.createElement('span') : mark.cloneNode(false);
      plain.classList.remove('hl-yellow');
      plain.style.backgroundColor = '';
      if (plain.style.color === 'rgb(15, 23, 42)') plain.style.color = '';
      plain.append(range.extractContents());
      const middle = plain.tagName === 'SPAN' && !plain.className && !plain.style.cssText
        ? Array.from(plain.childNodes) : [plain];
      mark.after(...middle, ...(right.textContent ? [right] : []));
      if (!mark.textContent) mark.remove();
    }

    function saveCodeFindMarks(widget) {
      const pre = widget.querySelector('.code-highlight-layer, .math-search-layer');
      const walker = document.createTreeWalker(pre, NodeFilter.SHOW_TEXT);
      const ranges = [];
      let node, offset = 0;
      while ((node = walker.nextNode())) {
        if (node.length && getEnclosingHighlightElement(node, pre)) ranges.push([offset, offset + node.length]);
        offset += node.length;
      }
      if (ranges.length) widget.setAttribute('data-search-marks', JSON.stringify(ranges));
      else widget.removeAttribute('data-search-marks');
    }

    function restoreCodeFindMarks(widget) {
      const raw = widget.getAttribute('data-search-marks');
      if (!raw) return;
      let ranges;
      try { ranges = JSON.parse(raw); } catch { return; }
      if (!Array.isArray(ranges)) return;
      const pre = widget.querySelector('.code-highlight-layer, .math-search-layer');
      const walker = document.createTreeWalker(pre, NodeFilter.SHOW_TEXT);
      let node, offset = 0;
      const parts = [];
      while ((node = walker.nextNode())) {
        for (const pair of ranges) {
          if (!Array.isArray(pair) || !pair.every(Number.isInteger)) continue;
          const start = Math.max(0, pair[0] - offset), end = Math.min(node.length, pair[1] - offset);
          if (start < end) parts.push({node, start, end});
        }
        offset += node.length;
      }
      for (const part of parts.reverse()) toggleHighlightPart(part, false);
    }

    function syncSearchWidgets(widgets, replaced) {
      for (const widget of widgets) {
        if (widget.matches('.table-widget')) saveTableStateFromDOM(widget);
        else if (widget.matches('.diagram-widget')) {
          for (const shape of widget.querySelectorAll('.diagram-shape')) syncDiagramStateForDomNode(shape);
        } else if (widget.matches('.math-widget')) {
          saveCodeFindMarks(widget);
          if (replaced) {
            const input = widget.querySelector('textarea');
            input.value = widget.querySelector('.math-search-layer').textContent;
            handleMathWidgetInput(widget.getAttribute('data-math-id'), input);
          }
        } else {
          saveCodeFindMarks(widget);
          if (!replaced) continue;
          const marks = widget.getAttribute('data-search-marks');
          const source = widget.querySelector('.code-highlight-layer').textContent;
          const ta = widget.querySelector('textarea');
          ta.value = source.endsWith('\n') ? source.slice(0, -1) : source;
          handleCodeWidgetInput(widget.getAttribute('data-code-id'), ta);
          if (marks) { widget.setAttribute('data-search-marks', marks); restoreCodeFindMarks(widget); }
        }
      }
    }

    function toggleFindHighlight(all) {
      const index = findCurrentIdx;
      const selected = all ? findMatchRanges : findMatchRanges.slice(index, index + 1);
      const matches = selected.filter(match => match.start < match.end);
      if (!matches.length) { showToast(t('No hay texto para resaltar', 'No text to highlight')); return; }
      const remove = matches.every(matchIsHighlighted);
      const affected = new Set();
      for (const match of [...matches].reverse()) {
        for (const part of [...match.parts].reverse()) {
          const widget = part.node.parentElement.closest('.table-widget, .diagram-widget, .code-widget, .math-widget');
          if (widget) affected.add(widget);
          toggleHighlightPart(part, remove);
        }
      }
      syncSearchWidgets(affected, false);
      handleLiveSheetInput();
      scheduleHistorySnapshot(getActiveTab().id, true);
      runFindPreview(index);
      showToast(remove ? t('Resaltado quitado', 'Highlight removed') : t('Resaltado aplicado', 'Highlight applied'));
    }

    function highlightCurrentFindMatch() { toggleFindHighlight(false); }
    function highlightAllFindMatches() { toggleFindHighlight(true); }

    function openShortcutsGuideModal(sectionId) {
      closeAllMenus();
      const modal = document.getElementById('shortcutsGuideModal');
      if (!modal) return;
      modal.classList.remove('hidden');
      if (sectionId) {
        const sec = document.getElementById(sectionId);
        if (sec) setTimeout(() => sec.scrollIntoView({ behavior: 'smooth', block: 'start' }), 30);
      }
    }

    function closeShortcutsGuideModal() {
      const modal = document.getElementById('shortcutsGuideModal');
      if (modal) modal.classList.add('hidden');
    }

    function replaceFindMatches(all) {
      const query = document.getElementById('findInput').value;
      const replacement = document.getElementById('replaceInput').value;
      const previous = findCurrentIdx;
      runFindPreview(previous);
      if (!findMatchRanges.length) { showToast(t('No hay coincidencias', 'No matches')); return; }
      const regex = buildSearchRegex(query, false);
      const sticky = new RegExp(regex.source, regex.flags + 'y');
      const isMentionChipMatch = match => match.parts.some(part => {
        const host = part.node.nodeType === Node.ELEMENT_NODE ? part.node : part.node.parentElement;
        return Boolean(host?.closest?.('.tab-mention-chip'));
      });
      const rawMatches = all ? findMatchRanges : [findMatchRanges[findCurrentIdx]];
      const matches = rawMatches.filter(m => !isMentionChipMatch(m));
      if (!matches.length) {
        showToast(t('Las menciones @pestaña no se pueden reemplazar como texto', 'Tab @mentions cannot be replaced as plain text'));
        return;
      }
      const affected = new Set();
      let nextOffset = 0;
      for (const match of [...matches].reverse()) {
        let text = replacement;
        if (appState.findUseRegex) {
          sticky.lastIndex = match.start;
          const updated = match.line.replace(sticky, replacement);
          text = updated.slice(match.start, updated.length - (match.line.length - match.end));
        }
        nextOffset = match.start + text.length;
        match.parts.forEach((part, index) => {
          const host = part.node.nodeType === Node.ELEMENT_NODE ? part.node : part.node.parentElement;
          const widget = host.closest('.table-widget, .diagram-widget, .code-widget, .math-widget');
          if (widget) affected.add(widget);
          if (part.node.nodeType === Node.TEXT_NODE) {
            part.node.replaceData(part.start, part.end - part.start, index ? '' : text);
          } else if (text) {
            const range = findDomRange(match);
            range.insertNode(document.createTextNode(text));
          }
        });
      }
      syncSearchWidgets(affected, true);
      handleLiveSheetInput();
      scheduleHistorySnapshot(getActiveTab().id, true);
      runFindPreview(previous);
      if (!all && findMatchRanges.length) {
        const next = findMatchRanges.findIndex(m => m.lineIndex > matches[0].lineIndex || (m.lineIndex === matches[0].lineIndex && m.start >= nextOffset));
        selectFindMatch(next < 0 ? 0 : next);
      }
      showToast(`${searchMatchCount(matches.length)} ${t(matches.length === 1 ? 'reemplazada' : 'reemplazadas', 'replaced')}`);
    }

    function replaceNextMatch() { replaceFindMatches(false); }
    function replaceAllMatches() { replaceFindMatches(true); }

    // ==========================================
    // THEME (INSIDE VER MENU) & SHORTCUTS
    // ==========================================
    function applyTheme() {
      const root = document.documentElement;
      root.classList.toggle('dark', Boolean(appState.darkMode));
      root.classList.add('theme-modern');
      syncDesktopTitleBarOverlay();

      const checkDark = document.getElementById('menuCheckDarkMode');
      if (checkDark) checkDark.textContent = appState.darkMode ? '✓' : '';
      window.simplePadDesktop?.syncUiPrefs?.({ darkMode: Boolean(appState.darkMode), lang: appState.lang || 'es' });
    }

    function syncDesktopTitleBarOverlay() {
      if (!window.simplePadDesktop || !window.simplePadDesktop.isDesktop) return;
      document.documentElement.classList.add('is-desktop');
      if (typeof window.simplePadDesktop.setTitleBarTheme === 'function') {
        const isDark = Boolean(appState.darkMode);
        const color = isDark ? '#111114' : '#ececef';
        const symbolColor = isDark ? '#f4f4f5' : '#18181b';
        window.simplePadDesktop.setTitleBarTheme({ color, symbolColor });
      }
    }

    function toggleTheme() {
      appState.darkMode = !appState.darkMode;
      if (window.spMotion && typeof window.spMotion.runThemeTransition === 'function') {
        window.spMotion.runThemeTransition(applyTheme);
      } else {
        applyTheme();
      }
      saveTabsToStorage();
      showToast(appState.darkMode ? t('🌙 Modo oscuro activado', '🌙 Dark mode enabled') : t('☀️ Modo claro activado', '☀️ Light mode enabled'));
    }

    let toastTimer = null;
    function showToast(text) {
      const el = document.getElementById('notepadToast');
      const span = document.getElementById('notepadToastText');
      if (!el || !span) return;
      span.textContent = text;
      el.classList.remove('hidden');
      if (toastTimer) clearTimeout(toastTimer);
      toastTimer = setTimeout(() => el.classList.add('hidden'), 2200);
    }

    function renderAll() {
      selectEditingPane(false);
      renderTabsStrip();
      renderActiveSheet();
      renderSplitPane();
    }

    function hasBlockingModalForTabShortcuts() {
      for (const id of ['trashModal', 'globalSearchModal', 'shortcutsGuideModal', 'scienceCommandsModal', 'renameTabModal']) {
        const el = document.getElementById(id);
        if (el && !el.classList.contains('hidden')) return true;
      }
      return Boolean(document.activeElement && document.activeElement.classList && document.activeElement.classList.contains('inline-tab-rename-input'));
    }

    window.addEventListener('keydown', function(e) {
      if (e.target.closest?.('dialog[open]')) return;
      // Unified Undo / Redo (Ctrl+Z / Ctrl+Y / Ctrl+Shift+Z) across text, tables, diagrams, and code blocks
      if ((e.ctrlKey || e.metaKey) && !e.altKey) {
        const k = e.key.toLowerCase();
        const activeEl = document.activeElement;
        const inModalInput = activeEl && (activeEl.tagName === 'INPUT' || activeEl.tagName === 'TEXTAREA') && !activeEl.closest('#liveSheetEditor, #splitSheetEditor');
        if (!inModalInput) {
          if (k === 'z' && !e.shiftKey) {
            e.preventDefault();
            undoEdit();
            return;
          }
          if (k === 'y' || (k === 'z' && e.shiftKey)) {
            e.preventDefault();
            redoEdit();
            return;
          }
        }
      }
      if (!hasBlockingModalForTabShortcuts()) {
        const kTab = e.key.toLowerCase();
        if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && (kTab === 't' || kTab === 'n')) {
          e.preventDefault();
          createNewTab();
          return;
        }
        if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && (kTab === 'w' || e.key === 'F4')) {
          e.preventDefault();
          closeActiveTab();
          return;
        }
        if (e.shiftKey && ((((e.ctrlKey || e.metaKey) && !e.altKey) && kTab === 't') || (e.altKey && !e.ctrlKey && !e.metaKey && kTab === 'w'))) {
          e.preventDefault();
          reopenLastClosedTab();
          return;
        }
        if ((e.ctrlKey || e.metaKey) && !e.altKey && (e.key === 'Tab' || e.key === 'PageDown' || e.key === 'PageUp')) {
          e.preventDefault();
          cycleActiveTab((e.key === 'PageUp' || (e.key === 'Tab' && e.shiftKey)) ? -1 : 1);
          return;
        }
      }
      if (appState.activeDiagramId) {
        const activeEl = document.activeElement;
        const isTypingInInput = activeEl && (activeEl.tagName === 'INPUT' || activeEl.tagName === 'TEXTAREA' || activeEl.getAttribute('contenteditable') === 'true');
        if (!isTypingInInput) {
          const keyLow = e.key.toLowerCase();
          if (e.key === 'Delete' || e.key === 'Backspace') {
            e.preventDefault();
            if (e.repeat) return;
            deleteSelectedInDiagram(appState.activeDiagramId);
            return;
          }
          if ((e.ctrlKey || e.metaKey) && keyLow === 'c') {
            e.preventDefault();
            copySelectedInDiagram(appState.activeDiagramId);
            return;
          }
          if ((e.ctrlKey || e.metaKey) && keyLow === 'x') {
            e.preventDefault();
            cutSelectedInDiagram(appState.activeDiagramId);
            return;
          }
          if ((e.ctrlKey || e.metaKey) && keyLow === 'v') {
            if (appState.copiedDiagramItem || appState.copiedWidget) {
              e.preventDefault();
              pasteInDiagram(appState.activeDiagramId);
              return;
            }
          }
        }
      }

      if (appState.activeDiagramId && e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
        const rt = getDiagramRuntime(appState.activeDiagramId);
        const activeEl = document.activeElement;
        const isTypingInInput = activeEl && (activeEl.tagName === 'INPUT' || activeEl.tagName === 'TEXTAREA' || activeEl.getAttribute('contenteditable') === 'true');
        if (rt && rt.selectedShapeId && !rt.editingShapeId && !isTypingInInput) {
          enterShapeTextEditing(appState.activeDiagramId, rt.selectedShapeId);
          return;
        }
      }

      if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 'u') {
        const ae = document.activeElement;
        if (ae && (ae.id === 'liveSheetEditor' || ae.id === 'splitSheetEditor' || ae.closest('#liveSheetEditor, #splitSheetEditor, .diagram-shape-text'))) {
          e.preventDefault();
          applyDirectFormat('underline');
          return;
        }
      }
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'f') {
        e.preventDefault();
        openGlobalSearchModal();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f') {
        e.preventDefault();
        toggleFindReplaceBar(true, false);
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'h') {
        e.preventDefault();
        toggleFindReplaceBar(true, true);
      } else if (e.altKey && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        toggleSplitView();
      } else if (e.key === 'F1') {
        e.preventDefault();
        openShortcutsGuideModal();
      } else if (e.key === 'Escape') {
        closeGlobalSearchModal();
        closeShortcutsGuideModal();
        closeTrashModal();
        closeRenameTabModal();
        closeCommandPalette();
        closeWordAutocomplete();
        closeScienceAutocomplete();
        closeTabContextMenu();
        closeDiagramContextMenu();
        closeTokenCalculator();
        closeScienceCommandsModal();
        const bar = document.getElementById('findReplaceBar');
        if (bar && !bar.classList.contains('hidden')) {
          toggleFindReplaceBar(false);
        }
        closeAllMenus();
      } else if (e.altKey && !e.shiftKey && !e.ctrlKey && !e.metaKey && e.key.toLowerCase() === 'n') {
        if (hasBlockingModalForTabShortcuts()) return;
        e.preventDefault();
        createNewTab();
      } else if (e.altKey && !e.shiftKey && !e.ctrlKey && !e.metaKey && e.key.toLowerCase() === 'w') {
        if (hasBlockingModalForTabShortcuts()) return;
        e.preventDefault();
        closeActiveTab();
      } else if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 's') {
        e.preventDefault();
        quickSaveActiveTab();
      } else if (e.altKey && !e.shiftKey && !e.ctrlKey && !e.metaKey && e.key.toLowerCase() === 's') {
        e.preventDefault();
        downloadActiveTab('md');
      } else if (e.altKey && e.key.toLowerCase() === 'o') {
        e.preventDefault();
        triggerOpenFile();
      } else if (e.altKey && !e.shiftKey && e.key.toLowerCase() === 't') {
        e.preventDefault();
        toggleTheme();
      } else if (e.altKey && !e.ctrlKey && !e.metaKey && (e.key === '+' || e.key === '=' || e.code === 'NumpadAdd')) {
        e.preventDefault();
        changeZoom(10);
      } else if (e.altKey && !e.ctrlKey && !e.metaKey && (e.key === '-' || e.key === '_' || e.code === 'NumpadSubtract')) {
        e.preventDefault();
        changeZoom(-10);
      } else if (e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey && ['a', 'e', 'f', 'r', 'v'].includes(e.key.toLowerCase())) {
        const k = e.key.toLowerCase();
        const isEn = typeof appState !== 'undefined' && appState.lang === 'en';
        const menuMap = isEn
          ? { f: 'menuArchivo', e: 'menuEdicion', r: 'menuFormato', v: 'menuVer' }
          : { a: 'menuArchivo', e: 'menuEdicion', f: 'menuFormato', v: 'menuVer' };
        if (menuMap[k]) {
          e.preventDefault();
          toggleMenu(menuMap[k]);
        }
      }
    });

    window.addEventListener('click', function(e) {
      const findBar = document.getElementById('findReplaceBar');
      if (findBar && !findBar.classList.contains('hidden')) {
        if (e.target.closest('#liveSheetEditor') || e.target.closest('#splitSheetEditor')) {
          toggleFindReplaceBar(false);
        }
      }
      if (!e.target.closest('#tokenCalculatorPopover') && !e.target.closest('#statusTokenCount')) {
        closeTokenCalculator();
      }
      if (!e.target.closest('.menu-trigger') && !e.target.closest('.dropdown-panel') && !e.target.closest('.widget-dropdown-wrap')) {
        closeAllMenus();
      }
      if (!e.target.closest('.diagram-dropdown-container')) {
        Object.keys(diagramRuntime).forEach(key => {
          if (diagramRuntime[key]?.openDropdown) {
            diagramRuntime[key].openDropdown = null;
            const sep = key.indexOf(':');
            const pane = sep > 0 ? key.slice(0, sep) : null;
            const did = sep > 0 ? key.slice(sep + 1) : key;
            const w = getDiagramWidgetById(did, pane);
            if (w) mountDiagramWidget(w);
          }
        });
      }
      if (!e.target.closest('.diagram-widget, #diagramContextMenu, nav')) {
        setActiveDiagramFocus(null);
      }
    });

    // Capture-phase listeners so context menus close reliably even when widgets call stopPropagation() or when scrolling
    window.addEventListener('mousedown', function(e) {
      const diagMenu = document.getElementById('diagramContextMenu');
      if (diagMenu && !diagMenu.classList.contains('hidden') && !e.target.closest('#diagramContextMenu')) {
        closeDiagramContextMenu();
      }
      const tabMenu = document.getElementById('tabContextMenu');
      if (tabMenu && !tabMenu.classList.contains('hidden') && !e.target.closest('#tabContextMenu')) {
        closeTabContextMenu();
      }
      const cmdPop = document.getElementById('commandPalettePopup');
      if (cmdPop && !cmdPop.classList.contains('hidden') && !e.target.closest('#commandPalettePopup')) {
        closeCommandPalette();
      }
      const wordPop = document.getElementById('wordAutocompletePopup');
      if (wordPop && !wordPop.classList.contains('hidden') && !e.target.closest('#wordAutocompletePopup')) {
        closeWordAutocomplete();
      }
    }, true);

    window.addEventListener('contextmenu', function(e) {
      if (!e.target.closest('.diagram-canvas')) {
        closeDiagramContextMenu();
      }
    }, true);

    window.addEventListener('resize', function() {
      closeDiagramContextMenu();
      closeTabContextMenu();
    });

    window.addEventListener('scroll', function(e) {
      const t = e && e.target;
      if (t && t.nodeType === 1 && t.closest && (
        t.closest('#commandPalettePopup') ||
        t.closest('#wordAutocompletePopup') ||
        t.closest('#scienceAutocompletePopup') ||
        t.closest('.widget-dropdown-menu')
      )) {
        return;
      }
      closeDiagramContextMenu();
      closeTabContextMenu();
      closeCommandPalette();
      closeWordAutocomplete();
      closeScienceAutocomplete();
    }, true);

    function syncDesktopWindowControls(isMaximized = Boolean(window.__simplePadMaximized)) {
      const maximized = Boolean(isMaximized);
      window.__simplePadMaximized = maximized;
      const isEn = typeof appState === 'object' && appState.lang === 'en';
      const minBtn = document.querySelector('.win-ctrl-min');
      if (minBtn) {
        minBtn.title = isEn ? 'Minimize' : 'Minimizar';
        minBtn.setAttribute('aria-label', 'Minimize');
      }
      const closeBtn = document.querySelector('.win-ctrl-close');
      if (closeBtn) {
        closeBtn.title = isEn ? 'Close' : 'Cerrar';
        closeBtn.setAttribute('aria-label', 'Close');
      }
      const maxBtn = document.getElementById('desktopMaximizeBtn') || document.querySelector('.win-ctrl-max');
      if (!maxBtn) return;
      maxBtn.dataset.maximized = maximized ? 'true' : 'false';
      maxBtn.title = maximized ? (isEn ? 'Restore' : 'Restaurar') : (isEn ? 'Maximize' : 'Maximizar');
      maxBtn.setAttribute('aria-label', maximized ? 'Restore' : 'Maximize');
      maxBtn.innerHTML = maximized
        ? '<svg class="w-2.5 h-2.5" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.25"><path d="M3.5 3.5V1.8h6.7v6.7H8.5"></path><rect x="1.8" y="3.5" width="6.7" height="6.7"></rect></svg>'
        : '<svg class="w-2.5 h-2.5" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.3"><rect x="2" y="2" width="8" height="8"></rect></svg>';
    }

    let splashHideTimer = null;
    let splashDelayTimer = null;

    function clearSplashTimers() {
      if (splashHideTimer !== null) {
        clearTimeout(splashHideTimer);
        splashHideTimer = null;
      }
      if (splashDelayTimer !== null) {
        clearTimeout(splashDelayTimer);
        splashDelayTimer = null;
      }
    }

    function updateLoadingSplash({ progress, status } = {}) {
      const bar = document.getElementById('appLoadingBar');
      const statusEl = document.getElementById('appLoadingStatus');
      if (bar && Number.isFinite(progress)) {
        const clamped = Math.max(0, Math.min(100, progress));
        bar.style.width = clamped + '%';
      }
      if (statusEl && typeof status === 'string') {
        statusEl.textContent = status;
      }
    }

    function showLoadingSplash({ progress = 28, status } = {}) {
      clearSplashTimers();
      const splash = document.getElementById('appLoadingSplash');
      if (!splash) return;
      splash.hidden = false;
      splash.removeAttribute('aria-hidden');
      splash.setAttribute('aria-busy', 'true');
      splash.classList.remove('is-leaving');
      splash.dataset.state = 'loading';
      const defaultStatus = (typeof appState === 'object' && appState.lang === 'en')
        ? 'Preparing notes…'
        : 'Preparando notas…';
      updateLoadingSplash({ progress, status: status || defaultStatus });
    }

    function dismissLoadingSplash({ immediate = false } = {}) {
      clearSplashTimers();
      const splash = document.getElementById('appLoadingSplash');
      if (!splash) return;
      const readyLabel = (typeof t === 'function') ? t('Listo', 'Ready') : 'Listo';
      updateLoadingSplash({ progress: 100, status: readyLabel });
      splash.dataset.booted = 'true';

      const finishHide = () => {
        splashHideTimer = null;
        splash.hidden = true;
        splash.setAttribute('aria-hidden', 'true');
        splash.setAttribute('aria-busy', 'false');
        splash.dataset.state = 'hidden';
      };

      const startLeave = () => {
        splashDelayTimer = null;
        splash.classList.add('is-leaving');
        splash.dataset.state = 'leaving';
        splash.setAttribute('aria-busy', 'false');
        if (immediate) {
          finishHide();
        } else {
          splashHideTimer = setTimeout(finishHide, 185);
        }
      };

      const reducedMotion = Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
      if (immediate || reducedMotion) {
        startLeave();
        return;
      }
      const now = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
      const started = Number.isFinite(window.__simplePadBootStart) ? window.__simplePadBootStart : now;
      const remaining = Math.max(0, 240 - (now - started));
      if (remaining === 0) startLeave();
      else splashDelayTimer = setTimeout(startLeave, remaining);
    }

    function bootSimplePad() {
      const resolvedVersion = window.simplePadDesktop?.version ||
        document.getElementById('appVersion')?.textContent ||
        '1.3.7';
      if (window.simplePadDesktop?.version) {
        document.getElementById('appVersion').textContent = window.simplePadDesktop.version;
      }
      const splashVersionEl = document.getElementById('appLoadingVersion');
      if (splashVersionEl) splashVersionEl.textContent = 'v' + resolvedVersion;
      const splashPlatformEl = document.getElementById('appLoadingPlatform');
      if (splashPlatformEl) splashPlatformEl.textContent = window.simplePadDesktop?.isDesktop ? 'Desktop' : 'Web';
      updateLoadingSplash({ progress: 68 });
      loadSavedTabs();
      applyTheme();
      if (typeof applyLanguage === 'function') applyLanguage(appState.lang || 'es', true);
      syncDesktopWindowControls(false);
      renderAll();
      document.querySelectorAll('nav > div:first-child .menu-trigger').forEach(trigger => {
        const panel = trigger.parentElement?.querySelector('.dropdown-panel[id]');
        if (!panel) return;
        trigger.setAttribute('aria-haspopup', 'true');
        trigger.setAttribute('aria-expanded', 'false');
        trigger.addEventListener('mouseenter', () => {
          if (!panel.classList.contains('hidden')) return;
          const anyTopOpen = Boolean(document.querySelector('nav > div:first-child .dropdown-panel[id]:not(.hidden)'));
          if (anyTopOpen) toggleMenu(panel.id);
        });
      });
      if (window.simplePadDesktop?.onWindowStateChange) {
        window.simplePadDesktop.onWindowStateChange(state => {
          syncDesktopWindowControls(Boolean(state && state.isMaximized));
        });
      }
      if (window.simplePadDesktop?.getWindowState) {
        window.simplePadDesktop.getWindowState().then(state => {
          syncDesktopWindowControls(Boolean(state && state.isMaximized));
        }).catch(() => {});
      }
      if (window.simplePadDesktop?.onOpenFile) {
        window.simplePadDesktop.onOpenFile(file => {
          if (!file) return;
          if (file.error) {
            if (typeof showOpenFileError === 'function') showOpenFileError(file.error);
            return;
          }
          processOpenedFileContent(file.fileName, file.content, file.filePath);
        });
      }
      window.simplePadDesktop?.notifyBootReady?.({
        darkMode: Boolean(appState.darkMode),
        lang: appState.lang || 'es'
      });
      dismissLoadingSplash();
    }

    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', bootSimplePad, { once: true });
    } else {
      bootSimplePad();
    }
