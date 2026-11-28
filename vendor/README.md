# Bundled browser libraries

These files are served from this folder, not a CDN. File contents are processed in the browser and never uploaded.

- [PDF.js / pdfjs-dist](https://github.com/mozilla/pdf.js), version **6.5.438**, Apache-2.0. Includes legacy browser builds, the matching worker, CMaps, and standard font data. License: `pdfjs-dist/LICENSE`; font/CMap notices are retained in their respective directories.
- [fflate](https://github.com/101arrowz/fflate), version **0.8.3**, MIT. Includes its UMD browser build and `fflate/LICENSE`.
- [word-extractor](https://github.com/morungos/node-word-extractor), version **1.0.4**, MIT. The browser bundle includes only binary DOC extraction and its browser shims. It runs in `word-worker.js`; macros are never run. License: `word-extractor/LICENSE`; bundled shim licenses: `word-extractor/THIRD_PARTY_LICENSES.txt`. The wrapper adds encryption and length checks. A small build-time patch removes both bytes of CFB directory-name terminators for consistent browser UTF-16 decoding.

Downloaded from the official npm packages using `npm pack pdfjs-dist@6.5.438 fflate@0.8.3`. The application needs no npm install or build step. Preserve these license files when distributing the app.

To rebuild the optional DOC bundle, install `word-extractor@1.0.4` and `browserify@17.0.1` into a temporary directory, then run `node vendor/word-extractor/build.cjs <that-directory>`. `entry.cjs` contains the wrapper source. No rebuild is needed for normal use.
