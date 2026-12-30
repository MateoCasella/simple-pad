# AGENTS.md — Simple Pad

Guía compacta de arquitectura, invariantes y flujos para trabajar en **Simple Pad** sin romper pruebas ni el empaquetado offline.

## 1. Arquitectura (Zero-Build, 100% Offline, Dual Web + Electron 32)

- **Sin bundler ni imports ESM en el renderer:** todo corre como `<script defer>` clásicos en `index.html` en este orden estricto:
  `state.js` → `motion.js` → `i18n.js` → `diagram.js` → `table-code.js` → `json-errors.js` → `json.js` → `json-explorer.js` → `science.js` → `tabs-trash.js` → `spelling.js` → `editor.js` → `io-markdown.js` → `file-status.js` → `versions.js` → `ui-search.js`.
- **Orden de hojas de estilo en `index.html`:**
  `tailwind.css` → `base.css` → `versions.css` → `theme-modern.css` → `motion.css`.
- **Proceso principal Electron (`electron/`):** `main.js`, `preload.js`, `spelling.js`, `window-state.js`.
  - Mantiene `sandbox: true`, `contextIsolation: true`, `nodeIntegration: false`.
  - Valida el remitente IPC (`event.senderFrame`), aplica allowlist persistente de rutas autorizadas para guardado silencioso, lectura por descriptor único con límite de `20 MB` + decodificación BOM UTF-8/UTF-16LE/BE, y escritura atómica serializada segura frente a symlinks.

## 2. CSP Estricta y Empaquetado ASAR (`app.asar`)

- **CSP (`index.html:4`):** `default-src 'none'`, `connect-src 'none'`, `script-src 'self' 'unsafe-inline'`, `style-src 'self' 'unsafe-inline'`. Cero CDNs, fuentes remotas o fetches externos (`tests/interface.cjs` exige `external === []`).
- **Empaquetado (`package.json`, `scripts/build-windows.cjs`, `tests/verify-installed-asar.cjs`):**
  - Incluyen recursivamente **todo** lo que exista en `index.html`, `src/`, `electron/`, `assets/` y `package.json`.
  - `tests/verify-installed-asar.cjs` valida coincidencia exacta de archivos, contenido byte a byte y hash SHA-256 en el recurso PE `INTEGRITY`/`ELECTRONASAR`.
  - **No dejar archivos temporales ni `.md` dentro de `src/`, `electron/` o `assets/`.** `AGENTS.md`, `README.md`, `.agents/`, `tests/` y `scripts/` quedan fuera de `app.asar` automáticamente.

## 3. Invariantes Críticas del DOM, Editor y Tests

- **Sincronismo en estado y pestañas:** nunca envolver cambios de pestaña o DOM en `document.startViewTransition()` asincrónico (`tests/session.cjs` y `tests/file-status.cjs` evalúan el DOM en el acto). Usar WAAPI FLIP sincrónico (`window.spMotion` en `src/js/motion.js`).
- **Cierre `0ms` en overlays `.hidden` y `.math-input-layer`:** usar `@starting-style` solo en entrada; nunca retrasar `display: none` al cerrar (`tests/interface.cjs:33`, `tests/search.cjs:210-254`). Reservar `transition-behavior: allow-discrete` + `overlay` solo para `<dialog>` nativos y `#browserSpellingMenu[popover]`.
- **Prohibido `* { ... !important }` en CSS (incluso en `@media (prefers-reduced-motion: reduce)`):** en Blink/Chromium, `!important` universal dentro de `#liveSheetEditor` / `#splitSheetEditor` provoca que `document.execCommand('hiliteColor')` descarte el `<span>` de resaltado (`BUG-15`, `tests/editing.cjs:881`). Colapsar los tokens `--sp-dur-*` a `0ms` en `:root`.
- **Runners CI `windows-latest`:** tienen `prefers-reduced-motion: reduce` activo a nivel SO por defecto. En pruebas JS/WAAPI usar `window.spMotion.setReducedMotionOverride(false | true | null)` (restaurando `null` en `finally`), y en aserciones CSS (`animationName`, `--sp-dur-*`) ramificar según `window.matchMedia('(prefers-reduced-motion: reduce)').matches`.
- **Bloqueos tipográficos y geométricos:**
  - `.tok-kw { font-weight: 400; }` y `.tok-com { font-style: normal; }` (`BUG-52`, alineación pixel-perfect entre `.code-highlight-layer` y `textarea.code-input-layer`).
  - `.diagram-shape-text` fijo en `12px` bajo zoom (`BUG-59`), sin `transform: scale()` persistente en `.diagram-canvas` ni `.diagram-shape`.
  - Preservar `translateX(-50%)` en `#tokenCalculatorPopover` tanto en estado abierto como en `@starting-style`.
- **Aislamiento y atributos dinámicos:**
  - Mantener excluidos `#desktopMaximizeBtn, .win-ctrl-min, .win-ctrl-close` en el traductor genérico de atributos de `src/js/i18n.js` (`BUG-68`).
  - En `blur` de renombrado inline de pestañas, restaurar `titleSpan` *in-place* sin reconstruir `#tabsStrip.innerHTML` (`BUG-72`).
  - Aislar pizarras por panel (`liveSheetEditor` vs `splitSheetEditor`) en Vista Dividida.
  - No escribir atributos temporales (`data-orig-html`) dentro de `#liveSheetEditor`; usar `WeakMap` como en `spMotion.flashCopied` y limpiar estados con `resetCopyFlash` al cambiar idioma o reabrir diálogos (`tab.html` debe permanecer limpio).

## 4. Verificación y Pruebas

- `npm run check` (`scripts/check.cjs`): validación rápida (`< 1s`) de sintaxis (`node --check` sobre todos los `.js`/`.cjs`), sincronía de versión en los 5 archivos, CSP offline, higiene de `app.asar` y guardrails CSS (`BUG-15`, `BUG-52`).
- `npm run test:headless` (`tests/headless.cjs`): ejecuta las 12 suites single-window en Chromium CDP sin X11 ni Electron GUI (admite filtro por suite, ej. `npm run test:headless -- interface json-explorer`; `multiwindow` requiere `npm test`).
- `npm test` (`node tests/run.cjs` → `tests/electron.cjs`): ejecuta las 13 suites oficiales en Electron:
  `interface`, `session`, `multiwindow`, `editing`, `diagram`, `search`, `exports`, `json-science`, `file-status`, `json-explorer`, `json-errors`, `spelling`, `versions`.
  Permite filtrar por suite: `node tests/run.cjs interface editing`.
- `.github/workflows/ci.yml` corre automáticamente en cada `pull_request` hacia `main` (`npm run check` + `npm test`, más build/verificación del instalador cuando cambian `electron/`, `scripts/`, `assets/`, `.github/workflows/` o `package(-lock).json`).
- Bajo `file://` en Chromium, `document.styleSheets[...].cssRules` lanza `SecurityError`: usar `getComputedStyle` en el renderer o `fs.readFileSync` desde Node.
- **Skills *on-demand* (`.agents/skills/`):**
  - `simplepad-ui-motion`: UX/UI, transiciones y micro-interacciones.
  - `simplepad-release`: checklist de versionado, PR, tag `vX.Y.Z` y verificación de assets/SHA-256.
  - `simplepad-security-audit`: auditoría de CSP, sanitización, frontera Electron/IPC e integridad ASAR.

## 5. Checklist de Release (`vX.Y.Z`)

Seguir la skill `.agents/skills/simplepad-release/SKILL.md`:

1. Actualizar exactamente estos **5 archivos** (validados por `npm run check`, `tests/interface.cjs` y `.github/workflows/release.yml`):
   - `package.json` (`version`)
   - `package-lock.json` (`version` raíz y `packages[""].version`)
   - `index.html` (`#appLoadingVersion` con prefijo `v`, `#appVersion` sin `v`)
   - `src/js/ui-search.js` (fallback en `bootSimplePad`)
   - `README.md` (referencia `vX.Y.Z` y `Simple-Pad-X.Y.Z-Setup-x64.exe`)
2. Correr `npm run check` y `npm run test:headless -- interface` (confirmando que no queden referencias a la versión previa).
3. Abrir PR, esperar `ci.yml` en verde, mergear a `main`, crear y pushear el tag `vX.Y.Z`.
4. `.github/workflows/release.yml` ejecuta `build-windows` (13 suites `npm test`, build portable + installer, `tests/windows-installer.ps1` y `tests/verify-installed-asar.cjs`) y luego `publish-release` adjuntando `Simple-Pad-X.Y.Z-Setup-x64.exe` y `Simple.Pad.X.Y.Z.exe` a la GitHub Release.
