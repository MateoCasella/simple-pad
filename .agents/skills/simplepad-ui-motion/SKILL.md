---
name: simplepad-ui-motion
description: >-
  Design, implement, and audit UX/UI polish, CSS/WAAPI transitions, micro-interactions,
  and motion design in Simple Pad while preserving 100% offline CSP compliance,
  sharp Modern aesthetics, keyboard immediacy, and full npm test compatibility.
  Use whenever styling, animating, or refining menus, tabs, dialogs, popovers,
  toasts, Split View, or interactive widgets (tables, code, science, JSON, diagrams).
---

# Simple Pad — UX/UI & Motion Design Skill

Follow these invariants and motion patterns whenever improving visual polish, transitions, or micro-interactions in Simple Pad.

## 1. Architectural & Packaging Invariants

- **100% offline CSP (`index.html:4`)**:
  `default-src 'none'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'none';`
  - Never reference CDNs, Google Fonts URLs, remote images, or runtime fetches.
  - `tests/interface.cjs:29` asserts `external === []`.
- **Packaging allowlist (`package.json`, `scripts/build-windows.cjs`, `tests/verify-installed-asar.cjs`)**:
  - Only `src/`, `electron/`, `assets/`, `index.html`, and `package.json` are bundled into `app.asar`.
  - There is **no bundler** and no bare ESM imports. Any vendored micro-library must live under `src/vendor/` as a self-contained classic/IIFE script loaded with `<script src="src/vendor/..."></script>`.
  - `.agents/` stays outside `app.asar` automatically.
- **Sharp Modern aesthetic (`src/styles/theme-modern.css`)**:
  - UI font: `'Saira', 'Bahnschrift', 'Segoe UI', system-ui, sans-serif`.
  - Sheet / code font: `'Share Tech Mono', 'Cascadia Mono', 'Consolas', monospace`.
  - Architectural geometry: `border-radius: 2px` on controls, tabs, and widgets (`3px–4px` max on floating menus/dialogs).
  - Neutral slate/zinc palette with high contrast in both light and dark modes. Avoid purple-on-dark glows, gradient headline fills, bubbly cards, or decorative backgrounds.

## 2. Motion Hierarchy & Calibrated Tokens

Prefer interruptible, GPU-composited motion in this strict priority order:

1. **CSS transitions** (retarget cleanly when interrupted by rapid user input).
2. **WAAPI (`element.animate(...)`)** (runs off the main JS thread for transforms/opacity even during large JSON/Markdown parsing).
3. **CSS `@keyframes`** (only for deliberate one-shot sequences like SVG draw-in or pulse).
4. **`requestAnimationFrame`** (last resort; never block input handling).

Animate only compositor-friendly properties: **`transform`**, **`opacity`**, **`clip-path`**, and subtle **`filter`**. Never animate `width`, `height`, `top`, `left`, or `box-shadow` in hot loops.

Use shared CSS custom properties (in `src/styles/motion.css`):

```css
:root {
  --sp-ease-out: cubic-bezier(0.16, 1, 0.3, 1);
  --sp-ease-in-out: cubic-bezier(0.45, 0, 0.55, 1);
  --sp-spring-snappy: linear(0, 0.42, 0.84, 1.03, 1.01, 1);
  --sp-dur-micro: 100ms;
  --sp-dur-fast: 140ms;
  --sp-dur-normal: 180ms;
  --sp-dur-panel: 200ms;
  --sp-dur-exit: 110ms;
  --sp-dur-theme: 160ms;
  --sp-dur-pulse: 1350ms;
}
```

### Mandatory Reduced-Motion Support

- CSS: collapse `:root` `--sp-dur-*` tokens to `0ms` inside `@media (prefers-reduced-motion: reduce)` (and `@media print`), and explicitly set `.diagram-shape.shape-connect-source { animation: none; }`. **NEVER** use a universal `*, *::before, *::after { transition-duration: ... !important; animation-duration: ... !important; }` rule: universal `!important` declarations inside `#liveSheetEditor` / `#splitSheetEditor` trigger a Blink `EditingStyle` quirk where `document.execCommand('hiliteColor')` strips highlight `<span>` elements on Windows systems with OS animations disabled (`tests/editing.cjs:881`, `BUG-15`).
- JS/WAAPI: guard every `element.animate(...)` call with:
  ```js
  const prefersReducedMotion = () =>
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;
  ```
- **CI note (`windows-latest`):** Windows Server runners have OS animations disabled, so `matchMedia('(prefers-reduced-motion: reduce)').matches` is `true` by default in GitHub Actions. Use `window.spMotion.setReducedMotionOverride(false | true | null)` inside JS/WAAPI tests (always restoring `null` in `finally`), and branch CSS `getComputedStyle` assertions (e.g. `animationName`, `--sp-dur-*`) based on `matchMedia('(prefers-reduced-motion: reduce)').matches`.

### Keyboard & High-Frequency Immediacy

- Never delay keyboard focus, tab switching, menu navigation, or command execution waiting for an animation to finish.
- `:active` press feedback happens at `0ms` (`transform: scale(0.97)` or instant contrast shift).
- Asymmetric timing: rare panels/modals enter smoothly (`140ms–200ms`), exits snap or fade rapidly (`80ms–110ms`). High-frequency popups (slash palette, autocomplete) enter briskly (`90ms–120ms`).

## 3. Test-Suite Compatibility Guardrails (`npm test`)

Violating these breaks existing assertions across the 13 Electron suites:

1. **Never delay `display: none` on `.hidden`-toggled overlays or `.math-input-layer`**:
   - `tests/interface.cjs:33` asserts `getComputedStyle(shortcutsGuideModal).display === 'none'` immediately after `Escape`.
   - `tests/search.cjs:210-254` asserts `getComputedStyle(source).display` transitions immediately when toggling science preview-only mode.
   - **Rule:** Use `@starting-style` for smooth **entry** on `.hidden`-toggled panels/modals while keeping exit `display: none` immediate (`0ms`). Reserve `transition-behavior: allow-discrete` + `overlay` exit transitions strictly for native `<dialog>` and `[popover]` elements (`#aboutDialog`, `#noteVersionsDialog`, `#jsonReadingDialog`, `#spellingSettings`, `#browserSpellingMenu`).
2. **Never defer DOM/state updates inside `document.startViewTransition(callback)`**:
   - `startViewTransition` schedules `callback` asynchronously, breaking synchronous `run(() => { switchTab(...); ... })` assertions in `tests/session.cjs` and `tests/file-status.cjs`.
   - **Rule:** Always update state and DOM synchronously; animate visually afterwards via **WAAPI FLIP** (`getBoundingClientRect()` delta + `el.animate(...)`) or `@starting-style`.
3. **Preserve exact text & geometry locks**:
   - Keep `.tok-kw { font-weight: 400; }` and `.tok-com { font-style: normal; }` (`BUG-52`) so highlight layers align pixel-for-pixel with `textarea.code-input-layer`.
   - Keep `.diagram-shape-text` locked at `12px` under editor zoom (`BUG-59`).
   - Never apply persistent `transform: scale()` to `.diagram-canvas` or shapes during idle state (breaks drag/resize pointer coordinates and connector intersections).
   - Never overwrite `#desktopMaximizeBtn`, `.win-ctrl-min`, or `.win-ctrl-close` attributes outside `syncDesktopWindowControls`.
   - Preserve horizontal centering transforms (e.g., `translateX(-50%)` on `#tokenCalculatorPopover`) in both open and `@starting-style` rules.

## 4. Core UX & Micro-Interaction Patterns

- **Emerge from trigger:** Set `transform-origin` toward the button/corner/caret direction that opened the popup (`.dropdown-panel`, `.widget-dropdown-menu`, `.diagram-dropdown-menu`, `#replaceRowContainer`, `#commandPalettePopup`, `#wordAutocompletePopup`, `#scienceAutocompletePopup`, `#tabContextMenu`, `#diagramContextMenu`).
- **In-place confirmation (`WeakMap` + `resetCopyFlash`):** On copy actions (code block copy, math copy, JSON Explorer copy path/value/expanded text, AI prompt copy, table/diagram copy), use `window.spMotion.flashCopied(button)` (`window.spFlashCopied`) to morph the clicked button label to `✓ Copiado` / `✓ Copied` for `1200ms`. Store original HTML in a `WeakMap` (never `dataset.origHtml` inside `#liveSheetEditor` so `tab.html` stays clean), call `resetCopyFlash(document)` inside `applyLanguage()` and `resetCopyFlash(dialog)` on `openJsonExplorer`/`closeJsonExplorer` to prevent stale label races, and trigger flash inside async clipboard success branches only.
- **Spatial continuity (FLIP):**
  - Sliding active-tab top indicator (`.sp-tab-active-bar`) inside `#tabsStrip` on click / `Ctrl+Tab` using `getBoundingClientRect()` delta + WAAPI.
  - Smooth insert/remove/reorder transitions in `#tabsStrip`, `#trashListContainer`, `#personalWordList`, `#noteIgnoredWordList`, and `#globalSearchResults` using Simple Pad's own zero-dependency WAAPI FLIP helper in `src/js/motion.js` (no vendored third-party animation library).
- **Subtle widget feedback:** One-shot reveal (`opacity` + tiny `translateY(4px)`) on newly inserted/cloned widgets (`/tabla`, `/diagrama`, `/js`, `/matematica`, JSON paste) — never on `renderAll()` — and SVG `stroke-dashoffset` draw-in on newly added/pasted diagram connectors.

## 5. Verification Checklist

Before committing any UX/UI or motion change:

1. Run `node --check` on every modified `.js` and `.cjs` file.
2. Run the official test suites (`npm test` on Electron or the local Chromium CDP runner for renderer suites), confirming:
   - `external === []` in `tests/interface.cjs`.
   - Zero `pageerror`s and no broken `display`/`z-index`/`font-size`/`font-weight` assertions.
   - Clean behavior under `prefers-reduced-motion: reduce`.
   - Note: `document.styleSheets[...].cssRules` throws `SecurityError` under `file://` in Chromium; inspect `src/styles/motion.css` via `fs.readFileSync` in the Node.js section of `tests/interface.cjs` and verify live styles with `getComputedStyle`.
3. Verify `git status` keeps temporary scripts/screenshots outside the repository.
4. When releasing or validating packaging, confirm `tests/verify-installed-asar.cjs` passes on Windows CI (`release.yml`).
