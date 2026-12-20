


















(function (global) {
  'use strict';

  var ATLAS = null;             
  var ATLAS_URLS = ['assets/blocks-atlas.png', 'assets/blocks-atlas.webp'];
  var atlasTry = 0;
  var TILES = null;             
  var iconCache = {};           
  var pendingIcons = [];        

  var st = {
    ready: false,
    open: false,
    cat: 'building',
    page: 0,
    query: '',
    hot: [],
    hotIndex: 0,
    held: null,                 
    hover: null,
    uiToken: 0
  };

  var PAGE = 45;                

  var DEFAULT_HOT = [
    'stone', 'oak_planks', 'glass', 'oak_log', 'cobblestone',
    'dirt', 'oak_stairs', 'glowstone', 'torch'
  ];

   
  var R_REDSTONE = /(redstone|piston|observer|hopper|dispenser|dropper|lever|button|pressure_plate|comparator|repeater|tripwire|daylight_detector|target_block|note_block|jukebox|bell|sculk|(^|_)rail$|powered_rail|activator_rail|detector_rail|tnt|command_block|structure_block|jigsaw|lightning_rod|calibrated|_door$|trapdoor|fence_gate|copper_bulb|chiseled_bookshelf|crafter)/;
  var R_DECOR = /(wool|carpet|glass|pane|torch|lantern|candle|_bed$|banner|_sign$|hanging_sign|flower_pot|_head$|skull|painting|item_frame|bookshelf|_shelf$|chain|_bars$|coral|mosaic|amethyst_cluster|amethyst_bud|_pot$|decorated_pot|candle_cake|_cake$|campfire|ladder|scaffolding|end_rod|sea_pickle|conduit|beacon|spore_blossom|glow_lichen|vine|hanging_roots|shelf|_bed|player_head)/;
  var R_NATURE = /(dirt|grass|sand|gravel|clay|snow|ice|leaves|sapling|flower|tulip|orchid|allium|bluet|daisy|cornflower|lily|rose|peony|lilac|sunflower|fern|bush|mushroom|vine|lichen|cactus|sugar_cane|pumpkin|melon|hay_block|sponge|moss|azalea|roots|sprouts|kelp|seagrass|frogspawn|lily_pad|chorus|nylium|mycelium|podzol|farmland|soul_sand|soul_soil|bedrock|water|lava|big_dripleaf|small_dripleaf|glow_berries|cave_vines|sweet_berry|bamboo|pale_|creaking|leaf_litter|wildflowers|short_grass|tall_grass|dead_bush|brown_mushroom|red_mushroom|nether_wart|wart_block|shroomlight|twisting_vines|weeping_vines|crimson_roots|warped_roots|sculk_vein|dripstone|pointed_dripstone|ice|frosted_ice|packed_ice|blue_ice|obsidian|magma_block|soul_fire|fire|_ore$|ancient_debris|raw_)/;
  var R_BUILD = /(planks|log|wood|hyphae|stem|bamboo_block|stone|brick|tile|concrete|terracotta|quartz|sandstone|prismarine|blackstone|basalt|deepslate|tuff|calcite|copper|_slab$|stairs$|_wall$|fence|scaffolding|mud|packed_mud|smooth|polished|chiseled|cracked|mossy|purpur|end_stone|nether|obsidian|ancient_debris|iron_block|gold_block|diamond_block|emerald_block|lapis_block|redstone_block|coal_block|netherite_block|glowstone|sea_lantern|shroomlight|magma|_block$|chest|barrel|furnace|smoker|blast_furnace|crafting_table|smithing_table|anvil|grindstone|stonecutter|cartography_table|fletching_table|loom|composter|lectern|cauldron|beehive|bee_nest|bookshelf|bell|respawn_anchor|lodestone|conduit)/;

  var CATS = [
    { id: 'building', name: '建筑' },
    { id: 'nature', name: '自然' },
    { id: 'decor', name: '装饰' },
    { id: 'redstone', name: '红石' },
    { id: 'misc', name: '杂项' }
  ];

   
  var EXCLUDE = {
    air: 1, cave_air: 1, void_air: 1, moving_piston: 1, piston_head: 1,
    light: 1, structure_void: 1, fire: 1, soul_fire: 1, frost_fire: 1,
    bubble_column: 1, flowing_water: 1, flowing_lava: 1, water: 0,
    'end_gateway': 1, 'end_portal': 1, 'nether_portal': 1, 'barrier': 0,
    'bed': 1, 'wall_torch': 0, 'soul_wall_torch': 0, 'redstone_wall_torch': 0,
    'tripwire': 1, 'tall_seagrass': 1, 'tall_grass': 1, 'large_fern': 1,
    'piston_head_sticky': 1, 'piston_head_short': 1, 'piston_head_short_sticky': 1,
    'moving_piston_head': 1, 'attached_pumpkin_stem': 1, 'attached_melon_stem': 1,
    'pumpkin_stem': 1, 'melon_stem': 1, 'beetroots': 1, 'carrots': 1,
    'potatoes': 1, 'wheat': 1, 'torchflower_crop': 1, 'pitcher_crop': 1,
    'cocoa': 0, 'sweet_berry_bush': 0, 'nether_wart': 0,
    'big_dripleaf_stem': 1, 'small_dripleaf': 0, 'cave_vines': 0,
    'cave_vines_plant': 0, 'crimson_fungus': 0, 'warped_fungus': 0
  };

  function $(id) { return document.getElementById(id); }
  function el(tag, cls, html) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (html != null) e.innerHTML = html;
    return e;
  }
  function norm(id) {
    return String(id || '').replace(/^minecraft:/, '').replace(/\[.*$/, '');
  }
  function zh(id) {
    var N = global.BlockNames;
    var s = N && N.zh ? N.zh(id) : '';
    return s || norm(id).replace(/_/g, ' ');
  }

   
  var items = [];        
  var byId = {};

  function buildItems() {
    var B = global.LITE_BLOCKS, G = global.MCGEO;
    if (!B || !B.tiles || !G) return;
    TILES = B.tiles;
    var SUF = ['_top', '_side', '_bottom', '_front', '_back', '_inner', '_outer',
      '_end', '_stem', '_still', '_flow', '_foot', '_head', '_north', '_south',
      '_east', '_west', '_up', '_down', '_lit', '_on', '_off', '_open', '_closed',
      '_stage', '_age', '_level', '_contents', '_inner_top', '_plant', '_tip',
      '_base', '_keyhole', '_edge', '_rim', '_particle', '_honey', '_conditional',
      '_occupied', '_empty', '_compost', '_singleleaf', '_large_leaves',
      '_small_leaves', '_stalk', '_item', '_trophy', '_pattern'];
    var cand = {};
    var keys = Object.keys(TILES);
    for (var i = 0; i < keys.length; i++) {
      var b = keys[i];
      for (var k = 0; k < 2; k++) {
        var cut = false;
        for (var s = 0; s < SUF.length; s++) {
          if (b.length > SUF[s].length && b.slice(-SUF[s].length) === SUF[s]) {
            b = b.slice(0, -SUF[s].length); cut = true; break;
          }
        }
        if (!cut) break;
      }
      if (!b || b === '__white__') continue;
      cand[b] = 1;
    }
     
    ['pale_oak_planks', 'pale_oak_log', 'pale_oak_leaves', 'pale_oak_sapling',
     'creaking_heart', 'resin_block', 'resin_brick'].forEach(function (x) { cand[x] = 1; });

    var list = [];
    for (var id in cand) {
      if (EXCLUDE[id]) continue;
      if (!G.has || !G.has(id)) continue;
      var name = zh(id);
      list.push({ id: id, name: name, cat: catOf(id) });
    }
    list.sort(function (a, b) { return a.name.localeCompare(b.name, 'zh-CN'); });
    items = list;
    byId = {};
    for (var j = 0; j < list.length; j++) byId[list[j].id] = list[j];
  }

  function catOf(id) {
    var s = norm(id);
    if (R_REDSTONE.test(s)) return 'redstone';
    if (R_DECOR.test(s)) return 'decor';
    if (R_NATURE.test(s)) return 'nature';
    if (R_BUILD.test(s)) return 'building';
    return 'misc';
  }

  function filtered(cat, q) {
    var out = [];
    q = (q || '').trim().toLowerCase();
    for (var i = 0; i < items.length; i++) {
      var it = items[i];
      if (cat && cat !== 'all' && it.cat !== cat) continue;
      if (q && it.name.toLowerCase().indexOf(q) < 0 &&
          it.id.toLowerCase().indexOf(q) < 0) continue;
      out.push(it);
    }
    return out;
  }

   
  var FD = [
    { n: [1, 0, 0], v: [[1, 0, 0], [1, 1, 0], [1, 1, 1], [1, 0, 1]], sh: 0.80 },
    { n: [-1, 0, 0], v: [[0, 0, 1], [0, 1, 1], [0, 1, 0], [0, 0, 0]], sh: 0.66 },
    { n: [0, 1, 0], v: [[0, 1, 0], [0, 1, 1], [1, 1, 1], [1, 1, 0]], sh: 1.00 },
    { n: [0, -1, 0], v: [[0, 0, 1], [0, 0, 0], [1, 0, 0], [1, 0, 1]], sh: 0.52 },
    { n: [0, 0, 1], v: [[1, 0, 1], [1, 1, 1], [0, 1, 1], [0, 0, 1]], sh: 0.90 },
    { n: [0, 0, -1], v: [[0, 0, 0], [0, 1, 0], [1, 1, 0], [1, 0, 0]], sh: 0.58 }
  ];
   
  var FT = [
    [[0, 1], [0, 0], [1, 0], [1, 1]],
    [[0, 1], [0, 0], [1, 0], [1, 1]],
    [[0, 0], [0, 1], [1, 1], [1, 0]],
    [[0, 1], [0, 0], [1, 0], [1, 1]],
    [[1, 1], [1, 0], [0, 0], [0, 1]],
    [[0, 1], [0, 0], [1, 0], [1, 1]]
  ];

   
  var TRANSLUCENT = /(^|_)(glass|glass_pane|stained_glass|stained_glass_pane|tinted_glass|ice|packed_ice|blue_ice|frosted_ice|slime_block|honey_block|water|lava|bubble_column|nether_portal|end_portal|end_gateway|beacon)$/;

  function resolveGeom(id) {
    var G = global.MCGEO;
    if (!G || !G.resolve) return null;
    try { return G.resolve(id, {}); } catch (e) { return null; }
  }

  

  function isoProject(x, y, z, S) {
    var s = S / 30;                        
    var cx = S / 2, cy = S / 2;
    return [
      cx + (x - z) * 0.866 * s,
      cy + ((x + z) * 0.5 - y) * s - 1
    ];
  }

  function drawIsoIcon(cv, id, S) {
    var g = cv.getContext('2d');
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, S, S);
    if (!ATLAS || !ATLAS.naturalWidth) return false;
    var r = resolveGeom(id);
    if (!r || !r.elements) return false;

    g.imageSmoothingEnabled = false;
    var AW = ATLAS.naturalWidth, AH = ATLAS.naturalHeight;
    var faces = [];
    var cx = 8, cy = 8, cz = 8;
     
    for (var ei = 0; ei < r.elements.length; ei++) {
      var e = r.elements[ei];
      if (!e) continue;
      var x0 = e[0], y0 = e[1], z0 = e[2], x1 = e[3], y1 = e[4], z1 = e[5];
      for (var f = 0; f < 6; f++) {
        var fd = e[6 + f];
        if (!fd) continue;
        var n = FD[f].n;
        var facing = n[0] + n[1] + n[2];         
        var twoSided = fd[5] === 1 || fd[4] === -1;
        if (facing <= 0 && !twoSided) continue;
        if (facing === 0 && !twoSided) continue;
        var u0 = fd[0], v0 = fd[1], u1 = fd[2], v1 = fd[3];
        if (u1 <= u0 || v1 <= v0) continue;
        var pts = [], depth = 0;
        for (var j = 0; j < 4; j++) {
          var vv = FD[f].v[j];
          var px = vv[0] ? x1 : x0, py = vv[1] ? y1 : y0, pz = vv[2] ? z1 : z0;
          var pr = isoProject(px, py, pz, S);
          pts.push(pr);
          depth += (px + py + pz);
        }
        faces.push({
          pts: pts, uv: [u0, v0, u1, v1], t: FT[f], depth: depth / 4,
          sh: FD[f].sh, alpha: TRANSLUCENT.test(id) ? 0.42 : 1, two: twoSided
        });
      }
    }
     
    faces.sort(function (a, b) { return a.depth - b.depth; });

    for (var i = 0; i < faces.length; i++) {
      var F = faces[i], P = F.pts;
       
      var pA = null, pB = null, pC = null;
      for (var k = 0; k < 4; k++) {
        var t = F.t[k];
        if (t[0] === 0 && t[1] === 0) pA = P[k];
        else if (t[0] === 1 && t[1] === 0) pB = P[k];
        else if (t[0] === 0 && t[1] === 1) pC = P[k];
      }
      if (!pA || !pB || !pC) continue;
      var u0 = F.uv[0], v0 = F.uv[1], u1 = F.uv[2], v1 = F.uv[3];
      var sx = Math.max(1, Math.round(u0 * AW)), sy = Math.max(1, Math.round(v0 * AH));
      var sw = Math.max(1, Math.round((u1 - u0) * AW)), shh = Math.max(1, Math.round((v1 - v0) * AH));
       
      var inset = 0.5;
      sx += inset; sy += inset; sw -= inset * 2; shh -= inset * 2;
      if (sw < 1 || shh < 1) continue;

      g.save();
      g.beginPath();
      g.moveTo(P[0][0], P[0][1]);
      for (var m = 1; m < 4; m++) g.lineTo(P[m][0], P[m][1]);
      g.closePath();
      g.clip();
      g.globalAlpha = F.alpha;
      g.setTransform((pB[0] - pA[0]) / sw, (pB[1] - pA[1]) / sw,
                     (pC[0] - pA[0]) / shh, (pC[1] - pA[1]) / shh,
                     pA[0], pA[1]);
      try {
        g.drawImage(ATLAS, sx, sy, sw, shh, 0, 0, sw, shh);
      } catch (err) { }
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.globalAlpha = 1;
      if (F.sh < 0.999 && F.alpha > 0.99) {
        g.fillStyle = 'rgba(0,0,0,' + (1 - F.sh).toFixed(3) + ')';
        g.fillRect(0, 0, S, S);
      }
      g.restore();
    }
    return true;
  }

   
  function drawColorIcon(cv, id, S) {
    var g = cv.getContext('2d');
    g.clearRect(0, 0, S, S);
    var c = (global.Blocks && global.Blocks.colorOf) ? global.Blocks.colorOf(id) : [150, 150, 150];
    var col = 'rgb(' + c[0] + ',' + c[1] + ',' + c[2] + ')';
    var d = S * 0.28, cx = S / 2, cy = S / 2;
    g.fillStyle = col;
    g.beginPath(); g.moveTo(cx, cy - d); g.lineTo(cx + d, cy - d / 2);
    g.lineTo(cx, cy); g.lineTo(cx - d, cy - d / 2); g.closePath(); g.fill();
    g.fillStyle = 'rgba(0,0,0,.18)';
    g.beginPath(); g.moveTo(cx - d, cy - d / 2); g.lineTo(cx, cy);
    g.lineTo(cx, cy + d); g.lineTo(cx - d, cy + d / 2); g.closePath(); g.fill();
    g.fillStyle = 'rgba(0,0,0,.34)';
    g.beginPath(); g.moveTo(cx + d, cy - d / 2); g.lineTo(cx, cy);
    g.lineTo(cx, cy + d); g.lineTo(cx + d, cy + d / 2); g.closePath(); g.fill();
    return true;
  }

  function iconCanvas(id, size) {
    id = norm(id); size = size || 40;
    var key = id + '@' + size;
    if (iconCache[key]) return iconCache[key];
    var cv = document.createElement('canvas');
    cv.width = size; cv.height = size;
    var ok = false;
    try { ok = drawIsoIcon(cv, id, size); } catch (e) { ok = false; }
    if (!ok) drawColorIcon(cv, id, size);
    cv.__real = ok && !!(ATLAS && ATLAS.naturalWidth);
    iconCache[key] = cv;
    return cv;
  }
  

  function iconEl(id, size) {
    var src = iconCanvas(id, size || 40);
    var cv = document.createElement('canvas');
    cv.width = src.width; cv.height = src.height;
    cv.getContext('2d').drawImage(src, 0, 0);
    return cv;
  }
  function iconURL(id, size) {
    return iconCanvas(id, size).toDataURL('image/png');
  }

   
  function ensureHot() {
    if (st.hot.length) return;
    for (var i = 0; i < 9; i++) st.hot.push(DEFAULT_HOT[i] || '');
    st.hotIndex = 0;
  }
  function handId() { ensureHot(); return st.hot[st.hotIndex] || ''; }
  function handIndex() { return st.hotIndex || 0; }

  function fireHand() {
    if (typeof LiteInv.onHandChange === 'function') {
      try { LiteInv.onHandChange(handId(), handIndex()); } catch (e) { }
    }
  }

  function setSlot(i, id) {
    ensureHot();
    i = ((i % 9) + 9) % 9;
    st.hot[i] = id ? norm(id) : '';
    if (i === st.hotIndex) fireHand();
    renderHotbar();
    if (st.open) renderInvHotbar();
  }

  function setHandIndex(i, quiet) {
    ensureHot();
    st.hotIndex = ((i % 9) + 9) % 9;
    renderHotbar();
    if (st.open) renderInvHotbar();
    fireHand();
    if (!quiet) showItemName(handId());
  }

  function setHandId(id, opts) {
    ensureHot();
    id = norm(id);
    var idx = st.hot.indexOf(id);
    if (idx < 0) { idx = st.hotIndex; st.hot[idx] = id; }
    st.hotIndex = idx;
    renderHotbar();
    if (st.open) renderInvHotbar();
    fireHand();
    if (!(opts && opts.quiet)) showItemName(id);
  }

   
  var nameTimer = 0;
  function showItemName(id) {
    var n = $('crItemName');
    if (!n) return;
    if (!id) { n.classList.remove('on'); return; }
    n.textContent = zh(id);
    n.classList.add('on');
    clearTimeout(nameTimer);
    nameTimer = setTimeout(function () { n.classList.remove('on'); }, 1400);
  }

  function slotHTML(i, id, cls) {
    var on = (i === st.hotIndex) ? ' on' : '';
    return '<button class="crSlot' + on + (cls || '') + '" data-i="' + i + '" title="' +
      (id ? zh(id) : '空') + '"><span class="crNum">' + (i + 1) + '</span>' +
      '<span class="crIco" data-icon="' + (id || '') + '"></span></button>';
  }

  function fillIcons(root) {
    if (!root) return;
    var cells = root.querySelectorAll('[data-icon]');
    for (var i = 0; i < cells.length; i++) {
      var c = cells[i];
      if (c.firstChild) continue;
      var id = c.getAttribute('data-icon');
      if (!id) continue;
      c.appendChild(iconEl(id, parseInt(c.getAttribute('data-size') || '40', 10)));
    }
  }

  function renderHotbar() {
    var bar = $('crHotbar');
    if (!bar) return;
    ensureHot();
    var html = '';
    for (var i = 0; i < 9; i++) html += slotHTML(i, st.hot[i]);
    bar.innerHTML = html;
    fillIcons(bar);
     
    var mb = $('crHotbarMini');
    if (mb) {
      mb.innerHTML = html.replace(/class="crSlot/g, 'class="crSlot mini');
      fillIcons(mb);
    }
  }

  function renderInvHotbar() {
    var bar = $('invHotbar');
    if (!bar) return;
    var html = '';
    for (var i = 0; i < 9; i++) {
      var id = st.hot[i] || '';
      html += '<button class="invSlot' + (i === st.hotIndex ? ' on' : '') +
        '" data-slot="' + i + '" title="' + (id ? zh(id) : '空') + '">' +
        '<span class="crIco" data-icon="' + id + '" data-size="44"></span>' +
        '<i class="invNum">' + (i + 1) + '</i></button>';
    }
    bar.innerHTML = html;
    fillIcons(bar);
  }

   
  function buildUI() {
    if ($('crInv')) return;
    var wrap = el('div', 'hidden');
    wrap.id = 'crInv';
    wrap.innerHTML =
      '<div class="invCard glass">' +
      '  <div class="invHead">' +
      '    <div class="invTabs" id="invTabs"></div>' +
      '    <div class="invSearchWrap"><input id="invSearch" type="text" ' +
      '      placeholder="搜索方块 / 中文名…" autocomplete="off" spellcheck="false">' +
      '      <button id="invClose" title="关闭 (E)">×</button></div>' +
      '  </div>' +
      '  <div class="invSub"><span id="invCatName">建筑</span>' +
      '    <span id="invCount"></span>' +
      '    <span class="invPage"><button id="invPrev">‹</button>' +
      '      <b id="invPageNum">1 / 1</b><button id="invNext">›</button></span>' +
      '  </div>' +
      '  <div class="invGridWrap"><div id="invGrid"></div></div>' +
      '  <div class="invFoot">' +
      '    <div id="invHotbar"></div>' +
      '    <div class="invHint">左键拾取 → 点快捷栏放下 · Shift+左键直接放入当前格 · ' +
      '      右键清空快捷栏 · 数字键 1-9 快速放入 · E / Esc 关闭</div>' +
      '  </div>' +
      '</div>' +
      '<div id="invGhost" class="hidden"></div>' +
      '<div id="invTip" class="hidden"></div>';
    document.body.appendChild(wrap);

    var tabs = $('invTabs');
    for (var i = 0; i < CATS.length; i++) {
      var b = el('button', 'invTab', CATS[i].name);
      b.setAttribute('data-cat', CATS[i].id);
      tabs.appendChild(b);
    }
    tabs.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('.invTab') : null;
      if (!b) return;
      st.cat = b.getAttribute('data-cat');
      st.page = 0;
      renderInv();
    });

    $('invClose').addEventListener('click', function () { close(); });
    $('invPrev').addEventListener('click', function () { flip(-1); });
    $('invNext').addEventListener('click', function () { flip(1); });
    var q = $('invSearch');
    q.addEventListener('input', function () { st.query = q.value; st.page = 0; renderInv(); });
    q.addEventListener('keydown', function (e) {
      e.stopPropagation();
      if (e.key === 'Escape') { q.value = ''; st.query = ''; renderInv(); }
    });

    var grid = $('invGrid');
    grid.addEventListener('click', function (e) {
      var cell = e.target.closest ? e.target.closest('.invCell') : null;
      if (!cell) return;
      var id = cell.getAttribute('data-id');
      if (!id) return;
      if (e.shiftKey) {
        setSlot(st.hotIndex, id);
        showItemName(id);
        toast('已放入第 ' + (st.hotIndex + 1) + ' 格：' + zh(id));
      } else {
        holdItem(id);
      }
    });
    grid.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    grid.addEventListener('mousemove', function (e) {
      var cell = e.target.closest ? e.target.closest('.invCell') : null;
      var tip = $('invTip');
      if (!cell || !cell.getAttribute('data-id')) { tip.classList.add('hidden'); return; }
      var id = cell.getAttribute('data-id');
      tip.textContent = zh(id) + '  ·  ' + norm(id);
      tip.classList.remove('hidden');
      tip.style.left = (e.clientX + 14) + 'px';
      tip.style.top = (e.clientY + 14) + 'px';
    });
    grid.addEventListener('mouseleave', function () {
      var tip = $('invTip'); if (tip) tip.classList.add('hidden');
    });
    grid.addEventListener('wheel', function (e) {
      if (Math.abs(e.deltaY) < 2) return;
      e.preventDefault();
      flip(e.deltaY > 0 ? 1 : -1);
    }, { passive: false });

    var hb = $('invHotbar');
    hb.addEventListener('click', function (e) {
      var s = e.target.closest ? e.target.closest('.invSlot') : null;
      if (!s) return;
      var i = parseInt(s.getAttribute('data-slot'), 10);
      if (st.held) { setSlot(i, st.held); clearHeld(); }
      setHandIndex(i, true);
    });
    hb.addEventListener('contextmenu', function (e) {
      var s = e.target.closest ? e.target.closest('.invSlot') : null;
      if (!s) return;
      e.preventDefault();
      var i = parseInt(s.getAttribute('data-slot'), 10);
      setSlot(i, '');
    });

    document.addEventListener('mousemove', function (e) {
      if (!st.held) return;
      var g = $('invGhost');
      if (g) { g.style.left = e.clientX + 'px'; g.style.top = e.clientY + 'px'; }
    });
  }

  function toast(msg) {
    if (global.MCApp && MCApp.toast) MCApp.toast(msg, 'ok');
  }

  function holdItem(id) {
    st.held = id;
    var g = $('invGhost');
    if (!g) return;
    g.innerHTML = '';
    g.appendChild(iconEl(id, 40));
    g.classList.remove('hidden');
  }
  function clearHeld() {
    st.held = null;
    var g = $('invGhost'); if (g) { g.classList.add('hidden'); g.innerHTML = ''; }
  }

  function flip(d) {
    var list = filtered(st.cat, st.query);
    var pages = Math.max(1, Math.ceil(list.length / PAGE));
    st.page = Math.max(0, Math.min(pages - 1, st.page + d));
    renderInv(true);
  }

  function renderInv(keepScroll) {
    ensureHot();
    var tabs = document.querySelectorAll('#invTabs .invTab');
    for (var i = 0; i < tabs.length; i++) {
      tabs[i].classList.toggle('on', tabs[i].getAttribute('data-cat') === st.cat);
    }
    var list = filtered(st.cat, st.query);
    var pages = Math.max(1, Math.ceil(list.length / PAGE));
    if (st.page >= pages) st.page = pages - 1;
    var slice = list.slice(st.page * PAGE, st.page * PAGE + PAGE);

    $('invCatName').textContent = st.query ? ('搜索 “' + st.query + '”') :
      (CATS.filter(function (c) { return c.id === st.cat; })[0] || { name: '全部' }).name;
    $('invCount').textContent = list.length + ' 种方块';
    $('invPageNum').textContent = (st.page + 1) + ' / ' + pages;

    var grid = $('invGrid');
    var html = '';
    for (var j = 0; j < PAGE; j++) {
      var it = slice[j];
      html += '<div class="invCell' + (it ? '' : ' empty') + '"' +
        (it ? ' data-id="' + it.id + '"' : '') + '>' +
        (it ? '<span class="crIco" data-icon="' + it.id + '" data-size="40"></span>' : '') +
        '</div>';
    }
    grid.innerHTML = html;
     
    var cells = grid.querySelectorAll('[data-icon]');
    var idx = 0;
    function batch() {
      var n = 0;
      while (idx < cells.length && n < 8) {
        var c = cells[idx++];
        if (c.firstChild) continue;
        var id = c.getAttribute('data-icon');
        if (!id) continue;
        c.appendChild(iconEl(id, 40));
        n++;
      }
      if (idx < cells.length) requestAnimationFrame(batch);
    }
    requestAnimationFrame(batch);
    renderInvHotbar();
  }

   
  function open() {
    if (!st.ready) init();
    if (st.open) return;
    st.open = true;
    st.page = 0;
    var w = $('crInv');
    if (w) w.classList.remove('hidden');
    document.body.classList.add('inv-open');
    if (global.LiteFreecam && LiteFreecam.setUiOpen) LiteFreecam.setUiOpen(true);
    renderInv();
    var q = $('invSearch');
    if (q) setTimeout(function () { try { q.focus(); } catch (e) { } }, 30);
     
    if (document.pointerLockElement) {
      try { document.exitPointerLock(); } catch (e) { }
    }
  }

  function close() {
    if (!st.open) return;
    st.open = false;
    clearHeld();
    var w = $('crInv');
    if (w) w.classList.add('hidden');
    var tip = $('invTip'); if (tip) tip.classList.add('hidden');
    document.body.classList.remove('inv-open');
    if (global.LiteFreecam && LiteFreecam.setUiOpen) LiteFreecam.setUiOpen(false);
    if (global.LiteFreecam && LiteFreecam.state && LiteFreecam.state().on) {
       
      setTimeout(function () {
        if (global.LiteFreecam.relock) LiteFreecam.relock();
      }, 40);
    }
  }

  function toggle() { if (st.open) close(); else open(); }

   
  function init() {
    if (st.ready) return;
    st.ready = true;
    buildItems();
    ensureHot();
    buildUI();
    renderHotbar();

     
    ATLAS = new Image();
    ATLAS.onload = function () {
       
      var keys = Object.keys(iconCache);
      var stale = [];
      for (var i = 0; i < keys.length; i++) {
        if (!iconCache[keys[i]].__real) stale.push(keys[i]);
      }
      iconCache = {};
      for (var j = 0; j < stale.length; j++) {
        var p = stale[j].split('@');
        iconCanvas(p[0], parseInt(p[1], 10));
      }
      renderHotbar();
      if (st.open) renderInv();
      if (typeof LiteInv.onAtlasReady === 'function') {
        try { LiteInv.onAtlasReady(); } catch (e) { }
      }
    };
    ATLAS.onerror = function () {
      atlasTry++;
      if (atlasTry < ATLAS_URLS.length) ATLAS.src = ATLAS_URLS[atlasTry];
    };
    ATLAS.src = global.LITE_ATLAS_DATA || ATLAS_URLS[0];

     
    var bar = $('crHotbar');
    if (bar) bar.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('.crSlot') : null;
      if (b) setHandIndex(parseInt(b.getAttribute('data-i'), 10));
    });
  }

  global.LiteInv = {
    init: init,
    open: open, close: close, toggle: toggle, isOpen: function () { return st.open; },
    hot: function () { return st.hot.slice(); },
    hotIndex: handIndex,
    handId: handId,
    setSlot: setSlot, setHandIndex: setHandIndex, setHandId: setHandId,
    renderHotbar: renderHotbar,
    iconCanvas: iconCanvas, iconURL: iconURL,
    zh: zh,
    items: function () { return items; },
    catOf: catOf,
    swing: function () {
      var h = $('crHand');
      if (!h) return;
      h.classList.remove('swing');
      void h.offsetWidth;
      h.classList.add('swing');
    },
    redrawHand: function () {
      var h = $('crHandCv');
      if (!h) return;
      var id = handId();
      var g = h.getContext('2d');
      g.clearRect(0, 0, h.width, h.height);
      if (!id) return;
      var icon = iconCanvas(id, 128);
      g.drawImage(icon, 0, 0, h.width, h.height);
    },
    onHandChange: null,
    onAtlasReady: null,
    _state: st
  };

  if (document.readyState === 'loading')
    document.addEventListener('DOMContentLoaded', function () { init(); });
  else init();
})(typeof globalThis !== 'undefined' ? globalThis : this);
