// Every sound is synthesised in the browser: soft wooden knocks for digging,
// a rising pluck for each growth stage, a warm chime for a harvest and a low
// rolling groan when the rim gives way. No audio files.

export class Soundboard {
  constructor() {
    this.context = null;
    this.master = null;
    this.noise = null;
    this.muted = false;
  }

  unlock() {
    if (this.context) {
      if (this.context.state === 'suspended') this.context.resume();
      return;
    }
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    this.context = new Ctx();
    this.master = this.context.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.context.destination);
    const length = this.context.sampleRate * 1.2;
    const buffer = this.context.createBuffer(1, length, this.context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
    this.noise = buffer;
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master) this.master.gain.value = muted ? 0 : 0.5;
  }

  tone(frequency, duration, options = {}) {
    if (!this.context || this.muted) return;
    const { type = 'sine', gain = 0.14, slideTo = null, delay = 0 } = options;
    const now = this.context.currentTime + delay;
    const osc = this.context.createOscillator();
    const amp = this.context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(frequency, now);
    if (slideTo !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), now + duration);
    amp.gain.setValueAtTime(0.0001, now);
    amp.gain.exponentialRampToValueAtTime(gain, now + 0.012);
    amp.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(amp).connect(this.master);
    osc.start(now);
    osc.stop(now + duration + 0.03);
  }

  noiseBurst(duration, options = {}) {
    if (!this.context || this.muted) return;
    const { gain = 0.12, lowpass = 1800, delay = 0, sweepTo = null } = options;
    const now = this.context.currentTime + delay;
    const source = this.context.createBufferSource();
    source.buffer = this.noise;
    const filter = this.context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(lowpass, now);
    if (sweepTo !== null) filter.frequency.exponentialRampToValueAtTime(sweepTo, now + duration);
    const amp = this.context.createGain();
    amp.gain.setValueAtTime(gain, now);
    amp.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    source.connect(filter).connect(amp).connect(this.master);
    source.start(now);
    source.stop(now + duration);
  }

  dig() {
    this.noiseBurst(0.09, { gain: 0.1, lowpass: 900, sweepTo: 320 });
    this.tone(150, 0.08, { type: 'square', gain: 0.035, slideTo: 90 });
  }

  place() {
    this.tone(190, 0.09, { type: 'triangle', gain: 0.1, slideTo: 120 });
    this.noiseBurst(0.06, { gain: 0.05, lowpass: 700 });
  }

  deny() {
    this.tone(220, 0.1, { type: 'square', gain: 0.04, slideTo: 150 });
  }

  plant() {
    this.tone(520, 0.12, { type: 'sine', gain: 0.07, slideTo: 660 });
  }

  grow(stage) {
    const notes = [560, 700, 880];
    this.tone(notes[Math.min(stage, 2)], 0.16, { type: 'triangle', gain: 0.06 });
  }

  harvest() {
    const notes = [660, 830, 990, 1320];
    notes.forEach((note, index) => {
      this.tone(note, 0.24, { type: 'sine', gain: 0.07, delay: index * 0.055 });
    });
    this.noiseBurst(0.2, { gain: 0.03, lowpass: 3000 });
  }

  ember() {
    this.tone(320, 0.22, { type: 'sawtooth', gain: 0.05, slideTo: 180 });
    this.tone(640, 0.18, { type: 'sine', gain: 0.04, slideTo: 480, delay: 0.04 });
  }

  warning() {
    this.tone(170, 0.3, { type: 'sine', gain: 0.06, slideTo: 130 });
    this.tone(170, 0.3, { type: 'sine', gain: 0.05, slideTo: 130, delay: 0.42 });
  }

  crumble() {
    this.noiseBurst(1.5, { gain: 0.2, lowpass: 420, sweepTo: 110 });
    this.tone(70, 1.4, { type: 'sine', gain: 0.12, slideTo: 42 });
  }

  win() {
    const notes = [523, 659, 784, 1047, 1319];
    notes.forEach((note, index) => {
      this.tone(note, 0.4, { type: 'triangle', gain: 0.08, delay: index * 0.14 });
    });
  }

  lose() {
    this.tone(330, 1.1, { type: 'sine', gain: 0.09, slideTo: 90 });
    this.noiseBurst(1.0, { gain: 0.08, lowpass: 500, sweepTo: 120 });
  }
}
