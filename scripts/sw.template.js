// Game Hub: keeps every page and its files in the browser, so the games open with no network.
//
// The build writes this file out as sw.js (see vite.config.ts): FILES is everything it made, and
// BUILD changes whenever any of it does, which is what tells a browser to fetch the lot again.
const BUILD = "__BUILD__";
const FILES = __FILES__;
const CACHE = `gamehub-${BUILD}`;
const ROOT = new URL("./", self.location.href);

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(FILES.map((file) => new Request(new URL(file, ROOT), { cache: "reload" }))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key.startsWith("gamehub-") && key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

async function kept(url) {
  const cache = await caches.open(CACHE);
  return cache.match(url, { ignoreSearch: true });
}

/** A page: the newest when the network answers in time, the kept one when it does not. */
async function page(request, url) {
  let path = url.pathname.replace(/index\.html$/, "");
  if (!path.endsWith("/") && !/\.[a-z0-9]+$/i.test(path)) path += "/";
  const stored = await kept(new URL(path, ROOT));
  if (!stored) return fetch(request);
  // a folder asked for without its last slash is sent to the address its page's links are written for
  const bare = !url.pathname.endsWith("/") && !url.pathname.endsWith("index.html");
  const back = bare ? Response.redirect(new URL(path + url.search, ROOT), 302) : stored;
  try {
    const fresh = await Promise.race([fetch(request), new Promise((_, reject) => setTimeout(reject, 3500))]);
    return fresh.ok ? fresh : back;
  } catch {
    return back;
  }
}

/** Anything else: the kept copy, which belongs to the same build as the kept pages. */
async function file(request) {
  return (await kept(request.url)) || fetch(request);
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== ROOT.origin || !url.pathname.startsWith(ROOT.pathname)) return;
  event.respondWith(request.mode === "navigate" ? page(request, url) : file(request));
});
