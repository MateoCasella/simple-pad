const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const asar = require('@electron/asar');
const PE = require('resedit');

const root = path.resolve(__dirname, '..');
const config = require(path.join(root, 'package.json'));
const output = path.resolve(process.argv[2] || path.join(root, 'dist'));
const runtime = path.dirname(require('electron'));
const src = path.join(__dirname, 'windows-installer');
const sha = bytes => crypto.createHash('sha256').update(bytes).digest('hex');

function execute(program, args, cwd) {
  const result = spawnSync(program, args, { cwd, windowsHide: true, encoding: 'utf8', maxBuffer: 8 * 1024 * 1024 });
  if (result.error) throw result.error;
  if (result.status !== 0) throw Error((result.stdout || '') + (result.stderr || '') + '\n' + path.basename(program) + ' salió con código ' + result.status);
}
function listFiles(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).sort((a,b) => a.name.localeCompare(b.name, 'en')).flatMap(entry =>
    entry.isDirectory() ? listFiles(path.join(dir, entry.name)).map(file => path.join(entry.name, file)) : [entry.name]
  );
}
async function packApplication(work, windows) {
  const input = path.join(work, 'app');
  fs.mkdirSync(input);
  for (const item of ['index.html', 'src', 'electron', 'assets', 'package.json']) {
    fs.cpSync(path.join(root, item), path.join(input, item), { recursive: true });
  }
  for (const entry of fs.readdirSync(runtime)) {
    if (['electron.exe', 'resources', 'version'].includes(entry)) continue;
    fs.cpSync(path.join(runtime, entry), path.join(windows, entry === 'LICENSE' ? 'LICENSE.electron.txt' : entry), { recursive: true });
  }
  const resources = path.join(windows, 'resources');
  fs.mkdirSync(resources);
  const archive = path.join(resources, 'app.asar');
  await asar.createPackage(input, archive);
  const pe = PE.NtExecutable.from(fs.readFileSync(path.join(runtime, 'electron.exe')), { ignoreCert: true });
  const res = PE.NtExecutableResource.from(pe);
  const version = PE.Resource.VersionInfo.fromEntries(res.entries)[0];
  const language = version.getAllLanguagesForStringValues()[0];
  const numbers = config.version.split('.').map(Number);
  version.setFileVersion(...numbers, 0, language.lang);
  version.setProductVersion(...numbers, 0, language.lang);
  for (const [key,value] of Object.entries({
    CompanyName: 'Simple Pad', FileDescription: 'Simple Pad', FileVersion: config.version, InternalName: 'Simple Pad',
    OriginalFilename: 'Simple Pad.exe', ProductName: 'Simple Pad', ProductVersion: config.version
  })) version.setStringValue(language, key, value);
  version.outputToResourceEntries(res.entries);
  const icon = PE.Data.IconFile.from(fs.readFileSync(path.join(root, 'assets', 'icon.ico')));
  const group = PE.Resource.IconGroupEntry.fromEntries(res.entries)[0];
  PE.Resource.IconGroupEntry.replaceIconsForResource(res.entries, group ? group.id : 1, group ? group.lang : language.lang, icon.icons.map(x => x.data));
  const value = sha(asar.getRawHeader(archive).headerString);
  const record = { type:'INTEGRITY', id:'ELECTRONASAR', lang:language.lang, codepage:language.codepage,
    bin:Buffer.from(JSON.stringify([{file:'resources\\app.asar', alg:'SHA256', value}])) };
  const previous = res.entries.findIndex(x => x.type === record.type && x.id === record.id);
  if (previous < 0) res.entries.push(record); else res.entries[previous] = record;
  res.outputResource(pe);
  fs.writeFileSync(path.join(windows, 'Simple Pad.exe'), Buffer.from(pe.generate()));
  for (const file of listFiles(input)) assert.ok(asar.extractFile(archive, file).equals(fs.readFileSync(path.join(root, file))), file);
}
function compile(work, files, out, zip) {
  const compiler = path.join(process.env.WINDIR, 'Microsoft.NET', 'Framework64', 'v4.0.30319', 'csc.exe');
  if (!fs.existsSync(compiler)) throw Error('La compilación requiere .NET Framework 4.5 o posterior para Windows x64.');
  const facts = path.join(work, 'BuildInfo.cs');
  const digest = zip ? sha(fs.readFileSync(zip)) : '';
  fs.writeFileSync(facts, 'namespace SimplePadSetup { internal static class BuildInfo { public const string Version="' + config.version +
    '", FileVersion="' + config.version + '.0", AppId="' + config.build.appId + '", PayloadHash="' + digest + '"; }}', 'utf8');
  const flags = ['/nologo', '/codepage:65001', '/optimize+', '/target:winexe', '/platform:x64',
    '/win32manifest:' + path.join(src, 'app.manifest'), '/win32icon:' + path.join(root, 'assets', 'icon.ico'),
    '/out:' + out, '/resource:' + files + ',simplepad.files', '/reference:System.IO.Compression.dll', '/reference:System.Xml.Linq.dll',
    '/reference:System.Windows.Forms.dll', '/reference:System.Drawing.dll'];
  if (zip) flags.push('/resource:' + zip + ',simplepad.zip');
  else flags.push('/define:UNINSTALLER');
  execute(compiler, [...flags, facts, ...['Program.cs','Installation.cs','Shortcut.cs'].map(f => path.join(src,f))], root);
}
async function build() {
  if (process.platform !== 'win32' || process.arch !== 'x64') throw Error('Ejecutá la compilación con Node de 64 bits en Windows.');
  assert.match(config.version, /^\d+\.\d+\.\d+$/);
  assert.equal(config.name, 'simple-pad');
  assert.equal(config.build.appId, 'com.simplepad.app');
  fs.mkdirSync(output, { recursive: true });
  const work = fs.mkdtempSync(path.join(output, 'simplepad-build-'));
  try {
    const windows = path.join(work, 'Windows');
    fs.mkdirSync(windows);
    await packApplication(work, windows);
    const files = path.join(work, 'files.txt');
    const uninstall = 'Uninstall Simple Pad.exe';
    fs.writeFileSync(files, [...listFiles(windows), uninstall].join('\r\n') + '\r\n', 'utf8');
    compile(work, files, path.join(windows, uninstall));
    const zip = path.join(work, 'payload.zip');
    await new Promise(resolve => setImmediate(resolve));
    execute(require('7zip-bin').path7za, ['a','-tzip','-mx=5','-ssw','-scsUTF-8',zip,'@' + files], windows);
    const filename = 'Simple-Pad-' + config.version + '-Setup-x64.exe';
    const built = path.join(work, filename);
    compile(work, files, built, zip);
    const result = path.join(output, filename);
    fs.copyFileSync(built, result);
    console.log(result + '\nSHA-256 ' + sha(fs.readFileSync(result)));
  } finally {
    if (path.dirname(work) === output && path.basename(work).startsWith('simplepad-build-')) fs.rmSync(work, { recursive:true, force:true, maxRetries:3, retryDelay:150 });
  }
}
build().catch(error => { console.error(error); process.exitCode = 1; });
