// Food: a piece of food in the garden. It gently bobs and rocks (drawing only;
// taps and steals use its real position).

class Food extends Thing {
  constructor(type, x, y) {
    super(FOODS[type].image, x, y);
    this.type = type;
    this.bobPhase = Math.random() * Math.PI * 2;   // each piece moves at its own pace
    this.bobSpeed = 0.85 + Math.random() * 0.3;
  }
  get info() { return FOODS[this.type]; }

  draw(ctx, frame) {
    const extra = this.info.bob || {};
    const t = (frame / CONFIG.fps) * ((Math.PI * 2) / FOOD_BOB.seconds) * this.bobSpeed + this.bobPhase;
    this.drawPicture(ctx, {
      y: this.y - FOOD_BOB.height * (0.5 - 0.5 * Math.cos(t)),   // up and back down
      rotation: (extra.rock || FOOD_BOB.rock) * Math.sin(t),       // side to side
      scale: 1 + (extra.pulse || 0) * Math.sin(t * 2),            // rare finds gently pulse
    });
  }
}
