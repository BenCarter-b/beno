// Paragraph styles that carry on, how styles look (and print), spellcheck,
// storage recovery and the crash note. Chromium, iPad size, invented book.
//   node tools/test-styles.js [url] [screenshot folder]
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
  await page.waitForFunction(() => window.neo && window.benoSpell && typeof library !== 'undefined' && library && library.shelves);
  const id = await page.evaluate(async () => {
    localStorage.setItem('beno-tip-hidden', '1');
    library.firstRunDone = true; library.authorName = 'Ada Example';
    const b = await neo.createBook({ title: 'The Ink Stain', author: 'Ada Example' });
    await neo.writeChapter(b.id, 'ch-1', '<p>The kettle sang on.</p><p>First line of it</p><p>Dear Tom.</p><p>The end becuase it is.</p>');
    await neo.writeChapter(b.id, 'ch-2', '<p>Morning came, and definately cold.</p>');
    const m = await neo.readBookMeta(b.id); m.chapterOrder = ['ch-1', 'ch-2']; await neo.writeBookMeta(b.id, m);
    library.shelves[0].bookIds.push(b.id); await neo.writeLibrary(library); return b.id;
  });
  const open = async () => {
    await page.reload();
    await page.waitForFunction(() => typeof openBook === 'function' && typeof library !== 'undefined' && library && library.shelves);
    await page.evaluate((i) => openBook(i), id);
    await page.waitForFunction(() => !document.getElementById('editor-view').hidden);
    await page.waitForTimeout(500);
  };
  await open();
  const caret = (n, end = true) => page.evaluate(([i, e]) => {
    const p = document.querySelectorAll('.chapter[data-id="ch-1"] .chapter-body > p')[i];
    p.parentElement.focus();
    const r = document.createRange(); r.selectNodeContents(p); r.collapse(!e);
    const s = getSelection(); s.removeAllRanges(); s.addRange(r);
  }, [n, end]);
  const ps = () => page.$$eval('.chapter[data-id="ch-1"] .chapter-body > p', (o) => o.map((p) => (p.className || 'prose') + ':' + p.textContent));
  const marked = () => page.evaluate(() => [...(CSS.highlights.get('neo-spell') || [])].map((r) => r.toString()));

  console.log('Spellcheck');
  await page.evaluate(() => { document.getElementById('paper-scroll').scrollTop = 1e6; });
  await page.waitForFunction(() => (CSS.highlights.get('neo-spell') || { size: 0 }).size >= 2, null, { timeout: 15000 }).catch(() => {});
  check((await marked()).sort().join() === 'becuase,definately', 'on by itself, in every chapter on screen: ' + await marked());
  check(await page.evaluate(() => library.spellLanguage) === 'en-GB', 'UK English');
  await caret(0);
  await page.keyboard.type(' Teh');
  await page.waitForTimeout(1000);
  check(!(await marked()).includes('Teh'), 'the word being typed is left alone');
  await page.keyboard.type(' ');
  await page.waitForTimeout(1000);
  check((await marked()).includes('Teh'), '…and underlined once it’s finished');
  const res = await page.evaluate(async () => { await neo.spellLearn('Zarathel'); return neo.spellCheckWords(["Zarathel's", "Quovnix's", "colour's", 'st', 'colour', 'color', 'realise', "o'clock"]); });
  check(res["Zarathel's"] !== false && res["Quovnix's"] === false && res.st !== false && res.colour !== false && res.color === false && res["o'clock"] !== false, 'possessives of good words pass; UK spellings: ' + JSON.stringify(res));
  const at = await page.evaluate(() => { const r = [...CSS.highlights.get('neo-spell')].find((x) => x.toString() === 'becuase').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
  await page.mouse.click(at.x, at.y);
  await page.waitForSelector('.spell-menu');
  await page.screenshot({ path: OUT + '/s1-spell.png' });
  check(/because/.test(await page.textContent('.spell-menu')), 'a tap offers “because”');
  await page.keyboard.type('x');
  check(!(await page.$('.spell-menu')), 'typing on puts the suggestions away');
  await page.keyboard.press('Backspace');
  await page.waitForTimeout(900);
  await page.mouse.click(at.x, at.y);
  await page.waitForSelector('.spell-menu');
  await page.locator('.spell-menu button', { hasText: /^because$/ }).click();
  check(/The end because it is/.test((await ps()).join()), 'and puts it right');

  console.log('Styles carry on');
  await caret(1);
  await page.keyboard.press('Meta+Alt+Digit2');
  check((await ps())[1].startsWith('poetry:'), '⌘⌥2 makes a line poetry');
  await page.waitForTimeout(150);
  check(await page.textContent('#beno-para .bp-name') === 'Poetry', 'the button says Poetry');
  await page.keyboard.press('Enter'); await page.keyboard.type('Second line of it');
  await page.keyboard.press('Enter'); await page.keyboard.press('Enter'); await page.keyboard.type('New stanza');
  let now = await ps();
  check(now.slice(1, 5).join('|') === 'poetry:First line of it|poetry:Second line of it|poetry:|poetry:New stanza', 'Return keeps to poetry, with a gap between stanzas: ' + now.slice(1, 5).join('|'));
  check(await page.$$eval('.chapter[data-id="ch-1"] p.poetry', (o) => o.every((p) => !p.textContent || p.querySelector('i'))), 'every line in italic');
  await page.keyboard.press('Enter'); await page.keyboard.press('Enter'); await page.keyboard.press('Enter');
  await page.keyboard.type('Prose again');
  now = await ps();
  check(now.slice(4, 7).join('|') === 'poetry:New stanza|prose:Prose again|prose:Dear Tom.', 'three Returns leave the poem, no empty lines left over: ' + now.slice(4, 7).join('|'));
  await page.keyboard.press('Meta+z'); // (a structural undo, then on)
  check((await ps()).length >= 7, 'undo doesn’t break the page');
  await caret((await ps()).findIndex((x) => /Dear Tom/.test(x)));
  await page.keyboard.press('Meta+Alt+Digit3');
  await page.keyboard.press('Enter'); await page.keyboard.type('Yours, Ada');
  check((await ps()).includes('letter:Yours, Ada'), 'a letter carries on');
  await caret((await ps()).findIndex((x) => /Yours, Ada/.test(x)), false);
  await page.keyboard.press('Backspace');
  check((await ps()).includes('prose:Yours, Ada'), 'Backspace at a line’s start: prose');
  await page.keyboard.press('Meta+Alt+Digit3');
  await page.screenshot({ path: OUT + '/s2-styles.png' });

  console.log('How styles look');
  await page.tap('#beno-para');
  await page.screenshot({ path: OUT + '/s3-menu.png' });
  await page.tap('#beno-para-menu [data-looks]');
  await page.waitForSelector('.beno-looks');
  await page.tap('.beno-looks [data-look="letter"]');
  await page.tap('.beno-looks [data-key="slant"][data-value="italic"]');
  await page.tap('.beno-looks [data-key="inset"][data-value="deep"]');
  await page.screenshot({ path: OUT + '/s4-looks.png' });
  await page.tap('.beno-looks [data-look="poetry"]');
  await page.tap('.beno-looks [data-key="slant"][data-value="upright"]');
  await page.tap('.beno-looks [data-key="align"][data-value="center"]');
  await page.tap('.beno-looks [data-key="size"][data-value="small"]');
  await page.tap('.beno-looks [data-act="done"]');
  const st = (sel) => page.$eval('.chapter[data-id="ch-1"] ' + sel, (p) => { const c = getComputedStyle(p); return { i: c.fontStyle, a: c.textAlign, m: parseFloat(c.marginLeft), f: parseFloat(c.fontSize), html: p.innerHTML }; });
  const L = await st('p.letter'), P = await st('p.poetry'), N = await st('p:not([class])');
  check(L.i === 'italic' && L.m > 4 * N.f, 'Letter: italic and set in further on the page');
  check(!/<i>/.test(P.html) && P.a === 'center' && P.f < N.f, 'Poetry: upright, centred and smaller, poems already there too');
  await page.waitForTimeout(2600);
  await open();
  check((await st('p.letter')).i === 'italic', 'kept after reopening');
  const outs = await page.evaluate(async () => {
    const d = bookExportData();
    const all = (es) => (Array.isArray(es) ? es : Object.entries(es).map(([name, data]) => ({ name, data }))).map((e) => String(e.data || e.content || '')).join('\n');
    return { docx: all(buildDocxEntries(d)), epub: all(await buildEpubEntries(d)), print: buildPrintHtml(d, { trim: '5.5x8.5', fonts: '' }) };
  }).catch((e) => ({ err: e.message }));
  if (outs.err) console.log(outs.err);
  const para = (outs.docx || '').split('<w:p>').find((x) => /Dear Tom/.test(x)) || '';
  const poem = (outs.docx || '').split('<w:p>').find((x) => /First line of it/.test(x)) || '';
  check(/w:left="1440" w:right="1440"/.test(para) && /Emphasis/.test(para), 'Word: the letter italic and set in');
  check(/w:jc w:val="center"/.test(poem) && /w:sz w:val="21"/.test(poem) && !/Emphasis/.test(poem), 'Word: the poem centred, smaller, upright');
  check(/p\.letter \{ font-style: italic/.test(outs.epub) && /blank poetry/.test(outs.epub), 'EPUB: the same, and the stanza gap stays in the poem');
  check(/p\.poetry \{ font-size: 0\.88em/.test(outs.print) && /blank poetry/.test(outs.print), 'Printed book: the same');

  console.log('Looking after itself');
  const re = await page.evaluate(async (i) => {
    // the database closed under BENO, as iPadOS does in the background
    const t0 = IDBDatabase.prototype.transaction; let n = 0;
    IDBDatabase.prototype.transaction = function (...a) { if (!n++) throw new DOMException('Connection to Indexed Database server lost. Refresh the page to try again', 'UnknownError'); return t0.apply(this, a); };
    try { await neo.writeAux(i, 'notes', '<p>kept</p>'); } finally { IDBDatabase.prototype.transaction = t0; }
    return neo.readAux(i, 'notes');
  }, id);
  check(re === '<p>kept</p>', 'a dropped storage connection is reopened and the save goes through');
  await page.evaluate(() => { const g = Storage.prototype.setItem; window.__freeze = 1; localStorage.setItem('beno-run', JSON.stringify({ open: true, at: Date.now(), doing: 'the manuscript tab' })); Storage.prototype.setItem = function (k, v) { if (k !== 'beno-run') g.call(this, k, v); }; });
  await page.reload();
  await page.waitForFunction(() => window.benoHealth && window.benoOpenBackup);
  await page.evaluate(() => benoOpenBackup());
  await page.waitForSelector('.beno-sheet');
  check(/Closed unexpectedly/.test(await page.textContent('.beno-sheet')), 'a crash is noted in the Backup sheet');
  await page.evaluate(() => localStorage.removeItem('beno-crashes'));
  await page.reload();
  await page.waitForFunction(() => window.benoHealth);
  check(!(await page.evaluate(() => benoHealth.rows())), 'an ordinary close isn’t');
  check(!errors.length, 'no errors' + (errors.length ? ': ' + errors.join(' | ') : ''));
  await browser.close();
  console.log(failures ? failures + ' failed' : 'all passed');
  process.exit(failures ? 1 : 0);
})().catch((e) => { console.error('STOPPED', e.message); process.exit(1); });
