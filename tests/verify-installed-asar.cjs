const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const asar = require('@electron/asar');
const PE = require('resedit');
const root = path.resolve(__dirname, '..'), target = process.argv[2];
if (!target) throw Error('Indicá la carpeta de instalación que se va a verificar.');
const archive = path.join(target, 'resources','app.asar');
const digest = value => crypto.createHash('sha256').update(value).digest('hex');
function names(source) {
  if (fs.statSync(path.join(root,source)).isFile()) return [source];
  return fs.readdirSync(path.join(root,source)).flatMap(item => names(path.join(source,item)));
}
const expected = ['src','electron','assets','index.html','package.json'].flatMap(names).sort();
const files = asar.listPackage(archive).map(name => name.slice(1)).filter(name => !asar.statFile(archive,name).files).sort();
assert.deepEqual(files,expected);
for (const name of expected) assert.ok(asar.extractFile(archive,name).equals(fs.readFileSync(path.join(root,name))),name);
const pe = PE.NtExecutable.from(fs.readFileSync(path.join(target,'Simple Pad.exe')));
const record = PE.NtExecutableResource.from(pe).entries.find(item => item.type==='INTEGRITY' && item.id==='ELECTRONASAR');
assert.equal(JSON.parse(Buffer.from(record.bin).toString())[0].value,digest(asar.getRawHeader(archive).headerString));
console.log('ASAR verificado ('+files.length+' archivos): '+digest(fs.readFileSync(archive)));
