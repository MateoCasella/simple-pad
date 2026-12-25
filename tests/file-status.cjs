const assert = require('node:assert/strict');

module.exports = async function testFileStatus({run, reload}) {
  const id = await run(async () => {
    await processOpenedFileContent('mi nota.txt','primera\nsegunda','C:\\QA\\mi nota.txt');
    return getActiveTab().id;
  });
  const pending = () => run(async () => {
    for (let i=0; !window.pendingDisk.length && i<100; i++) await new Promise(resolve=>setTimeout(resolve,10));
    return window.pendingDisk.length;
  });
  const status = () => run(() => {
    const note = getActiveTab();
    const tab = document.querySelector('#tabsStrip [data-tab-id="' + note.id + '"]');
    const status = document.getElementById('fileDiskStatus');
    return [tab.dataset.fileState, !!tab.querySelector('.file-change-dot'), status.dataset.fileState, status.textContent, tab.title, document.title];
  });
  assert.deepEqual((await status()).slice(0,3),['saved',false,'saved']);
  const edit = text => run(text => {
    const ed=getActiveEditor(); ed.focus();
    ed.replaceChildren();
    for (const line of text.split('\n')) {
      const block=document.createElement('div'); block.textContent=line; ed.append(block);
    }
    ed.dispatchEvent(new Event('input',{bubbles:true}));
  },text);
  await edit('modificada');
  assert.deepEqual((await status()).slice(0,3),['modified',true,'modified']);
  assert.match((await status())[4],/Cambios sin guardar/);
  assert.match((await status())[5],/●/);
  await run(()=>undoEdit());
  assert.deepEqual((await status()).slice(0,3),['saved',false,'saved']);
  await run(()=>redoEdit());
  assert.deepEqual((await status()).slice(0,3),['modified',true,'modified']);
  await run(()=>saveTabsToStorage());
  await reload();
  assert.deepEqual((await status()).slice(0,3),['modified',true,'modified']);
  await run(()=>{
    closeActiveTab();
    restoreTabFromTrash(appState.trash[0].id);
  });
  await run(id=>switchTab(id),id);
  assert.equal((await status())[0],'modified');
  await edit('primera\nsegunda');
  assert.deepEqual((await status()).slice(0,3),['saved',false,'saved']);
  await run(()=>{
    window.pendingDisk=[];
    window.simplePadDesktop={isDesktop:true, saveFile:options=>new Promise((resolve,reject)=>{
      pendingDisk.push({options,resolve,reject});
    })};
  });
  await edit('A');
  await run(()=>{window.saveA=quickSaveActiveTab();});
  await edit('B');
  await run(()=>{window.saveB=quickSaveActiveTab();});
  assert.equal(await pending(),1);
  await run(async()=>{
    pendingDisk.shift().resolve({filePath:'C:\\QA\\mi nota.txt',fileName:'mi nota.txt',savedAt:10000});
    await saveA;
  });
  assert.equal((await status())[0],'modified');
  assert.equal(await pending(),1);
  assert.equal(await run(()=>pendingDisk[0].options.content),'B');
  await run(async()=>{pendingDisk.shift().reject(new Error('Disco lleno')); await saveB;});
  assert.equal((await status())[0],'modified');
  assert.equal(await run(()=>getActiveTab().diskCheckpoint.savedAt),10000);
  const cancel = await run(async()=>{
    simplePadDesktop.saveFile=async()=>({canceled:true});
    await quickSaveActiveTab();
    return getActiveTab().diskCheckpoint.savedAt;
  });
  assert.equal(cancel,10000);
  await run(async()=>{
    simplePadDesktop.saveFile=async()=>({filePath:'C:\\QA\\mi nota.txt',fileName:'mi nota.txt',savedAt:20000});
    await quickSaveActiveTab();
  });
  assert.equal((await status())[0],'saved');
  assert.deepEqual(await run(()=>{
    const checkpoint = JSON.parse(localStorage.getItem(STORAGE_KEY)).tabs.find(tab=>tab.id===getActiveTab().id).diskCheckpoint;
    return [/^[a-f0-9]{64}$/.test(checkpoint.digest), Object.hasOwn(checkpoint,'content')];
  }), [true,false]);
  assert.match((await status())[3],/Guardado \d+:\d{2}:\d{2}/);
  const split=await run(()=>{
    processOpenedFileContent('otra.txt','Nota del otro panel','C:\\QA\\otra.txt');
    const left=getActiveTab().id;
    toggleSplitView(true);
    const right=appState.tabs.find(n=>n.title==='mi nota.txt');
    selectSplitTab(right.id);
    const ed=document.getElementById('splitSheetEditor'); ed.focus(); ed.textContent='Cambio derecho';
    ed.dispatchEvent(new Event('input',{bubbles:true}));
    return [noteFileStatus(appState.tabs.find(n=>n.id===left)),noteFileStatus(right),fileDiskStatus.dataset.fileState,
      document.getElementById('splitTabSelect').selectedOptions[0].textContent];
  });
  assert.deepEqual(split,['saved','modified','modified','● mi nota.txt']);
  const legacy=await run(()=>{
    selectEditingPane(false);
    getActiveTab().diskCheckpoint=undefined;
    refreshFileIndicators();
    return [noteFileStatus(getActiveTab()),fileDiskStatus.textContent];
  });
  assert.deepEqual(legacy,['unknown','Estado en disco sin verificar']);
  const aliases = await run(async () => {
    await processOpenedFileContent('igual.txt','X','C:\\QA\\igual.txt');
    const first = getActiveTab().id;
    await processOpenedFileContent('igual.txt','X','c:\\qa\\igual.txt');
    const second = getActiveTab().id;
    const edit = text => { const ed=getActiveEditor(); ed.textContent=text; ed.dispatchEvent(new Event('input',{bubbles:true})); };
    edit('Y');
    let saves=0;
    simplePadDesktop.saveFile=async options=>({filePath:options.filePath,fileName:'igual.txt',savedAt:30000 + (++saves)});
    await quickSaveActiveTab();
    const tabOf = id => appState.tabs.find(tab=>tab.id===id);
    const synced = [first, second].map(id=>noteFileStatus(tabOf(id)));
    const followed = getPlainTextFromEditor(Object.assign(document.createElement('div'),{innerHTML:tabOf(first).html}));
    // An edited copy must not silently overwrite a newer save made from another tab.
    switchTab(first); edit('Z');
    switchTab(second); edit('W');
    await quickSaveActiveTab();
    const flagged = Boolean(tabOf(first).diskConflict);
    switchTab(first);
    const ask = window.confirm;
    let asked = 0;
    window.confirm = () => { asked++; return false; };
    const before = saves;
    try { await quickSaveActiveTab(); } finally { window.confirm = ask; }
    return {synced, followed, flagged, asked, blocked: saves === before, status: noteFileStatus(tabOf(first))};
  });
  assert.deepEqual(aliases,{synced:['saved','saved'], followed:'Y', flagged:true, asked:1, blocked:true, status:'modified'});
  const rich = await run(async () => {
    const fence=String.fromCharCode(96).repeat(3);
    await processOpenedFileContent('codigo.md', fence+'js\n1+2\n'+fence,'C:\\QA\\codigo.md');
    const editor=getActiveEditor(), widget=editor.querySelector('.code-widget');
    widget.classList.add('widget-focused');
    editor.dispatchEvent(new Event('input',{bubbles:true}));
    const controls=noteFileStatus(getActiveTab());
    const input=widget.querySelector('textarea');
    input.value='3+4'; input.dispatchEvent(new Event('input',{bubbles:true}));
    const changed=noteFileStatus(getActiveTab());
    input.value='1+2'; input.dispatchEvent(new Event('input',{bubbles:true}));
    return [controls,changed,noteFileStatus(getActiveTab())];
  });
  assert.deepEqual(rich,['saved','modified','saved']);
  await run(()=>createNewTab());
  assert.equal(await run(()=>fileDiskStatus.hidden),true);

  // Regresión Severidad Media (BUG-67): Windows insensible a mayúsculas; POSIX sensible en Linux
  const bug67 = await run(() => ({
    winSame: filePathKey('C:\\QA\\Nota.md') === filePathKey('c:\\qa\\nota.md'),
    posixCheck: /Win|Mac/i.test(navigator.platform)
      ? true
      : filePathKey('/tmp/nota.md') !== filePathKey('/tmp/Nota.md')
  }));
  assert.deepEqual(bug67, { winSame: true, posixCheck: true }, 'BUG-67 filePathKey');
};
