// Clicker Garden — ported from Sprite Lab.
// Each section below matches one block stack from the original project.

let counter;
let day_or_night;
let spaka_carrot; // not set in "when run" in the original, so it starts empty
let muuushy;      // how many secret mushrooms have appeared

// ===== when run =====
startGame(function whenRun() {
  counter = 0;
  showVariable("counter", () => counter, { x: 33, y: 15 });
  day_or_night = 1;
  muuushy = 0;
  makeNewSprite("sun", { x: 196, y: 46 });
  makeNumSprites(1, "purple bunny");
  addBehavior("purple bunny", "wandering");
  setBackgroundImage("blank_background_1");
  playSound("sound://category_background/fantasy.mp3");
});

// ===== carrots: worth 1 point =====
everyInterval(3, function () {
  destroyAll("carrot");
  makeNumSprites(1, "carrot");
});
whenSpriteClicked("carrot", function () {
  destroyAll("carrot");
  counter = counter + 1;
});

// ===== blueberries: worth 3 points =====
everyInterval(5, function () {
  destroyAll("blueberry_1");
  makeNumSprites(1, "blueberry_1");
});
whenSpriteClicked("blueberry_1", function () {
  destroyAll("blueberry_1");
  counter = counter + 3;
});

// ===== strawberries (hand-drawn "animation_1"): worth 5 points =====
everyInterval(7, function () {
  destroyAll("animation_1");
  makeNumSprites(1, "animation_1");
});
whenSpriteClicked("animation_1", function () {
  destroyAll("animation_1");
  counter = counter + 5;
});

// ===== day / night =====
// Every 10 seconds, swap between day (sun, 1) and night (moon, 0).
everyInterval(10, function () {
  if (day_or_night == 1) {
    destroyAll("sun");
    makeNewSprite("sticker_28_1", { x: 192, y: 43 });
    day_or_night = 0;
    spaka_carrot = 0;
  } else {
    destroyAll("carrot_copy_1");
    destroyAll("sticker_28_1");
    makeNewSprite("sun", { x: 198, y: 52 });
    day_or_night = 1;
  }
});

// ===== sparkle carrot ("carrot_copy_1"): rare, only at night, worth 12 =====
// Checked every 9 seconds (the day/night switch is every 10), so it pops up
// late in a night (10% chance) and is removed at sunrise.
everyInterval(9, function () {
  if (day_or_night == 0 && spaka_carrot == 0) {
    if (Math.random() * 100 < 10) {   // "with 10% chance"
      makeNumSprites(1, "carrot_copy_1");
      spaka_carrot = 1;
    }
  } else {
    if (spaka_carrot == 1) {
      destroyAll("carrot_copy_1");
    }
  }
});
whenSpriteClicked("carrot_copy_1", function () {
  destroyAll("carrot_copy_1");
  counter = counter + 12;
});

// ===== the bunny steals fruit =====
whenTouching("purple bunny", "carrot", function () {
  destroyAll("carrot");
  playSound("sound://category_whoosh/airy_whoosh.mp3");
  spriteSayTime("purple bunny", "Steal", 1);
});
whenTouching("purple bunny", "blueberry_1", function () {
  destroyAll("blueberry_1");
  playSound("sound://category_whoosh/airy_whoosh.mp3");
  spriteSayTime("purple bunny", "Steal", 1);
});

// ===== secret mushroom: up arrow, at most 5 per game, worth 20 =====
whenKeyPressed("up", function () {
  if (muuushy < 5) {
    makeNumSprites(1, "mushroom_red_1");
    muuushy = muuushy + 1;
  }
});
whenSpriteClicked("mushroom_red_1", function () {
  destroyAll("mushroom_red_1");
  counter = counter + 20;
});

// ===== functions defined in the original but never called =====
function carrot() {
  destroyAll("carrot");
  makeNumSprites(1, "carrot");
}
function apple() {
  destroyAll("apple");
  makeNumSprites(3, "apple");
}
