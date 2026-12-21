/* 每日打卡助手 · 第七季《烛影学院篇》（12话 · 10场景 · 公共休息室 · 独立萝卜币钱包 · 可爱拟人声）
 * 独立挂载文件：不修改原有第一～六季及打卡主存档，默认静音，ambient 混音保护 iPhone 背景音乐。
 */
(function () {
  'use strict';
  if (window.__TLD_S7_LOADED__) return;
  window.__TLD_S7_LOADED__ = true;

  var K_WATCH  = 'tld_s7_watched_v1';
  var K_DAYS   = 'tld_s7_days_cache_v1';
  var K_ROOM   = 'tld_s7_room_v1';
  var K_SHOP   = 'tld_s7_shop_v1';
  var K_WALLET = 'tld_s7_wallet_v1';

  function loadJson(k, fb) {
    try { var v = JSON.parse(localStorage.getItem(k) || 'null'); return v !== null ? v : fb; } catch (e) { return fb; }
  }
  function saveJson(k, v) {
    try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {}
  }

  /* ==================== 独立萝卜币钱包 ==================== */
  function getTodayStr() {
    var d = new Date();
    return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
  }
  function getWallet() {
    var w = loadJson(K_WALLET, null);
    if (!w || typeof w !== 'object') {
      /* 首次初始化：默认送 4 币起步，不读取/不影响主页面存档 */
      w = { coins: 4, epRewarded: {}, lastVisit: '', eggDate: '', eggCount: 0 };
      saveJson(K_WALLET, w);
    }
    if (!w.epRewarded) w.epRewarded = {};
    w.coins = Math.max(0, parseInt(w.coins, 10) || 0);
    return w;
  }
  function saveWallet(w) { saveJson(K_WALLET, w); }

  /* ==================== 可爱拟人声合成引擎（纯 Web Audio 共振峰嘟嘟语，无外链） ==================== */
  var s7Sound = false;
  var s7Ctx = null;
  var s7NoiseBuf = null;
  var s7ActiveNodes = [];
  var s7PhraseGain = null;

  var VOWELS = {
    a: [780, 1250], e: [530, 1850], i: [340, 2250], o: [500, 920], u: [370, 760]
  };

  /* 角色声线参数：base 基频 / wave 波形 / rate 语速(秒) / vowels 元音库 / vib 颤音 / vol 响度 */
  var VOICE_PROFILES = {
    tu:      { base: 470, wave: 'triangle', rate: 0.088, gap: 0.024, vowels: ['e', 'i', 'a', 'e'], vib: 0,  vol: 0.92, warm: 0.24, range: 0.16, chirp: 0.10 },
    aman:    { base: 268, wave: 'triangle', rate: 0.155, gap: 0.055, vowels: ['u', 'o', 'u', 'e'], vib: 3,  vol: 0.85, warm: 0.30, range: 0.09, chirp: -0.10 },
    xiaogu:  { base: 590, wave: 'triangle', rate: 0.072, gap: 0.020, vowels: ['a', 'i', 'u', 'a'], vib: 0,  vol: 0.88, warm: 0.20, range: 0.22, chirp: 0.16 },
    huiling: { base: 358, wave: 'triangle', rate: 0.118, gap: 0.036, vowels: ['u', 'o', 'u', 'o'], vib: 14, vol: 0.95, warm: 0.28, range: 0.14, chirp: 0.06 },
    laoguo:  { base: 176, wave: 'sawtooth', rate: 0.104, gap: 0.034, vowels: ['o', 'e', 'a', 'o'], vib: 0,  vol: 0.72, warm: 0.18, range: 0.08, chirp: -0.08 },
    maoshu:  { base: 242, wave: 'sawtooth', rate: 0.132, gap: 0.044, vowels: ['o', 'u', 'a', 'e'], vib: 9,  vol: 0.70, warm: 0.20, range: 0.12, chirp: -0.04 },
    hulu_l:  { base: 192, wave: 'sawtooth', rate: 0.095, gap: 0.026, vowels: ['o', 'a', 'u'],      vib: 6,  vol: 0.76, warm: 0.20, range: 0.14, chirp: -0.14 },
    hulu_m:  { base: 158, wave: 'triangle', rate: 0.170, gap: 0.055, vowels: ['u', 'o', 'u'],      vib: 4,  vol: 0.84, warm: 0.28, range: 0.07, chirp: -0.12 },
    hulu_r:  { base: 430, wave: 'triangle', rate: 0.080, gap: 0.022, vowels: ['i', 'e', 'a', 'i'], vib: 0,  vol: 0.90, warm: 0.22, range: 0.16, chirp: 0.18 },
    huorong: { base: 650, wave: 'triangle', rate: 0.078, gap: 0.024, vowels: ['i', 'a', 'e', 'u'], vib: 8,  vol: 0.82, warm: 0.18, range: 0.20, chirp: 0.14, puff: true },
    cloak:   { base: 198, wave: 'sawtooth', rate: 0.112, gap: 0.038, vowels: ['e', 'o', 'i', 'e'], vib: 11, vol: 0.68, warm: 0.16, range: 0.13, chirp: -0.06 }
  };

  function ensureAudio() {
    try {
      if (navigator.audioSession && navigator.audioSession.type !== 'ambient') {
        navigator.audioSession.type = 'ambient';
      }
    } catch (e) {}
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    if (!s7Ctx || s7Ctx.state === 'closed') s7Ctx = new AC();
    if (s7Ctx.state === 'suspended' || s7Ctx.state === 'interrupted') {
      var rp = s7Ctx.resume(); if (rp && rp.catch) rp.catch(function () {});
    }
    return s7Ctx;
  }

  function getNoiseBuffer(ctx) {
    if (s7NoiseBuf) return s7NoiseBuf;
    try {
      var len = Math.floor(ctx.sampleRate * 0.25);
      var buf = ctx.createBuffer(1, len, ctx.sampleRate);
      var data = buf.getChannelData(0);
      for (var i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      s7NoiseBuf = buf;
    } catch (e) {}
    return s7NoiseBuf;
  }

  function stopVoice() {
    if (s7PhraseGain && s7Ctx) {
      try {
        var now = s7Ctx.currentTime;
        s7PhraseGain.gain.cancelScheduledValues(now);
        s7PhraseGain.gain.setTargetAtTime(0.0001, now, 0.015);
      } catch (e) {}
    }
    var nodes = s7ActiveNodes;
    s7ActiveNodes = [];
    nodes.forEach(function (n) {
      try { if (n.stop) n.stop((s7Ctx ? s7Ctx.currentTime : 0) + 0.03); } catch (e) {}
    });
    s7PhraseGain = null;
  }

  function strHash(str) {
    var h = 2166136261;
    for (var i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return Math.abs(h);
  }

  function makeRand(seed) {
    var s = seed || 1234567;
    return function () {
      s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }

  function synthSyllable(ctx, dest, p, start, dur, freq, v1Key, v2Key, glide) {
    var end = start + Math.max(0.045, dur);
    var osc = ctx.createOscillator();
    osc.type = p.wave;
    var f0 = Math.max(60, freq);
    var f1Target = Math.max(60, f0 * (1 + glide));
    osc.frequency.setValueAtTime(f0, start);
    osc.frequency.exponentialRampToValueAtTime(f1Target, start + dur * 0.72);
    osc.frequency.exponentialRampToValueAtTime(Math.max(60, f1Target * 0.96), end);

    if (p.vib > 0) {
      var lfo = ctx.createOscillator();
      var lg = ctx.createGain();
      lfo.type = 'sine';
      lfo.frequency.setValueAtTime(p.vib, start);
      lg.gain.setValueAtTime(f0 * 0.032, start);
      lfo.connect(lg); lg.connect(osc.frequency);
      lfo.start(start); lfo.stop(end + 0.02);
      s7ActiveNodes.push(lfo);
    }

    var env = ctx.createGain();
    var peak = 0.095 * (p.vol || 0.85);
    env.gain.setValueAtTime(0.0001, start);
    env.gain.linearRampToValueAtTime(peak, start + Math.min(0.018, dur * 0.25));
    env.gain.setValueAtTime(peak * 0.88, start + dur * 0.55);
    env.gain.exponentialRampToValueAtTime(0.0001, end);

    var F1 = VOWELS[v1Key] || VOWELS.a;
    var F2 = VOWELS[v2Key] || F1;

    var bp1 = ctx.createBiquadFilter();
    bp1.type = 'bandpass';
    bp1.Q.setValueAtTime(4.8, start);
    bp1.frequency.setValueAtTime(F1[0], start);
    bp1.frequency.exponentialRampToValueAtTime(F2[0], end);

    var bp2 = ctx.createBiquadFilter();
    bp2.type = 'bandpass';
    bp2.Q.setValueAtTime(5.2, start);
    bp2.frequency.setValueAtTime(F1[1], start);
    bp2.frequency.exponentialRampToValueAtTime(F2[1], end);

    var lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(Math.min(2600, f0 * 3.4), start);
    var warmG = ctx.createGain();
    warmG.gain.setValueAtTime(p.warm || 0.22, start);

    var bp1G = ctx.createGain(); bp1G.gain.setValueAtTime(0.85, start);
    var bp2G = ctx.createGain(); bp2G.gain.setValueAtTime(0.55, start);

    osc.connect(bp1); bp1.connect(bp1G); bp1G.connect(env);
    osc.connect(bp2); bp2.connect(bp2G); bp2G.connect(env);
    osc.connect(lp);  lp.connect(warmG); warmG.connect(env);
    env.connect(dest);

    osc.start(start); osc.stop(end + 0.03);
    s7ActiveNodes.push(osc);
  }

  function synthPuff(ctx, dest, start, dur, freq, gainLv) {
    var buf = getNoiseBuffer(ctx);
    if (!buf) return;
    var src = ctx.createBufferSource();
    src.buffer = buf;
    var flt = ctx.createBiquadFilter();
    flt.type = 'bandpass';
    flt.frequency.setValueAtTime(freq || 1400, start);
    flt.Q.setValueAtTime(2.6, start);
    var g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, start);
    g.gain.linearRampToValueAtTime(gainLv || 0.05, start + 0.014);
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    src.connect(flt); flt.connect(g); g.connect(dest);
    src.start(start); src.stop(start + dur + 0.02);
    s7ActiveNodes.push(src);
  }

  function playVoice(id, force, opts) {
    if (!s7Sound && !force) return;
    if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return;
    opts = opts || {};
    var text = String(opts.text || '');
    var mood = opts.mood || 'calm';
    try {
      var ctx = ensureAudio();
      if (!ctx) return;
      stopVoice();

      var master = ctx.createGain();
      master.gain.setValueAtTime(0.92, ctx.currentTime);
      master.connect(ctx.destination);
      s7PhraseGain = master;

      var t0 = ctx.currentTime + 0.01;

      if (id === 'buy') {
        [523, 659, 784, 1046].forEach(function (f, i) {
          var o = ctx.createOscillator(), g = ctx.createGain();
          var st = t0 + i * 0.065;
          o.type = 'triangle';
          o.frequency.setValueAtTime(f, st);
          g.gain.setValueAtTime(0.0001, st);
          g.gain.linearRampToValueAtTime(0.075, st + 0.012);
          g.gain.exponentialRampToValueAtTime(0.0001, st + 0.22);
          o.connect(g); g.connect(master);
          o.start(st); o.stop(st + 0.24);
          s7ActiveNodes.push(o);
        });
        return;
      }

      if (id === 'nar') {
        synthPuff(ctx, master, t0, 0.055, 2200, 0.018);
        var no = ctx.createOscillator(), ng = ctx.createGain();
        no.type = 'sine';
        no.frequency.setValueAtTime(460, t0 + 0.01);
        no.frequency.exponentialRampToValueAtTime(390, t0 + 0.14);
        ng.gain.setValueAtTime(0.0001, t0 + 0.01);
        ng.gain.linearRampToValueAtTime(0.022, t0 + 0.025);
        ng.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.16);
        no.connect(ng); ng.connect(master);
        no.start(t0 + 0.01); no.stop(t0 + 0.18);
        s7ActiveNodes.push(no);
        return;
      }

      if (id === 'hulu' && text.indexOf('左头') < 0 && text.indexOf('中头') < 0 && text.indexOf('右头') < 0) {
        synthSyllable(ctx, master, VOICE_PROFILES.hulu_l, t0,        0.11, 195, 'o', 'u', -0.14);
        synthSyllable(ctx, master, VOICE_PROFILES.hulu_m, t0 + 0.16, 0.15, 158, 'u', 'o', -0.12);
        synthSyllable(ctx, master, VOICE_PROFILES.hulu_r, t0 + 0.36, 0.08, 430, 'i', 'e',  0.14);
        synthSyllable(ctx, master, VOICE_PROFILES.hulu_r, t0 + 0.46, 0.09, 495, 'e', 'a',  0.22);
        return;
      }

      var pKey = id;
      if (id === 'hulu') {
        if (text.indexOf('左头') >= 0) pKey = 'hulu_l';
        else if (text.indexOf('中头') >= 0) pKey = 'hulu_m';
        else pKey = 'hulu_r';
      }
      var p = VOICE_PROFILES[pKey] || VOICE_PROFILES.tu;

      var rand = makeRand(text ? strHash(id + ':' + text) : Math.floor(Math.random() * 99999));
      var cleanLen = text.replace(/[，。！？、；：“”‘’（）\s…—~·《》]/g, '').length;
      var count = text ? Math.min(10, Math.max(3, Math.round(cleanLen / 2.6))) : (opts.preview ? 4 : 3);

      var rateMul = mood === 'sleepy' ? 1.24 : (mood === 'shock' ? 0.84 : (mood === 'grumpy' ? 0.92 : 1.0));
      var pitchMul = mood === 'happy' || mood === 'proud' ? 1.08 : (mood === 'sleepy' ? 0.93 : (mood === 'grumpy' ? 0.90 : 1.0));
      var isQ = /[？?]\s*$/.test(text);
      var isExc = /[！!]\s*$/.test(text);
      var isEll = /……|…/.test(text);
      if (isEll && mood !== 'shock') rateMul *= 1.12;

      var cursor = t0;
      for (var i = 0; i < count; i++) {
        var last = (i === count - 1);
        var sylDur = p.rate * rateMul * (0.86 + rand() * 0.28);
        if (last && mood === 'sleepy') sylDur *= 1.25;
        if (last && isExc) sylDur *= 0.95;

        var jitter = (rand() * 2 - 1) * p.range;
        var freq = p.base * pitchMul * (1 + jitter + (isExc && i % 2 === 0 ? 0.06 : 0));
        var glide = p.chirp + (rand() * 0.14 - 0.07);
        if (last && isQ) glide = 0.28;
        else if (last && isExc) glide = 0.20;
        else if (last && (isEll || mood === 'sleepy')) glide = -0.18;

        var v1 = p.vowels[Math.floor(rand() * p.vowels.length)];
        var v2 = p.vowels[Math.floor(rand() * p.vowels.length)];

        synthSyllable(ctx, master, p, cursor, sylDur, freq, v1, v2, glide);
        cursor += sylDur + p.gap * rateMul * (0.75 + rand() * 0.65);
        if (i === Math.floor(count / 2) - 1 && count >= 6) cursor += 0.045;
      }

      if (p.puff && (opts.preview || text.indexOf('嗝') >= 0 || rand() > 0.62)) {
        synthPuff(ctx, master, cursor + 0.02, 0.09, 1300, 0.055);
      }
    } catch (e) {}
  }

  /* ==================== 样式注入（藏青星夜紫 × 暖金蜡封） ==================== */
  var CSS = [
    '.s7-hide-native{display:none!important;}',
    '#s7-tab-btn{',
    '  flex:0 0 auto;border:1.5px solid #9f8ee0;background:linear-gradient(135deg,#f1edff,#fff7e6);',
    '  color:#382a6b;border-radius:999px;padding:7px 14px;font-size:13px;font-weight:800;',
    '  cursor:pointer;white-space:nowrap;line-height:1.25;transition:all .16s ease;',
    '  font-family:-apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",sans-serif;',
    '}',
    '#s7-tab-btn.s7-on{',
    '  background:linear-gradient(135deg,#2a2352,#46357a);border-color:#d8b46a;color:#ffe6a8;',
    '  box-shadow:0 4px 12px rgba(42,35,82,.26);',
    '}',
    '.s7-muted-tab{opacity:.62!important;background:#fff!important;border-color:#d7e0ea!important;color:#4f6070!important;box-shadow:none!important;}',
    'body.tld-dark #s7-tab-btn{background:#231e44;border-color:#6d5ba8;color:#dfd4ff;}',
    'body.tld-dark #s7-tab-btn.s7-on{background:linear-gradient(135deg,#3a2f6e,#5a428f);border-color:#e5c377;color:#ffe8ad;}',
    'body.tld-dark .s7-muted-tab{background:#182430!important;border-color:#2d4052!important;color:#9bb0c4!important;}',

    '#s7-root{margin-top:10px;font-family:-apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",sans-serif;color:#1f2c3a;}',
    'body.tld-dark #s7-root{color:#e2ebf4;}',

    '.s7-banner{',
    '  background:linear-gradient(135deg,#ece8fa,#fdf6e8);border:1px solid #cfc4f0;border-radius:18px;',
    '  padding:14px;margin-bottom:11px;box-shadow:0 5px 16px rgba(46,36,92,.07);',
    '}',
    'body.tld-dark .s7-banner{background:linear-gradient(135deg,#1d1936,#2a243d);border-color:#4b3f7a;}',
    '.s7-b-top{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;}',
    '.s7-b-title{font-size:14.5px;font-weight:800;color:#2f2459;}',
    'body.tld-dark .s7-b-title{color:#e9dfff;}',
    '.s7-b-sub{font-size:12px;color:#5c547d;margin-top:4px;line-height:1.4;}',
    'body.tld-dark .s7-b-sub{color:#b3a8d6;}',
    '.s7-prog{height:7px;background:rgba(255,255,255,.8);border-radius:99px;overflow:hidden;margin:9px 0 11px;border:1px solid rgba(110,92,180,.18);}',
    'body.tld-dark .s7-prog{background:rgba(0,0,0,.3);border-color:rgba(255,255,255,.08);}',
    '.s7-prog>div{height:100%;background:linear-gradient(90deg,#5b47a3,#d9a441);transition:width .25s ease;}',
    '.s7-b-acts{display:flex;gap:8px;flex-wrap:wrap;align-items:center;}',
    '.s7-room-btn{',
    '  border:1.5px solid #9f8ee0;background:#fff;color:#382a6b;border-radius:999px;',
    '  padding:7px 14px;font-size:12.5px;font-weight:800;cursor:pointer;display:inline-flex;align-items:center;gap:5px;',
    '  box-shadow:0 3px 10px rgba(60,44,120,.08);',
    '}',
    '.s7-room-btn:active{transform:scale(.96);}',
    'body.tld-dark .s7-room-btn{background:#29214d;border-color:#7c6ac2;color:#f3e6b8;}',
    '.s7-snd-btn{',
    '  border:1px solid #cfc4f0;background:rgba(255,255,255,.8);color:#463975;border-radius:999px;',
    '  padding:6px 11px;font-size:12px;font-weight:700;cursor:pointer;',
    '}',
    '.s7-snd-btn.on{background:#2a2352;color:#ffe6a8;border-color:#d8b46a;}',
    'body.tld-dark .s7-snd-btn{background:#1d1936;color:#d6caff;border-color:#5a4d8f;}',

    '.s7-chars{display:flex;gap:7px;overflow-x:auto;padding:2px 0 8px;margin-bottom:6px;-webkit-overflow-scrolling:touch;}',
    '.s7-chars::-webkit-scrollbar{display:none;}',
    '.s7-c-pill{',
    '  flex:0 0 auto;display:inline-flex;align-items:center;gap:5px;border:1px solid #d5cce9;',
    '  background:#fff;border-radius:999px;padding:3px 10px 3px 4px;font-size:12px;font-weight:700;color:#2f2650;cursor:pointer;',
    '}',
    '.s7-c-pill:active{transform:scale(.94);}',
    'body.tld-dark .s7-c-pill{background:#1b2033;border-color:#3a355c;color:#e4dcf8;}',
    '.s7-c-new{background:#ffe5d0;color:#c05a28;border-radius:6px;padding:1px 5px;font-size:10px;font-weight:800;}',
    'body.tld-dark .s7-c-new{background:#472c20;color:#ffb48a;}',

    '.s7-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;}',
    '@media(max-width:340px){.s7-grid{grid-template-columns:1fr;}}',
    '.s7-card{',
    '  background:#fff;border:1px solid #d7d2ea;border-radius:16px;overflow:hidden;cursor:pointer;',
    '  box-shadow:0 4px 12px rgba(36,28,74,.06);transition:transform .12s ease;text-align:left;padding:0;display:flex;flex-direction:column;',
    '}',
    '.s7-card:active{transform:scale(.97);}',
    'body.tld-dark .s7-card{background:#182030;border-color:#323557;}',
    '.s7-thumb{position:relative;width:100%;aspect-ratio:360/190;background:#1f1c38;overflow:hidden;}',
    '.s7-thumb>svg{width:100%;height:100%;display:block;}',
    '.s7-card.locked .s7-thumb>svg{filter:grayscale(.3) brightness(.86) opacity(.62);}',
    '.s7-badge{',
    '  position:absolute;top:7px;right:7px;padding:2px 8px;border-radius:999px;font-size:11px;font-weight:800;',
    '  box-shadow:0 2px 6px rgba(0,0,0,.22);',
    '}',
    '.s7-badge.try{background:#f3d284;color:#4a3309;}',
    '.s7-badge.open{background:#52409b;color:#fff;}',
    '.s7-badge.done{background:#2a8c76;color:#fff;}',
    '.s7-badge.lock{background:rgba(48,46,66,.86);color:#ece9f7;}',
    '.s7-c-body{padding:9px 10px 10px;}',
    '.s7-c-t{font-size:13px;font-weight:800;color:#231d3d;line-height:1.3;}',
    'body.tld-dark .s7-c-t{color:#ece6ff;}',
    '.s7-c-s{font-size:11px;color:#686382;margin-top:3px;line-height:1.35;}',
    'body.tld-dark .s7-c-s{color:#a19bb8;}',

    '.s7-mask{',
    '  position:fixed;inset:0;z-index:99990;background:rgba(12,11,26,.72);backdrop-filter:blur(4px);',
    '  display:none;align-items:center;justify-content:center;padding:12px;',
    '  font-family:-apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",sans-serif;',
    '}',
    '.s7-mask.show{display:flex;}',
    '.s7-modal{',
    '  width:min(100%,520px);max-height:92vh;overflow-y:auto;background:#fbf9ff;border:1.5px solid #9f8ee0;',
    '  border-radius:20px;box-shadow:0 20px 54px rgba(0,0,0,.45);color:#221b3d;',
    '}',
    'body.tld-dark .s7-modal{background:#18172b;border-color:#6958a8;color:#ede6ff;}',
    '.s7-m-hd{',
    '  display:flex;align-items:center;justify-content:space-between;gap:8px;padding:11px 14px;',
    '  background:linear-gradient(135deg,#251f49,#3e3070);color:#ffeab5;',
    '}',
    '.s7-m-hd button{',
    '  border:1px solid rgba(255,234,181,.35);background:rgba(255,255,255,.12);color:#ffeab5;',
    '  border-radius:999px;padding:4px 10px;font-size:12px;font-weight:700;cursor:pointer;white-space:nowrap;',
    '}',
    '.s7-stage{position:relative;width:100%;aspect-ratio:360/210;background:#1c1933;overflow:hidden;cursor:pointer;user-select:none;}',
    '.s7-stage>svg{width:100%;height:100%;display:block;}',
    '.s7-loc-tag{',
    '  position:absolute;top:9px;left:9px;background:rgba(22,18,46,.76);color:#ffe7a8;',
    '  border:1px solid rgba(235,199,112,.45);border-radius:999px;padding:2px 10px;font-size:11px;font-weight:700;',
    '}',
    '.s7-act-tag{',
    '  position:absolute;top:9px;right:9px;background:rgba(22,18,46,.76);color:#dfd7ff;',
    '  border-radius:999px;padding:2px 9px;font-size:11px;font-weight:700;',
    '}',
    '.s7-actors{position:absolute;inset:0;pointer-events:none;}',
    '.s7-actor{position:absolute;bottom:14px;width:96px;height:96px;transition:all .28s ease;}',
    '.s7-actor svg{width:100%;height:100%;display:block;}',
    '.s7-actor.left{left:14%;}',
    '.s7-actor.right{right:14%;}',
    '.s7-actor.center{left:50%;transform:translateX(-50%);}',
    '.s7-actor.dim{opacity:.58;transform:scale(.9);}',
    '.s7-actor.center.dim{transform:translateX(-50%) scale(.9);}',
    '.s7-actor.talk.fx-bounce{animation:s7Bounce .45s ease;}',
    '.s7-actor.talk.fx-shake{animation:s7Shake .4s ease;}',
    '@keyframes s7Bounce{0%,100%{transform:translateY(0)}40%{transform:translateY(-14px)}70%{transform:translateY(-4px)}}',
    '@keyframes s7Shake{0%,100%{transform:translateX(0)}25%{transform:translateX(-7px)}55%{transform:translateX(7px)}80%{transform:translateX(-4px)}}',
    '.s7-actor.center.talk.fx-bounce{animation:s7BounceC .45s ease;}',
    '@keyframes s7BounceC{0%,100%{transform:translateX(-50%) translateY(0)}40%{transform:translateX(-50%) translateY(-14px)}}',
    '.s7-fx-pop{position:absolute;top:38px;left:50%;transform:translateX(-50%);font-size:22px;animation:s7Pop .65s ease both;pointer-events:none;}',
    '@keyframes s7Pop{0%{opacity:0;transform:translateX(-50%) scale(.6)}35%{opacity:1;transform:translateX(-50%) scale(1.25)}100%{opacity:0;transform:translateX(-50%) translateY(-18px) scale(1)}}',
    '.s7-dlg-box{padding:13px 14px;min-height:112px;cursor:pointer;}',
    '.s7-spk{',
    '  display:inline-flex;align-items:center;gap:6px;font-size:12.5px;font-weight:800;color:#46328a;',
    '  margin-bottom:5px;padding:2px 8px 2px 0;border-radius:999px;cursor:pointer;',
    '}',
    '.s7-spk-rep{',
    '  font-size:10.5px;font-weight:700;padding:1px 6px;border-radius:999px;',
    '  background:#efe9fb;color:#5a469c;border:1px solid #d5c9ee;',
    '}',
    '.s7-spk:active .s7-spk-rep{background:#dfd4f7;}',
    'body.tld-dark .s7-spk{color:#f1d385;}',
    'body.tld-dark .s7-spk-rep{background:#2d254d;color:#e6dcff;border-color:#5b4b94;}',
    '.s7-txt{font-size:14.5px;line-height:1.62;color:#231c3c;}',
    'body.tld-dark .s7-txt{color:#efeaff;}',
    '.s7-bar{height:4px;background:#e6dff7;margin:0 14px;border-radius:99px;overflow:hidden;}',
    'body.tld-dark .s7-bar{background:#2d2948;}',
    '.s7-bar>div{height:100%;background:linear-gradient(90deg,#624cb3,#dda948);transition:width .2s ease;}',
    '.s7-ctrl{display:grid;grid-template-columns:1fr 1fr 1.6fr;gap:8px;padding:11px 14px 14px;}',
    '.s7-ctrl button{',
    '  border:1px solid #cfc4f0;background:#fff;color:#2f2459;border-radius:11px;padding:9px 8px;',
    '  font-size:12.5px;font-weight:800;cursor:pointer;',
    '}',
    '.s7-ctrl button.pri{background:linear-gradient(135deg,#332761,#523e94);color:#ffe9b0;border-color:#d8b46a;}',
    'body.tld-dark .s7-ctrl button{background:#231f3f;border-color:#534684;color:#e5dcff;}',

    '.s7-room-wrap{padding:12px 14px 14px;}',
    '.s7-room-svg{width:100%;aspect-ratio:360/215;border-radius:15px;overflow:hidden;border:1.5px solid #c9b9ef;background:#1e1938;}',
    '.s7-room-svg>svg{width:100%;height:100%;display:block;}',
    '.s7-room-msg{margin:9px 0;padding:8px 11px;border-radius:12px;background:#f0ecfc;border:1px dashed #a895de;font-size:12.2px;line-height:1.48;color:#2f2459;min-height:38px;}',
    'body.tld-dark .s7-room-msg{background:#241e44;border-color:#6857a6;color:#e6dcff;}',
    '.s7-r-tabs{display:grid;grid-template-columns:1fr 1.25fr;gap:6px;background:#f1ecfa;border:1px solid #d5c9ee;padding:4px;border-radius:12px;margin-bottom:10px;}',
    'body.tld-dark .s7-r-tabs{background:#1d1836;border-color:#44386e;}',
    '.s7-r-tabs button{border:none;background:transparent;border-radius:9px;padding:7px 8px;font-size:12.5px;font-weight:800;color:#5c5182;cursor:pointer;}',
    '.s7-r-tabs button.on{background:#342763;color:#ffe6a5;box-shadow:0 2px 8px rgba(42,30,85,.2);}',
    'body.tld-dark .s7-r-tabs button{color:#b6aad8;}',
    'body.tld-dark .s7-r-tabs button.on{background:#4f3e8c;color:#ffe8ad;}',
    '.s7-r-row{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:8px;align-items:center;}',
    '.s7-r-lbl{font-size:11.5px;font-weight:800;color:#5a507d;min-width:38px;}',
    'body.tld-dark .s7-r-lbl{color:#b6aad8;}',
    '.s7-r-chip{border:1px solid #d1c6ec;background:#fff;color:#34295c;border-radius:999px;padding:5px 10px;font-size:11.5px;font-weight:700;cursor:pointer;}',
    '.s7-r-chip.on{background:#342763;color:#ffe6a5;border-color:#d8b46a;}',
    'body.tld-dark .s7-r-chip{background:#221d3b;border-color:#4b3f7a;color:#ddd3ff;}',

    '.s7-wallet{',
    '  display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;',
    '  padding:8px 11px;border-radius:12px;background:#fff5e0;border:1px solid #ebd094;margin-bottom:9px;font-size:12px;',
    '}',
    'body.tld-dark .s7-wallet{background:#332718;border-color:#7d6033;color:#ffe9b5;}',
    '.s7-shop-cat{font-size:11.5px;font-weight:800;color:#5c5182;margin:8px 0 6px;}',
    'body.tld-dark .s7-shop-cat{color:#c4b8e6;}',
    '.s7-shop-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px;}',
    '.s7-shop-item{',
    '  border:1px solid #d5cce9;background:#fff;border-radius:12px;padding:8px 9px;',
    '  display:flex;flex-direction:column;justify-content:space-between;gap:6px;text-align:left;',
    '}',
    '.s7-shop-item.eq{border-color:#d49e38;background:#fff9ec;}',
    'body.tld-dark .s7-shop-item{background:#211c3a;border-color:#463b73;}',
    'body.tld-dark .s7-shop-item.eq{border-color:#e0b458;background:#32281c;}',
    '.s7-si-t{font-size:12.5px;font-weight:800;color:#271e45;}',
    'body.tld-dark .s7-si-t{color:#f0e8ff;}',
    '.s7-si-d{font-size:10.8px;color:#686085;line-height:1.35;}',
    'body.tld-dark .s7-si-d{color:#a89ec9;}',
    '.s7-si-btn{',
    '  border:1px solid #c9b9ef;background:#f3effc;color:#382a6b;border-radius:8px;padding:5px 8px;',
    '  font-size:11.5px;font-weight:800;cursor:pointer;width:100%;',
    '}',
    '.s7-si-btn.buy{background:linear-gradient(135deg,#f0a448,#dc7832);color:#fff;border-color:transparent;}',
    '.s7-si-btn.buy.poor{background:#e5e0ee;color:#867e9c;cursor:pointer;}',
    '.s7-si-btn.eq{background:#2a8c76;color:#fff;border-color:transparent;}',
    'body.tld-dark .s7-si-btn{background:#2c254d;color:#e6dcff;border-color:#5a4b91;}',
    'body.tld-dark .s7-si-btn.buy.poor{background:#2d283f;color:#7a7294;}',
    '.s7-hot{cursor:pointer;}',
    '.s7-flame{transform-origin:180px 146px;animation:s7Flicker 1.1s ease-in-out infinite alternate;}',
    '@keyframes s7Flicker{0%{transform:scaleY(.92) scaleX(.97)}100%{transform:scaleY(1.08) scaleX(1.03)}}',
    '.s7-toast{',
    '  position:fixed;left:50%;bottom:calc(24px + env(safe-area-inset-bottom));transform:translateX(-50%);',
    '  background:rgba(28,22,56,.95);color:#ffe9b0;border:1px solid rgba(216,180,106,.55);',
    '  padding:8px 14px;border-radius:999px;font-size:12px;font-weight:700;z-index:99999;pointer-events:none;',
    '  opacity:0;transition:opacity .2s ease;max-width:90vw;text-align:center;',
    '}',
    '.s7-toast.show{opacity:1;}'
  ].join('\n');

  var styleEl = document.createElement('style');
  styleEl.id = 's7-styles';
  styleEl.textContent = CSS;
  document.head.appendChild(styleEl);

  var toastEl = document.createElement('div');
  toastEl.className = 's7-toast';
  document.body.appendChild(toastEl);
  var toastTmr = null;
  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    if (toastTmr) clearTimeout(toastTmr);
    toastTmr = setTimeout(function () { toastEl.classList.remove('show'); }, 2200);
  }

  /* ==================== 角色档案与矢量头像 ==================== */
  var CHARS = {
    tu:     { name: '兔老大', isNew: false, bio: '戴着微歪巫师尖帽，永远带着圆眼镜记笔记的冷静领队。' },
    aman:   { name: '阿慢',   isNew: false, bio: '反射弧绕地球半圈，但关键时刻靠慢半拍与犯困破局。' },
    xiaogu: { name: '小咕',   isNew: false, bio: '热心护食小红蟹，挥魔杖十次有八次夹住自己的钳子。' },
    huiling:{ name: '灰翎',   isNew: true,  bio: '重度近视猫头鹰邮差，拒不承认投错信。' },
    laoguo: { name: '老锅',   isNew: true,  bio: '黑羽魔药教授，爱发安全告知表，杯里常泡枸杞。' },
    maoshu: { name: '帽叔',   isNew: true,  bio: '拖延症分院旧毡帽，选学院先问晚饭吃什么。' },
    hulu:   { name: '呼噜王', isNew: true,  bio: '三头看门胖犬，右头说话像五星级客服。' },
    huorong:{ name: '火绒',   isNew: true,  bio: '打嗝喷火花的小火龙，坚称自己是“发热壁虎”。' },
    cloak:  { name: '冷面披风客', isNew: true, bio: '总缠歪头巾的神秘后脑勺反派，怕大蒜味。' },
    nar:    { name: '旁白',   isNew: false, bio: '' }
  };

  function charSvg(id, mood) {
    mood = mood || 'calm';
    var eyeL = '<circle cx="38" cy="48" r="3" fill="#231c36"/>', eyeR = '<circle cx="58" cy="48" r="3" fill="#231c36"/>';
    if (mood === 'sleepy') {
      eyeL = '<path d="M33 48 Q38 52 43 48" stroke="#231c36" stroke-width="2.5" fill="none" stroke-linecap="round"/>';
      eyeR = '<path d="M53 48 Q58 52 63 48" stroke="#231c36" stroke-width="2.5" fill="none" stroke-linecap="round"/>';
    } else if (mood === 'happy' || mood === 'proud') {
      eyeL = '<path d="M33 49 Q38 43 43 49" stroke="#231c36" stroke-width="2.6" fill="none" stroke-linecap="round"/>';
      eyeR = '<path d="M53 49 Q58 43 63 49" stroke="#231c36" stroke-width="2.6" fill="none" stroke-linecap="round"/>';
    } else if (mood === 'shock') {
      eyeL = '<circle cx="38" cy="48" r="4.5" fill="#fff" stroke="#231c36" stroke-width="2"/><circle cx="38" cy="48" r="1.8" fill="#231c36"/>';
      eyeR = '<circle cx="58" cy="48" r="4.5" fill="#fff" stroke="#231c36" stroke-width="2"/><circle cx="58" cy="48" r="1.8" fill="#231c36"/>';
    }

    if (id === 'tu') {
      return '<svg viewBox="0 0 96 96">'
        + '<ellipse cx="35" cy="24" rx="8" ry="18" fill="#f7f4ef" stroke="#453c59" stroke-width="2.4" transform="rotate(-12 35 24)"/>'
        + '<ellipse cx="35" cy="25" rx="4" ry="11" fill="#f3c5cc" transform="rotate(-12 35 25)"/>'
        + '<ellipse cx="61" cy="24" rx="8" ry="18" fill="#f7f4ef" stroke="#453c59" stroke-width="2.4" transform="rotate(12 61 24)"/>'
        + '<ellipse cx="61" cy="25" rx="4" ry="11" fill="#f3c5cc" transform="rotate(12 61 25)"/>'
        + '<ellipse cx="48" cy="76" rx="22" ry="16" fill="#2e2752" stroke="#1e1836" stroke-width="2"/>'
        + '<path d="M36 68 L48 77 L60 68" fill="#f0c86e"/>'
        + '<circle cx="48" cy="50" r="24" fill="#fffdf9" stroke="#453c59" stroke-width="2.5"/>'
        + '<circle cx="38" cy="48" r="9" fill="none" stroke="#8a7241" stroke-width="2.2"/>'
        + '<circle cx="58" cy="48" r="9" fill="none" stroke="#8a7241" stroke-width="2.2"/>'
        + '<line x1="47" y1="48" x2="49" y2="48" stroke="#8a7241" stroke-width="2.2"/>'
        + eyeL + eyeR
        + '<circle cx="48" cy="56" r="2.2" fill="#e09ba7"/>'
        + (mood === 'shock' ? '<ellipse cx="48" cy="63" rx="4" ry="3" fill="#453c59"/>' : '<path d="M43 61 Q48 65 53 61" stroke="#453c59" stroke-width="2" fill="none" stroke-linecap="round"/>')
        + '<polygon points="46,4 22,30 70,26" fill="#2c2454" stroke="#d8b46a" stroke-width="2"/>'
        + '<ellipse cx="46" cy="28" rx="26" ry="5" fill="#3a2f6e" stroke="#d8b46a" stroke-width="1.8" transform="rotate(-5 46 28)"/>'
        + '<circle cx="46" cy="18" r="2.2" fill="#ffe699"/>'
        + '</svg>';
    }
    if (id === 'aman') {
      return '<svg viewBox="0 0 96 96">'
        + '<ellipse cx="48" cy="76" rx="24" ry="15" fill="#7c9c87" stroke="#314739" stroke-width="2.3"/>'
        + '<circle cx="48" cy="49" r="25" fill="#9bc2a8" stroke="#314739" stroke-width="2.5"/>'
        + '<ellipse cx="32" cy="58" rx="5" ry="3" fill="#e8b8a8" opacity=".6"/>'
        + '<ellipse cx="64" cy="58" rx="5" ry="3" fill="#e8b8a8" opacity=".6"/>'
        + '<path d="M27 33 Q48 20 69 33" stroke="#d8b46a" stroke-width="4" fill="none" stroke-linecap="round"/>'
        + '<path d="M22 33 L74 33 L62 15 L36 17 Z" fill="#4b3f7a" stroke="#d8b46a" stroke-width="1.8"/>'
        + (mood === 'shock' ? eyeL + eyeR : '<path d="M33 49 Q38 52 43 49" stroke="#25362c" stroke-width="2.6" fill="none" stroke-linecap="round"/><path d="M53 49 Q58 52 63 49" stroke="#25362c" stroke-width="2.6" fill="none" stroke-linecap="round"/>')
        + '<path d="M44 59 Q48 61 52 59" stroke="#25362c" stroke-width="2.2" fill="none" stroke-linecap="round"/>'
        + '<text x="72" y="29" font-size="12" fill="#e8d69a" font-weight="800">zZ</text>'
        + '</svg>';
    }
    if (id === 'xiaogu') {
      return '<svg viewBox="0 0 96 96">'
        + '<path d="M18 46 Q8 34 22 28 Q26 36 22 46" fill="#eb7352" stroke="#7d2f1d" stroke-width="2.2"/>'
        + '<path d="M78 46 Q88 34 74 28 Q70 36 74 46" fill="#eb7352" stroke="#7d2f1d" stroke-width="2.2"/>'
        + '<rect x="69" y="18" width="4" height="32" rx="2" fill="#6b4423" transform="rotate(25 71 34)"/>'
        + '<circle cx="80" cy="18" r="3" fill="#ffe680"/>'
        + '<ellipse cx="48" cy="60" rx="27" ry="20" fill="#f0825f" stroke="#7d2f1d" stroke-width="2.5"/>'
        + '<ellipse cx="48" cy="67" rx="18" ry="10" fill="#ffd9c4"/>'
        + '<line x1="38" y1="42" x2="36" y2="33" stroke="#7d2f1d" stroke-width="3"/>'
        + '<line x1="58" y1="42" x2="60" y2="33" stroke="#7d2f1d" stroke-width="3"/>'
        + '<circle cx="36" cy="32" r="6" fill="#fff" stroke="#7d2f1d" stroke-width="2"/><circle cx="36" cy="32" r="2.6" fill="#231c36"/>'
        + '<circle cx="60" cy="32" r="6" fill="#fff" stroke="#7d2f1d" stroke-width="2"/><circle cx="60" cy="32" r="2.6" fill="#231c36"/>'
        + '<path d="M40 57 Q48 64 56 57" stroke="#7d2f1d" stroke-width="2.4" fill="none" stroke-linecap="round"/>'
        + '<path d="M29 73 Q48 80 67 73" stroke="#d8b46a" stroke-width="5" fill="none"/>'
        + '</svg>';
    }
    if (id === 'huiling') {
      return '<svg viewBox="0 0 96 96">'
        + '<ellipse cx="48" cy="54" rx="25" ry="29" fill="#8b827a" stroke="#36312d" stroke-width="2.5"/>'
        + '<ellipse cx="48" cy="64" rx="17" ry="17" fill="#ded7ce"/>'
        + '<polygon points="28,31 24,18 39,26" fill="#706861" stroke="#36312d" stroke-width="2"/>'
        + '<polygon points="68,31 72,18 57,26" fill="#706861" stroke="#36312d" stroke-width="2"/>'
        + '<circle cx="37" cy="45" r="10" fill="#fff8eb" stroke="#423b36" stroke-width="2.2"/>'
        + '<circle cx="59" cy="45" r="10" fill="#fff8eb" stroke="#423b36" stroke-width="2.2"/>'
        + '<path d="M33 38 L42 52" stroke="#99b3c4" stroke-width="1.3"/>'
        + '<circle cx="39" cy="46" r="3" fill="#231c36"/><circle cx="57" cy="44" r="3" fill="#231c36"/>'
        + '<polygon points="48,49 43,57 53,57" fill="#e6a145" stroke="#613f14" stroke-width="1.6"/>'
        + '<rect x="18" y="64" width="20" height="14" rx="2" fill="#fff5df" stroke="#8a7241" stroke-width="1.6" transform="rotate(-14 28 71)"/>'
        + '<circle cx="28" cy="71" r="2.6" fill="#b83b3b"/>'
        + '</svg>';
    }
    if (id === 'laoguo') {
      return '<svg viewBox="0 0 96 96">'
        + '<path d="M22 86 Q28 42 48 36 Q68 42 74 86 Z" fill="#1e2230" stroke="#0d1018" stroke-width="2.4"/>'
        + '<circle cx="48" cy="44" r="22" fill="#32384c" stroke="#111520" stroke-width="2.4"/>'
        + '<path d="M26 36 Q38 42 48 33 Q58 42 70 36 L68 24 Q48 16 28 24 Z" fill="#171924"/>'
        + '<path d="M33 43 L44 46" stroke="#dce5f2" stroke-width="2.8" stroke-linecap="round"/>'
        + '<path d="M63 43 L52 46" stroke="#dce5f2" stroke-width="2.8" stroke-linecap="round"/>'
        + '<circle cx="39" cy="50" r="2.5" fill="#fff"/><circle cx="57" cy="50" r="2.5" fill="#fff"/>'
        + '<polygon points="48,50 43,62 53,61" fill="#525a70" stroke="#111520" stroke-width="1.6"/>'
        + '<rect x="66" y="64" width="12" height="18" rx="3" fill="#c94b3c" stroke="#612219" stroke-width="1.6"/>'
        + '<rect x="65" y="62" width="14" height="4" rx="2" fill="#e5d9c5"/>'
        + '</svg>';
    }
    if (id === 'maoshu') {
      return '<svg viewBox="0 0 96 96">'
        + '<ellipse cx="48" cy="70" rx="38" ry="12" fill="#6d5039" stroke="#362417" stroke-width="2.4"/>'
        + '<path d="M22 68 Q26 42 42 18 L52 10 Q56 26 62 36 Q70 50 74 68 Z" fill="#826045" stroke="#362417" stroke-width="2.5"/>'
        + '<path d="M34 45 Q40 41 44 47" stroke="#2c1d12" stroke-width="3" fill="none" stroke-linecap="round"/>'
        + '<path d="M52 47 Q56 41 62 45" stroke="#2c1d12" stroke-width="3" fill="none" stroke-linecap="round"/>'
        + '<path d="M31 60 Q48 70 65 60" stroke="#2c1d12" stroke-width="3.6" fill="none" stroke-linecap="round"/>'
        + '<rect x="52" y="29" width="10" height="8" fill="#a88869" stroke="#362417" stroke-width="1.4" transform="rotate(14 57 33)"/>'
        + '</svg>';
    }
    if (id === 'hulu') {
      return '<svg viewBox="0 0 96 96">'
        + '<ellipse cx="48" cy="74" rx="31" ry="16" fill="#9a7757" stroke="#423020" stroke-width="2.4"/>'
        + '<circle cx="23" cy="48" r="15" fill="#b38d69" stroke="#423020" stroke-width="2.2"/>'
        + '<circle cx="48" cy="40" r="17" fill="#c29a74" stroke="#423020" stroke-width="2.3"/>'
        + '<circle cx="73" cy="48" r="15" fill="#b38d69" stroke="#423020" stroke-width="2.2"/>'
        + '<circle cx="19" cy="46" r="2.2" fill="#21160d"/><circle cx="27" cy="46" r="2.2" fill="#21160d"/>'
        + '<path d="M18 54 L28 52" stroke="#21160d" stroke-width="2"/>'
        + '<path d="M40 39 Q43 42 46 39 M50 39 Q53 42 56 39" stroke="#21160d" stroke-width="2.2" fill="none"/>'
        + '<path d="M68 46 Q73 42 78 46" stroke="#21160d" stroke-width="2" fill="none"/>'
        + '<path d="M69 54 Q73 58 77 54" stroke="#21160d" stroke-width="2" fill="none"/>'
        + '<circle cx="73" cy="50" r="2" fill="#423020"/><circle cx="48" cy="45" r="2.6" fill="#423020"/>'
        + '<text x="41" y="20" font-size="11" fill="#ffe9ad" font-weight="800">zZ</text>'
        + '</svg>';
    }
    if (id === 'huorong') {
      return '<svg viewBox="0 0 96 96">'
        + '<path d="M16 58 Q8 42 26 42 L34 62 Z" fill="#4fa87d" stroke="#1f543b" stroke-width="2"/>'
        + '<path d="M80 58 Q88 42 70 42 L62 62 Z" fill="#4fa87d" stroke="#1f543b" stroke-width="2"/>'
        + '<ellipse cx="48" cy="64" rx="22" ry="18" fill="#63c293" stroke="#1f543b" stroke-width="2.4"/>'
        + '<ellipse cx="48" cy="68" rx="13" ry="11" fill="#e8f5b8"/>'
        + '<circle cx="48" cy="42" r="19" fill="#63c293" stroke="#1f543b" stroke-width="2.4"/>'
        + '<polygon points="35,28 31,15 43,25" fill="#e0b25c" stroke="#5e4312" stroke-width="1.6"/>'
        + '<polygon points="61,28 65,15 53,25" fill="#e0b25c" stroke="#5e4312" stroke-width="1.6"/>'
        + '<circle cx="40" cy="40" r="3" fill="#182b22"/><circle cx="56" cy="40" r="3" fill="#182b22"/>'
        + '<path d="M43 49 Q48 53 53 49" stroke="#182b22" stroke-width="2" fill="none"/>'
        + '<path d="M62 49 Q73 43 70 55 Q66 60 62 52 Z" fill="#ff9e3d"/>'
        + '<circle cx="71" cy="49" r="3" fill="#ffe66d"/>'
        + '</svg>';
    }
    if (id === 'cloak') {
      return '<svg viewBox="0 0 96 96">'
        + '<path d="M22 86 Q28 40 48 36 Q68 40 74 86 Z" fill="#2b2640" stroke="#131020" stroke-width="2.4"/>'
        + '<circle cx="48" cy="42" r="20" fill="#dcd3e6" stroke="#362c4a" stroke-width="2.2"/>'
        + '<path d="M28 40 Q48 14 70 38 Q56 46 48 34 Q38 46 28 40 Z" fill="#664f8a" stroke="#2c1d45" stroke-width="2.2"/>'
        + '<circle cx="40" cy="48" r="2.2" fill="#231c36"/><circle cx="56" cy="48" r="2.2" fill="#231c36"/>'
        + '<path d="M42 56 L54 55" stroke="#231c36" stroke-width="2" stroke-linecap="round"/>'
        + '<text x="64" y="25" font-size="11" fill="#e6b8ff" font-weight="800">?</text>'
        + '</svg>';
    }
    return '';
  }

  function charInner(id, mood) {
    return charSvg(id, mood).replace(/^<svg[^>]*>/i, '').replace(/<\/svg>\s*$/i, '');
  }

  /* ==================== 10 套原创矢量场景背景 ==================== */
  var SCENE_NAME = {
    mailroom: '门厅信雨', alley: '歪斜魔法街', platform: '9¾ 漏风站台', train: '夜行蒸汽车厢',
    great_hall: '浮烛大礼堂', dorm: '烛影公共休息室', dungeon: '地下魔药教室',
    pitch: '狂风飞行草坪', corridor: '三头犬禁忌走廊', chamber: '棋盘与魔镜密室'
  };

  function bgSvg(key) {
    var head = '<svg viewBox="0 0 360 190" preserveAspectRatio="xMidYMid slice">';
    if (key === 'mailroom') {
      return head + '<rect width="360" height="190" fill="#2a3552"/>'
        + '<rect x="0" y="138" width="360" height="52" fill="#4f3d32"/>'
        + '<rect x="148" y="34" width="64" height="104" rx="4" fill="#6e4b34" stroke="#2b1b12" stroke-width="3"/>'
        + '<rect x="160" y="88" width="40" height="9" rx="2" fill="#d9b25f"/>'
        + '<rect x="42" y="26" width="52" height="62" rx="4" fill="#516c99" stroke="#21293d" stroke-width="3"/>'
        + '<rect x="268" y="26" width="52" height="62" rx="4" fill="#516c99" stroke="#21293d" stroke-width="3"/>'
        + '<g fill="#f7eed8" stroke="#9e8755" stroke-width="1">'
        + '<rect x="86" y="48" width="24" height="15" transform="rotate(-18 98 55)"/>'
        + '<rect x="166" y="64" width="26" height="16" transform="rotate(14 179 72)"/>'
        + '<rect x="220" y="44" width="25" height="16" transform="rotate(-10 232 52)"/>'
        + '<rect x="118" y="96" width="24" height="15" transform="rotate(24 130 103)"/>'
        + '<rect x="242" y="100" width="26" height="16" transform="rotate(-22 255 108)"/>'
        + '<rect x="44" y="148" width="28" height="16" transform="rotate(8 58 156)"/>'
        + '<rect x="278" y="150" width="28" height="16" transform="rotate(-11 292 158)"/>'
        + '</g></svg>';
    }
    if (key === 'alley') {
      return head + '<rect width="360" height="190" fill="#23244a"/>'
        + '<circle cx="300" cy="30" r="18" fill="#ffe6a8" opacity=".9"/>'
        + '<polygon points="0,190 0,48 76,34 86,190" fill="#463259"/>'
        + '<polygon points="86,190 78,66 156,56 164,190" fill="#593c46"/>'
        + '<polygon points="196,190 202,52 276,40 282,190" fill="#3a4069"/>'
        + '<polygon points="282,190 284,70 360,54 360,190" fill="#4d3b66"/>'
        + '<rect x="0" y="146" width="360" height="44" fill="#332e40"/>'
        + '<rect x="20" y="96" width="38" height="32" rx="4" fill="#ffcf78" opacity=".9"/>'
        + '<rect x="104" y="106" width="36" height="28" rx="4" fill="#f7b77c" opacity=".9"/>'
        + '<rect x="220" y="96" width="40" height="34" rx="4" fill="#a8e3d8" opacity=".88"/>'
        + '<rect x="304" y="108" width="36" height="28" rx="4" fill="#ffe194" opacity=".85"/>'
        + '<circle cx="176" cy="40" r="2" fill="#fff"/><circle cx="144" cy="24" r="1.8" fill="#ffe9a8"/>'
        + '</svg>';
    }
    if (key === 'platform') {
      return head + '<rect width="360" height="190" fill="#3d4b63"/>'
        + '<path d="M0,74 Q180,-10 360,74 L360,0 L0,0 Z" fill="#273142"/>'
        + '<rect x="0" y="142" width="360" height="48" fill="#6b6e78"/>'
        + '<rect x="52" y="28" width="36" height="122" fill="#7a4c3e" stroke="#361e18" stroke-width="2"/>'
        + '<rect x="44" y="64" width="52" height="22" rx="4" fill="#1e1b29" stroke="#e0bc6c" stroke-width="2"/>'
        + '<text x="70" y="80" text-anchor="middle" font-size="13" font-weight="800" fill="#ffe6a5">9 ¾</text>'
        + '<rect x="148" y="82" width="186" height="62" rx="10" fill="#9c3330" stroke="#381414" stroke-width="2"/>'
        + '<rect x="164" y="96" width="38" height="22" rx="3" fill="#ffe6a5"/>'
        + '<rect x="214" y="96" width="38" height="22" rx="3" fill="#ffe6a5"/>'
        + '<rect x="264" y="96" width="38" height="22" rx="3" fill="#ffe6a5"/>'
        + '<circle cx="318" cy="56" r="18" fill="#d9e0ea" opacity=".45"/><circle cx="292" cy="40" r="24" fill="#d9e0ea" opacity=".32"/>'
        + '</svg>';
    }
    if (key === 'train') {
      return head + '<rect width="360" height="190" fill="#52352c"/>'
        + '<rect x="42" y="26" width="276" height="86" rx="10" fill="#1d2442" stroke="#8f6342" stroke-width="5"/>'
        + '<circle cx="110" cy="50" r="1.8" fill="#fff"/><circle cx="240" cy="44" r="2" fill="#ffe9a8"/>'
        + '<polygon points="42,112 96,76 168,112" fill="#2d3b59"/>'
        + '<polygon points="168,112 246,72 318,112" fill="#26314c"/>'
        + '<rect x="0" y="132" width="360" height="58" fill="#70363e"/>'
        + '<rect x="0" y="124" width="360" height="12" fill="#b8844c"/>'
        + '<circle cx="180" cy="14" r="14" fill="#ffdf8a" opacity=".7"/>'
        + '</svg>';
    }
    if (key === 'great_hall') {
      return head + '<rect width="360" height="190" fill="#1b1c3b"/>'
        + '<path d="M0,190 L0,60 Q180,-12 360,60 L360,190 Z" fill="#262752"/>'
        + '<rect x="0" y="140" width="360" height="50" fill="#593f2e"/>'
        + '<rect x="20" y="134" width="320" height="14" rx="3" fill="#855a3b"/>'
        + '<g fill="#ffe89c">'
        + '<rect x="44" y="38" width="4" height="16"/><circle cx="46" cy="34" r="4"/>'
        + '<rect x="98" y="24" width="4" height="16"/><circle cx="100" cy="20" r="4"/>'
        + '<rect x="156" y="44" width="4" height="16"/><circle cx="158" cy="40" r="4"/>'
        + '<rect x="210" y="22" width="4" height="16"/><circle cx="212" cy="18" r="4"/>'
        + '<rect x="268" y="40" width="4" height="16"/><circle cx="270" cy="36" r="4"/>'
        + '<rect x="318" y="26" width="4" height="16"/><circle cx="320" cy="22" r="4"/>'
        + '</g>'
        + '<polygon points="180,62 150,94 210,94" fill="#3a2c6b" opacity=".55"/>'
        + '</svg>';
    }
    if (key === 'dorm') {
      return head + '<rect width="360" height="190" fill="#312447"/>'
        + '<circle cx="64" cy="64" r="36" fill="#1c254f" stroke="#c8a862" stroke-width="4"/>'
        + '<circle cx="72" cy="54" r="8" fill="#ffe6a5"/>'
        + '<rect x="132" y="88" width="96" height="62" rx="6" fill="#5c4036" stroke="#2e1d17" stroke-width="3"/>'
        + '<path d="M148,150 L148,112 Q180,92 212,112 L212,150 Z" fill="#1f1412"/>'
        + '<path d="M164,148 Q180,104 196,148 Z" fill="#ff8f3b"/><path d="M172,148 Q180,120 188,148 Z" fill="#ffe06b"/>'
        + '<rect x="0" y="146" width="360" height="44" fill="#4f2d3e"/>'
        + '<rect x="256" y="42" width="76" height="96" rx="4" fill="#4a332b" stroke="#2a1b16" stroke-width="2"/>'
        + '<rect x="266" y="54" width="12" height="22" fill="#b34d4d"/><rect x="282" y="54" width="12" height="22" fill="#4c7a9c"/><rect x="298" y="54" width="14" height="22" fill="#d9a441"/>'
        + '<rect x="268" y="86" width="18" height="22" fill="#4d8a6f"/><rect x="292" y="86" width="22" height="22" fill="#7c5ba8"/>'
        + '</svg>';
    }
    if (key === 'dungeon') {
      return head + '<rect width="360" height="190" fill="#1b2b2b"/>'
        + '<rect x="0" y="138" width="360" height="52" fill="#2c3338"/>'
        + '<ellipse cx="180" cy="144" rx="44" ry="18" fill="#1c1f24"/>'
        + '<path d="M144,118 Q138,158 180,158 Q222,158 216,118 Z" fill="#2a2d36" stroke="#111" stroke-width="2"/>'
        + '<ellipse cx="180" cy="118" rx="36" ry="8" fill="#5ce09e" opacity=".88"/>'
        + '<circle cx="168" cy="100" r="6" fill="#89f5be" opacity=".7"/><circle cx="190" cy="86" r="9" fill="#89f5be" opacity=".55"/>'
        + '<rect x="28" y="42" width="66" height="6" fill="#4a382c"/><rect x="266" y="42" width="66" height="6" fill="#4a382c"/>'
        + '<rect x="38" y="24" width="12" height="18" rx="3" fill="#a87ce6"/><rect x="58" y="28" width="14" height="14" rx="6" fill="#75e0c0"/>'
        + '<rect x="278" y="22" width="12" height="20" rx="3" fill="#f29b63"/><rect x="298" y="26" width="14" height="16" rx="5" fill="#9bc7f0"/>'
        + '</svg>';
    }
    if (key === 'pitch') {
      return head + '<rect width="360" height="190" fill="#6398c4"/>'
        + '<ellipse cx="90" cy="40" rx="46" ry="18" fill="#e6f2fa" opacity=".78"/>'
        + '<ellipse cx="268" cy="54" rx="56" ry="20" fill="#e6f2fa" opacity=".72"/>'
        + '<rect x="0" y="138" width="360" height="52" fill="#4f8f5c"/>'
        + '<line x1="110" y1="62" x2="110" y2="146" stroke="#c9a554" stroke-width="4"/><circle cx="110" cy="48" r="16" fill="none" stroke="#c9a554" stroke-width="4"/>'
        + '<line x1="180" y1="42" x2="180" y2="146" stroke="#c9a554" stroke-width="4"/><circle cx="180" cy="28" r="16" fill="none" stroke="#c9a554" stroke-width="4"/>'
        + '<line x1="250" y1="66" x2="250" y2="146" stroke="#c9a554" stroke-width="4"/><circle cx="250" cy="52" r="16" fill="none" stroke="#c9a554" stroke-width="4"/>'
        + '<circle cx="290" cy="84" r="5" fill="#ffe169"/>'
        + '</svg>';
    }
    if (key === 'corridor') {
      return head + '<rect width="360" height="190" fill="#231f3b"/>'
        + '<polygon points="0,190 90,130 270,130 360,190" fill="#3a3357"/>'
        + '<rect x="136" y="42" width="88" height="90" rx="40" fill="#4d372f" stroke="#1e1513" stroke-width="3"/>'
        + '<circle cx="198" cy="92" r="4" fill="#d8b46a"/>'
        + '<rect x="28" y="34" width="44" height="72" rx="22" fill="#6b7bb3" opacity=".75"/>'
        + '<rect x="288" y="34" width="44" height="72" rx="22" fill="#6b7bb3" opacity=".75"/>'
        + '<polygon points="28,106 72,106 112,164 16,164" fill="#b3c4ff" opacity=".16"/>'
        + '</svg>';
    }
    return head + '<rect width="360" height="190" fill="#1b1433"/>'
      + '<g opacity=".6">'
      + '<polygon points="0,190 45,146 90,190" fill="#ece6f5"/><polygon points="90,190 135,146 180,190" fill="#2c2447"/>'
      + '<polygon points="180,190 225,146 270,190" fill="#ece6f5"/><polygon points="270,190 315,146 360,190" fill="#2c2447"/>'
      + '</g>'
      + '<rect x="128" y="18" width="104" height="122" rx="52" fill="#c9a14e" stroke="#614612" stroke-width="3"/>'
      + '<rect x="138" y="28" width="84" height="102" rx="42" fill="#5e4ca8" opacity=".88"/>'
      + '<ellipse cx="180" cy="78" rx="24" ry="34" fill="#a8e3ff" opacity=".28"/>'
      + '<circle cx="180" cy="96" r="8" fill="#ff9ebb" opacity=".9"/>'
      + '</svg>';
  }

  /* ==================== 12 话冷幽默剧本 ==================== */
  var EPISODES = [
    {
      id: 1, unlock: 66, preview: true,
      title: '信箱爆仓与近视邮差', sub: '门厅信雨 → 歪斜魔法街', cover: 'mailroom', coverChars: ['tu', 'huiling'],
      acts: [
        ['mailroom', 'nar', 'calm', '', '早晨七点零五，兔老大刚泡好温水，门厅信箱突然像拉肚子一样往外喷信。'],
        ['mailroom', 'huiling', 'proud', 'bounce', '咕——早安！您的一封入学通知书，顺便补投四十六封“防丢失备份件”。'],
        ['mailroom', 'tu', 'shock', 'shake', '……我把门缝都封死了，你刚才从哪个物理漏洞钻进来的？'],
        ['mailroom', 'huiling', 'calm', '', '壁炉、排气扇，还有您昨天忘了关的那半格下载进度条。'],
        ['mailroom', 'tu', 'calm', '', '你眼镜片裂成蜘蛛网了，先确认收件人是不是我。'],
        ['mailroom', 'huiling', 'proud', '', '写着“兔字号·总忘记喝水那位”。送错了算我输，签个字说明您认识他也行。'],
        ['mailroom', 'xiaogu', 'happy', 'bounce', '快拆快拆！是不是中了免费一年夜宵券？'],
        ['mailroom', 'aman', 'sleepy', '', '（嚼着空气）……如果信纸不能吃，我就先继续睡。'],
        ['mailroom', 'tu', 'calm', '', '“烛影魔法学院录取通知：免学费，但需自备尖帽、长袍、坩埚、以及三吨耐心。”'],
        ['mailroom', 'tu', 'grumpy', 'shake', '等等，小字还写着“开学第一周禁止带逃跑闹钟，违者扣分”。'],
        ['mailroom', 'huiling', 'happy', '', '那太好了，我已经替您把返程机票改签到七十七天以后了，咕。'],
        ['alley', 'nar', 'calm', '', '为了赶在下午茶前配齐装备，三人被一盏打喷嚏的旧路灯带进了歪斜魔法街。'],
        ['alley', 'xiaogu', 'shock', 'bounce', '哇！那家店的茶壶自己在给扫帚倒水！'],
        ['alley', 'tu', 'calm', '', '先买魔杖。老板，有没有手柄防滑、适合顺便敲键盘的款？'],
        ['alley', 'nar', 'calm', '', '第一根魔杖挥完喷出三米彩虹泡泡，把旁边两顶礼帽染成了薄荷绿。'],
        ['alley', 'xiaogu', 'happy', 'spark', '第二根不错！它刚把我的钳子擦得锃亮，还顺便唱了半句生日歌。'],
        ['alley', 'tu', 'calm', 'spark', '第三根芹菜色木杖轻轻震了一下——不错，安静、低调，还不打断背景音乐。'],
        ['alley', 'aman', 'sleepy', '', '老板，有没有能自动帮我翻书、最好顺便把字念出来的魔杖？'],
        ['alley', 'nar', 'calm', '', '老板沉默三秒，递给了阿慢一本《睡眠与发呆的一百种合法姿势》。'],
        ['alley', 'tu', 'proud', 'bounce', '行了，装备齐了。虽然总觉得像误入了某个大型加班副本。']
      ]
    },
    {
      id: 2, unlock: 67, preview: false,
      title: '九又四分之三号漏风站台', sub: '漏风站台 → 夜行蒸汽车厢', cover: 'platform', coverChars: ['tu', 'aman'],
      acts: [
        ['platform', 'nar', 'calm', '', '第二天上午，车站广播用极其平静的语气提醒：请勿在柱子前犹豫过久。'],
        ['platform', 'tu', 'calm', '', '9 号站台，10 号站台……中间这根砖柱子看起来很像市政施工失误。'],
        ['platform', 'xiaogu', 'shock', 'shake', '要直接撞进去吗？万一没开通道，我今天刚磨亮的红钳子岂不是报废？'],
        ['platform', 'tu', 'calm', '', '按科学精神，先敲三下听听是不是空心的。'],
        ['platform', 'aman', 'sleepy', 'puff', '唔……你们讨论吧，我先靠着歇会儿。'],
        ['platform', 'nar', 'calm', '', '话音未落，阿慢连人带行李车顺滑地融进了砖墙里，连灰都没扬起一片。'],
        ['platform', 'tu', 'shock', 'bounce', '阿慢？！……算了，实践检验真理，冲！'],
        ['platform', 'nar', 'spark', '', '一阵凉风掠过，眼前忽然冒出一辆通红得十分喜庆的老式蒸汽火车。'],
        ['platform', 'huiling', 'calm', '', '您晚了四十五秒，不过火车司机刚才去买烤红薯了，勉强赶上。'],
        ['train', 'nar', 'calm', '', '车厢咯噔咯噔开动，窗外的树影一根根往后飞。'],
        ['train', 'xiaogu', 'happy', 'bounce', '零食车来了！老板，辣椒味跳跳豆、薄荷甘草糖、还有那个会跳的巧克力蛙全来两份！'],
        ['train', 'tu', 'grumpy', '', '你买那么多，一会儿车厢晃起来谁负责抓跳走的巧克力蛙？'],
        ['train', 'xiaogu', 'proud', '', '放心，我刚背了第一个咒语：“光光闪闪”。你看我让这个纸杯变漂亮！'],
        ['train', 'nar', 'calm', 'spark', '一道金光闪过，纸杯确实锃亮，还开始不停背诵昨天的天气预报。'],
        ['train', 'tu', 'calm', 'shake', '……有没有静音咒？我宁愿它继续当个脏纸杯。'],
        ['train', 'aman', 'sleepy', '', '（捂住耳朵）其实播报得挺催眠的，明天气温十八度，适合盖被子……'],
        ['train', 'huiling', 'proud', '', '前方到站烛影学院！友情提示：下车后请不要和会说话的青蛙争论哲学。'],
        ['train', 'tu', 'calm', '', '走吧，至少从火车上看，今晚食堂应该不是白水煮萝卜。']
      ]
    },
    {
      id: 3, unlock: 68, preview: false,
      title: '拖延症分院帽的灵魂拷问', sub: '浮烛大礼堂 → 烛影公共休息室', cover: 'great_hall', coverChars: ['tu', 'maoshu'],
      acts: [
        ['great_hall', 'nar', 'calm', '', '大礼堂的天花板飘着几百根蜡烛，没有一根掉蜡油，环保部门看了都要鼓掌。'],
        ['great_hall', 'xiaogu', 'shock', 'bounce', '哇！好高！那顶破帽子坐在板凳上是不是睡着了？'],
        ['great_hall', 'maoshu', 'sleepy', '', '（打哈欠）别催别催，刚唱完两百遍校歌，今年能不能改成念副标题？'],
        ['great_hall', 'tu', 'calm', '', '听上去像那种开会前先宣布“再讲最后一点”的领导。'],
        ['great_hall', 'maoshu', 'calm', '', '第一位，兔老大——上来让我摸摸脑袋，顺便问一句，你熬夜打卡时吃宵夜吗？'],
        ['great_hall', 'tu', 'calm', '', '偶尔喝温水，尽量不熬夜，遇到没关好的弹窗会焦虑两分钟。'],
        ['great_hall', 'nar', 'calm', '', '帽叔皱着布褶子思考了足足十秒。'],
        ['great_hall', 'maoshu', 'proud', 'spark', '务实、嘴硬、还爱整理表格——那去「烛影院」吧！顺便今晚食堂炖萝卜加香菜！'],
        ['great_hall', 'tu', 'shock', 'shake', '等等！后面那半句能撤回吗？'],
        ['great_hall', 'maoshu', 'happy', '', '下一位阿慢——哎呀你头顶好暖和，让我再歇五秒……算了也去烛影院！'],
        ['great_hall', 'aman', 'sleepy', '', '谢谢帽叔，你也很柔软，像刚晒完太阳的靠垫。'],
        ['great_hall', 'maoshu', 'happy', 'bounce', '最后是小咕——爪子别夹我帽檐！好好好，烛影院加一，祝你们三个互不耽误！'],
        ['dorm', 'nar', 'calm', '', '吃饱喝足，众人来到八楼一幅画着巨大茶壶的门前。'],
        ['dorm', 'maoshu', 'calm', '', '（不知怎么顺路跟来了）口令是什么来着？提示：四个字，跟每天都要做的事有关。'],
        ['dorm', 'xiaogu', 'happy', '', '“按时吃饭”？'],
        ['dorm', 'tu', 'proud', '', '“打卡完成”。'],
        ['dorm', 'nar', 'spark', '', '咔哒一声门开了，壁炉呼呼燃着暖火，紫绒沙发陷进去就让人不想起来。'],
        ['dorm', 'tu', 'happy', '', '不错，比我想象中舒服多了——明天早课别让我失望就行。']
      ]
    },
    {
      id: 4, unlock: 69, preview: false,
      title: '黑袍老锅与枸杞魔药课', sub: '地下魔药教室 → 浮烛大礼堂', cover: 'dungeon', coverChars: ['tu', 'laoguo'],
      acts: [
        ['dungeon', 'nar', 'calm', '', '地牢魔药教室阴凉得像老旧冷库，黑羽教授「老锅」唰地拉上窗帘。'],
        ['dungeon', 'laoguo', 'grumpy', '', '本节课不需要傻乎乎挥魔杖。只需要各位具备基本的称量常识，和读懂说明书的能力。'],
        ['dungeon', 'tu', 'calm', '', '……完蛋，这话听着比我导师催实验记录还亲切。'],
        ['dungeon', 'laoguo', 'calm', '', '若有人炸锅，请填写《事故申请表 7-B》，一式三份，附带反思一百字。'],
        ['dungeon', 'xiaogu', 'shock', '', '老大，这张羊皮纸上的“微量”到底是多少毫克？'],
        ['dungeon', 'tu', 'calm', '', '按经验，写“微量”通常意味着作者自己当年也没称准。'],
        ['dungeon', 'laoguo', 'grumpy', 'shake', '兔老大，交头接耳，烛影院扣两分！'],
        ['dungeon', 'aman', 'sleepy', '', '（慢悠悠举手）教授，锅里本来要加三片薄荷，我刚才数着数着忘了数到几。'],
        ['dungeon', 'laoguo', 'calm', '', '那你重新倒掉，从认识阿拉伯数字开始复习。'],
        ['dungeon', 'xiaogu', 'shock', 'puff', '阿……阿啾！糟了，我刚才揣兜里的胡椒粉掉锅里了！'],
        ['dungeon', 'nar', 'spark', 'bounce', '轰隆一声闷响——没有火，只有一股股散发清凉味儿的薄荷泡泡漫过了膝盖！'],
        ['dungeon', 'xiaogu', 'happy', '', '欸？闻着还挺提神！'],
        ['dungeon', 'laoguo', 'grumpy', 'shake', '擅自研发未经申报的漱口水，再扣五分！下课把泡泡扫干净！'],
        ['dungeon', 'tu', 'calm', '', '等等，老锅教授走之前，好像顺手往自己保温杯里丢了两颗红枸杞……'],
        ['great_hall', 'nar', 'calm', '', '好不容易擦完地牢赶回礼堂，饭点都快过去了。'],
        ['great_hall', 'xiaogu', 'happy', '', '其实被扣五分也没事，我们刚才闻了一节课薄荷味，现在胃口好极了。'],
        ['great_hall', 'aman', 'sleepy', '', '我刚才觉得老锅的保温杯飘着一股养生茶的味道……'],
        ['great_hall', 'tu', 'proud', '', '记下来：明天进地牢前，第一件事先把小咕的胡椒袋寄存在门外。']
      ]
    },
    {
      id: 5, unlock: 70, preview: false,
      title: '扫帚失控与三千英尺午休', sub: '狂风飞行草坪 → 烛影公共休息室', cover: 'pitch', coverChars: ['tu', 'xiaogu'],
      acts: [
        ['pitch', 'nar', 'calm', '', '下午的风把草坪吹得沙沙响，地上整齐躺着二十把光秃秃的旧扫帚。'],
        ['pitch', 'xiaogu', 'happy', 'bounce', '站到扫帚右边，喊一声“起来！”——起来！！'],
        ['pitch', 'nar', 'calm', '', '扫帚在草皮上翻了个身，背对着小咕，似乎在表示拒绝加班。'],
        ['pitch', 'tu', 'calm', '', '试试礼貌一点：“麻烦起来一下，谢谢。”'],
        ['pitch', 'nar', 'spark', '', '扫帚嗖地一下乖乖跳进了兔老大掌心。'],
        ['pitch', 'tu', 'shock', '', '……这学校连扫帚都有情绪劳动要求吗？'],
        ['pitch', 'aman', 'sleepy', 'bounce', '哇……我好像飘起来了。虽然方向是横着的，还挺稳。'],
        ['pitch', 'xiaogu', 'shock', 'shake', '阿慢你飘过树梢啦！快往下按！'],
        ['pitch', 'aman', 'sleepy', '', '挺好的，风吹着很舒服，从这里看食堂烟囱像个小茶壶……'],
        ['pitch', 'nar', 'calm', '', '阿慢像艘慢悠悠的观光飞艇，绕着草坪飘了半圈，最后精确落在一堆软草垫上。'],
        ['pitch', 'xiaogu', 'proud', 'bounce', '看我的！高空有个亮晶晶的东西在飞——我替学院抓回来！'],
        ['pitch', 'tu', 'calm', '', '等一下，那好像只是我外套上刚被风吹掉的备用纽扣……'],
        ['pitch', 'nar', 'spark', '', '小咕一个俯冲稳稳夹住纽扣落地，围观群众热烈鼓掌以为他破了记录。'],
        ['dorm', 'nar', 'calm', '', '傍晚回到公共休息室，三人各自瘫在不同角落。'],
        ['dorm', 'xiaogu', 'happy', '', '听说因为我刚才俯冲帅气，学院要把我列入“扫帚校队候补名单”！'],
        ['dorm', 'tu', 'calm', '', '恭喜你。不过明天先确认一下队服发不发防风护目镜，以及有没有训练补贴。'],
        ['dorm', 'aman', 'sleepy', '', '其实横着飞挺省力的，下次比赛我申请当移动观景台。'],
        ['dorm', 'tu', 'happy', '', '只要你别在比赛途中睡着把对手当枕头，我觉得完全可以。']
      ]
    },
    {
      id: 6, unlock: 71, preview: false,
      title: '半夜寄错的决斗邀请函', sub: '烛影公共休息室 → 三头犬禁忌走廊', cover: 'corridor', coverChars: ['tu', 'hulu'],
      acts: [
        ['dorm', 'nar', 'calm', '', '夜里十一点，灰翎撞开了休息室半扇星窗，扔下一封褶皱的信。'],
        ['dorm', 'huiling', 'calm', '', '紧急加急决斗函！地点三楼奖杯陈列室，时间——晚上九点半。'],
        ['dorm', 'tu', 'grumpy', '', '现在已经十一点了！你这叫“历史重演函”吧？'],
        ['dorm', 'huiling', 'proud', '', '路上顺便帮三楼阿姨找了副老花镜，不耽误你们去走个过场，咕。'],
        ['dorm', 'xiaogu', 'happy', '', '既然都写了决斗，不去显得我们怂！顺便看看奖杯室有没有落灰的糖果！'],
        ['dorm', 'aman', 'sleepy', '', '我其实只是起来喝水，顺路跟着走走……'],
        ['corridor', 'nar', 'calm', '', '三楼禁忌走廊月光冷清，每踩一块石砖都要咯吱一声汇报行踪。'],
        ['corridor', 'tu', 'calm', '', '不对劲，楼梯刚才自己向右挪了一格，咱们走到哪条走廊了？'],
        ['corridor', 'xiaogu', 'shock', '', '前面有扇好大的木门，还挂着牌子：“非请莫入，违者自负耳朵被吵聋风险”。'],
        ['corridor', 'nar', 'calm', 'shake', '兔老大轻轻推开半条缝，一股热腾腾的狗粮味扑面而来。'],
        ['corridor', 'hulu', 'grumpy', 'shake', '左头：嗷呜！！谁在半夜擅自开——'],
        ['corridor', 'hulu', 'sleepy', '', '中头：……别喊了，我才刚翻完身……'],
        ['corridor', 'hulu', 'happy', 'bounce', '右头：您好，欢迎致电三楼禁区客服。请问您是来听催眠曲，还是不小心走错门？'],
        ['corridor', 'tu', 'shock', '', '……走错门。顺便问一句，你们脚底下压着的是活板门吗？'],
        ['corridor', 'hulu', 'happy', '', '抱歉，这个问题属于内部保密项目，暂不支持电话或现场查询。祝您晚安，记得五星好评！'],
        ['corridor', 'xiaogu', 'shock', 'bounce', '快跑快跑！左头那个好像又要打哈欠喷风啦！'],
        ['corridor', 'nar', 'calm', '', '三人顺着月光一口气溜回休息室，阿慢居然全程没掉鞋。'],
        ['corridor', 'tu', 'calm', '', '记住刚才看到的：一只三头胖犬守着一扇活板门。这学校绝对藏着什么大秘密。']
      ]
    },
    {
      id: 7, unlock: 72, preview: false,
      title: '大蒜味巨怪与厕所维修工', sub: '地下魔药教室 → 禁忌走廊 → 大礼堂', cover: 'dungeon', coverChars: ['tu', 'xiaogu'],
      acts: [
        ['great_hall', 'nar', 'calm', '', '秋夜狂欢晚宴进行到一半，大门砰地被撞开，一只传令纸鹤慌张落地。'],
        ['great_hall', 'huiling', 'shock', 'shake', '紧急通知！地下洗漱区溜进了一只迷路大个子，还自带强烈大蒜味！'],
        ['great_hall', 'laoguo', 'calm', '', '全体回各自休息室。请保持队列整齐，不要在撤离时讨论今天的甜点。'],
        ['corridor', 'nar', 'calm', '', '三人绕去角落捡落下的数据本，结果在拐角闻到一股冲鼻子的蒜泥拌袜子味。'],
        ['corridor', 'xiaogu', 'shock', 'shake', '那、那个拿着大拖把的胖石头怪，是在找厕所吗？'],
        ['corridor', 'nar', 'calm', '', '大个子憨厚地挠了挠脑门，举着一张倒拿的导航地图发愁。'],
        ['corridor', 'tu', 'calm', '', '坏了，他好像把魔法导航输成了“免费接温水点”，一路走到这儿了。'],
        ['dungeon', 'nar', 'calm', '', '三人一路倒退退进地下洗漱间边，大个子一挥大拖把把两个水龙头拧歪，水花哗哗乱喷。'],
        ['dungeon', 'xiaogu', 'happy', 'bounce', '看我！用大蒜椒盐面包分散他注意力——接招！'],
        ['dungeon', 'nar', 'calm', 'puff', '大个子闻了两下，居然感动得打了个大喷嚏，以为有人请他吃宵夜。'],
        ['dungeon', 'tu', 'calm', '', '阿慢！把天花板角落那只漂浮拖把桶轻轻挪到他头顶上！'],
        ['dungeon', 'aman', 'sleepy', '', '唔……“漂浮起来吧，桶先生……”（慢吞吞地晃了晃木杖）'],
        ['dungeon', 'nar', 'spark', 'bounce', '木桶慢悠悠飘上去，恰好在大个子弯腰系鞋带时，“咚”地轻轻扣在他脑门上，大个子坐地晕乎乎打起了呼噜。'],
        ['dungeon', 'laoguo', 'grumpy', '', '（准时推门出现）……谁允许你们未经申报擅自使用公用拖把桶的？'],
        ['dungeon', 'tu', 'calm', '', '教授，准确说，这是为了阻止水龙头进一步浪费水资源。'],
        ['dungeon', 'laoguo', 'calm', '', '擅自行动扣两分。不过及时关闭阀门、地面收拾得还算干净……加三分。'],
        ['great_hall', 'xiaogu', 'happy', '', '耶！净赚一分！等于今天赚了一杯奶茶钱！'],
        ['great_hall', 'aman', 'sleepy', '', '而且我的漂浮咒第一次按时抵达目的地了。'],
        ['great_hall', 'tu', 'proud', '', '从今天起，谁再说“慢半拍”没用，我就把那只水桶的故事念给他听。']
      ]
    },
    {
      id: 8, unlock: 73, preview: false,
      title: '首场飞行球赛与抖动的扫帚', sub: '狂风飞行草坪 → 浮烛大礼堂', cover: 'pitch', coverChars: ['tu', 'cloak'],
      acts: [
        ['pitch', 'nar', 'calm', '', '年度飞行杯决赛开场，看台挤满了摇小旗的学生，连灰翎都挂着播音牌。'],
        ['pitch', 'huiling', 'proud', '', '比赛规则很简单：把球扔进对方圆环加十分，抓到金色小纽扣——直接下班！'],
        ['pitch', 'tu', 'calm', '', '这个赛制太不合理了，前面辛苦得一百分不如最后抓一颗纽扣。'],
        ['pitch', 'xiaogu', 'happy', 'bounce', '加油加油！别管合不合理，抓到就能早点吃午饭！'],
        ['pitch', 'nar', 'shake', '', '开赛五分钟，兔老大的扫帚突然像脱水失衡的洗衣机一样剧烈抖动起来！'],
        ['pitch', 'tu', 'shock', 'shake', '喂！我今天刚说过“谢谢”！你为什么突然想把我甩下去？！'],
        ['pitch', 'xiaogu', 'shock', '', '老大你看观众席！老锅教授正盯着你的扫帚，嘴巴里不停念叨什么！'],
        ['pitch', 'xiaogu', 'grumpy', '', '肯定是老锅在施黑咒！我去拦住他——哎呀怎么踩到他保温杯盖子了！'],
        ['pitch', 'cloak', 'shock', 'shake', '（旁边一排的冷面披风客突然被撞得一趔趄，差点把歪头巾甩飞）'],
        ['pitch', 'nar', 'calm', 'spark', '就在那一瞬间，兔老大的扫帚奇迹般地稳住了！'],
        ['pitch', 'tu', 'calm', '', '……刚才好像不是老锅。是旁边那个裹得像冬瓜的披风客一眨不眨盯着我看！'],
        ['pitch', 'nar', 'calm', '', '与此同时，球场另一头飘着一团睡眼惺忪的薄荷色身影——正是阿慢。'],
        ['pitch', 'aman', 'sleepy', 'bounce', '唔……有个金色小虫子一直在我眼前嗡嗡飞……好吵……（抬手随手一拍，刚好攥进手心）'],
        ['pitch', 'huiling', 'shock', 'bounce', '裁判吹哨！！烛影院选手阿慢——用额头顺带手心抓住了金色飞贼纽扣！比赛提前散场！！'],
        ['great_hall', 'nar', 'calm', '', '庆功宴上，小咕还在认真复盘刚才的“战术撞人”。'],
        ['great_hall', 'laoguo', 'calm', '', '（冷面路过）别乱猜了。我刚才念的是防摔咒，不然谁来填我那张《高空事故表》？'],
        ['great_hall', 'tu', 'shock', '', '……原来教授一直都在救我。看来保温杯里的枸杞没白喝。'],
        ['great_hall', 'aman', 'happy', '', '那我现在算体育特长生了吗？下周能申请免早操吗？']
      ]
    },
    {
      id: 9, unlock: 74, preview: false,
      title: '隐身雨衣与不讲理的魔镜', sub: '休息室 → 禁忌走廊 → 魔镜密室', cover: 'chamber', coverChars: ['tu', 'xiaogu'],
      acts: [
        ['dorm', 'nar', 'calm', '', '冬夜下起了细雪，兔老大床头多了一个没写寄件人的扁盒子。'],
        ['dorm', 'xiaogu', 'happy', 'bounce', '快拆！是不是加厚羊毛袜？'],
        ['dorm', 'tu', 'calm', '', '是一块亮晶晶的银灰布……带一股淡淡的樟脑丸味道。纸条写着：“合理使用，勿忘归还。”'],
        ['dorm', 'nar', 'spark', '', '兔老大一披上，身体瞬间消失，只剩两只尖耳朵因为没戴稳浮在半空中。'],
        ['dorm', 'aman', 'sleepy', '', '不错，像一对会自己飘去喝水的棉花糖。'],
        ['corridor', 'nar', 'calm', '', '兔老大忍不住想找个清静地方研究“三头犬和老锅说的活板门到底是什么”，悄悄溜进了空荡走廊。'],
        ['corridor', 'tu', 'calm', '', '咦？那扇半掩的教室门里怎么透出紫金色的光？'],
        ['chamber', 'nar', 'calm', '', '房间正中立着一面顶天立地的雕花金框魔镜，框顶刻着一行绕口令似的古文。'],
        ['chamber', 'tu', 'shock', 'spark', '等等……镜子里的我……为什么头发柔顺、黑眼圈消失了？'],
        ['chamber', 'tu', 'happy', 'bounce', '还有左边一整排控制台——绿色“零警告”！右边写着“今日打卡已满分完成，请立刻睡够十小时”！'],
        ['chamber', 'xiaogu', 'shock', '', '（从披风底下探出头）哇！我怎么看见镜子里堆着一座比礼堂还高的蒜香蟹肉堡山？'],
        ['chamber', 'aman', 'sleepy', '', '（也跟来了）我看见一条永远不会响的闹钟，旁边放着三床羽绒被……'],
        ['chamber', 'nar', 'calm', '', '门外忽然传来淡淡的笑声，原来校长不知何时也披着睡袍靠在门边。'],
        ['chamber', 'maoshu', 'calm', '', '（从校长手里冒头）这面镜子不照真相，只照你心里最馋、最想偷懒的那点念想。'],
        ['chamber', 'tu', 'calm', '', '难怪它让我看着连咖啡都不想喝了。'],
        ['chamber', 'maoshu', 'happy', '', '看够了就早点回去睡觉吧。明天这面镜子就要搬走，去替真正重要的东西站岗啦。'],
        ['dorm', 'nar', 'calm', '', '回到休息室，兔老大叠好隐身雨衣，难得没再去查那行绕口令。'],
        ['dorm', 'tu', 'proud', '', '虽然镜子里零警告挺诱人，但现实里自己一点点点满打卡，好像也不赖。']
      ]
    },
    {
      id: 10, unlock: 75, preview: false,
      title: '壁炉边打嗝的“大壁虎”', sub: '休息室 → 歪斜魔法街 → 门厅信雨', cover: 'dorm', coverChars: ['tu', 'huorong'],
      acts: [
        ['dorm', 'nar', 'calm', '', '春季学期刚开学，壁炉旁多了个缠满泡泡纸的快递箱，贴纸写着：“易碎：会发热的茶壶”。'],
        ['dorm', 'xiaogu', 'happy', 'bounce', '我拆快递最在行啦！嘶——等一下，这颗黑蛋怎么自己摇起来了？'],
        ['dorm', 'nar', 'spark', 'shake', '咔嚓一声，蛋壳裂开，一只绿油油、圆鼓鼓的小家伙探出头来，打了个小嗝。'],
        ['dorm', 'huorong', 'happy', 'puff', '嗝——咳！你们好，我是一只体温稍微偏高一点的壁虎。'],
        ['dorm', 'tu', 'shock', 'shake', '……你刚打那个嗝，差点把我昨天写好的实验记录烤成焦糖脆片。'],
        ['dorm', 'huorong', 'proud', '', '焦糖多香呀！要不我帮你把那张《安全表 7-B》也烘干一下？'],
        ['dorm', 'aman', 'sleepy', '', '（伸手烘了烘爪子）挺暖和的，放在宿舍冬天能省一半暖气费。'],
        ['dorm', 'tu', 'calm', '', '不行，学院规定宿舍禁止私养明火类活体宠物，查到至少扣五十分。得连夜把它送回保护区！'],
        ['alley', 'nar', 'calm', '', '三人用隔热锡纸把火绒裹成一只大号热狗卷，偷偷溜到歪斜魔法街边缘。'],
        ['alley', 'huorong', 'grumpy', '', '我不舒服！里面太黑了，还闻起来像葱花煎饼！'],
        ['alley', 'xiaogu', 'calm', '', '再忍两分钟，寄完快递就能去度假啦！'],
        ['mailroom', 'nar', 'calm', '', '偏偏在塔楼邮局，值夜班的灰翎扶了扶裂纹眼镜，挡在热气球寄件口前。'],
        ['mailroom', 'huiling', 'calm', '', '请出示《超温活体跨区托运许可》。否则本邮差拒绝盖章，咕。'],
        ['mailroom', 'tu', 'calm', '', '这是老锅教授亲笔签名的“特殊保温茶壶返厂维修单”，顺便附赠两包高级瓜子。'],
        ['mailroom', 'huiling', 'proud', 'bounce', '嗯……瓜子诚意很足！核验通过，火绒先生即将搭乘夜风热气球前往龙族温泉疗养院！'],
        ['mailroom', 'huorong', 'happy', 'puff', '拜拜！以后冬天冷了给我写信，我给你们寄烤焦糖书签！'],
        ['dorm', 'nar', 'calm', '', '看着暖黄气球融进星夜，三人长松一口气。'],
        ['dorm', 'tu', 'happy', '', '任务完成——等等，我的袖口怎么真的多了一股焦糖味？']
      ]
    },
    {
      id: 11, unlock: 76, preview: false,
      title: '催眠曲、巨型巫师棋与加班费', sub: '三头犬禁忌走廊 → 地下棋盘密室', cover: 'chamber', coverChars: ['aman', 'hulu'],
      acts: [
        ['corridor', 'nar', 'calm', '', '多方线索拼齐了：活板门底下藏着一块传说中的“魔法小石”——据说能让泡面升级成大餐，还能给所有人批带薪假！'],
        ['corridor', 'tu', 'shock', '', '而且听说冷面披风客今晚就要下去偷它了！得赶在前面！'],
        ['corridor', 'hulu', 'grumpy', 'shake', '左头：又是你们！没有预约号一律不准——'],
        ['corridor', 'hulu', 'happy', '', '右头：您好，温馨提示，要让本犬睡着必须连续播放优美音乐，请问您带长笛了吗？'],
        ['corridor', 'tu', 'calm', '', '长笛没带……但我们带了更强的武器。阿慢，上！'],
        ['corridor', 'aman', 'sleepy', 'note', '（清了清嗓子，用平稳催眠的语调朗读）“实验前请先核对试剂批次，第二条，如遇异常请填写……”'],
        ['corridor', 'nar', 'calm', '', '不到十秒，呼噜王三个脑袋同时软绵绵趴在地板上，打起了二重奏呼噜。'],
        ['chamber', 'nar', 'calm', '', '三人顺着活板门滑下来，先掉进一丛越挣扎缠得越紧的弹性藤蔓。'],
        ['chamber', 'xiaogu', 'shock', 'shake', '越动越紧！救命，我快变成一只红壳粽子了！'],
        ['chamber', 'aman', 'sleepy', '', '唔……既然挣不开，那我干脆直接躺平睡一会儿……'],
        ['chamber', 'nar', 'spark', '', '话音未落，藤蔓觉得太无趣，嗖地松开，把三人稳稳放到了地上。'],
        ['chamber', 'tu', 'proud', '', '记入年度冷幽默手册：遇事别慌，有时放松真的比乱折腾有用。'],
        ['chamber', 'nar', 'calm', '', '往前走，大厅中央铺开一副巨型黑白大理石棋盘，石像兵们挡住了出口。'],
        ['chamber', 'tu', 'calm', '', '要过去，得赢下这局棋……等等，白马那个石像为什么在叹气？'],
        ['chamber', 'nar', 'calm', '', '白马石像嘟囔：“都半夜十二点了，连周末双倍加班费都没发，还要我们站这儿走马步……”'],
        ['chamber', 'xiaogu', 'happy', 'bounce', '嘿，要不我们答应替你们向校长申请周日调休一天？'],
        ['chamber', 'nar', 'spark', '', '黑白双方石像瞬间集体立正，整齐让出一条宽敞红毯大道：“各位贵宾请——记得写进会议纪要！”'],
        ['chamber', 'tu', 'calm', '', '最后一扇门后面，就是真正的魔镜密室了。'],
        ['chamber', 'aman', 'sleepy', '', '你们先进去吧，我在这儿帮石像们签个考勤表……']
      ]
    },
    {
      id: 12, unlock: 77, preview: false,
      title: '后脑勺上的反派与魔法小石', sub: '魔镜密室 → 浮烛大礼堂 → 公共休息室', cover: 'chamber', coverChars: ['tu', 'cloak'],
      acts: [
        ['chamber', 'nar', 'calm', '', '密室里只有静静发光的魔镜，以及一个背对着他们、头巾裹得歪歪扭扭的身影。'],
        ['chamber', 'cloak', 'grumpy', 'shake', '哼……我就知道会有爱管闲事的好学生追到这里。'],
        ['chamber', 'tu', 'calm', '', '等等，球赛上盯着我扫帚看的果然是你。话说你平时把头巾缠那么紧，不闷得慌吗？'],
        ['chamber', 'cloak', 'proud', '', '因为真正高明的反派——从来不止长一张脸！（唰地扯开头巾，露出后脑勺上一张喋喋不休的冷面孔）'],
        ['chamber', 'cloak', 'grumpy', '', '听着兔老大，只要把魔镜里的魔法小石交给我，我就让你加入黑暗组织——'],
        ['chamber', 'tu', 'calm', '', '先问三个问题：缴纳五险吗？有周末吗？开会超时给调休吗？'],
        ['chamber', 'cloak', 'shock', 'shake', '……都没有！而且每天凌晨三点还要听我发表霸业演讲！'],
        ['chamber', 'tu', 'grumpy', '', '那谢谢，我不办会员卡。'],
        ['chamber', 'nar', 'calm', '', '冷面披风客气得跺脚，把兔老大推到镜子前命令他看里面。'],
        ['chamber', 'nar', 'spark', '', '兔老大盯着镜子，脑海里只想着一件事：“我不要无限假期了，我只想把小石藏到最安全的地方！”'],
        ['chamber', 'tu', 'shock', '', '……嗯？裤兜怎么突然沉了一下，摸起来暖呼呼的？'],
        ['chamber', 'xiaogu', 'happy', 'bounce', '快！看我的终极秘密武器——特浓蒜香椒盐喷雾！！（唰地一挥）'],
        ['chamber', 'cloak', 'shock', 'shake', '啊！！大蒜！还有……那是什么？阿慢你举着屏幕照我干嘛？！'],
        ['chamber', 'aman', 'sleepy', '', '（举起手机屏）“提醒您：您的季度反派绩效报告已逾期三天，请尽快补交。”'],
        ['chamber', 'cloak', 'shock', 'puff', '不！！最可怕的不是魔法，是逾期提醒！！（连滚带爬化作一团烟溜出密室门）'],
        ['great_hall', 'nar', 'calm', '', '第二天是学期闭幕晚宴，大礼堂飘满了庆祝的彩带与浮烛。'],
        ['great_hall', 'maoshu', 'proud', 'bounce', '鉴于几位同学以非凡的礼貌、蒜粉和催眠朗读守住了小石——再给烛影院加一百分！'],
        ['great_hall', 'laoguo', 'calm', '', '（端起枸杞保温杯微微点头）顺便，你们把《安全表 7-B》填得非常端正。下学期继续保持。'],
        ['dorm', 'nar', 'calm', '', '最后回到暖融融的公共休息室，炉火噼啪作响，墙上挂起了全新的学院奖杯。'],
        ['dorm', 'tu', 'happy', 'spark', '好啦，第七季圆满收官！歇够了喝口温水，下一段冒险随时开场～']
      ]
    }
  ];

  /* ==================== 休息室萝卜币装扮商店 ==================== */
  var SHOP_ITEMS = [
    { id: 'scarf_gold',    cat: 'outfit', price: 1, name: '🧣 学院金纹围巾', desc: '给兔老大和阿慢系上学院风保暖围巾。' },
    { id: 'glasses_round', cat: 'outfit', price: 2, name: '👓 灰翎防裂新眼镜', desc: '换掉灰翎的蜘蛛网裂纹镜片，投信更准。' },
    { id: 'sleepmask',     cat: 'outfit', price: 2, name: '💤 云朵眼罩头饰', desc: '推在阿慢帽檐上的软绵绵午睡眼罩。' },
    { id: 'cape_star',     cat: 'outfit', price: 3, name: '🧥 星夜小披肩', desc: '兔老大的暗夜星光短披肩配暖金搭扣。' },
    { id: 'apron_chef',    cat: 'outfit', price: 3, name: '🍳 夜宵小围裙', desc: '给火绒或小咕换上值班护食小围裙。' },
    { id: 'crown_candle',  cat: 'outfit', price: 5, name: '👑 烛影小皇冠', desc: '稳稳顶在兔老大巫师帽尖上的迷你金冠。' },
    { id: 'decor_cushion', cat: 'decor',  price: 1, name: '🛋️ 暖绒坐垫组', desc: '铺在兔老大和阿慢脚边的厚软坐垫。' },
    { id: 'decor_snacks',  cat: 'decor',  price: 2, name: '🍪 板栗曲奇盘', desc: '摆在小矮桌茶壶旁，点开还能触发吃货彩蛋。' },
    { id: 'decor_plant',   cat: 'decor',  price: 2, name: '🪴 发光魔植小盆', desc: '放在壁炉架右侧，夜里会吐出微光孢子。' },
    { id: 'decor_clock',   cat: 'decor',  price: 3, name: '🕰️ 夜宵提醒挂钟', desc: '挂在圆窗和壁炉之间的复古小圆钟。' },
    { id: 'decor_books',   cat: 'decor',  price: 3, name: '📚 歪斜魔法书堆', desc: '整齐摞在右侧栖架下方的厚厚笔记本。' },
    { id: 'decor_trophy',  cat: 'decor',  price: 4, name: '🏆 烛影杯奖杯', desc: '摆在壁炉正中央的学院金杯。' },
    { id: 'decor_bunting', cat: 'decor',  price: 4, name: '🎏 星夜庆典彩旗', desc: '挂在蜡烛之间的星紫暖金三角彩旗。' },
    { id: 'decor_crystal', cat: 'decor',  price: 5, name: '🔮 占卜水晶球', desc: '壁炉架左侧会泛淡紫光的神秘水晶球。' },
    { id: 'decor_garland', cat: 'decor',  price: 5, name: '🎄 冬夜松枝花环', desc: '缠满暖黄小灯珠的壁炉边缘松枝装饰。' }
  ];

  function getShop() {
    var s = loadJson(K_SHOP, null);
    if (!s || !Array.isArray(s.owned)) s = { owned: [], equipped: {}, spent: 0 };
    if (!s.equipped) s.equipped = {};
    s.spent = parseInt(s.spent, 10) || 0;
    return s;
  }
  function saveShop(s) { saveJson(K_SHOP, s); }
  function isEquipped(shop, id) { return !!(shop.equipped && shop.equipped[id]); }

  /* ==================== 工具：读取累计天数 ==================== */
  function readDays(excludeEl) {
    var cached = parseInt(localStorage.getItem(K_DAYS) || '0', 10) || 0;
    try {
      var nodes = document.querySelectorAll('div, p, span');
      for (var i = 0; i < nodes.length; i++) {
        var n = nodes[i];
        if (excludeEl && excludeEl.contains(n)) continue;
        if (n.id === 's7-root' || (n.closest && n.closest('#s7-root,#s7-modal-mask'))) continue;
        if (n.children.length > 3) continue;
        var tx = (n.textContent || '').trim();
        if (tx.length > 60) continue;
        var m = tx.match(/累计\s*(\d+)\s*天/);
        if (m) {
          var val = parseInt(m[1], 10);
          if (!isNaN(val) && val >= 0) {
            if (val !== cached) localStorage.setItem(K_DAYS, String(val));
            return val;
          }
        }
      }
    } catch (e) {}
    return cached;
  }

  function isUnlocked(ep, days) { return !!ep.preview || days >= ep.unlock; }

  /* ==================== 弹窗容器 ==================== */
  var mask = document.createElement('div');
  mask.id = 's7-modal-mask';
  mask.className = 's7-mask';
  var modal = document.createElement('div');
  modal.className = 's7-modal';
  mask.appendChild(modal);
  document.body.appendChild(mask);
  mask.onclick = function (e) { if (e.target === mask) closeModal(); };
  function closeModal() { stopVoice(); mask.classList.remove('show'); modal.innerHTML = ''; }

  /* ==================== 剧场播放器 ==================== */
  function openEpisode(ep) {
    var idx = 0;
    var lastSpk = ep.coverChars[0] || 'tu';
    var rightSpk = ep.coverChars[1] || 'xiaogu';

    function draw() {
      var act = ep.acts[idx];
      var bg = act[0], who = act[1], mood = act[2], fx = act[3], text = act[4];
      if (who !== 'nar' && who !== lastSpk) { rightSpk = lastSpk; lastSpk = who; }
      var fxIcon = fx === 'spark' ? '✨' : fx === 'puff' ? '💨' : fx === 'note' ? '🎵' : fx === 'bounce' ? '❗' : fx === 'shake' ? '💦' : '';
      var pct = Math.round(((idx + 1) / ep.acts.length) * 100);

      modal.innerHTML = ''
        + '<div class="s7-m-hd">'
        + '  <div style="font-size:13.5px;font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">第' + ep.id + '话 ' + ep.title + '</div>'
        + '  <div style="display:flex;gap:6px;flex:0 0 auto;">'
        + '    <button type="button" id="s7-p-snd">' + (s7Sound ? '🔊 拟人声' : '🔇 静音') + '</button>'
        + '    <button type="button" id="s7-p-cls">关闭</button>'
        + '  </div>'
        + '</div>'
        + '<div class="s7-stage" id="s7-p-stage">'
        +    bgSvg(bg)
        + '  <div class="s7-loc-tag">📍 ' + (SCENE_NAME[bg] || bg) + '</div>'
        + '  <div class="s7-act-tag">' + (idx + 1) + ' / ' + ep.acts.length + ' 幕</div>'
        + '  <div class="s7-actors">'
        + (who === 'nar'
            ? '<div class="s7-actor center dim">' + charSvg(lastSpk, 'calm') + '</div>'
            : '<div class="s7-actor left talk ' + (fx ? 'fx-' + fx : '') + '">' + charSvg(who, mood) + '</div>'
              + (rightSpk && rightSpk !== who ? '<div class="s7-actor right dim">' + charSvg(rightSpk, 'calm') + '</div>' : ''))
        + (fxIcon ? '<div class="s7-fx-pop">' + fxIcon + '</div>' : '')
        + '  </div>'
        + '</div>'
        + '<div class="s7-dlg-box" id="s7-p-dlg">'
        + '  <div class="s7-spk" id="s7-p-spk">'
        +      (who === 'nar' ? '📜 旁白' : (CHARS[who] ? CHARS[who].name : who))
        +      (who !== 'nar' ? '<span class="s7-spk-rep">🔊 重听</span>' : '')
        + '  </div>'
        + '  <div class="s7-txt"></div>'
        + '</div>'
        + '<div class="s7-bar"><div style="width:' + pct + '%;"></div></div>'
        + '<div class="s7-ctrl">'
        + '  <button type="button" id="s7-p-prev"' + (idx === 0 ? ' disabled style="opacity:.45;"' : '') + '>‹ 上一幕</button>'
        + '  <button type="button" id="s7-p-room">🕯️ 休息室</button>'
        + '  <button type="button" class="pri" id="s7-p-next">' + (idx >= ep.acts.length - 1 ? '✅ 完结收起' : '下一幕 ›') + '</button>'
        + '</div>';

      modal.querySelector('.s7-txt').textContent = text;
      modal.querySelector('#s7-p-cls').onclick = closeModal;
      modal.querySelector('#s7-p-snd').onclick = function () {
        s7Sound = !s7Sound; syncSoundButtons();
        this.textContent = s7Sound ? '🔊 拟人声' : '🔇 静音';
        if (s7Sound) {
          playVoice(who, false, { text: text, mood: mood });
          toast('已开启可爱拟人声（跟随 iPhone 静音键）');
        } else {
          stopVoice();
        }
      };
      modal.querySelector('#s7-p-spk').onclick = function (e) {
        e.stopPropagation();
        playVoice(who, true, { text: text, mood: mood });
      };
      modal.querySelector('#s7-p-prev').onclick = function () {
        if (idx > 0) {
          idx--;
          var pa = ep.acts[idx];
          playVoice(pa[1], false, { text: pa[4], mood: pa[2] });
          draw();
        }
      };
      modal.querySelector('#s7-p-room').onclick = function () { stopVoice(); openCommonRoom(); };
      function nextAct() {
        if (idx >= ep.acts.length - 1) {
          stopVoice();
          var watched = loadJson(K_WATCH, {}); watched[ep.id] = true; saveJson(K_WATCH, watched);
          var w = getWallet();
          if (!w.epRewarded[ep.id]) {
            w.epRewarded[ep.id] = true;
            w.coins += 3;
            saveWallet(w);
            toast('🎉 看完第 ' + ep.id + ' 话 · 奖励 +3 萝卜币！');
          } else {
            toast('🎉 已重温第 ' + ep.id + ' 话《' + ep.title + '》');
          }
          closeModal(); renderS7();
        } else {
          idx++;
          var na = ep.acts[idx];
          playVoice(na[1], false, { text: na[4], mood: na[2] });
          draw();
        }
      }
      modal.querySelector('#s7-p-next').onclick = nextAct;
      modal.querySelector('#s7-p-stage').onclick = nextAct;
      modal.querySelector('#s7-p-dlg').onclick = nextAct;
    }

    draw(); mask.classList.add('show');
    playVoice(ep.acts[0][1], false, { text: ep.acts[0][4], mood: ep.acts[0][2] });
  }

  /* ==================== 附属互动场景：烛影公共休息室 + 独立萝卜币商店 ==================== */
  var ROOM_SKIES = {
    star:   { name: '星夜', fill: '#171d42', fx: '<circle cx="40" cy="54" r="1.8" fill="#fff"/><circle cx="72" cy="84" r="1.5" fill="#ffe6a5"/><circle cx="66" cy="56" r="9" fill="#ffe6a5"/><circle cx="44" cy="86" r="1.2" fill="#d9e8ff"/>' },
    snow:   { name: '飘雪', fill: '#2a3759', fx: '<circle cx="38" cy="54" r="2.2" fill="#fff"/><circle cx="64" cy="64" r="2" fill="#fff"/><circle cx="52" cy="84" r="2.2" fill="#fff"/><circle cx="74" cy="52" r="1.6" fill="#fff"/><circle cx="36" cy="78" r="1.8" fill="#fff"/>' },
    rain:   { name: '细雨', fill: '#1f2b42', fx: '<line x1="42" y1="44" x2="34" y2="64" stroke="#8fb8e6" stroke-width="1.6"/><line x1="66" y1="48" x2="58" y2="68" stroke="#8fb8e6" stroke-width="1.6"/><line x1="52" y1="70" x2="44" y2="90" stroke="#8fb8e6" stroke-width="1.6"/><line x1="74" y1="72" x2="66" y2="92" stroke="#8fb8e6" stroke-width="1.6"/>' },
    aurora: { name: '极光', fill: '#112238', fx: '<path d="M18,74 Q54,40 94,64" stroke="#66e8b5" stroke-width="11" opacity=".48" fill="none"/><path d="M18,58 Q58,32 94,54" stroke="#a68eff" stroke-width="8" opacity=".42" fill="none"/>' }
  };
  var ROOM_RUGS = {
    purple: { name: '星夜紫', floor: '#4c2c46', wall: '#31234a' },
    gold:   { name: '暖金褐', floor: '#5e3d2b', wall: '#3d2c36' },
    green:  { name: '墨林绿', floor: '#254a40', wall: '#1f333a' }
  };
  var ROOM_QUIPS = {
    fire: [
      '火绒打了个暖呼呼的嗝：“别靠太近，你刘海差点变成焦糖色。”',
      '壁炉噼啪响了两声，好像在帮你烘烤今天湿掉的好心情。',
      '小咕偷偷往炉边塞了颗板栗：“熟了我先替大家试毒。”'
    ],
    portrait: [
      '画里的帽叔睁开一只眼：“今晚要是早点睡觉，我破例不问你食堂炖什么。”',
      '老锅教授从隔壁画框探头：“休息室禁止大声打哈欠……算了，记你口头提醒一次。”',
      '画框轻哼：“你上次说的‘最后刷五分钟手机’，已经过去两刻钟了。”'
    ],
    tea: [
      '茶壶自己抖了抖壶盖，给你倒出一杯不打断音乐的温洋甘菊茶。',
      '阿慢端着杯子：“慢点喝……反正水也没急着变凉。”',
      '茶杯里浮着一片薄荷叶，看起来像个迷你救生圈。'
    ],
    snack: [
      '刚烤好的板栗还微微冒着热气，小咕已经在盯着最后一颗曲奇了。',
      '饼干罐上贴着纸条：“熬夜补水，别只顾着啃曲奇。”'
    ],
    owl: [
      '灰翎投下一张纸条：“今日学院通知——没有通知，记得喝水，咕。”',
      '灰翎推了推眼镜：“您订购的‘周五快点来’包裹已发出，预计按真实时间抵达。”',
      '灰翎打了个盹，信封刚好滑到了你的拖鞋边。'
    ],
    win: [
      '窗外风声很轻，正好适合关掉烦心事听两首歌。',
      '玻璃上结了一小圈雾气，兔老大偷偷画了副小眼镜上去。',
      '切换窗景时似乎有颗流星路过屋顶——虽然也可能只是小咕丢的按钮。'
    ]
  };

  function outfitOverlay(charId, shop) {
    var out = '';
    if (charId === 'tu') {
      if (isEquipped(shop, 'cape_star')) {
        out += '<path d="M22,70 Q48,82 74,70 L82,91 Q48,96 14,91 Z" fill="#2c225c" stroke="#e0bc6c" stroke-width="1.8"/>'
             + '<circle cx="48" cy="76" r="3.8" fill="#ffe184" stroke="#8a641b" stroke-width="1.2"/>'
             + '<circle cx="31" cy="82" r="1.4" fill="#ffe9a8"/><circle cx="65" cy="83" r="1.4" fill="#ffe9a8"/>';
      }
      if (isEquipped(shop, 'scarf_gold')) {
        out += '<path d="M30,68 Q48,78 66,68 L64,77 Q48,86 32,77 Z" fill="#c94646" stroke="#6e1e1e" stroke-width="1.5"/>'
             + '<path d="M34,71 Q48,79 62,71" stroke="#f6d272" stroke-width="2.1" fill="none"/>'
             + '<rect x="52" y="75" width="8" height="14" rx="2" fill="#c94646" stroke="#6e1e1e" stroke-width="1.3"/>'
             + '<line x1="53" y1="82" x2="59" y2="82" stroke="#f6d272" stroke-width="2"/>';
      }
      if (isEquipped(shop, 'crown_candle')) {
        out += '<polygon points="36,11 34,0 41,5 46,-3 51,5 58,0 56,11" fill="#ffd966" stroke="#8a5f14" stroke-width="1.6"/>'
             + '<circle cx="46" cy="7" r="1.6" fill="#d94f6e"/>';
      }
    } else if (charId === 'aman') {
      if (isEquipped(shop, 'scarf_gold')) {
        out += '<path d="M28,67 Q48,77 68,67 L66,76 Q48,85 30,76 Z" fill="#3f7399" stroke="#1d3c54" stroke-width="1.5"/>'
             + '<path d="M32,70 Q48,79 64,70" stroke="#f6d272" stroke-width="2.1" fill="none"/>';
      }
      if (isEquipped(shop, 'sleepmask')) {
        out += '<ellipse cx="40" cy="29" rx="10" ry="5.5" fill="#d9ecff" stroke="#527aa3" stroke-width="1.5"/>'
             + '<ellipse cx="56" cy="29" rx="10" ry="5.5" fill="#d9ecff" stroke="#527aa3" stroke-width="1.5"/>'
             + '<line x1="49" y1="29" x2="47" y2="29" stroke="#527aa3" stroke-width="1.6"/>';
      }
    } else if (charId === 'huiling') {
      if (isEquipped(shop, 'glasses_round')) {
        out += '<circle cx="37" cy="45" r="10.5" fill="rgba(166,245,232,.24)" stroke="#e0bc6c" stroke-width="2.6"/>'
             + '<circle cx="59" cy="45" r="10.5" fill="rgba(166,245,232,.24)" stroke="#e0bc6c" stroke-width="2.6"/>'
             + '<line x1="47.5" y1="45" x2="48.5" y2="45" stroke="#e0bc6c" stroke-width="2.4"/>'
             + '<path d="M31,40 L35,38" stroke="#fff" stroke-width="1.6" stroke-linecap="round"/>';
      }
    } else if (charId === 'huorong' || charId === 'xiaogu') {
      if (isEquipped(shop, 'apron_chef')) {
        out += '<path d="M34,64 L62,64 L65,83 Q48,87 31,83 Z" fill="#fff7e6" stroke="#c98e46" stroke-width="1.7"/>'
             + '<circle cx="48" cy="74" r="3.6" fill="#eb8a4b"/>';
      }
    }
    return out;
  }

  function openCommonRoom() {
    var room = loadJson(K_ROOM, { sky: 'star', rug: 'purple', candles: true, fire: true, pet: 'huorong' });
    var shop = getShop();
    var rTab = 'play';
    var msg = '轻点画面里的【壁炉】【画像】【茶壶】【窗户】【灰翎】试试触发彩蛋吧！';

    /* 每日首次进入休息室赠送 2 萝卜币 */
    var wInit = getWallet();
    var today = getTodayStr();
    if (wInit.lastVisit !== today) {
      wInit.lastVisit = today;
      wInit.coins += 2;
      saveWallet(wInit);
      toast('🕯️ 欢迎回暖炉厅 · 每日 +2 萝卜币！');
    }

    function draw() {
      var sk = ROOM_SKIES[room.sky] || ROOM_SKIES.star;
      var rg = ROOM_RUGS[room.rug] || ROOM_RUGS.purple;
      var wallet = getWallet();
      var avail = wallet.coins;
      var petId = room.pet === 'xiaogu' ? 'xiaogu' : 'huorong';

      var dBunting = isEquipped(shop, 'decor_bunting')
        ? '<path d="M96,14 Q176,34 254,14" stroke="#d8b46a" stroke-width="1.5" fill="none"/>'
          + '<polygon points="108,18 118,20 112,30" fill="#a88ee6"/>'
          + '<polygon points="134,22 144,23 138,34" fill="#f3d284"/>'
          + '<polygon points="160,24 170,24 165,35" fill="#e8879a"/>'
          + '<polygon points="190,24 200,23 195,34" fill="#63c5b2"/>'
          + '<polygon points="216,22 226,20 222,31" fill="#f3d284"/>'
        : '';
      var dClock = isEquipped(shop, 'decor_clock')
        ? '<g><circle cx="111" cy="64" r="12" fill="#f8f1df" stroke="#b8903c" stroke-width="2.4"/>'
          + '<line x1="111" y1="64" x2="111" y2="57" stroke="#3b2f4d" stroke-width="1.8" stroke-linecap="round"/>'
          + '<line x1="111" y1="64" x2="116" y2="66" stroke="#c94f4f" stroke-width="1.5" stroke-linecap="round"/>'
          + '<circle cx="111" cy="64" r="1.6" fill="#3b2f4d"/></g>'
        : '';
      var dGarland = isEquipped(shop, 'decor_garland')
        ? '<g><path d="M124,78 Q152,92 180,82 Q208,92 236,78" stroke="#356e4d" stroke-width="6" fill="none" stroke-linecap="round"/>'
          + '<circle cx="140" cy="84" r="2.2" fill="#ffe680"/><circle cx="164" cy="86" r="2.2" fill="#ff9e8a"/>'
          + '<circle cx="180" cy="82" r="2.5" fill="#ffe680"/><circle cx="198" cy="86" r="2.2" fill="#ff9e8a"/>'
          + '<circle cx="222" cy="83" r="2.2" fill="#ffe680"/></g>'
        : '';
      var dCrystal = isEquipped(shop, 'decor_crystal')
        ? '<g><rect x="143" y="69" width="14" height="5" rx="2" fill="#6b4e38"/>'
          + '<circle cx="150" cy="61" r="8.5" fill="rgba(182,158,255,.88)" stroke="#e6dcff" stroke-width="1.2"/>'
          + '<path d="M146,57 Q148,54 152,56" stroke="#fff" stroke-width="1.4" fill="none" stroke-linecap="round"/></g>'
        : '';
      var dTrophy = isEquipped(shop, 'decor_trophy')
        ? '<g><rect x="172" y="69" width="16" height="5" rx="1.5" fill="#5e412c"/>'
          + '<path d="M174,54 L186,54 L184,65 L176,65 Z" fill="#f3c85b" stroke="#8f6617" stroke-width="1.2"/>'
          + '<rect x="178" y="65" width="4" height="4" fill="#d9a441"/></g>'
        : '';
      var dPlant = isEquipped(shop, 'decor_plant')
        ? '<g><polygon points="205,65 219,65 217,74 207,74" fill="#b86c4b" stroke="#613320" stroke-width="1.2"/>'
          + '<path d="M212,65 Q204,54 207,48 Q214,55 212,65" fill="#5cc28e"/>'
          + '<path d="M212,65 Q220,53 217,47 Q210,55 212,65" fill="#46a374"/>'
          + '<circle cx="207" cy="48" r="2" fill="#e8ff9e"/><circle cx="217" cy="47" r="2" fill="#e8ff9e"/></g>'
        : '';
      var dCushion = isEquipped(shop, 'decor_cushion')
        ? '<g><ellipse cx="50" cy="191" rx="28" ry="8" fill="#a84a62" stroke="#592232" stroke-width="1.5"/>'
          + '<ellipse cx="246" cy="192" rx="28" ry="8" fill="#4b7b9e" stroke="#223e54" stroke-width="1.5"/></g>'
        : '';
      var dBooks = isEquipped(shop, 'decor_books')
        ? '<g><rect x="296" y="186" width="42" height="10" rx="2" fill="#8f4141" stroke="#3d1717" stroke-width="1.3"/>'
          + '<rect x="300" y="177" width="36" height="9" rx="2" fill="#3d6a8c" stroke="#183245" stroke-width="1.3"/>'
          + '<rect x="304" y="169" width="28" height="8" rx="2" fill="#d49e44" stroke="#5c4014" stroke-width="1.3"/></g>'
        : '';
      var dSnacks = isEquipped(shop, 'decor_snacks')
        ? '<g class="s7-hot" id="s7-h-snack">'
          + '<ellipse cx="196" cy="166" rx="10" ry="3.6" fill="#fff5df" stroke="#9e8254" stroke-width="1.2"/>'
          + '<circle cx="193" cy="164" r="3" fill="#c98542"/><circle cx="199" cy="164.5" r="2.8" fill="#9c5c33"/>'
          + '</g>'
        : '';

      var svg = '<svg viewBox="0 0 360 215">'
        + '<defs>'
        + '  <clipPath id="s7-win-clip"><circle cx="56" cy="72" r="31.5"/></clipPath>'
        + '  <clipPath id="s7-port-clip"><rect x="264" y="40" width="60" height="46" rx="3"/></clipPath>'
        + '</defs>'
        + '<rect width="360" height="215" fill="' + rg.wall + '"/>'
        + '<rect x="0" y="150" width="360" height="65" fill="' + rg.floor + '"/>'
        + '<rect x="0" y="147" width="360" height="5" fill="#261922" opacity=".45"/>'
        + '<ellipse cx="180" cy="186" rx="146" ry="22" fill="rgba(235,198,118,.18)" stroke="rgba(235,198,118,.35)" stroke-width="2"/>'
        + dBunting + dClock
        + '<g class="s7-hot" id="s7-h-win">'
        + '  <circle cx="56" cy="72" r="33" fill="' + sk.fill + '"/>'
        + '  <g clip-path="url(#s7-win-clip)">' + sk.fx + '</g>'
        + '  <circle cx="56" cy="72" r="33" fill="none" stroke="#c8a862" stroke-width="4"/>'
        + '  <line x1="56" y1="39" x2="56" y2="105" stroke="#c8a862" stroke-width="2.2"/>'
        + '  <line x1="23" y1="72" x2="89" y2="72" stroke="#c8a862" stroke-width="2.2"/>'
        + '</g>'
        + (room.candles ? '<g fill="#ffe89c"><rect x="112" y="18" width="4" height="15" rx="1"/><circle cx="114" cy="14" r="3.6"/><rect x="178" y="12" width="4" height="15" rx="1"/><circle cx="180" cy="8" r="3.6"/><rect x="240" y="20" width="4" height="15" rx="1"/><circle cx="242" cy="16" r="3.6"/></g>' : '')
        + '<g class="s7-hot" id="s7-h-port">'
        + '  <rect x="258" y="34" width="72" height="58" rx="6" fill="#2c2447" stroke="#cfa857" stroke-width="4"/>'
        + '  <g clip-path="url(#s7-port-clip)"><g transform="translate(272,43) scale(0.46)">' + charInner('maoshu', 'happy') + '</g></g>'
        + '</g>'
        + '<g class="s7-hot" id="s7-h-fire">'
        + '  <rect x="132" y="78" width="96" height="72" rx="5" fill="#5e4338" stroke="#2d1d17" stroke-width="3"/>'
        + '  <rect x="124" y="74" width="112" height="8" rx="3" fill="#6f4f42" stroke="#2d1d17" stroke-width="2"/>'
        + '  <path d="M152,150 L152,110 Q180,92 208,110 L208,150 Z" fill="#1c1311"/>'
        + (room.fire ? '<g class="s7-flame"><path d="M164,149 Q180,103 196,149 Z" fill="#ff8f3b"/><path d="M172,149 Q180,120 188,149 Z" fill="#ffe06b"/></g>' : '<circle cx="173" cy="140" r="4.5" fill="#703f38"/><circle cx="187" cy="142" r="4" fill="#5e3630"/>')
        + '</g>'
        + dGarland + dCrystal + dTrophy + dPlant + dCushion + dBooks
        + '<rect x="288" y="156" width="56" height="6" rx="2" fill="#7c5238" stroke="#362216" stroke-width="1.5"/>'
        + '<line x1="298" y1="162" x2="294" y2="170" stroke="#4f3323" stroke-width="2.5"/>'
        + '<line x1="334" y1="162" x2="338" y2="170" stroke="#4f3323" stroke-width="2.5"/>'
        + '<g class="s7-hot" id="s7-h-owl" transform="translate(289,108) scale(0.54)">' + charInner('huiling', 'calm') + outfitOverlay('huiling', shop) + '</g>'
        + '<g class="s7-hot" id="s7-h-tu" transform="translate(18,128) scale(0.68)">' + charInner('tu', 'happy') + outfitOverlay('tu', shop) + '</g>'
        + '<g class="s7-hot" id="s7-h-pet" transform="translate(90,144) scale(0.56)">' + charInner(petId, 'happy') + outfitOverlay(petId, shop) + '</g>'
        + '<g class="s7-hot" id="s7-h-tea">'
        + '  <rect x="152" y="170" width="56" height="24" rx="6" fill="#7c5238" stroke="#362216" stroke-width="2"/>'
        + '  <circle cx="171" cy="164" r="8.5" fill="#e8dff5" stroke="#5b4a7a" stroke-width="1.8"/>'
        + '  <path d="M163,163 Q156,158 158,166" stroke="#5b4a7a" stroke-width="1.8" fill="none"/>'
        + '</g>'
        + dSnacks
        + '<g class="s7-hot" id="s7-h-aman" transform="translate(216,134) scale(0.64)">' + charInner('aman', 'sleepy') + outfitOverlay('aman', shop) + '</g>'
        + '</svg>';

      var panelHtml = '';
      if (rTab === 'play') {
        panelHtml = ''
          + '<div class="s7-r-row"><span class="s7-r-lbl">窗景</span>'
          + Object.keys(ROOM_SKIES).map(function (k) {
              return '<button type="button" class="s7-r-chip' + (room.sky === k ? ' on' : '') + '" data-sky="' + k + '">' + ROOM_SKIES[k].name + '</button>';
            }).join('')
          + '</div>'
          + '<div class="s7-r-row"><span class="s7-r-lbl">地毯</span>'
          + Object.keys(ROOM_RUGS).map(function (k) {
              return '<button type="button" class="s7-r-chip' + (room.rug === k ? ' on' : '') + '" data-rug="' + k + '">' + ROOM_RUGS[k].name + '</button>';
            }).join('')
          + '</div>'
          + '<div class="s7-r-row"><span class="s7-r-lbl">布置</span>'
          + '  <button type="button" class="s7-r-chip' + (room.fire ? ' on' : '') + '" id="s7-t-fire">🔥 壁炉火势</button>'
          + '  <button type="button" class="s7-r-chip' + (room.candles ? ' on' : '') + '" id="s7-t-can">🕯️ 悬浮蜡烛</button>'
          + '  <button type="button" class="s7-r-chip' + (room.pet === 'huorong' ? ' on' : '') + '" id="s7-t-pet">' + (room.pet === 'huorong' ? '🐉 留火绒' : '🦀 留小咕') + '</button>'
          + '</div>';
      } else {
        function renderShopGroup(cat) {
          return SHOP_ITEMS.filter(function (it) { return it.cat === cat; }).map(function (it) {
            var owned = shop.owned.indexOf(it.id) >= 0;
            var eq = isEquipped(shop, it.id);
            var canBuy = avail >= it.price;
            var btnCls = eq ? 'eq' : (owned ? '' : ('buy' + (canBuy ? '' : ' poor')));
            var btnTxt = eq ? '✓ 使用中（点收起）' : (owned ? '点击装扮' : ('🥕 ' + it.price + ' 币购买'));
            return '<div class="s7-shop-item' + (eq ? ' eq' : '') + '">'
              + '<div><div class="s7-si-t">' + it.name + '</div><div class="s7-si-d">' + it.desc + '</div></div>'
              + '<button type="button" class="s7-si-btn ' + btnCls + '" data-buy="' + it.id + '">' + btnTxt + '</button>'
              + '</div>';
          }).join('');
        }
        panelHtml = ''
          + '<div class="s7-wallet">'
          + '  <div style="font-weight:800;">🥕 休息室钱包：<span style="font-size:14px;">' + avail + '</span> 币</div>'
          + '  <div style="font-size:11px;opacity:.78;">每日入场 +2 · 彩蛋每天前5次 +1 · 看剧每话 +3</div>'
          + '</div>'
          + '<div class="s7-shop-cat">🧥 角色服装（买后实时穿在人物身上）</div>'
          + '<div class="s7-shop-grid">' + renderShopGroup('outfit') + '</div>'
          + '<div class="s7-shop-cat">🛋️ 休息室装饰</div>'
          + '<div class="s7-shop-grid">' + renderShopGroup('decor') + '</div>';
      }

      modal.innerHTML = ''
        + '<div class="s7-m-hd">'
        + '  <div style="font-size:14px;font-weight:800;">🕯️ 烛影公共休息室（暖炉厅）</div>'
        + '  <div style="display:flex;gap:6px;">'
        + '    <button type="button" id="s7-r-snd">' + (s7Sound ? '🔊 拟人声' : '🔇 静音') + '</button>'
        + '    <button type="button" id="s7-r-cls">关闭</button>'
        + '  </div>'
        + '</div>'
        + '<div class="s7-room-wrap">'
        + '  <div class="s7-room-svg">' + svg + '</div>'
        + '  <div class="s7-room-msg" id="s7-r-msg"></div>'
        + '  <div class="s7-r-tabs">'
        + '    <button type="button" id="s7-rt-play" class="' + (rTab === 'play' ? 'on' : '') + '">🎨 场景与天气</button>'
        + '    <button type="button" id="s7-rt-shop" class="' + (rTab === 'shop' ? 'on' : '') + '">🥕 装扮商店（' + avail + '币）</button>'
        + '  </div>'
        +    panelHtml
        + '</div>';

      modal.querySelector('#s7-r-msg').textContent = msg;
      modal.querySelector('#s7-r-cls').onclick = closeModal;
      modal.querySelector('#s7-r-snd').onclick = function () {
        s7Sound = !s7Sound; syncSoundButtons();
        this.textContent = s7Sound ? '🔊 拟人声' : '🔇 静音';
        if (s7Sound) {
          playVoice('huorong', false, { text: '嗝！欢迎来到暖炉厅！', mood: 'happy' });
          toast('已开启可爱拟人声（跟随 iPhone 静音键）');
        } else {
          stopVoice();
        }
      };
      modal.querySelector('#s7-rt-play').onclick = function () { rTab = 'play'; draw(); };
      modal.querySelector('#s7-rt-shop').onclick = function () { rTab = 'shop'; draw(); };

      function rewardEgg() {
        var w = getWallet();
        var td = getTodayStr();
        if (w.eggDate !== td) { w.eggDate = td; w.eggCount = 0; }
        if (w.eggCount < 5) {
          w.eggCount += 1;
          w.coins += 1;
          saveWallet(w);
          return ' （彩蛋奖励 +1 萝卜币 · 今日 ' + w.eggCount + '/5）';
        }
        return '';
      }

      function pickQuip(cat, spk, mood) {
        var arr = ROOM_QUIPS[cat];
        msg = arr[Math.floor(Math.random() * arr.length)] + rewardEgg();
        playVoice(spk, false, { text: msg, mood: mood || 'happy' });
        draw();
      }
      modal.querySelector('#s7-h-fire').onclick = function () { pickQuip('fire', 'huorong', 'happy'); };
      modal.querySelector('#s7-h-pet').onclick = function () { pickQuip('fire', petId, 'happy'); };
      modal.querySelector('#s7-h-tu').onclick = function () {
        msg = '兔老大推了推眼镜：“今天的打卡也别忘啦，喝口温水慢慢来。”' + rewardEgg();
        playVoice('tu', false, { text: msg, mood: 'happy' }); draw();
      };
      modal.querySelector('#s7-h-aman').onclick = function () {
        msg = '阿慢打了个小哈欠：“休息室换新装潢的话……别吵醒我就行。”' + rewardEgg();
        playVoice('aman', false, { text: msg, mood: 'sleepy' }); draw();
      };
      modal.querySelector('#s7-h-port').onclick = function () { pickQuip('portrait', 'maoshu', 'calm'); };
      modal.querySelector('#s7-h-tea').onclick = function () { pickQuip('tea', 'aman', 'sleepy'); };
      modal.querySelector('#s7-h-owl').onclick = function () { pickQuip('owl', 'huiling', 'proud'); };
      var sn = modal.querySelector('#s7-h-snack');
      if (sn) sn.onclick = function () { pickQuip('snack', 'xiaogu', 'happy'); };
      modal.querySelector('#s7-h-win').onclick = function () {
        var ks = Object.keys(ROOM_SKIES);
        room.sky = ks[(ks.indexOf(room.sky) + 1) % ks.length];
        saveJson(K_ROOM, room); pickQuip('win', 'tu', 'calm');
      };

      if (rTab === 'play') {
        modal.querySelectorAll('[data-sky]').forEach(function (b) {
          b.onclick = function () { room.sky = b.dataset.sky; saveJson(K_ROOM, room); draw(); };
        });
        modal.querySelectorAll('[data-rug]').forEach(function (b) {
          b.onclick = function () { room.rug = b.dataset.rug; saveJson(K_ROOM, room); draw(); };
        });
        modal.querySelector('#s7-t-fire').onclick = function () { room.fire = !room.fire; saveJson(K_ROOM, room); draw(); };
        modal.querySelector('#s7-t-can').onclick = function () { room.candles = !room.candles; saveJson(K_ROOM, room); draw(); };
        modal.querySelector('#s7-t-pet').onclick = function () { room.pet = (room.pet === 'huorong' ? 'xiaogu' : 'huorong'); saveJson(K_ROOM, room); draw(); };
      } else {
        modal.querySelectorAll('[data-buy]').forEach(function (btn) {
          btn.onclick = function () {
            var id = btn.dataset.buy;
            var it = SHOP_ITEMS.filter(function (x) { return x.id === id; })[0];
            if (!it) return;
            var owned = shop.owned.indexOf(id) >= 0;
            if (owned) {
              shop.equipped[id] = !shop.equipped[id];
              saveShop(shop);
              msg = shop.equipped[id] ? ('已装扮上「' + it.name + '」！') : ('已收起「' + it.name + '」。');
              playVoice('tu', false, { text: msg, mood: 'happy' }); draw(); return;
            }
            var wBuy = getWallet();
            if (wBuy.coins < it.price) {
              toast('萝卜币还差 ' + (it.price - wBuy.coins) + ' 币，去看剧或点彩蛋攒币吧～');
              return;
            }
            wBuy.coins -= it.price;
            saveWallet(wBuy);
            shop.owned.push(id);
            shop.equipped[id] = true;
            saveShop(shop);
            msg = '购买成功！已自动为你布置「' + it.name + '」(-' + it.price + '币)';
            playVoice('buy'); toast('🎉 解锁 ' + it.name);
            draw();
          };
        });
      }
    }

    draw(); mask.classList.add('show');
  }

  /* ==================== 主视图渲染（第七季） ==================== */
  var s7Active = false;
  var hiddenSibs = [];
  var rootEl = document.createElement('div');
  rootEl.id = 's7-root';
  rootEl.style.display = 'none';

  function syncSoundButtons() {
    var b = document.getElementById('s7-main-snd');
    if (b) { b.classList.toggle('on', s7Sound); b.textContent = s7Sound ? '🔊 拟人声已开' : '🔇 默认静音'; }
  }

  function renderS7() {
    var days = readDays(rootEl);
    var watched = loadJson(K_WATCH, {});
    var unlockedCnt = EPISODES.filter(function (ep) { return isUnlocked(ep, days); }).length;
    var watchedCnt = EPISODES.filter(function (ep) { return !!watched[ep.id]; }).length;
    var nextDay = 67;
    for (var i = 1; i < EPISODES.length; i++) {
      if (days < EPISODES[i].unlock) { nextDay = EPISODES[i].unlock; break; }
    }
    var diffNext = Math.max(0, nextDay - days);
    var firstFullDiff = Math.max(0, 66 - days);
    var pct = Math.min(100, Math.round((days / 77) * 100));

    var charIds = ['huiling', 'laoguo', 'maoshu', 'hulu', 'huorong', 'tu', 'aman', 'xiaogu'];
    var charsHtml = charIds.map(function (id) {
      var c = CHARS[id];
      return '<button type="button" class="s7-c-pill" data-cid="' + id + '">'
        + '<span style="width:28px;height:28px;display:inline-block;flex:0 0 auto;">' + charSvg(id, id === 'aman' ? 'sleepy' : 'happy') + '</span>'
        + '<span>' + c.name + '</span>'
        + (c.isNew ? '<span class="s7-c-new">新</span>' : '')
        + '</button>';
    }).join('');

    var cardsHtml = EPISODES.map(function (ep) {
      var open = isUnlocked(ep, days);
      var done = !!watched[ep.id];
      var badgeCls = done ? 'done' : (ep.preview && days < ep.unlock ? 'try' : (open ? 'open' : 'lock'));
      var badgeTxt = done ? '已看' : (ep.preview && days < ep.unlock ? '试映' : (open ? '可看' : '🔒 ' + ep.unlock + '天'));
      var left = Math.max(0, ep.unlock - days);
      var subTxt = ep.preview && days < ep.unlock
        ? ('试映开放 · ' + ep.sub + ' · ' + ep.acts.length + '幕')
        : (open ? (ep.sub + ' · ' + ep.acts.length + '幕') : ('累计满 ' + ep.unlock + ' 天解锁（还差 ' + left + ' 天）'));

      var thumbActors = '<g transform="translate(52,68) scale(1.02)">' + charInner(ep.coverChars[0], 'happy') + '</g>'
        + '<g transform="translate(208,72) scale(0.96)">' + charInner(ep.coverChars[1], 'calm') + '</g>';

      return '<button type="button" class="s7-card' + (open ? '' : ' locked') + '" data-ep="' + ep.id + '">'
        + '<div class="s7-thumb">'
        +   bgSvg(ep.cover).replace('</svg>', thumbActors + '</svg>')
        + '  <span class="s7-badge ' + badgeCls + '">' + badgeTxt + '</span>'
        + '</div>'
        + '<div class="s7-c-body">'
        + '  <div class="s7-c-t">第' + ep.id + '话 ' + ep.title + '</div>'
        + '  <div class="s7-c-s">' + subTxt + '</div>'
        + '</div>'
        + '</button>';
    }).join('');

    rootEl.innerHTML = ''
      + '<div class="s7-banner">'
      + '  <div class="s7-b-top">'
      + '    <div class="s7-b-title">🪄 第七季 • 烛影学院篇（已解锁 ' + unlockedCnt + ' / 12 话 · 已看 ' + watchedCnt + ' 话）</div>'
      + '  </div>'
      + '  <div class="s7-b-sub">'
      +      (days >= 77
              ? '累计 ' + days + ' 天 · 全部 12 话已解锁 · 轻点下方头像可试听各角色拟人声'
              : (days < 66
                  ? '累计 ' + days + ' 天 · 第 1 话可试映；满 66 天正式连更（还差 ' + firstFullDiff + ' 天）· 轻点头像试听拟人声'
                  : '累计 ' + days + ' 天 · 连更中！下一话满 ' + nextDay + ' 天解锁（还差 ' + diffNext + ' 天）· 轻点头像试听拟人声'))
      + '  </div>'
      + '  <div class="s7-prog"><div style="width:' + pct + '%;"></div></div>'
      + '  <div class="s7-b-acts">'
      + '    <button type="button" class="s7-room-btn" id="s7-enter-room">🕯️ 进入公共休息室（装饰与商店）</button>'
      + '    <button type="button" class="s7-snd-btn' + (s7Sound ? ' on' : '') + '" id="s7-main-snd">' + (s7Sound ? '🔊 拟人声已开' : '🔇 默认静音') + '</button>'
      + '  </div>'
      + '</div>'
      + '<div class="s7-chars">' + charsHtml + '</div>'
      + '<div class="s7-grid">' + cardsHtml + '</div>';

    rootEl.querySelector('#s7-enter-room').onclick = openCommonRoom;
    rootEl.querySelector('#s7-main-snd').onclick = function () {
      s7Sound = !s7Sound; syncSoundButtons();
      if (s7Sound) {
        playVoice('tu', false, { text: '你好呀，拟人声已经打开啦！', mood: 'happy' });
        toast('已开拟人声（跟随 iPhone 静音键，不打断听歌）');
      } else {
        stopVoice();
      }
    };
    rootEl.querySelectorAll('.s7-c-pill').forEach(function (btn) {
      btn.onclick = function () {
        var cid = btn.dataset.cid;
        playVoice(cid, true, { preview: true, mood: cid === 'aman' ? 'sleepy' : (cid === 'laoguo' ? 'grumpy' : 'happy') });
        toast(CHARS[cid].name + '：' + CHARS[cid].bio);
      };
    });
    rootEl.querySelectorAll('.s7-card').forEach(function (card) {
      card.onclick = function () {
        var id = parseInt(card.dataset.ep, 10);
        var ep = EPISODES.filter(function (x) { return x.id === id; })[0];
        if (!ep) return;
        if (!isUnlocked(ep, days)) {
          toast('还差 ' + (ep.unlock - days) + ' 天解锁第 ' + ep.id + ' 话（满 ' + ep.unlock + ' 天开放）');
          return;
        }
        openEpisode(ep);
      };
    });
  }

  /* ==================== 自动挂载到第六季标签旁 ==================== */
  function findSeason6Tab() {
    var els = document.querySelectorAll('button, a, div, span');
    for (var i = 0; i < els.length; i++) {
      var n = els[i];
      if (n.id === 's7-tab-btn' || (n.closest && n.closest('#s7-root,#s7-modal-mask'))) continue;
      if (n.children.length > 2) continue;
      var t = (n.textContent || '').replace(/\s+/g, '');
      if (t.indexOf('第六季') >= 0 && t.indexOf('听风') >= 0 && t.length <= 16) return n;
    }
    return null;
  }

  function findHostAfter(tabBar) {
    var node = tabBar, host = tabBar.parentElement;
    for (var up = 0; up < 3 && host && host !== document.body; up++) {
      if (node.nextElementSibling) return { host: host, anchor: node };
      node = host; host = host.parentElement;
    }
    return { host: tabBar.parentElement, anchor: tabBar };
  }

  function clearHidden() {
    hiddenSibs.forEach(function (el) { el.classList.remove('s7-hide-native'); });
    hiddenSibs = [];
  }

  function deactivateS7(tabBar) {
    s7Active = false; stopVoice(); clearHidden(); rootEl.style.display = 'none';
    var btn = document.getElementById('s7-tab-btn'); if (btn) btn.classList.remove('s7-on');
    if (tabBar) Array.prototype.forEach.call(tabBar.children, function (ch) { ch.classList.remove('s7-muted-tab'); });
  }

  function activateS7(tabBar, btn) {
    readDays(rootEl);
    var loc = findHostAfter(tabBar); if (!loc.host) return;
    clearHidden();
    var cur = loc.anchor.nextElementSibling;
    while (cur) {
      var next = cur.nextElementSibling;
      if (cur !== rootEl && cur.tagName !== 'SCRIPT' && cur.tagName !== 'STYLE' && cur.tagName !== 'NAV') {
        var cs = window.getComputedStyle(cur);
        var cls = String(cur.className || '');
        if (cs.position !== 'fixed' && cs.position !== 'sticky' && !/bottom-?nav|tab-?bar/i.test(cls)) {
          cur.classList.add('s7-hide-native'); hiddenSibs.push(cur);
        }
      }
      cur = next;
    }
    if (rootEl.parentElement !== loc.host) loc.host.insertBefore(rootEl, loc.anchor.nextElementSibling);
    Array.prototype.forEach.call(tabBar.children, function (ch) { if (ch !== btn) ch.classList.add('s7-muted-tab'); });
    btn.classList.add('s7-on');
    s7Active = true; rootEl.style.display = 'block'; renderS7();
    try { btn.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' }); } catch (e) {}
  }

  function mount() {
    var s6 = findSeason6Tab();
    if (!s6 || !s6.parentElement) return;
    var tabBar = s6.parentElement;
    if (document.getElementById('s7-tab-btn')) {
      if (s7Active && rootEl.style.display !== 'block') rootEl.style.display = 'block';
      return;
    }
    var btn = document.createElement('button');
    btn.type = 'button'; btn.id = 's7-tab-btn'; btn.textContent = '🪄 第七季 • 烛影篇';
    if (s6.nextSibling) tabBar.insertBefore(btn, s6.nextSibling);
    else tabBar.appendChild(btn);
    btn.onclick = function (e) { e.stopPropagation(); activateS7(tabBar, btn); };
    if (!tabBar.dataset.s7Bound) {
      tabBar.dataset.s7Bound = '1';
      tabBar.addEventListener('click', function (e) {
        if (e.target && (e.target.id === 's7-tab-btn' || (e.target.closest && e.target.closest('#s7-tab-btn')))) return;
        if (s7Active) deactivateS7(tabBar);
      }, true);
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount);
  else mount();
  setInterval(mount, 1200);
})();
