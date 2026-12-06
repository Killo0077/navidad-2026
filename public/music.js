/* Melodía original, creada con Web Audio. No requiere descargas ni conexión. */
window.MagicalMusic = class MagicalMusic {
  constructor(file = "") {
    this.file = file;
    this.playing = false;
    this.audio = null;
    this.context = null;
    this.timer = null;
    this.step = 0;
    this.request = 0;
    this.voices = new Set();
    this.melody = [74, 81, 78, 76, 73, 78, 81, 85, 83, 81, 78, 76, 74, 78, 81, 86,
      85, 81, 78, 76, 73, 76, 81, 83, 81, 78, 76, 73, 74, 78, 81, null];
  }
  async start() {
    if (this.playing) return true;
    const request = ++this.request;
    if (this.file) {
      if (!this.audio) { this.audio = new Audio(this.file); this.audio.loop = true; this.audio.volume = 0.3; }
      await this.audio.play();
      if (request !== this.request) return false;
      this.playing = true;
      return true;
    }
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) throw new Error("Audio no disponible");
    if (!this.context) {
      this.context = new AudioContext();
      this.master = this.context.createGain();
      this.master.gain.value = 0.0001;
      this.master.connect(this.context.destination);
      const delay = this.context.createDelay(1.5);
      const feedback = this.context.createGain();
      const wet = this.context.createGain();
      delay.delayTime.value = 0.43; feedback.gain.value = 0.22; wet.gain.value = 0.2;
      this.master.connect(delay); delay.connect(feedback); feedback.connect(delay);
      delay.connect(wet); wet.connect(this.context.destination);
    }
    await Promise.race([this.context.resume(), new Promise(resolve => setTimeout(resolve, 800))]);
    if (request !== this.request || this.context.state !== "running") return false;
    if (this.playing) return true;
    this.playing = true;
    this.master.gain.cancelScheduledValues(this.context.currentTime);
    this.master.gain.setTargetAtTime(0.25, this.context.currentTime, 0.4);
    this.nextTime = this.context.currentTime + 0.08;
    this.schedule();
    this.timer = window.setInterval(() => this.schedule(), 150);
    return true;
  }
  tone(note, when, length = 2.4, strength = 0.22) {
    const frequency = 440 * 2 ** ((note - 69) / 12);
    [[1, 1], [2, 0.13], [3, 0.035]].forEach(([harmonic, volume]) => {
      const oscillator = this.context.createOscillator();
      const envelope = this.context.createGain();
      oscillator.type = "sine";
      oscillator.frequency.value = frequency * harmonic;
      envelope.gain.setValueAtTime(0, when);
      envelope.gain.linearRampToValueAtTime(strength * volume, when + 0.014);
      envelope.gain.exponentialRampToValueAtTime(0.0001, when + length);
      oscillator.connect(envelope); envelope.connect(this.master);
      this.voices.add(oscillator);
      oscillator.onended = () => { oscillator.disconnect(); envelope.disconnect(); this.voices.delete(oscillator); };
      oscillator.start(when); oscillator.stop(when + length + 0.1);
    });
  }
  schedule() {
    if (!this.playing) return;
    while (this.nextTime < this.context.currentTime + 0.5) {
      const note = this.melody[this.step % this.melody.length];
      if (note !== null) this.tone(note, this.nextTime);
      if (this.step % 8 === 0) {
        const bass = [50, 47, 43, 45][Math.floor(this.step / 8) % 4];
        this.tone(bass, this.nextTime, 5, 0.08);
        this.tone(bass + 7, this.nextTime + 0.15, 4.5, 0.045);
      }
      this.step += 1;
      this.nextTime += 0.78;
    }
  }
  chime() {
    if (!this.playing || !this.context) return;
    [86, 90, 93].forEach((note, i) => this.tone(note, this.context.currentTime + i * 0.15, 2, 0.13));
  }
  stop() {
    ++this.request;
    this.playing = false;
    if (this.audio) this.audio.pause();
    if (this.timer) { clearInterval(this.timer); this.timer = null; }
    if (this.context) {
      const now = this.context.currentTime;
      this.master.gain.cancelScheduledValues(now);
      this.master.gain.setTargetAtTime(0.0001, now, 0.12);
      this.voices.forEach(voice => { try { voice.stop(now + 0.6); } catch (_) { /* Ya terminó. */ } });
    }
  }
};
