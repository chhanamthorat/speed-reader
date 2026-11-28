# Still — speed reader

A simple dark-mode RSVP reader with fixed red ORP highlighting, adjustable speed, and automatic phrase chunking. Plain HTML, CSS, and JavaScript: no dependencies, backend, or build step.

## Local setup

Download this repository as a ZIP and extract it, or clone it:

```sh
git clone https://github.com/chhanamthorat/speed-reader.git
cd speed-reader
```

Open `index.html` in a modern browser. No installation or internet connection is required after downloading.

For a local HTTP server, install Python 3 and run this from the project folder:

```sh
python -m http.server 5173 --bind 127.0.0.1
```

Open [the local reader](http://127.0.0.1:5173). Stop the server with Ctrl+C. On Windows, `py` can replace `python` if needed.

## Reading

Paste text, select **Load text**, then **Play**. A sample is preloaded.

- **Automatic** is selected whenever the page opens. It splits dense sentences at punctuation and isolates likely formulas. Longer clauses are capped at eight words; formulas stay together even if longer.
- Manual modes offer single words, 2–4 word chunks, or full lines.
- Speed ranges from **100–900 WPM**. Long words and punctuation pauses lower the effective reading speed.
- Every automatic phrase highlights a character near its center at the fixed guide. Single words use a word-length ORP heuristic. Manual full-line mode allows natural scanning.
- Adjust text size or turn punctuation pauses off in the settings.
- Use **Restart**, **Prev**, and **Next** to navigate.

Keyboard shortcuts outside form controls: **Space** to play/pause, **Left/Right** to step, and **Esc** to pause. Buttons support normal keyboard navigation.

Editing text pauses playback; select **Load text** to apply edits. Changing display mode pauses playback and preserves the approximate word position. Switching away from the browser tab pauses playback automatically.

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

Reading text is processed entirely in the browser. It is never uploaded or saved by the app. Only speed, text size, and punctuation-pause preferences are stored locally. Display mode resets to Automatic on page opening. The app makes no analytics or third-party resource requests; the hosting provider handles ordinary page requests.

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
git add index.html style.css engine.js app.js README.md engine.test.js .nojekyll .gitignore
git commit -m "Update speed reader"
git push origin main
```

If an update is not visible, check **Actions** for deployment failures and refresh the browser with Ctrl+F5 (Cmd+Shift+R on macOS).

See [GitHub's publishing-source documentation](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site) for more details.

## Development and checks

| File | Purpose |
| --- | --- |
| `index.html` | Page structure and controls |
| `style.css` | Dark theme and responsive layout |
| `engine.js` | Tokenization, chunk selection, ORP, and timing rules |
| `app.js` | Playback and UI behavior |
| `engine.test.js` | Reading-engine regression checks |

To run tests, install Node.js with its built-in test runner, then run:

```sh
node --test engine.test.js
node --check app.js
```

No package installation is needed. Reload the browser after editing source files.
