---
name: simplepad-security-audit
description: Audit Simple Pad security boundaries across offline CSP, renderer HTML/JSON/widget sanitization, ReDoS defenses, Electron sandbox/IPC sender validation, atomic symlink-safe file I/O, and ASAR/installer integrity. Use when auditing code, modifying electron/ IPC or file handling, touching import/paste/export sanitizers, or investigating security bugs.
---
# Simple Pad — Security Audit Checklist

Inspect every boundary below whenever modifying file I/O, IPC, imports/exports, paste handlers, HTML/SVG rendering, JSON parsing, search regexes, or installer scripts.

## 1. Strict Offline CSP & Zero Egress

- Verify `index.html` retains `default-src 'none'`, `connect-src 'none'`, `object-src 'none'`, `frame-src 'none'`, `worker-src 'none'`, `base-uri 'none'`, `form-action 'none'`.
- Confirm zero remote URLs (`http://` / `https://`) in scripts, stylesheets, images, CSS `url()`, `@import`, `fetch()`, or `XMLHttpRequest`.
- Confirm `npm run check` passes and `external === []` in both `npm run test:headless` and `npm test`.

## 2. Renderer Sanitization & Injection Defenses

- **Rich HTML (`sanitizeRichHtml`):** verify context-specific sanitization for `'sheet'`, `'cell'`, and `'shape'` across paste, Markdown/HTML import, diagram shapes, and table cells (no inline `on*` handlers, `javascript:`/`data:` script URLs, `<script>`, `<svg>` scripts, or style injection).
- **Dynamic IDs & attributes:** validate every widget/shape/connector/tab ID through `isValidSafeId` (`^[a-zA-Z0-9_.:-]+$`) before interpolating into HTML attributes or CSS selectors (`CSS.escape` when querying).
- **Session & JSON import safety:**
  - Verify `looksLikeSimplePadBackup` + `canOpenBackup` validate structural schemas strictly so ordinary `.json` files (even containing a `tabs` key) never hijack the active session.
  - Guard JSON modules (`json.js`, `json-explorer.js`, `json-errors.js`) against `__proto__`/`constructor`/`prototype` key confusion and multiple leading BOMs (`^\uFEFF+`).
  - Keep `tab.html` clean of temporary UI attributes (use `WeakMap` instead of `dataset.origHtml` inside `#liveSheetEditor`).
- **ReDoS & Resource Limits:** confirm user-supplied regex search (`Ctrl+F`) enforces time budgets / cancellation so pathological patterns cannot freeze the renderer.
- **No dynamic code execution:** no `eval`, `new Function`, or untrusted HTML assigned without sanitization.

## 3. Electron Main / Preload Boundary (`electron/`)

- Confirm `BrowserWindow` keeps `sandbox: true`, `contextIsolation: true`, `nodeIntegration: false`, and strict navigation/new-window/permission denial handlers.
- Confirm every `ipcMain.handle` / `ipcMain.on` validates `event.senderFrame` before executing privileged operations.
- **Authorized silent saves:** confirm silent disk writes strictly check the persistent `authorizedPaths` allowlist (only user-chosen open/save dialog paths).
- **Safe reads:** confirm file opens read through a **single file descriptor** with hard `20 MB` cap, binary NUL rejection, and BOM decoding (`UTF-8`, `UTF-16LE`, `UTF-16BE`).
- **Safe writes:** confirm writes serialize per canonical `realpath`, reject symlinks / unsafe targets, and write atomically (temp file + rename).
- **Preload surface (`electron/preload.js`):** expose minimal narrow methods via `contextBridge` — never leak raw `ipcRenderer`, `fs`, or `path`.

## 4. Packaging, ASAR & Windows Installer Integrity

- Confirm `src/`, `electron/`, and `assets/` contain no stray `.md`, `.tmp`, `.bak`, `.log`, or `.DS_Store` files.
- Confirm `tests/verify-installed-asar.cjs` verifies exact file-set equality, byte-for-byte content match, and PE `INTEGRITY`/`ELECTRONASAR` SHA-256 hash.
- Confirm silent uninstaller (`/S`) propagates exit codes accurately and registers `QuietUninstallString`.

## 5. Verification

Run:

```bash
npm run check
npm run test:headless
```

For any changes touching `electron/` or `scripts/windows-installer/`, confirm `.github/workflows/ci.yml` executes and passes `npm test` (including `multiwindow` and IPC tests) plus `tests/windows-installer.ps1` on `windows-latest`.
