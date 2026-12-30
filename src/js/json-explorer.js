// Source offsets keep duplicate members and the exact spelling of every value.
function indexJsonDocument(text) {
  const nodes = [];
  const embedded = [];
  let root;
  function read(source, host) {
    JSON.parse(source.replace(/^\uFEFF+/, ''));
    const frames = [];
    for (const match of source.matchAll(JSON_TOKEN_PATTERN)) {
      const lexeme = match[0];
      if (lexeme === ',' || lexeme === ':' || /^\uFEFF+$/.test(lexeme)) continue;
      if (lexeme === '}' || lexeme === ']') {
        const closed = frames.pop().node;
        if (closed !== host) closed.end = match.index + 1;
        continue;
      }
      const frame = frames[frames.length - 1];
      if (frame?.object && frame.key === null) {
        frame.key = lexeme;
        continue;
      }
      const object = lexeme === '{', array = lexeme === '[';
      let node;
      if (!frame && host) {
        node = host;
        node.expandedKind = object ? 'object' : 'array';
      } else {
        node = { id: nodes.length, source, start: match.index, end: match.index + lexeme.length,
          parent: frame?.node || null, depth: frame ? frame.node.depth + 1 : 0,
          kind: object ? 'object' : array ? 'array' : 'scalar' };
        nodes.push(node);
        if (frame) {
          if (frame.object) {
            node.keyLexeme = frame.key;
            node.key = JSON.parse(frame.key);
            node.searchKey = node.key.toLowerCase();
            const prior = frame.keys.get(node.key);
            if (prior) {
              prior.occurrence ||= 1;
              node.occurrence = prior.occurrence + 1;
            }
            frame.keys.set(node.key, node);
            frame.key = null;
          } else node.index = frame.node.children.length;
          frame.node.children.push(node);
        } else root = node;
      }
      if (object || array) {
        node.children = [];
        frames.push({ node, object, keys: object ? new Map() : null, key: null });
      } else if (lexeme[0] === '"') {
        const decoded = JSON.parse(lexeme);
        if (/^\s*[\[{]/.test(decoded)) embedded.push({ source: decoded, host: node });
      }
    }
  }
  // Strip only the optional outer BOM. The regex otherwise treats it as a token.
  read(text.replace(/^\uFEFF+/, ''), null);
  for (let i = 0; i < embedded.length; i++) {
    const child = embedded[i];
    try { read(child.source.replace(/^\uFEFF+/, ''), child.host); }
    catch { /* A string resembling JSON is still a valid scalar. */ }
  }
  return { root, nodes };
}

function jsonNodePath(node) {
  const components = [];
  for (let n = node; n.parent; n = n.parent) {
    if (n.key === undefined) components.push('[' + n.index + ']');
    else if (/^[\p{ID_Start}_$][\p{ID_Continue}$\u200c\u200d]*$/u.test(n.key)) components.push('.' + n.key);
    else components.push('[' + JSON.stringify(n.key) + ']');
  }
  return '$' + components.reverse().join('');
}

const JSON_EXPLORER_ROW_HEIGHT = 29;
let jsonExplorer = null;

function jsonVisibleRows(root, open) {
  const rows = [], pending = [root];
  while (pending.length) {
    const node = pending.pop();
    rows.push(node);
    if (node.children && (!open || open.has(node.id))) {
      for (let j = node.children.length - 1; j >= 0; j--) pending.push(node.children[j]);
    }
  }
  return rows;
}

function jsonNodePreview(node) {
  if (node.children) {
    const count = node.children.length;
    const array = (node.expandedKind || node.kind) === 'array';
    const preview = array ? '[' + count + ']' : '{' + count + '}';
    return node.expandedKind ? jsonUi('JSON interno', 'Nested JSON') + ' · ' + preview : preview;
  }
  const max = Math.min(node.end, node.start + 160);
  return node.source.slice(node.start, max) + (max < node.end ? '…' : '');
}

function paintJsonRows() {
  const view = jsonExplorer;
  if (!view) return;
  const {tree, content, visible, current, open, matched} = view;
  const height = JSON_EXPLORER_ROW_HEIGHT;
  const first = Math.max(0, Math.min(visible.length - 1, Math.floor(tree.scrollTop / height)) - 5);
  const last = Math.min(visible.length, first + Math.ceil((tree.clientHeight || 300) / height) + 12);
  const fragment = document.createDocumentFragment();
  tree.removeAttribute('aria-activedescendant');
  for (let i = first; i < last; i++) {
    const node = visible[i];
    const row = document.createElement('div');
    row.className = 'json-tree-row';
    row.dataset.node = node.id;
    row.id = 'json-row-' + node.id;
    row.style.top = i * height + 'px';
    row.style.paddingInlineStart = (6 + Math.min(14, node.depth) * 14) + 'px';
    row.setAttribute('role', 'treeitem');
    row.setAttribute('aria-level', node.depth + 1);
    row.setAttribute('aria-selected', String(node === current));
    if (node === current) tree.setAttribute('aria-activedescendant', row.id);
    const arrow = document.createElement('span');
    arrow.className = 'json-node-toggle';
    arrow.setAttribute('aria-hidden', 'true');
    if (node.children?.length) {
      const expanded = open.has(node.id);
      arrow.dataset.toggle = '';
      arrow.textContent = expanded ? '▾' : '▸';
      row.setAttribute('aria-expanded', String(expanded));
    }
    const label = document.createElement(matched.has(node.id) ? 'mark' : 'span');
    label.className = 'json-node-key';
    label.textContent = node.keyLexeme ?? (node.parent ? '[' + node.index + ']' : '$');
    const value = document.createElement('span');
    value.className = 'json-node-value';
    value.textContent = jsonNodePreview(node);
    row.append(arrow, label);
    if (node.occurrence) {
      const ordinal = document.createElement('span');
      ordinal.className = 'json-node-ordinal';
      ordinal.textContent = '#' + node.occurrence;
      ordinal.title = jsonUi('Aparición de la clave repetida', 'Occurrence of repeated key');
      row.append(ordinal);
    }
    row.append(value);
    fragment.append(row);
  }
  content.replaceChildren(fragment);
}

function refreshJsonTree(reveal = false) {
  const v = jsonExplorer;
  v.visible = jsonVisibleRows(v.model.root, v.open);
  v.content.style.height = v.visible.length * JSON_EXPLORER_ROW_HEIGHT + 'px';
  const index = v.visible.indexOf(v.current);
  if (reveal && index >= 0) {
    const top = index * JSON_EXPLORER_ROW_HEIGHT;
    if (top < v.tree.scrollTop) v.tree.scrollTop = top;
    else if (top + JSON_EXPLORER_ROW_HEIGHT > v.tree.scrollTop + v.tree.clientHeight)
      v.tree.scrollTop = top + JSON_EXPLORER_ROW_HEIGHT - v.tree.clientHeight;
  }
  v.dialog.querySelector('[data-path]').textContent = jsonNodePath(v.current);
  paintJsonRows();
}

function selectJsonSearchHit(step) {
  const v = jsonExplorer, total = v.hits.length;
  if (total) {
    v.hit = (v.hit + step + total) % total;
    v.current = v.hits[v.hit];
    for (let p = v.current.parent; p; p = p.parent) v.open.add(p.id);
  }
  v.dialog.querySelector('[data-count]').textContent = total ? (v.hit + 1) + '/' + total : v.query ? '0/0' : '';
  v.dialog.querySelector('[data-previous]').disabled = !total;
  v.dialog.querySelector('[data-next]').disabled = !total;
  refreshJsonTree(!!total);
}

function searchJsonFields() {
  const v = jsonExplorer;
  v.query = v.dialog.querySelector('[data-query]').value.toLowerCase();
  v.hits = v.query ? v.order.filter(n => n.searchKey !== undefined && n.searchKey.includes(v.query)) : [];
  v.matched = new Set(v.hits.map(n => n.id));
  v.hit = -1;
  selectJsonSearchHit(1);
}

function setJsonView(mode) {
  const {dialog, tree} = jsonExplorer;
  const isTree = mode === 'tree';
  const treePanel = dialog.querySelector('[data-tree-panel]');
  const textPanel = dialog.querySelector('[data-text-panel]');
  const active = document.activeElement;
  const wasInTree = Boolean(active && treePanel.contains(active));
  const wasInText = Boolean(active && textPanel.contains(active));
  treePanel.hidden = !isTree;
  textPanel.hidden = isTree;
  dialog.querySelectorAll('[data-mode]').forEach(btn => btn.setAttribute('aria-pressed', String(btn.dataset.mode === mode)));
  if (isTree) {
    paintJsonRows();
    if (wasInText && dialog.open) tree.focus({ preventScroll: true });
  } else {
    ensureExpandedJson();
    if (wasInTree && dialog.open) textPanel.querySelector('pre')?.focus({ preventScroll: true });
  }
}

function ensureExpandedJson() {
  const v = jsonExplorer, pre = v.dialog.querySelector('pre');
  if (!pre.textContent) pre.textContent = expandJsonForReading(v.source).text;
  return pre.textContent;
}

async function copyJsonSelection(text, message, button) {
  const view = jsonExplorer, dialog = view.dialog;
  const status = dialog.querySelector('[data-copy-status]');
  try {
    await navigator.clipboard.writeText(text);
    if (!dialog.open || jsonExplorer !== view) return;
    status.textContent = message;
    dialog.querySelector('[data-manual-copy]').hidden = true;
    if (button && window.spMotion) window.spMotion.flashCopied(button);
  } catch {
    if (!dialog.open || jsonExplorer !== view) return;
    const field = dialog.querySelector('[data-manual-copy]');
    field.hidden = false;
    field.value = text;
    field.focus();
    field.select();
    status.textContent = jsonUi('Presioná Ctrl+C para copiar.', 'Press Ctrl+C to copy.');
  }
}

function closeJsonExplorer() {
  const dialog = document.getElementById('jsonReadingDialog');
  if (dialog.open) return;
  if (window.spMotion) window.spMotion.resetCopyFlash(dialog);
  jsonExplorer = null;
  dialog.querySelector('pre').replaceChildren();
  dialog.querySelector('.json-tree-content').replaceChildren();
  dialog.querySelector('[data-path]').textContent = '';
  dialog.querySelector('[data-query]').value = '';
  dialog.querySelector('[data-manual-copy]').value = '';
  dialog.querySelector('[data-copy-status]').textContent = '';
}

function openJsonExplorer(source) {
  const model = indexJsonDocument(source);
  const dialog = document.getElementById('jsonReadingDialog'), tree = dialog.querySelector('.json-tree');
  if (window.spMotion) window.spMotion.resetCopyFlash(dialog);
  const v = { source, model, dialog, tree, content: tree.firstElementChild, order: jsonVisibleRows(model.root),
    open: new Set([model.root.id]), current: model.root, hits: [], matched: new Set(), visible: [], hit: -1, query: '' };
  jsonExplorer = v;
  const labels = [
    ['h2', 'Explorar JSON', 'Explore JSON'], ['[data-mode="tree"]', 'Árbol', 'Tree'],
    ['[data-mode="text"]', 'Texto expandido', 'Expanded text'], ['[data-expand]', 'Expandir todo', 'Expand all'],
    ['[data-fold]', 'Plegar todo', 'Collapse all'], ['[data-copy-value]', 'Copiar valor', 'Copy value'],
    ['[data-copy-path]', 'Copiar ruta', 'Copy path'], ['[data-copy]', 'Copiar JSON expandido', 'Copy expanded JSON'],
    ['[data-close]', 'Cerrar', 'Close']
  ];
  for (const [selector, es, en] of labels) dialog.querySelector(selector).textContent = jsonUi(es, en);
  const query = dialog.querySelector('[data-query]');
  query.value = '';
  query.placeholder = jsonUi('Buscar un campo', 'Find a field');
  query.setAttribute('aria-label', query.placeholder);
  tree.setAttribute('aria-label', jsonUi('Árbol JSON', 'JSON tree'));
  for (const [key, es, en] of [['previous','Coincidencia anterior','Previous match'],['next','Coincidencia siguiente','Next match']]) {
    const button = dialog.querySelector('[data-' + key + ']');
    button.title = jsonUi(es, en);
    button.setAttribute('aria-label', button.title);
  }
  dialog.querySelector('[data-copy-path]').title = jsonUi('Ruta en el JSON expandido', 'Path in the expanded JSON');
  dialog.querySelector('[data-copy-value]').title = jsonUi('Valor JSON con su escritura original', 'JSON value with its original spelling');
  const manual = dialog.querySelector('[data-manual-copy]');
  manual.hidden = true;
  manual.setAttribute('aria-label', jsonUi('Selección para copiar', 'Selection to copy'));
  dialog.querySelector('pre').replaceChildren();
  // Small documents can switch views immediately. Materialize larger text only when requested.
  if (source.length < 65536 && v.order.every(n => n.depth < 64)) ensureExpandedJson();
  if (!dialog.open) dialog.showModal();
  tree.scrollTop = 0;
  setJsonView('tree');
  searchJsonFields();
  query.focus();
}

const jsonDialog = document.getElementById('jsonReadingDialog');
jsonDialog.addEventListener('keydown', event => {
  if ((event.ctrlKey || event.metaKey) && !event.shiftKey && event.key.toLowerCase() === 'f') {
    event.preventDefault();
    event.stopPropagation();
    setJsonView('tree');
    const input = jsonDialog.querySelector('[data-query]');
    input.focus();
    input.select();
  }
});
jsonDialog.querySelector('[data-query]').addEventListener('input', searchJsonFields);
jsonDialog.querySelector('[data-query]').addEventListener('keydown', event => {
  if (event.key === 'Enter') { event.preventDefault(); selectJsonSearchHit(event.shiftKey ? -1 : 1); }
});
jsonDialog.querySelector('.json-tree').addEventListener('scroll', paintJsonRows);
jsonDialog.addEventListener('click', event => {
  const v = jsonExplorer;
  if (!v) return;
  const button = event.target.closest('button');
  const row = event.target.closest('[data-node]');
  if (row) {
    const node = v.model.nodes[Number(row.dataset.node)];
    v.current = node;
    if (event.target.closest('[data-toggle]')) {
      if (v.open.has(node.id)) v.open.delete(node.id); else v.open.add(node.id);
    }
    v.tree.focus({preventScroll: true});
    refreshJsonTree();
  } else if (button?.hasAttribute('data-mode')) setJsonView(button.dataset.mode);
  else if (button?.hasAttribute('data-previous')) selectJsonSearchHit(-1);
  else if (button?.hasAttribute('data-next')) selectJsonSearchHit(1);
  else if (button?.hasAttribute('data-fold')) { v.open.clear(); v.current = v.model.root; refreshJsonTree(true); }
  else if (button?.hasAttribute('data-expand')) { v.open = new Set(v.model.nodes.filter(n => n.children?.length).map(n => n.id)); refreshJsonTree(true); }
  else if (button?.hasAttribute('data-copy-value')) copyJsonSelection(v.current.source.slice(v.current.start, v.current.end), jsonUi('Valor copiado', 'Value copied'), button);
  else if (button?.hasAttribute('data-copy-path')) copyJsonSelection(jsonNodePath(v.current), jsonUi('Ruta copiada', 'Path copied'), button);
});
jsonDialog.querySelector('.json-tree').addEventListener('keydown', event => {
  const v = jsonExplorer, node = v.current, index = v.visible.indexOf(node);
  if (event.key === 'ArrowDown') v.current = v.visible[Math.min(v.visible.length - 1, index + 1)];
  else if (event.key === 'ArrowUp') v.current = v.visible[Math.max(0, index - 1)];
  else if (event.key === 'ArrowRight' && node.children?.length) {
    if (v.open.has(node.id)) v.current = node.children[0]; else v.open.add(node.id);
  } else if (event.key === 'ArrowLeft') {
    if (v.open.has(node.id)) v.open.delete(node.id); else if (node.parent) v.current = node.parent;
  } else if (event.key === 'Home') v.current = v.visible[0];
  else if (event.key === 'End') v.current = v.visible[v.visible.length - 1];
  else return;
  event.preventDefault();
  event.stopPropagation();
  refreshJsonTree(true);
});
