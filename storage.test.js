const { test } = require('node:test');
const assert = require('node:assert/strict');
const { create } = require('./storage.js');
const { framesFor } = require('./engine.js');
function memory() {
  const values = new Map();
  return { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value), removeItem: key => values.delete(key) };
}
test('restores text and the sentence containing the last visited frame across modes', () => {
  const storage = memory(), store = create(storage);
  const text = 'First sentence ends here. Second sentence has several words to read. Last sentence.';
  const frame = framesFor(text, 'single').find(f => f.start === 7);
  store.saveText(text); store.savePosition(frame.sentenceStart, false);
  const restored = create(storage).restore();
  assert.deepEqual(restored, {text, sentenceStart:4, finished:false});
  assert.equal(framesFor(restored.text, 'auto').find(f => f.end > restored.sentenceStart).text, 'Second sentence');
});
test('replacing text cannot reuse an old bookmark; clearing removes the saved reading', () => {
  const storage = memory(), store = create(storage);
  store.saveText('Old reading.'); store.savePosition(10, false);
  store.saveText('New reading.');
  assert.deepEqual(create(storage).restore(), {text:'New reading.', sentenceStart:0, finished:false});
  store.clear(); assert.equal(create(storage).restore(), null);
});
test('only rewrites the bookmark when its sentence or finished status changes', () => {
  const storage = memory(), store = create(storage);
  let writes = 0;
  const set = storage.setItem;
  storage.setItem = (key, value) => { writes++; set(key, value); };
  store.saveText('A saved sentence.');
  store.savePosition(0, false); store.savePosition(0, false); store.saveText('A saved sentence.');
  assert.equal(writes, 2);
  store.savePosition(0, true);
  assert.equal(create(storage).restore().finished, true);
});
test('ignores damaged data and invalid positions', () => {
  const storage = memory(); storage.setItem('still-reading', '{broken');
  assert.equal(create(storage).restore(), null);
  const store = create(storage); store.saveText('Read me.');
  const id = JSON.parse(storage.getItem('still-reading')).id;
  storage.setItem('still-position', JSON.stringify({id, sentenceStart:-1, finished:true}));
  assert.deepEqual(create(storage).restore(), {text:'Read me.', sentenceStart:0, finished:false});
});
test('failed text saves do not leave a stale reading for the next reload', () => {
  const storage = memory(), store = create(storage);
  store.saveText('Old reading.');
  storage.setItem = () => { throw new Error('Quota exceeded'); };
  assert.throws(() => store.saveText('New reading.'), /Quota exceeded/);
  assert.equal(create(storage).restore(), null);
});
