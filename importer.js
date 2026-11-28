/* Local file extraction. Imported markup is never inserted into the live page. */
const DocumentImporter = (() => {
  const maxFileSize = 50 * 1024 * 1024;
  const maxTextLength = 2_000_000;
  const nextTick = () => new Promise(resolve => setTimeout(resolve, 0));
  const check = signal => signal?.throwIfAborted();
  const tidy = text => text.replace(/\u00ad/g, '').replace(/\u00a0/g, ' ').replace(/[ \t]+/g, ' ').replace(/ *\n */g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  const elements = (node, name) => [...node.getElementsByTagNameNS('*', name)];
  function xml(source, label) {
    const doc = new DOMParser().parseFromString(source, 'application/xml');
    if (elements(doc, 'parsererror').length) throw new Error(`Cannot read ${label}: invalid XML or XHTML.`);
    return doc;
  }
  function archivePath(base, href) {
    const path = new URL(href, `https://epub.invalid/${base}`);
    if (path.origin !== 'https://epub.invalid') throw new Error('This EPUB references external reading content, which is not supported.');
    return decodeURIComponent(path.pathname.slice(1));
  }
  function chapterText(doc) {
    const body = elements(doc, 'body')[0];
    if (!body) throw new Error('An EPUB chapter has no readable body.');
    const blocks = new Set(['p', 'div', 'section', 'article', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'li', 'blockquote', 'pre', 'tr', 'figure']);
    const skipped = new Set(['script', 'style', 'nav', 'iframe', 'object', 'svg', 'noscript', 'audio', 'video', 'template']);
    const parts = [];
    function walk(node) {
      if (node.nodeType === 3) { parts.push(node.nodeValue.replace(/\s+/g, ' ')); return; }
      if (node.nodeType !== 1) return;
      const name = node.localName.toLowerCase();
      if (skipped.has(name) || node.hasAttribute('hidden') || node.getAttribute('aria-hidden') === 'true') return;
      if (name === 'br') { parts.push('\n'); return; }
      if (name === 'math' && node.getAttribute('alttext')) { parts.push(` ${node.getAttribute('alttext')} `); return; }
      const block = blocks.has(name);
      if (block) parts.push('\n\n');
      for (const child of node.childNodes) walk(child);
      if (block) parts.push('\n\n');
      else if (name === 'td' || name === 'th') parts.push(' ');
    }
    walk(body);
    return tidy(parts.join(''));
  }
  async function readEpub(file, report, signal) {
    report('Opening EPUB…');
    const data = new Uint8Array(await file.arrayBuffer());
    check(signal);
    let extracted = 0, entries = 0, files;
    try {
      files = fflate.unzipSync(data, { filter(entry) {
        if (++entries > 20000) throw new Error('This EPUB contains too many files.');
        if (!/\.(?:xml|opf|xhtml|html|htm)$/i.test(entry.name)) return false;
        extracted += entry.originalSize;
        if (entry.originalSize > 8 * 1024 * 1024 || extracted > 32 * 1024 * 1024) throw new Error('This EPUB has too much uncompressed text. Try a smaller book.');
        return true;
      }});
    } catch (error) {
      throw new Error(error.message?.startsWith('This EPUB') ? error.message : 'Cannot open this EPUB. It may be damaged or encrypted.');
    }
    const readXml = path => {
      if (!Object.hasOwn(files, path)) throw new Error(`The EPUB is missing a required file: ${path}`);
      // Decode UTF-8 by default, while honoring UTF-16 XML byte-order marks.
      const bytes = files[path];
      const encoding = bytes[0] === 0xff && bytes[1] === 0xfe ? 'utf-16le' : bytes[0] === 0xfe && bytes[1] === 0xff ? 'utf-16be' : 'utf-8';
      return xml(new TextDecoder(encoding).decode(bytes), path);
    };
    const container = readXml('META-INF/container.xml');
    const root = elements(container, 'rootfile').find(el => el.getAttribute('media-type') === 'application/oebps-package+xml') || elements(container, 'rootfile')[0];
    if (!root?.getAttribute('full-path')) throw new Error('This EPUB has no book package.');
    const packagePath = archivePath('', root.getAttribute('full-path'));
    const book = readXml(packagePath);
    const manifest = new Map(elements(book, 'item').map(item => [item.getAttribute('id'), item]));
    const spine = elements(book, 'spine')[0];
    const chapters = spine ? elements(spine, 'itemref').filter(item => item.getAttribute('linear') !== 'no') : [];
    if (!chapters.length) throw new Error('This EPUB has no readable chapter order.');
    const encrypted = Object.hasOwn(files, 'META-INF/encryption.xml')
      ? new Set(elements(readXml('META-INF/encryption.xml'), 'CipherReference').map(el => archivePath('', el.getAttribute('URI') || ''))) : new Set();
    const sections = [];
    let length = 0, readCount = 0;
    for (let i = 0; i < chapters.length; i++) {
      check(signal); report(`Reading EPUB chapter ${i + 1} of ${chapters.length}…`); await nextTick();
      const item = manifest.get(chapters[i].getAttribute('idref'));
      if (!item) throw new Error('A chapter is missing from the EPUB manifest.');
      if ((item.getAttribute('properties') || '').split(/\s+/).includes('nav')) continue;
      const path = archivePath(packagePath, item.getAttribute('href') || '');
      if (encrypted.has(path)) throw new Error('This EPUB has DRM-protected or encrypted chapters. Import a DRM-free EPUB instead.');
      if (!['application/xhtml+xml', 'text/html'].includes(item.getAttribute('media-type'))) throw new Error('This EPUB contains a chapter format that cannot be read as text.');
      const text = chapterText(readXml(path));
      length += text.length;
      if (length > maxTextLength) throw new Error('This book is too long to load at once. Import a shorter section (up to 2 million characters).');
      if (text) { sections.push(text); readCount++; }
    }
    return { text: sections.join('\n\n'), detail: `${readCount} chapters`, warning: '' };
  }
  function pdfText(items) {
    const lines = [];
    let line = '', lastY = null, lastHeight = 0, lastRight = null;
    function flush() { if (line.trim()) lines.push(line.trim()); line = ''; lastRight = null; }
    for (const item of items) {
      if (typeof item.str !== 'string') continue;
      const y = item.transform?.[5];
      if (lastY !== null && y !== undefined && Math.abs(y - lastY) > Math.max(2, lastHeight * .5)) {
        flush();
        if (Math.abs(y - lastY) > lastHeight * 1.8) lines.push('');
      }
      const x = item.transform?.[4];
      const gap = lastRight !== null && Number.isFinite(x) ? x - lastRight : null;
      const needsSpace = gap === null || gap > Math.max(1, lastHeight * .12);
      line += (line && needsSpace && !/\s$/.test(line) && item.str && !/^\s|^[,.;:!?)}\]]/.test(item.str) ? ' ' : '') + item.str;
      lastRight = Number.isFinite(x) && Number.isFinite(item.width) ? x + item.width : null;
      lastY = y ?? lastY; lastHeight = Math.abs(item.height) || lastHeight || 12;
      if (item.hasEOL) flush();
    }
    flush();
    // Reflow wrapped lines, retaining larger paragraph gaps.
    return tidy(lines.join('\n').replace(/(\p{L})-\n(?=\p{Ll})/gu, '$1').replace(/([^\n])\n(?=[^\n])/g, '$1 '));
  }
  async function readPdf(file, report, signal) {
    if (location.protocol === 'file:') throw new Error('PDF import needs a local server. Double-click start-local.cmd, then open http://127.0.0.1:5173.');
    report('Opening PDF…');
    const pdfjs = await import('./vendor/pdfjs-dist/legacy/build/pdf.min.mjs');
    check(signal);
    pdfjs.GlobalWorkerOptions.workerSrc = new URL('./vendor/pdfjs-dist/legacy/build/pdf.worker.min.mjs', document.baseURI).href;
    const task = pdfjs.getDocument({
      data: new Uint8Array(await file.arrayBuffer()),
      cMapUrl: new URL('./vendor/pdfjs-dist/cmaps/', document.baseURI).href,
      standardFontDataUrl: new URL('./vendor/pdfjs-dist/standard_fonts/', document.baseURI).href,
      isEvalSupported: false
    });
    const cancel = () => { task.destroy().catch(() => {}); };
    signal?.addEventListener('abort', cancel, { once: true });
    try {
      check(signal);
      const pdf = await task.promise;
      if (pdf.numPages > 1500) throw new Error('This PDF is too long to load at once. Import a smaller selection (up to 1,500 pages).');
      const pages = [];
      let emptyPages = 0, length = 0;
      for (let i = 1; i <= pdf.numPages; i++) {
        check(signal); report(`Reading PDF page ${i} of ${pdf.numPages}…`);
        const page = await pdf.getPage(i);
        const text = pdfText((await page.getTextContent()).items);
        page.cleanup();
        if (!text) emptyPages++;
        length += text.length;
        if (length > maxTextLength) throw new Error('This PDF is too long to load at once. Import a shorter section (up to 2 million characters).');
        pages.push(text); await nextTick();
      }
      if (!pages.some(Boolean)) throw new Error('No selectable text found. Scanned or image-only PDFs need OCR before importing.');
      return { text: pages.filter(Boolean).join('\n\n'), detail: `${pdf.numPages} ${pdf.numPages === 1 ? 'page' : 'pages'}`, warning: emptyPages ? `${emptyPages} ${emptyPages === 1 ? 'page had no selectable text and was' : 'pages had no selectable text and were'} skipped.` : '' };
    } catch (error) {
      check(signal);
      if (error.name === 'PasswordException') throw new Error('This PDF needs a password. Unlock it and save an unprotected copy before importing.');
      if (['InvalidPDFException', 'FormatError'].includes(error.name)) throw new Error('Cannot read this PDF. It may be damaged or not a valid PDF file.');
      throw error;
    } finally {
      signal?.removeEventListener('abort', cancel);
      await task.destroy();
    }
  }
  async function readWord(file, report, signal) {
    report('Reading Word document…');
    const data = await file.arrayBuffer();
    check(signal);
    let text;
    if (file.name.toLowerCase().endsWith('.docx')) {
      await nextTick(); check(signal);
      let files;
      try {
        files = fflate.unzipSync(new Uint8Array(data), { filter(entry) {
          if (entry.name !== 'word/document.xml') return false;
          if (entry.originalSize > 32 * 1024 * 1024) throw new Error('This Word document has too much uncompressed text.');
          return true;
        }});
      } catch (error) {
        throw new Error(error.message?.startsWith('This Word') ? error.message : 'Cannot open this DOCX file. It may be damaged or encrypted.');
      }
      if (!Object.hasOwn(files, 'word/document.xml')) throw new Error('This DOCX has no readable document body. It may be damaged or encrypted.');
      const bytes = files['word/document.xml'];
      const encoding = bytes[0] === 0xff && bytes[1] === 0xfe ? 'utf-16le' : bytes[0] === 0xfe && bytes[1] === 0xff ? 'utf-16be' : 'utf-8';
      text = wordXmlText(xml(new TextDecoder(encoding).decode(bytes), 'Word document'));
    } else {
      if (location.protocol === 'file:') throw new Error('DOC import needs a local server. Double-click start-local.cmd, then open http://127.0.0.1:5173.');
      text = await new Promise((resolve, reject) => {
        const worker = new Worker(new URL('./word-worker.js', document.baseURI));
        const finish = (error, result) => {
          clearTimeout(timeout); worker.terminate(); signal?.removeEventListener('abort', cancel);
          if (error) reject(error); else resolve(result);
        };
        const cancel = () => finish(new DOMException('Import cancelled', 'AbortError'));
        const timeout = setTimeout(() => finish(new Error('This DOC file could not be read in time. Try saving it as DOCX.')), 30000);
        worker.onmessage = event => {
          if (typeof event.data.text === 'string') finish(null, event.data.text);
          else finish(new Error(event.data.error || 'Cannot read this DOC file.'));
        };
        worker.onerror = event => { event.preventDefault(); finish(new Error('The Word reader could not start. Refresh the page and try again.')); };
        signal?.addEventListener('abort', cancel, { once: true });
        worker.postMessage(data, [data]);
      });
    }
    check(signal);
    return { text: tidy(text.replace(/\r\n?/g, '\n')), detail: 'Word document', warning: '' };
  }
  function wordXmlText(doc) {
    const body = elements(doc, 'body')[0];
    if (!body) throw new Error('This DOCX has no readable document body.');
    const parts = [];
    function walk(node) {
      if (node.nodeType !== 1 || ['del', 'moveFrom'].includes(node.localName)) return;
      if (node.localName === 't') { parts.push(node.textContent); return; }
      if (['br', 'cr'].includes(node.localName)) { parts.push('\n'); return; }
      if (node.localName === 'tab') { parts.push('\t'); return; }
      for (const child of node.children) walk(child);
      if (node.localName === 'p') parts.push('\n\n');
      if (node.localName === 'tc') parts.push(' ');
    }
    walk(body);
    return parts.join('');
  }
  async function read(file, report = () => {}, signal) {
    const extension = file.name.split('.').at(-1).toLowerCase();
    if (!['pdf', 'epub', 'doc', 'docx'].includes(extension)) throw new Error('Choose a PDF, EPUB, DOC, or DOCX file.');
    if (file.size > maxFileSize) throw new Error('Choose a file smaller than 50 MB.');
    check(signal);
    const result = await (extension === 'pdf' ? readPdf(file, report, signal) : extension === 'epub' ? readEpub(file, report, signal) : readWord(file, report, signal));
    check(signal);
    if (result.text.length > maxTextLength) throw new Error('This document is too long. Import a shorter section (up to 2 million characters).');
    if (!result.text.trim()) throw new Error('No readable text found in this file. Image-only books are not supported.');
    return result;
  }
  return { read, pdfText };
})();
if (typeof module !== 'undefined') module.exports = DocumentImporter;
