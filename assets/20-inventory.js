




















(function (global) {
  'use strict';

   
  var PW = 195, PH = 136;           
  var GX = 8, GY = 17, CELL = 18;   
  var SURV_Y = 53;                  
  var HB_Y = 111;                   
  var TAB_W = 26, TAB_H = 32, TAB_STEP = 28;

  var S = 3, GW = 427, GH = 240, DPR = 1, SMOOTH = false;
  var cv = null, ctx = null, atlas = null, input = null;
  var IM = {}, TABIMG = {}, ready = false, waitP = null;
   
  var isTouch = (('ontouchstart' in window) || (navigator.maxTouchPoints > 0));

  var st = {
    open: false, tab: 0, scroll: 0, sel: 0, hot: new Array(9).fill(null),
    cursor: null, cursorFrom: -1, hover: -1, search: '', focusSearch: false,
    nameShow: 0, nameText: '', mx: -99, my: -99, panel: 0, hoverTab: -1,
    hoverClose: false, scrollDrag: false
  };

  

  // 分类名称对齐 Java 版 1.21 原版创造模式物品栏（已删除刷怪蛋、光源方块）
  var TABS = [
    ['建筑方块', 'bricks', 0, 'top', 1],
    ['染色方块', 'magenta_wool', 1, 'top', 2],
    ['自然方块', 'grass_block', 2, 'top', 3],
    ['功能方块', 'chest', 3, 'top', 4],
    ['红石方块', 'redstone', 4, 'top', 5],
    ['工具与实用物品', 'iron_pickaxe', 5, 'top', 6],
    ['战斗', 'iron_sword', 6, 'top', 7],
    ['食物与饮品', 'apple', 7, 'bottom', 1],
    ['原材料', 'iron_ingot', 8, 'bottom', 2],
    ['操作员实用工具', 'command_block', 10, 'bottom', 3],
    ['生存物品栏', 'crafting_table', -1, 'bottom', 5],
    ['搜索', 'compass', -2, 'bottom', 6]
  ];

  var BG = {
    items: 'assets/gui/container/creative_inventory/tab_items.png',
    inv: 'assets/gui/container/creative_inventory/tab_inventory.png',
    search: 'assets/gui/container/creative_inventory/tab_item_search.png'
  };

  function loadImg(src) {
    return new Promise(function (res) {
      var im = new Image();
      im.onload = function () { res(im); };
      im.onerror = function () { res(null); };
      im.src = src;
    });
  }

  function load() {
    if (waitP) return waitP;
    var g = 'assets/gui/';
    var jobs = [loadImg('assets/items-atlas.png')];
    function put(key, src) { jobs.push(loadImg(src).then(function (im) { IM[key] = im; })); }
    put('bgItems', BG.items);
    put('bgInv', BG.inv);
    put('bgSearch', BG.search);
    put('hotbar', g + 'sprites/hud/hotbar.png');
    put('hSel', g + 'sprites/hud/hotbar_selection.png');
    put('cross', g + 'sprites/hud/crosshair.png');
    put('scroller', g + 'container/creative_inventory/scroller.png');
    put('scrollerOff', g + 'container/creative_inventory/scroller_disabled.png');
    put('field', g + 'sprites/widget/text_field.png');
    put('fieldHi', g + 'sprites/widget/text_field_highlighted.png');
    put('hlBack', g + 'sprites/container/slot_highlight_back.png');
    put('hlFront', g + 'sprites/container/slot_highlight_front.png');
     
    put('icon_compass', g + 'icons/compass.png');

     
    ['top', 'bottom'].forEach(function (side) {
      for (var n = 1; n <= 7; n++) {
        ['selected', 'unselected'].forEach(function (sel) {
          var key = side + n + '_' + sel;
          TABIMG[key] = new Image();
          TABIMG[key].src = g + 'container/creative_inventory/tab_' + side + '_' + sel + '_' + n + '.png';
        });
      }
    });

    waitP = Promise.all(jobs.concat([global.LiteFont.load()])).then(function (r) {
      atlas = r[0];
      ready = true;
      return true;
    });
    return waitP;
  }

   
  function guiScale(w, h) {
     
    if (w >= 700) {
      var s = 1;
      while (s < 6 && 320 * (s + 1) <= w && 240 * (s + 1) <= h) s++;
      return s;
    }
    

    var k = Math.min(w / 210, h / 150);
    return Math.max(1, Math.min(4.5, k));
  }

  function ensure() {
    if (cv) return cv;
    var root = document.getElementById('wcRoot');
    if (!root) return null;
    cv = document.createElement('canvas');
    cv.id = 'wcOverlay';
    cv.style.pointerEvents = 'none';
    root.appendChild(cv);
    ctx = cv.getContext('2d');
    

    input = document.createElement('input');
    input.type = 'text';
    input.autocomplete = 'off';
    input.spellcheck = false;
    input.style.cssText = 'position:absolute;left:-9999px;top:0;width:1px;height:1px;' +
      'opacity:0;border:0;padding:0;margin:0;background:transparent;color:transparent';
    root.appendChild(input);
    input.addEventListener('input', function () {
      st.search = input.value;
      st.scroll = 0;
    });
    bindInput();
    window.addEventListener('resize', resize);
    resize();
    return cv;
  }

  function resize() {
    if (!cv) return;
    var w = cv.clientWidth || window.innerWidth;
    var h = cv.clientHeight || window.innerHeight;
    DPR = Math.min(2, window.devicePixelRatio || 1);
    S = guiScale(Math.round(w), Math.round(h));
     
    SMOOTH = Math.abs(S - Math.round(S)) > 1e-6;
    GW = Math.ceil(w / S);
    GH = Math.ceil(h / S);
    cv.width = Math.round(w * DPR);
    cv.height = Math.round(h * DPR);
    ctx.imageSmoothingEnabled = SMOOTH;
  }

  function begin() {
    if (!ctx) return;
    ctx.setTransform(S * DPR, 0, 0, S * DPR, 0, 0);
    ctx.imageSmoothingEnabled = SMOOTH;
    ctx.clearRect(0, 0, GW + 1, GH + 1);
  }

   
  function blit(img, sx, sy, sw, sh, dx, dy, dw, dh) {
    if (!img || !img.complete || !img.naturalWidth) return;
    ctx.drawImage(img, sx, sy, sw, sh, dx, dy,
      dw === undefined ? sw : dw, dh === undefined ? sh : dh);
  }

   
  function nine(img, x, y, w, h, b) {
    if (!img || !img.complete || !img.naturalWidth) return;
    var iw = img.width, ih = img.height;
    if (w <= b * 2 || h <= b * 2) { blit(img, 0, 0, iw, ih, x, y, w, h); return; }
    blit(img, 0, 0, b, b, x, y, b, b);
    blit(img, iw - b, 0, b, b, x + w - b, y, b, b);
    blit(img, 0, ih - b, b, b, x, y + h - b, b, b);
    blit(img, iw - b, ih - b, b, b, x + w - b, y + h - b, b, b);
    blit(img, b, 0, iw - 2 * b, b, x + b, y, w - 2 * b, b);
    blit(img, b, ih - b, iw - 2 * b, b, x + b, y + h - b, w - 2 * b, b);
    blit(img, 0, b, b, ih - 2 * b, x, y + b, b, h - 2 * b);
    blit(img, iw - b, b, b, ih - 2 * b, x + w - b, y + b, b, h - 2 * b);
    blit(img, b, b, iw - 2 * b, ih - 2 * b, x + b, y + b, w - 2 * b, h - 2 * b);
  }

  function itemCell(id) {
    var it = global.LiteItems && global.LiteItems.get(id);
    return it ? it.order : -1;
  }

  


  function drawItem(id, x, y) {
    var c = itemCell(id);
    if (c >= 0 && atlas) {
      var was = ctx.imageSmoothingEnabled;
      ctx.imageSmoothingEnabled = true;
      if ('imageSmoothingQuality' in ctx) ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(atlas, (c % 64) * 32, Math.floor(c / 64) * 32, 32, 32,
        Math.round(x), Math.round(y), 16, 16);
      ctx.imageSmoothingEnabled = was;
      return;
    }
    var ex = IM['icon_' + id];
    if (ex) blit(ex, 0, 0, 16, 16, Math.round(x), Math.round(y));
  }

  function itemName(id) {
    var it = global.LiteItems && global.LiteItems.get(id);
    return it ? it.name : '';
  }

   
  function hotbarGeom() {
    return { x: Math.floor(GW / 2) - 91, y: GH - 22 };
  }

  function drawHud(withFocus) {
    var hb = hotbarGeom();
    blit(IM.hotbar, 0, 0, 182, 22, hb.x, hb.y);
    blit(IM.hSel, 0, 0, 24, 23, hb.x - 1 + st.sel * 20, hb.y - 1);
    for (var i = 0; i < 9; i++) {
      if (st.hot[i]) drawItem(st.hot[i], hb.x + 3 + i * 20, hb.y + 3);
    }
    if (withFocus === false) return;    
    blit(IM.cross, 0, 0, 15, 15,
      Math.floor((GW - 15) / 2), Math.floor((GH - 15) / 2));
    if (st.nameShow > 0) {
      ctx.globalAlpha = Math.min(1, st.nameShow / 0.4);
      global.LiteFont.drawCentered(ctx, st.nameText, GW / 2, GH - 59, '#ffffff', true);
      ctx.globalAlpha = 1;
    }
  }

   
  function panelPos() {
    return { x: Math.floor((GW - PW) / 2), y: Math.floor((GH - PH) / 2) };
  }

  function isSurvival() { return TABS[st.tab][2] === -1; }
  function gridCount() { return isSurvival() ? 27 : 45; }
  function gridY0() { return isSurvival() ? SURV_Y : GY; }

   
  function slotRect(index) {
    var p = st.panel, n = gridCount();
    if (index < n) {
      return {
        x: p.x + GX + (index % 9) * CELL,
        y: p.y + gridY0() + Math.floor(index / 9) * CELL
      };
    }
    return { x: p.x + GX + (index - n) * CELL, y: p.y + HB_Y };
  }

   
  function tabRect(i) {
    var p = st.panel, t = TABS[i], top = t[3] === 'top';
    var n = t[4] - 1;
    return {
      x: p.x + n * TAB_STEP,
      y: p.y + (top ? -TAB_H + 4 : PH - 4),
      w: TAB_W, h: TAB_H
    };
  }

   
  var listCache = {};
  function tabItems() {
    var t = TABS[st.tab];
    if (!global.LiteItems) return [];
    if (t[2] === -2) {
      var q = st.search.trim().toLowerCase();
      if (!q) return [];
      var out = [], all = LiteItems.all();
      for (var i = 0; i < all.length; i++) {
        var it = all[i];
        if (it.name.toLowerCase().indexOf(q) >= 0 || it.id.indexOf(q) >= 0) out.push(it.id);
        if (out.length >= 900) break;
      }
      return out;
    }
    if (t[2] === -1) return [];
    var key = 'c' + t[2];
    if (listCache[key]) return listCache[key];
    var arr = [], items = LiteItems.all();
    for (var j = 0; j < items.length; j++) if (items[j].cat === t[2]) arr.push(items[j].id);
    listCache[key] = arr;
    return arr;
  }

  function maxScroll() {
    var t = TABS[st.tab];
    if (t[2] === -1) return 0;
    return Math.max(0, Math.ceil(tabItems().length / 9) - 5);
  }

  function bgFor(tab) {
    var c = tab[2];
    if (c === -2) return IM.bgSearch;
    if (c === -1) return IM.bgInv;
    return IM.bgItems;
  }

   
  function drawScreen() {
    st.panel = panelPos();
    var p = st.panel;

    begin();

    


    drawHud(false);
    var dim = ctx.createLinearGradient(0, 0, 0, GH);
    dim.addColorStop(0, 'rgba(16,16,16,0.45)');
    dim.addColorStop(1, 'rgba(16,16,16,0.52)');
    ctx.fillStyle = dim;
    ctx.fillRect(0, 0, GW, GH);

     
    blit(bgFor(TABS[st.tab]), 0, 0, PW, PH, p.x, p.y);

    

    if (isSurvival()) {
      // v79：完整遮住背景图里的合成格黑框与 4 个盔甲槽。
      // 旧版从 p.y+8 起、高 42，背景图 y≈3~8 的格子顶边会从标签栏下方漏出一排小突起。
      // 这里从面板内沿 p.y+2 起一直盖到物品格子起点 SURV_Y，横向留 2px 黑色边框。
      ctx.fillStyle = '#c6c6c6';
      ctx.fillRect(p.x + 2, p.y + 2, PW - 4, SURV_Y - 2);
    }

    

    for (var i = 0; i < TABS.length; i++) {
      var t = tabRect(i);
      var img = TABIMG[TABS[i][3] + TABS[i][4] + '_' + (i === st.tab ? 'selected' : 'unselected')];
      blit(img, 0, 0, TAB_W, TAB_H, t.x, t.y);
    }

     
    for (var k = 0; k < TABS.length; k++) {
      var tr = tabRect(k);
      var top = TABS[k][3] === 'top';
      drawItem(TABS[k][1], tr.x + 5, tr.y + (top ? 6 : 10));
    }

    


     
    if (st.hover >= 0) {
      var hb2 = slotRect(st.hover);
      blit(IM.hlBack, 0, 0, 24, 24, hb2.x - 3, hb2.y - 3);
    }

     
    var list = tabItems(), top1 = st.scroll * 9, ng = gridCount();
    for (var s = 0; s < ng; s++) {
      var q = slotRect(s);
      var id = isSurvival() ? null : list[top1 + s];
      if (id) drawItem(id, q.x + 1, q.y + 1);
    }
    for (var h = 0; h < 9; h++) {
      if (st.hot[h]) {
        var hq = slotRect(ng + h);
        drawItem(st.hot[h], hq.x + 1, hq.y + 1);
      }
    }

     
    if (st.hover >= 0) {
      var hf = slotRect(st.hover);
      blit(IM.hlFront, 0, 0, 24, 24, hf.x - 3, hf.y - 3);
    }

     
    var mx = maxScroll();
    if (mx > 0) {
      var sx = p.x + 175, sy = p.y + 18, trackH = 112;
      var dy = sy + Math.round((trackH - 15) * (st.scroll / mx));
      blit(IM.scroller, 0, 0, 12, 15, sx, dy);
    } else if (TABS[st.tab][2] !== -1) {
      blit(IM.scrollerOff, 0, 0, 12, 15, p.x + 175, p.y + 18);
    }

     
    if (TABS[st.tab][2] === -2) {
      var fx = p.x + 80, fy = p.y + 5, fw = 90, fh = 12;
      nine(st.focusSearch ? IM.fieldHi : IM.field, fx, fy, fw, fh, 1);
      var shown = st.search || '搜索物品…';
      global.LiteFont.draw(ctx, shown, fx + 4, fy + 2,
        st.search ? '#e0e0e0' : '#808080', false);
      if (st.focusSearch && ((performance.now() / 500) | 0) % 2 === 0) {
        ctx.fillStyle = '#e0e0e0';
        ctx.fillRect(fx + 4 + global.LiteFont.width(st.search), fy + 2, 1, 9);
      }
    }

     
    if (!st.cursor && st.hoverTab >= 0) {
      drawTooltip(TABS[st.hoverTab][0], Math.round(st.mx) + 12, Math.round(st.my) - 12);
    } else if (!st.cursor && st.hover >= 0) {
      var ng2 = gridCount();
      var hid = st.hover < ng2
        ? (isSurvival() ? null : list[top1 + st.hover])
        : st.hot[st.hover - ng2];
      if (hid) drawTooltip(itemName(hid), Math.round(st.mx) + 12, Math.round(st.my) - 12);
    }

     
    if (st.cursor) {
      drawItem(st.cursor, Math.round(st.mx) - 8, Math.round(st.my) - 8);
    }

    

    var cq = closeRect();
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(cq.x, cq.y, cq.w, cq.h);
    ctx.fillStyle = (st.hoverClose ? '#ff8a8a' : '#ffffff');
    ctx.fillRect(cq.x, cq.y, cq.w, 1);
    ctx.fillRect(cq.x + cq.w - 1, cq.y, 1, cq.h);
    ctx.fillRect(cq.x, cq.y + cq.h - 1, cq.w, 1);
    ctx.fillRect(cq.x, cq.y, 1, cq.h);
    ctx.strokeStyle = st.hoverClose ? '#ff8a8a' : '#ffffff';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(cq.x + 3, cq.y + 3); ctx.lineTo(cq.x + cq.w - 3, cq.y + cq.h - 3);
    ctx.moveTo(cq.x + cq.w - 3, cq.y + 3); ctx.lineTo(cq.x + 3, cq.y + cq.h - 3);
    ctx.stroke();

    

    if (isTouch && st.mx > -90) {
      drawVirtualMouse(Math.round(st.mx), Math.round(st.my));
    }
  }

  

  function closeRect() {
    var p = st.panel;
    return { x: p.x + PW - 14, y: p.y - 3, w: 12, h: 12 };
  }
  function hitClose(gx, gy) {
    var c = closeRect();
    return gx >= c.x && gx <= c.x + c.w && gy >= c.y && gy <= c.y + c.h;
  }
   
  function drawVirtualMouse(x, y) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(0.62, 0.62);
    ctx.beginPath();
    ctx.moveTo(0, 0); ctx.lineTo(0, 14); ctx.lineTo(3.5, 10.5);
    ctx.lineTo(6, 16); ctx.lineTo(8.5, 14.8); ctx.lineTo(6, 9.6);
    ctx.lineTo(11.5, 9.2); ctx.closePath();
    ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#000000'; ctx.lineWidth = 1.6;
    ctx.fill(); ctx.stroke();
    ctx.restore();
  }

  function drawTooltip(title, x, y) {
    var tw = global.LiteFont.width(title);
    var bw = Math.max(48, tw + 12), bh = 16;
    if (x + bw > GW - 4) x = GW - bw - 4;
    if (y + bh > GH - 4) y = GH - bh - 4;
    if (x < 4) x = 4;
    if (y < 4) y = 4;
    ctx.fillStyle = '#100010';
    ctx.fillRect(x, y, bw, bh);
     
    var gr = ctx.createLinearGradient(x, y, x + bw, y + bh);
    gr.addColorStop(0, 'rgba(80,0,255,0.42)');
    gr.addColorStop(1, 'rgba(40,0,127,0.42)');
    ctx.fillStyle = gr;
    ctx.fillRect(x, y, bw, 1);
    ctx.fillRect(x, y, 1, bh);
    ctx.fillRect(x, y + bh - 1, bw, 1);
    ctx.fillRect(x + bw - 1, y, 1, bh);
    global.LiteFont.draw(ctx, title, x + 6, y + 4, '#ffffff', true);
  }

   
  function toGui(e) {
    var b = cv.getBoundingClientRect();
    var cx = (e.touches && e.touches[0]) ? e.touches[0].clientX : e.clientX;
    var cy = (e.touches && e.touches[0]) ? e.touches[0].clientY : e.clientY;
    return { x: (cx - b.left) / (b.width / GW), y: (cy - b.top) / (b.height / GH) };
  }

  function hitTest(gx, gy) {
    for (var i = 0; i < gridCount() + 9; i++) {
      var r = slotRect(i);
      if (gx >= r.x && gx < r.x + CELL && gy >= r.y && gy < r.y + CELL) return i;
    }
    return -1;
  }

  function hitTab(gx, gy) {
    for (var i = 0; i < TABS.length; i++) {
      var t = tabRect(i);
      if (gx >= t.x && gx < t.x + t.w && gy >= t.y && gy < t.y + t.h) return i;
    }
    return -1;
  }

  function hitSearch(gx, gy) {
    if (TABS[st.tab][2] !== -2) return false;
    var p = st.panel;
    return gx >= p.x + 80 && gx < p.x + 170 && gy >= p.y + 5 && gy < p.y + 17;
  }

  function scrollTrack() {
    var p = st.panel;
    return { x: p.x + 175, y: p.y + 18, w: 12, h: 112 };
  }
  function hitScroll(gx, gy) {
    var mx = maxScroll();
    if (mx <= 0) return false;
    var t = scrollTrack();
    return gx >= t.x - 3 && gx <= t.x + t.w + 3 && gy >= t.y - 3 && gy <= t.y + t.h + 3;
  }
  function scrollFromY(gy) {
    var mx = maxScroll();
    if (mx <= 0) return 0;
    var t = scrollTrack();
    var f = (gy - t.y - 7) / (t.h - 15);
    f = Math.max(0, Math.min(1, f));
    return Math.round(f * mx);
  }

  function bindInput() {
    function moveCursor(g) {
      st.mx = g.x; st.my = g.y;
      st.hover = hitTest(g.x, g.y);
      st.hoverTab = hitTab(g.x, g.y);
      st.hoverClose = hitClose(g.x, g.y);
    }
    document.addEventListener('mousemove', function (e) {
      if (!st.open) return;
      var g = toGui(e);
      moveCursor(g);
      if (st.scrollDrag) st.scroll = scrollFromY(g.y);
    });
    

    document.addEventListener('touchmove', function (e) {
      if (!st.open || !e.touches || !e.touches[0]) return;
      var g = toGui(e);
      moveCursor(g);
      if (st.scrollDrag) st.scroll = scrollFromY(g.y);
      e.preventDefault();
    }, { passive: false });

    function press(e) {
      if (!st.open) return;
      var g = toGui(e);
      moveCursor(g);

       
      if (hitClose(g.x, g.y)) {
        if (global.LiteWorldInv.onRequestClose) global.LiteWorldInv.onRequestClose();
        else close();
        e.preventDefault(); e.stopPropagation();
        return;
      }

      var ti = hitTab(g.x, g.y);
      if (ti >= 0) {
        st.tab = ti; st.scroll = 0; st.hover = -1; st.hoverTab = ti;
        st.focusSearch = TABS[ti][2] === -2;
        if (st.focusSearch) st.search = '';
        if (input) { input.value = st.search; if (st.focusSearch) input.focus(); else input.blur(); }
        e.preventDefault(); e.stopPropagation();
        return;
      }
      if (hitSearch(g.x, g.y)) {
        st.focusSearch = true;
        if (input) { input.value = st.search; input.focus(); }
        e.preventDefault(); return;
      }
      st.focusSearch = false;

      if (hitScroll(g.x, g.y)) {
        st.scroll = scrollFromY(g.y);
        st.scrollDrag = true;
        e.preventDefault(); e.stopPropagation();
        return;
      }

      var si = hitTest(g.x, g.y);
      if (si < 0) {
         
        st.cursor = null; st.cursorFrom = -1;
        return;
      }
      e.preventDefault(); e.stopPropagation();

      var right = (e.button === 2);
      var list = tabItems(), top1 = st.scroll * 9, ngc = gridCount();
      var srcId = si < ngc ? (isSurvival() ? null : list[top1 + si]) : st.hot[si - ngc];
      var held = st.cursor;    

      


      if (si >= ngc) {
        var hi = si - ngc;
        var slot = st.hot[hi];
        if (held && slot) {
          st.hot[hi] = held;           // 交换：手上放到格子，原格子物品回到手上
          st.cursor = slot;
          st.cursorFrom = hi;          // v79：记住手上物品的来源格，关背包时放回这里
          showName(slot);
        } else if (held) {
          st.hot[hi] = held;
          st.cursor = null;
          st.cursorFrom = -1;
        } else if (slot) {
          st.cursor = slot;
          st.cursorFrom = hi;          // v79：拿起格子物品的来源格
          st.hot[hi] = null;
          showName(slot);
        }
        if (hi === st.sel) {
          if (global.LiteWorldInv.onSelect) LiteWorldInv.onSelect(st.hot[st.sel] || null);
          showName(st.hot[st.sel]);
        }
        return;
      }

       
      if (TABS[st.tab][2] === -1) return;

      


      if (!srcId) {
         
        if (held) st.cursor = null;
        st.cursorFrom = -1;
        return;
      }
      st.cursor = srcId;
      st.cursorFrom = -1;              // v79：来自创造列表（无限供应），非格子来源
      showName(srcId);
      if (e.shiftKey) {
        for (var k = 0; k < 9; k++) {
          if (!st.hot[k]) {
            st.hot[k] = srcId;
            if (k === st.sel && global.LiteWorldInv.onSelect) LiteWorldInv.onSelect(srcId);
            break;
          }
        }
        st.cursor = null;
      }
    }

    document.addEventListener('mousedown', press, true);
    document.addEventListener('touchstart', function (e) {
      if (!st.open) return;
      press(e.touches ? { clientX: e.touches[0].clientX, clientY: e.touches[0].clientY, button: 0, preventDefault: function () { e.preventDefault(); }, stopPropagation: function () { e.stopPropagation(); } } : e);
    }, { passive: false, capture: true });

    document.addEventListener('contextmenu', function (e) { if (st.open) e.preventDefault(); });

    document.addEventListener('keydown', function (e) {
      if (!st.open) return;
       
      if (TABS[st.tab][2] === -2 && st.focusSearch && input && document.activeElement !== input) {
        if (e.key.length === 1 || e.key === 'Backspace') input.focus();
      }
    }, true);

    document.addEventListener('mouseup', function () { st.scrollDrag = false; });
    document.addEventListener('touchend', function () { st.scrollDrag = false; });
    document.addEventListener('touchcancel', function () { st.scrollDrag = false; });

    window.addEventListener('wheel', function (e) {
      if (!st.open) return;
      var m = maxScroll();
      if (m <= 0) return;
      st.scroll = Math.max(0, Math.min(m, st.scroll + (e.deltaY > 0 ? 1 : -1)));
      e.preventDefault();
    }, { passive: false });
  }

   
  function open(tab) {
    load().then(function () {
      ensure();
      st.open = true;
      st.hover = -1; st.hoverTab = -1; st.cursor = null; st.cursorFrom = -1; st.mx = -99; st.my = -99;
      if (typeof tab === 'number') st.tab = tab;
      else if (typeof tab === 'string') {
        for (var i = 0; i < TABS.length; i++) if (TABS[i][0] === tab) st.tab = i;
      }
      st.focusSearch = TABS[st.tab][2] === -2;
      if (input) { input.value = st.search; if (st.focusSearch) input.focus(); }
      if (cv) cv.style.pointerEvents = 'auto';
      if (document.exitPointerLock) document.exitPointerLock();
      var root = document.getElementById('wcRoot');
      if (root) root.classList.add('inv');
      st.panel = panelPos();
      resize();
    });
  }

  function close() {
    if (st.cursor) {
      // v79：手上物品放回——优先放回来源格（若该格已空），否则找第一个空格；
      // 绝不覆盖已有物品。原版行为：关背包时手上物品回到原位。
      // 旧版无条件写回 hot[sel]，会覆盖刚交换进去的物品，导致"替换没成功"。
      var to = -1;
      if (st.cursorFrom >= 0 && st.cursorFrom < 9) {
        // 来自格子：优先放回来源格（若已空），绝不覆盖来源格里刚换入的新物品
        if (!st.hot[st.cursorFrom]) to = st.cursorFrom;
        else { for (var q = 0; q < 9; q++) if (!st.hot[q]) { to = q; break; } }
      } else {
        // 来自创造列表（无限供应）：优先放当前选中格 sel，否则找第一个空格
        if (!st.hot[st.sel]) to = st.sel;
        else { for (var q2 = 0; q2 < 9; q2++) if (!st.hot[q2]) { to = q2; break; } }
      }
      if (to >= 0) st.hot[to] = st.cursor;
      if (global.LiteWorldInv.onSelect) global.LiteWorldInv.onSelect(st.hot[st.sel]);
      st.cursor = null; st.cursorFrom = -1;
    }
    st.open = false; st.focusSearch = false;
    if (input) input.blur();
    if (cv) cv.style.pointerEvents = 'none';
    var root = document.getElementById('wcRoot');
    if (root) root.classList.remove('inv');
  }

  function toggle() { if (st.open) close(); else open(); }

  function select(i) {
    st.sel = ((i % 9) + 9) % 9;
    var id = st.hot[st.sel];
    if (id) showName(id);
    if (global.LiteWorldInv.onSelect) global.LiteWorldInv.onSelect(id || null);
  }

  function scroll(dir) { select(st.sel + (dir > 0 ? 1 : -1)); }

  function showName(id) {
    if (!id) return;
    st.nameText = itemName(id);
    st.nameShow = 2.0;
  }

  function putHot(id) {
    for (var i = 0; i < 9; i++) if (!st.hot[i]) { st.hot[i] = id; return i; }
    st.hot[st.sel] = id; return st.sel;
  }

  function init(hot) {
    if (hot && hot.length) {
      for (var i = 0; i < 9 && i < hot.length; i++) st.hot[i] = hot[i];
    }
    if (!st.hot[0]) {
      st.hot[0] = 'grass_block'; st.hot[1] = 'stone'; st.hot[2] = 'oak_planks';
      st.hot[3] = 'glass'; st.hot[4] = 'glowstone'; st.hot[5] = 'torch';
      st.hot[6] = 'iron_pickaxe'; st.hot[7] = 'diamond_sword';
    }
    load();
  }

  global.LiteWorldInv = {
    init: init, open: open, close: close, toggle: toggle,
    isOpen: function () { return st.open; },
    state: st, select: select, scroll: scroll,
    handId: function () { return st.hot[st.sel] || null; },
    setHandId: function (id) { st.hot[st.sel] = id; showName(id); },
    putHot: putHot, updateHotbar: function () { }, showName: showName,
    onSelect: null,
    frame: function (dt) {
      if (!ready) return;
      if (!cv) { if (!ensure()) return; }
      if (st.open) drawScreen();
      else { begin(); drawHud(); }
      if (st.nameShow > 0) st.nameShow -= (dt || 0.016);
    },
    resize: resize,
    gui: function () { return { S: S, GW: GW, GH: GH, DPR: DPR }; }
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
