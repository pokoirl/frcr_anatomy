// offline: keep the app and its image packs on the phone; when online, refresh the app in the background
const C = "frcrquiz-v1", IMG = "frcrquiz-img-v1";
const CORE = ["./", "./index.html", "./manifest.json", "./icon-192.png", "./icon-512.png"];
const PACKS = ["./img0.bin", "./img1.bin", "./img2.bin", "./img3.bin"];
self.addEventListener("install", e => {
  e.waitUntil((async () => {
    await (await caches.open(C)).addAll(CORE.map(f => new Request(f, {cache: "reload"})));
    const ic = await caches.open(IMG);
    await Promise.allSettled(PACKS.map(async f => { if(!(await ic.match(f))) { const r = await fetch(f, {cache: "reload"}); if(r.ok) await ic.put(f, r) } }));
  })());
  self.skipWaiting();
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== C && k !== IMG).map(k => caches.delete(k)))));
  self.clients.claim();
});
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET") return;
  const url = new URL(e.request.url), nav = e.request.mode === "navigate";
  if (url.origin !== location.origin) return;
  if (/\/img\d+\.bin$/.test(url.pathname)) { // image packs: never change within a version — cache first
    e.respondWith((async () => { const ic = await caches.open(IMG); const hit = await ic.match(e.request, {ignoreSearch: true});
      if (hit) return hit; const r = await fetch(e.request); if (r.ok) ic.put(e.request, r.clone()); return r })());
    return;
  }
  e.respondWith((async () => {
    const c = await caches.open(C);
    const hit = (await c.match(e.request, {ignoreSearch: true})) || (nav ? await c.match("./index.html") : undefined);
    const net = fetch(e.request).then(r => { if (r.ok && !r.redirected) c.put(nav ? "./index.html" : e.request, r.clone()); return r })
      .catch(() => hit || Response.error());
    if (hit) { e.waitUntil(net.catch(() => {})); return hit; }
    return net;
  })());
});
