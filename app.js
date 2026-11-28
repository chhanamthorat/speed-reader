const $ = id => document.getElementById(id);
const sample = `Reading is a conversation with an idea. Give yourself a moment to settle in, then let the words come to you. There is no need to rush.

At the same time, a steady rhythm can help you stay focused. In other words, find a pace that feels comfortable and adjust it as you go.

Some passages deserve a closer look: an equation such as E = mc², a technical explanation, or a sentence with several nested clauses. Automatic mode gives these passages more space.`;
let frames = [], index = 0, playing = false, finished = false, timer = null, deadline = 0, remainingMs = null;
let loadedText = '';
const wpm = () => Number($('speed').value);
const frameDuration = frame => ReaderEngine.duration(frame, wpm(), $('pauses').checked);
function saveSettings() {
  try { localStorage.setItem('still-settings', JSON.stringify({ speed: wpm(), fontSize: $('font-size').value, pauses: $('pauses').checked })); } catch { /* Private browsing may disable storage. */ }
}
function positionAnchor() {
  const frame = $('frame'), focus = frame.querySelector('.orp');
  if (!focus || frame.classList.contains('line')) return;
  const stage = $('stage');
  frame.style.left = '0px';
  frame.style.fontSize = `${$('font-size').value}px`;
  // Fit both sides around the fixed anchor, including unusually long tokens.
  for (let attempt = 0; attempt < 3; attempt++) {
    const width = frame.getBoundingClientRect().width;
    const center = focus.offsetLeft + focus.offsetWidth / 2;
    const side = Math.max(center, width - center);
    const available = stage.clientWidth / 2 - 18;
    if (side <= available) break;
    frame.style.fontSize = `${parseFloat(frame.style.fontSize) * available / side}px`;
  }
  frame.style.left = `${stage.clientWidth / 2 - focus.offsetLeft - focus.offsetWidth / 2}px`;
}
function render() {
  const current = frames[index];
  const frame = $('frame');
  frame.replaceChildren();
  frame.className = 'frame';
  frame.style.left = '';
  frame.style.fontSize = `${$('font-size').value}px`;
  if (current) {
    if (current.line) { frame.classList.add('line'); frame.style.fontSize = ''; frame.textContent = current.text; }
    else {
      const parts = ReaderEngine.anchor(current.text);
      const focus = document.createElement('span'); focus.className = 'orp'; focus.textContent = parts.character;
      frame.append(document.createTextNode(parts.before), focus, document.createTextNode(parts.after));
      positionAnchor();
    }
  } else { frame.textContent = 'Ready to read.'; frame.classList.add('line'); frame.style.fontSize = ''; }
  const total = frames.at(-1)?.end || 0;
  const completed = finished ? total : current?.start || 0;
  $('context').textContent = current?.context || 'Load your text below to begin.';
  $('progress-label').textContent = `${completed} / ${total} words`;
  $('progress-fill').style.width = `${total ? completed / total * 100 : 0}%`;
  const seconds = finished ? 0 : Math.ceil(frames.slice(index).reduce((sum, f) => sum + frameDuration(f), 0) / 1000);
  $('remaining').textContent = `${seconds >= 60 ? `${Math.floor(seconds / 60)}m ` : ''}${seconds % 60}s left`;
  $('frame-mode').textContent = current ? current.line ? 'Full line' : current.words === 1 ? 'Single word' : `${current.words} words` : 'Single word';
  $('status').textContent = finished ? 'Finished. Take a breath.' : playing ? 'Reading' : current ? 'Ready when you are' : 'Add some text to begin';
  $('play').textContent = playing ? 'Pause' : finished ? 'Read again' : 'Play';
  $('play').disabled = !current;
  $('restart').disabled = !current;
  $('previous').disabled = !current || (index === 0 && !finished);
  $('next').disabled = !current || index >= frames.length - 1;
}
function pause() {
  if (playing) remainingMs = Math.max(0, deadline - performance.now());
  clearTimeout(timer); playing = false; render();
}
function schedule(delay) {
  deadline = performance.now() + delay;
  timer = setTimeout(() => {
    if (!playing) return;
    if (index === frames.length - 1) { playing = false; finished = true; remainingMs = null; render(); return; }
    index++; remainingMs = null; render(); schedule(frameDuration(frames[index]));
  }, delay);
}
function toggle() {
  if (!frames.length) return;
  if (playing) { pause(); return; }
  if (finished) { index = 0; finished = false; }
  playing = true; render(); schedule(remainingMs ?? frameDuration(frames[index]));
}
function load(text = $('text').value, preserve = false) {
  const position = preserve ? frames[index]?.start || 0 : 0;
  pause(); loadedText = text;
  frames = ReaderEngine.framesFor(text, $('mode').value);
  index = Math.max(0, frames.findIndex(f => f.end > position));
  finished = false; remainingMs = null; render();
}
function step(direction) {
  const wasFinished = finished;
  pause(); index = Math.max(0, Math.min(frames.length - 1, index + (wasFinished && direction < 0 ? 0 : direction)));
  finished = false; remainingMs = null; render();
}
$('play').onclick = toggle;
$('load').onclick = () => load();
$('restart').onclick = () => { pause(); index = 0; finished = false; remainingMs = null; render(); };
$('previous').onclick = () => step(-1);
$('next').onclick = () => step(1);
$('sample').onclick = () => { $('text').value = sample; updateCount(); load(); };
$('clear').onclick = () => { $('text').value = ''; updateCount(); load(); $('text').focus(); };
function updateCount() { $('word-count').textContent = `${ReaderEngine.tokenize($('text').value).length} words · stays in your browser`; }
$('text').addEventListener('input', () => { pause(); updateCount(); $('status').textContent = 'Text edited — select Load text to read it'; });
$('mode').onchange = () => { saveSettings(); load(loadedText, true); };
function updateTiming() {
  const resume = playing; pause(); remainingMs = null;
  $('speed-value').textContent = `${wpm()} WPM`; saveSettings(); render();
  if (resume) toggle();
}
$('speed').oninput = updateTiming;
$('pauses').onchange = updateTiming;
$('font-size').onchange = () => { saveSettings(); render(); };
document.addEventListener('keydown', event => {
  if (event.target.closest('textarea,input,select,button,summary')) return;
  if (['Space', 'ArrowLeft', 'ArrowRight', 'Escape'].includes(event.code)) event.preventDefault();
  if (event.code === 'Space') toggle();
  if (event.code === 'Escape') pause();
  if (event.code === 'ArrowLeft' && frames.length) step(-1);
  if (event.code === 'ArrowRight' && frames.length) step(1);
});
document.addEventListener('visibilitychange', () => { if (document.hidden && playing) pause(); });
new ResizeObserver(positionAnchor).observe($('stage'));
try {
  const settings = JSON.parse(localStorage.getItem('still-settings') || '{}');
  if (settings.speed >= 100 && settings.speed <= 900) $('speed').value = settings.speed;
  if (['28', '36', '44'].includes(settings.fontSize)) $('font-size').value = settings.fontSize;
  if (typeof settings.pauses === 'boolean') $('pauses').checked = settings.pauses;
} catch { /* Keep defaults if saved settings are unavailable. */ }
$('speed-value').textContent = `${wpm()} WPM`;
$('text').value = sample; updateCount(); load();
