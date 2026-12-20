


















(function (global) {
  'use strict';

  var DB_NAME = 'lite-projection-v1';
  var STORE = 'worlds';
  var db = null, dbFailed = false, lastErr = '';
  var dirty = false, saveTimer = 0, autoTimer = 0, saving = false;
  var lastSavedAt = 0, currentSig = '';
  var ST = { model: null, name: '' };

  function $(id) { return document.getElementById(id); }
  function now() { return Date.now(); }
  function fmtTime(ts) {
    var d = new Date(ts);
    var p = function (n) { return (n < 10 ? '0' : '') + n; };
    return (d.getMonth() + 1) + '/' + d.getDate() + ' ' + p(d.getHours()) + ':' + p(d.getMinutes());
  }

   
  function openDB() {
    return new Promise(function (res) {
      if (db) return res(db);
      if (dbFailed) return res(null);
      if (!global.indexedDB) { dbFailed = true; lastErr = '浏览器不支持 IndexedDB'; return res(null); }
      var req;
      try { req = indexedDB.open(DB_NAME, 1); }
      catch (e) { dbFailed = true; lastErr = e.message; return res(null); }
      req.onupgradeneeded = function (e) {
        var d = e.target.result;
        if (!d.objectStoreNames.contains(STORE)) {
          var os = d.createObjectStore(STORE, { keyPath: 'id' });
          os.createIndex('sig', 'sig', { unique: false });
        }
      };
      req.onsuccess = function (e) { db = e.target.result; res(db); };
      req.onerror = function (e) {
        dbFailed = true; lastErr = (e.target.error && e.target.error.message) || 'IndexedDB 打开失败';
        res(null);
      };
    });
  }

  function tx(mode, fn) {
    return openDB().then(function (d) {
      if (!d) return null;
      return new Promise(function (res, rej) {
        var t;
        try { t = d.transaction(STORE, mode); } catch (e) { rej(e); return; }
        var os = t.objectStore(STORE);
        var out = null;
        try { out = fn(os); } catch (e) { rej(e); return; }
        t.oncomplete = function () { res(out && out.result !== undefined ? out.result : out); };
        t.onerror = function (e) { rej((e.target.error && e.target.error.message) || '事务失败'); };
        t.onabort = function () { rej(new Error('事务中止')); };
      });
    });
  }

   
  function buildVoxArray(model, renderer) {
    var s = model.size, N = s[0] * s[1] * s[2];
    if (renderer && renderer._vox && renderer.model === model) return renderer._vox;
    var V = new Uint32Array(N);
    model.voxels.forEach(function (pid, k) { if (pid >= 0) V[k] = pid + 1; });
    return V;
  }

  function rleEncode(V) {
    var n = V.length, cap = 1024, arr = new Uint32Array(cap * 2), o = 0;
    var i = 0;
    while (i < n) {
      var v = V[i], j = i + 1;
      while (j < n && V[j] === v) j++;
      if (o + 2 > arr.length) {
        var ncap = arr.length * 2;
        var n2 = new Uint32Array(ncap); n2.set(arr); arr = n2;
      }
      arr[o++] = v; arr[o++] = j - i;
      i = j;
    }
    return arr.subarray(0, o);
  }

  function gunzip(buf) {
    if (typeof DecompressionStream === 'undefined') return Promise.resolve(buf);
    try {
      var ds = new DecompressionStream('gzip');
      var stream = new Blob([buf]).stream().pipeThrough(ds);
      return new Response(stream).arrayBuffer();
    } catch (e) { return Promise.resolve(buf); }
  }
  function gzip(buf) {
    if (typeof CompressionStream === 'undefined') return Promise.resolve(buf);
    try {
      var cs = new CompressionStream('gzip');
      var stream = new Blob([buf]).stream().pipeThrough(cs);
      return new Response(stream).arrayBuffer();
    } catch (e) { return Promise.resolve(buf); }
  }

  function sigOf(model, name) {
    var s = model.size;
    return (name || model.name || '') + '|' + s[0] + 'x' + s[1] + 'x' + s[2] + '|' + (model.count || 0);
  }

   
  function playerState() {
    var out = null;
    if (global.LitePlayer && LitePlayer.active()) {
      var ps = LitePlayer.state();
      var f = global.LiteFreecam && LiteFreecam.state ? LiteFreecam.state() : null;
      out = { feet: ps.feet, fly: ps.fly, spawn: LitePlayer.spawn(),
              yaw: f ? f.yaw : 0, pitch: f ? f.pitch : 0 };
    } else if (global.LiteFreecam && LiteFreecam.state) {
      var f2 = LiteFreecam.state();
      if (f2.on) out = { eye: f2.pos, yaw: f2.yaw, pitch: f2.pitch, fly: true };
    }
    return out;
  }

  function collect(model, renderer) {
    var V = buildVoxArray(model, renderer);
    var rle = rleEncode(V);
    return gzip(rle.buffer.slice(rle.byteOffset, rle.byteOffset + rle.byteLength)).then(function (packed) {
      var inv = global.LiteInv;
      return {
        v: 1,
        size: model.size.slice(),
        palette: model.palette.slice(),
        props: model.props ? JSON.parse(JSON.stringify(model.props)) : {},
        count: model.voxels.size,
        rle: packed,
        gz: packed.byteLength !== rle.byteLength,
        player: playerState(),
        hot: inv ? inv.hot() : [],
        hotIndex: inv ? inv.hotIndex() : 0,
        ts: now()
      };
    });
  }

   
  function saveNow(opts) {
    opts = opts || {};
    var model = ST.model;
    if (!model) return Promise.resolve(false);
    if (saving) return Promise.resolve(false);
    var R = global.MCApp && MCApp.renderer;
    saving = true;
    var t0 = performance.now();
    return collect(model, R).then(function (data) {
      var id = opts.id || ('auto:' + currentSig);
      var name = opts.name || (opts.id ? opts.id.replace(/^save:/, '') : ('自动存档 · ' + (ST.name || model.name || '投影')));
      var rec = {
        id: id, sig: currentSig, name: name, ts: data.ts,
        size: data.size, palette: data.palette, props: data.props,
        count: data.count, rle: data.rle, gz: data.gz,
        player: data.player, hot: data.hot, hotIndex: data.hotIndex,
        bytes: data.rle.byteLength
      };
      return tx('readwrite', function (os) { os.put(rec); return true; }).then(function () {
        saving = false; dirty = false; lastSavedAt = now();
        var ms = (performance.now() - t0).toFixed(0);
        setStatus('已保存 · ' + ms + 'ms · ' + kb(rec.bytes));
        if (!opts.silent) toast('已保存到浏览器本地（' + kb(rec.bytes) + '）', 'ok');
        return true;
      });
    }).catch(function (e) {
      saving = false;
      lastErr = e.message || String(e);
      setStatus('保存失败：' + lastErr);
      if (!opts.silent) toast('保存失败：' + lastErr, 'err');
      return false;
    });
  }

  function kb(n) {
    if (n < 1024) return n + ' B';
    if (n < 1024 * 1024) return (n / 1024).toFixed(1) + ' KB';
    return (n / 1024 / 1024).toFixed(2) + ' MB';
  }

  function schedule() {
    if (!ST.model) return;
    dirty = true;
    clearTimeout(saveTimer);
    saveTimer = setTimeout(function () { if (dirty) saveNow({ silent: true }); }, 4000);
    setStatus('有未保存的修改…');
  }

  function setStatus(txt) {
    var el = $('crSaveState');
    if (el) el.textContent = txt;
  }

   
  function list() {
    return openDB().then(function (d) {
      if (!d) return [];
      return new Promise(function (res) {
        var req = d.transaction(STORE, 'readonly').objectStore(STORE).getAll();
        req.onsuccess = function () {
          var arr = (req.result || []).filter(function (r) { return r && r.id; });
          arr.sort(function (a, b) { return b.ts - a.ts; });
          res(arr);
        };
        req.onerror = function () { res([]); };
      });
    });
  }

  function loadRecord(rec) {
    var model = {
      name: (rec.name || '存档').replace(/^自动存档 · /, ''),
      author: '本地存档',
      format: 'lite-save',
      size: rec.size.slice(),
      origin: [0, 0, 0],
      bounds: { min: [0, 0, 0], max: [rec.size[0], rec.size[1], rec.size[2]] },
      palette: rec.palette.slice(),
      props: rec.props || {},
      voxels: new Map(),
      count: 0,
      blockTypeCount: 0,
      regions: 1,
      sourceMeta: { save: rec.id }
    };
    return gunzip(rec.rle).then(function (buf) {
      var arr = new Uint32Array(buf);
      var s = rec.size, N = s[0] * s[1] * s[2];
      var vox = model.voxels, k = 0, types = new Set();
      for (var i = 0; i + 1 < arr.length; i += 2) {
        var v = arr[i], run = arr[i + 1];
        if (v) {
          var pid = v - 1;
          types.add(pid);
          for (var j = 0; j < run; j++) vox.set(k + j, pid);
        }
        k += run;
      }
      model.count = vox.size;
      model.blockTypeCount = types.size;
      model._restore = rec.player ? { player: rec.player, hot: rec.hot, hotIndex: rec.hotIndex } : null;
      return model;
    });
  }

  function applyRestored(model, rec) {
    var r = model._restore;
    if (!r) return;
    var inv = global.LiteInv;
    if (inv && r.hot && r.hot.length) {
      for (var i = 0; i < 9; i++) inv.setSlot(i, r.hot[i] || '');
      if (typeof r.hotIndex === 'number') inv.setHandIndex(r.hotIndex, true);
    }
    var p = r.player;
    if (!p) return;
     
    setTimeout(function () {
      if (global.LiteCreative && LiteCreative.enter) {
        LiteCreative.enter({ restore: p });
      }
    }, 60);
  }

  function load(id) {
    return list().then(function (arr) {
      var rec = null;
      for (var i = 0; i < arr.length; i++) if (arr[i].id === id) rec = arr[i];
      if (!rec) throw new Error('存档不存在');
      return loadRecord(rec).then(function (m) {
        if (!global.MCApp) throw new Error('渲染器未就绪');
        ST.model = m; ST.name = rec.name; currentSig = rec.sig || sigOf(m, rec.name);
        MCApp.showModel(m, rec.name);
        applyRestored(m, rec);
        toast('已读取存档：' + rec.name, 'ok');
        return true;
      });
    });
  }

  function remove(id) {
    return tx('readwrite', function (os) { os.delete(id); return true; });
  }

   
  function onModelLoaded(model, fname) {
    ST.model = model;
    ST.name = fname || model.name || '投影';
    currentSig = sigOf(model, ST.name);
    setStatus('');
     
    setTimeout(function () { offerRestore(model); }, 450);
  }

  function offerRestore(model) {
    list().then(function (arr) {
      var rec = null;
      for (var i = 0; i < arr.length; i++) {
        if (arr[i].id === 'auto:' + currentSig) { rec = arr[i]; break; }
      }
      if (!rec) return;
       
      showRestoreDialog(rec);
    });
  }

  function showRestoreDialog(rec) {
    var old = $('crRestore'); if (old) old.parentNode.removeChild(old);
    var d = document.createElement('div');
    d.id = 'crRestore';
    d.className = 'modal';
    d.innerHTML =
      '<div class="bsCard glass small">' +
      '  <div class="bsHead"><b>发现本地存档</b></div>' +
      '  <div class="bsHint">这个投影上次在浏览器里编辑过：<br>' +
      '    <b>' + rec.name + '</b> · ' + fmtTime(rec.ts) + ' · ' +
      '已保存 ' + rec.count.toLocaleString('zh-CN') + ' 个方块（' + kb(rec.bytes) + '）</div>' +
      '  <div class="crRestoreBtns">' +
      '    <button class="tb primary" id="crRestoreYes">继续上次编辑</button>' +
      '    <button class="tb" id="crRestoreNo">从投影原样开始</button>' +
      '    <button class="tb danger" id="crRestoreDel">删除存档</button></div>' +
      '</div>';
    document.body.appendChild(d);
    function close() { if (d.parentNode) d.parentNode.removeChild(d); }
    $('crRestoreYes').addEventListener('click', function () {
      close(); load(rec.id);
    });
    $('crRestoreNo').addEventListener('click', function () {
      close();
      toast('已忽略本地存档（原存档仍保留，可在「存档」面板里读取）', 'ok');
    });
    $('crRestoreDel').addEventListener('click', function () {
      remove(rec.id).then(function () { close(); toast('已删除该存档', 'ok'); });
    });
  }

   
  function buildPanel() {
    if ($('crSavePanel')) return;
    var d = document.createElement('div');
    d.id = 'crSavePanel';
    d.className = 'modal hidden';
    d.innerHTML =
      '<div class="bsCard glass invCard2">' +
      '  <div class="bsHead"><b>存档 · 浏览器本地</b><button id="crSaveClose">×</button></div>' +
      '  <div class="crSaveHint" id="crSaveHint">自动保存：编辑后 4 秒 / 每 45 秒。' +
      '    存档只存在这台设备的浏览器里，换设备请用「导出投影」。</div>' +
      '  <div id="crSaveList" class="crSaveList"><div class="empty">读取中…</div></div>' +
      '  <div class="crSaveFoot">' +
      '    <button class="tb primary" id="crSaveNew">立即保存为存档</button>' +
      '    <button class="tb" id="crSaveAuto">现在保存一次</button>' +
      '  </div>' +
      '</div>';
    document.body.appendChild(d);
    d.addEventListener('click', function (e) { if (e.target === d) closePanel(); });
    $('crSaveClose').addEventListener('click', closePanel);
    $('crSaveNew').addEventListener('click', function () {
      var name = prompt('存档名称', '存档 ' + new Date().toLocaleString('zh-CN'));
      if (!name) return;
      saveNow({ id: 'save:' + name, name: name, silent: false }).then(function (ok) {
        if (ok) renderPanel();
      });
    });
    $('crSaveAuto').addEventListener('click', function () {
      saveNow({ silent: false }).then(function () { renderPanel(); });
    });
  }

  function openPanel() {
    buildPanel();
    var p = $('crSavePanel');
    p.classList.remove('hidden');
    renderPanel();
    if (global.LiteInv && LiteInv.isOpen()) LiteInv.close();
  }
  function closePanel() {
    var p = $('crSavePanel');
    if (p) p.classList.add('hidden');
    if (global.LiteFreecam && LiteFreecam.relock) LiteFreecam.relock();
  }

  function renderPanel() {
    var box = $('crSaveList');
    if (!box) return;
    list().then(function (arr) {
      if (!arr.length) {
        box.innerHTML = '<div class="empty">还没有存档。编辑后会自动保存到这里。</div>';
        return;
      }
      var html = '';
      for (var i = 0; i < arr.length; i++) {
        var r = arr[i];
        var isAuto = String(r.id).indexOf('auto:') === 0;
        html += '<div class="crSaveRow" data-id="' + encodeURIComponent(r.id) + '">' +
          '<span class="crSaveName">' + (isAuto ? '⏱ ' : '★ ') +
          escapeHTML(String(r.name).replace(/^自动存档 · /, '')) + '</span>' +
          '<span class="crSaveMeta">' + fmtTime(r.ts) + ' · ' +
          (r.count || 0).toLocaleString('zh-CN') + ' 方块 · ' + kb(r.bytes || 0) + '</span>' +
          '<span class="crSaveOps"><button class="tb sm" data-op="load">读取</button>' +
          '<button class="tb sm danger" data-op="del">删除</button></span></div>';
      }
      box.innerHTML = html;
      box.onclick = function (e) {
        var b = e.target.closest ? e.target.closest('[data-op]') : null;
        if (!b) return;
        var row = b.closest('.crSaveRow');
        var id = decodeURIComponent(row.getAttribute('data-id'));
        if (b.getAttribute('data-op') === 'del') {
          if (!confirm('删除这个存档？')) return;
          remove(id).then(function () { renderPanel(); toast('已删除', 'ok'); });
        } else {
          closePanel();
          load(id);
        }
      };
    });
  }

  function escapeHTML(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function toast(msg, kind) {
    if (global.MCApp && MCApp.toast) MCApp.toast(msg, kind || 'ok');
  }

   
  function init() {
    openDB();
    setInterval(function () { if (dirty && ST.model) saveNow({ silent: true }); }, 45000);
    global.addEventListener('beforeunload', function (e) {
      if (!dirty) return;
       
    });
    document.addEventListener('visibilitychange', function () {
      if (document.hidden && dirty) saveNow({ silent: true });
    });
  }

  global.LiteSave = {
    init: init,
    onModelLoaded: onModelLoaded,
    schedule: schedule,
    saveNow: saveNow,
    openPanel: openPanel,
    list: list, load: load, remove: remove,
    isDirty: function () { return dirty; },
    lastSavedAt: function () { return lastSavedAt; },
    state: function () { return { db: !!db, failed: dbFailed, err: lastErr, dirty: dirty, sig: currentSig }; },
    _dbg: { rleEncode: rleEncode, buildVoxArray: buildVoxArray }
  };

  if (document.readyState === 'loading')
    document.addEventListener('DOMContentLoaded', init);
  else init();
})(typeof globalThis !== 'undefined' ? globalThis : this);
