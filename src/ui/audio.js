// Web Audio API 프로시저럴 리미널 사운드 + 호텔/백룸 MP3 BGM 크로스페이드 컨트롤러

const BGM_SOURCES = {
  hotel: './assets/The_Unoccupied_Floor.mp3',
  backroom: './assets/The_Last_Exit_Left.mp3'
};

export class LiminalAudio {
  constructor() {
    this.ctx = null;
    this.enabled = true;
    this.initialized = false;
    this.humGain = null;
    this.humOsc1 = null;
    this.humOsc2 = null;
    this.mode = 'hotel';
    this.lastHeartbeatAt = 0;
    this.bgmTracks = {};
    this.fadeTimer = null;
  }

  _ensureBgmTracks() {
    if (typeof Audio === 'undefined') return;
    for (const [key, src] of Object.entries(BGM_SOURCES)) {
      if (!this.bgmTracks[key]) {
        const el = new Audio(src);
        el.loop = true;
        el.preload = 'auto';
        el.volume = 0;
        this.bgmTracks[key] = el;
      }
    }
  }

  init() {
    this.initialized = true;
    this._ensureBgmTracks();
    if (this.ctx) {
      if (this.ctx.state === 'suspended' && this.enabled) {
        this.ctx.resume().catch(() => {});
      }
      this._syncBgm();
      return;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) {
      this._syncBgm();
      return;
    }

    this.ctx = new AudioCtx();
    this.humGain = this.ctx.createGain();
    this.humGain.gain.value = 0.0;
    this.humGain.connect(this.ctx.destination);

    this.humOsc1 = this.ctx.createOscillator();
    this.humOsc1.type = 'sine';
    this.humOsc1.frequency.value = 60;

    this.humOsc2 = this.ctx.createOscillator();
    this.humOsc2.type = 'triangle';
    this.humOsc2.frequency.value = 120;

    const g2 = this.ctx.createGain();
    g2.gain.value = 0.32;

    this.humOsc1.connect(this.humGain);
    this.humOsc2.connect(g2);
    g2.connect(this.humGain);

    this.humOsc1.start();
    this.humOsc2.start();
    this._syncHum();
    this._syncBgm();
  }

  setMode(mode) {
    this.mode = mode === 'backroom' ? 'backroom' : 'hotel';
    this._syncHum();
    this._syncBgm();
  }

  toggle() {
    this.enabled = !this.enabled;
    if (this.enabled) this.init();
    this._syncHum();
    this._syncBgm();
    return this.enabled;
  }

  _syncBgm() {
    if (!this.initialized) return;
    this._ensureBgmTracks();
    const targetVol = {
      hotel: this.enabled && this.mode === 'hotel' ? 0.34 : 0,
      backroom: this.enabled && this.mode === 'backroom' ? 0.38 : 0
    };

    for (const [key, el] of Object.entries(this.bgmTracks)) {
      if (targetVol[key] > 0 && el.paused) {
        el.play().catch(() => {});
      }
    }

    if (this.fadeTimer) clearInterval(this.fadeTimer);
    this.fadeTimer = setInterval(() => {
      let done = true;
      for (const [key, el] of Object.entries(this.bgmTracks)) {
        const dst = targetVol[key];
        const diff = dst - el.volume;
        if (Math.abs(diff) <= 0.025) {
          el.volume = dst;
          if (dst === 0 && !el.paused) el.pause();
        } else {
          el.volume = Math.max(0, Math.min(1, el.volume + Math.sign(diff) * 0.025));
          done = false;
        }
      }
      if (done) {
        clearInterval(this.fadeTimer);
        this.fadeTimer = null;
      }
    }, 55);
  }

  _syncHum() {
    if (!this.ctx || !this.humGain) return;
    const now = this.ctx.currentTime;
    if (!this.enabled) {
      this.humGain.gain.setTargetAtTime(0, now, 0.15);
      return;
    }
    // MP3 BGM과 조화되도록 형광등 험은 백룸에서만 은은하게 유지
    const target = this.mode === 'backroom' ? 0.018 : 0.002;
    this.humGain.gain.setTargetAtTime(target, now, 0.35);
    this.humOsc1.frequency.setTargetAtTime(this.mode === 'backroom' ? 60 : 48, now, 0.2);
  }

  playFootstep() {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(this.mode === 'backroom' ? 92 : 112, now);
    osc.frequency.exponentialRampToValueAtTime(36, now + 0.07);
    g.gain.setValueAtTime(0.052, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  playKnock() {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    [0, 0.17, 0.34].forEach((offset) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(195, now + offset);
      osc.frequency.exponentialRampToValueAtTime(72, now + offset + 0.065);
      g.gain.setValueAtTime(0.14, now + offset);
      g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.08);
      osc.connect(g);
      g.connect(this.ctx.destination);
      osc.start(now + offset);
      osc.stop(now + offset + 0.09);
    });
  }

  playStairs() {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    [0, 0.14, 0.28, 0.42].forEach((offset, i) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(120 + i * 8, now + offset);
      osc.frequency.exponentialRampToValueAtTime(48, now + offset + 0.07);
      g.gain.setValueAtTime(0.08, now + offset);
      g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.09);
      osc.connect(g);
      g.connect(this.ctx.destination);
      osc.start(now + offset);
      osc.stop(now + offset + 0.1);
    });
  }

  playSwitchClunk() {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(240, now);
    osc.frequency.exponentialRampToValueAtTime(65, now + 0.09);
    g.gain.setValueAtTime(0.09, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  playSlidingDoor() {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(84, now);
    osc.frequency.linearRampToValueAtTime(52, now + 0.75);
    g.gain.setValueAtTime(0.055, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.8);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.82);
  }

  playElevatorChime() {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    [659.25, 523.25].forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const t0 = now + i * 0.22;
      g.gain.setValueAtTime(0.09, t0);
      g.gain.exponentialRampToValueAtTime(0.0008, t0 + 0.65);
      osc.connect(g);
      g.connect(this.ctx.destination);
      osc.start(t0);
      osc.stop(t0 + 0.68);
    });
  }

  playPickup() {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    [440, 660].forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.value = freq;
      const t0 = now + i * 0.08;
      g.gain.setValueAtTime(0.07, t0);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.22);
      osc.connect(g);
      g.connect(this.ctx.destination);
      osc.start(t0);
      osc.stop(t0 + 0.24);
    });
  }

  playDrink() {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    // 부드러운 물 넘김 + 회복 차임
    [260, 340, 523.25, 659.25].forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = i < 2 ? 'sine' : 'triangle';
      const t0 = now + i * 0.095;
      osc.frequency.setValueAtTime(freq, t0);
      if (i < 2) osc.frequency.exponentialRampToValueAtTime(freq * 1.35, t0 + 0.08);
      g.gain.setValueAtTime(i < 2 ? 0.085 : 0.065, t0);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + (i < 2 ? 0.09 : 0.32));
      osc.connect(g);
      g.connect(this.ctx.destination);
      osc.start(t0);
      osc.stop(t0 + 0.35);
    });
  }

  playEmptyClick() {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(170, now);
    osc.frequency.exponentialRampToValueAtTime(95, now + 0.08);
    g.gain.setValueAtTime(0.06, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  playHeartbeat(intensity = 0.6) {
    if (!this.enabled || !this.ctx) return;
    const nowMs = performance.now();
    const interval = Math.max(360, 920 - intensity * 480);
    if (nowMs - this.lastHeartbeatAt < interval) return;
    this.lastHeartbeatAt = nowMs;

    const now = this.ctx.currentTime;
    [0, 0.16].forEach((offset, idx) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(idx === 0 ? 64 : 52, now + offset);
      osc.frequency.exponentialRampToValueAtTime(28, now + offset + 0.12);
      g.gain.setValueAtTime(0.12 * intensity, now + offset);
      g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.14);
      osc.connect(g);
      g.connect(this.ctx.destination);
      osc.start(now + offset);
      osc.stop(now + offset + 0.15);
    });
  }
}
