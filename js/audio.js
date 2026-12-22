/* Web Audio API による効果音（外部ファイルなし） */
(function (global) {
  'use strict';
  let ctx = null;
  let enabled = true;

  function ac() {
    if (!enabled) return null;
    try {
      if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
      if (ctx.state === 'suspended') ctx.resume();
      return ctx;
    } catch (e) { return null; }
  }

  function tone(freq, dur, type, vol, when, slideTo) {
    const c = ac(); if (!c) return;
    const t0 = c.currentTime + (when || 0);
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, t0);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol || 0.08, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g).connect(c.destination);
    o.start(t0); o.stop(t0 + dur + 0.02);
  }

  function noise(dur, vol, when, filterFreq) {
    const c = ac(); if (!c) return;
    const t0 = c.currentTime + (when || 0);
    const len = Math.max(1, Math.floor(c.sampleRate * dur));
    const buf = c.createBuffer(1, len, c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = c.createBufferSource(); src.buffer = buf;
    const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = filterFreq || 1200; f.Q.value = 0.8;
    const g = c.createGain(); g.gain.value = vol || 0.08;
    src.connect(f).connect(g).connect(c.destination);
    src.start(t0);
  }

  const SFX = {
    click()   { tone(620, 0.06, 'triangle', 0.05); },
    select()  { tone(520, 0.05, 'sine', 0.05); tone(780, 0.07, 'sine', 0.04, 0.045); },
    draw()    { noise(0.09, 0.05, 0, 2200); tone(880, 0.05, 'sine', 0.03); },
    summon()  { noise(0.22, 0.09, 0, 600); tone(220, 0.22, 'sawtooth', 0.05, 0, 520); },
    attack()  { noise(0.18, 0.12, 0, 900); tone(180, 0.18, 'sawtooth', 0.07, 0, 70); },
    hit()     { tone(90, 0.25, 'square', 0.1); noise(0.2, 0.12, 0, 350); },
    support() { tone(660, 0.1, 'sine', 0.06); tone(990, 0.12, 'sine', 0.06, 0.08); tone(1320, 0.18, 'sine', 0.05, 0.16); },
    resolve() { tone(880, 0.09, 'triangle', 0.05); tone(1175, 0.12, 'triangle', 0.045, 0.07); },
    ko()      { tone(300, 0.3, 'sawtooth', 0.07, 0, 80); noise(0.25, 0.08, 0, 500); },
    heal()    { tone(523, 0.1, 'sine', 0.05); tone(659, 0.1, 'sine', 0.05, 0.08); tone(784, 0.16, 'sine', 0.05, 0.16); },
    error()   { tone(180, 0.14, 'square', 0.05); },
    turn()    { tone(440, 0.09, 'triangle', 0.05); tone(660, 0.12, 'triangle', 0.05, 0.09); },
    win()     { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.25, 'triangle', 0.07, i * 0.13)); },
    lose()    { [440, 370, 294, 220].forEach((f, i) => tone(f, 0.28, 'sine', 0.06, i * 0.16)); },
    win2()    { this.win(); },
    /* カットイン演出用: 駆け抜けるようなスォッシュ + 高音チャイム */
    cutin()   { noise(0.34, 0.10, 0, 1500); tone(220, 0.30, 'sawtooth', 0.055, 0, 760); tone(880, 0.16, 'sine', 0.05, 0.10); tone(1320, 0.20, 'triangle', 0.045, 0.17); },
    ripple()  { noise(0.26, 0.055, 0, 1900); tone(560, 0.22, 'sine', 0.04, 0, 280); },
    popup()   { tone(740, 0.055, 'triangle', 0.05); tone(1080, 0.07, 'sine', 0.04, 0.045); }
  };   // 効果音はすべてユーザー操作後（AudioContextのresume後）にのみ鳴る

  function unlock() {
    try { if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)(); if (ctx.state === 'suspended') ctx.resume(); } catch (e) { /* ignore */ }
  }

  global.NC = global.NC || {};
  global.NC.SFX = new Proxy(SFX, {
    get(t, k) {
      if (k === 'setEnabled') return v => { enabled = !!v; if (enabled) ac(); };
      if (k === 'isEnabled') return () => enabled;
      if (k === 'unlock') return unlock;
      return t[k] || (() => {});
    }
  });
})(window);
