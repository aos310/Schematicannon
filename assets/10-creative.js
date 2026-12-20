

















(function (global) {
  'use strict';

  var st = {
    on: false,
    mineTimer: 0,
    placeTimer: 0,
    lastMine: 0,
    lastPlace: 0,
    touch: false,
    hudTimer: 0
  };

  var REPLACEABLE = {
    'minecraft:short_grass': 1, 'minecraft:grass': 1, 'minecraft:tall_grass': 1,
    'minecraft:fern': 1, 'minecraft:large_fern': 1, 'minecraft:dead_bush': 1,
    'minecraft:water': 1, 'minecraft:flowing_water': 1, 'minecraft:lava': 1,
    'minecraft:flowing_lava': 1, 'minecraft:snow': 1, 'minecraft:vine': 1,
    'minecraft:air': 1, 'minecraft:cave_air': 1, 'minecraft:seagrass': 1,
    'minecraft:tall_seagrass': 1, 'minecraft:fire': 1, 'minecraft:soul_fire': 1,
    'minecraft:structure_void': 1, 'minecraft:light': 1, 'minecraft:short_grass': 1
  };

  var DOUBLE_RE = /(_door)$|^(sunflower|lilac|rose_bush|peony|tall_grass|large_fern|pitcher_plant|tall_seagrass)$/;
  var BED_RE = /_bed$/;
  var STAIRS_RE = /_stairs$/;
  var SLAB_RE = /_slab$/;
  var FENCE_RE = /_fence$/;
  var GATE_RE = /_fence_gate$/;
  var WALL_RE = /_wall$/;
  var PANE_RE = /_(pane|bars)$/;
  var TRAP_RE = /_trapdoor$/;
  var SIGN_RE = /_(sign|hanging_sign)$/;

  var FACING_BLOCKS = /(furnace|smoker|blast_furnace|chest|trapped_chest|barrel|observer|piston|dispenser|dropper|end_rod|grindstone|stonecutter|loom|lectern|carved_pumpkin|jack_o_lantern|beehive|bee_nest|decorated_pot|crafter|command_block|repeating_command_block|chain_command_block|jigsaw|structure_block|lightning_rod|calibrated_sculk_sensor|sculk_sensor)/;

  function $(id) { return document.getElementById(id); }
  function M() { return global.MCApp && MCApp.getModel(); }
  function R() { return global.MCApp && MCApp.renderer; }
  function INV() { return global.LiteInv; }
  function PL() { return global.LitePlayer; }

  function toast(msg, kind) {
    if (global.MCApp && MCApp.toast) MCApp.toast(msg, kind);
  }
  function sfx(kind, id) {
    if (global.LiteSfx && LiteSfx.play) LiteSfx.play(kind, id);
  }
  function norm(id) {
    return String(id || '').replace(/^minecraft:/, '').replace(/\[.*$/, '');
  }
  function keyOf(x, y, z, m) { return (y * m.size[2] + z) * m.size[0] + x; }
  function inBounds(m, x, y, z) {
    return x >= 0 && y >= 0 && z >= 0 &&
      x < m.size[0] && y < m.size[1] && z < m.size[2];
  }
  function pidAt(x, y, z) {
    var m = M(); if (!m || !inBounds(m, x, y, z)) return -1;
    var p = m.voxels.get(keyOf(x, y, z, m));
    return p === undefined ? -1 : p;
  }
  function idAt(x, y, z) {
    var p = pidAt(x, y, z); if (p < 0) return '';
    return norm(M().palette[p]);
  }
  function facingName(yaw) {
    var d = (yaw * 180 / Math.PI % 360 + 360) % 360;
    return d < 45 || d >= 315 ? 'north' : d < 135 ? 'east' : d < 225 ? 'south' : 'west';
  }
  function compOfNormal(n) {
    if (n[1] > 0.5) return 'up';
    if (n[1] < -0.5) return 'down';
    if (Math.abs(n[0]) > 0.5) return n[0] > 0 ? 'east' : 'west';
    return n[2] > 0 ? 'south' : 'north';
  }
  function yawDeg(yaw) {
    return (yaw * 180 / Math.PI % 360 + 360) % 360;
  }

   
  

  function centerPick() {
    var r = R(); if (!r) return null;
    var f = global.LiteFreecam && global.LiteFreecam.state ? global.LiteFreecam.state() : null;
    if (f && f.on && r.pickRay) {
      var cp = Math.cos(f.pitch);
      var d = [Math.sin(f.yaw) * cp, Math.sin(f.pitch), -Math.cos(f.yaw) * cp];
      var dl = Math.hypot(d[0], d[1], d[2]) || 1;
      d = [d[0] / dl, d[1] / dl, d[2] / dl];
      return r.pickRay(f.pos, d);
    }
    var mt = r._metrics();
    return r.pick(mt.w / 2, mt.h / 2);
  }

  function mine() {
    if (!st.on) return false;
    if (INV() && INV().isOpen()) return false;
    var h = centerPick(); if (!h) return false;
    var m = M();
    var id = String(m.palette[h.pid] || '');
    var base = norm(id);

    var changes = [{ x: h.x, y: h.y, z: h.z, pid: -1 }];
     
    if (DOUBLE_RE.test(base) || BED_RE.test(base)) {
      // v83：双格方块破坏联动。不依赖 props（老投影/手放可能丢 half），
      // 用邻格探测：上/下邻是同类门或植物→联动；床则探测四邻同类床。
      var isBed = BED_RE.test(base);
      var nx2 = h.x, ny = h.y, nz2 = h.z;
      if (isBed) {
        var bd = [[1, 0], [-1, 0], [0, 1], [0, -1]];
        for (var bi = 0; bi < 4; bi++) {
          var ox = bd[bi][0], oz = bd[bi][1];
          if (norm(idAt(h.x + ox, h.y, h.z + oz)) === base) { nx2 = h.x + ox; nz2 = h.z + oz; break; }
        }
      } else {
        var up2 = norm(idAt(h.x, h.y + 1, h.z)), dn2 = h.y > 0 ? norm(idAt(h.x, h.y - 1, h.z)) : '';
        if (up2 === base) { ny = h.y + 1; }            // 我是下半 → 联动上半
        else if (dn2 === base) { ny = h.y - 1; }       // 我是上半 → 联动下半
        else {
          var halfP = (id.match(/half=(upper|top|lower|bottom)/) || [])[1] || '';
          ny = h.y + (halfP === 'upper' || halfP === 'top' ? -1 : 1);
        }
      }
      if (ny !== h.y || nx2 !== h.x || nz2 !== h.z) {
        if (ny >= 0 && ny < m.size[1] && nx2 >= 0 && nx2 < m.size[0] && nz2 >= 0 && nz2 < m.size[2]) {
          var otherBase = norm(idAt(nx2, ny, nz2));
          var sameKind = isBed ? BED_RE.test(otherBase) : otherBase === base;
          if (sameKind) changes.push({ x: nx2, y: ny, z: nz2, pid: -1 });
        }
      }
    }
     
    if (FENCE_RE.test(base) || WALL_RE.test(base) || PANE_RE.test(base)) {
      collectNeighborFixes(h.x, h.y, h.z, changes);
    }
    MCApp.editVoxels(changes, '破坏');
    burstParticles(base, 12);
    sfx('break', base);
    swing();
     
    refreshSelect();
    if (global.LiteSave) LiteSave.schedule();
    return true;
  }

   
  function connectFamily(base) {
    if (FENCE_RE.test(base)) return 'fence';
    if (WALL_RE.test(base)) return 'wall';
    if (PANE_RE.test(base)) return 'pane';
    return null;
  }

  function neighborConnects(base, x, y, z) {
    var id = idAt(x, y, z);
    if (!id) return false;
    var fam = connectFamily(base);
    if (fam === 'fence') return FENCE_RE.test(id) || isFullSolid(x, y, z);
    if (fam === 'pane') return PANE_RE.test(id) || isFullSolid(x, y, z);
    if (fam === 'wall') return WALL_RE.test(id) || isFullSolid(x, y, z);
    return false;
  }

  function isFullSolid(x, y, z) {
    var pid = pidAt(x, y, z); if (pid < 0) return false;
    var r = R();
    if (!r || !r.full) return false;
    if (r.full[pid] !== 1) return false;
    var id = String(M().palette[pid] || '');
    if (/leaves|glass|ice/.test(id)) return false;
    return true;
  }

  function connectionProps(base, x, y, z) {
    var fam = connectFamily(base);
    var p = {};
    if (fam === 'fence' || fam === 'pane') {
      p.north = neighborConnects(base, x, y, z - 1) ? 'true' : 'false';
      p.south = neighborConnects(base, x, y, z + 1) ? 'true' : 'false';
      p.east = neighborConnects(base, x + 1, y, z) ? 'true' : 'false';
      p.west = neighborConnects(base, x - 1, y, z) ? 'true' : 'false';
    } else if (fam === 'wall') {
      p.north = neighborConnects(base, x, y, z - 1) ? 'low' : 'none';
      p.south = neighborConnects(base, x, y, z + 1) ? 'low' : 'none';
      p.east = neighborConnects(base, x + 1, y, z) ? 'low' : 'none';
      p.west = neighborConnects(base, x - 1, y, z) ? 'low' : 'none';
      p.up = (idAt(x, y + 1, z) && WALL_RE.test(idAt(x, y + 1, z))) ? 'true' : 'false';
    }
    return p;
  }

   
  function collectNeighborFixes(x, y, z, changes) {
    var DIRS = [[0, -1], [0, 1], [1, 0], [-1, 0]];
    for (var i = 0; i < 4; i++) {
      var nx = x + DIRS[i][0], nz = z + DIRS[i][1];
      var nid = idAt(nx, y, nz);
      if (!nid) continue;
      var fam = connectFamily(nid);
      if (!fam) continue;
      var props = connectionProps(nid, nx, y, nz);
      var np = MCApp.blockPid(nid, props);
      if (np !== pidAt(nx, y, nz)) changes.push({ x: nx, y: y, z: nz, pid: np });
    }
  }

  function hitsPlayer(x, y, z) {
    var P = PL();
    if (!P || !P.active()) return false;
    var f = P.feet();
    var px0 = f[0] - 0.3, px1 = f[0] + 0.3;
    var py0 = f[1], py1 = f[1] + 1.8;
    var pz0 = f[2] - 0.3, pz1 = f[2] + 0.3;
    if (x + 1 <= px0 || x >= px1) return false;
    if (z + 1 <= pz0 || z >= pz1) return false;
    if (y + 1 <= py0 || y >= py1) return false;
    return true;
  }

  function handBase() {
    var I = INV();
    return I ? norm(I.handId()) : '';
  }

  function place() {
    if (!st.on) return false;
    if (INV() && INV().isOpen()) return false;
    var I = INV();
    var base = handBase();
    if (!base) { toast('先按 E 选一个方块放到快捷栏', 'err'); return false; }
    var h = centerPick(); if (!h) return false;
    var m = M();
    var n = h.face || [0, 1, 0];
    var id = idAt(h.x, h.y, h.z);

    var tx, ty, tz;
    if (REPLACEABLE['minecraft:' + id]) { tx = h.x; ty = h.y; tz = h.z; }
    else {
      tx = h.x + Math.round(n[0]); ty = h.y + Math.round(n[1]); tz = h.z + Math.round(n[2]);
    }
    if (!inBounds(m, tx, ty, tz)) { toast('超出投影边界', 'err'); return false; }
    if (hitsPlayer(tx, ty, tz)) { toast('这里是你自己站的位置', 'err'); return false; }
    if (idAt(tx, ty, tz) && !REPLACEABLE['minecraft:' + idAt(tx, ty, tz)]) {
      toast('这里已经有方块了', 'err'); return false;
    }

    var f = global.LiteFreecam.state();
    var faceYaw = facingName(f.yaw);
    var changes = [];
    var label = '放置';

    if (BED_RE.test(base)) {
       
      var yaw4 = faceYaw;
      var dv = { north: [0, -1], south: [0, 1], east: [1, 0], west: [-1, 0] }[yaw4];
      var hx = tx + dv[0], hz = tz + dv[1];
      if (!inBounds(m, hx, ty, hz)) { toast('放不下两格床', 'err'); return false; }
      if (idAt(hx, ty, hz) && !REPLACEABLE['minecraft:' + idAt(hx, ty, hz)]) {
        toast('床尾被挡住了', 'err'); return false;
      }
      changes.push({ x: tx, y: ty, z: tz, pid: MCApp.blockPid(base, { part: 'foot', facing: yaw4, occupied: 'false' }) });
      changes.push({ x: hx, y: ty, z: hz, pid: MCApp.blockPid(base, { part: 'head', facing: yaw4, occupied: 'false' }) });
      label = '放置床';
    } else if (DOUBLE_RE.test(base) && !TRAP_RE.test(base)) {
      if (ty + 1 >= m.size[1]) { toast('上方空间不足，放不下两格方块', 'err'); return false; }
      var upId = idAt(tx, ty + 1, tz);
      if (upId && !REPLACEABLE['minecraft:' + upId]) { toast('上方被挡住了，放不下两格方块', 'err'); return false; }
      if (/_door$/.test(base)) {
        changes.push({ x: tx, y: ty, z: tz, pid: MCApp.blockPid(base, { facing: faceYaw, half: 'lower', hinge: 'left', open: 'false' }) });
        changes.push({ x: tx, y: ty + 1, z: tz, pid: MCApp.blockPid(base, { facing: faceYaw, half: 'upper', hinge: 'left', open: 'false' }) });
      } else {
        changes.push({ x: tx, y: ty, z: tz, pid: MCApp.blockPid(base, { half: 'lower' }) });
        changes.push({ x: tx, y: ty + 1, z: tz, pid: MCApp.blockPid(base, { half: 'upper' }) });
      }
      label = '放置两格方块';
    } else if (SLAB_RE.test(base)) {
      var top = n[1] < 0;
      changes.push({ x: tx, y: ty, z: tz, pid: MCApp.blockPid(base, { type: top ? 'top' : 'bottom' }) });
    } else if (STAIRS_RE.test(base)) {
      var halfS = n[1] < 0 ? 'top' : 'bottom';
      changes.push({
        x: tx, y: ty, z: tz,
        pid: MCApp.blockPid(base, { facing: faceYaw, half: halfS, shape: 'straight' })
      });
    } else if (TRAP_RE.test(base)) {
      var halfT = (n[1] < 0) ? 'top' : 'bottom';
      changes.push({
        x: tx, y: ty, z: tz,
        pid: MCApp.blockPid(base, { facing: faceYaw, half: halfT, open: 'false' })
      });
    } else if (GATE_RE.test(base)) {
      changes.push({ x: tx, y: ty, z: tz, pid: MCApp.blockPid(base, { facing: faceYaw, open: 'false', in_wall: 'false' }) });
    } else if (FENCE_RE.test(base) || WALL_RE.test(base) || PANE_RE.test(base)) {
      var props = connectionProps(base, tx, ty, tz);
      changes.push({ x: tx, y: ty, z: tz, pid: MCApp.blockPid(base, props) });
      collectNeighborFixes(tx, ty, tz, changes);
    } else if (/(_log|_wood|_stem|_hyphae|_pillar)$/.test(base)) {
      var axis = Math.abs(n[1]) > 0.5 ? 'y' : (Math.abs(n[0]) > 0.5 ? 'x' : 'z');
      changes.push({ x: tx, y: ty, z: tz, pid: MCApp.blockPid(base, { axis: axis }) });
    } else if (SIGN_RE.test(base)) {
      var rot = Math.round((yawDeg(f.yaw) + 180) / 22.5) % 16;
      if (n[1] < 0) changes.push({ x: tx, y: ty, z: tz, pid: MCApp.blockPid(base, { rotation: String(rot % 16) }) });
      else changes.push({ x: tx, y: ty, z: tz, pid: MCApp.blockPid(base, { facing: compOfNormal(n) }) });
    } else if (/torch$/.test(base) && !/redstone/.test(base)) {
      if (n[1] < 0) {
        var wallTorch = base.replace(/torch$/, 'wall_torch');
        changes.push({ x: tx, y: ty, z: tz, pid: MCApp.blockPid(wallTorch, { facing: compOfNormal(n) }) });
      } else {
        changes.push({ x: tx, y: ty, z: tz, pid: MCApp.blockPid(base, {}) });
      }
    } else if (base === 'lever') {
      // v78：拉杆贴附面判断（face=wall/floor/ceiling + facing）。
      var lface, lfacing;
      if (n[1] > 0.5) { lface = 'floor'; lfacing = faceYaw; }
      else if (n[1] < -0.5) { lface = 'ceiling'; lfacing = faceYaw; }
      else { lface = 'wall'; lfacing = compOfNormal(n); }
      changes.push({ x: tx, y: ty, z: tz, pid: MCApp.blockPid(base, { face: lface, facing: lfacing, powered: 'false' }) });
    } else if (/_banner$/.test(base)) {
      // v78：旗帜地面旗(rotation 16 档)/墙旗(facing=贴附方向)。
      var brot = Math.round((yawDeg(f.yaw) + 180) / 22.5) % 16;
      if (Math.abs(n[1]) < 0.5) {
        changes.push({ x: tx, y: ty, z: tz, pid: MCApp.blockPid(base.replace(/_banner$/, '_wall_banner'), { facing: compOfNormal(n) }) });
      } else {
        changes.push({ x: tx, y: ty, z: tz, pid: MCApp.blockPid(base, { rotation: String((brot + 16) % 16) }) });
      }
    } else if (FACING_BLOCKS.test(base)) {
      var opp = { north: 'south', south: 'north', east: 'west', west: 'east' }[faceYaw];
      changes.push({ x: tx, y: ty, z: tz, pid: MCApp.blockPid(base, { facing: opp }) });
    } else if (/ladder$/.test(base)) {
      changes.push({ x: tx, y: ty, z: tz, pid: MCApp.blockPid(base, { facing: compOfNormal(n) }) });
    } else {
      changes.push({ x: tx, y: ty, z: tz, pid: MCApp.blockPid(base, {}) });
    }

    MCApp.editVoxels(changes, label);
    burstParticles(base, 8);
    sfx('place', base);
    swing();
    refreshSelect();
    if (global.LiteSave) LiteSave.schedule();
    return true;
  }

   
  function refreshSelect() {
    var r = R(); if (!r || !r.setSelected) return;
    var h = centerPick();
    if (h) r.setSelected({ x: h.x, y: h.y, z: h.z, pid: h.pid });
    else r.setSelected(null);
  }

   
  var fx = null, fxCtx = null, parts = [], fxRaf = 0;
  function ensureFx() {
    if (fx) return;
    fx = $('crFx');
    if (!fx) return;
    fxCtx = fx.getContext('2d');
    resizeFx();
    global.addEventListener('resize', resizeFx);
  }
  function resizeFx() {
    if (!fx) return;
    var dpr = Math.min(global.devicePixelRatio || 1, 2);
    fx.width = Math.floor(innerWidth * dpr);
    fx.height = Math.floor(innerHeight * dpr);
    fx.style.width = innerWidth + 'px';
    fx.style.height = innerHeight + 'px';
    fxCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  function burstParticles(base, n) {
    ensureFx();
    if (!fxCtx) return;
    var c = (global.Blocks && global.Blocks.colorOf) ? global.Blocks.colorOf(base) : [150, 150, 150];
    var col = 'rgb(' + c[0] + ',' + c[1] + ',' + c[2] + ')';
    var cx = innerWidth / 2, cy = innerHeight / 2;
    for (var i = 0; i < n; i++) {
      parts.push({
        x: cx + (Math.random() - 0.5) * 26,
        y: cy + (Math.random() - 0.5) * 26,
        vx: (Math.random() - 0.5) * 170,
        vy: -Math.random() * 150 - 30,
        life: 0.45 + Math.random() * 0.35,
        t: 0, size: 3 + Math.random() * 4,
        rot: Math.random() * 6.28, vr: (Math.random() - 0.5) * 12,
        col: col
      });
    }
    if (parts.length > 160) parts.splice(0, parts.length - 160);
    if (!fxRaf) fxRaf = requestAnimationFrame(tickFx);
  }
  var lastFx = 0;
  function tickFx(t) {
    fxRaf = 0;
    if (!fxCtx) return;
    var dt = lastFx ? Math.min((t - lastFx) / 1000, 0.05) : 0.016;
    lastFx = t;
    fxCtx.clearRect(0, 0, innerWidth, innerHeight);
    for (var i = parts.length - 1; i >= 0; i--) {
      var p = parts[i];
      p.t += dt;
      if (p.t >= p.life) { parts.splice(i, 1); continue; }
      p.vy += 620 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vr * dt;
      var a = 1 - p.t / p.life;
      fxCtx.save();
      fxCtx.globalAlpha = a * 0.95;
      fxCtx.translate(p.x, p.y);
      fxCtx.rotate(p.rot);
      fxCtx.fillStyle = p.col;
      fxCtx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size);
      fxCtx.restore();
    }
    if (parts.length) fxRaf = requestAnimationFrame(tickFx);
    else { fxCtx.clearRect(0, 0, innerWidth, innerHeight); lastFx = 0; }
  }

   
  function swing() {
    if (global.LiteInv) LiteInv.swing();
  }

  function ensureUI() {
    if ($('crHand')) return;
    var hand = document.createElement('div');
    hand.id = 'crHand';
    hand.innerHTML = '<canvas id="crHandCv" width="150" height="150"></canvas>';
    document.body.appendChild(hand);

    var name = document.createElement('div');
    name.id = 'crItemName';
    document.body.appendChild(name);

    var canvasFx = document.createElement('canvas');
    canvasFx.id = 'crFx';
    document.body.appendChild(canvasFx);

    var hud = document.createElement('div');
    hud.id = 'crHudBar';
    hud.className = 'glass';
    hud.innerHTML = '<b>创造模式</b><span id="crHudPos">—</span>' +
      '<span id="crHudMode">飞行</span><span id="crSaveState"></span>';
    document.body.appendChild(hud);

    var bar = document.createElement('div');
    bar.id = 'crBar';
    bar.innerHTML =
      '<button class="crTool" id="crBagBtn" title="物品栏 (E)">背包 E</button>' +
      '<button class="crTool" id="crSaveBtn2" title="存档">存档</button>' +
      '<button class="crTool" id="crExpBtn" title="导出 1.21.11 投影">导出</button>' +
      '<button class="crTool" id="crFlyBtn" title="切换飞行（双击空格）">飞行</button>' +
      '<button class="crTool" id="crUndoBtn" title="撤销 Ctrl+Z">撤销</button>' +
      '<button class="crTool" id="crExitBtn" title="退出 Esc">退出</button>';
    document.body.appendChild(bar);

    $('crBagBtn').addEventListener('click', function () { INV().toggle(); });
    $('crSaveBtn2').addEventListener('click', function () { global.LiteSave.openPanel(); });
    $('crExpBtn').addEventListener('click', function () {
      if (global.MCApp && MCApp.exportLitematic) MCApp.exportLitematic('1.21.11');
    });
    $('crFlyBtn').addEventListener('click', function () {
      if (PL()) PL().toggleFly(); updateHud();
    });
    $('crUndoBtn').addEventListener('click', function () { if (MCApp.undo) MCApp.undo(); });
    $('crExitBtn').addEventListener('click', function () {
      if (global.LiteFreecam) LiteFreecam.exit();
    });

     
    var ov = $('fcOverlay');
    if (ov) {
      var bag = document.createElement('div');
      bag.id = 'crBag'; bag.className = 'fcBtn crMini';
      bag.textContent = '包';
      bag.title = '物品栏';
      bag.addEventListener('pointerdown', function (e) {
        e.preventDefault(); e.stopPropagation();
        INV().toggle();
      });
      ov.appendChild(bag);

      var fly = document.createElement('div');
      fly.id = 'crFly'; fly.className = 'fcBtn crMini';
      fly.textContent = '飞';
      fly.addEventListener('pointerdown', function (e) {
        e.preventDefault(); e.stopPropagation();
        if (PL()) PL().toggleFly();
        updateHud();
      });
      ov.appendChild(fly);

      var jump = document.createElement('div');
      jump.id = 'crJump'; jump.className = 'fcBtn crMini';
      jump.textContent = '跳';
      jump.addEventListener('pointerdown', function (e) {
        e.preventDefault(); e.stopPropagation();
        st.touchJump = true;
        jump.classList.add('on');
      });
      function jumpOff() { st.touchJump = false; jump.classList.remove('on'); }
      jump.addEventListener('pointerup', jumpOff);
      jump.addEventListener('pointercancel', jumpOff);
      jump.addEventListener('pointerleave', jumpOff);
      ov.appendChild(jump);
    }
  }

  function updateHud() {
    var pos = $('crHudPos'), md = $('crHudMode');
    if (!pos) return;
    var P = PL();
    if (P && P.active()) {
      var f = P.feet();
      pos.textContent = 'X ' + Math.floor(f[0]) + '  Y ' + Math.floor(f[1]) + '  Z ' + Math.floor(f[2]);
      md.textContent = P.flying() ? '飞行' : (P.inWater() ? '游泳' : '行走');
      md.className = P.flying() ? 'fly' : '';
    }
    var fb = $('crFlyBtn');
    if (fb && P) fb.classList.toggle('on', P.flying());
  }

  function startHud() {
    stopHud();
    st.hudTimer = setInterval(updateHud, 200);
    updateHud();
  }
  function stopHud() {
    if (st.hudTimer) clearInterval(st.hudTimer);
    st.hudTimer = 0;
  }

   
  function isLocked() {
    var f = global.LiteFreecam && LiteFreecam.state ? LiteFreecam.state() : null;
    return !!(f && f.on && f.locked);
  }
  function uiOpen() {
    if (INV() && INV().isOpen()) return true;
    var sp = $('crSavePanel');
    if (sp && !sp.classList.contains('hidden')) return true;
    return false;
  }

  function onMouseDown(e) {
    if (!st.on || uiOpen()) return;
    if (!isLocked()) return;
    if (e.button === 0) {
      e.preventDefault();
      mine();
      clearInterval(st.mineTimer);
      st.mineTimer = setInterval(mine, 190);
    } else if (e.button === 2) {
      e.preventDefault();
      place();
      clearInterval(st.placeTimer);
      st.placeTimer = setInterval(place, 200);
    } else if (e.button === 1) {
      e.preventDefault();
      var h = centerPick();
      if (h) pickBlock(h);
    }
  }
  function onMouseUp() {
    if (st.mineTimer) { clearInterval(st.mineTimer); st.mineTimer = 0; }
    if (st.placeTimer) { clearInterval(st.placeTimer); st.placeTimer = 0; }
  }

  function pickBlock(h) {
    var id = idAt(h.x, h.y, h.z);
    if (!id) return;
    INV().setHandId(id);
    sfx('pick', id);
    toast('取色：' + INV().zh(id));
  }

  function onKey(e) {
    if (!st.on) return;
     
    if (e.target && /INPUT|TEXTAREA/.test(e.target.tagName)) {
      if (e.key === 'Escape') { INV().close(); }
      return;
    }
    if (e.code === 'KeyE') {
      e.preventDefault(); e.stopPropagation();
      INV().toggle();
      if (INV().isOpen()) sfx('open');
      return;
    }
    if (uiOpen()) {
      if (e.key === 'Escape') { INV().close(); e.preventDefault(); e.stopPropagation(); }
      return;
    }
    if (e.code && /^Digit[1-9]$/.test(e.code)) {
      INV().setHandIndex(parseInt(e.code.slice(5), 10) - 1);
      e.preventDefault(); e.stopPropagation();
    }
    if (e.code === 'KeyF' && !e.ctrlKey && !e.metaKey) {
      if (PL()) { PL().toggleFly(); updateHud(); }
      e.preventDefault(); e.stopPropagation();
    }
    

    if (e.code === 'KeyQ' && !e.ctrlKey && !e.metaKey) {
      drop();
      e.preventDefault(); e.stopPropagation();
    }
  }

  function drop() {
    var I = INV(); if (!I) return;
    var i = I.hotIndex(), id = I.handId();
    if (!id) return;
    sfx('place', id);
    burstParticles(id, 6);
    I.setSlot(i, null);
    I.renderHotbar();
    I.redrawHand();
    toast('已丢出 ' + I.zh(id));
  }

  function onWheel(e) {
    if (!st.on || uiOpen() || !isLocked()) return;
    e.preventDefault();
    var I = INV();
    I.setHandIndex(I.hotIndex() + (e.deltaY > 0 ? 1 : -1));
  }

  function onContext(e) {
    if (st.on) e.preventDefault();
  }

  function bindTouchButtons() {
    var mi = $('crMine'), pl = $('crPlace');
    function hold(el, fn, ms) {
      if (!el) return;
      var timer = 0;
      el.addEventListener('pointerdown', function (e) {
        e.preventDefault(); e.stopPropagation();
        fn(); timer = setInterval(fn, ms);
        try { el.setPointerCapture(e.pointerId); } catch (_) { }
      });
      function stop() { clearInterval(timer); timer = 0; }
      el.addEventListener('pointerup', stop);
      el.addEventListener('pointercancel', stop);
      el.addEventListener('pointerleave', stop);
      el.addEventListener('lostpointercapture', stop);
    }
    hold(mi, mine, 210);
    hold(pl, place, 220);
  }

   
  function showUI(on) {
    var ids = ['crUi', 'crHand', 'crFx', 'crHudBar', 'crBar', 'crTip'];
    for (var i = 0; i < ids.length; i++) {
      var e = $(ids[i]); if (e) e.classList.toggle('hidden', !on);
    }
    document.body.classList.toggle('cr-active', on);
     
    document.body.classList.toggle('cr-show', on);
  }

  function enter(opts) {
    opts = opts || {};
    if (st.on) return;
    ensureUI();
    if (!global.LiteFreecam.state().on) global.LiteFreecam.enter();
    st.on = true;
    var m = M(), r = R();
    if (!m) { toast('请先载入一个投影', 'err'); st.on = false; return; }

    window.__liteFastEdit = true;
    if (global.LiteSave) LiteSave.init && LiteSave.init();

    var pin = null;
    if (opts.restore) {
      pin = {
        pos: opts.restore.feet,
        fly: !!opts.restore.fly,
        spawn: opts.restore.spawn || opts.restore.feet
      };
    }
    if (PL()) PL().activate(m, r, pin);
    if (opts.restore) {
      // v84：feet 是模型格子坐标，teleport 需要渲染坐标（中心系），先转换。
      var w0 = r.localToWorld(opts.restore.feet[0], opts.restore.feet[1], opts.restore.feet[2]);
      global.LiteFreecam.teleport(
        w0[0], w0[1] + 1.62, w0[2],
        opts.restore.yaw, opts.restore.pitch);
      if (PL() && PL().setFly) PL().setFly(!!opts.restore.fly);
    }

    INV().init();
    INV().renderHotbar();
    INV().onHandChange = function () {
      INV().redrawHand();
      updateHud();
    };
    INV().redrawHand();

    showUI(true);
    startHud();
    bindTouchButtons();
     
    var tip = document.getElementById('fcTip');
    if (tip && global.LiteFreecam.state().touch) {
      tip.dataset.def = tip.dataset.def || tip.textContent;
      tip.textContent = '方向键走动 · 右侧拖动转视角 · 挖 / 放 / 取 · 背包 · 点「键位」可改布局';
    }
    if (global.LiteTouch) global.LiteTouch.sync();
    refreshSelect();
    if (!opts.restore) {
      var f = PL() ? PL().feet() : [0, 0, 0];
      if (f[1] > 0) toast('创造模式 · WASD 走动 · 双击空格飞行 · E 打开背包');
    }
    updateHud();
  }

  function exit(full) {
    if (!st.on) return;
    st.on = false;
    onMouseUp();
    stopHud();
    if (global.LiteSave && LiteSave.isDirty && LiteSave.isDirty()) {
      LiteSave.saveNow({ silent: true });
    }
    if (PL()) PL().deactivate();
    window.__liteFastEdit = false;
    if (INV() && INV().isOpen()) INV().close();
    showUI(false);
    if (global.LiteTouch) global.LiteTouch.sync();
    var tip2 = document.getElementById('fcTip');
    if (tip2 && tip2.dataset.def) { tip2.textContent = tip2.dataset.def; delete tip2.dataset.def; }
    if (fxCtx) { parts.length = 0; fxCtx.clearRect(0, 0, innerWidth, innerHeight); }
     
    if (global.MCApp && MCApp.refreshStats) MCApp.refreshStats();
    if (full !== false && global.LiteFreecam) global.LiteFreecam.exit();
  }

  function init() {
    ensureUI();
    


    showUI(false);
    bindTouchButtons();
    document.addEventListener('mousedown', onMouseDown, true);
    document.addEventListener('mouseup', onMouseUp, true);
    document.addEventListener('contextmenu', onContext, true);
    window.addEventListener('keydown', onKey, true);
    document.addEventListener('wheel', onWheel, { capture: true, passive: false });
    ensureFx();
  }

  global.LiteCreative = {
    init: init, enter: enter, exit: exit,
    mine: mine, place: place,
    pickBlock: pickBlock,
    pickCenter: function () { var h = centerPick(); if (h) pickBlock(h); },
    drop: drop,
     
    setHandById: function (id) { if (INV()) INV().setHandId(id); },
    setHandIndex: function (i) { if (INV()) INV().setHandIndex(i); },
    refreshSelect: refreshSelect,
    state: function () {
      return {
        on: st.on,
        hand: handBase(),
        hot: INV() ? INV().hot() : [],
        hotIndex: INV() ? INV().hotIndex() : 0,
        locked: isLocked(),
        fly: PL() ? PL().flying() : false
      };
    },
    touchJump: function () { return !!st.touchJump; }
  };
  if (document.readyState === 'loading')
    document.addEventListener('DOMContentLoaded', init);
  else init();
})(typeof globalThis !== 'undefined' ? globalThis : this);
