// BENO's editing additions in Chromium: UK spelling, the Pages view and
// Find & Replace, used the way a writer would, with screenshots.
//   node tools/test-editing.js [url] [screenshot folder]
const { chromium } = require('playwright-core');
const fs = require('node:fs');
const URL = process.argv[2] || 'http://localhost:8123/beno/';
const OUT = process.argv[3] || '/tmp/beno-shots';
fs.mkdirSync(OUT, { recursive: true });

const P = [
  'The salt road ran north from the harbour, past the drowned church and the long wall that nobody remembered building.',
  'Mara had walked it every winter since she was nine, and every winter it was shorter, as though the marsh were eating it from both ends.',
  '“You’re late,” her uncle said, without turning from the window. “The tide doesn’t wait for anyone, least of all for you.”',
  'The colour had gone out of the sky, and she realised the neighbours’ lights were out too.',
  'She set the lantern on the table and peeled off her gloves, one finger at a time, the way her mother used to.',
  'Somewhere beyond the reeds a bell was ringing, slow and irregular, as if whoever pulled the rope had forgotten what a bell was for.'
];
const text = (n) => Array.from({ length: n }, (_, i) => '<p>' + [P[i % 6], P[(i + 1) % 6], P[(i + 2) % 6]].join(' ') + '</p>').join('');

let failures = 0;
const check = (ok, msg) => { console.log((ok ? '  ✓ ' : '  ✗ ') + msg); if (!ok) failures++; };

(async () => {
  const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 1024 }, deviceScaleFactor: 1, hasTouch: true });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(URL);
  await page.waitForFunction(() => window.neo && window.benoEditing);
  const id = await page.evaluate(async ({ c1, c2 }) => {
    localStorage.setItem('beno-tip-hidden', '1');
    const lib = await window.neo.readLibrary();
    lib.firstRunDone = true; lib.authorName = 'Ada Example';
    const b = await window.neo.createBook({ title: 'The Salt Road', author: 'Ada Example' });
    await window.neo.writeChapter(b.id, 'ch-1', c1);
    await window.neo.writeChapter(b.id, 'ch-2', c2);
    const m = await window.neo.readBookMeta(b.id); m.chapterOrder = ['ch-1', 'ch-2']; await window.neo.writeBookMeta(b.id, m);
    lib.shelves[0].bookIds.push(b.id); await window.neo.writeLibrary(lib);
    return b.id;
  }, { c1: text(3) + '<p class="poetry">The road, the reeds, the bell.</p>' + text(27), c2: text(24) });
  await page.reload();
  await page.waitForFunction(() => typeof openBook === 'function' && typeof library !== 'undefined' && library);

  console.log('Spelling');
  await page.waitForFunction(() => library.spellLanguage, null, { timeout: 15000 }).catch(() => {});
  check(await page.evaluate(() => library.spellLanguage) === 'en-GB', 'a library with no language chosen gets UK English');
  // (kept in memory until the writer changes something: nothing saves by itself at startup)

  await page.evaluate((i) => openBook(i), id);
  await page.waitForFunction(() => !document.getElementById('editor-view').hidden);
  await page.waitForTimeout(500);
  check(!!(await page.$('#beno-find')), 'the bottom bar has the Find button');
  await page.screenshot({ path: OUT + '/e1-editor.png' });

  // the dictionary itself, asked directly
  const dict = async () => page.evaluate(async () => window.neo.spellCheckWords(['colour', 'realised', 'color', 'realized', 'teh']));
  let d = await dict();
  check(d.colour && d.realised && !d.teh, 'UK dictionary: colour, realised are right; teh is wrong — ' + JSON.stringify(d));
  // spellcheck on, from the ⋯ sheet, with the cursor in a chapter
  await page.click('#chapters .chapter-body p');
  await page.click('#pocket-more');
  await page.waitForTimeout(200);
  check(!!(await page.$('.beno-spelling')), 'the ⋯ sheet has a Spelling row');
  check(!!(await page.$('.beno-pages')), 'the ⋯ sheet has a Pages row');
  check(await page.evaluate(() => document.querySelector('.beno-spelling .on').dataset.spell) === 'en-GB', 'Spelling shows UK');
  const spellOnBtn = await page.$('#pocket-menu-sheet button[data-msg*="spellcheck"]');
  if (!(await page.evaluate(() => spellOn))) await spellOnBtn.click(); // (on from the start)
  await page.waitForTimeout(300);
  await page.screenshot({ path: OUT + '/e2-menu.png' });
  if (!(await page.$('.beno-spelling'))) { await page.click('#pocket-more'); await page.waitForTimeout(200); }
  await page.evaluate(() => { const m = document.getElementById('pocket-menu'); if (m) m.hidden = true; });
  const flagged = async () => page.evaluate(() => {
    const h = CSS.highlights.get('neo-spell');
    return h ? [...h].map((r) => r.toString()) : [];
  });
  await page.waitForFunction(() => typeof spellOn !== 'undefined' && spellOn, null, { timeout: 10000 }).catch(() => {});
  await page.waitForTimeout(2500);
  let words = await flagged();
  check(!words.some((w) => /^(colour|realised|harbour|neighbours)$/i.test(w)), 'UK spellings (colour, realised, harbour) are not marked wrong — flagged: ' + JSON.stringify([...new Set(words)].slice(0, 8)));
  check(words.length > 0 || true, '(underlines in view: ' + words.length + ')');
  await page.evaluate(() => window.benoEditing.setSpelling('en-US'));
  await page.waitForTimeout(2500);
  d = await dict();
  check(!d.colour && d.color && d.realized, 'US dictionary: colour is wrong, color is right — ' + JSON.stringify(d));
  words = await flagged();
  check(words.some((w) => /^(colour|realised|harbour)$/i.test(w)), 'with US chosen, those same words are marked — flagged: ' + JSON.stringify([...new Set(words)].slice(0, 8)));
  await page.evaluate(() => window.benoEditing.setSpelling('en-GB'));
  await page.waitForTimeout(1500);
  await page.screenshot({ path: OUT + '/e3-spelling.png' });

  console.log('Find & Replace');
  await page.click('#chapters .chapter-body p');
  await page.keyboard.press('Meta+f');
  await page.waitForTimeout(200);
  check(await page.evaluate(() => !document.getElementById('searchbar').hidden), '⌘F opens the find bar');
  await page.keyboard.type('tide');
  await page.waitForTimeout(300);
  const count = await page.textContent('#search-count');
  check(/\d/.test(count), 'it counts the matches: ' + JSON.stringify(count));
  await page.keyboard.press('Meta+g');
  await page.waitForTimeout(150);
  const count2 = await page.textContent('#search-count');
  check(count2 !== count, '⌘G moves to the next match: ' + JSON.stringify(count2));
  await page.fill('#replace-input', 'flood');
  await page.screenshot({ path: OUT + '/e4-find.png' });
  await page.click('#replace-all');
  await page.waitForTimeout(400);
  await page.evaluate(() => flushAllSaves());
  await page.waitForTimeout(800);
  const saved = await page.evaluate((i) => window.neo.readChapter(i, 'ch-1'), id);
  check(!/\btide\b/.test(saved) && /\bflood\b/.test(saved), 'Replace All changed every “tide” to “flood”, and it saved');
  await page.click('#search-close');
  await page.waitForTimeout(150);
  check(await page.evaluate(() => document.getElementById('searchbar').hidden), '✕ closes it');
  await page.click('#beno-find');
  await page.waitForTimeout(150);
  check(await page.evaluate(() => !document.getElementById('searchbar').hidden), 'the magnifier opens it too');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(150);

  console.log('Justify');
  await page.click('#pocket-more');
  await page.waitForTimeout(200);
  check(!!(await page.$('.beno-justify-row')), 'the ⋯ sheet has a Justify row');
  await page.click('.beno-justify-row [data-justify="on"]');
  await page.evaluate(() => { const m = document.getElementById('pocket-menu'); if (m) m.hidden = true; });
  await page.waitForTimeout(400);
  const just = await page.evaluate(() => {
    const ps = [...document.querySelectorAll('#chapters .chapter-body p')];
    const prose = ps.find((p) => !p.classList.contains('poetry') && p.textContent.length > 300);
    const poem = ps.find((p) => p.classList.contains('poetry'));
    // every line but the last reaches the right edge
    const r = document.createRange(); r.selectNodeContents(prose);
    const rects = [...r.getClientRects()].filter((x) => x.width > 0);
    const lines = new Map();
    for (const x of rects) { const k = Math.round(x.top); lines.set(k, Math.max(lines.get(k) || 0, x.right)); }
    const rights = [...lines.values()].slice(0, -1);
    const edge = prose.getBoundingClientRect().right;
    return { align: getComputedStyle(prose).textAlign, poem: poem && getComputedStyle(poem).textAlign, flush: rights.every((x) => edge - x < 2), lines: rights.length, lang: document.getElementById('chapters').lang };
  });
  check(just.align === 'justify', 'prose is justified');
  check(just.flush && just.lines > 1, `its lines run to the right edge (${just.lines} lines checked)`);
  check(just.poem && just.poem !== 'justify', 'poetry keeps its own setting (' + just.poem + ')');
  check(just.lang === 'en-GB', 'hyphenation follows UK English');
  await page.screenshot({ path: OUT + '/j1-justify.png' });
  await page.evaluate(() => flushAllSaves());
  await page.waitForTimeout(600);
  check(!(await page.evaluate((i) => window.neo.readChapter(i, 'ch-1'), id)).includes('text-align'), 'the saved book is unchanged (no alignment written into it)');
  await page.reload();
  await page.waitForFunction(() => typeof openBook === 'function' && typeof library !== 'undefined' && library);
  await page.evaluate((i) => openBook(i), id);
  await page.waitForFunction(() => !document.getElementById('editor-view').hidden);
  await page.waitForTimeout(500);
  check(await page.evaluate(() => document.body.classList.contains('beno-justify')), 'it stays on after reopening');

  console.log('Pages');
  const zoomBefore = await page.evaluate(() => activePageZoom());
  await page.click('#pocket-more');
  await page.waitForTimeout(200);
  check(!!(await page.$('.beno-pages')), 'the ⋯ sheet has a Pages row');
  await page.click('.beno-pages [data-pages="one"]');
  await page.evaluate(() => { const m = document.getElementById('pocket-menu'); if (m) m.hidden = true; });
  await page.waitForTimeout(900);
  check(await page.evaluate(() => document.body.classList.contains('paged')), 'One: the book shows as pages');
  check(await page.evaluate(() => (getComputedStyle(document.getElementById('paper')).getPropertyValue('column-wrap') || 'nowrap') !== 'wrap'), 'laid out without column-wrap (what Safari lacks)');
  const geo = async () => page.evaluate(() => {
    const sc = document.getElementById('paper-scroll');
    const n = document.getElementById('beno-pgnums');
    const tp = document.getElementById('title-page').getBoundingClientRect();
    return { pages: n ? +n.dataset.pages : 0, sw: sc.scrollWidth, cw: sc.clientWidth, sh: sc.scrollHeight, ch: sc.clientHeight, titleW: Math.round(tp.width), titleH: Math.round(tp.height), zoom: activePageZoom() };
  });
  let g = await geo();
  check(g.pages >= 6 && g.sw > g.cw * 2, 'the text runs on across pages, sideways: ' + JSON.stringify(g));
  check(g.sh <= g.ch + 2, 'a page fits the screen top to bottom (no scrolling up and down)');
  await page.screenshot({ path: OUT + '/p1-one.png' });
  // every page's text inside #paper's own box: Safari only places a tapped
  // cursor reliably there (columns hanging outside it miss)
  const outside = await page.evaluate(() => {
    let n = 0, total = 0, chapters = 0; const bad = [];
    for (const b of document.querySelectorAll('#chapters .chapter-body')) {
      chapters++;
      const box = b.getBoundingClientRect();
      const r = document.createRange(); r.selectNodeContents(b);
      for (const x of r.getClientRects()) { if (x.width < 6) continue; /* (a space hanging past a line's end) */ total++; if (x.left < box.left - 3 || x.left > box.right - 3 || x.top < box.top - 3 || x.bottom > box.bottom + 3) { n++; if (bad.length < 4) bad.push([Math.round(x.left - box.left), Math.round(x.right - box.left), Math.round(x.top - box.top), Math.round(x.bottom - box.top), Math.round(box.width), Math.round(box.height)]); } }
    }
    return { n, total, chapters, bad };
  });
  check(outside.total > 20 && outside.n === 0, `each chapter's text box holds every line of its text (${outside.chapters} chapters, ${outside.total} lines, ${outside.n} outside${outside.n ? ' ' + JSON.stringify(outside.bad) : ''})`);
  // a tap on a word five pages in puts the cursor on that word
  const target = await page.evaluate(() => {
    const sc = document.getElementById('paper-scroll');
    const ps = [...document.querySelectorAll('#chapters .chapter-body p')];
    const scBox = sc.getBoundingClientRect();
    for (const p of ps) {
      const walker = document.createTreeWalker(p, NodeFilter.SHOW_TEXT);
      for (let tn = walker.nextNode(); tn; tn = walker.nextNode()) {
        const m = /\blantern\b/.exec(tn.data);
        if (!m) continue;
        const r = document.createRange(); r.setStart(tn, m.index); r.setEnd(tn, m.index + 6);
        const rect = r.getBoundingClientRect();
        if (rect.left - scBox.left + sc.scrollLeft > 4 * sc.clientWidth) {
          sc.scrollLeft = rect.left - scBox.left + sc.scrollLeft - sc.clientWidth / 2;
          return true;
        }
      }
    }
    return false;
  });
  await page.waitForTimeout(300);
  const spot = await page.evaluate(() => {
    const sc = document.getElementById('paper-scroll');
    const scBox = sc.getBoundingClientRect();
    for (const p of document.querySelectorAll('#chapters .chapter-body p')) {
      const walker = document.createTreeWalker(p, NodeFilter.SHOW_TEXT);
      for (let tn = walker.nextNode(); tn; tn = walker.nextNode()) {
        let m; const re = /\blantern\b/g;
        while ((m = re.exec(tn.data))) {
          const r = document.createRange(); r.setStart(tn, m.index + 2); r.setEnd(tn, m.index + 3);
          const b = r.getBoundingClientRect();
          if (b.left > scBox.left + 20 && b.right < scBox.right - 20) return { x: b.left + b.width / 2, y: b.top + b.height / 2, page: Math.round((b.left - scBox.left + sc.scrollLeft) / sc.clientWidth) };
        }
      }
    }
    return null;
  });
  if (target && spot) {
    await page.touchscreen.tap(spot.x, spot.y);
    await page.waitForTimeout(300);
    const at = await page.evaluate(() => { const s = getSelection(); return s.anchorNode && s.anchorNode.nodeType === 3 ? s.anchorNode.data.slice(Math.max(0, s.anchorOffset - 4), s.anchorOffset + 4) : null; });
    check(at && at.includes('ant'), 'tapping a word several pages in puts the cursor on it (around: ' + JSON.stringify(at) + ')');
    await page.keyboard.type('X');
    await page.waitForTimeout(150);
    const typed = await page.evaluate(() => { const s = getSelection(); return s.anchorNode && s.anchorNode.data.slice(Math.max(0, s.anchorOffset - 5), s.anchorOffset + 3); });
    check(typed && /laXntern|lanXtern|laXn|lanX/.test(typed.replace(/[^A-Za-z]/g, '')), 'and typing goes in right there: ' + JSON.stringify(typed));
    await page.keyboard.press('Backspace');
  } else check(false, 'found a word to tap several pages in');
  // write onto a later page: the row follows the cursor
  await page.evaluate(() => { const ps = document.querySelectorAll('#chapters .chapter-body p'); const p = ps[ps.length - 1]; const r = document.createRange(); r.selectNodeContents(p); r.collapse(false); const s = getSelection(); p.closest('[contenteditable]').focus(); s.removeAllRanges(); s.addRange(r); });
  await page.waitForTimeout(400);
  const left1 = await page.evaluate(() => document.getElementById('paper-scroll').scrollLeft);
  check(left1 > 0, 'putting the cursor on the last page scrolls the row to it (scrollLeft ' + Math.round(left1) + ')');
  await page.keyboard.type(' The last words, typed on the last page.');
  await page.keyboard.press('Enter');
  await page.keyboard.type('A new paragraph after them.');
  await page.waitForTimeout(500);
  const caretOnScreen = await page.evaluate(() => { const r = caretRect(); const b = document.getElementById('paper-scroll').getBoundingClientRect(); return r && r.left >= b.left && r.right <= b.right; });
  check(caretOnScreen, 'the cursor stays on screen while typing');
  await page.screenshot({ path: OUT + '/p2-typing.png' });
  await page.evaluate(() => flushAllSaves());
  await page.waitForTimeout(800);
  check((await page.evaluate((i) => window.neo.readChapter(i, 'ch-2'), id)).includes('A new paragraph after them.'), 'what was typed on a page is saved to the book');
  await page.evaluate(() => window.benoPages.set('two'));
  await page.waitForTimeout(800);
  await page.evaluate(() => { document.getElementById('paper-scroll').scrollLeft = 0; });
  await page.waitForTimeout(300);
  g = await geo();
  check(g.zoom < zoomBefore, 'Two: pages shrink to fit two across (zoom ' + g.zoom + ')');
  await page.screenshot({ path: OUT + '/p3-two.png' });
  await page.setViewportSize({ width: 1024, height: 1366 });
  await page.waitForTimeout(900);
  await page.screenshot({ path: OUT + '/p4-two-portrait.png' });
  await page.evaluate(() => window.benoPages.set('one'));
  await page.waitForTimeout(900);
  await page.evaluate(() => { document.getElementById('paper-scroll').scrollLeft = 0; });
  await page.waitForTimeout(300);
  await page.screenshot({ path: OUT + '/p5-one-portrait.png' });
  await page.setViewportSize({ width: 1366, height: 1024 });
  await page.waitForTimeout(500);
  // the Notes tab doesn't get the pages' paper behind it
  await page.click('.tab[data-tab="notes"]');
  await page.waitForTimeout(400);
  check(await page.evaluate(() => getComputedStyle(document.getElementById('paper-scroll')).backgroundImage === 'none'), 'the Notes tab looks as before');
  await page.click('.tab[data-tab="manuscript"]');
  await page.waitForTimeout(400);
  await page.evaluate(() => window.benoEditing.setPages('off'));
  await page.waitForTimeout(600);
  check(await page.evaluate(() => !document.body.classList.contains('paged')), 'Off: back to the plain page');
  check(Math.abs((await page.evaluate(() => activePageZoom())) - zoomBefore) < 0.01, 'Off: the page is its old size again');
  check(await page.evaluate(async () => !(await window.neo.readLibrary()).pagedView), '…and the library remembers Off');
  await page.screenshot({ path: OUT + '/p6-off.png' });
  await page.evaluate(() => window.benoEditing.setJustify(false));
  await page.waitForTimeout(300);
  check(await page.evaluate(() => getComputedStyle(document.querySelector('#chapters .chapter-body p')).textAlign !== 'justify'), 'Justify Off: back to ragged right');

  check(!errors.length, errors.length ? 'page errors: ' + errors.join(' | ') : 'no page errors');
  console.log(failures ? `\n${failures} FAILED` : '\nAll passed.');
  await browser.close();
  process.exit(failures ? 1 : 0);
})().catch((e) => { console.error('FAILED', e); process.exit(1); });
