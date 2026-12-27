# three.js csomag

`src/vendor/three.tt.js` = a three.js (MIT licenc, r170) csak a játék által használt részei, egy fájlban.
Újraépítés:

    npm i three@0.170.0 esbuild@0.24.0
    npx esbuild tools/three/entry.js --bundle --minify --format=iife --global-name=THREE --target=chrome80 --legal-comments=inline --outfile=src/vendor/three.tt.js
