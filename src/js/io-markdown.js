// ==========================================
    // FILE OPEN & SAVE
    // ==========================================
    const MAX_OPEN_FILE_BYTES = 20 * 1024 * 1024;

    function showOpenFileError(code) {
      if (code === 'too-large') {
        showToast(t('El archivo supera el límite de 20 MB', 'File exceeds the 20 MB limit'));
      } else if (code === 'binary') {
        showToast(t('No se pueden abrir archivos binarios', 'Binary files cannot be opened'));
      } else {
        showToast(t('No se pudo abrir el archivo', 'Could not open the file'));
      }
    }

    async function triggerOpenFile() {
      if (window.simplePadDesktop && window.simplePadDesktop.isDesktop) {
        try {
          const res = await window.simplePadDesktop.openFile();
          if (res?.error) {
            showOpenFileError(res.error);
            return;
          }
          if (res && !res.canceled) {
            await processOpenedFileContent(res.fileName, res.content, res.filePath);
          }
        } catch (err) {
          showOpenFileError('read');
        }
        return;
      }
      const input = document.getElementById('hiddenFileOpenInput');
      if (input) input.click();
    }

    function portableNotes(notes) {
      return notes.map(({filePath, diskCheckpoint, diskConflict, versionKey, ...note}) => note);
    }

    function canOpenBackup(snapshot) {
      if (!isValidSessionSnapshot(snapshot)) return false;
      const template = document.createElement('template');
      const text = value => typeof value === 'string';
      const id = value => text(value) && isValidSafeId(value);
      try {
        for (const note of [...snapshot.tabs, ...(snapshot.trash || [])]) {
          template.innerHTML = note.html;
          for (const widget of template.content.querySelectorAll('.table-widget, .diagram-widget, .code-widget, .math-widget')) {
            // Older widgets without data-state use the editor's documented defaults.
            if (!widget.hasAttribute('data-state')) continue;
            const data = JSON.parse(widget.dataset.state);
            if (!data || typeof data !== 'object') return false;
            if (widget.matches('.table-widget')) {
              if (!Array.isArray(data.headers) || !data.headers.length || !data.headers.every(text) ||
                  !Array.isArray(data.rows) || !data.rows.every(row => Array.isArray(row) && row.every(text))) return false;
            } else if (widget.matches('.diagram-widget')) {
              if (!Array.isArray(data.shapes) || !data.shapes.every(shape => shape && id(shape.id) &&
                    Number.isFinite(shape.x) && Number.isFinite(shape.y) &&
                    (shape.type === undefined || ALLOWED_DIAGRAM_SHAPE_TYPES.has(shape.type)) &&
                    (shape.w === undefined || (Number.isFinite(shape.w) && shape.w > 0)) &&
                    (shape.h === undefined || (Number.isFinite(shape.h) && shape.h > 0)) &&
                    (shape.html === undefined || text(shape.html)) && (shape.text === undefined || text(shape.text))) ||
                  !Array.isArray(data.connectors) || !data.connectors.every(c => c && id(c.id) && id(c.from) && id(c.to) &&
                    (c.type === undefined || ALLOWED_CONNECTOR_TYPES.has(c.type)))) return false;
            } else if (widget.matches('.math-widget')) {
              if (!text(data.expr) || (data.mode !== undefined && !Object.hasOwn(SCIENCE_DISCIPLINES, data.mode))) return false;
            } else if (!text(data.code) || (data.lang !== undefined && (!text(data.lang) || !Object.hasOwn(LANGUAGE_LABELS, data.lang)))) return false;
          }
        }
      } catch (_) { return false; }
      return true;
    }

    function looksLikeSimplePadBackup(backup) {
      if (!backup || typeof backup !== 'object' || Array.isArray(backup) || !Array.isArray(backup.tabs)) return false;
      const noteLike = note => note && typeof note === 'object' && !Array.isArray(note);
      if (!backup.tabs.every(noteLike)) return false;
      const sessionKeys = [
        'exportedAt', 'activeTabId', 'trash', 'darkMode', 'zoomPercent', 'lang',
        'personalDictionary', 'spellingMode', 'showSpellingUnderlines',
        'wordWrap', 'wordAutocomplete', 'showStatusBar', 'tokenProfile',
        'splitView', 'splitTabId'
      ];
      const hasSessionMarker = sessionKeys.some(key => key in backup);
      const hasNoteMarker = backup.tabs.some(note =>
        'filePath' in note || 'versionKey' in note || 'diskCheckpoint' in note || 'ignoredWords' in note
      );
      if (!hasSessionMarker && !hasNoteMarker) return false;
      if (backup.tabs.length > 0 && !('exportedAt' in backup || 'trash' in backup || 'activeTabId' in backup)) {
        if (!backup.tabs.every(note => 'id' in note && 'title' in note && 'html' in note)) return false;
      }
      return true;
    }

    function processOpenedFileContent(fileName, content, filePath = null) {
      const text = String(content || '');
      const isJson = /\.json$/i.test(fileName);
      if (isJson) {
        let backup;
        try { backup = JSON.parse(text); } catch (_) { /* Preserve unfinished JSON as a text note. */ }
        if (looksLikeSimplePadBackup(backup)) {
          if (!canOpenBackup(backup)) {
            showToast('El respaldo tiene datos inválidos. Tu sesión sigue abierta.');
            return;
          }
          const restore = notes => portableNotes(notes).map(note => ({...note, html:restoreNoteMarkup(note.html)}));
          applySessionSnapshot({...backup, tabs:restore(backup.tabs), trash:restore(backup.trash || [])});
          resetSessionHistory();
          appState.savedRange = appState.activeDiagramId = appState.activeShapeContext = null;
          selectEditingPane(false);
          saveImportedSession();
          applyTheme();
          applyLanguage(appState.lang, true);
          renderAll();
          showToast('Sesión de pestañas importada');
          return;
        }
      }

      let importedHtml = isJson ? jsonNoteForFile(text) : '';
      let restoredFormatted = false;
      const fmtMatch = text.match(/<!--NOTAFLOW_FMT_V1:([A-Za-z0-9+/=\s]+)-->/);
      if (/\.md$/i.test(fileName)) {
        importedHtml = convertMarkdownToTabHtml(text);
        restoredFormatted = true;
      } else if (/\.html?$/i.test(fileName)) {
        const parsed = new DOMParser().parseFromString(text, 'text/html');
        const source = parsed.querySelector('template[data-simple-pad-note]');
        const html = source ? decodeUtf8Base64(source.content.textContent) : parsed.body.innerHTML;
        if (!canOpenBackup({tabs:[{id:'import', title:fileName, html}]})) {
          showToast('El documento contiene bloques inválidos. Tu sesión sigue abierta.');
          return;
        }
        importedHtml = restoreNoteMarkup(html);
        restoredFormatted = true;
      } else if (!isJson && fmtMatch) {
        try {
          const rawFmtHtml = decodeUtf8Base64(fmtMatch[1]);
          if (!canOpenBackup({tabs:[{id:'import', title:fileName, html:rawFmtHtml}]})) {
            showToast('El documento contiene bloques inválidos. Tu sesión sigue abierta.');
            return;
          }
          importedHtml = restoreNoteMarkup(rawFmtHtml);
          restoredFormatted = true;
        } catch (err) {}
      }

      if (!importedHtml) {
        const cleanPlain = text.replace(/\n*<!--NOTAFLOW_FMT_V1:[A-Za-z0-9+/=\s]+-->\s*$/, '');
        importedHtml = cleanPlain.split(/\r?\n/).map(l => `<div class="txt-mediano">${escapeHtml(l) || '<br>'}</div>`).join('');
      }

      const newTab = {
        id: 'tab-' + crypto.randomUUID(),
        title: fileName,
        html: importedHtml,
        filePath: filePath || null
      };
      const checkpointReady = filePath ? setOpeningCheckpoint(newTab, diskFormat(filePath)) : null;
      selectEditingPane(false);
      appState.tabs.push(newTab);
      appState.activeTabId = newTab.id;
      saveTabsToStorage();
      renderAll();
      showToast(restoredFormatted ? `✓ "${fileName}" abierto con su formato completo` : `✓ Archivo "${fileName}" abierto en nueva pestaña`);
      return checkpointReady;
    }

    function escapeAttrJson(obj) {
      return JSON.stringify(obj)
        .replace(/&/g, '&amp;')
        .replace(/"/g, '&quot;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
    }

    function detectScienceModeFromExpr(expr) {
      if (/\\ce\{|\\rightleftharpoons|\\xrightarrow|\\xrightleftharpoons|\\iso\{|\\bond\{/.test(expr)) return 'chemistry';
      if (/\\vec\{|\\hat\{|\\dot\{|\\ddot\{|\\hbar\b|\\degC\b|\\Omega\b|\\propto\b/.test(expr)) return 'physics';
      return 'math';
    }

    function normalizeImportedCodeLang(rawLang) {
      const l = (rawLang || '').trim().toLowerCase();
      if (l === 'js' || l === 'javascript' || l === 'ts' || l === 'typescript') return 'javascript';
      if (l === 'py' || l === 'python') return 'python';
      if (l === 'c' || l === 'cpp' || l === 'c++' || l === 'h') return 'c';
      if (l === 'sql') return 'sql';
      if (l === 'html' || l === 'css' || l === 'xml') return 'html';
      if (l === 'json') return 'json';
      return 'javascript';
    }

    function decodeBasicHtmlEntities(str) {
      return String(str || '')
        .replace(/&#10;/g, '\n')
        .replace(/&#13;/g, '\r')
        .replace(/&#124;/g, '|')
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'")
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&amp;/g, '&');
    }

    function parseMarkdownInlineToHtml(text, options = {}) {
      const source = String(text || '');
      const placeholders = [];
      const tokenPrefix = '\u0001SPPH';
      const tokenSuffix = '\u0002';
      const stash = html => {
        const key = `${tokenPrefix}${placeholders.length}${tokenSuffix}`;
        placeholders.push(html);
        return key;
      };

      // Neutralize any literal sentinel character in source text.
      let work = source.replace(/\u0001/g, '\uFFFD').replace(/\u0002/g, '\uFFFD');

      if (options.allowBrHtml) {
        work = work.replace(/<code>([\s\S]*?)<\/code>/gi, (_m, inner) => {
          return stash('<code>' + escapeHtml(decodeBasicHtmlEntities(inner)) + '</code>');
        });
      }

      work = work.replace(/(?<!`)(`+)(?!`)([\s\S]*?)(?<!`)\1(?!`)/g, (_m, _ticks, content) => {
        const literal = /^ .* $/.test(content) && content.trim() ? content.slice(1, -1) : content;
        return stash('<code>' + escapeHtml(literal) + '</code>');
      });

      const makeMentionChip = (targetId, rawLabel) => {
        const tabMatch = (typeof appState !== 'undefined' && appState.tabs) ? appState.tabs.find(tab => tab.id === targetId) : null;
        const title = (tabMatch?.title) || rawLabel.replace(/^@/, '').trim() || 'nota';
        const chip = document.createElement('span');
        chip.className = 'tab-mention-chip';
        chip.setAttribute('contenteditable', 'false');
        chip.setAttribute('data-target-tab-id', targetId);
        chip.setAttribute('onclick', `openMentionedTab('${targetId}')`);
        chip.title = (typeof t === 'function' ? t('Ir a ', 'Go to ') : 'Ir a ') + title;
        chip.textContent = '@' + title;
        return chip.outerHTML;
      };

      work = work.replace(/\[@([^\n]+?)\]\(simplepad:tab\/([\w.:-]+)\)/gi, (_m, rawLabel, targetId) => {
        return stash(makeMentionChip(targetId, rawLabel));
      });

      work = work.replace(/\[((?:[^\[\]\n]|\[[^\[\]\n]*\])+)\]\(((?:https?:\/\/|mailto:)(?:[^()\s]|\([^()\s]*\))+)\)/gi, (_m, label, url) => {
        const anchor = document.createElement('a');
        anchor.setAttribute('href', url);
        anchor.innerHTML = parseMarkdownInlineToHtml(label, { allowBrHtml: options.allowBrHtml });
        return stash(anchor.outerHTML);
      });

      if (options.allowBrHtml) {
        work = work.replace(/<br\s*\/?>/gi, () => stash('<br>'));
      }

      let formatted = escapeHtml(work);
      // Apply nested inline formatting iteratively (handles bold+italic, bold+code, bold+link, internal *, =, ~).
      let prev;
      let passes = 0;
      do {
        prev = formatted;
        formatted = formatted
          .replace(/&lt;u&gt;([\s\S]+?)&lt;\/u&gt;/gi, '<u>$1</u>')
          .replace(/==(?=\S)([\s\S]*?\S)==/g, '<span style="background-color:#fef08a;color:#0f172a">$1</span>')
          .replace(/\*\*(?=\S)([\s\S]*?\S)\*\*/g, '<b>$1</b>')
          .replace(/~~(?=\S)([\s\S]*?\S)~~/g, '<s>$1</s>')
          .replace(/(?<!\*)\*(?!\s|\*)([\s\S]*?[^\s*])\*(?!\*)/g, '<i>$1</i>');
        passes++;
      } while (formatted !== prev && passes < 5);

      formatted = formatted.replace(/\n/g, '<br>');

      const restoreRe = /\u0001SPPH(\d+)\u0002/g;
      let restored = formatted;
      let rPasses = 0;
      while (restored.includes(tokenPrefix) && rPasses < 5) {
        restored = restored.replace(restoreRe, (_m, idx) => placeholders[Number(idx)] ?? '');
        rPasses++;
      }
      return restored;
    }

    function buildDiagramWidgetHtmlFromMermaid(mermaidCode) {
      const shapes = [], connectors = [];
      const nodes = new Map();
      const board = {canvasW: 660, canvasH: 0};
      function readNode(input) {
        const match = input.match(/^([\w-]+?)(?=\s|[\[(;]|<-->|-->|---|$)/);
        if (!match) return null;
        const name = match[1];
        let rest = input.slice(match[0].length).trimStart();
        const circle = rest.match(/^\(\(\s*(?:"([^"]*)"|([\s\S]*?))\s*\)\)/);
        const rect = rest.match(/^\[\s*(?:"([^"]*)"|([^\]]*))\s*\]/);
        const spec = circle || rect;
        if (spec) rest = rest.slice(spec[0].length).trimStart();
        let shape = nodes.get(name);
        if (!shape) {
          const index = shapes.length;
          shape = {id:'sh-' + index, type:'rect', x:36 + (index % 4) * 165,
            y:46 + Math.floor(index / 4) * 120, w:128, h:64, html:escapeHtml(name)};
          shapes.push(shape);
          nodes.set(name, shape);
        }
        if (spec) {
          const label = (spec[1] ?? spec[2]).replace(/#quot;/g, '"').replace(/#38;/g, '&');
          shape.html = escapeHtml(label);
          shape.type = circle ? 'circle' : 'rect';
        }
        return {shape, rest};
      }
      for (const source of mermaidCode.split(/\r?\n/)) {
        const line = source.trim().replace(/;$/, '');
        if (!line || /^(flowchart|graph)\b/i.test(line)) continue;
        if (line.startsWith('%%')) {
          const size = line.match(/^%%\s*board\s+h=(\d+)(?:\s+w=(\d+))?/);
          if (size) {
            board.canvasH = Number(size[1]);
            if (size[2]) board.canvasW = Number(size[2]);
          }
          const pos = line.match(/^%%\s*pos\s+([\w-]+) x=(-?\d+) y=(-?\d+) w=(\d+) h=(\d+) type=(rect|square|circle|text)\s*$/);
          if (pos && nodes.has(pos[1])) Object.assign(nodes.get(pos[1]), {
            x: Number(pos[2]), y: Number(pos[3]), w: Number(pos[4]), h: Number(pos[5]), type: pos[6]
          });
          const kind = line.match(/^%%\s*connection type=(1-n|n-1|1-1)$/);
          if (kind && connectors.length) connectors.at(-1).type = kind[1];
          const rich = line.match(/^%%\s*html\s+([\w-]+)\s+([A-Za-z0-9+/=]+)$/);
          if (rich && nodes.has(rich[1])) {
            try { nodes.get(rich[1]).html = sanitizeRichHtml(decodeUtf8Base64(rich[2]), 'shape'); } catch (_) { /* Keep the plain label. */ }
          }
          continue;
        }
        let previous = readNode(line);
        if (!previous) return null;
        while (previous.rest) {
          const edge = previous.rest.match(/^(<-->|-->|---)\s*/);
          if (!edge) return null;
          const next = readNode(previous.rest.slice(edge[0].length));
          if (!next) return null;
          connectors.push({id:'cn-' + connectors.length, from:previous.shape.id, to:next.shape.id,
            type:edge[1] === '<-->' ? 'double-arrow' : edge[1] === '---' ? 'none' : 'arrow'});
          previous = next;
        }
      }
      if (!shapes.length) return null;
      if (!board.canvasH) board.canvasH = Math.max(300, ...shapes.map(shape => shape.y + shape.h + 32));
      const state = {...board, shapes, connectors};
      return '<div class="diagram-widget" contenteditable="false" data-diagram-id="diag-' + crypto.randomUUID() +
        '" data-state="' + escapeAttrJson(state) + '"></div>';
    }

    function readMarkdownList(lines, start, rootStyle = null) {
      const wrapper = document.createElement('div');
      const levels = [];
      let i = start;
      const ulStyles = ['disc', 'circle', 'square', 'dash'];
      const olStyles = ['decimal', 'alpha', 'roman'];
      while (i < lines.length) {
        const match = lines[i].match(/^([ \t]*)([-+*]|\d+\.)\s+(.*)$/);
        if (!match) break;
        const indent = match[1].replace(/\t/g, '    ').length;
        const tag = /^\d/.test(match[2]) ? 'ol' : 'ul';
        while (levels.length && levels.at(-1).indent > indent) levels.pop();
        if (levels.at(-1)?.indent === indent && levels.at(-1).list.localName !== tag) levels.pop();
        if (!levels.length || levels.at(-1).indent !== indent) {
          const list = document.createElement(tag);
          const isRoot = !levels.length;
          if (isRoot && rootStyle && (tag === 'ol' ? olStyles.includes(rootStyle) : ulStyles.includes(rootStyle))) {
            list.className = `list-${rootStyle}-style pl-6 my-1`;
          } else {
            list.className = tag === 'ol' ? 'list-decimal pl-6 my-1' : 'list-disc pl-6 my-1';
          }
          if (tag === 'ol' && parseInt(match[2], 10) !== 1) list.start = parseInt(match[2], 10);
          (levels.at(-1)?.list.lastElementChild || wrapper).append(list);
          levels.push({indent, list});
        }
        const li = document.createElement('li');
        li.innerHTML = parseMarkdownInlineToHtml(match[3]);
        levels.at(-1).list.append(li);
        i++;
      }
      return {html: wrapper.innerHTML, next: i};
    }

    function convertMarkdownToTabHtml(mdText) {
      const lines = (mdText || '').replace(/\r\n/g, '\n').split('\n');
      const out = [];
      let i = 0;
      const widgetSeed = crypto.randomUUID();
      let scienceMeta = null;
      let listStyleMeta = null;
      // One blank line separates blocks; every additional one is an empty line of the note.
      let blankRun = 0;

      while (i < lines.length) {
        const line = lines[i];
        const trimmed = line.trim();

        if (!trimmed) {
          blankRun++;
          i++;
          continue;
        }
        if (out.length && blankRun > 1) {
          for (let n = 1; n < blankRun; n++) out.push('<div class="txt-mediano"><br></div>');
        }
        blankRun = 0;

        const science = trimmed.match(/^<!-- simple-pad science=(math|physics|chemistry)( preview)? -->$/);
        if (science && lines[i + 1]?.trim().startsWith('$$')) {
          scienceMeta = {mode:science[1], previewOnly:Boolean(science[2])};
          i++;
          continue;
        }
        const listMeta = trimmed.match(/^<!-- simple-pad list=(disc|circle|square|dash|decimal|alpha|roman) -->$/);
        if (listMeta && /^\s*(?:[-+*]|\d+\.)\s+/.test(lines[i + 1] || '')) {
          listStyleMeta = listMeta[1];
          i++;
          continue;
        }
        const fenceMatch = trimmed.match(/^(`{3,}|~{3,})([\w+-]*)\s*$/);
        if (fenceMatch) {
          const fence = fenceMatch[1], rawLang = fenceMatch[2];
          const end = new RegExp('^' + fence[0] + '{' + fence.length + ',}\\s*$');
          const buf = [];
          i++;
          while (i < lines.length && !end.test(lines[i].trimStart())) buf.push(lines[i++]);
          if (i < lines.length) i++;
          const codeStr = buf.join('\n');
          if (rawLang.toLowerCase() === 'mermaid') {
            const diagHtml = buildDiagramWidgetHtmlFromMermaid(codeStr);
            if (diagHtml) {
              out.push(diagHtml);
              continue;
            }
          }
          const codeId = 'code-' + (widgetSeed + '-' + i);
          const lang = normalizeImportedCodeLang(rawLang);
          out.push(`<div class="code-widget" contenteditable="false" data-code-id="${codeId}" data-state="${escapeAttrJson({ lang, code: codeStr })}"></div>`);
          continue;
        }

        // 2. Math / Physics / Chemistry block ($$ ... $$)
        if (trimmed.startsWith('$$')) {
          let exprLines = [];
          if (trimmed.length > 4 && trimmed.endsWith('$$')) {
            exprLines.push(trimmed.slice(2, -2).trim());
            i++;
          } else {
            const firstRest = trimmed.slice(2).trim();
            if (firstRest) exprLines.push(firstRest);
            i++;
            while (i < lines.length && !lines[i].trim().endsWith('$$')) {
              exprLines.push(lines[i]);
              i++;
            }
            if (i < lines.length) {
              const lastPart = lines[i].trim().slice(0, -2).trim();
              if (lastPart) exprLines.push(lastPart);
              i++;
            }
          }
          const expr = exprLines.join('\n').trim();
          const mode = scienceMeta?.mode || detectScienceModeFromExpr(expr);
          const previewOnly = scienceMeta?.previewOnly || false;
          scienceMeta = null;
          const mathId = 'math-' + (widgetSeed + '-' + i);
          out.push(`<div class="math-widget" contenteditable="false" data-math-id="${mathId}" data-state="${escapeAttrJson({ expr, mode, previewOnly })}"></div>`);
          continue;
        }

        // 3. GFM Table (| col1 | col2 | followed by | --- | --- |)
        if (trimmed.startsWith('|') && trimmed.endsWith('|') && i + 1 < lines.length && /^\|[\s:|\-]+\|$/.test(lines[i + 1].trim())) {
          const splitGfmTableRow = r => {
            const inner = r.trim().slice(1, -1);
            const cells = [];
            let buf = '';
            let backtickLen = 0;
            for (let k = 0; k < inner.length; k++) {
              const ch = inner[k];
              if (ch === '`') {
                let run = 1;
                while (k + run < inner.length && inner[k + run] === '`') run++;
                if (backtickLen === 0) backtickLen = run;
                else if (backtickLen === run) backtickLen = 0;
                buf += inner.slice(k, k + run);
                k += run - 1;
                continue;
              }
              if (ch === '\\' && k + 1 < inner.length && backtickLen === 0) {
                const nextCh = inner[k + 1];
                if (nextCh === '|' || nextCh === '\\') {
                  buf += nextCh;
                  k++;
                  continue;
                }
              }
              if (ch === '|' && backtickLen === 0) {
                cells.push(buf.trim());
                buf = '';
                continue;
              }
              buf += ch;
            }
            cells.push(buf.trim());
            return cells;
          };
          const cellHtml = c => parseMarkdownInlineToHtml(c, { allowBrHtml: true });
          const headers = splitGfmTableRow(trimmed).map(cellHtml);
          i += 2; // skip header + separator
          const rows = [];
          while (i < lines.length && lines[i].trim().startsWith('|') && lines[i].trim().endsWith('|')) {
            const cells = splitGfmTableRow(lines[i]).map(cellHtml);
            while (cells.length < headers.length) cells.push('');
            rows.push(cells.slice(0, headers.length));
            i++;
          }
          if (rows.length === 0) rows.push(headers.map(() => ''));
          const tblId = 'tbl-' + (widgetSeed + '-' + i);
          out.push(`<div class="table-widget" contenteditable="false" data-table-id="${tblId}" data-state="${escapeAttrJson({ headers, rows })}"></div>`);
          continue;
        }

        if (/^(?:[-+*]|\d+\.)\s+/.test(trimmed)) {
          const list = readMarkdownList(lines, i, listStyleMeta);
          listStyleMeta = null;
          out.push(list.html);
          i = list.next;
          continue;
        }

        // 6. Headings (# / ## -> txt-grande, ###+ -> bold txt-mediano)
        const hMatch = trimmed.match(/^(#{1,6})\s+(.*)$/);
        if (hMatch) {
          const level = hMatch[1].length;
          const bodyHtml = parseMarkdownInlineToHtml(hMatch[2]);
          if (level <= 2) {
            out.push(`<div class="txt-grande">${bodyHtml}</div>`);
          } else {
            out.push(`<div class="txt-mediano"><b>${bodyHtml}</b></div>`);
          }
          i++;
          continue;
        }

        // 7. Small line (<small>...</small>)
        const smallMatch = trimmed.match(/^<small>([\s\S]*)<\/small>$/i);
        if (smallMatch) {
          out.push(`<div class="txt-chico">${parseMarkdownInlineToHtml(smallMatch[1])}</div>`);
          i++;
          continue;
        }

        // 8. Normal paragraph (join contiguous lines only when an inline delimiter is left open and closes below)
        const hasUnclosedInline = text => {
          const stripped = text.replace(/(`+)[\s\S]*?\1/g, '');
          const count = re => (stripped.match(re) || []).length;
          if (count(/\*\*/g) % 2 === 1) return true;
          if (count(/==/g) % 2 === 1) return true;
          if (count(/~~/g) % 2 === 1) return true;
          if (count(/<u>/gi) > count(/<\/u>/gi)) return true;
          if (count(/<small>/gi) > count(/<\/small>/gi)) return true;
          return false;
        };
        const isBlockStart = raw => {
          const t = raw.trim();
          return !t || /^(?:`{3,}|~{3,}|\$\$|#{1,6}\s|<!-- simple-pad |(>?\s*[-+*]|\d+\.)\s)/.test(t) ||
            (t.startsWith('|') && t.endsWith('|'));
        };
        let para = line;
        let j = i + 1;
        while (hasUnclosedInline(para) && j < lines.length && !isBlockStart(lines[j])) {
          para += '\n' + lines[j];
          j++;
        }
        if (hasUnclosedInline(para)) {
          out.push(`<div class="txt-mediano">${parseMarkdownInlineToHtml(line)}</div>`);
          i++;
        } else {
          const paraSmall = para.trim().match(/^<small>([\s\S]*)<\/small>$/i);
          if (paraSmall) out.push(`<div class="txt-chico">${parseMarkdownInlineToHtml(paraSmall[1])}</div>`);
          else out.push(`<div class="txt-mediano">${parseMarkdownInlineToHtml(para)}</div>`);
          i = j;
        }
      }

      return out.length > 0 ? out.join('') : '<div class="txt-mediano"><br></div>';
    }

    async function handleFileOpened(event) {
      const file = event.target.files?.[0];
      if (!file) return;
      event.target.value = '';
      try {
        if (file.size > MAX_OPEN_FILE_BYTES) {
          showOpenFileError('too-large');
          return;
        }
        const head = new Uint8Array(await file.slice(0, 8192).arrayBuffer());
        if (head.includes(0)) {
          showOpenFileError('binary');
          return;
        }
        processOpenedFileContent(file.name, await file.text());
      } catch (error) {
        showOpenFileError('read');
      }
    }

    // ==========================================
    // MARKDOWN CONVERTER, PDF EXPORT & COPY FOR AI
    // ==========================================
    function convertTabHtmlToMarkdown(htmlStr, title) {
      const containerTmpl = document.createElement('template');
      containerTmpl.innerHTML = htmlStr || '';
      const container = containerTmpl.content;

      function serializeInline(node, inTableCell = false) {
        if (node.nodeType === 3) return node.nodeValue || '';
        if (node.nodeType !== 1) return '';
        const tag = node.tagName.toLowerCase();
        if (tag === 'br') return '\n';
        const inner = Array.from(node.childNodes).map(child => serializeInline(child, inTableCell)).join('');
        if (tag === 'strong' || tag === 'b') return inner.trim() ? `**${inner}**` : inner;
        if (tag === 'em' || tag === 'i') return inner.trim() ? `*${inner}*` : inner;
        if (tag === 's' || tag === 'strike' || tag === 'del') return inner.trim() ? `~~${inner}~~` : inner;
        if (tag === 'u') return inner.trim() ? '<u>' + inner + '</u>' : inner;
        if (node.classList.contains('tab-mention-chip')) {
          const targetId = node.getAttribute('data-target-tab-id') || '';
          const label = inner.replace(/^@/, '').trim() || 'nota';
          if (/^[\w.:-]+$/.test(targetId)) return `[@${label}](simplepad:tab/${targetId})`;
          return `@${label}`;
        }
        if (tag === 'a' && /^(https?:\/\/|mailto:)/i.test(node.getAttribute('href') || '')) {
          return '[' + inner + '](' + node.getAttribute('href') + ')';
        }
        if (tag === 'code') {
          const literal = node.textContent || '';
          if (inTableCell && (literal.includes('\n') || /<br\s*\/?>/i.test(literal))) {
            return '<code>' + escapeHtml(literal).replace(/\n/g, '&#10;').replace(/\|/g, '&#124;') + '</code>';
          }
          const ticks = String.fromCharCode(96);
          const runs = literal.match(/`+/g) || [];
          const fence = ticks.repeat(runs.reduce((max, item) => Math.max(max, item.length + 1), 1));
          const pad = literal.startsWith(ticks) || literal.endsWith(ticks) || /^ .* $/.test(literal) ? ' ' : '';
          return fence + pad + literal + pad + fence;
        }
        if (tag === 'mark' || (node.style && node.style.backgroundColor && node.style.backgroundColor !== 'transparent')) {
          return inner.trim() ? `==${inner}==` : inner;
        }
        return inner;
      }

      function stripCellText(rawHtml) {
        const tmpl = document.createElement('template');
        tmpl.innerHTML = rawHtml || '';
        // Block children are separate lines inside the cell; GFM tables only allow them as <br>.
        for (const block of tmpl.content.querySelectorAll('div, p, li')) {
          if (block.previousSibling) block.before(document.createElement('br'));
        }
        const serialized = Array.from(tmpl.content.childNodes).map(child => serializeInline(child, true)).join('').replace(/\u00a0/g, ' ').trim()
          .split(/\s*\n\s*/).join('<br>').replace(/[ \t]+/g, ' ').replace(/\|/g, '\\|');
        return serialized.replace(/\\+$/, bs => bs.length % 2 === 1 ? bs + '\\' : bs);
      }

      const EMPTY_LINE = '\u0000empty';
      const blocks = [];
      function emitChildren(parent) {
        let inline = '';
        function flush() {
          if (inline.trim()) blocks.push(inline.trim());
          inline = '';
        }
        for (const child of parent.childNodes) {
          if (child.nodeType === 1 && child.matches('div, p, ul, ol, pre, h1, h2, h3, section, article, blockquote')) {
            flush();
            emitBlock(child);
          } else {
            inline += serializeInline(child);
          }
        }
        flush();
      }

      function listLines(list, indent = '') {
        const lines = [];
        let index = Number(list.getAttribute('start')) || 1;
        for (const li of list.children) {
          if (li.tagName !== 'LI') continue;
          const marker = list.tagName === 'OL' ? (index++) + '.' : '-';
          const nestedIndent = indent + ' '.repeat(marker.length + 1);
          const body = li.cloneNode(true);
          body.querySelectorAll('ul, ol').forEach(n => n.remove());
          lines.push(indent + marker + ' ' + serializeInline(body).trim());
          for (const nested of li.querySelectorAll('ul, ol')) {
            if (nested.parentElement.closest('ul, ol') === list) lines.push(...listLines(nested, nestedIndent));
          }
        }
        return lines;
      }

      function emitBlock(node) {
        if (node.nodeType === 3) {
          const t = (node.nodeValue || '').trim();
          if (t) blocks.push(t);
          return;
        }
        if (node.nodeType !== 1) return;

        if (node.classList.contains('table-widget')) {
          const st = parseTableState(node);
          const headers = (st.headers || []).map(h => stripCellText(h) || ' ');
          const sep = headers.map(() => '---');
          const lines = [
            `| ${headers.join(' | ')} |`,
            `| ${sep.join(' | ')} |`
          ];
          (st.rows || []).forEach(row => {
            const cells = headers.map((_, idx) => stripCellText(row[idx] || '') || ' ');
            lines.push(`| ${cells.join(' | ')} |`);
          });
          blocks.push(lines.join('\n'));
          return;
        }

        if (node.classList.contains('code-widget')) {
          const st = parseCodeWidgetState(node);
          const lang = st.lang || '';
          const runs = (st.code || '').match(/`+/g) || [];
          const fence = '`'.repeat(runs.reduce((size, run) => Math.max(size, run.length + 1), 3));
          blocks.push(fence + lang + '\n' + st.code + '\n' + fence);
          return;
        }

        if (node.classList.contains('math-widget')) {
          const st = parseMathWidgetState(node);
          blocks.push('<!-- simple-pad science=' + st.mode + (st.previewOnly ? ' preview' : '') + ' -->\n$$\n' + st.expr + '\n$$');
          return;
        }

        if (node.classList.contains('diagram-widget')) {
          const st = parseDiagramState(node);
          const size = diagramContentSize(st);
          const boardW = size.w;
          const boardH = size.h;
          const mLines = ['```mermaid', 'flowchart LR', `  %% board h=${boardH} w=${boardW}`];
          const idMap = {};
          (st.shapes || []).forEach((s, idx) => {
            const mId = `N${idx + 1}`;
            idMap[s.id] = mId;
            const rawShape = s.html !== undefined ? s.html : (s.text || '');
            const lbl = extractSafePlainTextFromHtml(rawShape, true).replace(/\s+/g, ' ').trim().replace(/&/g, '#38;').replace(/"/g, '#quot;') || s.type;
            if (s.type === 'circle') {
              mLines.push(`  ${mId}(("${lbl}"))`);
            } else {
              mLines.push(`  ${mId}["${lbl}"]`);
            }
            const sx = Math.round(Number(s.x) || 0);
            const sy = Math.round(Number(s.y) || 0);
            const sw = Math.round(Number(s.w) || 120);
            const sh = Math.round(Number(s.h) || 60);
            const stype = s.type || 'rect';
            mLines.push(`  %% pos ${mId} x=${sx} y=${sy} w=${sw} h=${sh} type=${stype}`);
            // Plain labels lose formatting; the exact (sanitized on import) HTML travels as a comment.
            if (typeof s.html === 'string' && s.html && s.html !== escapeHtml(lbl.replace(/#38;/g, '&').replace(/#quot;/g, '"'))) {
              mLines.push(`  %% html ${mId} ${encodeUtf8Base64(s.html)}`);
            }
          });
          (st.connectors || []).forEach(c => {
            const a = idMap[c.from];
            const b = idMap[c.to];
            if (!a || !b) return;
            const cType = c.type || 'arrow';
            const link = cType === 'double-arrow' ? '<-->' : (cType === 'none' ? '---' : '-->');
            mLines.push(`  ${a} ${link} ${b}`);
            if (['1-n','n-1','1-1'].includes(cType)) mLines.push('  %% connection type=' + cType);
          });
          mLines.push('```');
          blocks.push(mLines.join('\n'));
          return;
        }

        const tag = node.tagName.toLowerCase();
        if (tag === 'ul' || tag === 'ol') {
          const items = listLines(node);
          if (items.length) {
            const customStyle = ['circle', 'square', 'dash', 'alpha', 'roman'].find(s => node.classList.contains(`list-${s}-style`));
            const prefix = customStyle ? `<!-- simple-pad list=${customStyle} -->\n` : '';
            blocks.push(prefix + items.join('\n'));
          }
          return;
        }
        if (node.querySelector('div, p, ul, ol, pre, h1, h2, h3, section, article, blockquote')) {
          emitChildren(node);
          return;
        }

        const lineText = serializeInline(node).replace(/\n+$/, '').trim();
        if (!lineText) {
          if (tag === 'div' || tag === 'p') blocks.push(EMPTY_LINE);
          return;
        }
        if (node.classList.contains('txt-grande') || tag === 'h1') {
          blocks.push(`# ${lineText}`);
        } else {
          blocks.push(node.classList.contains('txt-chico') ? '<small>' + lineText + '</small>' : lineText);
        }
      }
      emitChildren(container);

      // Blocks are separated by one blank line; each empty note line adds one more.
      // Leading and trailing empty lines carry no content and are dropped.
      let body = '', pendingEmpty = 0;
      for (const block of blocks) {
        if (block === EMPTY_LINE) {
          if (body) pendingEmpty++;
          continue;
        }
        if (body) body += '\n\n' + '\n'.repeat(pendingEmpty);
        body += block;
        pendingEmpty = 0;
      }
      return title ? `<!-- Archivo: ${title} -->\n\n${body}\n` : `${body}\n`;
    }

    function encodeUtf8Base64(str) {
      const bytes = new TextEncoder().encode(str || '');
      let bin = '';
      for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
      return btoa(bin);
    }

    function decodeUtf8Base64(b64) {
      const bin = atob(b64.trim());
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      return new TextDecoder().decode(bytes);
    }

    const noteWidgets = '.code-widget, .table-widget, .math-widget, .diagram-widget';

    function compactNoteMarkup(editor) {
      const copy = editor.cloneNode(true);
      for (const widget of copy.querySelectorAll(noteWidgets)) widget.replaceChildren();
      return copy.innerHTML;
    }

    function sanitizeImportedHtml(rawHtml) {
      const doc = new DOMParser().parseFromString(String(rawHtml || ''), 'text/html');
      const template = document.createElement('template');
      template.innerHTML = doc.body ? doc.body.innerHTML : '';
      template.content.querySelectorAll(FORBIDDEN_RICH_TAGS).forEach(el => el.remove());
      for (const el of template.content.querySelectorAll('*')) {
        for (const name of el.getAttributeNames()) {
          if (/^on/i.test(name) || ['srcdoc','src','srcset','action','formaction','autofocus','id','name'].includes(name)) el.removeAttribute(name);
          if (name === 'href' && !/^(https?:|mailto:|#)/i.test((el.getAttribute(name) || '').trim())) el.removeAttribute(name);
          if (name === 'style') {
            const safeStyle = sanitizeInlineStyle(el.getAttribute('style') || '');
            if (safeStyle) el.setAttribute('style', safeStyle);
            else el.removeAttribute('style');
          }
          if (/^data-(diagram|code|table|math)-id$/.test(name) && !isValidSafeId(el.getAttribute(name))) el.removeAttribute(name);
        }
        if (el.matches('.tab-mention-chip')) {
          const id = el.dataset.targetTabId || '';
          if (isValidSafeId(id)) el.setAttribute('onclick', "openMentionedTab('" + id + "')");
        }
      }
      return template.innerHTML;
    }

    function restoreNoteMarkup(html) {
      const template = document.createElement('template');
      template.innerHTML = sanitizeImportedHtml(html);
      for (const widget of template.content.querySelectorAll(noteWidgets)) {
        widget.replaceChildren();
        if (widget.matches('.table-widget')) {
          ensureSafeWidgetId(widget, 'data-table-id', 'tbl');
          const state = parseTableState(widget);
          state.headers = state.headers.map(h => sanitizeRichHtml(h, 'cell'));
          state.rows = state.rows.map(row => row.map(c => sanitizeRichHtml(c, 'cell')));
          widget.dataset.state = JSON.stringify(state);
        } else if (widget.matches('.diagram-widget')) {
          ensureSafeWidgetId(widget, 'data-diagram-id', 'diag');
          const state = parseDiagramState(widget);
          widget.dataset.state = JSON.stringify(state);
        } else if (widget.matches('.code-widget')) {
          ensureSafeWidgetId(widget, 'data-code-id', 'code');
          const state = parseCodeWidgetState(widget);
          widget.dataset.state = JSON.stringify(state);
        } else if (widget.matches('.math-widget')) {
          ensureSafeWidgetId(widget, 'data-math-id', 'math');
          const state = parseMathWidgetState(widget);
          widget.dataset.state = JSON.stringify(state);
        }
      }
      return template.innerHTML;
    }

    function buildExportNote() {
      const sheet = document.createElement('article');
      sheet.className = 'exported-note';
      sheet.innerHTML = getActiveEditor().innerHTML;
      for (const widget of sheet.querySelectorAll('.code-widget')) {
        const st = parseCodeWidgetState(widget);
        const pre = document.createElement('pre');
        const code = document.createElement('code');
        code.innerHTML = typeof highlightCodeByLanguage === 'function'
          ? highlightCodeByLanguage(st.code, st.lang).replace(/\n$/, '')
          : escapeHtml(st.code);
        pre.append(code);
        widget.replaceWith(pre);
      }
      for (const widget of sheet.querySelectorAll('.math-widget')) {
        const state = parseMathWidgetState(widget);
        const block = document.createElement('div');
        block.className = 'math-preview-area';
        block.innerHTML = renderMathPreviewHtml(state.expr, state.mode);
        widget.replaceWith(block);
      }
      for (const widget of sheet.querySelectorAll('.table-widget')) {
        const {headers, rows} = parseTableState(widget);
        const table = document.createElement('table');
        const head = table.createTHead().insertRow();
        for (const header of headers) head.appendChild(document.createElement('th')).innerHTML = sanitizeRichHtml(header, 'cell');
        const body = table.createTBody();
        for (const values of rows) {
          const row = body.insertRow();
          for (const value of values) row.insertCell().innerHTML = sanitizeRichHtml(value, 'cell');
        }
        widget.replaceWith(table);
      }
      for (const widget of sheet.querySelectorAll('.diagram-widget')) {
        const state = parseDiagramState(widget);
        const ns = 'http://www.w3.org/2000/svg';
        const svg = widget.querySelector('svg.diagram-svg-layer') || document.createElementNS(ns, 'svg');
        const size = diagramContentSize(state);
        svg.setAttribute('class', 'diagram-export');
        svg.setAttribute('width', size.w);
        svg.setAttribute('viewBox', '0 0 ' + size.w + ' ' + size.h);
        svg.querySelectorAll('.diagram-connector-hit').forEach(line => line.remove());
        for (const shape of state.shapes) {
          const {w, h} = getShapeDimensions(shape);
          const x = Number(shape.x) || 0, y = Number(shape.y) || 0;
          if (shape.type !== 'text') {
            const circle = shape.type === 'circle';
            const outline = document.createElementNS(ns, circle ? 'ellipse' : 'rect');
            const bounds = circle ? {cx: x + w/2, cy: y + h/2, rx: w/2, ry: h/2} : {x, y, width: w, height: h};
            for (const [name, value] of Object.entries(bounds)) outline.setAttribute(name, value);
            outline.setAttribute('fill', 'white');
            outline.setAttribute('stroke', '#475569');
            svg.append(outline);
          }
          const box = document.createElementNS(ns, 'foreignObject');
          for (const [name, value] of Object.entries({x, y, width: w, height: h})) box.setAttribute(name, value);
          const label = document.createElement('div');
          label.className = 'shape-label';
          if (typeof shape.html === 'string') label.innerHTML = sanitizeRichHtml(shape.html, 'shape');
          else label.textContent = shape.text || '';
          box.append(label);
          svg.append(box);
        }
        widget.replaceWith(svg);
      }
      for (const el of sheet.querySelectorAll('script, style, link, meta, base, iframe, object, embed, form, button, select, input, textarea')) el.remove();
      for (const el of sheet.querySelectorAll('*')) {
        for (const attr of el.getAttributeNames()) {
          if ((attr !== 'data-dot' && /^(on|data-)/i.test(attr)) || ['contenteditable','spellcheck','tabindex','autofocus'].includes(attr)) el.removeAttribute(attr);
        }
      }
      return sheet;
    }

    window.addEventListener('beforeprint', () => {
      document.getElementById('printedNote')?.remove();
      const sheet = buildExportNote();
      sheet.id = 'printedNote';
      document.body.append(sheet);
    });
    window.addEventListener('afterprint', () => document.getElementById('printedNote')?.remove());

    function quickSaveActiveTab() {
      const tab = getActiveTab();
      if (!tab) return;
      const editor = getActiveEditor();
      const liveHtml = editor ? editor.innerHTML : (tab.html || '');
      const hasRich = /<(b|strong|i|em|u|s|strike|mark|code|a|ul|ol|li|table)\b|background-color\s*:|class="[^"]*(txt-grande|txt-chico|inline-grande|inline-chico|hl-yellow|tab-mention-chip|table-widget|code-widget|math-widget|diagram-widget)/i.test(liveHtml);
      let ext = 'md';
      const htmlTitleMatch = (tab.title || '').match(/\.(html?)$/i);
      if (tab.filePath) {
        const m = tab.filePath.match(/\.(md|txt|html?|json)$/i);
        if (m) ext = m[1].toLowerCase();
      } else if (/\.json$/i.test(tab.title || '')) {
        ext = 'json';
      } else if (htmlTitleMatch) {
        ext = htmlTitleMatch[1].toLowerCase();
      } else if (/\.txt$/i.test(tab.title || '') && !hasRich) {
        ext = 'txt';
      }
      return downloadActiveTab(ext, true);
    }

    async function downloadActiveTab(ext, silentIfLinked = false) {
      const tab = getActiveTab();
      if (!tab) return;
      const editor = getActiveEditor();
      if (editor) tab.html = editor.innerHTML;
      const baseName = (tab.title || 'nota').replace(/\.(txt|md|html?|json)$/i, '');
      const filename = `${baseName}.${ext}`;
      let payload = '';
      let mime = 'text/plain;charset=utf-8';
      if (ext === 'json') {
        const blocks = editor.querySelectorAll('.code-widget');
        let source = getPlainTextFromEditor(editor);
        let errorTarget = editor;
        if (blocks.length === 1) {
          const content = parseCodeWidgetState(blocks[0]);
          const remainder = editor.cloneNode(true);
          remainder.querySelector('.code-widget').remove();
          if (content.lang === 'json' && !getPlainTextFromEditor(remainder).trim()) {
            errorTarget = blocks[0].querySelector('textarea') || editor;
            source = errorTarget === editor ? content.code : errorTarget.value;
          }
        }
        try { payload = formatJsonText(source); }
        catch (error) { showJsonError(error, errorTarget, source); return; }
        mime = 'application/json;charset=utf-8';
      } else if (ext === 'html' || ext === 'htm') {
        const styles = document.getElementById('noteExportStyles').textContent;
        payload = '<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>' +
          escapeHtml(tab.title) + '</title><style>' + styles + '</style></head><body>' + buildExportNote().outerHTML + '<template data-simple-pad-note>' + encodeUtf8Base64(compactNoteMarkup(editor)) + '</template></body></html>';
        mime = 'text/html;charset=utf-8';
      } else if (ext === 'md') {
        payload = convertTabHtmlToMarkdown(tab.html || '', null);
        mime = 'text/markdown;charset=utf-8';
      } else {
        payload = getPlainTextFromEditor();
      }

      if (window.simplePadDesktop && window.simplePadDesktop.isDesktop) {
        const content = currentFileContent(tab, ext);
        const historyNote = {id:tab.id, versionKey:tab.versionKey, html:tab.html, title:tab.title};
        return queueNoteSave(tab.id, async () => {
          const sameSource = item => (item.id === tab.id || item.tabId === tab.id) && item.versionKey === historyNote.versionKey;
          const source = appState.tabs.find(sameSource) || appState.trash.find(sameSource);
          const currentPath = source?.filePath || tab.filePath;
          const canOverwrite = silentIfLinked && currentPath && currentPath.toLowerCase().endsWith('.' + ext.toLowerCase());
          if (canOverwrite && source?.diskConflict && !window.confirm(t(
              'Este archivo se guardó desde otra pestaña o ventana después de que lo editaras aquí. ¿Sobrescribirlo con esta versión?',
              'This file was saved from another tab or window after you edited it here. Overwrite it with this version?'))) {
            return;
          }
          let checkpoint, result;
          try {
            checkpoint = await makeFileCheckpoint(ext, content);
            result = await window.simplePadDesktop.saveFile({
              filePath:canOverwrite ? currentPath : null, defaultName:filename, content:payload, ext
            });
          } catch (_) {
            showToast(t('Error al guardar en disco', 'Could not save the file'));
            return;
          }
          if (!result || result.canceled) return;
          checkpoint.savedAt = result.savedAt || Date.now();
          syncSavedFile(result.filePath, checkpoint, tab.id, result.fileName, historyNote.versionKey, historyNote.html);
          fileChanges?.postMessage({path:result.filePath, checkpoint, html:historyNote.html});
          if (typeof noteVersions !== 'undefined') {
            noteVersions.captureManual({...historyNote, title:result.fileName || historyNote.title});
          }
          showToast(t('Guardado en disco: ', 'Saved to disk: ') + result.fileName);
        });
      }

      const blob = new Blob([payload], { type: mime });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      showToast(`Guardado como ${filename}`);
    }

    function exportActiveTabToPDF() {
      const tab = getActiveTab();
      const origTitle = document.title;
      if (tab && tab.title) {
        document.title = tab.title.replace(/\.(txt|md|html?|json)$/i, '');
      }
      closeAllMenus();
      showToast('Preparando vista limpia para PDF...');
      setTimeout(() => {
        try {
          window.print();
        } catch (e) {}
        if (typeof refreshFileIndicators === 'function') refreshFileIndicators();
        else document.title = origTitle;
      }, 120);
    }

    function copyActiveTabForAI(btnEl) {
      persistShapeTextIfActive();
      const tab = getActiveTab();
      if (!tab) return;
      const editor = getActiveEditor();
      if (editor) tab.html = editor.innerHTML;
      const md = convertTabHtmlToMarkdown(tab.html || '', tab.title || 'nota.md');
      Promise.resolve(writeTextToSystemClipboard(md)).catch(() => {
        showToast(t('No se pudo copiar al portapapeles', 'Could not copy to clipboard'));
      });
      const tokCount = estimateTokenCount(md);
      const tokLabel = appState.lang === 'en'
        ? `✓ Copied (~${tokCount.toLocaleString('en-US')} tokens)`
        : `✓ Copiado (~${tokCount.toLocaleString('es-AR')} tokens)`;
      if (window.spMotion) {
        window.spMotion.flashCopied(btnEl, { label: tokLabel, duration: 1200 });
      } else {
        flashCopyButton(btnEl, tokLabel, 1200);
      }
      showToast(`Copiado en Markdown listo para IA (~${tokCount} tokens)`);
    }
