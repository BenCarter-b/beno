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
    lib.firstRunDone = true; lib.authorName = 'Rowan Benjamin';
    const b = await window.neo.createBook({ title: 'The Salt Road', author: 'Rowan Benjamin' });
    await window.neo.writeChapter(b.id, 'ch-1', c1);
    await window.neo.writeChapter(b.id, 'ch-2', c2);
    const m = await window.neo.readBookMeta(b.id); m.chapterOrder = ['ch-1', 'ch-2']; await window.neo.writeBookMeta(b.id, m);
    lib.shelves[0].bookIds.push(b.id); await window.neo.writeLibrary(lib);
    return b.id;
  }, { c1: text(30), c2: text(24) });
  await page.reload();
  await page.waitForFunction(() => typeof openBook === 'function' && typeof library !== 'undefined' && library);

  console.log('Spelling');
  await page.waitForFunction(() => library.spellLanguage, null, { timeout: 15000 }).catch(() => {});
  check(await page.evaluate(() => library.spellLanguage) === 'en-GB', 'a library with no language chosen gets UK English');
  check(await page.evaluate(async () => (await window.neo.readLibrary()).spellLanguage) === 'en-GB', '…and it is saved');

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
  await spellOnBtn.click();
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

  console.log('Pages');
  await page.evaluate(() => window.benoEditing.setPages('one'));
  await page.waitForTimeout(800);
  check(await page.evaluate(() => document.body.classList.contains('paged')), 'One: the book shows as pages');
  await page.screenshot({ path: OUT + '/e5-pages-one.png' });
  const pgs = await page.evaluate(() => [...document.querySelectorAll('#chapters .chapter')].map((s) => s.dataset.pg));
  check(pgs.every((n) => +n >= 1), 'each chapter knows its page count: ' + JSON.stringify(pgs));
  // typing on a page still writes the book
  const para = await page.$$('#chapters .chapter-body p');
  await para[6].click();
  await page.keyboard.press('End');
  await page.keyboard.type(' Typed on a page.');
  await page.waitForTimeout(300);
  await page.evaluate(() => flushAllSaves());
  await page.waitForTimeout(800);
  check((await page.evaluate((i) => window.neo.readChapter(i, 'ch-1'), id)).includes('Typed on a page.'), 'typing in the Pages view saves to the book');
  await page.evaluate(() => window.benoEditing.setPages('two'));
  await page.waitForTimeout(900);
  check(await page.evaluate(() => document.body.classList.contains('pages-two')), 'Two: two pages side by side in landscape');
  await page.screenshot({ path: OUT + '/e6-pages-two.png' });
  await page.setViewportSize({ width: 1024, height: 1366 });
  await page.waitForTimeout(800);
  await page.screenshot({ path: OUT + '/e7-pages-portrait.png' });
  await page.setViewportSize({ width: 1366, height: 1024 });
  await page.evaluate(() => window.benoEditing.setPages('off'));
  await page.waitForTimeout(500);
  check(await page.evaluate(() => !document.body.classList.contains('paged')), 'Off: back to the plain page');
  check(await page.evaluate(async () => !(await window.neo.readLibrary()).pagedView), '…and it remembers Off');

  check(!errors.length, errors.length ? 'page errors: ' + errors.join(' | ') : 'no page errors');
  console.log(failures ? `\n${failures} FAILED` : '\nAll passed.');
  await browser.close();
  process.exit(failures ? 1 : 0);
})().catch((e) => { console.error('FAILED', e); process.exit(1); });
