/* BENO, read straight after NEO's app/core.js, before the book opens.
   NEO marks which of its features NEO Pocket shows; its Pages view (the
   book as printed pages while writing, one or two side by side) is a
   desktop one there. BENO shows it: it's turned on from the ⋯ sheet's
   Pages row (beno-editing.js). */
(function () {
  'use strict';
  try {
    const f = FEATURES.find((x) => x.key === 'pages');
    if (f) f.pocket = true;
  } catch (err) { console.warn('BENO: NEO\'s feature list has changed shape', err); }
})();
