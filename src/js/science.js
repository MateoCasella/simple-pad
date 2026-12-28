// ==========================================
    // 4. MATH WIDGET (UNIVERSITY EQUATIONS, DERIVATIONS & NOTATION)
    // ==========================================
    const SCIENCE_ICONS_SVG = {
      math: '<svg class="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M18 5H6l7 7-7 7h12"></path></svg>',
      physics: '<svg class="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="1.8" fill="currentColor"></circle><ellipse cx="12" cy="12" rx="9" ry="3.8" transform="rotate(30 12 12)"></ellipse><ellipse cx="12" cy="12" rx="9" ry="3.8" transform="rotate(-30 12 12)"></ellipse><ellipse cx="12" cy="12" rx="9" ry="3.8" transform="rotate(90 12 12)"></ellipse></svg>',
      chemistry: '<svg class="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M9 3h6"></path><path d="M10 3v6.2L4.6 18.4A2 2 0 0 0 6.3 21h11.4a2 2 0 0 0 1.7-2.6L14 9.2V3"></path><path d="M7.5 15h9"></path></svg>'
    };

    const SCIENCE_DISCIPLINES = {
      math: {
        name: 'Matemática', nameEn: 'Math',
        iconSvg: SCIENCE_ICONS_SVG.math,
        placeholder: 'Escribí ecuaciones paso a paso (usá // para comentar un paso)...',
        defaultExpr: '',
        quickSyms: [
          { lbl: 'a/b', desc: 'Fracción',        val: '\\frac{a}{b}' },
          { lbl: '√x',  desc: 'Raíz cuadrada',   val: '\\sqrt{x}' },
          { lbl: 'ⁿ√x', desc: 'Raíz enésima',    val: '\\sqrt[3]{x}' },
          { lbl: 'xⁿ',  desc: 'Superíndice',     val: '^{n}' },
          { lbl: 'xᵢ',  desc: 'Subíndice',       val: '_{i}' },
          { lbl: '∑',   desc: 'Sumatoria',       val: '\\sum_{i=1}^{n}' },
          { lbl: '∏',   desc: 'Productoria',     val: '\\prod_{i=1}^{n}' },
          { lbl: '∫',   desc: 'Integral',        val: '\\int_{a}^{b}' },
          { lbl: 'lim', desc: 'Límite',          val: '\\lim_{x \\to 0}' },
          { lbl: '∂',   desc: 'Derivada parcial',val: '\\partial' },
          { lbl: '∀',   desc: 'Para todo',       val: '\\forall' },
          { lbl: '∃',   desc: 'Existe',          val: '\\exists' },
          { lbl: '∈',   desc: 'Pertenece',       val: '\\in' },
          { lbl: '⇒',   desc: 'Implica',         val: '\\Rightarrow' },
          { lbl: '⇔',   desc: 'Si y solo si',    val: '\\iff' },
          { lbl: 'ℝ',   desc: 'Reales',          val: '\\mathbb{R}' },
          { lbl: 'π',   desc: 'Pi',              val: '\\pi' },
          { lbl: '∞',   desc: 'Infinito',        val: '\\infty' },
          { lbl: '[M]', desc: 'Matriz 2×2',      val: '\\matrix{a, b; c, d}' }
        ]
      },
      physics: {
        name: 'Física', nameEn: 'Physics',
        iconSvg: SCIENCE_ICONS_SVG.physics,
        placeholder: 'Escribí fórmulas de física, vectores (\\vec{F}) y pasos con // ...',
        defaultExpr: '',
        quickSyms: [
          { lbl: 'v⃗',   desc: 'Vector',           val: '\\vec{F}' },
          { lbl: 'î',   desc: 'Versor unitario',  val: '\\hat{i}' },
          { lbl: 'v̄',   desc: 'Valor medio',      val: '\\bar{v}' },
          { lbl: 'ẋ',   desc: 'Derivada temporal',val: '\\dot{x}' },
          { lbl: 'ẍ',   desc: '2da deriv. temp.', val: '\\ddot{x}' },
          { lbl: 'a/b', desc: 'Fracción',         val: '\\frac{a}{b}' },
          { lbl: '√x',  desc: 'Raíz cuadrada',    val: '\\sqrt{x}' },
          { lbl: 'Δ',   desc: 'Variación (Delta)',val: '\\Delta' },
          { lbl: '∑',   desc: 'Sumatoria',        val: '\\sum' },
          { lbl: '∫',   desc: 'Integral',         val: '\\int_{a}^{b}' },
          { lbl: '∇',   desc: 'Nabla / gradiente',val: '\\nabla' },
          { lbl: '°',   desc: 'Grados',           val: '\\deg' },
          { lbl: '°C',  desc: 'Grados Celsius',   val: '\\degC' },
          { lbl: 'Ω',   desc: 'Ohm (resistencia)',val: '\\Omega' },
          { lbl: 'μ',   desc: 'Mu (coef./micro)', val: '\\mu' },
          { lbl: 'ω',   desc: 'Vel. angular',     val: '\\omega' },
          { lbl: 'θ',   desc: 'Ángulo Theta',     val: '\\theta' },
          { lbl: 'ℏ',   desc: 'Planck reducida',  val: '\\hbar' },
          { lbl: '∝',   desc: 'Proporcional a',   val: '\\propto' }
        ]
      },
      chemistry: {
        name: 'Química', nameEn: 'Chemistry',
        iconSvg: SCIENCE_ICONS_SVG.chemistry,
        placeholder: 'Escribí reacciones químicas con \\ce{H2O}, \\rightleftharpoons, \\xrightarrow{\\Delta}...',
        defaultExpr: '',
        quickSyms: [
          { lbl: 'H₂O', desc: 'Fórmula química',   val: '\\ce{H2O}' },
          { lbl: 'SO₄²⁻',desc: 'Ion / carga',      val: '\\ce{SO4^2-}' },
          { lbl: '→',   desc: 'Reacción',          val: '\\to' },
          { lbl: '⇌',   desc: 'Equilibrio',        val: '\\rightleftharpoons' },
          { lbl: '→Δ',  desc: 'Flecha con calor',  val: '\\xrightarrow{\\Delta}' },
          { lbl: '⇌k',  desc: 'Equilibrio k₁/k₂',  val: '\\xrightleftharpoons{k_1}{k_2}' },
          { lbl: '↑',   desc: 'Gas desprendido',   val: '\\uparrow' },
          { lbl: '↓',   desc: 'Precipitado',       val: '\\downarrow' },
          { lbl: 'X⁺',  desc: 'Catión',            val: '^{+}' },
          { lbl: 'X⁻',  desc: 'Anión',             val: '^{-}' },
          { lbl: 'ᵃZ',  desc: 'Isótopo / núclido', val: '\\iso{14}{6}{C}' },
          { lbl: '°C',  desc: 'Temperatura °C',    val: '\\degC' },
          { lbl: 'ΔH',  desc: 'Entalpía',          val: '\\Delta H' },
          { lbl: 'a/b', desc: 'Fracción',          val: '\\frac{a}{b}' },
          { lbl: '═',   desc: 'Enlace doble',      val: '\\bond{=}' },
          { lbl: '≡',   desc: 'Enlace triple',     val: '\\bond{#}' }
        ]
      }
    };

    const SCIENCE_COMMANDS_DOCS = {
      math: [
        { desc: 'Fracciones (soporta anidadas)', cmd: '\\frac{a}{b}' },
        { desc: 'Raíz cuadrada', cmd: '\\sqrt{x}' },
        { desc: 'Raíz enésima', cmd: '\\sqrt[3]{x}' },
        { desc: 'Potencia / superíndice', cmd: 'x^{n+1}' },
        { desc: 'Subíndice', cmd: 'x_{i}' },
        { desc: 'Límite', cmd: '\\lim_{x \\to 0}' },
        { desc: 'Integral definida', cmd: '\\int_{a}^{b}' },
        { desc: 'Sumatoria', cmd: '\\sum_{i=1}^{n}' },
        { desc: 'Productoria', cmd: '\\prod_{i=1}^{n}' },
        { desc: 'Matriz (coma = col, ; = fila)', cmd: '\\matrix{a, b; c, d}' },
        { desc: 'Derivada parcial', cmd: '\\partial' },
        { desc: 'Conjunto de reales (R, N, Z, Q, C)', cmd: '\\mathbb{R}' },
        { desc: 'Cuantificadores y pertenencia', cmd: '\\forall x \\in \\mathbb{R}' },
        { desc: 'Implicación', cmd: '\\Rightarrow' },
        { desc: 'Si y solo si', cmd: '\\iff' },
        { desc: 'Anotación de paso (al final de la línea)', cmd: '// paso' }
      ],
      physics: [
        { desc: 'Vector con flecha superior', cmd: '\\vec{F}' },
        { desc: 'Versor unitario (i, j, k)', cmd: '\\hat{i}' },
        { desc: 'Valor medio / barra superior', cmd: '\\bar{v}' },
        { desc: 'Primera derivada temporal', cmd: '\\dot{x}' },
        { desc: 'Segunda derivada temporal', cmd: '\\ddot{x}' },
        { desc: 'Operador nabla / gradiente', cmd: '\\nabla' },
        { desc: 'Variación (Delta)', cmd: '\\Delta' },
        { desc: 'Grados angulares', cmd: '\\deg' },
        { desc: 'Grados Celsius', cmd: '\\degC' },
        { desc: 'Resistencia eléctrica (Ohm)', cmd: '\\Omega' },
        { desc: 'Constante de Planck reducida', cmd: '\\hbar' },
        { desc: 'Ångström', cmd: '\\angstrom' },
        { desc: 'Proporcionalidad directa', cmd: '\\propto' },
        { desc: 'Perpendicular', cmd: '\\perp' },
        { desc: 'Ángulo', cmd: '\\angle' }
      ],
      chemistry: [
        { desc: 'Fórmula química (subíndices automáticos)', cmd: '\\ce{H2SO4}' },
        { desc: 'Ecuación con estados de agregación', cmd: '\\ce{2 H2O(l)}' },
        { desc: 'Anión / catión con carga', cmd: '\\ce{SO4^2-}' },
        { desc: 'Flecha de reacción', cmd: '\\to' },
        { desc: 'Equilibrio químico reversible', cmd: '\\rightleftharpoons' },
        { desc: 'Flecha con calor o catalizador', cmd: '\\xrightarrow{\\Delta}' },
        { desc: 'Equilibrio con constantes k₁ / k₂', cmd: '\\xrightleftharpoons{k_1}{k_2}' },
        { desc: 'Desprendimiento de gas', cmd: '\\uparrow' },
        { desc: 'Formación de precipitado', cmd: '\\downarrow' },
        { desc: 'Isótopo / núclido (masa y Z)', cmd: '\\iso{14}{6}{C}' },
        { desc: 'Enlace doble', cmd: '\\bond{=}' },
        { desc: 'Enlace triple', cmd: '\\bond{#}' }
      ]
    };

    function closeAllWidgetDropdowns(exceptEl) {
      document.querySelectorAll('.widget-dropdown-menu, .math-dropdown-menu').forEach(m => {
        if (m !== exceptEl) {
          m.classList.add('hidden');
          const btn = m.closest('.widget-dropdown-wrap')?.querySelector('.widget-dropdown-btn');
          if (btn) {
            btn.classList.remove('is-open');
            btn.setAttribute('aria-expanded', 'false');
          }
        }
      });
    }
    const closeAllMathDropdowns = closeAllWidgetDropdowns;

    function toggleWidgetDropdown(menuId, button) {
      const wrap = button?.closest?.('.widget-dropdown-wrap');
      if (wrap && typeof selectEditingPane === 'function') selectEditingPane(Boolean(wrap.closest('#splitSheetEditor')));
      const menu = wrap?.querySelector('.widget-dropdown-menu, [id="' + CSS.escape(menuId) + '"]') ||
        getActiveEditor()?.querySelector('#' + CSS.escape(menuId)) || document.getElementById(menuId);
      if (!menu) return;
      const willOpen = menu.classList.contains('hidden');
      closeAllWidgetDropdowns(menu);
      menu.classList.toggle('hidden', !willOpen);
      const triggerBtn = button || menu.closest('.widget-dropdown-wrap')?.querySelector('.widget-dropdown-btn');
      if (triggerBtn) {
        triggerBtn.classList.toggle('is-open', willOpen);
        triggerBtn.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
      }
    }
    const toggleMathDropdown = toggleWidgetDropdown;

    // ==========================================
    // SCIENCE FORMULA AUTOCOMPLETE (\command)
    // ==========================================
    const SCIENCE_AUTOCOMPLETE_CATALOG = [
      // Math
      { cmd: '\\frac{a}{b}', lbl: 'a/b', desc: 'Fracción', group: 'math' },
      { cmd: '\\sqrt{x}', lbl: '√x', desc: 'Raíz cuadrada', group: 'math' },
      { cmd: '\\sqrt[3]{x}', lbl: '³√x', desc: 'Raíz enésima', group: 'math' },
      { cmd: '\\lim_{x \\to 0}', lbl: 'lim', desc: 'Límite', group: 'math' },
      { cmd: '\\int_{a}^{b}', lbl: '∫', desc: 'Integral definida', group: 'math' },
      { cmd: '\\sum_{i=1}^{n}', lbl: '∑', desc: 'Sumatoria', group: 'math' },
      { cmd: '\\prod_{i=1}^{n}', lbl: '∏', desc: 'Productoria', group: 'math' },
      { cmd: '\\matrix{a, b; c, d}', lbl: '[M]', desc: 'Matriz 2×2', group: 'math' },
      { cmd: '\\partial', lbl: '∂', desc: 'Derivada parcial', group: 'math' },
      { cmd: '\\mathbb{R}', lbl: 'ℝ', desc: 'Reales', group: 'math' },
      { cmd: '\\mathbb{N}', lbl: 'ℕ', desc: 'Naturales', group: 'math' },
      { cmd: '\\mathbb{Z}', lbl: 'ℤ', desc: 'Enteros', group: 'math' },
      { cmd: '\\mathbb{Q}', lbl: 'ℚ', desc: 'Racionales', group: 'math' },
      { cmd: '\\mathbb{C}', lbl: 'ℂ', desc: 'Complejos', group: 'math' },
      { cmd: '\\forall', lbl: '∀', desc: 'Para todo', group: 'math' },
      { cmd: '\\exists', lbl: '∃', desc: 'Existe', group: 'math' },
      { cmd: '\\in', lbl: '∈', desc: 'Pertenece', group: 'math' },
      { cmd: '\\notin', lbl: '∉', desc: 'No pertenece', group: 'math' },
      { cmd: '\\Rightarrow', lbl: '⇒', desc: 'Implica', group: 'math' },
      { cmd: '\\iff', lbl: '⇔', desc: 'Si y solo si', group: 'math' },
      { cmd: '\\to', lbl: '→', desc: 'Flecha / tiende a', group: 'math' },
      { cmd: '\\infty', lbl: '∞', desc: 'Infinito', group: 'math' },
      { cmd: '\\leq', lbl: '≤', desc: 'Menor o igual', group: 'math' },
      { cmd: '\\geq', lbl: '≥', desc: 'Mayor o igual', group: 'math' },
      { cmd: '\\neq', lbl: '≠', desc: 'Distinto', group: 'math' },
      { cmd: '\\approx', lbl: '≈', desc: 'Aproximado', group: 'math' },
      { cmd: '\\pm', lbl: '±', desc: 'Más menos', group: 'math' },
      { cmd: '\\cdot', lbl: '·', desc: 'Producto punto', group: 'math' },
      { cmd: '\\times', lbl: '×', desc: 'Producto cruz', group: 'math' },
      // Physics
      { cmd: '\\vec{F}', lbl: 'F⃗', desc: 'Vector', group: 'physics' },
      { cmd: '\\hat{i}', lbl: 'î', desc: 'Versor unitario', group: 'physics' },
      { cmd: '\\bar{v}', lbl: 'v̄', desc: 'Valor medio', group: 'physics' },
      { cmd: '\\dot{x}', lbl: 'ẋ', desc: 'Derivada temporal', group: 'physics' },
      { cmd: '\\ddot{x}', lbl: 'ẍ', desc: '2da deriv. temporal', group: 'physics' },
      { cmd: '\\nabla', lbl: '∇', desc: 'Nabla / gradiente', group: 'physics' },
      { cmd: '\\Delta', lbl: 'Δ', desc: 'Variación (Delta)', group: 'physics' },
      { cmd: '\\deg', lbl: '°', desc: 'Grados', group: 'physics' },
      { cmd: '\\degC', lbl: '°C', desc: 'Grados Celsius', group: 'physics' },
      { cmd: '\\Omega', lbl: 'Ω', desc: 'Ohm', group: 'physics' },
      { cmd: '\\hbar', lbl: 'ℏ', desc: 'Planck reducida', group: 'physics' },
      { cmd: '\\angstrom', lbl: 'Å', desc: 'Ångström', group: 'physics' },
      { cmd: '\\propto', lbl: '∝', desc: 'Proporcional a', group: 'physics' },
      { cmd: '\\perp', lbl: '⊥', desc: 'Perpendicular', group: 'physics' },
      { cmd: '\\parallel', lbl: '∥', desc: 'Paralelo', group: 'physics' },
      { cmd: '\\angle', lbl: '∠', desc: 'Ángulo', group: 'physics' },
      // Chemistry
      { cmd: '\\ce{H2O}', lbl: 'H₂O', desc: 'Fórmula química', group: 'chemistry' },
      { cmd: '\\rightleftharpoons', lbl: '⇌', desc: 'Equilibrio reversible', group: 'chemistry' },
      { cmd: '\\xrightarrow{\\Delta}', lbl: '⟶Δ', desc: 'Flecha con calor/cat.', group: 'chemistry' },
      { cmd: '\\xrightleftharpoons{k_1}{k_2}', lbl: '⇌k', desc: 'Equilibrio k₁/k₂', group: 'chemistry' },
      { cmd: '\\uparrow', lbl: '↑', desc: 'Gas desprendido', group: 'chemistry' },
      { cmd: '\\downarrow', lbl: '↓', desc: 'Precipitado', group: 'chemistry' },
      { cmd: '\\iso{14}{6}{C}', lbl: '¹⁴₆C', desc: 'Isótopo / núclido', group: 'chemistry' },
      { cmd: '\\bond{=}', lbl: '═', desc: 'Enlace doble', group: 'chemistry' },
      { cmd: '\\bond{#}', lbl: '≡', desc: 'Enlace triple', group: 'chemistry' },
      // Greek
      { cmd: '\\alpha', lbl: 'α', desc: 'Alfa', group: 'math' },
      { cmd: '\\beta', lbl: 'β', desc: 'Beta', group: 'math' },
      { cmd: '\\gamma', lbl: 'γ', desc: 'Gamma', group: 'math' },
      { cmd: '\\theta', lbl: 'θ', desc: 'Theta', group: 'physics' },
      { cmd: '\\lambda', lbl: 'λ', desc: 'Lambda', group: 'physics' },
      { cmd: '\\mu', lbl: 'μ', desc: 'Mu', group: 'physics' },
      { cmd: '\\pi', lbl: 'π', desc: 'Pi', group: 'math' },
      { cmd: '\\omega', lbl: 'ω', desc: 'Omega minúscula', group: 'physics' },
      { cmd: '\\sigma', lbl: 'σ', desc: 'Sigma', group: 'math' },
      { cmd: '\\phi', lbl: 'φ', desc: 'Phi', group: 'physics' }
    ];

    let sciAcState = { open: false, mathId: null, textarea: null, startIdx: 0, items: [], selectedIdx: 0 };

    let sciAcBlurTimer = null;

    function cancelCloseScienceAutocomplete() {
      if (sciAcBlurTimer !== null) {
        clearTimeout(sciAcBlurTimer);
        sciAcBlurTimer = null;
      }
    }

    function scheduleCloseScienceAutocomplete() {
      cancelCloseScienceAutocomplete();
      sciAcBlurTimer = setTimeout(() => {
        sciAcBlurTimer = null;
        closeScienceAutocomplete();
      }, 140);
    }

    function closeScienceAutocomplete() {
      cancelCloseScienceAutocomplete();
      const pop = document.getElementById('scienceAutocompletePopup');
      if (pop) pop.classList.add('hidden');
      sciAcState.open = false;
      sciAcState.items = [];
    }

    function updateScienceAutocomplete(mathId, textareaEl) {
      cancelCloseScienceAutocomplete();
      if (!textareaEl || !textareaEl.isConnected) return closeScienceAutocomplete();
      const pos = textareaEl.selectionStart ?? 0;
      const before = textareaEl.value.slice(0, pos);
      const match = before.match(/\\([A-Za-z]*)$/);
      if (!match) return closeScienceAutocomplete();

      const query = match[1].toLowerCase();
      if (!isValidSafeId(mathId)) return closeScienceAutocomplete();
      const widget = textareaEl.closest('.math-widget') || getActiveEditor()?.querySelector(`.math-widget[data-math-id="${mathId}"]`);
      const mode = widget ? parseMathWidgetState(widget).mode : 'math';

      const matches = SCIENCE_AUTOCOMPLETE_CATALOG.filter(item => {
        const cleanCmd = item.cmd.slice(1).toLowerCase();
        return cleanCmd.startsWith(query) || item.desc.toLowerCase().includes(query);
      }).sort((a, b) => {
        const aMode = a.group === mode ? 0 : 1;
        const bMode = b.group === mode ? 0 : 1;
        if (aMode !== bMode) return aMode - bMode;
        const aStarts = a.cmd.slice(1).toLowerCase().startsWith(query) ? 0 : 1;
        const bStarts = b.cmd.slice(1).toLowerCase().startsWith(query) ? 0 : 1;
        return aStarts - bStarts;
      }).slice(0, 8);

      if (matches.length === 0) return closeScienceAutocomplete();

      sciAcState = {
        open: true,
        mathId,
        textarea: textareaEl,
        startIdx: pos - match[0].length,
        items: matches,
        selectedIdx: 0
      };
      renderScienceAutocompletePopup();
    }

    function renderScienceAutocompletePopup() {
      const pop = document.getElementById('scienceAutocompletePopup');
      if (!pop || !sciAcState.open || !sciAcState.textarea) return;
      const rect = sciAcState.textarea.getBoundingClientRect();

      pop.innerHTML = sciAcState.items.map((item, idx) => {
        const isSel = idx === sciAcState.selectedIdx;
        return `<button type="button" onmousedown="event.preventDefault(); event.stopPropagation(); acceptScienceAutocomplete(${idx});" class="sci-ac-item w-full px-2.5 py-1 text-left flex items-center justify-between gap-2 transition ${isSel ? 'is-selected bg-slate-200 dark:bg-zinc-700 text-slate-900 dark:text-white font-semibold' : 'text-slate-700 dark:text-zinc-200 hover:bg-slate-100 dark:hover:bg-zinc-800'}">
          <span class="flex items-center gap-2 min-w-0">
            <span class="w-7 text-center font-serif text-xs shrink-0">${item.lbl}</span>
            <code class="text-[10.5px] font-mono truncate">${escapeHtml(item.cmd)}</code>
          </span>
          <span class="text-[10px] font-sans opacity-70 shrink-0">${escapeHtml(item.desc)}</span>
        </button>`;
      }).join('');
      pop.style.visibility = 'hidden';
      pop.classList.remove('hidden');
      const popW = pop.offsetWidth || 280;
      const popH = pop.offsetHeight || 220;
      const left = Math.max(8, Math.min(rect.left + 14, window.innerWidth - popW - 8));
      let top = rect.bottom + 4;
      let flipped = false;
      if (top + popH > window.innerHeight - 8 && rect.top - popH - 4 >= 8) {
        top = rect.top - popH - 4;
        flipped = true;
      } else {
        top = Math.max(8, Math.min(top, window.innerHeight - popH - 8));
      }
      pop.dataset.placement = flipped ? 'above' : 'below';
      pop.style.left = Math.round(left) + 'px';
      pop.style.top = Math.round(top) + 'px';
      pop.style.visibility = '';
    }

    function acceptScienceAutocomplete(idx) {
      if (!sciAcState.open || !sciAcState.textarea || !sciAcState.textarea.isConnected) return closeScienceAutocomplete();
      const item = sciAcState.items[idx ?? sciAcState.selectedIdx];
      if (!item) return closeScienceAutocomplete();

      const ta = sciAcState.textarea;
      const endPos = ta.selectionStart ?? ta.value.length;
      if (sciAcState.startIdx < 0 || endPos < sciAcState.startIdx || !/^\\[A-Za-z]*$/.test(ta.value.slice(sciAcState.startIdx, endPos))) {
        return closeScienceAutocomplete();
      }
      const before = ta.value.slice(0, sciAcState.startIdx);
      const after = ta.value.slice(endPos);
      ta.value = before + item.cmd + after;

      // Smart cursor placement inside first {...} placeholder if present
      const braceOpen = item.cmd.indexOf('{');
      const braceClose = item.cmd.indexOf('}', braceOpen + 1);
      ta.focus();
      if (braceOpen !== -1 && braceClose > braceOpen + 1) {
        ta.setSelectionRange(sciAcState.startIdx + braceOpen + 1, sciAcState.startIdx + braceClose);
      } else {
        const caret = sciAcState.startIdx + item.cmd.length;
        ta.setSelectionRange(caret, caret);
      }

      const mathId = sciAcState.mathId;
      closeScienceAutocomplete();
      handleMathWidgetInput(mathId, ta);
    }

    function handleMathTextareaKeydown(ev, mathId, textareaEl) {
      if (sciAcState.open && sciAcState.textarea === textareaEl) {
        if (ev.key === 'ArrowDown') {
          ev.preventDefault(); ev.stopPropagation();
          sciAcState.selectedIdx = (sciAcState.selectedIdx + 1) % sciAcState.items.length;
          renderScienceAutocompletePopup();
          return;
        }
        if (ev.key === 'ArrowUp') {
          ev.preventDefault(); ev.stopPropagation();
          sciAcState.selectedIdx = (sciAcState.selectedIdx - 1 + sciAcState.items.length) % sciAcState.items.length;
          renderScienceAutocompletePopup();
          return;
        }
        if (ev.key === 'Tab' || ev.key === 'Enter') {
          ev.preventDefault(); ev.stopPropagation();
          acceptScienceAutocomplete(sciAcState.selectedIdx);
          return;
        }
        if (ev.key === 'Escape') {
          ev.preventDefault(); ev.stopPropagation();
          closeScienceAutocomplete();
          return;
        }
      }
    }

    function openScienceCommandsModal(filterMode = 'all') {
      closeAllMenus();
      closeAllMathDropdowns();
      const modal = document.getElementById('scienceCommandsModal');
      if (!modal) return;
      renderScienceCommandsModal(filterMode);
      modal.classList.remove('hidden');
    }

    function closeScienceCommandsModal() {
      const modal = document.getElementById('scienceCommandsModal');
      if (modal) modal.classList.add('hidden');
    }

    function copyScienceCommand(cmdStr, btnEl) {
      Promise.resolve(writeTextToSystemClipboard(cmdStr)).then(() => {
        flashCopyButton(btnEl, '<span class="text-[10px] font-bold">✓</span>', 900);
        showToast(t('Comando copiado: ', 'Command copied: ') + cmdStr);
      }, () => {
        showToast(t('No se pudo copiar al portapapeles', 'Could not copy to clipboard'));
      });
    }

    function renderScienceCommandsModal(filterMode = 'all') {
      const body = document.getElementById('scienceCommandsBody');
      if (!body) return;
      document.querySelectorAll('#scienceCommandsModal .sci-tab-btn').forEach(btn => {
        const active = btn.getAttribute('data-sci-tab') === filterMode;
        btn.classList.toggle('bg-slate-200', active);
        btn.classList.toggle('dark:bg-zinc-700', active);
        btn.classList.toggle('font-semibold', active);
        btn.classList.toggle('is-active', active);
      });

      const sections = filterMode === 'all' ? ['math', 'physics', 'chemistry'] : [filterMode];
      body.innerHTML = sections.map(key => {
        const cfg = SCIENCE_DISCIPLINES[key];
        const rows = (SCIENCE_COMMANDS_DOCS[key] || []).map(item => {
          const safeCmd = item.cmd.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
          return `
            <div class="px-3 py-1.5 flex items-center justify-between gap-2 hover:bg-slate-50 dark:hover:bg-zinc-800/40">
              <span class="text-slate-700 dark:text-zinc-200">${escapeHtml(item.desc)}</span>
              <div class="flex items-center gap-1.5 shrink-0">
                <code class="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 font-mono text-[10.5px] text-slate-700 dark:text-zinc-200">${escapeHtml(item.cmd)}</code>
                <button type="button" onclick="copyScienceCommand('${safeCmd}', this)" title="Copiar comando para pegar" aria-label="Copiar ${escapeHtml(item.cmd)}" class="sci-copy-btn w-6 h-6 rounded border border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:bg-slate-100 dark:hover:bg-zinc-800 text-slate-600 dark:text-zinc-300 flex items-center justify-center transition">
                  <svg class="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path></svg>
                </button>
              </div>
            </div>`;
        }).join('');
        return `
          <div>
            <div class="flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400 mb-1.5">
              ${cfg.iconSvg}
              <span>${appState.lang === 'en' ? cfg.nameEn : cfg.name}</span>
            </div>
            <div class="divide-y divide-slate-100 dark:divide-zinc-800/70 border border-slate-200 dark:border-zinc-800 rounded-md">${rows}</div>
          </div>`;
      }).join('');
    }

    function parseMathWidgetState(widget) {
      try {
        const raw = widget.getAttribute('data-state');
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && typeof parsed.expr === 'string') {
            const mode = SCIENCE_DISCIPLINES[parsed.mode] ? parsed.mode : 'math';
            return { expr: parsed.expr, mode, previewOnly: Boolean(parsed.previewOnly) };
          }
        }
      } catch (e) {}
      return { expr: '', mode: 'math', previewOnly: false };
    }

    function saveMathWidgetState(widget, stateObj) {
      widget.setAttribute('data-state', JSON.stringify(stateObj));
      const editor = getActiveEditor();
      const tab = getActiveTab();
      if (editor && tab) {
        tab.html = editor.innerHTML;
        if (typeof scheduleSaveTabsToStorage === 'function') scheduleSaveTabsToStorage();
        else saveTabsToStorage();
      }
    }

    function readBalancedGroup(source, start, open = '{', close = '}') {
      if (source[start] !== open) return null;
      let depth = 1;
      for (let i = start + 1; i < source.length; i++) {
        if (source[i] === open) depth++;
        else if (source[i] === close && --depth === 0) {
          return { text: source.slice(start + 1, i), end: i + 1 };
        }
      }
      return null;
    }

    function splitAtDepthZero(str, sep) {
      const parts = [];
      let depth = 0, last = 0;
      for (let i = 0; i < str.length; i++) {
        if (str[i] === '{') depth++;
        else if (str[i] === '}') depth = Math.max(0, depth - 1);
        else if (depth === 0 && str[i] === sep) {
          parts.push(str.slice(last, i));
          last = i + 1;
        }
      }
      parts.push(str.slice(last));
      return parts;
    }

    function replaceBalancedCmd(source, cmdRegex, argCount, buildFn) {
      let current = source;
      for (let pass = 0; pass < 12; pass++) {
        let out = '', consumed = 0, changed = false;
        cmdRegex.lastIndex = 0;
        for (const match of current.matchAll(cmdRegex)) {
          if (match.index < consumed) continue;
          let pos = match.index + match[0].length;
          const args = [];
          let valid = true;
          for (let a = 0; a < argCount; a++) {
            const g = readBalancedGroup(current, pos, '{', '}');
            if (!g) { valid = false; break; }
            args.push(g.text);
            pos = g.end;
          }
          if (!valid) continue;
          out += current.slice(consumed, match.index) + buildFn(args, match);
          consumed = pos;
          changed = true;
        }
        if (!changed) break;
        current = out + current.slice(consumed);
      }
      return current;
    }

    function formatChemicalFormulaHtml(raw) {
      let c = raw;
      const tokens = [];
      const stash = html => {
        const idx = tokens.length;
        tokens.push(html);
        return `\uE000${idx}\uE001`;
      };
      c = c.replace(/&lt;=&gt;/g, ' ⇌ ').replace(/-&gt;/g, ' → ');
      c = replaceBalancedCmd(c, /\^(?=\{)/g, 1, ([sup]) => stash(`<sup>${sup}</sup>`));
      c = replaceBalancedCmd(c, /_(?=\{)/g, 1, ([sub]) => stash(`<sub>${sub}</sub>`));
      c = c.replace(/\^(\d+[+\-]?|[+\-])/g, (_, sup) => stash(`<sup>${sup}</sup>`));
      c = c.replace(/_(\d+|[A-Za-z])/g, (_, sub) => stash(`<sub>${sub}</sub>`));
      c = c.replace(/([A-Za-z\)\]\uE001])([+\-])(?=\s|$|[+→⇌])/g, (_, prev, chg) => `${prev}${stash(`<sup>${chg}</sup>`)}`);
      c = c.replace(/([A-Za-z\)\]])(\d+)/g, (_, prev, num) => `${prev}${stash(`<sub>${num}</sub>`)}`);
      c = c.replace(/\uE000(\d+)\uE001/g, (_, idx) => tokens[Number(idx)] || '');
      return `<span class="math-ce">${c}</span>`;
    }

    const MAX_MATH_NESTING = 32;

    // Match complete groups so a root can contain a fraction, or vice versa.
    function renderFractionsAndRoots(source, depth = 0) {
      if (depth > MAX_MATH_NESTING) return source;
      let out = '', consumed = 0;
      const commands = /\\(frac|sqrt)(?=[{[])/g;
      for (const match of source.matchAll(commands)) {
        if (match.index < consumed) continue;
        let start = match.index + match[0].length;
        const index = match[1] === 'sqrt' ? readBalancedGroup(source, start, '[', ']') : null;
        const first = readBalancedGroup(source, index ? index.end : start, '{', '}');
        if (!first) continue;
        const second = match[1] === 'frac' ? readBalancedGroup(source, first.end, '{', '}') : null;
        if (match[1] === 'frac' && !second) continue;
        out += source.slice(consumed, match.index);
        const a = renderFractionsAndRoots(first.text, depth + 1);
        if (second) {
          out += '<span class="math-frac"><span class="math-frac-num">' + a + '</span><span class="math-frac-den">' +
            renderFractionsAndRoots(second.text, depth + 1) + '</span></span>';
        } else {
          const degree = index ? '<sup style="font-size:.65em">' + renderFractionsAndRoots(index.text, depth + 1) + '</sup>' : '';
          out += '<span class="math-sqrt">' + degree + '√<span class="math-sqrt-body">' + a + '</span></span>';
        }
        consumed = second ? second.end : first.end;
      }
      return out + source.slice(consumed);
    }

    function findMathCommentIndex(source) {
      let depth = 0;
      for (let i = 0; i < source.length - 1; i++) {
        const ch = source[i];
        if (ch === '\\') { i++; continue; }
        if (ch === '{') depth++;
        else if (ch === '}') depth = Math.max(0, depth - 1);
        else if (depth === 0 && ch === '/' && source[i + 1] === '/') return i;
      }
      return -1;
    }

    function renderBigOperators(source) {
      let out = '', consumed = 0;
      const ops = /\\(sum|prod|int)(?=[_^])/g;
      for (const match of source.matchAll(ops)) {
        if (match.index < consumed) continue;
        let pos = match.index + match[0].length;
        let sub = null, sup = null;
        if (source[pos] === '_' && source[pos + 1] === '{') {
          const g1 = readBalancedGroup(source, pos + 1, '{', '}');
          if (g1) {
            sub = g1.text;
            pos = g1.end;
            if (source[pos] === '^' && source[pos + 1] === '{') {
              const g2 = readBalancedGroup(source, pos + 1, '{', '}');
              if (g2) { sup = g2.text; pos = g2.end; }
            }
          }
        } else if (source[pos] === '^' && source[pos + 1] === '{') {
          const g1 = readBalancedGroup(source, pos + 1, '{', '}');
          if (g1) {
            sup = g1.text;
            pos = g1.end;
            if (source[pos] === '_' && source[pos + 1] === '{') {
              const g2 = readBalancedGroup(source, pos + 1, '{', '}');
              if (g2) { sub = g2.text; pos = g2.end; }
            }
          }
        }
        if (sub === null && sup === null) continue;
        const sym = match[1] === 'sum' ? '∑' : (match[1] === 'prod' ? '∏' : '∫');
        out += source.slice(consumed, match.index);
        out += `<span class="math-bigop">${sup !== null ? `<span class="math-bigop-sup">${sup}</span>` : ''}<span class="math-bigop-sym">${sym}</span>${sub !== null ? `<span class="math-bigop-sub">${sub}</span>` : ''}</span>`;
        consumed = pos;
      }
      return out + source.slice(consumed);
    }

    function formatMathExpressionHtml(rawLine, mode = 'math') {
      try {
        let s = escapeHtml((rawLine || '').trim());
        if (!s) return '<span class="text-slate-400 text-xs font-mono">Escribí una ecuación o desarrollo...</span>';

        let annotation = '';
        const commentIdx = findMathCommentIndex(s);
        if (commentIdx !== -1) {
          annotation = s.slice(commentIdx + 2).trim();
          s = s.slice(0, commentIdx).trim();
        }

        // Matrices first at depth 0 so commas/semicolons in inner expressions stay intact.
        s = replaceBalancedCmd(s, /\\matrix(?=\{)/g, 1, ([body]) => {
          const rows = splitAtDepthZero(body, ';').map(r => splitAtDepthZero(r, ',').map(c => c.trim()));
          const cols = Math.max(1, ...rows.map(r => r.length));
          const cells = rows.flatMap(r => {
            const padded = [...r];
            while (padded.length < cols) padded.push('');
            return padded.map(c => `<span>${c}</span>`);
          }).join('');
          return `<span class="math-matrix"><span class="math-matrix-grid" style="grid-template-columns: repeat(${cols}, auto);">${cells}</span></span>`;
        });

        // Chemical formulas: \ce{...} (protected from later math symbol/subscript passes)
        const ceTokens = [];
        s = replaceBalancedCmd(s, /\\ce(?=\{)/g, 1, ([body]) => {
          const idx = ceTokens.length;
          ceTokens.push(formatChemicalFormulaHtml(body));
          return `\uE010${idx}\uE011`;
        });

        // Isotopes / nuclides: \iso{A}{Z}{X}
        s = replaceBalancedCmd(s, /\\iso(?=\{)/g, 3, ([a, z, x]) =>
          `<span class="math-iso"><span class="math-iso-nums"><span>${a}</span><span>${z}</span></span><span>${x}</span></span>`
        );

        // Stacked reaction arrows: \xrightarrow{top} and \xrightleftharpoons{top}{bot}
        s = replaceBalancedCmd(s, /\\xrightleftharpoons(?=\{)/g, 2, ([top, bot]) =>
          `<span class="math-rxn-arrow"><span class="math-rxn-top">${top}</span><span class="math-rxn-sym">⇌</span><span class="math-rxn-bot">${bot}</span></span>`
        );
        s = replaceBalancedCmd(s, /\\xrightarrow(?=\{)/g, 1, ([top]) =>
          `<span class="math-rxn-arrow"><span class="math-rxn-top">${top}</span><span class="math-rxn-sym">⟶</span></span>`
        );

        // Chemical bonds: \bond{-}, \bond{=}, \bond{#}
        s = s.replace(/\\bond\{([\-=#])\}/g, (_, b) => b === '=' ? '═' : (b === '#' ? '≡' : '—'));

        // Physics accents: \vec{F}, \hat{i}, \bar{v}, \overline{x}, \dot{x}, \ddot{x}
        s = replaceBalancedCmd(s, /\\(vec|hat|bar|overline|ddot|dot)(?=\{)/g, 1, ([body], m) => {
          const cmd = m[1];
          if (cmd === 'vec') return `<span class="math-vec">${body}</span>`;
          if (cmd === 'hat') return `<span class="math-hat">${body}</span>`;
          if (cmd === 'ddot') return `<span class="math-dot" data-dot="¨">${body}</span>`;
          if (cmd === 'dot') return `<span class="math-dot" data-dot="·">${body}</span>`;
          return `<span class="math-bar">${body}</span>`;
        });

        s = renderFractionsAndRoots(s, 0);

        // Stacked big operators: \sum_{a}^{b}, \prod_{a}^{b}, \int_{a}^{b}, \lim_{a}
        s = renderBigOperators(s);
        s = replaceBalancedCmd(s, /\\lim_(?=\{)/g, 1, ([sub]) =>
          `<span class="math-bigop"><span class="math-lim-sym">lim</span><span class="math-bigop-sub">${sub}</span></span>`
        );

        // Blackboard bold sets: \mathbb{R}, \mathbb{N}, \mathbb{Z}, \mathbb{Q}, \mathbb{C}
        s = s.replace(/\\mathbb\{([RNZQC])\}/g, (_, ch) => ({ R: 'ℝ', N: 'ℕ', Z: 'ℤ', Q: 'ℚ', C: 'ℂ' }[ch] || ch));

        // Standard math, physics & chemistry symbols (word-boundary guarded to avoid prefix corruption)
        const symMap = [
          [/\\rightleftharpoons(?![A-Za-z])/g, '⇌'],
          [/&lt;=&gt;/g, mode === 'chemistry' ? '⇌' : '⇔'],
          [/\\iff(?![A-Za-z])/g, '⇔'],
          [/\\uparrow(?![A-Za-z])/g, '↑'], [/\\downarrow(?![A-Za-z])/g, '↓'],
          [/\\degC(?![A-Za-z])/g, '°C'], [/\\deg(?![A-Za-z])/g, '°'], [/\\angstrom(?![A-Za-z])/g, 'Å'], [/\\hbar(?![A-Za-z])/g, 'ℏ'],
          [/\\ohm(?![A-Za-z])/g, 'Ω'], [/\\propto(?![A-Za-z])/g, '∝'], [/\\perp(?![A-Za-z])/g, '⊥'], [/\\parallel(?![A-Za-z])/g, '∥'], [/\\angle(?![A-Za-z])/g, '∠'],
          [/\\sum(?![A-Za-z])/g, '∑'], [/\\prod(?![A-Za-z])/g, '∏'], [/\\int(?![A-Za-z])/g, '∫'], [/\\oint(?![A-Za-z])/g, '∮'],
          [/\\partial(?![A-Za-z])/g, '∂'], [/\\nabla(?![A-Za-z])/g, '∇'], [/\\infty(?![A-Za-z])/g, '∞'], [/\\pm(?![A-Za-z])/g, '±'], [/\\mp(?![A-Za-z])/g, '∓'],
          [/\\times(?![A-Za-z])/g, '×'], [/\\cdot(?![A-Za-z])/g, '·'], [/\\div(?![A-Za-z])/g, '÷'],
          [/\\leq(?![A-Za-z])|&lt;=/g, '≤'], [/\\geq(?![A-Za-z])|&gt;=/g, '≥'], [/\\neq(?![A-Za-z])|(?<![=!])!=(?!=)/g, '≠'], [/\\approx(?![A-Za-z])/g, '≈'], [/\\equiv(?![A-Za-z])/g, '≡'], [/\\sim(?![A-Za-z])/g, '∼'],
          [/\\Rightarrow(?![A-Za-z])|\\implies(?![A-Za-z])|=&gt;/g, '⇒'], [/\\Leftarrow(?![A-Za-z])/g, '⇐'], [/\\to(?![A-Za-z])|-&gt;/g, '→'],
          [/\\forall(?![A-Za-z])/g, '∀'], [/\\exists(?![A-Za-z])/g, '∃'], [/\\notin(?![A-Za-z])/g, '∉'], [/\\in(?![A-Za-z])/g, '∈'],
          [/\\subseteq(?![A-Za-z])/g, '⊆'], [/\\subset(?![A-Za-z])/g, '⊂'], [/\\cup(?![A-Za-z])/g, '∪'], [/\\cap(?![A-Za-z])/g, '∩'], [/\\emptyset(?![A-Za-z])/g, '∅'],
          [/\\land(?![A-Za-z])/g, '∧'], [/\\lor(?![A-Za-z])/g, '∨'], [/\\neg(?![A-Za-z])/g, '¬'], [/\\therefore(?![A-Za-z])/g, '∴'],
          [/\\alpha(?![A-Za-z])/g, 'α'], [/\\beta(?![A-Za-z])/g, 'β'], [/\\gamma(?![A-Za-z])/g, 'γ'], [/\\delta(?![A-Za-z])/g, 'δ'], [/\\epsilon(?![A-Za-z])/g, 'ε'],
          [/\\theta(?![A-Za-z])/g, 'θ'], [/\\lambda(?![A-Za-z])/g, 'λ'], [/\\mu(?![A-Za-z])/g, 'μ'], [/\\pi(?![A-Za-z])/g, 'π'], [/\\rho(?![A-Za-z])/g, 'ρ'],
          [/\\sigma(?![A-Za-z])/g, 'σ'], [/\\tau(?![A-Za-z])/g, 'τ'], [/\\phi(?![A-Za-z])/g, 'φ'], [/\\psi(?![A-Za-z])/g, 'ψ'], [/\\omega(?![A-Za-z])/g, 'ω'],
          [/\\Delta(?![A-Za-z])/g, 'Δ'], [/\\Sigma(?![A-Za-z])/g, 'Σ'], [/\\Omega(?![A-Za-z])/g, 'Ω'], [/\\Pi(?![A-Za-z])/g, 'Π'], [/\\Phi(?![A-Za-z])/g, 'Φ'], [/\\Psi(?![A-Za-z])/g, 'Ψ'],
          [/\\(sin|cos|tan|csc|sec|cot|ln|log|exp|det|lim)(?![A-Za-z])/g, '<span class="math-fn">$1</span>'],
          [/\\[,;]/g, ' ']
        ];
        symMap.forEach(([rx, rep]) => { s = s.replace(rx, rep); });

        // Superscripts & Subscripts (balanced braces first so nested expressions work)
        s = replaceBalancedCmd(s, /\^(?=\{)/g, 1, ([sup]) => `<sup>${sup}</sup>`);
        s = s.replace(/\^([+\-]?(?:\d+(?:\.\d+)?|[A-Za-z]))/g, '<sup>$1</sup>');
        s = replaceBalancedCmd(s, /_(?=\{)/g, 1, ([sub]) => `<sub>${sub}</sub>`);
        s = s.replace(/_([A-Za-z0-9]+)/g, '<sub>$1</sub>');

        // Restore protected \ce{...} HTML spans
        if (ceTokens.length) {
          s = s.replace(/\uE010(\d+)\uE011/g, (_, idx) => ceTokens[Number(idx)] || '');
        }

        if (annotation) {
          return `<span>${s}</span><span class="text-[11px] font-mono text-slate-400 dark:text-zinc-500 italic ml-3">// ${annotation}</span>`;
        }
        return `<span>${s}</span>`;
      } catch (_) {
        return `<span>${escapeHtml(String(rawLine || ''))}</span>`;
      }
    }

    function renderMathPreviewHtml(exprText, mode = 'math') {
      const lines = (exprText || '').split('\n');
      const nonEmpty = lines.filter(l => l.trim().length > 0);
      if (nonEmpty.length === 0) {
        return '<div class="math-preview-line"><span class="text-slate-400 text-xs font-mono">Escribí una ecuación o desarrollo arriba...</span></div>';
      }
      return nonEmpty.map(line => {
        const formatted = formatMathExpressionHtml(line, mode);
        return `<div class="math-preview-line">${formatted}</div>`;
      }).join('');
    }

    function toggleMathPreviewOnly(mathId) {
      if (!isValidSafeId(mathId)) return;
      const widget = getActiveEditor().querySelector(`.math-widget[data-math-id="${mathId}"]`);
      if (!widget) return;
      const st = parseMathWidgetState(widget);
      st.previewOnly = !st.previewOnly;
      saveMathWidgetState(widget, st);
      mountMathWidget(widget);
      const activeTab = getActiveTab();
      if (activeTab) scheduleHistorySnapshot(activeTab.id, true);
      const findBar = document.getElementById('findReplaceBar');
      if (findBar && !findBar.classList.contains('hidden') && typeof runFindPreview === 'function') {
        runFindPreview(typeof findCurrentIdx === 'number' && findCurrentIdx >= 0 ? findCurrentIdx : 0);
      }
      const newTa = widget.querySelector('textarea.math-input-layer');
      if (newTa) setTimeout(() => newTa.focus(), 10);
    }

    function changeMathWidgetMode(mathId, newMode) {
      if (!isValidSafeId(mathId)) return;
      const widget = getActiveEditor().querySelector(`.math-widget[data-math-id="${mathId}"]`);
      if (!widget || !SCIENCE_DISCIPLINES[newMode]) return;
      const st = parseMathWidgetState(widget);
      const oldDefault = SCIENCE_DISCIPLINES[st.mode]?.defaultExpr || '';
      if (!st.expr.trim() || st.expr.trim() === oldDefault.trim()) {
        st.expr = SCIENCE_DISCIPLINES[newMode].defaultExpr;
      }
      st.mode = newMode;
      saveMathWidgetState(widget, st);
      mountMathWidget(widget);
      scheduleHistorySnapshot(getActiveTab()?.id, true);
    }

    function mountMathWidget(widget) {
      widget.classList.remove('math-find-current');
      const mathId = ensureSafeWidgetId(widget, 'data-math-id', 'math');
      widget.setAttribute('contenteditable', 'false');
      const st = parseMathWidgetState(widget);
      const cfg = SCIENCE_DISCIPLINES[st.mode] || SCIENCE_DISCIPLINES.math;

      const panePfx = widget.closest('#splitSheetEditor') ? 's-' : 'l-';
      const modeMenuId = `mathModeMenu-${panePfx}${mathId}`;
      const symMenuId = `mathSymMenu-${panePfx}${mathId}`;

      const modeOptionsHtml = ['math', 'physics', 'chemistry'].map(k => {
        const d = SCIENCE_DISCIPLINES[k];
        const isSelected = st.mode === k;
        return `<button type="button" onmousedown="event.preventDefault(); event.stopPropagation();" onclick="event.stopPropagation(); changeMathWidgetMode('${mathId}', '${k}'); closeAllWidgetDropdowns();" class="w-full px-2.5 py-1.5 text-left hover:bg-slate-100 dark:hover:bg-zinc-800 flex items-center justify-between gap-2 text-slate-700 dark:text-zinc-200 text-[11px] ${isSelected ? 'font-semibold bg-slate-50 dark:bg-zinc-800/60' : ''}">
          <span class="flex items-center gap-1.5">${d.iconSvg}<span>${appState.lang === 'en' ? d.nameEn : d.name}</span></span>
          <span class="text-[10px]">${isSelected ? '✓' : ''}</span>
        </button>`;
      }).join('');

      const symListHtml = cfg.quickSyms.map(item => {
        const safeVal = item.val.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
        return `<button type="button" onmousedown="event.preventDefault(); event.stopPropagation();" onclick="event.stopPropagation(); insertMathSymbol('${mathId}', '${safeVal}'); closeAllWidgetDropdowns();" title="${escapeHtml(item.desc)} (${escapeHtml(item.val)})" class="w-full px-2.5 py-1 text-left hover:bg-slate-100 dark:hover:bg-zinc-800 flex items-center justify-between gap-2 text-slate-700 dark:text-zinc-200 text-[11px] transition">
          <span class="flex items-center gap-2 min-w-0">
            <span class="w-7 text-center font-serif font-semibold text-xs shrink-0">${item.lbl}</span>
            <span class="truncate text-[10.5px] font-sans text-slate-600 dark:text-zinc-300">${escapeHtml(item.desc)}</span>
          </span>
          <code class="text-[10px] font-mono text-slate-400 dark:text-zinc-500 shrink-0">${escapeHtml(item.val)}</code>
        </button>`;
      }).join('');

      widget.innerHTML = `
        <div class="math-widget-header px-3 py-1 bg-slate-100 dark:bg-zinc-900 border-b border-slate-200 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono">
          <div class="flex items-center gap-1.5 flex-wrap">
            <!-- Monochrome Science Discipline Dropdown -->
            <div class="widget-dropdown-wrap relative">
              <button type="button" onmousedown="event.preventDefault(); event.stopPropagation();" onclick="event.stopPropagation(); toggleWidgetDropdown('${modeMenuId}', this)" aria-label="Cambiar ciencia" class="widget-dropdown-btn menu-trigger flex items-center gap-1.5 px-2 py-0.5 rounded bg-white/80 dark:bg-zinc-800 border border-slate-300/80 dark:border-zinc-700 text-slate-700 dark:text-zinc-200 font-semibold text-[11px] hover:bg-white dark:hover:bg-zinc-700 transition">
                ${cfg.iconSvg}
                <span>${appState.lang === 'en' ? cfg.nameEn : cfg.name}</span>
                <svg class="w-3 h-3 opacity-70" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path stroke-linecap="round" stroke-linejoin="round" d="M6 9l6 6 6-6"></path></svg>
              </button>
              <div id="${modeMenuId}" class="widget-dropdown-menu dropdown-panel hidden absolute left-0 mt-1 w-40 rounded-md bg-white dark:bg-zinc-900 shadow-xl border border-slate-200 dark:border-zinc-700 py-1 z-50">
                ${modeOptionsHtml}
              </div>
            </div>

            <!-- Grouped Symbols Dropdown List with Monochrome Omega Icon -->
            <div class="widget-dropdown-wrap relative ${st.previewOnly ? 'hidden' : ''}">
              <button type="button" onmousedown="event.preventDefault(); event.stopPropagation();" onclick="event.stopPropagation(); toggleWidgetDropdown('${symMenuId}', this)" title="Insertar símbolos de ${cfg.name}" class="widget-dropdown-btn menu-trigger flex items-center gap-1.5 px-2 py-0.5 rounded bg-white/80 dark:bg-zinc-800 border border-slate-300/80 dark:border-zinc-700 text-slate-700 dark:text-zinc-200 font-semibold text-[11px] hover:bg-white dark:hover:bg-zinc-700 transition">
                <svg class="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 19h5v-2a6.5 6.5 0 1 1 4 0v2h5"></path></svg>
                <span>${appState.lang === 'en' ? 'Symbols' : 'Símbolos'}</span>
                <svg class="w-3 h-3 opacity-70" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path stroke-linecap="round" stroke-linejoin="round" d="M6 9l6 6 6-6"></path></svg>
              </button>
              <div id="${symMenuId}" class="widget-dropdown-menu dropdown-panel hidden absolute left-0 mt-1 w-64 max-h-64 overflow-y-auto rounded-md bg-white dark:bg-zinc-900 shadow-xl border border-slate-200 dark:border-zinc-700 py-1 z-50 divide-y divide-slate-100/70 dark:divide-zinc-800/60">
                ${symListHtml}
              </div>
            </div>
          </div>

          <div class="flex items-center gap-0.5">
            <button type="button" onmousedown="event.preventDefault(); event.stopPropagation(); openScienceCommandsModal('all')" title="Comandos de ciencias (copiar y pegar)" aria-label="Comandos de ciencias" class="w-5 h-5 rounded hover:bg-slate-200/80 dark:hover:bg-zinc-800 text-slate-500 hover:text-slate-800 dark:text-zinc-400 dark:hover:text-zinc-100 flex items-center justify-center text-[11px] font-bold transition">?</button>
            <button type="button" onmousedown="event.preventDefault(); event.stopPropagation(); toggleMathPreviewOnly('${mathId}')" title="${st.previewOnly ? 'Editar expresión' : 'Ver solo expresión renderizada'}" class="px-1.5 py-0.5 rounded hover:bg-slate-200/80 dark:hover:bg-zinc-800 text-slate-500 dark:text-zinc-400 text-[10px] transition">${st.previewOnly ? (appState.lang === 'en' ? 'Edit' : 'Editar') : (appState.lang === 'en' ? 'Preview' : 'Solo vista')}</button>
            <button type="button" onmousedown="event.preventDefault(); event.stopPropagation(); copyMathWidgetContent('${mathId}', this)" title="Copiar expresión" aria-label="Copiar fórmula" class="btn-copy-math w-6 h-6 rounded hover:bg-slate-200/80 dark:hover:bg-zinc-800 text-slate-400 hover:text-slate-600 dark:text-zinc-500 dark:hover:text-zinc-300 flex items-center justify-center transition">
              <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path></svg>
            </button>
            <button type="button" onmousedown="event.preventDefault(); event.stopPropagation(); removeMathWidget('${mathId}')" title="Eliminar bloque" aria-label="Eliminar bloque" class="w-6 h-6 rounded hover:bg-slate-200/80 dark:hover:bg-zinc-800 text-slate-400 hover:text-slate-600 dark:text-zinc-500 dark:hover:text-zinc-300 flex items-center justify-center transition">
              <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
            </button>
          </div>
        </div>
        <div class="math-source-editor">
        <pre aria-hidden="true" class="math-input-layer math-search-layer"></pre>
        <textarea
          class="math-input-layer ${st.previewOnly ? 'hidden' : ''}"
          spellcheck="false"
          placeholder="${cfg.placeholder}"
          onfocus="cancelCloseScienceAutocomplete()"
          onclick="if(sciAcState.open) updateScienceAutocomplete('${mathId}', this)"
          onkeyup="if(sciAcState.open && ['ArrowLeft','ArrowRight','Home','End'].includes(event.key)) updateScienceAutocomplete('${mathId}', this)"
          oninput="handleMathWidgetInput('${mathId}', this); updateScienceAutocomplete('${mathId}', this);"
          onkeydown="handleMathTextareaKeydown(event, '${mathId}', this)"
          onblur="scheduleCloseScienceAutocomplete()"
        >${escapeHtml(st.expr)}</textarea>
        </div>
        <div class="math-preview-area ${st.previewOnly ? 'border-t-0' : ''}" ondblclick="if(${st.previewOnly}) toggleMathPreviewOnly('${mathId}')">${renderMathPreviewHtml(st.expr, st.mode)}</div>
      `;

      const ta = widget.querySelector('textarea.math-input-layer');
      const source = widget.querySelector('.math-search-layer');
      source.append(document.createTextNode(st.expr));
      restoreCodeFindMarks(widget);
      ta.addEventListener('scroll', () => {
        source.scrollTop = ta.scrollTop;
        source.scrollLeft = ta.scrollLeft;
      });
      if (ta && !st.previewOnly) {
        ta.style.height = 'auto';
        ta.style.height = Math.max(48, ta.scrollHeight) + 'px';
      }
    }

    function handleMathWidgetInput(mathId, textareaEl) {
      const widget = textareaEl?.closest('.math-widget');
      if (!widget || !textareaEl) return;
      const val = textareaEl.value;
      const source = widget.querySelector('.math-search-layer');
      if (source && source.textContent !== val) {
        widget.removeAttribute('data-search-marks');
        source.replaceChildren(document.createTextNode(val));
      }
      textareaEl.style.height = 'auto';
      textareaEl.style.height = Math.max(48, textareaEl.scrollHeight) + 'px';
      const st = parseMathWidgetState(widget);
      st.expr = val;
      saveMathWidgetState(widget, st);
      const preview = widget.querySelector('.math-preview-area');
      if (preview) preview.innerHTML = renderMathPreviewHtml(val, st.mode);
      scheduleHistorySnapshot(getActiveTab()?.id, false);
      if (typeof updateCursorMetrics === 'function') updateCursorMetrics();
    }

    function insertMathSymbol(mathId, symStr) {
      if (!isValidSafeId(mathId)) return;
      const widget = getActiveEditor().querySelector(`.math-widget[data-math-id="${mathId}"]`);
      if (!widget) return;
      const ta = widget.querySelector('textarea.math-input-layer');
      if (!ta) return;
      const start = ta.selectionStart ?? ta.value.length;
      const end = ta.selectionEnd ?? ta.value.length;
      ta.value = ta.value.slice(0, start) + symStr + ta.value.slice(end);
      ta.focus();
      const pos = start + symStr.length;
      ta.setSelectionRange(pos, pos);
      handleMathWidgetInput(mathId, ta);
    }

    function copyMathWidgetContent(mathId, btnEl) {
      if (!isValidSafeId(mathId)) return;
      const widget = btnEl?.closest?.('.math-widget') || getActiveEditor()?.querySelector(`.math-widget[data-math-id="${mathId}"]`);
      if (!widget) return;
      const st = parseMathWidgetState(widget);
      const targetBtn = btnEl || widget.querySelector('.btn-copy-math');
      Promise.resolve(writeTextToSystemClipboard(st.expr || '')).then(() => {
        if (window.spMotion) window.spMotion.flashCopied(targetBtn);
        showToast(t('Expresión copiada al portapapeles', 'Expression copied to clipboard'));
      }, () => {
        showToast(t('No se pudo copiar al portapapeles', 'Could not copy to clipboard'));
      });
    }

    function removeMathWidget(mathId) {
      if (!isValidSafeId(mathId)) return;
      const widget = getActiveEditor().querySelector(`.math-widget[data-math-id="${mathId}"]`);
      if (!widget) return;
      widget.remove();
      handleLiveSheetInput();
      scheduleHistorySnapshot(getActiveTab()?.id, true);
    }

    function mountAllMathWidgetsInEditor(targetEditor = getActiveEditor()) {
      if (!targetEditor) return;
      targetEditor.querySelectorAll('.math-widget').forEach(w => mountMathWidget(w));
    }

    function insertMathWidgetInSheet(initialExpr, mode = 'math') {
      const editor = getActiveEditor();
      if (!editor) return;
      const liveSel = window.getSelection();
      if (!liveSel || !liveSel.rangeCount || !editor.contains(liveSel.anchorNode)) {
        restoreSavedSelection();
      } else {
        editor.focus();
      }

      const safeMode = SCIENCE_DISCIPLINES[mode] ? mode : 'math';
      const disc = SCIENCE_DISCIPLINES[safeMode];
      const mathId = 'math-' + Date.now() + '-' + Math.floor(Math.random() * 1000);
      const expr = typeof initialExpr === 'string'
        ? initialExpr
        : disc.defaultExpr;

      const widget = document.createElement('div');
      widget.className = 'math-widget';
      widget.setAttribute('contenteditable', 'false');
      widget.setAttribute('data-math-id', mathId);
      widget.setAttribute('data-state', JSON.stringify({ expr, mode: safeMode, previewOnly: false }));

      const trailingDiv = document.createElement('div');
      trailingDiv.innerHTML = '<br>';

      const sel = window.getSelection();
      if (sel && sel.rangeCount > 0 && editor.contains(sel.anchorNode)) {
        const lineBlock = getOrWrapActiveLineBlock(editor, sel.anchorNode);
        if (lineBlock && lineBlock !== editor) {
          lineBlock.after(widget, trailingDiv);
        } else {
          editor.appendChild(widget);
          editor.appendChild(trailingDiv);
        }
      } else {
        editor.appendChild(widget);
        editor.appendChild(trailingDiv);
      }

      mountMathWidget(widget);
      if (window.spMotion) window.spMotion.revealWidget(widget);
      const ta = widget.querySelector('textarea.math-input-layer');
      if (ta) ta.focus();
      handleLiveSheetInput();
      const tTab = getActiveTab();
      if (tTab) scheduleHistorySnapshot(tTab.id, true);
      showToast(t('Bloque de ' + disc.name.toLowerCase() + ' insertado', disc.nameEn + ' block inserted'));
    }

    function insertCodeWidgetWithLang(lang) {
      const editor = getActiveEditor();
      if (!editor) return;
      flushPendingHistory();
      restoreSavedSelection();

      const codeId = 'code-' + Date.now();
      const sel = window.getSelection();
      const selectedText = (sel && !sel.isCollapsed && editor.contains(sel.anchorNode)) ? sel.toString() : '';
      if (lang === 'json' && selectedText && editor.contains(sel.getRangeAt(0).commonAncestorContainer)) {
        let code = selectedText;
        let failure;
        try { code = formatJsonText(code); } catch (error) { failure = error; }
        const widget = placeJsonWidget(editor, sel.getRangeAt(0), code);
        if (failure) showJsonError(failure, widget.querySelector('textarea'));
        return;
      }

      const widget = document.createElement('div');
      widget.className = 'code-widget';
      widget.setAttribute('contenteditable', 'false');
      widget.setAttribute('data-code-id', codeId);
      widget.setAttribute('data-state', JSON.stringify({
        lang: lang || 'javascript',
        code: selectedText
      }));

      const trailingDiv = document.createElement('div');
      trailingDiv.innerHTML = '<br>';

      if (sel && sel.rangeCount > 0 && editor.contains(sel.anchorNode)) {
        const lineBlock = getOrWrapActiveLineBlock(editor, sel.anchorNode);
        if (lineBlock && lineBlock !== editor) {
          lineBlock.after(widget, trailingDiv);
        } else {
          editor.appendChild(widget);
          editor.appendChild(trailingDiv);
        }
      } else {
        editor.appendChild(widget);
        editor.appendChild(trailingDiv);
      }

      mountCodeWidget(widget);
      if (window.spMotion) window.spMotion.revealWidget(widget);
      const ta = widget.querySelector('textarea.code-input-layer');
      if (ta) ta.focus();
      handleLiveSheetInput(true);
      showToast(`Bloque de código ${LANGUAGE_LABELS[lang] || lang} insertado`);
    }
