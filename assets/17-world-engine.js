











(function (global) {
  'use strict';

  var WHITE_TINT = [1, 1, 1];

  // 红石粉几何：与预览端 04-renderer.js 的 dustGeom 完全一致（中心线 + 四方向支线 + power 数字贴图片）。
  function dustGeom(props, pw, TILES) {
    var w = (TILES && TILES.__white__) || [0.0024414, 0.0024414, 0.0170898, 0.0170898];
    var du = TILES && TILES['lite_dust_' + pw];
    function bar(a, b, c, d, e, f) {
      var el = [a, b, c, d, e, f];
      for (var k = 0; k < 6; k++) el.push([w[0], w[1], w[2], w[3], -1, 0]);
      return el;
    }
    function pv(k) { return String((props && props[k]) || 'none'); }
    var els = [bar(6, 0.4, 6, 10, 1.6, 10)];
    if (pv('north') !== 'none') els.push(bar(6, 0.4, 0, 10, 1.6, 6));
    if (pv('south') !== 'none') els.push(bar(6, 0.4, 10, 10, 1.6, 16));
    if (pv('west') !== 'none') els.push(bar(0, 0.4, 6, 6, 1.6, 10));
    if (pv('east') !== 'none') els.push(bar(10, 0.4, 6, 16, 1.6, 10));
    if (du) {
      var el = [3, 1.8, 3, 13, 1.8, 13, 0, 0, [du[0], du[1], du[2], du[3], -1, 0], 0, 0, 0];
      el[12] = { digit: 1 };
      els.push(el);
    }
    return els;
  }

  function perspective(out, fovy, aspect, near, far) {
    var f = 1 / Math.tan(fovy / 2), nf = 1 / (near - far);
    out[0] = f / aspect; out[1] = 0; out[2] = 0; out[3] = 0;
    out[4] = 0; out[5] = f; out[6] = 0; out[7] = 0;
    out[8] = 0; out[9] = 0; out[10] = (far + near) * nf; out[11] = -1;
    out[12] = 0; out[13] = 0; out[14] = 2 * far * near * nf; out[15] = 0;
    return out;
  }
  function lookAt(out, eye, center, up) {
    var zx = eye[0] - center[0], zy = eye[1] - center[1], zz = eye[2] - center[2];
    var l = Math.hypot(zx, zy, zz) || 1; zx /= l; zy /= l; zz /= l;
    var xx = up[1] * zz - up[2] * zy, xy = up[2] * zx - up[0] * zz, xz = up[0] * zy - up[1] * zx;
    l = Math.hypot(xx, xy, xz) || 1; xx /= l; xy /= l; xz /= l;
    var yx = zy * xz - zz * xy, yy = zz * xx - zx * xz, yz = zx * xy - zy * xx;
    out[0] = xx; out[1] = yx; out[2] = zx; out[3] = 0;
    out[4] = xy; out[5] = yy; out[6] = zy; out[7] = 0;
    out[8] = xz; out[9] = yz; out[10] = zz; out[11] = 0;
    out[12] = -(xx * eye[0] + xy * eye[1] + xz * eye[2]);
    out[13] = -(yx * eye[0] + yy * eye[1] + yz * eye[2]);
    out[14] = -(zx * eye[0] + zy * eye[1] + zz * eye[2]);
    out[15] = 1;
    return out;
  }
  function mul(out, a, b) {
    for (var c = 0; c < 4; c++) for (var r = 0; r < 4; r++) {
      out[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] +
        a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
    }
    return out;
  }
  function identity(o) { o = o || new Float32Array(16); o.set([1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1]); return o; }
  function invert(out, m) {
    var a00=m[0],a01=m[1],a02=m[2],a03=m[3],a10=m[4],a11=m[5],a12=m[6],a13=m[7],
        a20=m[8],a21=m[9],a22=m[10],a23=m[11],a30=m[12],a31=m[13],a32=m[14],a33=m[15];
    var b00=a00*a11-a01*a10,b01=a00*a12-a02*a10,b02=a00*a13-a03*a10,
        b03=a01*a12-a02*a11,b04=a01*a13-a03*a11,b05=a02*a13-a03*a12,
        b06=a20*a31-a21*a30,b07=a20*a32-a22*a30,b08=a20*a33-a23*a30,
        b09=a21*a32-a22*a31,b10=a21*a33-a23*a31,b11=a22*a33-a23*a32;
    var det=b00*b11-b01*b10+b02*b09+b03*b08-b04*b07+b05*b06;
    if (!det) return identity(out); det = 1 / det;
    out[0]=(a11*b11-a12*b10+a13*b09)*det; out[1]=(a02*b10-a01*b11-a03*b09)*det;
    out[2]=(a31*b05-a32*b04+a33*b03)*det; out[3]=(a22*b04-a21*b05-a23*b03)*det;
    out[4]=(a12*b08-a10*b11-a13*b07)*det; out[5]=(a00*b11-a02*b08+a03*b07)*det;
    out[6]=(a32*b02-a30*b05-a33*b01)*det; out[7]=(a20*b05-a22*b02+a23*b01)*det;
    out[8]=(a10*b10-a11*b08+a13*b06)*det; out[9]=(a01*b08-a00*b10-a03*b06)*det;
    out[10]=(a30*b04-a31*b02+a33*b00)*det; out[11]=(a21*b02-a20*b04-a23*b00)*det;
    out[12]=(a11*b07-a10*b09-a12*b06)*det; out[13]=(a00*b09-a01*b07+a02*b06)*det;
    out[14]=(a31*b01-a30*b03-a32*b00)*det; out[15]=(a20*b03-a21*b01+a22*b00)*det;
    return out;
  }
  function clamp(v,a,b){return v<a?a:v>b?b:v;}

   
  var FD = [
    { n:[ 1,0,0], v:[[1,0,0],[1,1,0],[1,1,1],[1,0,1]], t:[[0,1],[0,0],[1,0],[1,1]] },
    { n:[-1,0,0], v:[[0,0,1],[0,1,1],[0,1,0],[0,0,0]], t:[[0,1],[0,0],[1,0],[1,1]] },
    { n:[ 0,1,0], v:[[0,1,0],[0,1,1],[1,1,1],[1,1,0]], t:[[0,0],[0,1],[1,1],[1,0]] },
    { n:[ 0,-1,0], v:[[0,0,1],[0,0,0],[1,0,0],[1,0,1]], t:[[0,1],[0,0],[1,0],[1,1]] },
    { n:[ 0,0,1], v:[[1,0,1],[1,1,1],[0,1,1],[0,0,1]], t:[[1,1],[1,0],[0,0],[0,1]] },
    { n:[ 0,0,-1], v:[[0,0,0],[0,1,0],[1,1,0],[1,0,0]], t:[[0,1],[0,0],[1,0],[1,1]] }
  ];
  var TRI = [0,1,2, 0,2,3];
  var NB = [[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]];
  var SHADE = [0.72, 0.72, 1.0, 0.52, 0.86, 0.86];

  function atBoundary(e, dir) {
    switch (dir) {
      case 0: return e[3] >= 15.99; case 1: return e[0] <= 0.01;
      case 2: return e[4] >= 15.99; case 3: return e[1] <= 0.01;
      case 4: return e[5] >= 15.99; case 5: return e[2] <= 0.01;
    }
    return false;
  }

   
  function World(sx, sy, sz) {
    this.sx = sx | 0; this.sy = sy | 0; this.sz = sz | 0;
    this.vox = new Uint16Array(sx * sy * sz);
    this.user = new Uint8Array(sx * sy * sz);    
    this.pal = [{ name: 'air', props: null, key: 'minecraft:air' }];
    this.pids = { 'minecraft:air': 0 };
    this.geoms = [null];
    this.full = [0];
    this.blend = [0];
    this.see = [0];
    // v93：几何完整度（不受 blend 影响）。普通玻璃块=1（完整立方体），玻璃板/栏杆=0。
    // 用于「平滑玻璃」邻面合并：只对完整立方体的 blend 方块剔除同材质内部面。
    this.solidGeom = [0];
    this.tint = [[1,1,1]];
    this.emissive = [0];
    this.changed = false;
  }
  World.prototype.ptr = function (x, y, z) { return (y * this.sz + z) * this.sx + x; };
  World.prototype.get = function (x, y, z) {
    if (x < 0 || y < 0 || z < 0 || x >= this.sx || y >= this.sy || z >= this.sz) return 0;
    return this.vox[(y * this.sz + z) * this.sx + x];
  };
  World.prototype.set = function (x, y, z, pid, user) {
    if (x < 0 || y < 0 || z < 0 || x >= this.sx || y >= this.sy || z >= this.sz) return false;
    var i = (y * this.sz + z) * this.sx + x;
    if (this.vox[i] === pid && !user) return false;
    this.vox[i] = pid;
    if (user) this.user[i] = 1;
    this.changed = true;
    return true;
  };

  var BLEND_RE = /(glass|^ice$|_ice$|water|slime_block|honey_block|portal|tinted_glass|bubble_column)/;
  var SEE_RE = /(leaves|_leaves$)/;
  var EMIT_RE = /(torch|lantern|glowstone|shroomlight|sea_lantern|magma_block|campfire|lava|beacon|conduit|froglight|ochre_froglight|verdant_froglight|pearlescent_froglight|crying_obsidian|respawn_anchor|glow_lichen|amethyst_cluster|sculk_catalyst)/;

  World.prototype.intern = function (name, props) {
    name = String(name || 'air').replace(/^minecraft:/, '').toLowerCase();
    var ks = props ? Object.keys(props).sort() : [], ps = '', i;
    for (i = 0; i < ks.length; i++) ps += (i ? ',' : '') + ks[i] + '=' + props[ks[i]];
    var key = 'minecraft:' + name + (ks.length ? '[' + ps + ']' : '');
    if (this.pids[key] !== undefined) return this.pids[key];
    var bare = name.indexOf(':') >= 0 ? name.split(':').pop() : name;
    var geom = null;
    try { geom = global.MCGEO ? global.MCGEO.resolve(name, props || {}) : null; } catch (e) { geom = null; }
    var elements = geom && geom.elements && geom.elements.length ? geom.elements : null;
    var tint = WHITE_TINT;
    var isRedstone = (bare === 'redstone_wire');
    if (isRedstone) {
      // 与预览端一致：红石粉走专用贴地几何 + 按 power 染色的 tint
      var pw = parseInt((props && props.power !== undefined) ? props.power : 0, 10);
      if (!(pw >= 0)) pw = 0; if (pw > 15) pw = 15;
      var f = pw / 15, rr = f * 0.6 + 0.4; if (pw === 0) rr = 0.3;
      var gg = Math.max(0, Math.min(1, f * f * 0.7 - 0.5));
      var bb = Math.max(0, Math.min(1, f * f * 0.6 - 0.7));
      tint = [rr, gg, bb];
      var LB = global.LITE_BLOCKS, TILES = LB && LB.tiles;
      elements = dustGeom(props, pw, TILES);
    }
    var pid = this.pal.length;
    this.pids[key] = pid;
    this.pal.push({ name: name, props: props || null, key: key });
    this.geoms.push(elements);
    var isBlend = BLEND_RE.test(name) ? 1 : 0;
    this.blend.push(isBlend);
    this.full.push(!isRedstone && geom && geom.full && !isBlend ? 1 : 0);
    // v93：记录几何本身是否完整立方体（玻璃块=1，玻璃板/水=0），即使它是 blend。
    this.solidGeom.push(!isRedstone && geom && geom.full && elements && elements.length === 1 ? 1 : 0);
    this.see.push(SEE_RE.test(name) ? 1 : 0);
    this.emissive.push(EMIT_RE.test(name) ? 1 : 0);
    this.tint.push(tint);
    return pid;
  };
  World.prototype.internState = function (state) {
    state = String(state || 'minecraft:air');
    var br = state.indexOf('[');
    var name = br >= 0 ? state.substring(0, br) : state;
    var props = null;
    if (br >= 0) {
      props = {};
      var body = state.substring(br + 1, state.lastIndexOf(']'));
      body.split(',').forEach(function (kv) {
        var p = kv.indexOf('='); if (p > 0) props[kv.substring(0, p).trim()] = kv.substring(p + 1).trim();
      });
    }
    return this.intern(name, props);
  };
  World.prototype.stateOf = function (pid) { return this.pal[pid] ? this.pal[pid].key : 'minecraft:air'; };
  World.prototype.nameOf = function (pid) { return this.pal[pid] ? this.pal[pid].name : 'air'; };
  World.prototype.propsOf = function (pid) { return this.pal[pid] ? this.pal[pid].props : null; };

   
  var NO_COLLIDE = /(^air$|water|lava|^fire$|soul_fire|torch|lantern|flower|sapling|mushroom|grass$|fern|seagrass|kelp|vine|coral|_bush$|wheat$|carrots$|potatoes$|beetroots$|^nether_wart$|^lily_pad$|^sugar_cane$|^bamboo$|^redstone_wire$|^tripwire$|^rail$|_rail$|_button$|^lever$|^cobweb$|^scaffolding$|^ladder$|^chain$|^end_rod$|^light$|^barrier$|^structure_void$|^snow$|^carpet|^moss_carpet$|^short_grass$|^tall_grass$|^large_fern$|^sunflower$|^lilac$|^rose_bush$|^peony$|^dead_bush$|^sweet_berry_bush$|^cave_vines|^glow_lichen$|^hanging_roots$|^spore_blossom$|^big_dripleaf$|^small_dripleaf$|^pink_petals$|^wildflowers$|^leaf_litter$|^bush$|^cactus_flower$|^firefly_bush$|^short_dry_grass$|^tall_dry_grass$|banner|sign|sculk_vein|tripwire_hook|red_shrub$|golden_dandelion|golem_statue|pitcher_plant|torchflower|sniffer_egg|^chorus|^twisting_vines|^weeping_vines|^cave_vines)/;
  var thinP = /(_pane$|_bars$)/;
  

  var SOLIDISH = /(glass|^ice$|_ice$|slime_block|honey_block|_shelf$|powder_snow|mangrove_roots|chorus_plant|dragon_egg|^cactus$|azalea$|moss_block|^tuff$|tuff_|calcite|sculk$|sculk_catalyst|obsidian|crying_obsidian)/;
  


  var EXACT = [
    [/anvil$/,               [1.00, 0.625]],    
    [/heavy_core$/,          [0.50, 0.50]],
    [/_wall_(skull|head)$/,  [0.75, 0.50]],
    [/(skull|head)$/,        [0.50, 0.50]],
    [/sculk_(sensor|shrieker)$|calibrated_sculk_sensor$/, [0.50, 1.00]],
    [/campfire$/,            [0.4375, 1.00]],
    [/conduit$/,             [0.6875, 0.375, 0.3125]],
    [/decorated_pot$|^flower_pot$/, [0.375, 0.375]],
    [/daylight_detector$/,   [0.375, 1.00]],
    [/lightning_rod$/,       [0.625, 0.125]],
    [/end_portal_frame$/,    [0.8125, 1.00]],
    [/stonecutter$/,         [0.5625, 0.875]],
    [/lectern$/,             [1.00, 0.75]],
    [/brewing_stand$/,       [1.00, 0.50]],
    [/grindstone$/,          [0.5625, 0.75]],
    [/cauldron$/,            [0.375, 0.75]],
    [/composter$/,           [0.875, 1.00]],
    [/cake$/,                [0.50, 0.875]],
    [/turtle_egg$/,          [0.4375, 0.875]],
    [/sea_pickle$/,          [0.4375, 0.375]],
    [/amethyst_cluster$/,    [0.4375, 0.50]],
    [/^amethyst_(bud|block)$|_bud$/, [0.25, 0.375]],
    [/^lantern$/,            [0.5625, 0.375]],
    [/^hopper$/,             [0.625, 0.875]]
  ];

  // 原版 1.21.4 状态化碰撞箱查询（数据：colldata.js → LITE_COLL）。
  // 每个方块每个状态映射到原版 shape（已含 facing 旋转），返回 true 表示已处理。
  function vanillaCollision(nm, pr, x, y, z, out) {
    var coll = global.LITE_COLL;
    if (!coll) return false;
    var e = coll.m[nm];
    if (!e) return false;                         // 该方块不在精确表中，走兜底
    var H = coll.h, shapeIdx;
    if (e.f !== undefined) {
      shapeIdx = e.f;
    } else {
      // 状态索引：首属性最高位；enum 取 values 下标；bool 为 true=0/false=1；int 取数值。
      var arr = e.a, size = arr.length, idx = 0, specs = e.s;
      for (var si = 0; si < specs.length; si++) {
        var sp = specs[si], sname = sp[0], n = sp[1], raw = pr[sname], vi = 0;
        if (sp.length >= 3) {
          var at = sp[2].indexOf(String(raw));
          vi = at >= 0 ? at : 0;
        } else if (n === 2 && (raw === 'true' || raw === 'false' || raw === true || raw === false)) {
          vi = (raw === true || raw === 'true') ? 0 : 1;
        } else {
          vi = parseInt(raw, 10); if (!(vi >= 0)) vi = 0; if (vi >= n) vi = n - 1;
        }
        idx = idx * n + vi;
      }
      if (idx < 0) idx = 0; if (idx >= size) idx = size - 1;
      shapeIdx = arr[idx];
    }
    if (shapeIdx === -2) return true;             // 无碰撞
    if (shapeIdx === -1) { out.push([x, y, z, x + 1, y + 1, z + 1]); return true; }
    var shape = H[shapeIdx];
    if (!shape || !shape.length) return true;
    for (var k = 0; k < shape.length; k++) {
      var b = shape[k];
      out.push([x + b[0], y + b[1], z + b[2], x + b[3], y + b[4], z + b[5]]);
    }
    return true;
  }

  World.prototype.collisionBoxes = function (x, y, z, out) {
    var pid = this.get(x, y, z);
    out.length = 0;
    if (!pid) return out;
    var nm = this.nameOf(pid), pr = this.propsOf(pid) || {};

    // 原版 1.21.4 精确状态化碰撞箱查询（数据见 colldata.js → LITE_COLL）。
    // 覆盖 428 种状态化/特殊碰撞方块，彻底解决门/活板门/栅栏门开关碰撞箱不变、
    // 杜鹃丛穿透等问题。返回 true 表示已用原版数据填充 out（含空碰撞）。
    if (vanillaCollision(nm, pr, x, y, z, out)) return out;

    if (NO_COLLIDE.test(nm)) return out;
    if (this.full[pid] || SOLIDISH.test(nm)) { out.push([x, y, z, x + 1, y + 1, z + 1]); return out; }
    if (thinP.test(nm)) { out.push([x + 0.4375, y, z + 0.4375, x + 0.5625, y + 1, z + 0.5625]); return out; }
    if (/_fence$/.test(nm)) { out.push([x + 0.375, y, z + 0.375, x + 0.625, y + 1.5, z + 0.625]); return out; }
    if (/_wall$/.test(nm)) { out.push([x + 0.25, y, z + 0.25, x + 0.75, y + 1.5, z + 0.75]); return out; }
    if (/_slab$/.test(nm)) {
      var t = pr.type || 'bottom';
      if (t === 'top') out.push([x, y + 0.5, z, x + 1, y + 1, z + 1]);
      else if (t === 'double') out.push([x, y, z, x + 1, y + 1, z + 1]);
      else out.push([x, y, z, x + 1, y + 0.5, z + 1]);
      return out;
    }
    if (/_stairs$/.test(nm)) {
      var half = pr.half || 'bottom', top = half === 'top';
      out.push(top ? [x, y + 0.5, z, x + 1, y + 1, z + 1] : [x, y, z, x + 1, y + 0.5, z + 1]);
      var f = pr.facing || 'north';
      var bx0 = x, bx1 = x + 1, bz0 = z, bz1 = z + 1;
      if (f === 'north') bz0 = z + 0.5; else if (f === 'south') bz1 = z + 0.5;
      else if (f === 'west') bx0 = x + 0.5; else if (f === 'east') bx1 = x + 0.5;
      out.push(top ? [bx0, y, bz0, bx1, y + 0.5, bz1] : [bx0, y + 0.5, bz0, bx1, y + 1, bz1]);
      return out;
    }
    if (/_carpet$/.test(nm) || nm === 'moss_carpet') { out.push([x, y, z, x + 1, y + 0.0625, z + 1]); return out; }
    if (nm === 'snow') { var lay = parseInt(pr.layers || 1, 10); out.push([x, y, z, x + 1, y + lay * 0.125, z + 1]); return out; }
    if (/_bed$/.test(nm)) { out.push([x, y, z, x + 1, y + 0.5625, z + 1]); return out; }
    if (/chest$|^barrel$|^ender_chest$/.test(nm)) { out.push([x, y, z, x + 1, y + 0.875, z + 1]); return out; }
    if (/_door$/.test(nm) || /trapdoor$/.test(nm)) {
      var open = pr.open === 'true';
      if (/trapdoor$/.test(nm)) {
        var th = pr.half === 'top';
        out.push(th ? [x, y + 0.8125, z, x + 1, y + 1, z + 1] : [x, y, z, x + 1, y + 0.1875, z + 1]);
      } else {
        var fd = pr.facing || 'north';
        if (open) {
          if (fd === 'north') out.push([x, y, z + 0.8125, x + 1, y + 1, z + 1]);
          else if (fd === 'south') out.push([x, y, z, x + 1, y + 1, z + 0.1875]);
          else if (fd === 'west') out.push([x + 0.8125, y, z, x + 1, y + 1, z + 1]);
          else out.push([x, y, z, x + 0.1875, y + 1, z + 1]);
        } else {
          if (fd === 'north' || fd === 'south') out.push([x + 0.4375, y, z, x + 0.5625, y + 1, z + 1]);
          else out.push([x, y, z + 0.4375, x + 1, y + 1, z + 0.5625]);
        }
      }
      return out;
    }
    if (nm === 'farmland' || nm === 'dirt_path') { out.push([x, y, z, x + 1, y + 0.9375, z + 1]); return out; }
     
    if (/^enchanting_table$|^smithing_table$|^cartography_table$|^fletching_table$|^loom$|^barrel$/.test(nm)) {
      out.push([x, y, z, x + 1, y + 1, z + 1]); return out;
    }
    if (nm === 'scaffolding') { out.push([x, y, z, x + 1, y + 1, z + 1]); return out; }
     
    for (var ei = 0; ei < EXACT.length; ei++) {
      if (EXACT[ei][0].test(nm)) {
        var spec = EXACT[ei][1];
        var hh = spec[0], ww = spec[1] === undefined ? 1 : spec[1], y0 = spec[2] || 0;
        var w2 = ww / 2;
        out.push([x + 0.5 - w2, y + y0, z + 0.5 - w2, x + 0.5 + w2, y + y0 + hh, z + 0.5 + w2]);
        return out;
      }
    }
    




    var els = this.geoms[pid];
    if (els) {
      var crossLike = els.length >= 2 && els.length <= 4;
      var ref0 = els[0];
      var refW = ref0[3] - ref0[0], refH = ref0[4] - ref0[1], refD = ref0[5] - ref0[2];
      if (!(refW >= 13 && refW <= 16 && refH >= 14 && refD >= 13 && refD <= 16)) crossLike = false;
      for (var ti = 0; ti < els.length; ti++) {
        var te = els[ti];
        if (Math.abs(te[0]-ref0[0])>0.6 || Math.abs(te[1]-ref0[1])>0.6 || Math.abs(te[2]-ref0[2])>0.6 ||
            Math.abs(te[3]-ref0[3])>0.6 || Math.abs(te[4]-ref0[4])>0.6 || Math.abs(te[5]-ref0[5])>0.6) { crossLike = false; break; }
      }
      if (crossLike) return out;
    }
    



    return out;
  };

   
  function Buf(cap) { this.a = new Float32Array(cap || 8192); this.n = 0; }
  Buf.prototype.need = function (extra) {
    if (this.n + extra <= this.a.length) return;
    var size = this.a.length;
    while (size < this.n + extra) size *= 2;
    var b = new Float32Array(size); b.set(this.a.subarray(0, this.n)); this.a = b;
  };
  Buf.prototype.push = function (px, py, pz, r, g, b, u, v) {
    this.need(8); var a = this.a, n = this.n;
    a[n] = px; a[n + 1] = py; a[n + 2] = pz;
    a[n + 3] = r; a[n + 4] = g; a[n + 5] = b;
    a[n + 6] = u; a[n + 7] = v; this.n = n + 8;
  };

   
  var VS_T = [
    'attribute vec3 aPos;', 'attribute vec3 aTint;', 'attribute vec2 aUV;',
    'uniform mat4 uMVP;',
    'varying vec3 vTint;', 'varying vec2 vUV;', 'varying vec3 vWorld;', 'varying float vEmis;',
    'void main(){ vWorld=aPos; vTint=aTint; vUV=aUV; vEmis=abs(aTint.g*0.0);',
    '  gl_Position=uMVP*vec4(aPos,1.0); }'
  ].join('\n');
  var FS_T = [
    '#ifdef GL_FRAGMENT_PRECISION_HIGH', 'precision highp float;', '#else', 'precision mediump float;', '#endif',
    'varying vec3 vTint; varying vec2 vUV; varying vec3 vWorld;',
    'uniform sampler2D uTex;', 'uniform float uPass;',
    'uniform vec3 uFogColor; uniform float uFogNear; uniform float uFogFar; uniform vec3 uEye;',
    'void main(){',
    '  vec4 t=texture2D(uTex,vUV);',
    '  float bl = vTint.r < 0.0 ? 1.0 : 0.0;',
    '  vec3 col = abs(vTint);',
    '  float d = length(vWorld-uEye);',
    '  float f = clamp((d-uFogNear)/(uFogFar-uFogNear),0.0,1.0);',
    '  if (uPass < 0.5) {',
    '    if (bl>0.5) discard;',
    '    if (t.a < 0.30) discard;',
    '    vec3 c = t.rgb*col;',
    '    c = mix(c,uFogColor,f);',
    '    gl_FragColor = vec4(c,1.0);',
    '  } else {',
    '    if (bl<0.5) discard;',
    '    float a = t.a*0.82;',
    '    if (a<0.02) discard;',
    '    vec3 c = t.rgb*col;',
    '    c = mix(c,uFogColor,f);',
    '    gl_FragColor = vec4(c,a);',
    '  }',
    '}'
  ].join('\n');

  var VS_SKY = [
    'attribute vec2 aPos;', 'varying vec2 vNdc;',
    'void main(){ vNdc=aPos; gl_Position=vec4(aPos,0.999,1.0); }'
  ].join('\n');
  var FS_SKY = [
    '#ifdef GL_FRAGMENT_PRECISION_HIGH', 'precision highp float;', '#else', 'precision mediump float;', '#endif',
    'varying vec2 vNdc;',
    'uniform mat4 uInvVP; uniform vec3 uEye; uniform vec3 uSun;',
    'uniform vec3 uZenith; uniform vec3 uHorizon; uniform float uTime;',
    'void main(){',
    '  vec4 p=uInvVP*vec4(vNdc,1.0,1.0);',
    '  vec3 dir=normalize(p.xyz/p.w-uEye);',
    '  float h=max(dir.y,0.0);',
    '  vec3 col=mix(uHorizon,uZenith,pow(h,0.62));',
    '  float sd=max(dot(dir,normalize(uSun)),0.0);',
    '  col+=vec3(1.0,0.90,0.70)*pow(sd,240.0)*0.9;',
    '  col=mix(col,vec3(1.0,0.985,0.92),smoothstep(0.9990,0.9996,sd));',
    '  if(dir.y<0.0) col=mix(col,uHorizon,clamp(-dir.y*4.0,0.0,1.0));',
    '  gl_FragColor=vec4(col,1.0);',
    '}'
  ].join('\n');

  var VS_SPR = [
    'attribute vec3 aPos;', 'attribute vec2 aUV;', 'attribute vec4 aCol;',
    'uniform mat4 uMVP;', 'varying vec2 vUV;', 'varying vec4 vCol;',
    'void main(){ vUV=aUV; vCol=aCol; gl_Position=uMVP*vec4(aPos,1.0); }'
  ].join('\n');
  var FS_SPR = [
    '#ifdef GL_FRAGMENT_PRECISION_HIGH', 'precision highp float;', '#else', 'precision mediump float;', '#endif',
    'varying vec2 vUV; varying vec4 vCol; uniform sampler2D uTex;',
    'void main(){ vec4 t=texture2D(uTex,vUV); if(t.a*vCol.a<0.01) discard;',
    '  gl_FragColor=vec4(t.rgb*vCol.rgb,t.a*vCol.a); }'
  ].join('\n');

  var VS_LINE = [
    'attribute vec3 aPos;', 'uniform mat4 uMVP;',
    'void main(){ gl_Position=uMVP*vec4(aPos,1.0); }'
  ].join('\n');
  var FS_LINE = ['precision mediump float;', 'uniform vec4 uColor;',
    'void main(){ gl_FragColor=uColor; }'].join('\n');

  function compile(gl, type, src) {
    var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) + '\n' + src);
    return s;
  }
  function program(gl, vs, fs) {
    var p = gl.createProgram();
    gl.attachShader(p, compile(gl, gl.VERTEX_SHADER, vs));
    gl.attachShader(p, compile(gl, gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    return p;
  }

   
  var CHUNK = 16, FLOATS = 8;

  function Engine(canvas) {
    this.canvas = canvas;
    var gl = canvas.getContext('webgl', { antialias: true, alpha: false, preserveDrawingBuffer: false, powerPreference: 'high-performance' })
      || canvas.getContext('experimental-webgl');
    if (!gl) throw new Error('当前浏览器不支持 WebGL');
    this.gl = gl;
    this.progT = program(gl, VS_T, FS_T);
    this.progSky = program(gl, VS_SKY, FS_SKY);
    this.progSpr = program(gl, VS_SPR, FS_SPR);
    this.progLine = program(gl, VS_LINE, FS_LINE);
    this.uT = this._uniforms(this.progT, ['uMVP','uTex','uPass','uFogColor','uFogNear','uFogFar','uEye']);
    this.uSky = this._uniforms(this.progSky, ['uInvVP','uEye','uSun','uZenith','uHorizon','uTime']);
    this.uSpr = this._uniforms(this.progSpr, ['uMVP','uTex']);
    this.uLine = this._uniforms(this.progLine, ['uMVP','uColor']);

    // 性能优化 v77：attribute location 在构造时一次性查询并缓存。
    // 原实现在每帧、每个可见区块上调用 getAttribLocation（WebGL 同步查询），
    // 几十~上百个可见块 × 每帧 = 数百次同步往返，是渲染卡顿的主因之一。
    this.aT = {
      pos: gl.getAttribLocation(this.progT, 'aPos'),
      tint: gl.getAttribLocation(this.progT, 'aTint'),
      uv: gl.getAttribLocation(this.progT, 'aUV')
    };
    this.aSky = { pos: gl.getAttribLocation(this.progSky, 'aPos') };
    this.aSpr = {
      pos: gl.getAttribLocation(this.progSpr, 'aPos'),
      uv: gl.getAttribLocation(this.progSpr, 'aUV'),
      col: gl.getAttribLocation(this.progSpr, 'aCol')
    };
    this.aLine = { pos: gl.getAttribLocation(this.progLine, 'aPos') };

    this.proj = new Float32Array(16); this.view = new Float32Array(16);
    this.vp = new Float32Array(16); this.invVP = new Float32Array(16); this.mvp = new Float32Array(16);
    this.eye = [0,0,0];

    this.skyBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.skyBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 3,-1, -1,3]), gl.STATIC_DRAW);

    this.sprBuf = gl.createBuffer();
    this.sprData = new Float32Array(4096 * 9);
    this.sprCap = 0;

    this.lineBuf = gl.createBuffer();
    this.lineData = new Float32Array(4096);

    this.tex = null;
    this.itemTex = null;
    this.destroyTex = null;
    this.cloudTex = null;

     
    this.handMesh = null;
    this.handKind = 0;
    this.handId = '';

    this.particles = [];
    this.breakStage = 0;
    this.target = null;

    this.world = null;
    this.chunks = null;
    this.chDims = [0,0,0];

    // v77 分块可见性缓存：相机矩阵或世界区块未变化时，复用上一帧算好的
    // 可见块列表与透明排序，跳过每帧对全部区块的遍历/视锥剔除/排序。
    this._visCache = null;
    this.dirtyEpoch = 0;

    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.enable(gl.CULL_FACE);
    gl.cullFace(gl.BACK);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
  }
  Engine.prototype._uniforms = function (p, names) {
    var o = {}, gl = this.gl;
    for (var i = 0; i < names.length; i++) o[names[i]] = gl.getUniformLocation(p, names[i]);
    return o;
  };

  Engine.prototype.setTexture = function (img) {
    var gl = this.gl, t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.generateMipmap(gl.TEXTURE_2D);
    return t;
  };
  Engine.prototype.setSimpleTexture = function (img, repeat, mip) {
    var gl = this.gl, t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    var w = repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, w);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, w);
    if (mip && repeat) {
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    } else {
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    }
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    return t;
  };

   
  Engine.prototype.makeCloudTexture = function () {
    var S = 64, cv = document.createElement('canvas'); cv.width = S; cv.height = S;
    var c = cv.getContext('2d'), img = c.createImageData(S, S);
    var seed = 1337;
    function rnd() { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; }
    var grid = [], G = 16;
    for (var i = 0; i < G * G; i++) grid.push(rnd() > 0.56 ? 1 : 0);
    for (var y = 0; y < S; y++) for (var x = 0; x < S; x++) {
      var gx = (x / S * G) | 0, gy = (y / S * G) | 0;
      var v = grid[gy * G + gx];
       
      var n = (grid[((gy + 1) % G) * G + gx] + grid[gy * G + ((gx + 1) % G)]) / 4;
      var a = v ? (200 + n * 55) : (n > 0.5 ? 90 : 0);
      var idx = (y * S + x) * 4;
      img.data[idx] = 255; img.data[idx + 1] = 255; img.data[idx + 2] = 255; img.data[idx + 3] = a;
    }
    c.putImageData(img, 0, 0);
    return cv;
  };

   
  Engine.prototype.setWorld = function (w) {
    this.world = w;
    var nX = Math.ceil(w.sx / CHUNK), nY = Math.ceil(w.sy / CHUNK), nZ = Math.ceil(w.sz / CHUNK);
    this.chDims = [nX, nY, nZ];
    var list = new Array(nX * nY * nZ);
    for (var cy = 0; cy < nY; cy++) for (var cz = 0; cz < nZ; cz++) for (var cx = 0; cx < nX; cx++) {
      var i = (cy * nZ + cz) * nX + cx;
      list[i] = {
        i: i, cx: cx, cy: cy, cz: cz,
        ox: cx * CHUNK, oy: cy * CHUNK, oz: cz * CHUNK,
        nO: 0, nA: 0, bufO: null, bufA: null,
        // v92：流式加载状态。built=是否已生成网格；pending=是否在首次待建队列。
        // 旧逻辑所有区块 dirty=true，配合 buildAll 一次性全建 → 超大投影显存爆掉崩溃。
        dirty: false, empty: false, built: false, pending: false,
        x0: cx * CHUNK, y0: cy * CHUNK, z0: cz * CHUNK,
        x1: Math.min(w.sx, cx * CHUNK + CHUNK), y1: Math.min(w.sy, cy * CHUNK + CHUNK), z1: Math.min(w.sz, cz * CHUNK + CHUNK)
      };
    }
    this.chunks = list;
    // v92：首次待建队列（非空区块）。由 prepareChunks 填充，buildInitial/buildInView 消费。
    this.pending = [];
    this.streamDone = false;
    // v94：脏区块队列（编辑触发）。避免 rebuildDirty 每帧扫描全部 8208 块。
    this._dirtyQueue = [];
  };
  Engine.prototype.chunkIndex = function (cx, cy, cz) {
    var d = this.chDims;
    if (cx < 0 || cy < 0 || cz < 0 || cx >= d[0] || cy >= d[1] || cz >= d[2]) return -1;
    return (cy * d[2] + cz) * d[0] + cx;
  };
  Engine.prototype.markDirty = function (x, y, z) {
    if (!this.chunks) return;
    this.dirtyEpoch++;
    this._visCache = null;
    var cx = (x / CHUNK) | 0, cy = (y / CHUNK) | 0, cz = (z / CHUNK) | 0;
    // v94：精准标记。面剔除(cull)与 AO 只采样被挖方块的【6 个直接邻居】所在区块，
    // 对角区块的方块与被挖格不相邻、网格不会变，无需重建。
    // 旧版无脑标 3×3×3=27 块 → 挖一下要重建 27 个 16³ 大块，逐帧卡死。
    // 新法：方块在区块内部时只标 1 块；在边界时才额外标跨界的直接邻居块。
    var self = this;
    function markAt(px, py, pz) {
      var i = self.chunkIndex((px / CHUNK) | 0, (py / CHUNK) | 0, (pz / CHUNK) | 0);
      if (i < 0) return;
      var c = self.chunks[i];
      if (!c.dirty) { c.dirty = true; self._dirtyQueue.push(c); }
      if (c.empty) c.empty = false;
    }
    markAt(x, y, z);
    // x/y/z 在区块边界(±1 格)时，直接邻居可能落在相邻区块 → 一并标记。
    var lx = x - cx * CHUNK, ly = y - cy * CHUNK, lz = z - cz * CHUNK;
    if (lx === 0) markAt(x - 1, y, z); else if (lx === CHUNK - 1) markAt(x + 1, y, z);
    if (ly === 0) markAt(x, y - 1, z); else if (ly === CHUNK - 1) markAt(x, y + 1, z);
    if (lz === 0) markAt(x, y, z - 1); else if (lz === CHUNK - 1) markAt(x, y, z + 1);
  };

   
  var AO4 = [1, 1, 1, 1];
  Engine.prototype._ao = function (x, y, z, dir, fi) {
    var w = this.world, nb = NB[dir], full = w.full, blend = w.blend, see = w.see;
    var ui, vi;
    if (dir < 2) { ui = 1; vi = 2; } else if (dir < 4) { ui = 0; vi = 2; } else { ui = 0; vi = 1; }
    var F = FD[fi].v, nx = x + nb[0], ny = y + nb[1], nz = z + nb[2];
    for (var i = 0; i < 4; i++) {
      var c = F[i], su = c[ui] ? 1 : -1, sv = c[vi] ? 1 : -1;
      var o0 = [0, 0, 0]; o0[ui] = su;
      var o1 = [0, 0, 0]; o1[vi] = sv;
      var p = w.get(nx + o0[0], ny + o0[1], nz + o0[2]);
      var q = w.get(nx + o1[0], ny + o1[1], nz + o1[2]);
      var r = w.get(nx + o0[0] + o1[0], ny + o0[1] + o1[1], nz + o0[2] + o1[2]);
      var a = (p && full[p] && !blend[p] && !see[p]) ? 1 : 0;
      var b = (q && full[q] && !blend[q] && !see[q]) ? 1 : 0;
      var cc = (r && full[r] && !blend[r] && !see[r]) ? 1 : 0;
      var occ = (a && b) ? 3 : (a + b + cc);
      AO4[i] = 1 - occ * 0.13;
    }
    return AO4;
  };

  Engine.prototype._emitFace = function (B, el, f, fd, x, y, z, tint, blend, ao) {
    var F = FD[f];
    var X = el[12], Q = X && X.q ? X.q[f] : null, UVF = (X && X.of) ? FD[X.of[f]] : F;
    var sh = SHADE[f];
    for (var t = 0; t < 6; t++) {
      var vi = TRI[t], c = F.v[vi], tc = UVF.t[vi], ak = ao ? ao[vi] : 1;
      var px, py, pz;
      if (Q) { px = Q[vi][0] / 16; py = Q[vi][1] / 16; pz = Q[vi][2] / 16; }
      else {
        px = (el[0] + c[0] * (el[3] - el[0])) / 16;
        py = (el[1] + c[1] * (el[4] - el[1])) / 16;
        pz = (el[2] + c[2] * (el[5] - el[2])) / 16;
      }
      B.push(x + px, y + py, z + pz,
        tint[0] * sh * ak * (blend ? -1 : 1), tint[1] * sh * ak, tint[2] * sh * ak,
        tc[0] ? fd[2] : fd[0], tc[1] ? fd[3] : fd[1]);
    }
  };

  Engine.prototype._buildChunk = function (ch) {
    var w = this.world, gl = this.gl;
    var OB = new Buf(8192), AB = new Buf(1024);
    var x1 = ch.x1, y1 = ch.y1, z1 = ch.z1;
    var any = false;
    for (var y = ch.oy; y < y1; y++) {
      for (var z = ch.oz; z < z1; z++) {
        for (var x = ch.ox; x < x1; x++) {
          var pid = w.vox[(y * w.sz + z) * w.sx + x];
          if (!pid) continue;
          var els = w.geoms[pid];
          if (!els) continue;
          any = true;
          var tint = w.tint[pid], blend = w.blend[pid];
          for (var ei = 0; ei < els.length; ei++) {
            var el = els[ei];
            // 红石粉数字贴图元素用纯白 tint（与预览端一致），避免被染色
            var eTint = (el[12] && el[12].digit) ? WHITE_TINT : tint;
            for (var f = 0; f < 6; f++) {
              var fd = el[6 + f];
              if (!fd) continue;
              var cull = fd[4];
              if (cull >= 0 && atBoundary(el, cull)) {
                var nx = x + NB[cull][0], ny = y + NB[cull][1], nz = z + NB[cull][2];
                var nb = w.get(nx, ny, nz);
                if (nb) {
                  // 与预览端 04-renderer 一致：只有当邻居是"完整不透视"方块时才剔除贴合面。
                  // 玻璃板/铁bars 等 blend 方块之间必须各自保留边界面，否则两块相连时
                  // 贴合处的 side 面被整片剔除，出现纹理缺失/错乱。
                  var nbFullOpaque = w.full[nb] && !w.see[nb] && !w.blend[nb];
                  if (nbFullOpaque) continue;
                  if (nb === pid && w.full[pid]) continue;
                  // v93「平滑玻璃」邻面合并（材质不变）：
                  // 完整立方体几何的 blend 方块（普通玻璃/彩色玻璃），当邻居是同种方块时，
                  // 两者贴合的内部面完全看不见 —— 剔除它，几何量骤降、overdraw 大减。
                  // 视觉等价于材质包的平滑玻璃（内部无边框），但贴图一个像素都不改。
                  // 只处理完整几何：玻璃板/铁栏杆/水等不完整几何内部面可能可见，保持原样不误伤。
                  if (blend && nb === pid && w.solidGeom && w.solidGeom[pid]) continue;
                }
              }
              var ao = (atBoundary(el, f) && !blend) ? this._ao(x, y, z, f, f) : null;
              this._emitFace(blend ? AB : OB, el, f, fd, x, y, z, eTint, blend, ao);
            }
          }
        }
      }
    }
    ch.empty = !any;
    ch.nO = OB.n / FLOATS; ch.nA = AB.n / FLOATS;

    if (ch.nO) {
      if (!ch.bufO) ch.bufO = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, ch.bufO);
      gl.bufferData(gl.ARRAY_BUFFER, OB.a.subarray(0, OB.n), gl.DYNAMIC_DRAW);
    }
    if (ch.nA) {
      if (!ch.bufA) ch.bufA = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, ch.bufA);
      gl.bufferData(gl.ARRAY_BUFFER, AB.a.subarray(0, AB.n), gl.DYNAMIC_DRAW);
    }
    ch.dirty = false;
    ch.built = true;
    ch.pending = false;
  };

   
  // v92 ───────────────────────────────────────────────────────────────────
  // 分块流式加载：不再一次性构建全世界。
  // prepareChunks：扫描世界，把非空区块放入 pending 待建队列（纯 CPU，很快）。
  // buildInitial ：首屏先建玩家附近的一小批，保证立刻能进入、看到主体。
  // buildInView  ：之后每帧只建「视锥内 + 近距离」的待建区块，时间预算可控，
  //                看不见的区块永远不建 → 显存/内存占用恒定，超大投影不再崩。
  // ───────────────────────────────────────────────────────────────────────
  Engine.prototype.prepareChunks = function () {
    var w = this.world, list = this.chunks, pending = [];
    for (var i = 0; i < list.length; i++) {
      var c = list[i], any = false;
      for (var y = c.y0; y < c.y1 && !any; y++) {
        var base = (y * w.sz) * w.sx;
        for (var z = c.z0; z < c.z1 && !any; z++) {
          for (var x = c.x0; x < c.x1; x++) if (w.vox[base + z * w.sx + x]) { any = true; break; }
        }
      }
      c.empty = !any;
      c.built = false;
      c.dirty = false;
      c.pending = any;
      if (any) pending.push(c);
    }
    this.pending = pending;
    this.streamDone = false;
    this.streamFirstFrames = 90;   // 进入世界后前 90 帧用更大预算快速补齐视线内
    return pending.length;
  };

  // 距离某点由近到远排列待建队列（首屏/玩家移动时优先近处）。
  Engine.prototype._sortPendingByDist = function (x, y, z) {
    this.pending.sort(function (a, b) {
      var da = Math.pow(a.x0 + 8 - x, 2) + Math.pow(a.y0 + 8 - y, 2) + Math.pow(a.z0 + 8 - z, 2);
      var db = Math.pow(b.x0 + 8 - x, 2) + Math.pow(b.y0 + 8 - y, 2) + Math.pow(b.z0 + 8 - z, 2);
      return da - db;
    });
  };

  // 首屏：在时间预算内从队列头部（最近处）构建一批，立刻让玩家看到主体。
  Engine.prototype.buildInitial = function (onProgress, opt) {
    var self = this;
    var x = opt && opt.x !== undefined ? opt.x : this.world.sx / 2;
    var y = opt && opt.y !== undefined ? opt.y : 64;
    var z = opt && opt.z !== undefined ? opt.z : this.world.sz / 2;
    this._sortPendingByDist(x, y, z);
    var total = this.pending.length;
    var maxMs = (opt && opt.maxMs) || 700;      // 首屏最多投入的构建时间
    return new Promise(function (resolve) {
      var i = 0, t0 = performance.now(), head = 0;
      function step() {
        var t = performance.now();
        while (head < self.pending.length && t - t0 < maxMs) {
          var c = self.pending[head];
          if (!c.built) self._buildChunk(c);
          head++;
          t = performance.now();
        }
        // 从队列移除已建
        self.pending = self.pending.filter(function (c) { return !c.built; });
        if (onProgress) onProgress(head, total);
        if (!self.pending.length) self.streamDone = true;
        resolve(head);
      }
      step();
    });
  };

  // 每帧增量构建：只用视锥剔除 + 距离剔除挑「看得见」的待建区块，时间预算封顶。
  // 返回本帧构建数量。
  Engine.prototype.buildInView = function (budgetMs) {
    var pend = this.pending;
    if (!pend || !pend.length) return 0;
    if (!this.eye || !this.vp) return 0;
    budgetMs = budgetMs || 4;
    var p = this._frustum();
    var eye = this.eye;
    var far = (this.fogFar || 190) + 20, far2 = far * far;
    var t0 = performance.now(), built = 0;
    // 队列已按距离排好；只遍历前面的近处区块，边走边建，避免每帧扫全部。
    var kept = [];
    for (var i = 0; i < pend.length; i++) {
      var c = pend[i];
      // 刚被回收的区块给 2 秒冷却，避免视线外远处区块被反复删/建抖动。
      if (c.recycleAt && performance.now() - c.recycleAt < 2000) { kept.push(c); continue; }
      var ddx = (c.x0 + c.x1) * 0.5 - eye[0];
      var ddy = (c.y0 + c.y1) * 0.5 - eye[1];
      var ddz = (c.z0 + c.z1) * 0.5 - eye[2];
      var d2 = ddx * ddx + ddy * ddy + ddz * ddz;
      if (d2 > far2) { kept.push(c); continue; }       // 远处暂不建，留着
      if (!this._visible(c, p)) { kept.push(c); continue; } // 视锥外暂不建
      if (performance.now() - t0 >= budgetMs) { kept.push(c); continue; }
      if (!c.built) { this._buildChunk(c); built++; }
    }
    this.pending = kept;
    if (!this.pending.length) this.streamDone = true;
    // v92：新构建的区块要让可见列表缓存失效，否则玩家站定不动时新区块不显示。
    if (built) this._visCache = null;
    return built;
  };

  // v92：远距离区块回收。玩家走远后，释放视线外很远的已建区块的 GPU 缓冲，
  // 标回未建并放回待建队列 → 显存/内存恒定在「视线附近」级别，逛遍全世界也不会累积爆掉。
  // 仅在 pending 为空（视线内已全部建好）时才回收，避免边建边删的抖动。
  Engine.prototype.recycleDistant = function (budgetMs) {
    if (this.pending && this.pending.length) return 0;   // 还有视线内待建区块，先建不回收
    if (!this.eye || !this.vp) return 0;
    budgetMs = budgetMs || 3;
    var eye = this.eye, list = this.chunks, gl = this.gl;
    var far = (this.fogFar || 190) + 90, far2 = far * far;
    var t0 = performance.now(), freed = 0;
    for (var i = 0; i < list.length; i++) {
      var c = list[i];
      if (!c.built || c.empty) continue;
      var ddx = (c.x0 + c.x1) * 0.5 - eye[0];
      var ddy = (c.y0 + c.y1) * 0.5 - eye[1];
      var ddz = (c.z0 + c.z1) * 0.5 - eye[2];
      if (ddx * ddx + ddy * ddy + ddz * ddz <= far2) continue;
      // 释放 GPU 缓冲
      if (c.bufO) { gl.deleteBuffer(c.bufO); c.bufO = null; }
      if (c.bufA) { gl.deleteBuffer(c.bufA); c.bufA = null; }
      c.nO = c.nA = 0;
      c.built = false;
      c.pending = true;
      c.recycleAt = performance.now();   // 冷却：短时间内 buildInView 跳过，避免刚删又建
      this.pending.push(c);
      freed++;
      if (performance.now() - t0 >= budgetMs) break;
    }
    if (freed) this._visCache = null;
    return freed;
  };

  Engine.prototype.buildAll = function (onProgress, opt) {
    var self = this, w = this.world;
    var list = this.chunks.filter(function (c) {
       
      for (var y = c.y0; y < c.y1; y++) for (var z = c.z0; z < c.z1; z++) {
        var base = (y * w.sz + z) * w.sx;
        for (var x = c.x0; x < c.x1; x++) if (w.vox[base + x]) return true;
      }
      return false;
    });
    var cx = opt && opt.x !== undefined ? opt.x : w.sx / 2;
    var cy = opt && opt.y !== undefined ? opt.y : 64;
    var cz = opt && opt.z !== undefined ? opt.z : w.sz / 2;
    list.sort(function (a, b) {
      var da = Math.pow(a.x0 + 8 - cx, 2) + Math.pow(a.y0 + 8 - cy, 2) + Math.pow(a.z0 + 8 - cz, 2);
      var db = Math.pow(b.x0 + 8 - cx, 2) + Math.pow(b.y0 + 8 - cy, 2) + Math.pow(b.z0 + 8 - cz, 2);
      return da - db;
    });
    this.chunks.forEach(function (c) { if (list.indexOf(c) < 0) { c.empty = true; c.dirty = false; } });
    return new Promise(function (resolve) {
      var i = 0, n = list.length;
      function step() {
        var t0 = performance.now();
        while (i < n && performance.now() - t0 < 14) { self._buildChunk(list[i++]); }
        if (onProgress) onProgress(i / n, i, n);
        if (i < n) requestAnimationFrame(step);
        else resolve();
      }
      step();
    });
  };

  Engine.prototype.rebuildDirty = function (limit) {
    var n = 0, q = this._dirtyQueue;
    if (!q || !q.length) return;
    while (q.length && n < (limit || 4)) {
      var c = q.shift();
      if (!c.dirty) continue;              // 已被其它路径构建过
      this._buildChunk(c);                 // 内部会设 dirty=false
      n++;
    }
  };

   
  Engine.prototype.setCamera = function (eye, yaw, pitch, fov, aspect) {
    this.eye = eye;
    var cp = Math.cos(pitch);
    var fx = -Math.sin(yaw) * cp, fy = Math.sin(pitch), fz = Math.cos(yaw) * cp;
    var target = [eye[0] + fx, eye[1] + fy, eye[2] + fz];
    perspective(this.proj, fov * Math.PI / 180, aspect, 0.05, 520);
    lookAt(this.view, eye, target, [0, 1, 0]);
    mul(this.vp, this.proj, this.view);
    invert(this.invVP, this.vp);
    this.forward = [fx, fy, fz];

    // v77：仅当视图投影矩阵发生实质变化时，才让可见块缓存失效。
    // 相机构成 vp 的 16 个元素；玩家静止时它们逐帧完全一致，缓存即可命中。
    var cc = this._visCache;
    if (cc && cc.vp) {
      var v = this.vp, old = cc.vp, same = true;
      for (var k = 0; k < 16; k++) if (Math.abs(v[k] - old[k]) > 1e-7) { same = false; break; }
      if (!same) cc.stale = true;
    }
  };

   
  Engine.prototype._bindAttribs = function (prog, stride) {
    var gl = this.gl, a;
    if (prog === this.progT && this.aT) a = this.aT;
    else a = {
      pos: gl.getAttribLocation(prog, 'aPos'),
      tint: gl.getAttribLocation(prog, 'aTint'),
      uv: gl.getAttribLocation(prog, 'aUV')
    };
    gl.enableVertexAttribArray(a.pos);
    gl.vertexAttribPointer(a.pos, 3, gl.FLOAT, false, stride, 0);
    if (a.tint >= 0) { gl.enableVertexAttribArray(a.tint); gl.vertexAttribPointer(a.tint, 3, gl.FLOAT, false, stride, 12); }
    if (a.uv >= 0) { gl.enableVertexAttribArray(a.uv); gl.vertexAttribPointer(a.uv, 2, gl.FLOAT, false, stride, 24); }
  };

  Engine.prototype._drawSky = function (sun, time) {
    var gl = this.gl;
    gl.disable(gl.DEPTH_TEST); gl.depthMask(false);
    gl.useProgram(this.progSky);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.skyBuf);
    var aPos = this.aSky ? this.aSky.pos : gl.getAttribLocation(this.progSky, 'aPos');
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);
    gl.uniformMatrix4fv(this.uSky.uInvVP, false, this.invVP);
    gl.uniform3fv(this.uSky.uEye, this.eye);
    gl.uniform3fv(this.uSky.uSun, sun);
    gl.uniform3f(this.uSky.uZenith, 0.36, 0.56, 0.98);
    gl.uniform3f(this.uSky.uHorizon, 0.74, 0.86, 0.99);
    gl.uniform1f(this.uSky.uTime, time);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.enable(gl.DEPTH_TEST); gl.depthMask(true);
  };

  Engine.prototype._sprQuad = function (a, x0, y0, z0, x1, y1, z1, u0, v0, u1, v1, col) {
    var i = this.sprCap;
    if (i + 54 > this.sprData.length) {
      var nd = new Float32Array(this.sprData.length * 2); nd.set(this.sprData); this.sprData = nd;
    }
    var d = this.sprData;
    function v(x, y, z, u, vv) {
      d[i++] = x; d[i++] = y; d[i++] = z; d[i++] = u; d[i++] = vv;
      d[i++] = col[0]; d[i++] = col[1]; d[i++] = col[2]; d[i++] = col[3];
    }
    v(x0, y0, z0, u0, v1); v(x1, y0, z0, u1, v1); v(x1, y1, z0, u1, v0);
    v(x0, y0, z0, u0, v1); v(x1, y1, z0, u1, v0); v(x0, y1, z0, u0, v0);
    this.sprCap = i;
  };
  Engine.prototype._flushSpr = function (tex, mvp) {
    var gl = this.gl, n = this.sprCap / 9;
    if (!n) return;
    gl.useProgram(this.progSpr);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.sprBuf);
    gl.bufferData(gl.ARRAY_BUFFER, this.sprData.subarray(0, this.sprCap), gl.DYNAMIC_DRAW);
    var aPos, aUV, aCol;
    if (this.aSpr) { aPos = this.aSpr.pos; aUV = this.aSpr.uv; aCol = this.aSpr.col; }
    else {
      aPos = gl.getAttribLocation(this.progSpr, 'aPos');
      aUV = gl.getAttribLocation(this.progSpr, 'aUV');
      aCol = gl.getAttribLocation(this.progSpr, 'aCol');
    }
    gl.enableVertexAttribArray(aPos); gl.vertexAttribPointer(aPos, 3, gl.FLOAT, false, 36, 0);
    gl.enableVertexAttribArray(aUV); gl.vertexAttribPointer(aUV, 2, gl.FLOAT, false, 36, 12);
    gl.enableVertexAttribArray(aCol); gl.vertexAttribPointer(aCol, 4, gl.FLOAT, false, 36, 20);
    gl.uniformMatrix4fv(this.uSpr.uMVP, false, mvp || this.vp);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.uniform1i(this.uSpr.uTex, 0);
    gl.drawArrays(gl.TRIANGLES, 0, n);
    this.sprCap = 0;
  };

  

  Engine.prototype._drawClouds = function (time) {
    if (!this.cloudTex) return;
    var gl = this.gl, y = this.cloudY !== undefined ? this.cloudY : (this.world.sy * 0.62 + 78);
    var cx = this.eye[0], cz = this.eye[2];
    if (y <= this.eye[1] + 2) return;
    var PERIOD = 3072;
    var S = 560, N = 26;
    var F0 = 150, F1 = 500;
    var drift = time * 0.6 / PERIOD;
    var baseA = 0.8;

    // v77：云几何原本每帧重新生成 26×26×6=4056 个顶点并上传，是纯 CPU/GPU 浪费。
    // 改为缓存到独立 buffer：仅当相机水平网格移动约 6 格、眼高变化或漂移超过阈值
    // （约每 40 秒）时重建一次；其余帧直接复用已上传的 GPU buffer，只发一次 draw。
    var cc = this._cloudCache;
    var rebuild = !cc || !cc.buf ||
      Math.abs(cx - cc.cx) > 6 || Math.abs(cz - cc.cz) > 6 ||
      Math.abs(this.eye[1] - cc.ey) > 1 || Math.abs(drift - cc.drift) > 0.016;
    if (rebuild) {
      var vN = (N * N) * 6;
      var d = this._cloudData && this._cloudData.length >= vN * 9
        ? this._cloudData : (this._cloudData = new Float32Array(vN * 9));
      var i = 0;
      var step = (S * 2) / N;
      var eyeY = this.eye[1], dy = y - eyeY;

      function vtx(x, z) {
        var u = 8 + x / PERIOD + drift, vv = 8 + z / PERIOD;
        var dx = x - cx, dz = z - cz;
        var dist = Math.sqrt(dx * dx + dz * dz);
        var t = 1 - (dist - F0) / (F1 - F0);
        if (t < 0) t = 0; else if (t > 1) t = 1;
        t = t * t * (3 - 2 * t);
        var sinE = dy / Math.sqrt(dy * dy + dist * dist + 1e-4);
        var g = (sinE - 0.02) / 0.08;
        if (g < 0) g = 0; else if (g > 1) g = 1;
        d[i++] = x; d[i++] = y; d[i++] = z; d[i++] = u; d[i++] = vv;
        d[i++] = 1; d[i++] = 1; d[i++] = 1; d[i++] = baseA * t * g;
      }
      for (var gz = 0; gz < N; gz++) {
        for (var gx = 0; gx < N; gx++) {
          var x0 = cx - S + gx * step, x1 = x0 + step;
          var z0 = cz - S + gz * step, z1 = z0 + step;
          vtx(x0, z0); vtx(x1, z0); vtx(x1, z1);
          vtx(x0, z0); vtx(x1, z1); vtx(x0, z1);
        }
      }
      var buf = (cc && cc.buf) || (gl.createBuffer());
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, d.subarray(0, i), gl.DYNAMIC_DRAW);
      this._cloudCache = { buf: buf, n: i / 9, cx: cx, cz: cz, ey: this.eye[1], drift: drift };
    }

    gl.useProgram(this.progSpr);
    gl.bindBuffer(gl.ARRAY_BUFFER, this._cloudCache.buf);
    var a = this.aSpr;
    var aPos, aUV, aCol;
    if (a) { aPos = a.pos; aUV = a.uv; aCol = a.col; }
    else {
      aPos = gl.getAttribLocation(this.progSpr, 'aPos');
      aUV = gl.getAttribLocation(this.progSpr, 'aUV');
      aCol = gl.getAttribLocation(this.progSpr, 'aCol');
    }
    gl.enableVertexAttribArray(aPos); gl.vertexAttribPointer(aPos, 3, gl.FLOAT, false, 36, 0);
    gl.enableVertexAttribArray(aUV); gl.vertexAttribPointer(aUV, 2, gl.FLOAT, false, 36, 12);
    gl.enableVertexAttribArray(aCol); gl.vertexAttribPointer(aCol, 4, gl.FLOAT, false, 36, 20);
    gl.uniformMatrix4fv(this.uSpr.uMVP, false, this.vp);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.cloudTex);
    gl.uniform1i(this.uSpr.uTex, 0);
    gl.disable(gl.CULL_FACE);
    gl.depthMask(false);
    gl.drawArrays(gl.TRIANGLES, 0, this._cloudCache.n);
    gl.depthMask(true);
    gl.enable(gl.CULL_FACE);
  };

  Engine.prototype._frustum = function () {
    var m = this.vp, p = this._planes || (this._planes = new Float32Array(24));
    function set(i, a, b, c, d) { var l = Math.hypot(a, b, c) || 1; p[i*4]=a/l; p[i*4+1]=b/l; p[i*4+2]=c/l; p[i*4+3]=d/l; }
    set(0, m[3]+m[0], m[7]+m[4], m[11]+m[8], m[15]+m[12]);
    set(1, m[3]-m[0], m[7]-m[4], m[11]-m[8], m[15]-m[12]);
    set(2, m[3]+m[1], m[7]+m[5], m[11]+m[9], m[15]+m[13]);
    set(3, m[3]-m[1], m[7]-m[5], m[11]-m[9], m[15]-m[13]);
    set(4, m[3]+m[2], m[7]+m[6], m[11]+m[10], m[15]+m[14]);
    set(5, m[3]-m[2], m[7]-m[6], m[11]-m[10], m[15]-m[14]);
    return p;
  };
  Engine.prototype._visible = function (ch, p) {
    for (var i = 0; i < 6; i++) {
      var a = p[i*4], b = p[i*4+1], c = p[i*4+2], d = p[i*4+3];
      var x = a > 0 ? ch.x1 : ch.x0, y = b > 0 ? ch.y1 : ch.y0, z = c > 0 ? ch.z1 : ch.z0;
      if (a * x + b * y + c * z + d < 0) return false;
    }
    return true;
  };

  Engine.prototype.render = function (time, opt) {
    var gl = this.gl, w = this.world;
    if (!w) return;
    var W = this.canvas.width, H = this.canvas.height;
    gl.viewport(0, 0, W, H);
    var fogC = this.fogColor || [0.74, 0.86, 0.99];
    gl.clearColor(fogC[0], fogC[1], fogC[2], 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    var sun = [0.42, 0.78, 0.46];
    this._drawSky(sun, time);
    this._drawClouds(time);

    gl.useProgram(this.progT);
    gl.uniform1i(this.uT.uTex, 0);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.uniform3f(this.uT.uFogColor, fogC[0], fogC[1], fogC[2]);
    gl.uniform1f(this.uT.uFogNear, this.fogNear || 78);
    gl.uniform1f(this.uT.uFogFar, this.fogFar || 190);
    gl.uniform3fv(this.uT.uEye, this.eye);

    var p = this._frustum();
    var list = this.chunks, vis, tr, i, ch;
    var far = (this.fogFar || 190) + 40, far2 = far * far;
    this.drawCalls = 0; this.triCount = 0;

    // v77：可见列表 + 透明排序按「视图矩阵 + 世界版本」缓存。
    // 静止时（玩家未移动/未转视角、无方块改动）直接复用，跳过对全部区块的
    // 距离剔除、视锥剔除与排序——这是分块"渲染一部分放着、按需重算"的核心。
    var cache = this._visCache;
    if (cache && !cache.stale && cache.epoch === this.dirtyEpoch && cache.vis) {
      vis = cache.vis; tr = cache.tr;
    } else {
      vis = [];
      for (i = 0; i < list.length; i++) {
        ch = list[i];
        if (ch.empty || (!ch.nO && !ch.nA)) continue;
        var ddx = (ch.x0 + ch.x1) * 0.5 - this.eye[0];
        var ddy = (ch.y0 + ch.y1) * 0.5 - this.eye[1];
        var ddz = (ch.z0 + ch.z1) * 0.5 - this.eye[2];
        if (ddx * ddx + ddy * ddy + ddz * ddz > far2) continue;
        if (!this._visible(ch, p)) continue;
        vis.push(ch);
      }
      var ex = this.eye[0], ey = this.eye[1], ez = this.eye[2];
      tr = vis.filter(function (c) { return c.nA > 0; });
      tr.sort(function (a, b) {
        var da = Math.pow(a.x0+8-ex,2)+Math.pow(a.y0+8-ey,2)+Math.pow(a.z0+8-ez,2);
        var db = Math.pow(b.x0+8-ex,2)+Math.pow(b.y0+8-ey,2)+Math.pow(b.z0+8-ez,2);
        return db - da;
      });
      var vpCopy = new Float32Array(16);
      for (i = 0; i < 16; i++) vpCopy[i] = this.vp[i];
      this._visCache = { vp: vpCopy, epoch: this.dirtyEpoch, vis: vis, tr: tr, stale: false };
    }
    this.drawCalls = vis.length;

    gl.disable(gl.BLEND); gl.depthMask(true);
    gl.uniform1f(this.uT.uPass, 0);
    gl.uniformMatrix4fv(this.uT.uMVP, false, this.vp);
    for (i = 0; i < vis.length; i++) {
      ch = vis[i]; if (!ch.nO) continue;
      gl.bindBuffer(gl.ARRAY_BUFFER, ch.bufO);
      this._bindAttribs(this.progT, FLOATS * 4);
      gl.drawArrays(gl.TRIANGLES, 0, ch.nO);
    }
    // tr 排序与剔除已在上面统一完成（缓存命中时复用）。
    if (tr.length) {
      gl.enable(gl.BLEND); gl.depthMask(false);
      gl.uniform1f(this.uT.uPass, 1);
      for (i = 0; i < tr.length; i++) {
        ch = tr[i];
        gl.bindBuffer(gl.ARRAY_BUFFER, ch.bufA);
        this._bindAttribs(this.progT, FLOATS * 4);
        gl.drawArrays(gl.TRIANGLES, 0, ch.nA);
      }
      gl.depthMask(true); gl.disable(gl.BLEND);
    }

     
    if (this.target) this._drawTarget(time);
    this._drawParticles();
    if (!this.hideHand) this._drawHand(time);
  };

   
  Engine.prototype._drawTarget = function (time) {
    var gl = this.gl, w = this.world, t = this.target;
    var boxes = [];
    // v79：准星选中框应贴合方块的实际渲染几何，而不是完整方块黑框。
    // 不完整方块（拉杆/火把/台阶等）碰撞箱往往为空或很小，直接回退会得到整格黑框。
    // 这里先按该方块渲染几何的所有顶点（含旋转 q）求世界坐标 AABB。
    var pidT = w.get(t.x, t.y, t.z), elsT = (w.geoms && w.geoms[pidT]) || [];
    if (elsT.length) {
      var mnx = 1e9, mny = 1e9, mnz = 1e9, mxx = -1e9, mxy = -1e9, mxz = -1e9, got = false;
      for (var ei2 = 0; ei2 < elsT.length; ei2++) {
        var e2 = elsT[ei2]; if (!e2) continue;
        var cand = [
          [e2[0],e2[1],e2[2]],[e2[3],e2[1],e2[2]],[e2[0],e2[4],e2[2]],[e2[3],e2[4],e2[2]],
          [e2[0],e2[1],e2[5]],[e2[3],e2[1],e2[5]],[e2[0],e2[4],e2[5]],[e2[3],e2[4],e2[5]]
        ];
        var X2 = e2[12], Q2 = X2 && X2.q;
        if (Q2) for (var qf = 0; qf < 6; qf++) if (Q2[qf]) for (var qv = 0; qv < 4; qv++) cand.push(Q2[qf][qv]);
        for (var ci = 0; ci < cand.length; ci++) {
          var pc = cand[ci];
          if (pc[0] < mnx) mnx = pc[0]; if (pc[1] < mny) mny = pc[1]; if (pc[2] < mnz) mnz = pc[2];
          if (pc[0] > mxx) mxx = pc[0]; if (pc[1] > mxy) mxy = pc[1]; if (pc[2] > mxz) mxz = pc[2];
          got = true;
        }
      }
      if (got) boxes = [[t.x + mnx/16, t.y + mny/16, t.z + mnz/16, t.x + mxx/16, t.y + mxy/16, t.z + mxz/16]];
    }
    if (!boxes.length) boxes = w.collisionBoxes(t.x, t.y, t.z, []);
    if (!boxes.length) boxes = [[t.x, t.y, t.z, t.x + 1, t.y + 1, t.z + 1]];
    var pad = 0.002, verts = [];
    for (var bi = 0; bi < boxes.length; bi++) {
      var b = boxes[bi];
      var x0=b[0]-pad,y0=b[1]-pad,z0=b[2]-pad,x1=b[3]+pad,y1=b[4]+pad,z1=b[5]+pad;
      var e = [
        [x0,y0,z0,x1,y0,z0],[x1,y0,z0,x1,y0,z1],[x1,y0,z1,x0,y0,z1],[x0,y0,z1,x0,y0,z0],
        [x0,y1,z0,x1,y1,z0],[x1,y1,z0,x1,y1,z1],[x1,y1,z1,x0,y1,z1],[x0,y1,z1,x0,y1,z0],
        [x0,y0,z0,x0,y1,z0],[x1,y0,z0,x1,y1,z0],[x1,y0,z1,x1,y1,z1],[x0,y0,z1,x0,y1,z1]
      ];
      for (var k = 0; k < 12; k++) verts.push(e[k][0],e[k][1],e[k][2], e[k][3],e[k][4],e[k][5]);
    }
    gl.useProgram(this.progLine);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.lineBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(verts), gl.DYNAMIC_DRAW);
    var aPos = this.aLine ? this.aLine.pos : gl.getAttribLocation(this.progLine, 'aPos');
    gl.enableVertexAttribArray(aPos); gl.vertexAttribPointer(aPos, 3, gl.FLOAT, false, 0, 0);
    gl.uniformMatrix4fv(this.uLine.uMVP, false, this.vp);
    gl.uniform4f(this.uLine.uColor, 0, 0, 0, 0.55);
    gl.depthMask(false);
    gl.drawArrays(gl.LINES, 0, verts.length / 3);
    gl.depthMask(true);

    if (this.breakStage > 0) {
      gl.enable(gl.BLEND); gl.depthMask(false);
      gl.disable(gl.CULL_FACE);
      var pidT = w.get(t.x, t.y, t.z), els = w.geoms[pidT] || [];
      var frame = Math.min(9, Math.max(0, this.breakStage));
      var u0 = frame / 10, u1 = (frame + 1) / 10;
      for (var ei = 0; ei < els.length; ei++) {
        var el = els[ei];
        for (var f = 0; f < 6; f++) {
          var fd = el[6 + f]; if (!fd) continue;
          var F = FD[f], n = F.n;
          var pts = [];
          for (var v = 0; v < 4; v++) {
            var c = F.v[v];
            pts.push([t.x + (el[0] + c[0] * (el[3] - el[0])) / 16 + n[0] * 0.004,
                      t.y + (el[1] + c[1] * (el[4] - el[1])) / 16 + n[1] * 0.004,
                      t.z + (el[2] + c[2] * (el[5] - el[2])) / 16 + n[2] * 0.004]);
          }
          this._sprQuadPts(pts, u0, 0, u1, 1, [1, 1, 1, 0.85]);
        }
      }
      this._flushSpr(this.destroyTex, this.vp);
      gl.enable(gl.CULL_FACE);
      gl.depthMask(true); gl.disable(gl.BLEND);
    }
  };

   
  Engine.prototype.burst = function (x, y, z, uv, n, color) {
    for (var i = 0; i < n; i++) {
      var a = Math.random() * Math.PI * 2, sp = 1.2 + Math.random() * 2.4;
      this.particles.push({
        x: x, y: y, z: z,
        vx: Math.cos(a) * sp * 0.6, vy: 1.2 + Math.random() * 2.4, vz: Math.sin(a) * sp * 0.6,
        life: 0.55 + Math.random() * 0.5, age: 0,
        size: 0.06 + Math.random() * 0.05,
        u0: uv ? uv[0] : 0, v0: uv ? uv[1] : 0,
        u1: uv ? uv[2] : 1, v1: uv ? uv[3] : 1,
        col: color || [1,1,1]
      });
    }
  };
  Engine.prototype.tickParticles = function (dt) {
    var out = [];
    for (var i = 0; i < this.particles.length; i++) {
      var p = this.particles[i];
      p.age += dt;
      if (p.age >= p.life) continue;
      p.vy -= 16 * dt;
      var nx = p.x + p.vx * dt, ny = p.y + p.vy * dt, nz = p.z + p.vz * dt;
      var pid = this.world.get(Math.floor(nx), Math.floor(ny), Math.floor(nz));
      if (pid && this.world.full[pid]) { p.vy = 0; p.vx *= 0.6; p.vz *= 0.6; }
      else { p.x = nx; p.y = ny; p.z = nz; }
      p.vx *= 0.985; p.vz *= 0.985;
      out.push(p);
    }
    this.particles = out;
  };
  Engine.prototype._sprQuadPts = function (pts, u0, v0, u1, v1, col) {
    var i = this.sprCap;
    if (i + 54 > this.sprData.length) {
      var nd = new Float32Array(this.sprData.length * 2); nd.set(this.sprData); this.sprData = nd;
    }
    var d = this.sprData;
    function v(p, u, vv) {
      d[i++] = p[0]; d[i++] = p[1]; d[i++] = p[2]; d[i++] = u; d[i++] = vv;
      d[i++] = col[0]; d[i++] = col[1]; d[i++] = col[2]; d[i++] = col[3];
    }
    v(pts[0], u0, v1); v(pts[1], u1, v1); v(pts[2], u1, v0);
    v(pts[0], u0, v1); v(pts[2], u1, v0); v(pts[3], u0, v0);
    this.sprCap = i;
  };
  Engine.prototype._drawParticles = function () {
    if (!this.particles.length) return;
    var gl = this.gl;
    var rx = this.view[0], ry = this.view[4], rz = this.view[8];
    var ux = this.view[1], uy = this.view[5], uz = this.view[9];
    for (var i = 0; i < this.particles.length; i++) {
      var p = this.particles[i], s = p.size, a = 1 - p.age / p.life;
      var pts = [
        [p.x - rx*s - ux*s, p.y - ry*s - uy*s, p.z - rz*s - uz*s],
        [p.x + rx*s - ux*s, p.y + ry*s - uy*s, p.z + rz*s - uz*s],
        [p.x + rx*s + ux*s, p.y + ry*s + uy*s, p.z + rz*s + uz*s],
        [p.x - rx*s + ux*s, p.y - ry*s + uy*s, p.z - rz*s + uz*s]
      ];
      this._sprQuadPts(pts, p.u0, p.v0, p.u1, p.v1, [p.col[0], p.col[1], p.col[2], a]);
    }
    gl.enable(gl.BLEND); gl.depthMask(false);
    this._flushSpr(this.tex, this.vp);
    gl.depthMask(true); gl.disable(gl.BLEND);
  };

   
  Engine.prototype.setHand = function (id, isBlock) {
    if (this.handId === id && this.handKind === (isBlock ? 1 : 2)) return;
    this.handId = id; this.handKind = isBlock ? 1 : 2;
    this.handMesh = null; this.handUV = null; this.handTex = null;
    if (!id) return;
    if (isBlock && this.world) {
      // v79：拉杆默认几何手柄竖直，手持时是一根竖棍。用 floor+east 几何虽能得到斜翘手柄，
      // 但该姿态经手持矩阵旋转后会移出视野而不可见，故保留默认几何，改在 _drawHand 里
      // 对拉杆施加额外倾斜矩阵，让竖直手柄斜翘且仍稳稳落在右下角。
      this.handTilt = (id === 'lever' || /_lever$/.test(id)) ? 1 : 0;
      var pid = this.world.intern(id, {});
      var els = this.world.geoms[pid];
      if (els) {
        var B = new Buf(4096);
        for (var ei = 0; ei < els.length; ei++) {
          var el = els[ei];
          for (var f = 0; f < 6; f++) {
            var fd = el[6 + f]; if (!fd) continue;
            this._emitFace(B, el, f, fd, 0, 0, 0, [1,1,1], false, null);
          }
        }
         
        var a = B.a.subarray(0, B.n);
        for (var v = 0; v < a.length; v += 8) { a[v] -= 0.5; a[v+1] -= 0.5; a[v+2] -= 0.5; }
        this.handMesh = a;
      }
      this.handTex = this.tex;
    } else {
      var it = global.LiteItems && global.LiteItems.get(id);
      if (it && it.uv) this.handUV = it.uv;
      this.handTex = this.itemTex;
    }
  };

  Engine.prototype._drawHand = function (time) {
    if (!this.handKind) return;
    var gl = this.gl, mvp = new Float32Array(16);
    var swing = this.swing || 0;
    var t = time * 0.06;
    var bob = this.bob || 0;
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.disable(gl.CULL_FACE);
    

    var swf = Math.sin(swing * swing * Math.PI);
    var swf1 = Math.sin(Math.sqrt(swing) * Math.PI);
    var walk = Math.sin(bob * Math.PI) * 0.012;
    var ax = 0.42 - swf1 * 0.26;
    var ay = -0.52 + swf * 0.34 + walk;
    var az = -0.72 - Math.sin(swing * Math.PI) * 0.16;
    if (this.handMesh) {
      var m = new Float32Array(16); identity(m);
      var sc = 0.48, rotY = -Math.PI / 4 + swf1 * 0.5, rotX = swf1 * 0.3;
      var cy = Math.cos(rotY), sy = Math.sin(rotY), cx = Math.cos(rotX), sx = Math.sin(rotX);
      var r = new Float32Array(16); identity(r);
      r[0]=cy; r[2]=-sy; r[4]=0; r[5]=1; r[6]=0; r[8]=sy; r[10]=cy;
      var rx = new Float32Array(16); identity(rx);
      rx[5]=cx; rx[6]=-sx; rx[9]=sx; rx[10]=cx;
      mul(m, r, rx);
      // v79：拉杆手柄在默认几何里竖直，手持时是一根竖棍。绕模型 Z 轴额外倾斜，
      // 让手柄朝右上斜翘（底座仍在掌心方向），与原版手持拉杆的斜立姿态一致。
      if (this.handTilt) {
        var tz = new Float32Array(16); identity(tz);
        var ct = Math.cos(0.62), st = Math.sin(0.62);
        tz[0]=ct; tz[1]=st; tz[4]=-st; tz[5]=ct;
        var m2 = new Float32Array(16); mul(m2, m, tz);
        for (var j = 0; j < 16; j++) m[j] = m2[j];
      }
      for (var i = 0; i < 16; i++) m[i] *= sc;
      // v79：拉杆倾斜后视觉重心偏左下，单独把它的手持位置往右上方挪，避开热键栏。
      m[12] = this.handTilt ? ax + 0.20 : ax;
      m[13] = this.handTilt ? ay + 0.14 : ay;
      m[14] = az;
      mul(mvp, this.proj, m);
      gl.useProgram(this.progT);
      gl.uniform1i(this.uT.uTex, 0);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.handTex);
      gl.uniform1f(this.uT.uPass, 0);
      gl.uniformMatrix4fv(this.uT.uMVP, false, mvp);
      gl.uniform1f(this.uT.uFogNear, 9999); gl.uniform1f(this.uT.uFogFar, 99999);
      gl.uniform3f(this.uT.uFogColor, 1, 1, 1);
      gl.uniform3fv(this.uT.uEye, [0,0,0]);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.handBuf || (this.handBuf = gl.createBuffer()));
      gl.bufferData(gl.ARRAY_BUFFER, this.handMesh, gl.DYNAMIC_DRAW);
      this._bindAttribs(this.progT, FLOATS * 4);
      gl.drawArrays(gl.TRIANGLES, 0, this.handMesh.length / FLOATS);
    } else if (this.handUV) {
      

      var u = this.handUV, hs = 0.155;
      var th = -0.55 + swf1 * 0.5, tl = -0.45;
      var ct = Math.cos(th), st2 = Math.sin(th), cp = Math.cos(tl), sp = Math.sin(tl);
      var quad = [[-hs, -hs, 0], [hs, -hs, 0], [hs, hs, 0], [-hs, hs, 0]], outP = [];
      for (var qi = 0; qi < 4; qi++) {
        var px = quad[qi][0], py = quad[qi][1], pz = quad[qi][2];
        var x1 = px * ct + pz * st2, z1 = -px * st2 + pz * ct;
        var y1 = py * cp - z1 * sp, z2 = py * sp + z1 * cp;
        outP.push([ax + x1, ay + 0.10 + y1, az + z2]);
      }
      this._sprQuadPts(outP, u[0], u[1], u[2], u[3], [1, 1, 1, 1]);
      this._flushSpr(this.handTex, this.proj);
    }
    gl.enable(gl.CULL_FACE);
  };

   
  Engine.prototype.raycast = function (o, d, maxDist) {
    var w = this.world;
    var x = Math.floor(o[0]), y = Math.floor(o[1]), z = Math.floor(o[2]);
    var stepX = d[0] > 0 ? 1 : -1, stepY = d[1] > 0 ? 1 : -1, stepZ = d[2] > 0 ? 1 : -1;
    var tDeltaX = Math.abs(1 / (d[0] || 1e-9)), tDeltaY = Math.abs(1 / (d[1] || 1e-9)), tDeltaZ = Math.abs(1 / (d[2] || 1e-9));
    var tMaxX = d[0] > 0 ? (x + 1 - o[0]) / d[0] : (o[0] - x) / -d[0];
    var tMaxY = d[1] > 0 ? (y + 1 - o[1]) / d[1] : (o[1] - y) / -d[1];
    var tMaxZ = d[2] > 0 ? (z + 1 - o[2]) / d[2] : (o[2] - z) / -d[2];
    var face = 0, t = 0, guard = 0;
    while (t <= maxDist && guard++ < 256) {
      var pid = w.get(x, y, z);
      if (pid) {
        var boxes = w.collisionBoxes(x, y, z, []);
        if (!boxes.length) boxes = [[x, y, z, x + 1, y + 1, z + 1]];
        var best = null, bt = 1e9;
        for (var i = 0; i < boxes.length; i++) {
          var b = boxes[i];
          var r = rayBox(o, d, b);
          if (r && r.t < bt) { bt = r.t; best = r; }
        }
        if (best) return { x: x, y: y, z: z, pid: pid, face: best.face, point: [o[0]+d[0]*bt, o[1]+d[1]*bt, o[2]+d[2]*bt], dist: bt };
      }
      if (tMaxX < tMaxY && tMaxX < tMaxZ) { x += stepX; t = tMaxX; tMaxX += tDeltaX; face = stepX > 0 ? 1 : 0; }
      else if (tMaxY < tMaxZ) { y += stepY; t = tMaxY; tMaxY += tDeltaY; face = stepY > 0 ? 3 : 2; }
      else { z += stepZ; t = tMaxZ; tMaxZ += tDeltaZ; face = stepZ > 0 ? 5 : 4; }
      if (t > maxDist) break;
    }
    return null;
  };
  function rayBox(o, d, b) {
    var tmin = -1e9, tmax = 1e9, face = 0;
    var FACE_MIN = [1, 3, 5], FACE_MAX = [0, 2, 4];
    for (var a = 0; a < 3; a++) {
      var inv = 1 / (d[a] || 1e-9);
      var t1 = (b[a] - o[a]) * inv;       
      var t2 = (b[a + 3] - o[a]) * inv;
      var f = inv > 0 ? FACE_MIN[a] : FACE_MAX[a];
      if (t1 > t2) { var tt = t1; t1 = t2; t2 = tt; }   
      if (t1 > tmin) { tmin = t1; face = f; }
      if (t2 < tmax) tmax = t2;
      if (tmin > tmax) return null;
    }
    if (tmax < 0) return null;
    return { t: tmin < 0 ? 0 : tmin, face: face };
  }

  global.LiteWorldEngine = {
    Engine: Engine, World: World, FD: FD, NB: NB,
    perspective: perspective, lookAt: lookAt, mul: mul, identity: identity, invert: invert
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
