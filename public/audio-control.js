(() => {
  "use strict";
  const music = new window.MagicalMusic(window.ENTRADA?.musica || "");
  const button = document.getElementById("music-toggle");
  const label = document.getElementById("music-label");
  const hint = document.getElementById("audio-hint");
  let enabled = true;
  let activated = false;
  let introPaused = false;
  function update() {
    button.setAttribute("aria-pressed", String(enabled));
    button.setAttribute("aria-label", enabled ? "Desactivar música" : "Activar música");
    label.textContent = !enabled ? "Silencio" : introPaused ? "En pausa" : music.playing ? "Sonando" : "Música";
    hint.hidden = introPaused || !enabled || music.playing;
  }
  async function tryStart() {
    if (!enabled || introPaused || document.hidden) return;
    try { await music.start(); } catch (_) { /* Se reintenta con el próximo gesto. */ }
    if (!enabled || introPaused || document.hidden) music.stop();
    update();
  }
  function gesture(event) {
    if (event.target.closest?.("#music-toggle")) return;
    activated = true;
    tryStart();
  }
  document.addEventListener("pointerdown", gesture, { passive: true });
  document.addEventListener("keydown", gesture);
  button.addEventListener("click", () => {
    activated = true;
    enabled = !enabled;
    if (enabled) tryStart(); else music.stop();
    update();
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) music.stop(); else if (activated) tryStart();
    update();
  });
  window.NavidadAudio = {
    chime: () => { if (!introPaused) music.chime(); },
    interact: () => { activated = true; return tryStart(); },
    pauseForIntro: () => {
      introPaused = true;
      music.stop();
      update();
    },
    resumeAfterIntro: () => {
      introPaused = false;
      if (enabled) tryStart();
      update();
    },
    volume: value => { if (music.audio) music.audio.volume = value; },
    get playing() { return music.playing; }
  };
  update();
  tryStart();
})();
