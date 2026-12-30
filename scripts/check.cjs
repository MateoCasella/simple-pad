#!/usr/bin/env node
'use strict';

const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const errors = [];

function fail(msg) {
  errors.push(msg);
}

function readUtf8(relPath) {
  return fs.readFileSync(path.join(ROOT, relPath), 'utf8');
}

function walkFiles(relDir, filterFn) {
  const fullDir = path.join(ROOT, relDir);
  if (!fs.existsSync(fullDir)) return [];
  const results = [];
  for (const entry of fs.readdirSync(fullDir, { withFileTypes: true })) {
    const relPath = path.join(relDir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkFiles(relPath, filterFn));
    } else if (!filterFn || filterFn(relPath, entry.name)) {
      results.push(relPath);
    }
  }
  return results.sort();
}

function stripCssComments(css) {
  return css.replace(/\/\*[\s\S]*?\*\//g, '');
}

// 1. Syntax check on every .js / .cjs in src/js, electron, scripts, tests
const jsFiles = ['src/js', 'electron', 'scripts', 'tests'].flatMap(dir =>
  walkFiles(dir, (_rel, name) => /\.(?:js|cjs)$/i.test(name))
);
for (const rel of jsFiles) {
  const res = spawnSync(process.execPath, ['--check', path.join(ROOT, rel)], {
    encoding: 'utf8'
  });
  if (res.status !== 0) {
    fail(`Error de sintaxis en ${rel}:\n${(res.stderr || res.stdout || '').trim()}`);
  }
}

// 2. Version synchronization across the 5 canonical files
const pkg = JSON.parse(readUtf8('package.json'));
const ver = String(pkg.version || '').trim();
if (!/^\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?$/.test(ver)) {
  fail(`package.json: versión SemVer inválida "${ver}"`);
}

const lock = JSON.parse(readUtf8('package-lock.json'));
if (lock.version !== ver) {
  fail(`package-lock.json: version raíz "${lock.version}" != "${ver}"`);
}
if (lock.packages?.['']?.version !== ver) {
  fail(`package-lock.json: packages[""].version "${lock.packages?.['']?.version}" != "${ver}"`);
}

const indexHtml = readUtf8('index.html');
if (!indexHtml.includes(`<span id="appLoadingVersion">v${ver}</span>`)) {
  fail(`index.html: #appLoadingVersion debe ser "v${ver}"`);
}
const aboutVerRe = new RegExp(`id="appVersion"[^>]*>${ver.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}</strong>`);
if (!aboutVerRe.test(indexHtml)) {
  fail(`index.html: #appVersion debe ser "${ver}"`);
}

// Verify all local <script defer src="..."> and <link rel="stylesheet" href="..."> exist
for (const m of indexHtml.matchAll(/<script[^>]+src="([^"]+)"/gi)) {
  const src = m[1];
  if (!/^https?:\/\//i.test(src) && !fs.existsSync(path.join(ROOT, src))) {
    fail(`index.html: script local inexistente "${src}"`);
  }
}
for (const m of indexHtml.matchAll(/<link[^>]+rel="stylesheet"[^>]+href="([^"]+)"/gi)) {
  const href = m[1];
  if (!/^https?:\/\//i.test(href) && !fs.existsSync(path.join(ROOT, href))) {
    fail(`index.html: hoja de estilo local inexistente "${href}"`);
  }
}

const uiSearch = readUtf8('src/js/ui-search.js');
const bootMatch = uiSearch.match(/function\s+bootSimplePad\s*\(\)\s*\{[\s\S]*?\n\s{4}\}/);
if (!bootMatch || !bootMatch[0].includes(`'${ver}'`)) {
  fail(`src/js/ui-search.js: bootSimplePad debe contener el fallback '${ver}'`);
}

const readme = readUtf8('README.md');
if (!readme.includes(`(\`v${ver}\`)`)) {
  fail(`README.md: falta referencia (\`v${ver}\`)`);
}
if (!readme.includes(`Simple-Pad-${ver}-Setup-x64.exe`)) {
  fail(`README.md: falta referencia Simple-Pad-${ver}-Setup-x64.exe`);
}

// 3. Strict 100% offline CSP & zero remote egress
const cspMatch = indexHtml.match(/<meta[^>]+http-equiv="Content-Security-Policy"[^>]+content="([^"]+)"/i);
if (!cspMatch) {
  fail('index.html: falta meta Content-Security-Policy');
} else {
  const csp = cspMatch[1];
  if (!/default-src\s+'none'/.test(csp)) fail("index.html: CSP debe incluir default-src 'none'");
  if (!/connect-src\s+'none'/.test(csp)) fail("index.html: CSP debe incluir connect-src 'none'");
}

for (const m of indexHtml.matchAll(/<(?:script|link|img|iframe)\b[^>]*\b(?:src|href)="(https?:\/\/[^"]+)"/gi)) {
  fail(`index.html: recurso remoto prohibido "${m[1]}"`);
}

const cssFiles = walkFiles('src/styles', (_rel, name) => /\.css$/i.test(name));
for (const rel of cssFiles) {
  const cleanCss = stripCssComments(readUtf8(rel));
  if (/@import\b/i.test(cleanCss)) {
    fail(`${rel}: @import no permitido`);
  }
  const remoteUrl = cleanCss.match(/url\(\s*['"]?(https?:\/\/[^'")]+)['"]?\s*\)/i);
  if (remoteUrl) {
    fail(`${rel}: URL remota prohibida "${remoteUrl[1]}"`);
  }
  // BUG-15 guardrail: universal * with !important breaks Blink execCommand('hiliteColor')
  if (/^\s*\*[\s,:{]*[^}]*!important/m.test(cleanCss)) {
    fail(`${rel}: regla universal "*" con !important prohibida (BUG-15)`);
  }
}

for (const rel of walkFiles('src/js', (_r, n) => /\.js$/i.test(n)).concat(walkFiles('electron', (_r, n) => /\.js$/i.test(n)))) {
  const src = readUtf8(rel);
  if (/\bfetch\s*\(\s*['"`]https?:\/\//i.test(src)) {
    fail(`${rel}: llamada fetch() remota prohibida`);
  }
  if (/\bXMLHttpRequest\b/.test(src)) {
    fail(`${rel}: uso de XMLHttpRequest prohibido`);
  }
}

// 4. ASAR hygiene & BUG-52 code highlight alignment locks
const forbiddenAsarExt = /\.(?:md|tmp|bak|log)$/i;
for (const dir of ['src', 'electron', 'assets']) {
  for (const rel of walkFiles(dir)) {
    const base = path.basename(rel);
    if (forbiddenAsarExt.test(base) || base === '.DS_Store') {
      fail(`${rel}: archivo temporal o .md dentro de directorio empaquetado en app.asar`);
    }
  }
}

const baseCss = stripCssComments(readUtf8('src/styles/base.css'));
if (!/\.tok-kw\s*\{[^}]*font-weight:\s*400\s*;?/.test(baseCss)) {
  fail('src/styles/base.css: .tok-kw debe mantener font-weight: 400 (BUG-52)');
}
if (!/\.tok-com\s*\{[^}]*font-style:\s*normal\s*;?/.test(baseCss)) {
  fail('src/styles/base.css: .tok-com debe mantener font-style: normal (BUG-52)');
}

if (errors.length) {
  console.error(`FALLÓ check (${errors.length} error${errors.length === 1 ? '' : 'es'}):`);
  for (const err of errors) console.error(' - ' + err);
  process.exit(1);
}

console.log(`OK check (${jsFiles.length} archivos JS/CJS, v${ver}, CSP offline, higiene ASAR y guardrails CSS)`);
