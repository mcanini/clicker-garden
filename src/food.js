// Food: one piece of food in the garden, with its own lifetime. It pops in, gently
// bobs and rocks, and wilts away at the end of its time (drawing only; taps and
// steals use its real position).

class Food extends Thing {
  constructor(type, x, y, frame) {
    super(FOODS[type].image, x, y);
    this.type = type;
    this.born = frame;
    this.expires = FOODS[type].lasts ? frame + FOODS[type].lasts * CONFIG.fps : Infinity;
    this.bobPhase = Math.random() * Math.PI * 2;   // each piece moves at its own pace
    this.bobSpeed = 0.85 + Math.random() * 0.3;
  }
  get info() { return FOODS[this.type]; }
  expired(frame) { return frame >= this.expires; }

  draw(ctx, frame) {
    const extra = this.info.bob || {};
    const fps = CONFIG.fps;
    const t = (frame / fps) * ((Math.PI * 2) / FOOD_BOB.seconds) * this.bobSpeed + this.bobPhase;
    // pop in with a little overshoot, wilt (shrink and fade) at the end of its life
    const age = Math.min(1, (frame - this.born) / (FOOD_POP_SECONDS * fps)) - 1;
    const pop = 1 + 2.7 * age ** 3 + 1.7 * age ** 2;              // grows to ~110%, settles at 100%
    const left = (this.expires - frame) / (FOOD_WILT_SECONDS * fps);
    const wilt = left >= 1 ? 1 : Math.max(0, left);
    ctx.save();
    ctx.globalAlpha *= wilt;
    this.drawPicture(ctx, {
      y: this.y - FOOD_BOB.height * (0.5 - 0.5 * Math.cos(t)),   // up and back down
      rotation: (extra.rock || FOOD_BOB.rock) * Math.sin(t),       // side to side
      scale: (1 + (extra.pulse || 0) * Math.sin(t * 2)) * Math.max(0.05, Math.min(pop, 0.6 + 0.4 * wilt)), // pulse, pop, wilt
    });
    ctx.restore();
  }
}
