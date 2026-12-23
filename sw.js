// 화면 파일은 새 것을 먼저 받고, 인터넷이 느리거나 끊기면 저장해 둔 것으로 열어요. 데이터는 항상 서버에서 받아요.
const V = 'mincho-v10';
const SHELL = ['./', 'index.html', 'style.css', 'app.js', 'raon.js', 'rules.js', 'mock.js', 'config.js', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'assets/dog_full.png', 'assets/dog_hungry.png', 'assets/dog_sad.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(V).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V && k.indexOf('mincho-') === 0).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const net = fetch(e.request).then(r => { if (r.ok) { const c = r.clone(); caches.open(V).then(x => x.put(e.request, c)); } return r; });
  const late = new Promise(ok => setTimeout(ok, 3000)).then(() => caches.match(e.request)).then(r => r || net);
  e.respondWith(Promise.race([net, late]).catch(() => caches.match(e.request).then(r => r || caches.match('./'))));
});
