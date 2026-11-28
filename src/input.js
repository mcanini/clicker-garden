// Taps and keys.
//   - Tap (or click) food to collect it.
//   - Secret: tap the SUN 4 times quickly, pause, then 4 more times -> a mushroom appears.
//     A tap anywhere else starts the pattern over. (The up arrow key works too.)

const Input = (() => {
  let taps = [];

  function toStage(e, canvas) {
    const r = canvas.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * CONFIG.width, y: ((e.clientY - r.top) / r.height) * Game.height };
  }

  function isSecretPattern(t) {
    const G = SECRET.tapsPerGroup, n = t.length;
    if (n < 2 * G) return false;
    const gap = (i) => t[i] - t[i - 1];
    const quick = (i) => gap(i) <= SECRET.quickTapMaxMs;
    const first = n - 2 * G;
    for (let i = first + 1; i < first + G; i++) if (!quick(i)) return false;     // first group
    const pause = gap(first + G);
    if (pause < SECRET.pauseMinMs || pause > SECRET.pauseMaxMs) return false;   // the pause
    for (let i = first + G + 1; i < n; i++) if (!quick(i)) return false;        // second group
    return first === 0 || !quick(first);                                         // exactly G taps first
  }

  function secretTap(x, y) {
    const sun = Sky.sunOnScreen;
    if (!sun || Math.hypot(x - sun.x, y - sun.y) > sun.r) { taps = []; return; }
    taps.push(performance.now());
    taps = taps.slice(-(2 * SECRET.tapsPerGroup + 1));
    if (isSecretPattern(taps)) { taps = []; Game.secretMushroom(); }
  }

  function init(canvas) {
    canvas.addEventListener("pointerdown", (e) => {   // covers mouse clicks and finger taps
      const { x, y } = toStage(e, canvas);
      secretTap(x, y);
      Game.click(x, y);
    });
    window.addEventListener("keydown", (e) => {
      if (e.key === "ArrowUp" && !e.repeat) { e.preventDefault(); Game.secretMushroom(); }
    });
  }

  return { init };
})();
