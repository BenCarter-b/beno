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
  // (a library that never chose gets UK English: beno-spell.js)

  /* -------------------------------- pages -------------------------------- */
  // (beno-pages.js: the Safari-friendly row of pages)
  const pagesMode = () => (window.benoPages ? window.benoPages.mode() : 'off');
  function setPages(mode) {
    if (typeof isScript === 'function' && bookOpen() && isScript()) { say('A script has pages of its own.'); return; }
    if (window.benoPages) window.benoPages.set(mode);
  }

  /* ------------------------------- justify ------------------------------- */
  // A way of showing the page, like its theme: the prose set justified and
  // hyphenated as it is in a printed book. The book itself is unchanged, so
  // the exports are too (the printed book is justified already; ebook
  // readers justify by their own settings). Per device.
  const KEY_JUSTIFY = 'beno-justify';
  const justifyOn = () => { try { return localStorage.getItem(KEY_JUSTIFY) === '1'; } catch { return false; } };
  function applyJustify() {
    document.body.classList.toggle('beno-justify', justifyOn());
    // hyphenation follows the spelling chosen (UK English breaks words differently)
    const ch = document.getElementById('chapters');
    if (ch) ch.setAttribute('lang', spellingNow() || 'en-GB');
  }
  function setJustify(on) {
    try { localStorage.setItem(KEY_JUSTIFY, on ? '1' : '0'); } catch { /* fine */ }
    const go = () => applyJustify();
    if (typeof keepReadingPlace === 'function') keepReadingPlace(go); else go();
    if (window.benoPages) setTimeout(() => window.benoPages.fit(true), 50);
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
    const rowOf = (re) => { const b = [...sheet.querySelectorAll('button[data-msg]')].find((x) => re.test(x.dataset.msg)); return b && b.closest('.pm-row'); };
    const put = (el, before) => { if (el && before) before.parentNode.insertBefore(el, before); };
    const typewriter = rowOf(/"type":"typewriter"/) || spellRow;
    if (isBook && window.benoPages) {
      put(row('beno-row beno-pages', 'Pages', 'pages', [['off', 'Off'], ['one', 'One'], ['two', 'Two']], pagesMode()), typewriter);
      const breaks = row('beno-row beno-breaks-row', 'Page breaks', 'breaks', [['off', 'Off'], ['on', 'On']], window.benoBreaks && window.benoBreaks.on() ? 'on' : 'off');
      breaks.hidden = pagesMode() !== 'off'; // (One and Two are all pages already)
      put(breaks, typewriter);
      put(row('beno-row beno-justify-row', 'Justify', 'justify', [['off', 'Off'], ['on', 'On']], justifyOn() ? 'on' : 'off'), typewriter);
    }
    spellRow.parentNode.insertBefore(row('beno-row beno-spelling', 'Dictionary', 'spell', SPELLING, spellingNow() || 'en-GB'), spellRow.nextSibling);
    // the paragraph styles have their own button now
    for (const re of [/"type":"flush"/, /"type":"poetry"/]) { const r = rowOf(re); if (r) r.remove(); }
    // the long list in short sections
    const cap = (text, before) => { if (!before) return; const c = document.createElement('p'); c.className = 'beno-cap'; c.textContent = text; put(c, before); };
    cap('Lettering', sheet.firstElementChild);
    cap('Page', rowOf(/"type":"pageTheme"/));
    cap('Spelling', spellRow);
    cap('Export', sheet.querySelector('.beno-preview-btn') ? sheet.querySelector('.beno-preview-btn').closest('.pm-row') : rowOf(/"type":"export"/));
    for (const b of sheet.querySelectorAll('.beno-row button')) {
      b.addEventListener('click', async (e) => {
        e.stopPropagation();
        const seg = b.parentNode;
        if (b.dataset.pages) setPages(b.dataset.pages);
        if (b.dataset.spell) { await setSpelling(b.dataset.spell); applyJustify(); }
        if (b.dataset.justify) setJustify(b.dataset.justify === 'on');
        if (b.dataset.breaks && window.benoBreaks) window.benoBreaks.set(b.dataset.breaks === 'on');
        const br = sheet.querySelector('.beno-breaks-row');
        if (br) br.hidden = pagesMode() !== 'off';
        const now = b.dataset.breaks ? b.dataset.breaks : b.dataset.pages ? pagesMode() : b.dataset.justify ? (justifyOn() ? 'on' : 'off') : spellingNow();
        for (const x of seg.children) x.classList.toggle('on', (x.dataset.pages || x.dataset.spell || x.dataset.justify || x.dataset.breaks) === now);
      });
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    addFindButton();
    const sheet = document.getElementById('pocket-menu-sheet');
    if (sheet) new MutationObserver(addRows).observe(sheet, { childList: true });
    applyJustify();
  });
  window.benoEditing = { setPages, setSpelling, openFind, setJustify };
})();
