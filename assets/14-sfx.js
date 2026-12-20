










(function (global) {
  'use strict';

  var ctx = null, noiseBuf = null, master = null;
  var enabled = true, ready = false;

  function ensure() {
    if (ctx) {
      if (ctx.state === 'suspended') { try { ctx.resume(); } catch (e) { } }
      return true;
    }
    var AC = global.AudioContext || global.webkitAudioContext;
    if (!AC) return false;
    try {
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.5;
      master.connect(ctx.destination);
      var len = Math.floor(ctx.sampleRate * 0.4);
      noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
      var d = noiseBuf.getChannelData(0);
      for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      ready = true;
    } catch (e) { ctx = null; return false; }
    return true;
  }

   
  function matOf(id) {
    var s = String(id || '').replace(/^minecraft:/, '');
    if (/wool|carpet|leather|cloth/.test(s)) return { f: 320, q: 1.2, g: 0.55, n: 'soft' };
    if (/glass|pane|ice|amethyst/.test(s)) return { f: 2400, q: 2.4, g: 0.50, n: 'glass' };
    if (/sand|gravel|soul_sand|powder/.test(s)) return { f: 900, q: 0.8, g: 0.65, n: 'sand' };
    if (/snow/.test(s)) return { f: 700, q: 0.9, g: 0.45, n: 'snow' };
    if (/log|wood|plank|fence|door|trapdoor|stairs|slab|bookshelf|barrel|chest|bamboo/.test(s))
      return { f: 620, q: 1.1, g: 0.60, n: 'wood' };
    if (/iron|gold|copper|anvil|rail|chain|netherite|bell/.test(s))
      return { f: 1700, q: 2.0, g: 0.45, n: 'metal' };
    if (/grass|leaves|dirt|moss|vine|fern|flower|sapling|azalea/.test(s))
      return { f: 520, q: 0.7, g: 0.42, n: 'grass' };
    return { f: 1150, q: 1.0, g: 0.60, n: 'stone' };
  }

  function noiseBurst(t, dur, freq, q, gain, type) {
    var src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    src.playbackRate.value = 1;
    var flt = ctx.createBiquadFilter();
    flt.type = type || 'bandpass';
    flt.frequency.value = freq;
    flt.Q.value = q;
    var g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(flt); flt.connect(g); g.connect(master);
    src.start(t); src.stop(t + dur + 0.02);
  }

  function tone(t, f0, f1, dur, gain, type) {
    var o = ctx.createOscillator();
    var g = ctx.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(master);
    o.start(t); o.stop(t + dur + 0.02);
  }

  var lastStep = 0;
  function play(kind, id) {
    if (!enabled) return;
    if (!ctx && !ensure()) return;
    if (!ctx || ctx.state !== 'running') {
      if (ctx && ctx.state === 'suspended') { try { ctx.resume(); } catch (e) { } }
      if (!ctx) return;
    }
    var now = ctx.currentTime + 0.001;
    var m = matOf(id);

    if (kind === 'step') {
       
      if (now - lastStep < 0.12) return;
      lastStep = now;
      noiseBurst(now, 0.075, m.f * (0.9 + Math.random() * 0.25), m.q, 0.10 * m.g, 'bandpass');
    } else if (kind === 'break') {
      noiseBurst(now, 0.16, m.f, m.q, 0.26 * m.g, 'bandpass');
      noiseBurst(now + 0.02, 0.1, m.f * 0.55, 0.8, 0.16 * m.g, 'lowpass');
      if (m.n === 'stone' || m.n === 'metal') tone(now, 180, 90, 0.12, 0.10, 'triangle');
      if (m.n === 'glass') noiseBurst(now + 0.01, 0.22, 3200, 3.5, 0.10, 'highpass');
    } else if (kind === 'place') {
      noiseBurst(now, 0.09, m.f * 1.05, m.q * 1.2, 0.20 * m.g, 'bandpass');
      tone(now, 150, 110, 0.07, 0.05, 'sine');
    } else if (kind === 'click') {
      tone(now, 900, 700, 0.035, 0.05, 'square');
    } else if (kind === 'pick') {
      tone(now, 700, 1200, 0.05, 0.05, 'sine');
    } else if (kind === 'open') {
      noiseBurst(now, 0.12, 1400, 1.2, 0.08, 'bandpass');
    } else if (kind === 'land') {
      noiseBurst(now, 0.1, 300, 0.9, 0.12, 'lowpass');
    } else if (kind === 'explode') {
      noiseBurst(now, 0.5, 220, 0.6, 0.55, 'lowpass');
      noiseBurst(now + 0.01, 0.28, 1400, 1.1, 0.30, 'bandpass');
      tone(now, 110, 45, 0.45, 0.22, 'triangle');
    }
  }

   
  function unlock() {
    ensure();
    if (ctx && ctx.state === 'suspended') { try { ctx.resume(); } catch (e) { } }
  }
  ['pointerdown', 'keydown', 'touchstart'].forEach(function (t) {
    global.addEventListener(t, unlock, { once: true, passive: true });
  });

  global.LiteSfx = {
    init: ensure, play: play,
    unlock: unlock,
    setEnabled: function (v) { enabled = !!v; },
    enabled: function () { return enabled; },
    state: function () { return { ready: !!ready, running: !!(ctx && ctx.state === 'running'), enabled: enabled }; }
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
