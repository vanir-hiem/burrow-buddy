# Desktop mascot renderer (0.11.0)

`src/renderer/mascot3d.js` is `mascot3d.src.js` bundled with three.js 0.170.0 (MIT, see `src/panel/vendor/three-LICENSE.txt`):

```
npm i three@0.170.0 esbuild@0.24.0
npx esbuild mascot3d.src.js --bundle --minify --format=iife --legal-comments=eof --outfile=<repo>/src/renderer/mascot3d.js
```
