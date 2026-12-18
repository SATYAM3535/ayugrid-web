import {copyFileSync, mkdirSync} from 'node:fs';
mkdirSync('public/assets/ocr', {recursive:true});
for (const file of [
  'tesseract.js/dist/worker.min.js',
  'tesseract.js-core/tesseract-core-lstm.wasm.js',
  'tesseract.js-core/tesseract-core-simd-lstm.wasm.js',
  '@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz'
]) copyFileSync('node_modules/'+file, 'public/assets/ocr/'+file.split('/').pop());
