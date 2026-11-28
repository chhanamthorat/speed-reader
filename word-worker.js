/* Keep legacy document parsing off the UI thread so cancellation stays responsive. */
importScripts('vendor/word-extractor/word-extractor.js');
self.onmessage = async event => {
  try { self.postMessage({ text: await WordDocExtractor(new Uint8Array(event.data)) }); }
  catch (error) {
    const message = /^(This (Word document|is not))/.test(error.message) ? error.message : 'Cannot read this DOC file. It may be damaged or unsupported. Try saving it as DOCX.';
    self.postMessage({ error: message });
  }
};
