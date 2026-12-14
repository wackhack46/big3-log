// BIG3 350 ログ — オフラインでも開けるようにするためのキャッシュ。
// アプリ本体（同じサイトのファイル）は「ネット優先・3.5秒で端末のコピーに切り替え」。
// Firebase・フォント・QRコードのライブラリは「端末のコピー優先」。
// Firestore への通信には手を出さない（オフライン時の保存は Firestore 自身が端末内に持つ）。
// ファイルを追加・改名したら CORE を直し、V の番号を1つ上げる。
const V = 'big3-v3';
const CORE = ['./', 'index.html', 'config.js', 'scoreboard.css', 'manifest.webmanifest', 'icon.svg', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png', 'apple-touch-icon.png'];
const EXT = [
  'https://www.gstatic.com/firebasejs/10.12.2/firebase-app-compat.js',
  'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore-compat.js'
];

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const c = await caches.open(V);
    await Promise.allSettled([
      ...CORE.map((u) => c.add(new Request(u, { cache: 'reload' }))),
      ...EXT.map(async (u) => { const r = await fetch(u, { mode: 'no-cors' }); await c.put(u, r); })
    ]);
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== V) await caches.delete(k);
    await self.clients.claim();
  })());
});

const withTimeout = (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms))]);

async function networkFirst(req) {
  const c = await caches.open(V);
  const key = req.mode === 'navigate' ? 'index.html' : req;
  const net = fetch(req).then((res) => { if (res && res.ok) c.put(key, res.clone()); return res; });
  try {
    return await withTimeout(net, 3500);
  } catch (err) {
    const hit = await c.match(key, { ignoreSearch: true });
    if (hit) return hit;
    return net;
  }
}

async function cacheFirst(req) {
  const c = await caches.open(V);
  const hit = await c.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (res && (res.ok || res.type === 'opaque')) c.put(req, res.clone());
  return res;
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const u = new URL(req.url);
  if (u.origin === self.location.origin) { e.respondWith(networkFirst(req)); return; }
  if (/(^|\.)gstatic\.com$/.test(u.hostname) || u.hostname === 'fonts.googleapis.com' || u.hostname === 'cdnjs.cloudflare.com') {
    e.respondWith(cacheFirst(req));
  }
});
