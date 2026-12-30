// Procedurální zvukový syntezátor (Web Audio API) bez externích souborů

class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.rainNode = null;
    this.rainGain = null;
    this.lastHeartbeat = 0;
  }

  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    this.ctx = new AudioCtx();
  }

  setMuted(m) {
    this.muted = Boolean(m);
    if (this.rainGain && this.ctx) {
      this.rainGain.gain.setTargetAtTime(this.muted ? 0 : 0.08, this.ctx.currentTime, 0.15);
    }
  }

  toggleMute() {
    this.setMuted(!this.muted);
    return this.muted;
  }

  ready() {
    if (this.muted) return false;
    if (!this.ctx) this.unlock();
    return Boolean(this.ctx && this.ctx.state === 'running');
  }

  playTone(freq, endFreq, dur, type = 'sine', vol = 0.12) {
    if (!this.ready()) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t + dur);
    }
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  playNoise(dur, filterFreq = 900, q = 1, vol = 0.2, type = 'bandpass') {
    if (!this.ready()) return;
    const t = this.ctx.currentTime;
    const sampleCount = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buf = this.ctx.createBuffer(1, sampleCount, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;

    const filter = this.ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.setValueAtTime(filterFreq, t);
    filter.Q.setValueAtTime(q, t);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    src.start(t);
    src.stop(t + dur + 0.02);
  }

  playShot(kind = 'miss') {
    if (!this.ready()) return;
    // Dobová puška — ostrý třesk + hluboký dozvuk
    this.playNoise(0.32, 1100, 0.7, 0.34, 'lowpass');
    this.playTone(170, 38, 0.28, 'sawtooth', 0.16);
    if (kind === 'agent') {
      setTimeout(() => {
        this.playTone(520, 740, 0.14, 'triangle', 0.12);
        this.playTone(780, 1040, 0.22, 'sine', 0.1);
      }, 90);
    } else if (kind === 'civ') {
      setTimeout(() => {
        this.playTone(190, 95, 0.32, 'sawtooth', 0.13);
      }, 80);
    }
  }

  playEmpty() {
    this.playTone(420, 260, 0.05, 'square', 0.06);
  }

  playAmmoRegen() {
    this.playTone(520, 680, 0.09, 'triangle', 0.06);
  }

  playPickup() {
    this.playTone(420, 560, 0.11, 'triangle', 0.1);
    setTimeout(() => this.playTone(560, 740, 0.14, 'triangle', 0.09), 90);
  }

  playDropoff() {
    this.playTone(440, 440, 0.1, 'triangle', 0.1);
    setTimeout(() => this.playTone(554, 554, 0.1, 'triangle', 0.1), 85);
    setTimeout(() => this.playTone(659, 659, 0.22, 'triangle', 0.11), 170);
  }

  playUmbrella() {
    this.playNoise(0.11, 2200, 2.2, 0.07, 'bandpass');
  }

  playAbility(name) {
    if (name === 'smoke') {
      this.playNoise(0.75, 550, 0.8, 0.14, 'lowpass');
    } else if (name === 'commotion') {
      this.playTone(620, 290, 0.22, 'sawtooth', 0.1);
      this.playNoise(0.25, 1600, 1.4, 0.09, 'bandpass');
    } else if (name === 'flare') {
      this.playNoise(0.5, 2400, 1.8, 0.12, 'bandpass');
      this.playTone(300, 1100, 0.35, 'sine', 0.09);
    } else if (name === 'barricade') {
      this.playTone(150, 70, 0.16, 'square', 0.12);
      this.playNoise(0.15, 700, 1.1, 0.14, 'lowpass');
    } else if (name === 'ability_dossier' || name === 'dossier_alert') {
      this.playTone(660, 440, 0.18, 'triangle', 0.12);
      setTimeout(() => this.playTone(440, 660, 0.22, 'triangle', 0.1), 140);
    } else {
      this.playTone(380, 620, 0.16, 'sine', 0.09);
    }
  }

  playEventWarn() {
    this.playTone(360, 360, 0.14, 'triangle', 0.09);
    setTimeout(() => this.playTone(420, 420, 0.16, 'triangle', 0.09), 180);
  }

  playEventStart(id) {
    if (id === 'BLACKOUT' || id === 'PATROL_CHECK') {
      // Tlumená dobová siréna
      this.playTone(280, 520, 0.65, 'sawtooth', 0.07);
      setTimeout(() => this.playTone(520, 260, 0.75, 'sawtooth', 0.07), 650);
    } else if (id === 'BROADCAST') {
      // Prasknutí amplionu
      this.playNoise(0.28, 1800, 3.0, 0.1, 'bandpass');
      this.playTone(880, 660, 0.18, 'sine', 0.08);
    } else if (id === 'RAIN') {
      this.playNoise(0.45, 900, 0.6, 0.11, 'lowpass');
    } else if (id === 'FOG') {
      this.playNoise(1.1, 320, 0.7, 0.1, 'lowpass');
    } else if (id === 'BELLS') {
      this.playBellToll();
    }
  }

  playTramBell() {
    this.playTone(1320, 1280, 0.14, 'sine', 0.08);
    setTimeout(() => this.playTone(1320, 1280, 0.16, 'sine', 0.075), 140);
  }

  playBellToll() {
    this.playTone(196, 194, 1.4, 'triangle', 0.13);
    this.playTone(392, 389, 1.0, 'sine', 0.06);
    setTimeout(() => {
      this.playTone(196, 194, 1.4, 'triangle', 0.11);
      this.playTone(392, 389, 1.0, 'sine', 0.05);
    }, 1150);
  }

  playIntelPing() {
    this.playTone(880, 880, 0.07, 'sine', 0.07);
    setTimeout(() => this.playTone(1046, 1046, 0.12, 'sine', 0.075), 95);
  }

  playCameraClick() {
    this.playNoise(0.06, 2600, 2.0, 0.12, 'highpass');
    setTimeout(() => this.playTone(320, 180, 0.04, 'square', 0.05), 40);
  }

  playPaper() {
    this.playNoise(0.14, 1800, 1.2, 0.06, 'bandpass');
  }

  playRoundStart() {
    this.playTone(293, 293, 0.12, 'triangle', 0.1);
    setTimeout(() => this.playTone(440, 440, 0.28, 'triangle', 0.12), 140);
  }

  playRoundEnd(won) {
    if (won) {
      this.playTone(392, 392, 0.16, 'triangle', 0.11);
      setTimeout(() => this.playTone(494, 494, 0.16, 'triangle', 0.11), 150);
      setTimeout(() => this.playTone(587, 587, 0.34, 'triangle', 0.12), 300);
    } else {
      this.playTone(330, 293, 0.24, 'sawtooth', 0.08);
      setTimeout(() => this.playTone(261, 196, 0.42, 'sawtooth', 0.08), 240);
    }
  }

  playHeartbeat(intensity = 0.5) {
    const now = performance.now();
    const interval = Math.max(420, 1050 - intensity * 560);
    if (now - this.lastHeartbeat < interval) return;
    this.lastHeartbeat = now;
    const vol = 0.05 + intensity * 0.09;
    this.playTone(72, 42, 0.11, 'sine', vol);
    setTimeout(() => this.playTone(64, 38, 0.09, 'sine', vol * 0.72), 120);
  }

  setRainActive(active) {
    if (!this.ctx) {
      if (!active) return;
      this.unlock();
      if (!this.ctx) return;
    }
    if (active) {
      if (!this.rainNode) {
        const len = this.ctx.sampleRate * 2;
        const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < len; i++) {
          data[i] = Math.random() * 2 - 1;
        }
        const src = this.ctx.createBufferSource();
        src.buffer = buf;
        src.loop = true;

        const filter = this.ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.value = 1400;
        filter.Q.value = 0.45;

        const gain = this.ctx.createGain();
        gain.gain.value = 0;

        src.connect(filter);
        filter.connect(gain);
        gain.connect(this.ctx.destination);
        src.start();
        this.rainNode = src;
        this.rainGain = gain;
      }
      this.rainGain.gain.setTargetAtTime(this.muted ? 0 : 0.08, this.ctx.currentTime, 0.35);
    } else if (this.rainGain) {
      this.rainGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.4);
    }
  }
}

export const sound = new SoundEngine();
