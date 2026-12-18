// Game Hub: keeps every page and its files in the browser, so the games open with no network.
//
// The build writes this file out as sw.js (see vite.config.ts): FILES is everything it made, and
// BUILD changes whenever any of it does, which is what tells a browser to fetch the lot again.
const BUILD = "57e3622514b2";
const FILES = ["assets/RoundedBoxGeometry-CuTgmUOL.js","assets/angel-window-CO0qYP37.webp","assets/balance-Bk-xL3lr.js","assets/balance-CyAszYZK.css","assets/cube-Bj2BUGi_.css","assets/cube-DJA9RQ2v.js","assets/decant-D-F6Q_1R.css","assets/decant-D_342TyD.js","assets/defineProperty-9iNhjkFV.js","assets/defineProperty-CUdHqTjK.css","assets/dusk-B70EELHv.css","assets/dusk-DLzoHX_J.js","assets/etch-BQ9YeHlL.css","assets/etch-cKIJTEow.js","assets/farm-DlszXZlO.js","assets/farm-qxnldOoU.css","assets/glimmer-Cjqfw46s.css","assets/glimmer-_XDgalZD.js","assets/harbour-DvM-ertI.js","assets/harbour-U8vDNeSJ.css","assets/house3d-BWjwFiBx.js","assets/hub-C8b_FIwX.js","assets/hub-DwXW8YkB.css","assets/ladder-B5YjtVNw.js","assets/ladder-DKvxRWb1.css","assets/pad-BBnxa_GV.js","assets/painting-house-ChBSeOfb.webp","assets/painting-sea-DDqJFLzc.webp","assets/plumb-5A4p4U8q.css","assets/plumb-SIEi2azx.js","assets/portrait-1-CBVHPigc.webp","assets/portrait-2-DJPet774.webp","assets/portrait-3-B4YyCBTs.webp","assets/portrait-4-CHkrCmNj.webp","assets/puzzles-h9FEQ2Zk.js","assets/save-3WVazDt6.js","assets/save-CyGBJqWs.js","assets/solitaire-BHGd5Bpy.js","assets/solitaire-CZoh_5Qe.css","assets/sudoku-BRr6i_Ym.js","assets/sudoku-DTOXO_zL.css","assets/thread-BXZSwwKn.css","assets/thread-C99afpwS.js","assets/twins-56IKQck8.css","assets/twins-99tQ5zbD.js","assets/twofold-CoHSX5UQ.css","assets/twofold-ytUK16I4.js","assets/whodunnit-Du6EgKU_.js","assets/whodunnit-FAj1pA70.css","balance/","cube/","decant/","dusk/","etch/","farm/","farm/manifest.webmanifest","glimmer/","harbour/","icons/farm-180.png","icons/farm-192.png","icons/farm-512.png","icons/farm-maskable-512.png","icons/hub-180.png","icons/hub-192.png","icons/hub-512.png","icons/hub-maskable-512.png","./","ladder/","manifest.webmanifest","plumb/","solitaire/","sudoku/","thread/","twins/","twofold/","whodunnit/"];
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
  const stored = await kept(request.url);
  if (stored) return stored;
  const fresh = await fetch(request);
  // a 3D model is not kept up front (it is large and only the 3D view wants it): keep it once it is fetched
  if (fresh.ok && /\.glb$/i.test(new URL(request.url).pathname)) {
    const copy = fresh.clone();
    void caches.open(CACHE).then((cache) => cache.put(request, copy));
  }
  return fresh;
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== ROOT.origin || !url.pathname.startsWith(ROOT.pathname)) return;
  event.respondWith(request.mode === "navigate" ? page(request, url) : file(request));
});
