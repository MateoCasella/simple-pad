const assert = require('node:assert/strict');

module.exports = async function testExports({ run, reload, window }) {
  const results = await run(async () => {
    const make = (kind, state) => {
      const el = document.createElement('div');
      el.className = kind + '-widget';
      el.dataset.state = JSON.stringify(state);
      return el.outerHTML;
    };
    const codeText = 'const n = "<etiqueta>";\n' + String.fromCharCode(96).repeat(3) + '\nfin();';
    const code = make('code', { lang: 'javascript', code: codeText });
    const table = make('table', { headers: ['Nombre', 'Precio'], rows: [['A|B', '23']] });
    const diagram = make('diagram', JSON.parse(SAMPLE_DIAGRAM_STATE));
    const note = getActiveTab();
    note.title = 'Prueba exportación.txt';
    note.html = '<div>Primera <b>línea</b></div><div>Tabla interna' + table + '</div>' + code + diagram +
      '<ol><li>Nivel<ul><li>Subnivel</li></ul></li></ol>';
    renderAll();

    const captures = [];
    const link = HTMLAnchorElement.prototype.click;
    const create = URL.createObjectURL;
    const write = writeTextToSystemClipboard;
    let clipboard = '';
    HTMLAnchorElement.prototype.click = function () {};
    URL.createObjectURL = b => { captures.push(b); return 'blob:capturado'; };
    writeTextToSystemClipboard = t => { clipboard = t; };
    try {
      const input = getActiveEditor().querySelector('textarea');
      input.focus();
      input.setSelectionRange(0, 5);
      updateCursorMetrics();
      const selection = document.getElementById('tokenCalcSelectionVal').textContent;
      const profiles = {};
      const profileInput = document.getElementById('tokenCalcProfile');
      for (const option of profileInput.options) {
        profileInput.value = option.value;
        profileInput.dispatchEvent(new Event('change', { bubbles: true }));
        profiles[option.value] = document.getElementById('tokenCalcCtxLabel').textContent;
      }
      const payloads = {};
      for (const ext of ['txt', 'md', 'html']) {
        downloadActiveTab(ext);
        payloads[ext] = await captures.pop().text();
      }
      copyActiveTabForAI(null);
      const html = new DOMParser().parseFromString(payloads.html, 'text/html');
      const backupTab = appState.tabs[1];
      backupTab.filePath = 'Z:\\equipo-de-origen\\privada.md';
      appState.activeTabId = backupTab.id;
      appState.darkMode = true;
      appState.showStatusBar = false;
      appState.trash = [{id: 'trash-test', title: 'Papelera.txt', html: '<p>eliminada</p>', deletedAt: Date.now()}];
      downloadAllTabsBackup();
      const backup = JSON.parse(await captures.pop().text());
      const portable = !JSON.stringify(backup).includes('equipo-de-origen');
      backup.tabs[0].filePath = 'Z:\\equipo-de-origen\\antigua.txt';
      appState.trash = [];
      appState.darkMode = false;
      appState.showStatusBar = true;
      const open = async (body, name) => {
        const input = document.getElementById('hiddenFileOpenInput');
        const transfer = new DataTransfer();
        transfer.items.add(new File([body], name));
        input.files = transfer.files;
        await handleFileOpened({ target: input });
      };
      await open(JSON.stringify(backup), 'Respaldo.JSON');
      const restored = {
        title: getActiveTab().title, active: appState.activeTabId, target: backupTab.id,
        trash: appState.trash[0]?.title, dark: document.documentElement.classList.contains('dark'),
        statusBar: appState.showStatusBar, profile: profileInput.value,
        detached: appState.tabs.every(t => !t.filePath)
      };
      const before = JSON.stringify(getSessionSnapshot());
      await open(JSON.stringify({tabs: [], exportedAt: new Date().toISOString()}), 'vacío.json');
      const rejectedEmpty = before === JSON.stringify(getSessionSnapshot());
      await open(JSON.stringify({tabs: [backupTab, backupTab]}), 'duplicado.json');
      const rejectedDuplicate = before === JSON.stringify(getSessionSnapshot());
      const badWidgets = [
        make('table', {headers: ['X'], rows: [null]}),
        make('diagram', {shapes: [null], connectors: []}),
        make('math', {expr: {}}),
        make('code', {lang:'javascript', code: {}})
      ];
      for (const html of badWidgets) {
        await open(JSON.stringify({tabs:[{...backupTab, html}]}), 'bloque-inválido.json');
      }
      const rejectedWidgets = before === JSON.stringify(getSessionSnapshot());
      const tabsBeforeBin = appState.tabs.length;
      await open(new Uint8Array([0x50, 0x4b, 0x00, 0x03]), 'archivo.bin');
      const rejectedBinary = appState.tabs.length === tabsBeforeBin && /binar/i.test(notepadToastText.textContent);
      await open(JSON.stringify({tabs: [], theme: 'dark'}), 'config.json');
      const configAsNote = getActiveTab().title === 'config.json' && getPlainTextFromEditor().includes('"tabs"');
      await open('<ejemplo>\r\nsegunda', 'Entrada.md');
      const imported = getPlainTextFromEditor();
      await open('{"valor":17}', 'datos.json');
      const ordinary = getPlainTextFromEditor();
      await open('Hola', 'simple.txt');
      const txtOpen = getPlainTextFromEditor();
      return {
        codeText, plain: payloads.txt, markdown: payloads.md, clipboard, selection, profiles,
        html: [html.title, html.querySelector('code')?.textContent, html.querySelector('td')?.textContent,
          html.querySelectorAll('svg.diagram-export foreignObject').length,
          html.querySelectorAll('svg.diagram-export .diagram-connector-line').length,
          html.querySelectorAll('button, input, textarea, [contenteditable], [oninput]').length],
        restored, portable, rejectedEmpty, rejectedDuplicate, rejectedWidgets, rejectedBinary, configAsNote, imported, ordinary, txtOpen
      };
    } finally {
      URL.createObjectURL = create;
      HTMLAnchorElement.prototype.click = link;
      writeTextToSystemClipboard = write;
    }
  });
  assert.ok(results.plain.includes(results.codeText));
  assert.equal(results.plain.split('fin();').length, 2);
  assert.doesNotMatch(results.plain, /Lenguaje:|JavaScript|Copiar/);
  assert.match(results.selection, /~[1-9].*tokens/);
  assert.deepEqual(Object.keys(results.profiles).sort(), ['anthropic','deepseek','google','meta','openai','xai']);
  assert.match(results.profiles.google, /1M/);
  assert.match(results.profiles.anthropic, /200K/);
  for (const id of ['openai', 'meta', 'deepseek', 'xai']) assert.match(results.profiles[id], /128K/);
  assert.match(results.markdown, /\| Nombre \| Precio \|[\s\S]*A\\\|B/);
  assert.ok(results.markdown.includes(String.fromCharCode(96).repeat(4) + 'javascript\n' + results.codeText));
  assert.match(results.markdown, /1\. Nivel\n   - Subnivel/);
  assert.match(results.markdown, /flowchart LR[\s\S]*N1 --> N2[\s\S]*N2 <--> N3/);
  assert.ok(results.clipboard.endsWith(results.markdown));
  assert.deepEqual(results.html, ['Prueba exportación.txt', results.codeText, 'A|B', 3, 2, 0]);
  assert.equal(results.restored.active, results.restored.target);
  assert.equal(results.restored.trash, 'Papelera.txt');
  assert.equal(results.restored.dark, true);
  assert.equal(results.restored.statusBar, false);
  assert.equal(results.restored.profile, 'xai');
  assert.equal(results.restored.detached && results.portable, true);
  assert.equal(results.rejectedEmpty, true);
  assert.equal(results.rejectedDuplicate, true);
  assert.equal(results.rejectedWidgets, true);
  assert.equal(results.rejectedBinary, true);
  assert.equal(results.configAsNote, true);
  assert.equal(results.imported, '<ejemplo>\nsegunda');
  assert.deepEqual(JSON.parse(results.ordinary), {valor:17});
  assert.equal(results.txtOpen, 'Hola');
  await reload();
  assert.equal(await run(() => getPlainTextFromEditor()), 'Hola');
  await run(() => {
    switchTab(appState.tabs.find(t => t.title === 'Prueba exportación.txt').id);
    window.addEventListener('beforeprint', () => {
      const page = document.getElementById('printedNote');
      window.testPrinted = [page.querySelector('pre').textContent, page.querySelector('td').textContent,
        page.querySelectorAll('svg.diagram-export foreignObject').length, page.querySelectorAll('button, select, textarea').length];
    }, {once: true});
  });
  const pdf = await window.webContents.printToPDF({pageSize: 'A4', printBackground: true});
  assert.equal(pdf.subarray(0, 5).toString(), '%PDF-');
  assert.ok(pdf.length > 2000);
  assert.deepEqual(await run(() => window.testPrinted), [results.codeText, 'A|B', 3, 0]);
  // BUG-11, BUG-26, BUG-27
  const exportAlta = await run(() => {
    const hasScopedPrintRule = [...document.querySelectorAll('style')].some(s =>
      s.textContent.includes('body:has(> #printedNote) > :not(#printedNote)')
    );
    createNewTab();
    const keepId = getActiveTab().id;
    getActiveTab().title = 'MyImportantWork.md';
    processOpenedFileContent('api_config.json', '{"tabs":[{"id":"home","title":"Home Tab","html":"<p>Dashboard</p>"}]}');
    const apiConfigOpenedAsNote = getActiveTab().title === 'api_config.json' && appState.tabs.some(t => t.id === keepId);
    processOpenedFileContent('partial.json', '{"tabs":[{"id":"1","html":"<b>no title</b>"}]}');
    const partialOpenedAsNote = getActiveTab().title === 'partial.json' && !/inválidos/i.test(notepadToastText.textContent);
    const cleaned = sanitizeImportedHtml('<div style="position:fixed;inset:0;z-index:99999;background:red">SPOOF</div>');
    const cssSafe = !/position\s*:/i.test(cleaned) && !/z-index/i.test(cleaned) && !/inset/i.test(cleaned);
    return { hasScopedPrintRule, apiConfigOpenedAsNote, partialOpenedAsNote, cssSafe };
  });
  assert.deepEqual(exportAlta, {
    hasScopedPrintRule: true,
    apiConfigOpenedAsNote: true,
    partialOpenedAsNote: true,
    cssSafe: true
  }, 'BUG-11/BUG-26/BUG-27');
  const roundtrip = await run(async () => {
    const widget = (kind, state) => {
      const el = document.createElement('div');
      el.className = kind + '-widget';
      el.dataset.state = JSON.stringify(state);
      return el.outerHTML;
    };
    const fence = String.fromCharCode(96).repeat(3);
    const tick = String.fromCharCode(96);
    const inputMd = '1. Principal\n   - Hija\n     1. Tercera\n2. Otra\n\n' + tick +
      '**literal**' + tick + ' [Enlace](https://example.com)\n\n' +
      fence + 'mermaid\nflowchart LR\n A[Inicio] --> B(("pH (aq)"))\n' + fence;
    processOpenedFileContent('inicio.md', inputMd);
    const ed = getActiveEditor();
    const board = () => parseDiagramState(getActiveEditor().querySelector('.diagram-widget'));
    const inserted = [ed.querySelectorAll('ol > li > ul > li > ol > li').length,
      ed.querySelector('code').textContent, ed.querySelector('code b') === null, ed.querySelector('a')?.href,
      board().shapes.map(s => s.html), board().connectors.length];
    ed.insertAdjacentHTML('beforeend', widget('math',{mode:'physics',expr:'E=mc^2',previewOnly:true}));
    ed.insertAdjacentHTML('beforeend', widget('code',{lang:'javascript',code:'Inicio\n'+fence+'\nFin'}));
    ed.dispatchEvent(new Event('input',{bubbles:true}));
    renderAll();
    const captures = [];
    const click = HTMLAnchorElement.prototype.click, create = URL.createObjectURL;
    HTMLAnchorElement.prototype.click = () => {};
    URL.createObjectURL = blob => { captures.push(blob); return 'blob:qa'; };
    let html, md, fidelityMd, fidelityLines, fidelityTable, fidelityShapeHtml;
    try {
      await downloadActiveTab('html'); html = await captures.pop().text();
      await downloadActiveTab('md'); md = await captures.pop().text();

      createNewTab();
      const fed = getActiveEditor();
      const richTable = widget('table', { headers: ['Col', 'Nota'], rows: [['<b>Negrita</b><br><i>Línea 2</i>', 'ok']] });
      const richDiagram = widget('diagram', {
        canvasW: 660, canvasH: 220,
        shapes: [{ id: 'sh-rich', type: 'rect', x: 20, y: 20, w: 150, h: 70, html: '<b>Inicio</b><br><i>Detalle</i>' }],
        connectors: []
      });
      fed.innerHTML = '<div>A</div><div><br></div><div>B</div><div>C</div>' + richTable + richDiagram;
      handleLiveSheetInput(true);
      await downloadActiveTab('md');
      fidelityMd = await captures.pop().text();
      processOpenedFileContent('fidelidad.md', fidelityMd);
      const reimported = getActiveEditor();
      fidelityLines = Array.from(reimported.children).slice(0, 4).map(el => el.textContent);
      fidelityTable = parseTableState(reimported.querySelector('.table-widget'));
      fidelityShapeHtml = parseDiagramState(reimported.querySelector('.diagram-widget')).shapes[0]?.html;
    } finally {
      HTMLAnchorElement.prototype.click = click;
      URL.createObjectURL = create;
    }
    function checkOpened(name, text) {
      processOpenedFileContent(name, text);
      const sheet = getActiveEditor();
      return [sheet.querySelectorAll('ol > li > ul > li > ol > li').length,
        sheet.querySelector('code').textContent, board().shapes.map(s=>s.html),
        board().connectors.length, parseMathWidgetState(sheet.querySelector('.math-widget')),
        parseCodeWidgetState(sheet.querySelector('.code-widget')).code];
    }
    return {
      inserted, html:checkOpened('copia.html',html), md:checkOpened('copia.md',md),
      fidelityLines, fidelityCell: fidelityTable.rows[0]?.[0], fidelityShapeHtml
    };
  });
  assert.deepEqual(roundtrip.inserted,[1,'**literal**',true,'https://example.com/',['Inicio','pH (aq)'],1]);
  const note = [1,'**literal**',['Inicio','pH (aq)'],1,{expr:'E=mc^2',mode:'physics',previewOnly:true},
    'Inicio\n'+String.fromCharCode(96).repeat(3)+'\nFin'];
  assert.deepEqual(roundtrip.html,note);
  assert.deepEqual(roundtrip.md,note);
  assert.deepEqual(roundtrip.fidelityLines, ['A', '', 'B', 'C']);
  assert.equal(roundtrip.fidelityCell, '<b>Negrita</b><br><i>Línea 2</i>');
  assert.equal(roundtrip.fidelityShapeHtml, '<b>Inicio</b><br><i>Detalle</i>');

  const wave2Exports = await run(async () => {
    createNewTab();
    const targetTab = getActiveTab();
    targetTab.title = 'objetivo.txt';
    createNewTab();
    const ed = getActiveEditor();
    ed.innerHTML = `<ul class="list-circle-style pl-6 my-1"><li>Círculo</li></ul>` +
      `<ol class="list-alpha-style pl-6 my-1"><li>Alfa</li></ol>` +
      `<div>Ver <span class="tab-mention-chip" contenteditable="false" data-target-tab-id="${targetTab.id}" onclick="openMentionedTab('${targetTab.id}')">@objetivo.txt</span> aquí</div>`;
    handleLiveSheetInput(true);
    const exportedDoc = buildExportNote();
    const exportCss = document.getElementById('noteExportStyles')?.textContent || '';
    const hasExportedLists = Boolean(exportedDoc.querySelector('ul.list-circle-style') && exportedDoc.querySelector('ol.list-alpha-style'));
    const mdOut = convertTabHtmlToMarkdown(ed.innerHTML, 'wave2.txt');
    processOpenedFileContent('wave2.md', mdOut);
    const reEd = getActiveEditor();
    return {
      hasCircleCss: hasExportedLists && exportCss.includes('list-circle-style') && exportCss.includes('list-style-type: circle'),
      hasAlphaCss: hasExportedLists && exportCss.includes('list-alpha-style') && exportCss.includes('lower-alpha'),
      hasCircleMd: mdOut.includes('<!-- simple-pad list=circle -->'),
      hasAlphaMd: mdOut.includes('<!-- simple-pad list=alpha -->'),
      hasMentionMd: mdOut.includes(`[@objetivo.txt](simplepad:tab/${targetTab.id})`),
      reCircle: Boolean(reEd.querySelector('ul.list-circle-style')),
      reAlpha: Boolean(reEd.querySelector('ol.list-alpha-style')),
      reMentionTarget: reEd.querySelector('.tab-mention-chip')?.getAttribute('data-target-tab-id') || ''
    };
  });
  assert.deepEqual(wave2Exports, {
    hasCircleCss: true,
    hasAlphaCss: true,
    hasCircleMd: true,
    hasAlphaMd: true,
    hasMentionMd: true,
    reCircle: true,
    reAlpha: true,
    reMentionTarget: wave2Exports.reMentionTarget
  });
  assert.ok(wave2Exports.reMentionTarget.length > 0);

  const pdfTitleRes = await run(async () => {
    createNewTab();
    const tab = getActiveTab();
    tab.title = 'reporte.md';
    refreshFileIndicators();
    const origPrint = window.print;
    let duringPrint = '';
    window.print = () => { duringPrint = document.title; };
    try {
      exportActiveTabToPDF();
      await new Promise(r => setTimeout(r, 180));
    } finally {
      window.print = origPrint;
    }
    return { duringPrint, restored: document.title };
  });
  assert.equal(pdfTitleRes.duringPrint, 'reporte');
  assert.ok(pdfTitleRes.restored.includes('Simple Pad'));

  const importSecurity = await run(async () => {
    window.__imp_xss = 0;
    const hasCsp = Boolean(document.querySelector('meta[http-equiv="Content-Security-Policy"]'));
    const badConnHtml = `<div class="diagram-widget" data-diagram-id="d1" data-state='${JSON.stringify({
      canvasW: 300, canvasH: 150,
      shapes: [{ id: 's1', type: 'square', x: 10, y: 10, w: 60, h: 60, html: 'A' }, { id: 's2', type: 'square', x: 120, y: 10, w: 60, h: 60, html: 'B' }],
      connectors: [{ id: 'c1', from: 's1', to: 's2', type: 'arrow"><img src=x onerror=window.__imp_xss++><x y="' }]
    })}'></div>`;
    const badLangHtml = `<div class="code-widget" data-code-id="c1" data-state='${JSON.stringify({
      lang: '<img src=x onerror=window.__imp_xss++>', code: 'hi'
    })}'></div>`;
    const badNotaflowPayload = `<div class="table-widget" data-table-id="t1" data-state='${JSON.stringify({
      headers: ['<img src=x onerror=window.__imp_xss++>H'], rows: [['ok']]
    })}'></div>`;
    const tabsBefore = appState.tabs.length;
    processOpenedFileContent('bad-conn.html', badConnHtml);
    processOpenedFileContent('bad-lang.html', badLangHtml);
    const badBackupConn = canOpenBackup({ tabs: [{ id: 'b1', title: 'b1.md', html: badConnHtml }] });
    const badBackupLang = canOpenBackup({ tabs: [{ id: 'b2', title: 'b2.md', html: badLangHtml }] });
    const txtWithFmt = 'Nota\n<!--NOTAFLOW_FMT_V1:' + encodeUtf8Base64(badNotaflowPayload) + '-->';
    processOpenedFileContent('evil.txt', txtWithFmt);
    await new Promise(resolve => setTimeout(resolve, 60));
    return {
      hasCsp,
      badBackupConn,
      badBackupLang,
      xss: window.__imp_xss,
      hasImgAfterNotaflow: Boolean(getActiveEditor().querySelector('.table-widget img')),
      rejectedHtmlCount: appState.tabs.length === tabsBefore + 1
    };
  });
  assert.deepEqual(importSecurity, {
    hasCsp: true,
    badBackupConn: false,
    badBackupLang: false,
    xss: 0,
    hasImgAfterNotaflow: false,
    rejectedHtmlCount: true
  }, 'Importaciones HTML/JSON/TXT deben validar tipos de widget y sanitizar data-state');

  // Regresiones Severidad Media (BUG-60, BUG-61, BUG-62, BUG-65)
  const mediaExports = await run(async () => {
    // BUG-60: nested/combined/balanced Markdown inline & @tab mention
    const h1 = convertMarkdownToTabHtml('**`code`**');
    const h2 = convertMarkdownToTabHtml('**[Wiki](https://en.wikipedia.org/wiki/Foo_(bar))**');
    const h3 = convertMarkdownToTabHtml('**bold *ital* end**');
    const h4 = convertMarkdownToTabHtml('**2 * 3 = 6**');
    const h5 = convertMarkdownToTabHtml('[@Note [v1].md](simplepad:tab/tab-nonexistent-99)');
    const bug60Ok = /<b|strong/i.test(h1) && h1.includes('<code>code</code>') &&
      h2.includes('https://en.wikipedia.org/wiki/Foo_(bar)') &&
      /<b|strong/i.test(h3) && /<i|em/i.test(h3) &&
      h4.includes('2 * 3 = 6') &&
      h5.includes('tab-mention-chip') && h5.includes('tab-nonexistent-99');

    // BUG-61: GFM table escaped backslash before pipe & multiline code round-trip
    const tmp = document.createElement('div');
    tmp.innerHTML = convertMarkdownToTabHtml('| H1 | H2 |\n| --- | --- |\n| a \\\\| b \\| c |\n');
    const rows = parseTableState(tmp.querySelector('.table-widget')).rows[0] || [];
    const round = convertTabHtmlToMarkdown(convertMarkdownToTabHtml('| Code |\n| --- |\n| `line1<br>line2` |\n'), 't.md');
    const bug61Ok = rows.length === 2 && rows[0].includes('\\') && rows[1].includes('|') &&
      round.includes('line1') && round.includes('line2');

    // BUG-62: preserve .htm ext & avoid silent rich-format loss for .txt
    createNewTab();
    const tab = getActiveTab();
    tab.title = 'pagina.htm';
    tab.filePath = null;
    getActiveEditor().innerHTML = '<div><code>abc</code></div>';
    const savedExts = [];
    const origSave = window.simplePadDesktop;
    window.simplePadDesktop = { isDesktop: true, saveFile: async opts => { savedExts.push(opts.ext); return { canceled: true }; } };
    try {
      await quickSaveActiveTab();
      tab.title = 'nota.txt';
      await quickSaveActiveTab();
    } finally {
      window.simplePadDesktop = origSave;
    }
    const bug62Ok = savedExts[0] === 'htm' && savedExts[1] === 'md';

    // BUG-65: buildExportNote preserves .tok-* & #noteExportStyles includes rules
    createNewTab();
    insertCodeWidgetWithLang('javascript');
    const ta = getActiveEditor().querySelector('.code-widget textarea.code-input-layer');
    ta.value = 'const a = 1;';
    ta.dispatchEvent(new Event('input', { bubbles: true }));
    const exported = buildExportNote();
    const styles = document.getElementById('noteExportStyles')?.textContent || '';
    const bug65Ok = Boolean(exported.querySelector('pre code .tok-kw')) &&
      styles.includes('.exported-note .tok-kw') &&
      styles.includes('.exported-note mark');

    return { bug60Ok, bug61Ok, bug62Ok, bug65Ok };
  });
  assert.deepEqual(mediaExports, { bug60Ok: true, bug61Ok: true, bug62Ok: true, bug65Ok: true }, 'Regresiones Severidad Media en exports');

  const {spawnSync} = require('node:child_process');
  const fs = require('node:fs');
  const path = require('node:path');
  const flags = process.argv.includes('--no-sandbox') ? ['--no-sandbox'] : [];
  const child = spawnSync(process.execPath, [...flags, __filename], {
    windowsHide:true, timeout:60000, env:{...process.env, SIMPLEPAD_NATIVE_EXPORT_QA:'1'}
  });
  const log = path.join(process.env.NOTAS_TEST_WORKSPACE,'native-exports-result');
  assert.equal(child.status, 0, fs.existsSync(log) ? fs.readFileSync(log,'utf8') : String(child.error || 'La prueba de escritorio se interrumpió'));
  assert.equal(fs.readFileSync(log,'utf8'), 'OK');
};

async function testNativeFiles() {
  const {app, dialog, session} = require('electron');
  const {once} = require('node:events');
  const fs = require('node:fs/promises');
  const path = require('node:path');
  const root = process.env.NOTAS_TEST_WORKSPACE;
  if (!root) throw new Error('Falta el directorio temporal de las pruebas.');
  app.setPath('userData', path.join(root, 'exports-native-profile'));
  app.disableHardwareAcceleration();
  const original = path.join(root, 'prueba.JSON');
  const renamed = path.join(root, 'como.txt');
  let opened = original, target = renamed, dialogs = 0, cancelSave = false;
  dialog.showOpenDialog = async () => ({canceled:false, filePaths:[opened]});
  dialog.showSaveDialog = async () => { dialogs++; return cancelSave ? {canceled:true} : {canceled:false, filePath:target}; };
  const created = once(app,'browser-window-created');
  await app.whenReady();
  session.defaultSession.webRequest.onBeforeRequest({urls:['http://*/*','https://*/*']}, (_details,next)=>next({cancel:true}));
  require('../electron/main.js');
  const [,win] = await created;
  win.hide();
  const wc = win.webContents;
  await once(wc,'did-finish-load');
  const run = (fn, ...args) => wc.executeJavaScript('('+fn.toString()+')(...'+JSON.stringify(args)+')',true);
  const value = '{"orden":1,"n":90071992547409931,"orden":2}';
  await fs.writeFile(original, value);
  await run(()=>triggerOpenFile());
  assert.equal(await run(()=>getActiveEditor().querySelector('.code-widget textarea').value.includes('90071992547409931')),true);
  await run(()=>quickSaveActiveTab());
  const disk = await fs.readFile(original,'utf8');
  assert.equal(disk.replace(/\s/g,''),value);
  assert.ok(disk.includes('\n'));
  assert.equal(dialogs, 0);
  await run(async ()=>{
    const input=getActiveEditor().querySelector('.code-widget textarea');
    input.value='{"incompleto":';
    input.dispatchEvent(new Event('input',{bubbles:true}));
    await quickSaveActiveTab();
  });
  assert.equal(await fs.readFile(original,'utf8'),disk);
  assert.match(await run(()=>notepadToastText.textContent),/JSON/);
  await run(()=>downloadActiveTab('txt'));
  assert.equal((await fs.readFile(renamed,'utf8')).trim(),'{"incompleto":');
  assert.equal(dialogs,1);
  assert.deepEqual(await run(()=>{
    const tab=getActiveTab();
    const diskTab=JSON.parse(localStorage.getItem(STORAGE_KEY)).tabs.find(t=>t.id===tab.id);
    return [tab.title,diskTab.title,tab.filePath===diskTab.filePath,notepadToastText.textContent.includes('Error')];
  }), ['como.txt','como.txt',true,false]);
  // Legacy backups can carry paths belonging to the computer that created them.
  opened=path.join(root,'sesión.JSON');
  await fs.writeFile(opened,JSON.stringify({tabs:[{id:'antigua',title:'antigua.txt',html:'<p>Restaurada</p>',filePath:original}]}));
  await run(()=>triggerOpenFile());
  target=path.join(root,'restaurada.txt');
  await run(()=>quickSaveActiveTab());
  assert.equal(dialogs,2);
  assert.equal((await fs.readFile(target,'utf8')).trim(),'Restaurada');
  assert.equal(await fs.readFile(original,'utf8'),disk);
  const binaryFile = path.join(root, 'binario.exe');
  await fs.writeFile(binaryFile, Buffer.from([0x4d, 0x5a, 0x00, 0x03]));
  const tabsBeforeBinary = await run(() => appState.tabs.length);
  opened = binaryFile;
  await run(() => triggerOpenFile());
  assert.equal(await run(() => appState.tabs.length), tabsBeforeBinary);
  assert.match(await run(() => notepadToastText.textContent), /binar/i);
  // BUG-37: UTF-16LE, UTF-16BE y UTF-8 con BOM se abren correctamente sin caracteres U+FEFF
  const utf16Text = 'Hola mundo\nSimple Pad';
  const utf16leFile = path.join(root, 'nota-utf16le.txt');
  await fs.writeFile(utf16leFile, Buffer.concat([Buffer.from([0xFF, 0xFE]), Buffer.from(utf16Text, 'utf16le')]));
  opened = utf16leFile;
  await run(() => triggerOpenFile());
  assert.equal(await run(() => getPlainTextFromEditor()), utf16Text, 'BUG-37 UTF-16LE');
  const utf16beBody = Buffer.from(utf16Text, 'utf16le');
  for (let i = 0; i < utf16beBody.length; i += 2) { const t = utf16beBody[i]; utf16beBody[i] = utf16beBody[i + 1]; utf16beBody[i + 1] = t; }
  const utf16beFile = path.join(root, 'nota-utf16be.txt');
  await fs.writeFile(utf16beFile, Buffer.concat([Buffer.from([0xFE, 0xFF]), utf16beBody]));
  opened = utf16beFile;
  await run(() => triggerOpenFile());
  assert.equal(await run(() => getPlainTextFromEditor()), utf16Text, 'BUG-37 UTF-16BE');
  const utf8BomFile = path.join(root, 'nota-utf8bom.txt');
  await fs.writeFile(utf8BomFile, Buffer.concat([Buffer.from([0xEF, 0xBB, 0xBF]), Buffer.from(utf16Text, 'utf8')]));
  opened = utf8BomFile;
  await run(() => triggerOpenFile());
  const utf8BomContent = await run(() => getPlainTextFromEditor());
  assert.equal(utf8BomContent, utf16Text, 'BUG-37 UTF-8 BOM');
  assert.equal(utf8BomContent.charCodeAt(0) === 0xFEFF, false, 'BUG-37 sin U+FEFF');
  // BUG-09 & BUG-10: dialog:saveFile must reject undefined opts and require showSaveDialog for unauthorized paths
  const unauthorized = path.join(root, 'unauthorized.sh');
  cancelSave = true;
  const undefRes = await run(() => window.simplePadDesktop.saveFile(undefined));
  assert.equal(undefRes.canceled, true);
  const unauthRes = await run((p) => window.simplePadDesktop.saveFile({ filePath: p, defaultName: 'x.md', content: 'PWNED', ext: 'md' }), unauthorized);
  assert.equal(unauthRes.canceled, true);
  assert.equal(dialogs, 3);
  await assert.rejects(() => fs.stat(unauthorized), 'No debe escribir silenciosamente en rutas no autorizadas');
  assert.equal(wc.getLastWebPreferences().sandbox, true, 'Electron renderer debe ejecutarse con sandbox: true');
}

if (process.env.SIMPLEPAD_NATIVE_EXPORT_QA === '1') {
  const {app} = require('electron');
  const fs = require('node:fs');
  const path = require('node:path');
  const log = path.join(process.env.NOTAS_TEST_WORKSPACE, 'native-exports-result');
  testNativeFiles().then(()=>{
    fs.writeFileSync(log,'OK');
    app.exit(0);
  }).catch(error=>{
    fs.writeFileSync(log,error.stack || String(error));
    app.exit(1);
  });
}
