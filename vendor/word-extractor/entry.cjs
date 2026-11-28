// Browser wrapper for the binary .doc portion of word-extractor 1.0.4.
const { Buffer } = require('buffer');
const WordOleExtractor = require('word-extractor/lib/word-ole-extractor');
const BufferReader = require('word-extractor/lib/buffer-reader');

class CheckedExtractor extends WordOleExtractor {
  extractWordDocument(document, buffer) {
    if (buffer.length < 0x1aa || buffer.readUInt16LE(0) !== 0xa5ec || buffer.readUInt16LE(2) < 0xc1) {
      throw new Error('This is not a supported Word 97–2003 DOC file. Save it as DOCX and try again.');
    }
    if (buffer.readUInt16LE(0x0a) & 0x8100) {
      throw new Error('This Word document is encrypted. Unlock it and save an unprotected copy before importing.');
    }
    if (buffer.readUInt32LE(0x4c) > 2_000_000) {
      throw new Error('This Word document is too long. Import a shorter section (up to 2 million characters).');
    }
    return super.extractWordDocument(document, buffer);
  }
}

module.exports = async function extractDoc(data) {
  const buffer = Buffer.from(data);
  const signature = [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1];
  if (buffer.length < 512 || !signature.every((byte, i) => buffer[i] === byte)) {
    throw new Error('This is not a binary Word DOC file. Save it as DOCX and try again.');
  }
  const document = await new CheckedExtractor().extract(new BufferReader(buffer));
  return document.getBody();
};
