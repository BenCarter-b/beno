/* =============================== BENO ================================ */
/* NEO Pocket's editor, running as a home-screen web app on the iPad.     */
/* NEO Pocket expects Capacitor's native plugins (Filesystem, Share,      */
/* Keyboard, LibraryHome, NeoPdf). This file stands in for all of them,   */
/* so Hugh's code runs unchanged:                                         */
/*   - files live in the browser's own database (IndexedDB), as a little  */
/*     folder tree with the exact layout of a desktop "NEO Library"       */
/*   - Share hands files to the iPad's share sheet (Save to Files, etc.)  */
/*   - the keyboard height comes from the visual viewport                 */
/* Loaded before pocket-bridge.js.                                        */

(function () {
  'use strict';

  /* ---------------------------- the store ---------------------------- */
  // one record per file or folder: { path, type, data, b64, mtime, size }
  // path is "NEO Library/book-x/chapters/ch-1.html" (no leading slash)
  const DB_NAME = 'beno';
  const STORE = 'files';
  let dbp = null;
  function db() {
    if (dbp) return dbp;
    dbp = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        const d = req.result;
        if (!d.objectStoreNames.contains(STORE)) d.createObjectStore(STORE, { keyPath: 'path' });
      };
      req.onsuccess = () => {
        const d = req.result;
        d.onversionchange = () => { try { d.close(); } catch { /* fine */ } dbp = null; };
        // iPadOS can drop the database while BENO is in the background; the
        // next read or save opens it afresh instead of failing until a restart
        d.onclose = () => { dbp = null; };
        resolve(d);
      };
      req.onerror = () => { dbp = null; reject(req.error); };
    });
    return dbp;
  }

  // run fn(store) inside one transaction; resolves when it has committed
  // (once more, on a fresh connection, if the old one turns out to be dead)
  const lostConnection = (err) => !!err && (err.name === 'InvalidStateError' || (err.name !== 'QuotaExceededError' && /connection|server lost|closing/i.test(String(err.message || ''))));
  async function tx(mode, fn) {
    const d = await db();
    try { return await runTx(d, mode, fn); } catch (err) {
      if (!lostConnection(err)) throw err;
      console.warn('BENO: storage connection lost, reopening', err);
      try { d.close(); } catch { /* gone */ }
      dbp = null;
      return runTx(await db(), mode, fn);
    }
  }
  function runTx(d, mode, fn) {
    return new Promise((resolve, reject) => {
      let t;
      try { t = d.transaction(STORE, mode, { durability: 'strict' }); } catch { t = d.transaction(STORE, mode); }
      const store = t.objectStore(STORE);
      let result;
      Promise.resolve(fn(store)).then((r) => { result = r; }, (err) => { try { t.abort(); } catch { /* gone */ } reject(err); });
      t.oncomplete = () => resolve(result);
      t.onerror = () => reject(t.error);
      t.onabort = () => reject(t.error || new Error('aborted'));
    });
  }
  const req = (r) => new Promise((resolve, reject) => { r.onsuccess = () => resolve(r.result); r.onerror = () => reject(r.error); });
  const getRec = (store, path) => req(store.get(path));
  const children = (store, dir) => req(store.getAll(IDBKeyRange.bound(dir + '/', dir + '/￿')));

  // The names directly inside a folder, from the keys alone: what's in the
  // files is never read. (Listing used to load everything below the folder,
  // every snapshot and picture of it, which on a big library is a lot of
  // memory for a list of names.)
  function namesIn(store, dir) {
    return new Promise((resolve, reject) => {
      const from = dir ? dir + '/' : '';
      const range = dir ? IDBKeyRange.bound(from, from + '\uffff') : null;
      const seen = new Map(); // name → is it certainly a folder?
      const r = store.openKeyCursor(range);
      r.onerror = () => reject(r.error);
      r.onsuccess = () => {
        const c = r.result;
        if (!c) { resolve(seen); return; }
        const rest = String(c.key).slice(from.length);
        const cut = rest.indexOf('/');
        if (cut < 0) { if (!seen.has(rest)) seen.set(rest, false); c.continue(); return; }
        const name = rest.slice(0, cut);
        seen.set(name, true);
        c.continue(from + name + '0'); // ('0' is the character after '/': past all of it)
      };
    });
  }

  /* ------------------------- path handling --------------------------- */
  // Capacitor speaks in { path, directory } or file:// URLs
  function norm(o) {
    let path = String((o && o.path) || '');
    if (/^file:\/\//.test(path)) {
      path = path.replace(/^file:\/\/+/, '').split('/').map((s) => { try { return decodeURIComponent(s); } catch { return s; } }).join('/');
    } else if (o && o.directory) {
      path = o.directory + '/' + path;
    }
    return path.split('/').filter((s) => s && s !== '.').join('/');
  }
  const parentOf = (p) => p.includes('/') ? p.slice(0, p.lastIndexOf('/')) : '';
  const nameOf = (p) => p.slice(p.lastIndexOf('/') + 1);
  const toUri = (p) => 'file:///' + p.split('/').map(encodeURIComponent).join('/');
  const notFound = (p) => { const e = new Error('File does not exist: ' + p); e.code = 'OS-PLUG-FILE-0008'; return e; };

  /* --------------------------- text/base64 --------------------------- */
  function b64FromText(s) {
    const bytes = new TextEncoder().encode(s);
    let bin = '';
    for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return btoa(bin);
  }
  function bytesFromB64(b) {
    const bin = atob(b);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
  const textFromB64 = (b) => new TextDecoder().decode(bytesFromB64(b));
  const byteLength = (rec) => rec.b64 ? Math.floor(rec.data.length * 3 / 4) : new TextEncoder().encode(rec.data).length;

  // make every folder above `path`
  async function makeParents(store, path) {
    const parts = path.split('/');
    for (let i = 1; i < parts.length; i++) {
      const dir = parts.slice(0, i).join('/');
      const r = await getRec(store, dir);
      if (!r) store.put({ path: dir, type: 'directory', mtime: Date.now(), size: 0 });
      else if (r.type !== 'directory') throw new Error('Not a folder: ' + dir);
    }
  }

  /* --------------------------- Filesystem ---------------------------- */
  const Filesystem = {
    async readFile(o) {
      const path = norm(o);
      const rec = await tx('readonly', (s) => getRec(s, path));
      if (!rec || rec.type !== 'file') throw notFound(path);
      const wantText = o && (o.encoding === 'utf8' || o.encoding === 'utf-8');
      if (wantText) return { data: rec.b64 ? textFromB64(rec.data) : rec.data };
      return { data: rec.b64 ? rec.data : b64FromText(rec.data) };
    },
    async writeFile(o) {
      const path = norm(o);
      const text = o && (o.encoding === 'utf8' || o.encoding === 'utf-8');
      const rec = { path, type: 'file', data: String(o.data == null ? '' : o.data), b64: !text, mtime: Date.now() };
      rec.size = byteLength(rec);
      await tx('readwrite', async (s) => {
        await makeParents(s, path);
        s.put(rec);
      });
      return { uri: toUri(path) };
    },
    async appendFile(o) {
      let prior = '';
      try { prior = (await Filesystem.readFile({ ...o, encoding: 'utf8' })).data; } catch { /* new */ }
      return Filesystem.writeFile({ ...o, data: prior + o.data, encoding: 'utf8' });
    },
    async deleteFile(o) {
      const path = norm(o);
      await tx('readwrite', async (s) => {
        const r = await getRec(s, path);
        if (!r) throw notFound(path);
        s.delete(path);
      });
    },
    async mkdir(o) {
      const path = norm(o);
      await tx('readwrite', async (s) => {
        const r = await getRec(s, path);
        if (r) { if (r.type === 'directory' && o.recursive) return; throw new Error('Directory exists: ' + path); }
        if (o.recursive) await makeParents(s, path);
        else if (parentOf(path) && !(await getRec(s, parentOf(path)))) throw notFound(parentOf(path));
        s.put({ path, type: 'directory', mtime: Date.now(), size: 0 });
      });
    },
    async rmdir(o) {
      const path = norm(o);
      await tx('readwrite', async (s) => {
        const r = await getRec(s, path);
        if (!r) throw notFound(path);
        const inside = IDBKeyRange.bound(path + '/', path + '/\uffff');
        if (!o.recursive && await req(s.count(inside))) throw new Error('Folder is not empty: ' + path);
        s.delete(inside);
        s.delete(path);
      });
    },
    async readdir(o) {
      const path = norm(o);
      return tx('readonly', async (s) => {
        if (path) {
          const r = await getRec(s, path);
          if (!r || r.type !== 'directory') throw notFound(path);
        }
        // a book's chapters are listed with their dates and sizes (NEO tells
        // by them what changed); anywhere else the names and kinds will do
        const dated = /\/chapters$/.test(path);
        const files = [];
        for (const [name, folder] of await namesIn(s, path)) {
          const full = path ? path + '/' + name : name;
          let k = null;
          if (dated || (!folder && !/\.[A-Za-z0-9]{1,8}$/.test(name))) k = await getRec(s, full);
          files.push({
            name, type: k ? k.type : folder ? 'directory' : 'file',
            size: (k && k.size) || 0, mtime: (k && k.mtime) || 0, ctime: (k && k.mtime) || 0, uri: toUri(full)
          });
        }
        return { files };
      });
    },
    async stat(o) {
      const path = norm(o);
      const r = await tx('readonly', (s) => getRec(s, path));
      if (!r) throw notFound(path);
      return { type: r.type, size: r.size || 0, mtime: r.mtime || 0, ctime: r.mtime || 0, uri: toUri(path) };
    },
    // whole subtree moves in one transaction: a cut-short swap leaves the old
    // version or the new one, never half of each
    async rename(o) {
      const from = norm({ path: o.from, directory: o.directory });
      const to = norm({ path: o.to, directory: o.toDirectory || o.directory });
      if (from === to) return;
      await tx('readwrite', async (s) => {
        const r = await getRec(s, from);
        if (!r) throw notFound(from);
        await makeParents(s, to);
        const old = await getRec(s, to);
        if (old && old.type === 'directory') for (const k of await children(s, to)) s.delete(k.path);
        const moving = r.type === 'directory' ? await children(s, from) : [];
        s.delete(from);
        s.put({ ...r, path: to });
        for (const k of moving) {
          s.delete(k.path);
          s.put({ ...k, path: to + k.path.slice(from.length) });
        }
      });
    },
    async copy(o) {
      const r = await Filesystem.readFile({ path: o.from, directory: o.directory });
      return Filesystem.writeFile({ path: o.to, directory: o.toDirectory || o.directory, data: r.data, recursive: true });
    },
    async getUri(o) { return { uri: toUri(norm(o)) }; }
  };

  /* -------------------- whole-library helpers (backup) --------------- */
  const LIB = 'NEO Library';
  const benoStore = {
    // every file under the library: [{ path (relative), data, b64 }]
    async allFiles() {
      const recs = await tx('readonly', (s) => children(s, LIB));
      return recs.filter((r) => r.type === 'file' && !/\.tmp$/.test(r.path))
        .map((r) => ({ path: r.path.slice(LIB.length + 1), data: r.data, b64: !!r.b64, mtime: r.mtime }));
    },
    // replace the library with these files (one transaction: all or nothing)
    async replaceAll(files) {
      await tx('readwrite', async (s) => {
        for (const k of await children(s, LIB)) s.delete(k.path);
        s.put({ path: LIB, type: 'directory', mtime: Date.now(), size: 0 });
        for (const f of files) {
          const path = LIB + '/' + f.path;
          await makeParents(s, path);
          const rec = { path, type: 'file', data: f.data, b64: !!f.b64, mtime: f.mtime || Date.now() };
          rec.size = byteLength(rec);
          s.put(rec);
        }
      });
    },
    async count() {
      // (from the keys: a file is a name with an extension)
      const keys = await tx('readonly', (s) => req(s.getAllKeys(IDBKeyRange.bound(LIB + '/', LIB + '/\uffff'))));
      return keys.filter((k) => /\.[A-Za-z0-9]{1,8}$/.test(k)).length;
    }
  };
  window.benoStore = benoStore;

  /* ------------------------------ Share ------------------------------ */
  const MIME = {
    txt: 'text/plain', md: 'text/markdown', html: 'text/html', pdf: 'application/pdf', zip: 'application/zip',
    docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', epub: 'application/epub+zip',
    fountain: 'text/plain', fdx: 'application/xml', json: 'application/json'
  };
  const mimeFor = (name) => MIME[String(name).split('.').pop().toLowerCase()] || 'application/octet-stream';

  // hand a file to the iPad: the share sheet (Save to Files, AirDrop, Mail…),
  // or a download where there is no share sheet. Safari only opens the sheet
  // straight from a tap, so after a long export a "Save" button asks for one.
  async function handOver(file) {
    const canShareFiles = navigator.canShare && (() => { try { return navigator.canShare({ files: [file] }); } catch { return false; } })();
    if (!canShareFiles) { download(file); return; }
    try {
      await navigator.share({ files: [file], title: file.name });
    } catch (err) {
      if (err && err.name === 'AbortError') { const e = new Error('cancelled'); e.cancelled = true; throw e; }
      if (err && err.name === 'NotAllowedError') return saveButton(file);
      throw err;
    }
  }
  function download(file) {
    const url = URL.createObjectURL(file);
    const a = document.createElement('a');
    a.href = url; a.download = file.name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  }
  function saveButton(file) {
    return new Promise((resolve, reject) => {
      const wrap = document.createElement('div');
      wrap.className = 'beno-sheet-backdrop';
      wrap.innerHTML = '<div class="beno-sheet"><p class="beno-sheet-title"></p><p class="beno-soft">Ready to save.</p>' +
        '<div class="beno-row"><button class="beno-btn beno-gold" data-a="save">Save…</button><button class="beno-btn" data-a="close">Cancel</button></div></div>';
      wrap.querySelector('.beno-sheet-title').textContent = file.name;
      document.body.appendChild(wrap);
      wrap.addEventListener('click', async (e) => {
        const a = e.target.closest('button') && e.target.closest('button').dataset.a;
        if (a === 'close' || e.target === wrap) { wrap.remove(); const x = new Error('cancelled'); x.cancelled = true; reject(x); return; }
        if (a === 'save') {
          try { await navigator.share({ files: [file], title: file.name }); wrap.remove(); resolve(); }
          catch (err) { if (err && err.name === 'AbortError') return; download(file); wrap.remove(); resolve(); }
        }
      });
    });
  }
  window.benoHandOver = handOver;

  const Share = {
    async share(o) {
      const path = norm({ path: o.url || o.files && o.files[0] });
      const rec = await tx('readonly', (s) => getRec(s, path));
      if (!rec) throw notFound(path);
      const name = nameOf(path);
      const body = rec.b64 ? bytesFromB64(rec.data) : rec.data;
      try { await handOver(new File([body], name, { type: mimeFor(name) })); }
      catch (err) { if (err && err.cancelled) throw new Error('Share cancelled'); throw err; }
      finally { try { await Filesystem.deleteFile({ path }); } catch { /* fine */ } }
      return {};
    },
    async canShare() { return { value: true }; }
  };

  /* ----------------------------- Keyboard ---------------------------- */
  // The page learns the on-screen keyboard's height from the visual viewport
  const kbListeners = {};
  let kbUp = false;
  function kbCheck() {
    const vv = window.visualViewport;
    if (!vv) return;
    const h = Math.round(window.innerHeight - vv.height - vv.offsetTop);
    const up = h > 80;
    if (up === kbUp && !up) return;
    kbUp = up;
    const fire = (ev, info) => (kbListeners[ev] || []).forEach((fn) => { try { fn(info); } catch (e) { console.error(e); } });
    if (up) { fire('keyboardWillShow', { keyboardHeight: h }); fire('keyboardDidShow', { keyboardHeight: h }); }
    else { fire('keyboardWillHide'); fire('keyboardDidHide'); }
  }
  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', kbCheck);
    window.visualViewport.addEventListener('scroll', kbCheck);
  }
  const Keyboard = {
    addListener(ev, fn) {
      (kbListeners[ev] = kbListeners[ev] || []).push(fn);
      const handle = { remove: async () => { kbListeners[ev] = (kbListeners[ev] || []).filter((f) => f !== fn); } };
      return Object.assign(Promise.resolve(handle), handle);
    },
    async show() {}, async hide() { if (document.activeElement) document.activeElement.blur(); },
    async setResizeMode() {}, async setAccessoryBarVisible() {}, async setStyle() {}, async removeAllListeners() {}
  };

  /* --------------------------- LibraryHome --------------------------- */
  const LibraryHome = {
    async locate() { return { path: toUri(LIB), cloud: false }; },
    async fetch() { return { ready: true }; },
    async setKeyboard({ dark }) {
      // the status bar strip and Safari's chrome follow the page theme
      let m = document.querySelector('meta[name="theme-color"]');
      if (!m) { m = document.createElement('meta'); m.name = 'theme-color'; document.head.appendChild(m); }
      try { m.content = getComputedStyle(document.body).backgroundColor || (dark ? '#191919' : '#f4f1ea'); } catch { /* fine */ }
    }
  };

  /* ------------------------------ NeoPdf ----------------------------- */
  // A PDF is laid out by the iPad's own printing: the print sheet opens, and
  // from there Share → Save to Files keeps it as a PDF
  const NeoPdf = {
    async print({ html }) {
      const frame = document.createElement('iframe');
      frame.setAttribute('aria-hidden', 'true');
      frame.style.cssText = 'position:fixed;right:0;bottom:0;width:1px;height:1px;border:0;opacity:0';
      document.body.appendChild(frame);
      await new Promise((resolve) => { frame.onload = resolve; frame.srcdoc = html; });
      try { await (frame.contentDocument.fonts && frame.contentDocument.fonts.ready); } catch { /* fine */ }
      frame.contentWindow.focus();
      frame.contentWindow.print();
      setTimeout(() => frame.remove(), 60000);
      return {};
    }
  };

  /* ---------------------------- Capacitor ---------------------------- */
  const Plugins = { Filesystem, Share, Keyboard, LibraryHome, NeoPdf };
  // where the service worker serves library files (cover pictures) from
  const libBase = new URL('__lib/', document.baseURI).href;
  window.Capacitor = {
    Plugins,
    getPlatform: () => 'ios',
    isNativePlatform: () => true,
    isPluginAvailable: (n) => !!Plugins[n],
    registerPlugin: (n) => Plugins[n] || new Proxy({}, { get: () => async () => { throw new Error(n + ' is not part of BENO'); } }),
    convertFileSrc: (uri) => libBase + String(uri).replace(/^file:\/\/+/, '')
  };

  /* ------------------------ keep the data safe ----------------------- */
  // ask Safari to treat this storage as permanent (never cleared for space)
  window.benoPersist = (async () => {
    try {
      if (!navigator.storage || !navigator.storage.persist) return null;
      if (await navigator.storage.persisted()) return true;
      return await navigator.storage.persist();
    } catch { return null; }
  })();

  // the offline copy of the app itself
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('sw.js').catch((err) => console.warn('offline copy not installed:', err));
    });
  }
})();
