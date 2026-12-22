/* BENO's own bits of interface, on top of NEO Pocket's:
   - a Backup button on the bookshelf: the whole library as one .zip, saved
     wherever the writer likes (Files, a USB stick, AirDrop to the Mac).
     Inside is an ordinary "NEO Library" folder that desktop NEO can open.
   - Restore from a backup .zip (BENO's own, or a NEO Library zipped on a Mac)
   - a reminder when the last backup is getting old
   - first visit in Safari: how to put BENO on the Home Screen */

(function () {
  'use strict';
  const KEY = 'beno-last-backup';
  const REMIND_DAYS = 7;
  const ls = {
    get: (k) => { try { return localStorage.getItem(k); } catch { return null; } },
    set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* fine */ } }
  };
  const standalone = () => !!(window.navigator.standalone || (window.matchMedia && matchMedia('(display-mode: standalone)').matches));
  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

  function when(iso) {
    if (!iso) return 'never';
    const d = new Date(iso);
    const days = Math.floor((Date.now() - d.getTime()) / 86400000);
    const date = d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
    if (days <= 0) return 'today, ' + d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
    if (days === 1) return 'yesterday';
    return days + ' days ago (' + date + ')';
  }
  const stale = () => {
    const last = ls.get(KEY);
    return !last || (Date.now() - new Date(last).getTime()) > REMIND_DAYS * 86400000;
  };

  /* ------------------------------ backup ------------------------------ */
  async function makeBackup() {
    const files = await window.benoStore.allFiles();
    if (!files.length) throw new Error('There’s nothing in the library yet.');
    const zip = new window.JSZip();
    const root = zip.folder('NEO Library');
    for (const f of files) root.file(f.path, f.data, { base64: f.b64, date: new Date(f.mtime || Date.now()) });
    const blob = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE', compressionOptions: { level: 6 } });
    const stamp = new Date().toISOString().slice(0, 16).replace('T', ' ').replace(':', '.');
    return new File([blob], 'BENO backup ' + stamp + '.zip', { type: 'application/zip' });
  }

  /* ------------------------------ restore ----------------------------- */
  async function readBackup(file) {
    const zip = await window.JSZip.loadAsync(file);
    const names = Object.keys(zip.files).filter((n) => !zip.files[n].dir && !/(^|\/)(__MACOSX|\.DS_Store)/.test(n));
    // the library's root is the folder holding library.json, or failing
    // that, the folder holding the book-… folders
    let root = null;
    const lib = names.filter((n) => /(^|\/)library\.json$/.test(n)).sort((a, b) => a.length - b.length)[0];
    if (lib) root = lib.slice(0, -'library.json'.length);
    else {
      const bk = names.find((n) => /(^|\/)book-[^/]+\/book\.json$/.test(n));
      if (bk) root = bk.replace(/book-[^/]+\/book\.json$/, '');
    }
    if (root === null) throw new Error('That .zip doesn’t look like a BENO or NEO library (no library.json or books inside).');
    const out = [];
    for (const n of names) {
      if (!n.startsWith(root)) continue;
      const rel = n.slice(root.length);
      if (!rel || /\.tmp$/.test(rel)) continue;
      const text = /\.(html|json|txt|md|log|fountain)$/i.test(rel);
      const data = await zip.files[n].async(text ? 'string' : 'base64');
      out.push({ path: rel, data, b64: !text, mtime: (zip.files[n].date || new Date()).getTime() });
    }
    const books = new Set(out.map((f) => (f.path.match(/^(book-[^/]+)\//) || [])[1]).filter(Boolean)).size;
    return { files: out, books };
  }

  /* ------------------------------- sheet ------------------------------ */
  function sheet(html) {
    const wrap = document.createElement('div');
    wrap.className = 'beno-sheet-backdrop';
    wrap.innerHTML = '<div class="beno-sheet">' + html + '</div>';
    document.body.appendChild(wrap);
    wrap.addEventListener('click', (e) => { if (e.target === wrap) wrap.remove(); });
    return wrap;
  }

  async function openBackupSheet() {
    let count = 0;
    try { count = await window.benoStore.count(); } catch { /* shown as 0 */ }
    let persisted = null;
    try { persisted = navigator.storage && navigator.storage.persisted ? await navigator.storage.persisted() : null; } catch { /* unknown */ }
    let usage = '';
    try {
      const e = navigator.storage && navigator.storage.estimate ? await navigator.storage.estimate() : null;
      if (e && e.usage) usage = ' · ' + (e.usage / 1048576).toFixed(1) + ' MB used';
    } catch { /* fine */ }
    const last = ls.get(KEY);
    const w = sheet(
      '<h2>Your library</h2>' +
      '<div class="beno-facts">' +
        '<div><span>Stored</span><b>On this iPad, inside BENO' + esc(usage) + '</b></div>' +
        '<div><span>Files</span><b>' + count + '</b></div>' +
        '<div><span>Kept permanently</span><b>' + (persisted ? 'Yes' : standalone() ? 'Requested' : 'Only once BENO is on your Home Screen') + '</b></div>' +
        '<div class="' + (stale() && count ? 'beno-warn' : '') + '"><span>Last backup</span><b>' + esc(when(last)) + '</b></div>' +
        '<div><span>BENO version</span><b class="beno-ver">…</b></div>' +
        (window.benoHealth ? window.benoHealth.rows() : '') +
      '</div>' +
      '<p class="beno-soft">A backup is one .zip with all your books. Save it to Files (or AirDrop it to your Mac). ' +
      'Unzipped, it’s a normal NEO Library folder that desktop NEO opens too.</p>' +
      '<p class="beno-soft"><b>Don’t delete BENO from your Home Screen</b> — that deletes the books stored inside it.</p>' +
      '<div class="beno-row"><button class="beno-btn beno-gold" data-a="backup">Back up now</button>' +
      '<button class="beno-btn" data-a="restore">Restore from a backup…</button>' +
      '<button class="beno-btn" data-a="close">Done</button></div>' +
      '<p class="beno-status" role="status"></p>'
    );
    // which build is running (from the offline copy), to tell updates apart
    fetch('version.json', { cache: 'no-store' }).then((r) => r.json()).then((v) => {
      const el = w.querySelector('.beno-ver');
      if (el) el.textContent = String(v.beno || '?') + ' · NEO ' + String(v.neoCommit || '?');
    }).catch(() => { const el = w.querySelector('.beno-ver'); if (el) el.textContent = 'unknown'; });
    const status = w.querySelector('.beno-status');
    const say = (s, bad) => { status.textContent = s; status.classList.toggle('beno-bad', !!bad); };
    w.addEventListener('click', async (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      const a = b.dataset.a;
      if (a === 'close') { w.remove(); return; }
      if (a === 'backup') {
        b.disabled = true; say('Packing up your books…');
        try {
          const file = await makeBackup();
          say('');
          await window.benoHandOver(file);
          ls.set(KEY, new Date().toISOString());
          refreshButton();
          say('Backed up: ' + file.name);
          w.querySelector('.beno-warn') && w.querySelector('.beno-warn').classList.remove('beno-warn');
          const lb = w.querySelectorAll('.beno-facts b')[3]; if (lb) lb.textContent = when(ls.get(KEY));
        } catch (err) {
          if (err && err.cancelled) say('Backup not saved.');
          else say('Backup failed: ' + (err && err.message || err), true);
        } finally { b.disabled = false; }
      }
      if (a === 'restore') {
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = '.zip,application/zip';
        input.onchange = async () => {
          const f = input.files && input.files[0];
          if (!f) return;
          say('Reading ' + f.name + '…');
          let got;
          try { got = await readBackup(f); } catch (err) { say(String(err && err.message || err), true); return; }
          if (!confirm('Replace everything in BENO with this backup?\n\n' + f.name + '\n' + got.books + ' book' + (got.books === 1 ? '' : 's') + ', ' + got.files.length + ' files.\n\n' +
            'What’s in BENO now will be replaced. If you’re not sure, cancel and tap “Back up now” first.')) { say('Nothing changed.'); return; }
          try {
            await window.benoStore.replaceAll(got.files);
            say('Restored. Reopening…');
            setTimeout(() => location.reload(), 600);
          } catch (err) { say('Restore failed — nothing was changed: ' + (err && err.message || err), true); }
        };
        input.click();
      }
    });
  }

  /* ------------------------ the shelf's button ------------------------ */
  let btn = null;
  async function refreshButton() {
    if (!btn) return;
    let has = false;
    try { has = (await window.benoStore.count()) > 0; } catch { /* fine */ }
    btn.classList.toggle('beno-due', has && stale());
    btn.title = 'Back up your library (last: ' + when(ls.get(KEY)) + ')';
  }

  function installSafariTip() {
    if (standalone() || ls.get('beno-tip-hidden')) return;
    const tip = document.createElement('div');
    tip.id = 'beno-tip';
    tip.innerHTML = '<b>Put BENO on your Home Screen</b> — tap the Share button <span aria-hidden="true">⎙</span> in Safari, then <b>Add to Home Screen</b>. ' +
      'Open it from there: it works offline and Safari won’t clear your books. ' +
      '<button aria-label="Hide">✕</button>';
    tip.querySelector('button').onclick = () => { tip.remove(); ls.set('beno-tip-hidden', '1'); };
    document.body.appendChild(tip);
  }

  document.addEventListener('DOMContentLoaded', () => {
    const h1 = document.querySelector('#shelf-header h1');
    if (h1) h1.textContent = 'BENO';
    const right = document.querySelector('#shelf-header .shelf-header-right');
    if (right) {
      btn = document.createElement('button');
      btn.id = 'beno-backup-btn';
      btn.innerHTML = '<span aria-hidden="true">⇪</span> Backup';
      btn.addEventListener('click', (e) => { e.stopPropagation(); openBackupSheet(); });
      right.insertBefore(btn, right.firstChild);
      refreshButton();
      // the shelf is shown again after writing: check then
      new MutationObserver(refreshButton).observe(document.getElementById('bookshelf-view'), { attributes: true, attributeFilter: ['hidden'] });
    }
    installSafariTip();
  });
  window.benoOpenBackup = openBackupSheet;
  window.benoBackup = { makeBackup, readBackup }; // (for testing)
})();
