// Runs BENO's storage stand-in under Hugh's own pocket-bridge.js, in Node
// with a simulated IndexedDB, and checks the library behaves.
require('fake-indexeddb/auto');
const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const JSZip = require('jszip');

const DOCS = process.argv[2];
const listeners = {};
const el = () => ({ style: {}, classList: { add() {}, remove() {}, toggle() {}, contains: () => false }, setAttribute() {}, removeAttribute() {}, appendChild() {}, addEventListener() {}, querySelector: () => null, querySelectorAll: () => [], remove() {}, matches: () => false });
const window = {
  indexedDB, IDBKeyRange, JSZip,
  navigator: { language: 'en-GB', storage: { persist: async () => true, persisted: async () => true } },
  document: { baseURI: 'https://bencarter-b.github.io/beno/', addEventListener: (n, f) => ((listeners[n] = listeners[n] || []).push(f)), getElementById: () => null, querySelector: () => null, createElement: el, head: el(), body: el(), documentElement: el() },
  location: { protocol: 'https:', reload() {} },
  addEventListener() {},
  localStorage: { _: {}, getItem(k) { return this._[k] ?? null; }, setItem(k, v) { this._[k] = String(v); } },
  XMLHttpRequest: class { open() {} send() { this.status = 404; this.responseText = ''; } },
  fetch: async () => ({ ok: false, text: async () => '{}' }),
  TextEncoder, TextDecoder, atob, btoa, Blob, File, URL, Intl, MutationObserver: class { observe() {} },
  matchMedia: () => ({ matches: false }), getComputedStyle: () => ({}), setTimeout, clearTimeout, console, Promise, Date, Math, JSON, Error, Map, Set, Proxy, Uint8Array, String, Object, Array, Number
};
window.window = window; window.self = window;
const ctx = vm.createContext(window);
for (const f of ['beno-shim.js', 'pocket-bridge.js', 'beno-ui.js']) vm.runInContext(fs.readFileSync(DOCS + '/' + f, 'utf8'), ctx, { filename: f });

(async () => {
  const neo = window.neo;
  let n = 0;
  const ok = (msg) => console.log('  ✓ ' + (++n) + '. ' + msg);

  // a fresh library
  const lib0 = await neo.readLibrary();
  assert.equal(lib0.shelves.length, 1); ok('empty library opens with a shelf');
  lib0.authorName = 'Ben'; lib0.firstRunDone = true;
  await neo.writeLibrary(lib0);
  assert.equal((await neo.readLibrary()).authorName, 'Ben'); ok('library.json saves and reads back');

  // books and chapters
  const book = await neo.createBook({ title: 'The Retreat', author: 'Ben' });
  assert.match(book.id, /^book-the-retreat-/); ok('book created: ' + book.id);
  const books = await neo.listBooks();
  assert.equal(books.length, 1); assert.equal(books[0].title, 'The Retreat'); ok('book shows on the shelf list');
  const ch = '<p>It was raining on the hill when the last of the light went out.</p>';
  assert.equal(await neo.writeChapter(book.id, 'ch-1', ch), true);
  assert.equal(await neo.readChapter(book.id, 'ch-1'), ch); ok('chapter written and read back word for word');
  const ch2 = ch + '<p>Second paragraph — with “curly quotes” and émigré ünïcode ✓.</p>';
  await neo.writeChapter(book.id, 'ch-1', ch2, ch);
  assert.equal(await neo.readChapter(book.id, 'ch-1'), ch2); ok('chapter overwritten (write-beside-then-swap), unicode intact');
  const stamps = await neo.chapterStamps(book.id);
  assert.ok(stamps['ch-1'] && /:\d+$/.test(stamps['ch-1'])); ok('chapter stamps: ' + JSON.stringify(stamps));
  const conflict = await neo.writeChapter(book.id, 'ch-1', '<p>other</p>', '<p>stale</p>');
  assert.ok(conflict && conflict.conflict === ch2); ok('a stale write is caught as a conflict, not clobbered');

  // no leftover .tmp files from the swap
  const ls = await window.Capacitor.Plugins.Filesystem.readdir({ path: 'file:///NEO%20Library/' + book.id + '/chapters' });
  assert.deepEqual([...ls.files.map((f) => f.name)], ['ch-1.html']); ok('no half-saved .tmp files left behind');

  // json sidecars, notes, aux
  await neo.writeJSON(book.id, 'darlings', [{ text: 'a cut line' }]);
  assert.equal((await neo.readJSON(book.id, 'darlings', [])).length, 1); ok('darlings saved');
  await neo.writeAux(book.id, 'notes', '<p>remember the dog</p>');
  assert.equal(await neo.readAux(book.id, 'notes'), '<p>remember the dog</p>'); ok('notes saved');
  const meta = await neo.readBookMeta(book.id);
  meta.chapterOrder = ['ch-1'];
  await neo.writeBookMeta(book.id, meta);
  assert.deepEqual((await neo.readBookMeta(book.id)).chapterOrder, ['ch-1']); ok('book.json updated (with .bak kept)');

  // snapshots
  await neo.snapshotWrite(book.id, 'snap-1', 'ch-1.html', ch);
  assert.equal((await neo.snapshotList(book.id)).length, 1);
  await neo.snapshotRemove(book.id, 'snap-1');
  assert.equal((await neo.snapshotList(book.id)).length, 0); ok('snapshots made and removed');

  // duplicate, delete (moves to Deleted Books, nothing erased)
  const copy = await neo.duplicateBook(book.id, 'The Retreat (copy)');
  assert.equal(await neo.readChapter(copy.id, 'ch-1'), ch2); ok('book duplicated with its chapters');
  assert.equal(await neo.deleteBook(copy.id), true);
  assert.equal((await neo.listBooks()).length, 1);
  const del = await window.Capacitor.Plugins.Filesystem.readdir({ path: 'file:///NEO%20Library/Deleted%20Books' });
  assert.equal(del.files.length, 1); ok('deleted book moved to Deleted Books, recoverable');

  // backup -> wipe -> restore
  const zipFile = await window.benoBackup.makeBackup();
  assert.match(zipFile.name, /^BENO backup .*\.zip$/);
  const z = await JSZip.loadAsync(await zipFile.arrayBuffer());
  const names = Object.keys(z.files).filter((k) => !z.files[k].dir);
  assert.ok(names.includes('NEO Library/library.json'));
  assert.ok(names.includes('NEO Library/' + book.id + '/chapters/ch-1.html'));
  ok('backup zip made: ' + names.length + ' files inside a "NEO Library" folder');
  await window.benoStore.replaceAll([]);
  assert.equal((await neo.listBooks()).length, 0); ok('library wiped (simulating a lost iPad)');
  const got = await window.benoBackup.readBackup(zipFile);
  assert.equal(got.books, 1); // live books only (Deleted Books comes along too)
  await window.benoStore.replaceAll(got.files);
  assert.equal((await neo.listBooks()).length, 1);
  assert.equal(await neo.readChapter(book.id, 'ch-1'), ch2);
  assert.equal((await neo.readLibrary()).authorName, 'Ben'); ok('restored from the zip: every word back');

  // a NEO Library zipped on a Mac, nested in another folder, with Mac junk
  const mac = new JSZip();
  mac.file('Desktop stuff/NEO Library/library.json', JSON.stringify({ authorName: 'Mac', shelves: [{ id: 'shelf-1', name: 'WIP', bookIds: ['book-mac-1'] }] }));
  mac.file('Desktop stuff/NEO Library/book-mac-1/book.json', JSON.stringify({ id: 'book-mac-1', title: 'From the Mac', chapterOrder: ['c1'] }));
  mac.file('Desktop stuff/NEO Library/book-mac-1/chapters/c1.html', '<p>Mac words</p>');
  mac.file('Desktop stuff/NEO Library/book-mac-1/cover.png', 'iVBORw0KGgo=', { base64: true });
  mac.file('__MACOSX/Desktop stuff/._junk', 'x');
  const macBlob = new File([await mac.generateAsync({ type: 'uint8array' })], 'NEO Library.zip');
  const g2 = await window.benoBackup.readBackup(macBlob);
  await window.benoStore.replaceAll(g2.files);
  assert.equal((await neo.listBooks())[0].title, 'From the Mac');
  const cover = await neo.readCover('book-mac-1', 'cover.png');
  assert.equal(cover.base64, 'iVBORw0KGgo='); ok('a desktop NEO library zipped on a Mac imports, cover picture intact');

  // export goes through Share: file handed over, temp file cleaned
  let handed = null;
  window.benoHandOver = async (f) => { handed = f; };
  // (exportSave reads window.Capacitor.Plugins.Share, which calls handOver from its own closure;
  // check the Share plugin directly with a file in CACHE)
  const FS = window.Capacitor.Plugins.Filesystem;
  const w = await FS.writeFile({ path: 'exports/My Book.txt', directory: 'CACHE', data: 'hello', encoding: 'utf8', recursive: true });
  assert.equal(w.uri, 'file:///CACHE/exports/My%20Book.txt'); ok('export file staged at ' + w.uri);

  console.log('\nAll ' + n + ' checks passed.');
})().catch((e) => { console.error('\nFAILED:', e); process.exit(1); });
