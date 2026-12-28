/* ========================================================= */
/* SIMPLE PAD — ZERO-DEPENDENCY WAAPI FLIP & MOTION HELPERS  */
/* Fase 2: 100% offline, synchronous DOM updates, reduced-ok */
/* ========================================================= */
(function () {
  'use strict';

  const EASE_OUT = 'cubic-bezier(0.16, 1, 0.3, 1)';
  const MAX_FLIP_ITEMS = 48;
  let reducedMotionOverride = null;
  let themeTimer = null;

  function prefersReducedMotion() {
    if (typeof reducedMotionOverride === 'boolean') return reducedMotionOverride;
    return Boolean(
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    );
  }

  function setReducedMotionOverride(value) {
    reducedMotionOverride = typeof value === 'boolean' ? value : null;
  }

  function isRendered(el) {
    return Boolean(
      el &&
      el.isConnected &&
      typeof el.getClientRects === 'function' &&
      el.getClientRects().length > 0
    );
  }

  function canAnimate(el) {
    return Boolean(el && typeof el.animate === 'function' && !prefersReducedMotion());
  }

  function captureTabsSnapshot(strip) {
    if (!canAnimate(strip) || !isRendered(strip)) return null;
    const tabs = strip.querySelectorAll('[data-tab-id]');
    if (!tabs.length || tabs.length > MAX_FLIP_ITEMS) return null;
    const rects = new Map();
    let activeId = null;
    let activeRect = null;
    for (const tabEl of tabs) {
      const id = tabEl.getAttribute('data-tab-id');
      if (!id) continue;
      const r = tabEl.getBoundingClientRect();
      const rect = { left: r.left, width: r.width };
      rects.set(id, rect);
      if (tabEl.getAttribute('data-active') === 'true') {
        activeId = id;
        activeRect = rect;
      }
    }
    return { hadItems: rects.size > 0, activeId, activeRect, rects };
  }

  function playTabsFlip(strip, snap) {
    if (!snap || !snap.hadItems || !canAnimate(strip) || !isRendered(strip)) return 0;
    const tabs = strip.querySelectorAll('[data-tab-id]');
    if (!tabs.length || tabs.length > MAX_FLIP_ITEMS) return 0;

    // Last phase: read every bounding rect before issuing any WAAPI write.
    const measured = [];
    let overlapCount = 0;
    let nextActiveEl = null;
    let nextActiveId = null;
    let nextActiveRect = null;
    for (const tabEl of tabs) {
      const id = tabEl.getAttribute('data-tab-id');
      if (!id) continue;
      const r = tabEl.getBoundingClientRect();
      const rect = { left: r.left, width: r.width };
      if (snap.rects.has(id)) overlapCount += 1;
      if (tabEl.getAttribute('data-active') === 'true') {
        nextActiveEl = tabEl;
        nextActiveId = id;
        nextActiveRect = rect;
      }
      measured.push({ el: tabEl, id, rect });
    }

    // Invert + Play phase.
    let started = 0;
    if (
      snap.activeId &&
      snap.activeRect &&
      nextActiveId &&
      snap.activeId !== nextActiveId &&
      nextActiveEl &&
      nextActiveRect &&
      nextActiveRect.width > 0 &&
      snap.activeRect.width > 0
    ) {
      const bar = nextActiveEl.querySelector('.sp-tab-active-bar');
      const dx = snap.activeRect.left - nextActiveRect.left;
      const sx = snap.activeRect.width / nextActiveRect.width;
      if (bar && (Math.abs(dx) >= 1 || Math.abs(sx - 1) >= 0.02)) {
        bar.animate(
          [
            { transform: `translateX(${dx.toFixed(2)}px) scaleX(${sx.toFixed(4)})` },
            { transform: 'translateX(0) scaleX(1)' }
          ],
          { duration: 180, easing: EASE_OUT }
        );
        started += 1;
      }
    }

    if (overlapCount > 0) {
      for (const { el, id, rect } of measured) {
        if (snap.rects.has(id)) {
          const prev = snap.rects.get(id);
          const dx = prev.left - rect.left;
          if (Math.abs(dx) >= 1.5) {
            el.animate(
              [
                { transform: `translateX(${dx.toFixed(2)}px)` },
                { transform: 'translateX(0)' }
              ],
              { duration: 160, easing: EASE_OUT }
            );
            started += 1;
          }
        } else {
          el.animate(
            [
              { opacity: 0.25, transform: 'translateY(3px) scale(0.98)' },
              { opacity: 1, transform: 'translateY(0) scale(1)' }
            ],
            { duration: 140, easing: EASE_OUT }
          );
          started += 1;
        }
      }
    }
    return started;
  }

  function captureListFlip(container, itemSelector, keyAttr) {
    if (!canAnimate(container) || !isRendered(container)) return null;
    const items = container.querySelectorAll(itemSelector);
    if (items.length > MAX_FLIP_ITEMS) return null;
    const rects = new Map();
    for (const el of items) {
      const key = el.getAttribute(keyAttr);
      if (!key) continue;
      const r = el.getBoundingClientRect();
      rects.set(key, { left: r.left, top: r.top });
    }
    return { containerVisible: true, rects };
  }

  function playListFlip(snap, container, itemSelector, keyAttr, options) {
    const opts = options || {};
    if (!snap || !snap.containerVisible || !canAnimate(container) || !isRendered(container)) return 0;
    const items = container.querySelectorAll(itemSelector);
    if (!items.length || items.length > MAX_FLIP_ITEMS) return 0;

    // Last phase: read all positions before animating.
    const measured = [];
    let overlapCount = 0;
    for (const el of items) {
      const key = el.getAttribute(keyAttr);
      if (!key) continue;
      const r = el.getBoundingClientRect();
      if (snap.rects.has(key)) overlapCount += 1;
      measured.push({ el, key, rect: { left: r.left, top: r.top } });
    }

    // Invert + Play phase.
    const enterY = typeof opts.enterY === 'number' ? opts.enterY : -4;
    let started = 0;
    for (const { el, key, rect } of measured) {
      if (snap.rects.has(key)) {
        const prev = snap.rects.get(key);
        const dx = prev.left - rect.left;
        const dy = prev.top - rect.top;
        if (Math.abs(dx) >= 1.5 || Math.abs(dy) >= 1.5) {
          el.animate(
            [
              { transform: `translate(${dx.toFixed(2)}px, ${dy.toFixed(2)}px)` },
              { transform: 'translate(0, 0)' }
            ],
            { duration: 160, easing: EASE_OUT }
          );
          started += 1;
        }
      } else if (overlapCount > 0 || (opts.allowInitialInsert && snap.rects.size === 0)) {
        el.animate(
          [
            { opacity: 0, transform: `translateY(${enterY}px)` },
            { opacity: 1, transform: 'translateY(0)' }
          ],
          { duration: 140, easing: EASE_OUT }
        );
        started += 1;
      }
    }
    return started;
  }

  function pulsePaneSwap(el) {
    if (!canAnimate(el) || !isRendered(el)) return false;
    el.animate([{ opacity: 0.65 }, { opacity: 1 }], { duration: 120, easing: EASE_OUT });
    return true;
  }

  function runThemeTransition(applyFn) {
    const root = document.documentElement;
    if (prefersReducedMotion()) {
      root.classList.remove('sp-theme-transition');
      if (themeTimer) {
        clearTimeout(themeTimer);
        themeTimer = null;
      }
      if (typeof applyFn === 'function') applyFn();
      return false;
    }
    root.classList.add('sp-theme-transition');
    if (typeof applyFn === 'function') applyFn();
    if (themeTimer) clearTimeout(themeTimer);
    themeTimer = setTimeout(() => {
      root.classList.remove('sp-theme-transition');
      themeTimer = null;
    }, 180);
    return true;
  }

  const copyFlashState = new WeakMap();

  function escapeFlashText(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function restoreFlashedButton(btn) {
    const entry = copyFlashState.get(btn);
    if (!entry) return;
    if (entry.timer) clearTimeout(entry.timer);
    copyFlashState.delete(btn);
    btn.classList.remove('sp-copy-flashing');
    btn.innerHTML = entry.origHtml;
  }

  function resetCopyFlash(target) {
    if (!target) return;
    if (target.nodeType === 1 && copyFlashState.has(target)) {
      restoreFlashedButton(target);
    }
    if (typeof target.querySelectorAll === 'function') {
      target.querySelectorAll('.sp-copy-flashing').forEach(restoreFlashedButton);
    }
  }

  function flashCopied(btnEl, options) {
    if (!btnEl || btnEl.nodeType !== 1) return false;
    const opts = options || {};
    const existing = copyFlashState.get(btnEl);
    if (existing && existing.timer) clearTimeout(existing.timer);
    const origHtml = existing ? existing.origHtml : btnEl.innerHTML;
    let flashHtml;
    if (typeof opts.html === 'string') {
      flashHtml = opts.html;
    } else {
      const defaultLabel = (typeof appState !== 'undefined' && appState && appState.lang === 'en')
        ? '✓ Copied'
        : '✓ Copiado';
      const label = typeof opts.label === 'string' ? opts.label : defaultLabel;
      flashHtml = `<span class="sp-copy-feedback-label">${escapeFlashText(label)}</span>`;
    }
    btnEl.classList.add('sp-copy-flashing');
    btnEl.innerHTML = flashHtml;
    if (canAnimate(btnEl) && isRendered(btnEl)) {
      btnEl.animate(
        [
          { opacity: 0.72, transform: 'scale(0.96)' },
          { opacity: 1, transform: 'scale(1)' }
        ],
        { duration: 140, easing: EASE_OUT }
      );
    }
    const duration = typeof opts.duration === 'number' ? opts.duration : 1200;
    const timer = setTimeout(() => {
      copyFlashState.delete(btnEl);
      btnEl.classList.remove('sp-copy-flashing');
      if (btnEl.isConnected) {
        btnEl.innerHTML = origHtml;
      }
    }, duration);
    copyFlashState.set(btnEl, { origHtml, timer });
    return true;
  }

  function revealWidget(widget) {
    if (!canAnimate(widget) || !isRendered(widget)) return false;
    widget.animate(
      [
        { opacity: 0, transform: 'translateY(4px)' },
        { opacity: 1, transform: 'translateY(0)' }
      ],
      { duration: 160, easing: EASE_OUT }
    );
    return true;
  }

  function animateNewConnector(widget, connId) {
    if (!widget || !connId || !canAnimate(widget) || !isRendered(widget)) return false;
    const esc = (typeof CSS !== 'undefined' && typeof CSS.escape === 'function')
      ? CSS.escape(connId)
      : String(connId).replace(/["\\]/g, '\\$&');
    const group = widget.querySelector(`.diagram-connector-group[data-conn-id="${esc}"]`);
    const line = group ? group.querySelector('line.diagram-connector-line') : null;
    if (!line || typeof line.animate !== 'function') return false;
    const x1 = parseFloat(line.getAttribute('x1')) || 0;
    const y1 = parseFloat(line.getAttribute('y1')) || 0;
    const x2 = parseFloat(line.getAttribute('x2')) || 0;
    const y2 = parseFloat(line.getAttribute('y2')) || 0;
    const length = Math.max(12, Math.hypot(x2 - x1, y2 - y1));
    const dash = length.toFixed(2);
    line.animate(
      [
        { strokeDasharray: dash, strokeDashoffset: dash, opacity: 0.4 },
        { strokeDasharray: dash, strokeDashoffset: '0', opacity: 1 }
      ],
      { duration: 200, easing: EASE_OUT }
    );
    for (const cardEl of group.querySelectorAll('.diagram-card-bg, .diagram-card-text')) {
      if (typeof cardEl.animate === 'function') {
        cardEl.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 160, delay: 50, easing: EASE_OUT });
      }
    }
    return true;
  }

  window.spMotion = {
    prefersReducedMotion,
    setReducedMotionOverride,
    captureTabsSnapshot,
    playTabsFlip,
    captureListFlip,
    playListFlip,
    pulsePaneSwap,
    runThemeTransition,
    flashCopied,
    resetCopyFlash,
    revealWidget,
    animateNewConnector
  };
  window.spFlashCopied = flashCopied;
})();
