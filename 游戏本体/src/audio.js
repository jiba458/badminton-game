// Web Audio manager loading generated WAV assets from /assets/audio/

const SOUND_FILES = {
  smash: '/assets/audio/hit_smash.wav',
  clear: '/assets/audio/hit_clear.wav',
  drop: '/assets/audio/hit_drop.wav',
  frame: '/assets/audio/hit_frame.wav',
  net: '/assets/audio/net_touch.wav',
  floor: '/assets/audio/floor_bounce.wav',
  squeak: '/assets/audio/shoe_squeak.wav',
  whistle: '/assets/audio/whistle.wav',
  applause: '/assets/audio/applause.wav',
};

export class SoundManager {
  constructor() {
    this.ctx = null;
    this.buffers = {};
    this.muted = false;
    this.loaded = false;
  }

  async init() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      await this.ctx.resume();
    }
    if (this.loaded) return;
    this.loaded = true;

    const entries = Object.entries(SOUND_FILES);
    await Promise.all(
      entries.map(async ([key, url]) => {
        try {
          const res = await fetch(url);
          if (!res.ok) return;
          const arr = await res.arrayBuffer();
          this.buffers[key] = await this.ctx.decodeAudioData(arr);
        } catch {
          // Ignore individual audio load failure gracefully
        }
      })
    );
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  play(name, volume = 0.85, pitchJitter = 0.06) {
    if (this.muted || !this.ctx || !this.buffers[name]) return;
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    const src = this.ctx.createBufferSource();
    src.buffer = this.buffers[name];
    const rate = 1 + (Math.random() * 2 - 1) * pitchJitter;
    src.playbackRate.value = Math.max(0.75, Math.min(1.3, rate));

    const gain = this.ctx.createGain();
    gain.gain.value = Math.max(0, Math.min(1.2, volume));
    src.connect(gain);
    gain.connect(this.ctx.destination);
    src.start();
  }
}
