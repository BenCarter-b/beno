#!/usr/bin/env node
'use strict';

// node tools/build.js [path-to-neo-checkout]
//
// Builds BENO into docs/ (what GitHub Pages serves) from Hugh Howey's NEO:
//   1. NEO Pocket's web files (its own scripts/pocket-www.js assembles them)
//   2. English dictionaries only (the rest can be put back in KEEP_DICTS)
//   3. BENO's additions from beno/: the native stand-ins, backup, offline copy
//   4. a fresh service worker that knows every file, so BENO runs offline
//
// Hugh's code is copied as it is; nothing of his is edited except the
// <script>/<link> lines of the page, to load BENO's files beside his.

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { execSync } = require('node:child_process');

const repo = path.join(__dirname, '..');
const neo = path.resolve(process.argv[2] || path.join(repo, 'neo-src'));
const www = path.join(neo, 'pocket', 'www');
const out = path.join(repo, 'docs');
const mine = path.join(repo, 'beno');
const KEEP_DICTS = ['en-GB', 'en-US', 'en-CA', 'en-AU'];

const run = (cmd, cwd) => execSync(cmd, { cwd, stdio: 'inherit' });
const copyDir = (from, to) => fs.cpSync(from, to, { recursive: true });

if (!fs.existsSync(path.join(neo, 'pocket', 'www', 'pocket-bridge.js'))) {
  console.error('No NEO checkout at ' + neo + ' (expected pocket/www inside).');
  process.exit(1);
}

// 1. NEO Pocket's web files
if (!fs.existsSync(path.join(neo, 'node_modules', 'jszip'))) run('npm install --ignore-scripts --no-audit --no-fund', neo);
run('node scripts/pocket-www.js', neo);

fs.rmSync(out, { recursive: true, force: true });
copyDir(www, out);

// 1b. BENO's few changes to NEO's own code (beno/patches.js): each piece
// must be found exactly once, or the build stops
for (const pt of require(path.join(mine, 'patches.js'))) {
  const file = path.join(out, pt.file);
  const text = fs.readFileSync(file, 'utf8');
  const n = text.split(pt.find).length - 1;
  if (n !== (pt.times || 1)) throw new Error(`NEO changed shape: ${pt.file} has ${n} copies of ${JSON.stringify(pt.find.slice(0, 80))}…`);
  fs.writeFileSync(file, text.split(pt.find).join(pt.replace));
}

// 2. dictionaries
const dict = path.join(out, 'dict');
const labels = JSON.parse(fs.readFileSync(path.join(dict, 'languages.json'), 'utf8'));
for (const code of Object.keys(labels)) {
  if (KEEP_DICTS.includes(code)) continue;
  delete labels[code];
  fs.rmSync(path.join(dict, code), { recursive: true, force: true });
}
fs.writeFileSync(path.join(dict, 'languages.json'), JSON.stringify(labels) + '\n');

// 3. BENO's additions
for (const f of ['beno-shim.js', 'beno-ui.js', 'beno-preview.js', 'beno-early.js', 'beno-editing.js', 'beno-pages.js', 'beno-darlings.js', 'beno-headings.js', 'beno-paragraphs.js', 'beno-spell.js', 'beno-health.js', 'beno-breaks.js', 'beno.css', 'manifest.webmanifest']) fs.copyFileSync(path.join(mine, f), path.join(out, f));
// the export preview lays out pages with what desktop NEO's paperback uses:
// Paged.js, and the hyphenation patterns for the English BENO spellchecks
const print = path.join(neo, 'print');
const copy = (from, to) => { fs.mkdirSync(path.dirname(to), { recursive: true }); fs.copyFileSync(from, to); };
for (const f of ['paged.polyfill.js', 'LICENSE-pagedjs.txt', 'hyphen/hyphen.js', 'hyphen/LICENSE-hyphen', 'hyphen/patterns/en-gb.js', 'hyphen/patterns/en-us.js']) {
  copy(path.join(print, f), path.join(out, 'print', f));
}
copyDir(path.join(mine, 'icons'), path.join(out, 'icons'));
fs.copyFileSync(path.join(neo, 'LICENSE'), path.join(out, 'LICENSE-NEO.txt'));

let html = fs.readFileSync(path.join(out, 'index.html'), 'utf8');
const swap = (from, to) => {
  if (!html.includes(from)) throw new Error('index.html changed shape: no ' + JSON.stringify(from));
  html = html.replace(from, to);
};
swap('<title>NEO Pocket</title>', [
  '<title>BENO</title>',
  '  <meta name="apple-mobile-web-app-capable" content="yes" />',
  '  <meta name="mobile-web-app-capable" content="yes" />',
  '  <meta name="apple-mobile-web-app-title" content="BENO" />',
  '  <meta name="apple-mobile-web-app-status-bar-style" content="black" />',
  '  <meta name="theme-color" content="#191919" />',
  '  <link rel="manifest" href="manifest.webmanifest" />',
  '  <link rel="apple-touch-icon" href="icons/icon-180.png" />',
  '  <link rel="icon" type="image/png" href="icons/icon-192.png" />'
].join('\n'));
swap('<link rel="stylesheet" href="pocket.css" />', '<link rel="stylesheet" href="pocket.css" />\n  <link rel="stylesheet" href="beno.css" />');
swap('<script src="pocket-bridge.js"></script>', '<script src="beno-shim.js"></script>\n  <script src="pocket-bridge.js"></script>');
// BENO's interface goes in after the last of NEO's own scripts (app.js
// before NEO 2.0, app/startup.js since the window was split)
const lastApp = ['<script src="app/startup.js"></script>', '<script src="app.js"></script>'].find((x) => html.includes(x));
if (!lastApp) throw new Error('index.html changed shape: no app/startup.js or app.js');
swap(lastApp, lastApp + '\n  <script src="beno-ui.js"></script>\n  <script src="beno-preview.js"></script>\n  <script src="beno-pages.js"></script>\n  <script src="beno-editing.js"></script>\n  <script src="beno-darlings.js"></script>\n  <script src="beno-headings.js"></script>\n  <script src="beno-paragraphs.js"></script>\n  <script src="beno-spell.js"></script>\n  <script src="beno-health.js"></script>\n  <script src="beno-breaks.js"></script>');
// (straight after NEO's core.js, before the book opens: see beno-early.js)
if (html.includes('<script src="app/core.js"></script>')) swap('<script src="app/core.js"></script>', '<script src="app/core.js"></script>\n  <script src="beno-early.js"></script>');
fs.writeFileSync(path.join(out, 'index.html'), html);

// 4. the offline copy: every file, and a version that changes when any does
const files = [];
const walk = (dir) => {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) walk(full);
    else files.push(path.relative(out, full).split(path.sep).join('/'));
  }
};
walk(out);
files.sort();
const hash = crypto.createHash('sha256');
for (const f of files) { hash.update(f); hash.update(fs.readFileSync(path.join(out, f))); }
const neoCommit = (() => { try { return execSync('git rev-parse --short HEAD', { cwd: neo }).toString().trim(); } catch { return 'unknown'; } })();
const version = new Date().toISOString().slice(0, 10) + '-' + hash.digest('hex').slice(0, 10);
const precache = files.map((f) => f.split('/').map(encodeURIComponent).join('/'));
const sw = fs.readFileSync(path.join(mine, 'sw.js'), 'utf8')
  .replace('__BENO_VERSION__', version)
  .replace('__BENO_FILES__', JSON.stringify(['./', ...precache], null, 0));
fs.writeFileSync(path.join(out, 'sw.js'), sw);
fs.writeFileSync(path.join(out, '.nojekyll'), '');
fs.writeFileSync(path.join(out, 'version.json'), JSON.stringify({ beno: version, neoCommit, built: new Date().toISOString() }, null, 2) + '\n');

const size = files.reduce((n, f) => n + fs.statSync(path.join(out, f)).size, 0);
console.log(`BENO ${version} (NEO ${neoCommit}): ${files.length} files, ${(size / 1048576).toFixed(1)} MB in docs/`);
