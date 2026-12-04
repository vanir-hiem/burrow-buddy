# OSRS game-file reader (0.11.0 mascot)

`src/core/osrs-bake.js` is built from `bake.src.mjs` plus [osrscachereader](https://www.npmjs.com/package/osrscachereader) 1.1.3
(BSD-2, licence in `LICENSE-osrscachereader.txt`), patched by `patch.py` so it reads the current game cache
(items and body kits now use 32-bit model ids) and runs without worker threads.

Rebuild (in any scratch folder):

```
npm i osrscachereader@1.1.3 esbuild@0.24.0 lodash gl-matrix
python3 <repo>/tools/osrs/patch.py
cp <repo>/tools/osrs/bake.src.mjs .
npx esbuild bake.src.mjs --bundle --platform=node --format=cjs --minify --legal-comments=eof --banner:js="/* (see osrs-bake.js header) */" \
  --alias:canvas=./stub.cjs --alias:axios=./stub.cjs --alias:web-worker=./stub.cjs --alias:osrs-src=./node_modules/osrscachereader/src --outfile=<repo>/src/core/osrs-bake.js
```

`stub.cjs` is `module.exports = {};` (drawing sprites, downloading caches and worker threads aren't used).
No game files are shipped: Burrow Buddy reads the cache RuneLite already keeps on the PC.
