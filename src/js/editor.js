// ==========================================
    // SINGLE LIVE SHEET & SHAPE FORMATTING ENGINE
    // ==========================================
    function getPlainTextFromEditor(editor = getActiveEditor()) {
      if (!editor) return '';
      return collectSearchLines(editor).map(line => line.text).join('\n');
    }

    function normalizeHighlightsInEditor(rootEl) {
      if (!rootEl) return;
      rootEl.querySelectorAll('mark').forEach(m => {
        const span = document.createElement('span');
        span.style.backgroundColor = '#fef08a';
        span.style.color = '#0f172a';
        while (m.firstChild) span.appendChild(m.firstChild);
        m.replaceWith(span);
      });
      rootEl.querySelectorAll('.hl-yellow, span[style], font[style]').forEach(el => {
        const bg = (el.style && el.style.backgroundColor) ? el.style.backgroundColor.trim().toLowerCase() : '';
        const fg = (el.style && el.style.color) ? el.style.color.replace(/\s+/g, '').toLowerCase() : '';
        const isTransparentBg = bg === 'transparent' || bg === 'rgba(0,0,0,0)' || bg === 'rgba(0, 0, 0, 0)' || bg === 'initial' || bg === 'inherit';
        if (isTransparentBg) {
          el.classList.remove('hl-yellow');
          el.style.backgroundColor = '';
          el.style.color = '';
        } else if (!bg && !el.classList.contains('hl-yellow') && (fg === '#0f172a' || fg === 'rgb(15,23,42)')) {
          el.style.color = '';
        } else if (el.classList.contains('hl-yellow')) {
          el.classList.remove('hl-yellow');
          el.style.backgroundColor = '#fef08a';
          el.style.color = '#0f172a';
        }
        if (el.tagName === 'SPAN' && !el.className && (!el.getAttribute('style') || !el.style.cssText.trim()) && el.attributes.length <= 1) {
          const parent = el.parentNode;
          if (parent && (!el.hasAttribute('style') || !el.style.cssText.trim())) {
            while (el.firstChild) parent.insertBefore(el.firstChild, el);
            el.remove();
          }
        }
      });
    }

    function getOrWrapActiveLineBlock(rootEl, targetNode) {
      let child = targetNode;
      while (child && child.parentNode !== rootEl && child !== rootEl) {
        child = child.parentNode;
      }
      if (!child || child === rootEl) return null;

      const blockTags = ['DIV', 'P', 'H1', 'H2', 'H3', 'UL', 'OL', 'TABLE', 'PRE', 'BLOCKQUOTE'];
      if (child.nodeType === 1 && blockTags.includes(child.tagName)) {
        return child;
      }

      let startNode = child;
      while (startNode.previousSibling) {
        const prev = startNode.previousSibling;
        if (prev.nodeType === 1 && (blockTags.includes(prev.tagName) || prev.tagName === 'BR')) break;
        startNode = prev;
      }
      let endNode = child;
      while (endNode.nextSibling) {
        const next = endNode.nextSibling;
        if (next.nodeType === 1 && (blockTags.includes(next.tagName) || next.tagName === 'BR')) break;
        endNode = next;
      }

      const wrapper = document.createElement('div');
      rootEl.insertBefore(wrapper, startNode);
      let cur = startNode;
      while (cur) {
        const next = cur === endNode ? null : cur.nextSibling;
        wrapper.appendChild(cur);
        cur = next;
      }
      if (wrapper.nextSibling && wrapper.nextSibling.nodeType === 1 && wrapper.nextSibling.tagName === 'BR') {
        wrapper.nextSibling.remove();
      }
      return wrapper;
    }

    // ==========================================
    // SLASH (/) & AT (@) INLINE COMMAND PALETTE
    // ==========================================
    function insertCurrentDateTime(kind) {
      const now = new Date();
      const pad = n => String(n).padStart(2, '0');
      const dateStr = `${pad(now.getDate())}/${pad(now.getMonth() + 1)}/${now.getFullYear()}`;
      const timeStr = `${pad(now.getHours())}:${pad(now.getMinutes())}`;
      if (kind === 'time') insertPlainTextAtCaret(timeStr);
      else if (kind === 'datetime') insertPlainTextAtCaret(`${dateStr} ${timeStr}`);
      else insertPlainTextAtCaret(dateStr);
    }

    const SLASH_COMMANDS = [
      // 1. Text formatting (short & bilingual ES + EN)
      { id: 'grande',     labelEs: 'Grande',      labelEn: 'Large',       hintEs: '/grande',     hintEn: '/large',     keywords: 'grande large big h1 tamano tamaño size',       run: () => applyDirectSizeFormat('grande') },
      { id: 'mediano',    labelEs: 'Mediano',     labelEn: 'Medium',      hintEs: '/mediano',    hintEn: '/medium',    keywords: 'mediano medium normal tamano tamaño size',     run: () => applyDirectSizeFormat('mediano') },
      { id: 'chico',      labelEs: 'Chico',       labelEn: 'Small',       hintEs: '/chico',      hintEn: '/small',     keywords: 'chico small pequeno pequeño nota size',        run: () => applyDirectSizeFormat('chico') },
      { id: 'titulo',     labelEs: 'Título',      labelEn: 'Title',       hintEs: '/titulo',     hintEn: '/title',     keywords: 'titulo título title heading h1 grande',        run: () => applyDirectSizeFormat('grande') },
      { id: 'subtitulo',  labelEs: 'Subtítulo',   labelEn: 'Subtitle',    hintEs: '/subtitulo',  hintEn: '/subtitle',  keywords: 'subtitulo subtítulo subtitle h2 mediano',      run: () => applyDirectSizeFormat('mediano') },
      { id: 'texto',      labelEs: 'Texto',       labelEn: 'Text',        hintEs: '/texto',      hintEn: '/text',      keywords: 'texto text body cuerpo chico parrafo párrafo', run: () => applyDirectSizeFormat('chico') },
      { id: 'negrita',    labelEs: 'Negrita',     labelEn: 'Bold',        hintEs: '/negrita',    hintEn: '/bold',      keywords: 'negrita bold fuerte formato',                  run: () => applyLineFormatFromSlash('bold') },
      { id: 'cursiva',    labelEs: 'Cursiva',     labelEn: 'Italic',      hintEs: '/cursiva',    hintEn: '/italic',    keywords: 'cursiva italic inclinada formato',             run: () => applyLineFormatFromSlash('italic') },
      { id: 'subrayado',  labelEs: 'Subrayado',   labelEn: 'Underline',   hintEs: '/subrayado',  hintEn: '/underline', keywords: 'subrayado underline linea formato',            run: () => applyLineFormatFromSlash('underline') },
      { id: 'tachado',    labelEs: 'Tachado',     labelEn: 'Strike',      hintEs: '/tachado',    hintEn: '/strike',    keywords: 'tachado strike strikethrough tachar',          run: () => applyLineFormatFromSlash('strike') },
      { id: 'resaltado',  labelEs: 'Resaltado',   labelEn: 'Highlight',   hintEs: '/resaltado',  hintEn: '/highlight', keywords: 'resaltado highlight mark amarillo',            run: () => applyLineFormatFromSlash('highlight') },
      // 2. Lists
      { id: 'lista',      labelEs: 'Lista',       labelEn: 'List',        hintEs: '/lista',      hintEn: '/list',      keywords: 'lista list vinetas viñetas bullets ul',        run: () => applyListType('disc') },
      { id: 'numerada',   labelEs: 'Numerada',    labelEn: 'Numbered',    hintEs: '/numerada',   hintEn: '/numbered',  keywords: 'numerada numbered lista numeros ordered ol',   run: () => applyListType('decimal') },
      // 3. Date & Time (moved to slash commands)
      { id: 'hoy',        labelEs: 'Hoy',         labelEn: 'Today',       hintEs: '/hoy',        hintEn: '/today',     keywords: 'hoy today fecha date dia día',                 run: () => insertCurrentDateTime('date') },
      { id: 'hora',       labelEs: 'Hora',        labelEn: 'Time',        hintEs: '/hora',       hintEn: '/time',      keywords: 'hora time reloj clock now ahora',              run: () => insertCurrentDateTime('time') },
      { id: 'fecha',      labelEs: 'Fecha y hora',labelEn: 'Date & time', hintEs: '/fecha',      hintEn: '/date',      keywords: 'fecha date datetime timestamp hoy hora',       run: () => insertCurrentDateTime('datetime') },
      // 4. Components
      { id: 'tabla',      labelEs: 'Tabla',       labelEn: 'Table',       hintEs: '/tabla',      hintEn: '/table',     keywords: 'tabla table filas columnas grid',              run: () => insertTableInSheet() },
      { id: 'diagrama',   labelEs: 'Pizarra',     labelEn: 'Diagram',     hintEs: '/diagrama',   hintEn: '/diagram',   keywords: 'diagrama diagram pizarra board formas draw',   run: () => insertDiagramInSheet() },
      { id: 'matematica', labelEs: 'Matemática',  labelEn: 'Math',        hintEs: '/matematica', hintEn: '/math',      keywords: 'matematica matemática math formula ecuacion',  run: () => insertMathWidgetInSheet(null, 'math') },
      { id: 'fisica',     labelEs: 'Física',      labelEn: 'Physics',     hintEs: '/fisica',     hintEn: '/physics',   keywords: 'fisica física physics vector fuerza energia',  run: () => insertMathWidgetInSheet(null, 'physics') },
      { id: 'quimica',    labelEs: 'Química',     labelEn: 'Chemistry',   hintEs: '/quimica',    hintEn: '/chemistry', keywords: 'quimica química chemistry reaccion molecula',  run: () => insertMathWidgetInSheet(null, 'chemistry') },
      { id: 'js',         labelEs: 'JavaScript',  labelEn: 'JavaScript',  hintEs: '/js',         hintEn: '/js',        keywords: 'codigo code js javascript',                    run: () => insertCodeWidgetWithLang('javascript') },
      { id: 'py',         labelEs: 'Python',      labelEn: 'Python',      hintEs: '/py',         hintEn: '/py',        keywords: 'codigo code py python',                        run: () => insertCodeWidgetWithLang('python') },
      { id: 'c',          labelEs: 'C / C++',     labelEn: 'C / C++',     hintEs: '/c',          hintEn: '/c',         keywords: 'codigo code c cpp',                            run: () => insertCodeWidgetWithLang('c') },
      { id: 'sql',        labelEs: 'SQL',         labelEn: 'SQL',         hintEs: '/sql',        hintEn: '/sql',       keywords: 'codigo code sql query db',                     run: () => insertCodeWidgetWithLang('sql') },
      { id: 'html',       labelEs: 'HTML / CSS',  labelEn: 'HTML / CSS',  hintEs: '/html',       hintEn: '/html',      keywords: 'codigo code html css web',                     run: () => insertCodeWidgetWithLang('html') },
      { id: 'json',       labelEs: 'JSON',        labelEn: 'JSON',        hintEs: '/json',       hintEn: '/json',      keywords: 'codigo code json',                             run: () => insertCodeWidgetWithLang('json') }
    ];

    function applyLineFormatFromSlash(fmtType) {
      const editor = getActiveEditor();
      if (!editor) return;
      const sel = window.getSelection();
      if (!sel || sel.rangeCount === 0) return;
      const anchor = sel.anchorNode.nodeType === Node.TEXT_NODE ? sel.anchorNode.parentElement : sel.anchorNode;
      const lineBlock = anchor.closest('li') || getOrWrapActiveLineBlock(editor, sel.anchorNode);
      if (!lineBlock || lineBlock === editor) {
        applyDirectFormat(fmtType);
        return;
      }

      const hasText = (lineBlock.innerText || '').trim().length > 0;
      if (hasText) {
        // Select the entire current line block, apply format, then collapse caret to end of the same line (zero line break)
        const r = document.createRange();
        r.selectNodeContents(lineBlock);
        const children = lineBlock.querySelector(':scope > ol, :scope > ul');
        if (children) r.setEndBefore(children);
        sel.removeAllRanges();
        sel.addRange(r);
        saveCurrentSelection();
        applyDirectFormat(fmtType);

        const endRange = document.createRange();
        endRange.selectNodeContents(lineBlock);
        endRange.collapse(false);
        sel.removeAllRanges();
        sel.addRange(endRange);
        saveCurrentSelection();
      } else {
        // Empty line: activate format directly at caret without adding any line break
        applyDirectFormat(fmtType);
      }
      const t = getActiveTab();
      if (t) scheduleHistorySnapshot(t.id, true);
    }

    let cmdPaletteState = {
      open: false,
      trigger: null,
      query: '',
      items: [],
      selectedIdx: 0,
      textNode: null,
      triggerOffset: 0,
      endOffset: 0
    };

    function closeCommandPalette() {
      cmdPaletteState.open = false;
      cmdPaletteState.items = [];
      const pop = document.getElementById('commandPalettePopup');
      if (pop) pop.classList.add('hidden');
    }

    function openMentionedTab(tabId) {
      const exists = appState.tabs.some(t => t.id === tabId);
      if (exists) {
        switchTab(tabId);
      } else {
        showToast('Esa pestaña fue cerrada (revisá la Papelera)');
      }
    }

    function getMentionItems(query) {
      const items = [];
      const tabHint = (typeof appState !== 'undefined' && appState.lang === 'en') ? 'Tab' : 'Pestaña';
      (appState.tabs || []).forEach(t => {
        items.push({
          id: 'tab:' + t.id,
          label: t.title || 'Sin título.txt',
          hint: tabHint,
          keywords: (t.title || '').toLowerCase(),
          run: () => insertTabMentionChip(t.id, t.title || 'Sin título.txt')
        });
      });

      const q = (query || '').toLowerCase();
      if (!q) return items;
      return items.filter(it => it.label.toLowerCase().includes(q) || it.keywords.includes(q) || it.hint.toLowerCase().includes(q));
    }

    function ensureSelectionInsideEditor() {
      const editor = getActiveEditor();
      if (!editor) return null;
      const sel = window.getSelection();
      if (sel && sel.rangeCount > 0 && editor.contains(sel.anchorNode)) {
        return sel;
      }
      editor.focus();
      const r = document.createRange();
      r.selectNodeContents(editor);
      r.collapse(false);
      if (sel) {
        sel.removeAllRanges();
        sel.addRange(r);
      }
      return sel;
    }

    function insertPlainTextAtCaret(text) {
      const sel = ensureSelectionInsideEditor();
      if (!sel || sel.rangeCount === 0) return;
      const r = sel.getRangeAt(0);
      r.deleteContents();
      const tn = document.createTextNode(text);
      r.insertNode(tn);
      r.setStartAfter(tn);
      r.collapse(true);
      sel.removeAllRanges();
      sel.addRange(r);
      handleLiveSheetInput();
      const t = getActiveTab();
      if (t) scheduleHistorySnapshot(t.id, true);
    }

    function insertTabMentionChip(tabId, tabTitle) {
      const sel = ensureSelectionInsideEditor();
      if (!sel || sel.rangeCount === 0) return;
      const r = sel.getRangeAt(0);
      r.deleteContents();
      const chip = document.createElement('span');
      chip.className = 'tab-mention-chip';
      chip.setAttribute('contenteditable', 'false');
      chip.setAttribute('data-target-tab-id', tabId);
      chip.setAttribute('onclick', `openMentionedTab('${tabId}')`);
      chip.title = `Ir a ${tabTitle}`;
      chip.textContent = `@${tabTitle}`;
      const space = document.createTextNode('\u00A0');
      r.insertNode(space);
      r.insertNode(chip);
      r.setStartAfter(space);
      r.collapse(true);
      sel.removeAllRanges();
      sel.addRange(r);
      handleLiveSheetInput();
      const t = getActiveTab();
      if (t) scheduleHistorySnapshot(t.id, true);
    }

    function evaluateCommandPaletteAtCaret() {
      const editor = getActiveEditor();
      const sel = window.getSelection();
      if (!editor || !sel || sel.rangeCount === 0 || !sel.isCollapsed) {
        closeCommandPalette();
      closeWordAutocomplete();
        return;
      }
      const node = sel.anchorNode;
      if (!node || node.nodeType !== 3 || !editor.contains(node)) {
        closeCommandPalette();
      closeWordAutocomplete();
        return;
      }
      if (node.parentElement && (node.parentElement.closest('.diagram-widget') || node.parentElement.closest('.code-widget') || node.parentElement.closest('.table-widget'))) {
        closeCommandPalette();
      closeWordAutocomplete();
        return;
      }

      const blocks = 'div,p,li,h1,h2,h3,h4,h5,h6,pre,blockquote';
      const line = node.parentElement.closest(blocks) || editor;
      const walker = document.createTreeWalker(line, NodeFilter.SHOW_ALL);
      walker.currentNode = node;
      const parts = [{node, length: sel.anchorOffset}];
      let textBefore = node.data.slice(0, sel.anchorOffset);
      // Inline formatting may split a word or command across several text nodes.
      while (!/\s/.test(textBefore)) {
        const prev = walker.previousNode();
        if (!prev || prev === line || prev.nodeName === 'BR') break;
        if (prev.nodeType !== Node.TEXT_NODE) continue;
        if (prev.parentElement.closest(blocks) !== line) break;
        if (prev.parentElement.closest('[contenteditable="false"]')) {
          textBefore = 'x' + textBefore;
          break;
        }
        parts.unshift({node: prev, length: prev.length});
        textBefore = prev.data + textBefore;
      }
      const match = textBefore.match(/(^|[\s\u00A0])([/@])([^\s/@]*)$/);
      if (!match) {
        closeCommandPalette();
        return;
      }

      const trigger = match[2];
      const query = match[3] || '';
      let start = textBefore.length - query.length - 1;
      const commandRange = document.createRange();
      for (const part of parts) {
        if (start < part.length) {
          commandRange.setStart(part.node, start);
          break;
        }
        start -= part.length;
      }
      commandRange.setEnd(node, sel.anchorOffset);

      let items = [];
      if (trigger === '/') {
        const q = query.toLowerCase();
        const isEn = appState.lang === 'en';
        const mapped = SLASH_COMMANDS.map(c => ({
          ...c,
          label: isEn ? (c.labelEn || c.labelEs) : (c.labelEs || c.labelEn),
          hint: isEn ? (c.hintEn || c.hintEs) : (c.hintEs || c.hintEn)
        }));
        items = q
          ? mapped.filter(c =>
              (c.labelEs || '').toLowerCase().includes(q) ||
              (c.labelEn || '').toLowerCase().includes(q) ||
              (c.hintEs || '').toLowerCase().includes(q) ||
              (c.hintEn || '').toLowerCase().includes(q) ||
              (c.keywords || '').toLowerCase().includes(q)
            )
          : mapped;
      } else {
        items = getMentionItems(query);
      }

      if (items.length === 0) {
        closeCommandPalette();
      closeWordAutocomplete();
        return;
      }

      const typed = (trigger + query).toLowerCase();
      const rank = item => [item.hint, item.hintEs, item.hintEn].some(hint => hint?.toLowerCase() === typed) ? 0 :
        trigger === '@' && item.id.startsWith('tab:') && item.label.toLowerCase() === query.toLowerCase() ? 1 : 2;
      items.sort((a, b) => rank(a) - rank(b));
      const nextIdx = (cmdPaletteState.open && cmdPaletteState.trigger === trigger && cmdPaletteState.query === query && cmdPaletteState.selectedIdx < items.length)
        ? cmdPaletteState.selectedIdx
        : 0;

      cmdPaletteState = {
        open: true,
        trigger,
        query,
        items,
        selectedIdx: Math.max(0, nextIdx),
        commandRange
      };

      renderCommandPalettePopup(sel.getRangeAt(0));
    }

    function renderCommandPalettePopup(caretRange) {
      const pop = document.getElementById('commandPalettePopup');
      const titleEl = document.getElementById('commandPaletteTitle');
      const listEl = document.getElementById('commandPaletteList');
      if (!pop || !listEl) return;

      if (titleEl) {
        titleEl.textContent = cmdPaletteState.trigger === '/' ? (appState.lang === 'en' ? 'Insert (/)' : 'Insertar (/)') : (appState.lang === 'en' ? 'Mention (@)' : 'Mencionar (@)');
      }

      listEl.innerHTML = cmdPaletteState.items.map((item, idx) => {
        const active = idx === cmdPaletteState.selectedIdx;
        return `
          <button
            type="button"
            onmousedown="event.preventDefault(); event.stopPropagation(); executeCommandPaletteItem(${idx});"
            onmousemove="handleCmdPaletteMouseMove(event, ${idx})"
            data-cmd-idx="${idx}"
            class="w-full px-2.5 py-1.5 text-left flex items-center justify-between gap-2 text-[11px] transition ${
              active
                ? 'bg-sky-50 dark:bg-sky-950/50 text-sky-700 dark:text-sky-300 font-semibold'
                : 'text-slate-700 dark:text-zinc-200 hover:bg-slate-100 dark:hover:bg-zinc-800'
            }"
          >
            <span class="truncate">${escapeHtml(item.label)}</span>
            <span class="text-[10px] text-slate-400 dark:text-zinc-500 shrink-0">${escapeHtml(item.hint)}</span>
          </button>
        `;
      }).join('');

      let rect = caretRange ? caretRange.getBoundingClientRect() : null;
      if (!rect || (rect.left === 0 && rect.top === 0 && rect.width === 0 && rect.height === 0)) {
        const anchorNode = caretRange?.startContainer;
        const anchorEl = anchorNode ? (anchorNode.nodeType === 1 ? anchorNode : anchorNode.parentElement) : null;
        const blockEl = anchorEl?.closest?.('div, p, li, h1, h2, h3, td, th') || anchorEl;
        const blockRect = blockEl?.getBoundingClientRect?.();
        if (blockRect && (blockRect.left !== 0 || blockRect.top !== 0 || blockRect.width !== 0 || blockRect.height !== 0)) {
          rect = blockRect;
        } else {
          const ed = getActiveEditor();
          rect = ed ? ed.getBoundingClientRect() : { left: 80, top: 120, bottom: 140 };
        }
      }
      pop.style.visibility = 'hidden';
      pop.classList.remove('hidden');
      const popW = pop.offsetWidth || 256;
      const popH = pop.offsetHeight || Math.min(256, 30 + cmdPaletteState.items.length * 30);
      const left = Math.max(8, Math.min(rect.left, window.innerWidth - popW - 8));
      const rectTop = Number.isFinite(rect.top) ? rect.top : rect.bottom - 20;
      let top = rect.bottom + 6;
      let flipped = false;
      if (top + popH > window.innerHeight - 8 && rectTop - 6 - popH >= 8) {
        top = rectTop - popH - 6;
        flipped = true;
      } else {
        top = Math.max(8, Math.min(top, window.innerHeight - popH - 8));
      }
      pop.dataset.placement = flipped ? 'above' : 'below';
      pop.style.left = `${Math.round(left)}px`;
      pop.style.top = `${Math.round(top)}px`;
      pop.style.visibility = '';
    }

    let lastCmdPaletteMouse = { x: -1, y: -1 };
    function handleCmdPaletteMouseMove(ev, idx) {
      if (ev.clientX === lastCmdPaletteMouse.x && ev.clientY === lastCmdPaletteMouse.y) return;
      lastCmdPaletteMouse = { x: ev.clientX, y: ev.clientY };
      if (cmdPaletteState.selectedIdx !== idx) {
        cmdPaletteState.selectedIdx = idx;
        highlightCommandPaletteSelection(false);
      }
    }

    function highlightCommandPaletteSelection(shouldScroll = true) {
      const listEl = document.getElementById('commandPaletteList');
      if (!listEl) return;
      listEl.querySelectorAll('button[data-cmd-idx]').forEach((btn, idx) => {
        const active = idx === cmdPaletteState.selectedIdx;
        btn.className = `w-full px-2.5 py-1.5 text-left flex items-center justify-between gap-2 text-[11px] transition ${
          active
            ? 'bg-sky-50 dark:bg-sky-950/50 text-sky-700 dark:text-sky-300 font-semibold'
            : 'text-slate-700 dark:text-zinc-200 hover:bg-slate-100 dark:hover:bg-zinc-800'
        }`;
        if (active && shouldScroll) {
          const top = btn.offsetTop;
          const bottom = top + btn.offsetHeight;
          if (top < listEl.scrollTop) {
            listEl.scrollTop = top;
          } else if (bottom > listEl.scrollTop + listEl.clientHeight) {
            listEl.scrollTop = bottom - listEl.clientHeight;
          }
        }
      });
    }

    function executeCommandPaletteItem(idx) {
      if (!cmdPaletteState.open) return;
      const item = cmdPaletteState.items[idx];
      if (!item) return;

      const r = cmdPaletteState.commandRange;
      closeCommandPalette();
      closeWordAutocomplete();

      const editor = getActiveEditor();
      if (!editor || !r || !r.startContainer || !r.startContainer.isConnected || !editor.contains(r.startContainer)) {
        return;
      }
      {
        const lineBlock = r.startContainer.parentElement.closest('div, p, li, h1, h2, h3, blockquote');
        r.deleteContents();

        const sel = window.getSelection();
        if (lineBlock && lineBlock !== editor && (lineBlock.textContent || '') === '' && !lineBlock.querySelector('.diagram-widget, .table-widget, .code-widget, .math-widget')) {
          if (!lineBlock.querySelector('br')) {
            lineBlock.innerHTML = '<br>';
          }
          const nr = document.createRange();
          nr.setStart(lineBlock, 0);
          nr.collapse(true);
          sel.removeAllRanges();
          sel.addRange(nr);
        } else {
          sel.removeAllRanges();
          sel.addRange(r);
        }
        saveCurrentSelection();
      }

      item.run();
    }

    // ==========================================
    // NOTEPAD++ WORD AUTOCOMPLETE (FROM ACTIVE .TXT)
    // ==========================================
    let wordAcState = {
      open: false,
      prefix: '',
      items: [],
      selectedIdx: 0,
      textNode: null,
      startOffset: 0,
      endOffset: 0
    };

    function toggleWordAutocomplete() {
      appState.wordAutocomplete = !appState.wordAutocomplete;
      const chk = document.getElementById('menuCheckAutocomplete');
      if (chk) chk.textContent = appState.wordAutocomplete ? '✓' : '';
      if (!appState.wordAutocomplete) closeWordAutocomplete();
      saveTabsToStorage();
      showToast(appState.wordAutocomplete ? 'Autocompletado activado' : 'Autocompletado desactivado');
    }

    function closeWordAutocomplete() {
      wordAcState.open = false;
      wordAcState.items = [];
      const pop = document.getElementById('wordAutocompletePopup');
      if (pop) pop.classList.add('hidden');
    }

    function foldAutocompleteAccents(str) {
      return String(str || '').normalize('NFD').replace(/[\u0300-\u0302\u0308]/g, '').normalize('NFC');
    }

    function collectWordsFromActiveSheet(excludePrefixLower) {
      const plain = getPlainTextFromEditor();
      const rawWords = plain.match(/[\p{L}\p{M}\p{N}_]{4,}/gu) || [];
      const freq = new Map();
      const canonical = new Map();
      for (let i = 0; i < rawWords.length; i++) {
        const w = rawWords[i];
        if (appState.spellingMode !== 'off' && typeof suggestedSpelling === 'function' && suggestedSpelling(w, { tab: getActiveTab() })) continue;
        const low = w.toLowerCase();
        freq.set(low, (freq.get(low) || 0) + 1);
        if (!canonical.has(low)) canonical.set(low, w);
      }
      if (excludePrefixLower && freq.has(excludePrefixLower)) {
        const c = freq.get(excludePrefixLower) - 1;
        if (c <= 0) freq.delete(excludePrefixLower);
        else freq.set(excludePrefixLower, c);
      }
      return { freq, canonical };
    }

    function isAutocompleteBoundaryEl(el) {
      if (!el || el.nodeType !== 1) return false;
      const tag = el.tagName;
      if (tag === 'BR' || tag === 'HR') return true;
      return tag === 'DIV' || tag === 'P' || tag === 'LI' || tag === 'UL' || tag === 'OL' ||
        tag === 'BLOCKQUOTE' || tag === 'PRE' || tag === 'H1' || tag === 'H2' || tag === 'H3' ||
        tag === 'H4' || tag === 'H5' || tag === 'H6' ||
        el.classList.contains('diagram-widget') || el.classList.contains('table-widget') ||
        el.classList.contains('code-widget') || el.classList.contains('math-widget');
    }

    function getEdgeCharInSubtree(node, direction) {
      if (!node) return null;
      if (node.nodeType === 3) {
        const val = node.nodeValue || '';
        if (!val.length) return null;
        return direction < 0 ? val[val.length - 1] : val[0];
      }
      if (node.nodeType !== 1) return null;
      if (isAutocompleteBoundaryEl(node)) return '';
      const children = node.childNodes;
      if (direction < 0) {
        for (let i = children.length - 1; i >= 0; i--) {
          const res = getEdgeCharInSubtree(children[i], direction);
          if (res !== null) return res;
        }
      } else {
        for (let i = 0; i < children.length; i++) {
          const res = getEdgeCharInSubtree(children[i], direction);
          if (res !== null) return res;
        }
      }
      return null;
    }

    function getAdjacentInlineChar(node, direction, editor) {
      let cur = node;
      while (cur && cur !== editor) {
        let sibling = direction < 0 ? cur.previousSibling : cur.nextSibling;
        while (sibling) {
          const ch = getEdgeCharInSubtree(sibling, direction);
          if (ch !== null) return ch;
          sibling = direction < 0 ? sibling.previousSibling : sibling.nextSibling;
        }
        cur = cur.parentElement;
        if (!cur || cur === editor || isAutocompleteBoundaryEl(cur)) break;
      }
      return '';
    }

    function evaluateWordAutocompleteAtCaret() {
      if (!appState.wordAutocomplete || cmdPaletteState.open) {
        closeWordAutocomplete();
        return;
      }
      const editor = getActiveEditor();
      const sel = window.getSelection();
      if (!editor || !sel || sel.rangeCount === 0 || !sel.isCollapsed) {
        closeWordAutocomplete();
        return;
      }
      const node = sel.anchorNode;
      if (!node || node.nodeType !== 3 || !editor.contains(node)) {
        closeWordAutocomplete();
        return;
      }
      if (node.parentElement && (node.parentElement.closest('.diagram-widget') || node.parentElement.closest('.code-widget') || node.parentElement.closest('.table-widget'))) {
        closeWordAutocomplete();
        return;
      }

      const fullVal = node.nodeValue || '';
      const textBefore = fullVal.slice(0, sel.anchorOffset);
      const textAfter = fullVal.slice(sel.anchorOffset);
      if (/^[\p{L}\p{M}\p{N}_]/u.test(textAfter) || (!textAfter && /[\p{L}\p{M}\p{N}_]/u.test(getAdjacentInlineChar(node, 1, editor)))) {
        closeWordAutocomplete();
        return;
      }

      const m = textBefore.match(/(^|[\s\u00A0(\[{.,;:¡¿"'-])([\p{L}\p{M}\p{N}_]{3,})$/u);
      if (!m) {
        closeWordAutocomplete();
        return;
      }

      const prefix = m[2];
      const prefixLow = prefix.toLowerCase();
      const foldedPrefix = foldAutocompleteAccents(prefixLow);
      const startOffset = sel.anchorOffset - prefix.length;
      if (startOffset === 0 && /[\p{L}\p{M}\p{N}_]/u.test(getAdjacentInlineChar(node, -1, editor))) {
        closeWordAutocomplete();
        return;
      }

      const { freq, canonical } = collectWordsFromActiveSheet(prefixLow);
      const candidates = [];
      freq.forEach((count, low) => {
        if ((low.startsWith(prefixLow) || foldAutocompleteAccents(low).startsWith(foldedPrefix)) && low.length > prefixLow.length) {
          candidates.push({ word: canonical.get(low), count });
        }
      });

      if (candidates.length === 0) {
        closeWordAutocomplete();
        return;
      }

      candidates.sort((a, b) => b.count - a.count || a.word.length - b.word.length);
      const topItems = candidates.slice(0, 6).map(c => c.word);

      const nextIdx = (wordAcState.open && wordAcState.selectedIdx < topItems.length) ? wordAcState.selectedIdx : 0;
      wordAcState = {
        open: true,
        prefix,
        items: topItems,
        selectedIdx: Math.max(0, nextIdx),
        textNode: node,
        startOffset,
        endOffset: sel.anchorOffset
      };

      renderWordAutocompletePopup(sel.getRangeAt(0));
    }

    function renderWordAutocompletePopup(caretRange) {
      const pop = document.getElementById('wordAutocompletePopup');
      const listEl = document.getElementById('wordAutocompleteList');
      if (!pop || !listEl) return;

      const pLen = wordAcState.prefix.length;
      listEl.innerHTML = wordAcState.items.map((word, idx) => {
        const active = idx === wordAcState.selectedIdx;
        const head = escapeHtml(word.slice(0, pLen));
        const tail = escapeHtml(word.slice(pLen));
        return `
          <button
            type="button"
            onmousedown="event.preventDefault(); event.stopPropagation(); acceptWordAutocomplete(${idx});"
            onmousemove="if(wordAcState.selectedIdx!==${idx}){ wordAcState.selectedIdx=${idx}; highlightWordAutocompleteSelection(); }"
            data-ac-idx="${idx}"
            class="w-full px-2.5 py-1 text-left flex items-center justify-between text-[11px] transition ${
              active
                ? 'bg-sky-50 dark:bg-sky-950/50 text-sky-700 dark:text-sky-300 font-semibold'
                : 'text-slate-700 dark:text-zinc-200 hover:bg-slate-100 dark:hover:bg-zinc-800'
            }"
          >
            <span class="truncate"><strong class="underline decoration-dotted">${head}</strong>${tail}</span>
          </button>
        `;
      }).join('');

      let rect = caretRange ? caretRange.getBoundingClientRect() : null;
      if (!rect || (rect.left === 0 && rect.top === 0 && rect.width === 0 && rect.height === 0)) {
        const anchorNode = caretRange?.startContainer;
        const anchorEl = anchorNode ? (anchorNode.nodeType === 1 ? anchorNode : anchorNode.parentElement) : null;
        const blockEl = anchorEl?.closest?.('div, p, li, h1, h2, h3, td, th') || anchorEl;
        const blockRect = blockEl?.getBoundingClientRect?.();
        if (blockRect && (blockRect.left !== 0 || blockRect.top !== 0 || blockRect.width !== 0 || blockRect.height !== 0)) {
          rect = blockRect;
        } else {
          const ed = getActiveEditor();
          rect = ed ? ed.getBoundingClientRect() : { left: 80, top: 120, bottom: 140 };
        }
      }
      pop.style.visibility = 'hidden';
      pop.classList.remove('hidden');
      const popW = pop.offsetWidth || 224;
      const popH = pop.offsetHeight || Math.min(200, 28 + wordAcState.items.length * 26);
      const left = Math.max(8, Math.min(rect.left, window.innerWidth - popW - 8));
      const rectTop = Number.isFinite(rect.top) ? rect.top : rect.bottom - 20;
      let top = rect.bottom + 6;
      let flipped = false;
      if (top + popH > window.innerHeight - 8 && rectTop - 6 - popH >= 8) {
        top = rectTop - popH - 6;
        flipped = true;
      } else {
        top = Math.max(8, Math.min(top, window.innerHeight - popH - 8));
      }
      pop.dataset.placement = flipped ? 'above' : 'below';
      pop.style.left = `${Math.round(left)}px`;
      pop.style.top = `${Math.round(top)}px`;
      pop.style.visibility = '';
    }

    function highlightWordAutocompleteSelection() {
      const listEl = document.getElementById('wordAutocompleteList');
      if (!listEl) return;
      listEl.querySelectorAll('button[data-ac-idx]').forEach((btn, idx) => {
        const active = idx === wordAcState.selectedIdx;
        btn.className = `w-full px-2.5 py-1 text-left flex items-center justify-between text-[11px] transition ${
          active
            ? 'bg-sky-50 dark:bg-sky-950/50 text-sky-700 dark:text-sky-300 font-semibold'
            : 'text-slate-700 dark:text-zinc-200 hover:bg-slate-100 dark:hover:bg-zinc-800'
        }`;
        if (active) btn.scrollIntoView({ block: 'nearest' });
      });
    }

    function isWordAutocompleteSelectionValid(editor = getActiveEditor()) {
      if (!wordAcState.open || !wordAcState.textNode || !wordAcState.textNode.isConnected) return false;
      if (!editor || !editor.contains(wordAcState.textNode)) return false;
      const sel = window.getSelection();
      if (!sel || sel.rangeCount === 0 || !sel.isCollapsed) return false;
      return sel.anchorNode === wordAcState.textNode &&
        sel.anchorOffset >= wordAcState.startOffset &&
        sel.anchorOffset <= wordAcState.endOffset;
    }

    document.addEventListener('selectionchange', () => {
      if (wordAcState.open && !isWordAutocompleteSelectionValid()) {
        closeWordAutocomplete();
      }
    });

    function acceptWordAutocomplete(idx) {
      if (!wordAcState.open) return;
      const chosen = wordAcState.items[idx];
      if (!chosen) return;
      const editor = getActiveEditor();
      const { textNode, startOffset, endOffset } = wordAcState;
      const validNode = Boolean(textNode && textNode.isConnected && editor && editor.contains(textNode));
      closeWordAutocomplete();

      if (validNode) {
        const val = textNode.nodeValue || '';
        const safeStart = Math.min(startOffset, val.length);
        const safeEnd = Math.min(endOffset, val.length);
        textNode.nodeValue = val.slice(0, safeStart) + chosen + val.slice(safeEnd);
        const newPos = safeStart + chosen.length;
        const r = document.createRange();
        r.setStart(textNode, newPos);
        r.collapse(true);
        const sel = window.getSelection();
        sel.removeAllRanges();
        sel.addRange(r);
        saveCurrentSelection();
        handleLiveSheetInput();
        const t = getActiveTab();
        if (t) scheduleHistorySnapshot(t.id, true);
      }
    }

    // ==========================================
    let cursorMetricsTimer = null;
    function scheduleCursorMetricsUpdate(delayMs = 120) {
      if (cursorMetricsTimer) clearTimeout(cursorMetricsTimer);
      cursorMetricsTimer = setTimeout(() => {
        cursorMetricsTimer = null;
        updateCursorMetrics();
      }, delayMs);
    }

    function handleLiveSheetInput(immediate = false) {
      const editor = getActiveEditor();
      const tab = getActiveTab();
      if (!editor || !tab) return;
      tab.html = editor.innerHTML;
      if (typeof scheduleSaveTabsToStorage === 'function') {
        scheduleSaveTabsToStorage(350);
      } else {
        saveTabsToStorage();
      }
      scheduleHistorySnapshot(tab.id, immediate === true);
      if (immediate === true) {
        if (cursorMetricsTimer) {
          clearTimeout(cursorMetricsTimer);
          cursorMetricsTimer = null;
        }
        updateCursorMetrics();
      } else {
        scheduleCursorMetricsUpdate(60);
      }
      scheduleSpellingHighlights();
      if (!document.getElementById('findReplaceBar').classList.contains('hidden')) {
        runFindPreview();
      }
      evaluateCommandPaletteAtCaret();
      evaluateWordAutocompleteAtCaret();
    }

    function handleEditorPaste(e) {
      const targetEl = e.target?.nodeType === 1 ? e.target : e.target?.parentElement;
      if (targetEl?.matches?.('textarea, input')) return;
      if (jsonPasteOnSheet(e)) return;
      const inTableCell = Boolean(targetEl?.closest?.('.table-widget th[contenteditable="true"], .table-widget td[contenteditable="true"]'));
      const inShapeText = Boolean(targetEl?.closest?.('.diagram-shape-text[contenteditable="true"]'));
      const inSubWidget = Boolean(targetEl?.closest?.('.table-widget, .diagram-widget, .code-widget, .math-widget'));
      const clipText = (e.clipboardData && e.clipboardData.getData('text/plain')) || '';
      const clipHtml = (e.clipboardData && e.clipboardData.getData('text/html')) || '';

      if (!inSubWidget && appState.copiedWidget &&
          (!clipText.trim() || clipText.trim() === (appState.copiedWidget.plainText || '').trim())) {
        e.preventDefault();
        const editor = getActiveEditor();
        let refNode = null;
        const sel = window.getSelection();
        if (sel && sel.rangeCount > 0 && editor.contains(sel.anchorNode)) {
          const lb = getOrWrapActiveLineBlock(editor, sel.anchorNode);
          if (lb && lb !== editor) refNode = lb;
        }
        if (appState.copiedWidget.type === 'diagram') {
          insertClonedDiagramAfter(refNode, appState.copiedWidget.state);
          { const _ht = getActiveTab(); if (_ht) scheduleHistorySnapshot(_ht.id, true); }
          showToast('✓ Pizarra pegada en la hoja');
        } else if (appState.copiedWidget.type === 'table') {
          insertClonedTableAfter(refNode, appState.copiedWidget.state);
          { const _ht = getActiveTab(); if (_ht) scheduleHistorySnapshot(_ht.id, true); }
          showToast('✓ Tabla pegada en la hoja');
        }
        return;
      }

      if (inSubWidget && !inTableCell && !inShapeText) {
        e.preventDefault();
        return;
      }

      if (clipHtml) {
        e.preventDefault();
        const sel = window.getSelection();
        const anchorEl = sel?.anchorNode ? (sel.anchorNode.nodeType === 1 ? sel.anchorNode : sel.anchorNode.parentElement) : null;
        const inList = Boolean(anchorEl?.closest?.('li'));
        const mode = inTableCell ? 'cell' : inShapeText ? 'shape' : inList ? 'list' : 'sheet';
        const cleanHtml = sanitizeRichHtml(clipHtml, mode);
        if (cleanHtml) {
          flushPendingHistory();
          const activeSel = window.getSelection();
          if (activeSel && activeSel.rangeCount > 0) {
            const range = activeSel.getRangeAt(0);
            range.deleteContents();
            const tmpl = document.createElement('template');
            tmpl.innerHTML = cleanHtml;
            const last = tmpl.content.lastChild;
            range.insertNode(tmpl.content);
            if (last) {
              range.setStartAfter(last);
              range.collapse(true);
              activeSel.removeAllRanges();
              activeSel.addRange(range);
            }
          } else {
            document.execCommand('insertHTML', false, cleanHtml);
          }
        } else if (clipText) {
          document.execCommand('insertText', false, clipText);
        }
        if (inTableCell) {
          const tbl = targetEl.closest('.table-widget');
          if (tbl) saveTableStateFromDOM(tbl);
        } else if (inShapeText) {
          persistShapeTextIfActive();
          const diag = targetEl.closest('.diagram-widget');
          if (diag) {
            const st = parseDiagramState(diag);
            const shapeId = targetEl.closest('.diagram-shape')?.getAttribute('data-shape-id');
            const sh = st.shapes.find(s => s.id === shapeId);
            if (sh) {
              const shapeTextEl = targetEl.closest('.diagram-shape-text');
              sh.html = sanitizeRichHtml(shapeTextEl.innerHTML, 'shape');
              sh.text = shapeTextEl.innerText;
              saveDiagramState(diag, st);
            }
          }
        }
        handleLiveSheetInput(true);
      }
    }

    function isWidgetEl(el) {
      return Boolean(el && el.nodeType === 1 && (
        el.classList.contains('diagram-widget') ||
        el.classList.contains('table-widget') ||
        el.classList.contains('code-widget') ||
        el.classList.contains('math-widget')
      ));
    }

    function isEmptyEditableLineBlock(el) {
      if (!el || el.nodeType !== 1 || isWidgetEl(el)) return false;
      const tag = el.tagName;
      if (tag === 'BR') return true;
      if (!['DIV', 'P', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'BLOCKQUOTE', 'PRE'].includes(tag)) return false;
      if (el.querySelector('.diagram-widget, .table-widget, .code-widget, .math-widget, img, hr, svg, table, ul, ol')) return false;
      return (el.textContent || '').replace(/\u200B/g, '').trim() === '';
    }

    function getPreviousElementSiblingNode(node) {
      let cur = node ? node.previousSibling : null;
      while (cur && cur.nodeType !== 1) cur = cur.previousSibling;
      return cur || null;
    }

    function getNextElementSiblingNode(node) {
      let cur = node ? node.nextSibling : null;
      while (cur && cur.nodeType !== 1) cur = cur.nextSibling;
      return cur || null;
    }

    function hasPreviousNonEmptySibling(node) {
      let cur = node ? node.previousSibling : null;
      while (cur) {
        if (cur.nodeType === 1) return true;
        if (cur.nodeType === 3 && (cur.nodeValue || '').replace(/\u200B/g, '').trim() !== '') return true;
        cur = cur.previousSibling;
      }
      return false;
    }

    function placeCaretAtEndOfBlock(block, editor) {
      if (!block || !editor) return;
      editor.focus();
      const sel = window.getSelection();
      const r = document.createRange();
      if (isEmptyEditableLineBlock(block) && block.tagName !== 'BR') {
        r.setStart(block, 0);
        r.collapse(true);
      } else {
        r.selectNodeContents(block);
        r.collapse(false);
      }
      sel.removeAllRanges();
      sel.addRange(r);
      saveCurrentSelection();
      updateCursorMetrics();
    }

    function focusWidgetAfterLineRemoval(widget, editor) {
      if (!widget) return;
      if (widget.classList.contains('table-widget')) {
        const cell = widget.querySelector('th[contenteditable], td[contenteditable]');
        if (cell) {
          cell.focus();
          const sel = window.getSelection();
          const r = document.createRange();
          r.selectNodeContents(cell);
          r.collapse(true);
          sel.removeAllRanges();
          sel.addRange(r);
          saveCurrentSelection();
          updateCursorMetrics();
          return;
        }
      }
      if (widget.classList.contains('code-widget')) {
        const ta = widget.querySelector('textarea.code-input-layer');
        if (ta) {
          ta.focus();
          try { ta.setSelectionRange(0, 0); } catch (_) {}
          updateCursorMetrics();
          return;
        }
      }
      if (widget.classList.contains('math-widget')) {
        const ta = widget.querySelector('textarea.math-input-layer:not(.hidden)');
        if (ta) {
          ta.focus();
          try { ta.setSelectionRange(0, 0); } catch (_) {}
          updateCursorMetrics();
          return;
        }
      }
      if (!widget.hasAttribute('tabindex')) widget.setAttribute('tabindex', '-1');
      if (typeof setActiveDiagramFocus === 'function') setActiveDiagramFocus(null);
      appState.activeShapeContext = null;
      const sel = window.getSelection();
      if (sel) sel.removeAllRanges();
      try { widget.focus({ preventScroll: true }); } catch (_) { widget.focus(); }
      updateCursorMetrics();
    }

    function removeEmptyLineAboveWidget(editor, lineNode, nextWidget) {
      if (!editor || !lineNode || !nextWidget) return;
      const prevEl = getPreviousElementSiblingNode(lineNode);
      const tab = getActiveTab();
      if (tab) {
        if (typeof flushPendingHistory === 'function') flushPendingHistory(tab.id);
        if (typeof recordHistorySnapshotNow === 'function') recordHistorySnapshotNow(tab.id, editor.innerHTML);
      }
      lineNode.remove();
      if (prevEl && editor.contains(prevEl) && !isWidgetEl(prevEl)) {
        placeCaretAtEndOfBlock(prevEl, editor);
      } else {
        focusWidgetAfterLineRemoval(nextWidget, editor);
      }
      handleLiveSheetInput(true);
      if (tab && typeof scheduleHistorySnapshot === 'function') {
        scheduleHistorySnapshot(tab.id, true);
      }
    }

    function insertEmptyLineBeforeWidget(editor, widget) {
      if (!editor || !widget || widget.parentElement !== editor) return;
      const tab = getActiveTab();
      if (tab) {
        if (typeof flushPendingHistory === 'function') flushPendingHistory(tab.id);
        if (typeof recordHistorySnapshotNow === 'function') recordHistorySnapshotNow(tab.id, editor.innerHTML);
      }
      const newLine = document.createElement('div');
      newLine.innerHTML = '<br>';
      editor.insertBefore(newLine, widget);
      if (typeof setActiveDiagramFocus === 'function') setActiveDiagramFocus(null);
      appState.activeShapeContext = null;
      editor.focus();
      const sel = window.getSelection();
      const r = document.createRange();
      r.setStart(newLine, 0);
      r.collapse(true);
      sel.removeAllRanges();
      sel.addRange(r);
      saveCurrentSelection();
      handleLiveSheetInput(true);
      if (tab && typeof scheduleHistorySnapshot === 'function') {
        scheduleHistorySnapshot(tab.id, true);
      }
      updateCursorMetrics();
    }

    function handleEditorKeyDown(e) {
      if (e.key === 'ArrowUp' && !e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey && !cmdPaletteState.open && !wordAcState.open) {
        const ed = getActiveEditor();
        const widget = e.target?.closest?.('.diagram-widget, .table-widget, .code-widget, .math-widget');
        if (ed && widget && widget.parentElement === ed && !widget.previousElementSibling) {
          const inTopTextarea = Boolean(
            e.target.matches?.('textarea.code-input-layer, textarea.math-input-layer') &&
            e.target.selectionStart === e.target.selectionEnd &&
            !e.target.value.slice(0, e.target.selectionStart).includes('\n') &&
            !(typeof sciAcState !== 'undefined' && sciAcState.open && sciAcState.textarea === e.target)
          );
          const inTopTableCell = Boolean(e.target.closest?.('th[contenteditable]'));
          if (inTopTextarea || inTopTableCell || e.target === widget) {
            e.preventDefault();
            insertEmptyLineBeforeWidget(ed, widget);
            return;
          }
        }
      }
      if (e.target.closest('.code-input-layer, .math-input-layer')) return;
      if (cmdPaletteState.open) {
        if (e.key === 'ArrowDown') {
          e.preventDefault();
          cmdPaletteState.selectedIdx = (cmdPaletteState.selectedIdx + 1) % cmdPaletteState.items.length;
          highlightCommandPaletteSelection();
          return;
        }
        if (e.key === 'ArrowUp') {
          e.preventDefault();
          cmdPaletteState.selectedIdx = (cmdPaletteState.selectedIdx - 1 + cmdPaletteState.items.length) % cmdPaletteState.items.length;
          highlightCommandPaletteSelection();
          return;
        }
        if (e.key === 'Enter' || e.key === 'Tab') {
          e.preventDefault();
          e.stopPropagation();
          executeCommandPaletteItem(cmdPaletteState.selectedIdx);
          return;
        }
        if (e.key === 'Escape') {
          e.preventDefault();
          closeCommandPalette();
      closeWordAutocomplete();
          return;
        }
      }
      if (wordAcState.open) {
        if (e.key === 'Escape') {
          e.preventDefault();
          closeWordAutocomplete();
          return;
        }
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Tab' || e.key === 'Enter') {
          if (!isWordAutocompleteSelectionValid()) {
            closeWordAutocomplete();
          } else {
            if (e.key === 'ArrowDown') {
              e.preventDefault();
              e.stopPropagation();
              wordAcState.selectedIdx = (wordAcState.selectedIdx + 1) % wordAcState.items.length;
              highlightWordAutocompleteSelection();
              return;
            }
            if (e.key === 'ArrowUp') {
              e.preventDefault();
              e.stopPropagation();
              wordAcState.selectedIdx = (wordAcState.selectedIdx - 1 + wordAcState.items.length) % wordAcState.items.length;
              highlightWordAutocompleteSelection();
              return;
            }
            if (e.key === 'Tab' || e.key === 'Enter') {
              e.preventDefault();
              e.stopPropagation();
              acceptWordAutocomplete(wordAcState.selectedIdx);
              return;
            }
          }
        } else if (['ArrowLeft', 'ArrowRight', 'Home', 'End', 'PageUp', 'PageDown'].includes(e.key)) {
          requestAnimationFrame(() => {
            if (wordAcState.open && !isWordAutocompleteSelectionValid()) closeWordAutocomplete();
          });
        }
      }
      const editor = getActiveEditor();
      const sel = window.getSelection();

      if (editor && sel && sel.rangeCount > 0 && sel.isCollapsed && sel.anchorNode === editor && sel.anchorOffset === 0 && isWidgetEl(editor.firstElementChild)) {
        if (e.key === 'Enter' && !e.shiftKey) {
          e.preventDefault();
          insertEmptyLineBeforeWidget(editor, editor.firstElementChild);
          return;
        }
        if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
          insertEmptyLineBeforeWidget(editor, editor.firstElementChild);
        }
      }

      // Reset txt-grande / txt-chico heading line back to normal txt-mediano on Enter
      if (e.key === 'Enter' && !e.shiftKey && editor && sel && sel.rangeCount > 0 && editor.contains(sel.anchorNode)) {
        const anchorEl = sel.anchorNode.nodeType === 3 ? sel.anchorNode.parentElement : sel.anchorNode;
        if (anchorEl && !anchorEl.closest('li, .table-widget, .diagram-widget, .code-widget, .math-widget')) {
          const lineBlock = getOrWrapActiveLineBlock(editor, sel.anchorNode);
          if (lineBlock && lineBlock !== editor && (lineBlock.classList.contains('txt-grande') || lineBlock.classList.contains('txt-chico'))) {
            e.preventDefault();
            const range = sel.getRangeAt(0);
            range.deleteContents();

            // Extract any trailing content after the caret into the new normal line
            const afterRange = document.createRange();
            afterRange.setStart(range.endContainer, range.endOffset);
            afterRange.setEnd(lineBlock, lineBlock.childNodes.length);
            const trailingFrag = afterRange.extractContents();

            if ((lineBlock.textContent || '') === '' && !lineBlock.querySelector('br')) {
              lineBlock.innerHTML = '<br>';
            }

            const newDiv = document.createElement('div');
            newDiv.className = 'txt-mediano';
            if ((trailingFrag.textContent || '').length > 0) {
              newDiv.appendChild(trailingFrag);
            } else {
              newDiv.innerHTML = '<br>';
            }
            lineBlock.insertAdjacentElement('afterend', newDiv);

            const nr = document.createRange();
            nr.setStart(newDiv, 0);
            nr.collapse(true);
            sel.removeAllRanges();
            sel.addRange(nr);
            setSizeCheckmarks('mediano');
            saveCurrentSelection();
            handleLiveSheetInput();
            const _t = getActiveTab();
            if (_t) scheduleHistorySnapshot(_t.id, true);
            return;
          }
        }
      }

      // Multi-level list indentation with Tab / Shift+Tab (1. -> a. -> i. and • -> ◦ -> ▪)
      if (e.key === 'Tab' && editor && sel && sel.rangeCount > 0) {
        const anchorEl = sel.anchorNode && (sel.anchorNode.nodeType === 3 ? sel.anchorNode.parentElement : sel.anchorNode);
        if (anchorEl && anchorEl.closest('li') && !anchorEl.closest('.table-widget')) {
          e.preventDefault();
          handleListTabIndent(e.shiftKey, editor);
          return;
        }
      }

      if ((e.key === 'Backspace' || e.key === 'Delete') && editor && sel && sel.rangeCount > 0) {
        const range = sel.getRangeAt(0);
        const ancestor = range.commonAncestorContainer;
        const element = ancestor.nodeType === Node.ELEMENT_NODE ? ancestor : ancestor.parentElement;
        if (element?.closest('td[contenteditable], th[contenteditable], .diagram-shape-text, .code-editor-area, .math-widget')) return;
        const startEl = range.startContainer.nodeType === 3 ? range.startContainer.parentElement : range.startContainer;
        const endEl = range.endContainer.nodeType === 3 ? range.endContainer.parentElement : range.endContainer;
        const startCell = startEl?.closest?.('td[contenteditable="true"], th[contenteditable="true"]');
        const endCell = endEl?.closest?.('td[contenteditable="true"], th[contenteditable="true"]');
        if (!sel.isCollapsed && (startCell || endCell)) {
          if (startCell === endCell) return;
          e.preventDefault();
          const activeCell = startCell || endCell;
          const tbl = activeCell.closest('.table-widget');
          const cellRange = document.createRange();
          if (startCell) {
            cellRange.setStart(range.startContainer, range.startOffset);
            cellRange.setEnd(startCell, startCell.childNodes.length);
          } else {
            cellRange.setStart(endCell, 0);
            cellRange.setEnd(range.endContainer, range.endOffset);
          }
          cellRange.deleteContents();
          if ((activeCell.textContent || '') === '' && !activeCell.querySelector('br')) {
            activeCell.innerHTML = '<br>';
          }
          const nr = document.createRange();
          nr.selectNodeContents(activeCell);
          nr.collapse(true);
          sel.removeAllRanges();
          sel.addRange(nr);
          if (tbl && typeof saveTableStateFromDOM === 'function') saveTableStateFromDOM(tbl);
          handleLiveSheetInput(true);
          if (typeof scheduleHistorySnapshot === 'function') {
            scheduleHistorySnapshot(getActiveTab()?.id, true);
          }
          return;
        }
        if (!sel.isCollapsed) {
          const widgets = Array.from(editor.querySelectorAll('.diagram-widget, .table-widget, .code-widget, .math-widget'));
          let removedAny = false;
          widgets.forEach(w => {
            const startInsideSub = w.contains(range.startContainer) && range.startContainer !== w && Boolean(startEl?.closest?.('td[contenteditable], th[contenteditable], .diagram-shape-text, .code-editor-area, .math-widget'));
            const endInsideSub = w.contains(range.endContainer) && range.endContainer !== w && Boolean(endEl?.closest?.('td[contenteditable], th[contenteditable], .diagram-shape-text, .code-editor-area, .math-widget'));
            if (!startInsideSub && !endInsideSub && range.intersectsNode(w)) {
              w.remove();
              removedAny = true;
            }
          });
          if (removedAny) {
            handleLiveSheetInput();
            if (typeof scheduleHistorySnapshot === 'function') {
              scheduleHistorySnapshot(getActiveTab()?.id, true);
            }
          }
        } else if (editor.contains(sel.anchorNode)) {
          let block = sel.anchorNode.nodeType === 3 ? sel.anchorNode.parentNode : sel.anchorNode;
          while (block && block.parentNode !== editor && block !== editor) {
            block = block.parentNode;
          }

          if (block === editor && sel.anchorNode === editor) {
            const nodeAt = range.startOffset < editor.childNodes.length ? editor.childNodes[range.startOffset] : null;
            const nodeBefore = range.startOffset > 0 ? editor.childNodes[range.startOffset - 1] : null;
            const isBareEmptyLine = (n) => Boolean(n && ((n.nodeType === 1 && n.tagName === 'BR') || (n.nodeType === 3 && (n.nodeValue || '').replace(/\u200B/g, '').trim() === '')));

            if (isBareEmptyLine(nodeAt)) {
              const nextEl = getNextElementSiblingNode(nodeAt);
              if (isWidgetEl(nextEl) && (e.key === 'Delete' || (e.key === 'Backspace' && !hasPreviousNonEmptySibling(nodeAt)))) {
                e.preventDefault();
                removeEmptyLineAboveWidget(editor, nodeAt, nextEl);
                return;
              }
            }
            if (isBareEmptyLine(nodeBefore)) {
              const nextEl = getNextElementSiblingNode(nodeBefore);
              if (isWidgetEl(nextEl) && (e.key === 'Backspace' || e.key === 'Delete')) {
                e.preventDefault();
                removeEmptyLineAboveWidget(editor, nodeBefore, nextEl);
                return;
              }
            }
            if (e.key === 'Backspace' && isWidgetEl(nodeBefore)) {
              e.preventDefault();
              if (e.repeat) return;
              const tab = getActiveTab();
              if (tab) {
                if (typeof flushPendingHistory === 'function') flushPendingHistory(tab.id);
                if (typeof recordHistorySnapshotNow === 'function') recordHistorySnapshotNow(tab.id, editor.innerHTML);
              }
              nodeBefore.remove();
              handleLiveSheetInput();
              if (tab && typeof scheduleHistorySnapshot === 'function') {
                scheduleHistorySnapshot(tab.id, true);
              }
              showToast('Componente eliminado');
              return;
            }
            if (e.key === 'Delete' && isWidgetEl(nodeAt)) {
              e.preventDefault();
              return;
            }
          } else if (block === editor && sel.anchorNode.nodeType === 3) {
            if ((sel.anchorNode.nodeValue || '').replace(/\u200B/g, '').trim() === '') {
              const nextEl = getNextElementSiblingNode(sel.anchorNode);
              if (isWidgetEl(nextEl) && (e.key === 'Delete' || (e.key === 'Backspace' && !hasPreviousNonEmptySibling(sel.anchorNode)))) {
                e.preventDefault();
                removeEmptyLineAboveWidget(editor, sel.anchorNode, nextEl);
                return;
              }
            }
          } else if (block && block !== editor) {
            let isAtStart = false;
            if (block.contains(range.startContainer) || range.startContainer === block) {
              const pre = document.createRange();
              pre.setStart(block, 0);
              pre.setEnd(range.startContainer, range.startOffset);
              isAtStart = pre.toString().replace(/\u200B/g, '').length === 0 &&
                !pre.cloneContents().querySelector('img, hr, .diagram-widget, .table-widget, .code-widget, .math-widget');
            }
            const isBlockEmpty = isEmptyEditableLineBlock(block);
            const prev = block.previousElementSibling;
            const next = block.nextElementSibling;

            if (isBlockEmpty && isWidgetEl(next)) {
              if (e.key === 'Delete' || (e.key === 'Backspace' && !prev)) {
                e.preventDefault();
                removeEmptyLineAboveWidget(editor, block, next);
                return;
              }
            }
            if (e.key === 'Backspace' && (isAtStart || isBlockEmpty) && isWidgetEl(prev)) {
              e.preventDefault();
              if (e.repeat) return;
              const tab = getActiveTab();
              if (tab) {
                if (typeof flushPendingHistory === 'function') flushPendingHistory(tab.id);
                if (typeof recordHistorySnapshotNow === 'function') recordHistorySnapshotNow(tab.id, editor.innerHTML);
              }
              prev.remove();
              handleLiveSheetInput();
              if (tab && typeof scheduleHistorySnapshot === 'function') {
                scheduleHistorySnapshot(tab.id, true);
              }
              showToast('Componente eliminado');
              return;
            }
            if (e.key === 'Delete' && !isBlockEmpty && isWidgetEl(next)) {
              const afterRange = document.createRange();
              afterRange.setStart(range.endContainer, range.endOffset);
              afterRange.setEnd(block, block.childNodes.length);
              if ((afterRange.toString() || '') === '') {
                e.preventDefault();
                return;
              }
            }
          }
        }
      }

      if (e.key === 'Tab') {
        if (sel && sel.rangeCount > 0 && editor && editor.contains(sel.anchorNode)) {
          let node = sel.anchorNode;
          let currentCell = null;
          while (node && node !== editor) {
            if (node.nodeType === 1 && (node.tagName === 'TD' || node.tagName === 'TH')) {
              currentCell = node;
              break;
            }
            node = node.parentNode;
          }
          if (currentCell) {
            e.preventDefault();
            const table = currentCell.closest('table');
            if (table) {
              const cells = Array.from(table.querySelectorAll('th, td'));
              const idx = cells.indexOf(currentCell);
              const nextIdx = e.shiftKey ? idx - 1 : idx + 1;
              if (nextIdx >= 0 && nextIdx < cells.length) {
                const targetCell = cells[nextIdx];
                const range = document.createRange();
                range.selectNodeContents(targetCell);
                range.collapse(true);
                sel.removeAllRanges();
                sel.addRange(range);
              }
            }
            return;
          }
          // Normal text line: Tab inserts 4 spaces; Shift+Tab removes up to 4 leading spaces (never inserts spaces)
          e.preventDefault();
          if (e.shiftKey) {
            const r = sel.getRangeAt(0);
            const container = r.startContainer;
            if (container.nodeType === Node.TEXT_NODE) {
              const txt = container.nodeValue || '';
              const lineStart = txt.lastIndexOf('\n', Math.max(0, r.startOffset - 1)) + 1;
              const leading = txt.slice(lineStart).match(/^[ ]{1,4}/);
              if (leading) {
                const delLen = leading[0].length;
                const nextOff = r.startOffset > lineStart ? Math.max(lineStart, r.startOffset - delLen) : lineStart;
                container.deleteData(lineStart, delLen);
                const nr = document.createRange();
                nr.setStart(container, Math.min(nextOff, container.length));
                nr.collapse(true);
                sel.removeAllRanges();
                sel.addRange(nr);
                handleLiveSheetInput();
              }
            }
            return;
          }
          const r = sel.getRangeAt(0);
          r.deleteContents();
          const tabNode = document.createTextNode('    ');
          r.insertNode(tabNode);
          r.setStartAfter(tabNode);
          r.collapse(true);
          sel.removeAllRanges();
          sel.addRange(r);
          handleLiveSheetInput();
        }
      }
    }

    function setSizeCheckmarks(size) {
      appState.activeSize = size;
      const g = document.getElementById('checkSizeGrande');
      const m = document.getElementById('checkSizeMediano');
      const c = document.getElementById('checkSizeChico');
      if (g) g.textContent = size === 'grande' ? '✓' : '';
      if (m) m.textContent = size === 'mediano' ? '✓' : '';
      if (c) c.textContent = size === 'chico' ? '✓' : '';
    }

    function getEnclosingHighlightElement(node, rootEl) {
      let cur = node && node.nodeType === 3 ? node.parentElement : node;
      while (cur && cur !== rootEl && cur !== document.body) {
        if (cur.nodeType === 1) {
          if (cur.tagName === 'MARK' || cur.classList.contains('hl-yellow')) return cur;
          const bg = (cur.style && cur.style.backgroundColor) ? cur.style.backgroundColor.toLowerCase() : '';
          if (bg.includes('254, 240, 138') || bg.includes('#fef08a') || bg.includes('rgb(254,240,138)')) {
            return cur;
          }
        }
        cur = cur.parentElement;
      }
      return null;
    }

    function isNodeHighlighted(node, rootEl) {
      return Boolean(getEnclosingHighlightElement(node, rootEl));
    }

    function updateHighlightButtonVisual(isActive) {
      const btn = document.getElementById('btnHighlightYellow');
      if (!btn) return;
      if (isActive) {
        btn.classList.add('bg-yellow-100', 'dark:bg-yellow-900/40', 'ring-1', 'ring-yellow-400');
      } else {
        btn.classList.remove('bg-yellow-100', 'dark:bg-yellow-900/40', 'ring-1', 'ring-yellow-400');
      }
    }

    function isCursorLineBlockEl(el) {
      return Boolean(el && el.nodeType === 1 && !isWidgetEl(el) && el.matches('div, p, h1, h2, h3, h4, h5, h6, li, blockquote, pre, section, article'));
    }

    function isCursorStructuralContainerEl(el) {
      return Boolean(el && el.nodeType === 1 && !isWidgetEl(el) && el.matches('ul, ol, table, thead, tbody, tfoot, tr'));
    }

    function isCursorBlockBoundaryEl(el) {
      return Boolean(el && el.nodeType === 1 && (isWidgetEl(el) || isCursorLineBlockEl(el) || isCursorStructuralContainerEl(el) || el.matches('th, td')));
    }

    function isCursorIgnoredEl(el) {
      return Boolean(el && el.nodeType === 1 && el.matches('button, select, input, textarea, svg, script, style, [hidden]'));
    }

    function isCursorStructuralWhitespaceText(node, root) {
      if (!node || node.nodeType !== Node.TEXT_NODE) return false;
      const data = node.data || '';
      if (node.parentNode === root && /^\s*\n\s*$/.test(data)) return true;
      if (node.parentElement?.matches('ul, ol, table, thead, tbody, tfoot, tr') && /^\s+$/.test(data)) return true;
      return false;
    }

    const GRAPHEME_SEGMENTER = (typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function')
      ? new Intl.Segmenter('es', { granularity: 'grapheme' })
      : null;

    function countVisualChars(str) {
      const clean = String(str || '').replace(/\u200B/g, '');
      if (!clean) return 0;
      if (GRAPHEME_SEGMENTER) {
        let count = 0;
        for (const _seg of GRAPHEME_SEGMENTER.segment(clean)) count++;
        return count;
      }
      return Array.from(clean.normalize('NFC')).length;
    }

    function classifySubtreeForBreak(node, root) {
      if (!node) return 'empty';
      if (node.nodeType === Node.TEXT_NODE) {
        if (isCursorStructuralWhitespaceText(node, root)) return 'empty';
        return (node.data || '').replace(/\u200B/g, '').length > 0 ? 'inline' : 'empty';
      }
      if (node.nodeType !== Node.ELEMENT_NODE) return 'empty';
      if (isCursorIgnoredEl(node)) return 'empty';
      const tag = node.tagName;
      if (tag === 'BR' || tag === 'IMG' || tag === 'HR') return 'inline';
      if (isCursorBlockBoundaryEl(node)) return 'block';
      for (const child of node.childNodes) {
        const res = classifySubtreeForBreak(child, root);
        if (res !== 'empty') return res;
      }
      return 'empty';
    }

    function hasInlineContentAfterBreak(node, afterOffset, boundaryBlock, root) {
      if (node && node.nodeType === Node.TEXT_NODE && afterOffset < node.data.length) {
        if (node.data.slice(afterOffset).replace(/\u200B/g, '').length > 0) return true;
      }
      let cur = node;
      while (cur && cur !== boundaryBlock) {
        let sib = cur.nextSibling;
        while (sib) {
          const res = classifySubtreeForBreak(sib, root);
          if (res === 'inline') return true;
          if (res === 'block') return false;
          sib = sib.nextSibling;
        }
        cur = cur.parentNode;
      }
      return false;
    }

    function measureContainerCursorMetrics(root, targetNode, targetOffset, activeTextarea = null) {
      let lineCount = 0;
      let lineOpen = false;
      let col = 0;
      let lastClosedCol = 0;
      let found = false;
      let curLine = 1;
      let curCol = 1;

      function ensureLine() {
        if (!lineOpen) {
          lineCount++;
          lineOpen = true;
          col = 0;
        }
      }

      function closeLine() {
        if (lineOpen) {
          lastClosedCol = col;
          lineOpen = false;
          col = 0;
        }
      }

      function recordAtElementBoundary(el, idx) {
        if (found) return;
        if (lineOpen) {
          curLine = lineCount;
          curCol = col + 1;
          found = true;
          return;
        }
        const prev = idx > 0 ? el.childNodes[idx - 1] : null;
        const next = idx < el.childNodes.length ? el.childNodes[idx] : null;
        const prevClosedBlockOrBreak = Boolean(
          prev && (
            (prev.nodeType === 1 && (isCursorBlockBoundaryEl(prev) || prev.tagName === 'BR')) ||
            (prev.nodeType === 3 && isCursorStructuralWhitespaceText(prev, root) && lineCount > 0)
          )
        );
        const atEndOrBeforeBlock = !next || (next.nodeType === 1 && isCursorBlockBoundaryEl(next));
        if (idx > 0 && prevClosedBlockOrBreak && atEndOrBeforeBlock && lineCount > 0) {
          curLine = lineCount;
          curCol = lastClosedCol + 1;
        } else {
          curLine = lineCount + 1;
          curCol = 1;
        }
        found = true;
      }

      function visitChildren(el, boundaryBlock) {
        const kids = el.childNodes;
        for (let i = 0; i < kids.length; i++) {
          if (!found && el === targetNode && i === targetOffset) {
            recordAtElementBoundary(el, i);
          }
          visit(kids[i], boundaryBlock);
        }
        if (!found && el === targetNode && targetOffset >= kids.length) {
          recordAtElementBoundary(el, kids.length);
        }
      }

      function visit(node, boundaryBlock) {
        if (node.nodeType === Node.TEXT_NODE) {
          if (isCursorStructuralWhitespaceText(node, root)) {
            if (!found && node === targetNode) {
              curLine = Math.max(1, lineCount || 1);
              curCol = (lineOpen ? col : lastClosedCol) + 1;
              found = true;
            }
            return;
          }
          const data = node.data || '';
          const isTarget = !found && node === targetNode;
          const clampedOffset = isTarget ? Math.max(0, Math.min(targetOffset, data.length)) : -1;
          if (data.length === 0) {
            if (isTarget) {
              curLine = lineOpen ? lineCount : (lineCount + 1);
              curCol = lineOpen ? (col + 1) : 1;
              found = true;
            }
            return;
          }
          ensureLine();
          let segStart = 0;
          for (let i = 0; i < data.length; i++) {
            const ch = data[i];
            if (ch === '\n') {
              const piece = data.slice(segStart, i);
              if (isTarget && clampedOffset >= segStart && clampedOffset <= i) {
                curLine = lineCount;
                curCol = col + countVisualChars(data.slice(segStart, clampedOffset)) + 1;
                found = true;
              }
              col += countVisualChars(piece);
              if (hasInlineContentAfterBreak(node, i + 1, boundaryBlock, root)) {
                lastClosedCol = col;
                lineCount++;
                lineOpen = true;
                col = 0;
              } else if (boundaryBlock === root) {
                closeLine();
              }
              segStart = i + 1;
            }
          }
          const tail = data.slice(segStart);
          if (isTarget && !found && clampedOffset >= segStart) {
            curLine = lineCount;
            curCol = col + countVisualChars(data.slice(segStart, clampedOffset)) + 1;
            found = true;
          }
          col += countVisualChars(tail);
          return;
        }
        if (node.nodeType !== Node.ELEMENT_NODE) return;
        if (node.tagName === 'BR') {
          ensureLine();
          if (hasInlineContentAfterBreak(node, 0, boundaryBlock, root)) {
            lastClosedCol = col;
            lineCount++;
            lineOpen = true;
            col = 0;
          } else if (boundaryBlock === root) {
            closeLine();
          }
          return;
        }
        if (node.matches('.code-widget, .math-widget')) {
          closeLine();
          const startLine = lineCount + 1;
          const isCode = node.classList.contains('code-widget');
          const ta = node.querySelector(isCode ? 'textarea.code-input-layer' : 'textarea.math-input-layer');
          let raw = '';
          if (ta) {
            raw = ta.value || '';
          } else if (isCode && typeof parseCodeWidgetState === 'function') {
            raw = parseCodeWidgetState(node).code || '';
          } else if (!isCode && typeof parseMathWidgetState === 'function') {
            raw = parseMathWidgetState(node).expr || '';
          }
          const partsAll = raw.split('\n');
          const widgetLines = Math.max(1, partsAll.length);
          if (!found && activeTextarea && ta && activeTextarea === ta) {
            const caretIdx = ta.selectionDirection === 'backward' ? ta.selectionStart : ta.selectionEnd;
            const beforeParts = raw.slice(0, caretIdx).split('\n');
            curLine = startLine + beforeParts.length - 1;
            curCol = countVisualChars(beforeParts[beforeParts.length - 1]) + 1;
            found = true;
          } else if (!found && ((targetNode && node.contains(targetNode)) || (document.activeElement && node.contains(document.activeElement)))) {
            curLine = startLine;
            curCol = 1;
            found = true;
          }
          lineCount += widgetLines;
          lastClosedCol = countVisualChars(partsAll[partsAll.length - 1]);
          closeLine();
          return;
        }
        if (node.matches('.table-widget')) {
          closeLine();
          const startLine = lineCount + 1;
          const rows = node.querySelectorAll('tr');
          if (rows.length > 0) {
            for (const tr of rows) {
              const rowStartLine = lineCount + 1;
              let rowMaxLines = 1;
              let rowLastCol = 0;
              for (const cell of tr.querySelectorAll('th, td')) {
                const cellTarget = (!found && targetNode && cell.contains(targetNode)) ? targetNode : null;
                const m = measureContainerCursorMetrics(cell, cellTarget, targetOffset, null);
                rowMaxLines = Math.max(rowMaxLines, m.totalLines);
                rowLastCol = m.lastLineCol;
                if (m.found && !found) {
                  curLine = rowStartLine + m.curLine - 1;
                  curCol = m.curCol;
                  found = true;
                }
              }
              lineCount += rowMaxLines;
              lastClosedCol = rowLastCol;
            }
          } else {
            const st = typeof parseTableState === 'function' ? parseTableState(node) : { rows: [] };
            lineCount += Math.max(1, 1 + (st.rows ? st.rows.length : 0));
            lastClosedCol = 0;
          }
          if (!found && ((targetNode && node.contains(targetNode)) || (document.activeElement && node.contains(document.activeElement)))) {
            curLine = startLine;
            curCol = 1;
            found = true;
          }
          closeLine();
          return;
        }
        if (node.matches('.diagram-widget')) {
          closeLine();
          const startLine = lineCount + 1;
          let diagMaxLines = 1;
          for (const shapeText of node.querySelectorAll('.diagram-shape-text')) {
            const shapeTarget = (!found && targetNode && shapeText.contains(targetNode)) ? targetNode : null;
            const m = measureContainerCursorMetrics(shapeText, shapeTarget, targetOffset, null);
            diagMaxLines = Math.max(diagMaxLines, m.totalLines);
            if (m.found && !found) {
              curLine = startLine + m.curLine - 1;
              curCol = m.curCol;
              found = true;
            }
          }
          if (!found && ((targetNode && node.contains(targetNode)) || (document.activeElement && node.contains(document.activeElement)))) {
            curLine = startLine;
            curCol = 1;
            found = true;
          }
          lineCount += diagMaxLines;
          lastClosedCol = 0;
          closeLine();
          return;
        }
        if (isCursorIgnoredEl(node)) return;
        if (isCursorLineBlockEl(node)) {
          closeLine();
          const linesBefore = lineCount;
          visitChildren(node, node);
          if (lineCount === linesBefore) ensureLine();
          closeLine();
          return;
        }
        if (isCursorStructuralContainerEl(node)) {
          closeLine();
          visitChildren(node, node);
          closeLine();
          return;
        }
        visitChildren(node, boundaryBlock);
      }

      visitChildren(root, root);
      const finalLastCol = lineOpen ? col : lastClosedCol;
      if (lineCount === 0) lineCount = 1;
      return {
        totalLines: lineCount,
        curLine: Math.min(lineCount, Math.max(1, curLine)),
        curCol: Math.max(1, curCol),
        found,
        lastLineCol: finalLastCol
      };
    }

    function computeEditorCursorMetrics(editor) {
      const activeEl = document.activeElement;
      const activeTextarea = (activeEl?.matches?.('.code-input-layer, .math-input-layer') && editor.contains(activeEl)) ? activeEl : null;
      const sel = window.getSelection();
      let targetNode = null;
      let targetOffset = 0;
      if (activeTextarea) {
        targetNode = null;
        targetOffset = 0;
      } else if (sel && sel.rangeCount > 0 && editor.contains(sel.focusNode)) {
        targetNode = sel.focusNode;
        targetOffset = sel.focusOffset;
      } else if (appState.savedRange && editor.contains(appState.savedRange.endContainer)) {
        targetNode = appState.savedRange.endContainer;
        targetOffset = appState.savedRange.endOffset;
      }
      return measureContainerCursorMetrics(editor, targetNode, targetOffset, activeTextarea);
    }

    function updateCursorMetrics(options = {}) {
      const editor = getActiveEditor();
      if (!editor) return;

      const plain = getPlainTextFromEditor(editor);
      const cleanPlain = plain.replace(/\u200B/g, '');
      const words = cleanPlain.trim() ? cleanPlain.trim().split(/\s+/).length : 0;
      const chars = countVisualChars(cleanPlain);

      const activeEl = document.activeElement;
      const activeTextarea = (activeEl?.matches?.('.code-input-layer, .math-input-layer') && editor.contains(activeEl)) ? activeEl : null;
      const metrics = computeEditorCursorMetrics(editor);
      const totalLines = metrics.totalLines;
      const curLine = metrics.curLine;
      const curCol = metrics.curCol;

      let selectedLen = 0;
      let selectedText = '';
      const sel = window.getSelection();

      if (activeTextarea) {
        selectedText = activeTextarea.value.slice(activeTextarea.selectionStart, activeTextarea.selectionEnd);
        selectedLen = countVisualChars(selectedText);
      } else if (sel && sel.rangeCount > 0 && editor.contains(sel.anchorNode)) {
        const el = sel.anchorNode.nodeType === 3 ? sel.anchorNode.parentElement : sel.anchorNode;
        const focusedDiagram = document.activeElement?.closest?.('.diagram-widget');
        if ((!el || !el.closest('.diagram-widget')) && !focusedDiagram) {
          appState.activeShapeContext = null;
          setActiveDiagramFocus(null);
        }
        if (!options?.skipSaveSelection) saveCurrentSelection();
        selectedText = sel.getRangeAt(0).toString();
        selectedLen = countVisualChars(selectedText);

        let node = sel.anchorNode;
        let detectedSize = 'mediano';
        while (node && node !== editor) {
          if (node.nodeType === 1) {
            if (node.classList.contains('txt-grande') || node.classList.contains('inline-grande') || node.tagName === 'H1') {
              detectedSize = 'grande';
              break;
            }
            if (node.classList.contains('txt-chico') || node.classList.contains('inline-chico') || node.tagName === 'SMALL') {
              detectedSize = 'chico';
              break;
            }
          }
          node = node.parentNode;
        }
        setSizeCheckmarks(detectedSize);

        const hlActive = isNodeHighlighted(sel.anchorNode, editor);
        updateHighlightButtonVisual(hlActive);
      }

      const posEl = document.getElementById('statusCursorPos');
      if (posEl) posEl.textContent = appState.lang === 'en' ? `Ln ${curLine}, Col ${curCol}` : `Lín ${curLine}, Col ${curCol}`;

      const countEl = document.getElementById('statusWordCharCount');
      if (countEl) countEl.textContent = appState.lang === 'en' ? `${totalLines} ln | ${words} words, ${chars} chars` : `${totalLines} lín | ${words} palabras, ${chars} caracteres`;

      const selEl = document.getElementById('statusSelectionCount');
      if (selEl) {
        if (selectedLen > 0) {
          selEl.textContent = `(${selectedLen} ${appState.lang === 'en' ? 'selected' : 'seleccionados'})`;
          selEl.classList.remove('hidden');
        } else {
          selEl.classList.add('hidden');
        }
      }

      updateTokenCalculatorUI(cleanPlain, selectedText, words, chars);
    }

    const AI_TOKEN_PROFILES = {
      openai:    { label: 'OpenAI',    charsPerSubword: 4.9, accentPenalty: 0.15, punctWeight: 0.65, ctxLimit: 128000,  ctxLabel: 'Contexto 128K (OpenAI)' },
      google:    { label: 'Google',    charsPerSubword: 4.5, accentPenalty: 0.10, punctWeight: 0.70, ctxLimit: 1000000, ctxLabel: 'Contexto 1M (Gemini)' },
      anthropic: { label: 'Anthropic', charsPerSubword: 4.1, accentPenalty: 0.30, punctWeight: 0.75, ctxLimit: 200000,  ctxLabel: 'Contexto 200K (Claude)' },
      meta:      { label: 'Meta',      charsPerSubword: 4.4, accentPenalty: 0.25, punctWeight: 0.72, ctxLimit: 128000,  ctxLabel: 'Contexto 128K (Llama)' },
      deepseek:  { label: 'DeepSeek',  charsPerSubword: 4.3, accentPenalty: 0.25, punctWeight: 0.72, ctxLimit: 128000,  ctxLabel: 'Contexto 128K (DeepSeek)' },
      xai:       { label: 'xAI',       charsPerSubword: 4.4, accentPenalty: 0.20, punctWeight: 0.70, ctxLimit: 128000,  ctxLabel: 'Contexto 128K (Grok)' }
    };

    function estimateTokenCount(text, profileKey) {
      if (!text || !text.trim()) return 0;
      const key = profileKey || ((document.getElementById('tokenCalcProfile') || {}).value) || 'openai';
      const cfg = AI_TOKEN_PROFILES[key] || AI_TOKEN_PROFILES.openai;
      const segments = text.match(/[A-Za-zÁÉÍÓÚÜÑáéíóúüñ]+|[0-9]+|[^\sA-Za-zÁÉÍÓÚÜÑáéíóúüñ0-9]|\n/gu) || [];
      let tokens = 0;

      for (let i = 0; i < segments.length; i++) {
        const seg = segments[i];
        if (seg === '\n') {
          tokens += 1;
        } else if (/^[0-9]+$/.test(seg)) {
          tokens += Math.ceil(seg.length / 3);
        } else if (/^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ]+$/.test(seg)) {
          const hasAccent = /[ÁÉÍÓÚÜÑáéíóúüñ]/.test(seg);
          const extra = hasAccent ? cfg.accentPenalty : 0;
          tokens += Math.max(1, Math.ceil((seg.length + extra) / cfg.charsPerSubword));
        } else {
          tokens += cfg.punctWeight;
        }
      }
      return Math.max(1, Math.round(tokens));
    }

    function updateTokenCalculatorUI(plainText, selectedText, words, chars) {
      const profile = ((document.getElementById('tokenCalcProfile') || {}).value) || 'openai';
      const totalTokens = estimateTokenCount(plainText, profile);
      const selTokens = selectedText && selectedText.trim() ? estimateTokenCount(selectedText, profile) : 0;

      const statusBtn = document.getElementById('statusTokenCount');
      if (statusBtn) {
        statusBtn.textContent = selTokens > 0
          ? `~${totalTokens.toLocaleString('es-AR')} tokens (${selTokens} sel.)`
          : `~${totalTokens.toLocaleString('es-AR')} tokens`;
      }

      const activeTab = getActiveTab();
      const titleEl = document.getElementById('tokenCalcTitle');
      if (titleEl && activeTab) {
        titleEl.textContent = `Tokens · ${activeTab.title || 'Sin título.txt'}`;
      }

      const totalEl = document.getElementById('tokenCalcTotal');
      if (totalEl) totalEl.textContent = totalTokens.toLocaleString('es-AR');

      const selRow = document.getElementById('tokenCalcSelectionRow');
      const selVal = document.getElementById('tokenCalcSelectionVal');
      if (selRow && selVal) {
        if (selTokens > 0) {
          selVal.textContent = `~${selTokens.toLocaleString('es-AR')} tokens`;
          selRow.classList.remove('hidden');
        } else {
          selRow.classList.add('hidden');
        }
      }

      const wEl = document.getElementById('tokenCalcWords');
      const cEl = document.getElementById('tokenCalcChars');
      const rEl = document.getElementById('tokenCalcRatio');
      if (wEl) wEl.textContent = words.toLocaleString('es-AR');
      if (cEl) cEl.textContent = chars.toLocaleString('es-AR');
      if (rEl) rEl.textContent = totalTokens > 0 ? (chars / totalTokens).toFixed(1) : '0.0';

      const cfg = AI_TOKEN_PROFILES[profile] || AI_TOKEN_PROFILES.openai;
      const pctCtx = Math.min(100, (totalTokens / cfg.ctxLimit) * 100);
      const ctxLblEl = document.getElementById('tokenCalcCtxLabel');
      const pctEl = document.getElementById('tokenCalcCtx128');
      const barEl = document.getElementById('tokenCalcCtxBar');
      if (ctxLblEl) ctxLblEl.textContent = cfg.ctxLabel;
      if (pctEl) pctEl.textContent = `${pctCtx < 0.01 && totalTokens > 0 ? '<0.01' : pctCtx.toFixed(2)}%`;
      if (barEl) barEl.style.width = `${Math.max(totalTokens > 0 ? 1 : 0, pctCtx)}%`;
    }

    function toggleTokenCalculator(ev) {
      if (ev) ev.stopPropagation();
      const pop = document.getElementById('tokenCalculatorPopover');
      if (!pop) return;
      const isHidden = pop.classList.contains('hidden');
      closeAllMenus();
      if (isHidden) {
        updateCursorMetrics();
        pop.classList.remove('hidden');
      }
    }

    function closeTokenCalculator() {
      const pop = document.getElementById('tokenCalculatorPopover');
      if (pop) pop.classList.add('hidden');
    }

    // If a diagram shape is selected (even if not double-clicked yet), allow formatting buttons to format the shape's text!
    function ensureShapeTextReadyForFormatting() {
      if (appState.activeShapeContext && appState.activeShapeContext.textEl && document.body.contains(appState.activeShapeContext.textEl)) {
        return appState.activeShapeContext.textEl;
      }
      if (appState.activeDiagramId) {
        const rt = getDiagramRuntime(appState.activeDiagramId);
        if (rt && rt.selectedShapeId) {
          const widget = getDiagramWidgetById(appState.activeDiagramId);
          const shapeEl = widget ? widget.querySelector(`.diagram-shape[data-shape-id="${rt.selectedShapeId}"]`) : null;
          const textEl = shapeEl ? shapeEl.querySelector('.diagram-shape-text') : null;
          if (textEl) {
            textEl.setAttribute('contenteditable', 'true');
            rt.editingShapeId = rt.selectedShapeId;
            updateDiagramSelectionClasses(widget, appState.activeDiagramId);
            appState.activeShapeContext = {
              diagId: appState.activeDiagramId,
              shapeId: rt.selectedShapeId,
              textEl
            };
            const sel = window.getSelection();
            if (!sel || !textEl.contains(sel.anchorNode)) {
              const r = document.createRange();
              r.selectNodeContents(textEl);
              sel.removeAllRanges();
              sel.addRange(r);
              appState.savedRange = r.cloneRange();
            }
            return textEl;
          }
        }
      }
      return null;
    }

    function applyDirectSizeFormat(size) {
      flushPendingHistory();
      const shapeTextEl = ensureShapeTextReadyForFormatting();
      const rootEl = shapeTextEl || getActiveEditableRoot();
      if (!rootEl) return;
      restoreSavedSelection();

      const sel = window.getSelection();
      if (!sel) return;

      const blockClassMap = {
        grande: 'txt-grande',
        mediano: 'txt-mediano',
        chico: 'txt-chico'
      };
      const targetBlockClass = blockClassMap[size] || 'txt-mediano';

      if (rootEl.childNodes.length === 0 || (rootEl.childNodes.length === 1 && rootEl.firstChild.nodeName === 'BR')) {
        rootEl.innerHTML = `<div class="${targetBlockClass}"><br></div>`;
        const range = document.createRange();
        range.setStart(rootEl.firstChild, 0);
        range.collapse(true);
        sel.removeAllRanges();
        sel.addRange(range);
        setSizeCheckmarks(size);
        persistShapeTextIfActive();
        handleLiveSheetInput(true);
        return;
      }

      const applyClassToBlock = (block) => {
        if (!block || block === rootEl || block.classList.contains('diagram-widget') || block.classList.contains('table-widget') || block.classList.contains('code-widget') || block.classList.contains('math-widget')) return;
        block.classList.remove('txt-grande', 'txt-mediano', 'txt-chico');
        block.classList.add(targetBlockClass);
        block.querySelectorAll(':scope .inline-grande, :scope .inline-mediano, :scope .inline-chico').forEach(sp => {
          if (sp.closest('li, div, p, h1, h2, h3') === block) {
            sp.classList.remove('inline-grande', 'inline-mediano', 'inline-chico');
          }
        });
        if ((block.textContent || '') === '' && !block.querySelector('br, .diagram-widget, .table-widget, .code-widget, .math-widget, ul, ol')) {
          block.innerHTML = '<br>';
        }
      };

      const resolveTargetBlock = (targetNode) => {
        const el = targetNode?.nodeType === 1 ? targetNode : targetNode?.parentElement;
        const li = el?.closest?.('li');
        if (li && rootEl.contains(li)) return li;
        const blk = getOrWrapActiveLineBlock(rootEl, targetNode);
        if (blk && (blk.tagName === 'UL' || blk.tagName === 'OL')) return null;
        return blk;
      };

      if (sel.rangeCount > 0 && !sel.isCollapsed && rootEl.contains(sel.getRangeAt(0).commonAncestorContainer)) {
        const range = sel.getRangeAt(0);
        const targets = new Set();
        rootEl.querySelectorAll('li').forEach(li => {
          if (range.intersectsNode(li)) targets.add(li);
        });
        Array.from(rootEl.childNodes).forEach(child => {
          if (!range.intersectsNode(child)) return;
          if (child.nodeType === 1 && (child.tagName === 'UL' || child.tagName === 'OL')) return;
          if (child.nodeType === 1 && (child.classList.contains('diagram-widget') || child.classList.contains('table-widget') || child.classList.contains('code-widget') || child.classList.contains('math-widget'))) return;
          if (child.nodeType === 3 && !(child.nodeValue || '').trim()) return;
          if (child.nodeType === 1 && child.tagName === 'BR') return;
          const blk = resolveTargetBlock(child);
          if (blk) targets.add(blk);
        });
        if (targets.size === 0) {
          const fallback = resolveTargetBlock(range.startContainer);
          if (fallback) targets.add(fallback);
        }
        targets.forEach(applyClassToBlock);
      } else {
        let node = (sel.rangeCount > 0 && rootEl.contains(sel.anchorNode)) ? sel.anchorNode : rootEl.lastChild;
        if (node === rootEl && sel.rangeCount > 0 && rootEl.childNodes.length > 0) {
          const idx = Math.max(0, Math.min(sel.anchorOffset, rootEl.childNodes.length - 1));
          node = rootEl.childNodes[idx];
        }
        const block = resolveTargetBlock(node);
        if (block) {
          const wasEmpty = (block.textContent || '') === '' && !block.querySelector('br, .diagram-widget, .table-widget, .code-widget, .math-widget, ul, ol');
          applyClassToBlock(block);
          if (wasEmpty) {
            const nr = document.createRange();
            nr.setStart(block, 0);
            nr.collapse(true);
            sel.removeAllRanges();
            sel.addRange(nr);
            saveCurrentSelection();
          }
        }
      }

      setSizeCheckmarks(size);
      persistShapeTextIfActive();
      handleLiveSheetInput(true);
      showToast(`Tamaño: ${size.charAt(0).toUpperCase() + size.slice(1)}`);
    }

    function applyDirectFormat(type) {
      flushPendingHistory();
      const shapeTextEl = ensureShapeTextReadyForFormatting();
      const rootEl = shapeTextEl || getActiveEditableRoot();
      if (!rootEl) return;
      restoreSavedSelection();

      // If formatting inside a shape and selection is collapsed, select the shape's contents so B/I/S/Highlight formats the shape text immediately
      const sel = window.getSelection();
      if (shapeTextEl && sel && sel.isCollapsed && (shapeTextEl.innerText || '').trim().length > 0) {
        const r = document.createRange();
        r.selectNodeContents(shapeTextEl);
        sel.removeAllRanges();
        sel.addRange(r);
      }

      if (type === 'bold') {
        document.execCommand('bold', false, null);
      } else if (type === 'italic') {
        document.execCommand('italic', false, null);
      } else if (type === 'underline') {
        document.execCommand('underline', false, null);
      } else if (type === 'strike') {
        document.execCommand('strikeThrough', false, null);
      } else if (type === 'highlight') {
        normalizeHighlightsInEditor(rootEl);

        if (!sel || sel.rangeCount === 0) return;
        const range = sel.getRangeAt(0);
        const startHl = getEnclosingHighlightElement(range.startContainer, rootEl);

        if (sel.isCollapsed) {
          if (startHl) {
            appState.highlightTypingActive = false;
            updateHighlightButtonVisual(false);
            const marker = document.createTextNode('\u200B');
            const beforeRange = document.createRange();
            beforeRange.setStart(startHl, 0);
            beforeRange.setEnd(range.startContainer, range.startOffset);
            const afterRange = document.createRange();
            afterRange.setStart(range.startContainer, range.startOffset);
            afterRange.setEnd(startHl, startHl.childNodes.length);
            const atStart = beforeRange.toString().replace(/\u200B/g, '').length === 0;
            const atEnd = afterRange.toString().replace(/\u200B/g, '').length === 0;
            if (atStart) {
              startHl.before(marker);
            } else if (atEnd) {
              startHl.after(marker);
            } else {
              const tailFrag = afterRange.extractContents();
              const tailSpan = startHl.cloneNode(false);
              tailSpan.appendChild(tailFrag);
              startHl.after(marker, tailSpan);
            }
            const nr = document.createRange();
            nr.setStart(marker, 1);
            nr.collapse(true);
            sel.removeAllRanges();
            sel.addRange(nr);
            saveCurrentSelection();
          } else {
            document.execCommand('hiliteColor', false, '#fef08a');
            appState.highlightTypingActive = true;
            updateHighlightButtonVisual(true);
          }
        } else {
          const walker = document.createTreeWalker(rootEl, NodeFilter.SHOW_TEXT);
          const selectedTextNodes = [];
          let cur;
          while ((cur = walker.nextNode())) {
            if (!range.intersectsNode(cur)) continue;
            const len = (cur.nodeValue || '').length;
            const sOff = cur === range.startContainer ? range.startOffset : 0;
            const eOff = cur === range.endContainer ? range.endOffset : len;
            const slice = (cur.nodeValue || '').slice(sOff, eOff);
            if (slice.length > 0) {
              selectedTextNodes.push({ node: cur, text: slice, hl: Boolean(getEnclosingHighlightElement(cur, rootEl)) });
            }
          }
          const nonEmptyNodes = selectedTextNodes.filter(item => item.text.trim().length > 0);
          const checkNodes = nonEmptyNodes.length ? nonEmptyNodes : selectedTextNodes;
          const alreadyHighlighted = checkNodes.length > 0 && checkNodes.every(item => item.hl);

          if (alreadyHighlighted) {
            document.execCommand('hiliteColor', false, 'transparent');
            normalizeHighlightsInEditor(rootEl);
            updateHighlightButtonVisual(false);
          } else {
            document.execCommand('hiliteColor', false, '#fef08a');
            normalizeHighlightsInEditor(rootEl);
            updateHighlightButtonVisual(true);
          }
        }
      } else if (type === 'code') {
        insertCodeWidgetWithLang('javascript');
        return;
      }

      persistShapeTextIfActive();
      handleLiveSheetInput(true);
    }

    function handleListTabIndent(isOutdent, rootEl) {
      flushPendingHistory();
      const sel = window.getSelection();
      if (!sel || sel.rangeCount === 0) return;
      const origRange = sel.getRangeAt(0);
      const savedStartContainer = origRange.startContainer;
      const savedStartOffset = origRange.startOffset;
      const savedEndContainer = origRange.endContainer;
      const savedEndOffset = origRange.endOffset;

      let selectedLis = [];
      if (!sel.isCollapsed) {
        selectedLis = Array.from(rootEl.querySelectorAll('li')).filter(li => {
          if (!origRange.intersectsNode(li)) return false;
          // Exclude parent <li> if a nested descendant <li> is also selected
          return !Array.from(li.querySelectorAll('li')).some(childLi => origRange.intersectsNode(childLi) && childLi !== li && origRange.startContainer !== li.firstChild);
        });
        if (!selectedLis.length) {
          const anchorEl = sel.anchorNode.nodeType === 3 ? sel.anchorNode.parentElement : sel.anchorNode;
          const li = anchorEl ? anchorEl.closest('li') : null;
          if (li && rootEl.contains(li)) selectedLis = [li];
        } else {
          // Keep only outermost selected <li> elements at the same parentList when moving subtrees
          const selSet = new Set(selectedLis);
          selectedLis = selectedLis.filter(li => {
            let p = li.parentElement?.closest('li');
            while (p && rootEl.contains(p)) {
              if (selSet.has(p)) return false;
              p = p.parentElement?.closest('li');
            }
            return true;
          });
        }
      } else {
        const anchorEl = sel.anchorNode.nodeType === 3 ? sel.anchorNode.parentElement : sel.anchorNode;
        const li = anchorEl ? anchorEl.closest('li') : null;
        if (li && rootEl.contains(li)) selectedLis = [li];
      }
      if (!selectedLis.length) return;

      let changed = false;
      if (isOutdent) {
        // Process bottom-up so siblings in the same nested list stay in order when moved after parentLi
        const ordered = [...selectedLis].reverse();
        const rootOutdentLis = [];
        for (const li of ordered) {
          const parentList = li.parentElement;
          const parentLi = parentList?.parentElement?.closest('li');
          if (parentLi && rootEl.contains(parentLi)) {
            const nextItems = document.createElement(parentList.tagName.toLowerCase());
            while (li.nextElementSibling) nextItems.appendChild(li.nextElementSibling);
            parentLi.after(li);
            if (nextItems.children.length) {
              const existingSub = li.querySelector(':scope > ' + nextItems.tagName.toLowerCase());
              if (existingSub) {
                while (nextItems.firstElementChild) existingSub.appendChild(nextItems.firstElementChild);
              } else {
                li.appendChild(nextItems);
              }
            }
            if (!parentList.children.length) parentList.remove();
            changed = true;
          } else {
            rootOutdentLis.push(li);
          }
        }
        if (rootOutdentLis.length > 0 && selectedLis.length === rootOutdentLis.length) {
          document.execCommand('outdent', false, null);
          changed = true;
        }
      } else {
        for (const li of selectedLis) {
          const parentList = li.parentElement;
          const prevLi = li.previousElementSibling;
          if (!parentList || (parentList.tagName !== 'OL' && parentList.tagName !== 'UL') || !prevLi || prevLi.tagName !== 'LI') {
            // Cannot indent the first item of a list without creating invalid nested <ul><ul><li>
            continue;
          }
          let subList = prevLi.querySelector(':scope > ' + parentList.tagName.toLowerCase());
          if (!subList) {
            subList = document.createElement(parentList.tagName.toLowerCase());
            prevLi.appendChild(subList);
          }
          subList.appendChild(li);
          changed = true;
        }
      }

      if (!changed) return;

      try {
        if (rootEl.contains(savedStartContainer) && rootEl.contains(savedEndContainer)) {
          const restored = document.createRange();
          const sMax = savedStartContainer.nodeType === 3 ? savedStartContainer.length : savedStartContainer.childNodes.length;
          const eMax = savedEndContainer.nodeType === 3 ? savedEndContainer.length : savedEndContainer.childNodes.length;
          restored.setStart(savedStartContainer, Math.min(savedStartOffset, sMax));
          restored.setEnd(savedEndContainer, Math.min(savedEndOffset, eMax));
          sel.removeAllRanges();
          sel.addRange(restored);
        }
      } catch (_) {}

      persistShapeTextIfActive();
      handleLiveSheetInput(true);
    }

    function applyListType(styleType) {
      flushPendingHistory();
      const shapeTextEl = ensureShapeTextReadyForFormatting();
      const rootEl = shapeTextEl || getActiveEditableRoot();
      if (!rootEl) return;
      restoreSavedSelection();

      const listClassMap = {
        'disc':        { ordered: false, cls: 'list-disc-style' },
        'circle':      { ordered: false, cls: 'list-circle-style' },
        'square':      { ordered: false, cls: 'list-square-style' },
        'dash':        { ordered: false, cls: 'list-dash-style' },
        'decimal':     { ordered: true,  cls: 'list-decimal-style' },
        'lower-alpha': { ordered: true,  cls: 'list-alpha-style' },
        'lower-roman': { ordered: true,  cls: 'list-roman-style' }
      };
      const spec = listClassMap[styleType] || listClassMap['disc'];
      const isOrdered = spec.ordered;
      const targetClass = spec.cls;

      const sel = window.getSelection();
      let existingList = null;
      if (sel && sel.rangeCount > 0) {
        let node = sel.anchorNode;
        while (node && node !== rootEl) {
          if (node.nodeType === 1 && (node.tagName === 'UL' || node.tagName === 'OL')) {
            existingList = node;
            break;
          }
          node = node.parentNode;
        }
      }

      if (existingList) {
        const desiredTag = isOrdered ? 'OL' : 'UL';
        if (existingList.tagName !== desiredTag) {
          const replacementList = document.createElement(desiredTag);
          const {anchorNode, anchorOffset, focusNode, focusOffset} = sel;
          while (existingList.firstChild) replacementList.appendChild(existingList.firstChild);
          replacementList.className = targetClass;
          existingList.replaceWith(replacementList);
          sel.setBaseAndExtent(anchorNode === existingList ? replacementList : anchorNode, anchorOffset,
            focusNode === existingList ? replacementList : focusNode, focusOffset);
        } else if (!existingList.classList.contains(targetClass)) {
          // Switching to a different style of the same list kind (e.g. disc -> square or 1. -> a.)
          existingList.className = targetClass;
        } else {
          // Clicking the exact same active style toggles the list off
          document.execCommand(isOrdered ? 'insertOrderedList' : 'insertUnorderedList', false, null);
        }
      } else {
        document.execCommand(isOrdered ? 'insertOrderedList' : 'insertUnorderedList', false, null);
        const newSel = window.getSelection();
        if (newSel && newSel.rangeCount > 0) {
          let n = newSel.anchorNode;
          while (n && n !== rootEl) {
            if (n.nodeType === 1 && (n.tagName === 'UL' || n.tagName === 'OL')) {
              n.className = targetClass;
              break;
            }
            n = n.parentNode;
          }
        }
      }

      persistShapeTextIfActive();
      handleLiveSheetInput(true);
    }

    function renderSheetContent(editor, tab) {
      editor.innerHTML = tab.html || '<div><br></div>';
      normalizeHighlightsInEditor(editor);
      editor.querySelectorAll('.diagram-widget').forEach(mountDiagramWidget);
      editor.querySelectorAll('.table-widget').forEach(mountTableWidget);
      editor.querySelectorAll('.code-widget').forEach(mountCodeWidget);
      editor.querySelectorAll('.math-widget').forEach(mountMathWidget);
      editor.dataset.tabId = tab.id;
      scheduleSpellingHighlights();
      if (!tabHistory[tab.id]) tabHistory[tab.id] = { undo: [editor.innerHTML], redo: [] };
    }

    function renderActiveSheet() {
      const tab = getActiveTab();
      const editor = getActiveEditor();
      if (editor && tab) renderSheetContent(editor, tab);
      updateCursorMetrics();
      applyVisualPreferences();
      if (!document.getElementById('findReplaceBar').classList.contains('hidden')) runFindPreview();
    }

    function applyVisualPreferences() {
      const editors = document.querySelectorAll('#liveSheetEditor, #splitSheetEditor');
      const statusBar = document.getElementById('classicStatusBar');

      const computedPx = Math.round(17 * (appState.zoomPercent / 100));
      editors.forEach(editor => {
        editor.style.fontSize = `${computedPx}px`;
        editor.style.whiteSpace = appState.wordWrap ? 'pre-wrap' : 'pre';
      });
      const checkAc = document.getElementById('menuCheckAutocomplete');
      if (checkAc) checkAc.textContent = appState.wordAutocomplete ? '✓' : '';
      refreshSpellingPreferences();
      if (statusBar) {
        statusBar.classList.toggle('hidden', !appState.showStatusBar);
      }

      document.getElementById('menuCheckWrap').textContent = appState.wordWrap ? '✓' : '';
      document.getElementById('menuCheckStatus').textContent = appState.showStatusBar ? '✓' : '';
      document.getElementById('menuCheckDarkMode').textContent = appState.darkMode ? '✓' : '';

      document.getElementById('statusWrapLabel').textContent = appState.lang === 'en'
        ? `Word wrap: ${appState.wordWrap ? 'On' : 'Off'}`
        : `Ajuste de línea: ${appState.wordWrap ? 'Sí' : 'No'}`;
      document.getElementById('statusZoomLabel').textContent = `${appState.zoomPercent}%`;
    }

    // ==========================================
    // MENU BAR OPERATIONS
    // ==========================================
    function syncMenuTriggerStates() {
      document.querySelectorAll('nav .dropdown-panel[id]').forEach(panel => {
        const trigger = panel.parentElement?.querySelector('.menu-trigger');
        if (!trigger) return;
        const isOpen = !panel.classList.contains('hidden');
        trigger.classList.toggle('is-open', isOpen);
        trigger.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
      });
    }

    function toggleMenu(menuId) {
      document.querySelectorAll('nav .dropdown-panel[id]').forEach(el => {
        if (el.id === menuId) {
          el.classList.toggle('hidden');
        } else {
          el.classList.add('hidden');
        }
      });
      syncMenuTriggerStates();
    }

    function closeAllMenus() {
      closeAllWidgetDropdowns();
      closeScienceAutocomplete();
      if (typeof closeCommandPalette === 'function') closeCommandPalette();
      if (typeof closeWordAutocomplete === 'function') closeWordAutocomplete();
      if (typeof closeDiagramContextMenu === 'function') closeDiagramContextMenu();
      document.querySelectorAll('nav .dropdown-panel[id]').forEach(el => el.classList.add('hidden'));
      syncMenuTriggerStates();
      closeTabContextMenu();
    }

    // undoEdit() and redoEdit() are powered by the unified per-tab History Stack above

    function cutSelection() {
      const rootEl = getActiveEditableRoot();
      if (!rootEl) return;
      rootEl.focus();
      document.execCommand('cut');
      persistShapeTextIfActive();
      handleLiveSheetInput();
      showToast('Texto cortado');
    }

    function copySelectionOrAll() {
      const ae = document.activeElement;
      const inEditorTextInput = ae && (ae.tagName === 'TEXTAREA' || ae.tagName === 'INPUT') && ae.closest('#liveSheetEditor, #splitSheetEditor');
      let text = '';
      if (inEditorTextInput && typeof ae.selectionStart === 'number' && ae.selectionStart !== ae.selectionEnd) {
        text = ae.value.slice(ae.selectionStart, ae.selectionEnd);
      } else {
        const sel = window.getSelection();
        text = (sel && sel.toString()) ? sel.toString() : getPlainTextFromEditor();
      }
      Promise.resolve(writeTextToSystemClipboard(text)).then(() => {
        showToast(typeof t === 'function' ? t('✓ Copiado al portapapeles', '✓ Copied to clipboard') : '✓ Copiado al portapapeles');
      }, () => {
        showToast(typeof t === 'function' ? t('No se pudo copiar al portapapeles', 'Could not copy to clipboard') : 'No se pudo copiar al portapapeles');
      });
    }

    function selectAllText() {
      const rootEl = getActiveEditableRoot();
      if (!rootEl) return;
      rootEl.focus();
      const range = document.createRange();
      range.selectNodeContents(rootEl);
      const sel = window.getSelection();
      sel.removeAllRanges();
      sel.addRange(range);
      updateCursorMetrics();
    }

    let lastFocusedEditorTextarea = null;
    document.addEventListener('focusin', (e) => {
      const tgt = e.target;
      if (tgt && tgt.tagName === 'TEXTAREA' && tgt.closest('#liveSheetEditor, #splitSheetEditor')) {
        lastFocusedEditorTextarea = tgt;
      } else if (tgt && tgt.isContentEditable && tgt.closest('#liveSheetEditor, #splitSheetEditor')) {
        lastFocusedEditorTextarea = null;
      }
    }, true);

    function transformSelectionCase(mode) {
      const editor = getActiveEditor();
      const ae = document.activeElement;
      let targetTextarea = (ae && ae.tagName === 'TEXTAREA' && ae.closest('#liveSheetEditor, #splitSheetEditor') && ae.selectionStart !== ae.selectionEnd)
        ? ae
        : null;

      let sel = window.getSelection();
      const hasLiveEditorSelection = Boolean(
        editor && sel && sel.rangeCount > 0 && !sel.isCollapsed && sel.toString() && editor.contains(sel.anchorNode)
      );

      if (!targetTextarea && !hasLiveEditorSelection && lastFocusedEditorTextarea &&
          lastFocusedEditorTextarea.isConnected &&
          lastFocusedEditorTextarea.closest('#liveSheetEditor, #splitSheetEditor') &&
          lastFocusedEditorTextarea.selectionStart !== lastFocusedEditorTextarea.selectionEnd) {
        targetTextarea = lastFocusedEditorTextarea;
      }

      if (targetTextarea) {
        const start = targetTextarea.selectionStart;
        const end = targetTextarea.selectionEnd;
        const selected = targetTextarea.value.slice(start, end);
        if (!selected) {
          showToast('Seleccioná texto primero para cambiar mayúsculas/minúsculas');
          return;
        }
        const hostEditor = targetTextarea.closest('#liveSheetEditor, #splitSheetEditor');
        if (hostEditor && typeof selectEditingPane === 'function') {
          selectEditingPane(hostEditor.id === 'splitSheetEditor');
        }
        const activeTab = getActiveTab();
        if (activeTab && hostEditor) {
          if (typeof flushPendingHistory === 'function') flushPendingHistory(activeTab.id);
          if (typeof recordHistorySnapshotNow === 'function') recordHistorySnapshotNow(activeTab.id, hostEditor.innerHTML);
        }
        const converted = mode === 'upper' ? selected.toUpperCase() : selected.toLowerCase();
        targetTextarea.focus();
        targetTextarea.setRangeText(converted, start, end, 'select');
        targetTextarea.dispatchEvent(new Event('input', { bubbles: true }));
        if (activeTab && typeof scheduleHistorySnapshot === 'function') {
          scheduleHistorySnapshot(activeTab.id, true);
        }
        return;
      }

      if (!hasLiveEditorSelection) {
        restoreSavedSelection();
        sel = window.getSelection();
      }
      const activeEditor = getActiveEditor();
      if (!activeEditor || !sel || sel.rangeCount === 0 || sel.isCollapsed || !sel.toString() || !activeEditor.contains(sel.anchorNode)) {
        showToast('Seleccioná texto primero para cambiar mayúsculas/minúsculas');
        return;
      }

      const range = sel.getRangeAt(0);
      const targets = [];
      if (range.startContainer === range.endContainer && range.startContainer.nodeType === Node.TEXT_NODE) {
        const tn = range.startContainer;
        const ce = tn.parentElement?.closest('[contenteditable]');
        if (ce && ce.getAttribute('contenteditable') !== 'false') {
          targets.push({ node: tn, start: range.startOffset, end: range.endOffset });
        }
      } else {
        const walker = document.createTreeWalker(range.commonAncestorContainer, NodeFilter.SHOW_TEXT);
        let cur = walker.currentNode;
        while (cur) {
          if (cur.nodeType === Node.TEXT_NODE && cur.length > 0 && range.intersectsNode(cur)) {
            const parent = cur.parentElement;
            const ce = parent?.closest('[contenteditable]');
            const blocked = parent?.closest('button, select, input, textarea, script, style, .math-source-editor, .code-highlight-layer');
            if (ce && ce.getAttribute('contenteditable') !== 'false' && !blocked) {
              const s = cur === range.startContainer ? range.startOffset : 0;
              const e = cur === range.endContainer ? range.endOffset : cur.length;
              if (e > s) targets.push({ node: cur, start: s, end: e });
            }
          }
          cur = walker.nextNode();
        }
      }

      if (!targets.length) {
        showToast('Seleccioná texto primero para cambiar mayúsculas/minúsculas');
        return;
      }

      const activeTab = getActiveTab();
      if (activeTab) {
        if (typeof flushPendingHistory === 'function') flushPendingHistory(activeTab.id);
        if (typeof recordHistorySnapshotNow === 'function') recordHistorySnapshotNow(activeTab.id, activeEditor.innerHTML);
      }

      let lastConvertedLen = 0;
      const touchedTables = new Set();
      const touchedShapes = new Set();
      targets.forEach((entry, idx) => {
        const piece = entry.node.nodeValue.slice(entry.start, entry.end);
        const converted = mode === 'upper' ? piece.toUpperCase() : piece.toLowerCase();
        entry.node.replaceData(entry.start, entry.end - entry.start, converted);
        const parentEl = entry.node.parentElement;
        const tbl = parentEl?.closest?.('.table-widget');
        if (tbl) touchedTables.add(tbl);
        const shapeEl = parentEl?.closest?.('.diagram-shape');
        if (shapeEl) touchedShapes.add(shapeEl);
        if (idx === targets.length - 1) {
          lastConvertedLen = converted.length;
        }
      });

      touchedTables.forEach(tbl => {
        if (typeof saveTableStateFromDOM === 'function') saveTableStateFromDOM(tbl);
      });
      if (touchedShapes.size > 0 && typeof parseDiagramState === 'function' && typeof saveDiagramState === 'function') {
        const diagUpdates = new Map();
        touchedShapes.forEach(shapeEl => {
          const diagWidget = shapeEl.closest('.diagram-widget');
          const shapeId = shapeEl.getAttribute('data-shape-id');
          const textEl = shapeEl.querySelector('.diagram-shape-text');
          if (!diagWidget || !shapeId || !textEl) return;
          if (!diagUpdates.has(diagWidget)) diagUpdates.set(diagWidget, parseDiagramState(diagWidget));
          const st = diagUpdates.get(diagWidget);
          const sh = st.shapes.find(s => s.id === shapeId);
          if (sh) {
            sh.html = typeof sanitizeRichHtml === 'function' ? sanitizeRichHtml(textEl.innerHTML, 'shape') : textEl.innerHTML;
            sh.text = textEl.innerText;
          }
        });
        diagUpdates.forEach((st, diagWidget) => saveDiagramState(diagWidget, st));
      }

      try {
        const newRange = document.createRange();
        const first = targets[0];
        const last = targets[targets.length - 1];
        newRange.setStart(first.node, Math.min(first.start, first.node.length));
        newRange.setEnd(last.node, Math.min(last.start + lastConvertedLen, last.node.length));
        sel.removeAllRanges();
        sel.addRange(newRange);
      } catch (e) {}

      saveCurrentSelection();
      persistShapeTextIfActive();
      handleLiveSheetInput(true);
      if (activeTab && typeof scheduleHistorySnapshot === 'function') {
        scheduleHistorySnapshot(activeTab.id, true);
      }
    }

    function toggleWordWrap() {
      appState.wordWrap = !appState.wordWrap;
      saveTabsToStorage();
      applyVisualPreferences();
      showToast(`Ajuste de línea: ${appState.wordWrap ? 'Activado' : 'Desactivado'}`);
    }

    function changeZoom(delta) {
      appState.zoomPercent = Math.min(200, Math.max(70, appState.zoomPercent + delta));
      saveTabsToStorage();
      applyVisualPreferences();
    }

    function resetZoom() {
      appState.zoomPercent = 100;
      saveTabsToStorage();
      applyVisualPreferences();
    }

    function toggleStatusBar() {
      appState.showStatusBar = !appState.showStatusBar;
      saveTabsToStorage();
      applyVisualPreferences();
    }

    function bindEditorTopPaddingClicks() {
      ['liveSheetEditor', 'splitSheetEditor'].forEach(id => {
        const ed = document.getElementById(id);
        if (!ed || ed.dataset.topPaddingBound === '1') return;
        ed.dataset.topPaddingBound = '1';
        ed.addEventListener('mousedown', (e) => {
          if (e.button !== 0 || e.target !== ed) return;
          const first = ed.firstElementChild;
          if (!isWidgetEl(first)) return;
          if (e.clientY <= first.getBoundingClientRect().top + 4) {
            e.preventDefault();
            if (typeof selectEditingPane === 'function') selectEditingPane(ed.id === 'splitSheetEditor');
            insertEmptyLineBeforeWidget(ed, first);
          }
        });
      });
    }

    let cursorSelectionRaf = null;
    let cursorSelectionListenerBound = false;

    function handleDocumentSelectionChange() {
      const editor = getActiveEditor();
      if (!editor) return;
      const activeEl = document.activeElement;
      const inTextarea = Boolean(activeEl?.matches?.('.code-input-layer, .math-input-layer') && editor.contains(activeEl));
      const sel = window.getSelection();
      const inSelection = Boolean(sel && sel.rangeCount > 0 && (editor.contains(sel.focusNode) || editor.contains(sel.anchorNode)));
      if (!inTextarea && !inSelection) return;
      if (cursorSelectionRaf) return;
      cursorSelectionRaf = requestAnimationFrame(() => {
        cursorSelectionRaf = null;
        updateCursorMetrics();
      });
    }

    function bindEditorCursorTracking() {
      if (!cursorSelectionListenerBound) {
        cursorSelectionListenerBound = true;
        document.addEventListener('selectionchange', handleDocumentSelectionChange);
      }
      ['liveSheetEditor', 'splitSheetEditor'].forEach(id => {
        const ed = document.getElementById(id);
        if (!ed || ed.dataset.cursorTrackingBound === '1') return;
        ed.dataset.cursorTrackingBound = '1';
        ['keyup', 'click', 'mouseup', 'select', 'focusin'].forEach(evt => {
          ed.addEventListener(evt, (e) => {
            if (e.target?.matches?.('.code-input-layer, .math-input-layer')) {
              updateCursorMetrics();
            }
          });
        });
      });
    }

    function bindDragDropGuards() {
      if (document.documentElement.dataset.dragDropGuardsBound === '1') return;
      document.documentElement.dataset.dragDropGuardsBound = '1';
      window.addEventListener('dragover', (e) => {
        const targetEl = e.target?.nodeType === 1 ? e.target : e.target?.parentElement;
        if (targetEl?.matches?.('input[type="file"]')) return;
        const types = Array.from(e.dataTransfer?.types || []);
        if (types.includes('Files')) {
          e.preventDefault();
          if (e.dataTransfer) e.dataTransfer.dropEffect = 'none';
        }
      });
      window.addEventListener('drop', (e) => {
        const targetEl = e.target?.nodeType === 1 ? e.target : e.target?.parentElement;
        if (targetEl?.matches?.('input[type="file"]')) return;
        const types = Array.from(e.dataTransfer?.types || []);
        if (types.includes('Files')) {
          e.preventDefault();
          return;
        }
        const editor = targetEl?.closest?.('#liveSheetEditor, #splitSheetEditor');
        if (!editor) {
          if (types.includes('text/uri-list') || types.includes('text/html')) e.preventDefault();
          return;
        }
        if (targetEl?.matches?.('textarea, input')) return;
        const html = e.dataTransfer?.getData('text/html') || '';
        const text = e.dataTransfer?.getData('text/plain') || '';
        if (html) {
          e.preventDefault();
          const inTableCell = Boolean(targetEl?.closest?.('.table-widget th[contenteditable="true"], .table-widget td[contenteditable="true"]'));
          const inShapeText = Boolean(targetEl?.closest?.('.diagram-shape-text[contenteditable="true"]'));
          const inSubWidget = Boolean(targetEl?.closest?.('.table-widget, .diagram-widget, .code-widget, .math-widget'));
          if (inSubWidget && !inTableCell && !inShapeText) return;
          const mode = inTableCell ? 'cell' : inShapeText ? 'shape' : 'sheet';
          const clean = sanitizeRichHtml(html, mode);
          if (clean) document.execCommand('insertHTML', false, clean);
          else if (text) document.execCommand('insertText', false, text);
          handleLiveSheetInput(true);
        }
      });
    }

    function initEditorBindings() {
      bindEditorTopPaddingClicks();
      bindEditorCursorTracking();
      bindDragDropGuards();
    }

    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', initEditorBindings);
    } else {
      initEditorBindings();
    }
