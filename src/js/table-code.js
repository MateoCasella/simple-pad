// ==========================================
    // 2. INTERACTIVE TABLE WIDGET (WITH GREEN + ROW & COLUMN BUTTONS)
    // ==========================================
    function parseTableState(widget) {
      try {
        const raw = widget.getAttribute('data-state');
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && Array.isArray(parsed.headers) && Array.isArray(parsed.rows)) {
            return {
              headers: parsed.headers.map(h => typeof h === 'string' ? h : ''),
              rows: parsed.rows.filter(Array.isArray).map(row => row.map(c => typeof c === 'string' ? c : ''))
            };
          }
        }
      } catch (e) {}
      return {
        headers: ['', '', ''],
        rows: [
          ['', '', ''],
          ['', '', '']
        ]
      };
    }

    function saveTableStateFromDOM(widget) {
      const headers = Array.from(widget.querySelectorAll('thead th')).map(th => th.innerHTML);
      const rows = Array.from(widget.querySelectorAll('tbody tr')).map(tr =>
        Array.from(tr.querySelectorAll('td')).map(td => td.innerHTML)
      );
      widget.setAttribute('data-state', JSON.stringify({ headers, rows }));
      const editor = getActiveEditor();
      const tab = getActiveTab();
      if (editor && tab) {
        tab.html = editor.innerHTML;
        if (typeof scheduleSaveTabsToStorage === 'function') scheduleSaveTabsToStorage();
        else saveTabsToStorage();
      }
    }

    function recordTableCellFocus(tblId, rowIdx, colIdx) {
      tableActiveCell[tblId] = { rowIdx, colIdx };
    }

    function mountTableWidget(widget) {
      const tblId = ensureSafeWidgetId(widget, 'data-table-id', 'tbl');
      widget.setAttribute('contenteditable', 'false');
      widget.onclick = (ev) => {
        if (ev.target === widget) {
          ev.stopPropagation();
          let nextEl = widget.nextElementSibling;
          if (!nextEl || nextEl.getAttribute('contenteditable') === 'false') {
            nextEl = document.createElement('div');
            nextEl.innerHTML = '<br>';
            widget.after(nextEl);
          }
          const range = document.createRange();
          range.selectNodeContents(nextEl);
          range.collapse(true);
          const sel = window.getSelection();
          sel.removeAllRanges();
          sel.addRange(range);
          getActiveEditor().focus();
        }
      };
      const st = parseTableState(widget);
      const cleanHeaders = st.headers.map(h => sanitizeRichHtml(h, 'cell'));
      const cleanRows = st.rows.map(row => row.map(c => sanitizeRichHtml(c, 'cell')));
      if (JSON.stringify(cleanHeaders) !== JSON.stringify(st.headers) || JSON.stringify(cleanRows) !== JSON.stringify(st.rows)) {
        st.headers = cleanHeaders;
        st.rows = cleanRows;
        widget.setAttribute('data-state', JSON.stringify(st));
      }
      const cellSpell = (typeof shouldUseNativeSpellcheck === 'function'
        ? shouldUseNativeSpellcheck()
        : (typeof appState !== 'undefined' && appState.spellingMode !== 'off' && (!!window.simplePadDesktop?.isDesktop || !window.CSS?.highlights)))
        ? 'true'
        : 'false';

      const thsHtml = st.headers.map((h, cIdx) =>
        `<th contenteditable="true" spellcheck="${cellSpell}" onfocus="recordTableCellFocus('${tblId}', -1, ${cIdx})" onclick="recordTableCellFocus('${tblId}', -1, ${cIdx})" onkeydown="handleTableCellKeyDown(event, '${tblId}', -1, ${cIdx})" oninput="handleTableCellInput('${tblId}')">${h || '<br>'}</th>`
      ).join('');
      const trsHtml = st.rows.map((row, rIdx) => {
        const tds = row.map((c, cIdx) =>
          `<td contenteditable="true" spellcheck="${cellSpell}" onfocus="recordTableCellFocus('${tblId}', ${rIdx}, ${cIdx})" onclick="recordTableCellFocus('${tblId}', ${rIdx}, ${cIdx})" onkeydown="handleTableCellKeyDown(event, '${tblId}', ${rIdx}, ${cIdx})" oninput="handleTableCellInput('${tblId}')">${c || '<br>'}</td>`
        ).join('');
        return `<tr>${tds}</tr>`;
      }).join('');

      widget.innerHTML = `
        <div class="inline-flex flex-col items-start gap-1">
          <div class="flex items-start gap-1">
            <table>
              <thead><tr>${thsHtml}</tr></thead>
              <tbody>${trsHtml}</tbody>
            </table>
            <!-- Compact Column Icons (+ / −) -->
            <div class="flex flex-col gap-1 pt-0.5">
              <button type="button" onmousedown="event.preventDefault(); event.stopPropagation(); addColumnToTableWidget('${tblId}')" title="Agregar columna" aria-label="Agregar columna" class="btn-add-col w-5 h-5 rounded bg-slate-200 hover:bg-slate-300 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-slate-600 dark:text-zinc-300 flex items-center justify-center transition">
                <svg class="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
              </button>
              <button type="button" onmousedown="event.preventDefault(); event.stopPropagation(); removeColumnFromTableWidget('${tblId}')" title="Eliminar columna" aria-label="Eliminar columna" class="btn-del-col w-5 h-5 rounded bg-slate-200 hover:bg-slate-300 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-slate-600 dark:text-zinc-300 flex items-center justify-center transition">
                <svg class="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"><line x1="5" y1="12" x2="19" y2="12"></line></svg>
              </button>
            </div>
          </div>
          <div class="w-full flex items-center justify-between gap-2 pr-6">
            <!-- Compact Row Icons (+ / −) -->
            <div class="flex items-center gap-1">
              <button type="button" onmousedown="event.preventDefault(); event.stopPropagation(); addRowToTableWidget('${tblId}')" title="Agregar fila" aria-label="Agregar fila" class="btn-add-row w-5 h-5 rounded bg-slate-200 hover:bg-slate-300 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-slate-600 dark:text-zinc-300 flex items-center justify-center transition">
                <svg class="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
              </button>
              <button type="button" onmousedown="event.preventDefault(); event.stopPropagation(); removeRowFromTableWidget('${tblId}')" title="Eliminar fila" aria-label="Eliminar fila" class="btn-del-row w-5 h-5 rounded bg-slate-200 hover:bg-slate-300 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-slate-600 dark:text-zinc-300 flex items-center justify-center transition">
                <svg class="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"><line x1="5" y1="12" x2="19" y2="12"></line></svg>
              </button>
            </div>
            <!-- Compact Gray Copy & Delete Table Icons -->
            <div class="flex items-center gap-0.5">
              <button type="button" onmousedown="event.preventDefault(); event.stopPropagation(); copyTableWidget('${tblId}', this)" title="Copiar tabla (Ctrl+V para pegar)" aria-label="Copiar tabla" class="btn-copy-table w-5 h-5 rounded hover:bg-slate-200/80 dark:hover:bg-zinc-800 text-slate-400 hover:text-slate-600 dark:text-zinc-500 dark:hover:text-zinc-300 flex items-center justify-center transition">
                <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path></svg>
              </button>
              <button type="button" onmousedown="event.preventDefault(); event.stopPropagation(); removeTableWidget('${tblId}')" title="Eliminar tabla" aria-label="Eliminar tabla" class="btn-remove-table w-5 h-5 rounded hover:bg-slate-200/80 dark:hover:bg-zinc-800 text-slate-400 hover:text-slate-600 dark:text-zinc-500 dark:hover:text-zinc-300 flex items-center justify-center transition">
                <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
              </button>
            </div>
          </div>
        </div>
      `;
    }

    function handleTableCellInput(tblId) {
      if (!isValidSafeId(tblId)) return;
      const widget = getActiveEditor().querySelector(`.table-widget[data-table-id="${tblId}"]`);
      if (widget) saveTableStateFromDOM(widget);
    }

    function focusTableCell(tblId, rowIdx, colIdx) {
      if (!isValidSafeId(tblId)) return;
      const widget = getActiveEditor().querySelector(`.table-widget[data-table-id="${tblId}"]`);
      if (!widget) return;
      let targetCell = null;
      if (rowIdx < 0) {
        const ths = widget.querySelectorAll('thead th');
        targetCell = ths[Math.min(Math.max(0, colIdx), ths.length - 1)];
      } else {
        const trs = widget.querySelectorAll('tbody tr');
        const tr = trs[Math.min(Math.max(0, rowIdx), trs.length - 1)];
        if (tr) {
          const tds = tr.querySelectorAll('td');
          targetCell = tds[Math.min(Math.max(0, colIdx), tds.length - 1)];
        }
      }
      if (targetCell) {
        targetCell.focus();
        const r = document.createRange();
        r.selectNodeContents(targetCell);
        r.collapse(false);
        const sel = window.getSelection();
        sel.removeAllRanges();
        sel.addRange(r);
        if (typeof updateCursorMetrics === 'function') updateCursorMetrics();
      }
    }

    function handleTableCellKeyDown(e, tblId, rowIdx, colIdx) {
      if (!isValidSafeId(tblId)) return;
      const widget = getActiveEditor().querySelector(`.table-widget[data-table-id="${tblId}"]`);
      if (!widget) return;
      const st = parseTableState(widget);
      const totalCols = Math.max(1, st.headers.length);
      const totalRows = st.rows.length;

      // Tab / Shift+Tab cell navigation (and auto-add row on Tab at last cell)
      if (e.key === 'Tab') {
        e.preventDefault();
        e.stopPropagation();
        if (e.shiftKey) {
          if (colIdx > 0) {
            focusTableCell(tblId, rowIdx, colIdx - 1);
          } else if (rowIdx > -1) {
            focusTableCell(tblId, rowIdx - 1, totalCols - 1);
          }
        } else {
          if (colIdx < totalCols - 1) {
            focusTableCell(tblId, rowIdx, colIdx + 1);
          } else if (rowIdx < totalRows - 1) {
            focusTableCell(tblId, rowIdx + 1, 0);
          } else {
            // Last cell of last row -> insert new row and jump to its first cell
            addRowToTableWidget(tblId);
            focusTableCell(tblId, totalRows, 0);
          }
        }
        return;
      }

      // Direct Alt + Arrow shortcuts to add/remove rows and columns
      if (e.altKey) {
        if (e.key === 'ArrowDown') {
          e.preventDefault();
          e.stopPropagation();
          addRowToTableWidget(tblId);
          focusTableCell(tblId, totalRows, colIdx);
        } else if (e.key === 'ArrowUp') {
          e.preventDefault();
          e.stopPropagation();
          if (rowIdx < 0) {
            showToast(t('No se puede eliminar la fila de encabezado', 'Cannot delete the header row'));
            return;
          }
          recordTableCellFocus(tblId, rowIdx, colIdx);
          removeRowFromTableWidget(tblId);
          focusTableCell(tblId, Math.max(0, Math.min(rowIdx, totalRows - 2)), colIdx);
        } else if (e.key === 'ArrowRight') {
          e.preventDefault();
          e.stopPropagation();
          addColumnToTableWidget(tblId);
          focusTableCell(tblId, rowIdx, totalCols);
        } else if (e.key === 'ArrowLeft') {
          e.preventDefault();
          e.stopPropagation();
          recordTableCellFocus(tblId, rowIdx, colIdx);
          removeColumnFromTableWidget(tblId);
          focusTableCell(tblId, rowIdx, Math.max(0, Math.min(colIdx, totalCols - 2)));
        }
      }
    }

    function addRowToTableWidget(tblId) {
      if (!isValidSafeId(tblId)) return;
      const widget = getActiveEditor().querySelector(`.table-widget[data-table-id="${tblId}"]`);
      if (!widget) return;
      saveTableStateFromDOM(widget);
      const st = parseTableState(widget);
      const colCount = Math.max(1, st.headers.length);
      st.rows.push(new Array(colCount).fill(''));
      widget.setAttribute('data-state', JSON.stringify(st));
      mountTableWidget(widget);
      saveTableStateFromDOM(widget);
      const _t = getActiveTab(); if (_t) scheduleHistorySnapshot(_t.id, true);
      showToast('+ Fila agregada a la tabla');
    }

    function removeRowFromTableWidget(tblId, explicitRowIdx) {
      if (!isValidSafeId(tblId)) return;
      const widget = getActiveEditor().querySelector(`.table-widget[data-table-id="${tblId}"]`);
      if (!widget) return;
      saveTableStateFromDOM(widget);
      const st = parseTableState(widget);
      if (st.rows.length <= 1) {
        showToast('La tabla debe mantener al menos 1 fila de datos');
        return;
      }
      const active = tableActiveCell[tblId];
      let targetRow = typeof explicitRowIdx === 'number'
        ? explicitRowIdx
        : (active && typeof active.rowIdx === 'number' && active.rowIdx >= 0 && active.rowIdx < st.rows.length
            ? active.rowIdx
            : st.rows.length - 1);
      st.rows.splice(targetRow, 1);
      if (active) active.rowIdx = Math.min(active.rowIdx, st.rows.length - 1);
      widget.setAttribute('data-state', JSON.stringify(st));
      mountTableWidget(widget);
      saveTableStateFromDOM(widget);
      const _t = getActiveTab(); if (_t) scheduleHistorySnapshot(_t.id, true);
      showToast('− Fila eliminada de la tabla');
    }

    function addColumnToTableWidget(tblId) {
      if (!isValidSafeId(tblId)) return;
      const widget = getActiveEditor().querySelector(`.table-widget[data-table-id="${tblId}"]`);
      if (!widget) return;
      saveTableStateFromDOM(widget);
      const st = parseTableState(widget);
      st.headers.push('');
      st.rows = st.rows.map(r => [...r, '']);
      widget.setAttribute('data-state', JSON.stringify(st));
      mountTableWidget(widget);
      saveTableStateFromDOM(widget);
      const _t = getActiveTab(); if (_t) scheduleHistorySnapshot(_t.id, true);
      showToast('+ Columna agregada a la tabla');
    }

    function removeColumnFromTableWidget(tblId, explicitColIdx) {
      if (!isValidSafeId(tblId)) return;
      const widget = getActiveEditor().querySelector(`.table-widget[data-table-id="${tblId}"]`);
      if (!widget) return;
      saveTableStateFromDOM(widget);
      const st = parseTableState(widget);
      if (st.headers.length <= 1) {
        showToast('La tabla debe mantener al menos 1 columna');
        return;
      }
      const active = tableActiveCell[tblId];
      let targetCol = typeof explicitColIdx === 'number'
        ? explicitColIdx
        : (active && typeof active.colIdx === 'number' && active.colIdx >= 0 && active.colIdx < st.headers.length
            ? active.colIdx
            : st.headers.length - 1);
      st.headers.splice(targetCol, 1);
      st.rows = st.rows.map(r => {
        const copy = [...r];
        copy.splice(targetCol, 1);
        return copy;
      });
      if (active) active.colIdx = Math.min(active.colIdx, st.headers.length - 1);
      widget.setAttribute('data-state', JSON.stringify(st));
      mountTableWidget(widget);
      saveTableStateFromDOM(widget);
      const _t = getActiveTab(); if (_t) scheduleHistorySnapshot(_t.id, true);
      showToast('− Columna eliminada de la tabla');
    }

    function formatTablePlainText(st) {
      const stripHtml = (raw) => extractSafePlainTextFromHtml(raw || '', true).replace(/\s+/g, ' ').trim();
      const headerLine = (st.headers || []).map(stripHtml).join('\t');
      const rowLines = (st.rows || []).map(r => r.map(stripHtml).join('\t'));
      return [headerLine, ...rowLines].join('\n');
    }

    function copyTableWidget(tblId, btnEl) {
      if (!isValidSafeId(tblId)) return;
      const widget = btnEl?.closest?.('.table-widget') || getActiveEditor()?.querySelector(`.table-widget[data-table-id="${tblId}"]`);
      if (!widget) return;
      saveTableStateFromDOM(widget);
      const st = parseTableState(widget);
      const plainText = formatTablePlainText(st);
      appState.copiedDiagramItem = null;
      appState.copiedWidget = {
        type: 'table',
        state: JSON.parse(JSON.stringify(st)),
        plainText
      };
      Promise.resolve(writeTextToSystemClipboard(plainText)).catch(() => {
        showToast(t('No se pudo copiar al portapapeles', 'Could not copy to clipboard'));
      });
      const targetBtn = btnEl || widget.querySelector('.btn-copy-table');
      if (window.spMotion) window.spMotion.flashCopied(targetBtn);
      showToast('✓ Tabla copiada al portapapeles (podés pegarla con Ctrl+V)');
    }

    function insertClonedTableAfter(refNode, sourceState) {
      const editor = getActiveEditor();
      if (!editor) return null;
      const newTblId = 'tbl-' + Date.now() + '-' + Math.floor(Math.random() * 1000);
      const clonedState = JSON.parse(JSON.stringify(sourceState));
      const newWidget = document.createElement('div');
      newWidget.className = 'table-widget';
      newWidget.setAttribute('contenteditable', 'false');
      newWidget.setAttribute('data-table-id', newTblId);
      newWidget.setAttribute('data-state', JSON.stringify(clonedState));

      const trailingDiv = document.createElement('div');
      trailingDiv.innerHTML = '<br>';

      if (refNode && editor.contains(refNode)) {
        refNode.after(newWidget, trailingDiv);
      } else {
        editor.appendChild(newWidget);
        editor.appendChild(trailingDiv);
      }
      mountTableWidget(newWidget);
      if (window.spMotion) window.spMotion.revealWidget(newWidget);
      handleLiveSheetInput();
      return newWidget;
    }

    function removeTableWidget(tblId) {
      if (!isValidSafeId(tblId)) return;
      const widget = getActiveEditor().querySelector(`.table-widget[data-table-id="${tblId}"]`);
      if (!widget) return;
      widget.remove();
      handleLiveSheetInput();
      const _t = getActiveTab(); if (_t) scheduleHistorySnapshot(_t.id, true);
      showToast('Tabla eliminada');
    }

    function mountAllTablesInEditor() {
      const editor = getActiveEditor();
      if (!editor) return;
      editor.querySelectorAll('.table-widget').forEach(w => mountTableWidget(w));
    }

    function insertTableInSheet() {
      const editor = getActiveEditor();
      if (!editor) return;
      const liveSel = window.getSelection();
      if (!liveSel || !liveSel.rangeCount || !editor.contains(liveSel.anchorNode)) {
        restoreSavedSelection();
      } else {
        editor.focus();
      }

      const tblId = 'tbl-' + Date.now();
      const initialTableState = {
        headers: ['', '', ''],
        rows: [
          ['', '', ''],
          ['', '', '']
        ]
      };

      const widget = document.createElement('div');
      widget.className = 'table-widget';
      widget.setAttribute('contenteditable', 'false');
      widget.setAttribute('data-table-id', tblId);
      widget.setAttribute('data-state', JSON.stringify(initialTableState));

      const trailingDiv = document.createElement('div');
      trailingDiv.innerHTML = '<br>';

      const sel = window.getSelection();
      if (sel && sel.rangeCount > 0 && editor.contains(sel.anchorNode)) {
        const lineBlock = getOrWrapActiveLineBlock(editor, sel.anchorNode);
        if (lineBlock && lineBlock !== editor) {
          lineBlock.after(widget, trailingDiv);
        } else {
          editor.appendChild(widget);
          editor.appendChild(trailingDiv);
        }
      } else {
        editor.appendChild(widget);
        editor.appendChild(trailingDiv);
      }

      mountTableWidget(widget);
      if (window.spMotion) window.spMotion.revealWidget(widget);
      const firstCell = widget.querySelector('th, td');
      if (firstCell) firstCell.focus();
      handleLiveSheetInput();
      { const _ht = getActiveTab(); if (_ht) scheduleHistorySnapshot(_ht.id, true); }
      showToast('Tabla insertada (usá los botones verdes + para sumar filas/columnas)');
    }

    // ==========================================
    // 3. CODE WIDGET WITH LANGUAGE DROPDOWN & SYNTAX HIGHLIGHTING
    // ==========================================
    const LANGUAGE_LABELS = {
      javascript: 'JavaScript',
      python: 'Python',
      c: 'C / C++',
      sql: 'SQL',
      html: 'HTML / CSS',
      json: 'JSON'
    };

    const codeKeywords = {
      javascript: 'function const let var return if else for while async await class new import export from try catch true false null undefined',
      python: 'def class return if elif else for while in import from as try except True False None and or not with yield lambda',
      c: 'int char float double void long short unsigned signed struct typedef return if else for while do switch case break continue sizeof NULL malloc realloc free printf scanf',
      sql: 'SELECT FROM WHERE INSERT INTO VALUES UPDATE SET DELETE CREATE TABLE ALTER DROP JOIN INNER LEFT RIGHT ON GROUP BY ORDER HAVING AS DISTINCT AND OR NOT NULL PRIMARY KEY FOREIGN REFERENCES COUNT SUM AVG MIN MAX PROCEDURE BEGIN END DECLARE',
      json: 'true false null',
      html: ''
    };
    const keywordSets = Object.fromEntries(Object.entries(codeKeywords).map(([lang, words]) => [lang, new Set(words.split(' '))]));

    const JS_EXPR_PREV_KW = new Set(['return', 'typeof', 'void', 'delete', 'throw', 'case', 'in', 'of', 'new', 'yield', 'await', 'else']);

    function highlightJsCode(code) {
      const len = code.length;
      let i = 0;
      let html = '';
      let prevSigChar = '';
      let prevWord = '';
      let prevWasDot = false;

      const wrap = (cls, text) => `<span class="tok-${cls}">${escapeHtml(text)}</span>`;
      const canStartRegex = () => {
        if (!prevSigChar) return true;
        if ('([{:;,!?&|^~+-*%<>='.includes(prevSigChar)) return true;
        if (JS_EXPR_PREV_KW.has(prevWord)) return true;
        return false;
      };

      const scanTemplate = () => {
        let out = '';
        let chunkStart = i;
        i++; // skip opening `
        while (i < len) {
          const ch = code[i];
          if (ch === '\\' && i + 1 < len) {
            i += 2;
            continue;
          }
          if (ch === '`') {
            i++;
            out += wrap('str', code.slice(chunkStart, i));
            prevSigChar = '`';
            prevWord = '';
            prevWasDot = false;
            return out;
          }
          if (ch === '$' && code[i + 1] === '{') {
            out += wrap('str', code.slice(chunkStart, i + 2));
            i += 2;
            let depth = 1;
            const exprStart = i;
            let inStr = '';
            while (i < len && depth > 0) {
              const c = code[i];
              if (inStr) {
                if (c === '\\' && i + 1 < len) { i += 2; continue; }
                if (c === inStr) inStr = '';
                i++;
                continue;
              }
              if (c === '/' && code[i + 1] === '/') {
                while (i < len && code[i] !== '\n') i++;
                continue;
              }
              if (c === '/' && code[i + 1] === '*') {
                i += 2;
                while (i + 1 < len && !(code[i] === '*' && code[i + 1] === '/')) i++;
                i = Math.min(len, i + 2);
                continue;
              }
              if (c === '"' || c === "'") { inStr = c; i++; continue; }
              if (c === '`') { i++; let tDepth = 1; while (i < len && tDepth > 0) { if (code[i] === '\\' && i + 1 < len) { i += 2; continue; } if (code[i] === '`') tDepth--; i++; } continue; }
              if (c === '{') depth++;
              else if (c === '}') {
                depth--;
                if (depth === 0) break;
              }
              i++;
            }
            const expr = code.slice(exprStart, i);
            out += highlightJsCode(expr);
            if (i < len && code[i] === '}') {
              out += wrap('str', '}');
              i++;
            }
            chunkStart = i;
            continue;
          }
          i++;
        }
        out += wrap('str', code.slice(chunkStart));
        prevSigChar = '`';
        prevWord = '';
        prevWasDot = false;
        return out;
      };

      while (i < len) {
        const ch = code[i];
        const next = code[i + 1];

        if (ch === '/' && next === '/') {
          let end = code.indexOf('\n', i + 2);
          if (end === -1) end = len;
          html += wrap('com', code.slice(i, end));
          i = end;
          continue;
        }
        if (ch === '/' && next === '*') {
          let end = code.indexOf('*/', i + 2);
          end = end === -1 ? len : end + 2;
          html += wrap('com', code.slice(i, end));
          i = end;
          continue;
        }
        if (ch === '"' || ch === "'") {
          let j = i + 1;
          while (j < len) {
            if (code[j] === '\\' && j + 1 < len) { j += 2; continue; }
            if (code[j] === ch) { j++; break; }
            if (code[j] === '\n') break;
            j++;
          }
          html += wrap('str', code.slice(i, j));
          i = j;
          prevSigChar = ch;
          prevWord = '';
          prevWasDot = false;
          continue;
        }
        if (ch === '`') {
          html += scanTemplate();
          continue;
        }
        if (ch === '/' && next !== '/' && next !== '*' && canStartRegex()) {
          let j = i + 1;
          let inClass = false;
          let closed = false;
          while (j < len && code[j] !== '\n') {
            const c = code[j];
            if (c === '\\' && j + 1 < len && code[j + 1] !== '\n') { j += 2; continue; }
            if (c === '[') inClass = true;
            else if (c === ']') inClass = false;
            else if (c === '/' && !inClass) { closed = true; j++; break; }
            j++;
          }
          if (closed) {
            while (j < len && /[dgimsuvy]/.test(code[j])) j++;
            html += wrap('str', code.slice(i, j));
            i = j;
            prevSigChar = '/';
            prevWord = '';
            prevWasDot = false;
            continue;
          }
        }
        if (ch >= '0' && ch <= '9') {
          const rest = code.slice(i);
          const nm = rest.match(/^(?:0[xXbBoO][\da-fA-F_]+n?|\d[\d_]*(?:\.[\d_]+)?(?:[eE][+-]?[\d_]+)?n?)\b/);
          if (nm) {
            html += wrap('num', nm[0]);
            i += nm[0].length;
            prevSigChar = '0';
            prevWord = '';
            prevWasDot = false;
            continue;
          }
        }
        if ((ch >= 'A' && ch <= 'Z') || (ch >= 'a' && ch <= 'z') || ch === '_' || ch === '$') {
          let j = i + 1;
          while (j < len && /[\w$]/.test(code[j])) j++;
          const word = code.slice(i, j);
          if (!prevWasDot && keywordSets.javascript.has(word)) {
            html += wrap('kw', word);
          } else if (/^\s*\(/.test(code.slice(j, j + 16))) {
            html += wrap('fn', word);
          } else {
            html += escapeHtml(word);
          }
          prevWord = word;
          prevSigChar = word[word.length - 1];
          prevWasDot = false;
          i = j;
          continue;
        }
        html += escapeHtml(ch);
        if (!/\s/.test(ch)) {
          prevWasDot = ch === '.';
          prevSigChar = ch;
          prevWord = '';
        }
        i++;
      }
      return html;
    }

    function highlightHtmlCode(code) {
      const tagRe = /<!--[\s\S]*?(?:-->|$)|<\/?[A-Za-z][\w:-]*(?:\s+(?:[^<>"']|"[^"]*"|'[^']*')*)?\s*\/?>/g;
      let html = '', end = 0;
      for (const m of code.matchAll(tagRe)) {
        html += escapeHtml(code.slice(end, m.index));
        const tok = m[0];
        if (tok.startsWith('<!--')) {
          html += `<span class="tok-com">${escapeHtml(tok)}</span>`;
        } else {
          const head = tok.match(/^<\/?[A-Za-z][\w:-]*/);
          let out = head ? `<span class="tok-kw">${escapeHtml(head[0])}</span>` : '';
          let rest = head ? tok.slice(head[0].length) : tok;
          const attrRe = /("[^"]*"|'[^']*')|([\w:-]+(?=\s*=))/g;
          let rEnd = 0;
          for (const am of rest.matchAll(attrRe)) {
            out += escapeHtml(rest.slice(rEnd, am.index));
            if (am[1]) out += `<span class="tok-str">${escapeHtml(am[1])}</span>`;
            else out += `<span class="tok-type">${escapeHtml(am[2])}</span>`;
            rEnd = am.index + am[0].length;
          }
          out += escapeHtml(rest.slice(rEnd));
          html += out;
        }
        end = m.index + tok.length;
      }
      return html + escapeHtml(code.slice(end));
    }

    function highlightCodeByLanguage(code, lang) {
      if (!code) return '';
      if (lang === 'html') return highlightHtmlCode(code) + '\n';
      if (lang === 'javascript' || !Object.hasOwn(codeKeywords, lang)) return highlightJsCode(code) + '\n';

      // Match original text once per language with linear regexes; markup is never re-fed into the lexer.
      const patterns = [];
      const add = (name, pattern) => patterns.push('(?<' + name + '>' + pattern.source + ')');
      if (lang === 'python') {
        add('comment', /#[^\n]*/);
        add('string', /[rRfFbBuU]{0,2}(?:'''[\s\S]*?(?:'''|$)|"""[\s\S]*?(?:"""|$)|"(?:\\[\s\S]|[^"\\\n])*"?|'(?:\\[\s\S]|[^'\\\n])*'?)/);
        add('number', /0[xXoObB][\da-fA-F_]+\b|\b\d[\d_]*(?:\.[\d_]+)?(?:[eE][+-]?[\d_]+)?\b/);
        add('word', /[a-zA-Z_]\w*/);
      } else if (lang === 'sql') {
        add('comment', /--[^\n]*|\/\*[\s\S]*?(?:\*\/|$)/);
        add('string', /'(?:''|\\[\s\S]|[^'\\])*'?|"(?:""|[^"])*"?/);
        add('number', /\b\d+(?:\.\d+)?(?:[eE][+-]?\d+)?\b/);
        add('word', /[a-zA-Z_]\w*/);
      } else if (lang === 'json') {
        add('string', /"(?:\\[\s\S]|[^"\\])*"?/);
        add('number', /-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?\b/);
        add('word', /[a-zA-Z_]\w*/);
      } else if (lang === 'c') {
        add('comment', /\/\/[^\n]*|\/\*[\s\S]*?(?:\*\/|$)/);
        add('string', /"(?:\\[\s\S]|[^"\\\n])*"?|'(?:\\[\s\S]|[^'\\\n])*'?/);
        add('directive', /^[ \t]*#\s*\w+/m);
        add('number', /0[xX][\da-fA-F]+[uUlL]*\b|\b\d+(?:\.\d+)?(?:[eE][+-]?\d+)?[fFlLuU]*\b/);
        add('word', /[a-zA-Z_]\w*/);
      }

      const lexer = new RegExp(patterns.join('|'), 'gm');
      const classes = { comment: 'com', string: 'str', directive: 'type', number: 'num' };
      let html = '', end = 0;
      for (const match of code.matchAll(lexer)) {
        const token = match[0];
        html += escapeHtml(code.slice(end, match.index));
        const idx = match.index;
        end = idx + token.length;
        const kind = Object.keys(match.groups).find(key => match.groups[key] !== undefined);
        let style = classes[kind];
        if (kind === 'word') {
          const prevChar = idx > 0 ? code[idx - 1] : '';
          const prevTwo = idx > 1 ? code.slice(idx - 2, idx) : '';
          const afterMember = prevChar === '.' || (lang === 'c' && prevTwo === '->');
          if (!afterMember && keywordSets[lang]?.has(lang === 'sql' ? token.toUpperCase() : token)) style = 'kw';
          else if (['python', 'c'].includes(lang) && /^\s*\(/.test(code.slice(end, end + 16))) style = 'fn';
        }
        const escaped = escapeHtml(token);
        html += style ? '<span class="tok-' + style + '">' + escaped + '</span>' : escaped;
      }
      return html + escapeHtml(code.slice(end)) + '\n';
    }

    function parseCodeWidgetState(widget) {
      try {
        const raw = widget.getAttribute('data-state');
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && typeof parsed.code === 'string') {
            return {
              lang: (typeof parsed.lang === 'string' && Object.hasOwn(LANGUAGE_LABELS, parsed.lang)) ? parsed.lang : 'javascript',
              code: parsed.code
            };
          }
        }
      } catch (e) {}
      return { lang: 'javascript', code: '' };
    }

    function saveCodeWidgetState(widget, stateObj) {
      widget.setAttribute('data-state', JSON.stringify(stateObj));
      const editor = getActiveEditor();
      const tab = getActiveTab();
      if (editor && tab) {
        tab.html = editor.innerHTML;
        if (typeof scheduleSaveTabsToStorage === 'function') scheduleSaveTabsToStorage();
        else saveTabsToStorage();
      }
    }

    function mountCodeWidget(widget) {
      const codeId = ensureSafeWidgetId(widget, 'data-code-id', 'code');
      widget.setAttribute('contenteditable', 'false');
      const st = parseCodeWidgetState(widget);

      const panePfx = widget.closest('#splitSheetEditor') ? 's-' : 'l-';
      const langMenuId = `codeLangMenu-${panePfx}${codeId}`;
      const optionsHtml = Object.keys(LANGUAGE_LABELS).map(k => {
        const isSel = st.lang === k;
        return `<button type="button" onclick="event.stopPropagation(); changeCodeWidgetLang('${codeId}', '${k}'); closeAllWidgetDropdowns();" class="w-full px-2.5 py-1.5 text-left hover:bg-slate-100 dark:hover:bg-zinc-800 flex items-center justify-between gap-2 text-slate-700 dark:text-zinc-200 text-[11px] ${isSel ? 'font-semibold bg-slate-50 dark:bg-zinc-800/60' : ''}">
          <span>${LANGUAGE_LABELS[k]}</span>
          <span class="text-[10px]">${isSel ? '✓' : ''}</span>
        </button>`;
      }).join('');

      widget.innerHTML = `
        <div class="code-widget-header px-3 py-1 bg-slate-100 dark:bg-zinc-900 border-b border-slate-200 dark:border-zinc-800 flex items-center justify-between gap-2 text-[11px] font-mono">
          <div class="flex items-center gap-1.5">
            <div class="widget-dropdown-wrap relative">
              <button type="button" onmousedown="event.preventDefault(); event.stopPropagation();" onclick="event.stopPropagation(); toggleWidgetDropdown('${langMenuId}', this)" aria-label="Lenguaje del bloque de código" class="widget-dropdown-btn menu-trigger flex items-center gap-1.5 px-2 py-0.5 rounded bg-white/80 dark:bg-zinc-800 border border-slate-300/80 dark:border-zinc-700 text-slate-700 dark:text-zinc-200 font-semibold text-[11px] hover:bg-white dark:hover:bg-zinc-700 transition">
                <svg class="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="16 18 22 12 16 6"></polyline><polyline points="8 6 2 12 8 18"></polyline></svg>
                <span>${escapeHtml(LANGUAGE_LABELS[st.lang] || 'JavaScript')}</span>
                <svg class="w-3 h-3 opacity-70" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path stroke-linecap="round" stroke-linejoin="round" d="M6 9l6 6 6-6"></path></svg>
              </button>
              <div id="${langMenuId}" class="widget-dropdown-menu dropdown-panel hidden absolute left-0 mt-1 w-40 rounded-md bg-white dark:bg-zinc-900 shadow-xl border border-slate-200 dark:border-zinc-700 py-1 z-50">
                ${optionsHtml}
              </div>
            </div>
          </div>
          <div class="flex items-center gap-0.5">
            ${st.lang === 'json' ? `<button type="button" class="json-block-action" data-json-action="format" onmousedown="event.preventDefault()" onclick="formatJsonWidget(this.closest(\'.code-widget\'))">${jsonActionLabel('format')}</button>
              <button type="button" class="json-block-action" data-json-action="explore" onmousedown="event.preventDefault()" onclick="showInnerJson(this.closest(\'.code-widget\'))">${jsonActionLabel('explore')}</button>` : ''}
            <button type="button" onmousedown="event.preventDefault(); event.stopPropagation(); copyCodeWidgetContent('${codeId}', this)" title="Copiar código" aria-label="Copiar código" class="btn-copy-code w-6 h-6 rounded hover:bg-slate-200/80 dark:hover:bg-zinc-800 text-slate-400 hover:text-slate-600 dark:text-zinc-500 dark:hover:text-zinc-300 flex items-center justify-center transition">
              <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path></svg>
            </button>
            <button type="button" onmousedown="event.preventDefault(); event.stopPropagation(); removeCodeWidget('${codeId}')" title="Eliminar bloque de código" aria-label="Eliminar bloque de código" class="w-6 h-6 rounded hover:bg-slate-200/80 dark:hover:bg-zinc-800 text-slate-400 hover:text-slate-600 dark:text-zinc-500 dark:hover:text-zinc-300 flex items-center justify-center transition">
              <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
            </button>
          </div>
        </div>
        <div class="code-editor-area">
          <pre class="code-highlight-layer m-0">${highlightCodeByLanguage(st.code, st.lang)}</pre>
          <textarea
            class="code-input-layer"
            spellcheck="false"
            placeholder="Escribí tu código acá..."
            onpaste="handleJsonCodePaste(event, this)"
            oninput="handleCodeWidgetInput('${codeId}', this)"
          >${escapeHtml(st.code)}</textarea>
        </div>
      `;

      const ta = widget.querySelector('textarea.code-input-layer');
      const pre = widget.querySelector('.code-highlight-layer');
      if (ta) {
        ta.value = st.code;
        if (pre) {
          ta.addEventListener('scroll', () => {
            pre.scrollTop = ta.scrollTop;
            pre.scrollLeft = ta.scrollLeft;
          });
        }
        autoResizeCodeTextarea(ta, pre);
      }
      observeCodeWidgetResize(widget);
      restoreCodeFindMarks(widget);
    }

    const codeWidgetResizeObserver = (typeof ResizeObserver === 'function')
      ? new ResizeObserver(entries => {
          for (const entry of entries) {
            const widget = entry.target;
            const ta = widget.querySelector('textarea.code-input-layer');
            const pre = widget.querySelector('.code-highlight-layer');
            if (ta && ta.isConnected) {
              autoResizeCodeTextarea(ta, pre);
            }
          }
        })
      : null;

    function observeCodeWidgetResize(widget) {
      if (codeWidgetResizeObserver && widget) {
        codeWidgetResizeObserver.observe(widget);
      }
    }

    window.addEventListener('resize', () => {
      document.querySelectorAll('.code-widget').forEach(widget => {
        const ta = widget.querySelector('textarea.code-input-layer');
        const pre = widget.querySelector('.code-highlight-layer');
        if (ta) autoResizeCodeTextarea(ta, pre);
      });
    });

    function autoResizeCodeTextarea(ta, pre) {
      ta.style.height = 'auto';
      const h = Math.max(76, ta.scrollHeight);
      ta.style.height = `${h}px`;
      if (pre) pre.style.height = `${h}px`;
    }

    function handleCodeWidgetInput(codeId, textareaEl) {
      if (!isValidSafeId(codeId)) return;
      const widget = getActiveEditor().querySelector(`.code-widget[data-code-id="${codeId}"]`);
      if (!widget) return;
      const st = parseCodeWidgetState(widget);
      widget.removeAttribute('data-search-marks');
      st.code = textareaEl.value;
      const pre = widget.querySelector('.code-highlight-layer');
      if (pre) {
        pre.innerHTML = highlightCodeByLanguage(st.code, st.lang);
      }
      autoResizeCodeTextarea(textareaEl, pre);
      saveCodeWidgetState(widget, st);
      if (typeof updateCursorMetrics === 'function') updateCursorMetrics();
    }

    function changeCodeWidgetLang(codeId, newLang) {
      if (!isValidSafeId(codeId) || !Object.hasOwn(LANGUAGE_LABELS, newLang)) return;
      const widget = getActiveEditor().querySelector(`.code-widget[data-code-id="${codeId}"]`);
      if (!widget) return;
      const st = parseCodeWidgetState(widget);
      flushPendingHistory();
      st.lang = newLang;
      let error = null;
      if (newLang === 'json' && st.code.trim()) {
        try { st.code = formatJsonText(st.code); } catch (reason) { error = reason; }
      }
      widget.dataset.state = JSON.stringify(st);
      mountCodeWidget(widget);
      saveCodeWidgetState(widget, st);
      scheduleHistorySnapshot(getActiveTab().id, true);
      if (error) return showJsonError(error, widget.querySelector('textarea'));
      showToast(`Resaltado de código: ${LANGUAGE_LABELS[newLang] || newLang}`);
    }

    function copyCodeWidgetContent(codeId, btnEl) {
      if (!isValidSafeId(codeId)) return;
      const widget = btnEl?.closest?.('.code-widget') || getActiveEditor()?.querySelector(`.code-widget[data-code-id="${codeId}"]`);
      if (!widget) return;
      const st = parseCodeWidgetState(widget);
      const targetBtn = btnEl || widget.querySelector('.btn-copy-code');
      Promise.resolve(writeTextToSystemClipboard(st.code || '')).then(() => {
        if (window.spMotion) window.spMotion.flashCopied(targetBtn);
        showToast(t('✓ Código copiado', '✓ Code copied'));
      }, () => {
        showToast(t('No se pudo copiar al portapapeles', 'Could not copy to clipboard'));
      });
    }

    function removeCodeWidget(codeId) {
      if (!isValidSafeId(codeId)) return;
      const widget = getActiveEditor().querySelector(`.code-widget[data-code-id="${codeId}"]`);
      if (!widget) return;
      widget.remove();
      handleLiveSheetInput();
      const _t = getActiveTab(); if (_t) scheduleHistorySnapshot(_t.id, true);
      showToast('Bloque de código eliminado');
    }

    function mountAllCodeWidgetsInEditor() {
      const editor = getActiveEditor();
      if (!editor) return;
      editor.querySelectorAll('.code-widget').forEach(w => mountCodeWidget(w));
    }
