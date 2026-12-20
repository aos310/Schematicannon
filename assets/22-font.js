








(function (global) {
  'use strict';

  var sheet = null, D = null, ready = false, waiters = [];
  var LINE = 9;                   
  var shadowCache = {}, textCache = {}, cacheN = 0;

  function load() {
    if (ready) return Promise.resolve();
    if (load.p) return load.p;
    load.p = new Promise(function (res, rej) {
      var d = global.LITEFONT;
      if (!d) { rej(new Error('缺少 font-data.js')); return; }
      D = d;
      var img = new Image();
      img.onload = function () { sheet = img; ready = true; res(); };
      img.onerror = function () { rej(new Error('字体贴图加载失败')); };
      img.src = d.sheet;
    });
    return load.p;
  }

  function isAscii(c) { return c >= 0x20 && c < 0x7f; }

  function glyphAdv(c) {
    if (c === 32) return 4;
    if (isAscii(c)) {
      var g = D.ascii[c];
      return g ? g[2] : 4;
    }
    var cj = D.cjk[c];
    return cj ? cj[2] : 8;
  }

  function width(str) {
    if (!ready) return 0;
    var w = 0;
    for (var i = 0; i < str.length; i++) w += glyphAdv(str.charCodeAt(i));
    return w;
  }

   
  function renderText(str, color) {
    var w = Math.max(1, width(str)), h = LINE;
    var cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    var g = cv.getContext('2d');
    g.imageSmoothingEnabled = false;
    var x = 0;
    for (var i = 0; i < str.length; i++) {
      var c = str.charCodeAt(i);
      if (isAscii(c)) {
        var a = D.ascii[c];
        if (a) g.drawImage(sheet, a[0], a[1], 8, 8, x, 0, 8, 8);
        x += glyphAdv(c);
      } else {
        var j = D.cjk[c];
         
        if (j) g.drawImage(sheet, j[0], j[1], j[2], 8, x, 0, j[2], 8);
        else {
           
          g.strokeStyle = '#fff';
          g.lineWidth = 1;
          g.strokeRect(x + 0.5, 0.5, 4, 7);
        }
        x += j ? j[2] : 8;
      }
    }
    g.globalCompositeOperation = 'source-in';
    g.fillStyle = color || '#ffffff';
    g.fillRect(0, 0, w, h);
    return cv;
  }

  function get(str, color) {
    if (!ready) return null;
    var key = color + '\u0000' + str;
    var hit = textCache[key];
    if (hit) return hit;
    if (cacheN > 240) { textCache = {}; shadowCache = {}; cacheN = 0; }
    var cv = renderText(str, color);
    textCache[key] = cv; cacheN++;
    return cv;
  }

   
  function draw(ctx, str, x, y, color, shadow) {
    if (!ready || !str) return 0;
    x = Math.round(x); y = Math.round(y);
    if (shadow) {
      var sc = shade(color || '#ffffff');
      var s = get(str, sc);
      if (s) ctx.drawImage(s, x + 1, y + 1);
    }
    var cv = get(str, color || '#ffffff');
    if (cv) ctx.drawImage(cv, x, y);
    return cv ? cv.width : 0;
  }

  function drawCentered(ctx, str, cx, y, color, shadow) {
    return draw(ctx, str, cx - width(str) / 2, y, color, shadow);
  }

   
  function shade(hex) {
    var m = /^#?([0-9a-f]{6})$/i.exec(hex);
    if (!m) return '#3f3f3f';
    var v = parseInt(m[1], 16);
    var r = (v >> 16) & 255, g = (v >> 8) & 255, b = v & 255;
    r = (r * 0.25) | 0; g = (g * 0.25) | 0; b = (b * 0.25) | 0;
    return '#' + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1);
  }

  global.LiteFont = {
    load: load, ready: function () { return ready; },
    width: width, draw: draw, drawCentered: drawCentered,
    LINE: LINE
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
