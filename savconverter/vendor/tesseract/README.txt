SavConverter: the engine that reads the text of pictures and scanned pages (OCR)

Everything here runs in the browser of the person who converts: no picture and no page leaves the device.

Files                                  Where they come from                                   Licence
tesseract.esm.min.js, worker.min.js    tesseract.js 7.0.0 (npm: tesseract.js, dist/)          Apache License 2.0 (LICENSE-tesseract.js.txt)
core/tesseract-core-simd-lstm.wasm.js  tesseract.js-core 7.0.0 (npm: tesseract.js-core)       Apache License 2.0 (LICENSE-tesseract.js-core.txt)
core/tesseract-core-lstm.wasm.js       the same, for browsers without WebAssembly SIMD        Apache License 2.0
lang/ita.traineddata.gz                Italian model, tessdata_best (integer), as published   Apache License 2.0 (the models of
lang/eng.traineddata.gz                English model, the same                                 the Tesseract OCR project)
                                       in the npm packages @tesseract.js-data/ita and /eng
                                       1.0.0 (folder 4.0.0_best_int)

tesseract.js is a JavaScript port of Tesseract OCR (https://github.com/tesseract-ocr/tesseract, Apache License 2.0),
by the projects https://github.com/naptha/tesseract.js and https://github.com/naptha/tesseract.js-core.
The source maps of the two .min.js files were left out (their comment line removed); nothing else was changed.

The models are kept by the browser after the first use (IndexedDB, as tesseract.js does); Settings › Engine removes them.
