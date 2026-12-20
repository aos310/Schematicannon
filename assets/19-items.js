








(function (global) {
  'use strict';

  var ITEMS = [], MAP = {}, CATS = [];
  var atlas = null, itemAtlas = null;
  var iconCache = {};
  var ready = false, waiters = [];

  


  function loadImg(urls, inlineData) {
    return new Promise(function (resolve, reject) {
      function next(i) {
        if (i >= urls.length) { reject(new Error('加载失败 ' + urls.join(','))); return; }
        var img = new Image();
        img.onload = function () { resolve(img); };
        img.onerror = function () { i++; next(i); };
        img.src = urls[i];
      }
      if (inlineData) {
        var di = new Image();
        di.onload = function () { resolve(di); };
        di.onerror = function () { next(0); };   
        di.src = inlineData;
      } else next(0);
    });
  }

  function init() {
    if (ready) return Promise.resolve();
    var D = global.LITE_ITEMS;
    if (!D) return Promise.reject(new Error('缺少物品数据'));
    CATS = D.cats;
    for (var i = 0; i < D.items.length; i++) {
      var r = D.items[i];
      // order 必须是 items-atlas 里的真实槽位。优先由 uv 反推（最权威，与数据版本无关），
      // 其次用数据第6字段，最后才回退到紧凑索引 i。这样即使数据被删减也不会错位。
      var realOrder;
      if (r[4]) realOrder = Math.round(r[4][1] * 64) * 64 + Math.round(r[4][0] * 64);
      else if (r.length > 5 && typeof r[5] === 'number') realOrder = r[5];
      else realOrder = i;
      var it = { id: r[0], name: r[1], cat: r[2], block: !!r[3], uv: r[4] || null, order: realOrder };
      ITEMS.push(it); MAP[it.id] = it;
    }
    var WA = global.LITE_WORLD_ASSETS || {};
    return Promise.all([
      loadImg(['assets/blocks-atlas.webp', 'assets/blocks-atlas.png'], global.LITE_ATLAS_DATA),
      loadImg(['assets/items-atlas.png'], WA.itemsAtlas)
    ]).then(function (imgs) {
      atlas = imgs[0]; itemAtlas = imgs[1];
      ready = true;
      waiters.splice(0).forEach(function (fn) { fn(); });
    });
  }

  function get(id) { id = String(id || '').replace(/^minecraft:/, ''); return MAP[id] || null; }
  function all() { return ITEMS; }
  function catName(c) { return CATS[c] || '其他'; }

  function isFullBlock(id) {
    try {
      var g = global.MCGEO.resolve(id, {});
      return !!(g && g.full);
    } catch (e) { return false; }
  }

   
  var C30 = Math.cos(Math.PI / 6), S30 = 0.5;
  function iso(x, y, z, S, cx, cy, scale) {
    return [
      cx + (x - z) * C30 * scale,
      cy + ((x + z) * S30 - y) * scale
    ];
  }

  function drawBlockIcon(cv, id, S) {
    var g = cv.getContext('2d');
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, S, S);
    if (!atlas || !atlas.naturalWidth) return false;
    var geo = null;
    var pid = String(id).replace(/^minecraft:/, '');
    // 活塞类物品图标：原版用 piston_inventory（cube_bottom_top：顶面=头面、四周=机身）。
    // 项目数据集没有 piston_inventory 模型；此前用 facing='up' 旋转 block/piston，
    // 旋转后头面 UV 角点未跟随几何，导致头面纹理歪到侧面。这里直接内联等价几何，
    // 走无旋转的 AABB 快路径，彻底避免 UV 错乱。
    // v79：拉杆物品图标用 floor+east 展示姿态——底座平放在下、手柄朝右上斜翘，
    // 与原版物品栏图标一致。默认 floor+north 会把底座侧立、手柄朝上，方向错误。
    try { geo = global.MCGEO.resolve(id, pid === 'lever' ? { face: 'floor', facing: 'east' } : {}); } catch (e) { geo = null; }
    if (pid === 'piston' || pid === 'sticky_piston') {
      var UV_SIDE = [0.0610352, 0.3344727, 0.0756836, 0.3491211, 0, 0];
      var UV_BOT  = [0.0219727, 0.3344727, 0.0366211, 0.3491211, 3, 0];
      var UV_TOP  = pid === 'sticky_piston'
        ? [0.1000977, 0.3344727, 0.1147461, 0.3491211, 2, 0]
        : [0.0805664, 0.3344727, 0.0952148, 0.3491211, 2, 0];
      geo = { elements: [[0, 0, 0, 16, 16, 16,
        UV_SIDE, UV_SIDE, UV_TOP, UV_BOT, UV_SIDE, UV_SIDE]] };
    }
    if (!geo || !geo.elements || !geo.elements.length) return false;

    g.imageSmoothingEnabled = false;
    var AW = atlas.naturalWidth, AH = atlas.naturalHeight;
    var scale = S * 0.74;
    var cx = S / 2, cy = S * 0.54;
    var faces = [], ei, f, e, fd;
    for (ei = 0; ei < geo.elements.length; ei++) {
      e = geo.elements[ei];
      if (!e) continue;
      for (f = 0; f < 6; f++) {
        fd = e[6 + f];
        if (!fd) continue;
        var n = nrm(f);
        if (n[0] + n[1] + n[2] <= 0 && !(fd[5] === 1)) continue;   
        var X = e[12], Q = X && X.q ? X.q[f] : null, UVF = (X && X.of) ? X.of[f] : f;
        var pts = [], uv = [], depth = 0;
        for (var v = 0; v < 4; v++) {
          var c = corner(f, v);
          var px, py, pz;
          if (Q) { px = Q[v][0] / 16; py = Q[v][1] / 16; pz = Q[v][2] / 16; }
          else {
            px = (e[0] + c[0] * (e[3] - e[0])) / 16;
            py = (e[1] + c[1] * (e[4] - e[1])) / 16;
            pz = (e[2] + c[2] * (e[5] - e[2])) / 16;
          }
          pts.push(iso(px, py, pz, S, cx, cy, scale));
          var t = CORNER_UV[UVF][v];
          uv.push([fd[0] + t[0] * (fd[2] - fd[0]), fd[1] + t[1] * (fd[3] - fd[1])]);
          depth += px + py + pz;
        }
        faces.push({ pts: pts, uv: uv, depth: depth / 4, sh: SH[f], alpha: fd[5] ? 1 : (TRANSLUCENT.test(id) ? 0.6 : 1) });
      }
    }
    faces.sort(function (a, b) { return a.depth - b.depth; });

    for (var i = 0; i < faces.length; i++) {
      var F = faces[i], P = F.pts, UV = F.uv;
       
      var uMin = 1e9, uMax = -1e9, vMin = 1e9, vMax = -1e9, k;
      for (k = 0; k < 4; k++) {
        if (UV[k][0] < uMin) uMin = UV[k][0];
        if (UV[k][0] > uMax) uMax = UV[k][0];
        if (UV[k][1] < vMin) vMin = UV[k][1];
        if (UV[k][1] > vMax) vMax = UV[k][1];
      }
      var p00 = null, p10 = null, p01 = null;
      for (k = 0; k < 4; k++) {
        var u = UV[k][0], v = UV[k][1];
        if (!p00 && Math.abs(u - uMin) < 1e-5 && Math.abs(v - vMin) < 1e-5) p00 = P[k];
        if (!p10 && Math.abs(u - uMax) < 1e-5 && Math.abs(v - vMin) < 1e-5) p10 = P[k];
        if (!p01 && Math.abs(u - uMin) < 1e-5 && Math.abs(v - vMax) < 1e-5) p01 = P[k];
      }
      if (!p00 || !p10 || !p01) continue;
      var AW = atlas.naturalWidth, AH = atlas.naturalHeight;
      var sx = Math.round(uMin * AW), sy = Math.round(vMin * AH);
      var sw = Math.max(1, Math.round((uMax - uMin) * AW) - 1);
      var shh = Math.max(1, Math.round((vMax - vMin) * AH) - 1);
      if (sx < 0) sx = 0; if (sy < 0) sy = 0;

      g.save();
      g.beginPath();
      g.moveTo(P[0][0], P[0][1]);
      for (var m = 1; m < 4; m++) g.lineTo(P[m][0], P[m][1]);
      g.closePath();
      g.clip();
      g.globalAlpha = F.alpha;
      g.setTransform((p10[0] - p00[0]) / sw, (p10[1] - p00[1]) / sw,
                     (p01[0] - p00[0]) / shh, (p01[1] - p00[1]) / shh,
                     p00[0], p00[1]);
      try { g.drawImage(atlas, sx, sy, sw, shh, 0, 0, sw, shh); } catch (err) {}
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.globalAlpha = 1;
      if (F.sh < 0.995) {
        g.fillStyle = 'rgba(0,0,0,' + (1 - F.sh).toFixed(3) + ')';
        g.fillRect(0, 0, S, S);
      }
      g.restore();
    }
    return true;
  }

  var FDV = [
    [[1,0,0],[1,1,0],[1,1,1],[1,0,1]],
    [[0,0,1],[0,1,1],[0,1,0],[0,0,0]],
    [[0,1,0],[0,1,1],[1,1,1],[1,1,0]],
    [[0,0,1],[0,0,0],[1,0,0],[1,0,1]],
    [[1,0,1],[1,1,1],[0,1,1],[0,0,1]],
    [[0,0,0],[0,1,0],[1,1,0],[1,0,0]]
  ];
  var CORNER_UV = [
    [[0,1],[0,0],[1,0],[1,1]],
    [[0,1],[0,0],[1,0],[1,1]],
    [[0,0],[0,1],[1,1],[1,0]],
    [[0,1],[0,0],[1,0],[1,1]],
    [[1,1],[1,0],[0,0],[0,1]],
    [[0,1],[0,0],[1,0],[1,1]]
  ];
  var SH = [0.80, 0.66, 1.0, 0.48, 0.90, 0.60];
  function nrm(f) { return [[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]][f]; }
  function corner(f, v) { return FDV[f][v]; }
  var TRANSLUCENT = /glass|ice|slime_block|honey_block/;

  function drawFlatIcon(cv, it, S) {
    var g = cv.getContext('2d');
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, S, S);
    if (!itemAtlas || !it.uv) return false;
    g.imageSmoothingEnabled = false;
    

    var c = it.order, CELL = 32;
    var x0 = (c % 64) * CELL, y0 = Math.floor(c / 64) * CELL;
    if (x0 + CELL > itemAtlas.width || y0 + CELL > itemAtlas.height) return false;
    

    g.imageSmoothingEnabled = true;
    if ('imageSmoothingQuality' in g) g.imageSmoothingQuality = 'high';
    g.drawImage(itemAtlas, x0, y0, CELL, CELL, 0, 0, S, S);
    return true;
  }

  function iconCanvas(id, size) {
    id = String(id || '').replace(/^minecraft:/, '');
    size = size || 48;
    var key = id + '@' + size;
    if (iconCache[key]) return iconCache[key];
    var cv = document.createElement('canvas');
    cv.width = size; cv.height = size;
    var it = MAP[id];
    var ok = false;
    if (it) {
      if (it.uv) ok = drawFlatIcon(cv, it, size);
      if (!ok && (it.block || isFullBlock(id))) ok = drawBlockIcon(cv, id, size);
      if (!ok && it.uv) ok = drawFlatIcon(cv, it, size);
    }
    if (!ok) {
      var g = cv.getContext('2d');
      g.fillStyle = 'rgba(150,150,150,.55)';
      g.fillRect(size * 0.2, size * 0.2, size * 0.6, size * 0.6);
    }
    iconCache[key] = cv;
    return cv;
  }
  function iconClone(id, size) {
    var src = iconCanvas(id, size);
    var cv = document.createElement('canvas');
    cv.width = src.width; cv.height = src.height;
    cv.getContext('2d').drawImage(src, 0, 0);
    return cv;
  }

   
  function placeable(id) {
    id = String(id || '').replace(/^minecraft:/, '');
    if (!global.MCGEO) return false;
    try { return !!global.MCGEO.resolve(id, {}); } catch (e) { return false; }
  }

  global.LiteItems = {
    init: init, all: all, get: get, catName: catName,
    iconCanvas: iconCanvas, iconClone: iconClone, placeable: placeable,
    ready: function () { return ready; },
    onReady: function (fn) { if (ready) fn(); else waiters.push(fn); },
    atlas: function () { return atlas; },
    itemAtlas: function () { return itemAtlas; }
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
