// JSON.parse decides validity. On failure, locate the first offending character
// independently of engine-specific SyntaxError messages (some omit the offset).
function locateJsonError(source) {
  let pos = 0;
  while (source[pos] === '\uFEFF') pos++;
  const frames = [{ end: '', next: 'value' }];
  function fail(es, en) { return { offset: pos, message: jsonUi(es, en) }; }
  function scanString() {
    pos++;
    while (pos < source.length) {
      const ch = source[pos];
      if (ch === '"') { pos++; return null; }
      if (ch.charCodeAt(0) < 32) return fail('Escapá el carácter de control dentro del texto.', 'Escape the control character inside the string.');
      pos++;
      if (ch !== '\\') continue;
      const escape = source[pos];
      if (escape === 'u') {
        pos++;
        for (let i = 0; i < 4; i++, pos++) {
          if (!/[0-9a-f]/i.test(source[pos] || ' ')) return fail('El escape Unicode necesita cuatro dígitos hexadecimales.', 'A Unicode escape needs four hexadecimal digits.');
        }
      } else if (escape && '"\\/bfnrt'.includes(escape)) pos++;
      else return fail('Usá una secuencia de escape válida.', 'Use a valid escape sequence.');
    }
    return fail('Faltan las comillas dobles de cierre.', 'Add the closing double quote.');
  }
  const digit = () => pos < source.length && source[pos] >= '0' && source[pos] <= '9';
  while (true) {
    while (pos < source.length && ' \t\r\n'.includes(source[pos])) pos++;
    const frame = frames[frames.length - 1];
    const ch = source[pos];
    if (frame.next === 'complete') return pos === source.length ? null : fail('Hay contenido después del valor JSON.', 'Remove the content after the JSON value.');
    if (frame.next === 'separator') {
      if (ch === frame.end) { frames.pop(); pos++; continue; }
      if (ch !== ',') return fail('Se esperaba una coma o ' + frame.end + '.', 'Expected a comma or ' + frame.end + '.');
      frame.next = frame.end === '}' ? 'key' : 'value';
      pos++;
      continue;
    }
    if (frame.next === 'first' && ch === frame.end) { frames.pop(); pos++; continue; }
    if (ch === frame.end && (frame.next === 'key' || (frame.end === ']' && frame.next === 'value'))) {
      return fail('Quitá la coma antes de ' + ch + '.', 'Remove the trailing comma before ' + ch + '.');
    }
    if (frame.next === 'key' || (frame.next === 'first' && frame.end === '}')) {
      if (ch !== '"') return fail('Se esperaba un nombre de propiedad entre comillas dobles.', 'Expected a property name in double quotes.');
      const issue = scanString();
      if (issue) return issue;
      frame.next = 'colon';
      continue;
    }
    if (frame.next === 'colon') {
      if (ch !== ':') return fail('Faltan los dos puntos después de la propiedad.', 'Add a colon after the property name.');
      pos++; frame.next = 'value'; continue;
    }
    frame.next = frame.end ? 'separator' : 'complete';
    if (ch === '{' || ch === '[') {
      frames.push({ end: ch === '{' ? '}' : ']', next: 'first' });
      pos++;
    } else if (ch === '"') {
      const issue = scanString();
      if (issue) return issue;
    } else if (ch === '-' || digit()) {
      if (ch === '-') pos++;
      if (!digit()) return fail('Se esperaba un dígito.', 'Expected a digit.');
      if (source[pos] === '0') {
        pos++;
        if (digit()) return fail('Quitá el cero inicial del número.', 'Remove the leading zero in the number.');
      } else while (digit()) pos++;
      if (source[pos] === '.') {
        pos++;
        if (!digit()) return fail('Falta un dígito después del punto decimal.', 'Add a digit after the decimal point.');
        while (digit()) pos++;
      }
      if (source[pos] === 'e' || source[pos] === 'E') {
        pos++;
        if (source[pos] === '+' || source[pos] === '-') pos++;
        if (!digit()) return fail('Falta un dígito en el exponente.', 'Add a digit to the exponent.');
        while (digit()) pos++;
      }
    } else {
      const literal = { t: 'true', f: 'false', n: 'null' }[ch];
      if (!literal) return fail('Se esperaba un valor JSON.', 'Expected a JSON value.');
      for (const letter of literal) {
        if (source[pos] !== letter) return fail('Se esperaba ' + literal + '.', 'Expected ' + literal + '.');
        pos++;
      }
    }
  }
}

function selectJsonSheetError(editor, offset, length) {
  for (const line of collectSearchLines(editor)) {
    if (offset > line.text.length) { offset -= line.text.length + 1; continue; }
    const segments = line.segments;
    const segment = segments.find(s => s.start <= offset && offset < s.end) || segments.at(-1);
    if (!segment || !editor.contains(segment.node)) break;
    const start = segment.offset + offset - segment.start;
    const range = document.createRange();
    range.setStart(segment.node, start);
    range.setEnd(segment.node, start + Math.min(length, segment.end - offset));
    editor.focus({ preventScroll: true });
    const selection = getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    const element = segment.node.parentElement;
    element?.scrollIntoView({ block: 'nearest' });
    saveCurrentSelection();
    break;
  }
}

function showJsonError(error, target = null, source = null) {
  const isInput = target instanceof HTMLTextAreaElement;
  if (source == null && target) source = isInput ? target.value : getPlainTextFromEditor(target);
  const issue = typeof source === 'string' && locateJsonError(source);
  if (!issue) {
    showToast(jsonUi('No se pudo procesar el JSON. ', 'Could not process JSON. ') + error.message);
    return;
  }
  const prefix = source.slice(0, issue.offset).replace(/^\uFEFF+/, '').split(/\r\n|\r|\n/);
  const line = prefix.length;
  const column = Array.from(prefix.at(-1)).length + 1;
  const codePoint = source.codePointAt(issue.offset);
  const length = codePoint == null ? 0 : codePoint > 0xffff ? 2 : 1;
  if (isInput) {
    target.focus({ preventScroll: true });
    target.setSelectionRange(issue.offset, issue.offset + length);
    const wrapper = target.closest('#sheetScrollWrapper, #splitScrollWrapper');
    if (wrapper) {
      const bounds = wrapper.getBoundingClientRect();
      const y = target.getBoundingClientRect().top + (line - 1) * parseFloat(getComputedStyle(target).lineHeight);
      if (y < bounds.top || y > bounds.bottom - 24) wrapper.scrollTop += y - bounds.top - bounds.height / 2;
    }
  } else if (target) selectJsonSheetError(target, issue.offset, length);
  showToast(jsonUi(`JSON inválido · línea ${line}, columna ${column}. `, `Invalid JSON · line ${line}, column ${column}. `) + issue.message);
}
