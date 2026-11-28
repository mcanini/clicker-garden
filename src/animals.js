// The animals that steal food: the flying cow and the hopping bunny.
//   - Cow: wanders through the air (like Sprite Lab's "wandering"), with flapping wings.
//     At higher skill levels it flies higher, faster, and steers toward food.
//   - Bunny: hops along the garden and leaps up to snatch food above it.
//     At higher skill levels it hops bigger and more often, aims better, and leaps higher
//     (all the way up to the sun at the top level).
// Both slow down at night, blink, look at the nearest food, and grin after a steal.
// In the team stages each one leaves the food its partner is going for alone.

const WING_PICTURE = "assets/wing.svg";
const WING_ROOT = { x: 12, y: 80 };   // where the wing joins the body, in wing.svg

class Animal extends Thing {
  constructor(species, x, y, partner = false) {
    super(ANIMALS[species].image, x, y);
    this.species = species;
    this.partner = partner;      // the second animal in the team stages
    this.direction = 0;          // degrees: 0 = right, 90 = up
    this.speed = ANIMAL_SPEED;
    this.hop = null;             // hopping state (bunny)
    this.target = null;          // the food it's going for
    this.alpha = 1;              // for the fade when the animal of the day changes
    this.flapT = Math.random() * Math.PI * 2;
    this.sayText = null; this.sayUntil = 0;
    this.face = { blinkStart: -99, nextBlink: 0, lookX: 0, lookY: 0, happyUntil: 0 };
  }

  get info() { return ANIMALS[this.species]; }
  canEat(type) { return this.info.eats.includes(type); }
  setSpecies(name) { this.species = name; this.picture = ANIMALS[name].image; this.hop = null; }
  nightFactor() { return 1 + (CONFIG.nightSpeed - 1) * Sky.nightAmount; }   // 1 by day, 0.4 at night

  // after a steal: say "Steal" and grin
  celebrate(frame) {
    this.sayText = "Steal";
    this.sayUntil = frame + CONFIG.saySeconds * CONFIG.fps;
    this.face.happyUntil = frame + CONFIG.happySeconds * CONFIG.fps;
  }

  // the nearest food this animal can eat that its partner isn't already after
  // (if the partner's food is the only one, it goes for that too)
  pickFood(game, scoreFn) {
    const claimed = game.partnerOf(this)?.target;
    let best = null, bestScore = Infinity;
    for (const f of game.foods) {
      if (!this.canEat(f.type)) continue;
      const score = scoreFn(f);
      if (score === null) continue;
      const total = score + (f === claimed ? 10000 : 0);
      if (total < bestScore) { bestScore = total; best = f; }
    }
    return best;
  }

  update(game) {
    if (this.info.movement === "fly") this.fly(game);
    else this.hopAround(game);
  }

  // ---------- cow: flying ----------
  fly(game) {
    this.hop = null;
    this.speed = ANIMAL_SPEED * this.nightFactor() * Stages.value("cowSpeed");
    // wander (like Sprite Lab's "wandering": now and then turn a little, bounce off the edges)
    if (randInt(1, 100) <= 20) this.direction += randInt(-25, 25);
    this.direction = ((this.direction % 360) + 360) % 360;
    const r = (this.direction * Math.PI) / 180;
    this.x += Math.cos(r) * this.speed;
    this.y -= Math.sin(r) * this.speed;
    if (this.left < 0 || this.right > game.width || this.top < 0 || this.bottom > game.height) {
      this.x = clamp(this.x, this.drawW / 2, game.width - this.drawW / 2);
      this.y = clamp(this.y, this.drawH / 2, game.height - this.drawH / 2);
      this.direction = (this.direction + randInt(135, 225)) % 360;
    }
    // only as high as its skill allows: above that it glides back down
    const ceiling = Math.max(this.drawH / 2, Sky.nearHillY - Stages.value("cowFlyHeight"));
    if (this.y < ceiling) {
      this.y = Math.min(ceiling, this.y + 3);
      if (this.direction > 0 && this.direction < 180) this.direction = 360 - this.direction;
    }
    // steer toward food: barely at level 1, homing in at the top level
    const seek = Stages.value("cowSeek");
    const notice = 80 + 900 * seek, maxTurn = 1 + 9 * seek;
    this.target = this.pickFood(game, (f) => {
      if (f.y < ceiling - 30) return null;                 // can't fly up there yet
      const d = Math.hypot(f.x - this.x, f.y - this.y);
      return d < notice ? d : null;
    });
    if (this.target) {
      const want = (Math.atan2(-(this.target.y - this.y), this.target.x - this.x) * 180) / Math.PI;
      const diff = ((want - this.direction + 540) % 360) - 180;
      this.direction = (this.direction + clamp(diff, -maxTurn, maxTurn) + 360) % 360;
    }
  }

  // ---------- bunny: hopping ----------
  feetRange(game) { return [Sky.groundY + 10, game.height - 6]; }
  centreForFeet(feetY) { return feetY - this.drawH / 2; }

  hopAround(game) {
    const slow = this.nightFactor();
    let h = this.hop;
    if (!h) {
      h = this.hop = { phase: "rest", t: 0, restFor: 0, sx: 1, sy: 1, shadowY: this.y, lift: 0 };
      const [lo, hi] = this.feetRange(game);
      if (this.bottom < lo) this.jumpTo(h, this.x, this.centreForFeet(rand(lo, hi)), 10, 0.6); // drop to the ground
    }
    h.t += 1 / CONFIG.fps;
    if (h.phase === "rest") {
      h.shadowY = this.y;
      const restFor = h.restFor / slow / Stages.value("bunnyHopsOften");
      const crouch = h.t > restFor - HOP.squash;
      h.sx = crouch ? 1.12 : 1; h.sy = crouch ? 0.86 : 1;
      if (h.t >= restFor) this.nextHop(game, h, slow);
    } else if (h.phase === "air") {
      const p = Math.min(1, h.t / h.duration);
      this.x = h.x0 + (h.x1 - h.x0) * p;
      const a = h.apexP, q = p < a ? (p - a) / a : (p - a) / (1 - a);
      h.lift = h.height * (1 - q * q);               // rises to its top at "apexP", then falls
      this.y = h.y0 + (h.y1 - h.y0) * p - h.lift;
      h.shadowY = h.g0 + (h.y1 - h.g0) * p;          // the shadow stays on the ground
      h.sx = 0.94; h.sy = 1.08;                      // stretched in the air
      if (p >= 1) { this.x = h.x1; this.y = h.y1; h.phase = "land"; h.t = 0; h.lift = 0; }
    } else {                                         // landing squash
      h.sx = 1.14; h.sy = 0.84;
      if (h.t >= HOP.squash) { h.phase = "rest"; h.t = 0; h.restFor = rand(...HOP.rest); h.sx = 1; h.sy = 1; }
    }
  }

  jumpTo(h, x1, y1, height, duration, apexP = 0.5) {
    h.x0 = this.x; h.y0 = this.y;
    h.x1 = clamp(x1, this.drawW / 2, CONFIG.width - this.drawW / 2);
    h.y1 = y1;
    h.g0 = this.bottom >= Sky.groundY + 9 ? this.y : y1;   // shadow starts on the ground
    h.height = height; h.duration = duration; h.apexP = apexP;
    h.phase = "air"; h.t = 0;
  }

  nextHop(game, h, slow) {
    const airTime = (height) => 0.3 + Math.sqrt(Math.max(0, height)) / 22;
    const [lo, hi] = this.feetRange(game);
    const feet = clamp(this.bottom, lo, hi);
    const groundY = this.centreForFeet(feet);
    const reach = Stages.value("bunnyLeapReach") * (groundY - HOP.sunY) * slow;
    const notice = Stages.value("bunnyNotice");

    // 1) food within reach above? leap so the top of the arc is right at it
    const snack = this.pickFood(game, (f) => {
      const dx = Math.abs(f.x - this.x), up = groundY - f.y;
      return dx < notice && up > -20 && up < reach ? dx + up : null;
    });
    this.target = snack;
    if (snack) {
      const dx = snack.x - this.x;
      const room = dx >= 0 ? game.width - this.drawW / 2 - snack.x : snack.x - this.drawW / 2;
      const after = Math.max(Math.abs(dx) * 0.3, Math.min(Math.abs(dx) * 0.8, room)) || 1;
      const p = Math.abs(dx) < 1 ? 0.5 : Math.abs(dx) / (Math.abs(dx) + after);   // when it passes the food
      const height = Math.max(20, groundY - snack.y + 6);
      this.jumpTo(h, snack.x + Math.sign(dx || 1) * after, groundY, height, airTime(height), p);
      return;
    }

    // 2) otherwise hop along the ground; at higher levels it heads for food more often
    //    and stops right under it, ready to leap
    const aimAt = this.pickFood(game, (f) => Math.abs(f.x - this.x));
    if (aimAt) this.target = aimAt;
    const aiming = aimAt && Math.random() < Stages.value("bunnyAim");
    let dir = aiming ? Math.sign(aimAt.x - this.x) || 1 : (Math.random() < 0.5 ? -1 : 1);
    if (this.x < this.drawW) dir = 1;
    if (this.x > game.width - this.drawW) dir = -1;
    const size = Stages.value("bunnyHopSize");
    let dist = rand(...HOP.distance) * (0.5 + 0.5 * slow) * size;
    if (aiming) dist = Math.min(dist, Math.abs(aimAt.x - this.x));
    const newFeet = clamp(feet + rand(-14, 14), lo, hi);
    const height = rand(...HOP.height) * (0.6 + 0.4 * slow) * size;
    this.jumpTo(h, this.x + dir * dist, this.centreForFeet(newFeet), height, airTime(height));
  }

  // ---------- drawing ----------
  draw(ctx, game) {
    ctx.save();
    ctx.globalAlpha = this.alpha;
    if (this.info.movement === "fly") {
      // flaps slow down at night too; the body lifts a little on each flap (drawing only)
      this.flapT += (WINGS.flapsPerSecond * this.nightFactor() * Math.PI * 2) / CONFIG.fps;
      const flap = ((15 + 30 * Math.sin(this.flapT)) * Math.PI) / 180;
      const y = this.y - Math.sin(this.flapT) * 3;
      this.drawWing(ctx, -1, flap, y);
      this.drawWing(ctx, 1, flap, y);
      this.drawPicture(ctx, { y });
      this.drawFace(ctx, game, y);
    } else {
      const h = this.hop;
      if (h) this.drawShadow(ctx, h);
      if (h) {  // squash & stretch around the feet
        ctx.translate(this.x, this.bottom); ctx.scale(h.sx, h.sy); ctx.translate(-this.x, -this.bottom);
      }
      this.drawPicture(ctx);
      this.drawFace(ctx, game, this.y);
    }
    ctx.restore();
  }

  drawWing(ctx, side, flap, y) {
    const img = Assets.image(WING_PICTURE);
    if (!img.complete || !img.width) return;
    const w = this.drawW * 0.75, h = w * (img.height / img.width);
    ctx.save();
    ctx.translate(this.x + side * this.drawW * 0.3, y - this.drawH * 0.08);   // shoulders
    ctx.scale(side, 1);                                                       // left wing = mirrored right wing
    ctx.rotate(-flap);
    ctx.drawImage(img, -WING_ROOT.x * (w / img.width), -WING_ROOT.y * (h / img.height), w, h);
    ctx.restore();
  }

  drawShadow(ctx, h) {
    const k = Math.max(0.4, 1 - (h.lift || 0) / 80);   // smaller and fainter the higher it jumps
    ctx.save();
    ctx.globalAlpha *= 0.25 * k;
    ctx.fillStyle = "#000";
    ctx.beginPath();
    ctx.ellipse(this.x, h.shadowY + this.drawH / 2 - 2, this.drawW * 0.38 * k, this.drawW * 0.1 * k, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // ---------- faces ----------
  // blink, look at the nearest food, grin after a steal, sleepy at night
  faceNow(game) {
    const f = this.face, fps = CONFIG.fps, frame = game.frame;
    if (frame >= f.nextBlink) { f.blinkStart = frame; f.nextBlink = frame + rand(2, 5) * fps; }
    const bt = (frame - f.blinkStart) / (0.24 * fps);
    const open = (bt < 1 ? Math.abs(1 - 2 * bt) : 1) * (1 - 0.5 * Sky.nightAmount);
    let tx = 0, ty = 0, best = Infinity;
    for (const o of game.foods) {
      const dx = o.x - this.x, dy = o.y - this.y, d = Math.hypot(dx, dy);
      if (d < best && d > 1) { best = d; tx = dx / d; ty = dy / d; }
    }
    f.lookX += (tx - f.lookX) * 0.15;
    f.lookY += (ty - f.lookY) * 0.15;
    return { open: Math.max(0, open), happy: frame < f.happyUntil };
  }

  drawFace(ctx, game, y) {
    const img = this.img;
    if (!img.width) return;
    const st = this.faceNow(game), k = this.drawW / img.width;
    ctx.save();
    ctx.translate(this.x - this.drawW / 2, y - this.drawH / 2);
    ctx.scale(k, k);                 // draw in the picture's own pixels
    if (this.species === "cow") drawCowFace(ctx, this.face, st);
    else drawBunnyFace(ctx, this.face, st);
    ctx.restore();
  }
}

function drawCowFace(ctx, f, st) {
  const INK = "#1a1a1a";
  // eye centre, and where the pupil sits when looking straight (keeps the googly look)
  const eyes = [{ x: 100, y: 82, px: 7, py: 8 }, { x: 163, y: 82, px: -6, py: 6 }];
  for (const e of eyes) {
    ctx.save();
    ctx.beginPath(); ctx.arc(e.x, e.y, 26, 0, Math.PI * 2);
    ctx.fillStyle = "#ffffff"; ctx.fill();
    ctx.clip();
    if (st.happy) {                  // eye squeezed shut in a happy arc
      ctx.beginPath(); ctx.moveTo(e.x - 15, e.y + 6); ctx.quadraticCurveTo(e.x, e.y - 12, e.x + 15, e.y + 6);
      ctx.strokeStyle = INK; ctx.lineWidth = 5; ctx.lineCap = "round"; ctx.stroke();
    } else {
      const px = e.x + e.px * 0.6 + f.lookX * 9, py = e.y + e.py * 0.6 + f.lookY * 9;
      ctx.beginPath(); ctx.arc(px, py, 8.5, 0, Math.PI * 2); ctx.fillStyle = INK; ctx.fill();
      if (st.open < 1) {             // eyelid coming down (blink / sleepy)
        const lidY = e.y - 26 + 52 * (1 - st.open);
        ctx.fillStyle = "#ffffff"; ctx.fillRect(e.x - 30, e.y - 30, 60, lidY - (e.y - 30));
        ctx.beginPath(); ctx.moveTo(e.x - 30, lidY); ctx.lineTo(e.x + 30, lidY);
        ctx.strokeStyle = INK; ctx.lineWidth = 4.5; ctx.stroke();
      }
    }
    ctx.restore();
    ctx.beginPath(); ctx.arc(e.x, e.y, 26, 0, Math.PI * 2);
    ctx.strokeStyle = INK; ctx.lineWidth = 5; ctx.stroke();
  }
}

function drawBunnyFace(ctx, f, st) {
  const INK = "#4a2269", BLUSH = "#c27ceb", BODY = "#b46ae2";
  for (const e of [{ x: 52, y: 109, side: -1 }, { x: 100, y: 109, side: 1 }]) {
    ctx.beginPath(); ctx.arc(e.x, e.y, 14, 0, Math.PI * 2); ctx.fillStyle = BLUSH; ctx.fill(); // cover the picture's eye
    if (st.happy) {
      ctx.beginPath(); ctx.moveTo(e.x - 10, e.y + 3); ctx.quadraticCurveTo(e.x, e.y - 8, e.x + 10, e.y + 3);
      ctx.strokeStyle = INK; ctx.lineWidth = 3.5; ctx.lineCap = "round"; ctx.stroke();
      continue;
    }
    // half-moon eye: flat lid slanting down toward the middle (right eye is mirrored)
    ctx.save();
    ctx.translate(e.x + f.lookX * 3, 103 + f.lookY * 2);
    ctx.scale(e.side < 0 ? 1 : -1, Math.max(0.08, st.open));
    ctx.beginPath();
    ctx.moveTo(-11, -1); ctx.lineTo(11, 2);
    ctx.bezierCurveTo(10, 10, 5, 14, -1, 13);
    ctx.bezierCurveTo(-7, 12, -11, 7, -11, -1);
    ctx.closePath(); ctx.fillStyle = INK; ctx.fill();
    ctx.restore();
  }
  if (st.happy) {                    // open grin instead of the small smile
    ctx.beginPath(); ctx.ellipse(76, 124, 9, 6, 0, 0, Math.PI * 2); ctx.fillStyle = BODY; ctx.fill();
    ctx.beginPath();
    ctx.moveTo(68, 119); ctx.quadraticCurveTo(76, 121, 84, 119);
    ctx.quadraticCurveTo(83, 131, 76, 132); ctx.quadraticCurveTo(69, 131, 68, 119);
    ctx.closePath(); ctx.fillStyle = INK; ctx.fill();
    ctx.beginPath(); ctx.ellipse(76, 129, 4, 2.5, 0, 0, Math.PI * 2); ctx.fillStyle = "#ff8fc8"; ctx.fill();
  }
}
