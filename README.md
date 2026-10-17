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
- A backup unzips into an ordinary **NEO Library** folder, which desktop NEO on a Mac or PC can open directly (File → Library Folder…).
- **Restore from a backup…** in the same sheet reads a BENO backup, or a NEO Library folder zipped on the Mac, and puts everything back.

## How it works

NEO Pocket's editor is web code that runs inside a native shell (Capacitor). BENO swaps the shell for a few small stand-ins and leaves Hugh's code untouched:

| File | What it does |
|---|---|
| `beno/beno-shim.js` | Stands in for Capacitor's Filesystem, Share, Keyboard and the iOS plugins. Files go to the browser's IndexedDB, laid out exactly like a desktop NEO Library. |
| `beno/beno-ui.js` | The Backup / Restore sheet and the Home Screen tip. |
| `beno/sw.js` | The service worker: keeps a full offline copy of the app, and serves cover pictures out of the library. |
| `tools/build.js` | Builds `docs/` from a NEO checkout. |
| `tools/test-storage.js` | Runs NEO's own save/load code against the storage stand-in (20 checks, including a wipe-and-restore). |

## Updating to Hugh's latest NEO

```sh
git clone https://github.com/hughhowey/neo.git neo-src
node tools/build.js neo-src
node tools/test-storage.js docs   # needs: npm i fake-indexeddb jszip
git add docs && git commit -m "Update to latest NEO" && git push
```

The iPad picks up the new version in the background the next time BENO is opened online. It switches over on the next fresh launch, never in the middle of writing.

## Licence

NEO is © Hugh Howey, MIT licence (see `LICENSE-NEO`). BENO's additions are under the same MIT licence. The bundled fonts keep their own licences (in `docs/fonts`), as do the English spellcheck dictionaries, which come from the open-source `dictionary-en` packages NEO uses.
