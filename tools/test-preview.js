// Opens BENO in Chromium, makes a sample book through NEO's own code,
// opens the export preview and screenshots both views.
const { chromium } = require('playwright-core');
const fs = require('node:fs');

const URL = 'http://localhost:8123/beno/';
const OUT = process.argv[2] || '/home/claude/pvtest/shots';
fs.mkdirSync(OUT, { recursive: true });

const SENT = [
  'The salt road ran north from the harbour, past the drowned church and the long wall that nobody remembered building.',
  'Mara had walked it every winter since she was nine, and every winter it was shorter, as though the marsh were eating it from both ends.',
  '“You’re late,” her uncle said, without turning from the window. “The tide doesn’t wait for anyone, least of all for you.”',
  'She set the lantern on the table and peeled off her gloves, one finger at a time, the way her mother used to.',
  'Outside, the fog had thickened into something almost solid, and the gulls had gone quiet, which was never a good sign.',
  'There were stories about the road, of course; there were stories about everything in a place where the evenings were long and the neighbours were few.',
  'Somewhere beyond the reeds a bell was ringing, slow and irregular, as if whoever pulled the rope had forgotten what a bell was for.',
  'He poured two cups of tea, black and bitter, and pushed one across to her with the back of his hand.'
];
const para = (i, n) => '<p>' + Array.from({ length: n }, (_, k) => SENT[(i + k) % SENT.length]).join(' ') + '</p>';
const chapter = (seed, paras) => Array.from({ length: paras }, (_, i) => para(seed + i, 3 + ((seed + i) % 4))).join('');

(async () => {
  const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });
  const ctx = await browser.newContext({ viewport: { width: 1180, height: 820 }, deviceScaleFactor: 1, hasTouch: true });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });

  await page.goto(URL);
  await page.waitForFunction(() => window.neo && window.benoStore && window.benoPreview);
  const bookId = await page.evaluate(async ({ c1, c2, c3 }) => {
    const lib = await window.neo.readLibrary();
    lib.firstRunDone = true;
    lib.authorName = 'Ben Carter';
    const b = await window.neo.createBook({ title: 'The Salt Road', author: 'Ben Carter' });
    const ids = ['ch-aaa1', 'ch-bbb2', 'ch-ccc3'];
    await window.neo.writeChapter(b.id, ids[0], c1);
    await window.neo.writeChapter(b.id, ids[1], c2);
    await window.neo.writeChapter(b.id, ids[2], c3);
    const meta = await window.neo.readBookMeta(b.id);
    meta.chapterOrder = ids;
    meta.chapterTitles = { 'ch-aaa1': 'The Drowned Church', 'ch-bbb2': 'Low Water', 'ch-ccc3': 'The Bell' };
    await window.neo.writeBookMeta(b.id, meta);
    lib.shelves[0].bookIds.push(b.id);
    await window.neo.writeLibrary(lib);
    return b.id;
  }, { c1: chapter(0, 26), c2: chapter(3, 22), c3: chapter(5, 18) });

  await page.evaluate(() => localStorage.setItem('beno-tip-hidden', '1'));
  await page.reload();
  await page.waitForFunction(() => typeof openBook === 'function');
  await page.waitForTimeout(800);
  await page.screenshot({ path: OUT + '/0-shelf.png' });
  await page.evaluate((id) => openBook(id), bookId);
  await page.waitForFunction(() => !document.getElementById('editor-view').hidden);
  await page.waitForTimeout(800);
  await page.screenshot({ path: OUT + '/1-editor.png' });

  // the ⋯ sheet has the Preview button
  await page.click('#pocket-more');
  await page.waitForTimeout(300);
  const hasBtn = await page.$('.beno-preview-btn');
  await page.screenshot({ path: OUT + '/2-menu.png' });
  console.log('Preview button in ⋯ sheet:', !!hasBtn);
  await hasBtn.click();

  const t0 = Date.now();
  await page.waitForFunction(() => /pages/.test((document.querySelector('.bpv-info') || {}).textContent || '') || !!(document.querySelector('.bpv-status.bpv-bad')), null, { timeout: 120000 });
  console.log('printed preview:', await page.textContent('.bpv-info'), '|', await page.textContent('.bpv-status'), `(${Date.now() - t0} ms)`);
  await page.screenshot({ path: OUT + '/3-print-spreads.png' });
  await page.evaluate(() => { const f = document.querySelector('.bpv-frame'); f.contentWindow.scrollTo(0, 2600); document.querySelector('.bpv-scroll').scrollTop = 2600; });
  await page.waitForTimeout(300);
  await page.screenshot({ path: OUT + '/4-print-spreads-scrolled.png' });
  await page.click('[data-layout="single"]');
  await page.waitForTimeout(300);
  await page.screenshot({ path: OUT + '/5-print-single.png' });
  await page.click('[data-trim="6x9"]');
  await page.waitForFunction(() => /6 × 9/.test(document.querySelector('.bpv-info').textContent), null, { timeout: 120000 });
  console.log('6x9:', await page.textContent('.bpv-info'));
  await page.click('[data-layout="spread"]');

  // ebook
  await page.click('[data-v="ebook"]');
  await page.waitForFunction(() => /Page 1 of/.test(document.querySelector('.bpv-info').textContent) || !!document.querySelector('.bpv-status.bpv-bad'), null, { timeout: 60000 });
  console.log('ebook:', await page.textContent('.bpv-info'), '|', await page.textContent('.bpv-status'));
  await page.screenshot({ path: OUT + '/6-ebook-cover.png' });
  for (let i = 0; i < 3; i++) await page.click('.bpv-next');
  await page.waitForTimeout(200);
  console.log('ebook after 3 turns:', await page.textContent('.bpv-info'));
  await page.screenshot({ path: OUT + '/7-ebook-page.png' });
  await page.click('[data-theme="sepia"]');
  await page.click('[data-size="1"]');
  await page.waitForTimeout(300);
  console.log('ebook sepia+larger:', await page.textContent('.bpv-info'));
  await page.screenshot({ path: OUT + '/8-ebook-sepia.png' });

  // portrait iPad
  await page.setViewportSize({ width: 820, height: 1180 });
  await page.click('[data-v="print"]');
  await page.waitForFunction(() => /pages/.test(document.querySelector('.bpv-info').textContent), null, { timeout: 120000 });
  await page.waitForTimeout(300);
  await page.screenshot({ path: OUT + '/9-portrait-print.png' });

  // the PDF the iPad's print sheet would get (Chromium's own, as a check on the print CSS)
  const frame = page.frames().find((f) => f !== page.mainFrame());
  const pdfPage = await ctx.newPage();
  await pdfPage.setContent(await frame.content());
  await pdfPage.pdf({ path: OUT + '/print-check.pdf', preferCSSPageSize: true, printBackground: true });

  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);
  console.log('closed with Escape:', !(await page.$('#beno-pv')));
  console.log(errors.length ? 'ERRORS:\n  ' + errors.join('\n  ') : 'No page errors.');
  await browser.close();
})().catch((e) => { console.error('FAILED', e); process.exit(1); });
