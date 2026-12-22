/* =========================== BENO: PREVIEW =========================== */
/* See the book the way it will come out, before exporting it.           */
/*                                                                       */
/*   Printed book: the pages NEO sets for a paperback (buildPrintHtml in  */
/*   NEO's app/print.js), laid out by the same Paged.js and hyphenation   */
/*   desktop NEO uses: title page, copyright, chapters on right-hand      */
/*   pages, running heads, page numbers, drop caps. Shown as facing-page  */
/*   spreads or one page at a time, at any of the four trim sizes.        */
/*                                                                       */
/*   Ebook: the EPUB NEO exports (buildEpubEntries), its own pages and    */
/*   stylesheet in their reading order, on an e-reader-sized screen that  */
/*   turns pages, with text size and page colour like a real reader.     */
/*                                                                       */
/* Nothing here changes the book or how NEO exports it: the preview only  */
/* reads. Opened from the ⋯ sheet (Preview, in the Export row).          */

(function () {
  'use strict';

  const T = (s, v) => (typeof t === 'function' ? t(s, v) : s);
  const esc = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const ls = {
    get: (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : v; } catch { return d; } },
    set: (k, v) => { try { localStorage.setItem(k, String(v)); } catch { /* fine */ } }
  };
  const say = (msg) => { try { if (typeof toast === 'function') toast(msg); } catch { /* fine */ } };

  // NEO's own pieces, read when the preview opens (they're top-level in its scripts)
  const openBook = () => { try { return typeof book !== 'undefined' ? book : null; } catch { return null; } };
  const isScreenplay = () => { try { return typeof isScript === 'function' && isScript(); } catch { return false; } };
  const currentChapter = () => { try { return typeof currentChapterId !== 'undefined' ? currentChapterId : null; } catch { return null; } };
  const trims = () => { try { return PRINT_TRIMS; } catch { return [{ id: '5.5x8.5', label: '5.5 × 8.5 in', size: 11, outside: 0.65, perPage: 290 }]; } };
  const TRIM_SHORT = { '5x8': '5 × 8', '5.25x8': '5¼ × 8', '5.5x8.5': '5½ × 8½', '6x9': '6 × 9' };

  function exportData(scope) {
    if (scope === 'chapter') {
      const ch = currentChapter();
      const one = ch && typeof chapterExportData === 'function' ? chapterExportData(ch) : null;
      if (one) return one;
    }
    return bookExportData();
  }

  /* ----------------------------- hyphenation ----------------------------- */
  // desktop NEO hyphenates the printed book's prose in main.js before laying
  // it out; the same patterns and the same rules here (BENO carries English)
  const HYPHEN_LANGS = { en: 'en-us', 'en-us': 'en-us', 'en-gb': 'en-gb', 'en-au': 'en-gb' };
  const hyphenators = {};
  function loadScript(src) {
    return new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = src;
      s.onload = resolve;
      s.onerror = () => reject(new Error('could not load ' + src));
      document.head.appendChild(s);
    });
  }
  async function hyphenatorFor(lang) {
    const code = String(lang || 'en').toLowerCase();
    const key = HYPHEN_LANGS[code] || HYPHEN_LANGS[code.split('-')[0]];
    if (!key) return null;
    if (key in hyphenators) return hyphenators[key];
    try {
      if (typeof window.createHyphenator !== 'function') await loadScript('print/hyphen/hyphen.js');
      const global = 'hyphenationPatterns' + key.split('-').map((x) => x[0].toUpperCase() + x.slice(1)).join('');
      if (!window[global]) await loadScript('print/hyphen/patterns/' + key + '.js');
      hyphenators[key] = window.createHyphenator(window[global], { hyphenChar: '­', minWordLength: 6 });
    } catch (err) {
      console.warn('BENO preview: no hyphenation', err);
      hyphenators[key] = null;
    }
    return hyphenators[key];
  }
  // (main.js hyphenateWord / hyphenateHtml, as they are there)
  function hyphenateWord(word, hy, nouns) {
    if (!nouns && /^\p{Lu}/u.test(word)) return word;
    const h = hy(word);
    if (h === word) return word;
    let out = '';
    let at = 0;
    const letters = word.length;
    for (const ch of h) {
      if (ch === '­') { if (at >= 3 && letters - at >= 3) out += ch; continue; }
      out += ch;
      at++;
    }
    return out;
  }
  async function hyphenateHtml(html, lang) {
    const hy = await hyphenatorFor(lang);
    if (!hy) return html;
    const nouns = /^de\b/i.test(String(lang || ''));
    return html.replace(/(<p\b[^>]*\bclass="[^"]*\bhy\b[^"]*"[^>]*>)([\s\S]*?)(<\/p>)/g, (m, open, inner, close) => {
      const parts = inner.split(/(<[^>]+>|&[#\w]+;)/);
      let lastText = -1;
      parts.forEach((part, i) => { if (i % 2 === 0 && /\p{L}/u.test(part)) lastText = i; });
      return open + parts.map((part, i) => {
        if (i % 2 === 1) return part;
        const words = part.split(/([\p{L}\p{M}]+)/u);
        let lastWord = -1;
        if (i === lastText) words.forEach((w, k) => { if (k % 2 === 1) lastWord = k; });
        return words.map((w, k) => (k % 2 === 1 && k !== lastWord && w.length >= 6 ? hyphenateWord(w, hy, nouns) : w)).join('');
      }).join('') + close;
    });
  }

  // The drop cap, set right in Safari. NEO's cap is "2.15 3": a little
  // taller than two lines, sunk three, which Chrome (the Mac app) sets two
  // lines deep but Safari sets a line lower, under a full first line. Safari
  // takes "2.15 2" for the same cap. (Found by engine: Chrome knows the
  // plain initial-letter, Safari only its -webkit- one.)
  // And an opening quote mark: inside the cap it came out as big as the
  // letter. It hangs in the margin instead, smaller, level with the cap's
  // top; it's still the paragraph's own text, so copying and search find it.
  const OPEN_QUOTE = /^((?:<(?:i|b|em|strong|span)\b[^>]*>)*)([“‘"'«„‚])/;
  function setDropCap(html) {
    let found = false;
    html = html.replace(/(<p class="hy first"[^>]*>)([\s\S]*?)(<\/p>)/g, (m, open, inner, close) => {
      const q = OPEN_QUOTE.exec(inner);
      if (!q) return m;
      found = true;
      return open + q[1] + `<span class="beno-dq">${q[2]}</span>` + inner.slice(q[0].length) + close;
    });
    let css = '';
    const safari = typeof CSS !== 'undefined' && CSS.supports && !CSS.supports('initial-letter', '2') && CSS.supports('-webkit-initial-letter', '2');
    if (safari) css += 'p.first:not(.dialogue)::first-letter { -webkit-initial-letter: 2.15 2; }';
    if (found) css += 'p.first { position: relative; } p.first .beno-dq { position: absolute; right: 100%; top: 0.05em; font-size: 1.9em; line-height: 1; margin-right: 0.04em; }' +
      ' p.first.dialogue .beno-dq { position: static; font-size: inherit; margin: 0; }';
    return css ? splice(html, '</head>', `<style>${css}</style>`, false) : html;
  }

  // KDP's inside margin for a page count (main.js kdpGutter)
  const gutterFor = (pages) => (pages <= 150 ? 0.375 : pages <= 300 ? 0.5 : pages <= 500 ? 0.625 : pages <= 700 ? 0.75 : 0.875) + 0.25;

  // the choices the Paperback dialog would start with on the desktop
  function paperbackOptions(trim, title) {
    let author = {};
    try { author = (typeof currentAuthor === 'function' && currentAuthor()) || {}; } catch { /* none */ }
    const ap = author.print || {};
    const bp = (openBook() || {}).print || {};
    // BENO: no plea for reviews unless the writer turns one on and writes
    // it (the "Note at the end" button); NEO's stock Amazon wording never
    const words = String(ap.reviewText || '').split('{title}').join(title).trim();
    const alsoText = typeof ap.alsoByText === 'string' ? ap.alsoByText : '';
    return {
      trim,
      paper: bp.paper || 'cream',
      isbn: bp.isbn || '',
      fiction: bp.fiction !== false,
      review: ap.review === true && !!words,
      reviewWords: words,
      links: { website: ap.website || '', newsletter: ap.newsletter || '', email: ap.email || '', social: ap.social || '' },
      alsoBy: alsoText ? alsoText.split('\n').map((x) => x.trim()).filter(Boolean) : []
    };
  }

  // "5.5in" and the like, in CSS pixels
  function cssPx(v) {
    const m = String(v || '').trim().match(/^([\d.]+)\s*(in|mm|cm|pt|px)?$/);
    if (!m) return 0;
    return parseFloat(m[1]) * ({ in: 96, mm: 96 / 25.4, cm: 96 / 2.54, pt: 96 / 72, px: 1 }[m[2] || 'px']);
  }

  let pagedSource = null;
  async function pagedPolyfill() {
    if (pagedSource) return pagedSource;
    const r = await fetch('print/paged.polyfill.js');
    if (!r.ok) throw new Error('page layout engine missing (' + r.status + ')');
    pagedSource = (await r.text()).replace(/<\/script/gi, '<\\/script');
    return pagedSource;
  }
  // (spliced by position, as main.js does: the library holds "$&"-like text)
  const splice = (s, tag, add, last) => {
    const i = last ? s.lastIndexOf(tag) : s.indexOf(tag);
    return i < 0 ? s + add : s.slice(0, i) + add + s.slice(i);
  };

  /* ------------------------------ the overlay ----------------------------- */
  let pv = null; // { el, view, run, ... } while open

  function open(view) {
    const b = openBook();
    if (!b) { say(T('Open a book first')); return; }
    if (isScreenplay()) { say('Preview is for books. A script exports as Fountain or Final Draft, set the way scripts print.'); return; }
    if (pv) return;
    try { if (typeof flushAllSaves === 'function') flushAllSaves(); } catch { /* the words are on screen either way */ }
    const el = document.createElement('div');
    el.id = 'beno-pv';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-label', 'Export preview');
    el.innerHTML = `
      <header class="bpv-bar">
        <button class="bpv-close" data-a="close" aria-label="Close preview">✕</button>
        <div class="bpv-tabs" role="tablist">
          <button role="tab" data-v="print">Printed book</button>
          <button role="tab" data-v="ebook">Ebook</button>
        </div>
        <span class="bpv-title">${esc(b.title || T('Untitled'))}</span>
      </header>
      <div class="bpv-opts"></div>
      <div class="bpv-stage">
        <div class="bpv-scroll"><iframe class="bpv-frame" title="Preview" sandbox="allow-same-origin allow-scripts allow-modals"></iframe></div>
        <div class="bpv-status" role="status"></div>
      </div>
      <footer class="bpv-foot">
        <span class="bpv-info"></span>
        <span class="bpv-actions"></span>
      </footer>`;
    document.body.appendChild(el);
    pv = { el, frame: el.querySelector('.bpv-frame'), run: 0, view: null };
    el.addEventListener('click', onClick);
    window.addEventListener('keydown', onKey, true);
    window.addEventListener('resize', onResize);
    if (window.benoHealth) window.benoHealth.note('the preview');
    show(view || ls.get('beno-pv-view', 'print'));
  }

  function close() {
    if (!pv) return;
    pv.run++; // anything still laying out stops mattering
    // hand the pages' memory back now, not whenever Safari gets round to it
    try { pv.frame.onload = null; pv.frame.srcdoc = ''; } catch { /* fine */ }
    if (window.benoHealth) window.benoHealth.note();
    window.removeEventListener('keydown', onKey, true);
    window.removeEventListener('resize', onResize);
    pv.el.remove();
    pv = null;
  }

  function onClick(e) {
    const b = e.target.closest('button');
    if (!b || !pv) return;
    if (b.dataset.a === 'close') { close(); return; }
    if (b.dataset.v) { show(b.dataset.v); return; }
    if (pv.view && pv.view.click) pv.view.click(b);
  }

  function onKey(e) {
    if (!pv) return;
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); return; }
    // the editor underneath shouldn't hear anything while the preview is up
    e.stopPropagation();
    if (pv.view && pv.view.key) pv.view.key(e);
  }

  let resizeTimer = null;
  function onResize() {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => { if (pv && pv.view && pv.view.resize) pv.view.resize(); }, 150);
  }

  function show(name) {
    if (!pv) return;
    if (name !== 'print' && name !== 'ebook') name = 'print';
    ls.set('beno-pv-view', name);
    pv.run++;
    pv.el.querySelectorAll('.bpv-tabs button').forEach((x) => x.setAttribute('aria-selected', String(x.dataset.v === name)));
    pv.el.dataset.view = name;
    pv.el.querySelectorAll('.bpv-turn').forEach((x) => x.remove());
    pv.frame.style.width = pv.frame.style.height = '';
    status('');
    pv.view = name === 'print' ? printView() : ebookView();
    pv.view.start();
  }

  const $ = (sel) => pv.el.querySelector(sel);
  const status = (msg, bad) => {
    if (!pv) return;
    const s = $('.bpv-status');
    s.hidden = !msg;
    s.textContent = msg || '';
    s.classList.toggle('bpv-bad', !!bad);
  };
  const seg = (name, opts, cur) => `<span class="bpv-seg" data-group="${name}">` +
    opts.map(([v, l]) => `<button data-${name}="${esc(v)}" class="${String(v) === String(cur) ? 'on' : ''}">${l}</button>`).join('') + '</span>';
  const setSeg = (name, v) => pv.el.querySelectorAll(`[data-group="${name}"] button`).forEach((x) => x.classList.toggle('on', x.dataset[name] === String(v)));

  // the frame takes a whole new document each time; a run that's been
  // overtaken (another trim chosen, the tab switched) leaves quietly
  function load(html) {
    return new Promise((resolve) => {
      const f = pv.frame;
      f.onload = () => { f.onload = null; resolve(f.contentDocument); };
      f.srcdoc = html;
    });
  }

  function doExport(format) {
    close();
    try {
      if (typeof window.doExport === 'function') window.doExport(format);
      else if (window.pocketMenu) window.pocketMenu({ type: 'export', format });
    } catch (err) { say('Couldn’t export: ' + (err && err.message || err)); }
  }

  /* ---------------------------- printed book ---------------------------- */
  function printView() {
    const b = openBook();
    let trim = ls.get('beno-pv-trim', (b.print && b.print.trim) || '5.5x8.5');
    if (!trims().some((x) => x.id === trim)) trim = '5.5x8.5';
    // spreads when the iPad is on its side, a page at a time when it's
    // upright, until the writer picks one
    const stage = $('.bpv-stage');
    let layout = ls.get('beno-pv-layout', stage.clientWidth > stage.clientHeight ? 'spread' : 'single');
    let scope = 'book';
    let pages = 0;
    let doc = null;
    const paper = ((b.print || {}).paper || 'cream');
    const hasChapter = !!currentChapter();

    function bar() {
      $('.bpv-opts').innerHTML =
        seg('trim', trims().map((x) => [x.id, TRIM_SHORT[x.id] || x.label]), trim) +
        seg('layout', [['spread', 'Spreads'], ['single', 'Pages']], layout) +
        (hasChapter ? seg('scope', [['book', 'Whole book'], ['chapter', 'This chapter']], scope) : '') +
        `<button class="bpv-btn bpv-note" data-act="note">Note at the end: ${noteOn() ? 'On' : 'Off'}</button>`;
      $('.bpv-actions').innerHTML =
        '<button class="bpv-btn" data-act="docx">Export Word</button>' +
        '<button class="bpv-btn bpv-gold" data-act="pdf">Save as PDF…</button>';
    }

    async function render() {
      const run = ++pv.run;
      pages = 0;
      doc = null;
      $('.bpv-info').textContent = '';
      $('.bpv-scroll').classList.add('bpv-busy');
      status('Setting the pages…');
      try {
        const d = exportData(scope);
        const tr = trims().find((x) => x.id === trim) || trims()[0];
        const words = d.sections.reduce((n, s) => n + s.paras.reduce((m, p) => m + (typeof countWords === 'function' ? countWords(p.text || '') : String(p.text || '').split(/\s+/).filter(Boolean).length), 0), 0);
        const guess = Math.round(words / (tr.perPage || 290)) + d.sections.length * 1.5 + 8;
        const opts = paperbackOptions(trim, d.title);
        let html = buildPrintHtml(d, { ...opts, fonts: await exportFontFaces(d) });
        html = setDropCap(html);
        html = await hyphenateHtml(html, d.language);
        html = html.replace(/__NEO_GUTTER__/g, gutterFor(Math.max(24, guess)).toFixed(3) + 'in');
        const paged = await pagedPolyfill();
        if (!pv || run !== pv.run) return;
        // page 1 is the story's first page, as on the desktop (main.js renderPaged)
        html = splice(html, '</body>', '<script>window.PagedPolyfill.preview().then(function () {' +
          'var pp = [].slice.call(document.querySelectorAll(".pagedjs_page"));' +
          'var s = pp.findIndex(function (p) { return p.querySelector(".pg1:not([data-split-from])"); });' +
          'if (s >= 0) pp.forEach(function (p, i) { p.style.counterReset = "page " + (i >= s ? i - s + 1 : 0); p.style.counterIncrement = "none"; });' +
          'window.__neoPages = pp.length; }, function (e) { window.__neoPagedError = String(e && e.stack || e); });</script>', true);
        // Two things that made a page's last line come out half empty and
        // stretched wide, where a paragraph runs over onto the next page:
        // the browser's own widows/orphans rule, which Paged.js lays out
        // around but cuts a line short for; and "pretty" wrapping, which
        // rewraps a paragraph's last lines once the page has been cut
        // (Safari more than most). Both off: a page can now start or end on
        // a paragraph's single line, which is the lesser blemish.
        html = splice(html, '</head>', '<style>p { widows: 1 !important; orphans: 1 !important; } p.hy { text-wrap: wrap !important; }</style>', false);
        html = splice(html, '</head>', '<script>window.PagedConfig = { auto: false };</script><script>' + paged + '</script>', false);
        const d2 = await load(html);
        if (!pv || run !== pv.run) return;
        // wait for Paged.js, saying how far it's got
        const started = Date.now();
        for (;;) {
          if (!pv || run !== pv.run) return;
          const w = pv.frame.contentWindow;
          if (w && w.__neoPagedError) throw new Error(String(w.__neoPagedError).split('\n')[0]);
          if (w && w.__neoPages) { pages = w.__neoPages; break; }
          const n = d2.querySelectorAll('.pagedjs_page').length;
          status(n ? `Setting the pages… ${n}` : 'Setting the pages…');
          if (Date.now() - started > 10 * 60 * 1000) throw new Error('Page layout took too long');
          await new Promise((r) => setTimeout(r, 200));
        }
        doc = d2;
        d2.addEventListener('keydown', onKey, true);
        dress(doc, paper);
        fit();
        $('.bpv-scroll').classList.remove('bpv-busy');
        $('.bpv-scroll').scrollTop = 0;
        status('');
        $('.bpv-info').textContent = `${pages} pages · ${TRIM_SHORT[trim] || trim} in` + (scope === 'chapter' ? ' · this chapter only' : '');
      } catch (err) {
        if (!pv || run !== pv.run) return;
        try { window.neo.logError('preview: ' + (err && err.stack || err)); } catch { /* fine */ }
        status('Couldn’t lay out the pages: ' + (err && err.message || err), true);
      }
    }

    function click(btn) {
      if (btn.dataset.trim) { trim = btn.dataset.trim; ls.set('beno-pv-trim', trim); setSeg('trim', trim); render(); return; }
      if (btn.dataset.scope) { scope = btn.dataset.scope; setSeg('scope', scope); render(); return; }
      if (btn.dataset.layout) { layout = btn.dataset.layout; ls.set('beno-pv-layout', layout); setSeg('layout', layout); if (doc) { doc.documentElement.classList.toggle('bpv-single', layout === 'single'); fit(); } return; }
      if (btn.dataset.act === 'docx') { doExport('docx'); return; }
      if (btn.dataset.act === 'pdf') { savePdf(); return; }
      if (btn.dataset.act === 'note') { noteSheet(); return; }
    }

    // A note to the reader on the last page: off unless she writes one
    function author() { try { return (typeof currentAuthor === 'function' && currentAuthor()) || null; } catch { return null; } }
    function noteOn() { const a = author(); const ap = (a && a.print) || {}; return ap.review === true && !!String(ap.reviewText || '').trim(); }
    function noteSheet() {
      const a = author();
      if (!a) return;
      const ap = a.print || {};
      const old = pv.el.querySelector('.bpv-sheet');
      if (old) old.remove();
      const sh = document.createElement('div');
      sh.className = 'bpv-sheet';
      sh.innerHTML = `<div class="bpv-sheet-box" role="dialog" aria-label="Note at the end">
          <h3>A note at the end of the book</h3>
          <label class="bpv-check"><input type="checkbox" class="bpv-note-on"> Put a page after the story, headed “Thank You for Reading”</label>
          <textarea class="bpv-note-text" rows="5" placeholder="Your own words to the reader. {title} stands for the book’s title."></textarea>
          <p class="bpv-sheet-hint">Off, there’s no page at all. It’s only ever your words: nothing is added for you.</p>
          <div class="bpv-sheet-end"><button class="bpv-btn" data-s="cancel">Cancel</button><button class="bpv-btn bpv-gold" data-s="done">Done</button></div>
        </div>`;
      const on = sh.querySelector('.bpv-note-on');
      const text = sh.querySelector('.bpv-note-text');
      on.checked = ap.review === true;
      text.value = ap.reviewText || '';
      text.disabled = !on.checked;
      on.addEventListener('change', () => { text.disabled = !on.checked; if (on.checked) text.focus(); });
      sh.addEventListener('keydown', (e) => e.stopPropagation(), true);
      sh.addEventListener('click', async (e) => {
        const b = e.target.closest('[data-s]');
        if (!b && e.target !== sh) return;
        if (!b || b.dataset.s === 'cancel') { sh.remove(); return; }
        const words = text.value.replace(/\r/g, '').trim();
        a.print = { ...ap, review: on.checked && !!words, reviewText: words };
        sh.remove();
        try { await writeLibrary(library); } catch { say('BENO couldn’t save that — try again'); return; }
        const nb = pv.el.querySelector('.bpv-note');
        if (nb) nb.textContent = `Note at the end: ${noteOn() ? 'On' : 'Off'}`;
        render();
      });
      pv.el.appendChild(sh);
    }

    // the pages as a book on a desk: facing pages, the spine's shadow, paper
    function dress(d, paperName) {
      const st = d.createElement('style');
      st.textContent = `
@media screen {
  html { background: #3d3a36; }
  html, body { margin: 0; overflow-x: hidden; }
  /* scaled to the screen as a picture (transform), never re-laid out:
     a zoom made Safari rewrap the lines Paged.js had already set */
  .pagedjs_pages { display: flex; flex-wrap: wrap; align-items: flex-start; width: calc(var(--pagedjs-width) * 2); padding: 28px 0 40px; row-gap: 28px;
    transform-origin: top left; transform: scale(var(--bpv-z, 1)); margin: 0 0 var(--bpv-mb, 0px) var(--bpv-ml, 0px) !important; }
  /* only the pages near the screen are drawn: a whole novel's worth at
     once is more than an iPad has memory for */
  .pagedjs_page { content-visibility: auto; margin: 0 !important; flex: none; background: ${paperName === 'white' ? '#ffffff' : '#fbf6ea'}; box-shadow: 0 3px 14px rgba(0, 0, 0, .45); }
  .pagedjs_first_page { margin-left: var(--pagedjs-width) !important; }
  .pagedjs_left_page { background-image: linear-gradient(to left, rgba(0, 0, 0, .10), rgba(0, 0, 0, 0) 22px); }
  .pagedjs_right_page { background-image: linear-gradient(to right, rgba(0, 0, 0, .10), rgba(0, 0, 0, 0) 22px); }
  html.bpv-single .pagedjs_pages { width: var(--pagedjs-width); flex-direction: column; }
  html.bpv-single .pagedjs_first_page { margin-left: 0 !important; }
}`;
      d.head.appendChild(st);
      d.documentElement.classList.toggle('bpv-single', layout === 'single');
    }

    // as big as the screen allows: a whole spread (or page) across
    function fit() {
      if (!doc || !pv) return;
      const pagesEl = doc.querySelector('.pagedjs_pages');
      const page = doc.querySelector('.pagedjs_page');
      if (!pagesEl || !page) return;
      const pw = cssPx(getComputedStyle(doc.documentElement).getPropertyValue('--pagedjs-width')) || page.offsetWidth;
      const want = (layout === 'single' ? pw : pw * 2) + 32;
      const room = $('.bpv-stage').clientWidth;
      const z = Math.max(0.3, Math.min(1.6, room / want));
      const r = doc.documentElement.style;
      r.setProperty('--bpv-z', z.toFixed(4));
      // the layout box keeps its full size under a transform: centre the
      // scaled pages, and let the scroll end where they do
      r.setProperty('--bpv-ml', Math.max(0, (room - pagesEl.offsetWidth * z) / 2).toFixed(1) + 'px');
      r.setProperty('--bpv-mb', (pagesEl.offsetHeight * (z - 1)).toFixed(1) + 'px');
    }

    // the iPad's print sheet: Save to Files, or pinch out on the preview
    // there and Share → Save to Files, makes the PDF
    function savePdf() {
      if (!doc) { say('Wait for the pages to finish setting first.'); return; }
      try {
        pv.frame.contentWindow.focus();
        pv.frame.contentWindow.print();
      } catch (err) { say('Couldn’t open printing: ' + (err && err.message || err)); }
    }

    function key(e) {
      const sc = $('.bpv-scroll');
      const w = pv.frame.contentWindow;
      const by = (dy) => { e.preventDefault(); sc.scrollBy({ top: dy }); try { w.scrollBy({ top: dy }); } catch { /* fine */ } };
      if (e.key === 'ArrowDown' || e.key === 'PageDown' || e.key === ' ') by(sc.clientHeight * 0.85);
      else if (e.key === 'ArrowUp' || e.key === 'PageUp') by(-sc.clientHeight * 0.85);
    }

    return { start: () => { bar(); render(); }, click, resize: fit, key };
  }

  /* -------------------------------- ebook ------------------------------- */
  const THEMES = {
    paper: { bg: '#ffffff', fg: '#1b1b1b', label: 'Paper' },
    sepia: { bg: '#f3eadb', fg: '#4a3b2a', label: 'Sepia' },
    night: { bg: '#141414', fg: '#cfcac0', label: 'Night' }
  };
  const B64_MIME = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', gif: 'image/gif', ttf: 'font/ttf', otf: 'font/otf', woff: 'font/woff', woff2: 'font/woff2' };

  function ebookView() {
    let size = parseInt(ls.get('beno-pv-ebook-size', '100'), 10) || 100;
    let theme = ls.get('beno-pv-ebook-theme', 'paper');
    if (!THEMES[theme]) theme = 'paper';
    let scope = 'book';
    let doc = null;
    let page = 0;
    let count = 1;
    const hasChapter = !!currentChapter();

    function bar() {
      $('.bpv-opts').innerHTML =
        `<span class="bpv-seg" data-group="size"><button data-size="-1" aria-label="Smaller text">A−</button><button data-size="1" aria-label="Larger text">A+</button></span>` +
        seg('theme', Object.entries(THEMES).map(([k, v]) => [k, v.label]), theme) +
        (hasChapter ? seg('scope', [['book', 'Whole book'], ['chapter', 'This chapter']], scope) : '');
      $('.bpv-actions').innerHTML = '<button class="bpv-btn bpv-gold" data-act="epub">Export EPUB</button>';
    }

    // the EPUB, read back in its spine order into one flowing page
    async function bookHtml() {
      const d = exportData(scope);
      const entries = await buildEpubEntries(d);
      const files = new Map(entries.map((x) => [x.path, x]));
      const dataUrl = (name) => {
        const f = files.get('OEBPS/' + name);
        if (!f) return null;
        const ext = name.split('.').pop().toLowerCase();
        return f.base64 ? `data:${B64_MIME[ext] || 'application/octet-stream'};base64,${f.content}` : null;
      };
      const opf = new DOMParser().parseFromString((files.get('OEBPS/content.opf') || {}).content || '', 'application/xml');
      const hrefOf = {};
      opf.querySelectorAll('manifest > item').forEach((it) => { hrefOf[it.getAttribute('id')] = it.getAttribute('href'); });
      const spine = [...opf.querySelectorAll('spine > itemref')]
        .filter((r) => r.getAttribute('linear') !== 'no' || r.getAttribute('idref') === 'cover')
        .map((r) => hrefOf[r.getAttribute('idref')]).filter(Boolean);
      let css = String((files.get('OEBPS/style.css') || {}).content || '');
      css = css.replace(/url\((["']?)([^)"']+)\1\)/g, (m, q, u) => { const du = dataUrl(u); return du ? `url("${du}")` : m; });
      const parts = [];
      for (const href of spine) {
        const f = files.get('OEBPS/' + href);
        if (!f) continue;
        let x = new DOMParser().parseFromString(f.content, 'application/xhtml+xml');
        if (x.querySelector('parsererror')) x = new DOMParser().parseFromString(f.content, 'text/html');
        const body = x.querySelector('body');
        if (!body) continue;
        body.querySelectorAll('img[src], image').forEach((img) => {
          const src = img.getAttribute('src') || img.getAttribute('xlink:href') || img.getAttribute('href');
          const du = src && dataUrl(src);
          if (du) { img.setAttribute('src', du); img.removeAttribute('xlink:href'); }
        });
        // links between the book's own pages stay inside the preview
        body.querySelectorAll('a[href]').forEach((a) => {
          const h = a.getAttribute('href');
          if (/^[a-z]+:/i.test(h)) { a.setAttribute('target', '_blank'); return; }
          a.setAttribute('href', '#bpv-' + h.split('#')[0].replace(/[^\w-]/g, '_'));
        });
        const cls = [href === 'cover.xhtml' ? 'bpv-cover' : '', body.getAttribute('class') || ''].join(' ').trim();
        parts.push(`<section class="bpv-doc ${esc(cls)}" id="bpv-${href.replace(/[^\w-]/g, '_')}">${body.innerHTML}</section>`);
      }
      return { title: d.title, lang: d.language || 'en', css, body: parts.join('\n') };
    }

    async function render() {
      const run = ++pv.run;
      doc = null;
      $('.bpv-info').textContent = '';
      $('.bpv-scroll').classList.add('bpv-busy');
      status('Making the ebook…');
      try {
        const bk = await bookHtml();
        if (!pv || run !== pv.run) return;
        const d = await load(`<!DOCTYPE html><html lang="${esc(bk.lang)}"><head><meta charset="utf-8"><title>${esc(bk.title)}</title>
<style>${bk.css}</style>
<style>
html, body { margin: 0 !important; padding: 0 !important; height: 100%; overflow: hidden; }
body { background: var(--bg); color: var(--fg); }
#bpv-flow { box-sizing: content-box; height: var(--h); padding: var(--py) var(--px); column-width: var(--cw); column-gap: var(--gap); column-fill: auto; overflow: hidden; font-size: var(--fs); }
#bpv-flow .bpv-doc + .bpv-doc { break-before: column; }
#bpv-flow img { max-width: 100%; max-height: var(--h); height: auto; }
#bpv-flow .bpv-cover { height: var(--h); display: flex; align-items: center; justify-content: center; text-align: center; }
#bpv-flow .bpv-cover * { margin: 0; }
#bpv-flow a { color: inherit; }
</style></head><body><div id="bpv-flow">${bk.body}</div></body></html>`);
        if (!pv || run !== pv.run) return;
        doc = d;
        // swipes and taps on the page turn it, as on a reader
        let sx = null;
        d.addEventListener('touchstart', (e) => { sx = e.touches[0].clientX; }, { passive: true });
        d.addEventListener('touchend', (e) => {
          if (sx == null) return;
          const dx = e.changedTouches[0].clientX - sx;
          sx = null;
          if (Math.abs(dx) > 40) turn(dx < 0 ? 1 : -1);
        }, { passive: true });
        d.addEventListener('click', (e) => {
          const a = e.target.closest && e.target.closest('a[href^="#"]');
          if (a) { e.preventDefault(); const target = d.getElementById(a.getAttribute('href').slice(1)); if (target) go(pageOf(target)); return; }
          const w = d.documentElement.clientWidth;
          if (e.clientX < w * 0.3) turn(-1);
          else if (e.clientX > w * 0.7) turn(1);
        });
        d.addEventListener('keydown', onKey, true);
        try { await d.fonts.ready; } catch { /* fine */ }
        await Promise.all([...d.images].map((img) => (img.complete ? null : new Promise((r) => { img.onload = img.onerror = r; }))));
        layoutScreen(true);
        $('.bpv-scroll').classList.remove('bpv-busy');
        status('');
      } catch (err) {
        if (!pv || run !== pv.run) return;
        try { window.neo.logError('preview ebook: ' + (err && err.stack || err)); } catch { /* fine */ }
        status('Couldn’t make the ebook: ' + (err && err.message || err), true);
      }
    }

    // the reader's screen: a Kindle-like 3:4 page, as large as fits
    function layoutScreen(first) {
      if (!doc || !pv) return;
      const stage = $('.bpv-stage');
      const H = Math.max(320, stage.clientHeight - 40);
      const W = Math.max(240, Math.min(stage.clientWidth - 40, Math.round(H * 0.75)));
      const h = Math.round(Math.min(H, W / 0.75));
      pv.frame.style.width = W + 'px';
      pv.frame.style.height = h + 'px';
      const px = Math.round(W * 0.075);
      const py = Math.round(h * 0.06);
      const r = doc.documentElement.style;
      const th = THEMES[theme];
      const before = first ? 0 : page / Math.max(1, count);
      r.setProperty('--bg', th.bg);
      r.setProperty('--fg', th.fg);
      r.setProperty('--px', px + 'px');
      r.setProperty('--py', py + 'px');
      r.setProperty('--cw', (W - 2 * px) + 'px');
      r.setProperty('--gap', (2 * px) + 'px');
      r.setProperty('--h', (h - 2 * py) + 'px');
      r.setProperty('--fs', size + '%');
      pv.el.dataset.theme = theme;
      const flow = doc.getElementById('bpv-flow');
      pv.pageW = W;
      count = Math.max(1, Math.round(flow.scrollWidth / W));
      go(first ? 0 : Math.round(before * count));
    }

    function pageOf(el) {
      const flow = doc.getElementById('bpv-flow');
      const x = el.getBoundingClientRect().left + flow.scrollLeft;
      return Math.max(0, Math.floor(x / pv.pageW));
    }
    function go(n) {
      if (!doc) return;
      page = Math.max(0, Math.min(count - 1, n));
      doc.getElementById('bpv-flow').scrollLeft = page * pv.pageW;
      $('.bpv-info').textContent = `Page ${page + 1} of ${count}` + (scope === 'chapter' ? ' · this chapter only' : '') + ' · pages vary with the reader and text size';
    }
    const turn = (dir) => go(page + dir);

    function click(btn) {
      if (btn.dataset.size) { size = Math.max(70, Math.min(180, size + 10 * Number(btn.dataset.size))); ls.set('beno-pv-ebook-size', size); layoutScreen(false); return; }
      if (btn.dataset.theme) { theme = btn.dataset.theme; ls.set('beno-pv-ebook-theme', theme); setSeg('theme', theme); layoutScreen(false); return; }
      if (btn.dataset.scope) { scope = btn.dataset.scope; setSeg('scope', scope); render(); return; }
      if (btn.dataset.turn) { turn(Number(btn.dataset.turn)); return; }
      if (btn.dataset.act === 'epub') { doExport('epub'); return; }
    }
    function key(e) {
      if (['ArrowRight', 'ArrowDown', 'PageDown', ' '].includes(e.key)) { e.preventDefault(); turn(1); }
      else if (['ArrowLeft', 'ArrowUp', 'PageUp'].includes(e.key)) { e.preventDefault(); turn(-1); }
    }

    return {
      start: () => {
        bar();
        $('.bpv-stage').insertAdjacentHTML('beforeend', '<button class="bpv-turn bpv-prev" data-turn="-1" aria-label="Previous page">‹</button><button class="bpv-turn bpv-next" data-turn="1" aria-label="Next page">›</button>');
        render();
      },
      click, key, resize: () => layoutScreen(false)
    };
  }

  /* -------------------------- the ⋯ sheet's button ------------------------ */
  // NEO Pocket draws its ⋯ sheet afresh each time; the Export row gets a
  // Preview button in front of Word and EPUB
  function addButton() {
    const sheet = document.getElementById('pocket-menu-sheet');
    if (!sheet || sheet.querySelector('.beno-preview-btn')) return;
    const exp = [...sheet.querySelectorAll('button[data-msg]')].find((b) => /"type":"export"/.test(b.dataset.msg));
    if (!exp) return;
    const btn = document.createElement('button');
    btn.className = 'beno-preview-btn';
    btn.textContent = 'Preview';
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const menu = document.getElementById('pocket-menu');
      if (menu) menu.hidden = true;
      open();
    });
    exp.parentNode.insertBefore(btn, exp);
  }
  document.addEventListener('DOMContentLoaded', () => {
    const sheet = document.getElementById('pocket-menu-sheet');
    if (sheet) new MutationObserver(addButton).observe(sheet, { childList: true });
  });

  // ⌘⇧E (Ctrl⇧E on other keyboards) opens it too, from the editor
  document.addEventListener('keydown', (e) => {
    if (pv || !(e.metaKey || e.ctrlKey) || !e.shiftKey || e.altKey || String(e.key).toLowerCase() !== 'e') return;
    const ed = document.getElementById('editor-view');
    if (!ed || ed.hidden) return;
    e.preventDefault();
    e.stopPropagation();
    open();
  }, true);

  window.benoPreview = { open, close };
})();
