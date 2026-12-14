/* ========================== BENO: CHAPTER HEADINGS ======================== */
/* NEO numbers chapters for you ("Chapter 1", "Chapter 2"…) and lets you add */
/* a title after the number. On the Mac, right-click makes a chapter        */
/* "unnumbered" so it goes by its own name; the iPad has no right-click.    */
/* So here the number itself can be edited, like any other words:           */
/*  - tap "Chapter 1", change it to "The Ink Stain" (or anything) and that  */
/*    is the chapter's heading: it leaves the numbering, and the chapters   */
/*    after it count on without it;                                         */
/*  - clear it and it goes by its title alone, if it has one;               */
/*  - clear a named chapter's heading altogether, or type "Chapter", and    */
/*    it's numbered again.                                                  */
/* New chapters are numbered, as ever. It's NEO's own "unnumbered chapter"  */
/* underneath, so the exports and the Mac app read it the same way.         */

(function () {
  'use strict';
  if (typeof renderChapters !== 'function' || typeof setChapterKind !== 'function') return;
  const T = (s, v) => (typeof t === 'function' ? t(s, v) : s);

  async function settle(chId, why) {
    if (typeof wordsFromDisk === 'function') wordsFromDisk();
    await saveMeta();
    window.renderChapters();
    if (typeof renderNav === 'function') renderNav();
    if (currentTab === 'outline' && typeof renderOutline === 'function') renderOutline();
    updateCounters();
    if (why) try { toast(why); } catch { /* fine */ }
  }

  // "Chapter 1" → the chapter's own words
  async function numberEdited(chId, span) {
    const was = chapterName(chId);
    const typed = span.textContent.replace(/\s+/g, ' ').trim();
    if (typed === was || chapterKind(chId) !== 'chapter') { span.textContent = was; return; }
    // "Chapter", "Chapter 3", or the number put back: stays numbered
    if (/^chapter(\s+\d+)?$/i.test(typed) || typed.toLowerCase() === was.toLowerCase()) { span.textContent = was; return; }
    const own = ((book.chapterTitles || {})[chId] || '').trim();
    if (!typed && !own) { span.textContent = was; return; } // nothing left to call it
    snapshotStructure('chapter heading');
    book.chapterTitles = book.chapterTitles || {};
    // what she typed is the heading; a title already after the number stays with it
    book.chapterTitles[chId] = typed && own ? `${typed} ${headingDash()} ${own}` : (typed || own);
    setChapterKind(chId, 'unnumbered');
    await settle(chId);
  }

  // a named chapter's heading cleared: numbered again
  async function titleCleared(chId) {
    if (chapterKind(chId) !== 'unnumbered') return;
    if (((book.chapterTitles || {})[chId] || '').trim()) return;
    snapshotStructure('chapter heading');
    setChapterKind(chId, 'chapter');
    await settle(chId, T('Numbered again: {name}', { name: chapterName(chId) }));
  }

  function dress() {
    if (!book || (typeof isScript === 'function' && isScript())) return;
    for (const sec of document.querySelectorAll('#chapters .chapter')) {
      const chId = sec.dataset.id;
      const head = sec.querySelector('.chapter-head');
      if (!head || head.dataset.beno) continue;
      head.dataset.beno = '1';
      const kind = chapterKind(chId);
      if (kind === 'chapter') {
        const num = head.querySelector('.ch-num');
        if (!num) continue;
        num.contentEditable = 'true';
        num.spellcheck = false;
        num.setAttribute('role', 'textbox');
        num.setAttribute('aria-label', T('Chapter heading'));
        num.classList.add('beno-num');
        num.addEventListener('keydown', (e) => {
          if (e.isComposing || e.keyCode === 229) { e.stopPropagation(); return; }
          if (e.key === 'Enter') { e.preventDefault(); num.blur(); }
          else if (e.key === 'Escape') { e.preventDefault(); num.textContent = chapterName(chId); num.blur(); }
          e.stopPropagation();
        });
        // pasted words come in plain
        num.addEventListener('paste', (e) => {
          e.preventDefault();
          const text = (e.clipboardData && e.clipboardData.getData('text/plain')) || '';
          document.execCommand('insertText', false, text.replace(/\s+/g, ' '));
        });
        num.addEventListener('blur', () => { numberEdited(chId, num); });
      } else if (kind === 'unnumbered') {
        const title = head.querySelector('.ch-title');
        if (!title) continue;
        title.dataset.ph = T('Chapter heading');
        // (NEO saves the title on blur first; then, if it's empty, the number comes back)
        title.addEventListener('blur', () => { setTimeout(() => titleCleared(chId), 0); });
      }
    }
  }

  const neoRender = renderChapters;
  window.renderChapters = function (...args) {
    const r = neoRender.apply(this, args);
    try { dress(); } catch (err) { console.warn('BENO headings', err); }
    return r;
  };
  document.addEventListener('DOMContentLoaded', () => { try { dress(); } catch { /* fine */ } });
  window.benoHeadings = { dress };
})();
