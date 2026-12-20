










(function (global) {
  'use strict';

  var STORE = 'lite-touch-keys-v2';
  var SIZE_STEPS = [40, 46, 52, 60, 68, 78, 90];

  




  var BASE = {
    wasd: { x: 13, y: 26, s: 52 },       
    act: { x: 91, y: 24, s: 68 }         
  };

  var DEF = [
    { id: 'w', code: 'KeyW', label: 'W', s: 52, grp: 'wasd', gx: 0, gy: 1 },
    { id: 'a', code: 'KeyA', label: 'A', s: 52, grp: 'wasd', gx: -1, gy: 0 },
    { id: 's', code: 'KeyS', label: 'S', s: 52, grp: 'wasd', gx: 0, gy: -1 },
    { id: 'd', code: 'KeyD', label: 'D', s: 52, grp: 'wasd', gx: 1, gy: 0 },

    { id: 'lmb', code: '!mine', label: '挖', s: 68, grp: 'act', ox: 0, oy: 0, hot: 1 },
    { id: 'rmb', code: '!place', label: '放', s: 58, grp: 'act', ox: -0.98, oy: 0.74 },
    { id: 'mmb', code: '!pick', label: '取', s: 46, grp: 'act', ox: -2.02, oy: 0.30 },

    { id: 'space', code: 'Space', label: '跳', s: 62, grp: 'act', ox: 0, oy: 1.18 },
    { id: 'shift', code: 'ShiftLeft', label: '潜', s: 52, grp: 'act', ox: -1.02, oy: 1.62 },
    { id: 'ctrl', code: 'ControlLeft', label: '冲', s: 46, grp: 'act', ox: -2.08, oy: 1.16 },

    { id: 'e', code: 'KeyE', label: '背包', x: 93, y: 17, s: 50, a: 't' },
    { id: 'esc', code: '!exit', label: '退出', x: 93, y: 3, s: 44, a: 't' }
  ];

  var st = {
    on: false, edit: false, keys: {},
    layer: null, bar: null, btn: null, cfg: null, holdTimers: {}
  };

  function $(id) { return document.getElementById(id); }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }

   
  function load() {
    var saved = null;
    try { saved = JSON.parse(localStorage.getItem(STORE) || 'null'); } catch (e) { }
    var base = clone(DEF);
    if (saved && saved.length) {
      base.forEach(function (k) {
        var s = null;
        for (var i = 0; i < saved.length; i++) if (saved[i].id === k.id) { s = saved[i]; break; }
        if (!s) return;
        k.s = s.s || k.s;
        if (s.mv) { k.mv = true; k.x = s.x; k.y = s.y; k.a = s.a || 'b'; }
      });
    }
    st.cfg = base;
    return base;
  }
  function save() {
    try {
      localStorage.setItem(STORE, JSON.stringify(st.cfg.map(function (k) {
        var o = { id: k.id, s: k.s };
        if (k.mv) { o.mv = 1; o.x = +(+k.x).toFixed(2); o.y = +(+k.y).toFixed(2); o.a = k.a || 'b'; }
        return o;
      })));
    } catch (e) { }
  }

   
  function down(code) {
    if (code === '!mine') {
      if (global.LiteCreative) global.LiteCreative.mine();
      return;
    }
    if (code === '!place') {
      if (global.LiteCreative) global.LiteCreative.place();
      return;
    }
    if (code === '!pick') {
      if (global.LiteCreative) global.LiteCreative.pickCenter();
      return;
    }
    if (code === '!exit') {
      if (global.LiteCreative) global.LiteCreative.exit();
      return;
    }
    if (global.LiteFreecam) global.LiteFreecam.key(code, true);
    st.keys[code] = true;
  }
  function up(code) {
    if (code.charAt(0) === '!') {
      stopRepeat(code);
      return;
    }
    if (global.LiteFreecam) global.LiteFreecam.key(code, false);
    st.keys[code] = false;
  }
  function stopRepeat(code) {
    var t = st.holdTimers[code];
    if (t) { clearInterval(t); st.holdTimers[code] = 0; }
  }
   
  function startRepeat(code) {
    if (code !== '!mine' && code !== '!place') return;
    stopRepeat(code);
    st.holdTimers[code] = setInterval(function () { down(code); }, 210);
  }
  function releaseAll() {
    Object.keys(st.keys).forEach(function (c) {
      if (st.keys[c] && global.LiteFreecam) global.LiteFreecam.key(c, false);
    });
    st.keys = {};
    Object.keys(st.holdTimers).forEach(stopRepeat);
  }

   
   
  function scaleOf() {
    var w = innerWidth, h = innerHeight, m = Math.min(w, h);
    var s = m / 400;
    if (w < h) s *= 0.86;                  
    return Math.max(0.72, Math.min(1.12, s));
  }
  function sizeOf(k) { return Math.round(k.s * scaleOf()); }

  


  function posOf(k, sz) {
    var W = innerWidth, H = innerHeight;
    if (k.mv) return { x: k.x, y: k.y, a: k.a || 'b' };
    if (k.grp === 'wasd') {
      var bs = Math.round(BASE.wasd.s * scaleOf());
      var step = bs + 2;                        
       
      var bx = (W < H) ? 20 : BASE.wasd.x;
      return {
        x: bx + k.gx * step / W * 100,
        y: BASE.wasd.y + k.gy * step / H * 100,
        a: 'b'
      };
    }
    if (k.grp === 'act') {
      var ab = Math.round(BASE.act.s * scaleOf());
      return {
        x: BASE.act.x + k.ox * ab / W * 100,
        y: BASE.act.y + k.oy * ab / H * 100,
        a: 'b'
      };
    }
    return { x: k.x, y: k.y, a: k.a || 't' };
  }

  function place(el, k) {
    var W = innerWidth, H = innerHeight, sz = sizeOf(k);
    var p = posOf(k, sz);
     
    var hw = sz / 2 / W * 100, hh = sz / 2 / H * 100;
    var x = Math.max(hw, Math.min(100 - hw, p.x));
    var y = Math.max(hh, Math.min(100 - hh, p.y));
    el.style.left = x + '%';
    if (p.a === 't') { el.style.top = y + '%'; el.style.bottom = 'auto'; }
    else { el.style.bottom = y + '%'; el.style.top = 'auto'; }
    el.style.width = sz + 'px';
    el.style.height = sz + 'px';
    el.style.fontSize = Math.max(10, Math.round(sz * 0.30)) + 'px';
    try { el.style.setProperty('border-radius', Math.round(sz * 0.26) + 'px', 'important'); }
    catch (_) { el.style.borderRadius = Math.round(sz * 0.26) + 'px'; }
  }

  function ensure() {
    if (st.layer) return st.layer;
    var host = $('fcOverlay') || document.body;
    var layer = document.createElement('div');
    layer.id = 'tkLayer';
    layer.className = 'hidden';
    host.appendChild(layer);
    st.layer = layer;

    load().forEach(function (k) {
      var el = document.createElement('div');
      el.className = 'tk' + (k.hot ? ' hot' : '');
      el.dataset.id = k.id;
      el.textContent = k.label;
      el.style.width = el.style.height = k.s + 'px';
      place(el, k);
      layer.appendChild(el);
      bindKey(el, k);
    });

     
    var bar = document.createElement('div');
    bar.id = 'tkBar';
    bar.className = 'hidden';
    bar.innerHTML = '<span>拖动改位置 · 双击改大小</span>' +
      '<button data-tk="reset">重置</button>' +
      '<button data-tk="done" class="primary">完成</button>';
    document.body.appendChild(bar);
    st.bar = bar;
    bar.addEventListener('click', function (e) {
      var b = e.target.closest('[data-tk]');
      if (!b) return;
      if (b.dataset.tk === 'reset') { resetLayout(); }
      else { setEdit(false); }
    });

    return layer;
  }

  function bindKey(el, k) {
    var holdId = null, moved = false, moved2 = 0, down0 = null;
    el.addEventListener('pointerdown', function (e) {
      e.preventDefault(); e.stopPropagation();
      if (st.edit) {
        holdId = e.pointerId; moved = false; moved2 = 0;
        down0 = { x: e.clientX, y: e.clientY };
        el.classList.add('drag');
        try { el.setPointerCapture(e.pointerId); } catch (_) { }
        return;
      }
      el.classList.add('on');
      down(k.code);
      startRepeat(k.code);
      try { el.setPointerCapture(e.pointerId); } catch (_) { }
    }, { passive: false });

    el.addEventListener('pointermove', function (e) {
      if (!st.edit || e.pointerId !== holdId) return;
      e.preventDefault(); e.stopPropagation();
      var dx = e.clientX - down0.x, dy = e.clientY - down0.y;
      if (Math.abs(dx) + Math.abs(dy) > 2) moved = true;
      if (!moved) return;
      k.mv = true;
      var W = innerWidth, H = innerHeight, sz = sizeOf(k);
      var hw = sz / 2 / W * 100 + 0.4, hh = sz / 2 / H * 100 + 0.4;
      if (k.a === 't') k.y = Math.max(hh, Math.min(100 - hh, e.clientY / H * 100));
      else k.y = Math.max(hh, Math.min(100 - hh, (H - e.clientY) / H * 100));
      k.x = Math.max(hw, Math.min(100 - hw, e.clientX / W * 100));
      place(el, k);
    }, { passive: false });

    function end(e) {
      if (st.edit) {
        if (e.pointerId === holdId) {
          holdId = null;
          el.classList.remove('drag');
          if (moved) save();
        }
        return;
      }
      el.classList.remove('on');
      up(k.code);
    }
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
    el.addEventListener('lostpointercapture', end);

     
    el.addEventListener('dblclick', function (e) {
      if (!st.edit) return;
      e.preventDefault(); e.stopPropagation();
      var i = SIZE_STEPS.indexOf(k.s);
      k.s = SIZE_STEPS[(i + 1) % SIZE_STEPS.length];
      place(el, k);
      save();
    });
  }

  function resetLayout() {
    var d = clone(DEF);
    st.cfg.forEach(function (k) {
      for (var i = 0; i < d.length; i++) if (d[i].id === k.id) {
        k.s = d[i].s; k.mv = false; k.x = d[i].x; k.y = d[i].y; k.a = d[i].a; break;
      }
      var el = st.layer.querySelector('[data-id="' + k.id + '"]');
      if (el) place(el, k);
    });
    save();
    if (global.MCApp && MCApp.toast) MCApp.toast('键位已恢复默认', 'ok');
  }

  function setEdit(v) {
    st.edit = !!v;
    ensure();
    st.layer.classList.toggle('edit', st.edit);
     
    var ks = st.layer.querySelectorAll('.tk');
    for (var i = 0; i < ks.length; i++) ks[i].classList.toggle('edit', st.edit);
    st.bar.classList.toggle('hidden', !st.edit);
     
    releaseAll();
    if (st.btn) st.btn.classList.toggle('on', st.edit);
    var hint = $('tkHint');
    if (hint) hint.classList.toggle('hidden', !st.edit);
  }

  function show(on) {
    ensure();
    st.on = !!on;
    st.layer.classList.toggle('hidden', !st.on);
    if (!st.on) { setEdit(false); releaseAll(); }
    else if (st.btn) st.btn.classList.remove('hidden');
  }

   
  function sync() {
    var touch = ('ontouchstart' in window) || navigator.maxTouchPoints > 0;
    var cr = !!(global.LiteCreative && global.LiteCreative.state && global.LiteCreative.state().on);
    var fc = !!(global.LiteFreecam && global.LiteFreecam.state && global.LiteFreecam.state().on);
    var on = touch && cr && fc;
    show(on);
    document.body.classList.toggle('tk-on', on);
    if (st.btn) st.btn.classList.toggle('hidden', !on);
    var ov = $('fcOverlay');
    if (ov) ov.classList.toggle('tkeys', on);
  }

  function init() {
    ensure();
     
    var hud = $('crHudBar');
    if (hud) {
      var b = document.createElement('button');
      b.id = 'tkEditBtn';
      b.className = 'tkbtn hidden';
      b.type = 'button';
      b.textContent = '键位';
      b.title = '编辑屏幕按键布局';
      b.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
      b.addEventListener('click', function (e) {
        e.preventDefault(); e.stopPropagation();
        setEdit(!st.edit);
      });
      hud.appendChild(b);
      st.btn = b;
    }
     
    global.addEventListener('resize', function () {
      if (!st.layer) return;
      st.cfg.forEach(function (k) {
        var el = st.layer.querySelector('[data-id="' + k.id + '"]');
        if (el) place(el, k);
      });
    });
    global.addEventListener('orientationchange', function () {
      setTimeout(function () { if (st.layer) st.cfg.forEach(function (k) {
        var el = st.layer.querySelector('[data-id="' + k.id + '"]');
        if (el) place(el, k);
      }); }, 260);
    });
     
    var t = setInterval(function () {
      var cr = !!(global.LiteCreative && global.LiteCreative.state && global.LiteCreative.state().on);
      if (cr !== st.on) sync();
    }, 600);
    st._timer = t;
  }

  global.LiteTouch = {
    init: init, sync: sync, show: show,
    edit: setEdit, reset: resetLayout,
    keys: function () { return Object.assign({}, st.keys); },
    state: function () { return { on: st.on, edit: st.edit }; }
  };

  if (document.readyState === 'loading')
    document.addEventListener('DOMContentLoaded', init);
  else init();
})(typeof globalThis !== 'undefined' ? globalThis : this);
