// BENO's Darlings paste box in Chromium, at iPad size, with screenshots.
//   node tools/test-darlings.js [url] [screenshot folder]
const { chromium } = require('playwright-core');
const fs = require('node:fs');
const URL = process.argv[2] || 'http://localhost:8123/beno/';
const OUT = process.argv[3] || '/tmp/beno-shots';
fs.mkdirSync(OUT, { recursive: true });

let failures = 0;
const check = (ok, msg) => { console.log((ok ? '  ✓ ' : '  ✗ ') + msg); if (!ok) failures++; };

(async () => {
  const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });
  const ctx = await browser.newContext({ viewport: { width: 1180, height: 820 }, deviceScaleFactor: 1, hasTouch: true });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(URL);
  await page.waitForFunction(() => window.neo && window.benoDarlings);
  const id = await page.evaluate(async () => {
    localStorage.setItem('beno-tip-hidden', '1');
    const lib = await window.neo.readLibrary();
    lib.firstRunDone = true; lib.authorName = 'Ada Example';
    const b = await window.neo.createBook({ title: 'The Lantern Field', author: 'Ada Example' });
    await window.neo.writeChapter(b.id, 'ch-1', '<p>The field was full of lanterns that nobody had lit.</p><p>She counted them twice and got two different numbers.</p><p>Her brother said the second count was the true one.</p>');
    const m = await window.neo.readBookMeta(b.id); m.chapterOrder = ['ch-1']; await window.neo.writeBookMeta(b.id, m);
    lib.shelves[0].bookIds.push(b.id); await window.neo.writeLibrary(lib);
    return b.id;
  });
  await page.reload();
  await page.waitForFunction(() => typeof openBook === 'function' && typeof library !== 'undefined' && library);
  await page.evaluate((i) => openBook(i), id);
  await page.waitForFunction(() => !document.getElementById('editor-view').hidden);
  await page.waitForTimeout(400);
  const disk = () => page.evaluate(async (i) => window.neo.readJSON(i, 'darlings', []), id);

  console.log('The Darlings page');
  await page.tap('.tab.darlings');
  await page.waitForSelector('#darlings-list .beno-dar-box');
  const empty = await page.textContent('.darlings-empty');
  check(/Paste it into the box above/.test(empty) && /⌘⇧D|Ctrl\+Shift\+D/.test(empty), 'the empty page says to paste, or use the keyboard: ' + empty.slice(0, 80) + '…');
  check(!/drag it onto/.test(empty), '…and no longer says to drag');
  await page.screenshot({ path: OUT + '/d1-empty.png' });

  console.log('Pasting');
  await page.tap('.beno-dar-box');
  await page.evaluate(() => {
    const dt = new DataTransfer();
    dt.setData('text/html', '<meta charset="utf-8"><p style="font-family:Arial;color:red">The orchard kept its own <i>calendar</i>, and it was never ours.</p><p>Every apple knew the date.</p>');
    dt.setData('text/plain', 'The orchard kept its own calendar, and it was never ours.\nEvery apple knew the date.');
    document.querySelector('.beno-dar-box').dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }));
  });
  await page.waitForTimeout(500);
  let saved = await disk();
  check(saved.length === 1 && saved[0].pasted, 'a paste is kept at once, and saved');
  check(saved[0] && saved[0].html === '<p>The orchard kept its own <i>calendar</i>, and it was never ours.</p><p>Every apple knew the date.</p>', 'its paragraphs and italics stay, the clipboard’s fonts and colours go: ' + (saved[0] && saved[0].html));
  check(await page.$$eval('#darlings-list .darling', (o) => o.length) === 1, 'it shows in the list');
  check(/from elsewhere/.test(await page.textContent('#darlings-list .darling .d-meta')), 'it says it came from elsewhere');
  check(await page.textContent('#darlings-list .darling .d-restore') === 'Add to the book', 'its button says Add to the book');
  check(!(await page.textContent('.beno-dar-box')).trim(), 'the box is empty again');

  console.log('Typing');
  await page.tap('.beno-dar-box');
  await page.keyboard.type('A line I wrote on the train and may never use.');
  check(await page.isVisible('.beno-dar-bar button'), 'a Keep button appears');
  await page.screenshot({ path: OUT + '/d2-typing.png' });
  await page.tap('.beno-dar-bar button');
  await page.waitForTimeout(500);
  saved = await disk();
  check(saved.length === 2 && saved[0].text === 'A line I wrote on the train and may never use.', 'Keep saves the typed passage, newest first');
  check(await page.$$eval('#darlings-list .darling', (o) => o.length) === 2, 'both show');
  await page.screenshot({ path: OUT + '/d3-two.png' });

  console.log('After reopening');
  await page.reload();
  await page.waitForFunction(() => typeof openBook === 'function' && typeof library !== 'undefined' && library);
  await page.evaluate((i) => openBook(i), id);
  await page.waitForFunction(() => !document.getElementById('editor-view').hidden);
  await page.tap('.tab.darlings');
  await page.waitForSelector('#darlings-list .darling');
  check(await page.$$eval('#darlings-list .darling', (o) => o.length) === 2, 'both darlings are still there');

  console.log('Add to the book');
  const orchard = page.locator('#darlings-list .darling', { hasText: 'orchard' });
  await orchard.locator('.d-restore').tap();
  await page.waitForTimeout(800);
  check(await page.evaluate(() => currentTab) === 'manuscript', 'it goes back to the manuscript');
  const ch = await page.evaluate(async (i) => window.neo.readChapter(i, 'ch-1'), id);
  check(/second count was the true one\.<\/p><p>The orchard kept its own <i>calendar<\/i>/.test(ch), 'the passage is at the end of the chapter, saved');
  check((await disk()).length === 1, 'and has left Darlings');
  await page.screenshot({ path: OUT + '/d4-added.png' });

  console.log('From the manuscript, with the keyboard');
  await page.evaluate(() => {
    const p = document.querySelector('.chapter-body p:nth-child(2)');
    const r = document.createRange(); r.selectNodeContents(p);
    const s = getSelection(); s.removeAllRanges(); s.addRange(r);
    p.closest('.chapter-body').focus();
  });
  await page.keyboard.press('Meta+Shift+KeyD');
  await page.waitForTimeout(800);
  const after = await disk();
  check(after.length === 2 && /two different numbers/.test(after[0].text), '⌘⇧D sends the selected passage to Darlings');
  check(!/two different numbers/.test(await page.textContent('.chapter-body')), '…and takes it out of the chapter');
  await page.waitForTimeout(2500); // (the chapter saves a moment later, as NEO does after a cut)
  check(!/two different numbers/.test(await page.evaluate(async (i) => window.neo.readChapter(i, 'ch-1'), id)), '…which is saved');

  check(!errors.length, 'no errors' + (errors.length ? ': ' + errors.join(' | ') : ''));
  await browser.close();
  console.log(failures ? `${failures} failed` : 'all passed');
  process.exit(failures ? 1 : 0);
})();
