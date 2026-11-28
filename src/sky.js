// The sky and garden scenery: colours that fade through dusk and dawn, stars, hills,
// and the sun and moon rising and setting along an arc, each with an animated face.

const Sky = (() => {
  const PALETTES = {
    day:   { skyTop: "#5fb4f0", skyBottom: "#cdeeff", hillFar: "#8fcf7a", hillNear: "#5fb35a", grass: "#4ea24a", glow: "#fff6c8", glowAlpha: 0.0,  stars: 0 },
    dusk:  { skyTop: "#4a3f8f", skyBottom: "#ff9a5c", hillFar: "#7c7a6a", hillNear: "#57704a", grass: "#46663e", glow: "#ffb070", glowAlpha: 0.55, stars: 0.15 },
    night: { skyTop: "#0b1033", skyBottom: "#2a3470", hillFar: "#2c3d52", hillNear: "#1f3a33", grass: "#1b3a2c", glow: "#9fb4ff", glowAlpha: 0.0,  stars: 1 },
    dawn:  { skyTop: "#6f7fd0", skyBottom: "#ffc2a8", hillFar: "#8a9a86", hillNear: "#61845a", grass: "#538049", glow: "#ffd0b0", glowAlpha: 0.5,  stars: 0.1 },
  };
  const SUN_PICTURE = "assets/sun.svg", MOON_PICTURE = "assets/moon.svg";
  const BODY_SIZE = 100;          // drawn size of the sun and moon
  const ARC_RADIUS_X = 270;

  let W, H, groundY, nearHillY, farHillY, stars;
  let frame = 0;
  let mode = "day", transition = null, palette = PALETTES.day, nightAmount = 0;
  let bodies = [];                // { kind: "sun"|"moon", hx, hy, phase: "up"|"down", start, fromAngle }
  let sunOnScreen = null;         // where the sun was drawn: { x, y, r }
  const peeks = { sun: { start: -999, next: 4 * CONFIG.fps }, moon: { start: -999, next: 6 * CONFIG.fps } };

  function init(width, height) {
    W = width; H = height;
    groundY = H - 110;            // top of the garden rows
    nearHillY = groundY - 40;
    farHillY = groundY - 80;
    stars = Array.from({ length: Math.round(H / 6) }, (_, i) => {
      const r = (n) => ((Math.sin(i * 12.9898 + n * 78.233) * 43758.5453) % 1 + 1) % 1; // same stars every time
      return { x: r(1) * W, y: r(2) * (farHillY - 20), size: 0.6 + r(3) * 1.4, twinkle: r(4) * Math.PI * 2 };
    });
  }

  // ---------- colours ----------
  const hexToRgb = (h) => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
  function mixColor(a, b, t) {
    const A = hexToRgb(a), B = hexToRgb(b);
    return "#" + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, "0")).join("");
  }
  function mixPalette(a, b, t) {
    const out = {};
    for (const k in a) out[k] = typeof a[k] === "number" ? a[k] + (b[k] - a[k]) * t : mixColor(a[k], b[k], t);
    return out;
  }
  const smooth = (t) => t * t * (3 - 2 * t);
  const easeOut = (t) => 1 - (1 - t) * (1 - t);
  const easeIn = (t) => t * t;
  const fadeFrames = () => CONFIG.skyFadeSeconds * CONFIG.fps;

  function setMode(next) {
    if (next === mode) return;
    transition = { from: palette, via: next === "night" ? PALETTES.dusk : PALETTES.dawn, to: PALETTES[next], start: frame };
    mode = next;
  }

  // ---------- sun & moon on an arc ----------
  // They rise from behind the hills on the left to their resting spot, and when replaced
  // they carry on along the arc and sink behind the hills on the right.
  const arcCenter = () => ({ x: W / 2, y: groundY + 40 });
  function arcRadiusY(hx, hy) {
    const c = arcCenter(), dx = clamp((hx - c.x) / ARC_RADIUS_X, -0.95, 0.95);
    return (c.y - hy) / Math.sqrt(1 - dx * dx);
  }
  function homeAngle(b) {
    const c = arcCenter(), ry = arcRadiusY(b.hx, b.hy);
    return Math.atan2((c.y - b.hy) / ry, (b.hx - c.x) / ARC_RADIUS_X);
  }
  function angleNow(b) {
    const p = Math.min(1, (frame - b.start) / fadeFrames());
    if (b.phase === "up") return Math.PI + (homeAngle(b) - Math.PI) * easeOut(p);
    return b.fromAngle * (1 - easeIn(p));
  }
  function arcPoint(b, angle) {
    const c = arcCenter();
    return { x: c.x + ARC_RADIUS_X * Math.cos(angle), y: c.y - arcRadiusY(b.hx, b.hy) * Math.sin(angle) };
  }

  function show(kind, home) {
    for (const b of bodies) if (b.phase === "up") { b.fromAngle = angleNow(b); b.phase = "down"; b.start = frame; }
    bodies.push({ kind, hx: home.x, hy: home.y, phase: "up", start: frame });
    setMode(kind === "sun" ? "day" : "night");
  }

  // ---------- each frame ----------
  function update(now) {
    frame = now;
    if (transition) {
      const p = Math.min(1, (frame - transition.start) / fadeFrames());
      palette = p < 0.5 ? mixPalette(transition.from, transition.via, smooth(p * 2))
                        : mixPalette(transition.via, transition.to, smooth((p - 0.5) * 2));
      if (p >= 1) transition = null;
    }
    const target = mode === "night" ? 1 : 0, step = 1 / fadeFrames();
    nightAmount += clamp(target - nightAmount, -step, step);
    bodies = bodies.filter((b) => b.phase === "up" || frame - b.start < fadeFrames());
  }

  function drawHill(ctx, color, baseY, bumps) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, H);
    ctx.lineTo(0, baseY);
    for (let x = 0; x <= W; x += 8) {
      let y = baseY;
      for (const [amp, freq, phase] of bumps) y -= amp * Math.sin((x / W) * Math.PI * freq + phase);
      ctx.lineTo(x, y);
    }
    ctx.lineTo(W, H);
    ctx.closePath();
    ctx.fill();
  }

  function draw(ctx) {
    const P = palette;
    const sky = ctx.createLinearGradient(0, 0, 0, groundY - 30);
    sky.addColorStop(0, P.skyTop);
    sky.addColorStop(1, P.skyBottom);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);

    if (P.glowAlpha > 0.01) {      // dawn/dusk glow along the horizon
      const gy = groundY - 50;
      const g = ctx.createRadialGradient(W / 2, gy, 10, W / 2, gy, 260 + (H - 400) / 2);
      g.addColorStop(0, P.glow);
      g.addColorStop(1, "rgba(0,0,0,0)");
      ctx.globalAlpha = P.glowAlpha;
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
      ctx.globalAlpha = 1;
    }

    if (P.stars > 0.01) {
      ctx.fillStyle = "white";
      for (const s of stars) {
        ctx.globalAlpha = P.stars * (0.6 + 0.4 * Math.sin(frame / 15 + s.twinkle));
        ctx.beginPath(); ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    sunOnScreen = null;            // sun and moon go behind the hills
    for (const b of bodies) {
      const pt = arcPoint(b, angleNow(b));
      if (b.kind === "sun") drawSun(ctx, pt.x, pt.y);
      else drawMoon(ctx, pt.x, pt.y);
    }

    drawHill(ctx, P.hillFar, farHillY, [[18, 2.2, 0.3], [8, 5, 1.1]]);
    drawHill(ctx, P.hillNear, nearHillY, [[14, 1.6, 2.0], [6, 4.3, 0.4]]);
    ctx.fillStyle = P.grass;
    ctx.fillRect(0, groundY, W, H - groundY);
    ctx.strokeStyle = "rgba(0,0,0,0.12)";   // garden rows
    ctx.lineWidth = 3;
    for (let y = groundY + 15; y < H; y += 18) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
  }

  // ---------- sun & moon faces ----------
  // how open the eyes are during a "peek" (0 = closed, 1 = wide open)
  function peekAmount(state, minGap, maxGap, length) {
    if (frame >= state.next) { state.start = frame; state.next = frame + rand(minGap, maxGap) * CONFIG.fps; }
    const t = (frame - state.start) / (length * CONFIG.fps);
    if (t < 0 || t > 1) return 0;
    return Math.min(1, Math.min(t, 1 - t) * 8);
  }

  function drawSun(ctx, x, y) {
    const img = Assets.image(SUN_PICTURE);
    sunOnScreen = { x, y, r: BODY_SIZE / 2 };
    if (img.complete) {             // the rays slowly turn; the face stays upright
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate((frame / (SKY.sunSpinSeconds * CONFIG.fps)) * Math.PI * 2);
      ctx.drawImage(img, -BODY_SIZE / 2, -BODY_SIZE / 2, BODY_SIZE, BODY_SIZE);
      ctx.restore();
    }
    const R = BODY_SIZE * 0.31, INK = "#7a4a00";       // face disc radius: 62 of 200
    const peek = peekAmount(peeks.sun, 4, 7, 1.4);
    const glance = Math.sin(((frame - peeks.sun.start) / CONFIG.fps) * 5) * 0.06 * R;
    ctx.save();
    ctx.translate(x, y);
    ctx.lineCap = "round";
    ctx.fillStyle = "rgba(255,122,61,0.65)";            // cheeks
    for (const sx of [-1, 1]) { ctx.beginPath(); ctx.ellipse(sx * 0.55 * R, 0.2 * R, 0.18 * R, 0.11 * R, 0, 0, Math.PI * 2); ctx.fill(); }
    for (const sx of [-1, 1]) {                         // happy arcs, or open eyes while peeking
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
    ctx.translate(0, 0.12 * R);                         // open smile that gently "breathes"
    ctx.scale(1, 1 + 0.08 * Math.sin((frame / CONFIG.fps) * 3));
    ctx.beginPath();
    ctx.moveTo(-0.32 * R, 0); ctx.lineTo(0.32 * R, 0);
    ctx.quadraticCurveTo(0.3 * R, 0.4 * R, 0, 0.41 * R);
    ctx.quadraticCurveTo(-0.3 * R, 0.4 * R, -0.32 * R, 0);
    ctx.closePath(); ctx.fillStyle = "#8a3b00"; ctx.fill();
    ctx.clip();
    ctx.fillStyle = "#ffffff"; ctx.fillRect(-0.32 * R, 0, 0.64 * R, 0.08 * R);   // teeth
    ctx.fillStyle = "#ff6f6f"; ctx.beginPath(); ctx.ellipse(0, 0.38 * R, 0.2 * R, 0.12 * R, 0, 0, Math.PI * 2); ctx.fill(); // tongue
    ctx.restore();
  }

  function drawMoon(ctx, x, y) {
    const img = Assets.image(MOON_PICTURE);
    if (img.complete) ctx.drawImage(img, x - BODY_SIZE / 2, y - BODY_SIZE / 2, BODY_SIZE, BODY_SIZE);
    const R = BODY_SIZE * 0.383, INK = "#2b4870";      // moon radius: 115 of 300
    const peek = peekAmount(peeks.moon, 6, 10, 1.2);
    ctx.save();
    ctx.translate(x + 0.3 * R, y + 0.12 * R);           // face on the right-middle (craters are mostly left)
    ctx.scale(1.4, 1.4);
    ctx.lineCap = "round";
    ctx.fillStyle = "rgba(242,140,190,0.45)";           // rosy cheeks
    for (const sx of [-1, 1]) { ctx.beginPath(); ctx.ellipse(sx * 0.27 * R, 0.13 * R, 0.09 * R, 0.055 * R, 0, 0, Math.PI * 2); ctx.fill(); }
    for (const sx of [-1, 1]) {                         // sleeping curves, or small open eyes while peeking
      const ex = sx * 0.17 * R;
      if (peek > 0.15) {
        ctx.fillStyle = INK;
        ctx.beginPath(); ctx.ellipse(ex, 0, 0.045 * R, 0.06 * R * peek, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#fff";
        ctx.beginPath(); ctx.arc(ex + 0.015 * R, -0.02 * R, 0.016 * R, 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.strokeStyle = INK; ctx.lineWidth = 0.035 * R;
        ctx.beginPath(); ctx.moveTo(ex - 0.08 * R, -0.01 * R);
        ctx.quadraticCurveTo(ex, 0.07 * R, ex + 0.08 * R, -0.01 * R); ctx.stroke();
      }
    }
    ctx.strokeStyle = INK; ctx.lineWidth = 0.035 * R;   // little smile, or a surprised "o" while peeking
    ctx.beginPath();
    if (peek > 0.15) ctx.ellipse(0, 0.17 * R, 0.035 * R, 0.045 * R, 0, 0, Math.PI * 2);
    else { ctx.moveTo(-0.07 * R, 0.14 * R); ctx.quadraticCurveTo(0, 0.21 * R, 0.07 * R, 0.14 * R); }
    ctx.stroke();
    ctx.restore();
    if (peek === 0) {                                   // floating "z"s while asleep
      ctx.save();
      ctx.fillStyle = "#e8f2ff";
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      for (let i = 0; i < 2; i++) {
        const t = ((frame / CONFIG.fps + i * 1.5) % 3) / 3;
        ctx.globalAlpha = Math.sin(t * Math.PI);
        ctx.font = "bold " + Math.round((0.22 + 0.12 * t) * R) + "px sans-serif";
        ctx.fillText("z", x + (0.85 + 0.45 * t) * R, y - (0.15 + 0.45 * t) * R);
      }
      ctx.restore();
    }
  }

  return {
    init, update, draw,
    showSun: (home) => show("sun", home),
    showMoon: (home) => show("moon", home),
    pictures: [SUN_PICTURE, MOON_PICTURE],
    get isNight() { return mode === "night"; },
    get nightAmount() { return nightAmount; },     // 0 = full day, 1 = full night (eases with dusk/dawn)
    get groundY() { return groundY; },
    get nearHillY() { return nearHillY; },
    get sunOnScreen() { return sunOnScreen; },
  };
})();
