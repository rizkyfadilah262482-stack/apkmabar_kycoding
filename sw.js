const CACHE = "kycoding-v3";
const LOCAL = ["./", "./index.html", "./manifest.json", "./icon-192.png", "./icon-512.png"];
const CDN = [
  "https://www.gstatic.com/firebasejs/10.12.2/firebase-app-compat.js",
  "https://www.gstatic.com/firebasejs/10.12.2/firebase-database-compat.js",
  "https://cdn.jsdelivr.net/npm/peerjs@1.5.4/dist/peerjs.min.js"
];

self.addEventListener("install", (e) => {
  e.waitUntil(
    caches.open(CACHE).then(async (c) => {
      await Promise.all(LOCAL.map((u) => fetch(u, { cache: "no-store" }).then((r) => r.ok && c.put(u, r)).catch(() => {})));
      await Promise.all(CDN.map((u) => fetch(u, { mode: "no-cors" }).then((r) => c.put(u, r)).catch(() => {})));
    }).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// LIVE: selalu ambil dari jaringan (tanpa cache browser). Cache hanya dipakai kalau offline.
self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET" || req.headers.has("range")) return;
  const url = new URL(req.url);
  if (!/^https?:$/.test(url.protocol)) return;
  // Firebase Database & PeerJS signaling: langsung online, tidak disentuh
  if (url.hostname.endsWith("firebasedatabase.app") || url.hostname.endsWith("peerjs.com")) return;

  const sameOrigin = url.origin === self.location.origin;
  const netReq = sameOrigin ? new Request(req, { cache: "no-store" }) : req;

  e.respondWith(
    fetch(netReq).then((res) => {
      if (res && (res.ok || res.type === "opaque")) {
        const copy = res.clone();
        const key = req.mode === "navigate" ? "./index.html" : req;
        caches.open(CACHE).then((c) => c.put(key, copy));
      }
      return res;
    }).catch(() =>
      caches.match(req).then((hit) => hit || (req.mode === "navigate" ? caches.match("./index.html") : undefined))
    )
  );
});

// Klik notifikasi: fokuskan tab aplikasi yang sudah terbuka, atau buka baru
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  e.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
      for (const c of list) if ("focus" in c) return c.focus();
      return self.clients.openWindow("./");
    })
  );
});
