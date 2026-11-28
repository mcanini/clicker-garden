// Everything that shows the player what's going on:
//   - the score bar above the play area (points, food picked, stage badge, stolen-by-animals row)
//   - on the play area: "Steal" speech bubbles, "+3" pop-ups, and the "Stage 2!" banner

const Hud = (() => {
  const TIMES = "×";            // multiplication sign
  const BANNER_SECONDS = 2.2;
  const popups = [];
  let banner = null;                 // { stage, start }
  let lastScore = "", lastPoints = null, lastStolen = "", lastStage = "", bumpSpecies = null;
  const $ = (id) => document.getElementById(id);

  // ---------- score bar ----------
  function render(game) {
    if (!$("points")) return;
    renderScore(game.state);
    renderStolen(game.state);
    renderStage(game.state.points);
  }

  function renderScore(state) {
    const chips = [...state.picked];
    const key = state.points + "|" + chips.map(([t, p]) => t + p.count).join(",");
    if (key === lastScore) return;
    lastScore = key;
    const pointsEl = $("points");
    pointsEl.textContent = state.points;
    $("points-unit").textContent = state.points === 1 ? "point" : "points";
    if (lastPoints !== null && state.points !== lastPoints) {       // little bounce when scoring
      pointsEl.classList.remove("bump"); void pointsEl.offsetWidth; pointsEl.classList.add("bump");
    }
    lastPoints = state.points;
    const chipsEl = $("chips");
    chipsEl.innerHTML = chips.length ? "" : '<span class="hint">Tap the food before it gets stolen</span>';
    for (const [type, p] of chips) chipsEl.append(chip(type, p.count));
    const bar = $("bar"), total = chips.reduce((t, [, p]) => t + p.points, 0);  // share of points per food
    bar.innerHTML = "";
    for (const [type, p] of chips) {
      const seg = document.createElement("span");
      seg.style.width = (100 * p.points) / total + "%";
      seg.style.background = FOODS[type].color;
      bar.append(seg);
    }
  }

  function chip(type, count) {
    const el = document.createElement("span");
    el.className = "chip";
    el.title = FOODS[type].label;
    const img = document.createElement("img");
    img.src = FOODS[type].image; img.alt = FOODS[type].label;
    el.append(img, TIMES + count);
    return el;
  }

  // what each animal has stolen, always on one row (shrinks step by step if it gets full)
  function renderStolen(state) {
    const el = $("stolen");
    const key = [...state.stolen].map(([a, m]) => a + [...m].join()).join("|");
    if (key === lastStolen) return;
    lastStolen = key;
    if (!state.stolen.size) { el.innerHTML = '<span class="label">Stolen by the animals: nothing yet!</span>'; return; }
    const count = (m) => [...m.values()].reduce((a, n) => a + n, 0);
    const total = [...state.stolen.values()].reduce((t, m) => t + count(m), 0);
    el.innerHTML = '<span class="label">Stolen <b class="total-all">' + total + "</b>:</span>";
    for (const [species, foods] of state.stolen) {
      const badge = document.createElement("span");
      badge.className = "thief" + (species === bumpSpecies ? " bump" : "");
      badge.title = "Stolen by the " + species;
      const face = document.createElement("img");
      face.className = "face"; face.src = ANIMALS[species].image; face.alt = species;
      badge.append(face);
      for (const [type, n] of foods) badge.append(chip(type, n));
      const sum = document.createElement("span");
      sum.className = "total"; sum.textContent = count(foods);
      badge.append(sum);
      el.append(badge);
    }
    bumpSpecies = null;
    el.classList.remove("compact", "minimal");
    if (el.scrollWidth > el.clientWidth) el.classList.add("compact");
    if (el.scrollWidth > el.clientWidth) el.classList.add("minimal");   // just faces and totals
  }

  function renderStage(points) {
    const el = $("stage-badge"), stage = Stages.current, toGo = Stages.pointsToNext(points);
    const key = stage + "|" + toGo;
    if (key === lastStage) return;
    lastStage = key;
    el.querySelector(".num").textContent = stage;
    el.querySelector(".next").textContent = toGo !== null ? toGo + " to next" : "max!";
    el.querySelector(".fill").style.width = (toGo !== null ? ((STAGES.pointsPerStage - toGo) / STAGES.pointsPerStage) * 100 : 100) + "%";
    el.classList.toggle("team", Stages.team());
    el.title = toGo !== null ? "Stage " + stage + ": " + toGo + " more points to stage " + (stage + 1) : "Top stage!";
  }

  // ---------- on the play area ----------
  function addPopup(text, color, x, y, frame) { popups.push({ text, color, x, y, start: frame }); }
  function showBanner(stage, frame) { banner = { stage, start: frame }; }
  function bumpThief(species) { bumpSpecies = species; }

  function draw(ctx, game) {
    for (const a of game.state.animals) if (a.sayText && game.frame < a.sayUntil) drawBubble(ctx, a);
    for (let i = popups.length - 1; i >= 0; i--) {        // floating "+N" where the food was tapped
      const p = popups[i], t = (game.frame - p.start) / CONFIG.fps;
      if (t > 1) { popups.splice(i, 1); continue; }
      ctx.save();
      ctx.globalAlpha = 1 - t;
      ctx.font = "bold 22px sans-serif"; ctx.textAlign = "center";
      ctx.lineWidth = 4; ctx.strokeStyle = "white";
      ctx.strokeText(p.text, p.x, p.y - 30 * t);
      ctx.fillStyle = p.color;
      ctx.fillText(p.text, p.x, p.y - 30 * t);
      ctx.restore();
    }
    drawBanner(ctx, game);
  }

  function drawBubble(ctx, a) {
    ctx.save();
    ctx.font = "15px sans-serif";
    ctx.textBaseline = "middle";
    const w = ctx.measureText(a.sayText).width + 16, h = 26;
    const x = clamp(a.x - w / 2, 2, CONFIG.width - w - 2);
    const y = Math.max(a.top - h - 10, 2);
    ctx.fillStyle = "white"; ctx.strokeStyle = "#555"; ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 8);
    ctx.moveTo(a.x - 6, y + h); ctx.lineTo(a.x, y + h + 8); ctx.lineTo(a.x + 6, y + h);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = "white"; ctx.fillRect(a.x - 5, y + h - 2, 10, 3);   // hide the line under the tail
    ctx.fillStyle = "black"; ctx.fillText(a.sayText, x + 8, y + h / 2);
    ctx.restore();
  }

  function drawBanner(ctx, game) {
    if (!banner) return;
    const t = (game.frame - banner.start) / (BANNER_SECONDS * CONFIG.fps);
    if (t > 1) { banner = null; return; }
    const pop = t < 0.15 ? 0.6 + (t / 0.15) * 0.5 : t < 0.25 ? 1.1 - ((t - 0.15) / 0.1) * 0.1 : 1;
    ctx.save();
    ctx.globalAlpha = t > 0.8 ? (1 - t) / 0.2 : 1;
    ctx.translate(CONFIG.width / 2, game.height * 0.4);
    ctx.scale(pop, pop);
    ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.lineJoin = "round";
    const title = banner.stage === STAGES.max ? "Top stage!" : "Stage " + banner.stage + "!";
    ctx.font = "bold 54px Fredoka, 'Trebuchet MS', sans-serif";
    ctx.lineWidth = 10; ctx.strokeStyle = "#c24f08"; ctx.strokeText(title, 0, 0);
    ctx.fillStyle = "#ffd23f"; ctx.fillText(title, 0, 0);
    const sub = banner.stage === STAGES.levels + 1 ? "The animals team up!" : "The animals got faster!";
    ctx.font = "bold 20px Fredoka, 'Trebuchet MS', sans-serif";
    ctx.lineWidth = 6; ctx.strokeStyle = "rgba(0,0,0,0.45)"; ctx.strokeText(sub, 0, 44);
    ctx.fillStyle = "#ffffff"; ctx.fillText(sub, 0, 44);
    ctx.restore();
  }

  return { render, draw, addPopup, showBanner, bumpThief };
})();
