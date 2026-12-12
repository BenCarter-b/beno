/* =========================== BENO: DARLINGS =========================== */
/* NEO fills Darlings by dragging a selection onto the Darlings tab: on a   */
/* Mac that's natural, on an iPad it barely works. So the Darlings page     */
/* gets a box at the top: paste a passage into it (or type one) and it's    */
/* kept there, like any other darling. The page also says how to send a     */
/* selection from the manuscript with the keyboard (⌘⇧D).                   */
/*                                                                          */
/* A pasted darling has no home in the book, so its Restore button becomes  */
/* "Add to the book": it goes in at the end of the chapter last written in. */
/* Everything else (saving, deleting, the darlings file) is NEO's own.      */

(function () {
  'use strict';
  const T = (s, v) => (typeof t === 'function' ? t(s, v) : s);
  const say = (msg) => { try { toast(msg); } catch { /* fine */ } };
  if (typeof renderDarlings !== 'function' || typeof restoreDarling !== 'function') return;

  const newId = () => 'd-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);

  // clipboard html → the paragraphs NEO keeps (its own paste cleaner), or
  // plain text → paragraphs
  function asParagraphs(html, text) {
    let clean = '';
    if (html && typeof cleanPasteHtml === 'function') {
      try { clean = cleanPasteHtml(html); } catch { clean = ''; }
    }
    const holder = document.createElement('div');
    holder.innerHTML = clean;
    if (!holder.textContent.trim()) {
      holder.innerHTML = '';
      for (const line of String(text || '').split(/\n+/)) {
        if (!line.trim()) continue;
        const p = document.createElement('p');
        p.textContent = line.trim();
        holder.appendChild(p);
      }
    } else if (!holder.querySelector('p')) {
      const p = document.createElement('p');
      while (holder.firstChild) p.appendChild(holder.firstChild);
      holder.appendChild(p);
    }
    // loose text between paragraphs gets a paragraph of its own
    for (const n of [...holder.childNodes]) {
      if (n.nodeType === Node.TEXT_NODE && n.textContent.trim()) { const p = document.createElement('p'); n.before(p); p.appendChild(n); }
      else if (n.nodeType === Node.TEXT_NODE) n.remove();
    }
    const paras = [...holder.children];
    return { html: holder.innerHTML, text: paras.map((p) => p.textContent).join('\n') };
  }

  async function keep(html, text) {
    if (typeof book === 'undefined' || !book) return false;
    const got = asParagraphs(html, text);
    if (!got.text.trim()) return false;
    const d = {
      id: newId(),
      html: got.html,
      text: got.text.slice(0, 20000),
      chapterId: null,
      chapterLabel: T('elsewhere'),
      pasted: true,
      date: new Date().toISOString()
    };
    darlings.unshift(d);
    try {
      await writeSidecar(book.id, 'darlings', darlings);
    } catch {
      darlings = darlings.filter((x) => x.id !== d.id);
      say(T('BENO couldn’t save to Darlings — try again'));
      return false;
    }
    renderDarlings();
    say(T('Kept in Darlings'));
    return true;
  }

  // the box at the top of the Darlings page
  function pasteBox() {
    const wrap = document.createElement('div');
    wrap.className = 'beno-dar-add';
    const box = document.createElement('div');
    box.className = 'beno-dar-box';
    box.contentEditable = 'true';
    box.spellcheck = true;
    box.setAttribute('role', 'textbox');
    box.setAttribute('aria-multiline', 'true');
    box.dataset.ph = T('Paste a passage here to keep it, or type one');
    const bar = document.createElement('div');
    bar.className = 'beno-dar-bar';
    const btn = document.createElement('button');
    btn.textContent = T('Keep');
    btn.hidden = true;
    bar.appendChild(btn);
    wrap.append(box, bar);

    const empty = () => !box.textContent.trim();
    box.addEventListener('input', () => { btn.hidden = empty(); });
    // a paste is kept at once
    box.addEventListener('paste', (e) => {
      const cd = e.clipboardData;
      if (!cd) return;
      const html = cd.getData('text/html');
      const text = cd.getData('text/plain');
      if (!html && !text) return;
      e.preventDefault();
      e.stopPropagation();
      const already = box.textContent.trim() ? box.innerHTML : '';
      if (already) {
        // typing already in the box: the paste joins it, and Keep keeps the lot
        document.execCommand('insertText', false, text);
        btn.hidden = empty();
        return;
      }
      keep(html, text);
    });
    // typed words are kept with the button, or ⌘↩
    const keepTyped = async () => {
      if (empty()) return;
      const html = box.innerHTML;
      const text = box.innerText;
      if (await keep(html, text)) { box.innerHTML = ''; btn.hidden = true; }
    };
    btn.addEventListener('click', keepTyped);
    box.addEventListener('keydown', (e) => {
      e.stopPropagation(); // the book's own keys stay out of this box
      if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); keepTyped(); }
      if (e.key === 'Escape') { box.innerHTML = ''; btn.hidden = true; box.blur(); }
    });
    return wrap;
  }

  // NEO's list, with the box on top and words that fit an iPad
  const neoRender = renderDarlings;
  window.renderDarlings = function () {
    const list = document.getElementById('darlings-list');
    const typing = list && list.querySelector('.beno-dar-box');
    const keepTyping = typing && document.activeElement === typing && typing.textContent.trim() ? typing.innerHTML : null;
    neoRender();
    if (!list) return;
    const emptyNote = list.querySelector('.darlings-empty');
    if (emptyNote) {
      emptyNote.innerHTML = `${T('When a beautiful paragraph is gumming up the works, keep it here.')}<br>${T('Paste it into the box above — or select it in the manuscript and press {key}.', { key: typeof KDA !== 'undefined' ? KDA : '⌘⇧D' })}<br>${T('It leaves your manuscript but it is never lost.')}`;
    }
    const box = pasteBox();
    list.prepend(box);
    if (keepTyping) {
      const b = box.querySelector('.beno-dar-box');
      b.innerHTML = keepTyping;
      box.querySelector('button').hidden = false;
    }
    // a pasted darling goes into the book, not "back"
    for (const d of darlings) {
      if (!d.pasted) continue;
      const i = darlings.indexOf(d);
      const card = list.querySelectorAll('.darling')[i];
      const b = card && card.querySelector('.d-restore');
      if (b) b.textContent = T('Add to the book');
    }
  };

  const neoRestore = restoreDarling;
  window.restoreDarling = async function (id) {
    const d = darlings.find((x) => x.id === id);
    if (!d || !d.pasted) return neoRestore(id);
    // at the end of the chapter last written in (or the last chapter)
    const order = book.chapterOrder || [];
    let chId = typeof currentChapterId !== 'undefined' && order.includes(currentChapterId) ? currentChapterId : order[order.length - 1];
    snapshotStructure('darling restore');
    switchTab('manuscript');
    if (!chId) { newChapter(); chId = book.chapterOrder[0]; }
    const body = document.querySelector(`.chapter[data-id="${chId}"] .chapter-body`);
    if (!body) return;
    // an empty last line takes the passage in its place
    const last = body.lastElementChild;
    const blank = last && last.tagName === 'P' && !last.textContent.trim() && !last.querySelector('img,span');
    const holder = document.createElement('div');
    holder.innerHTML = d.html || '';
    const first = holder.firstElementChild;
    if (blank) last.remove();
    body.append(...holder.childNodes);
    syncChapter(body, chId);
    breakRun++;
    clearTimeout(saveTimers[chId]);
    try {
      await persistChapter(chId);
    } catch {
      say(T('BENO couldn’t save the chapter, so the passage stays in Darlings too'));
      return;
    }
    darlings = darlings.filter((x) => x.id !== id);
    await writeSidecar(book.id, 'darlings', darlings);
    updateCounters();
    if (first) first.scrollIntoView({ behavior: 'smooth', block: 'center' });
    say(T('Added to the end of {label}', { label: chapterName(chId) }));
  };

  window.benoDarlings = { keep, asParagraphs };
})();
