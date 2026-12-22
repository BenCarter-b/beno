/* ========================= BENO: PARAGRAPH STYLES ========================= */
/* The style button in the bottom bar shows the style of the paragraph      */
/* you're in. Tap it to change that paragraph, or all those selected:       */
/*   Prose       the book's ordinary paragraph                    ⌘⌥0       */
/*   No indent   prose without its first-line indent (NEO's)      ⌘⌥1       */
/*   Poetry      lines set in from both margins (NEO's)           ⌘⌥2       */
/*   Letter      a letter, a note, a document: set in (BENO)      ⌘⌥3       */
/*   Script      lines of a play or film, each hanging (BENO)     ⌘⌥4       */
/*   Centred     on its own line in the middle (NEO's alignment)  ⌘⌥5       */
/* A style carries on: Return gives another line of it. Return on an empty  */
/* line goes back to prose. (In a poem the first empty line is a gap        */
/* between stanzas; Return again on a second one leaves the poem.)          */
/*                                                                          */
/* "Change how styles look…" sets the slant, size, inset and alignment of   */
/* Poetry, Letter and Script, for every book: kept in library.json as       */
/* benoStyles. benoKindsCss / benoKindWord hand the same choices to NEO's   */
/* exports (see beno/patches.js).                                           */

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
  const NAME = Object.fromEntries(KINDS);
  const CLASSES = ['poetry', 'flush', 'letter', 'script', 'litrpg'];
  const STYLED = ['poetry', 'flush', 'letter', 'script'];
  const SKIP = '.scene-break, .ghost, .litrpg';
  const say = (m) => { try { toast(m); } catch { /* fine */ } };
  const blankOf = (p) => !p.textContent.trim() && !p.querySelector('.fn, img');

  /* ----------------------- how each style looks ------------------------- */
  const LOOK = {
    poetry: { slant: 'italic', size: 'normal', inset: 'normal', align: 'left' },
    letter: { slant: 'upright', size: 'normal', inset: 'normal', align: 'left' },
    script: { slant: 'upright', size: 'normal', inset: 'normal', align: 'left' }
  };
  const OPTIONS = [
    ['slant', 'Lettering', [['upright', 'Upright'], ['italic', 'Italic']]],
    ['size', 'Size', [['small', 'Smaller'], ['normal', 'As prose'], ['large', 'Larger']]],
    ['inset', 'Set in', [['none', 'Not at all'], ['normal', 'A little'], ['deep', 'A lot']]],
    ['align', 'Alignment', [['left', 'Left'], ['center', 'Centred']]]
  ];
  function lookOf(kind) {
    let own = null;
    try { own = library && library.benoStyles && library.benoStyles[kind]; } catch { /* no library yet */ }
    return { ...LOOK[kind], ...(own || {}) };
  }
  // Only what's been changed, so an untouched book prints just as it did.
  // `pre` goes before each paragraph ('.chapter ', for one).
  window.benoKindsCss = function (pre = '', side = 1.5) {
    let css = '';
    for (const kind of Object.keys(LOOK)) {
      const l = lookOf(kind);
      const d = LOOK[kind];
      const r = [];
      if (kind !== 'poetry' && l.slant === 'italic') r.push('font-style: italic');
      if (l.size !== d.size) r.push('font-size: ' + (l.size === 'small' ? '0.88em' : '1.12em'));
      if (l.inset !== d.inset) {
        const w = l.inset === 'none' ? 0 : side * 2;
        r.push(`margin-left: ${kind === 'script' ? w + 1.5 : w}em`, `margin-right: ${w}em`);
      }
      if (l.align !== d.align) r.push('text-align: center', 'text-indent: 0 !important');
      if (r.length) css += `\n${pre}p.${kind} { ${r.join('; ')}; }`;
      if (kind !== 'poetry' && l.slant === 'italic') css += `\n${pre}p.${kind} i { font-style: normal; }`;
      if (kind === 'script' && l.align === 'center') css += `\n${pre}p.script { margin-left: ${l.inset === 'none' ? 0 : l.inset === 'deep' ? side * 2 : side}em; }`;
    }
    return css + '\n';
  };
  // the same for Word: docxP's options
  window.benoKindWord = function (kind) {
    const l = lookOf(kind);
    const o = {};
    if (kind !== 'poetry' && l.slant === 'italic') o.flip = true;
    if (l.size !== 'normal') o.size = l.size === 'small' ? 21 : 27;
    if (l.align === 'center') o.align = 'center';
    const w = l.inset === 'none' ? 0 : l.inset === 'deep' ? 1440 : 720;
    const hang = kind === 'script' && l.align !== 'center' ? 720 : 0;
    if (l.inset !== 'normal' || kind !== 'poetry') o.ind = `<w:ind w:left="${w + hang}" w:right="${w}"${hang ? ` w:hanging="${hang}"` : ''}/>`;
    return o;
  };
  // the page itself. (An alignment given to one paragraph still wins.)
  function paintLooks() {
    let st = document.getElementById('beno-looks');
    if (!st) { st = document.createElement('style'); st.id = 'beno-looks'; document.head.appendChild(st); }
    let css = window.benoKindsCss('#chapters .chapter-body ', 2.5);
    for (const kind of Object.keys(LOOK)) if (lookOf(kind).align === 'center') css += `#chapters .chapter-body p.${kind}:not([style*="text-align"]) { text-align: center !important; }\n`;
    if (st.textContent !== css) st.textContent = css;
  }
  // Poetry's italic is in the words themselves (so ⌘I can take it off one):
  // with Poetry set upright, new lines aren't given it
  const neoItalicize = italicize;
  window.italicize = function (p) {
    if (lookOf('poetry').slant === 'italic') { neoItalicize(p); return; }
    if (!p.textContent.trim()) p.innerHTML = '<br>';
  };
  // …and the poems already in this book change with it
  function reslantPoems(italic) {
    if (typeof book === 'undefined' || !book) return;
    let kept = false;
    for (const body of document.querySelectorAll('#chapters .chapter-body')) {
      const ps = body.querySelectorAll(':scope > p.poetry');
      if (!ps.length) continue;
      if (!kept) { snapshotStructure('poetry lettering'); kept = true; }
      for (const p of ps) if (italic) neoItalicize(p); else romanize(p);
      syncChapter(body, body.closest('.chapter').dataset.id);
    }
    if (kept) { resetNativeUndo(); breakRun++; }
  }
  async function setLook(kind, key, value) {
    const now = { ...lookOf(kind), [key]: value };
    const own = {};
    for (const k of Object.keys(now)) if (now[k] !== LOOK[kind][k]) own[k] = now[k];
    const all = { ...(library.benoStyles || {}) };
    if (Object.keys(own).length) all[kind] = own; else delete all[kind];
    library.benoStyles = all;
    paintLooks();
    if (kind === 'poetry' && key === 'slant') reslantPoems(value === 'italic');
    if (window.benoPages) setTimeout(() => window.benoPages.settle(4), 50);
    try { await writeLibrary(library); } catch { say('BENO couldn’t save that. Try again'); }
  }

  /* --------------------- which paragraphs are meant --------------------- */
  // the last selection in a chapter, kept for when a tap on the button or
  // the menu would otherwise take it away
  let kept = null;
  function keep() {
    const sel = window.getSelection();
    if (!sel || !sel.rangeCount) return;
    const r = sel.getRangeAt(0);
    let el = r.startContainer;
    if (el.nodeType === Node.TEXT_NODE) el = el.parentElement;
    if (el && el.closest && el.closest('#chapters .chapter-body')) kept = r.cloneRange();
  }
  document.addEventListener('selectionchange', () => { keep(); tellSoon(); });

  function target() {
    keep(); // where the cursor is now: selectionchange arrives a moment late,
    //         and a quick ⌘⌥2 would otherwise style the paragraph before
    if (!kept) return null;
    let el = kept.startContainer;
    if (el.nodeType === Node.TEXT_NODE) el = el.parentElement;
    const body = el && el.isConnected && el.closest ? el.closest('.chapter-body') : null;
    if (!body || body.closest('.chapter').hidden) return null;
    const chId = body.closest('.chapter').dataset.id;
    let ps = [...body.querySelectorAll(':scope > p')].filter((p) => kept.intersectsNode(p) && !p.matches(SKIP));
    // a selection that only just reaches the start of the next paragraph
    // (a triple tap, a drag to a line's end) doesn't mean that one too
    if (ps.length > 1 && !kept.collapsed) {
      const end = ps[ps.length - 1];
      const inEnd = document.createRange();
      inEnd.selectNodeContents(end);
      if (end.contains(kept.endContainer)) {
        inEnd.setEnd(kept.endContainer, kept.endOffset);
        if (!inEnd.toString() && !blankOf(end)) ps.pop();
      }
    }
    if (!ps.length) {
      const own = el.closest('p');
      if (own && body.contains(own) && !own.matches(SKIP)) ps = [own];
    }
    return ps.length ? { body, chId, ps } : null;
  }

  function kindOf(p) {
    for (const c of STYLED) if (p.classList.contains(c)) return c;
    return 'prose';
  }
  const isCentred = (p) => p.style.textAlign === 'center';

  // A place on the page as a paragraph and a count of letters into it: it
  // holds while the markup inside the paragraph changes (poetry's italic)
  function placeOf(body, node, offset) {
    let el = node.nodeType === Node.TEXT_NODE ? node.parentElement : node;
    if (el === body) { el = body.children[Math.min(offset, body.children.length - 1)]; return el ? { p: el, n: 0 } : null; }
    while (el && el.parentElement !== body) el = el.parentElement;
    if (!el) return null;
    const r = document.createRange();
    r.selectNodeContents(el);
    r.setEnd(node, offset);
    return { p: el, n: r.toString().length };
  }
  function spotOf({ p, n }) {
    const w = document.createTreeWalker(p, NodeFilter.SHOW_TEXT);
    let last = null;
    for (let t = w.nextNode(); t; t = w.nextNode()) {
      if (n <= t.data.length) return [t, n];
      n -= t.data.length;
      last = t;
    }
    if (last) return [last, last.data.length];
    const i = p.firstElementChild && p.firstElementChild.tagName === 'I' ? p.firstElementChild : p;
    return [i, 0];
  }

  function apply(kind) {
    const tg = target();
    if (!tg) { say('Tap into a paragraph first'); return; }
    const { body, chId, ps } = tg;
    snapshotStructure('paragraph style');
    const from = placeOf(body, kept.startContainer, kept.startOffset);
    const to = placeOf(body, kept.endContainer, kept.endOffset);
    if (kind === 'center') {
      const on = !ps.every(isCentred);
      for (const p of ps) {
        p.style.textAlign = on ? 'center' : '';
        if (!p.getAttribute('style')) p.removeAttribute('style');
      }
    } else {
      for (const p of ps) {
        const wasPoetry = p.classList.contains('poetry');
        p.classList.remove(...CLASSES);
        if (kind !== 'prose') p.classList.add(kind);
        // Prose is the plain paragraph again, centring and all
        else if (isCentred(p)) { p.style.textAlign = ''; if (!p.getAttribute('style')) p.removeAttribute('style'); }
        if (kind === 'poetry' && !wasPoetry) window.italicize(p);
        else if (kind !== 'poetry' && wasPoetry) romanize(p);
        if (!p.className) p.removeAttribute('class');
      }
    }
    // back where the writer was
    body.focus({ preventScroll: true });
    if (from && to) {
      const range = document.createRange();
      range.setStart(...spotOf(from));
      range.setEnd(...spotOf(to));
      const sel = window.getSelection();
      sel.removeAllRanges();
      sel.addRange(range);
      kept = range.cloneRange();
    } else caretIntoStart(ps[0]);
    syncChapter(body, chId);
    resetNativeUndo();
    breakRun++;
    tell();
  }

  /* ----------------------- the button and its menu ---------------------- */
  let btn = null;
  let tellT = null;
  function tellSoon() { clearTimeout(tellT); tellT = setTimeout(tell, 60); }
  function tell() {
    if (!btn) return;
    let hide = true;
    try { hide = currentTab !== 'manuscript' || (typeof isScript === 'function' && !!book && isScript()); } catch { /* starting */ }
    btn.hidden = hide;
    if (hide) return;
    const tg = target();
    let name = 'Style';
    if (tg) {
      const kinds = new Set(tg.ps.map(kindOf));
      name = kinds.size > 1 ? 'Mixed' : [...kinds][0] === 'prose' && tg.ps.every(isCentred) ? NAME.center : NAME[[...kinds][0]];
    }
    const label = btn.querySelector('.bp-name');
    if (label.textContent !== name) label.textContent = name;
  }

  let menu = null;
  function closeMenu() { if (menu) { menu.remove(); menu = null; btn.setAttribute('aria-expanded', 'false'); } }
  function openMenu() {
    closeMenu();
    const tg = target();
    const now = tg ? tg.ps.map(kindOf) : [];
    const one = now.length && now.every((k) => k === now[0]) ? now[0] : null;
    const centred = !!tg && tg.ps.every(isCentred);
    menu = document.createElement('div');
    menu.id = 'beno-para-menu';
    menu.setAttribute('role', 'menu');
    menu.innerHTML = (tg ? '' : '<p class="bpm-hint">Tap into a paragraph, or select a few, then choose.</p>') +
      KINDS.map(([k, label], i) => {
        const on = k === 'center' ? centred : k === one && !(k === 'prose' && centred);
        return `<button type="button" role="menuitemradio" aria-checked="${on}" data-kind="${k}"${tg ? '' : ' disabled'}><span class="bpm-tick">${on ? '✓' : ''}</span><span class="bpm-name bpm-${k}">${label}</span><kbd>⌘⌥${i}</kbd></button>`;
      }).join('') +
      '<div class="bpm-sep"></div><button type="button" role="menuitem" data-looks><span class="bpm-tick"></span>Change how styles look…</button>';
    // a tap here mustn't take the selection from the page
    menu.addEventListener('pointerdown', (e) => e.preventDefault());
    menu.addEventListener('mousedown', (e) => e.preventDefault());
    menu.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b || b.disabled) return;
      e.stopPropagation();
      closeMenu();
      if (b.dataset.kind) apply(b.dataset.kind);
      else openLooks(STYLED.includes(one) && LOOK[one] ? one : 'poetry');
    });
    document.body.appendChild(menu);
    btn.setAttribute('aria-expanded', 'true');
    const r = btn.getBoundingClientRect();
    const w = menu.offsetWidth;
    menu.style.left = Math.max(8, Math.min(window.innerWidth - w - 8, r.left + r.width / 2 - w / 2)) + 'px';
    menu.style.bottom = (window.innerHeight - r.top + 8) + 'px';
  }
  document.addEventListener('pointerdown', (e) => {
    if (menu && !menu.contains(e.target) && !(e.target.closest && e.target.closest('#beno-para'))) closeMenu();
  }, true);
  document.addEventListener('keydown', (e) => {
    if (menu && e.key === 'Escape') { e.stopPropagation(); closeMenu(); return; }
    // ⌘⌥0 to ⌘⌥5 (by the key's place: ⌥ makes 2 a ™)
    const m = (e.metaKey || e.ctrlKey) && e.altKey && !e.shiftKey && /^Digit([0-5])$/.exec(e.code || '');
    if (!m || document.getElementById('editor-view').hidden || currentTab !== 'manuscript' || (typeof isScript === 'function' && isScript())) return;
    e.preventDefault();
    e.stopPropagation();
    closeMenu();
    apply(KINDS[Number(m[1])][0]);
  }, true);

  function addButton() {
    const find = document.getElementById('beno-find') || document.getElementById('pocket-more');
    if (!find || document.getElementById('beno-para')) return;
    btn = document.createElement('button');
    btn.id = 'beno-para';
    btn.title = 'Paragraph style';
    btn.setAttribute('aria-haspopup', 'menu');
    btn.setAttribute('aria-expanded', 'false');
    btn.innerHTML = '<span class="bp-mark" aria-hidden="true">¶</span><span class="bp-name">Style</span>';
    btn.addEventListener('pointerdown', (e) => e.preventDefault());
    btn.addEventListener('mousedown', (e) => e.preventDefault());
    btn.addEventListener('click', (e) => { e.stopPropagation(); if (menu) closeMenu(); else openMenu(); });
    find.parentNode.insertBefore(btn, find);
    // another tab, another book
    const tabs = document.getElementById('tabs');
    if (tabs) new MutationObserver(tellSoon).observe(tabs, { attributes: true, subtree: true, attributeFilter: ['class'] });
    const ev = document.getElementById('editor-view');
    if (ev) new MutationObserver(() => { closeMenu(); kept = null; paintLooks(); tellSoon(); }).observe(ev, { attributes: true, attributeFilter: ['hidden'] });
    tell();
  }

  /* ---------------------- how the styles look: the sheet ---------------- */
  const SAMPLE = {
    poetry: ['The lamps went out along the quay', 'and no one came to ask.'],
    letter: ['Dear Tom, the orchard is sold, and the house with it.', 'Yours, Ada'],
    script: ['MARA: Where were you all night, and who was with you when the lamps went out?', 'TOM: Out.']
  };
  function openLooks(kind) {
    const wrap = document.createElement('div');
    wrap.className = 'beno-sheet-backdrop';
    document.body.appendChild(wrap);
    const seg = (key, opts, cur) => '<span class="pm-seg">' + opts.map(([v, l]) => `<button type="button" data-key="${key}" data-value="${v}" aria-pressed="${v === cur}" class="${v === cur ? 'on' : ''}">${l}</button>`).join('') + '</span>';
    const draw = () => {
      const l = lookOf(kind);
      const p = SAMPLE[kind].map((x) => `<p class="${kind}">${kind === 'poetry' && l.slant === 'italic' ? `<i>${x}</i>` : x}</p>`).join('');
      wrap.innerHTML = `<div class="beno-sheet beno-looks" role="dialog" aria-label="How styles look">
        <h2>How styles look</h2>
        <div class="bl-kinds pm-seg">${Object.keys(LOOK).map((k) => `<button type="button" data-look="${k}" aria-pressed="${k === kind}" class="${k === kind ? 'on' : ''}">${NAME[k]}</button>`).join('')}</div>
        <div class="bl-sample"><p>The kettle sang on, and nobody moved to stop it.</p>${p}<p>She put the page down again.</p></div>
        ${OPTIONS.map(([key, label, opts]) => `<div class="pm-row"><span class="pm-label">${label}</span>${seg(key, opts, l[key])}</div>`).join('')}
        <p class="beno-soft">For all your books: on the page, and in the preview, PDF, Word and EPUB.</p>
        <div class="beno-row"><button class="beno-btn beno-gold" data-act="done">Done</button><button class="beno-btn" data-act="reset">Back to how it was</button></div>
      </div>
      <style>${window.benoKindsCss('.bl-sample ', 2.5)}</style>`;
    };
    draw();
    wrap.addEventListener('click', async (e) => {
      const b = e.target.closest('button');
      if (e.target === wrap || (b && b.dataset.act === 'done')) { wrap.remove(); return; }
      if (!b) return;
      if (b.dataset.look) kind = b.dataset.look;
      else if (b.dataset.key) setLook(kind, b.dataset.key, b.dataset.value);
      else if (b.dataset.act === 'reset') for (const [k, v] of Object.entries(LOOK[kind])) if (lookOf(kind)[k] !== v) setLook(kind, k, v);
      draw();
    });
    wrap.addEventListener('keydown', (e) => { if (e.key === 'Escape') wrap.remove(); });
  }

  /* ----------------- Return and Backspace inside a style ---------------- */
  const toProse = (block, body, chId, kind) => {
    snapshotStructure(kind + ' to prose');
    const prev = block.previousElementSibling;
    // leaving a poem: the empty line before this one was only the way out
    if (kind === 'poetry' && blankOf(block) && prev && prev.classList.contains('poetry') && blankOf(prev)) prev.remove();
    if (kind === 'poetry') romanize(block);
    block.classList.remove(...CLASSES);
    if (!block.className) block.removeAttribute('class');
    if (blankOf(block)) block.innerHTML = '<br>';
    placeCaret(block, 0);
    syncChapter(body, chId);
    resetNativeUndo();
    breakRun++;
    tell();
  };
  document.addEventListener('keydown', (e) => {
    const enter = e.key === 'Enter';
    if ((!enter && e.key !== 'Backspace') || e.metaKey || e.ctrlKey || e.altKey || e.isComposing) return;
    const sel = window.getSelection();
    if (!sel || !sel.rangeCount || !sel.isCollapsed) return;
    let el = sel.anchorNode;
    if (el && el.nodeType === Node.TEXT_NODE) el = el.parentElement;
    const block = el && el.closest ? el.closest('#chapters .chapter-body > p') : null;
    const kind = block && kindOf(block);
    if (!kind || kind === 'prose') return;
    const body = block.parentElement;
    const chId = body.closest('.chapter').dataset.id;

    if (!enter) {
      // Backspace at the very start: prose (NEO does this for its own two)
      if (kind !== 'letter' && kind !== 'script') return;
      const before = document.createRange();
      before.selectNodeContents(block);
      before.setEnd(sel.anchorNode, sel.anchorOffset);
      if (before.toString()) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      toProse(block, body, chId, kind);
      return;
    }

    e.preventDefault();
    e.stopImmediatePropagation();
    try { enterRun = 0; } catch { /* fine */ }
    const prev = block.previousElementSibling;
    const stanza = kind === 'poetry' && prev && prev.classList.contains('poetry') && !blankOf(prev);
    if (blankOf(block) && !stanza) { toProse(block, body, chId, kind); return; }
    if (block.querySelector('span:not(.ph-mark):not(.fn)')) stripJunkSpans(block);
    document.execCommand('insertParagraph');
    const cur = caretBlock(body);
    if (cur && cur !== block) {
      cur.classList.remove(...CLASSES);
      cur.classList.add(kind);
      if (block.style.textAlign) cur.style.textAlign = block.style.textAlign;
      if (kind === 'poetry' && blankOf(cur) && !cur.querySelector('i')) { window.italicize(cur); caretIntoStart(cur); }
    }
    syncChapter(body, chId);
    tell();
  }, true);

  function begin() {
    addButton();
    const wait = () => { try { if (library && library.shelves) { paintLooks(); return; } } catch { /* not yet */ } setTimeout(wait, 300); };
    wait();
  }
  document.addEventListener('DOMContentLoaded', begin);
  if (document.readyState !== 'loading') begin();
  window.benoParagraphs = { apply, kindOf, openLooks, setLook, lookOf };
})();
