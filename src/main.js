// Start-up: size the play area to the screen, load the pictures, wait for Play, run.

(function () {
  const canvas = document.getElementById("stage");
  const ctx = canvas.getContext("2d");

  // 400 wide, and as tall as its box on the page allows (phone-shaped)
  const box = canvas.parentElement;
  const W = CONFIG.width;
  const H = box && box.clientWidth && box.clientHeight
    ? Math.round(clamp((W * box.clientHeight) / box.clientWidth, 400, 900))
    : 400;
  canvas.width = W;
  canvas.height = H;

  Game.init(W, H);
  Sound.init();
  Input.init(canvas);
  Hud.initButtons(() => Game.restart());

  const pictures = [
    ...Object.values(FOODS).map((f) => f.image),
    ...Object.values(ANIMALS).map((a) => a.image),
    ...Sky.pictures,
    WING_PICTURE,
  ];

  // the intro page's Play button starts the game (and counts as the tap that allows sound)
  const intro = document.getElementById("intro");
  const play = intro
    ? new Promise((done) => document.getElementById("start").addEventListener("click", () => {
        Sound.startMusic();
        intro.classList.add("leaving");
        setTimeout(() => intro.remove(), 600);
        done();
      }, { once: true }))
    : Promise.resolve();

  Promise.all([Assets.loadAll(pictures), play]).then(() => {
    Game.start();
    setInterval(() => {
      Game.tick();
      Game.draw(ctx);
      Hud.render(Game);
    }, 1000 / CONFIG.fps);
  });

  // handy for trying things in the browser console (and for tests)
  window.CG = { Game, Sky, Stages, Hud, Sound, CONFIG, FOODS, ANIMALS, STAGES, GOAL };
})();
