// BENO's few changes to NEO's own code, made as BENO is built (tools/build.js).
// Each is an exact piece of NEO's text and what it becomes; the build stops
// if a piece isn't found exactly once, so a change in NEO can't slip past.
//
// What they add: two kinds of paragraph NEO doesn't have, set apart from
// the prose in every export as they are on the page (beno-paragraphs.js):
//   letter: a letter, a note, a document in the story. Set in from both
//           margins, no first-line indent, a little room around it.
//   script: lines of a play or screenplay inside the story. Set in, each
//           line hanging, so the speaker's name stands out.

const KINDS_CSS_PRINT = `
p.letter { text-indent: 0 !important; margin-left: 1.5em; margin-right: 1.5em; }
p.script { text-indent: -1.5em !important; margin-left: 3em; margin-right: 1.5em; text-align: left; hyphens: manual; -webkit-hyphens: manual; }
p.letter + p.letter, p.script + p.script { margin-top: 0.3em; }
p:not(.letter) + p.letter, p:not(.script) + p.script { margin-top: 0.8em; }
p.letter + p:not(.letter), p.script + p:not(.script) { margin-top: 0.8em; }`;
// (side margins only: Paged.js turns "a + b" into a weaker attribute
// selector, which a full "margin:" on p.letter would override)

// the same rules under a parent: ".chapter p.letter + p.letter, …"
const under = (pre, css) => css.replace(/^([^{\n]+)\{/gm, (m, sels) => sels.split(',').map((x) => `${pre} ${x.trim()}`).join(', ') + ' {');

module.exports = [
  // ---- reading a chapter for export: the kind goes with the paragraph ----
  {
    file: 'app/export.js',
    find: "    const flush = !poetry && !litrpg && p.classList.contains('flush');\n",
    replace: "    const flush = !poetry && !litrpg && p.classList.contains('flush');\n" +
      "    // BENO: a letter or a script in the story\n" +
      "    const letter = !poetry && !litrpg && p.classList.contains('letter');\n" +
      "    const script = !poetry && !litrpg && !letter && p.classList.contains('script');\n"
  },
  {
    file: 'app/export.js',
    find: '      poetry,\n      flush,\n      litrpg,\n',
    replace: '      poetry,\n      flush,\n      litrpg,\n      letter,\n      script,\n'
  },
  {
    file: 'app/export.js',
    find: `html: \`<p\${litrpg ? ' class="litrpg"' : poetry ? ' class="poetry"' : flush ? ' class="flush"' : ''}`,
    replace: `html: \`<p\${litrpg ? ' class="litrpg"' : poetry ? ' class="poetry"' : letter ? ' class="letter"' : script ? ' class="script"' : flush ? ' class="flush"' : ''}`
  },
  {
    file: 'app/export.js',
    find: '      p.poetry = p.flush = false;\n',
    replace: '      p.poetry = p.flush = p.letter = p.script = false;\n'
  },

  // ---- a gap between a poem's stanzas is part of the poem, not a break
  // between a poem and some prose with room added both sides ----
  {
    file: 'app/export.js',
    find: '      p.blank = true;\n',
    replace: '      p.blank = true;\n' +
      '      {\n' +
      '        let a = i - 1;\n' +
      '        while (a >= 0 && !has(paras[a])) a--;\n' +
      '        let b = i + 1;\n' +
      '        while (b < paras.length && !has(paras[b])) b++;\n' +
      '        p.stanza = !!(p.poetry && paras[a] && paras[a].poetry && paras[b] && paras[b].poetry);\n' +
      '      }\n'
  },
  {
    file: 'app/print.js',
    times: 3,
    find: `if (p.blank) return '<p class="blank">&#160;</p>';`,
    replace: `if (p.blank) return p.stanza ? '<p class="blank poetry">&#160;</p>' : '<p class="blank">&#160;</p>';`
  },

  // ---- spelling: a script's lines keep their own capitals, as poetry does ----
  {
    file: 'app/spellcheck.js',
    find: "'p:not(.poetry):not(.litrpg):not(.scene-break)'",
    replace: "'p:not(.poetry):not(.script):not(.litrpg):not(.scene-break)'"
  },

  // ---- the printed book (the preview, its PDF) ----
  {
    file: 'app/print.js',
    find: "      if (p.poetry) { afterBreak = false; return `<p class=\"poetry\"${p.align ? ` style=\"text-align:${p.align}\"` : ''}>${inner}</p>`; }\n      const cls = ['hy'];\n",
    replace: "      if (p.poetry) { afterBreak = false; return `<p class=\"poetry\"${p.align ? ` style=\"text-align:${p.align}\"` : ''}>${inner}</p>`; }\n" +
      "      if (p.letter || p.script) { afterBreak = false; first = false; return `<p class=\"${p.letter ? 'hy letter' : 'script'}\"${p.align ? ` style=\"text-align:${p.align}\"` : ''}>${inner}</p>`; }\n" +
      "      const cls = ['hy'];\n"
  },
  {
    file: 'app/print.js',
    find: 'p.poetry + p.poetry { margin-top: 0; }\n${litrpgCss(',
    replace: 'p.poetry + p.poetry { margin-top: 0; }' + KINDS_CSS_PRINT + '${benoKindsCss("", 1.5)}${litrpgCss('
  },

  // ---- the HTML export (its paragraphs keep their class) ----
  {
    file: 'app/print.js',
    find: '  .chapter p.flush { text-indent: 0 !important; }\n',
    replace: '  .chapter p.flush { text-indent: 0 !important; }' + under('.chapter', KINDS_CSS_PRINT) + '${benoKindsCss(".chapter ", 2)}'
  },

  // ---- Word ----
  {
    file: 'app/print.js',
    find: "  if (opts.poetry) pPr.push('<w:ind w:left=\"720\" w:right=\"720\"/>');\n",
    replace: "  if (opts.ind) pPr.push(opts.ind); // (BENO: a letter's or a script's own indents)\n  else if (opts.poetry) pPr.push('<w:ind w:left=\"720\" w:right=\"720\"/>');\n"
  },
  {
    file: 'app/print.js',
    find: "      else if (p.poetry) body.push(docxP(paraRuns(p.html), { style: 'Poetry', align: p.align === 'center' || p.align === 'right' ? p.align : '' }));\n",
    replace: "      else if (p.poetry) body.push(docxP(paraRuns(p.html), { style: 'Poetry', ...benoKindWord('poetry'), align: p.align === 'center' || p.align === 'right' ? p.align : benoKindWord('poetry').align || '' }));\n" +
      "      else if (p.letter || p.script) {\n" +
      "        const prev = ch.paras[i - 1];\n" +
      "        const next = ch.paras[i + 1];\n" +
      "        const same = (q) => q && !!q.letter === !!p.letter && !!q.script === !!p.script;\n" +
      "        body.push(docxP(paraRuns(p.html), {\n" +
      "          style: 'BodyTextNoIndent',\n" +
      "          ...benoKindWord(p.letter ? 'letter' : 'script'),\n" +
      "          spaceBefore: same(prev) ? 60 : 200, spaceAfter: same(next) ? 0 : 200,\n" +
      "          align: p.align === 'center' || p.align === 'right' ? p.align : benoKindWord(p.letter ? 'letter' : 'script').align || (p.script ? 'left' : '')\n" +
      "        }));\n" +
      "      }\n"
  },

  // ---- EPUB ----
  {
    file: 'app/print.js',
    find: "      if (p.poetry) classes.push('poetry');\n      else if (p.flush) classes.push('flush');\n",
    replace: "      if (p.poetry) classes.push('poetry');\n      else if (p.letter) classes.push('letter');\n      else if (p.script) classes.push('script');\n      else if (p.flush) classes.push('flush');\n"
  },
  {
    file: 'app/print.js',
    find: 'p.poetry { text-indent: 0; margin: 0 2em; }\n',
    replace: 'p.poetry { text-indent: 0; margin: 0 2em; }' + KINDS_CSS_PRINT + '${benoKindsCss("", 1.75)}'
  }
];
