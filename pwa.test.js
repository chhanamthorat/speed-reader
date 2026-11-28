const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const crypto = require('node:crypto');
const scope = 'https://example.test/speed-reader/';
function setup() {
  const listeners = {}, stores = new Map();
  const state = {offline:false, failPath:null, claimed:false, skipWaiting:false, network:0};
  const urlFor = request => typeof request === 'string' ? request : request.url;
  const network = async request => {
    state.network++;
    if (state.offline) throw new Error('Network unavailable');
    const url = urlFor(request);
    if (url.endsWith(state.failPath || 'never-fails')) return new Response('Unavailable', {status:503});
    const file = path.join(__dirname, new URL(url).pathname.replace('/speed-reader/', ''));
    return new Response(fs.readFileSync(file));
  };
  const caches = {
    async open(name) {
      if (!stores.has(name)) stores.set(name, new Map());
      const cache = stores.get(name);
      return {
        async addAll(requests) {
          const responses = await Promise.all(requests.map(network));
          if (responses.some(response => !response.ok)) throw new Error('Precache failed');
          requests.forEach((request, i) => cache.set(urlFor(request), responses[i]));
        },
        async match(request) { return cache.get(urlFor(request))?.clone(); }
      };
    },
    async keys() { return [...stores.keys()]; },
    async delete(name) { return stores.delete(name); }
  };
  const self = {
    registration:{scope},
    clients:{async claim() {state.claimed = true;}},
    async skipWaiting() {state.skipWaiting = true;},
    addEventListener(name, listener) { listeners[name] = listener; }
  };
  const context = vm.createContext({self, caches, URL, Request, fetch:network});
  context.importScripts = () => vm.runInContext(fs.readFileSync(path.join(__dirname, 'offline-assets.js'), 'utf8'), context);
  vm.runInContext(fs.readFileSync(path.join(__dirname, 'sw.js'), 'utf8'), context);
  const lifecycle = name => { let pending; listeners[name]({waitUntil(promise) {pending = promise;}}); return pending; };
  const request = (url, mode = 'same-origin', method = 'GET') => {
    let response;
    listeners.fetch({request:{url, mode, method}, respondWith(promise) {response = promise;}});
    return response;
  };
  return {self, state, stores, lifecycle, request, listeners};
}
test('manifest uses project-relative launch URLs and valid PNG icon sizes', () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(__dirname, 'manifest.webmanifest')));
  assert.equal(new URL(manifest.start_url, scope).href, scope);
  assert.equal(manifest.scope, './'); assert.equal(manifest.display, 'standalone');
  for (const icon of manifest.icons) {
    const bytes = fs.readFileSync(path.join(__dirname, icon.src));
    assert.equal(bytes.subarray(1,4).toString(), 'PNG');
    assert.equal(`${bytes.readUInt32BE(16)}x${bytes.readUInt32BE(20)}`, icon.sizes);
  }
});
test('offline manifest matches current source and includes import engines, fonts, and CMaps', () => {
  const {self} = setup();
  const hash = crypto.createHash('sha256'); hash.update(fs.readFileSync(path.join(__dirname, 'sw.js')));
  for (const file of self.STILL_OFFLINE.files) { hash.update(file); hash.update(fs.readFileSync(path.join(__dirname, file))); }
  assert.equal(hash.digest('hex').slice(0,16), self.STILL_OFFLINE.version, 'Run node scripts/prepare-pwa.cjs');
  assert.ok(self.STILL_OFFLINE.files.includes('vendor/word-extractor/word-extractor.js'));
  assert.ok(self.STILL_OFFLINE.files.includes('vendor/pdfjs-dist/legacy/build/pdf.worker.min.mjs'));
  assert.ok(self.STILL_OFFLINE.files.some(file => file.endsWith('.bcmap')));
  assert.ok(self.STILL_OFFLINE.files.some(file => file.endsWith('.pfb')));
});
test('serves the launch page and document parsers with no network after install', async () => {
  const app = setup(); await app.lifecycle('install'); app.state.offline = true;
  const calls = app.state.network;
  assert.match(await (await app.request(scope + '?launch=home', 'navigate')).text(), /Still — Speed reader/);
  assert.match(await (await app.request(scope + 'importer.js')).text(), /readWord/);
  assert.ok((await app.request(scope + 'vendor/pdfjs-dist/legacy/build/pdf.worker.min.mjs')).ok);
  assert.equal(app.state.network, calls);
  assert.equal(app.request('https://other.test/file.pdf'), undefined);
  assert.equal(app.request('https://example.test/another-app/', 'navigate'), undefined);
  assert.equal(app.request(scope + 'private-book.pdf'), undefined);
  assert.equal(app.request(scope + 'app.js', 'same-origin', 'POST'), undefined);
});
test('failed precache discards the incomplete version and preserves the prior app', async () => {
  const app = setup(); app.stores.set(`still-${scope}-previous`, new Map());
  app.state.failPath = 'importer.js';
  await assert.rejects(app.lifecycle('install'), /Precache failed/);
  assert.deepEqual([...app.stores.keys()], [`still-${scope}-previous`]);
});
test('activation cleans only this app’s old cache and updates require an explicit message', async () => {
  const app = setup(); await app.lifecycle('install');
  app.stores.set(`still-${scope}-previous`, new Map()); app.stores.set('another-app-cache', new Map());
  await app.lifecycle('activate');
  assert.equal(app.state.claimed, true);
  assert.ok(!app.stores.has(`still-${scope}-previous`)); assert.ok(app.stores.has('another-app-cache'));
  assert.equal(app.state.skipWaiting, false);
  let pending;
  app.listeners.message({data:{type:'ACTIVATE_UPDATE'}, waitUntil(promise) {pending=promise;}});
  await pending; assert.equal(app.state.skipWaiting, true);
});
