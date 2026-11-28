/* Pure reading rules, shared by the page and the small Node test suite. */
const ReaderEngine = (() => {
  const phrases = ['at the same time', 'on the other hand', 'as a result', 'in other words', 'for example', 'in addition to', 'a little bit', 'in front of', 'as well as', 'in order to'];
  const clean = word => word.toLowerCase().replace(/[^\p{L}\p{N}'’-]/gu, '');
  function tokenize(text) {
    const matches = [...text.matchAll(/\S+/gu)];
    return matches.map((match, i) => {
      const gap = text.slice(match.index + match[0].length, matches[i + 1]?.index ?? text.length);
      const abbreviation = /^(?:Mr|Mrs|Ms|Dr|Prof|Sr|Jr|vs|etc|e\.g|i\.e)\.$/i.test(match[0]) || /^(?:[A-Za-z]\.)+$/.test(match[0]);
      const paragraphEnd = /\n\s*\n/.test(gap);
      return { text: match[0], paragraphEnd, sentenceEnd: (!abbreviation && /[.!?][”'"’\])}]*$/.test(match[0])) || paragraphEnd || i === matches.length - 1 };
    });
  }
  const clauseEnd = text => /[,;:—][”'"’\])}]*$/.test(text);
  const operator = text => /^(?:[=+*/^<>−×÷±≤≥≈]|-)+$/.test(text);
  const operand = text => /^[\p{L}\p{N}_().^+/*−×÷²³⁰¹⁴⁵⁶⁷⁸⁹₀-₉-]+$/u.test(text.replace(/[,;:!?]+$/, ''));
  function formulaLength(tokens, start, end) {
    const first = tokens[start].text;
    if (operand(first) && !clauseEnd(first) && start + 2 <= end && operator(tokens[start + 1].text) && operand(tokens[start + 2].text)) {
      let stop = start + 3;
      while (stop + 1 <= end && !clauseEnd(tokens[stop - 1].text) && operator(tokens[stop].text) && operand(tokens[stop + 1].text)) stop += 2;
      return stop - start;
    }
    return /[=^<>≤≥≈²³⁰¹⁴⁵⁶⁷⁸⁹₀-₉]|\d[+*/×÷]\w/u.test(first) ? 1 : 0;
  }
  function framesFor(text, mode = 'auto') {
    const tokens = tokenize(text);
    const frames = [];
    let start = 0;
    while (start < tokens.length) {
      let end = start;
      while (end < tokens.length - 1 && !tokens[end].sentenceEnd) end++;
      const sentence = tokens.slice(start, end + 1);
      const context = sentence.map(t => t.text).join(' ');
      const formulaStarts = new Map();
      for (let j = start; j <= end; j++) {
        const length = formulaLength(tokens, j, end);
        if (length) { formulaStarts.set(j, length); j += length - 1; }
      }
      const phraseSentence = sentence.some(t => clauseEnd(t.text)) || formulaStarts.size > 0 || sentence.length > 28;
      const line = mode === 'line';
      let i = start;
      while (i <= end) {
        let count = mode === 'single' ? 1 : Number(mode) || 2;
        if (mode === 'auto') {
          count = sentence.length <= 6 && sentence.every(t => clean(t.text).length <= 7) ? 1 : 2;
          for (const phrase of phrases) {
            const words = phrase.split(' ');
            if (words.every((word, offset) => clean(tokens[i + offset]?.text || '') === word)) { count = words.length; break; }
          }
          if (phraseSentence) {
            count = Math.min(8, end - i + 1);
            for (let j = i; j < i + count; j++) {
              if (formulaStarts.has(j)) { count = j === i ? formulaStarts.get(j) : j - i; break; }
              if (clauseEnd(tokens[j].text)) { count = j - i + 1; break; }
            }
          } else {
            // A short subject followed by a familiar verb makes two natural phrases.
            const verb = sentence.findIndex((t, offset) => offset >= 2 && offset <= 4 && /^(?:is|are|was|were|gives?|makes?|helps?|keeps?|lets?|needs?|uses?|means?|provides?|offers?)$/i.test(clean(t.text)));
            if (sentence.length > 6 && verb >= 2) count = i === start ? verb : Math.min(8, end - i + 1);
          }
        }
        if (line) {
          count = 1;
          let chars = tokens[i].text.length;
          while (i + count <= end && chars + tokens[i + count].text.length + 1 <= 78) { chars += tokens[i + count].text.length + 1; count++; }
        }
        let stop = Math.min(i + count, end + 1);
        // A chunk should not straddle a natural clause pause.
        if (!line) for (let j = i; j < stop - 1; j++) if (clauseEnd(tokens[j].text)) { stop = j + 1; break; }
        const words = tokens.slice(i, stop);
        frames.push({ text: words.map(t => t.text).join(' '), words: words.length, start: i, end: stop, sentenceStart: start, context, line, paragraphEnd: words.at(-1).paragraphEnd, sentenceEnd: words.at(-1).sentenceEnd });
        i = stop;
      }
      start = end + 1;
    }
    return frames;
  }
  function anchor(text) {
    const words = [...text.matchAll(/\S+/gu)];
    if (words.length > 1) {
      const characters = [...text.matchAll(/\S/gu)];
      const midpoint = (text.length - 1) / 2;
      const focus = characters.reduce((best, candidate) => Math.abs(candidate.index - midpoint) < Math.abs(best.index - midpoint) ? candidate : best);
      return { before: text.slice(0, focus.index), character: focus[0], after: text.slice(focus.index + focus[0].length) };
    }
    const word = words[Math.floor((words.length - 1) / 2)];
    if (!word) return { before: '', character: '', after: '' };
    const letters = [...word[0].matchAll(/[\p{L}\p{N}]/gu)];
    if (!letters.length) return { before: text.slice(0, word.index), character: word[0][0], after: text.slice(word.index + 1) };
    const n = letters.length;
    const focus = letters[n <= 1 ? 0 : n <= 5 ? 1 : n <= 9 ? 2 : n <= 13 ? 3 : 4];
    const position = word.index + focus.index;
    return { before: text.slice(0, position), character: focus[0], after: text.slice(position + focus[0].length) };
  }
  function duration(frame, wpm, pauses = true) {
    const base = frame.words * 60000 / wpm;
    const longest = Math.max(...frame.text.split(/\s+/).map(w => clean(w).length));
    const complexity = longest > 12 ? 1.25 : longest > 8 ? 1.12 : 1;
    const pause = !pauses ? 0 : frame.paragraphEnd ? 650 : frame.sentenceEnd ? 350 : /[;:][”'"’)]*$/.test(frame.text) ? 220 : /[,—][”'"’)]*$/.test(frame.text) ? 140 : 0;
    return base * complexity * (frame.line ? 1.25 : 1) + pause;
  }
  return { tokenize, framesFor, anchor, duration };
})();
if (typeof module !== 'undefined') module.exports = ReaderEngine;
