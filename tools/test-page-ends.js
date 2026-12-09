// Measures every page-end line of a paragraph that runs over onto the next
// page: how much of the line's width its words actually fill.
const { chromium } = require('playwright-core');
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

async function measure(frame) {
  return frame.evaluate(() => {
    const out = [];
    for (const p of document.querySelectorAll('p[data-split-to]')) {
      const was = p.style.textAlignLast;
      p.style.textAlignLast = 'left';
      const r = document.createRange();
      r.selectNodeContents(p);
      const rects = [...r.getClientRects()].filter((x) => x.width > 0);
      const lastTop = Math.max(...rects.map((x) => Math.round(x.top)));
      const last = rects.filter((x) => Math.abs(Math.round(x.top) - lastTop) < 3);
      const right = Math.max(...last.map((x) => x.right));
      const box = p.getBoundingClientRect();
      const ratio = +((right - box.left) / box.width).toFixed(3);
      if (ratio < 0.85) window.__short = (window.__short || []).concat([[ratio, p.tagName, p.className, p.textContent.slice(-80), last.length, Math.round(p.closest('.pagedjs_area').getBoundingClientRect().bottom - box.bottom)]]);
      out.push(ratio);
      p.style.textAlignLast = was;
    }
    return out;
  });
}

(async () => {
  const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });
  const ctx = await browser.newContext({ viewport: { width: +(process.env.W || 1366), height: +(process.env.H || 1024) }, deviceScaleFactor: 2, hasTouch: true });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('http://localhost:8123/beno/');
  await page.waitForFunction(() => window.neo && window.benoPreview);
  const id = await page.evaluate(async ({ c1, c2 }) => {
    localStorage.setItem('beno-tip-hidden', '1');
    const lib = await window.neo.readLibrary();
    lib.firstRunDone = true; lib.authorName = 'Rowan Benjamin';
    const b = await window.neo.createBook({ title: 'Test', author: 'Rowan Benjamin' });
    await window.neo.writeChapter(b.id, 'ch-1', c1);
    await window.neo.writeChapter(b.id, 'ch-2', c2);
    const m = await window.neo.readBookMeta(b.id); m.chapterOrder = ['ch-1', 'ch-2']; await window.neo.writeBookMeta(b.id, m);
    lib.shelves[0].bookIds.push(b.id); await window.neo.writeLibrary(lib);
    return b.id;
  }, { c1: chapter(0, 40), c2: chapter(3, 40) });
  await page.reload();
  await page.waitForFunction(() => typeof openBook === 'function');
  await page.evaluate((i) => openBook(i), id);
  await page.waitForFunction(() => !document.getElementById('editor-view').hidden);
  await page.evaluate(({ LAYOUT, TRIM }) => { const process = { env: { LAYOUT, TRIM } }; localStorage.setItem('beno-pv-layout', process.env.LAYOUT || 'spread'); localStorage.setItem('beno-pv-trim', process.env.TRIM || '5.5x8.5'); window.benoPreview.open('print'); }, { LAYOUT: process.env.LAYOUT, TRIM: process.env.TRIM });
  await page.waitForFunction(() => /pages/.test(document.querySelector('.bpv-info').textContent), null, { timeout: 120000 });
  const frame = page.frames().find((f) => f !== page.mainFrame());
  const fitted = await measure(frame);
  const scale = await frame.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--bpv-zoom') || document.documentElement.dataset.scale || '?');
  const short = fitted.filter((x) => x < 0.85);
  console.log(JSON.stringify(await frame.evaluate(() => window.__short || [])));
  console.log(`${await page.textContent('.bpv-info')} · scale ${scale}`);
  console.log(`page-end lines: ${fitted.length}, short ones: ${short.length}`, short.length ? short : '');
  await page.screenshot({ path: `/home/claude/pvtest/shots/ll-${process.env.TRIM}-${process.env.LAYOUT}.png` });
  if (process.argv[2] === 'unzoom') {
    await frame.evaluate(() => document.documentElement.style.setProperty('--bpv-zoom', '1'));
    const plain = await measure(frame);
    console.log('same pages at zoom 1 — short ones:', plain.filter((x) => x < 0.85).length);
    await frame.evaluate(() => { const s = document.createElement('style'); s.textContent = 'p.hy { text-wrap: wrap !important; }'; document.head.appendChild(s); });
    const unpretty = await measure(frame);
    console.log('with pretty wrapping switched off afterwards — short ones:', unpretty.filter((x) => x < 0.85).length, unpretty.filter((x) => x < 0.85));
  }
  const info = [] || await frame.evaluate(() => [...document.querySelectorAll('p[data-split-to]')].map((p) => {
    const page = p.closest('.pagedjs_page');
    const area = p.closest('.pagedjs_area');
    const pr = p.getBoundingClientRect(), ar = area.getBoundingClientRect();
    return { tag: p.tagName, cls: p.className, page: page && page.dataset.pageNumber, tail: p.textContent.slice(-50), gapBelow: Math.round(ar.bottom - pr.bottom), areaH: Math.round(ar.height), next: (p.nextElementSibling || {}).tagName };
  }));
  console.log(JSON.stringify(info.filter((x) => x.tag === 'P'), null, 0));
  console.log(errors.length ? 'ERRORS: ' + errors.join(' | ') : 'no page errors');
  await browser.close();
})().catch((e) => { console.error('FAILED', e); process.exit(1); });
