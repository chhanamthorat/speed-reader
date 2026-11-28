/* Progressive enhancement: the ordinary reader still works without installation. */
(() => {
  const status = document.getElementById('pwa-status');
  const installButton = document.getElementById('install-app');
  const updateButton = document.getElementById('update-app');
  let installPrompt = null, registration = null, ready = false, updating = false;
  const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  function showStatus() {
    updateButton.hidden = !registration?.waiting;
    if (registration?.waiting) { status.textContent = 'A new version is ready.'; }
    else status.textContent = ready ? navigator.onLine ? 'Ready for offline reading.' : 'Offline · ready to read.' : 'Preparing offline reading…';
  }
  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault(); installPrompt = event;
    if (!standalone()) installButton.hidden = false;
  });
  window.addEventListener('appinstalled', () => { installPrompt = null; installButton.hidden = true; });
  installButton.onclick = async () => {
    if (!installPrompt) return;
    const prompt = installPrompt; installPrompt = null; installButton.hidden = true;
    try { await prompt.prompt(); await prompt.userChoice; }
    catch { status.textContent = 'Use your browser menu to install Still.'; }
  };
  updateButton.onclick = () => {
    if (!registration?.waiting) return;
    window.dispatchEvent(new Event('still-before-update'));
    updating = true; updateButton.disabled = true;
    registration.waiting.postMessage({type:'ACTIVATE_UPDATE'});
  };
  if (!('serviceWorker' in navigator) || !['http:', 'https:'].includes(location.protocol)) {
    status.textContent = 'To install Still, open the hosted site or local server.'; return;
  }
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (updating) location.reload();
  });
  window.addEventListener('online', () => { if (ready) showStatus(); });
  window.addEventListener('offline', () => { if (ready) showStatus(); });
  (async () => {
    try {
      registration = await navigator.serviceWorker.register('./sw.js', {scope:'./', updateViaCache:'none'});
      showStatus();
      registration.addEventListener('updatefound', () => {
        const worker = registration.installing;
        worker?.addEventListener('statechange', () => {
          if (worker.state === 'installed') showStatus();
          if (worker.state === 'redundant' && !ready) status.textContent = 'Offline setup did not finish. Reopen Still while online to retry.';
        });
      });
      await navigator.serviceWorker.ready;
      ready = true; showStatus();
    } catch { status.textContent = 'Offline reading is unavailable. You can still use the reader while online.'; }
  })();
})();
