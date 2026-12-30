# Simple Pad

A lightweight, 100% offline technical notepad (`v1.3.7`). It combines the speed of classic Notepad with interactive blocks for diagrams, tables, syntax-highlighted code, JSON inspection, and scientific notation (Math, Physics, and Chemistry).

- **Try online (no installation required):** https://mateocasella.github.io/simple-pad/
- **Download for Windows (`.exe` Installer / Portable):** https://github.com/MateoCasella/simple-pad/releases/latest

## Key Features

- **Sharp Modern Interface & Dark Mode**:
  - Productivity-focused design using **Saira** and **Share Tech Mono** fonts, unified menus and dialogs, **Dark Mode** (`Alt+T`), instant zero-flash loading splash screen on both Web and Windows Desktop, frameless desktop window controls, draggable header, centered restored window geometry, persisted window size/position/maximized state across sessions, and 100% offline GPU-composited transitions (`src/styles/motion.css`, `src/js/motion.js`) with directional menus, zero-dependency WAAPI FLIP sliding tab indicator and dynamic lists, *in-place* `✓ Copied` feedback, SVG connector draw-in, and full `prefers-reduced-motion: reduce` support.
- **Quick inline commands (`/`) and mentions (`@`)**:
  - Full-line formatting (`/grande`, `/mediano`, `/chico`, `/titulo`, `/subtitulo`, `/texto`, `/negrita`, `/cursiva`, `/subrayado`, `/tachado`, `/resaltado`, plus English aliases `/large`, `/medium`, `/small`, `/title`, `/subtitle`, `/text`, `/bold`, `/italic`, `/underline`, `/strike`, `/highlight`).
  - Interactive components (`/tabla` / `/table`, `/diagrama` / `/diagram`, `/matematica` / `/math`, `/fisica` / `/physics`, `/quimica` / `/chemistry`, `/js`, `/py`, `/c`, `/sql`, `/html`, `/json`) and date/time (`/hoy` / `/today`, `/hora` / `/time`, `/fecha` / `/date`).
  - Clickable mentions to other open tabs via `@tab_name`.
- **JSON Formatting, Nested JSON Explorer & Error Locator**:
  - Pasting valid JSON onto an empty line automatically detects and formats it with 2-space indentation while preserving arbitrary-precision numbers, key order, and whitespace inside string values.
  - **Explore JSON** (`Explorar JSON`) renders a collapsible tree that parses **JSON-inside-JSON strings** (e.g., serialized payloads inside log fields), lets you search fields/values, copy exact `$.path` expressions or raw JSON values, and open an indented **Expanded Text** view without altering the underlying string on disk.
  - Syntax errors report exact **line and column** and jump the cursor directly to the offending token; invalid drafts do not overwrite the last valid file on disk.
- **Science Blocks (Math, Physics, and Chemistry)**:
  - Shared engine supporting nested fractions, roots, limits, integrals, summations, matrices, vectors (`\vec{F}`), formulas and ions (`\ce{H2SO4}`, `\ce{SO4^2-}`), chemical equilibrium (`\rightleftharpoons`), isotopes (`\iso{14}{6}{C}`), autocomplete with `\`, preview-only toggle, and a copyable reference guide via `?`.
- **Built-in Diagram Canvas & Interactive Tables**:
  - Supports **live spellcheck and autocorrect** across the sheet, table cells, and diagram shapes, and resizes shapes with internal rich-text formatting, free text, directional/cardinal connectors (`→`, `↔`, `—`), and editable tables with keyboard navigation (`Tab` / `Alt+Arrows`).
- **File Sync Status, Version History, Security & Multi-Window Persistence**:
  - File-linked tabs display a pending-changes indicator dot and show the last saved timestamp (or unverified disk state for restored sessions) in the status bar, backed by atomic disk writes in Electron. Opening `.txt`, `.md`, `.html`, or `.json` files via OS *"Open with"* or command-line arguments launches directly into the app (forwarding paths to an active single instance). Unedited copies of the same file follow newer saves across tabs and windows, while edited copies prompt before overwriting newer disk writes.
  - **Hardened offline runtime:** Strict `Content-Security-Policy`, Electron renderer `sandbox: true` with navigation/popup/permission guards, IPC sender validation, persistent authorized-path allowlist for silent file saves, single-descriptor `20 MB` read enforcement with UTF-16LE/BE & UTF-8 BOM decoding, symlink-safe canonical write serialization, ReDoS-guarded local regex search, strict HTML/CSS/widget sanitization, pane-isolated split-view diagrams, least-privilege release workflow, and silent uninstaller (`/S`) exit-code propagation with `QuietUninstallString`.
  - **Local Version History** (`File → Version History`, powered by `IndexedDB`): keeps up to 20 snapshots per note for 30 days (16 MiB shared limit) with manual snapshots and non-destructive **Restore as copy** into a new unlinked tab.
  - Concurrent multi-window session merging (including live preference sync) and persistent 15-day Recycle Bin.
- **3-Mode Spellcheck & Custom Dictionary**:
  - Switch between **Disabled**, **Suggest only** (underlined hints), and **Correct while typing** (`Format → Spellcheck & autocorrect`, undoable with `Ctrl+Z`), with expanded Spanish accent/`ñ` autocorrection across the sheet, table cells, and diagram shapes; toggle red spelling underlines globally (`Format → Spelling underlines`), ignore words per note (`Ignore in this note`), and manage a personal dictionary via right-click (`Add to my dictionary`) or the settings dialog.
- **Clean Export & Import**:
  - **Markdown (`.md`)** is the default base format for new notes and quick save (`Ctrl+S` / `Alt+S`). Plain text `.txt`, `.html`, full `.json` session backup (opening ordinary JSON files with a `tabs` key as notes instead of hijacking the session), clean PDF (`@media print` with fallback sheet stylesheet), **Copy for AI (Markdown)** with provider-aware token estimator, and bidirectional `.md` that reconstructs headings, formatting, custom list styles (`circle`, `square`, `dash`, `alpha`, `roman`), interactive `@tab` mentions, intentional blank lines, formatted table cells, code, science blocks, and **exact canvas coordinates / rich shape markup** via native Mermaid `%%` comments (guarding opens against binary files and files over 20 MB).
- **Productivity**: bilingual UI (Spanish / English) with non-colliding `Alt` menu mnemonics and `Alt+=` / `Alt+-` zoom shortcuts, comfortable tab management (`Ctrl+T`/`Ctrl+N`/`Alt+N`, `Ctrl+W`/`Ctrl+F4`/`Alt+W`, `Ctrl+Shift+T`/`Alt+Shift+W` reopen closed tab, `Ctrl+Tab`/`Ctrl+Shift+Tab` cycle tabs, middle-click close, wheel horizontal scroll, duplicate/close-others/close-right context actions, quiet no-toast open/close), split view (`Alt+D`) with active-pane widget editing and formatting-preserving uppercase/lowercase conversion, local (`Ctrl+F`) and global (`Ctrl+Shift+F`) search with regex support, and note-based word autocomplete.

## Installation and Usage

### 1. Web Version (No Installation)
Open https://mateocasella.github.io/simple-pad/ directly in your browser (you can install it as a desktop app from your browser's menu: *Install page as app*).

### 2. Windows Installer & Portable (`.exe`)
Download `Simple-Pad-1.3.7-Setup-x64.exe` or the portable `.exe` from [GitHub Releases](https://github.com/MateoCasella/simple-pad/releases/latest) (automatically tested and built with GitHub Actions).

### 3. Run, Test, or Build from Source (`npm`)
Requires [Node.js](https://nodejs.org/) installed:

```bash
git clone https://github.com/MateoCasella/simple-pad.git
cd simple-pad
npm ci
npm run check          # Static syntax, version sync, offline CSP & ASAR hygiene checks
npm run test:headless  # Run the 12 single-window suites in headless Chromium CDP
npm start              # Open Simple Pad in Electron
npm test               # Run the 13 automated Electron test suites
```

To build the Windows installer or portable `.exe` locally on Windows x64 (requires .NET Framework 4.5+ compiler for `npm run build`):

```bash
npm run build           # Outputs dist/Simple-Pad-1.3.7-Setup-x64.exe
npm run build:portable  # Outputs portable .exe via electron-builder
```

## Project Structure

```text
simple-pad/
├── .github/
│   └── workflows/
│       ├── ci.yml
│       └── release.yml
├── assets/
│   ├── icon.ico
│   ├── icon.png
│   └── icon.svg
├── electron/
│   ├── main.js
│   ├── preload.js
│   ├── spelling.js
│   └── window-state.js
├── scripts/
│   ├── check.cjs
│   ├── build-windows.cjs
│   └── windows-installer/
├── src/
│   ├── styles/
│   │   ├── base.css
│   │   ├── motion.css
│   │   ├── tailwind.css
│   │   ├── theme-modern.css
│   │   └── versions.css
│   └── js/
│       ├── state.js
│       ├── motion.js
│       ├── i18n.js
│       ├── file-status.js
│       ├── versions.js
│       ├── json.js
│       ├── json-errors.js
│       ├── json-explorer.js
│       ├── diagram.js
│       ├── table-code.js
│       ├── science.js
│       ├── spelling.js
│       ├── tabs-trash.js
│       ├── editor.js
│       ├── io-markdown.js
│       └── ui-search.js
├── tests/
│   ├── run.cjs
│   ├── headless.cjs
│   ├── electron.cjs
│   └── ...
├── index.html
├── package.json
├── package-lock.json
├── .gitignore
├── LICENSE
└── README.md
```

## License

Distributed under the **MIT** License. See [LICENSE](LICENSE) for more information.
