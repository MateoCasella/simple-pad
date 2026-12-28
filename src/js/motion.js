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

  window.spMotion = {
    prefersReducedMotion,
    setReducedMotionOverride,
    captureTabsSnapshot,
    playTabsFlip,
    captureListFlip,
    playListFlip,
    pulsePaneSwap,
    runThemeTransition
  };
})();
