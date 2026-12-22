/* ========================== BENO: SPELLCHECK ========================== */
/* NEO's own spellcheck pass, made to look after itself on the iPad:      */
/*   - on from the start (NEO's is off until asked for, every time), and  */
/*     if the writer turns it off, off stays off;                         */
/*   - checks the chapters you can see, not only the one you're typing in */
/*   - leaves the word you're in the middle of alone until it's finished; */
/*   - a possessive of a good word (Mara's, once Mara is learnt) and      */
/*     1st, 2nd, 1990s are fine;                                          */
/*   - the suggestions go away when you type on or scroll.                */

(function () {
  'use strict';
  if (typeof toggleSpellcheck !== 'function' || typeof spellScanEl !== 'function') return;
  if (!(window.CSS && CSS.highlights)) return; // too old a Safari to underline anything
  const KEY = 'beno-spellcheck';
  const wanted = () => { try { return localStorage.getItem(KEY) !== 'off'; } catch { return true; } };

  /* ---------------------------- on by itself --------------------------- */
  const neoToggle = toggleSpellcheck;
  window.toggleSpellcheck = function () {
    neoToggle();
    try { localStorage.setItem(KEY, spellOn ? 'on' : 'off'); } catch { /* fine */ }
    if (spellOn) look();
  };
  async function begin() {
    let ready = false;
    try { ready = typeof library !== 'undefined' && !!library && Array.isArray(library.shelves); } catch { /* not yet */ }
    if (!ready) { setTimeout(begin, 300); return; }
    // UK English for a library that never chose. Only said here, not saved:
    // it goes to disk with the next thing the writer changes. (Nothing that
    // runs by itself at startup should be writing library.json.)
    if (!library.spellLanguage) library.spellLanguage = 'en-GB';
    if (!wanted() || spellOn) return;
    spellOn = true;
    look();
  }

  /* ----------------------------- what to check -------------------------- */
  const good = async (words, check) => {
    const out = await check(words);
    const again = new Map(); // a word marked wrong → the word it's made from
    for (const w of words) {
      if (out[w] !== false) continue;
      const m = /^(.{2,})'s$/i.exec(w) || /^(.+s)'$/i.exec(w);
      if (m) again.set(w, m[1]);
    }
    if (again.size) {
      const base = await check([...new Set(again.values())]);
      for (const [w, b] of again) if (base[b] !== false) out[w] = true;
    }
    for (const w of ['st', 'nd', 'rd', 'th']) if (w in out) out[w] = true; // 1st, 2nd…
    return out;
  };
  const neoCheck = window.neo.spellCheckWords;
  window.neo.spellCheckWords = (words) => good(words, neoCheck);

  // every chapter on the screen (NEO checks the one the caret is in)
  let lookT = null;
  function look() { clearTimeout(lookT); lookT = setTimeout(lookNow, 120); }
  function lookNow() {
    if (!spellOn || typeof book === 'undefined' || !book || document.getElementById('editor-view').hidden) return;
    if (currentTab !== 'manuscript') { scanSpellingHere(); return; }
    for (const sec of document.querySelectorAll('#chapters .chapter')) {
      if (spellScanned.has(sec.dataset.id)) continue;
      const r = sec.getBoundingClientRect();
      if (r.bottom < -200 || r.top > innerHeight + 200 || r.right < -200 || r.left > innerWidth + 200) continue;
      const body = sec.querySelector('.chapter-body');
      if (body) scanSpellingIn(body, sec.dataset.id);
    }
  }
  document.addEventListener('scroll', (e) => { if (e.target && e.target.id === 'paper-scroll') look(); }, true);
  // the chapters drawn afresh (one added, moved, renamed): the underlines
  // belonged to the old ones
  const neoRender = renderChapters;
  window.renderChapters = function (...args) {
    const r = neoRender.apply(this, args);
    if (spellOn) { forgetSpelling(); look(); }
    return r;
  };
  document.addEventListener('DOMContentLoaded', () => {
    const ev = document.getElementById('editor-view');
    if (ev) new MutationObserver(look).observe(ev, { attributes: true, attributeFilter: ['hidden'] });
  });

  /* ------------------------ the word being typed ------------------------ */
  let typing = false;
  let spared = null; // the underline held back while its word is unfinished
  window.rebuildSpellHighlight = function () {
    if (!spellOn) return;
    spared = null;
    const sel = window.getSelection();
    const at = typing && sel && sel.rangeCount && sel.isCollapsed ? sel : null;
    const hl = new Highlight();
    for (const list of spellRanges.values()) {
      for (const r of list) {
        if (at && r.endContainer === at.anchorNode && r.startOffset < at.anchorOffset && at.anchorOffset <= r.endOffset) { spared = r; continue; }
        hl.add(r);
      }
    }
    CSS.highlights.set('neo-spell', hl);
  };
  document.addEventListener('input', (e) => {
    if (e.target && e.target.closest && e.target.closest('.chapter-body, #aux-editor')) typing = true;
    shut();
  }, true);
  document.addEventListener('selectionchange', () => {
    if (!spared) return;
    const sel = window.getSelection();
    if (sel && sel.isCollapsed && sel.anchorNode === spared.endContainer && sel.anchorOffset > spared.startOffset && sel.anchorOffset <= spared.endOffset) return;
    typing = false;
    rebuildSpellHighlight();
  });
  document.addEventListener('pointerdown', () => { typing = false; if (spared) rebuildSpellHighlight(); }, true);

  /* --------------------------- the suggestions -------------------------- */
  const menu = () => document.querySelector('.spell-menu');
  const shut = () => { const m = menu(); if (m) m.remove(); };
  const outside = (e) => { const m = menu(); if (m && !m.contains(e.target)) m.remove(); };
  document.addEventListener('touchmove', outside, { passive: true, capture: true });
  document.addEventListener('wheel', outside, { passive: true, capture: true });
  // a tap on a suggestion mustn't take the caret off the page (or the
  // keyboard down with it)
  for (const ev of ['pointerdown', 'mousedown']) {
    document.addEventListener(ev, (e) => { if (e.target.closest && e.target.closest('.spell-menu')) e.preventDefault(); }, true);
  }

  begin();
  window.benoSpell = { look, on: () => spellOn };
})();
