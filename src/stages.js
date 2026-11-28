// Stages: every STAGES.pointsPerStage points is the next stage, up to STAGES.max.
// The animals' skill follows "levels" 1-5; from stage 6 both animals team up and the
// skill starts again at level 1.

const Stages = (() => {
  let stage = 1;

  function forPoints(points) { return Math.min(STAGES.max, 1 + Math.floor(points / STAGES.pointsPerStage)); }

  // returns true when a new stage was reached
  function update(points) {
    const next = forPoints(points);
    if (next > stage) { stage = next; return true; }
    return false;
  }

  function level() { return ((stage - 1) % STAGES.levels) + 1; }
  function team() { return stage > STAGES.levels; }

  // an effect's value at the current skill level (straight line from level 1 to the top level)
  function value(name) {
    const [first, last] = STAGES.effects[name];
    const t = (level() - 1) / (STAGES.levels - 1);
    return first + (last - first) * t;
  }

  // points still needed for the next stage (null at the top)
  function pointsToNext(points) { return stage < STAGES.max ? stage * STAGES.pointsPerStage - points : null; }

  return {
    update, level, team, value, pointsToNext, forPoints,
    get current() { return stage; },
    set current(n) { stage = n; },  // for testing
  };
})();
