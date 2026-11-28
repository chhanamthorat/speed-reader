const { test } = require('node:test');
const assert = require('node:assert/strict');
const { read, pdfText } = require('./importer.js');
const item = (str, y, hasEOL = true) => ({ str, transform: [1, 0, 0, 12, 0, y], height: 12, hasEOL });
test('PDF extraction reflows line wraps, joins split words and keeps paragraph gaps', () => {
  assert.equal(pdfText([item('Reading is a conver-', 700), item('sation with an idea.', 686), item('A new paragraph.', 650)]), 'Reading is a conversation with an idea.\n\nA new paragraph.');
});
test('PDF extraction retains punctuation and handles marked content', () => {
  assert.equal(pdfText([{type:'beginMarkedContent'}, item('Hello', 700, false), item(',', 700, false), item('reader.', 700)]), 'Hello, reader.');
  assert.equal(pdfText([]), '');
});
test('PDF extraction keeps adjoining font fragments together', () => {
  const fragment = (str, x, width) => ({ str, transform:[1,0,0,12,x,700], height:12, width, hasEOL:false });
  assert.equal(pdfText([fragment('Read', 0, 24), fragment('ing', 24, 12), fragment('time', 42, 24)]), 'Reading time');
});
test('unsupported and oversized imports fail before parsing', async () => {
  await assert.rejects(read({name:'book.txt', size:10}), /Choose a PDF/);
  await assert.rejects(read({name:'book.pdf', size:51 * 1024 * 1024}), /smaller than 50 MB/);
});
test('cancelled imports fail before accessing their content', async () => {
  const controller = new AbortController(); controller.abort();
  await assert.rejects(read({name:'book.epub', size:10}, () => {}, controller.signal), {name:'AbortError'});
});
test('Word formats share the file size limit and cancellation behavior', async () => {
  for (const name of ['book.doc', 'book.docx']) {
    await assert.rejects(read({name, size:51 * 1024 * 1024}), /smaller than 50 MB/);
    const controller = new AbortController(); controller.abort();
    await assert.rejects(read({name, size:10}, () => {}, controller.signal), {name:'AbortError'});
  }
});
test('invalid DOCX archives report a readable import error', async () => {
  global.fflate = require('./vendor/fflate/umd/index.js');
  const data = new TextEncoder().encode('not a DOCX');
  await assert.rejects(read({name:'bad.docx', size:data.length, arrayBuffer:async () => data.buffer}), /Cannot open this DOCX/);
  delete global.fflate;
});
