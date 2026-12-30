/* =========================== BENO: HEALTH ============================ */
/* If iPadOS shuts BENO down in the middle of writing (usually for using  */
/* too much memory), nothing says so: the app is just gone. So BENO keeps */
/* a small note of what it's doing; if the last run never said goodbye,   */
/* the Backup sheet says when it stopped and what was open. It's kept on  */
/* the iPad only, and holds no writing: a time, a tab, a word count.      */

(function () {
  'use strict';
  const RUN = 'beno-run';
  const LOG = 'beno-crashes';
  const get = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch { return d; } };
  const put = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* fine */ } };
  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');

  const last = get(RUN, null);
  if (last && last.open) put(LOG, [{ at: last.at, doing: last.doing }, ...get(LOG, [])].slice(0, 10));

  let special = null; // 'the preview', while it's up
  function doing() {
    const bits = [];
    try {
      if (typeof book === 'undefined' || !book || document.getElementById('editor-view').hidden) return special || 'the bookshelf';
      bits.push(special || ('the ' + currentTab + ' tab'));
      if (!special && window.benoPages && window.benoPages.mode() !== 'off') bits.push('Pages view');
      else if (!special && window.benoBreaks && window.benoBreaks.on()) bits.push('Page breaks');
      const w = document.getElementById('word-counter');
      if (w && /\d/.test(w.textContent)) bits.push(w.textContent.trim());
    } catch { /* still starting */ }
    return bits.join(', ') || 'starting up';
  }
  const beat = (open) => put(RUN, { open, at: Date.now(), doing: doing() });
  // in the background iPadOS may close any app, and that's no crash
  const visible = () => document.visibilityState !== 'hidden';
  document.addEventListener('visibilitychange', () => beat(visible()));
  window.addEventListener('pagehide', () => beat(false));
  window.addEventListener('pageshow', () => beat(visible()));
  setInterval(() => { if (visible()) beat(true); }, 10000);
  beat(visible());

  function rows() {
    const log = get(LOG, []);
    if (!log.length) return '';
    const when = (n) => new Date(n).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
    return '<div><span>Closed unexpectedly</span><b>' + log.slice(0, 3).map((x) => esc(when(x.at) + ', in ' + x.doing)).join('<br>') + '</b></div>';
  }
  window.benoHealth = { note(what) { special = what || null; beat(visible()); }, rows };
})();
