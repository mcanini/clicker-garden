// Enhancements that are NOT in the kid's Sprite Lab project.
// Kept separate from game.js so their changes can be synced without conflicts.
//
// Garden background with a sky that follows day/night:
//   - It looks at which sprite is on screen: the moon ("sticker_28_1") means night,
//     the sun ("sun") means day. It doesn't depend on variable names in game.js.
//   - When that changes, the sky fades through dusk (day -> night) or
//     dawn (night -> day) over TRANSITION_SECONDS.

// ---------- redrawn costumes ----------
// Replace a costume's picture without touching the kid's original in assets/.
// (Sync may re-download the originals; these overrides always win.)
const COSTUME_OVERRIDES = {
  animation_1: "assets/strawberry.svg", // the kid's strawberry, redrawn in the blueberry's style
  carrot: "assets/carrot.svg", // regular carrot, same drawing as the sparkle carrot without the magic
  carrot_copy_1: "assets/sparkle_carrot.svg", // the kid's rare night-time sparkle carrot
  sticker_28_1: "assets/moon.svg", // moon without the sticker's white border
  sun: "assets/sun.svg", // flat-style sun
  blueberry_1: "assets/blueberry.svg", // flat-style blueberries
  mushroom_red_1: "assets/mushroom.svg", // the kid's secret mushroom, flat style
};
Object.assign(ANIMATIONS, COSTUME_OVERRIDES);

// ---------- the animal of the day ----------
// The kid's code has one fruit-stealing animal (THIEF). Each day it randomly shows up
// as one of ANIMALS. It is still the same sprite, so there is only ever one animal and
// the kid's steal rules keep working. At sunrise it may swap, with a quick fade.
const THIEF = "purple bunny";
const ANIMALS = {
  bunny: { image: "assets/bunny.svg", wings: false, stealSound: "sound://category_digital/boing_1.mp3" }, // cartoon hop (no rabbit sounds in the library)
  cow:   { image: "assets/cow.svg",          wings: true,  stealSound: "sound://category_animals/moo.mp3" },   // null stealSound = keep the kid's sound
};
const KID_STEAL_SOUND = "sound://category_whoosh/airy_whoosh.mp3"; // sound the kid plays on a steal
const ANIMAL_SWAP_SECONDS = 1;
for (const name in ANIMALS) ANIMATIONS["_animal_" + name] = ANIMALS[name].image;

let currentAnimal = null;
let animalSwap = null;   // { to, startFrame }
let lastSkyMode = null;

function randomAnimal() {
  const names = Object.keys(ANIMALS);
  return names[Math.floor(Math.random() * names.length)];
}
function setAnimal(name) {
  currentAnimal = name;
  images[THIEF] = images["_animal_" + name]; // changes both the picture and the hitbox
}
function updateAnimal() {
  if (currentAnimal === null) setAnimal(randomAnimal()); // first day
  if (lastSkyMode === "night" && skyMode === "day") {  // a new day: maybe a different animal
    const next = randomAnimal();
    if (next !== currentAnimal) animalSwap = { to: next, startFrame: frame };
  }
  lastSkyMode = skyMode;
  if (animalSwap) {
    const p = (frame - animalSwap.startFrame) / (ANIMAL_SWAP_SECONDS * FPS);
    if (p >= 0.5 && currentAnimal !== animalSwap.to) setAnimal(animalSwap.to);
    if (p >= 1) animalSwap = null;
  }
}
function animalAlpha() { // fade out, swap, fade in
  if (!animalSwap) return 1;
  const p = (frame - animalSwap.startFrame) / (ANIMAL_SWAP_SECONDS * FPS);
  return Math.min(1, Math.abs(1 - 2 * p));
}

// ---------- replaced sounds ----------
// Swap a sound the kid's code plays for a different one (files live in assets/sounds/).
// Applies everywhere the original sound is played.
const SOUND_OVERRIDES = {};
const originalPlaySound = playSound;
playSound = function (soundUrl) {
  if (typeof KID_MUSIC_SOUNDS !== "undefined" && KID_MUSIC_SOUNDS.includes(soundUrl)) return; // our loop plays it
  const animal = currentAnimal && ANIMALS[currentAnimal];
  if (soundUrl === KID_STEAL_SOUND && animal && animal.stealSound) soundUrl = animal.stealSound;
  originalPlaySound(SOUND_OVERRIDES[soundUrl] || soundUrl);
};

// ---------- no flipping for front-facing animals ----------
// Sprite Lab's "wandering" behavior mirrors a sprite to face left or right depending
// on its direction. The cow and bunny face the camera, so when they move mostly up
// or down they flip back and forth (the bunny's flower jumps ear to ear). These
// sprites are kept unmirrored; it runs every frame after the behaviors, before drawing.
const FACES_FORWARD = [THIEF];
function keepFacingForward() {
  for (const s of sprites) if (FACES_FORWARD.includes(s.animation)) s.mirrored = false;
}

// ---------- flapping wings ----------
// Sprites listed here get two animated wings drawn behind them
// (for the THIEF, only when today's animal has wings).
const WINGED = [THIEF];
const WING_FLAPS_PER_SECOND = 2;
ANIMATIONS._wing = "assets/wing.svg"; // loaded with the other images
const WING_ROOT = { x: 12, y: 80 };   // where the wing joins the body, in wing.svg

function drawWing(s, side, flap) {
  const img = images._wing;
  if (!img || !img.complete) return;
  const w = s.drawW * 0.75, h = w * (img.height / img.width);
  ctx.save();
  // shoulders: a bit in from the sides, a little above the middle
  ctx.translate(s.x + side * s.drawW * 0.3, s.y - s.drawH * 0.08);
  ctx.scale(side, 1); // left wing is the right wing mirrored
  ctx.rotate(-flap);
  ctx.drawImage(img, -WING_ROOT.x * (w / img.width), -WING_ROOT.y * (h / img.height), w, h);
  ctx.restore();
}

function hasWings(s) {
  return s.animation !== THIEF || (currentAnimal && ANIMALS[currentAnimal].wings);
}

function attachWings() {
  for (const s of sprites) {
    if (!WINGED.includes(s.animation) || s._winged) continue;
    s._winged = true;
    let t = Math.random() * Math.PI * 2; // flap phase, advanced a little each frame
    s.draw = function () {
      ctx.globalAlpha = this.animation === THIEF ? animalAlpha() : 1;
      if (hasWings(this)) {
        // flaps slow down at night along with the movement (see "slower at night")
        const rate = WING_FLAPS_PER_SECOND * speedFactor(this);
        t += (rate * Math.PI * 2) / FPS;
        const flap = (15 + 30 * Math.sin(t)) * Math.PI / 180; // wing angle swings between -15 and 45 degrees
        const bob = Math.sin(t) * 3;                       // body lifts a little on each flap
        const y = this.y;
        this.y = y - bob;
        drawWing(this, -1, flap);
        drawWing(this, 1, flap);
        Sprite.prototype.draw.call(this);
        drawFace(this);
        this.y = y; // only the drawing bobs; the real position is unchanged
      } else {
        const hop = this._hop;
        if (hop) drawHopShadow(this, hop);
        ctx.save();
        if (hop) { // squash & stretch around the feet
          ctx.translate(this.x, this.bottom); ctx.scale(hop.sx, hop.sy); ctx.translate(-this.x, -this.bottom);
        }
        Sprite.prototype.draw.call(this);
        drawFace(this);
        ctx.restore();
      }
      ctx.globalAlpha = 1;
    };
  }
}

const DAY_SPRITE = "sun";
const NIGHT_SPRITE = "sticker_28_1";
const TRANSITION_SECONDS = 4;

// ---------- slower at night ----------
// These sprites move (and flap) slower at night. The change eases in and out
// with the dusk/dawn fade. Daytime speed is whatever the sprite had when it appeared.
const SLOW_AT_NIGHT = [THIEF];
const NIGHT_SPEED_FACTOR = 0.4; // 40% of daytime speed
let nightAmount = 0;            // 0 = full day, 1 = full night

function speedFactor(s) {
  return SLOW_AT_NIGHT.includes(s.animation) ? 1 + (NIGHT_SPEED_FACTOR - 1) * nightAmount : 1;
}

function updateNightSpeeds() {
  const target = skyMode === "night" ? 1 : 0;
  const step = 1 / (TRANSITION_SECONDS * FPS);
  nightAmount += Math.max(-step, Math.min(step, target - nightAmount));
  for (const s of sprites) {
    if (!SLOW_AT_NIGHT.includes(s.animation)) continue;
    if (s._daySpeed === undefined) s._daySpeed = s.speed;
    s.speed = s._daySpeed * speedFactor(s) * (HOPPERS.includes(currentAnimal) ? 1 : stageValue(STAGE_EFFECTS.cowSpeed));
  }
}

// Colours for each time of day.
const PALETTES = {
  day:   { skyTop: "#5fb4f0", skyBottom: "#cdeeff", hillFar: "#8fcf7a", hillNear: "#5fb35a", grass: "#4ea24a", glow: "#fff6c8", glowAlpha: 0.0,  stars: 0 },
  dusk:  { skyTop: "#4a3f8f", skyBottom: "#ff9a5c", hillFar: "#7c7a6a", hillNear: "#57704a", grass: "#46663e", glow: "#ffb070", glowAlpha: 0.55, stars: 0.15 },
  night: { skyTop: "#0b1033", skyBottom: "#2a3470", hillFar: "#2c3d52", hillNear: "#1f3a33", grass: "#1b3a2c", glow: "#9fb4ff", glowAlpha: 0.0,  stars: 1 },
  dawn:  { skyTop: "#6f7fd0", skyBottom: "#ffc2a8", hillFar: "#8a9a86", hillNear: "#61845a", grass: "#538049", glow: "#ffd0b0", glowAlpha: 0.5,  stars: 0.1 },
};

// ---------- colour helpers ----------
function hexToRgb(h) {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function mixColor(a, b, t) {
  const A = hexToRgb(a), B = hexToRgb(b);
  const c = A.map((v, i) => Math.round(v + (B[i] - v) * t));
  return "#" + c.map((v) => v.toString(16).padStart(2, "0")).join("");
}
function mixPalette(a, b, t) {
  const out = {};
  for (const k in a) out[k] = typeof a[k] === "number" ? a[k] + (b[k] - a[k]) * t : mixColor(a[k], b[k], t);
  return out;
}
const smooth = (t) => t * t * (3 - 2 * t);

// ---------- time of day tracking ----------
let skyMode = "day";              // "day" or "night"
let transition = null;            // { from, via, to, startFrame }
let currentPalette = PALETTES.day;

function detectMode() {
  if (sprites.some((s) => s.animation === NIGHT_SPRITE)) return "night";
  if (sprites.some((s) => s.animation === DAY_SPRITE)) return "day";
  return skyMode; // neither on screen: keep what we had
}

function updateSky() {
  const mode = detectMode();
  if (mode !== skyMode) {
    transition = {
      from: currentPalette,                     // start from whatever is showing now
      via: mode === "night" ? PALETTES.dusk : PALETTES.dawn,
      to: PALETTES[mode],
      startFrame: frame,
    };
    skyMode = mode;
  }
  if (transition) {
    const p = Math.min(1, (frame - transition.startFrame) / (TRANSITION_SECONDS * FPS));
    currentPalette = p < 0.5
      ? mixPalette(transition.from, transition.via, smooth(p * 2))
      : mixPalette(transition.via, transition.to, smooth((p - 0.5) * 2));
    if (p >= 1) transition = null;
  }
}

// ---------- scenery ----------
// Everything is placed relative to the bottom of the stage, so it fits any height.
const GROUND_Y = STAGE_H - 110;     // top of the garden rows
const NEAR_HILL_Y = GROUND_Y - 40;
const FAR_HILL_Y = GROUND_Y - 80;

// Fixed star positions (same every run).
const STARS = Array.from({ length: Math.round(STAGE_H / 6) }, (_, i) => {
  const r = (n) => ((Math.sin(i * 12.9898 + n * 78.233) * 43758.5453) % 1 + 1) % 1;
  return { x: r(1) * STAGE_W, y: r(2) * (FAR_HILL_Y - 20), size: 0.6 + r(3) * 1.4, twinkle: r(4) * Math.PI * 2 };
});

// ---------- sun & moon arcs ----------
// The kid's code places the sun/moon instantly. Here we draw them ourselves so they:
//   - rise from behind the hills on the left, along an arc, to where the kid put them
//   - when the kid's code removes them, keep going along the arc and sink on the right
// The real sprites stay where the kid put them (so clicks etc. work the same);
// we just hide their normal drawing and draw them in the sky, behind the hills.
const ARC_SECONDS = TRANSITION_SECONDS;
const ARC_CENTER_X = STAGE_W / 2;
const ARC_CENTER_Y = GROUND_Y + 40;  // below the hills, so bodies start/end hidden
const ARC_RADIUS_X = 270;

const risingBodies = new Map(); // sprite -> { startFrame }
const settingBodies = [];       // { img, w, h, hx, hy, fromAngle, startFrame }

// Vertical radius of an arc that passes through the "home" point (hx, hy).
function arcRadiusY(hx, hy) {
  const dx = Math.max(-0.95, Math.min(0.95, (hx - ARC_CENTER_X) / ARC_RADIUS_X));
  return (ARC_CENTER_Y - hy) / Math.sqrt(1 - dx * dx);
}
// Angle on that arc for the home point (pi = left horizon, 0 = right horizon).
function homeAngle(hx, hy) {
  const ry = arcRadiusY(hx, hy);
  return Math.atan2((ARC_CENTER_Y - hy) / ry, (hx - ARC_CENTER_X) / ARC_RADIUS_X);
}
function arcPoint(hx, hy, angle) {
  return {
    x: ARC_CENTER_X + ARC_RADIUS_X * Math.cos(angle),
    y: ARC_CENTER_Y - arcRadiusY(hx, hy) * Math.sin(angle),
  };
}
const easeOut = (t) => 1 - (1 - t) * (1 - t);
const easeIn = (t) => t * t;

function risingAngle(sprite, info) {
  const p = Math.min(1, (frame - info.startFrame) / (ARC_SECONDS * FPS));
  const home = homeAngle(sprite.x, sprite.y);
  return Math.PI + (home - Math.PI) * easeOut(p);
}

function drawImageCentered(img, x, y, w, h) {
  if (img && img.complete) ctx.drawImage(img, x - w / 2, y - h / 2, w, h);
}

let sunOnScreen = null; // where the sun was drawn this frame: { x, y, r } (used by the secret taps)

function drawSkyBodies() {
  sunOnScreen = null;
  // new sun/moon sprites: start tracking them and hide their normal drawing
  for (const s of sprites) {
    if ((s.animation === DAY_SPRITE || s.animation === NIGHT_SPRITE) && !risingBodies.has(s)) {
      risingBodies.set(s, { startFrame: frame });
      s.draw = function () {};
    }
  }
  // sprites the kid's code removed: hand them over to "setting"
  for (const [s, info] of risingBodies) {
    if (!sprites.includes(s)) {
      settingBodies.push({ anim: s.animation, img: s.img, w: s.drawW, h: s.drawH, hx: s.x, hy: s.y,
                           fromAngle: risingAngle(s, info), startFrame: frame });
      risingBodies.delete(s);
    }
  }
  // draw setting bodies (moving toward the right horizon)
  for (let i = settingBodies.length - 1; i >= 0; i--) {
    const b = settingBodies[i];
    const p = (frame - b.startFrame) / (ARC_SECONDS * FPS);
    if (p >= 1) { settingBodies.splice(i, 1); continue; }
    const pt = arcPoint(b.hx, b.hy, b.fromAngle * (1 - easeIn(p)));
    drawSkyBody(b.anim, b.img, pt.x, pt.y, b.w, b.h);
  }
  // draw rising / resting bodies
  for (const [s, info] of risingBodies) {
    const pt = arcPoint(s.x, s.y, risingAngle(s, info));
    drawSkyBody(s.animation, s.img, pt.x, pt.y, s.drawW, s.drawH);
  }
}

// ---------- sun & moon faces ----------
// The sun's rays slowly turn while its happy face stays upright; now and then it
// opens its eyes and glances around. The moon sleeps (closed eyes, little "z"s)
// and every so often peeks with its eyes open.
const SUN_SPIN_SECONDS = 40;   // one full turn of the rays
const skyFace = {
  sun:  { peekStart: -999, nextPeek: 4 * FPS },
  moon: { peekStart: -999, nextPeek: 6 * FPS },
};

function drawSkyBody(anim, img, x, y, w, h) {
  if (anim === DAY_SPRITE) {
    sunOnScreen = { x, y, r: w / 2 };
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate((frame / (SUN_SPIN_SECONDS * FPS)) * Math.PI * 2);
    drawImageCentered(img, 0, 0, w, h);
    ctx.restore();
    drawSunFace(x, y, w * 0.31);      // face disc radius: 62 of 200
  } else {
    drawImageCentered(img, x, y, w, h);
    if (anim === NIGHT_SPRITE) drawMoonFace(x, y, w * 0.383); // moon radius: 115 of 300
  }
}

// how open the eyes are during a "peek" (0 = asleep/happy-closed, 1 = wide open)
function peekAmount(state, minGap, maxGap, length) {
  if (frame >= state.nextPeek) { state.peekStart = frame; state.nextPeek = frame + randomBetween(minGap, maxGap) * FPS; }
  const t = (frame - state.peekStart) / (length * FPS);
  if (t < 0 || t > 1) return 0;
  return Math.min(1, Math.min(t, 1 - t) * 8); // quick open, hold, quick close
}

function drawSunFace(cx, cy, R) {
  const INK = "#7a4a00";
  const peek = peekAmount(skyFace.sun, 4, 7, 1.4);
  const glance = Math.sin((frame - skyFace.sun.peekStart) / FPS * 5) * 0.06 * R; // look left/right while peeking
  ctx.save();
  ctx.translate(cx, cy);
  ctx.lineCap = "round";
  // cheeks
  ctx.fillStyle = "rgba(255,122,61,0.65)";
  for (const sx of [-1, 1]) { ctx.beginPath(); ctx.ellipse(sx * 0.55 * R, 0.2 * R, 0.18 * R, 0.11 * R, 0, 0, Math.PI * 2); ctx.fill(); }
  // eyes: happy arcs, or open eyes while peeking
  for (const sx of [-1, 1]) {
    const ex = sx * 0.32 * R, ey = -0.07 * R;
    if (peek > 0.15) {
      ctx.fillStyle = INK;
      ctx.beginPath(); ctx.ellipse(ex + glance, ey, 0.11 * R, 0.15 * R * peek, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#fff";
      ctx.beginPath(); ctx.arc(ex + glance + 0.04 * R, ey - 0.05 * R * peek, 0.04 * R, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.strokeStyle = INK; ctx.lineWidth = 0.09 * R;
      ctx.beginPath(); ctx.moveTo(ex - 0.16 * R, ey + 0.06 * R);
      ctx.quadraticCurveTo(ex, ey - 0.14 * R, ex + 0.16 * R, ey + 0.06 * R); ctx.stroke();
    }
  }
  // open smile that gently "breathes"
  const open = 1 + 0.08 * Math.sin(frame / FPS * 3);
  ctx.save();
  ctx.translate(0, 0.12 * R);
  ctx.scale(1, open);
  ctx.beginPath();
  ctx.moveTo(-0.32 * R, 0); ctx.lineTo(0.32 * R, 0);
  ctx.quadraticCurveTo(0.3 * R, 0.4 * R, 0, 0.41 * R);
  ctx.quadraticCurveTo(-0.3 * R, 0.4 * R, -0.32 * R, 0);
  ctx.closePath(); ctx.fillStyle = "#8a3b00"; ctx.fill();
  ctx.save(); ctx.clip();
  ctx.fillStyle = "#ffffff"; ctx.fillRect(-0.32 * R, 0, 0.64 * R, 0.08 * R);              // teeth
  ctx.fillStyle = "#ff6f6f"; ctx.beginPath(); ctx.ellipse(0, 0.38 * R, 0.2 * R, 0.12 * R, 0, 0, Math.PI * 2); ctx.fill(); // tongue
  ctx.restore();
  ctx.restore();
  ctx.restore();
}

function drawMoonFace(cx, cy, R) {
  const INK = "#2b4870";
  const peek = peekAmount(skyFace.moon, 6, 10, 1.2);
  ctx.save();
  // face sits on the right-middle of the moon (the craters are mostly on the left)
  ctx.translate(cx + 0.3 * R, cy + 0.12 * R);
  ctx.scale(1.4, 1.4);  // face size
  ctx.lineCap = "round";
  // rosy cheeks
  ctx.fillStyle = "rgba(242,140,190,0.45)";
  for (const sx of [-1, 1]) { ctx.beginPath(); ctx.ellipse(sx * 0.27 * R, 0.13 * R, 0.09 * R, 0.055 * R, 0, 0, Math.PI * 2); ctx.fill(); }
  // eyes: sleeping curves, or small open eyes while peeking
  for (const sx of [-1, 1]) {
    const ex = sx * 0.17 * R, ey = 0;
    if (peek > 0.15) {
      ctx.fillStyle = INK;
      ctx.beginPath(); ctx.ellipse(ex, ey, 0.045 * R, 0.06 * R * peek, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#fff";
      ctx.beginPath(); ctx.arc(ex + 0.015 * R, ey - 0.02 * R, 0.016 * R, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.strokeStyle = INK; ctx.lineWidth = 0.035 * R;
      ctx.beginPath(); ctx.moveTo(ex - 0.08 * R, ey - 0.01 * R);
      ctx.quadraticCurveTo(ex, ey + 0.07 * R, ex + 0.08 * R, ey - 0.01 * R); ctx.stroke();
    }
  }
  // little smile (a small "o" while peeking, surprised)
  ctx.strokeStyle = INK; ctx.lineWidth = 0.035 * R;
  if (peek > 0.15) {
    ctx.beginPath(); ctx.ellipse(0, 0.17 * R, 0.035 * R, 0.045 * R, 0, 0, Math.PI * 2); ctx.stroke();
  } else {
    ctx.beginPath(); ctx.moveTo(-0.07 * R, 0.14 * R); ctx.quadraticCurveTo(0, 0.21 * R, 0.07 * R, 0.14 * R); ctx.stroke();
  }
  ctx.restore();
  // floating "z"s while asleep
  if (peek === 0) {
    ctx.save();
    ctx.fillStyle = "#e8f2ff";
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    for (let i = 0; i < 2; i++) {
      const t = ((frame / FPS + i * 1.5) % 3) / 3;   // each z takes 3 s to float up
      ctx.globalAlpha = Math.sin(t * Math.PI);
      ctx.font = "bold " + Math.round((0.22 + 0.12 * t) * R) + "px sans-serif";
      ctx.fillText("z", cx + (0.85 + 0.45 * t) * R, cy - (0.15 + 0.45 * t) * R); // drift up and out to the side (the moon sits near the top)
    }
    ctx.restore();
  }
}

function drawHill(color, baseY, bumps) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, STAGE_H);
  ctx.lineTo(0, baseY);
  for (let x = 0; x <= STAGE_W; x += 8) {
    let y = baseY;
    for (const [amp, freq, phase] of bumps) y -= amp * Math.sin((x / STAGE_W) * Math.PI * freq + phase);
    ctx.lineTo(x, y);
  }
  ctx.lineTo(STAGE_W, STAGE_H);
  ctx.closePath();
  ctx.fill();
}

// Our garden scene replaces the engine's background drawing, so any background
// the kid sets in game.js (setBackground / setBackgroundImage) is ignored on purpose.
drawBackground = function () {
  keepFacingForward();
  attachFoodBob();
  attachWings();
  updateSky();
  updateAnimal();
  updateNightSpeeds();
  const P = currentPalette;

  // sky
  const sky = ctx.createLinearGradient(0, 0, 0, GROUND_Y - 30);
  sky.addColorStop(0, P.skyTop);
  sky.addColorStop(1, P.skyBottom);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, STAGE_W, STAGE_H);

  // dawn/dusk glow along the horizon
  if (P.glowAlpha > 0.01) {
    const gy = GROUND_Y - 50;
    const g = ctx.createRadialGradient(STAGE_W / 2, gy, 10, STAGE_W / 2, gy, 260 + (STAGE_H - 400) / 2);
    g.addColorStop(0, P.glow);
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.globalAlpha = P.glowAlpha;
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, STAGE_W, STAGE_H);
    ctx.globalAlpha = 1;
  }

  // stars
  if (P.stars > 0.01) {
    ctx.fillStyle = "white";
    for (const s of STARS) {
      ctx.globalAlpha = P.stars * (0.6 + 0.4 * Math.sin(frame / 15 + s.twinkle));
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  // sun and moon, behind the hills
  drawSkyBodies();

  // hills and garden
  drawHill(P.hillFar, FAR_HILL_Y, [[18, 2.2, 0.3], [8, 5, 1.1]]);
  drawHill(P.hillNear, NEAR_HILL_Y, [[14, 1.6, 2.0], [6, 4.3, 0.4]]);
  ctx.fillStyle = P.grass;
  ctx.fillRect(0, GROUND_Y, STAGE_W, STAGE_H - GROUND_Y);

  // garden rows
  ctx.strokeStyle = "rgba(0,0,0,0.12)";
  ctx.lineWidth = 3;
  for (let y = GROUND_Y + 15; y < STAGE_H; y += 18) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(STAGE_W, y);
    ctx.stroke();
  }
};

// ---------- points panel ----------
// Replaces the kid's "counter" display with a points panel showing what was picked.
// It works by wrapping the kid's "when clicked" handlers: if the counter goes up
// during a click, that fruit/veg gets the credit. game.js is not changed.
const SCORE_VARIABLE = "counter";
const PICKUPS = { // animation -> how it shows in the panel
  carrot:        { label: "Carrot",         color: "#f08a24" },
  blueberry_1:   { label: "Blueberry",      color: "#6a5acd" },
  animation_1:   { label: "Strawberry",     color: "#e63946" },
  carrot_copy_1: { label: "Sparkle carrot", color: "#a45cff" },
  mushroom_red_1: { label: "Secret mushroom", color: "#e8622a" },
};

let scoreGetter = null;
const picked = new Map(); // animation -> { count, points }  (in the order first picked)
const popups = [];        // floating "+3" texts

// Take over the on-screen counter; other variables still show normally.
const originalShowVariable = showVariable;
showVariable = function (label, getter, location) {
  if (label === SCORE_VARIABLE) scoreGetter = getter;
  else originalShowVariable(label, getter, location);
};

// Watch the kid's click handlers to see what earned points.
const originalWhenSpriteClicked = whenSpriteClicked;
whenSpriteClicked = function (animation, fn) {
  originalWhenSpriteClicked(animation, function (sprite) {
    const before = scoreGetter ? Number(scoreGetter()) : 0;
    fn(sprite);
    const gained = (scoreGetter ? Number(scoreGetter()) : 0) - before;
    if (gained > 0) {
      const p = picked.get(animation) || { count: 0, points: 0 };
      p.count++; p.points += gained;
      picked.set(animation, p);
      popups.push({ text: "+" + gained, color: (PICKUPS[animation] || {}).color || "#333",
                    x: sprite.x, y: sprite.y, startFrame: frame });
      playCollectSound(animation);
    }
  });
};

// The score bar lives in the page above the play area (see index.html), so it never
// covers the game. Only the floating "+N" pop-ups are drawn on the stage.
const TIMES = String.fromCharCode(215); // multiplication sign, safe in any file encoding
let lastHudKey = "";
let lastPoints = null;

function renderScoreBar() {
  const pointsEl = document.getElementById("points");
  if (!pointsEl || !scoreGetter) return;
  const points = scoreGetter();
  const chips = [...picked];
  const key = points + "|" + chips.map(([a, p]) => a + ":" + p.count).join(",");
  if (key === lastHudKey) return;
  lastHudKey = key;

  pointsEl.textContent = points;
  document.getElementById("points-unit").textContent = points == 1 ? "point" : "points";
  if (lastPoints !== null && points !== lastPoints) { // little bounce when the score changes
    pointsEl.classList.remove("bump"); void pointsEl.offsetWidth; pointsEl.classList.add("bump");
  }
  lastPoints = points;

  const chipsEl = document.getElementById("chips");
  chipsEl.innerHTML = chips.length ? "" : '<span class="hint">Tap the food before it gets stolen</span>';
  for (const [anim, p] of chips) {
    const info = PICKUPS[anim] || {};
    const chip = document.createElement("span");
    chip.className = "chip";
    chip.title = info.label || anim;
    const img = document.createElement("img");
    img.src = ANIMATIONS[anim]; img.alt = info.label || anim;
    chip.append(img, TIMES + p.count);
    chipsEl.append(chip);
  }

  const barEl = document.getElementById("bar");
  barEl.innerHTML = "";
  const total = chips.reduce((t, [, p]) => t + p.points, 0);
  for (const [anim, p] of chips) {
    const seg = document.createElement("span");
    seg.style.width = (100 * p.points / total) + "%";
    seg.style.background = (PICKUPS[anim] || {}).color || "#999";
    barEl.append(seg);
  }
}

drawOverlay = function () {
  renderScoreBar();

  // floating "+N" where the food was clicked
  for (let i = popups.length - 1; i >= 0; i--) {
    const p = popups[i], t = (frame - p.startFrame) / FPS;
    if (t > 1) { popups.splice(i, 1); continue; }
    ctx.globalAlpha = 1 - t;
    ctx.font = "bold 22px sans-serif"; ctx.textAlign = "center";
    ctx.lineWidth = 4; ctx.strokeStyle = "white";
    ctx.strokeText(p.text, p.x, p.y - 30 * t);
    ctx.fillStyle = p.color;
    ctx.fillText(p.text, p.x, p.y - 30 * t);
    ctx.textAlign = "start"; ctx.globalAlpha = 1;
  }
};

// ---------- background music ----------
// Sprite Lab has no looping music block, so this is ours. The day and night tracks
// (from Code.org's sound library, in assets/sounds/) cross-fade with the dusk/dawn
// fade; if both are the same file it just plays that one on a loop.
// Browsers only allow sound after the player's first click or key press.
// The speaker button in the score bar mutes/unmutes (remembered in this browser).
// The kid picked "fantasy" in Sprite Lab (category_background/fantasy.mp3, 98s).
const MUSIC = {
  day:   "assets/sounds/fantasy.mp3",
  night: "assets/sounds/fantasy.mp3",
};
// The kid's code plays these once at the start (Sprite Lab can't loop); our loop
// replaces that, so the one-time play is skipped to avoid hearing it twice.
const KID_MUSIC_SOUNDS = ["sound://category_background/fantasy.mp3"];
const MUSIC_VOLUME = 0.35; // 0..1, kept low so the game sounds stand out

const musicTracks = {};    // "day"/"night" -> audio (shared if they use the same file)
const musicByFile = {};
for (const k in MUSIC) {
  if (!musicByFile[MUSIC[k]]) {
    const a = new Audio(MUSIC[k]);
    a.loop = true;
    a.volume = 0;
    musicByFile[MUSIC[k]] = a;
  }
  musicTracks[k] = musicByFile[MUSIC[k]];
}
let musicStarted = false;
let musicMuted = false;
try { musicMuted = localStorage.getItem("clickerGardenMuted") === "1"; } catch (e) {}

function startMusic() {
  if (musicStarted) return;
  musicStarted = true;
  for (const f in musicByFile) musicByFile[f].play().catch(() => { musicStarted = false; });
}
function updateMusic() {
  const night = typeof nightAmount === "number" ? nightAmount : 0;
  const master = musicMuted ? 0 : MUSIC_VOLUME;
  if (musicTracks.day === musicTracks.night) {
    musicTracks.day.volume = master;
  } else {
    musicTracks.day.volume = master * (1 - night);
    musicTracks.night.volume = master * night;
  }
}
function setMuted(muted) {
  musicMuted = muted;
  try { localStorage.setItem("clickerGardenMuted", muted ? "1" : "0"); } catch (err) {}
  const btn = document.getElementById("mute");
  if (btn) {
    btn.classList.toggle("muted", muted);
    btn.setAttribute("aria-label", muted ? "Turn music on" : "Turn music off");
  }
}
setMuted(musicMuted); // show the remembered state

const muteButton = document.getElementById("mute");
if (muteButton) muteButton.addEventListener("click", () => { startMusic(); setMuted(!musicMuted); });

// Browsers only allow sound after the first click/tap/key press.
window.addEventListener("pointerdown", startMusic, true);
window.addEventListener("keydown", startMusic, true);
// Some phones (iPhone) only allow sound to start on the end of a tap.
window.addEventListener("touchend", startMusic, true);
window.addEventListener("click", startMusic, true);

const drawOverlayBeforeMusic = drawOverlay;
drawOverlay = function () {
  drawOverlayBeforeMusic();
  updateMusic();
};

// ---------- intro page ----------
// The game waits on the intro page until Start is pressed (pressing it also
// counts as the click that lets the music start).
const introEl = document.getElementById("intro");
if (introEl) {
  startGate = new Promise((resolve) => {
    document.getElementById("start").addEventListener("click", () => {
      startMusic();
      introEl.classList.add("leaving");
      setTimeout(() => introEl.remove(), 600);
      resolve();
    }, { once: true });
  });
}

// ---------- secret tap pattern ----------
// TAPS_PER_GROUP quick taps, little pause, TAPS_PER_GROUP quick taps ON THE SUN
// (mouse or finger) works like pressing the kid's SECRET_KEY, so their own rule
// makes the mushroom appear (and their limit on mushrooms still applies).
const SECRET_KEY = "up";
const TAPS_PER_GROUP = 4;
const QUICK_TAP_MAX_MS = 400;  // taps in a group must be at most this far apart
const PAUSE_MIN_MS = 550;      // the pause between the two groups...
const PAUSE_MAX_MS = 1600;     // ...must be between these
let secretTaps = [];

function isSecretPattern(t) {
  const G = TAPS_PER_GROUP, need = 2 * G, n = t.length;
  if (n < need) return false;
  const gap = (i) => t[i] - t[i - 1];
  const quick = (i) => gap(i) <= QUICK_TAP_MAX_MS;
  const first = n - need; // index of the first tap of the pattern
  for (let i = first + 1; i < first + G; i++) if (!quick(i)) return false;   // group 1
  const pause = gap(first + G);
  if (pause < PAUSE_MIN_MS || pause > PAUSE_MAX_MS) return false;            // pause
  for (let i = first + G + 1; i < n; i++) if (!quick(i)) return false;       // group 2
  return first === 0 || !quick(first);  // exactly G taps in the first group
}

// Only taps on the sun count; a tap anywhere else starts the pattern over.
// (So the secret only works in the daytime, when the sun is out.)
canvas.addEventListener("pointerdown", (e) => {
  const r = canvas.getBoundingClientRect();
  const x = ((e.clientX - r.left) / r.width) * STAGE_W, y = ((e.clientY - r.top) / r.height) * STAGE_H;
  const onSun = sunOnScreen && Math.hypot(x - sunOnScreen.x, y - sunOnScreen.y) <= sunOnScreen.r;
  if (!onSun) { secretTaps = []; return; }
  secretTaps.push(performance.now());
  secretTaps = secretTaps.slice(-(2 * TAPS_PER_GROUP + 1));
  if (isSecretPattern(secretTaps)) {
    secretTaps = [];
    triggerKey(SECRET_KEY);
  }
});

// ---------- real-touch collisions ----------
// Sprite Lab (and our engine) count two sprites as touching when their rectangular
// image frames overlap - including transparent corners and the sparkle carrot's glow.
// Here every picture gets a hit shape made of a few circles that follow its outline
// (in the picture's own pixel coordinates), and a steal only happens when those
// shapes overlap. Pictures without a shape fall back to the rectangle.
// Open the game with "#hitboxes" at the end of the address to see the shapes.
const HIT_SHAPES = { // file name -> [x, y, radius] circles
  "carrot.svg":         [[112, 112, 53], [142, 147, 51], [171, 182, 44], [201, 218, 32], [230, 253, 17], [249, 275, 6], [79, 72, 34], [67, 94, 26], [102, 65, 26]],
  "sparkle_carrot.svg": [[110, 100, 53], [140, 135, 51], [169, 170, 44], [199, 206, 32], [228, 241, 17], [247, 263, 6], [77, 60, 34], [65, 82, 26], [100, 53, 26]],
  "strawberry.svg":     [[95, 190, 68], [245, 190, 68], [170, 200, 90], [170, 280, 85], [170, 345, 45], [170, 112, 40]],
  "blueberry.svg":      [[94, 92, 90], [232, 126, 90], [118, 228, 90], [280, 259, 40], [335, 281, 30], [188, 300, 42], [186, 360, 26]],
  "mushroom.svg":       [[34, 52, 26], [60, 36, 32], [86, 52, 26], [60, 58, 30], [60, 98, 24]],
  "cow.svg":            [[132, 90, 85], [132, 178, 100], [45, 196, 46], [220, 196, 46], [28, 62, 26], [237, 62, 26],
                         [84, 272, 32], [181, 272, 32]],
  "bunny.svg":          [[76, 118, 60], [76, 146, 46], [50, 168, 22], [102, 168, 22], [52, 25, 12], [58, 55, 12], [100, 25, 12], [94, 55, 12]],
};

function hitCircles(s) {
  const img = s.img;
  if (!img || !img.width) return null;
  const file = decodeURIComponent(img.src.split("/").pop());
  const shape = HIT_SHAPES[file];
  if (!shape) return null;
  const k = s.drawW / img.width; // picture pixels -> stage pixels
  const left = s.x - s.drawW / 2, top = s.y - s.drawH / 2;
  return shape.map(([x, y, r]) => ({
    x: s.mirrored ? s.x + s.drawW / 2 - x * k : left + x * k,
    y: top + y * k,
    r: r * k,
  }));
}

const boxesTouching = Sprite.prototype.isTouching;
Sprite.prototype.isTouching = function (other) {
  if (!boxesTouching.call(this, other)) return false; // quick check first
  const a = hitCircles(this), b = hitCircles(other);
  if (!a || !b) return true;                           // no shape: rectangle decides
  return a.some((c) => b.some((d) => (c.x - d.x) ** 2 + (c.y - d.y) ** 2 < (c.r + d.r) ** 2));
};

// Debug view: show the hit shapes.
if (location.hash.includes("hitboxes")) {
  const drawOverlayBeforeHitboxes = drawOverlay;
  drawOverlay = function () {
    drawOverlayBeforeHitboxes();
    ctx.lineWidth = 1.5;
    for (const s of sprites) {
      const circles = hitCircles(s);
      ctx.strokeStyle = circles ? "rgba(255,0,80,0.9)" : "rgba(0,0,0,0.4)";
      if (circles) {
        for (const c of circles) { ctx.beginPath(); ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2); ctx.stroke(); }
      } else {
        ctx.strokeRect(s.left, s.top, s.drawW, s.drawH);
      }
    }
  };
}

// ---------- animated faces ----------
// The animals' faces are drawn again on top of their pictures so they can move:
//   - they blink every few seconds
//   - their pupils look toward the nearest food
//   - after a steal they make a happy face for a moment
//   - at night their eyes droop half-closed (they're sleepy and slower)
// Coordinates are in each picture's own pixels (cow.svg / bunny.svg).
const FOOD = Object.keys(PICKUPS);
const HAPPY_SECONDS = 1.2;

// The kid's code makes the animal say "Steal" right after stealing: use that as the cue.
const spriteSayTimeBeforeFaces = spriteSayTime;
spriteSayTime = function (animation, text, seconds) {
  spriteSayTimeBeforeFaces(animation, text, seconds);
  if (animation === THIEF) for (const s of spritesWith(THIEF)) faceState(s).happyUntil = frame + HAPPY_SECONDS * FPS;
};

function faceState(s) {
  if (!s._face) s._face = { blinkStart: -99, nextBlink: frame + randomBetween(2, 5) * FPS, lookX: 0, lookY: 0, happyUntil: 0 };
  return s._face;
}

function updateFace(s, f) {
  // blink now and then (a blink takes 0.24 s)
  if (frame >= f.nextBlink) { f.blinkStart = frame; f.nextBlink = frame + randomBetween(2, 5) * FPS; }
  const bt = (frame - f.blinkStart) / (0.24 * FPS);
  let open = bt < 1 ? Math.abs(1 - 2 * bt) : 1;
  open *= 1 - 0.5 * nightAmount; // sleepy at night
  // look toward the nearest food (smoothly)
  let tx = 0, ty = 0, best = Infinity;
  for (const o of sprites) {
    if (!FOOD.includes(o.animation)) continue;
    const dx = o.x - s.x, dy = o.y - s.y, d = Math.hypot(dx, dy);
    if (d < best && d > 1) { best = d; tx = dx / d; ty = dy / d; }
  }
  f.lookX += (tx - f.lookX) * 0.15;
  f.lookY += (ty - f.lookY) * 0.15;
  return { open: Math.max(0, open), happy: frame < f.happyUntil };
}

function drawFace(s) {
  if (s.animation !== THIEF || !currentAnimal) return;
  const img = s.img;
  if (!img || !img.width) return;
  const f = faceState(s), st = updateFace(s, f);
  const k = s.drawW / img.width;
  ctx.save();
  ctx.translate(s.x - s.drawW / 2, s.y - s.drawH / 2);
  ctx.scale(k, k);
  if (currentAnimal === "cow") drawCowFace(f, st);
  else if (currentAnimal === "bunny") drawBunnyFace(f, st);
  ctx.restore();
}

function drawCowFace(f, st) {
  const INK = "#1a1a1a";
  // eye centre, and where the pupil sits when looking straight (keeps the googly look)
  const eyes = [{ x: 100, y: 82, px: 7, py: 8 }, { x: 163, y: 82, px: -6, py: 6 }];
  for (const e of eyes) {
    ctx.save();
    ctx.beginPath(); ctx.arc(e.x, e.y, 26, 0, Math.PI * 2);
    ctx.fillStyle = "#ffffff"; ctx.fill();
    ctx.clip();
    if (st.happy) {
      // eye squeezed shut in a happy arc
      ctx.beginPath(); ctx.moveTo(e.x - 15, e.y + 6); ctx.quadraticCurveTo(e.x, e.y - 12, e.x + 15, e.y + 6);
      ctx.strokeStyle = INK; ctx.lineWidth = 5; ctx.lineCap = "round"; ctx.stroke();
    } else {
      // pupil: googly offset + looking toward food
      const px = e.x + e.px * 0.6 + f.lookX * 9, py = e.y + e.py * 0.6 + f.lookY * 9;
      ctx.beginPath(); ctx.arc(px, py, 8.5, 0, Math.PI * 2); ctx.fillStyle = INK; ctx.fill();
      // eyelid coming down from the top (blink / sleepy)
      if (st.open < 1) {
        const lidY = e.y - 26 + 52 * (1 - st.open);
        ctx.fillStyle = "#ffffff"; ctx.fillRect(e.x - 30, e.y - 30, 60, lidY - (e.y - 30));
        ctx.beginPath(); ctx.moveTo(e.x - 30, lidY); ctx.lineTo(e.x + 30, lidY);
        ctx.strokeStyle = INK; ctx.lineWidth = 4.5; ctx.stroke();
      }
    }
    ctx.restore();
    // outline on top
    ctx.beginPath(); ctx.arc(e.x, e.y, 26, 0, Math.PI * 2);
    ctx.strokeStyle = INK; ctx.lineWidth = 5; ctx.stroke();
  }
}

function drawBunnyFace(f, st) {
  const INK = "#4a2269", BLUSH = "#c27ceb", BODY = "#b46ae2";
  const eyes = [{ x: 52, y: 109, side: -1 }, { x: 100, y: 109, side: 1 }];
  for (const e of eyes) {
    // hide the picture's eye under its blush circle, then draw the moving one
    ctx.beginPath(); ctx.arc(e.x, e.y, 14, 0, Math.PI * 2); ctx.fillStyle = BLUSH; ctx.fill();
    if (st.happy) {
      ctx.beginPath(); ctx.moveTo(e.x - 10, e.y + 3); ctx.quadraticCurveTo(e.x, e.y - 8, e.x + 10, e.y + 3);
      ctx.strokeStyle = INK; ctx.lineWidth = 3.5; ctx.lineCap = "round"; ctx.stroke();
      continue;
    }
    // half-moon eye: flat lid slanting down toward the middle, squashed up toward the lid
    ctx.save();
    ctx.translate(e.x + f.lookX * 3, 103 + f.lookY * 2);
    ctx.scale(e.side < 0 ? 1 : -1, Math.max(0.08, st.open));
    // (drawn as the left eye; the right one is mirrored)
    ctx.beginPath();
    ctx.moveTo(-11, -1); ctx.lineTo(11, 2);
    ctx.bezierCurveTo(10, 10, 5, 14, -1, 13);
    ctx.bezierCurveTo(-7, 12, -11, 7, -11, -1);
    ctx.closePath();
    ctx.fillStyle = INK; ctx.fill();
    ctx.restore();
  }
  if (st.happy) {
    // open grin instead of the small smile
    ctx.beginPath(); ctx.ellipse(76, 124, 9, 6, 0, 0, Math.PI * 2); ctx.fillStyle = BODY; ctx.fill();
    ctx.beginPath();
    ctx.moveTo(68, 119); ctx.quadraticCurveTo(76, 121, 84, 119);
    ctx.quadraticCurveTo(83, 131, 76, 132); ctx.quadraticCurveTo(69, 131, 68, 119);
    ctx.closePath(); ctx.fillStyle = INK; ctx.fill();
    ctx.beginPath(); ctx.ellipse(76, 129, 4, 2.5, 0, 0, Math.PI * 2); ctx.fillStyle = "#ff8fc8"; ctx.fill();
  }
}

// ---------- hopping bunny ----------
// On bunny days the kid's "wandering" is replaced by hopping ON THE GROUND (the
// garden strip at the bottom): short quick hops left and right. When food it can
// steal is above it within reach, it makes one big leap to snatch it and lands
// back on the ground. If it starts the day up in the sky, it first drops down.
// At night it rests longer and hops shorter (see "slower at night").
const HOPPERS = ["bunny"];            // animals of the day that hop instead of wander
const HOP = {
  height: [30, 48],                   // normal hop height at stage 1 (pixels; grows with the stage)
  distance: [45, 95],                 // normal hop length at stage 1
  rest: [0.3, 0.9],                   // pause between hops (seconds)
  sunY: 40,                           // a full-strength leap reaches this high (where the sun is)
  squash: 0.12,                       // crouch before takeoff and after landing (seconds)
};

const wanderingBehavior = BEHAVIORS.wandering;
BEHAVIORS.wandering = function (s) {
  if (s.animation === THIEF && HOPPERS.includes(currentAnimal)) hopping(s);
  else { s._hop = null; wanderingBehavior(s); if (s.animation === THIEF) { keepInFlyingBand(s); steerTowardFood(s); } }
};

const rand = (a, b) => a + Math.random() * (b - a);
// the food the kid's rules let the thief steal (from their "when touching" blocks)
const stealTargets = () => touchHandlers.filter((t) => t.a === THIEF).map((t) => t.b);
// where the bunny's centre is when its feet are on the ground at feetY
const groundFeetRange = () => [GROUND_Y + 10, STAGE_H - 6];
const centreForFeet = (s, feetY) => feetY - s.drawH / 2;

function hopping(s) {
  const slow = speedFactor(s);   // 1 by day, smaller at night
  let h = s._hop;
  if (!h) {
    h = s._hop = { phase: "rest", t: 0, restFor: 0, sx: 1, sy: 1, shadowY: s.y };
    const [lo, hi] = groundFeetRange();
    if (s.bottom < lo) jumpTo(s, h, s.x, centreForFeet(s, rand(lo, hi)), 10, 0.6); // drop to the ground
  }
  h.t += 1 / FPS;

  if (h.phase === "rest") {
    h.shadowY = s.y;
    const restFor = h.restFor / slow / stageValue(STAGE_EFFECTS.bunnyHopsOften);
    const crouch = h.t > restFor - HOP.squash;
    h.sx = crouch ? 1.12 : 1; h.sy = crouch ? 0.86 : 1;
    if (h.t >= restFor) nextHop(s, h, slow);
  } else if (h.phase === "air") {
    const p = Math.min(1, h.t / h.duration);
    s.x = h.x0 + (h.x1 - h.x0) * p;
    const line = h.y0 + (h.y1 - h.y0) * p;
    const a = h.apexP || 0.5, q = p < a ? (p - a) / a : (p - a) / (1 - a);
    h.lift = h.height * (1 - q * q);              // rises to its top at "apexP", then falls
    s.y = line - h.lift;
    h.shadowY = h.g0 + (h.y1 - h.g0) * p;   // the shadow stays on the ground
    h.sx = 0.94; h.sy = 1.08;               // stretched in the air
    if (p >= 1) { s.x = h.x1; s.y = h.y1; h.phase = "land"; h.t = 0; h.lift = 0; }
  } else { // landing squash
    h.sx = 1.14; h.sy = 0.84;
    if (h.t >= HOP.squash) { h.phase = "rest"; h.t = 0; h.restFor = rand(...HOP.rest); h.sx = 1; h.sy = 1; }
  }
}

const airTime = (height) => 0.3 + Math.sqrt(Math.max(0, height)) / 22;

function jumpTo(s, h, x1, y1, height, duration, apexP = 0.5) {
  const halfW = s.drawW / 2;
  h.x0 = s.x; h.y0 = s.y;
  h.x1 = Math.min(Math.max(x1, halfW), STAGE_W - halfW);
  h.y1 = y1;
  h.g0 = s.bottom >= groundFeetRange()[0] - 1 ? s.y : y1; // shadow starts on the ground
  h.height = height; h.duration = duration; h.apexP = apexP;
  h.phase = "air"; h.t = 0;
}

function nextHop(s, h, slow) {
  const [lo, hi] = groundFeetRange();
  const feet = Math.min(Math.max(s.bottom, lo), hi);
  const targets = stealTargets();
  const groundY = centreForFeet(s, feet);
  // how high it can leap now: a share of the way up to the sun (all the way at the top stage)
  const reach = stageValue(STAGE_EFFECTS.bunnyLeapReach) * (groundY - HOP.sunY) * slow;
  const notice = stageValue(STAGE_EFFECTS.bunnyNotice);     // how far sideways it spots food to leap at

  // 1) food it can reach? leap so the arc passes right through it
  let snack = null, best = Infinity;
  for (const o of sprites) {
    if (!targets.includes(o.animation)) continue;
    const dx = Math.abs(o.x - s.x), up = groundY - o.y;
    if (dx < notice && up > -20 && up < reach && dx + up < best) { best = dx + up; snack = o; }
  }
  if (snack) {
    const dx = snack.x - s.x;
    // land a bit past the food (stay on screen); the food is then at fraction p of the jump
    const room = dx >= 0 ? STAGE_W - s.drawW / 2 - snack.x : snack.x - s.drawW / 2;
    const after = Math.max(Math.abs(dx) * 0.3, Math.min(Math.abs(dx) * 0.8, room)) || 1;
    const landX = snack.x + Math.sign(dx || 1) * after;
    const p = Math.abs(dx) < 1 ? 0.5 : Math.abs(dx) / (Math.abs(dx) + after); // when it passes the food
    const height = Math.max(20, groundY - snack.y + 6);                          // top of the arc = the food
    jumpTo(s, h, landX, groundY, height, airTime(height), p);
    return;
  }

  // 2) otherwise hop along the ground. At higher stages it heads for the food more often
  //    (less random) and stops right under it, ready to leap.
  let dir = Math.random() < 0.5 ? -1 : 1, aimDx = null, nearest = Infinity;
  for (const o of sprites) {
    if (!targets.includes(o.animation)) continue;
    const d = Math.abs(o.x - s.x);
    if (d < nearest) { nearest = d; aimDx = o.x - s.x; }
  }
  const aiming = aimDx !== null && Math.random() < stageValue(STAGE_EFFECTS.bunnyAim);
  if (aiming) dir = Math.sign(aimDx) || dir;
  if (s.x < s.drawW) dir = 1;
  if (s.x > STAGE_W - s.drawW) dir = -1;
  const size = stageValue(STAGE_EFFECTS.bunnyHopSize);
  let dist = rand(...HOP.distance) * (0.5 + 0.5 * slow) * size;
  if (aiming) dist = Math.min(dist, Math.abs(aimDx));        // don't overshoot the food
  const newFeet = Math.min(Math.max(feet + rand(-14, 14), lo), hi);
  const height = rand(...HOP.height) * (0.6 + 0.4 * slow) * size;
  jumpTo(s, h, s.x + dir * dist, centreForFeet(s, newFeet), height, airTime(height));
}

function drawHopShadow(s, hop) {
  const lift = hop.lift || 0;
  const k = Math.max(0.4, 1 - lift / 80);       // smaller and fainter the higher it floats
  ctx.save();
  ctx.globalAlpha *= 0.25 * k;
  ctx.fillStyle = "#000";
  ctx.beginPath();
  ctx.ellipse(s.x, hop.shadowY + s.drawH / 2 - 2, s.drawW * 0.38 * k, s.drawW * 0.1 * k, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// ---------- collect sounds ----------
// A sound when the player collects food (both from Code.org's sound library).
// Rare finds get a bigger, sparklier sound.
const COLLECT_SOUND = "assets/sounds/vibrant_game_collect_jewel_2_mid.mp3";     // category_points
const RARE_COLLECT_SOUND = "assets/sounds/vibrant_game_positive_sweep_bling.mp3"; // category_achievements
const RARE_FINDS = ["carrot_copy_1", "mushroom_red_1"];
const COLLECT_VOLUME = 0.7;

function playCollectSound(animation) {
  const a = new Audio(RARE_FINDS.includes(animation) ? RARE_COLLECT_SOUND : COLLECT_SOUND);
  a.volume = COLLECT_VOLUME;
  a.play().catch(() => {});
}

// ---------- stolen-food tracker ----------
// Counts what each animal of the day steals, shown in the score bar under the points.
// It watches the kid's own "when touching" rules for the thief, so it follows their code.
const stolen = new Map();   // animal ("cow"/"bunny") -> Map(food animation -> count)
let lastStolenKey = "";

const whenTouchingBeforeTracker = whenTouching;
whenTouching = function (a, b, fn) {
  whenTouchingBeforeTracker(a, b, function () {
    const before = spritesWith(b).length;
    fn();
    // count it only if the food really disappeared
    if (a === THIEF && currentAnimal && spritesWith(b).length < before) {
      const foods = stolen.get(currentAnimal) || new Map();
      foods.set(b, (foods.get(b) || 0) + 1);
      stolen.set(currentAnimal, foods);
      bumpThief = currentAnimal;
    }
  });
};
let bumpThief = null;

function renderStolen() {
  const el = document.getElementById("stolen");
  if (!el) return;
  const key = [...stolen].map(([an, foods]) => an + ":" + [...foods].map(([f, n]) => f + n).join(",")).join("|");
  if (key === lastStolenKey) return;
  lastStolenKey = key;
  if (!stolen.size) { el.innerHTML = '<span class="label">Stolen by the animals: nothing yet!</span>'; return; }
  const total = [...stolen.values()].reduce((t, foods) => t + [...foods.values()].reduce((a, n) => a + n, 0), 0);
  el.innerHTML = '<span class="label">Stolen <b class="total-all">' + total + '</b>:</span>';
  for (const [animal, foods] of stolen) {
    const badge = document.createElement("span");
    badge.className = "thief" + (animal === bumpThief ? " bump" : "");
    badge.title = "Stolen by the " + animal;
    const face = document.createElement("img");
    face.className = "face"; face.src = ANIMALS[animal].image; face.alt = animal;
    badge.append(face);
    for (const [food, n] of foods) {
      const chip = document.createElement("span");
      chip.className = "chip";
      const img = document.createElement("img");
      img.src = ANIMATIONS[food]; img.alt = (PICKUPS[food] || {}).label || food;
      chip.append(img, TIMES + n);
      badge.append(chip);
    }
    const sum = document.createElement("span");
    sum.className = "total";
    sum.title = "Total stolen by the " + animal;
    sum.textContent = [...foods.values()].reduce((a, n) => a + n, 0);
    badge.append(sum);
    el.append(badge);
  }
  bumpThief = null;
  // keep it on one row: shrink step by step until it fits
  el.classList.remove("compact", "minimal");
  if (el.scrollWidth > el.clientWidth) el.classList.add("compact");
  if (el.scrollWidth > el.clientWidth) el.classList.add("minimal"); // just faces and totals
}

const drawOverlayBeforeStolen = drawOverlay;
drawOverlay = function () {
  drawOverlayBeforeStolen();
  renderStolen();
};

// ---------- the bunny eats more ----------
// The kid's rules let the animal steal carrots and blueberries. On bunny days it can
// also eat these (never mushrooms). Each extra rule does what the kid's steal rules
// do: remove the food, play the steal sound, and say "Steal".
const BUNNY_EXTRA_FOOD = ["animation_1", "carrot_copy_1"]; // strawberry, sparkle carrot
for (const food of BUNNY_EXTRA_FOOD) {
  whenTouching(THIEF, food, function () {
    if (currentAnimal !== "bunny") return;
    destroyAll(food);
    playSound(KID_STEAL_SOUND);
    spriteSayTime(THIEF, "Steal", 1);
  });
}

// ---------- bobbing food ----------
// Like on the start page: food gently bobs up and down and rocks side to side,
// each piece at its own pace. Drawing only - clicks and steals use the real position.
const FOOD_BOB = {
  seconds: 3.2,     // one full bob
  height: 7,        // pixels up and down
  rock: 8,          // degrees side to side
  special: {        // rare finds move a bit more
    carrot_copy_1: { pulse: 0.06 },          // sparkle carrot also gently grows/shrinks
    mushroom_red_1: { rock: 12, pulse: 0.03 },
  },
};

function attachFoodBob() {
  for (const s of sprites) {
    if (!FOOD.includes(s.animation) || s._bob) continue;
    s._bob = { phase: Math.random() * Math.PI * 2, speed: 0.85 + Math.random() * 0.3 };
    s.draw = function () {
      const extra = FOOD_BOB.special[this.animation] || {};
      const t = (frame / FPS) * (Math.PI * 2 / FOOD_BOB.seconds) * this._bob.speed + this._bob.phase;
      const y = this.y, rot = this.rotation, size = this.size;
      this.y = y - FOOD_BOB.height * (0.5 - 0.5 * Math.cos(t));     // up and back down
      this.rotation = rot + (extra.rock || FOOD_BOB.rock) * Math.sin(t);
      if (extra.pulse) this.size = size * (1 + extra.pulse * Math.sin(t * 2));
      Sprite.prototype.draw.call(this);
      this.y = y; this.rotation = rot; this.size = size;           // real values unchanged
    };
  }
}

// ---------- stages ----------
// The game starts at stage 1. Every STAGE_POINTS points is the next stage, up to
// MAX_STAGE. Each stage the animals get better: the cow flies faster and higher,
// the bunny hops bigger and more often, and leaps higher for food.
// Each effect goes from its stage-1 value to its max-stage value.
const STAGE_POINTS = 100;
const MAX_STAGE = 5;
const STAGE_EFFECTS = {
  cowSpeed:       [0.6, 1.1],   // times the kid's speed
  cowFlyHeight:   [150, 9999],  // how far above the hills the cow may fly (pixels; big = whole sky)
  cowSeek:        [0.1, 0.75],   // how much the cow steers toward food (0 = just wanders, 1 = homes in)
  bunnyHopSize:   [1.0, 2.0],   // times the normal hop height and length
  bunnyHopsOften: [0.6, 1.3],   // shorter rests between hops at higher stages
  bunnyLeapReach: [0.35, 1.0],  // how high it can leap for food: share of the way up to the sun
  bunnyNotice:    [140, 400],   // how far left/right it spots food to leap at (pixels)
  bunnyAim:       [0.55, 0.97], // chance a hop heads toward the food (the rest are random)
};
const STAGE_UP_SOUND = "assets/sounds/melodic_win_1.mp3"; // Code.org category_achievements
const STAGE_BANNER_SECONDS = 2.2;

let stage = 1;
let stageBanner = null; // { stage, startFrame }

function pointsNow() { return scoreGetter ? Number(scoreGetter()) || 0 : 0; }
function stageFor(points) { return Math.min(MAX_STAGE, 1 + Math.floor(points / STAGE_POINTS)); }
// value of an effect at the current stage (straight line from stage 1 to MAX_STAGE)
function stageValue([first, last]) {
  const t = MAX_STAGE > 1 ? (stage - 1) / (MAX_STAGE - 1) : 1;
  return first + (last - first) * t;
}

function updateStage() {
  const now = stageFor(pointsNow());
  if (now > stage) {
    stage = now;
    stageBanner = { stage, startFrame: frame };
    const a = new Audio(STAGE_UP_SOUND); a.volume = 0.8; a.play().catch(() => {});
  }
  renderStageBadge();
}

// The cow may only fly up to a ceiling above the hills; above it, it glides back down.
function keepInFlyingBand(s) {
  const ceiling = Math.max(s.drawH / 2, NEAR_HILL_Y - stageValue(STAGE_EFFECTS.cowFlyHeight));
  if (s.y < ceiling) {
    s.y = Math.min(ceiling, s.y + 3);                           // drift down, no jumping
    if (s.direction > 0 && s.direction < 180) s.direction = 360 - s.direction; // was heading up: head down
  }
}

let lastStageText = "";
function renderStageBadge() {
  const el = document.getElementById("stage-badge");
  if (!el) return;
  const pts = pointsNow();
  const next = stage < MAX_STAGE ? stage * STAGE_POINTS : null;
  const text = "Stage " + stage + (next ? " \u00b7 " + (next - pts) + " to go" : " \u00b7 max!");
  if (text === lastStageText) return;
  lastStageText = text;
  el.querySelector(".num").textContent = stage;
  el.querySelector(".next").textContent = next ? (next - pts) + " to next" : "max!";
  const fill = el.querySelector(".fill");
  fill.style.width = (next ? ((pts - (stage - 1) * STAGE_POINTS) / STAGE_POINTS) * 100 : 100) + "%";
  el.title = next ? "Stage " + stage + ": " + (next - pts) + " more points to stage " + (stage + 1) : "Top stage!";
}

function drawStageBanner() {
  if (!stageBanner) return;
  const t = (frame - stageBanner.startFrame) / (STAGE_BANNER_SECONDS * FPS);
  if (t > 1) { stageBanner = null; return; }
  const pop = t < 0.15 ? 0.6 + (t / 0.15) * 0.5 : t < 0.25 ? 1.1 - ((t - 0.15) / 0.1) * 0.1 : 1; // pop in
  const alpha = t > 0.8 ? (1 - t) / 0.2 : 1;                                                       // fade out
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(STAGE_W / 2, STAGE_H * 0.4);
  ctx.scale(pop, pop);
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.font = "bold 54px Fredoka, 'Trebuchet MS', sans-serif";
  ctx.lineWidth = 10; ctx.strokeStyle = "#c24f08"; ctx.lineJoin = "round";
  const title = stageBanner.stage === MAX_STAGE ? "Top stage!" : "Stage " + stageBanner.stage + "!";
  ctx.strokeText(title, 0, 0);
  ctx.fillStyle = "#ffd23f"; ctx.fillText(title, 0, 0);
  ctx.font = "bold 20px Fredoka, 'Trebuchet MS', sans-serif";
  ctx.lineWidth = 6; ctx.strokeStyle = "rgba(0,0,0,0.45)";
  const sub = "The animals got faster!";
  ctx.strokeText(sub, 0, 44); ctx.fillStyle = "#ffffff"; ctx.fillText(sub, 0, 44);
  ctx.restore();
}

const drawOverlayBeforeStages = drawOverlay;
drawOverlay = function () {
  updateStage();
  drawOverlayBeforeStages();
  drawStageBanner();
};

// The cow mostly wanders at stage 1; at higher stages it notices food from further away
// and turns toward it more sharply, so it's less random and catches more.
function steerTowardFood(s) {
  const seek = stageValue(STAGE_EFFECTS.cowSeek);
  const noticeRadius = 80 + 900 * seek;          // pixels
  const maxTurn = 1 + 9 * seek;                  // degrees per frame
  const ceiling = NEAR_HILL_Y - stageValue(STAGE_EFFECTS.cowFlyHeight);
  let target = null, best = Infinity;
  for (const o of sprites) {
    if (!stealTargets().includes(o.animation) || o.y < ceiling - 30) continue; // can't fly up there yet
    const d = Math.hypot(o.x - s.x, o.y - s.y);
    if (d < best && d < noticeRadius) { best = d; target = o; }
  }
  if (!target) return;
  const want = (Math.atan2(-(target.y - s.y), target.x - s.x) * 180) / Math.PI; // 0 = right, 90 = up
  const diff = ((want - s.direction + 540) % 360) - 180;
  s.direction = (s.direction + Math.max(-maxTurn, Math.min(maxTurn, diff)) + 360) % 360;
}
