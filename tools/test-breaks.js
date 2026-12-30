// Page breaks in the scrolling view: every line sits on a page, never in a
// gap; the writing itself is untouched; typing keeps up. Invented book.
//   node tools/test-breaks.js [url] [screenshot folder]
const { chromium } = require('playwright-core');
const fs = require('node:fs');
const URL = process.argv[2] || 'http://localhost:8123/beno/';
const OUT = process.argv[3] || '/tmp/beno-shots';
fs.mkdirSync(OUT, { recursive: true });
let failures = 0;
const check = (ok, msg) => { console.log((ok ? '  ✓ ' : '  ✗ ') + msg); if (!ok) failures++; };
(async () => {
  const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });
  const page = await (await browser.newContext({ viewport: { width: 1180, height: 820 }, hasTouch: true })).newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(URL);
  await page.waitForFunction(() => window.benoBreaks && typeof library !== 'undefined' && library && library.shelves);
  const id = await page.evaluate(async () => {
    localStorage.setItem('beno-tip-hidden', '1');
    library.firstRunDone = true; library.authorName = 'Ada Example';
    const b = await neo.createBook({ title: 'The Ink Stain', author: 'Ada Example' });
    const s = 'She let the kettle sing, because the singing filled the room and the room needed filling. ';
    let h = '';
    for (let i = 0; i < 90; i++) h += i % 17 === 9 ? '<p class="scene-break">* * *</p>' : i % 13 === 5 ? '<p class="poetry"><i>The lamps went out along the quay</i></p><p class="poetry"><i>and no one came to ask.</i></p>' : i % 19 === 7 ? '<p class="script">MARA: ' + s.repeat(2) + '</p>' : '<p>' + s.repeat([1, 6, 24, 3, 40, 9, 16][i % 7]) + '</p>';
    await neo.writeChapter(b.id, 'ch-1', h);
    await neo.writeChapter(b.id, 'ch-2', '<p>' + s + '</p><p>' + s.repeat(90) + '</p><p>End.</p>'); // a paragraph pages long
    await neo.writeChapter(b.id, 'ch-3', '<p>Short.</p>');
    const m = await neo.readBookMeta(b.id); m.chapterOrder = ['ch-1', 'ch-2', 'ch-3']; await neo.writeBookMeta(b.id, m);
    library.shelves[0].bookIds.push(b.id); await neo.writeLibrary(library); return b.id;
  });
  await page.reload();
  await page.waitForFunction(() => typeof openBook === 'function' && typeof library !== 'undefined' && library && library.shelves);
  await page.evaluate((i) => openBook(i), id);
  await page.waitForFunction(() => !document.getElementById('editor-view').hidden);
  await page.waitForTimeout(700);
  const html = () => page.$$eval('.chapter-body', (o) => o.map((b) => b.innerHTML).join('|'));
  const before = await html();
  // every line of text against every gap and every page's margins
  const audit = () => page.evaluate(() => {
    const gaps = [...document.querySelectorAll('#beno-gaps div')].map((d) => d.getBoundingClientRect());
    let bad = 0, lines = 0, short = 0;
    const r = document.createRange();
    for (const p of document.querySelectorAll('.chapter-body > p')) {
      r.selectNodeContents(p);
      for (const x of r.getClientRects()) { if (!x.width) continue; lines++; for (const g of gaps) if (x.bottom > g.top - 60 && x.top < g.bottom + 40) bad++; }
    }
    // no page left half empty: the last line above each gap is near its foot
    for (const g of gaps) {
      let last = 0;
      for (const p of document.querySelectorAll('.chapter-body > p')) { const b = p.getBoundingClientRect(); if (b.top > g.top || b.bottom < g.top - 900) continue; r.selectNodeContents(p); for (const x of r.getClientRects()) if (x.width && x.bottom < g.top) last = Math.max(last, x.bottom); }
      if (g.top - 90 - last > 90) short++; // three lines
    }
    return { gaps: gaps.length, lines, bad, short, nums: [...document.querySelectorAll('#beno-gaps span')].map((s) => s.textContent).join(',') };
  });
  await page.tap('#pocket-more');
  await page.locator('.beno-breaks-row [data-breaks="on"]').tap();
  await page.waitForTimeout(500);
  await page.screenshot({ path: OUT + '/k1-sheet.png' });
  await page.evaluate(() => document.getElementById('pocket-more').click());
  await page.waitForTimeout(300);
  let a = await audit();
  check(a.gaps > 5 && a.bad === 0, 'no line in a gap or a page’s margins: ' + JSON.stringify(a));
  check(a.short === 0, 'pages are filled to the foot');
  check(await html() === before, 'the writing itself hasn’t a letter or a mark more in it');

  await page.evaluate(() => { const g = document.querySelectorAll('#beno-gaps div')[1]; g.scrollIntoView({ block: 'center' }); });
  await page.waitForTimeout(300);
  await page.screenshot({ path: OUT + '/k2-gap.png' });
  // typing on the page above: the pages keep up at once, the view stays put
  await page.evaluate(() => { const p = document.querySelectorAll('.chapter[data-id="ch-1"] .chapter-body > p')[14]; p.parentElement.focus(); placeCaret(p.firstChild, 5); p.scrollIntoView({ block: 'center' }); });
  let worst = 0;
  for (let i = 0; i < 12; i++) { await page.keyboard.type(i % 4 === 3 ? 'x' : 'more and more words of it '); if (i % 4 === 3) await page.keyboard.press('Enter'); a = await audit(); worst = Math.max(worst, a.bad); }
  check(worst === 0, 'while typing, at every step');
  await page.waitForTimeout(800);
  a = await audit();
  check(a.bad === 0 && a.short === 0, 'and after: ' + JSON.stringify(a));
  // across a gap with the arrow keys
  const crossed = await page.evaluate(() => {
    const gap = document.querySelectorAll('#beno-gaps div')[2].getBoundingClientRect();
    const r = document.createRange(); let best = null;
    for (const p of document.querySelectorAll('.chapter-body > p')) { const w = document.createTreeWalker(p, NodeFilter.SHOW_TEXT); let t; while ((t = w.nextNode())) { for (let i = 0; i < t.data.length; i += 5) { r.setStart(t, i); r.setEnd(t, i + 1); const x = r.getBoundingClientRect(); if (x.bottom < gap.top && (!best || x.bottom > best.b + 1)) best = { t, i, b: x.bottom }; } } }
    best.t.parentElement.closest('.chapter-body').focus(); placeCaret(best.t, best.i);
    return gap.bottom - document.getElementById('beno-gaps').getBoundingClientRect().top;
  });
  await page.keyboard.press('ArrowDown');
  check(await page.evaluate((y) => { const c = caretRect(); return c.top - document.getElementById('beno-gaps').getBoundingClientRect().top > y; }, crossed), 'the down arrow goes over the gap to the next page');
  // Pages view and back, other widths, kept
  await page.evaluate(() => benoPages.set('one')); await page.waitForTimeout(800);
  check(!(await page.$('#beno-gaps')) && !(await page.$('#beno-breaks')), 'Pages view is as it was');
  await page.evaluate(() => benoPages.set('off')); await page.waitForTimeout(500);
  a = await audit(); check(a.gaps > 5 && a.bad === 0, 'back to scrolling: the breaks are back');
  await page.setViewportSize({ width: 744, height: 1133 }); await page.waitForTimeout(700);
  a = await audit(); check(a.gaps > 5 && a.bad === 0 && a.short === 0, 'iPad upright: ' + JSON.stringify(a));
  await page.screenshot({ path: OUT + '/k3-upright.png' });
  await page.reload();
  await page.waitForFunction(() => typeof openBook === 'function' && typeof library !== 'undefined' && library && library.shelves);
  await page.evaluate((i) => openBook(i), id); await page.waitForTimeout(1200);
  a = await audit(); check(a.gaps > 5 && a.bad === 0, 'on again next time');
  await page.waitForTimeout(2500);
  check(!/shape-outside|beno/.test(await page.evaluate((i) => neo.readChapter(i, 'ch-1'), id)), 'nothing of it in the saved chapter');
  await page.evaluate(() => benoBreaks.set(false)); await page.waitForTimeout(300);
  check(!(await page.$('#beno-gaps')) && !(await page.$('#beno-breaks')), 'off is off');
  check(!errors.length, 'no errors ' + errors.join(' | '));
  await browser.close();
  console.log(failures ? failures + ' failed' : 'all passed'); process.exit(failures ? 1 : 0);
})().catch((e) => { console.error('STOPPED', e.message); process.exit(1); });
