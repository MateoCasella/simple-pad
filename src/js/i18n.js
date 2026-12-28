    // ==========================================
    // BILINGUAL INTERFACE ENGINE (ES / EN)
    // ==========================================
    const I18N_TEXT_MAP = {
      en: {
        'Historial de versiones': 'Version history',
        'No se pudo guardar la sesión en este dispositivo.': 'The session could not be saved on this device.',
        'Descargar copia de las notas': 'Download a copy of your notes',
        // Top menus (innerHTML for mnemonic underline preservation)
        'Archivo': '<u>F</u>ile',
        'Acerca de Simple Pad': 'About Simple Pad',
        'Versión': 'Version',
        'Cerrar': 'Close',
        'Edición': '<u>E</u>dit',
        'Formato': 'Fo<u>r</u>mat',
        'Ver': '<u>V</u>iew',

        // Menu Archivo
        'Nueva pestaña': 'New tab',
        'Abrir archivo (.txt, .md)...': 'Open file (.txt, .md)...',
        'Abrir archivo (.md, .txt)...': 'Open file (.md, .txt)...',
        'Guardar solo texto (.TXT)': 'Save plain text (.TXT)',
        'Guardar con formato (.MD)': 'Save formatted (.MD)',
        'Exportar como PDF limpio...': 'Export clean PDF...',
        'Guardar con formato (.HTML)': 'Save formatted (.HTML)',
        'Exportar HTML (.HTML)': 'Export HTML (.HTML)',
        'Exportar sesión de pestañas (.JSON)': 'Export tab session (.JSON)',
        'Respaldo completo (.JSON)': 'Full backup (.JSON)',
        'Papelera (.txt borrados)': 'Recycle Bin (deleted notes)',
        'Papelera (notas borradas)': 'Recycle Bin (deleted notes)',
        'Papelera de reciclaje': 'Recycle Bin',
        'Borrar / Cerrar pestaña': 'Delete / Close tab',
        'Cerrar pestaña actual': 'Close current tab',
        '15 días': '15 days',

        // Menu Edicion
        'Deshacer': 'Undo',
        'Rehacer': 'Redo',
        'Cortar': 'Cut',
        'Copiar': 'Copy',
        'Seleccionar todo': 'Select all',
        'Buscar y reemplazar': 'Find & replace',
        'Buscar en todas las pestañas': 'Search all tabs',

        // Menu Formato
        'Ajuste de línea (Word Wrap)': 'Word Wrap',
        'Ajuste de línea': 'Word wrap',
        'Autocompletado de palabras': 'Word autocomplete',
        'Autocorrector ortográfico': 'Spellcheck & autocorrect',
        'Subrayados de corrección': 'Spelling underlines',
        'Convertir selección a MAYÚSCULAS': 'Convert selection to UPPERCASE',
        'Convertir selección a minúsculas': 'Convert selection to lowercase',
        'Convertir a MAYÚSCULAS': 'Convert to UPPERCASE',
        'Convertir a minúsculas': 'Convert to lowercase',
        'Idioma': 'Language',

        // Menu Ver
        'Acercar zoom': 'Zoom in',
        'Alejar zoom': 'Zoom out',
        'Restablecer zoom (100%)': 'Reset zoom (100%)',
        'Barra de estado': 'Status bar',
        'Vista dividida': 'Split view',
        'Modo oscuro': 'Dark mode',
        'Atajos de teclado': 'Keyboard shortcuts',
        'Comandos en línea': 'Inline commands',
        'Notación de ciencias': 'Science notation',

        // Formatting & Insert dropdowns
        'Tamaño': 'Size',
        'Grande': 'Large',
        'Mediano': 'Medium',
        'Chico': 'Small',
        'Estilo': 'Style',
        'Negrita': 'Bold',
        'Cursiva': 'Italic',
        'Subrayado': 'Underline',
        'Tachado': 'Strikethrough',
        'Viñetas': 'Bullets',
        'Círculos': 'Circles',
        'Cuadradas': 'Squares',
        'Guiones': 'Dashes',
        'Numeradas': 'Numbered',
        'Alfabéticas': 'Alphabetic',
        'Romanas': 'Roman',
        'Componentes': 'Components',
        'Tabla': 'Table',
        'Pizarra de diagramas': 'Diagram board',
        'Ciencias': 'Sciences',
        'Bloque de matemática': 'Math block',
        'Bloque de física': 'Physics block',
        'Bloque de química': 'Chemistry block',
        'Bloque de código': 'Code block',

        // Find & Replace & Context Menus & Split / Rename
        'Resaltar palabra': 'Highlight match',
        'Resaltado múltiple': 'Multi-highlight',
        'Reemplazar': 'Replace',
        'Todos': 'All',
        'Renombrar pestaña': 'Rename tab',
        'Renombrar Pestaña': 'Rename Tab',
        'Cancelar': 'Cancel',
        'Guardar': 'Save',
        'Derecha:': 'Right:',
        'Nueva pestaña al lado': 'New tab to the right',
        'Duplicar pestaña': 'Duplicate tab',
        'Reabrir pestaña cerrada': 'Reopen closed tab',
        'Reabrir última pestaña cerrada': 'Reopen last closed tab',
        'Cerrar otras pestañas': 'Close other tabs',
        'Cerrar pestañas a la derecha': 'Close tabs to the right',
        'Siguiente / anterior pestaña': 'Next / previous tab',
        'Abrir en vista dividida': 'Open in split view',
        'Enviar a Papelera (15 días)': 'Send to Recycle Bin (15 days)',
        'Cerrar pestaña': 'Close tab',

        // Modals
        'Comandos de notación científica': 'Science notation commands',
        'Todas': 'All',
        'Matemática': 'Math',
        'Física': 'Physics',
        'Química': 'Chemistry',
        'Hacé clic en copiar para pegar el comando en tu bloque': 'Click copy to paste the command into your block',
        // Exact View menu items
        'Acercar zoom (+10%)': 'Zoom in (+10%)',
        'Alejar zoom (-10%)': 'Zoom out (-10%)',
        'Restaurar zoom predeterminado': 'Reset default zoom',
        'Barra de estado inferior': 'Bottom status bar',
        '/ y @': '/ & @',

        // Token calculator popover
        'Tokens estimados': 'Estimated tokens',
        'En selección': 'In selection',
        'Compañía:': 'Provider:',
        'Palabras': 'Words',
        'Caracteres': 'Characters',
        'Car/tok': 'Char/tok',
        'Selección actual': 'Current selection',

        // Recycle Bin modal
        'Vaciar papelera': 'Empty Recycle Bin',
        'Restaurar': 'Restore',
        'Restaurar todo': 'Restore all',
        'Eliminar': 'Delete',
        'Nombre': 'Name',
        'Fecha de eliminación': 'Date deleted',
        'Vence en': 'Expires in',
        'Retención automática: 15 días': 'Auto-retention: 15 days',
        'La papelera está vacía': 'Recycle Bin is empty',

        // Global search & Shortcuts modal
        'Escribí para buscar en tus pestañas abiertas': 'Type to search across your open tabs',
        'Clic en un resultado para saltar al archivo': 'Click a result to jump to the file',
        'Guía de comandos de teclado': 'Keyboard shortcuts guide',
        'Guía de atajos de teclado': 'Keyboard shortcuts guide',
        'Pestañas y archivos': 'Tabs & files',
        'Nueva pestaña (.txt)': 'New tab (.txt)',
        'Nueva pestaña (.md)': 'New tab (.md)',
        'Abrir archivo local (.txt, .md, .json)': 'Open local file (.txt, .md, .json)',
        'Abrir archivo local (.md, .txt, .json)': 'Open local file (.md, .txt, .json)',
        'Guardar pestaña actual como .TXT': 'Save current tab as .TXT',
        'Guardar pestaña actual como .MD': 'Save current tab as .MD',
        'Cerrar pestaña (envía a Papelera 15 días)': 'Close tab (sends to 15-day Recycle Bin)',
        'Búsqueda y vista': 'Search & view',
        'Buscar en la hoja actual': 'Find in current sheet',
        'Buscar y reemplazar en la hoja actual': 'Find & replace in current sheet',
        'Alternar vista dividida (Split View)': 'Toggle split view',
        'Alternar modo oscuro / claro': 'Toggle dark / light mode',
        'Edición, formato y pizarra de diagramas': 'Editing, formatting & diagram board',
        'Negrita / Cursiva / Subrayado en texto o figuras': 'Bold / Italic / Underline in text or shapes',
        'Subnivel / subir nivel en listas (1. → a. → i.)': 'Indent / outdent list levels (1. → a. → i.)',
        'Copiar / Cortar / Pegar (texto, figuras, tablas o pizarra)': 'Copy / Cut / Paste (text, shapes, tables or board)',
        'Deshacer / Rehacer': 'Undo / Redo',
        'Eliminar figura, conexión o pizarra seleccionada': 'Delete selected shape, connector or board',
        'Supr / Backspace': 'Del / Backspace',
        'Cerrar buscador, menú o ventana activa': 'Close search, menu or active modal',
        'Dentro de tablas': 'Inside tables',
        'Saltar a celda siguiente / anterior (crea fila al final)': 'Move to next / previous cell (adds row at end)',
        'Agregar / eliminar fila': 'Add / delete row',
        'Agregar / eliminar columna': 'Add / delete column',
        'Solo vista': 'Preview',
        'Editar': 'Edit',
        'Símbolos': 'Symbols',
        'Copiar para IA (Markdown)': 'Copy for AI (Markdown)',

        // JSON explorer, popups, tooltips & aria-labels (BUG-68)
        'Explorar JSON': 'Explore JSON',
        'Árbol': 'Tree',
        'Texto expandido': 'Expanded text',
        'Expandir todo': 'Expand all',
        'Plegar todo': 'Collapse all',
        'Copiar valor': 'Copy value',
        'Copiar ruta': 'Copy path',
        'Copiar JSON expandido': 'Copy expanded JSON',
        'Buscar un campo': 'Find a field',
        'Árbol JSON': 'JSON tree',
        'Coincidencia anterior': 'Previous match',
        'Coincidencia siguiente': 'Next match',
        'Selección para copiar': 'Selection to copy',
        'Autocompletar': 'Autocomplete',
        'Insertar (/)': 'Insert (/)',
        'Coincidir mayúsculas y minúsculas (Aa)': 'Match case (Aa)',
        'Usar Expresiones Regulares (.*)': 'Use Regular Expressions (.*)',
        'Anterior (Shift+Enter)': 'Previous (Shift+Enter)',
        'Anterior': 'Previous',
        'Siguiente (Enter)': 'Next (Enter)',
        'Siguiente': 'Next',
        'Opciones de resaltado': 'Highlight options',
        'Reemplazar (Ctrl+H)': 'Replace (Ctrl+H)',
        'Mostrar u ocultar reemplazo': 'Toggle replace row',
        'Cerrar (Esc)': 'Close (Esc)',
        'Cerrar buscador': 'Close find bar',
        'Reemplazar coincidencia actual': 'Replace current match',
        'Reemplazar todas las coincidencias': 'Replace all matches',
        'Formato de texto': 'Text formatting',
        'Tipos de lista': 'List types',
        'Resaltar en amarillo': 'Highlight in yellow',
        'Insertar tabla, pizarra o bloque de código': 'Insert table, diagram board or code block',
        'Insertar componente': 'Insert component',
        'Archivo en vista dividida': 'File in split view',
        'Cerrar vista dividida': 'Close split view',
        'Calculadora de tokens de la nota actual': 'Token calculator for current note',
        'Clic para alternar Ajuste de línea': 'Click to toggle Word Wrap',
        'Clic para restaurar Zoom a 100%': 'Click to reset Zoom to 100%',
        'Cerrar papelera': 'Close Recycle Bin',
        'Clic para seleccionar · Doble clic para restaurar': 'Click to select · Double-click to restore',
        'Nueva pestaña (Ctrl+T · Alt+N)': 'New tab (Ctrl+T · Alt+N)',
        'Minimizar': 'Minimize',
        'Maximizar': 'Maximize',
        'Buscar en Papelera': 'Search Recycle Bin'
      }
    };

    // Build reverse map (EN -> ES) so switching back to Spanish restores exact original labels
    const I18N_REVERSE_ES = {};
    Object.keys(I18N_TEXT_MAP.en).forEach(esKey => {
      const enVal = I18N_TEXT_MAP.en[esKey].replace(/<[^>]+>/g, '');
      if (!I18N_REVERSE_ES[enVal]) I18N_REVERSE_ES[enVal] = esKey;
    });

    function t(esStr, enStr) {
      return appState.lang === 'en' ? (enStr || esStr) : esStr;
    }

    function applyLanguage(langCode, silent = false) {
      const lang = langCode === 'en' ? 'en' : 'es';
      if (window.spMotion && typeof window.spMotion.resetCopyFlash === 'function') {
        window.spMotion.resetCopyFlash(document);
      }
      appState.lang = lang;
      document.documentElement.lang = lang;
      document.querySelectorAll('.code-widget [data-json-action]').forEach(button => {
        button.textContent = jsonActionLabel(button.dataset.jsonAction);
      });
      refreshSpellingPreferences();
      if (typeof syncDesktopWindowControls === 'function') syncDesktopWindowControls();

      // Update checkmarks in Formato -> Idioma
      const chkEs = document.getElementById('checkLangEs');
      const chkEn = document.getElementById('checkLangEn');
      if (chkEs) chkEs.textContent = lang === 'es' ? '✓' : '';
      if (chkEn) chkEn.textContent = lang === 'en' ? '✓' : '';

      // Translate top menu triggers (Archivo / Edición / Formato / Ver)
      const topTriggers = [
        { sel: 'button[onclick="toggleMenu(\'menuArchivo\')"]', es: '<u>A</u>rchivo', en: '<u>F</u>ile' },
        { sel: 'button[onclick="toggleMenu(\'menuEdicion\')"]', es: '<u>E</u>dición', en: '<u>E</u>dit' },
        { sel: 'button[onclick="toggleMenu(\'menuFormato\')"]', es: '<u>F</u>ormato', en: 'Fo<u>r</u>mat' },
        { sel: 'button[onclick="toggleMenu(\'menuVer\')"]',     es: '<u>V</u>er',     en: '<u>V</u>iew' },
        { sel: 'button[onclick="toggleMenu(\'menuAyuda\')"]',   es: 'Ayuda',          en: 'Help' }
      ];
      topTriggers.forEach(item => {
        const el = document.querySelector(item.sel);
        if (el) el.innerHTML = lang === 'en' ? item.en : item.es;
      });

      // Translate all static labels inside menus, dropdowns, context menus & modals
      const containers = [
        '#menuArchivo', '#menuEdicion', '#menuFormato', '#menuVer', '#menuAyuda', '#aboutDialog', '#sessionSaveWarning',
        '#menuTextFormats', '#menuListTypes', '#menuInsertWidgets',
        '#menuFindHighlight', '#tabContextMenu', '#splitPaneContainer > div:first-child', '#renameTabModal', '#scienceCommandsModal',
        '#tokenCalculatorPopover', '#findReplaceBar', '#trashModal', '#globalSearchModal', '#shortcutsGuideModal',
        '#jsonReadingDialog', '#wordAutocompletePopup', '#commandPalettePopup', '#spellingSettings'
      ];
      containers.forEach(sel => {
        const root = document.querySelector(sel);
        if (!root) return;
        root.querySelectorAll('span, div, button, th, label, kbd, h2, h3, p').forEach(el => {
          if (el.closest('#liveSheetEditor, #splitSheetEditor, [contenteditable="true"], .code-widget, .table-widget, .diagram-widget, .math-widget')) return;
          // Only leaf text elements (no child elements)
          if (el.children.length > 0) return;
          const raw = (el.textContent || '').trim();
          if (!raw) return;
          if (!el.dataset.i18nEs) {
            if (I18N_TEXT_MAP.en[raw]) {
              el.dataset.i18nEs = raw;
            } else if (I18N_REVERSE_ES[raw]) {
              el.dataset.i18nEs = I18N_REVERSE_ES[raw];
            }
          }
          if (el.dataset.i18nEs) {
            const esBase = el.dataset.i18nEs;
            el.textContent = lang === 'en'
              ? (I18N_TEXT_MAP.en[esBase] || esBase).replace(/<[^>]+>/g, '')
              : esBase;
          }
        });
      });

      // Translate title, aria-label and placeholder attributes across chrome/modals
      const attrSpecs = [
        ['title', 'i18nTitleEs'],
        ['aria-label', 'i18nAriaEs'],
        ['placeholder', 'i18nPlaceholderEs']
      ];
      document.body.querySelectorAll('[title], [aria-label], [placeholder]').forEach(el => {
        if (el.closest('#liveSheetEditor, #splitSheetEditor, #tabsStrip, #desktopMaximizeBtn, .win-ctrl-min, .win-ctrl-close')) return;
        for (const [attr, dataKey] of attrSpecs) {
          const val = el.getAttribute(attr);
          if (!val) continue;
          if (!el.dataset[dataKey]) {
            if (I18N_TEXT_MAP.en[val]) el.dataset[dataKey] = val;
            else if (I18N_REVERSE_ES[val]) el.dataset[dataKey] = I18N_REVERSE_ES[val];
          }
          const esBase = el.dataset[dataKey];
          if (esBase) {
            el.setAttribute(attr, lang === 'en' ? (I18N_TEXT_MAP.en[esBase] || esBase).replace(/<[^>]+>/g, '') : esBase);
          }
        }
      });

      // Translate placeholders
      for (const edId of ['liveSheetEditor', 'splitSheetEditor']) {
        const ed = document.getElementById(edId);
        if (ed) ed.setAttribute('data-placeholder', lang === 'en' ? 'Write your notes here...' : 'Escribí acá tus notas...');
      }
      const renameInput = document.getElementById('renameTabInput');
      if (renameInput) renameInput.placeholder = lang === 'en' ? 'File name (e.g. notes.md)' : 'Nombre del archivo (ej. notas.md)';
      const findInput = document.getElementById('findInput');
      if (findInput) findInput.placeholder = lang === 'en' ? 'Find...' : 'Buscar...';
      const replaceInput = document.getElementById('replaceInput');
      if (replaceInput) replaceInput.placeholder = lang === 'en' ? 'Replace...' : 'Reemplazar...';
      const globalInput = document.getElementById('globalSearchInput');
      if (globalInput) globalInput.placeholder = lang === 'en' ? 'Search across all open tabs...' : 'Buscar en todas las pestañas abiertas...';
      const trashInput = document.getElementById('trashSearchInput');
      if (trashInput) trashInput.placeholder = lang === 'en' ? 'Search Recycle Bin...' : 'Buscar en la Papelera...';

      // Translate status bar wrap label & metrics
      if (typeof updateCursorMetrics === 'function') updateCursorMetrics();
      if (typeof applyVisualPreferences === 'function') applyVisualPreferences();
      const wrapStatus = document.getElementById('statusWrapLabel') || document.getElementById('statusWordWrap');
      if (wrapStatus) {
        wrapStatus.textContent = lang === 'en'
          ? `Word wrap: ${appState.wordWrap ? 'On' : 'Off'}`
          : `Ajuste de línea: ${appState.wordWrap ? 'Sí' : 'No'}`;
      }
      if (typeof renderTabsStrip === 'function') renderTabsStrip();
      const newTabBtn = document.getElementById('newTabBtn');
      if (newTabBtn) {
        newTabBtn.title = lang === 'en' ? 'New tab (Ctrl+T · Alt+N)' : 'Nueva pestaña (Ctrl+T · Alt+N)';
        newTabBtn.setAttribute('aria-label', lang === 'en' ? 'New tab' : 'Nueva pestaña');
      }
      renderInlineCommandsDocs();
      if (typeof mountAllMathWidgetsInEditor === 'function') {
        mountAllMathWidgetsInEditor(document.getElementById('liveSheetEditor'));
        mountAllMathWidgetsInEditor(document.getElementById('splitSheetEditor'));
      }
      if (typeof renderTrashList === 'function') renderTrashList();
      window.simplePadDesktop?.syncUiPrefs?.({ darkMode: Boolean(appState.darkMode), lang });

      saveTabsToStorage();
      if (!silent) {
        showToast(lang === 'en' ? 'Language: English' : 'Idioma: Español');
      }
    }

    function setLanguage(langCode) {
      applyLanguage(langCode, false);
    }


    function renderInlineCommandsDocs() {
      const sec = document.getElementById('inlineCommandsSection');
      if (!sec) return;
      const isEn = appState.lang === 'en';
      const pair = (es, en) => isEn ? `${en} · ${es}` : `${es} · ${en}`;
      const rows = [
        { desc: isEn ? 'Text sizes' : 'Tamaños de texto',
          cmds: isEn ? '/large · /medium · /small (/grande · /mediano · /chico)' : '/grande · /mediano · /chico (/large · /medium · /small)' },
        { desc: isEn ? 'Heading & body aliases' : 'Alias de título, subtítulo y texto',
          cmds: isEn ? '/title · /subtitle · /text (/titulo · /subtitulo · /texto)' : '/titulo · /subtitulo · /texto (/title · /subtitle · /text)' },
        { desc: isEn ? 'Full-line text formatting' : 'Formato a toda la línea actual',
          cmds: isEn ? '/bold · /italic · /underline · /strike · /highlight (/negrita · /cursiva · /subrayado · /tachado · /resaltado)' : '/negrita · /cursiva · /subrayado · /tachado · /resaltado (/bold · /italic · /underline · /strike · /highlight)' },
        { desc: isEn ? 'Bulleted or numbered list' : 'Lista con viñetas o numerada',
          cmds: isEn ? '/list · /numbered (/lista · /numerada)' : '/lista · /numerada (/list · /numbered)' },
        { desc: isEn ? 'Insert current date, time or timestamp' : 'Insertar fecha actual, hora o timestamp',
          cmds: isEn ? '/today · /time · /date (/hoy · /hora · /fecha)' : '/hoy · /hora · /fecha (/today · /time · /date)' },
        { desc: isEn ? 'Insert interactive table' : 'Insertar tabla interactiva',
          cmds: pair('/tabla', '/table') },
        { desc: isEn ? 'Insert diagram board' : 'Insertar pizarra de diagramas',
          cmds: pair('/diagrama', '/diagram') },
        { desc: isEn ? 'Insert Math, Physics or Chemistry block' : 'Insertar bloque de matemática, física o química',
          cmds: isEn ? '/math · /physics · /chemistry (/matematica · /fisica · /quimica)' : '/matematica · /fisica · /quimica (/math · /physics · /chemistry)' },
        { desc: isEn ? 'Insert syntax-highlighted code block' : 'Insertar bloque de código por lenguaje',
          cmds: '/js · /py · /c · /sql · /html · /json' },
        { desc: isEn ? 'Insert clickable link to another open tab' : 'Insertar enlace clickeable a otra pestaña abierta',
          cmds: isEn ? '@file_name' : '@nombre_archivo' }
      ];
      const title = isEn ? 'Inline commands (/ and @)' : 'Comandos en línea (/ y @)';
      const rowsHtml = rows.map(r =>
        `<div class="px-3 py-1.5 flex items-center justify-between gap-2"><span class="text-slate-700 dark:text-zinc-200">${escapeHtml(r.desc)}</span><kbd class="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 font-mono text-[10.5px] text-right">${escapeHtml(r.cmds)}</kbd></div>`
      ).join('');
      sec.innerHTML = `<div class="text-[10.5px] font-semibold uppercase tracking-wider text-slate-400 dark:text-zinc-500 mb-1.5">${title}</div><div class="divide-y divide-slate-100 dark:divide-zinc-800/70 border border-slate-200 dark:border-zinc-800 rounded-md">${rowsHtml}</div>`;
    }
