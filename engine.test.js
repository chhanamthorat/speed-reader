const { test } = require('node:test');
const assert = require('node:assert/strict');
const { tokenize, framesFor, anchor, duration } = require('./engine.js');
test('preserves every word across display modes and respects clause boundaries', () => {
  const text = 'Hello there, take your time.\n\nAt the same time we can learn. E = mc² is an equation.';
  for (const mode of ['single', '2', '3', '4', 'auto', 'line']) {
    const frames = framesFor(text, mode);
    assert.equal(frames.map(f => f.text).join(' '), text.replace(/\s+/g, ' '));
    assert.equal(frames.at(-1).end, tokenize(text).length);
    assert.ok(frames.every(f => f.words > 0));
  }
  assert.equal(framesFor('Hello there, take your time.', '4')[0].text, 'Hello there,');
});
test('automatic mode recognizes phrases and isolates equations with ORP', () => {
  assert.equal(framesFor('At the same time we keep reading these familiar words.', 'auto')[0].words, 4);
  const frames = framesFor('The equation E = mc² describes energy.', 'auto');
  assert.deepEqual(frames.map(f => f.text), ['The equation', 'E = mc²', 'describes energy.']);
  assert.ok(frames.every(f => !f.line));
  assert.ok(framesFor('A simple day.', 'auto').every(f => f.words === 1));
});
test('default automatic mode follows the requested punctuation and formula breakdown', () => {
  const text = 'Some passages deserve a closer look: an equation such as E = mc², a technical explanation, or a sentence with several nested clauses. Automatic mode gives these passages more space.';
  assert.deepEqual(framesFor(text).map(f => f.text), [
    'Some passages deserve a closer look:', 'an equation such as', 'E = mc²,',
    'a technical explanation,', 'or a sentence with several nested clauses.',
    'Automatic mode', 'gives these passages more space.'
  ]);
});
test('formulas stay together and phrase anchors use a center character', () => {
  for (const formula of ['E = mc²', 'energy = mass * c^2', 'x=2', 'a + b = c']) {
    const frames = framesFor(`Consider ${formula}, then continue reading.`);
    assert.ok(frames.some(f => f.text === `${formula},`));
    const focus = anchor(formula);
    assert.ok(Math.abs(focus.before.length - (formula.length - 1) / 2) <= 1);
  }
  const frames = framesFor('Here is a long clause with many words to read before we eventually arrive at the end, and continue.');
  assert.ok(frames.every(f => f.words <= 8));
});
test('ORP preserves input including punctuation and Unicode', () => {
  for (const text of ['“Hello!”', 'a', 'recognition', 'hello world', 'café', '世界', '😀', '<script>']) {
    const a = anchor(text); assert.equal(a.before + a.character + a.after, text); assert.ok(a.character);
  }
});
test('timing scales by word count and punctuation pauses do not stack', () => {
  const frame = {text:'hello world', words:2};
  assert.equal(duration(frame, 300, false), 400);
  assert.equal(duration(frame, 600, false), 200);
  assert.equal(duration({...frame, sentenceEnd:true, paragraphEnd:true}, 300), 1050);
  assert.equal(duration({...frame, sentenceEnd:true}, 300), 750);
});
test('empty input is safe and abbreviations do not break a sentence', () => {
  assert.deepEqual(framesFor('  \n '), []);
  assert.equal(tokenize('Dr. Smith reads.')[0].sentenceEnd, false);
});
