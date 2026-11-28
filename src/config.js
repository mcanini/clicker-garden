// Clicker Garden settings: every number worth tweaking lives here.

const CONFIG = {
  width: 400,               // play area width; the height follows the screen (phone-shaped)
  fps: 30,
  dayNightSeconds: 10,      // how long a day (and a night) lasts
  skyFadeSeconds: 4,        // dawn/dusk colour change; also how long the sun/moon take to rise or set
  animalSwapSeconds: 1,     // fade when the animal of the day changes at sunrise
  happySeconds: 1.2,        // happy face after a steal
  saySeconds: 1,            // "Steal" speech bubble
  spawnMargin: 50,          // food appears at least this far from the edges
  nightSpeed: 0.4,          // animals move at 40% speed at night
};

// Food: each piece is its own item. A new one appears every `every` seconds at a random
// spot and stays for `lasts` seconds (then wilts away), unless it's tapped or stolen first.
// When `lasts` is longer than `every`, two of the same food can be out at once.
const FOODS = {
  carrot:        { image: "assets/carrot.svg",         points: 1,  every: 3, lasts: 4.5, label: "Carrot",     color: "#f08a24" },
  blueberry:     { image: "assets/blueberry.svg",      points: 3,  every: 5, lasts: 6,   label: "Blueberry",  color: "#6a5acd" },
  strawberry:    { image: "assets/strawberry.svg",     points: 5,  every: 7, lasts: 7,   label: "Strawberry", color: "#e63946" },
  // rare: only at night (lasts until sunrise); checked every 9 seconds, at most one per night
  sparkleCarrot: { image: "assets/sparkle_carrot.svg", points: 12, checkEvery: 9, chance: 0.10,
                   label: "Sparkle carrot", color: "#a45cff", rare: true, bob: { pulse: 0.06 } },
  // secret: tap the sun 4 times, pause, 4 times (or press the up arrow); at most 5 per game;
  // stays until tapped
  mushroom:      { image: "assets/mushroom.svg",       points: 20, maxPerGame: 5,
                   label: "Secret mushroom", color: "#e8622a", rare: true, bob: { rock: 12, pulse: 0.03 } },
};

// The animals: what they can eat, the sound they make when they steal, and how they move.
const ANIMALS = {
  cow:   { image: "assets/cow.svg",   movement: "fly", eats: ["carrot", "blueberry"],
           stealSound: "assets/sounds/moo.mp3" },
  bunny: { image: "assets/bunny.svg", movement: "hop", eats: ["carrot", "blueberry", "strawberry", "sparkleCarrot"],
           stealSound: "assets/sounds/boing_1.mp3" },
};
const ANIMAL_SPEED = 5;     // pixels per frame at full speed (stages scale this)

// Stages: every 100 points is the next stage. Stages 1-5 have one animal (the "animal of
// the day"); in stages 6-10 both animals team up and their skill starts again from level 1.
// Each effect goes from its level-1 value to its level-5 value.
const STAGES = {
  pointsPerStage: 100,
  max: 10,
  levels: 5,
  effects: {
    cowSpeed:       [0.6, 1.1],   // times ANIMAL_SPEED
    cowFlyHeight:   [150, 9999],  // how far above the hills the cow may fly (pixels; big = whole sky)
    cowSeek:        [0.1, 0.75],  // how much the cow steers toward food (0 = just wanders)
    bunnyHopSize:   [1.0, 2.0],   // times the normal hop height and length
    bunnyHopsOften: [0.6, 1.3],   // shorter rests between hops
    bunnyLeapReach: [0.35, 1.0],  // how high it can leap for food: share of the way up to the sun
    bunnyNotice:    [140, 400],   // how far left/right it spots food to leap at (pixels)
    bunnyAim:       [0.55, 0.97], // chance a hop heads toward food (the rest are random)
  },
};

// How the game ends
//   - The player loses if the animals steal GOAL.maxStolen foods in total before stage 10 is cleared.
//   - Stage 10 has no "next stage": it's cleared (and the game won) by collecting GOAL.finalFoods
//     foods during it. That number is calibrated to the earlier stages: each one takes
//     STAGES.pointsPerStage points, and an average food is worth about 2.4 points (each food's
//     points, weighted by how often it appears), so 100 points is about 41 foods.
const GOAL = {
  maxStolen: 150,
  finalFoods: (() => {
    const regular = Object.values(FOODS).filter((f) => f.every);
    const perSecond = (key) => regular.reduce((sum, f) => sum + (key ? f[key] : 1) / f.every, 0);
    const averagePoints = perSecond("points") / perSecond();
    return Math.round(STAGES.pointsPerStage / averagePoints);
  })(),
};

// Bunny hops
const HOP = {
  height: [30, 48],     // normal hop height at level 1 (pixels)
  distance: [45, 95],   // normal hop length at level 1
  rest: [0.3, 0.9],     // pause between hops (seconds)
  sunY: 40,             // a full-strength leap reaches this high
  squash: 0.12,         // crouch before takeoff and after landing (seconds)
};

const WINGS = { flapsPerSecond: 2 };

// Food gently bobs and rocks (drawing only); it pops in when it appears and wilts away when it's gone
const FOOD_BOB = { seconds: 3.2, height: 7, rock: 8 };
const FOOD_POP_SECONDS = 0.25;
const FOOD_WILT_SECONDS = 0.5;

// Sun and moon: where they rest in the sky
const SKY = {
  firstSun: { x: 196, y: 46 },
  sun:      { x: 198, y: 52 },
  moon:     { x: 192, y: 43 },
  sunSpinSeconds: 40,   // one full turn of the sun's rays
};

const SOUNDS = {
  collect:     "assets/sounds/vibrant_game_collect_jewel_2_mid.mp3",
  rareCollect: "assets/sounds/vibrant_game_positive_sweep_bling.mp3",
  stageUp:     "assets/sounds/melodic_win_1.mp3",
  win:         "assets/sounds/melodic_win_1.mp3",
  music:       "assets/sounds/fantasy.mp3",
  musicVolume: 0.35,
  effectsVolume: 0.7,
};

// Secret mushroom: taps on the sun
const SECRET = { tapsPerGroup: 4, quickTapMaxMs: 400, pauseMinMs: 550, pauseMaxMs: 1600 };

// Hit shapes: a few circles per picture ([x, y, radius] in the picture's own pixels).
// Animals steal only when these overlap (not just the picture frames).
// Add "#hitboxes" to the page address to see them.
const HIT_SHAPES = {
  "carrot.svg":         [[112, 112, 53], [142, 147, 51], [171, 182, 44], [201, 218, 32], [230, 253, 17], [249, 275, 6], [79, 72, 34], [67, 94, 26], [102, 65, 26]],
  "sparkle_carrot.svg": [[110, 100, 53], [140, 135, 51], [169, 170, 44], [199, 206, 32], [228, 241, 17], [247, 263, 6], [77, 60, 34], [65, 82, 26], [100, 53, 26]],
  "strawberry.svg":     [[95, 190, 68], [245, 190, 68], [170, 200, 90], [170, 280, 85], [170, 345, 45], [170, 112, 40]],
  "blueberry.svg":      [[94, 92, 90], [232, 126, 90], [118, 228, 90], [280, 259, 40], [335, 281, 30], [188, 300, 42], [186, 360, 26]],
  "mushroom.svg":       [[34, 52, 26], [60, 36, 32], [86, 52, 26], [60, 58, 30], [60, 98, 24]],
  "cow.svg":            [[132, 90, 85], [132, 178, 100], [45, 196, 46], [220, 196, 46], [28, 62, 26], [237, 62, 26], [84, 272, 32], [181, 272, 32]],
  "bunny.svg":          [[76, 118, 60], [76, 146, 46], [50, 168, 22], [102, 168, 22], [52, 25, 12], [58, 55, 12], [100, 25, 12], [94, 55, 12]],
};
