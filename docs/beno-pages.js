/* ============================ BENO: PAGES ============================ */
/* The book as pages while writing, the iPad way.                         */
/*                                                                        */
/* Desktop NEO's Pages view stacks pages down the screen with CSS         */
/* column-wrap, which Safari doesn't have (caniuse: wf-column-wrap). What */
/* Safari does have is the plain multi-column layout every e-reader on   */
/* the web uses: text poured into page-high columns that run sideways.    */
/* So here the manuscript is a row of pages: the title page, then each    */
/* chapter from a fresh page, each page with its margins and its number.  */
/* Swipe through them; the row follows the cursor onto the next page as   */
/* you type. "One" fits a page to the screen; "Two" fits two, side by     */
/* side like an open book.                                                */
/*                                                                        */
/* It is NEO's own Pages view underneath (body.paged, its page sizes and  */
/* zoom, its page counts per chapter); only how the pages sit changes.   */

(function () {
  'use strict';
  const KEY_MODE = 'beno-pages-mode';
  const KEY_ZOOM = 'beno-zoom-before-pages';
  const ls = {
    get: (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : v; } catch { return d; } },
    set: (k, v) => { try { localStorage.setItem(k, String(v)); } catch { /* fine */ } },
    del: (k) => { try { localStorage.removeItem(k); } catch { /* fine */ } }
  };
  const $ = (s) => document.querySelector(s);
  const lib = () => { try { return typeof library !== 'undefined' ? library : null; } catch { return null; } };
  const isOn = () => { try { return !!pagedEnabled; } catch { return false; } };
  const editorVisible = () => { const v = $('#editor-view'); return !!v && !v.hidden; };
  const manuscriptShowing = () => { const p = $('#paper'); return !!p && !p.hidden && !p.classList.contains('script'); };

  document.body.classList.add('beno-strip');

  const mode = () => (isOn() ? (ls.get(KEY_MODE, 'one') === 'two' ? 'two' : 'one') : 'off');

  function set(next) {
    const l = lib();
    if (!l || typeof togglePaged !== 'function') return;
    if (next === 'off') {
      if (isOn()) togglePaged();
      const z = parseFloat(ls.get(KEY_ZOOM, ''));
      if (z > 0) { rememberZoom(pageZoomKey(), z); applyPageZoom(); }
      ls.del(KEY_ZOOM);
      clearNumbers();
      return;
    }
    // the plain page's zoom, given back when the pages are turned off
    if (!isOn()) ls.set(KEY_ZOOM, activePageZoom());
    ls.set(KEY_MODE, next);
    l.features = Object.assign({}, l.features, { pages: true });
    twoPageEnabled = false; // two side by side is the row's own business here
    l.twoPageView = false;
    if (!isOn()) togglePaged(); else writeLibrary(l);
    fit(true);
  }

  /* ------------------------------ the layout ----------------------------- */
  let fitting = false;
  let numbersTimer = null;
  function fit(revealAfter) {
    if (fitting || !isOn() || !editorVisible() || !manuscriptShowing()) return;
    fitting = true;
    try {
      const sc = $('#paper-scroll');
      const W = sc.clientWidth;
      const H = sc.clientHeight;
      const two = mode() === 'two';
      const base = pageWidthPx(); // a page's width at 100%, as NEO's styles have it
      const ratio = parseFloat(getComputedStyle(document.body).getPropertyValue('--pg-ratio')) || 1.4142;
      const gapBase = PAGES_GAP;
      const across = two ? 2 : 1;
      const zW = (W - 48) / (across * base + (across - 1) * gapBase);
      const zH = (H - 40) / (base * ratio);
      const z = Math.max(PAGES_ZOOM_MIN, Math.min(3, Math.floor(Math.min(zW, zH) * 100) / 100));
      if (Math.abs(activePageZoom() - z) > 0.005) { rememberZoom(pageZoomKey(), z); applyPageZoom(); }
      const pgw = base * z;
      const pgh = Math.round(pgw * ratio);
      const gap = gapBase * z;
      const row = across * pgw + (across - 1) * gap;
      const x = Math.max(20, Math.round((W - row) / 2));
      const y = Math.max(14, Math.round((H - pgh) / 2));
      sc.style.setProperty('--bs-x', x + 'px');
      sc.style.setProperty('--bs-y', y + 'px');
      sc.style.setProperty('--bs-step', (pgw + gap) + 'px');
      if (revealAfter) setTimeout(reveal, 60);
    } finally { fitting = false; }
    clearTimeout(numbersTimer);
    numbersTimer = setTimeout(() => settle(), 60);
  }

  // where the pages are, in pixels, measured from NEO's own --pg-* sizes
  // (fractions kept: over a long book, rounding would drift the sheets off
  // the text)
  function cssLen(expr) {
    let p = document.getElementById('beno-probe');
    if (!p) {
      p = document.createElement('div');
      p.id = 'beno-probe';
      p.setAttribute('aria-hidden', 'true');
      p.style.cssText = 'position:absolute;left:0;top:0;height:0;visibility:hidden;pointer-events:none';
      document.body.appendChild(p);
    }
    p.style.width = expr;
    return p.getBoundingClientRect().width;
  }
  function geometry() {
    const sc = $('#paper-scroll');
    const cs = getComputedStyle(sc);
    const pgw = cssLen('var(--pg-w)');
    const pgm = cssLen('var(--pg-m)');
    const gap = cssLen('var(--pg-gap)');
    return {
      sc, pgw, pgh: cssLen('var(--pg-h)'), pgm, gap,
      x: parseFloat(cs.getPropertyValue('--bs-x')) || 0,
      y: parseFloat(cs.getPropertyValue('--bs-y')) || 0,
      step: pgw + gap
    };
  }

  // Each chapter: as many pages wide as its text runs to (its own columns),
  // with room on its first page for its heading. Returns the book's pages.
  function layoutChapters(g) {
    let total = 1; // the title page
    const range = document.createRange();
    for (const sec of document.querySelectorAll('#chapters .chapter')) {
      const head = sec.querySelector(':scope > .chapter-head');
      const headH = head && getComputedStyle(head).display !== 'none' ? head.getBoundingClientRect().height + 44 * activePageZoom() : 0;
      const hv = headH.toFixed(1) + 'px';
      if (sec.style.getPropertyValue('--bs-head') !== hv) sec.style.setProperty('--bs-head', hv);
      const body = sec.querySelector(':scope > .chapter-body:not([hidden])');
      let cols = 1;
      if (body && body.firstChild) {
        // the page each line starts on (a line's end can overhang its page
        // by a pixel; its start never does). Only the last paragraph with
        // words need be looked at: measuring every line of a novel after
        // every pause in the typing was slow, and hard on the iPad's memory
        const left = body.getBoundingClientRect().left;
        let last = 0;
        let end = body.lastElementChild;
        while (end && !end.textContent.trim()) end = end.previousElementSibling;
        range.selectNodeContents(end || body);
        for (const r of range.getClientRects()) if (r.width > 0) last = Math.max(last, Math.floor((r.left - left + 1) / g.step));
        cols = last + 1;
      }
      const cv = String(cols);
      if (sec.style.getPropertyValue('--bs-cols') !== cv) sec.style.setProperty('--bs-cols', cv);
      total += cols;
    }
    return total;
  }

  // Lay the pages out again until they stop changing: a page count taken
  // while the page size or the fonts are still settling comes out short
  // (Safari, mostly), and a chapter too narrow for its text would leave
  // pages outside its box. Re-checked a few times, briefly, then left.
  const overflowing = () => [...document.querySelectorAll('#chapters .chapter > .chapter-body:not([hidden])')]
    .some((b) => b.scrollWidth > b.clientWidth + 2);
  let settleTimer = null;
  function settle(tries = 10) {
    clearTimeout(settleTimer);
    const layer = $('#beno-pgnums');
    const before = layer ? layer.dataset.pages : '';
    numbers();
    settleTimer = setTimeout(() => {
      const now = $('#beno-pgnums');
      if (tries > 0 && isOn() && (overflowing() || !now || now.dataset.pages !== before)) settle(tries - 1);
    }, 120);
  }

  // page numbers at the foot of each page, and room after the last one
  function clearNumbers() {
    const n = $('#beno-pgnums');
    if (n) n.remove();
  }
  function numbers() {
    if (!isOn() || !manuscriptShowing()) { clearNumbers(); return; }
    const g = geometry();
    if (!g.step) return;
    const count = layoutChapters(g);
    let layer = $('#beno-pgnums');
    if (!layer) {
      layer = document.createElement('div');
      layer.id = 'beno-pgnums';
      layer.setAttribute('aria-hidden', 'true');
      g.sc.appendChild(layer);
    }
    // nothing moved: the sheets are where they should be
    const sig = [count, g.x, g.y, g.step, g.pgw, g.pgh, g.pgm, g.sc.clientWidth].join(' ');
    if (layer.dataset.sig === sig) return;
    layer.dataset.sig = sig;
    let html = '';
    for (let i = 0; i < count; i++) {
      html += `<div class="beno-sheet" style="left:${(g.x + i * g.step).toFixed(1)}px;top:${g.y}px;width:${g.pgw.toFixed(1)}px;height:${g.pgh.toFixed(1)}px">` +
        (i ? `<span style="bottom:${Math.round(g.pgm / 2)}px">${i}</span>` : '') + '</div>';
    }
    // room after the last page, so it can come to where the first one sits
    html += `<i style="left:${((count - 1) * g.step + g.sc.clientWidth - 1).toFixed(1)}px;top:${g.y}px"></i>`;
    layer.innerHTML = html;
    layer.dataset.pages = count;
  }

  // keep the page with the cursor on screen
  function reveal() {
    if (!isOn() || typeof caretRect !== 'function') return;
    const r = caretRect();
    if (!r) return;
    const g = geometry();
    if (!g.step) return;
    const box = g.sc.getBoundingClientRect();
    const xIn = r.left - box.left + g.sc.scrollLeft;
    const page = Math.max(0, Math.floor((xIn - g.x + (g.step - g.pgw) / 2) / g.step));
    const pageLeft = g.x + page * g.step;
    const pageRight = pageLeft + g.pgw;
    const viewL = g.sc.scrollLeft;
    const viewR = viewL + g.sc.clientWidth;
    if (pageLeft < viewL || pageRight > viewR) {
      // that page where the first one sits (or, with two, the pair it starts)
      const across = mode() === 'two' ? 2 : 1;
      const first = page - (page % across);
      g.sc.scrollLeft = Math.max(0, first * g.step);
    }
  }

  /* ---------------------------- keeping it fitted ------------------------ */
  let queued = false;
  const later = (revealAfter) => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => { queued = false; fit(revealAfter); });
  };
  window.addEventListener('resize', () => later(true));
  // turned on at startup (the library remembers), a book opened, a tab switched
  new MutationObserver(() => { if (isOn()) later(true); else clearNumbers(); })
    .observe(document.body, { attributes: true, attributeFilter: ['class'] });
  document.addEventListener('DOMContentLoaded', () => {
    const ev = $('#editor-view');
    if (ev) new MutationObserver(() => later(true)).observe(ev, { attributes: true, attributeFilter: ['hidden'] });
    const paper = $('#paper');
    if (paper) {
      new MutationObserver(() => later(false)).observe(paper, { attributes: true, attributeFilter: ['hidden', 'class'] });
      // the text grows onto new pages: renumber, and follow the cursor
      let t = null;
      new MutationObserver(() => {
        if (!isOn()) return;
        clearTimeout(t);
        t = setTimeout(() => { settle(4); reveal(); }, 150);
      }).observe(paper, { childList: true, characterData: true, subtree: true });
    }
  });
  document.addEventListener('input', (e) => {
    if (!isOn()) return;
    const body = e.target && e.target.closest && e.target.closest('.chapter-body');
    if (body && body.scrollWidth > body.clientWidth + 2) { settle(4); reveal(); }
  }, true);
  let selT = null;
  document.addEventListener('selectionchange', () => {
    if (!isOn()) return;
    clearTimeout(selT);
    selT = setTimeout(reveal, 80);
  });
  if (document.fonts) document.fonts.addEventListener('loadingdone', () => { if (isOn()) later(false); });
  // and a last look whenever the row is scrolled: nothing may sit outside its chapter
  let scrollT = null;
  document.addEventListener('scroll', (e) => {
    if (!isOn() || !e.target || e.target.id !== 'paper-scroll') return;
    clearTimeout(scrollT);
    scrollT = setTimeout(() => { if (overflowing()) settle(4); }, 200);
  }, true);

  window.benoPages = { set, mode, fit, numbers, settle, reveal };
})();
