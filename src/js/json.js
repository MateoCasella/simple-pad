// Reformat JSON lexemes without converting numbers to JavaScript numbers or reordering keys.
const JSON_TOKEN_PATTERN = /"(?:\\[\s\S]|[^"\\])*"|[{}\[\],:]|[^\x20\t\r\n{}\[\],:"]+/g;

function jsonTokens(text) {
  const source = text.replace(/^\uFEFF+/, '');
  JSON.parse(source);
  return source.match(JSON_TOKEN_PATTERN);
}

function formatJsonText(text) {
  const tokens = jsonTokens(text);
  let depth = 0;
  const output = [];
  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i], previous = tokens[i - 1];
    const opening = token === '[' || token === '{';
    const closing = token === ']' || token === '}';
    const afterOpen = previous === '[' || previous === '{';
    if (closing) depth--;
    if ((closing && !afterOpen) || (!closing && afterOpen) || previous === ',') {
      output.push('\n', '  '.repeat(depth));
    }
    output.push(token === ':' ? ': ' : token);
    if (opening) depth++;
  }
  return output.join('');
}

// Only string VALUES containing a complete JSON object/array are expanded in the reading view.
function expandJsonForReading(text) {
  let count = 0;
  function expand(tokens) {
    return tokens.map((token, index) => {
      if (token[0] !== '"' || tokens[index + 1] === ':') return token;
      const value = JSON.parse(token);
      if (!/^\s*(?:\{|\[)/.test(value)) return token;
      let inner;
      try { inner = jsonTokens(value); } catch { return token; }
      count++;
      return expand(inner);
    }).join('');
  }
  const expanded = expand(jsonTokens(text));
  return { text: formatJsonText(expanded), count };
}

function jsonUi(es, en) {
  return appState.lang === 'en' ? en : es;
}

function jsonActionLabel(action) {
  return action === 'format' ? jsonUi('Dar formato', 'Format JSON') : jsonUi('Explorar JSON', 'Explore JSON');
}

function createJsonWidget(code) {
  const widget = document.createElement('div');
  widget.className = 'code-widget';
  widget.contentEditable = 'false';
  widget.dataset.codeId = 'code-' + crypto.randomUUID();
  widget.dataset.state = JSON.stringify({ lang: 'json', code });
  return widget;
}

function jsonNoteForFile(text) {
  try {
    return createJsonWidget(formatJsonText(text)).outerHTML + '<div><br></div>';
  } catch {
    return null;
  }
}

// Insert at the selection. Preserve the content and inline formatting on both sides.
function placeJsonWidget(editor, range, code) {
  flushPendingHistory();
  const widget = createJsonWidget(code);
  range.deleteContents();
  let line = range.startContainer;
  while (line !== editor && line.parentNode !== editor) line = line.parentNode;
  if (line === editor || line.nodeType === Node.TEXT_NODE) {
    range.insertNode(widget);
  } else {
    const tail = range.cloneRange();
    tail.setEnd(line, line.childNodes.length);
    const after = line.cloneNode(false);
    after.removeAttribute('id');
    after.append(tail.extractContents());
    line.after(widget);
    if (after.textContent || after.querySelector('[contenteditable="false"], img')) widget.after(after);
    if (!line.textContent && !line.querySelector('[contenteditable="false"], img')) line.remove();
  }
  if (!widget.nextSibling) {
    const paragraph = document.createElement('div');
    paragraph.append(document.createElement('br'));
    widget.after(paragraph);
  }
  mountCodeWidget(widget);
  if (window.spMotion) window.spMotion.revealWidget(widget);
  widget.querySelector('textarea').focus();
  handleLiveSheetInput(true);
  return widget;
}

function jsonPasteOnSheet(event) {
  const text = event.clipboardData?.getData('text/plain');
  if (!text || !/^\s*(?:\{|\[)/.test(text)) return false;
  const editor = getActiveEditor(), selection = window.getSelection();
  const targetEl = event.target?.nodeType === 1 ? event.target : event.target?.parentElement;
  if (targetEl?.closest?.('.code-widget, .math-widget, .diagram-widget, .table-widget') ||
      !selection?.rangeCount || !editor.contains(selection.anchorNode)) return false;
  const range = selection.getRangeAt(0);
  if (!editor.contains(range.commonAncestorContainer)) return false;
  let line = range.startContainer;
  while (line !== editor && line.parentNode !== editor) line = line.parentNode;
  if (range.collapsed && line !== editor && line.textContent.trim()) return false;
  let code;
  try { code = formatJsonText(text); } catch { return false; }
  event.preventDefault();
  placeJsonWidget(editor, range, code);
  return true;
}

function applyJsonToInput(textarea, formatted, caret) {
  flushPendingHistory();
  textarea.value = formatted;
  textarea.setSelectionRange(caret, caret);
  textarea.dispatchEvent(new Event('input', { bubbles: true }));
  scheduleHistorySnapshot(getActiveTab().id, true);
}

function jsonFormattedOffset(source, formatted, offset) {
  while (source.startsWith('\uFEFF')) {
    source = source.slice(1);
    offset = Math.max(0, offset - 1);
  }
  const outputTokens = formatted.matchAll(JSON_TOKEN_PATTERN);
  for (const token of source.matchAll(JSON_TOKEN_PATTERN)) {
    const next = outputTokens.next().value;
    if (offset <= token.index + token[0].length) return next.index + Math.max(0, offset - token.index);
  }
  return formatted.length;
}

function formatJsonWidget(widget) {
  const textarea = widget.querySelector('textarea');
  try {
    const formatted = formatJsonText(textarea.value);
    if (formatted !== textarea.value) {
      applyJsonToInput(textarea, formatted, jsonFormattedOffset(textarea.value, formatted, textarea.selectionStart));
    }
    textarea.focus();
  } catch (error) { showJsonError(error, textarea); }
}

function handleJsonCodePaste(event, textarea) {
  if (parseCodeWidgetState(textarea.closest('.code-widget')).lang !== 'json') return;
  const pasted = event.clipboardData?.getData('text/plain');
  if (!pasted) return;
  const start = textarea.selectionStart, end = textarea.selectionEnd;
  const source = textarea.value.slice(0, start) + pasted + textarea.value.slice(end);
  let formatted;
  try { formatted = formatJsonText(source); } catch (error) {
    if (start === 0 && end === textarea.value.length) {
      event.preventDefault();
      applyJsonToInput(textarea, source, source.length);
      showJsonError(error, textarea);
    }
    return;
  }
  event.preventDefault();
  applyJsonToInput(textarea, formatted, jsonFormattedOffset(source, formatted, start + pasted.length));
}

function showInnerJson(widget) {
  const textarea = widget.querySelector('textarea');
  try {
    openJsonExplorer(textarea.value);
  } catch (error) {
    showJsonError(error, textarea);
  }
}

async function copyInnerJson(btnEl) {
  const btn = btnEl || document.querySelector('#jsonReadingDialog [data-copy]');
  return copyJsonSelection(ensureExpandedJson(), jsonUi('JSON expandido copiado', 'Expanded JSON copied'), btn);
}
