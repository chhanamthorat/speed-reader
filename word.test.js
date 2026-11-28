const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const extractDoc = require('./vendor/word-extractor/word-extractor.js');
const fixture = () => readFileSync(require('node:path').join(__dirname, 'tests/fixtures/word-sample.doc'));
test('extracts a real binary DOC, preserving paragraphs, Unicode, and accepted edits', async () => {
  const text = await extractDoc(fixture());
  assert.equal(text, 'A second test of reviewing, but with Unicode characters in to see if character offsets get broken. 😀 ∀\n\nThis is a test of reviewing\n\nThis text has been inserted, ✻and should be included\n\n');
});
test('rejects non-DOC data rather than reading arbitrary binary strings', async () => {
  await assert.rejects(extractDoc(Buffer.from('Not a DOC')), /not a binary Word DOC/);
});
test('rejects encrypted and oversized Word bodies before extracting', async () => {
  const encrypted = fixture();
  const offset = encrypted.indexOf(Buffer.from([0xec, 0xa5, 0xc1, 0x00]));
  assert.ok(offset >= 0);
  encrypted.writeUInt16LE(encrypted.readUInt16LE(offset + 0xa) | 0x100, offset + 0xa);
  await assert.rejects(extractDoc(encrypted), /encrypted/);
  const large = fixture(); large.writeUInt32LE(2_000_001, offset + 0x4c);
  await assert.rejects(extractDoc(large), /too long/);
});
