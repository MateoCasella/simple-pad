// Used by windows-installer.ps1; always requires an explicitly isolated profile.
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const path = require('node:path');
const { setTimeout: wait } = require('node:timers/promises');
const [mode, exe, profile, ...flags] = process.argv.slice(2);
if (!['seed','read'].includes(mode) || !path.isAbsolute(exe) || !path.isAbsolute(profile)) throw Error('Perfil de ensayo requerido');
// The local debugging pipe and file:// UI work with external DNS and HTTP disabled.
const p = spawn(exe, ['--remote-debugging-pipe', '--disable-gpu', '--disable-background-networking',
  '--disable-component-update', '--disable-breakpad', '--disable-domain-reliability',
  '--host-resolver-rules=MAP * ~NOTFOUND', '--proxy-server=http://127.0.0.1:9', '--user-data-dir='+profile, ...flags], {
  windowsHide:true, stdio:['ignore','ignore','ignore','pipe','pipe'],
  env:{...process.env,APPDATA:profile,LOCALAPPDATA:profile}
});
const exited = new Promise(resolve => p.on('exit', resolve));
const pending = new Map();
let buffer = '', serial = 0, sessionId;
p.stdio[3].on('error', () => {});
p.stdio[4].on('data', chunk => {
  buffer += chunk.toString(); let end;
  while ((end = buffer.indexOf('\0')) >= 0) {
    const reply = JSON.parse(buffer.slice(0,end)); buffer = buffer.slice(end+1);
    const callbacks = pending.get(reply.id);
    if (callbacks) {
      pending.delete(reply.id);
      if (reply.error) callbacks.reject(Error(reply.error.message)); else callbacks.resolve(reply.result);
    }
  }
});
function send(method, params={}) {
  const id=++serial;
  return new Promise((resolve,reject) => {
    pending.set(id,{resolve,reject});
    p.stdio[3].write(JSON.stringify({id,method,params,sessionId})+'\0');
  });
}
async function evaluate(expression) {
  const reply = await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});
  if (reply.exceptionDetails) throw Error(reply.exceptionDetails.exception?.description || reply.exceptionDetails.text);
  return reply.result.value;
}
(async()=>{
  for (let i=0;i<140&&!sessionId;i++) {
    const target=(await send('Target.getTargets')).targetInfos.find(x=>x.url.includes('app.asar/index.html'));
    if (target) sessionId=(await send('Target.attachToTarget',{targetId:target.targetId,flatten:true})).sessionId;
    else await wait(100);
  }
  assert.ok(sessionId);
  for (let i=0;i<100;i++) {
    if (await evaluate("document.readyState==='complete' && typeof appState==='object' && appState.tabs.length")) break;
    await wait(100);
  }
  const marker='Nota de prueba conservada después de actualizar';
  if (mode==='seed') {
    await evaluate("createNewTab(); document.getElementById('liveSheetEditor').focus()");
    await send('Input.insertText',{text:marker});
    await wait(650);
  }
  const found=await evaluate("document.getElementById('liveSheetEditor').textContent");
  assert.ok(found.includes(marker), 'El editor debe recuperar la nota de la versión anterior');
  assert.equal(await evaluate('window.simplePadDesktop.isDesktop'),true);
  await Promise.race([evaluate("document.querySelector('.win-ctrl-close').click()"), exited]);
  assert.equal(await exited,0);
  console.log('OK perfil nativo '+mode);
})().catch(error=>{console.error(error);p.kill();process.exitCode=1;});
const timeout=setTimeout(()=>{ console.error('El proceso de prueba no respondió');p.kill();process.exitCode=1; },35000);
exited.then(()=>clearTimeout(timeout));
