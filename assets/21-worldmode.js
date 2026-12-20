










(function (global) {
  'use strict';

  var CHUNK = 16;
  var state = {
    on: false, world: null, engine: null, proj: null,
    bx0: 0, bz0: 0, by0: 0, bw: 0, bh: 0, bd: 0,
    px: 0, py: 0, pz: 0, vx: 0, vy: 0, vz: 0,
    yaw: 0, pitch: 0, onGround: false, fly: false, sprint: false, sneak: false,
    keys: {}, lastSpace: 0, raf: 0, lastT: 0, time: 0,
    mining: 0, miningHeld: false, placeHeld: false, swing: 0, bob: 0,
    steps: 0, fps: 0, frames: 0, fpsT: 0, debug: false,
    touch: false, mv: [0, 0], started: false
  };
  var els = {};

  function $(id) { return document.getElementById(id); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function now() { return performance.now(); }

   
  function ensureDom() {
    if ($('wcRoot')) return;
    var load = document.createElement('div');
    load.id = 'wcLoading';
    load.innerHTML = '<div id="wcLoadTitle">正在生成世界</div><div id="wcLoadBar"><div id="wcLoadFill"></div></div>' +
      '<div id="wcLoadTxt">准备资源…</div><div id="wcLoadSteps"></div>';
    document.body.appendChild(load);

    var root = document.createElement('div');
    root.id = 'wcRoot';
    root.innerHTML =
      '<canvas id="wcCanvas"></canvas>' +
      '<div id="wcMode">创造模式 · Minecraft 1.21.11</div>' +
      '<div id="wcHint">点击画面开始 · WASD 移动 · 空格跳跃 · 双击空格飞行 · E 背包</div>' +
      '<div id="wcKeyHint">WASD 移动 · 空格跳跃 · 双击空格飞行 · E 背包 · 左键挖 / 右键放</div>' +
      '<div id="wcDebug"></div>' +
      '<div id="wcPause"><div id="wcPauseCard"><h3>游戏暂停</h3>' +
        '<button class="wcBtn" id="wcResume">回到游戏</button>' +
        '<button class="wcBtn" id="wcSave">保存并导出 1.21.11 投影</button>' +
        '<button class="wcBtn red" id="wcQuit">退出世界</button>' +
      '</div></div>' +
      '<div id="wcMobile">' +
        '<div id="wcJoy"><div id="wcJoyRing"><div id="wcJoyKnob"></div></div></div>' +
        '<div class="wcMB" id="wcMJ">跳</div>' +
        '<div class="wcMB" id="wcMB">挖</div>' +
        '<div class="wcMB" id="wcMF">放</div>' +
        '<div class="wcMB" id="wcME">包</div>' +
        '<div class="wcMB" id="wcMS">蹲</div>' +
        '<div class="wcMB" id="wcMQ">退出</div>' +
      '</div>';
    document.body.appendChild(root);

    els.root = root;
    els.canvas = $('wcCanvas');
    els.loading = load;
    els.fill = $('wcLoadFill');
    els.loadTxt = $('wcLoadTxt');
    els.loadSteps = $('wcLoadSteps');
    els.hint = $('wcHint');
    els.debug = $('wcDebug');
    els.pause = $('wcPause');

    $('wcResume').addEventListener('click', function () {
      hidePause();
      if (!state.touch) lockPointer();
    });
    $('wcSave').addEventListener('click', function () { hidePause(); exportWorld(); });
    $('wcQuit').addEventListener('click', function () { hidePause(); stop(); });
  }

  function loading(on) {
    if (els.loading) els.loading.classList.toggle('on', !!on);
  }
  function setLoad(pct, txt) {
    if (els.fill) els.fill.style.width = clamp(pct, 0, 100) + '%';
    if (els.loadTxt && txt) els.loadTxt.textContent = txt;
  }
  function stepLine(name, cls) {
    if (!els.loadSteps) return;
    var d = document.getElementById('wcStep_' + name);
    if (!d) { d = document.createElement('div'); d.id = 'wcStep_' + name; els.loadSteps.appendChild(d); }
    d.className = cls || '';
    d.textContent = (cls === 'ok' ? '✓ ' : cls === 'cur' ? '▸ ' : '· ') + name;
  }

  function hint(msg, ms) {
    if (!els.hint) return;
    els.hint.textContent = msg;
    els.hint.style.opacity = '1';
    clearTimeout(els.hint._t);
    els.hint._t = setTimeout(function () { els.hint.style.opacity = '0'; }, ms || 3800);
  }

   
  async function start() {
    if (state.on) return;
    ensureDom();
    if (!global.MCApp) { alert('页面还没准备好'); return; }
    var proj = MCApp.getModel && MCApp.getModel();
    if (!proj || (MCApp.renderer && MCApp.renderer.building)) {
      MCApp.toast && MCApp.toast('请等投影加载完成再进入创造模式', 'err');
      return;
    }
    state.proj = proj;
    loading(true);
    els.loadSteps.innerHTML = '';
    setLoad(2, '读取投影数据…');
    stepLine('读取投影数据', 'ok');

    try {
      setLoad(6, '加载官方材质与物品库…');
      stepLine('加载 1.21.11 材质', 'cur');
      await global.LiteItems.init();
      stepLine('加载 1.21.11 材质', 'ok');
      global.LiteWorldInv.init(state.hot || null);
       
      global.LiteWorldInv.onRequestClose = function () {
        LiteWorldInv.close();
        updateHand();
        if (!state.touch) lockPointer();
      };
      if (global.LiteWorldInv.resize) setTimeout(function () { LiteWorldInv.resize(); }, 0);

      setLoad(16, '计算建筑范围…');
      stepLine('计算建筑范围', 'cur');
      var bb = bboxOf(proj);
      state.bw = bb.x1 - bb.x0 + 1; state.bh = bb.y1 - bb.y0 + 1; state.bd = bb.z1 - bb.z0 + 1;
      var margin = 60;
      var W = clamp(state.bw + margin * 2, 176, 288);
      var D = clamp(state.bd + margin * 2, 176, 288);
      if (state.bw + 64 > W) W = Math.min(384, state.bw + 64);
      if (state.bd + 64 > D) D = Math.min(384, state.bd + 64);
      // v91 修复：世界高度必须真正容纳整座建筑。
      // 投影底部被放到世界 y=64（GROUND_BASE），顶部落在 64+(y1-y0)=64+bh-1。
      // 旧式 clamp(bh+52,112,200) 被 200 卡死，珍珠炮 bh=188 → 顶部落在 y=251，
      // 超出 200 的 52 层（103241 个方块）被 World.set 直接丢弃 → 顶部一大片空气。
      // 这与"预览渲染正常、进创造模式才缺失"完全吻合，是珍珠炮问题的真正根因。
      var GROUND_BASE = 64;                 // 地面基准 y（与 placeProjection 的 oy 一致）
      var TOP_HEADROOM = 48;                // 顶部留给玩家飞行观察的余量
      var H = clamp(GROUND_BASE + state.bh + TOP_HEADROOM, 112, 512);
      state.bx0 = ((W - state.bw) / 2) | 0;
      state.bz0 = ((D - state.bd) / 2) | 0;
      state.by0 = GROUND_BASE - bb.y0;

      setLoad(24, '生成地形…');
      stepLine('计算建筑范围', 'ok');
      stepLine('生成超平坦世界（草地）', 'cur');
      var Wc = new global.LiteWorldEngine.World(W, H, D);
      state.world = Wc;
      global.LiteWorldGen.generate(Wc, {
        seed: (proj.name || '拾木空间').split('').reduce(function (a, c) { return a * 31 + c.charCodeAt(0) | 0; }, 7),
        bx0: state.bx0, bx1: state.bx0 + state.bw - 1,
        bz0: state.bz0, bz1: state.bz0 + state.bd - 1
      });
      stepLine('生成超平坦世界（草地）', 'ok');

      setLoad(48, '放置投影方块…');
      stepLine('把 ' + fmt(proj.voxels.size) + ' 个投影方块放进世界', 'cur');
      await nextFrame();
      placeProjection(Wc, proj, bb);
      stepLine('把 ' + fmt(proj.voxels.size) + ' 个投影方块放进世界', 'ok');

       
      setLoad(56, '初始化渲染器…');
      var canvas = els.canvas;
      els.root.style.display = '';       
      els.root.classList.add('on');
      setTimeout(function () {
        var h = document.getElementById('wcHint');
        if (h) h.style.opacity = '0';
        var kh = document.getElementById('wcKeyHint');
        if (kh) kh.classList.add('show');
        setTimeout(function () { if (kh) kh.classList.remove('show'); }, 8000);
      }, 2500);    
      resizeCanvas();
      var eng = new global.LiteWorldEngine.Engine(canvas);
      state.engine = eng;
      var blocksImg = global.LiteItems.atlas();
      eng.tex = eng.setTexture(blocksImg);
      eng.itemTex = eng.setSimpleTexture(global.LiteItems.itemAtlas(), false);
      var WA = global.LITE_WORLD_ASSETS || {};
      eng.destroyTex = eng.setSimpleTexture(await loadImage('assets/destroy.png', WA.destroy), false);
      try {
        eng.cloudTex = eng.setSimpleTexture(await loadImage('assets/gui/clouds.png', WA.clouds), true, true);
      } catch (e) {
        eng.cloudTex = eng.setSimpleTexture(eng.makeCloudTexture(), true);
      }
      eng.cloudY = Math.max(Wc.sy * 0.62 + 78, 152);
      eng.setWorld(Wc);
      state.rsNodes = [];
      rebuildRedstoneNodes();
      stepLine('初始化渲染器', 'ok');

      // v92 流式加载 ①：扫描非空区块（纯 CPU、很快），建立待建队列，不构建网格。
      setLoad(60, '扫描区块…');
      var totalChunks = eng.prepareChunks();
      stepLine('扫描区块（' + fmt(totalChunks) + ' 个非空区块）', 'ok');

      // 出生点先算出来（只依赖世界数据），作为首屏构建中心。
      var spawn = findSpawn(Wc);
      state.px = spawn.x; state.py = spawn.y; state.pz = spawn.z;
      state.yaw = Math.atan2(-(state.bx0 + state.bw / 2 - spawn.x), (state.bz0 + state.bd / 2 - spawn.z));
      state.pitch = -0.12;
      state.vx = state.vy = state.vz = 0;
      state.fly = false;
      state.started = true;

      // v92 流式加载 ②：首屏只建玩家附近一小批（时间预算封顶），立刻能进入世界。
      // 其余区块留在队列，进入后由 loop 里的 buildInView 按视锥增量构建。
      setLoad(62, '构建首屏区块（近处优先）…');
      stepLine('构建首屏区块（近处优先）', 'cur');
      await nextFrame();
      await eng.buildInitial(function (built) {
        setLoad(62 + Math.min(1, built / 400) * 30, '构建首屏区块… ' + fmt(built) + ' 区块');
      }, { x: state.px, y: state.py, z: state.pz, maxMs: 900 });
      stepLine('构建首屏区块（近处优先）', 'ok');

      setLoad(100, '进入世界');
      stepLine('进入世界', 'ok');
      await nextFrame();

      els.root.classList.add('playing');
      els.root.classList.remove('inv');
      resizeCanvas();
      loading(false);
      document.body.style.overflow = 'hidden';
      state.on = true;
      global.LITE_WORLD_ON = true;
      if (global.LiteFreecam && global.LiteFreecam.exit) { try { global.LiteFreecam.exit(true); } catch (e) {} }
      hint('创造模式 · 左键挖掘 · 右键放置 · 中键取色 · E 打开背包 · 双击空格飞行', 6000);
      bind();
      updateHand();
      state.lastT = now(); state.fpsT = now();
      state.raf = requestAnimationFrame(loop);
    } catch (e) {
      console.error(e);
      if (els.loadTxt) els.loadTxt.textContent = '生成失败：' + (e && e.message ? e.message : e);
      if (MCApp.toast) MCApp.toast('世界生成失败：' + (e && e.message ? e.message : e), 'err');
      setTimeout(function () { loading(false); }, 2600);
    }
  }

  function nextFrame() { return new Promise(function (r) { requestAnimationFrame(function () { r(); }); }); }
  function loadImage(url, inlineData) {
    return new Promise(function (res, rej) {
      function fromPath() {
        var im = new Image(); im.onload = function () { res(im); }; im.onerror = rej; im.src = url;
      }
      if (inlineData) {
        var d = new Image(); d.onload = function () { res(d); }; d.onerror = fromPath; d.src = inlineData;
      } else fromPath();
    });
  }
  function fmt(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }

  function bboxOf(proj) {
    var sx = proj.size[0], sz = proj.size[2];
    var x0 = 1e9, y0 = 1e9, z0 = 1e9, x1 = -1e9, y1 = -1e9, z1 = -1e9;
    proj.voxels.forEach(function (pid, k) {
      if (pid < 0) return;
      var x = k % sx, z = ((k / sx) | 0) % sz, y = (k / (sx * sz)) | 0;
      if (x < x0) x0 = x; if (x > x1) x1 = x;
      if (y < y0) y0 = y; if (y > y1) y1 = y;
      if (z < z0) z0 = z; if (z > z1) z1 = z;
    });
    if (x0 > x1) { x0 = y0 = z0 = 0; x1 = y1 = z1 = 0; }
    return { x0: x0, y0: y0, z0: z0, x1: x1, y1: y1, z1: z1 };
  }

  var STATE_CACHE = {};
  function placeProjection(w, proj, bb) {
    var pal = proj.palette, sx = proj.size[0], sz = proj.size[2];
    var map = new Uint16Array(pal.length);
    for (var i = 0; i < pal.length; i++) {
      var s = String(pal[i] || 'minecraft:air');
       
      var p = s.indexOf('+'); if (p >= 0) s = s.substring(0, p);
      map[i] = w.internState(s);
    }
    var ox = state.bx0 - bb.x0, oy = state.by0, oz = state.bz0 - bb.z0;
    proj.voxels.forEach(function (pid, k) {
      if (pid < 0) return;
      var x = k % sx, z = ((k / sx) | 0) % sz, y = (k / (sx * sz)) | 0;
      var p = map[pid] || 0;
      if (!p) return;
      w.set(x + ox, y + oy, z + oz, p, true);
    });
  }

  function findSpawn(w) {
    

    var bx0 = state.bx0, bx1 = state.bx0 + state.bw - 1;
    var bz0 = state.bz0, bz1 = state.bz0 + state.bd - 1;
    var by0 = state.by0, topY = state.by0 + state.bh - 1;
    var cx = Math.round((bx0 + bx1) / 2), cz = Math.round((bz0 + bz1) / 2);

    function standable(x, z, y) {
       
      if (x < 2 || z < 2 || x > w.sx - 3 || z > w.sz - 3) return false;
      if (y < 2 || y + 2 >= w.sy) return false;
      var below = w.get(x, y - 1, z);
      if (!below || !w.full[below]) return false;           
      if (collides(x + 0.5, y, z + 0.5)) return false;       
      return true;
    }
    

    var best = null, bestScore = -1;
    var scanTop = Math.min(topY + 1, w.sy - 4);
    for (var y = scanTop; y >= by0 + 1 && !best; y--) {
      for (var z = bz0 - 1; z <= bz1 + 1; z++) {
        for (var x = bx0 - 1; x <= bx1 + 1; x++) {
          if (!standable(x, z, y)) continue;
           
          var edge = 0;
          var nb = [[x-1,z],[x+1,z],[x,z-1],[x,z+1]];
          for (var q = 0; q < 4; q++) {
            var nx = nb[q][0], nz = nb[q][1];
            if (nx < bx0 || nx > bx1 || nz < bz0 || nz > bz1) { edge++; continue; }
            var np = w.get(nx, y - 1, nz);
            if (!np || !w.full[np]) edge++;
          }
          var score = edge * 10 + y;    
          if (score > bestScore) { bestScore = score; best = { x: x, y: y, z: z }; }
        }
      }
      if (best) break;    
    }
    if (best) return { x: best.x + 0.5, y: best.y, z: best.z + 0.5 };

     
    var ring = [[cx, bz1 + 3], [cx, bz0 - 3], [bx1 + 3, cz], [bx0 - 3, cz],
                [bx1 + 3, bz1 + 3], [bx0 - 3, bz0 - 3]];
    for (var i = 0; i < ring.length; i++) {
      var rx = Math.round(ring[i][0]), rz = Math.round(ring[i][1]);
      for (var ry = 70; ry > 2; ry--) {
        var pid = w.get(rx, ry - 1, rz);
        if (pid && w.full[pid] && standable(rx, rz, ry))
          return { x: rx + 0.5, y: ry, z: rz + 0.5 };
      }
    }
    return { x: bx1 + 6.5, y: 65, z: cz + 0.5 };
  }

  function resizeCanvas() {
    var cv = els.canvas;
    var dpr = Math.min(1.6, window.devicePixelRatio || 1);
    var w = cv.clientWidth || window.innerWidth || 1280;
    var h = cv.clientHeight || window.innerHeight || 720;
    cv.width = Math.max(1, Math.floor(w * dpr));
    cv.height = Math.max(1, Math.floor(h * dpr));
    if (state.engine) state.engine.dpr = dpr;
  }

   
  var bound = false;
  function bind() {
    if (bound) {
      // 事件只绑一次（canvas 自始至终复用同一块，见 stop()）。
      // 但 stop() 会清掉 root 的 touch 类，每次重新进入都要恢复，
      // 否则手机端 #wcMobile 因 #wcRoot.touch 选择器失效而“按钮全没了”。
      if ('ontouchstart' in window || navigator.maxTouchPoints > 0) {
        state.touch = true; els.root.classList.add('touch');
      }
      return;
    }
    bound = true;
    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('keyup', onKeyUp, true);
    window.addEventListener('resize', resizeCanvas);
    document.addEventListener('pointerlockchange', onLockChange);
    document.addEventListener('contextmenu', function (e) { if (state.on) e.preventDefault(); });
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mouseup', onMouseUp);
    window.addEventListener('wheel', onWheel, { passive: false });
    els.canvas.addEventListener('click', function () { if (state.on && !state.touch && !LiteWorldInv.isOpen()) lockPointer(); });
    els.canvas.addEventListener('touchstart', onTouchStart, { passive: false });
    els.canvas.addEventListener('touchmove', onTouchMove, { passive: false });
    els.canvas.addEventListener('touchend', onTouchEnd, { passive: false });
    if ('ontouchstart' in window || navigator.maxTouchPoints > 0) { state.touch = true; els.root.classList.add('touch'); }
    bindMobile();
    window.addEventListener('blur', function () { state.keys = {}; });
  }

  function isTyping(e) { return e && e.target && e.target.id === 'wcSearch'; }

  function onKeyDown(e) {
    if (!state.on) return;
    if (isTyping(e)) return;
    var k = e.key;
    if (LiteWorldInv.isOpen()) {
      if (k === 'Escape' || k === 'e' || k === 'E') {
        e.preventDefault(); e.stopImmediatePropagation(); LiteWorldInv.close(); lockPointer();
      }
      return;
    }
    if (els.pause.classList.contains('on')) {
      if (k === 'Escape') { hidePause(); lockPointer(); }
      return;
    }
    var handled = true;
    if (k === 'w' || k === 'W' || k === 'ArrowUp') state.keys.w = 1;
    else if (k === 's' || k === 'S' || k === 'ArrowDown') state.keys.s = 1;
    else if (k === 'a' || k === 'A' || k === 'ArrowLeft') state.keys.a = 1;
    else if (k === 'd' || k === 'D' || k === 'ArrowRight') state.keys.d = 1;
    else if (k === ' ') {
      state.keys.space = 1;
      var t = now();
      if (t - state.lastSpace < 320) { state.fly = !state.fly; hint(state.fly ? '飞行：开' : '飞行：关', 1200); }
      state.lastSpace = t;
    }
    else if (k === 'Shift') state.keys.shift = 1;
    else if (k === 'Control') state.keys.ctrl = 1;
    else if (k === 'e' || k === 'E') { LiteWorldInv.open(); hidePointer(); }
    else if (k === 'Escape') { showPause(); }
    else if (k === 'F3') { state.debug = !state.debug; els.debug.classList.toggle('on', state.debug); }
    else if (k === 'F1') { els.root.classList.toggle('nohud'); }
    else if (k >= '1' && k <= '9') { LiteWorldInv.select(parseInt(k, 10) - 1); updateHand(); }
    else if (k === 'q' || k === 'Q') {   }
    else handled = false;
    if (handled) { e.preventDefault(); e.stopImmediatePropagation(); }
    if (k === 'Control' || k === 'Shift') e.preventDefault();
  }
  function onKeyUp(e) {
    if (!state.on) return;
    var k = e.key;
    if (k === 'w' || k === 'W' || k === 'ArrowUp') state.keys.w = 0;
    else if (k === 's' || k === 'S' || k === 'ArrowDown') state.keys.s = 0;
    else if (k === 'a' || k === 'A' || k === 'ArrowLeft') state.keys.a = 0;
    else if (k === 'd' || k === 'D' || k === 'ArrowRight') state.keys.d = 0;
    else if (k === ' ') state.keys.space = 0;
    else if (k === 'Shift') state.keys.shift = 0;
    else if (k === 'Control') state.keys.ctrl = 0;
  }

  function lockPointer() {
    if (state.touch) return;
    var c = els.canvas;
    if (c.requestPointerLock) {
      var p = c.requestPointerLock();
      if (p && p.catch) p.catch(function () {});
    }
  }
  function hidePointer() { if (document.exitPointerLock) document.exitPointerLock(); }
  function onLockChange() {
    var locked = document.pointerLockElement === els.canvas;
    els.root.classList.toggle('locked', locked);
    if (!locked && state.on && !LiteWorldInv.isOpen() && !state.touch && state.started) {
      var t = now();
      if (t - (state._unlockT || 0) > 250) showPause();
    }
  }

  function onMouseMove(e) {
    if (!state.on || state.touch || !state.started) return;
    if (LiteWorldInv.isOpen() || els.pause.classList.contains('on')) return;
    if (document.pointerLockElement !== els.canvas) return;
    state.yaw += (e.movementX || 0) * 0.0022;
    state.pitch = clamp(state.pitch - (e.movementY || 0) * 0.0022, -1.55, 1.55);
  }

  function onMouseDown(e) {
    if (!state.on || state.touch) return;
    if (LiteWorldInv.isOpen() || els.pause.classList.contains('on')) return;
    if (document.pointerLockElement !== els.canvas) return;
    if (e.button === 0) { state.miningHeld = true; doMine(); }
    else if (e.button === 2) { state.placeHeld = true; doPlace(); }
    else if (e.button === 1) { doPick(); e.preventDefault(); }
  }
  function onMouseUp(e) {
    if (e.button === 0) state.miningHeld = false;
    if (e.button === 2) state.placeHeld = false;
  }
  function onWheel(e) {
    if (!state.on) return;
    if (LiteWorldInv.isOpen()) return;
    e.preventDefault();
    LiteWorldInv.scroll(e.deltaY > 0 ? 1 : -1);
    updateHand();
  }

   
  function bindMobile() {
    var joy = $('wcJoy'), ring = $('wcJoyRing'), knob = $('wcJoyKnob');
    var joyId = null, lookId = null, lookX = 0, lookY = 0;
    var MAXR = 56, ox = 0, oy = 0;
    function dz(v) {
      var dead = 0.15;
      if (Math.abs(v) < dead) return 0;
      return (v - Math.sign(v) * dead) / (1 - dead);
    }
    joy.addEventListener('pointerdown', function (e) {
      if (joyId !== null) return;
      e.preventDefault(); e.stopPropagation();
      joyId = e.pointerId; ox = e.clientX; oy = e.clientY;
      var r = joy.getBoundingClientRect();
      ring.style.left = (e.clientX - r.left) + 'px';
      ring.style.top = (e.clientY - r.top) + 'px';
      joy.classList.add('on');
      knob.style.transform = '';
      state.mv = [0, 0];
      try { joy.setPointerCapture(e.pointerId); } catch (err) {}
    });
    joy.addEventListener('pointermove', function (e) {
      if (e.pointerId !== joyId) return;
      e.preventDefault(); e.stopPropagation();
      var dx = e.clientX - ox, dy = e.clientY - oy;
      var L = Math.hypot(dx, dy);
      if (L > MAXR) { dx *= MAXR / L; dy *= MAXR / L; }
      knob.style.transform = 'translate(' + dx + 'px,' + dy + 'px)';
      state.mv = [dz(dx / MAXR), dz(dy / MAXR)];
    });
    function endJoy(e) {
      if (e.pointerId !== joyId) return;
      joyId = null; state.mv = [0, 0];
      knob.style.transform = '';
      joy.classList.remove('on');
    }
    joy.addEventListener('pointerup', endJoy); joy.addEventListener('pointercancel', endJoy);
    joy.addEventListener('lostpointercapture', endJoy);
    els.canvas.addEventListener('pointerdown', function (e) {
      if (!state.touch) return;
      if (lookId !== null) return;
      lookId = e.pointerId; lookX = e.clientX; lookY = e.clientY;
      try { els.canvas.setPointerCapture(e.pointerId); } catch (err) {}
    });
    els.canvas.addEventListener('pointermove', function (e) {
      if (!state.touch || e.pointerId !== lookId) return;
      state.yaw += (e.clientX - lookX) * 0.006;
      state.pitch = clamp(state.pitch - (e.clientY - lookY) * 0.006, -1.55, 1.55);
      lookX = e.clientX; lookY = e.clientY;
    });
    function endLook(e) { if (e.pointerId === lookId) lookId = null; }
    els.canvas.addEventListener('pointerup', endLook);
    els.canvas.addEventListener('pointercancel', endLook);

    bindHold('wcMB', function () { doMine(); state.miningHeld = true; }, function () { state.miningHeld = false; });
    bindHold('wcMF', function () { doPlace(); state.placeHeld = true; }, function () { state.placeHeld = false; });
    // 蹲：按住等同键盘 Shift（潜行 / 飞行时下降）
    bindHold('wcMS', function () { state.keys.shift = 1; }, function () { state.keys.shift = 0; });
    // 跳：双击 320ms 内切换飞行（与原版双击空格起飞一致）
    $('wcMJ').addEventListener('pointerdown', function (e) {
      e.preventDefault();
      var t = now();
      if (t - state.lastSpace < 320) {
        state.fly = !state.fly;
        hint(state.fly ? '飞行：开' : '飞行：关', 1200);
      }
      state.lastSpace = t;
      state.keys.space = 1;
    });
    $('wcMJ').addEventListener('pointerup', function () { state.keys.space = 0; });
    $('wcMJ').addEventListener('pointercancel', function () { state.keys.space = 0; });
    $('wcME').addEventListener('click', function () { LiteWorldInv.open(); });
    $('wcMQ').addEventListener('click', function () {
      if (LiteWorldInv.isOpen()) LiteWorldInv.close();
      state.keys = {}; state.miningHeld = state.placeHeld = false;
      showPause();
    });
  }
  function bindHold(id, down, up) {
    var el = $(id);
    el.addEventListener('pointerdown', function (e) { e.preventDefault(); el.classList.add('on'); down(); });
    el.addEventListener('pointerup', function () { el.classList.remove('on'); up(); });
    el.addEventListener('pointercancel', function () { el.classList.remove('on'); up(); });
  }


  function onTouchStart(e) { if (state.on && state.touch) e.preventDefault(); }
  function onTouchMove(e) { if (state.on && state.touch) e.preventDefault(); }
  function onTouchEnd(e) { if (state.on && state.touch) e.preventDefault(); }

   
  function eye() { return [state.px, state.py + 1.62 - (state.sneak ? 0.12 : 0), state.pz]; }
  function forward() {
    var cp = Math.cos(state.pitch);
    return [-Math.sin(state.yaw) * cp, Math.sin(state.pitch), Math.cos(state.yaw) * cp];
  }

  function collides(px, py, pz) {
    var w = state.world;
    var x0 = px - 0.3, x1 = px + 0.3, y0 = py + 0.001, y1 = py + 1.79, z0 = pz - 0.3, z1 = pz + 0.3;
    var bx0 = Math.floor(x0), bx1 = Math.floor(x1), by0 = Math.floor(y0), by1 = Math.floor(y1);
    var bz0 = Math.floor(z0), bz1 = Math.floor(z1);
    var boxes = [];
    for (var y = by0; y <= by1; y++) for (var z = bz0; z <= bz1; z++) for (var x = bx0; x <= bx1; x++) {
      var pid = w.get(x, y, z); if (!pid) continue;
      w.collisionBoxes(x, y, z, boxes);
      for (var i = 0; i < boxes.length; i++) {
        var b = boxes[i];
        if (x1 > b[0] && x0 < b[3] && y1 > b[1] && y0 < b[4] && z1 > b[2] && z0 < b[5]) return true;
      }
    }
    return false;
  }
  function blockAt(x, y, z) { return state.world.get(x, y, z); }
  function inWater() {
    var p = eye();
    var pid = state.world.get(Math.floor(p[0]), Math.floor(p[1]), Math.floor(p[2]));
    return pid && /water/.test(state.world.nameOf(pid));
  }

  function update(dt) {
    var w = state.world;
    if (!w) return;
    var k = state.keys, fwd = 0, str = 0;
    if (k.w) fwd += 1; if (k.s) fwd -= 1;
    if (k.d) str += 1; if (k.a) str -= 1;
    if (state.touch) { fwd += -state.mv[1]; str += state.mv[0]; }
    var l = Math.hypot(fwd, str); if (l > 1) { fwd /= l; str /= l; }

    state.sneak = !!k.shift && !state.fly;
    state.sprint = !!k.ctrl && fwd > 0;
    var water = inWater();
    var speed = state.fly ? (state.sprint ? 21.8 : 10.9) : (state.sneak ? 1.31 : state.sprint ? 5.61 : 4.317);
    if (water && !state.fly) speed *= 0.55;

    var sy = Math.sin(state.yaw), cy = Math.cos(state.yaw);
     
    var wx = (-sy) * fwd + (-cy) * str;
    var wz = (cy) * fwd + (-sy) * str;
    var tx = wx * speed, tz = wz * speed;
    var acc = state.fly ? 6 : (state.onGround ? 14 : 4.5);
    state.vx += (tx - state.vx) * Math.min(1, dt * acc);
    state.vz += (tz - state.vz) * Math.min(1, dt * acc);

    if (state.fly) {
      var vyTarget = (k.space ? 1 : 0) - (k.shift ? 1 : 0);
      state.vy += (vyTarget * (speed * 0.75) - state.vy) * Math.min(1, dt * 10);
    } else {
      var gravity = water ? 8 : 30;
      state.vy -= gravity * dt;
      if (water) {
        state.vy = Math.max(state.vy, -4);
        if (k.space) state.vy = 3.2;
      } else if (k.space && state.onGround) {
        state.vy = 8.95; state.onGround = false;
        global.LiteSfx && LiteSfx.play('step', 'grass_block');
      }
      state.vy = Math.max(state.vy, -55);
    }

    moveAxis(state.vx * dt, 0, 0);
    moveAxis(0, 0, state.vz * dt);
    moveAxis(0, state.vy * dt, 0);

     
    state.onGround = collides(state.px, state.py - 0.04, state.pz);
    if (state.onGround && state.vy < 0) state.vy = 0;
    if (state.py < -10) { state.py = 80; state.vy = 0; }

     
    var moving = Math.hypot(state.vx, state.vz) > 0.6 && state.onGround;
    

    var bobTarget = moving ? Math.min(1, Math.hypot(state.vx, state.vz) / 5) : 0;
    state.bob += (bobTarget - state.bob) * Math.min(1, dt * 5);
    if (moving) {
      state.steps += dt * Math.hypot(state.vx, state.vz) * 1.1;
      if (state.steps > 2.4) {
        state.steps = 0;
        var under = w.get(Math.floor(state.px), Math.floor(state.py - 0.2), Math.floor(state.pz));
        if (under) global.LiteSfx && LiteSfx.play('step', w.nameOf(under));
      }
    }
    if (state.engine) state.engine.bob = state.bob * Math.sin(state.time * 9);

     
    state.mining -= dt;
    if (state.miningHeld && state.mining <= 0) { doMine(); state.mining = 0.22; }
    if (state.placeHeld && state.placeCd <= 0) { doPlace(); state.placeCd = 0.22; }
    state.placeCd = (state.placeCd || 0) - dt;
    state.useCd = (state.useCd || 0) - dt;
    state.autoJumpCD = (state.autoJumpCD || 0) - dt;

     
    if (state.engine) {
      var e = eye(), d = forward();
      state.engine.target = state.engine.raycast(e, d, 5.0);
      state.engine.breakStage = 0;
    }
     
    if (state.engine) {
      var uw = inWater();
      state.engine.fogNear = uw ? 0.1 : 55;
      state.engine.fogFar = uw ? 22 : 125;
      state.engine.fogColor = uw ? [0.08, 0.22, 0.42] : [0.74, 0.86, 0.99];
    }
  }

  

  function tryAutoJump(nx, nz) {
    if (state.autoJumpCD > 0) return false;
    if (!collides(nx, state.py, nz)) return false;

    // 求阻挡方块最高顶面：脚底下最多抬 1 格才允许自动跳（原版 step height = 0.6，
    // 这里放宽到 1 格以兼容满格台阶，避免卡脚）。用细步长从脚底往上试，
    // 找到第一个"抬高后身体无碰撞"的高度。
    var base = state.py;
    for (var up = 0.6; up <= 1.001; up += 0.05) {
      if (collides(nx, base + up, nz)) continue;
      // 头顶必须有净空（身体 +1.79 已由 collides 判定），直接抬上去
      state.py = base + up;
      state.px = nx; state.pz = nz;
      state.vy = 0;
      state.onGround = false;
      state.autoJumpCD = 0.05;
      global.LiteSfx && LiteSfx.play('step', 'stone');
      return true;
    }
    return false;
  }

  function moveAxis(dx, dy, dz) {
    if (!dx && !dy && !dz) return;
    var nx = state.px + dx, ny = state.py + dy, nz = state.pz + dz;
    if (!collides(nx, ny, nz)) {
      state.px = nx; state.py = ny; state.pz = nz;
      return;
    }
    


    if ((dx || dz) && !state.fly && state.onGround) {
      // 细步抬高跨小台阶（最多 0.6，半砖/薄台阶平滑通过）
      for (var up = 0.05; up <= 0.601; up += 0.05) {
        if (collides(nx, state.py + up, nz)) continue;
        state.py += up; state.px = nx; state.pz = nz;
        return;
      }
      // 满 1 格自动跳（潜行时不自动跳，避免意外坠落）
      if (state.autoJump !== false && !state.sneak && tryAutoJump(nx, nz)) return;
      if (dx) state.vx = 0; else state.vz = 0;
    } else if (dy < 0) {
      state.onGround = true; state.vy = 0;
    } else {
      state.vy = 0;
    }
  }

   
  function baseName(pid) { return state.world.nameOf(pid); }
  function propsOf(pid) { return state.world.propsOf(pid) || {}; }

  function doMine() {
    if (!state.on || LiteWorldInv.isOpen() || !state.engine) return false;
    var hit = state.engine.target;
    if (!hit) return false;
    var w = state.world, nm = baseName(hit.pid), pr = propsOf(hit.pid);
    var changes = [{ x: hit.x, y: hit.y, z: hit.z }];
    // v83：双格方块破坏联动——优先邻格探测（对老投影/props 丢失免疫），
    // 上/下邻是同类门或植物→联动；床探测四邻同类床；兜底再看 props。
    function basePidAt(x, y, z) {
      var p2 = w.get(x, y, z);
      return p2 ? w.nameOf(p2) : '';
    }
    if (/_door$/.test(nm) || /tall_grass|large_fern|sunflower|lilac|rose_bush|peony|tall_seagrass|pitcher_plant/.test(nm)) {
      var ty1 = basePidAt(hit.x, hit.y + 1, hit.z) === nm ? hit.y + 1 : -1;
      var ty2 = hit.y > 0 && basePidAt(hit.x, hit.y - 1, hit.z) === nm ? hit.y - 1 : -1;
      var ty = ty1 >= 0 ? ty1 : ty2;          // 上半→联动下方，下半→联动上方
      if (ty < 0) ty = hit.y + (pr.half === 'upper' ? -1 : 1);
      if (ty >= 0 && ty < w.sy && basePidAt(hit.x, ty, hit.z) === nm)
        changes.push({ x: hit.x, y: ty, z: hit.z });
    } else if (/_bed$/.test(nm)) {
      var bx = hit.x, bz = hit.z;
      var bd = [[1, 0], [-1, 0], [0, 1], [0, -1]];
      for (var bi = 0; bi < 4; bi++) {
        if (basePidAt(hit.x + bd[bi][0], hit.y, hit.z + bd[bi][1]) === nm) {
          bx = hit.x + bd[bi][0]; bz = hit.z + bd[bi][1]; break;
        }
      }
      if ((bx !== hit.x || bz !== hit.z) && basePidAt(bx, hit.y, bz) === nm)
        changes.push({ x: bx, y: hit.y, z: bz });
    }

    var uv = particleUV(hit.pid);
    for (var i = 0; i < changes.length; i++) {
      var c = changes[i];
      var pid = w.get(c.x, c.y, c.z);
      if (!pid) continue;
      w.set(c.x, c.y, c.z, 0, true);
      state.engine.markDirty(c.x, c.y, c.z);
    }
    fixNeighbors(hit.x, hit.y, hit.z);
    // v94：先判断红石影响（此时被挖节点还在 rsNodeSet 里），再同步移除节点
    for (var mi = 0; mi < changes.length; mi++) requestRedstone(changes[mi].x, changes[mi].y, changes[mi].z);
    for (var mi2 = 0; mi2 < changes.length; mi2++) syncRedstoneAt(changes[mi2].x, changes[mi2].y, changes[mi2].z);
    state.engine.burst(hit.point[0], hit.point[1], hit.point[2], uv, 14, [1, 1, 1]);
    global.LiteSfx && LiteSfx.play('break', nm);
    swing();
    global.LiteWorldInv && LiteWorldInv.showName(global.LiteWorldInv.handId());
    return true;
  }

  function particleUV(pid) {
    var els = state.world.geoms[pid];
    if (!els) return null;
    for (var i = 0; i < els.length; i++) {
      for (var f = 0; f < 6; f++) {
        var fd = els[i][6 + f];
        if (fd && fd[2] > fd[0]) return [fd[0], fd[1], fd[2], fd[3]];
      }
    }
    return null;
  }

  function swing() { state.engine.swing = 0.001; state.swing = 0.001; }

  var REPLACEABLE = /^(air|short_grass|tall_grass|fern|large_fern|dead_bush|snow|water|lava|fire|soul_fire|vine|seagrass|tall_seagrass|kelp|kelp_plant|cave_vines|cave_vines_plant|glow_lichen|hanging_roots|sweet_berry_bush|sugar_cane|wheat|carrots|potatoes|beetroots|nether_wart|redstone_wire|tripwire|light|structure_void)$/;

  function itemToBlock(id) {
    id = String(id || '').replace(/^minecraft:/, '');
    if (id === 'redstone') return 'redstone_wire';
    if (id === 'snowball') return 'snow';
    if (id === 'wheat_seeds' || id === 'beetroot_seeds' || id === 'melon_seeds' || id === 'pumpkin_seeds') return null;
    return id;
  }

  


  function tryUse(hit) {
    var w = state.world;
    var pid = hit ? hit.pid : 0;
    if (!pid) return false;
    var nm = w.nameOf(pid);
    var pr = w.propsOf(pid) || {};
    var isDoor = /_door$/.test(nm), isTrap = /trapdoor$/.test(nm),
        isGate = /fence_gate$/.test(nm), isLever = nm === 'lever',
        isButton = /_button$/.test(nm), isRepeater = nm === 'repeater',
        isComparator = nm === 'comparator', isDaylight = nm === 'daylight_detector';
    // 打火石 / 火药弹 右键点燃 TNT
    var heldId = (global.LiteWorldInv && LiteWorldInv.handId) ? LiteWorldInv.handId() : '';
    if ((heldId === 'flint_and_steel' || heldId === 'fire_charge') && nm === 'tnt') {
      if (igniteTnt(hit.x, hit.y, hit.z)) {
        global.LiteSfx && LiteSfx.play('click', 'stone');
        swing();
        state.useCd = 0.25;
        return true;
      }
    }
    if (!isDoor && !isTrap && !isGate && !isLever && !isButton && !isRepeater && !isComparator && !isDaylight) return false;

    var hx = hit.x, hy = hit.y, hz = hit.z;
    function flip(x, y, z, toggleKey) {
      var p = w.get(x, y, z);
      if (!p) return;
      var pp = w.propsOf(p) || {};
      var np = {}, k;
      for (k in pp) if (Object.prototype.hasOwnProperty.call(pp, k)) np[k] = pp[k];
      np[toggleKey] = np[toggleKey] === 'true' ? 'false' : 'true';
      var nid = w.intern(w.nameOf(p), np);
      w.set(x, y, z, nid, true);
      state.engine.markDirty(x, y, z);
    }
    function setProp(x, y, z, key, value) {
      var p = w.get(x, y, z); if (!p) return;
      var pp = w.propsOf(p) || {}, np = {};
      for (var k in pp) if (Object.prototype.hasOwnProperty.call(pp, k)) np[k] = pp[k];
      np[key] = value;
      w.set(x, y, z, w.intern(w.nameOf(p), np), true);
      state.engine.markDirty(x, y, z);
    }
    if (isDoor) {
      // v83：邻格探测确定另一扇半格——对 props 丢失（老投影）免疫：
      // 上邻是同类门→我是下半，联动上方；下邻是同类门→我是上半，联动下方。
      var isDoorAt = function (x, y, z) {
        var p2 = y >= 0 && y < w.sy ? w.get(x, y, z) : 0;
        return p2 && /_door$/.test(w.nameOf(p2)) ? p2 : 0;
      };
      var upP = isDoorAt(hx, hy + 1, hz), dnP = isDoorAt(hx, hy - 1, hz);
      var yLower, yUpper;
      if (upP && !dnP) { yLower = hy; yUpper = hy + 1; }        // 我是下半 → 联动上方
      else if (dnP && !upP) { yLower = hy - 1; yUpper = hy; }   // 我是上半 → 联动下方
      else {                                                     // 兜底：看 props
        if (pr.half === 'upper') { yLower = hy - 1; yUpper = hy; }
        else { yLower = hy; yUpper = hy + 1; }
      }
      var lp = isDoorAt(hx, yLower, hz);
      if (lp) {
        var cur = (w.propsOf(lp) || {}).open === 'true';
        var nv = cur ? 'false' : 'true';
        [[hx, yLower, hz], [hx, yUpper, hz]].forEach(function (c) {
          var p = isDoorAt(c[0], c[1], c[2]);
          if (!p) return;
          var pp = w.propsOf(p) || {}, q = {};
          for (var k in pp) if (Object.prototype.hasOwnProperty.call(pp, k)) q[k] = pp[k];
          q.open = nv;
          // v83：补齐 half（老投影可能丢失，导致上半门显示成下半样式）
          q.half = c[1] === yLower ? 'lower' : 'upper';
          w.set(c[0], c[1], c[2], w.intern(w.nameOf(p), q), true);
          state.engine.markDirty(c[0], c[1], c[2]);
        });
        global.LiteSfx && LiteSfx.play('open', 'oak_planks');
      }
    } else if (isTrap) {
      flip(hx, hy, hz, 'open');
      global.LiteSfx && LiteSfx.play('open', 'oak_planks');
    } else if (isGate) {
      flip(hx, hy, hz, 'open');
      global.LiteSfx && LiteSfx.play('open', 'oak_planks');
    } else if (isLever) {
      flip(hx, hy, hz, 'powered');
      global.LiteSfx && LiteSfx.play('click', 'stone');
    } else if (isButton) {
      flip(hx, hy, hz, 'powered');
      global.LiteSfx && LiteSfx.play('click', 'stone');
    } else if (isRepeater) {
      var d = parseInt(pr.delay || '1', 10); d = d >= 4 ? 1 : d + 1;
      setProp(hx, hy, hz, 'delay', String(d));
      global.LiteSfx && LiteSfx.play('click', 'stone');
    } else if (isComparator) {
      var mode = pr.mode === 'subtract' ? 'compare' : 'subtract';
      setProp(hx, hy, hz, 'mode', mode);
      global.LiteSfx && LiteSfx.play('click', 'stone');
    } else if (isDaylight) {
      flip(hx, hy, hz, 'inverted');
      global.LiteSfx && LiteSfx.play('click', 'stone');
    }
    requestRedstone();
    swing();
    return true;
  }

  function doPlace() {
    if (!state.on || LiteWorldInv.isOpen() || !state.engine) return false;
     
    if ((state.useCd || 0) <= 0 && tryUse(state.engine.target)) {
      state.useCd = 0.25; state.placeCd = 0.25; return true;
    }
    var hand = LiteWorldInv.handId();
    if (!hand) { hint('按 E 打开背包，选一个方块放到快捷栏', 2200); return false; }
    var base = itemToBlock(hand);
    if (!base) return false;
    var w = state.world;
    if (!global.MCGEO.resolve(base, {})) { hint('这个物品不能放置', 1600); return false; }
    var hit = state.engine.target;
    if (!hit) return false;

    var nmHit = baseName(hit.pid);
    var n = [[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]][hit.face];
    var tx = hit.x, ty = hit.y, tz = hit.z;
    if (!REPLACEABLE.test(nmHit)) { tx += n[0]; ty += n[1]; tz += n[2]; }
    if (tx < 0 || ty < 0 || tz < 0 || tx >= w.sx || ty >= w.sy || tz >= w.sz) return false;
    var existing = w.get(tx, ty, tz);
    if (existing && !REPLACEABLE.test(w.nameOf(existing))) return false;
     
    if (playerIntersects(tx, ty, tz)) { hint('这里是你自己站的位置', 1600); return false; }

    var yawF = facingOfYaw(state.yaw);
    var props = {};
    var targetBase = base;
    var changes = [];
    var fx = tx, fy = ty, fz = tz; // 实际写入格；半砖叠层时会改为被点击方块所在格

    if (/_bed$/.test(base)) {
      var dv = { north: [0, -1], south: [0, 1], east: [1, 0], west: [-1, 0] }[yawF];
      var hx = tx + dv[0], hz = tz + dv[1];
      if (hx < 0 || hz < 0 || hx >= w.sx || hz >= w.sz) return false;
      var e2 = w.get(hx, ty, hz);
      if (e2 && !REPLACEABLE.test(w.nameOf(e2))) return false;
      if (playerIntersects(hx, ty, hz)) return false;
      changes.push({ x: tx, y: ty, z: tz, id: base, props: { part: 'foot', facing: yawF, occupied: 'false' } });
      changes.push({ x: hx, y: ty, z: hz, id: base, props: { part: 'head', facing: yawF, occupied: 'false' } });
    } else if (/_door$/.test(base)) {
      if (ty + 1 >= w.sy) return false;
      var up = w.get(tx, ty + 1, tz);
      if (up && !REPLACEABLE.test(w.nameOf(up))) return false;
      changes.push({ x: tx, y: ty, z: tz, id: base, props: { facing: yawF, half: 'lower', hinge: 'left', open: 'false', powered: 'false' } });
      changes.push({ x: tx, y: ty + 1, z: tz, id: base, props: { facing: yawF, half: 'upper', hinge: 'left', open: 'false', powered: 'false' } });
    } else if (/tall_grass|large_fern|sunflower|lilac|rose_bush|peony/.test(base)) {
      if (ty + 1 >= w.sy) return false;
      changes.push({ x: tx, y: ty, z: tz, id: base, props: { half: 'lower' } });
      changes.push({ x: tx, y: ty + 1, z: tz, id: base, props: { half: 'upper' } });
    } else if (/_slab$/.test(base)) {
      // 原版半砖叠层：点在同类半砖上可合成双层(double)，而不是总在相邻格放新的。
      var slabProps = (nmHit === base) ? (w.propsOf(hit.pid) || {}) : null;
      var curType = slabProps ? slabProps.type : null;
      var placeType = n[1] < 0 ? 'top' : 'bottom'; // 点下表面放上半砖，否则放下半砖
      if (slabProps && curType && curType !== 'double') {
        // 手写半砖 + 同类半砖：互补则合成双层
        if (curType !== placeType) {
          changes.push({ x: hit.x, y: hit.y, z: hit.z, id: base, props: { type: 'double', waterlogged: slabProps.waterlogged || 'false' } });
          fx = hit.x; fy = hit.y; fz = hit.z;
        } else {
          // 同半边：放到相邻格（沿用上面算好的 tx/ty/tz）
          changes.push({ x: tx, y: ty, z: tz, id: base, props: { type: placeType, waterlogged: 'false' } });
        }
      } else if (slabProps && curType === 'double') {
        // 已是双层：当完整方块，在相邻格再放一块
        changes.push({ x: tx, y: ty, z: tz, id: base, props: { type: placeType, waterlogged: 'false' } });
      } else {
        changes.push({ x: tx, y: ty, z: tz, id: base, props: { type: placeType, waterlogged: 'false' } });
      }
    } else if (/_stairs$/.test(base)) {
      changes.push({ x: tx, y: ty, z: tz, id: base, props: { facing: yawF, half: n[1] < 0 ? 'top' : 'bottom', shape: 'straight', waterlogged: 'false' } });
    } else if (/trapdoor$/.test(base)) {
      changes.push({ x: tx, y: ty, z: tz, id: base, props: { facing: yawF, half: n[1] < 0 ? 'top' : 'bottom', open: 'false', powered: 'false', waterlogged: 'false' } });
    } else if (/fence_gate$/.test(base)) {
      changes.push({ x: tx, y: ty, z: tz, id: base, props: { facing: yawF, open: 'false', in_wall: 'false' } });
    } else if (/_log$|_wood$|_stem$|_hyphae$/.test(base)) {
      var axis = Math.abs(n[1]) > 0.5 ? 'y' : (Math.abs(n[0]) > 0.5 ? 'x' : 'z');
      changes.push({ x: tx, y: ty, z: tz, id: base, props: { axis: axis } });
    } else if (/_sign$/.test(base) && !/hanging/.test(base)) {
      if (n[1] < 0) {
        var rot = Math.round(((state.yaw * 180 / Math.PI) + 180) / 22.5) % 16;
        changes.push({ x: tx, y: ty, z: tz, id: base, props: { rotation: String((rot + 16) % 16), waterlogged: 'false' } });
      } else {
        changes.push({ x: tx, y: ty, z: tz, id: base, props: { facing: compOf(n), waterlogged: 'false' } });
      }
    } else if (/torch$/.test(base) && !/redstone/.test(base)) {
      if (n[1] < 0) changes.push({ x: tx, y: ty, z: tz, id: base.replace(/torch$/, 'wall_torch'), props: { facing: compOf(n) } });
      else changes.push({ x: tx, y: ty, z: tz, id: base, props: {} });
    } else if (base === 'lever') {
      // v78：拉杆是贴附方块，必须按点击面决定贴哪一面（原版 face=wall/floor/ceiling + facing）。
      // 顶面/底面：face=floor/ceiling，facing 与玩家朝向一致；侧面：face=wall，facing=贴附方向。
      var face, lf;
      if (n[1] > 0.5) { face = 'floor'; lf = yawF; }
      else if (n[1] < -0.5) { face = 'ceiling'; lf = yawF; }
      else { face = 'wall'; lf = compOf(n); }
      changes.push({ x: tx, y: ty, z: tz, id: base, props: { face: face, facing: lf, powered: 'false' } });
    } else if (/_banner$/.test(base)) {
      // v78：旗帜分地面旗与墙旗。点顶面放地面旗(rotation 16 档)；点侧面放墙旗(facing=贴附方向)；
      // 点底面按原版回落到地面旗。旗帜本体两格高由模型自身处理。
      var rot16 = Math.round(((state.yaw * 180 / Math.PI) + 180) / 22.5) % 16;
      if (Math.abs(n[1]) < 0.5) {
        changes.push({ x: tx, y: ty, z: tz, id: base.replace(/_banner$/, '_wall_banner'), props: { facing: compOf(n) } });
      } else {
        changes.push({ x: tx, y: ty, z: tz, id: base, props: { rotation: String((rot16 + 16) % 16) } });
      }
    } else if (/^(furnace|blast_furnace|smoker|chest|trapped_chest|ender_chest|barrel|dispenser|dropper|hopper|observer|piston|sticky_piston|carved_pumpkin|jack_o_lantern|loom|stonecutter|lectern|beehive|bee_nest|crafting_table|anvil|enchanting_table|end_rod|lightning_rod|decorated_pot|vault|trial_spawner)$/.test(base)) {
      var opp = { north: 'south', south: 'north', east: 'west', west: 'east' }[yawF];
      var extraProps = {};
      if (/piston|sticky_piston/.test(base)) extraProps.extended = 'false';
      if (base === 'observer') extraProps.powered = 'false';
      if (/dispenser|dropper/.test(base)) extraProps.triggered = 'false';
      changes.push({ x: tx, y: ty, z: tz, id: base, props: Object.assign({ facing: /piston|observer|dropper|dispenser/.test(base) ? yawF : opp }, extraProps) });
    } else if (/_fence$|_wall$|_pane$|_bars$/.test(base)) {
      changes.push({ x: tx, y: ty, z: tz, id: base, props: connectionProps(base, tx, ty, tz) });
    } else if (/ladder$/.test(base)) {
      changes.push({ x: tx, y: ty, z: tz, id: base, props: { facing: compOf(n), waterlogged: 'false' } });
    } else if (/button$/.test(base)) {
      changes.push({ x: tx, y: ty, z: tz, id: base, props: { face: compOf(n), facing: yawF, powered: 'false' } });
    } else if (/pressure_plate$/.test(base)) {
      changes.push({ x: tx, y: ty, z: tz, id: base, props: { powered: 'false' } });
    } else if (base === 'redstone_torch') {
      if (Math.abs(n[1]) < 0.5) changes.push({ x: tx, y: ty, z: tz, id: 'redstone_wall_torch', props: { facing: compOf(n), lit: 'true' } });
      else changes.push({ x: tx, y: ty, z: tz, id: base, props: { lit: 'true' } });
    } else if (base === 'repeater') {
      changes.push({ x: tx, y: ty, z: tz, id: base, props: { facing: yawF, delay: '1', locked: 'false', powered: 'false' } });
    } else if (base === 'comparator') {
      changes.push({ x: tx, y: ty, z: tz, id: base, props: { facing: yawF, mode: 'compare', powered: 'false' } });
    } else if (base === 'redstone_lamp') {
      changes.push({ x: tx, y: ty, z: tz, id: base, props: { lit: 'false' } });
    } else if (base === 'note_block') {
      changes.push({ x: tx, y: ty, z: tz, id: base, props: { instrument: 'harp', note: '0', powered: 'false' } });
    } else if (base === 'bell') {
      changes.push({ x: tx, y: ty, z: tz, id: base, props: { facing: yawF, attachment: 'floor', powered: 'false' } });
    } else if (base === 'daylight_detector') {
      changes.push({ x: tx, y: ty, z: tz, id: base, props: { inverted: 'false', power: '0' } });
    } else if (base === 'target') {
      changes.push({ x: tx, y: ty, z: tz, id: base, props: { power: '0' } });
    } else if (base === 'tnt') {
      changes.push({ x: tx, y: ty, z: tz, id: base, props: { unstable: 'false' } });
    } else {
      changes.push({ x: tx, y: ty, z: tz, id: base, props: {} });
    }

    for (var i = 0; i < changes.length; i++) {
      var c = changes[i];
      var pid = w.intern(c.id, c.props);
      w.set(c.x, c.y, c.z, pid, true);
      state.engine.markDirty(c.x, c.y, c.z);
    }
    fixNeighbors(fx, fy, fz);
    // v94：放置前先判断影响（新块已是红石节点），再同步节点集合
    for (var pi = 0; pi < changes.length; pi++) requestRedstone(changes[pi].x, changes[pi].y, changes[pi].z);
    for (var pi2 = 0; pi2 < changes.length; pi2++) syncRedstoneAt(changes[pi2].x, changes[pi2].y, changes[pi2].z);
    state.engine.burst(fx + 0.5, fy + 0.5, fz + 0.5, particleUV(w.get(fx, fy, fz)), 8, [1, 1, 1]);
    global.LiteSfx && LiteSfx.play('place', base);
    swing();
    return true;
  }

  function playerIntersects(x, y, z) {
    var x0 = state.px - 0.3, x1 = state.px + 0.3, y0 = state.py, y1 = state.py + 1.8;
    var z0 = state.pz - 0.3, z1 = state.pz + 0.3;
    return x1 > x && x0 < x + 1 && y1 > y && y0 < y + 1 && z1 > z && z0 < z + 1;
  }
  function compOf(n) {
    if (n[1] > 0.5) return 'floor';
    if (n[1] < -0.5) return 'ceiling';
    if (Math.abs(n[0]) > 0.5) return n[0] > 0 ? 'east' : 'west';
    return n[2] > 0 ? 'south' : 'north';
  }
  function facingOfYaw(yaw) {
    var d = ((yaw * 180 / Math.PI) % 360 + 360) % 360;
    if (d < 45 || d >= 315) return 'south';
    if (d < 135) return 'west';
    if (d < 225) return 'north';
    return 'east';
  }
  function connName(base) {
    if (/_fence$/.test(base)) return 'fence';
    if (/_wall$/.test(base)) return 'wall';
    if (/_pane$/.test(base) || /_bars$/.test(base)) return 'pane';
    return null;
  }
  function connects(base, x, y, z) {
    var pid = state.world.get(x, y, z);
    if (!pid) return false;
    var nm = state.world.nameOf(pid);
    var fam = connName(base);
    if (fam === 'fence') return /_fence$/.test(nm) || (state.world.full[pid] && !/leaves|glass/.test(nm));
    if (fam === 'pane') return /_pane$|_bars$/.test(nm) || (state.world.full[pid] && !/leaves|glass/.test(nm));
    if (fam === 'wall') return /_wall$/.test(nm) || (state.world.full[pid] && !/leaves|glass/.test(nm));
    return false;
  }
  function connectionProps(base, x, y, z) {
    var fam = connName(base), p = {};
    if (fam === 'fence' || fam === 'pane') {
      p.north = connects(base, x, y, z - 1) ? 'true' : 'false';
      p.south = connects(base, x, y, z + 1) ? 'true' : 'false';
      p.east = connects(base, x + 1, y, z) ? 'true' : 'false';
      p.west = connects(base, x - 1, y, z) ? 'true' : 'false';
    } else if (fam === 'wall') {
      p.north = connects(base, x, y, z - 1) ? 'low' : 'none';
      p.south = connects(base, x, y, z + 1) ? 'low' : 'none';
      p.east = connects(base, x + 1, y, z) ? 'low' : 'none';
      p.west = connects(base, x - 1, y, z) ? 'low' : 'none';
      p.up = 'true';
      p.waterlogged = 'false';
    }
    return p;
  }
  // ===== 红石信号系统（完整元件联动）=====
  var RS_NB6 = [[1,0,0],[-1,0,0],[0,0,1],[0,0,-1],[0,1,0],[0,-1,0]];
  var RS_FACING = { north:[0,0,-1], south:[0,0,1], east:[1,0,0], west:[-1,0,0], up:[0,1,0], down:[0,-1,0] };
  // 所有参与红石的元件（用于建立节点列表）
  var RS_ANY_RE = /^(redstone_wire|redstone_block|redstone_torch|redstone_wall_torch|repeater|comparator|redstone_lamp|piston|sticky_piston|observer|daylight_detector|target|lightning_rod|lever|note_block|dispenser|dropper|bell|_button$|pressure_plate$|_door$|_trapdoor$|_fence_gate$)/;
  function rsKey(x, y, z) { return x + ',' + y + ',' + z; }
  function rsIsDust(nm) { return nm === 'redstone_wire'; }
  function rsIsNode(nm) { return RS_ANY_RE.test(nm) || /_button$|pressure_plate$|_door$|_trapdoor$|_fence_gate$/.test(nm); }
  function rsConductor(nm) {
    return /stone|dirt|planks|cobble|sand|gravel|concrete|terracotta|brick|obsidian|gold_block|iron_block|diamond_block|netherite|quartz|bedrock|clay|hay|melon|pumpkin|log$|wood$|nether_brick|deepslate/.test(nm);
  }
  // 基础信号源（不含由信号驱动的元件）
  function rsBaseSource(nm, pr) {
    pr = pr || {};
    if (nm === 'redstone_block') return 15;
    if (nm === 'redstone_torch' || nm === 'redstone_wall_torch') return pr.lit !== 'false' ? 15 : 0;
    if (nm === 'daylight_detector') return parseInt(pr.power || 0, 10) || 0;
    if (nm === 'target') return parseInt(pr.power || 0, 10) || 0;
    if (/lightning_rod$/.test(nm)) return 15;
    if (nm === 'lever' || /_button$/.test(nm) || /pressure_plate$/.test(nm)) return pr.powered === 'true' ? 15 : 0;
    return 0;
  }
  function rsGet(w, x, y, z) {
    if (x < 0 || y < 0 || z < 0 || x >= w.sx || y >= w.sy || z >= w.sz) return null;
    var pid = w.get(x, y, z);
    if (!pid) return null;
    return { pid: pid, nm: w.nameOf(pid), pr: w.propsOf(pid) || {} };
  }
  function rsDustConnect(w, x, y, z) {
    var out = {};
    var dirs = { north:[0,0,-1], south:[0,0,1], west:[-1,0,0], east:[1,0,0] };
    for (var d in dirs) {
      var c = rsGet(w, x+dirs[d][0], y, z+dirs[d][2]);
      var conn = 'none';
      if (c && (rsIsDust(c.nm) || rsBaseSource(c.nm, c.pr) > 0 || rsConductor(c.nm))) conn = 'side';
      else {
        var up = rsGet(w, x+dirs[d][0], y+1, z+dirs[d][2]);
        var dn = rsGet(w, x+dirs[d][0], y-1, z+dirs[d][2]);
        if ((up && rsIsDust(up.nm)) || (dn && rsIsDust(dn.nm))) conn = 'side';
      }
      out[d] = conn;
    }
    return out;
  }
  // 全图扫描建立红石节点坐标列表（进入世界后调用一次）
  function rebuildRedstoneNodes() {
    var w = state.world;
    state.rsNodes = [];
    state.rsNodeSet = Object.create(null);   // v94：O(1) 节点索引，供红石影响判定
    if (!w) return;
    for (var y = 0; y < w.sy; y++)
      for (var z = 0; z < w.sz; z++)
        for (var x = 0; x < w.sx; x++) {
          var pid = w.get(x, y, z);
          if (pid && rsIsNode(w.nameOf(pid))) {
            state.rsNodes.push([x, y, z]);
            state.rsNodeSet[rsKey(x, y, z)] = 1;
          }
        }
  }
  // 计算所有格的信号强度：迭代至稳定（处理粉衰减、中继器放大、比较器传递、导体强充能）
  function computeRedstone(w) {
    var power = {};
    function set(k, v) { if (!power[k] || v > power[k]) power[k] = v; }
    // 1) 基础信号源
    var nodes = state.rsNodes || [];
    for (var i = 0; i < nodes.length; i++) {
      var c = rsGet(w, nodes[i][0], nodes[i][1], nodes[i][2]);
      if (!c) continue;
      var p = rsBaseSource(c.nm, c.pr);
      if (p > 0) set(rsKey(nodes[i][0], nodes[i][1], nodes[i][2]), p);
    }
    // 2) 迭代传播
    for (var iter = 0; iter < 8; iter++) {
      var changed = false;
      for (var j = 0; j < nodes.length; j++) {
        var nx = nodes[j][0], ny = nodes[j][1], nz = nodes[j][2], k = rsKey(nx, ny, nz);
        var cc = rsGet(w, nx, ny, nz); if (!cc) continue;
        var cur = power[k] || 0, nm = cc.nm, pr = cc.pr;
        if (rsIsDust(nm)) {
          var best = 0;
          for (var d = 0; d < 6; d++) {
            var ax = nx+RS_NB6[d][0], ay = ny+RS_NB6[d][1], az = nz+RS_NB6[d][2];
            var nb = rsGet(w, ax, ay, az); if (!nb) continue;
            var np = power[rsKey(ax, ay, az)] || 0; if (np <= 0) continue;
            var decay = rsBaseSource(nb.nm, nb.pr) > 0 ? 0 : 1;
            best = Math.max(best, np - decay);
          }
          if (best > cur) { set(k, best); changed = true; }
        } else if (nm === 'repeater') {
          var f = RS_FACING[pr.facing || 'north'];
          var inp = power[rsKey(nx-f[0], ny-f[1], nz-f[2])] || 0;
          var out = inp > 0 ? 15 : 0;
          if (out > cur) { set(k, out); changed = true; }
        } else if (nm === 'comparator') {
          var f2 = RS_FACING[pr.facing || 'north'];
          var inp2 = power[rsKey(nx-f2[0], ny-f2[1], nz-f2[2])] || 0;
          if (inp2 > cur) { set(k, inp2); changed = true; }
        } else if (rsConductor(nm)) {
          var best2 = 0;
          for (var e = 0; e < 6; e++) {
            var q = power[rsKey(nx+RS_NB6[e][0], ny+RS_NB6[e][1], nz+RS_NB6[e][2])] || 0;
            if (q > best2) best2 = q;
          }
          if (best2 > cur) { set(k, best2); changed = true; }
        }
      }
      if (!changed) break;
    }
    return power;
  }
  // 把计算结果写回各元件的激活状态
  // ===== 活塞机械运动（推/拉方块，有可见现象）=====
  // 不可推动的方块：基岩/黑曜石/屏障/命令方块/活塞头/传送门框等；红石元件与容器也不推（物品状态不在范围）
  var RS_UNPUSH_RE = /^(bedrock|obsidian|crying_obsidian|barrier|structure_block|structure_void|jigsaw_block|command_block|repeating_command_block|chain_command_block|end_portal|end_portal_frame|end_gateway|spawner|piston_head|moving_piston)$/;
  function rsCanPush(nm) {
    if (RS_UNPUSH_RE.test(nm)) return false;
    if (rsIsNode(nm)) return false; // 红石元件/容器不参与推动
    return true;
  }
  // 把一格方块移动到目标格（尽量保留"用户放置"标记），并刷新两处渲染区块
  function rsMoveBlock(w, sx0, sy0, sz0, dx0, dy0, dz0) {
    var pid = w.get(sx0, sy0, sz0);
    if (!pid) return false;
    var wasUser = (w.user && w.user[w.ptr(sx0, sy0, sz0)]) ? 1 : 0;
    if (!w.set(dx0, dy0, dz0, pid, wasUser)) return false;
    w.set(sx0, sy0, sz0, 0, false);
    if (w.user) w.user[w.ptr(sx0, sy0, sz0)] = 0;
    if (state.engine) { state.engine.markDirty(sx0, sy0, sz0); state.engine.markDirty(dx0, dy0, dz0); }
    return true;
  }
  // 放置/移除活塞头方块。原版活塞伸出时机身缩短为 piston_base，
  // 真正的推动头是前方一格独立的 piston_head 方块——此前漏放，导致"伸出后头没了"。
  function rsPlacePistonHead(w, x, y, z, facing, sticky) {
    var f = RS_FACING[facing || 'north'] || RS_FACING.north;
    var hx = x + f[0], hy = y + f[1], hz = z + f[2];
    if (hx < 0 || hy < 0 || hz < 0 || hx >= w.sx || hy >= w.sy || hz >= w.sz) return;
    var props = { facing: facing || 'north', short: 'false', type: sticky ? 'sticky' : 'normal' };
    var pid = w.intern('piston_head', props);
    if (w.set(hx, hy, hz, pid, true)) {
      if (state.engine) state.engine.markDirty(hx, hy, hz);
    }
  }
  function rsRemovePistonHead(w, x, y, z, facing) {
    var f = RS_FACING[facing || 'north'] || RS_FACING.north;
    var hx = x + f[0], hy = y + f[1], hz = z + f[2];
    var pid = w.get(hx, hy, hz);
    if (pid && w.nameOf(pid) === 'piston_head') {
      w.set(hx, hy, hz, 0, false);
      if (w.user) w.user[w.ptr(hx, hy, hz)] = 0;
      if (state.engine) state.engine.markDirty(hx, hy, hz);
    }
  }
  // 活塞伸出：把朝向方向上连续的方块链整体向前推一格（最多12格，末端需为空气）
  function rsPistonPush(w, x, y, z, facing) {
    var f = RS_FACING[facing || 'north'] || RS_FACING.north;
    var cx = x + f[0], cy = y + f[1], cz = z + f[2], chain = [];
    for (var i = 0; i < 12; i++) {
      if (cx < 0 || cy < 0 || cz < 0 || cx >= w.sx || cy >= w.sy || cz >= w.sz) return;
      var pid = w.get(cx, cy, cz);
      if (!pid) {
        for (var j = chain.length - 1; j >= 0; j--)
          rsMoveBlock(w, chain[j][0], chain[j][1], chain[j][2], chain[j][0] + f[0], chain[j][1] + f[1], chain[j][2] + f[2]);
        return;
      }
      if (!rsCanPush(w.nameOf(pid))) return; // 遇到不可推方块 -> 整链推不动
      chain.push([cx, cy, cz]);
      cx += f[0]; cy += f[1]; cz += f[2];
    }
  }
  // 粘性活塞缩回：把活塞头前方的方块拉回一格。
  // 若紧邻的是粘液块/蜂蜜块，则连带拉回其后粘着的一整串（最多12格）——原版粘液块联动。
  function rsPistonPull(w, x, y, z, facing) {
    var f = RS_FACING[facing || 'north'] || RS_FACING.north;
    var dx = x + f[0], dy = y + f[1], dz = z + f[2];
    if (w.get(dx, dy, dz)) return; // 活塞头位置需为空气
    var first = w.get(x + 2*f[0], y + 2*f[1], z + 2*f[2]);
    if (!first || !rsCanPush(w.nameOf(first))) return;
    var firstNm = w.nameOf(first);
    var sticky = (firstNm === 'slime_block' || firstNm === 'honey_block');
    var maxN = sticky ? 12 : 1, chain = [], cnm = firstNm;
    for (var j = 0; j < maxN; j++) {
      var cx = x + (2+j)*f[0], cy = y + (2+j)*f[1], cz = z + (2+j)*f[2];
      var pid = w.get(cx, cy, cz);
      if (!pid || !rsCanPush(w.nameOf(pid))) break;
      chain.push([cx, cy, cz]);
      cnm = w.nameOf(pid);
      if (!sticky || (cnm !== 'slime_block' && cnm !== 'honey_block')) break; // 普通方块/链条末端：到此为止
    }
    // 拉是向 -f 平移，必须从近到远移动（先腾空近格，避免覆盖）
    for (var k = 0; k < chain.length; k++)
      rsMoveBlock(w, chain[k][0], chain[k][1], chain[k][2], chain[k][0]-f[0], chain[k][1]-f[1], chain[k][2]-f[2]);
  }

  // ===== TNT 引爆系统（点燃->引信倒计时->爆炸->连锁）=====
  var RS_EXPLODE_IMMUNE = /^(bedrock|barrier|structure_block|structure_void|jigsaw_block|command_block|repeating_command_block|chain_command_block|end_portal|end_portal_frame|end_gateway|spawner)$/;
  function igniteTnt(x, y, z) {
    var w = state.world; if (!w) return false;
    var pid = w.get(x, y, z); if (!pid || w.nameOf(pid) !== 'tnt') return false;
    var pr = w.propsOf(pid) || {};
    if (pr.unstable === 'true') return false; // 已点燃
    var np = {}; for (var k in pr) np[k] = pr[k]; np.unstable = 'true';
    w.set(x, y, z, w.intern('tnt', np), true);
    if (state.engine) state.engine.markDirty(x, y, z);
    // 防重复：已在引信列表(含本轮处理列表)则只重置引信
    var lists = [state.tntFuses, state._fuseProcessing];
    for (var L = 0; L < lists.length; L++) {
      var arr = lists[L] || [];
      for (var i = 0; i < arr.length; i++)
        if (arr[i].x === x && arr[i].y === y && arr[i].z === z) { arr[i].t = 4; return true; }
    }
    if (!state.tntFuses) state.tntFuses = [];
    state.tntFuses.push({ x: x, y: y, z: z, t: 4, smoke: 0 });
    global.LiteSfx && LiteSfx.play('click', 'stone');
    return true;
  }
  function explodeTnt(x, y, z) {
    var w = state.world; if (!w) return;
    var R = 3.6, R2 = R * R;
    for (var dy = -4; dy <= 4; dy++) for (var dz = -4; dz <= 4; dz++) for (var dx = -4; dx <= 4; dx++) {
      var d2 = dx*dx + dy*dy + dz*dz; if (d2 > R2) continue;
      var ax = x+dx, ay = y+dy, az = z+dz;
      if (ax<0||ay<0||az<0||ax>=w.sx||ay>=w.sy||az>=w.sz) continue;
      var pid = w.get(ax, ay, az); if (!pid) continue;
      var nm = w.nameOf(pid);
      if (RS_EXPLODE_IMMUNE.test(nm)) continue;
      if (nm === 'tnt' && !(ax===x&&ay===y&&az===z)) { igniteTnt(ax, ay, az); continue; }
      w.set(ax, ay, az, 0, false);
      if (w.user) w.user[w.ptr(ax, ay, az)] = 0;
      if (state.engine) state.engine.markDirty(ax, ay, az);
      syncRedstoneAt(ax, ay, az);
    }
    if (state.engine) {
      var uv = (typeof particleUV === 'function') ? particleUV(w.get(x, y, z)) : null;
      // 爆炸粒子：大量烟尘 + 火花，颜色偏橙灰
      state.engine.burst(x+0.5, y+0.5, z+0.5, uv, 46, [1, 0.62, 0.25]);
      state.engine.burst(x+0.5, y+0.5, z+0.5, uv, 30, [0.45, 0.45, 0.48]);
    }
    global.LiteSfx && LiteSfx.play('explode', 'tnt');
    requestRedstone();
  }
  // 引信倒计时 + 冒烟，由主循环每帧调用
  function tickFuses(dt) {
    if (!state.tntFuses || !state.tntFuses.length) return;
    var list = state.tntFuses;
    state._fuseProcessing = list;
    state.tntFuses = [];
    var w = state.world;
    for (var i = 0; i < list.length; i++) {
      var f = list[i];
      f.t -= dt;
      // 引信冒烟（可见提示）
      f.smoke = (f.smoke || 0) + dt;
      if (f.smoke >= 0.12 && state.engine) {
        f.smoke = 0;
        state.engine.burst(f.x+0.5, f.y+0.9, f.z+0.5, null, 2, [0.75, 0.75, 0.78]);
      }
      if (f.t <= 0) explodeTnt(f.x, f.y, f.z);
      else state.tntFuses.push(f);
    }
    state._fuseProcessing = null;
  }

  function applyRedstone(w, power) {
    var nodes = state.rsNodes || [];
    for (var i = 0; i < nodes.length; i++) {
      var x = nodes[i][0], y = nodes[i][1], z = nodes[i][2];
      var c = rsGet(w, x, y, z); if (!c) continue;
      var nm = c.nm, pr = c.pr;
      // 接收端元件(活塞/门/音符盒等)不在传播链中，自身power恒为0，需看相邻格信号
      var on = (power[rsKey(x, y, z)] || 0) > 0 || rsExternalPower(w, x, y, z, power) > 0;
      var np = null, newNm = nm;
      if (rsIsDust(nm)) {
        var pw = power[rsKey(x, y, z)] || 0;
        var conn = rsDustConnect(w, x, y, z);
        np = { power:String(pw), north:conn.north, south:conn.south, west:conn.west, east:conn.east, waterlogged:pr.waterlogged||'false' };
      } else if (nm === 'redstone_lamp') {
        if ((pr.lit==='true') !== on) np = Object.assign({}, pr, { lit: on?'true':'false' });
      } else if (nm === 'redstone_torch' || nm === 'redstone_wall_torch') {
        // 火把只被相邻的"其它信号源"熄灭(不被自身供能的粉熄灭)，避免自锁闪烁
        var ext = false;
        for (var td = 0; td < 6; td++) {
          var tn = rsGet(w, x+RS_NB6[td][0], y+RS_NB6[td][1], z+RS_NB6[td][2]);
          if (!tn) continue;
          if (tn.nm === 'redstone_block' || tn.nm === 'redstone_torch' || tn.nm === 'redstone_wall_torch' ||
              tn.nm === 'lever' || /_button$|pressure_plate$/.test(tn.nm)) {
            if (rsBaseSource(tn.nm, tn.pr) > 0) { ext = true; break; }
          }
        }
        if ((pr.lit!=='false') === ext) np = Object.assign({}, pr, { lit: ext?'false':'true' });
      } else if (nm === 'piston' || nm === 'sticky_piston') {
        var wantExt = on ? 'true' : 'false';
        if (pr.extended !== wantExt) {
          var fc = pr.facing || 'north';
          var sticky = (nm === 'sticky_piston');
          if (wantExt === 'true') {
            rsPistonPush(w, x, y, z, fc);
            rsPlacePistonHead(w, x, y, z, fc, sticky);
          } else {
            rsRemovePistonHead(w, x, y, z, fc);
            if (sticky) rsPistonPull(w, x, y, z, fc);
          }
          np = Object.assign({}, pr, { extended: wantExt });
        }
      } else if (nm === 'repeater' || nm === 'comparator') {
        if ((pr.powered==='true') !== on) np = Object.assign({}, pr, { powered: on?'true':'false' });
      } else if (nm === 'observer') {
        if ((pr.powered==='true') !== on) np = Object.assign({}, pr, { powered: on?'true':'false' });
      } else if (/iron_door$|iron_trapdoor$|fence_gate$|_door$|_trapdoor$/.test(nm)) {
        // 只有铁门/铁活板门/栅栏门可被红石开关；木门保持手动
        if (/iron_|fence_gate/.test(nm) && (pr.open==='true') !== on) np = Object.assign({}, pr, { open: on?'true':'false', powered: on?'true':'false' });
      } else if (nm === 'dispenser' || nm === 'dropper' || nm === 'note_block' || nm === 'bell') {
        if (on && pr.triggered!=='true') np = Object.assign({}, pr, { triggered:'true', powered:'true' });
        else if (!on && (pr.triggered==='true'||pr.powered==='true')) np = Object.assign({}, pr, { triggered:'false', powered:'false' });
      } else if (nm === 'tnt') {
        if (on) igniteTnt(x, y, z); // 红石信号点燃 TNT（引信列表防重复）
      }
      if (!np) continue;
      var same = true;
      for (var kk in np) if ((pr[kk]||'') !== String(np[kk])) { same = false; break; }
      if (same) continue;
      var nid = w.intern(newNm, np);
      if (nid !== c.pid) { w.set(x, y, z, nid, true); state.engine.markDirty(x, y, z); }
    }
  }
  // 计算某格受到的外部(相邻/强充能)信号，用于红石火把熄灭判定
  function rsExternalPower(w, x, y, z, power) {
    var best = 0;
    for (var d = 0; d < 6; d++) {
      var p = power[rsKey(x+RS_NB6[d][0], y+RS_NB6[d][1], z+RS_NB6[d][2])] || 0;
      if (p > best) best = p;
    }
    return best;
  }
  // 主入口：重算全部红石
  function updateRedstone() {
    var w = state.world;
    if (!w || !state.rsNodes) return;
    var power = computeRedstone(w);
    applyRedstone(w, power);
    // 火把熄灭后可能改变信号源，再算一轮稳定
    power = computeRedstone(w);
    applyRedstone(w, power);
  }
  // v94：红石重算请求合并 + 延迟 + 影响判定，避免每次挖/放都跑两遍全图迭代。
  // 传坐标时：只有变化点自身或其 6 邻域存在红石节点，红石状态才可能改变 → 才标记重算。
  // 珍珠炮 48206 节点稀疏分布在 426 万方块中，挖普通石头/泥土邻域无节点 → 直接跳过（省 3.5 秒）。
  // 无参数调用（TNT 爆炸等）强制重算。
  function requestRedstone(x, y, z) {
    if (x === undefined || !state.rsNodeSet) { state.rsDirty = true; return; }
    var set = state.rsNodeSet;
    if (set[rsKey(x, y, z)]) { state.rsDirty = true; return; }
    for (var d = 0; d < 6; d++) {
      if (set[rsKey(x + RS_NB6[d][0], y + RS_NB6[d][1], z + RS_NB6[d][2])]) { state.rsDirty = true; return; }
    }
    // 导体被挖可能影响"强充能"传导：再查第二层（距离2），覆盖绝大多数情况。
    for (var d2 = 0; d2 < 6; d2++) {
      var ax = x + RS_NB6[d2][0], ay = y + RS_NB6[d2][1], az = z + RS_NB6[d2][2];
      for (var d3 = 0; d3 < 6; d3++) {
        if (set[rsKey(ax + RS_NB6[d3][0], ay + RS_NB6[d3][1], az + RS_NB6[d3][2])]) { state.rsDirty = true; return; }
      }
    }
  }
  function flushRedstone() {
    if (!state.rsDirty) return;
    state.rsDirty = false;
    try { updateRedstone(); } catch (e) { /* 红石异常不影响世界运行 */ }
  }
  // 增量维护：place/mine 后同步节点列表（v94：用 rsNodeSet 做 O(1) 判定，
  // 旧版每次线性扫描 48206 节点，挖一下也卡）
  function syncRedstoneAt(x, y, z) {
    if (!state.rsNodes) state.rsNodes = [];
    if (!state.rsNodeSet) state.rsNodeSet = Object.create(null);
    var w = state.world;
    var pid = w ? w.get(x, y, z) : 0;
    var isNode = !!(pid && rsIsNode(w.nameOf(pid)));
    var key = rsKey(x, y, z);
    var had = !!state.rsNodeSet[key];
    if (isNode && !had) { state.rsNodes.push([x, y, z]); state.rsNodeSet[key] = 1; }
    else if (!isNode && had) {
      delete state.rsNodeSet[key];
      for (var i = 0; i < state.rsNodes.length; i++) {
        if (state.rsNodes[i][0]===x && state.rsNodes[i][1]===y && state.rsNodes[i][2]===z) { state.rsNodes.splice(i, 1); break; }
      }
    }
  }

  function fixNeighbors(x, y, z) {
    var w = state.world, dirs = [[0, -1], [0, 1], [1, 0], [-1, 0]];
    for (var i = 0; i < dirs.length; i++) {
      var nx = x + dirs[i][0], nz = z + dirs[i][1];
      var pid = w.get(nx, y, nz); if (!pid) continue;
      var nm = w.nameOf(pid);
      if (!connName(nm)) continue;
      var np = w.intern(nm, connectionProps(nm, nx, y, nz));
      if (np !== pid) { w.set(nx, y, nz, np, true); state.engine.markDirty(nx, y, nz); }
    }
  }

  function doPick() {
    var hit = state.engine && state.engine.target;
    if (!hit) return;
    var w = state.world, nm = w.nameOf(hit.pid);
    var item = nm
      .replace(/^wall_/, '').replace(/^soul_wall_torch$/, 'soul_torch')
      .replace(/^redstone_wall_torch$/, 'redstone_torch')
      .replace(/^redstone_wire$/, 'redstone')
      .replace(/^wall_hanging_sign$/, 'hanging_sign');
    if (nm === 'redstone_wire') item = 'redstone';
    if (nm === 'wall_torch') item = 'torch';
    if (nm === 'soul_wall_torch') item = 'soul_torch';
    if (nm === 'redstone_wall_torch') item = 'redstone_torch';
    if (nm === 'wall_sign' || nm === 'wall_hanging_sign') item = nm.replace('wall_', '');
    if (/tall_grass/.test(nm)) item = 'short_grass';
    var found = global.LiteItems.get(item);
    if (!found) {
      var stem = nm.replace(/_stairs$|_slab$|_wall$|_fence$|_pane$/, '');
      if (global.LiteItems.get(stem)) item = stem;
      else if (global.LiteItems.get(nm)) item = nm;
      else { hint('这个方块没有对应的物品', 1600); return; }
    }
    LiteWorldInv.setHandId(item);
    updateHand();
    global.LiteSfx && LiteSfx.play('ui', 'click');
  }

  function updateHand() {
    if (!state.engine) return;
    var id = LiteWorldInv.handId();
    var it = global.LiteItems.get(id);
    var isBlock = !!(it && it.block && !it.uv);
    if (it && it.uv) isBlock = false;
    state.engine.setHand(id || '', isBlock);
  }
  global.LiteWorldInv && (global.LiteWorldInv.onSelect = function () { updateHand(); });

   
  function loop(t) {
    if (!state.on) return;
    state.raf = requestAnimationFrame(loop);
    var raw = (t - state.lastT) / 1000;
    if (raw > 0.5) raw = 0.5;                  
    state.lastT = t; state.time += raw;
     
    var steps = Math.min(6, Math.max(1, Math.ceil(raw / 0.05)));
    var sdt = raw / steps;

    if (!LiteWorldInv.isOpen() && !els.pause.classList.contains('on')) {
      for (var si = 0; si < steps; si++) update(sdt);
    }
    // v94：红石重算延迟到主循环合并执行（一次挖/放不再同步跑两遍全图迭代）。
    // 放最前面，使 applyRedstone 产生的方块变化能在本帧的 rebuildDirty/render 中体现。
    flushRedstone();
    if (state.engine) {
      state.engine.rebuildDirty(6);
      state.engine.tickParticles(raw);
      if (state.tntFuses && state.tntFuses.length) tickFuses(raw);
      if (state.engine.swing > 0) {
        state.engine.swing += raw * 4.2;
        if (state.engine.swing >= 1) state.engine.swing = 0;
      }
      var e = eye(), fov = state.sprint ? 76 : 70;
      var aspect = els.canvas.width / Math.max(1, els.canvas.height);
      state.engine.setCamera(e, state.yaw, state.pitch, fov, aspect);
      // v92 流式加载 ③：每帧只构建「视锥内 + 近距离」的待建区块，时间预算封顶。
      // 看不见的区块永不构建 → 显存/内存恒定，超大投影不再一次性吃爆。
      if (state.engine.pending && state.engine.pending.length) {
        var budget = state.engine.streamFirstFrames > 0 ? 12 : 5;
        if (state.engine.streamFirstFrames > 0) state.engine.streamFirstFrames--;
        state.engine.buildInView(budget);
      } else {
        // 视线内已全部建好：低频回收远处区块，保持显存恒定（避免逛一圈后累积爆掉）。
        state.engine._recycleT = (state.engine._recycleT || 0) + raw;
        if (state.engine._recycleT > 1.5) { state.engine._recycleT = 0; state.engine.recycleDistant(4); }
      }
      state.engine.fogNear = state.engine.fogNear || 78;
      state.engine.hideHand = LiteWorldInv.isOpen() || els.pause.classList.contains('on');
      state.engine.render(state.time);
    }
     
    if (global.LiteWorldInv) LiteWorldInv.frame(raw);

    state.frames++;
    if (t - state.fpsT > 500) {
      state.fps = Math.round(state.frames * 1000 / (t - state.fpsT));
      state.frames = 0; state.fpsT = t;
      if (state.debug) {
        els.debug.textContent =
          '拾木空间 世界 · ' + state.fps + ' FPS\n' +
          'XYZ ' + state.px.toFixed(2) + ' / ' + state.py.toFixed(2) + ' / ' + state.pz.toFixed(2) + '\n' +
          '区块 ' + Math.floor(state.px / 16) + ' ' + Math.floor(state.py / 16) + ' ' + Math.floor(state.pz / 16) + '\n' +
          '朝向 ' + facingOfYaw(state.yaw) + '  ' + (state.fly ? '飞行' : '行走') + (state.sprint ? ' 疾跑' : '');
      }
    }
  }

   
  function showPause() {
    els.pause.classList.add('on');
    hidePointer();
    state.miningHeld = state.placeHeld = false;
    state.keys = {};
    state._unlockT = now();
  }
  function hidePause() { els.pause.classList.remove('on'); }

  function stop() {
    


    var adopted = false;
    try {
      if (state.world && global.MCApp && MCApp.showModel) {
        var r = worldToModel(state.world, '（创造编辑）');
        if (r) { MCApp.showModel(r.mdl, r.mdl.name); adopted = true; }
      }
    } catch (e) { console.error('写回创造编辑失败', e); }

    state.on = false;
    global.LITE_WORLD_ON = false;
    cancelAnimationFrame(state.raf);
    hidePointer();
    if (els.root) {
      els.root.classList.remove('on', 'playing', 'inv', 'locked', 'touch');
      els.root.style.display = '';
    }
    // 注意：不要替换 canvas / 不要 loseContext()。
    // 事件监听器都绑在这块 canvas 上，替换会导致“退出再进入后移动/按钮全失效”。
    // Engine 构造时会重新 getContext 并重建全部 program/buffer/texture，直接复用即可。
    state.engine = null;
    state.world = null;
    if (els.pause) els.pause.classList.remove('on');
    document.body.style.overflow = '';
    if (global.MCApp && MCApp.toast) MCApp.toast(
      adopted ? '已退出世界，建/挖的改动已保存到投影预览' : '已退出世界，回到投影预览', 'ok');
    setTimeout(function () { if (els.root && !state.on) els.root.style.display = 'none'; }, 20);
  }

  



  function worldToModel(w, suffix) {
    if (!w) return null;
    var u = w.user, sx = w.sx, sy = w.sy, sz = w.sz;
    var x0 = 1e9, y0 = 1e9, z0 = 1e9, x1 = -1e9, y1 = -1e9, z1 = -1e9;
    for (var y = 0; y < sy; y++) for (var z = 0; z < sz; z++) {
      var base = (y * sz + z) * sx;
      for (var x = 0; x < sx; x++) {
        if (!u[base + x]) continue;
        if (x < x0) x0 = x; if (x > x1) x1 = x;
        if (y < y0) y0 = y; if (y > y1) y1 = y;
        if (z < z0) z0 = z; if (z > z1) z1 = z;
      }
    }
    if (x0 > x1) return null;
    var dx = x1 - x0 + 1, dy = y1 - y0 + 1, dz = z1 - z0 + 1;
    var map = {}, pal = ['minecraft:air'], voxels = new Map(), props = {};
    // 预览端 04-renderer 只认 model.props[p]，palette 里的 [状态] 串不会被解析；
    // 因此写回时必须同时产出 props 映射，否则门/活板门等状态方块会退回默认值。
    function stateProps(st) {
      var br = st.indexOf('[');
      if (br < 0) return null;
      var end = st.lastIndexOf(']');
      if (end <= br) return null;
      var body = st.substring(br + 1, end), out = {};
      body.split(',').forEach(function (kv) {
        var eq = kv.indexOf('=');
        if (eq > 0) out[kv.substring(0, eq).trim()] = kv.substring(eq + 1).trim();
      });
      return Object.keys(out).length ? out : null;
    }
    for (y = y0; y <= y1; y++) for (z = z0; z <= z1; z++) for (x = x0; x <= x1; x++) {
      if (!u[(y * sz + z) * sx + x]) continue;
      var pid = w.get(x, y, z);
      if (!pid) continue;
      var stt = w.stateOf(pid);
      if (stt === 'minecraft:air') continue;
      if (map[stt] === undefined) {
        map[stt] = pal.length;
        pal.push(stt);
        var pp = stateProps(stt);
        if (pp) props[map[stt]] = pp;
      }
      voxels.set(((y - y0) * dz + (z - z0)) * dx + (x - x0), map[stt]);
    }
    return {
      mdl: {
        name: (state.proj && state.proj.name || '拾木空间 世界') + (suffix || ''),
        author: (state.proj && state.proj.author) || '拾木空间',
        palette: pal, voxels: voxels, size: [dx, dy, dz],
        props: props,
        format: 'litematic', regions: 1, blockTypeCount: Math.max(0, pal.length - 1),
        count: voxels.size
      },
      dims: { sx: dx, sy: dy, sz: dz }
    };
  }

  function exportWorld() {
    var r = worldToModel(state.world, '（创造）');
    if (!r) { MCApp.toast('世界是空的', 'err'); return; }
    MCApp.exportProjection('1.21.11', r.mdl, r.dims);
    MCApp.toast('正在导出 ' + r.dims.sx + '×' + r.dims.sy + '×' + r.dims.sz + ' 的投影…', 'ok');
  }

  global.LiteWorld = {
    start: start, stop: stop,
    active: function () { return state.on; },
    state: state,
    worldToModel: worldToModel,
    exportWorld: exportWorld
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
