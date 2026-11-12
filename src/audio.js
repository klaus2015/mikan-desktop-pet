/* Mikan — synthesised voice.
 * No audio assets: every sound is built from oscillators and filtered noise,
 * so the whole cat stays a few hundred KB of source.
 */
(function () {
  function MikanAudio() {
    this.ctx = null;
    this.master = null;
    this.enabled = true;
    this.purr = null;
    this.lastClack = 0;
  }

  MikanAudio.prototype.init = function () {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    this.ctx = new Ctx();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.55;
    this.master.connect(this.ctx.destination);

    // 2s of white noise, reused by every noisy voice
    const len = this.ctx.sampleRate * 2;
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    this.noise = buf;
  };

  MikanAudio.prototype.ok = function () {
    if (!this.enabled) return false;
    this.init();
    return !!this.ctx;
  };

  MikanAudio.prototype.setEnabled = function (on) {
    this.enabled = on;
    if (!on) this.stopPurr();
    if (this.master) this.master.gain.value = on ? 0.55 : 0;
  };

  MikanAudio.prototype.noiseSource = function () {
    const s = this.ctx.createBufferSource();
    s.buffer = this.noise;
    s.loop = true;
    return s;
  };

  // ------------------------------------------------------------- purr

  MikanAudio.prototype.startPurr = function () {
    if (!this.ok() || this.purr) return;
    const c = this.ctx;
    const src = this.noiseSource();
    const lp = c.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 220;
    lp.Q.value = 6;

    const rumble = c.createGain();
    rumble.gain.value = 0.5;

    // 24 Hz pulse is what makes it read as a purr rather than a hiss
    const lfo = c.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.value = 24;
    const lfoDepth = c.createGain();
    lfoDepth.gain.value = 0.45;

    const out = c.createGain();
    out.gain.value = 0;
    out.gain.linearRampToValueAtTime(0.16, c.currentTime + 0.35);

    src.connect(lp);
    lp.connect(rumble);
    lfo.connect(lfoDepth);
    lfoDepth.connect(rumble.gain);
    rumble.connect(out);
    out.connect(this.master);

    src.start();
    lfo.start();
    this.purr = { src, lfo, out };
  };

  MikanAudio.prototype.stopPurr = function () {
    if (!this.purr || !this.ctx) return;
    const { src, lfo, out } = this.purr;
    this.purr = null;
    const t = this.ctx.currentTime;
    try {
      out.gain.cancelScheduledValues(t);
      out.gain.setValueAtTime(out.gain.value, t);
      out.gain.linearRampToValueAtTime(0, t + 0.25);
      src.stop(t + 0.3);
      lfo.stop(t + 0.3);
    } catch (_) {}
  };

  // ------------------------------------------------------------- voices

  MikanAudio.prototype.meow = function (pitch) {
    if (!this.ok()) return;
    const c = this.ctx;
    const t = c.currentTime;
    const p = pitch || 1;

    const osc = c.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(400 * p, t);
    osc.frequency.exponentialRampToValueAtTime(660 * p, t + 0.07);
    osc.frequency.exponentialRampToValueAtTime(360 * p, t + 0.34);

    const bp = c.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 4;
    bp.frequency.setValueAtTime(650 * p, t);
    bp.frequency.linearRampToValueAtTime(1150 * p, t + 0.12);

    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.16, t + 0.035);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.4);

    osc.connect(bp);
    bp.connect(g);
    g.connect(this.master);
    osc.start(t);
    osc.stop(t + 0.45);
  };

  // short questioning chirp for "you poked me"
  MikanAudio.prototype.mrrp = function () {
    if (!this.ok()) return;
    const c = this.ctx;
    const t = c.currentTime;
    const osc = c.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(330, t);
    osc.frequency.exponentialRampToValueAtTime(620, t + 0.06);
    osc.frequency.exponentialRampToValueAtTime(420, t + 0.16);

    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.14, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);

    osc.connect(g);
    g.connect(this.master);
    osc.start(t);
    osc.stop(t + 0.22);
  };

  MikanAudio.prototype.hiss = function () {
    if (!this.ok()) return;
    const c = this.ctx;
    const t = c.currentTime;
    const src = this.noiseSource();
    const bp = c.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 3200;
    bp.Q.value = 1.2;
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.1, t + 0.04);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.42);
    src.connect(bp);
    bp.connect(g);
    g.connect(this.master);
    src.start(t);
    src.stop(t + 0.45);
  };

  MikanAudio.prototype.clack = function (volume) {
    if (!this.ok()) return;
    const now = performance.now();
    if (now - this.lastClack < 55) return;   // don't machine-gun the noise
    this.lastClack = now;
    const c = this.ctx;
    const t = c.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noise;
    src.playbackRate.value = 0.8 + Math.random() * 0.5;
    const hp = c.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 1800;
    const g = c.createGain();
    const v = (volume || 1) * 0.05;
    g.gain.setValueAtTime(v, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.045);
    src.connect(hp);
    hp.connect(g);
    g.connect(this.master);
    src.start(t, Math.random() * 1.5);
    src.stop(t + 0.06);
  };

  MikanAudio.prototype.steam = function () {
    if (!this.ok()) return;
    const c = this.ctx;
    const t = c.currentTime;
    const src = this.noiseSource();
    const lp = c.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 3600;
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.045, t + 0.05);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
    src.connect(lp);
    lp.connect(g);
    g.connect(this.master);
    src.start(t);
    src.stop(t + 0.55);
  };

  window.MikanAudio = MikanAudio;
})();
