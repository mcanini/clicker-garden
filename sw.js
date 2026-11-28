// Service worker: keeps a copy of the game on the phone so it opens instantly and
// works offline. tools/publish.py fills in VERSION and FILES when publishing;
// a new VERSION makes phones download the new files the next time the app is opened.
const VERSION = "61cbd228cc";
const FILES = ["./", "index.html", "engine.js", "enhancements.js", "game.js", "manifest.webmanifest", "assets/animation_1.png", "assets/apple.png", "assets/blank_background_1.png", "assets/blueberry.svg", "assets/blueberry_1.png", "assets/bunny.svg", "assets/carrot.png", "assets/carrot.svg", "assets/carrot_copy_1.png", "assets/cow.png", "assets/cow.svg", "assets/cow_copy_1.png", "assets/fonts/OFL.txt", "assets/fonts/fredoka-latin.woff2", "assets/icons/apple-touch-icon.png", "assets/icons/icon-192.png", "assets/icons/icon-512.png", "assets/moon.svg", "assets/mushroom.svg", "assets/mushroom_red_1.png", "assets/purple_bunny.png", "assets/sounds/airy_whoosh.mp3", "assets/sounds/boing_1.mp3", "assets/sounds/fantasy.mp3", "assets/sounds/melodic_win_1.mp3", "assets/sounds/moo.mp3", "assets/sounds/vibrant_game_collect_jewel_2_mid.mp3", "assets/sounds/vibrant_game_positive_sweep_bling.mp3", "assets/sparkle_carrot.svg", "assets/sticker_28_1.png", "assets/strawberry.svg", "assets/sun.png", "assets/sun.svg", "assets/sun_happy.svg", "assets/wing.svg"];

const CACHE = "clicker-garden-" + VERSION;

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(FILES)));
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  // remove old versions
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith("clicker-garden-") && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  event.respondWith(
    caches.match(event.request, { ignoreSearch: true }).then((cached) => cached || fetch(event.request))
  );
});
