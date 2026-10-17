// src/wrapHunspellInterface.ts
var wrapHunspellInterface = (cwrap) => ({
  create: cwrap("Hunspell_create", "number", ["number", "number"]),
  destroy: cwrap("Hunspell_destroy", null, ["number"]),
  spell: cwrap("Hunspell_spell", "number", ["number", "number"]),
  suggest: cwrap("Hunspell_suggest", "number", ["number", "number", "number"]),
  stem: cwrap("Hunspell_stem", "number", ["number", "number", "number"]),
  freeList: cwrap("Hunspell_free_list", null, ["number", "number", "number"]),
  addDic: cwrap("Hunspell_add_dic", "number", ["number", "number"]),
  add: cwrap("Hunspell_add", "number", ["number", "number"]),
  remove: cwrap("Hunspell_remove", "number", ["number", "number"]),
  addWithAffix: cwrap("Hunspell_add_with_affix", "number", ["number", "number", "number"])
});

// src/hunspellLoader.ts
var POINTER_SIZE = 4;
var withUTF8 = (wasm, values, fn) => {
  const ptrs = values.map((value) => wasm.stringToNewUTF8(value.normalize()));
  try {
    return fn(...ptrs);
  } finally {
    ptrs.forEach((ptr) => wasm._free(ptr));
  }
};
var readStringList = (wasm, listPtr, count) => {
  if (count <= 0) {
    return [];
  }
  const arrayPtr = wasm.getValue(listPtr, "*");
  return Array.from({ length: count }, (_, i) => wasm.UTF8ToString(wasm.getValue(arrayPtr + i * POINTER_SIZE, "*")));
};
var createHunspellFactory = (wasm) => {
  const native = wrapHunspellInterface(wasm.cwrap);
  const mountRoot = `/${crypto.randomUUID()}`;
  wasm.FS.mkdir(mountRoot);
  return {
    mountBuffer: (buffer, fileName) => {
      const dir = `${mountRoot}/${crypto.randomUUID()}`;
      wasm.FS.mkdir(dir);
      const path = `${dir}/${fileName}`;
      wasm.FS.writeFile(path, buffer);
      return path;
    },
    unmount: (mountedPath) => {
      wasm.FS.unlink(mountedPath);
      wasm.FS.rmdir(mountedPath.slice(0, mountedPath.lastIndexOf("/")));
    },
    create: (affPath, dictPath) => {
      const hunspellPtr = withUTF8(wasm, [affPath, dictPath], native.create);
      const suggestionsFrom = (word, fn) => {
        const listPtr = wasm._malloc(POINTER_SIZE);
        try {
          const count = withUTF8(wasm, [word], (wordPtr) => fn(hunspellPtr, listPtr, wordPtr));
          const results = readStringList(wasm, listPtr, count);
          native.freeList(hunspellPtr, listPtr, count);
          return results;
        } finally {
          wasm._free(listPtr);
        }
      };
      const instance = {
        spell: (word) => withUTF8(wasm, [word], (wordPtr) => native.spell(hunspellPtr, wordPtr)) !== 0,
        suggest: (word) => suggestionsFrom(word, native.suggest),
        stem: (word) => suggestionsFrom(word, native.stem),
        addWord: (word) => {
          withUTF8(wasm, [word], (wordPtr) => native.add(hunspellPtr, wordPtr));
        },
        addWordWithAffix: (word, example) => {
          withUTF8(wasm, [word, example], (wordPtr, examplePtr) => native.addWithAffix(hunspellPtr, wordPtr, examplePtr));
        },
        removeWord: (word) => {
          withUTF8(wasm, [word], (wordPtr) => native.remove(hunspellPtr, wordPtr));
        },
        addDictionary: (dictPath2) => withUTF8(wasm, [dictPath2], (dictPathPtr) => native.addDic(hunspellPtr, dictPathPtr)) === 0,
        dispose: () => native.destroy(hunspellPtr)
      };
      return instance;
    }
  };
};

// src/loadModule.ts
var loadModule = async () => {
  const { default: createHunspellModule } = await import("./hunspell.web.js");
  const wasm = await createHunspellModule();
  return createHunspellFactory(wasm);
};

// src/hunspellVersion.ts
var HUNSPELL_VERSION = "1.7.3";
export {
  HUNSPELL_VERSION,
  loadModule
};
