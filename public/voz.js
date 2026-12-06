/* Narración en audio: los MP3 llegan cifrados junto al mapa.
 * El visitante no necesita voces instaladas ni conexión a un servicio de voz.
 */
(() => {
  "use strict";
  let context = null;
  let recordings = {};
  let active = null;
  let generation = 0;
  let lastError = "";
  const decoded = new Map();
  function getContext() {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return null;
    if (!context || context.state === "closed") context = new AudioContext();
    return context;
  }
  function preparar() {
    const ctx = getContext();
    if (!ctx) return Promise.resolve(false);
    const resume = ctx.resume().then(() => ctx.state === "running").catch(() => false);
    const silent = ctx.createBufferSource();
    silent.buffer = ctx.createBuffer(1, 16, ctx.sampleRate);
    silent.connect(ctx.destination);
    silent.onended = () => silent.disconnect();
    silent.start();
    return Promise.race([resume, new Promise(resolve => setTimeout(() => resolve(false), 900))]);
  }
  function cancelar() {
    ++generation;
    if (active) { const playing = active; active = null; playing.stop(); }
  }
  function cargar(clips) {
    cancelar();
    recordings = clips && typeof clips === "object" ? clips : {};
    decoded.clear();
    lastError = "";
  }
  async function bufferFor(text) {
    if (!decoded.has(text)) {
      const source = recordings[text];
      if (!source || !/^data:audio\//.test(source)) throw new Error("no-audio");
      decoded.set(text, fetch(source).then(response => response.arrayBuffer()).then(bytes => getContext().decodeAudioData(bytes)));
    }
    return decoded.get(text);
  }
  async function hablar(text, options = {}) {
    cancelar();
    const current = generation;
    const ctx = getContext();
    if (!ctx || !recordings[text]) { lastError = "no-audio"; return false; }
    try {
      await Promise.race([ctx.resume(), new Promise(resolve => setTimeout(resolve, 900))]);
      if (current !== generation) return false;
      if (ctx.state !== "running") { lastError = "bloqueada"; return false; }
      const buffer = await bufferFor(text);
      if (current !== generation) return false;
      return await new Promise(resolve => {
        const source = ctx.createBufferSource();
        const gain = ctx.createGain();
        source.buffer = buffer;
        gain.gain.value = Math.max(0, Math.min(1, options.volumen ?? .95));
        source.connect(gain); gain.connect(ctx.destination);
        let finished = false;
        const finish = spoken => {
          if (finished) return;
          finished = true;
          source.onended = null;
          source.disconnect(); gain.disconnect();
          if (active?.source === source) active = null;
          resolve(spoken);
        };
        active = { source, stop: () => { try { source.stop(); } catch (_) {} finish(false); } };
        source.onended = () => finish(true);
        lastError = "";
        source.start();
      });
    } catch (_) { lastError = "audio-no-disponible"; return false; }
  }
  function limpiar() { cargar({}); }
  window.NavidadVoz = {
    preparar, cargar, hablar, cancelar, limpiar,
    get disponible() { return Object.keys(recordings).length > 0 && !!(window.AudioContext || window.webkitAudioContext); },
    get error() { return lastError; },
    get hablando() { return !!active; },
    get nombre() { return "Papá Noel · narración sintética española en MP3"; }
  };
})();
