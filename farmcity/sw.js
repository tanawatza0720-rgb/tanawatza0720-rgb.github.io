// Farm City - service worker (0.17)
// ใช้ให้ติดตั้งเป็นแอปได้ และเปิดเล่นได้ตอนเน็ตหลุด
// ดึงจากเว็บก่อนเสมอ (เกมอัปเดตทันทีที่ขึ้นเว็บ) ถ้าเน็ตหลุดค่อยใช้ของที่เก็บไว้ครั้งก่อน
// เก็บไฟล์ละ 1 ชุด (ไม่นับ ?v=) ที่เก็บจึงไม่โตขึ้นเรื่อย ๆ · ดูแลเฉพาะไฟล์ในโฟลเดอร์ farmcity/ เท่านั้น
const CACHE = 'farmcity-app-1';
const SCOPE = new URL(self.registration.scope).pathname;

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('farmcity-app-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

function keyOf(url) {
  let p = url.pathname;
  if (p.endsWith('/')) p += 'index.html';
  return url.origin + p;
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin || !url.pathname.startsWith(SCOPE)) return; // Supabase, ฟอนต์ ฯลฯ ไม่ยุ่ง
  const key = keyOf(url);
  e.respondWith(
    fetch(req)
      .then((res) => {
        if (res && res.ok && res.type === 'basic') {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(key, copy)).catch(() => {});
        }
        return res;
      })
      .catch(() =>
        caches.open(CACHE)
          .then((c) => c.match(key).then((r) => r || (req.mode === 'navigate' ? c.match(url.origin + SCOPE + 'index.html') : null)))
          .then((r) => r || Response.error())
      )
  );
});
