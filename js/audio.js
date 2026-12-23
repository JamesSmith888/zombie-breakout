/* 尸潮突围：零号疫区 — WebAudio 合成音效与暗色氛围配乐（零外链） */
(function () {
  'use strict';
  const ZB = (window.ZB = window.ZB || {});

  class AudioEngine {
    constructor() {
      this.ctx = null;
      this.master = null;
      this.sfxGain = null;
      this.musicGain = null;
      this.noiseBuf = null;
      this.muted = false;
      this.musicOn = false;
      this.musicPaused = false;
      this.musicMode = 'explore';
      this.timer = null;
      this.step = 0;
      this.nextTime = 0;
      try { this.muted = localStorage.getItem('zb_muted') === '1'; } catch (e) { /* ignore */ }
    }
    init() {
      if (this.ctx) return true;
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      try {
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        this.master.gain.value = this.muted ? 0 : 0.9;
        this.master.connect(this.ctx.destination);
        this.sfxGain = this.ctx.createGain();
        this.sfxGain.gain.value = 0.85;
        this.sfxGain.connect(this.master);
        this.musicGain = this.ctx.createGain();
        this.musicGain.gain.value = 0.0;
        this.musicGain.connect(this.master);
        // 噪声缓冲
        const len = this.ctx.sampleRate * 1.2;
        const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        const d = buf.getChannelData(0);
        for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
        this.noiseBuf = buf;
        return true;
      } catch (e) {
        this.ctx = null;
        return false;
      }
    }
    resume() {
      if (!this.init()) return;
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    }
    setMuted(m) {
      this.muted = !!m;
      try { localStorage.setItem('zb_muted', this.muted ? '1' : '0'); } catch (e) { /* ignore */ }
      if (this.master && this.ctx) {
        this.master.gain.setTargetAtTime(this.muted ? 0 : 0.9, this.ctx.currentTime, 0.04);
      }
    }
    toggleMuted() {
      this.setMuted(!this.muted);
      return this.muted;
    }

    /* ---------------- 基础发声 ---------------- */
    tone(opt) {
      if (!this.ctx || this.muted) return;
      const t0 = this.ctx.currentTime + (opt.delay || 0);
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = opt.type || 'sine';
      osc.frequency.setValueAtTime(Math.max(20, opt.freq), t0);
      if (opt.freqEnd) osc.frequency.exponentialRampToValueAtTime(Math.max(20, opt.freqEnd), t0 + opt.dur);
      const vol = opt.vol === undefined ? 0.1 : opt.vol;
      const atk = opt.attack === undefined ? 0.006 : opt.attack;
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t0 + atk);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + opt.dur);
      let node = osc;
      if (opt.lp) {
        const f = this.ctx.createBiquadFilter();
        f.type = 'lowpass'; f.frequency.setValueAtTime(opt.lp, t0);
        if (opt.lpEnd) f.frequency.exponentialRampToValueAtTime(opt.lpEnd, t0 + opt.dur);
        osc.connect(f); node = f;
      }
      node.connect(g);
      g.connect(opt.dest || this.sfxGain);
      osc.start(t0);
      osc.stop(t0 + opt.dur + 0.05);
    }
    noise(opt) {
      if (!this.ctx || this.muted || !this.noiseBuf) return;
      const t0 = this.ctx.currentTime + (opt.delay || 0);
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuf;
      src.loop = true;
      const f = this.ctx.createBiquadFilter();
      f.type = opt.type || 'lowpass';
      f.frequency.setValueAtTime(Math.max(30, opt.freq || 1000), t0);
      if (opt.freqEnd) f.frequency.exponentialRampToValueAtTime(Math.max(30, opt.freqEnd), t0 + opt.dur);
      f.Q.value = opt.q || 0.8;
      const g = this.ctx.createGain();
      const vol = opt.vol === undefined ? 0.1 : opt.vol;
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t0 + (opt.attack || 0.005));
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + opt.dur);
      src.connect(f); f.connect(g); g.connect(opt.dest || this.sfxGain);
      src.start(t0);
      src.stop(t0 + opt.dur + 0.05);
    }

    /* ---------------- 音效 ---------------- */
    play(name) {
      if (!this.ctx || this.muted) return;
      switch (name) {
        case 'shoot':
        case 'shoot_pistol':
          this.noise({ dur: 0.045, vol: 0.065, type: 'highpass', freq: 1200, freqEnd: 700 });
          this.tone({ type: 'square', freq: 540, freqEnd: 160, dur: 0.055, vol: 0.045, lp: 1600 });
          break;
        case 'shoot_shotgun':
          this.noise({ dur: 0.13, vol: 0.14, type: 'lowpass', freq: 1900, freqEnd: 260 });
          this.tone({ type: 'square', freq: 190, freqEnd: 58, dur: 0.12, vol: 0.1, lp: 900 });
          break;
        case 'shoot_smg':
          this.noise({ dur: 0.032, vol: 0.05, type: 'highpass', freq: 1600, freqEnd: 900 });
          this.tone({ type: 'square', freq: 660, freqEnd: 230, dur: 0.04, vol: 0.035, lp: 2000 });
          break;
        case 'shoot_rifle':
          this.noise({ dur: 0.07, vol: 0.09, type: 'bandpass', freq: 1500, freqEnd: 500, q: 0.8 });
          this.tone({ type: 'sawtooth', freq: 320, freqEnd: 85, dur: 0.085, vol: 0.065, lp: 1300 });
          break;
        case 'hit':
          this.noise({ dur: 0.035, vol: 0.06, type: 'bandpass', freq: 1900, q: 1.2 });
          break;
        case 'crit':
          this.tone({ type: 'triangle', freq: 1300, freqEnd: 700, dur: 0.09, vol: 0.08 });
          this.noise({ dur: 0.05, vol: 0.07, type: 'bandpass', freq: 2600, q: 1.4 });
          break;
        case 'kill':
          this.tone({ type: 'sawtooth', freq: 190, freqEnd: 52, dur: 0.22, vol: 0.09, lp: 700 });
          this.noise({ dur: 0.16, vol: 0.06, type: 'lowpass', freq: 700, freqEnd: 180 });
          break;
        case 'bossHurt':
          this.tone({ type: 'sawtooth', freq: 140, freqEnd: 80, dur: 0.12, vol: 0.05, lp: 500 });
          break;
        case 'hurt':
          this.tone({ type: 'sawtooth', freq: 230, freqEnd: 68, dur: 0.26, vol: 0.14, lp: 900 });
          this.noise({ dur: 0.2, vol: 0.1, type: 'lowpass', freq: 900, freqEnd: 200 });
          break;
        case 'jump':
          this.tone({ type: 'sine', freq: 270, freqEnd: 540, dur: 0.13, vol: 0.07 });
          break;
        case 'doubleJump':
          this.tone({ type: 'triangle', freq: 380, freqEnd: 760, dur: 0.13, vol: 0.07 });
          break;
        case 'dash':
          this.noise({ dur: 0.17, vol: 0.1, type: 'bandpass', freq: 500, freqEnd: 2200, q: 1.1 });
          this.tone({ type: 'sine', freq: 180, freqEnd: 420, dur: 0.15, vol: 0.05 });
          break;
        case 'pickup':
          this.tone({ type: 'sine', freq: 660, dur: 0.08, vol: 0.08 });
          this.tone({ type: 'sine', freq: 990, dur: 0.12, vol: 0.08, delay: 0.06 });
          break;
        case 'heal':
          this.tone({ type: 'sine', freq: 520, freqEnd: 780, dur: 0.2, vol: 0.08 });
          this.tone({ type: 'sine', freq: 780, dur: 0.2, vol: 0.05, delay: 0.08 });
          break;
        case 'equip':
          [440, 660, 880].forEach((f, i) => this.tone({ type: 'triangle', freq: f, dur: 0.12, vol: 0.075, delay: i * 0.055 }));
          break;
        case 'serum':
          [523, 659, 784, 1046].forEach((f, i) => this.tone({ type: 'triangle', freq: f, dur: 0.15, vol: 0.07, delay: i * 0.06 }));
          break;
        case 'explosion':
          this.noise({ dur: 0.34, vol: 0.16, type: 'lowpass', freq: 900, freqEnd: 90 });
          this.tone({ type: 'sine', freq: 95, freqEnd: 32, dur: 0.32, vol: 0.16 });
          break;
        case 'spit':
          this.tone({ type: 'sawtooth', freq: 160, freqEnd: 70, dur: 0.22, vol: 0.08, lp: 600 });
          this.noise({ dur: 0.14, vol: 0.07, type: 'bandpass', freq: 700, q: 1 });
          break;
        case 'acid':
          this.noise({ dur: 0.22, vol: 0.06, type: 'highpass', freq: 1600, freqEnd: 3200 });
          break;
        case 'slam':
          this.noise({ dur: 0.48, vol: 0.18, type: 'lowpass', freq: 380, freqEnd: 70 });
          this.tone({ type: 'sine', freq: 84, freqEnd: 28, dur: 0.5, vol: 0.2 });
          break;
        case 'charge':
          this.noise({ dur: 0.42, vol: 0.1, type: 'lowpass', freq: 160, freqEnd: 620 });
          this.tone({ type: 'sawtooth', freq: 55, freqEnd: 95, dur: 0.4, vol: 0.07, lp: 400 });
          break;
        case 'roar':
          this.tone({ type: 'sawtooth', freq: 96, freqEnd: 46, dur: 0.8, vol: 0.16, lp: 480, lpEnd: 260 });
          this.tone({ type: 'square', freq: 142, freqEnd: 62, dur: 0.7, vol: 0.06, lp: 600, delay: 0.03 });
          this.noise({ dur: 0.75, vol: 0.11, type: 'lowpass', freq: 560, freqEnd: 180 });
          break;
        case 'telegraph':
          this.tone({ type: 'triangle', freq: 880, freqEnd: 660, dur: 0.12, vol: 0.05 });
          break;
        case 'waveClear':
          [392, 523, 659].forEach((f, i) => this.tone({ type: 'triangle', freq: f, dur: 0.22, vol: 0.07, delay: i * 0.09 }));
          break;
        case 'portal':
          this.tone({ type: 'sine', freq: 220, freqEnd: 880, dur: 0.5, vol: 0.07 });
          this.tone({ type: 'sine', freq: 330, freqEnd: 1320, dur: 0.5, vol: 0.04, delay: 0.06 });
          break;
        case 'buff':
          [523, 659, 784, 1046, 1318].forEach((f, i) => this.tone({ type: 'triangle', freq: f, dur: 0.2, vol: 0.075, delay: i * 0.07 }));
          break;
        case 'click':
          this.tone({ type: 'square', freq: 760, dur: 0.035, vol: 0.035 });
          break;
        case 'deny':
          this.tone({ type: 'square', freq: 180, dur: 0.09, vol: 0.05 });
          this.tone({ type: 'square', freq: 140, dur: 0.11, vol: 0.05, delay: 0.1 });
          break;
        case 'victory':
          [392, 523, 659, 784, 1046, 1318].forEach((f, i) => this.tone({ type: 'triangle', freq: f, dur: 0.5, vol: 0.085, delay: i * 0.11 }));
          break;
        case 'gameover':
          [330, 262, 196, 131].forEach((f, i) => this.tone({ type: 'sawtooth', freq: f, dur: 0.45, vol: 0.075, lp: 700, delay: i * 0.16 }));
          break;
        default:
          break;
      }
    }

    /* ---------------- 氛围配乐 ---------------- */
    startMusic(mode) {
      if (!this.init()) return;
      this.stopMusic();
      this.musicOn = true;
      this.musicPaused = false;
      this.musicMode = mode || 'explore';
      this.step = 0;
      this.nextTime = this.ctx.currentTime + 0.08;
      this.musicGain.gain.cancelScheduledValues(this.ctx.currentTime);
      this.musicGain.gain.setTargetAtTime(0.62, this.ctx.currentTime, 0.4);
      this.timer = setInterval(() => this._schedule(), 70);
      this._schedule();
    }
    stopMusic() {
      this.musicOn = false;
      if (this.timer) { clearInterval(this.timer); this.timer = null; }
      if (this.ctx && this.musicGain) {
        this.musicGain.gain.cancelScheduledValues(this.ctx.currentTime);
        this.musicGain.gain.setTargetAtTime(0.0, this.ctx.currentTime, 0.12);
      }
    }
    setMusicMode(mode) {
      if (this.musicMode === mode) return;
      this.musicMode = mode;
      this.step = 0;
    }
    pauseMusic(p) {
      this.musicPaused = p;
      if (this.ctx && this.musicGain) {
        this.musicGain.gain.setTargetAtTime(p ? 0.14 : 0.62, this.ctx.currentTime, 0.08);
      }
    }
    _schedule() {
      if (!this.musicOn || !this.ctx) return;
      if (this.musicPaused) {
        this.nextTime = this.ctx.currentTime + 0.1;
        return;
      }
      const stepDur = this.musicMode === 'boss' ? 0.132 : 0.168;
      while (this.nextTime < this.ctx.currentTime + 0.22) {
        this._playStep(this.step, this.nextTime - this.ctx.currentTime);
        this.step++;
        this.nextTime += stepDur;
      }
    }
    _playStep(step, delay) {
      if (this.muted) return;
      const boss = this.musicMode === 'boss';
      const bar = Math.floor(step / 16) % 4;
      const s = step % 16;
      // 根音进行：Dm -> Bb -> C -> A
      const roots = boss ? [73.42, 69.3, 65.41, 58.27] : [73.42, 58.27, 65.41, 55.0];
      const root = roots[bar];
      const bassPat = boss ? [1, 0, 1, 0, 1, 1, 0, 1, 1, 0, 1, 0, 1, 1, 0, 1] : [1, 0, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 0, 1, 0];
      if (bassPat[s]) {
        this.tone({ type: 'sawtooth', freq: root, dur: 0.24, vol: boss ? 0.12 : 0.095, delay, lp: boss ? 520 : 340, dest: this.musicGain, attack: 0.02 });
        if (s === 0 || s === 8) {
          this.tone({ type: 'sine', freq: root * 2, dur: 0.3, vol: 0.05, delay, dest: this.musicGain, attack: 0.05 });
        }
      }
      // 底鼓
      const kickSteps = boss ? [0, 3, 6, 8, 11, 14] : [0, 8, 10];
      if (kickSteps.indexOf(s) !== -1) {
        this.tone({ type: 'sine', freq: 110, freqEnd: 42, dur: 0.17, vol: boss ? 0.2 : 0.15, delay, dest: this.musicGain });
      }
      // 军鼓/踩镲
      if (s % 4 === 2 || (boss && s % 8 === 7)) {
        this.noise({ dur: 0.05, vol: boss ? 0.06 : 0.04, type: 'highpass', freq: 5200, delay, dest: this.musicGain });
      }
      if (boss && (s === 4 || s === 12)) {
        this.noise({ dur: 0.12, vol: 0.07, type: 'bandpass', freq: 1800, q: 0.8, delay, dest: this.musicGain });
      }
      // 暗色琶音
      const arpNotes = boss ? [293.66, 349.23, 440, 523.25, 587.33, 698.46] : [220, 261.63, 329.63, 392, 440, 329.63];
      const arpPat = boss ? [1, 1, 0, 1, 1, 0, 1, 1, 1, 0, 1, 1, 0, 1, 1, 0] : [1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 0];
      if (arpPat[s]) {
        const idx = (Math.floor(step / 2) + bar * 2) % arpNotes.length;
        this.tone({ type: boss ? 'sawtooth' : 'triangle', freq: arpNotes[idx], dur: boss ? 0.14 : 0.22, vol: boss ? 0.035 : 0.04, delay, lp: boss ? 1800 : 1100, dest: this.musicGain, attack: 0.02 });
      }
      // 偶发低频氛围
      if (s === 0 && bar % 2 === 0) {
        this.tone({ type: 'sine', freq: root / 2, dur: 1.4, vol: 0.08, delay, dest: this.musicGain, attack: 0.3 });
      }
    }
  }

  ZB.Audio = new AudioEngine();
})();
