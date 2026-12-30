# BENO

A distraction-free writing app for the iPad: Hugh Howey's [NEO](https://github.com/hughhowey/neo) (its iPad editor, NEO Pocket) running as a Home Screen web app.

- **Free and permanent.** No App Store, no Apple developer account, nothing expires.
- **Fully offline.** Install it once; after that it never needs the internet.
- **Your books stay on your iPad.** Nothing is uploaded anywhere. This site only serves the app's code.

**Open on the iPad:** https://bencarter-b.github.io/beno/

## Installing on the iPad

1. Open the link above in **Safari** (it has to be Safari).
2. Tap the **Share** button, then **Add to Home Screen**, then **Add**.
3. Open BENO from the Home Screen icon, not from Safari. That's the copy that works offline and that Safari never clears.
4. Leave it open for a few seconds the first time, while it saves itself (about 16 MB) for offline use.

## Keeping your writing safe

- Your books are stored inside BENO on the iPad. **Deleting the BENO icon deletes the books inside it**, just as deleting any app does.
- Tap **Backup** on the bookshelf to save your whole library as one `.zip` to the Files app, a USB stick, or AirDrop. A gold dot on the button means the last backup is over a week old.
- The Backup sheet also shows which **BENO version** is running, so you can tell whether an update has arrived.
- A backup unzips into an ordinary **NEO Library** folder, which desktop NEO on a Mac or PC can open directly (File → Library Folder…).
- **Restore from a backup…** in the same sheet reads a BENO backup, or a NEO Library folder zipped on the Mac, and puts everything back.

## Word count

The bottom bar shows the **whole book's word count**. Tap it to switch to the current chapter's count, and tap again to switch back. Select some text and it counts just that. With the iPad on its side, the bar also shows **today's words** (tap for goals and sprints) and **where you are** (“chapter 3 of 12”). NEO Pocket hides these on a phone; an iPad has the room.

## Darlings

The **Darlings** tab keeps passages you've cut but can't bear to lose. On the iPad:

- **Paste** a passage into the box at the top of the Darlings page and it's kept straight away (its italics and paragraphs too). Or **type** one and tap **Keep** (⌘↩).
- **From the manuscript:** select a passage and press **⌘⇧D**. It leaves the chapter and goes to Darlings (⌘Z puts it back).
- **Restore** puts a darling back where it was cut from. A pasted one has no spot to go back to, so its button says **Add to the book**: it goes in at the end of the chapter you were last writing in.

## Chapter headings

Chapters are numbered for you: Chapter 1, Chapter 2… To call one something else, **tap its "Chapter 1" and type over it** (Return to finish). It then goes by that name, and the chapters after it count on without it. Clear a named chapter's heading altogether (or type "Chapter") and it's numbered again. A title after the number works as before: tap just right of the number.

## Page breaks

**⋯ → Page breaks → On** cuts the ordinary scrolling view into numbered pages down the screen, with a gap between them. (**Pages: One** or **Two** turns pages sideways, like a book.) It's only how the page is drawn: nothing is added to the writing. For the pages exactly as they'll print, use the Preview.

## Paragraph styles

The **¶ button** in the bottom bar names the style of the paragraph you're in. Tap it to change that paragraph, or all the ones selected: **Prose** ⌘⌥0, **No indent** ⌘⌥1, **Poetry** ⌘⌥2, **Letter** ⌘⌥3, **Script** ⌘⌥4 (type the speaker as "MARA: Where were you?"), **Centred** ⌘⌥5.

A style carries on: Return gives another line of it, and Return on an empty line goes back to prose. In a poem, the first empty line is a gap between stanzas; Return again leaves the poem.

**Change how styles look…**, at the foot of that menu, sets the lettering, size, inset and alignment of Poetry, Letter and Script. It's for all your books, on the page and in the preview, PDF, Word, EPUB and HTML.

## If BENO closes by itself

The Backup sheet then shows a **Closed unexpectedly** line: when, and what was open. It's kept on the iPad only and holds none of your writing.

## Spelling, and Find & Replace

- **Spelling:** BENO checks UK English unless you choose otherwise. Turn checking on with **⋯ → Spellcheck**, and pick **UK, US, Canada or Australia** in the **Spelling** row beneath it.
- **Find & Replace:** tap the magnifier in the bottom bar, or press **⌘F**. Type to find (matches are highlighted and counted), and use **⌘G** / **⌘⇧G** or the arrows to step through them. Fill in *Replace with*, then **Replace** for one or **All** for every match. **Esc** closes it and puts the cursor back where you were.

## A warmer Paper page

BENO's **Paper** page (⋯ → Page → Paper) is a warm parchment (#ECE4D3) with soft dark-brown lettering (#3B342B), easier on the eyes over a long session than NEO's near-white page and near-black ink. Night and Light are as NEO has them.

## Justified text

**⋯ → Justify → On** sets your prose justified and hyphenated as it would be in a printed book, so both edges of the text are straight. Poetry, scene breaks and any paragraph you've aligned on purpose keep their own setting. It only changes how the page looks while you write: nothing in the book changes, so Word and EPUB exports stay as they were. (The printed-book preview and its PDF are justified anyway, and e-readers justify by their own settings.) It's remembered on this iPad.

## Pages while you write

**⋯ → Pages → One** shows the book as pages while you write: the title page, then each chapter from a fresh page, each page with its margins and its number. Swipe sideways through them; as you type onto the next page, the row follows. **Two** fits two pages side by side, like an open book (best with the iPad on its side). **Off** goes back to the plain page at its old size.

Desktop NEO's Pages view stacks pages down the screen using CSS `column-wrap`, which Safari doesn't support yet, so BENO runs the same pages sideways instead (plain multi-column layout, which Safari has always had). Each chapter is its own strip of pages, and its text box is exactly as wide as them: on the iPad, once you're typing, a tap only lands inside the outline of the text box being edited, so that outline has to be the real shape of the pages. It's the same text either way: Pages only changes how it's shown.

## Previewing before you export

In a book, tap **⋯**, then **Preview** in the Export row (or press ⌘⇧E with a keyboard).

- **Printed book:** your book set as real pages, with the design and layout engine desktop NEO uses for its paperbacks. It has a title page and copyright page, chapters opening on right-hand pages with a drop cap, running heads, page numbers and hyphenated, justified text. You can view facing-page spreads or one page at a time, and switch between the four standard trim sizes. **Save as PDF…** opens the iPad's print sheet for those pages.
- **Ebook:** the EPUB BENO exports, shown on an e-reader-sized screen. Turn pages with a tap, a swipe or the arrow keys, and try the text size and Paper / Sepia / Night like a reader would.
- **Note at the end** is off: there's no "please leave a review" page. Turn it on to write your own note to the reader, headed "Thank You for Reading"; only your words go in.
- An opening quotation mark beside the drop cap hangs in the margin, at a smaller size.
- Once a chapter has the cursor in it, **This chapter** previews just that chapter, which is quicker on a long book.

The preview only reads your book; it never changes it.

## How it works

NEO Pocket's editor is web code that runs inside a native shell (Capacitor). BENO swaps the shell for a few small stand-ins and leaves Hugh's code almost untouched. The one exception is `beno/patches.js`: a short, listed set of exact edits to NEO's export code so letters and scripts print. Each must be found exactly once, so if Hugh's code changes there the build stops and says where, rather than quietly breaking.

| File | What it does |
|---|---|
| `beno/beno-shim.js` | Stands in for Capacitor's Filesystem, Share, Keyboard and the iOS plugins. Files go to the browser's IndexedDB, laid out exactly like a desktop NEO Library. |
| `beno/beno-ui.js` | The Backup / Restore sheet and the Home Screen tip. |
| `beno/beno-editing.js` | UK spelling by default and the Spelling row; Justify; Find & Replace from the bottom bar and ⌘F. |
| `beno/beno-darlings.js` | Paste or type straight into Darlings. |
| `beno/beno-headings.js` | Chapter headings you can retype ("Chapter 1" → a name of your own, and back). |
| `beno/beno-paragraphs.js` | Paragraph styles: the ¶ menu, how each style looks, and Return inside one. |
| `beno/beno-spell.js` | Spellcheck on by itself, for every chapter on screen, leaving the word being typed alone. |
| `beno/beno-breaks.js` | Page breaks in the scrolling view, drawn by a stylesheet and a layer over the page. |
| `beno/beno-health.js` | Notes when BENO was closed by the iPad rather than by you. |
| `beno/patches.js` | The listed edits to NEO's export code, applied by the build. |
| `beno/beno-pages.js` | Pages while writing: NEO's Pages view laid out as a sideways row of pages that works in Safari. |
| `beno/beno-early.js` | Runs before the book opens, to let NEO's Pages view show on the iPad. |
| `beno/beno-preview.js` | The export preview: NEO's own paperback pages laid out with Paged.js, and its EPUB on a page-turning reader screen. |
| `beno/sw.js` | The service worker: keeps a full offline copy of the app, and serves cover pictures out of the library. |
| `tools/build.js` | Builds `docs/` from a NEO checkout. |
| `tools/test-storage.js` | Runs NEO's own save/load code against the storage stand-in (20 checks, including a wipe-and-restore). |
| `tools/test-preview.js` | Opens BENO in Chromium, makes a sample book and screenshots both preview views. |
| `tools/test-editing.js` | Spelling (UK and US), Find & Replace and the Pages view, used in Chromium as a writer would. |
| `tools/webkit/` | The same Pages checks in WebKit (Safari's engine, via WebKitGTK's WebDriver): `taps.py one` taps six words across pages in turn and types at each. |
| `tools/test-formats.js` | Chapter headings, paragraph formats in the editor and every export, the note at the end and the drop cap. |
| `tools/test-breaks.js` | Page breaks: no line in a gap, pages full, the writing untouched, typing keeps up. |
| `tools/test-styles.js` | Styles carrying on, how they look and print, spellcheck, a dropped storage connection, the crash note. |
| `tools/test-darlings.js` | Pasting and typing into Darlings, and Add to the book. |
| `tools/test-page-ends.js` | Measures every line that ends a page mid-paragraph and flags any that come out short and stretched (`TRIM=6x9 LAYOUT=single`). |

## Updating to Hugh's latest NEO

```sh
git clone https://github.com/hughhowey/neo.git neo-src
node tools/build.js neo-src
node tools/test-storage.js docs   # needs: npm i fake-indexeddb jszip
git add docs && git commit -m "Update to latest NEO" && git push
```

The iPad picks up the new version in the background the next time BENO is opened online. It switches over on the next fresh launch, never in the middle of writing.

## Licence

NEO is © Hugh Howey, MIT licence (see `LICENSE-NEO`). BENO's additions are under the same MIT licence. Paged.js (MIT) and the hyphen library and its English patterns (ISC and their own free licences) are in `docs/print`, with their licence files. The bundled fonts keep their own licences (in `docs/fonts`), as do the English spellcheck dictionaries, which come from the open-source `dictionary-en` packages NEO uses.
