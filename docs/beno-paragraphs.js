/* ========================= BENO: PARAGRAPH FORMATS ======================== */
/* The ¶ button in the bottom bar sets the paragraphs the selection touches */
/* (or the one the caret is in) as one of:                                  */
/*   Prose       the book's ordinary paragraph                              */
/*   No indent   prose without its first-line indent (NEO's "flush")        */
/*   Poetry      lines set in from both margins, italic (NEO's own)         */
/*   Letter      a letter, a note, a document: set in, no indent (BENO)     */
/*   Script      lines of a play or film: set in, each line hanging (BENO)  */
/*   Centred     on its own line in the middle (NEO's alignment)            */
/* Letter and Script are BENO's: beno/patches.js teaches NEO's exports to   */
/* set them (the preview and its PDF, Word, EPUB, HTML). In a letter or a   */
/* script, Return starts another line of it; Return on an empty one goes    */
/* back to prose, as poetry does.                                           */

(function () {
  'use strict';
  if (typeof syncChapter !== 'function') return;
  const KINDS = [
    ['prose', 'Prose'],
    ['flush', 'No indent'],
    ['poetry', 'Poetry'],
    ['letter', 'Letter'],
    ['script', 'Script'],
    ['center', 'Centred']
  ];
  const CLASSES = ['poetry', 'flush', 'letter', 'script', 'litrpg'];
  const SKIP = '.scene-break, .ghost, .litrpg';
  const say = (m) => { try { toast(m); } catch { /* fine */ } };

  // the last selection in a chapter, kept for when a tap on the button or
  // the menu would otherwise take it away
  let kept = null;
  document.addEventListener('selectionchange', () => {
    const sel = window.getSelection();
    if (!sel || !sel.rangeCount) return;
    const r = sel.getRangeAt(0);
    let el = r.startContainer;
    if (el.nodeType === Node.TEXT_NODE) el = el.parentElement;
    if (el && el.closest && el.closest('#chapters .chapter-body')) kept = r.cloneRange();
  });

  function target() {
    if (!kept) return null;
    let el = kept.startContainer;
    if (el.nodeType === Node.TEXT_NODE) el = el.parentElement;
    const body = el && el.isConnected && el.closest ? el.closest('.chapter-body') : null;
    if (!body || body.closest('.chapter').hidden) return null;
    const chId = body.closest('.chapter').dataset.id;
    let ps = [...body.querySelectorAll(':scope > p')].filter((p) => kept.intersectsNode(p) && !p.matches(SKIP));
    if (!ps.length) {
      const own = el.closest('p');
      if (own && body.contains(own) && !own.matches(SKIP)) ps = [own];
    }
    return ps.length ? { body, chId, ps } : null;
  }

  function kindOf(p) {
    for (const c of ['poetry', 'flush', 'letter', 'script']) if (p.classList.contains(c)) return c;
    return 'prose';
  }

  function apply(kind) {
    const tg = target();
    if (!tg) { say('Tap into a paragraph first'); return; }
    const { body, chId, ps } = tg;
    snapshotStructure('paragraph format');
    if (kind === 'center') {
      const on = !ps.every((p) => p.style.textAlign === 'center');
      for (const p of ps) {
        p.style.textAlign = on ? 'center' : '';
        if (!p.getAttribute('style')) p.removeAttribute('style');
      }
    } else {
      for (const p of ps) {
        const wasPoetry = p.classList.contains('poetry');
        p.classList.remove(...CLASSES);
        if (kind !== 'prose') p.classList.add(kind);
        if (kind === 'poetry' && !wasPoetry) italicize(p);
        else if (kind !== 'poetry' && wasPoetry) romanize(p);
        if (!p.className) p.removeAttribute('class');
      }
    }
    // back where she was
    try {
      const sel = window.getSelection();
      body.focus({ preventScroll: true });
      if (kept && kept.startContainer.isConnected && kept.endContainer.isConnected) { sel.removeAllRanges(); sel.addRange(kept); }
      else caretIntoStart(ps[0]);
    } catch { caretIntoStart(ps[0]); }
    syncChapter(body, chId);
    resetNativeUndo();
    breakRun++;
  }

  /* ----------------------------- the menu ------------------------------ */
  let menu = null;
  function closeMenu() { if (menu) { menu.remove(); menu = null; } }
  function openMenu(btn) {
    closeMenu();
    const tg = target();
    const now = tg ? tg.ps.map(kindOf) : [];
    const one = now.length && now.every((k) => k === now[0]) ? now[0] : null;
    const centred = tg && tg.ps.every((p) => p.style.textAlign === 'center');
    menu = document.createElement('div');
    menu.id = 'beno-para-menu';
    menu.setAttribute('role', 'menu');
    menu.innerHTML = (tg ? '' : '<p class="bpm-hint">Tap into a paragraph, or select a few, then choose.</p>') +
      KINDS.map(([k, label]) => {
        const on = k === 'center' ? centred : k === one;
        return `<button type="button" role="menuitemradio" aria-checked="${on}" data-kind="${k}"${tg ? '' : ' disabled'}><span class="bpm-tick">${on ? '✓' : ''}</span>${label}</button>`;
      }).join('');
    // a tap here mustn't take the selection from the page
    menu.addEventListener('pointerdown', (e) => e.preventDefault());
    menu.addEventListener('mousedown', (e) => e.preventDefault());
    menu.addEventListener('click', (e) => {
      const b = e.target.closest('button[data-kind]');
      if (!b || b.disabled) return;
      e.stopPropagation();
      closeMenu();
      apply(b.dataset.kind);
    });
    document.body.appendChild(menu);
    const r = btn.getBoundingClientRect();
    const w = menu.offsetWidth;
    menu.style.left = Math.max(8, Math.min(window.innerWidth - w - 8, r.left + r.width / 2 - w / 2)) + 'px';
    menu.style.bottom = (window.innerHeight - r.top + 8) + 'px';
  }
  document.addEventListener('pointerdown', (e) => {
    if (menu && !menu.contains(e.target) && !(e.target.closest && e.target.closest('#beno-para'))) closeMenu();
  }, true);
  document.addEventListener('keydown', (e) => { if (menu && e.key === 'Escape') { e.stopPropagation(); closeMenu(); } }, true);

  function addButton() {
    const find = document.getElementById('beno-find') || document.getElementById('pocket-more');
    if (!find || document.getElementById('beno-para')) return;
    const b = document.createElement('button');
    b.id = 'beno-para';
    b.title = 'Paragraph format: prose, poetry, a letter, a script…';
    b.setAttribute('aria-label', 'Paragraph format');
    b.setAttribute('aria-haspopup', 'menu');
    b.textContent = '¶';
    b.addEventListener('pointerdown', (e) => e.preventDefault());
    b.addEventListener('mousedown', (e) => e.preventDefault());
    b.addEventListener('click', (e) => { e.stopPropagation(); menu ? closeMenu() : openMenu(b); });
    find.parentNode.insertBefore(b, find);
  }

  /* ------------------ Return in a letter or a script ------------------- */
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' || e.shiftKey || e.metaKey || e.ctrlKey || e.altKey || e.isComposing || e.keyCode === 229) return;
    const sel = window.getSelection();
    if (!sel || !sel.rangeCount || !sel.isCollapsed) return;
    let el = sel.anchorNode;
    if (el && el.nodeType === Node.TEXT_NODE) el = el.parentElement;
    const block = el && el.closest ? el.closest('#chapters .chapter-body > p.letter, #chapters .chapter-body > p.script') : null;
    if (!block) return;
    const body = block.parentElement;
    const chId = body.closest('.chapter').dataset.id;
    e.preventDefault();
    e.stopImmediatePropagation();
    try { enterRun = 0; } catch { /* fine */ }
    const kind = block.classList.contains('letter') ? 'letter' : 'script';
    if (!block.textContent.trim()) {
      snapshotStructure(kind + ' to prose');
      block.classList.remove(kind);
      if (!block.className) block.removeAttribute('class');
      placeCaret(block, 0);
      syncChapter(body, chId);
      resetNativeUndo();
      breakRun++;
      return;
    }
    document.execCommand('insertParagraph');
    const cur = caretBlock(body);
    if (cur && cur !== block) {
      cur.classList.remove(...CLASSES);
      cur.classList.add(kind);
      if (block.style.textAlign) cur.style.textAlign = block.style.textAlign;
    }
    syncChapter(body, chId);
  }, true);

  document.addEventListener('DOMContentLoaded', addButton);
  if (document.readyState !== 'loading') addButton();
  window.benoParagraphs = { apply, kindOf };
})();
