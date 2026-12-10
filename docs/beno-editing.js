/* =========================== BENO: EDITING =========================== */
/* Three of desktop NEO's own features, reachable on the iPad:            */
/*                                                                        */
/*   Spelling: UK English unless the writer picks otherwise, and a        */
/*   Spelling row under Spellcheck in the ⋯ sheet (UK, US, Canada,        */
/*   Australia). NEO Pocket fell back to US English.                      */
/*                                                                        */
/*   Pages: the ⋯ sheet's Pages row, Off / One / Two. NEO's Pages view    */
/*   (Format → Show Pages on the desktop): the same text, cut into pages  */
/*   as it will print, while writing.                                     */
/*                                                                        */
/*   Find & Replace: NEO's own find bar, which only the desktop's menu    */
/*   opened. Now: the magnifier in the bottom bar, or ⌘F; ⌘G and ⌘⇧G      */
/*   step through the matches.                                            */
/*                                                                        */
/* All the work is NEO's; this is the wiring.                             */

(function () {
  'use strict';
  const T = (s, v) => (typeof t === 'function' ? t(s, v) : s);
  const say = (msg) => { try { toast(msg); } catch { /* fine */ } };
  const lib = () => { try { return typeof library !== 'undefined' ? library : null; } catch { return null; } };
  const bookOpen = () => { try { return typeof book !== 'undefined' && !!book && !document.getElementById('editor-view').hidden; } catch { return false; } };

  /* ------------------------------ spelling ------------------------------ */
  const SPELLING = [['en-GB', 'UK'], ['en-US', 'US'], ['en-CA', 'Canada'], ['en-AU', 'Australia']];
  const spellingNow = () => {
    const l = lib();
    if (l && l.spellLanguage) return l.spellLanguage;
    try { return window.pocketSpellLanguage && window.pocketSpellLanguage(); } catch { return null; }
  };
  async function setSpelling(code) {
    if (typeof changeSpellLanguage !== 'function') return;
    await changeSpellLanguage(code);
  }
  // a library that never chose a language gets UK English, once
  function defaultSpelling() {
    const l = lib();
    if (!l || !Array.isArray(l.shelves)) { setTimeout(defaultSpelling, 400); return; }
    if (!l.spellLanguage) setSpelling('en-GB').catch((err) => console.warn('BENO spelling', err));
  }

  /* -------------------------------- pages -------------------------------- */
  const pagesMode = () => {
    try { return !pagedEnabled ? 'off' : twoPageEnabled ? 'two' : 'one'; } catch { return 'off'; }
  };
  function setPages(mode) {
    const l = lib();
    if (!l || typeof togglePaged !== 'function') return;
    if (typeof isScript === 'function' && bookOpen() && isScript()) { say('A script has pages of its own.'); return; }
    l.features = Object.assign({}, l.features, { pages: true });
    const want = mode !== 'off';
    if (pagedEnabled !== want) togglePaged(); // saves the library, keeps the place
    if (!want) return;
    const two = mode === 'two';
    if (twoPageEnabled !== two) {
      twoPageEnabled = two;
      l.twoPageView = two;
      writeLibrary(l);
    }
    // two pages side by side: the page zoom that fits them on this screen
    if (two) {
      const view = document.getElementById('editor-view');
      const room = view && !view.hidden ? view.clientWidth * 0.94 - 24 : window.innerWidth * 0.94 - 24;
      const fit = Math.floor((room / (2 * pageWidthPx() + PAGES_GAP)) * 20) / 20;
      if (activePageZoom() > fit) {
        if (fit < PAGES_ZOOM_MIN) { say('Two pages need a wider screen: turn the iPad on its side.'); }
        else rememberZoom(pageZoomKey(), fit);
      }
    }
    keepReadingPlace(() => { applyPageZoom(); applyPaged(); });
  }

  /* --------------------------------- find -------------------------------- */
  function openFind() {
    if (!bookOpen()) { say(T('Open a book first')); return; }
    if (typeof openSearch === 'function') openSearch();
  }
  const searchOpen = () => { const s = document.getElementById('searchbar'); return s && !s.hidden; };

  document.addEventListener('keydown', (e) => {
    if (!(e.metaKey || e.ctrlKey) || e.altKey) return;
    const k = String(e.key).toLowerCase();
    if (k === 'f' && !e.shiftKey && bookOpen()) {
      e.preventDefault();
      e.stopPropagation();
      openFind();
    } else if (k === 'g' && searchOpen()) {
      e.preventDefault();
      e.stopPropagation();
      const b = document.getElementById(e.shiftKey ? 'search-prev' : 'search-next');
      if (b) b.click();
    }
  }, true);

  // the bottom bar's magnifier, beside ⋯
  function addFindButton() {
    const more = document.getElementById('pocket-more');
    if (!more || document.getElementById('beno-find')) return;
    const b = document.createElement('button');
    b.id = 'beno-find';
    b.title = 'Find & Replace (⌘F)';
    b.setAttribute('aria-label', 'Find and replace');
    b.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m20 20-4.8-4.8"/></svg>';
    b.addEventListener('click', (e) => { e.stopPropagation(); searchOpen() ? closeSearch() : openFind(); });
    more.parentNode.insertBefore(b, more);
  }

  /* ---------------------------- the ⋯ sheet rows -------------------------- */
  function row(cls, label, group, opts, cur) {
    const div = document.createElement('div');
    div.className = 'pm-row ' + cls;
    div.innerHTML = `<span class="pm-label">${label}</span><span class="pm-seg">` +
      opts.map(([v, l]) => `<button type="button" data-${group}="${v}" class="${v === cur ? 'on' : ''}">${l}</button>`).join('') + '</span>';
    return div;
  }
  function addRows() {
    const sheet = document.getElementById('pocket-menu-sheet');
    if (!sheet || sheet.querySelector('.beno-row')) return;
    const spellBtn = [...sheet.querySelectorAll('button[data-msg]')].find((b) => /"type":"spellcheck"/.test(b.dataset.msg));
    const spellRow = spellBtn && spellBtn.closest('.pm-row');
    if (!spellRow) return;
    const isBook = bookOpen() && !(typeof isScript === 'function' && isScript());
    if (isBook && window.BENO_PAGES) {
      const pages = row('beno-row beno-pages', 'Pages', 'pages', [['off', 'Off'], ['one', 'One'], ['two', 'Two']], pagesMode());
      spellRow.parentNode.insertBefore(pages, spellRow);
    }
    const spelling = row('beno-row beno-spelling', 'Spelling', 'spell', SPELLING, spellingNow() || 'en-GB');
    spellRow.parentNode.insertBefore(spelling, spellRow.nextSibling);
    for (const b of sheet.querySelectorAll('.beno-row button')) {
      b.addEventListener('click', async (e) => {
        e.stopPropagation();
        const seg = b.parentNode;
        if (b.dataset.pages) setPages(b.dataset.pages);
        if (b.dataset.spell) await setSpelling(b.dataset.spell);
        const now = b.dataset.pages ? pagesMode() : spellingNow();
        for (const x of seg.children) x.classList.toggle('on', (x.dataset.pages || x.dataset.spell) === now);
      });
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    addFindButton();
    const sheet = document.getElementById('pocket-menu-sheet');
    if (sheet) new MutationObserver(addRows).observe(sheet, { childList: true });
    defaultSpelling();
  });
  window.benoEditing = { setPages, setSpelling, openFind };
})();
