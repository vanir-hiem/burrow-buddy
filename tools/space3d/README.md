# Spaces renderer (0.18.0)

`src/renderer/space3d.js` is `space3d.src.js` bundled with three.js 0.170.0 (MIT, see `src/panel/vendor/three-LICENSE.txt`), the same three.js as the mascot:

```
npm i three@0.170.0 esbuild@0.24.0
npx esbuild space3d.src.js --bundle --minify --format=iife --legal-comments=eof --outfile=<repo>/src/renderer/space3d.js
```

Input: models built by `src/core/osrs-bake.js` (character, pets, and scenery from the new `object` mode) and floor textures from the `textures` mode.

`Space3D.create(host, opts)` draws one Space into `host`; `Space3D.thumb(model)` makes the still pictures for Edit Space.
The panel side is `src/panel/spaces.js` (+ `spaces.css`); the catalogue and unlock goals are `src/core/spaces.js`.
