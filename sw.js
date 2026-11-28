// Service worker: keeps a copy of the game on the phone so it opens instantly and
// works offline. tools/publish.py fills in VERSION and FILES when publishing;
// a new VERSION makes phones download the new files the next time the app is opened.
const VERSION = "f9f6bdf017";
const FILES = ["./", "index.html", "manifest.webmanifest", "src/animals.js", "src/audio.js", "src/config.js", "src/food.js", "src/game.js", "src/hud.js", "src/input.js", "src/main.js", "src/sky.js", "src/stages.js", "src/thing.js", "assets/blueberry.svg", "assets/bunny.svg", "assets/carrot.svg", "assets/cow.svg", "assets/fonts/OFL.txt", "assets/fonts/fredoka-latin.woff2", "assets/icons/apple-touch-icon.png", "assets/icons/icon-192.png", "assets/icons/icon-512.png", "assets/moon.svg", "assets/mushroom.svg", "assets/sounds/boing_1.mp3", "assets/sounds/fantasy.mp3", "assets/sounds/melodic_win_1.mp3", "assets/sounds/moo.mp3", "assets/sounds/vibrant_game_collect_jewel_2_mid.mp3", "assets/sounds/vibrant_game_positive_sweep_bling.mp3", "assets/sparkle_carrot.svg", "assets/strawberry.svg", "assets/sun.svg", "assets/sun_happy.svg", "assets/wing.svg"];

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
