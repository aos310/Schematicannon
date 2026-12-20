






























(function (global) {
  'use strict';

  var NBT = global.NBT || (typeof require === 'function' ? require('./01-nbt.js') : null);
  

  var Legacy = global.Legacy || (typeof require === 'function' ? require('./08-legacy.js') : null);

   
  var AIR = new Set([
    'minecraft:air', 'minecraft:cave_air', 'minecraft:void_air',
    'minecraft:light', 'minecraft:barrier', 'minecraft:structure_void'
  ]);

   
  function normId(s) {
    if (s == null) return 'minecraft:air';
    s = String(s).trim();
    var p = s.indexOf('[');
    if (p >= 0) s = s.substring(0, p);
    if (s.indexOf(':') < 0) s = 'minecraft:' + s;
    return s.toLowerCase();
  }

   
  function parseProps(s) {
    var out = Object.create(null), p = String(s || '').indexOf('[');
    if (p < 0) return out;
    var body = s.substring(p + 1, s.length - 1);
    if (!body) return out;
    body.split(',').forEach(function (kv) {
      var i = kv.indexOf('=');
      if (i > 0) out[kv.substring(0, i).trim()] = kv.substring(i + 1).trim();
    });
    return out;
  }

  function baseName(name) {
    return String(name || '').split(/[?#]/)[0].split(/[\\/]/).pop().trim();
  }
  function displayName(name) {
    return baseName(name).replace(/\.(litematic|schem|schematic|nbt|mcstructure|txt|dat|bin|zip)$/i, '');
  }
  function extOf(name) {
    var n = baseName(name).toLowerCase();
    var i = n.lastIndexOf('.');
    return i < 0 ? '' : n.substring(i);
  }

  function num(v, d) { return typeof v === 'number' && isFinite(v) ? v : (d || 0); }
  function big(v) { return typeof v === 'bigint' ? v : BigInt(v || 0); }

   
  






  function unpackBlockStates(longs, bits, count, noCross) {
    var out = new Uint32Array(count);
    var mask = (1n << BigInt(bits)) - 1n;

    // v86：数据完整性守卫。longs 不足时旧逻辑静默 break，把剩余方块全部
    // 当成空气（表现为"投影顶部一大段消失"且无任何提示）。现在明确报错，
    // 让用户知道是文件/解压被截断，而不是渲染问题。
    function guard(need) {
      if (longs.length < need) {
        throw new Error('BlockStates 数据不完整（需要 ' + need + ' 个 long，实际只有 ' +
          longs.length + '）。文件可能未下载完整，或浏览器解压被截断，请重新导入或换 Chrome/Edge 打开');
      }
    }

    if (noCross) {
      var per = Math.floor(64 / bits);
      guard(Math.ceil(count / per));
      for (var j = 0; j < count; j++) {
        var lj = Math.floor(j / per), oj = (j % per) * bits;
        out[j] = Number((BigInt.asUintN(64, big(longs[lj])) >> BigInt(oj)) & mask);
      }
      return out;
    }
    guard(Math.ceil(count * bits / 64));
    for (var i = 0; i < count; i++) {
      var bitStart = i * bits;
      var li = Math.floor(bitStart / 64);
      var off = bitStart % 64;
      var v = (BigInt.asUintN(64, big(longs[li])) >> BigInt(off)) & mask;
      if (off + bits > 64 && li + 1 < longs.length) {
        var n = 64 - off;                        
        var need = bits - n;                     
        var low = BigInt.asUintN(64, big(longs[li + 1])) & ((1n << BigInt(need)) - 1n);
        v |= low << BigInt(n);
      }
      out[i] = Number(v);
    }
    return out;
  }

   
  function decodeVarints(bytes, count) {
    var out = new Uint32Array(count);
    var i = 0, w = 0;
    while (i < bytes.length && w < count) {
      var v = 0, shift = 0, b;
      do {
        b = bytes[i] & 255;
        v |= (b & 127) << shift;
        shift += 7; i++;
      } while ((b & 128) !== 0 && i < bytes.length);
      out[w++] = v >>> 0;
    }
    return out;
  }

   
  function Model() {
    this.palette = [];
    this.pmap = Object.create(null);
    this.props = Object.create(null);
    this.vox = [];             
    this.name = '未命名投影';
    this.author = '';
    this.format = '';
    this.regions = 0;
    this.sourceMeta = null;
  }
  



  Model.prototype.pid = function (id, props) {
    


    if (Legacy && Legacy.normalize) {
      var lg = Legacy.normalize(id, props);
      id = lg.id;
      props = lg.props;
    }
    var base = normId(id);
    var key = base, ks = props ? Object.keys(props) : [];
    if (ks.length) {
      ks.sort();
      var parts = [];
      for (var j = 0; j < ks.length; j++) parts.push(ks[j] + '=' + props[ks[j]]);
      key = base + '[' + parts.join(',') + ']';
    }
    var i = this.pmap[key];
    if (i === undefined) {
      i = this.palette.length;
      this.pmap[key] = i;
      this.palette.push(key);
      if (ks.length) this.props[i] = props;
    }
    return i;
  };
  Model.prototype.add = function (x, y, z, id, props) {
    var pid = this.pid(id, props);
    var s = String(this.palette[pid] || ''), q = s.indexOf('[');
    if (AIR.has(q >= 0 ? s.substring(0, q) : s)) return;
    this.vox.push(x, y, z, pid);
  };
  Model.prototype.finish = function () {
    var n = this.vox.length / 4;
    if (n === 0) throw new Error('投影内没有可渲染的实心方块');
    var minx = Infinity, miny = Infinity, minz = Infinity;
    var maxx = -Infinity, maxy = -Infinity, maxz = -Infinity;
    for (var i = 0; i < this.vox.length; i += 4) {
      var x = this.vox[i], y = this.vox[i + 1], z = this.vox[i + 2];
      if (x < minx) minx = x; if (x > maxx) maxx = x;
      if (y < miny) miny = y; if (y > maxy) maxy = y;
      if (z < minz) minz = z; if (z > maxz) maxz = z;
    }
    var sx = maxx - minx + 1, sy = maxy - miny + 1, sz = maxz - minz + 1;
    var voxels = new Map();
    for (i = 0; i < this.vox.length; i += 4) {
      var xx = this.vox[i] - minx, yy = this.vox[i + 1] - miny, zz = this.vox[i + 2] - minz;
      var key = (yy * sz + zz) * sx + xx;
       
      voxels.set(key, this.vox[i + 3]);
    }
    var used = new Set(voxels.values());
     
    var usedBase = new Set(), self = this;
    used.forEach(function (p) {
      var s = String(self.palette[p] || ''), q = s.indexOf('[');
      usedBase.add(q >= 0 ? s.substring(0, q) : s);
    });
    return {
      name: this.name, author: this.author, format: this.format,
      size: [sx, sy, sz],
      origin: [minx, miny, minz],
      bounds: { min: [minx, miny, minz], max: [maxx, maxy, maxz] },
      palette: this.palette, props: this.props,
      voxels: voxels, count: voxels.size, blockTypeCount: usedBase.size,
      regions: this.regions, sourceMeta: this.sourceMeta
    };
  };

   
  function parseLitematic(root, filename) {
    var m = new Model();
    m.format = 'litematic';
    var meta = root.Metadata || Object.create(null);
    m.name = (typeof meta.Name === 'string' && meta.Name.trim() && meta.Name.trim() !== 'Unnamed') ? meta.Name : displayName(filename);
    if (typeof meta.Author === 'string') m.author = meta.Author;
    if (root.MinecraftDataVersion !== undefined) m.sourceMeta = { dataVersion: num(root.MinecraftDataVersion) };

    var regions = root.Regions;
    if (!regions || typeof regions !== 'object') throw new Error('Litematic 文件中没有找到 Regions');
    var names = Object.keys(regions);
    if (!names.length) throw new Error('Litematic 文件中没有找到任何区域');
    m.regions = names.length;

    names.forEach(function (rname) {
      var reg = regions[rname];
      if (!reg || typeof reg !== 'object') return;
      var size = reg.Size || {}, pos = reg.Position || {};
      var cx = num(size.x), cy = num(size.y), cz = num(size.z);
      var d = Math.abs(cx), b = Math.abs(cy), h = Math.abs(cz);
      if (d * b * h <= 0) return;
      var px = num(pos.x), py = num(pos.y), pz = num(pos.z);
       
      var ox = cx < 0 ? px + cx + 1 : px;
      var oy = cy < 0 ? py + cy + 1 : py;
      var oz = cz < 0 ? pz + cz + 1 : pz;

      var pal = reg.BlockStatePalette || [];
      var ids = new Array(pal.length), pp = new Array(pal.length);
      for (var i = 0; i < pal.length; i++) {
        var e = pal[i] || {};
        ids[i] = normId(e.Name);
        pp[i] = e.Properties && typeof e.Properties === 'object' ? e.Properties : null;
      }
      var bits = Math.max(2, Math.ceil(Math.log2(Math.max(1, pal.length))));
      var longs = reg.BlockStates || [];
      var volume = d * b * h;
      



      var needCross = Math.ceil(volume * bits / 64);
      var needNoCross = Math.ceil(volume / Math.floor(64 / bits));
      var noCross = longs.length > 0 && longs.length !== needCross && longs.length === needNoCross;
      var indices = unpackBlockStates(longs, bits, volume, noCross);

      for (var e2 = 0; e2 < volume; e2++) {
        var pi = indices[e2];
        if (pi >= ids.length) continue;
         
        var iy = Math.floor(e2 / (h * d));
        var iz = Math.floor((e2 % (h * d)) / d);
        var ix = e2 % d;
        m.add(ix + ox, iy + oy, iz + oz, ids[pi], pp[pi]);
      }
    });
    return m.finish();
  }

   
  function parseSchem(root, filename) {
    var m = new Model();
    m.format = 'schem';
    var k = root, nested = false;
    if (k.Schematic && typeof k.Schematic === 'object') { k = k.Schematic; nested = true; }
    var ver = k.Version !== undefined ? num(k.Version) : (nested ? 3 : 2);
    var B = num(k.Width), S = num(k.Height), L = num(k.Length);
    if (B <= 0 || S <= 0 || L <= 0) throw new Error('无效的 .schem 尺寸: ' + B + '×' + S + '×' + L);
    if (k.DataVersion !== undefined) m.sourceMeta = { dataVersion: num(k.DataVersion), spongeVersion: ver };

    m.name = displayName(filename);
    var md = k.Metadata;
    if (md && typeof md === 'object') {
      if (typeof md.Name === 'string' && md.Name.trim()) m.name = md.Name;
      if (typeof md.Author === 'string') m.author = md.Author;
    }

     
     
    var legacyBlocks = k.Blocks && (k.Blocks instanceof Uint8Array || Array.isArray(k.Blocks));
    if (!k.Palette && !(k.Blocks && k.Blocks.Palette) && legacyBlocks) {
      return parseLegacySchematic(k, filename, m);
    }

    var palObj = null, data = null;
    if (k.Blocks && typeof k.Blocks === 'object' && k.Blocks.Palette) {
      palObj = k.Blocks.Palette;
      data = k.Blocks.Data;
    } else if (k.Palette) {
      palObj = k.Palette;
      data = k.BlockData !== undefined ? k.BlockData : k.Data;
    }
    if (!palObj || !data) throw new Error('无法识别的 .schem 结构：找不到 Palette 或 BlockData');
    if (!(data instanceof Uint8Array)) data = new Uint8Array(data || []);

    var table = [];
    Object.keys(palObj).forEach(function (key) {
      var id = num(palObj[key], -1);
      if (id < 0) return;
      table[id] = { id: normId(key), props: parseProps(key) };
    });
    var indices = decodeVarints(data, B * S * L);
    for (var e = 0; e < indices.length; e++) {
      var ent = table[indices[e]];
      if (!ent) continue;
      var iy = Math.floor(e / (L * B));
      var iz = Math.floor((e % (L * B)) / B);
      var ix = e % B;
      m.add(ix, iy, iz, ent.id, ent.props);
    }
    m.regions = 1;
    return m.finish();
  }

   
  var LEGACY_IDS = {
    0:'air',1:'stone',2:'grass_block',3:'dirt',4:'cobblestone',5:'oak_planks',
    7:'bedrock',8:'water',9:'water',10:'lava',11:'lava',12:'sand',13:'gravel',
    14:'gold_ore',15:'iron_ore',16:'coal_ore',17:'oak_log',18:'oak_leaves',
    20:'glass',21:'lapis_ore',22:'lapis_block',24:'sandstone',35:'white_wool',
    41:'gold_block',42:'iron_block',43:'stone_slab',44:'stone_slab',45:'bricks',
    46:'tnt',47:'bookshelf',48:'mossy_cobblestone',49:'obsidian',50:'torch',
    54:'chest',56:'diamond_ore',57:'diamond_block',58:'crafting_table',
    61:'furnace',62:'furnace',65:'oak_door',67:'cobblestone_stairs',
    73:'redstone_ore',78:'snow',79:'ice',80:'snow_block',81:'cactus',
    82:'clay',85:'oak_fence',86:'pumpkin',87:'netherrack',88:'soul_sand',
    89:'glowstone',98:'stone_bricks',99:'brown_mushroom_block',
    100:'red_mushroom_block',101:'iron_bars',102:'glass_pane',103:'melon',
    110:'mycelium',111:'lily_pad',112:'nether_bricks',121:'end_stone'
  };
  function parseLegacySchematic(k, filename, m) {
    m.format = 'schematic';
    var B = num(k.Width), S = num(k.Height), L = num(k.Length);
    var blocks = new Uint8Array(k.Blocks || []);
    var data = k.Data instanceof Uint8Array ? k.Data : new Uint8Array(k.Data || []);
    var add = k.Add instanceof Uint8Array ? k.Add : null;
    for (var i = 0; i < blocks.length; i++) {
      var id = blocks[i] & 255;
      if (add) id |= ((add[Math.floor(i / 2)] >> ((i % 2) * 4)) & 15) << 8;
      var name = LEGACY_IDS[id] || ('unknown_' + id);
      if (AIR.has('minecraft:' + name)) continue;
      var iy = Math.floor(i / (L * B));
      var iz = Math.floor((i % (L * B)) / B);
      var ix = i % B;
      m.add(ix, iy, iz, 'minecraft:' + name, null);
    }
    m.regions = 1;
    return m.finish();
  }

   
  function parseStructure(root, filename) {
    var m = new Model();
    m.format = 'nbt';
    m.name = displayName(filename) || '结构文件';
    var pal = root.palette || [];
    var ids = pal.map(function (e) { return normId(e && e.Name); });
    var blocks = root.blocks || [];
    blocks.forEach(function (b) {
      var p = b.pos, st = num(b.state, 0);
      if (!p) return;
      var x = num(p[0]), y = num(p[1]), z = num(p[2]);
      m.add(x, y, z, ids[st] || 'minecraft:stone', null);
    });
    m.regions = 1;
    return m.finish();
  }

   
   
  function fromNBT(root, filename) {
    filename = filename || 'projection.litematic';
    



    if (root.Regions && typeof root.Regions === 'object' && Object.keys(root.Regions).length)
      return parseLitematic(root, filename);
    if (root.Schematic || root.Palette || root.BlockData ||
        (root.Blocks && typeof root.Blocks === 'object' && root.Blocks.Palette) ||
        (root.Blocks instanceof Uint8Array))
      return parseSchem(root, filename);
    if (root.palette && root.blocks) return parseStructure(root, filename);
    var ext = extOf(filename);
    if (ext === '.schem' || ext === '.schematic') return parseSchem(root, filename);
    if (ext === '.nbt') return parseStructure(root, filename);
    if (root.Regions) return parseLitematic(root, filename);
    throw new Error('无法识别的投影格式（支持 litematic / schem / schematic / nbt）');
  }

   
  async function parseFile(arrayBuffer, filename) {
    var u8 = new Uint8Array(arrayBuffer);
    var root = NBT.parse(await NBT.decompress(u8));
    return fromNBT(root, filename);
  }

  global.Projection = {
    parseFile: parseFile, fromNBT: fromNBT,
    unpackBlockStates: unpackBlockStates, decodeVarints: decodeVarints,
    normId: normId, AIR: AIR
  };
  if (typeof module === 'object' && module.exports) module.exports = global.Projection;
})(typeof globalThis !== 'undefined' ? globalThis : this);
