/* ============================================================
   NARUTOカード 体験ファンGAME — 効果音エンジン（和風×忍術TCG 本格サウンド）
   - sounds/*.mp3（事前生成の専用効果音：和太鼓・拍子木・琴・鈴・風切り・斬撃など）を
     AudioBufferSourceNode でゼロ遅延再生する。
   - 初回ユーザー操作で AudioContext を解錠し、裏で全音を fetch + decodeAudioData して
     AudioBuffer に保持（プリロード）。マスター段に DynamicsCompressorNode を通し、
     連打やチェーン連発でも音割れしない。
   - 未ロード時（通信失敗・デコード不可・解錠前の一部環境）は、矩形波やブザーを使わない
     内蔵の簡易合成（フィルタードノイズ＋柔らかいサイン）へ安全にフォールバックする。
   ============================================================ */
(function (global) {
  'use strict';

  var BASE = 'sounds/';
  var SOUNDS = {
    click:   { gain: 1.0, vary: 0.035 },
    select:  { gain: 1.0, vary: 0.02 },
    draw:    { gain: 1.0, vary: 0.045 },
    popup:   { gain: 1.0, vary: 0.02 },
    ripple:  { gain: 1.0, vary: 0.03 },
    summon:  { gain: 1.0, vary: 0.025 },
    attack:  { gain: 1.0, vary: 0.04 },
    hit:     { gain: 1.0, vary: 0.05 },
    ko:      { gain: 1.0, vary: 0.03 },
    support: { gain: 1.0, vary: 0.02 },
    cutin:   { gain: 1.0, vary: 0.0 },
    resolve: { gain: 1.0, vary: 0.02 },
    heal:    { gain: 1.0, vary: 0.01 },
    turn:    { gain: 1.0, vary: 0.01 },
    error:   { gain: 1.0, vary: 0.0 },
    win:     { gain: 1.0, vary: 0.0 },
    lose:    { gain: 1.0, vary: 0.0 }
  };
  var NAMES = Object.keys(SOUNDS);

  var ctx = null;
  var comp = null;
  var master = null;
  var enabled = true;
  var buffers = {};          // name -> AudioBuffer
  var pending = {};          // name -> Promise
  var loadPromise = null;
  var loadedCount = 0;
  var loadFailed = 0;
  var played = {};           // name -> 再生回数
  var playErrors = 0;
  var lastError = null;
  var noiseBuf = null;

  // ---------------------------------------------------------------- BGM（対戦中用 和風バトル曲）
  // sounds/bgm-battle.mp3 を AudioBufferSourceNode(loop) でループ再生する独立チャンネル。
  // SE とは別に ON/OFF・音量を設定でき、localStorage に保存する。
  // 読み込み失敗・自動再生ブロック時はコンソールエラーを出さず静かにスキップする。
  var BGM_URL = BASE + 'bgm-battle.mp3';
  var BGM_KEY_ENABLED = 'nc_bgm_enabled';
  var BGM_KEY_VOLUME = 'nc_bgm_volume';
  var BGM_MAX_GAIN = 0.4;      // 音量100% -> Gain 0.4（既定70% = Gain 0.28：SEの邪魔をしない控えめ設定）
  var bgmGain = null;          // BGMマスター（SEのコンプレッサーには通さず master へ直結）
  var bgmBuffer = null;
  var bgmLoading = null;
  var bgmFailed = false;
  var bgmActive = false;       // 対戦画面にいる間 true
  var bgmSrc = null;
  var bgmSrcGain = null;
  var bgmPlaying = false;
  var bgmStartErrors = 0;
  var bgmLastError = null;
  var bgmEnabled = true;       // デフォルトON（初回ユーザー操作後に解錠されて再生開始）
  var bgmVolume = 70;          // 0-100

  function readStore(k) { try { return global.localStorage.getItem(k); } catch (e) { return null; } }
  function writeStore(k, v) { try { global.localStorage.setItem(k, v); } catch (e) { /* ignore */ } }
  (function initBgmPrefs() {
    var e = readStore(BGM_KEY_ENABLED);
    if (e === '0' || e === 'false') bgmEnabled = false;
    var v = readStore(BGM_KEY_VOLUME);
    if (v != null && v !== '' && !isNaN(+v)) bgmVolume = Math.max(0, Math.min(100, +v));
  })();
  function bgmTargetGain() { return BGM_MAX_GAIN * (Math.max(0, Math.min(100, bgmVolume)) / 100); }

  function ensureCtx() {
    if (ctx) return ctx;
    var AC = global.AudioContext || global.webkitAudioContext;
    if (!AC) return null;
    try {
      try { ctx = new AC({ latencyHint: 'interactive' }); }
      catch (e0) { ctx = new AC(); }
      comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -14;   // 連打・チェーン連発でもここで押さえる
      comp.knee.value = 10;
      comp.ratio.value = 12;
      comp.attack.value = 0.003;
      comp.release.value = 0.18;
      master = ctx.createGain();
      master.gain.value = 0.9;
      comp.connect(master);
      master.connect(ctx.destination);
      bgmGain = ctx.createGain();
      bgmGain.gain.value = bgmTargetGain();
      bgmGain.connect(master);
    } catch (e) {
      ctx = null; comp = null; master = null; bgmGain = null;
    }
    return ctx;
  }

  function loadOne(c, name) {
    if (buffers[name]) return Promise.resolve(true);
    if (pending[name]) return pending[name];
    pending[name] = fetch(BASE + name + '.mp3', { cache: 'force-cache' })
      .then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.arrayBuffer();
      })
      .then(function (ab) {
        return new Promise(function (resolve, reject) {
          var settled = false;
          var ok = function (b) { if (!settled) { settled = true; resolve(b); } };
          var ng = function (e) { if (!settled) { settled = true; reject(e || new Error('decode failed')); } };
          try {
            var p = c.decodeAudioData(ab, ok, ng);
            if (p && typeof p.then === 'function') p.then(ok, ng);
          } catch (e) { ng(e); }
        });
      })
      .then(function (buf) {
        buffers[name] = buf;
        loadedCount = Object.keys(buffers).length;
        delete pending[name];
        return true;
      })
      .catch(function (e) {
        loadFailed = NAMES.length - Object.keys(buffers).length;
        lastError = name + ': ' + (e && e.message ? e.message : String(e));
        delete pending[name];
        return false;
      });
    return pending[name];
  }

  function preload() {
    var c = ensureCtx();
    if (!c) return Promise.resolve(0);
    if (loadPromise) return loadPromise;
    loadPromise = Promise.all(NAMES.map(function (n) { return loadOne(c, n); }))
      .then(function () { return Object.keys(buffers).length; });
    return loadPromise;
  }

  function unlock() {
    var c = ensureCtx();
    if (!c) return;
    if (c.state === 'suspended') {
      try {
        var p = c.resume();
        if (p && typeof p.then === 'function') p.then(function () { if (bgmActive && bgmEnabled) tryStartBgm(); }, function () { /* ignore */ });
      } catch (e) { /* ignore */ }
    }
    preload();
    loadBgm(c); // 初回操作でBGMも裏読み込み（失敗しても静かに）
    if (bgmActive && bgmEnabled && c.state === 'running') tryStartBgm();
  }

  // ---------------------------------------------------------------- BGM engine
  function loadBgm(c) {
    if (bgmBuffer) return Promise.resolve(true);
    if (bgmLoading) return bgmLoading;
    if (bgmFailed) return Promise.resolve(false);
    bgmLoading = fetch(BGM_URL, { cache: 'force-cache' })
      .then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.arrayBuffer();
      })
      .then(function (ab) {
        return new Promise(function (resolve, reject) {
          var settled = false;
          var ok = function (b) { if (!settled) { settled = true; resolve(b); } };
          var ng = function (e) { if (!settled) { settled = true; reject(e || new Error('decode failed')); } };
          try {
            var p = c.decodeAudioData(ab, ok, ng);
            if (p && typeof p.then === 'function') p.then(ok, ng);
          } catch (e) { ng(e); }
        });
      })
      .then(function (buf) {
        bgmBuffer = buf; bgmLoading = null; bgmFailed = false;
        if (bgmActive && bgmEnabled) tryStartBgm();
        return true;
      })
      .catch(function (e) {
        bgmFailed = true; bgmLoading = null;
        bgmLastError = e && e.message ? e.message : String(e);
        return false; // 失敗は静かに諦める（コンソールエラーなし）
      });
    return bgmLoading;
  }

  function tryResumeBgm() {
    if (!ctx) return;
    try {
      var p = ctx.resume();
      if (p && typeof p.then === 'function') p.then(function () {
        if (bgmActive && bgmEnabled && !bgmPlaying) tryStartBgm();
      }, function () { /* autoplay block: wait for user gesture */ });
    } catch (e) { /* ignore */ }
  }

  function tryStartBgm() {
    if (!bgmActive || !bgmEnabled) return;
    var c = ctx || ensureCtx();
    if (!c || !bgmGain) return;
    if (c.state !== 'running') { tryResumeBgm(); return; }
    if (bgmPlaying) return;
    if (!bgmBuffer) { loadBgm(c); return; }
    try {
      var t0 = c.currentTime;
      var src = c.createBufferSource();
      src.buffer = bgmBuffer;
      src.loop = true;
      var sg = c.createGain();
      sg.gain.setValueAtTime(0.0001, t0);
      sg.gain.linearRampToValueAtTime(1, t0 + 0.9); // フェードイン
      src.connect(sg); sg.connect(bgmGain);
      src.onended = function () {
        try { sg.disconnect(); } catch (e) { /* ignore */ }
        try { src.disconnect(); } catch (e) { /* ignore */ }
        if (bgmSrc === src) { bgmSrc = null; bgmSrcGain = null; bgmPlaying = false; }
      };
      src.start(0);
      bgmSrc = src; bgmSrcGain = sg; bgmPlaying = true;
    } catch (e) {
      bgmStartErrors++;
      bgmLastError = e && e.message ? e.message : String(e);
      bgmSrc = null; bgmSrcGain = null; bgmPlaying = false;
    }
  }

  function stopBgm(dur) {
    var c = ctx;
    var src = bgmSrc, sg = bgmSrcGain;
    bgmPlaying = false; bgmSrc = null; bgmSrcGain = null;
    if (!c || !src) return;
    var d = typeof dur === 'number' ? dur : 0.55;
    try {
      var t0 = c.currentTime;
      if (sg) {
        try { sg.gain.cancelScheduledValues(t0); } catch (e) { /* ignore */ }
        try { sg.gain.setValueAtTime(Math.max(sg.gain.value || 0, 0.0001), t0); } catch (e) { /* ignore */ }
        sg.gain.linearRampToValueAtTime(0.0001, t0 + d); // フェードアウト
      }
      src.stop(t0 + d + 0.05);
    } catch (e) {
      try { src.stop(); } catch (e2) { /* ignore */ }
    }
  }

  function applyBgmVolume() {
    var g = bgmTargetGain();
    if (bgmGain && ctx) {
      try {
        bgmGain.gain.setTargetAtTime(g, ctx.currentTime, 0.03);
      } catch (e) {
        try { bgmGain.gain.value = g; } catch (e2) { /* ignore */ }
      }
    }
  }

  // ---------------------------------------------------------------- 再生（専用音源）
  function playBuffer(c, name) {
    var buf = buffers[name];
    if (!buf) return false;
    var cfg = SOUNDS[name] || { gain: 1, vary: 0 };
    try {
      var src = c.createBufferSource();
      src.buffer = buf;
      if (cfg.vary) src.playbackRate.value = 1 + (Math.random() * 2 - 1) * cfg.vary;
      var g = c.createGain();
      g.gain.value = cfg.gain;
      src.connect(g);
      g.connect(comp);
      src.onended = function () { try { g.disconnect(); } catch (e) { /* ignore */ } };
      src.start(0);
      played[name] = (played[name] || 0) + 1;
      return true;
    } catch (e) {
      playErrors++;
      lastError = name + ': ' + (e && e.message ? e.message : String(e));
      return false;
    }
  }

  // ---------------------------------------------------------------- フォールバック（未ロード時のみ）
  // 矩形波・ブザーは使わず、フィルタードノイズと柔らかいサインだけで最低限の手触りを保つ
  var FALLBACK = {
    click:   { k: 'tap',    f: 620,  d: 0.055, g: 0.07 },
    select:  { k: 'chime',  f: 784,  d: 0.16,  g: 0.06 },
    draw:    { k: 'whoosh', f: 2200, d: 0.11,  g: 0.07 },
    popup:   { k: 'tap',    f: 760,  d: 0.07,  g: 0.05 },
    ripple:  { k: 'chime',  f: 620,  d: 0.22,  g: 0.05 },
    summon:  { k: 'thud',   f: 105,  d: 0.32,  g: 0.32 },
    attack:  { k: 'whoosh', f: 1700, d: 0.2,   g: 0.18 },
    hit:     { k: 'thud',   f: 85,   d: 0.26,  g: 0.34 },
    ko:      { k: 'thud',   f: 74,   d: 0.42,  g: 0.34 },
    support: { k: 'chime',  f: 587,  d: 0.38,  g: 0.10 },
    cutin:   { k: 'whoosh', f: 1400, d: 0.32,  g: 0.18 },
    resolve: { k: 'chime',  f: 1175, d: 0.24,  g: 0.085 },
    heal:    { k: 'chime',  f: 880,  d: 0.42,  g: 0.075 },
    turn:    { k: 'tap',    f: 880,  d: 0.12,  g: 0.12 },
    error:   { k: 'thud',   f: 180,  d: 0.12,  g: 0.12 },
    win:     { k: 'chime',  f: 784,  d: 0.5,   g: 0.11 },
    lose:    { k: 'thud',   f: 115,  d: 0.5,   g: 0.2 }
  };

  function getNoise(c) {
    if (!noiseBuf) {
      var len = Math.floor(c.sampleRate * 0.6);
      noiseBuf = c.createBuffer(1, len, c.sampleRate);
      var d = noiseBuf.getChannelData(0);
      for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    }
    return noiseBuf;
  }

  function fallback(c, name) {
    var p = FALLBACK[name];
    if (!p) return false;
    try {
      var t0 = c.currentTime;
      var g = c.createGain();
      g.connect(comp);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(p.g, t0 + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + p.d);
      if (p.k === 'whoosh') {
        var s = c.createBufferSource();
        s.buffer = getNoise(c);
        var f = c.createBiquadFilter();
        f.type = 'bandpass'; f.Q.value = 1.1;
        f.frequency.setValueAtTime(p.f * 0.5, t0);
        f.frequency.exponentialRampToValueAtTime(p.f * 1.8, t0 + p.d * 0.6);
        s.connect(f); f.connect(g);
        s.start(t0, Math.random() * 0.2); s.stop(t0 + p.d + 0.02);
      } else if (p.k === 'chime') {
        [1, 1.5].forEach(function (mul, idx) {
          var o = c.createOscillator();
          o.type = 'sine';
          o.frequency.setValueAtTime(p.f * mul, t0);
          var og = c.createGain();
          og.gain.value = idx ? 0.35 : 1;
          o.connect(og); og.connect(g);
          o.start(t0); o.stop(t0 + p.d + 0.02);
        });
      } else if (p.k === 'thud') {
        var o2 = c.createOscillator();
        o2.type = 'sine';
        o2.frequency.setValueAtTime(p.f * 1.6, t0);
        o2.frequency.exponentialRampToValueAtTime(p.f * 0.55, t0 + p.d * 0.5);
        o2.connect(g); o2.start(t0); o2.stop(t0 + p.d + 0.02);
        var nz = c.createBufferSource();
        nz.buffer = getNoise(c);
        var nf = c.createBiquadFilter();
        nf.type = 'lowpass'; nf.frequency.value = 900;
        var ng = c.createGain();
        ng.gain.setValueAtTime(p.g * 0.5, t0);
        ng.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.06);
        nz.connect(nf); nf.connect(ng); ng.connect(comp);
        nz.start(t0); nz.stop(t0 + 0.08);
      } else {
        // tap: 柔らかいサイン＋ごく短い木の感触ノイズ
        var o3 = c.createOscillator();
        o3.type = 'sine';
        o3.frequency.setValueAtTime(p.f * 1.25, t0);
        o3.frequency.exponentialRampToValueAtTime(p.f * 0.85, t0 + p.d);
        o3.connect(g); o3.start(t0); o3.stop(t0 + p.d + 0.02);
        var tk = c.createBufferSource();
        tk.buffer = getNoise(c);
        var tf = c.createBiquadFilter();
        tf.type = 'bandpass'; tf.frequency.value = 2600; tf.Q.value = 0.9;
        var tg = c.createGain();
        tg.gain.setValueAtTime(p.g * 0.5, t0);
        tg.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.012);
        tk.connect(tf); tf.connect(tg); tg.connect(comp);
        tk.start(t0, Math.random() * 0.2); tk.stop(t0 + 0.03);
      }
      played[name] = (played[name] || 0) + 1;
      return true;
    } catch (e) {
      playErrors++;
      lastError = name + ': ' + (e && e.message ? e.message : String(e));
      return false;
    }
  }

  function play(name) {
    if (!enabled) return;
    var c = ctx;
    if (!c) return; // まだユーザー操作前（解錠前は鳴らさない）
    if (c.state !== 'running') {
      try { c.resume(); } catch (e) { /* ignore */ }
      if (c.state !== 'running') return;
    }
    if (playBuffer(c, name)) return;
    // 未ロードなら裏で読み込みつつ、安全なフォールバックで即応
    if (!pending[name] && !buffers[name]) loadOne(c, name);
    fallback(c, name);
  }

  var SFX = {};
  NAMES.forEach(function (n) { SFX[n] = function () { play(n); }; });
  SFX.win2 = function () { play('win'); };

  function status() {
    var names = {};
    NAMES.forEach(function (n) { names[n] = { loaded: !!buffers[n], played: played[n] || 0 }; });
    return {
      enabled: enabled,
      total: NAMES.length,
      loaded: Object.keys(buffers).length,
      failed: loadFailed,
      ctx: !!ctx,
      state: ctx ? ctx.state : 'none',
      compressor: !!comp,
      playErrors: playErrors,
      lastError: lastError,
      names: names
    };
  }

  var BGM = {
    start: function () { bgmActive = true; if (bgmEnabled) tryStartBgm(); },
    stop: function () { bgmActive = false; stopBgm(0.55); },
    setEnabled: function (on) {
      bgmEnabled = !!on;
      writeStore(BGM_KEY_ENABLED, bgmEnabled ? '1' : '0');
      if (bgmEnabled) { if (bgmActive) tryStartBgm(); }
      else stopBgm(0.25);
    },
    isEnabled: function () { return bgmEnabled; },
    setVolume: function (v) {
      var n = +v; if (isNaN(n)) return;
      bgmVolume = Math.max(0, Math.min(100, n));
      writeStore(BGM_KEY_VOLUME, String(Math.round(bgmVolume)));
      applyBgmVolume();
    },
    getVolume: function () { return bgmVolume; },
    isPlaying: function () { return bgmPlaying; },
    isLoaded: function () { return !!bgmBuffer; },
    unlock: function () { if (bgmActive && bgmEnabled) tryStartBgm(); },
    preload: function () { var c = ensureCtx(); return c ? loadBgm(c) : Promise.resolve(false); },
    status: function () {
      return {
        active: bgmActive, enabled: bgmEnabled, volume: bgmVolume,
        gain: bgmTargetGain(), loaded: !!bgmBuffer, loading: !!bgmLoading,
        failed: bgmFailed, playing: bgmPlaying, startErrors: bgmStartErrors,
        lastError: bgmLastError, ctxState: ctx ? ctx.state : 'none'
      };
    }
  };

  global.NC = global.NC || {};
  global.NC.BGM = BGM;
  global.NC.SFX = new Proxy(SFX, {
    get: function (t, k) {
      if (k === 'setEnabled') return function (v) { enabled = !!v; if (enabled) unlock(); };
      if (k === 'isEnabled') return function () { return enabled; };
      if (k === 'unlock') return unlock;
      if (k === 'preload') return preload;
      if (k === 'status') return status;
      if (k === 'ready') return function () { return loadPromise || preload(); };
      if (k === 'names') return NAMES.slice();
      return t[k] || function () {};
    }
  });

  // 初回操作で自動解錠＋裏でプリロード（app.js 側の unlock 呼び出しと重複しても冪等）
  ['pointerdown', 'touchstart', 'keydown'].forEach(function (ev) {
    global.addEventListener(ev, function once() {
      unlock();
      global.removeEventListener(ev, once);
    }, { once: true, passive: true });
  });
})(window);
