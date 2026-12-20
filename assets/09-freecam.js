















(function (global) {
  'use strict';

  var R = null, canvas = null;
  var SENS = 0.0022;           
  var TOUCH_SENS = 0.005;      
  var D = 1.0;                 
  var MAX_SPEED = 44;          
  var PITCH_LIMIT = 1.5;

  



  var accX = 0, accY = 0;

  var st = {
    on: false, pos: [0, 0, 0], yaw: 0, pitch: 0,
    speed: 8, keys: {}, joy: { x: 0, y: 0 }, joyUp: 0,
    locked: false, saved: null, raf: 0, last: 0,
    dragging: false, lastX: 0, lastY: 0,
    touch: false, uiOpen: false, lastSpace: 0,
    

    sprintToggle: false, lastW: 0, hudOff: false, debug: false
  };

  function $(id) { return document.getElementById(id); }
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }

   
  function forward() {
    var cp = Math.cos(st.pitch), sp = Math.sin(st.pitch);
    return [cp * Math.sin(st.yaw), sp, -cp * Math.cos(st.yaw)];
  }
  function rightVec() { return [Math.cos(st.yaw), 0, Math.sin(st.yaw)]; }

  


  function apply(draw) {
    var f = forward();
    R.pitch = -st.pitch;
    R.yaw = -st.yaw;
    R.dist = D;
    R.target = [st.pos[0] + D * f[0], st.pos[1] + D * f[1], st.pos[2] + D * f[2]];
    if (draw) R.draw();
    updateHud();
  }

   
  function toast(msg) {
    var t = $('toast');
    if (!t) return;
    t.textContent = msg; t.className = 'glass on ok';
    clearTimeout(t._t);
    t._t = setTimeout(function () { t.className = 'glass ok'; }, 2600);
  }
   
  function setButtons(active) {
    ['freecamBtn', 'freecamBtnMobile'].forEach(function (id) {
      var b = $(id); if (!b) return;
      b.textContent = active ? '退出自由视角' : '自由视角';
      b.classList.toggle('on', active);
    });
  }
  var hudLast = '';
  function updateHud() {
    var h = $('fcHud'); if (!h) return;
    var spd = st.speed.toFixed(1);
    var txt;
    if (global.LiteCreative && global.LiteCreative.state().on) {
      var cs = global.LiteCreative.state();
      var p = global.LitePlayer && global.LitePlayer.state ? global.LitePlayer.state() : null;
      txt = '创造模式 · ' + (p && p.fly ? '飞行' : '行走') +
            ' · 手持 ' + (global.LiteInv ? global.LiteInv.zh(cs.hand || '') : (cs.hot[cs.hotIndex] || '空')) +
            (p && p.fly ? ' · ' + spd + ' 格/秒' : '');
    } else {
      txt = '旁观者 · ' + spd + ' 格/秒' +
            ((st.keys.ControlLeft || st.keys.ControlRight || st.sprintToggle) ? '（加速 ×2）' : '');
    }
    if (txt === hudLast) return;       
    hudLast = txt; h.textContent = txt;
  }

   
  function enter() {
    if (st.on) return;
     
    var cp = Math.cos(R.pitch), sp = Math.sin(R.pitch);
    var eye = [R.target[0] + R.dist * cp * Math.sin(R.yaw),
               R.target[1] + R.dist * sp,
               R.target[2] + R.dist * cp * Math.cos(R.yaw)];
    var d = [R.target[0] - eye[0], R.target[1] - eye[1], R.target[2] - eye[2]];
    var L = Math.hypot(d[0], d[1], d[2]) || 1;
    d = [d[0] / L, d[1] / L, d[2] / L];

    st.saved = { yaw: R.yaw, pitch: R.pitch, dist: R.dist, target: R.target.slice(),
                 autoRotate: R.autoRotate };
    st.pos = eye;
    st.pitch = Math.asin(clamp(d[1], -1, 1));
    st.yaw = Math.atan2(d[0], -d[2]);
    st.speed = 8;
    st.keys = {}; st.joy = { x: 0, y: 0 }; st.joyUp = 0;
    st.locked = false; st.dragging = false;
    st.on = true;
    R.autoRotate = false;

    var ov = $('fcOverlay');
    if (ov) {
      ov.classList.remove('hidden');
      ov.classList.toggle('touch', st.touch);
      ov.classList.toggle('locked', false);
    }
    document.body.classList.add('fc-active');
    setButtons(true);
    var h = $('fcTip');
    if (h) h.textContent = st.touch
      ? '左下任意处按住拖动即移动 · 右半屏拖动转视角 · ↑↓ 升降 · 点右上退出'
      : '点击画面锁定鼠标 · WASD 移动 · 空格/Shift 升降 · Ctrl 加速 · 滚轮调速 · Esc 退出';
    idleFrames = 0;
    apply(true);
    st.last = performance.now();
    st.raf = requestAnimationFrame(loop);
    

    requestAnimationFrame(function () { if (st.on) apply(true); });
  }

  function exit(silent) {
    if (!st.on) return;
    

    if (global.LiteCreative && global.LiteCreative.state().on) global.LiteCreative.exit(false);
    st.on = false;
    cancelAnimationFrame(st.raf);
    try { if (document.pointerLockElement) document.exitPointerLock(); } catch (_) {}
    st.locked = false; st.dragging = false;
    st.keys = {}; st.joy = { x: 0, y: 0 }; st.joyUp = 0;
    var ov = $('fcOverlay'); if (ov) { ov.classList.add('hidden'); ov.classList.remove('locked'); }
    document.body.classList.remove('fc-active');
    setButtons(false);
    if (st.saved) {
      R.yaw = st.saved.yaw; R.pitch = st.saved.pitch; R.dist = st.saved.dist;
      R.target = st.saved.target.slice(); R.autoRotate = st.saved.autoRotate;
    }
    document.body.classList.remove('fc-locked');
    accX = 0; accY = 0;
    var knob = $('fcJoyKnob'); if (knob) knob.style.transform = '';
    R.draw();
    if (!silent) toast('已退出自由视角');
  }

   
  



  function step(dt) {
    var k = st.keys;
    var fw = (k.KeyW ? 1 : 0) - (k.KeyS ? 1 : 0) - st.joy.y;
    var sd = (k.KeyD ? 1 : 0) - (k.KeyA ? 1 : 0) + st.joy.x;
    var sneak = !!(k.ShiftLeft || k.ShiftRight);
    var sprint = !!(k.ControlLeft || k.ControlRight || st.sprintToggle);
    var jumpKey = !!k.Space;
     
    if (global.LitePlayer && global.LitePlayer.active()) {
      var tj = (global.LiteCreative && global.LiteCreative.touchJump) ? global.LiteCreative.touchJump() : false;
      var flying = global.LitePlayer.flying();
      var pjump = jumpKey || tj || (!flying && st.joyUp > 0);
      return global.LitePlayer.step(dt, {
        fw: fw, sd: sd,
        ud: flying ? ((jumpKey ? 1 : 0) - (sneak ? 1 : 0) - st.joy.y * 0 + st.joyUp) : 0,
        jump: pjump, sneak: sneak, sprint: sprint
      });
    }
    var ud = (jumpKey ? 1 : 0) - (sneak ? 1 : 0) + st.joyUp;
    if (!fw && !sd && !ud) return false;
    var len = Math.hypot(fw, sd, ud);
    if (len > 1) { fw /= len; sd /= len; ud /= len; }
    var f = forward(), rv = rightVec();
    var sp = st.speed * (sprint ? 2 : 1) * dt;
    st.pos[0] += (f[0] * fw + rv[0] * sd) * sp;
    st.pos[1] += (f[1] * fw + ud) * sp;
    st.pos[2] += (f[2] * fw + rv[2] * sd) * sp;
    return true;
  }
  var idleFrames = 0;
  






  function loop(t) {
    if (!st.on) return;
    var dt = Math.min((t - st.last) / 1000, 0.05);
    st.last = t;
     
    var turned = false;
    if (accX || accY) {
      st.yaw += accX * SENS;
      st.pitch = clamp(st.pitch - accY * SENS, -PITCH_LIMIT, PITCH_LIMIT);
      accX = 0; accY = 0; turned = true;
    }
    var moved = st.uiOpen ? false : step(dt);
    if (moved || turned) { idleFrames = 0; apply(true); }
    else if ((++idleFrames & 3) === 0) apply(true);
    tickDebug(t);
    st.raf = requestAnimationFrame(loop);
  }
  function look(dx, dy, sens) {
    st.yaw += dx * sens;
    st.pitch = clamp(st.pitch - dy * sens, -PITCH_LIMIT, PITCH_LIMIT);
    apply(true);
  }

  







  var MOVE_KEYS = /^(KeyW|KeyA|KeyS|KeyD|Space|ShiftLeft|ShiftRight|ControlLeft|ControlRight|KeyF|KeyQ|KeyE|Tab)$/;

   
  function toggleHud() {
    st.hudOff = !st.hudOff;
    document.body.classList.toggle('hud-off', st.hudOff);
    if (!st.hudOff) updateDebug();
  }
  var dbgEl = null;
  function buildDebug() {
    if (dbgEl) return dbgEl;
    dbgEl = document.createElement('div');
    dbgEl.id = 'fcDebug';
    dbgEl.className = 'hidden';
    document.body.appendChild(dbgEl);
    return dbgEl;
  }
  var dbgT = 0, dbgFrames = 0, dbgFps = 0;
  function updateDebug() {
    if (!st.debug) return;
    var el = buildDebug();
    el.classList.remove('hidden');
    var m = global.MCApp && MCApp.getModel ? MCApp.getModel() : null;
    var r = global.MCApp && MCApp.renderer;
    var p = global.LitePlayer && LitePlayer.state ? LitePlayer.state() : null;
    el.innerHTML =
      '<b>F3 调试</b>' +
      '<span>' + dbgFps.toFixed(0) + ' fps</span>' +
      '<span>XYZ ' + st.pos.map(function (v) { return v.toFixed(2); }).join(' / ') + '</span>' +
      '<span>朝向 ' + (st.yaw * 180 / Math.PI).toFixed(0) + '° / ' + (st.pitch * 180 / Math.PI).toFixed(0) + '°</span>' +
      '<span>方块 ' + (m ? m.voxels.size : 0) + '</span>' +
      '<span>区块 ' + (r && r._chunks ? Object.keys(r._chunks).length : 0) + '</span>' +
      '<span>面 ' + (r ? (r.totalVerts / 6 | 0) : 0) + '</span>' +
      (p ? '<span>模式 ' + (p.fly ? '飞行' : '行走') + ' · 落地 ' + (p.onGround ? '是' : '否') + '</span>' : '');
  }
  function tickDebug(t) {
    dbgFrames++;
    if (t - dbgT >= 500) {
      dbgFps = dbgFrames * 1000 / (t - dbgT);
      dbgT = t; dbgFrames = 0;
      if (st.debug) updateDebug();
    }
  }

  function onKeyDown(e) {
    if (!st.on) return;
     
    if (st.uiOpen) { e.stopPropagation(); return; }
     
    var tag = e.target && e.target.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
     
    e.stopPropagation();
    var code = e.code || '';
    var now = performance.now();

    if (code === 'F1') { toggleHud(); e.preventDefault(); return; }
    if (code === 'F3') {
      st.debug = !st.debug;
      var d = buildDebug();
      if (!st.debug) d.classList.add('hidden'); else updateDebug();
      e.preventDefault(); return;
    }
    if (code === 'F5') { toast('第三人称视角暂不支持（无玩家模型）'); e.preventDefault(); return; }
    if (code === 'Escape') {
       
      exit(); return;
    }
    if (code === 'KeyW' && !e.repeat) {
      if (now - st.lastW < 280) { st.sprintToggle = true; st.lastW = 0; }
      else st.lastW = now;
    }
    if (code === 'Space' && !e.repeat && global.LitePlayer && global.LitePlayer.active()) {
      if (now - st.lastSpace < 300) {
        st.lastSpace = 0;
        global.LitePlayer.toggleFly();
        updateHud();
        e.preventDefault();
        return;
      }
      st.lastSpace = now;
    }
    st.keys[code] = true;
    if (MOVE_KEYS.test(code)) e.preventDefault();
    if (e.repeat) return;
    updateHud();
  }
  function onKeyUp(e) {
    if (!st.on) return;
    e.stopPropagation();
    st.keys[e.code] = false;
    if (e.code === 'KeyW') st.sprintToggle = false;
    updateHud();
  }

   
  function block(e) {
    if (!st.on || e.target !== canvas) return;
    e.stopPropagation();
    if (e.type !== 'pointerdown' || e.pointerType === 'mouse') e.preventDefault();
  }
  


  function lock() {
    if (!canvas || !canvas.requestPointerLock) {
      toast('当前环境不支持鼠标捕获，请按住拖动转视角'); return;
    }
    try {
      var p = canvas.requestPointerLock({ unadjustedMovement: true });
      if (p && p.catch) p.catch(function () {
        try { canvas.requestPointerLock(); } catch (_) {}
      });
    } catch (_) {
      try { canvas.requestPointerLock(); } catch (__) {}
    }
  }
  function onCanvasDown(e) {
    if (!st.on || e.target !== canvas) return;
    e.stopPropagation(); e.preventDefault();
    if (!st.touch && !st.locked) {
      lock();
    } else if (st.touch) {
      st.dragging = true; st.lastX = e.clientX; st.lastY = e.clientY;
    } else {
       
      st.dragging = true; st.lastX = e.clientX; st.lastY = e.clientY;
    }
  }
  function onCanvasMove(e) {
    if (!st.on || e.target !== canvas) return;
    e.stopPropagation(); e.preventDefault();
    if (st.locked) return;                  
    if (st.dragging) {
      var dx = e.clientX - st.lastX, dy = e.clientY - st.lastY;
      st.lastX = e.clientX; st.lastY = e.clientY;
      look(dx, dy, st.touch ? TOUCH_SENS : SENS * 1.6);
    }
  }
  function onCanvasUp(e) {
    if (!st.on || e.target !== canvas) return;
    e.stopPropagation();
    st.dragging = false;
  }
  function onMouseMove(e) {
    if (!st.on || !st.locked) return;
    var mx = e.movementX || 0, my = e.movementY || 0;
     
    if (Math.abs(mx) > 400 || Math.abs(my) > 400) return;
    accX += mx; accY += my;
  }
  function onWheel(e) {
    if (!st.on || e.target !== canvas) return;
    if (global.LiteCreative && global.LiteCreative.state && global.LiteCreative.state().on) return;
    e.stopPropagation(); e.preventDefault();
    st.speed = clamp(st.speed * (e.deltaY > 0 ? 0.85 : 1.18), 1, MAX_SPEED);
     
    updateHud();
  }
  function onLockChange() {
    var was = st.locked;
    st.locked = (document.pointerLockElement === canvas);
     
    document.body.classList.toggle('fc-locked', st.locked);
    if (canvas && canvas.style) canvas.style.cursor = st.locked ? 'none' : '';
    if (!st.locked) { accX = 0; accY = 0; }
    var ov = $('fcOverlay'); if (ov) ov.classList.toggle('locked', st.locked);
    


    if (was && !st.locked && st.on && !st.uiOpen) { exit(); return; }
    var h = $('fcTip');
    if (h && !st.touch) h.textContent = st.locked
      ? 'WASD 移动 · 空格/Shift 升降 · Ctrl 加速 · 滚轮调速 · Esc 退出自由视角'
      : '点击画面锁定鼠标 · 也可按住拖拽转视角 · 点右上或按 Esc 退出';
  }

  



  function bindTouch() {
    var joy = $('fcJoy'), ring = $('fcJoyRing'), knob = $('fcJoyKnob'),
        lookArea = $('fcLook');
    var joyId = null, lookId = null, lx = 0, ly = 0;
    var MAXR = 56;                  
    var ox = 0, oy = 0;            
    function dz(v) {
      var dead = 0.15;
      if (Math.abs(v) < dead) return 0;
      return (v - Math.sign(v) * dead) / (1 - dead);
    }
    function joyMove(e) {
      var dx = e.clientX - ox, dy = e.clientY - oy;
      var L = Math.hypot(dx, dy);
      if (L > MAXR) { dx *= MAXR / L; dy *= MAXR / L; }
      knob.style.transform = 'translate(' + dx + 'px,' + dy + 'px)';
      st.joy.x = dz(dx / MAXR); st.joy.y = dz(dy / MAXR);
    }
    if (joy) {
      joy.addEventListener('pointerdown', function (e) {
        if (!st.on || joyId !== null) return;
        e.preventDefault(); e.stopPropagation();
        joyId = e.pointerId;
        ox = e.clientX; oy = e.clientY;
         
        var r = joy.getBoundingClientRect();
        ring.style.left = (e.clientX - r.left) + 'px';
        ring.style.top = (e.clientY - r.top) + 'px';
        joy.classList.add('on');
        knob.style.transform = '';
        st.joy.x = 0; st.joy.y = 0;
        try { joy.setPointerCapture(e.pointerId); } catch (_) {}
      });
      joy.addEventListener('pointermove', function (e) {
        if (!st.on || e.pointerId !== joyId) return;
        e.preventDefault(); e.stopPropagation(); joyMove(e);
      });
      function joyEnd(e) {
        if (e.pointerId !== joyId) return;
        joyId = null; st.joy.x = 0; st.joy.y = 0;
        knob.style.transform = '';
        joy.classList.remove('on');
      }
      joy.addEventListener('pointerup', joyEnd);
      joy.addEventListener('pointercancel', joyEnd);
      joy.addEventListener('lostpointercapture', joyEnd);
    }
    if (lookArea) {
      lookArea.addEventListener('pointerdown', function (e) {
        if (!st.on) return;
        e.preventDefault();
        lookId = e.pointerId; lx = e.clientX; ly = e.clientY;
        try { lookArea.setPointerCapture(e.pointerId); } catch (_) {}
      });
      lookArea.addEventListener('pointermove', function (e) {
        if (!st.on || e.pointerId !== lookId) return;
        e.preventDefault();
        look(e.clientX - lx, e.clientY - ly, TOUCH_SENS);
        lx = e.clientX; ly = e.clientY;
      });
      function lookEnd(e) { if (e.pointerId === lookId) lookId = null; }
      lookArea.addEventListener('pointerup', lookEnd);
      lookArea.addEventListener('pointercancel', lookEnd);
    }
    [['fcUp', 1], ['fcDown', -1]].forEach(function (p) {
      var el = $(p[0]); if (!el) return;
      el.addEventListener('pointerdown', function (e) {
        if (!st.on) return;
        e.preventDefault(); e.stopPropagation();
        st.joyUp = p[1]; el.classList.add('on');
      });
      function off(e) { st.joyUp = 0; el.classList.remove('on'); }
      el.addEventListener('pointerup', off);
      el.addEventListener('pointercancel', off);
      el.addEventListener('pointerleave', off);
    });
  }

   
  function init() {
    R = global.MCApp && global.MCApp.renderer;
    if (!R) return;
    canvas = R.canvas;
    st.touch = (global.matchMedia && global.matchMedia('(pointer: coarse)').matches)
               || (navigator.maxTouchPoints || 0) > 0;

    var btn = $('freecamBtn');
    if (btn) btn.addEventListener('click', function () {
      if (st.on) { exit(); return; }
      var m = $('fcModal'); if (m) m.classList.remove('hidden');
    });
     
    var btnM = $('freecamBtnMobile');
    if (btnM) btnM.addEventListener('click', function () {
      if (btn) btn.click();
    });
    function closeModal() { var m = $('fcModal'); if (m) m.classList.add('hidden'); }
    var mc = $('fcModalClose'); if (mc) mc.addEventListener('click', closeModal);
    var mm = $('fcModal');
    if (mm) mm.addEventListener('click', function (e) { if (e.target === mm) closeModal(); });
    var sp = $('fcModeSpectator');
    if (sp) sp.addEventListener('click', function () { closeModal(); enter(); });
    var cr = $('fcModeCreative');
    if (cr) cr.addEventListener('click', function () {
      

      closeModal();
      if (global.LiteWorld) global.LiteWorld.start();
      else toast('世界模式模块未加载');
    });
    var ex = $('fcExit'); if (ex) ex.addEventListener('click', function () { exit(); });

     
    var OPT = { capture: true, passive: false };
    document.addEventListener('keydown', onKeyDown, true);
    document.addEventListener('keyup', onKeyUp, true);
    

    ['pointerdown', 'pointermove', 'pointerup', 'pointercancel',
     'click', 'contextmenu'].forEach(function (t) {
      document.addEventListener(t, block, OPT);
    });
    document.addEventListener('pointerdown', onCanvasDown, OPT);
    document.addEventListener('pointermove', onCanvasMove, OPT);
    document.addEventListener('pointerup', onCanvasUp, OPT);
    document.addEventListener('pointercancel', onCanvasUp, OPT);
    document.addEventListener('mousemove', onMouseMove, OPT);
    document.addEventListener('wheel', onWheel, OPT);
    document.addEventListener('pointerlockchange', onLockChange);
    document.addEventListener('pointerlockerror', function () {
      if (st.on) toast('鼠标捕获失败，请改用按住拖拽转视角');
    });
     
    global.addEventListener('blur', function () {
      st.keys = {}; st.joy = { x: 0, y: 0 }; st.joyUp = 0; st.dragging = false;
      accX = 0; accY = 0;
    });
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) { st.keys = {}; st.dragging = false; }
    });
    bindTouch();

     
    global.LiteFreecam = {
      enter: enter, exit: exit,
       
      refreshHud: function () { hudLast = ''; updateHud(); },
       
      setUiOpen: function (v) {
        st.uiOpen = !!v;
        if (v) {
          st.keys = {}; st.joy = { x: 0, y: 0 }; st.joyUp = 0; st.dragging = false;
          if (document.pointerLockElement) { try { document.exitPointerLock(); } catch (e) { } }
        }
        var ov = $('fcOverlay');
        if (ov) ov.classList.toggle('uiopen', st.uiOpen);
      },
      relock: function () {
        if (!st.on || st.touch || st.uiOpen) return;
        if (document.pointerLockElement === canvas) return;
        lock();
      },
       
      setPosNoDraw: function (x, y, z, draw) {
        st.pos = [x, y, z];
        apply(!!draw);
      },
      teleport: function (x, y, z, yaw, pitch) {
         
        if (global.LitePlayer && global.LitePlayer.active && global.LitePlayer.active()) {
          global.LitePlayer.setFeet(x, y - 1.62, z);
        }
        st.pos = [x, y, z];
        if (yaw !== undefined) st.yaw = yaw;
        if (pitch !== undefined) st.pitch = pitch;
        apply(true);
      },
      state: function () {
        return { on: st.on, touch: st.touch, pos: st.pos.slice(), yaw: st.yaw,
                 pitch: st.pitch, speed: st.speed, locked: st.locked,
                 joy: { x: st.joy.x, y: st.joy.y }, joyUp: st.joyUp,
                 keys: Object.assign({}, st.keys) };
      },
       
      key: function (name, down) {
        var alias = { w: 'KeyW', a: 'KeyA', s: 'KeyS', d: 'KeyD', space: 'Space',
                      shift: 'ShiftLeft', ctrl: 'ControlLeft' };
        st.keys[alias[name] || name] = !!down;
      },
      look: look, setTouch: function (v) { st.touch = !!v; },
      toggleHud: toggleHud,
      setDebug: function (v) {
        st.debug = !!v;
        var d = buildDebug();
        if (!st.debug) d.classList.add('hidden'); else updateDebug();
      },
      apply: function () { apply(true); }
    };
  }

  if (document.readyState === 'loading')
    document.addEventListener('DOMContentLoaded', init);
  else init();
})(typeof globalThis !== 'undefined' ? globalThis : this);
