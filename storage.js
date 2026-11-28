/* One saved reading on this browser. Text is written once; bookmarks stay small. */
const ReadingStorage = (() => {
  function create(storage) {
    const textKey = 'still-reading';
    const positionKey = 'still-position';
    let session = null, lastPosition = '';
    function clear() {
      session = null; lastPosition = '';
      storage.removeItem(textKey); storage.removeItem(positionKey);
    }
    function restore() {
      let saved, position;
      try {
        saved = JSON.parse(storage.getItem(textKey) || 'null');
        position = JSON.parse(storage.getItem(positionKey) || 'null');
      } catch (error) {
        if (!(error instanceof SyntaxError)) throw error;
        clear(); return null;
      }
      if (!saved || saved.version !== 1 || typeof saved.id !== 'string' || typeof saved.text !== 'string' || !saved.text.trim()) {
        clear(); return null;
      }
      session = saved;
      const valid = position?.id === saved.id && Number.isSafeInteger(position.sentenceStart) && position.sentenceStart >= 0;
      return { text: saved.text, sentenceStart: valid ? position.sentenceStart : 0, finished: valid && position.finished === true };
    }
    function saveText(text) {
      if (!text.trim()) { clear(); return; }
      if (session?.text === text) return;
      const next = { version: 1, id: `${Date.now()}-${Math.random().toString(36).slice(2)}`, text };
      try { storage.setItem(textKey, JSON.stringify(next)); }
      catch (error) { clear(); throw error; }
      session = next; lastPosition = '';
    }
    function savePosition(sentenceStart, finished) {
      if (!session) return;
      const value = JSON.stringify({ id: session.id, sentenceStart, finished });
      if (value === lastPosition) return;
      storage.setItem(positionKey, value); lastPosition = value;
    }
    return { restore, saveText, savePosition, clear };
  }
  return { create };
})();
if (typeof module !== 'undefined') module.exports = ReadingStorage;
