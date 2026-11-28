# Still — speed reader

A simple dark-mode RSVP reader with fixed red ORP highlighting, adjustable speed, automatic phrase chunking, and local PDF, EPUB, DOC, and DOCX imports. Plain HTML, CSS, and JavaScript: no backend, package installation, or build step. Import libraries are bundled in `vendor/`.

## Install on mobile and read offline

Open [Still](https://chhanamthorat.github.io/speed-reader/) while online and wait for **Ready for offline reading**. The first download includes all document-reading libraries and PDF font data (about 4 MB), so local PDF, EPUB, DOC, and DOCX imports also work offline.

- **Android / Chrome:** tap **Install app** when shown, or use the browser menu's **Add to Home screen / Install app** option.
- **iPhone / iPad:** open the site in Safari, tap **Share → Add to Home Screen**, and enable **Open as Web App** if shown.
- **Desktop:** use the browser's install option when supported.

Launch Still from its home-screen icon for a standalone reader. Your latest loaded text and last visited sentence are saved on the device. Storage can be cleared by the browser or operating system; this is not a backup or cross-device sync service.

When a new version is downloaded, **Update app** appears. Select it to save your current reading and reload into the new version. Pending edits are loaded and saved before updating. Offline setup requires HTTPS or a localhost server; opening the HTML file directly does not enable installation or offline caching.

## Local setup

Download this repository as a ZIP and extract it, or clone it:

```sh
git clone https://github.com/chhanamthorat/speed-reader.git
cd speed-reader
```

For pasted text, EPUB, or DOCX files, open `index.html` in a modern browser. **PDF and legacy DOC imports require a local HTTP server** because they use workers. No internet connection is needed once the project files are downloaded.

On Windows, double-click **start-local.cmd**, keep its window open, and open [the local reader](http://127.0.0.1:5173). Python 3 must be installed. Alternatively, run this from the project folder:

```sh
python -m http.server 5173 --bind 127.0.0.1
```

Open [the local reader](http://127.0.0.1:5173). Stop the server with Ctrl+C. On Windows, `py` can replace `python` if needed.

## Reading

Paste text, select **Load text**, then **Play**. Your latest saved reading is restored when available; otherwise a sample is preloaded.

### Import a PDF, EPUB, or Word document

1. Start the local server using the instructions above.
2. Select **Import file** and choose a `.pdf`, `.epub`, `.doc`, or `.docx` file from your device.
3. Wait for extraction to finish. The text is loaded automatically; select **Play** to read it. You can edit the extracted text and select **Load text** if needed.

PDF pages are read in order and EPUB chapters follow the book's spine order. A progress message shows the current page or chapter; **Cancel import** keeps your previous text. Errors also leave your previous text unchanged.

Supported: PDFs with selectable text and DRM-free EPUBs with XHTML chapters. Scanned/image-only PDFs need OCR elsewhere first. Password-protected PDFs must be unlocked before import. Images, illustrations, styling, and page layout are not imported. Complex columns, tables, and math may extract imperfectly; review the text before reading. Mixed PDFs report pages with no selectable text.

Word import supports binary Word 97–2003 `.doc` files and modern `.docx` files. It reads main-body text, paragraphs, and table text. Password-protected documents must be unlocked first. Very old Word formats, RTF/HTML files renamed to `.doc`, and image-only documents are not supported; save them as DOCX first. Formatting, images, headers, comments, and footnotes are not imported, and complex layouts/equations may need correction. Legacy DOC parsing runs in a separate worker, so **Cancel import** remains responsive.

Limits: 50 MB per file, 1,500 PDF pages, 2 million extracted characters, 32 MB of EPUB text/XML (8 MB per entry), and 32 MB for the main DOCX XML. Very large books should be split into smaller sections.

- **Automatic** is selected whenever the page opens. It splits dense sentences at punctuation and isolates likely formulas. Longer clauses are capped at eight words; formulas stay together even if longer.
- Manual modes offer single words, 2–4 word chunks, or full lines.
- Speed ranges from **100–900 WPM**. Long words and punctuation pauses lower the effective reading speed.
- Every automatic phrase highlights a character near its center at the fixed guide. Single words use a word-length ORP heuristic. Manual full-line mode allows natural scanning.
- Adjust text size or turn punctuation pauses off in the settings.
- Use **Restart**, **Prev**, and **Next** to navigate.

Keyboard shortcuts outside form controls: **Space** to play/pause, **Left/Right** to step, and **Esc** to pause. Buttons support normal keyboard navigation.

Editing text pauses playback; select **Load text** to apply edits. Changing display mode pauses playback and preserves the approximate word position. Switching away from the browser tab pauses playback automatically.

### Resume after a reload

The latest loaded text and last visited sentence are saved automatically in this browser. This also works for text extracted from PDF, EPUB, and Word documents, without importing the original file again. Reloading or reopening restores the beginning of that sentence, paused; select **Play** to continue. Completed readings remain marked finished. Automatic is still the default display mode.

Only one current reading is kept. Loading another text replaces it. Edits are saved after selecting **Load text**. **Clear** removes the saved reading. The on-screen message reports if storage is unavailable or full. Use the same browser and site address to resume; local previews and the hosted site have separate storage. Browser-data deletion or private browsing can remove saved readings. Progress does not sync between devices.

### Automatic chunking example

```text
Some passages deserve a closer look:
an equation such as
E = mc²,
a technical explanation,
or a sentence with several nested clauses.
Automatic mode
gives these passages more space.
```

Chunking uses simple rules, a small phrase list, and recognized verbs. Formula detection is heuristic rather than a full mathematical parser. The app does not infer comprehension or personal familiarity.

## Privacy

Reading text is processed entirely in the browser and never uploaded. The latest loaded text, sentence position, and completion state are stored locally to support resuming. Original document files are not stored. Speed, text size, and punctuation-pause preferences are also stored locally. **Clear** removes the saved reading. Display mode resets to Automatic on page opening. The app makes no analytics or third-party resource requests; the hosting provider handles ordinary page requests.

## Deploy to GitHub Pages

This static app can be served directly from the repository, without installing packages or running a build.

1. Push the project files to your GitHub repository's `main` branch.
2. Open **Settings → Pages** in the repository.
3. Under **Build and deployment**, choose **Deploy from a branch**.
4. Select **main**, choose **/(root)**, and select **Save**.
5. Wait for the Pages deployment to finish in the repository's **Actions** tab.

For `chhanamthorat/speed-reader`, the site address is [Still speed reader](https://chhanamthorat.github.io/speed-reader/).

The `.nojekyll` file tells Pages to serve static files without Jekyll processing. Relative asset paths support hosting under `/speed-reader/`.

After editing, commit and push updates to `main` to trigger another deployment:

```sh
node scripts/prepare-pwa.cjs
git add index.html style.css engine.js app.js storage.js storage.test.js importer.js importer.test.js word-worker.js word.test.js tests README.md engine.test.js start-local.cmd vendor manifest.webmanifest icons pwa.js sw.js offline-assets.js pwa.test.js scripts .nojekyll .gitignore
git commit -m "Update speed reader"
git push origin main
```

If an update is not visible, check **Actions** for deployment failures and refresh the browser with Ctrl+F5 (Cmd+Shift+R on macOS).

Run **node scripts/prepare-pwa.cjs after editing app assets**, before committing. It refreshes the offline asset list and cache version. Existing installed readers keep their complete cached version until an update is ready; the app does not interrupt active reading with an automatic reload.

See [GitHub's publishing-source documentation](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site) for more details.

## Development and checks

| File | Purpose |
| --- | --- |
| `index.html` | Page structure and controls |
| `style.css` | Dark theme and responsive layout |
| `engine.js` | Tokenization, chunk selection, ORP, and timing rules |
| `app.js` | Playback and UI behavior |
| `storage.js` | Local saved text and sentence bookmarks |
| `importer.js` | Local PDF, EPUB, and Word text extraction |
| `word-worker.js` | Background legacy DOC extraction |
| `manifest.webmanifest`, `icons/` | Installation identity and app icons |
| `pwa.js`, `sw.js` | Installation, updates, and offline caching |
| `offline-assets.js` | Generated offline asset list and content version |
| `scripts/prepare-pwa.cjs` | Refresh offline assets before deploying |
| `vendor/` | Bundled PDF.js, fflate, and Word extractor builds and licenses |
| `start-local.cmd` | Windows local-server launcher |
| `engine.test.js` | Reading-engine regression checks |
| `importer.test.js` | PDF text and import failure checks |
| `storage.test.js` | Resume, replacement, clearing, and storage-failure checks |
| `word.test.js` | Binary DOC text, Unicode, encryption, and size checks |
| `pwa.test.js` | Manifest, cache coverage, offline fetches, and safe updates |

To run tests, install Node.js with its built-in test runner, then run:

```sh
node --test engine.test.js importer.test.js storage.test.js word.test.js pwa.test.js
node --check app.js
node --check importer.js
```

No package installation is needed. Reload the browser after editing source files.
