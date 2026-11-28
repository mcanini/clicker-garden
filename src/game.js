// The game rules: food appearing, day and night, the animal of the day, stealing,
// collecting, stages, the secret mushroom, and how the game is won or lost:
//   - lost: the animals steal GOAL.maxStolen foods in total
//   - won: the player collects GOAL.finalFoods foods during stage 10

const Game = (() => {
  const state = {
    width: 0, height: 0,
    frame: 0,
    points: 0,
    foods: [],
    animals: [],                 // the animal of the day; from stage 6 also its partner
    picked: new Map(),           // food type -> { count, points } collected by the player
    stolen: new Map(),           // animal -> Map(food type -> count)
    night: false,
    sparkleTonight: false,       // a sparkle carrot already appeared this night
    mushroomsMade: 0,
    swap: null,                  // { to, start } while the animal of the day changes
    timers: [],
    startFrame: 0,               // when this game began (the frame counter keeps going across restarts)
    stageFrames: [],             // when each stage was reached
    finalFoods: 0,               // foods collected during the last stage
    streak: 0, bestStreak: 0,    // foods collected in a row without a steal
    over: null,                  // { won, frame } once the game has ended
  };

  function init(width, height) {
    state.width = width; state.height = height;
    Sky.init(width, height);
  }

  // run fn every few seconds of game time
  function every(seconds, fn) {
    const frames = Math.round(seconds * CONFIG.fps);
    state.timers.push({ frames, next: state.frame + frames, fn });
  }

  function randomSpot() {
    const m = CONFIG.spawnMargin;
    return { x: randInt(m, state.width - m), y: randInt(m, state.height - m) };
  }
  function spawn(type) {
    const p = randomSpot();
    const food = new Food(type, p.x, p.y, state.frame);
    state.foods.push(food);
    return food;
  }
  function removeFood(food) { state.foods = state.foods.filter((f) => f !== food); }
  function removeAll(type) { state.foods = state.foods.filter((f) => f.type !== type); }

  function start() {
    Sky.showSun(SKY.firstSun);
    begin();
  }

  function begin() {
    state.startFrame = state.frame;
    state.stageFrames = [state.frame];
    const p = randomSpot();
    state.animals.push(new Animal(pick(Object.keys(ANIMALS)), p.x, p.y));
    // regular food: a new piece every few seconds (each one has its own lifetime)
    for (const type in FOODS) if (FOODS[type].every) every(FOODS[type].every, () => spawn(type));
    every(CONFIG.dayNightSeconds, toggleDayNight);
    every(FOODS.sparkleCarrot.checkEvery, sparkleCheck);
  }

  function toggleDayNight() {
    if (!state.night) {
      state.night = true;
      state.sparkleTonight = false;
      Sky.showMoon(SKY.moon);
    } else {
      state.night = false;
      removeAll("sparkleCarrot");              // the sparkle carrot only lasts the night
      Sky.showSun(SKY.sun);
      newDay();
    }
  }

  // rare night-time sparkle carrot: at most one per night
  function sparkleCheck() {
    if (state.night && !state.sparkleTonight && Math.random() < FOODS.sparkleCarrot.chance) {
      spawn("sparkleCarrot");
      state.sparkleTonight = true;
    }
  }

  // stages 1-5: each sunrise the animal of the day may change (with a quick fade)
  function newDay() {
    if (Stages.team()) return;
    const next = pick(Object.keys(ANIMALS));
    if (next !== state.animals[0].species) state.swap = { to: next, start: state.frame };
  }

  function updateSwap() {
    if (!state.swap) return;
    const main = state.animals[0];
    const p = (state.frame - state.swap.start) / (CONFIG.animalSwapSeconds * CONFIG.fps);
    main.alpha = Math.min(1, Math.abs(1 - 2 * p));        // fade out, change, fade in
    if (p >= 0.5 && main.species !== state.swap.to) main.setSpecies(state.swap.to);
    if (p >= 1) { state.swap = null; main.alpha = 1; }
  }

  // stages 6-10: the other animal joins
  function ensurePartner() {
    if (!Stages.team() || state.animals.length > 1) return;
    if (state.swap) {                      // finish a swap in progress first, so the two differ
      state.animals[0].setSpecies(state.swap.to);
      state.animals[0].alpha = 1;
      state.swap = null;
    }
    const other = Object.keys(ANIMALS).find((n) => n !== state.animals[0].species);
    const y = ANIMALS[other].movement === "hop" ? state.height - 80 : 200;
    state.animals.push(new Animal(other, randInt(60, state.width - 60), y, true));
  }

  function partnerOf(animal) { return state.animals.find((a) => a !== animal) || null; }

  // a new game from stage 1 (the sky carries on; if it's night, the sun comes back up)
  function restart() {
    Object.assign(state, {
      points: 0, foods: [], animals: [], night: false, sparkleTonight: false, mushroomsMade: 0,
      swap: null, timers: [], finalFoods: 0, streak: 0, bestStreak: 0, over: null,
    });
    state.picked.clear(); state.stolen.clear();
    if (Sky.isNight) Sky.showSun(SKY.sun);
    Stages.current = 1;
    Hud.reset();
    begin();
  }

  function totalStolen() {
    let n = 0;
    for (const foods of state.stolen.values()) for (const c of foods.values()) n += c;
    return n;
  }

  function end(won) {
    state.over = { won, frame: state.frame };
    state.foods = [];
    if (won) Sound.play(SOUNDS.win, 0.9);
    Hud.showEnd(api);
  }

  // ---------- each frame ----------
  function tick() {
    if (state.over) return;                                // game over: everything stands still
    state.frame++;
    for (const t of state.timers) if (state.frame >= t.next) { t.next += t.frames; t.fn(); }
    state.foods = state.foods.filter((f) => !f.expired(state.frame));   // food whose time is up wilts away
    Sky.update(state.frame);
    if (Stages.update(state.points)) {
      state.stageFrames[Stages.current - 1] = state.frame;
      Hud.showBanner(Stages.current, state.frame);
      Sound.play(SOUNDS.stageUp, 0.8);
    }
    updateSwap();
    ensurePartner();
    for (const a of state.animals) a.update(api);
    for (const a of state.animals) {                       // steals: only when really touching
      for (const f of [...state.foods]) if (!state.over && a.canEat(f.type) && state.foods.includes(f) && a.touches(f)) steal(a, f);
    }
  }

  function steal(animal, food) {
    removeFood(food);
    const foods = state.stolen.get(animal.species) || new Map();
    foods.set(food.type, (foods.get(food.type) || 0) + 1);
    state.stolen.set(animal.species, foods);
    Hud.bumpThief(animal.species);
    Sound.play(animal.info.stealSound);
    animal.celebrate(state.frame);
    state.streak = 0;
    if (totalStolen() >= GOAL.maxStolen) end(false);
  }

  // the player taps at (x, y): collect the top-most food there (animals don't block it)
  function click(x, y) {
    if (state.over) return;
    for (let i = state.foods.length - 1; i >= 0; i--) {
      const food = state.foods[i];
      if (food.contains(x, y)) { collect(food); return; }
    }
  }

  function collect(food) {
    removeFood(food);
    const info = food.info;
    state.points += info.points;
    const p = state.picked.get(food.type) || { count: 0, points: 0 };
    p.count++; p.points += info.points;
    state.picked.set(food.type, p);
    Hud.addPopup("+" + info.points, info.color, food.x, food.y, state.frame);
    Sound.play(info.rare ? SOUNDS.rareCollect : SOUNDS.collect);
    state.streak++;
    state.bestStreak = Math.max(state.bestStreak, state.streak);
    if (Stages.current === STAGES.max && ++state.finalFoods >= GOAL.finalFoods) end(true);
  }

  function secretMushroom() {
    if (state.over || state.mushroomsMade >= FOODS.mushroom.maxPerGame) return;
    spawn("mushroom");
    state.mushroomsMade++;
  }

  // ---------- drawing ----------
  function draw(ctx) {
    Sky.draw(ctx);
    for (const a of state.animals) a.draw(ctx, api);
    for (const f of state.foods) f.draw(ctx, state.frame);
    Hud.draw(ctx, api);
    if (location.hash.includes("hitboxes")) drawHitboxes(ctx);
  }

  function drawHitboxes(ctx) {
    ctx.save();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = "rgba(255,0,80,0.9)";
    for (const t of [...state.animals, ...state.foods]) {
      for (const c of t.hitCircles() || []) { ctx.beginPath(); ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2); ctx.stroke(); }
    }
    ctx.restore();
  }

  const api = {
    init, start, restart, tick, draw, click, secretMushroom, partnerOf, spawn, totalStolen, state,
    get frame() { return state.frame; },
    get foods() { return state.foods; },
    get width() { return state.width; },
    get height() { return state.height; },
  };
  return api;
})();
