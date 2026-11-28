// Tiny Sprite Lab look-alike engine.
// Mimics the Sprite Lab blocks used in "Clicker Garden" so game.js can read
// almost exactly like the original blocks. 30 fps, y grows downward.
// The stage is 400 wide like Sprite Lab, and as tall as its box on the page allows
// (a phone-shaped portrait screen). Sprite Lab itself is 400x400.

const FPS = 30;

const canvas = document.getElementById("stage");
const ctx = canvas.getContext("2d");

const STAGE_W = 400;
const STAGE_H = (function () {
  const box = canvas.parentElement;
  const w = box ? box.clientWidth : 0, h = box ? box.clientHeight : 0;
  if (!w || !h) return 400;
  return Math.round(Math.min(900, Math.max(400, (STAGE_W * h) / w)));
})();
canvas.width = STAGE_W;
canvas.height = STAGE_H;

// ---------- assets ----------
// Map of Sprite Lab animation name -> image file in assets/
const ANIMATIONS = {
  sun: "assets/sun.png",
  sticker_28_1: "assets/sticker_28_1.png", // the moon sticker
  carrot: "assets/carrot.png",
  blueberry_1: "assets/blueberry_1.png",
  animation_1: "assets/animation_1.png", // hand-drawn strawberry
  apple: "assets/apple.png",
  carrot_copy_1: "assets/carrot_copy_1.png", // sparkle carrot
  cow: "assets/cow.png",
  cow_copy_1: "assets/cow_copy_1.png", // the kid's purple-outlined cow (no longer used)
  "purple bunny": "assets/purple_bunny.png",
  mushroom_red_1: "assets/mushroom_red_1.png", // the kid's secret mushroom
  blank_background_1: "assets/blank_background_1.png", // the kid's background
};
const images = {};

function loadAssets() {
  return Promise.all(
    Object.entries(ANIMATIONS).map(
      ([name, src]) =>
        new Promise((resolve) => {
          const img = new Image();
          img.onload = () => resolve();
          img.onerror = () => { console.warn("Missing image", src); resolve(); };
          img.src = src;
          images[name] = img;
        })
    )
  );
}

// ---------- sprites ----------
let sprites = [];

class Sprite {
  constructor(animation, x, y) {
    this.animation = animation;
    this.x = x;
    this.y = y;
    this.size = 100;     // percent, like Sprite Lab's "size" property
    this.rotation = 0;
    this.mirrored = false;
    this.speed = 5;      // Sprite Lab default
    this.direction = 0;  // degrees: 0 = right, 90 = up
    this.behaviors = []; // functions run every frame
    this.sayText = null;
    this.sayUntilFrame = 0;
  }
  // bounding box (Sprite Lab uses box collisions too)
  get left() { return this.x - this.drawW / 2; }
  get right() { return this.x + this.drawW / 2; }
  get top() { return this.y - this.drawH / 2; }
  get bottom() { return this.y + this.drawH / 2; }
  isTouching(other) {
    return this.left < other.right && this.right > other.left &&
           this.top < other.bottom && this.bottom > other.top;
  }
  get img() { return images[this.animation]; }
  // Sprite Lab draws every costume so its longest side is 100px at size 100.
  get drawW() { const i = this.img; return i ? (i.width / Math.max(i.width, i.height)) * this.size : this.size; }
  get drawH() { const i = this.img; return i ? (i.height / Math.max(i.width, i.height)) * this.size : this.size; }
  contains(px, py) {
    return Math.abs(px - this.x) <= this.drawW / 2 && Math.abs(py - this.y) <= this.drawH / 2;
  }
  draw() {
    const img = this.img;
    if (!img || !img.complete) return;
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate((this.rotation * Math.PI) / 180);
    if (this.mirrored) ctx.scale(-1, 1);
    ctx.drawImage(img, -this.drawW / 2, -this.drawH / 2, this.drawW, this.drawH);
    ctx.restore();
  }
}

function randomBetween(a, b) { return Math.floor(Math.random() * (b - a + 1)) + a; }

// "make new [animation] sprite at (x, y)"
function makeNewSprite(animation, location) {
  const s = new Sprite(animation, location.x, location.y);
  sprites.push(s);
  return s;
}

// "make [n] [animation] sprites"  (random locations)
function makeNumSprites(n, animation) {
  for (let i = 0; i < n; i++) {
    makeNewSprite(animation, { x: randomBetween(50, STAGE_W - 50), y: randomBetween(50, STAGE_H - 50) });
  }
}

// "remove [all <animation> sprites]"
function destroyAll(animation) {
  sprites = sprites.filter((s) => s.animation !== animation);
}

function spritesWith(animation) { return sprites.filter((s) => s.animation === animation); }

// ---------- movement helpers (used by behaviors) ----------
function normalizeDirection(s) { s.direction = ((s.direction % 360) + 360) % 360; }
function moveForward(s, distance) {
  const r = (s.direction * Math.PI) / 180;
  s.x += Math.cos(r) * distance;
  s.y -= Math.sin(r) * distance;
}
function isTouchingEdges(s) {
  return s.left < 0 || s.right > STAGE_W || s.top < 0 || s.bottom > STAGE_H;
}
function edgesDisplace(s) { // push the sprite back inside the stage
  s.x = Math.min(Math.max(s.x, s.drawW / 2), STAGE_W - s.drawW / 2);
  s.y = Math.min(Math.max(s.y, s.drawH / 2), STAGE_H - s.drawH / 2);
}
function mirrorSprite(s, dir) { s.mirrored = dir === "left"; }

// ---------- behaviors ----------
// Ports of Sprite Lab's built-in behaviors (see raw/blocks_readable.txt).
const BEHAVIORS = {
  wandering(s) {
    if (randomBetween(1, 100) <= 20) s.direction += randomBetween(-25, 25);
    normalizeDirection(s);
    moveForward(s, s.speed);
    if (isTouchingEdges(s)) {
      edgesDisplace(s);
      s.direction += randomBetween(135, 225);
      normalizeDirection(s);
    }
    if (s.direction > 270 || s.direction < 90) mirrorSprite(s, "right");
    else mirrorSprite(s, "left");
  },
};

// "[all <animation> sprites] begin [behavior]"
function addBehavior(animation, behaviorName) {
  for (const s of spritesWith(animation)) {
    if (!s.behaviors.includes(behaviorName)) s.behaviors.push(behaviorName);
  }
}

// ---------- sound ----------
// "play sound sound://category_x/name.mp3" -> assets/sounds/name.mp3
function playSound(soundUrl) {
  const file = "assets/sounds/" + soundUrl.split("/").pop();
  const a = new Audio(file);
  a.play().catch(() => {}); // browsers block sound until the player clicks once
}

// ---------- speech bubbles ----------
// "[sprite] say [text] for [n] seconds"
function spriteSayTime(animation, text, seconds) {
  for (const s of spritesWith(animation)) {
    s.sayText = String(text);
    s.sayUntilFrame = frame + seconds * FPS;
  }
}

function drawSpeechBubble(s) {
  ctx.font = "15px sans-serif";
  ctx.textBaseline = "middle";
  const w = ctx.measureText(s.sayText).width + 16, h = 26;
  const x = Math.min(Math.max(s.x - w / 2, 2), STAGE_W - w - 2);
  const y = Math.max(s.top - h - 10, 2);
  ctx.fillStyle = "white";
  ctx.strokeStyle = "#555";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 8);
  ctx.moveTo(s.x - 6, y + h);
  ctx.lineTo(s.x, y + h + 8);
  ctx.lineTo(s.x + 6, y + h);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "white";
  ctx.fillRect(s.x - 5, y + h - 2, 10, 3); // hide the box line under the tail
  ctx.fillStyle = "black";
  ctx.fillText(s.sayText, x + 8, y + h / 2);
}

// ---------- events ----------
const intervalHandlers = []; // { seconds, fn, nextFrame }
const clickHandlers = [];    // { animation, fn }
let frame = 0;

// "every [n] seconds"
function everyInterval(seconds, fn) {
  intervalHandlers.push({ seconds, fn, nextFrame: frame + seconds * FPS });
}

// "when [animation] sprite clicked"
function whenSpriteClicked(animation, fn) {
  clickHandlers.push({ animation, fn });
}

// "when [animation1] touches [animation2]"  (fires once when they start touching)
const touchHandlers = []; // { a, b, fn, wasTouching: Set of "i,j" pairs }
function whenTouching(a, b, fn) {
  touchHandlers.push({ a, b, fn, touching: new Set() });
}
function checkTouchHandlers() {
  for (const h of touchHandlers) {
    const now = new Set();
    let started = false;
    for (const s1 of spritesWith(h.a)) {
      for (const s2 of spritesWith(h.b)) {
        if (s1 !== s2 && s1.isTouching(s2)) {
          if (!s1._id) s1._id = Math.random();
          if (!s2._id) s2._id = Math.random();
          const key = s1._id + "," + s2._id;
          now.add(key);
          if (!h.touching.has(key)) started = true;
        }
      }
    }
    h.touching = now;
    if (started) h.fn();
  }
}

// "pointerdown" covers mouse clicks and finger taps (no tap delay on phones).
canvas.addEventListener("pointerdown", (e) => {
  const r = canvas.getBoundingClientRect();
  const x = ((e.clientX - r.left) / r.width) * STAGE_W;
  const y = ((e.clientY - r.top) / r.height) * STAGE_H;
  // top-most sprite under the mouse that has a "when clicked" rule
  // (like Sprite Lab, a sprite without one - e.g. an animal flying in front - doesn't block the click)
  for (let i = sprites.length - 1; i >= 0; i--) {
    const s = sprites[i];
    const handlers = clickHandlers.filter((h) => h.animation === s.animation);
    if (handlers.length && s.contains(x, y)) {
      handlers.forEach((h) => h.fn(s));
      break;
    }
  }
});

// "when [key] pressed"  (fires once per press, like Sprite Lab)
const keyHandlers = []; // { key, fn }
const KEY_NAMES = { up: "ArrowUp", down: "ArrowDown", left: "ArrowLeft", right: "ArrowRight", space: " " };
function whenKeyPressed(key, fn) { keyHandlers.push({ key, fn }); }
// Runs the "when [key] pressed" rules, as if the key was pressed.
function triggerKey(key) { keyHandlers.filter((h) => h.key === key).forEach((h) => h.fn()); }
window.addEventListener("keydown", (e) => {
  if (e.repeat) return;
  for (const name in KEY_NAMES) {
    if (KEY_NAMES[name] === e.key) { e.preventDefault(); triggerKey(name); }
  }
});

// ---------- variables on screen ----------
// "show variable [name] at (x, y)"
const shownVariables = []; // { label, get, location }
function showVariable(label, getter, location) {
  shownVariables.push({ label, get: getter, location });
}

// ---------- background ----------
let backgroundColor = "white";
let backgroundImage = null; // animation name
function setBackground(color) { backgroundColor = color; backgroundImage = null; }
// "set background image as [image]"
function setBackgroundImage(name) { backgroundImage = name; }
// Can be replaced (see enhancements.js) to draw a fancier background.
let drawBackground = function () {
  ctx.fillStyle = backgroundColor;
  ctx.fillRect(0, 0, STAGE_W, STAGE_H);
  const img = backgroundImage && images[backgroundImage];
  if (img && img.complete) ctx.drawImage(img, 0, 0, STAGE_W, STAGE_H);
};

// ---------- main loop ----------
function tick() {
  frame++;
  for (const s of [...sprites]) for (const b of s.behaviors) BEHAVIORS[b](s);
  checkTouchHandlers();
  for (const h of intervalHandlers) {
    if (frame >= h.nextFrame) {
      h.nextFrame += h.seconds * FPS;
      h.fn();
    }
  }

  drawBackground();
  sprites.forEach((s) => s.draw());
  sprites.forEach((s) => { if (s.sayText && frame < s.sayUntilFrame) drawSpeechBubble(s); });

  ctx.font = "16px sans-serif";
  ctx.textBaseline = "middle";
  for (const v of shownVariables) {
    const text = `${v.label}: ${v.get()}`;
    const w = ctx.measureText(text).width + 12;
    ctx.fillStyle = "rgba(255,255,255,0.85)";
    ctx.fillRect(v.location.x - 6, v.location.y - 12, w, 24);
    ctx.fillStyle = "black";
    ctx.fillText(text, v.location.x, v.location.y);
  }
  drawOverlay();
}

// Can be replaced (see enhancements.js) to draw things on top of everything.
let drawOverlay = function () {};

// Can be set to a Promise (see enhancements.js) to hold the game until e.g. a Start button.
let startGate = null;

function startGame(whenRun) {
  Promise.all([loadAssets(), startGate]).then(() => {
    whenRun();
    setInterval(tick, 1000 / FPS);
  });
}
