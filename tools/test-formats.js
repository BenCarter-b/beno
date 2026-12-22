// Chapter headings, paragraph formats, the note at the end and the drop cap,
// in Chromium at iPad size. Invented book, invented names.
//   node tools/test-formats.js [url] [screenshot folder]
const { chromium } = require('playwright-core');
const fs = require('node:fs');
const URL = process.argv[2] || 'http://localhost:8123/beno/';
const OUT = process.argv[3] || '/tmp/beno-shots';
fs.mkdirSync(OUT, { recursive: true });

let failures = 0;
const check = (ok, msg) => { console.log((ok ? '  ✓ ' : '  ✗ ') + msg); if (!ok) failures++; };

(async () => {
  const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });
  const ctx = await browser.newContext({ viewport: { width: 1180, height: 820 }, hasTouch: true });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(URL);
  await page.waitForFunction(() => window.neo && window.benoParagraphs && window.benoHeadings);
  const id = await page.evaluate(async () => {
    localStorage.setItem('beno-tip-hidden', '1');
    const lib = await window.neo.readLibrary();
    lib.firstRunDone = true; lib.authorName = 'Ada Example';
    const b = await window.neo.createBook({ title: 'The Ink Stain', author: 'Ada Example' });
    await window.neo.writeChapter(b.id, 'ch-1', '<p>“He had an ink stain on his thumb,” she said, and the clerk looked up.</p><p>Dear Tom, the orchard is sold.</p><p>I am sorry for it.</p><p>MARA: Where were you?</p><p>TOM: Out.</p><p>The kettle sang on.</p>');
    await window.neo.writeChapter(b.id, 'ch-2', '<p>Morning came, grey as a ledger.</p>');
    await window.neo.writeChapter(b.id, 'ch-3', '<p>Nobody had slept.</p>');
    const m = await window.neo.readBookMeta(b.id); m.chapterOrder = ['ch-1', 'ch-2', 'ch-3']; await window.neo.writeBookMeta(b.id, m);
    lib.shelves[0].bookIds.push(b.id); await window.neo.writeLibrary(lib);
    return b.id;
  });
  await page.reload();
  await page.waitForFunction(() => typeof openBook === 'function' && typeof library !== 'undefined' && library);
  await page.evaluate((i) => openBook(i), id);
  await page.waitForFunction(() => !document.getElementById('editor-view').hidden);
  await page.waitForTimeout(500);
  const meta = () => page.evaluate(async (i) => window.neo.readBookMeta(i), id);
  const heads = () => page.$$eval('#chapters .chapter-head', (o) => o.map((h) => (h.classList.contains('no-number') ? h.querySelector('.ch-title').textContent : h.querySelector('.ch-num').innerText).trim()));

  console.log('Chapter headings');
  check((await heads()).join(' | ') === 'CHAPTER 1 | CHAPTER 2 | CHAPTER 3', 'numbered by default: ' + (await heads()).join(' | '));
  const num2 = page.locator('.chapter[data-id="ch-2"] .ch-num');
  await num2.tap();
  check(await page.evaluate(() => document.activeElement && document.activeElement.classList.contains('ch-num')), 'tapping “Chapter 2” puts the caret in it');
  await page.keyboard.press('Meta+A').catch(() => {});
  await page.evaluate(() => { const n = document.activeElement; const r = document.createRange(); r.selectNodeContents(n); const s = getSelection(); s.removeAllRanges(); s.addRange(r); });
  await page.keyboard.press('Backspace');
  await page.keyboard.type('The Ledger');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(800);
  check((await heads()).join(' | ') === 'CHAPTER 1 | The Ledger | CHAPTER 2', 'renamed, and the chapter after counts on: ' + (await heads()).join(' | '));
  let m = await meta();
  check(m.chapterKinds && m.chapterKinds['ch-2'] === 'unnumbered' && m.chapterTitles['ch-2'] === 'The Ledger', 'saved as a named chapter');
  await page.screenshot({ path: OUT + '/f1-headings.png' });
  // clear it: numbered again
  await page.locator('.chapter[data-id="ch-2"] .ch-title').tap();
  await page.evaluate(() => { const n = document.activeElement; const r = document.createRange(); r.selectNodeContents(n); const s = getSelection(); s.removeAllRanges(); s.addRange(r); });
  await page.keyboard.press('Backspace');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(800);
  check((await heads()).join(' | ') === 'CHAPTER 1 | CHAPTER 2 | CHAPTER 3', 'cleared, it’s numbered again: ' + (await heads()).join(' | '));
  // number kept as typed: nothing changes
  await page.locator('.chapter[data-id="ch-1"] .ch-num').tap();
  await page.keyboard.press('Enter');
  await page.waitForTimeout(400);
  m = await meta();
  check(!m.chapterKinds || !m.chapterKinds['ch-1'], 'tapping in and out leaves a number alone');

  console.log('Paragraph formats');
  check(await page.isVisible('#beno-para'), 'the ¶ button is in the bottom bar');
  const sel = (from, to) => page.evaluate(([a, b]) => {
    const ps = document.querySelectorAll('.chapter[data-id="ch-1"] .chapter-body > p');
    const body = ps[0].parentElement; body.focus();
    const textIn = (p) => { const w = document.createTreeWalker(p, NodeFilter.SHOW_TEXT); return w.nextNode(); };
    const r = document.createRange(); r.setStart(textIn(ps[a]), 1); r.setEnd(textIn(ps[b]), 2);
    const s = getSelection(); s.removeAllRanges(); s.addRange(r);
  }, [from, to]);
  const choose = async (label) => {
    await page.tap('#beno-para');
    await page.waitForSelector('#beno-para-menu');
    await page.locator('#beno-para-menu button', { hasText: label }).tap();
    await page.waitForTimeout(300);
  };
  await sel(1, 2);
  await page.tap('#beno-para');
  await page.waitForSelector('#beno-para-menu');
  check((await page.$$eval('#beno-para-menu button', (o) => o.filter((b) => b.dataset.kind).map((b) => b.querySelector('.bpm-name').textContent))).join(', ') === 'Prose, No indent, Poetry, Letter, Script, Centred', 'the menu offers Prose, No indent, Poetry, Letter, Script, Centred');
  await page.screenshot({ path: OUT + '/f2-menu.png' });
  await page.locator('#beno-para-menu button', { hasText: 'Letter' }).tap();
  await page.waitForTimeout(300);
  await sel(3, 4);
  await choose('Script');
  await sel(0, 0);
  await choose('Poetry');
  const classes = () => page.$$eval('.chapter[data-id="ch-1"] .chapter-body > p', (o) => o.map((p) => p.className || 'prose'));
  check((await classes()).join(',') === 'poetry,letter,letter,script,script,prose', 'set as chosen: ' + (await classes()).join(','));
  check(await page.$eval('.chapter[data-id="ch-1"] .chapter-body > p', (p) => !!p.querySelector('i')), 'poetry comes in italic, as NEO sets it');
  await sel(0, 0);
  await choose('Prose');
  check((await classes())[0] === 'prose' && !(await page.$eval('.chapter[data-id="ch-1"] .chapter-body > p', (p) => !!p.querySelector('i'))), 'back to prose, and the italic goes');
  await sel(5, 5);
  await choose('Centred');
  check(await page.$eval('.chapter[data-id="ch-1"] .chapter-body > p:nth-child(6)', (p) => p.style.textAlign === 'center'), 'centred');
  await sel(5, 5);
  await choose('Centred');
  check(await page.$eval('.chapter[data-id="ch-1"] .chapter-body > p:nth-child(6)', (p) => !p.getAttribute('style')), 'Centred again: back in line');
  // Return in a letter: another line of the letter; on an empty one, prose
  await page.evaluate(() => {
    const p = document.querySelectorAll('.chapter[data-id="ch-1"] .chapter-body > p')[2];
    p.parentElement.focus();
    const r = document.createRange(); r.selectNodeContents(p); r.collapse(false);
    const s = getSelection(); s.removeAllRanges(); s.addRange(r);
  });
  await page.keyboard.press('Enter');
  await page.keyboard.type('Yours, Ada');
  check((await classes()).slice(1, 4).join(',') === 'letter,letter,letter', 'Return in a letter: another line of it');
  await page.keyboard.press('Enter');
  await page.keyboard.press('Enter');
  check((await classes())[4] === 'prose', 'Return on an empty letter line: prose again');
  await page.screenshot({ path: OUT + '/f3-kinds.png' });
  await page.waitForTimeout(2500);
  const disk = await page.evaluate(async (i) => window.neo.readChapter(i, 'ch-1'), id);
  check(/<p class="letter">Dear Tom/.test(disk) && /<p class="script">MARA: Where were you\?<\/p>/.test(disk), 'saved with the chapter');
  const ex = await page.evaluate(() => parasFromHtml(chapterHTML['ch-1']).map((p) => (p.letter ? 'L' : p.script ? 'S' : '-')).join(''));
  check(ex.startsWith('-LLLS') || ex.startsWith('-LLL-S'), 'the exports see letters and scripts: ' + ex);

  console.log('Word and EPUB carry them');
  const outs = await page.evaluate(async () => {
    const d = bookExportData();
    const pick = (entries, re) => { const e = entries.find((x) => re.test(x.name || x.path || '')); return e ? String(e.data || e.content || e.text || '') : ''; };
    const dx = buildDocxEntries(d);
    const ep = await buildEpubEntries(d);
    const all = (es) => (Array.isArray(es) ? es : Object.entries(es).map(([name, data]) => ({ name, data })));
    return { docx: all(dx).map((e) => String(e.data || e.content || '')).join('\n'), epub: all(ep).map((e) => String(e.data || e.content || '')).join('\n') };
  });
  check(/<w:ind w:left="720" w:right="720"\/>[\s\S]*Dear Tom/.test(outs.docx), 'Word: the letter is set in from both sides');
  check(/<w:ind w:left="1440" w:right="720" w:hanging="720"\/>[\s\S]*MARA/.test(outs.docx), 'Word: script lines hang');
  check(/<p class="letter">Dear Tom/.test(outs.epub) && /<p class="script">MARA/.test(outs.epub) && /p\.letter \{/.test(outs.epub), 'EPUB: letters and scripts, with their styles');

  console.log('Note at the end, and the drop cap, in the preview');
  await page.evaluate(() => { localStorage.setItem('beno-pv-layout', JSON.stringify('single')); benoPreview.open('print'); });
  await page.waitForFunction(() => /pages/.test((document.querySelector('.bpv-info') || {}).textContent || ''), null, { timeout: 120000 });
  const frameText = () => page.evaluate(() => document.querySelector('.bpv-frame').contentDocument.querySelector('.pagedjs_pages').textContent.replace(/\u00ad/g, '').replace(/\s+/g, ' '));
  let text = await frameText();
  check(!/Amazon|Goodreads|Thank You for Reading/i.test(text), 'no plea for reviews at the back');
  check(/Note at the end: Off/.test(await page.textContent('.bpv-note')), 'the button says the note is off');
  const doc = () => page.evaluate(() => {
    const d = document.querySelector('.bpv-frame').contentDocument;
    const first = d.querySelector('p.first');
    return {
      letter: [...d.querySelectorAll('p.letter')].map((p) => getComputedStyle(p).marginLeft),
      script: [...d.querySelectorAll('p.script')].map((p) => getComputedStyle(p).textIndent),
      dq: first && first.querySelector('.beno-dq') ? first.querySelector('.beno-dq').textContent : '',
      capStyle: [...d.querySelectorAll('style')].some((s) => /beno-dq/.test(s.textContent))
    };
  });
  const dd = await doc();
  check(dd.letter.length === 3 && dd.letter.every((x) => parseFloat(x) > 10), 'letters are set in on the page: ' + dd.letter.join(' '));
  check(dd.script.length === 2 && dd.script.every((x) => parseFloat(x) < 0), 'script lines hang: ' + dd.script.join(' '));
  check(dd.dq === '“' && dd.capStyle, 'the opening quote hangs outside the drop cap');
  await page.screenshot({ path: OUT + '/f4-preview.png' });
  // turn the note on, in her words
  await page.tap('.bpv-note');
  await page.waitForSelector('.bpv-sheet');
  await page.screenshot({ path: OUT + '/f5-note.png' });
  await page.tap('.bpv-note-on');
  await page.fill('.bpv-note-text', 'Thank you for spending this time with {title}.');
  await page.tap('.bpv-sheet [data-s="done"]');
  await page.waitForFunction(() => /pages/.test((document.querySelector('.bpv-info') || {}).textContent || '') && /On/.test(document.querySelector('.bpv-note').textContent), null, { timeout: 120000 });
  await page.waitForTimeout(500);
  text = await frameText();
  check(/Thank you for spending this time with The Ink Stain\./.test(text) && !/Amazon/.test(text), 'on, it’s her words only');
  const lib = await page.evaluate(() => window.neo.readLibrary());
  check(lib.authors && lib.authors[0].print && lib.authors[0].print.review === true, 'kept for next time');

  check(!errors.length, 'no errors' + (errors.length ? ': ' + errors.join(' | ') : ''));
  await browser.close();
  console.log(failures ? `${failures} failed` : 'all passed');
  process.exit(failures ? 1 : 0);
})();
