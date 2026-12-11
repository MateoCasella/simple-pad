const assert = require('node:assert/strict');
const { spellingMenuItems, configureSpelling } = require('../electron/spelling');

module.exports = async ({ run, reload, key }) => {
  async function waitForHighlights() { await run(() => new Promise(resolve => setTimeout(resolve, 210))); }
  await run(() => {
    createNewTab();
    window.spellTestLine = value => {
      const editor = getActiveEditor();
      editor.replaceChildren(document.createTextNode(value));
      editor.focus();
      getSelection().collapse(editor.firstChild, value.length);
      handleLiveSheetInput();
      return editor;
    };
    window.spellTestType = value => {
      const editor = spellTestLine(value);
      document.execCommand('insertText', false, ' ');
      return editor.textContent.trimEnd();
    };
    document.querySelector('#menuFormato [onclick*="openSpellingSettings"]').click();
  });
  assert.ok(await run(() => document.getElementById('spellingSettings').open));
  await run(() => {
    const mode = document.getElementById('spellingMode');
    mode.value = 'suggest'; mode.dispatchEvent(new Event('change'));
    document.getElementById('spellingClose').click();
  });
  assert.equal(await run(() => spellTestType('tambien')), 'tambien');
  await waitForHighlights();
  assert.deepEqual(await run(() => [...CSS.highlights.get('note-spelling')].map(range => range.toString())), ['tambien']);
  const menuContext = await run(() => {
    const range = [...CSS.highlights.get('note-spelling')][0], rect = range.getBoundingClientRect();
    const clientX = rect.x + rect.width / 2, clientY = rect.y + rect.height / 2;
    const context = spellingContextAt(clientX,clientY);
    getActiveEditor().dispatchEvent(new MouseEvent('contextmenu', {bubbles:true,cancelable:true,clientX,clientY}));
    return [context, document.getElementById('browserSpellingMenu').matches(':popover-open')];
  });
  assert.equal(menuContext[0].suggestion,'también'); assert.equal(menuContext[1],true);
  await run(() => document.querySelector('#browserSpellingMenu button').click());
  assert.equal(await run(() => getActiveEditor().textContent.trimEnd()), 'también');
  await key('Z',['control']);
  assert.equal(await run(() => getActiveEditor().textContent.trimEnd()), 'tambien');
  await run(() => { setSpellingMode('correct'); openSpellingSettings(); document.getElementById('personalWordInput').value = 'Tambien'; document.getElementById('addPersonalWord').click(); document.getElementById('spellingClose').click(); });
  assert.equal(await run(() => spellTestType('Tambien')), 'Tambien');
  assert.equal(await run(() => spellTestType('grasias')), 'gracias');
  for (const sample of ['nombre@grasias.com','https://x/grasias','var grasias','codigo_grasias','Constructor',
    'select codigo','async def funcion','git switch codigo','python -m aplicacion','```sql\nselect codigo','~~~\ntexto grasias','Ejemplo ``codigo grasias']) {
    assert.equal(await run(sample => spellTestType(sample),sample), sample);
  }
  assert.equal(await run(() => spellTestType('select the appropriate codigo')), 'select the appropriate código');
  assert.equal(await run(() => spellTestType('Git permite revisar el codigo')), 'Git permite revisar el código');
  assert.equal(await run(() => spellTestType('Python ejecuta mi aplicacion')), 'Python ejecuta mi aplicación');
  assert.equal(await run(() => spellTestType('```sql\nselect codigo\n```\ngracias por el codigo')), '```sql\nselect codigo\n```\ngracias por el código');
  await run(() => {
    setSpellingMode('suggest');
    const ed = getActiveEditor();
    ed.innerHTML = '<div>````sql</div><div>funcion</div><div>```</div><div>codigo</div><div>````</div>' +
      '<div>async def funcion</div><div>select codigo</div><div>git switch codigo</div><div>python -m aplicacion</div>' +
      '<div>Ejemplo ``funcion codigo`` y grasias</div>';
    handleLiveSheetInput();
  });
  await waitForHighlights();
  assert.deepEqual(await run(() => [...CSS.highlights.get('note-spelling')].map(range => range.toString())), ['grasias']);
  await run(() => { setSpellingMode('suggest'); spellTestLine('Tambien'); });
  await waitForHighlights();
  assert.equal(await run(() => CSS.highlights.get('note-spelling').size), 0);
  await reload();
  assert.deepEqual(await run(() => [appState.spellingMode,appState.personalDictionary]),['suggest',['tambien']]);
  await run(() => {
    applyLanguage('en'); openSpellingSettings();
  });
  assert.equal(await run(() => document.querySelector('#spellingMode option[value="suggest"]').textContent),'Suggest only');
  await run(() => {
    document.querySelector('#personalWordList button').click();
    document.getElementById('spellingClose').click();
    setSpellingMode('off');
  });
  assert.equal(await run(() => appState.personalDictionary.length),0);
  assert.equal(await run(() => CSS.highlights.has('note-spelling')),false);
  const modes = await run(() => {
    const snapshot = getSessionSnapshot();
    delete snapshot.spellingMode;
    delete snapshot.personalDictionary;
    return [true,false].map(autocorrect => {
      applySessionSnapshot({...snapshot, autocorrect});
      return [appState.spellingMode, appState.personalDictionary.length];
    });
  });
  assert.deepEqual(modes,[['correct',0],['off',0]]);

  // #20: Highlight and suggest corrections for ALL-CAPS typos without rewriting acronyms on space.
  await run(() => {
    applyLanguage('es');
    setSpellingMode('suggest');
    const ed = getActiveEditor();
    ed.replaceChildren(document.createTextNode('GRASIAS'));
    ed.focus();
    getSelection().collapse(ed.firstChild, 7);
    handleLiveSheetInput();
  });
  await waitForHighlights();
  const capsRes = await run(() => {
    const hl = [...(CSS.highlights.get('note-spelling') || [])].map(r => r.toString());
    const range = [...(CSS.highlights.get('note-spelling') || [])][0];
    let suggestion = '';
    if (range) {
      const rect = range.getBoundingClientRect();
      suggestion = spellingContextAt(rect.x + rect.width / 2, rect.y + rect.height / 2).suggestion;
    }
    setSpellingMode('correct');
    const ed = getActiveEditor();
    ed.replaceChildren(document.createTextNode('CODIGO'));
    ed.focus();
    getSelection().collapse(ed.firstChild, 6);
    handleLiveSheetInput();
    document.execCommand('insertText', false, ' ');
    const acronymKept = ed.textContent.trimEnd();
    return { hl, suggestion, acronymKept };
  });
  assert.deepEqual(capsRes, { hl: ['GRASIAS'], suggestion: 'GRACIAS', acronymKept: 'CODIGO' });

  // #21: Spellcheck and autocorrect inside table cells and diagram shape text.
  await run(() => {
    setSpellingMode('suggest');
    createNewTab();
    insertTableInSheet();
    const cell = getActiveEditor().querySelector('.table-widget td[contenteditable]');
    cell.textContent = 'grasias';
    cell.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await waitForHighlights();
  const widgetSpell = await run(() => {
    const cellWords = [...(CSS.highlights.get('note-spelling') || [])].map(r => r.toString());
    setSpellingMode('correct');
    const tbl = getActiveEditor().querySelector('.table-widget');
    const cell = tbl.querySelector('td[contenteditable]');
    cell.textContent = 'grasias';
    cell.focus();
    getSelection().collapse(cell.firstChild, 7);
    document.execCommand('insertText', false, ' ');
    const correctedCell = cell.textContent.trimEnd();
    const savedCell = parseTableState(tbl).rows[0][0];

    insertDiagramInSheet();
    const diag = getActiveEditor().querySelector('.diagram-widget');
    const shapeEl = diag.querySelector('.diagram-shape');
    enterShapeTextEditing(diag.getAttribute('data-diagram-id'), shapeEl.getAttribute('data-shape-id'));
    const shapeText = shapeEl.querySelector('.diagram-shape-text');
    shapeText.textContent = 'tambien';
    shapeText.focus();
    getSelection().collapse(shapeText.firstChild, 7);
    document.execCommand('insertText', false, ' ');
    const correctedShape = shapeText.textContent.trimEnd();
    setSpellingMode('off');
    return { cellWords, correctedCell, savedCell: savedCell.replace(/\s+/g, ' ').trim(), correctedShape };
  });
  assert.deepEqual(widgetSpell, {
    cellWords: ['grasias'],
    correctedCell: 'gracias',
    savedCell: 'gracias',
    correctedShape: 'también'
  });

  // Exercise the callbacks passed into Electron's native context menu.
  const actions = [];
  const sender = {isDestroyed:()=>false,send:(...args)=>actions.push(args)};
  const native = spellingMenuItems(sender,{misspelledWord:'teh',dictionarySuggestions:['the']},{word:'teh',suggestion:'the',language:'en'});
  assert.deepEqual(native.slice(0,2).map(i=>i.label), ['the','Add to my dictionary']);
  native[0].click(); native[1].click();
  assert.deepEqual(actions.map(([,payload])=>[payload.action,payload.word]),[['replace','teh'],['add','teh']]);
  const dictionary = new Set();
  const session = {availableSpellCheckerLanguages: ['es','en-US'],setSpellCheckerLanguages(){},setSpellCheckerEnabled(){},
    addWordToSpellCheckerDictionary: w => dictionary.add(w),removeWordFromSpellCheckerDictionary: w=>dictionary.delete(w)};
  configureSpelling(session,{language:'es',mode:'suggest',words:['miverdu']});
  assert.ok(dictionary.has('miverdu'));
  configureSpelling(session,{language:'es',mode:'off',words:[]});
  assert.equal(dictionary.size,0);

  // Use the shipped preload, a real MenuItem, and a separate, empty desktop session.
  const { BrowserWindow, Menu } = require('electron');
  const path = require('node:path');
  const nativeWindow = new BrowserWindow({show:false,webPreferences:{
    contextIsolation:true, sandbox:false, partition:'spelling-bridge-test',
    preload:path.join(__dirname,'..','electron','preload.js')
  }});
  try {
    await nativeWindow.loadFile(path.join(__dirname,'..','index.html'));
    const contents = nativeWindow.webContents;
    const context = await contents.executeJavaScript(`(() => {
      createNewTab(); setSpellingMode('suggest');
      const ed = getActiveEditor(); ed.textContent = 'grasias'; ed.focus();
      const r = document.createRange(); r.selectNodeContents(ed.firstChild);
      const box = r.getBoundingClientRect();
      return spellingContextAt(box.x + box.width/2,box.y + box.height/2);
    })()`);
    assert.equal(context.suggestion,'gracias');
    const template = spellingMenuItems(contents,{misspelledWord:'grasias',dictionarySuggestions:[]},context);
    const item = Menu.buildFromTemplate(template).items.find(i=>i.label==='Agregar a mi diccionario');
    assert.ok(item); item.click();
    for (let attempt=0; attempt<20; attempt++) {
      if (await contents.executeJavaScript("appState.personalDictionary.includes('grasias')")) break;
      await new Promise(resolve=>setTimeout(resolve,20));
    }
    assert.ok(await contents.executeJavaScript("appState.personalDictionary.includes('grasias')"));
  } finally {
    nativeWindow.destroy();
  }
};
