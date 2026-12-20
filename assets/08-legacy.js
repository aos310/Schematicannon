
















(function (global) {
  'use strict';

   
  var MAP = {
     
    grass: 'short_grass',
     
    grass_path: 'dirt_path',
     
    snow_layer: 'snow',
     
    sign: 'oak_sign', wall_sign: 'oak_wall_sign',
    standing_sign: 'oak_sign',
    bed: 'white_bed',
    door: 'oak_door', wooden_door: 'oak_door',
    trapdoor: 'oak_trapdoor', wooden_trapdoor: 'oak_trapdoor',
    fence_gate: 'oak_fence_gate',
    button: 'oak_button', wooden_button: 'oak_button',
    pressure_plate: 'oak_pressure_plate', wooden_pressure_plate: 'oak_pressure_plate',
    stone_pressure_plate: 'stone_pressure_plate',
    planks: 'oak_planks', wood: 'oak_planks',
    leaves: 'oak_leaves', leaves2: 'acacia_leaves',
    log: 'oak_log', log2: 'acacia_log',
    sapling: 'oak_sapling',
    wooden_slab: 'oak_slab', wood_slab: 'oak_slab',
    double_wooden_slab: 'oak_slab', double_stone_slab: 'smooth_stone_slab',
    stone_slab: 'smooth_stone_slab',
    stone_stairs: 'cobblestone_stairs',
     
    yellow_flower: 'dandelion', dandelion: 'dandelion',
    red_flower: 'poppy',
    double_plant: 'sunflower',
    deadbush: 'dead_bush', tallgrass: 'short_grass',
    reeds: 'sugar_cane', waterlily: 'lily_pad',
    nether_wart_block: 'nether_wart_block',
    melon_block: 'melon', lit_pumpkin: 'jack_o_lantern',
    noteblock: 'note_block', mob_spawner: 'spawner',
    web: 'cobweb', portal: 'nether_portal',
    skull: 'player_head',
    brick_block: 'bricks', nether_brick: 'nether_bricks',
    red_nether_brick: 'red_nether_bricks',
    hardened_clay: 'terracotta',
    stained_hardened_clay: 'white_terracotta',
    monster_egg: 'infested_stone',
    sponge: 'sponge',
     
    flowing_water: 'water', stationary_water: 'water',
    flowing_lava: 'lava', stationary_lava: 'lava',
     
    flowing_air: 'air',
     
    sculk_sensor: 'sculk_sensor',
    waxed_copper: 'waxed_copper_block',
    cut_copper: 'cut_copper',
    copper: 'copper_block',
     
    deepslate_stairs: 'deepslate_tile_stairs',
    deepslate_wall: 'deepslate_tile_wall',
     
    slab: 'smooth_stone_slab', stairs: 'oak_stairs',
    glass_pane: 'glass_pane',
    brown_mushroom_block: 'brown_mushroom_block'
  };

   
  var COLORS = ['white', 'orange', 'magenta', 'light_blue', 'yellow', 'lime',
    'pink', 'gray', 'light_gray', 'cyan', 'purple', 'blue', 'brown', 'green', 'red', 'black'];
  var COLOR_ALIAS = {
    silver: 'light_gray', lightgrey: 'light_gray', grey: 'gray',
    lightblue: 'light_blue', dark_green: 'green'
  };
  var WOODS = ['oak', 'spruce', 'birch', 'jungle', 'acacia', 'dark_oak',
    'crimson', 'warped', 'mangrove', 'cherry', 'bamboo', 'pale_oak'];
  var WOOD_ALIAS = { darkoak: 'dark_oak', pale_oak: 'pale_oak', dark: 'dark_oak' };

   
  var COLOR_BASE = {
    wool: '<c>_wool',
    concrete: '<c>_concrete',
    concrete_powder: '<c>_concrete_powder',
    stained_glass: '<c>_stained_glass',
    stained_glass_pane: '<c>_stained_glass_pane',
    carpet: '<c>_carpet',
    terracotta: '<c>_terracotta',
    stained_hardened_clay: '<c>_terracotta',
    glazed_terracotta: '<c>_glazed_terracotta',
    shulker_box: '<c>_shulker_box',
    bed: '<c>_bed',
    banner: '<c>_banner',
    wall_banner: '<c>_wall_banner',
    candle: '<c>_candle',
    candle_cake: '<c>_candle_cake',
    concrete_slab: '<c>_concrete_slab',
    concrete_stairs: '<c>_concrete_stairs',
    wool_slab: '<c>_wool_slab',
    wool_stairs: '<c>_wool_stairs'
  };

   
  var WOOD_BASE = {
    planks: '<w>_planks', wood: '<w>_planks',
    leaves: '<w>_leaves', leaves2: '<w>_leaves',
    log: '<w>_log', log2: '<w>_log',
    sapling: '<w>_sapling',
    wooden_slab: '<w>_slab', wood_slab: '<w>_slab',
    fence: '<w>_fence', fence_gate: '<w>_fence_gate',
    door: '<w>_door', trapdoor: '<w>_trapdoor',
    button: '<w>_button', pressure_plate: '<w>_pressure_plate',
    sign: '<w>_sign', wall_sign: '<w>_wall_sign',
    stairs: '<w>_stairs',
    boat: null
  };

  var DOUBLE_PLANT = {
    sunflower: 'sunflower', syringa: 'lilac', grass: 'tall_grass',
    fern: 'large_fern', rose: 'rose_bush', paeonia: 'peony',
    double_grass: 'tall_grass', double_fern: 'large_fern'
  };
  var RED_FLOWER = {
    poppy: 'poppy', blue_orchid: 'blue_orchid', allium: 'allium',
    azure_bluet: 'azure_bluet', red_tulip: 'red_tulip',
    orange_tulip: 'orange_tulip', white_tulip: 'white_tulip',
    pink_tulip: 'pink_tulip', oxeye_daisy: 'oxeye_daisy',
    cornflower: 'cornflower', lily_of_the_valley: 'lily_of_the_valley',
    wither_rose: 'wither_rose',
    '0': 'poppy', '1': 'blue_orchid', '2': 'allium', '3': 'azure_bluet',
    '4': 'red_tulip', '5': 'orange_tulip', '6': 'white_tulip',
    '7': 'pink_tulip', '8': 'oxeye_daisy'
  };
  var STONE_VARIANT = {
    granite: 'granite', smooth_granite: 'granite',
    diorite: 'diorite', smooth_diorite: 'diorite',
    andesite: 'andesite', smooth_andesite: 'andesite'
  };
  var DIRT_VARIANT = { coarse_dirt: 'coarse_dirt', podzol: 'podzol', dirt: 'dirt' };
  var SAND_VARIANT = { sand: 'sand', red_sand: 'red_sand' };
  var PRISMARINE_VARIANT = {
    prismarine: 'prismarine', rough: 'prismarine',
    prismarine_bricks: 'prismarine_bricks', bricks: 'prismarine_bricks',
    dark_prismarine: 'dark_prismarine', dark: 'dark_prismarine'
  };
  var QUARTZ_VARIANT = {
    default: 'quartz_block', quartz: 'quartz_block',
    chiseled: 'chiseled_quartz_block', lines_y: 'quartz_pillar',
    lines_x: 'quartz_pillar', lines_z: 'quartz_pillar'
  };
  var INFESTED = {
    stone: 'infested_stone', cobblestone: 'infested_cobblestone',
    stone_bricks: 'infested_stone_bricks', mossy_stone_bricks: 'infested_mossy_stone_bricks',
    cracked_stone_bricks: 'infested_cracked_stone_bricks',
    chiseled_stone_bricks: 'infested_chiseled_stone_bricks'
  };
  var FACING_NUM = { '0': 'down', '1': 'up', '2': 'north', '3': 'south', '4': 'west', '5': 'east' };
  var AXIS_NUM = { '0': 'y', '1': 'x', '2': 'z' };

  function low(v) { return String(v == null ? '' : v).trim().toLowerCase(); }
  function normColor(v) {
    var s = low(v);
    if (COLOR_ALIAS[s]) s = COLOR_ALIAS[s];
    if (/^\d+$/.test(s)) {
      var i = parseInt(s, 10);
      if (i >= 0 && i < COLORS.length) s = COLORS[i];
       
      else if (i < 16 && COLORS[15 - i]) s = COLORS[15 - i];
    }
    return COLORS.indexOf(s) >= 0 ? s : '';
  }
  function normWood(v) {
    var s = low(v).replace(/^minecraft:/, '');
    if (WOOD_ALIAS[s]) s = WOOD_ALIAS[s];
     
    s = s.replace(/_(log|leaves|planks|sapling|wood)$/, '');
    return WOODS.indexOf(s) >= 0 ? s : '';
  }

   
  var PROP_ALIAS = {
     
    half: function (v) {
      var s = low(v);
      if (s === 'upper' || s === 'up') return 'top';
      if (s === 'lower' || s === 'down') return 'bottom';
      return s;
    },
    facing: function (v) { var s = low(v); return FACING_NUM[s] || s; },
    axis: function (v) { var s = low(v); return AXIS_NUM[s] || s; },
     
    type: function (v) {
      var s = low(v);
      if (s === 'double') return 'bottom';
      return s;
    },
     
    rotation: function (v) { return low(v); },
    layers: function (v) { return low(v); },
    level: function (v) { return low(v); },
    age: function (v) { return low(v); },
    bites: function (v) { return low(v); },
    power: function (v) { return low(v); },
    delay: function (v) { return low(v); },
    moisture: function (v) { return low(v); },
    eggs: function (v) { return low(v); },
    pickles: function (v) { return low(v); },
    candles: function (v) { return low(v); },
    charges: function (v) { return low(v); },
    distance: function (v) { return low(v); }
  };
   
  var CONSUMED = { color: 1, variant: 1, wood_type: 1, type: 0 };

  function cleanProps(props) {
    var out = Object.create(null), k;
    if (!props) return out;
    for (k in props) {
      if (!Object.prototype.hasOwnProperty.call(props, k)) continue;
      var key = low(k), v = props[k];
      if (v == null) continue;
       
      if (typeof v === 'boolean') v = v ? 'true' : 'false';
      else if (typeof v === 'bigint' || typeof v === 'number') v = String(v);
      else if (typeof v === 'object' && typeof v.toString === 'function') v = v.toString();
      var s = low(v);
      if (PROP_ALIAS[key]) s = PROP_ALIAS[key](s);
      out[key] = s;
    }
    return out;
  }

   
  function normalize(id, props) {
    var raw = String(id == null ? 'minecraft:air' : id).trim();
     
    var ns = '', name = raw, c = raw.indexOf(':');
    if (c >= 0) { ns = raw.substring(0, c).toLowerCase(); name = raw.substring(c + 1); }
     
    var br = name.indexOf('[');
    if (br >= 0) name = name.substring(0, br);
    if (name.indexOf('/') >= 0) name = name.split('/').pop();    
    name = name.toLowerCase();

    var p = cleanProps(props);
    var out = name;

     
    var vanilla = (ns === '' || ns === 'minecraft');

     
    if (vanilla) {
      var col = normColor(p.color || p.colour || '');
      var variant = low(p.variant || p.wood_type || '');
      var typ = low(p.type || '');

       
      if (name === 'double_plant' || name === 'double_plant_lower') {
        out = DOUBLE_PLANT[variant] || DOUBLE_PLANT[typ] || 'sunflower';
        delete p.variant; delete p.wood_type;
        if (p.half === 'upper') p.half = 'top';
      } else if (name === 'red_flower') {
        out = RED_FLOWER[typ] || RED_FLOWER[variant] || 'poppy';
        delete p.type; delete p.variant; delete p.wood_type;
      } else if (name === 'stone' && STONE_VARIANT[variant]) {
        out = STONE_VARIANT[variant]; delete p.variant;
      } else if (name === 'dirt' && DIRT_VARIANT[variant]) {
        out = DIRT_VARIANT[variant]; delete p.variant;
      } else if (name === 'sand' && SAND_VARIANT[variant]) {
        out = SAND_VARIANT[variant]; delete p.variant;
      } else if (name === 'prismarine' && PRISMARINE_VARIANT[variant]) {
        out = PRISMARINE_VARIANT[variant]; delete p.variant;
      } else if (name === 'quartz_block' && QUARTZ_VARIANT[variant]) {
        out = QUARTZ_VARIANT[variant]; delete p.variant;
      } else if (name === 'monster_egg' && INFESTED[variant]) {
        out = INFESTED[variant]; delete p.variant;
      } else if (name === 'log' && variant && variant.indexOf('axis') < 0 && normWood(variant)) {
        out = normWood(variant) + '_log'; delete p.variant;
      } else if (name === 'log2' && normWood(variant)) {
        out = normWood(variant) + '_log'; delete p.variant;
      } else if (name === 'leaves2' && normWood(variant)) {
        out = normWood(variant) + '_leaves'; delete p.variant;
      } else if (COLOR_BASE[name] && col) {
        out = COLOR_BASE[name].replace('<c>', col);
        delete p.color; delete p.colour;
        delete p.variant;
      } else if (WOOD_BASE[name] && normWood(variant)) {
        out = WOOD_BASE[name].replace('<w>', normWood(variant));
        delete p.variant; delete p.wood_type;
      } else if (COLOR_BASE[name]) {
         
        out = COLOR_BASE[name].replace('<c>', 'white');
      } else if (MAP[name]) {
        out = MAP[name];
      }
    }

     
    if (vanilla && out === name && MAP[name]) out = MAP[name];

     
    delete p.variant; delete p.wood_type; delete p.colour;
     
    if (/^(red_flower|double_plant|stained_glass|wool|concrete|concrete_powder|terracotta|carpet|bed|banner|shulker_box|candle)$/.test(name)) {
      delete p.type; delete p.color;
    }

     
    var full = vanilla ? out : (ns ? ns + ':' + out : out);
    return { id: full, props: p, changed: full !== raw || Object.keys(p).length > 0 };
  }

   
  function id(id) { return normalize(id, null).id; }
  function props(id, props) { return normalize(id, props).props; }

  var api = {
    normalize: normalize, id: id, props: props,
    MAP: MAP, COLORS: COLORS, WOODS: WOODS,
    count: Object.keys(MAP).length + Object.keys(COLOR_BASE).length + Object.keys(WOOD_BASE).length
  };
  global.Legacy = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));
