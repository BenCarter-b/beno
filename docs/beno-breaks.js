/* ========================= BENO: PAGE BREAKS ========================== */
/* The ordinary scrolling view, cut into pages down the screen: the text  */
/* stops at a page's foot, there's a gap and a page number, and it goes   */
/* on at the head of the next. (Pages: Off, Page breaks: On.)             */
/*                                                                        */
/* Nothing is added to the writing, not even an attribute. Two parts:     */
/*  - a stylesheet of BENO's own makes the room. A break between two      */
/*    paragraphs is a top margin on the second. A break inside one is a   */
/*    float drawn by its ::before, whose shape (shape-outside) is only a  */
/*    band across the gap: the lines above and below don't feel it, and   */
/*    the line that would sit in the band goes under it.                  */
/*  - a layer over the page, outside the text, paints the gaps and the    */
/*    numbers.                                                            */
/* A chapter is measured afresh when its height or its paragraphs change, */
/* in the same moment as the change, before the screen is drawn.          */

(function () {
  'use strict';
  const KEY = 'beno-page-breaks';
  const RATIO = 1.4142; // the shape of a page in NEO's Pages view
  const FOOT = 90; // a sheet's own bottom margin (styles.css .sheet)
  const HEAD = 70;
  const GAP = 44;
  const wanted = () => { try { return localStorage.getItem(KEY) === '1'; } catch { return false; } };
  const $ = (s) => document.querySelector(s);
  const pagesOn = () => { try { return !!pagedEnabled; } catch { return false; } };
  const live = () => {
    const p = $('#paper');
    const v = $('#editor-view');
    return wanted() && !pagesOn() && !!v && !v.hidden && !!p && !p.hidden && !p.classList.contains('script');
  };

  // the stylesheets: one for the title page, one for each chapter, so a
  // change in one chapter doesn't restyle the whole book
  let sheet = null;
  const known = new Map(); // chapter id → { css, sig, pages, el }

  function write(id, css) {
    if (!sheet) { sheet = document.createElement('div'); sheet.id = 'beno-breaks'; sheet.hidden = true; document.head.appendChild(sheet); }
    let el = sheet.querySelector(`style[data-for="${CSS.escape(id)}"]`);
    if (!el) { el = document.createElement('style'); el.dataset.for = id; sheet.appendChild(el); }
    if (el.textContent !== css) el.textContent = css;
  }
  const pageHeight = () => { const p = $('#paper'); return p ? Math.round(p.getBoundingClientRect().width * RATIO) : 0; };
  const ruleFor = (id) => `#chapters .chapter[data-id="${CSS.escape(id)}"]`;

  /* ------------------------ where the pages break ------------------------ */
  // the top of each line of a paragraph, and the bottom of the last
  const ruler = document.createRange();
  function edgesOf(p, top, bottom, top0) {
    ruler.selectNodeContents(p);
    const rows = [];
    for (const r of ruler.getClientRects()) {
      if (!r.height) continue;
      const row = rows[rows.length - 1];
      // (a raised footnote mark or an italic word is still the same line)
      if (row && r.top < (row.top + row.bottom) / 2) { row.top = Math.min(row.top, r.top); row.bottom = Math.max(row.bottom, r.bottom); }
      else rows.push({ top: r.top, bottom: r.bottom });
    }
    const edge = [top];
    for (let i = 1; i < rows.length; i++) edge.push(top + rows[i].top - rows[0].top);
    edge.push(bottom);
    return edge;
  }

  // reads the chapter as it lies with no breaks in it
  function measure(sec, H) {
    const id = sec.dataset.id;
    const sel = ruleFor(id);
    const body = sec.querySelector(':scope > .chapter-body');
    const step = H + GAP;
    const top0 = sec.getBoundingClientRect().top;
    let css = '';
    let page = 0;
    let shift = 0;
    const foot = () => page * step + H - FOOT + 0.5;
    const head = () => page * step + HEAD;
    if (body && !body.hidden && !sec.classList.contains('bookpage')) {
      let prevBottom = null;
      [...body.children].forEach((p, i) => {
        const r = p.getBoundingClientRect();
        const top = r.top - top0;
        const bottom = r.bottom - top0;
        // Only a paragraph that meets a page's foot needs its lines looked at.
        // Where they really are, never worked out from the line height:
        // Safari sets lines a whole number of pixels apart (29, for a line
        // height of 29.75), and over a long paragraph that's a line or two
        const edge = bottom + shift > foot() ? edgesOf(p, top, bottom, top0) : [top, bottom];
        const lines = edge.length - 1;
        // the paragraph with the drop cap (its ::before is taken), a box, a
        // picture: whole or not at all
        const whole = lines < 2 || p.hasAttribute('data-first') || p.matches('.litrpg, .scene-break') || !!p.querySelector('img');
        let margin = 0;
        const bands = [];
        let inside = 0; // room already made inside this paragraph
        let from = 0; // the first line still to be placed
        for (let guard = 0; guard < 400 && bottom + shift + inside > foot(); guard++) {
          let n = from;
          if (!whole) {
            while (n < lines && edge[n + 1] + shift + inside <= foot()) n++;
            if (n >= lines) break;
            if (lines - n === 1 && n - from > 2) n--; // no last line alone overleaf
            if (n - from === 1 && from === 0) n = 0; // nor a first line alone at the foot
          }
          const y = edge[n] + shift + inside; // where that line would be
          const atHead = y <= head() + 1 && page > 0;
          if (atHead || (n === 0 && i === 0)) break; // taller than a page: let it run
          page++;
          const room = head() - y;
          if (n === 0) { margin += room; shift += room; } else { bands.push([edge[n] - top + inside, room, (edge[n + 1] - edge[n]) * 0.35]); inside += room; }
          from = n;
        }
        const at = `${sel} > .chapter-body > :nth-child(${i + 1})`;
        if (margin) css += `${at} { margin-top: ${(prevBottom === null ? margin : top - prevBottom + margin).toFixed(2)}px !important; }`;
        if (bands.length) {
          const tall = bands[bands.length - 1][0] + bands[bands.length - 1][1];
          const pts = ['0 0'];
          // (the band starts a third of the way down the line it moves: a pixel too
          // high and it would take the line above along with it)
          for (const [y, h, d] of bands) pts.push(`0 ${(y + d).toFixed(2)}px`, `100% ${(y + d).toFixed(2)}px`, `100% ${(y + h - 0.5).toFixed(2)}px`, `0 ${(y + h - 0.5).toFixed(2)}px`);
          css += `${at}::before { content: ""; float: left; width: 100%; height: ${tall.toFixed(2)}px; margin: 0; padding: 0; text-indent: 0; pointer-events: none; shape-outside: polygon(${pts.join(', ')}); }`;
        }
        shift += inside;
        prevBottom = bottom;
      });
    }
    const pages = page + 1;
    css += `${sel} { box-sizing: border-box; min-height: ${(pages * step - GAP).toFixed(1)}px !important; }`;
    return { css, pages, sig: '' };
  }
  const sigOf = (sec) => {
    const b = sec.querySelector(':scope > .chapter-body');
    if (!b) return '';
    const cs = getComputedStyle(b); // (another typeface or size can come to the same height)
    return [cs.fontFamily, cs.fontSize, cs.textAlign, b.offsetHeight, b.offsetWidth, b.children.length, b.offsetTop, b.hidden].join(' ');
  };

  // which chapters have changed since they were last measured
  let width = 0;
  function check(all) {
    if (!live()) { clear(); return; }
    const secs = [...document.querySelectorAll('#chapters .chapter')];
    const H = pageHeight();
    if (!H) return;
    if (H !== width) { all = true; width = H; }
    const due = secs.filter((s) => { const k = known.get(s.dataset.id); return all || !k || k.sig !== sigOf(s); });
    for (const id of [...known.keys()]) if (!secs.some((s) => s.dataset.id === id)) { known.delete(id); write(id, ''); }
    if (due.length || !sheet) {
      const sc = $('#paper-scroll');
      const at = sc.scrollTop;
      write('title-page', `#title-page { box-sizing: border-box; min-height: ${H}px; }`);
      // the heights are held while the breaks are lifted, so the view can't jump
      for (const s of due) { const k = known.get(s.dataset.id); write(s.dataset.id, k ? holdOf(k.css) : ''); }
      const fresh = due.map((s) => [s, measure(s, H)]);
      for (const [s, k] of fresh) { known.set(s.dataset.id, k); write(s.dataset.id, k.css); }
      for (const [s] of fresh) known.get(s.dataset.id).sig = sigOf(s);
      if (sc.scrollTop !== at) sc.scrollTop = at;
    }
    for (const s of secs) { const b = s.querySelector(':scope > .chapter-body'); if (b && !watched.has(b)) { watched.add(b); sizes.observe(b); } }
    paint(secs, H);
  }
  // a chapter's own text growing or shrinking, whatever the cause: its sheet
  // is held to whole pages, so the page around it may not change at all
  const watched = new WeakSet();
  const sizes = new ResizeObserver(() => { if (wanted()) soon(); });
  const holdOf = (css) => css.slice(css.lastIndexOf('#chapters'));

  /* ------------------------ the gaps and the numbers --------------------- */
  function paint(secs, H) {
    const sc = $('#paper-scroll');
    let layer = $('#beno-gaps');
    if (!layer) {
      layer = document.createElement('div');
      layer.id = 'beno-gaps';
      layer.setAttribute('aria-hidden', 'true');
      sc.appendChild(layer);
    }
    const box = sc.getBoundingClientRect();
    const dy = sc.scrollTop - box.top;
    const dx = sc.scrollLeft - box.left;
    let html = '';
    let n = 0;
    for (const s of secs) {
      const k = known.get(s.dataset.id);
      if (!k || s.hidden) continue;
      const r = s.getBoundingClientRect();
      for (let i = 0; i < k.pages; i++) {
        n++;
        const end = r.top + dy + i * (H + GAP) + H;
        const place = `left:${(r.left + dx).toFixed(1)}px;width:${r.width.toFixed(1)}px;`;
        html += `<span style="${place}top:${(end - 52).toFixed(1)}px">${n}</span>`;
        if (i < k.pages - 1) html += `<div style="${place}top:${end.toFixed(1)}px;height:${GAP}px"></div>`;
      }
    }
    if (layer.dataset.html !== html.length + html.slice(-300) || layer.childElementCount === 0) {
      layer.innerHTML = html;
      layer.dataset.html = html.length + html.slice(-300);
    }
  }
  function clear() {
    known.clear();
    width = 0;
    if (sheet) { sheet.remove(); sheet = null; }
    const l = $('#beno-gaps');
    if (l) l.remove();
  }

  /* ----------------------------- keeping up ------------------------------ */
  let fullT = null;
  let queued = false;
  const soon = () => { if (queued) return; queued = true; requestAnimationFrame(() => { queued = false; check(); }); };
  // once the hands are still, every chapter that was touched is measured
  // again whatever its height says
  const touched = new Set();
  function settle() {
    clearTimeout(fullT);
    fullT = setTimeout(() => {
      for (const id of touched) { const k = known.get(id); if (k) k.sig = ''; }
      touched.clear();
      check();
    }, 500);
  }
  document.addEventListener('DOMContentLoaded', () => {
    const paper = $('#paper');
    const ev = $('#editor-view');
    if (!paper || !ev) return;
    new MutationObserver((list) => {
      if (!wanted() || pagesOn()) return;
      for (const m of list) {
        const el = m.target.nodeType === Node.TEXT_NODE ? m.target.parentElement : m.target;
        const sec = el && el.closest && el.closest('.chapter');
        if (sec) touched.add(sec.dataset.id);
      }
      check();
      settle();
    }).observe(paper, { childList: true, characterData: true, subtree: true, attributes: true, attributeFilter: ['class', 'hidden', 'data-first', 'data-id'] });
    new ResizeObserver(() => { if (wanted()) soon(); }).observe(paper);
    new MutationObserver(() => { if (wanted() || sheet) soon(); }).observe(document.body, { attributes: true, attributeFilter: ['class', 'style'] });
    new MutationObserver(() => { if (wanted()) soon(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'style'] });
    new MutationObserver(() => { if (wanted() || sheet) soon(); }).observe(ev, { attributes: true, attributeFilter: ['hidden'] });
    if (document.fonts) document.fonts.addEventListener('loadingdone', () => { if (live()) check(true); });
  });

  window.benoBreaks = {
    on: wanted,
    set(yes) {
      try { localStorage.setItem(KEY, yes ? '1' : '0'); } catch { /* fine */ }
      const sc = $('#paper-scroll');
      // the paragraph at the top of the screen stays there
      const seen = [...document.querySelectorAll('#chapters .chapter-body > p')].find((p) => p.getBoundingClientRect().bottom > 80);
      const was = seen ? seen.getBoundingClientRect().top : 0;
      check(true);
      if (seen && sc) sc.scrollTop += seen.getBoundingClientRect().top - was;
    },
    check
  };
})();
