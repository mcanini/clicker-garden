// Sounds and background music. Browsers only allow sound after the player's first
// tap/click/key, so the music starts then (pressing Play counts).
// The speaker button mutes the music (remembered in this browser).

const Sound = (() => {
  let music = null, started = false, muted = false;

  function play(path, volume = SOUNDS.effectsVolume) {
    const a = new Audio(path);
    a.volume = volume;
    a.play().catch(() => {});
  }

  function startMusic() {
    if (started) return;
    started = true;
    if (!music) { music = new Audio(SOUNDS.music); music.loop = true; }
    music.volume = muted ? 0 : SOUNDS.musicVolume;
    music.play().catch(() => { started = false; });
  }

  function setMuted(m) {
    muted = m;
    try { localStorage.setItem("clickerGardenMuted", m ? "1" : "0"); } catch (e) {}
    if (music) music.volume = m ? 0 : SOUNDS.musicVolume;
    const btn = document.getElementById("mute");
    if (btn) {
      btn.classList.toggle("muted", m);
      btn.setAttribute("aria-label", m ? "Turn music on" : "Turn music off");
    }
  }

  function init() {
    try { muted = localStorage.getItem("clickerGardenMuted") === "1"; } catch (e) {}
    setMuted(muted);
    const btn = document.getElementById("mute");
    if (btn) btn.addEventListener("click", () => { startMusic(); setMuted(!muted); });
    for (const ev of ["pointerdown", "keydown", "touchend", "click"]) window.addEventListener(ev, startMusic, true);
  }

  return { init, play, startMusic, setMuted, get muted() { return muted; } };
})();
