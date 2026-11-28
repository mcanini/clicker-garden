// Pictures, and the shared base for everything drawn from a picture (food and animals).

const Assets = (() => {
  const images = {};
  function image(path) {
    if (!images[path]) { const img = new Image(); img.src = path; images[path] = img; }
    return images[path];
  }
  function loadAll(paths) {
    return Promise.all(paths.map((p) => new Promise((done) => {
      const img = image(p);
      if (img.complete && img.naturalWidth) return done();
      img.addEventListener("load", done);
      img.addEventListener("error", () => { console.warn("Missing picture", p); done(); });
    })));
  }
  return { image, loadAll };
})();

// small helpers used everywhere
const rand = (a, b) => a + Math.random() * (b - a);
const randInt = (a, b) => Math.floor(Math.random() * (b - a + 1)) + a;
const pick = (list) => list[Math.floor(Math.random() * list.length)];
const clamp = (v, lo, hi) => Math.min(Math.max(v, lo), hi);

class Thing {
  constructor(picture, x, y) {
    this.picture = picture;  // image file
    this.x = x;              // centre
    this.y = y;
    this.size = 100;         // the picture's longest side, in pixels
  }
  get img() { return Assets.image(this.picture); }
  get drawW() { const i = this.img; return i && i.width ? (i.width / Math.max(i.width, i.height)) * this.size : this.size; }
  get drawH() { const i = this.img; return i && i.width ? (i.height / Math.max(i.width, i.height)) * this.size : this.size; }
  get left() { return this.x - this.drawW / 2; }
  get right() { return this.x + this.drawW / 2; }
  get top() { return this.y - this.drawH / 2; }
  get bottom() { return this.y + this.drawH / 2; }

  // for taps: the whole picture frame counts (forgiving for small fingers)
  contains(px, py) {
    return Math.abs(px - this.x) <= this.drawW / 2 && Math.abs(py - this.y) <= this.drawH / 2;
  }

  // the picture's hit shape (circles) in stage pixels, or null if it has none
  hitCircles() {
    const shape = HIT_SHAPES[this.picture.split("/").pop()];
    const img = this.img;
    if (!shape || !img || !img.width) return null;
    const k = this.drawW / img.width;
    return shape.map(([x, y, r]) => ({ x: this.left + x * k, y: this.top + y * k, r: r * k }));
  }

  // really touching: frames overlap AND the hit shapes overlap
  touches(o) {
    if (!(this.left < o.right && this.right > o.left && this.top < o.bottom && this.bottom > o.top)) return false;
    const a = this.hitCircles(), b = o.hitCircles();
    if (!a || !b) return true;
    return a.some((c) => b.some((d) => (c.x - d.x) ** 2 + (c.y - d.y) ** 2 < (c.r + d.r) ** 2));
  }

  drawPicture(ctx, { x = this.x, y = this.y, rotation = 0, scale = 1 } = {}) {
    const img = this.img;
    if (!img || !img.complete) return;
    const w = this.drawW * scale, h = this.drawH * scale;
    ctx.save();
    ctx.translate(x, y);
    if (rotation) ctx.rotate((rotation * Math.PI) / 180);
    ctx.drawImage(img, -w / 2, -h / 2, w, h);
    ctx.restore();
  }
}
