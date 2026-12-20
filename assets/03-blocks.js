






(function (global) {
  'use strict';

   
  var C = {
    stone:0x7d7d7d, granite:0x956551, diorite:0xb5b5b2, andesite:0x888888,
    deepslate:0x4a4b50, tuff:0x6b6b63, cobblestone:0x707070, mossy_cobblestone:0x5f6f52,
    stone_bricks:0x7a7a7a, mossy_stone_bricks:0x64705a, cracked_stone_bricks:0x6f6f6f,
    chiseled_stone_bricks:0x7b7b7b, smooth_stone:0xa8a8a8, polished_andesite:0x848484,
    polished_granite:0x9b6b56, polished_diorite:0xc1c1be, bricks:0x965c4b,
    dirt:0x866043, coarse_dirt:0x774a2f, grass_block:0x67a83a, podzol:0x5c3a1a,
    mycelium:0x6f6265, farmland:0x5b3a1f, clay:0x9aa4ad, gravel:0x88807a,
    sand:0xdbcf9a, sandstone:0xd8c98c, red_sand:0xb9642b, red_sandstone:0xb4653a,
    snow_block:0xf2fbfb, snow:0xf2fbfb, ice:0x9fc8f5, packed_ice:0x84b4ea,
    blue_ice:0x69a7e0, water:0x2b6fd6, bubble_column:0x3a7fe0,
    lava:0xe05a12, obsidian:0x16101f, crying_obsidian:0x2b1b46,
    bedrock:0x333333, netherrack:0x6d3535, soul_sand:0x4a3a2e, soul_soil:0x49382c,
    magma_block:0x9c3a10, glowstone:0xe8c46a, shroomlight:0xf5a93c,
    nether_bricks:0x39252b, red_nether_bricks:0x4a1f22, crimson_nylium:0x7a2f3a,
    warped_nylium:0x2c7a72, basalt:0x4d4d55, blackstone:0x2b2730,
    end_stone:0xd6d9a0, purpur_block:0xb285b8, chorus_plant:0x8c638c,
    oak_log:0x6b4f2a, spruce_log:0x3e2c19, birch_log:0xd8ceb0, jungle_log:0x5d4527,
    acacia_log:0x6b4936, dark_oak_log:0x33241a, mangrove_log:0x5c3a2e,
    cherry_log:0x9c5b6b, crimson_stem:0x6b3048, warped_stem:0x2f6a6a,
    oak_planks:0xb4905a, spruce_planks:0x8a6238, birch_planks:0xd7c48c,
    jungle_planks:0xa87a4a, acacia_planks:0xba663c, dark_oak_planks:0x4d3018,
    mangrove_planks:0x7a3f34, cherry_planks:0xd69a92, bamboo_planks:0xc4b06a,
    oak_leaves:0x3f8f2f, spruce_leaves:0x2f5c39, birch_leaves:0x6aa84f,
    jungle_leaves:0x3f8f2f, acacia_leaves:0x5c8a35, dark_oak_leaves:0x2d5a25,
    mangrove_leaves:0x4b8a3a, cherry_leaves:0xe59bb0, azalea_leaves:0x4f8a3c,
    flowering_azalea_leaves:0x8a6aa8, glass:0xc7e6f0,
    white_stained_glass:0xe8f0f0, orange_stained_glass:0xd98a3c,
    light_blue_stained_glass:0x78b8d8, yellow_stained_glass:0xe4cf4a,
    lime_stained_glass:0x74c43c, pink_stained_glass:0xe08fae,
    gray_stained_glass:0x6f6f6f, light_gray_stained_glass:0xa9a9a9,
    cyan_stained_glass:0x3fa6a0, purple_stained_glass:0x8b4fbf,
    blue_stained_glass:0x3b4fb0, brown_stained_glass:0x6b4326,
    green_stained_glass:0x3f7a35, red_stained_glass:0xb63b32,
    black_stained_glass:0x272727, tinted_glass:0x3a4a48,
    white_wool:0xe9ecec, orange_wool:0xf08a2e, magenta_wool:0xc154a8,
    light_blue_wool:0x64a9d8, yellow_wool:0xf3ce3d, lime_wool:0x6fc43a,
    pink_wool:0xe68fae, gray_wool:0x474b4b, light_gray_wool:0x9d9d97,
    cyan_wool:0x3b8f96, purple_wool:0x7b3fb0, blue_wool:0x3a44a8,
    brown_wool:0x6b4326, green_wool:0x3f7a35, red_wool:0xa6332c,
    black_wool:0x1d1d21, terracotta:0x9a5c43,
    white_concrete:0xe4e7e7, orange_concrete:0xe06a1a, magenta_concrete:0xa63c9a,
    light_blue_concrete:0x3b8fc4, yellow_concrete:0xe8b92c, lime_concrete:0x59b52c,
    pink_concrete:0xd96a95, gray_concrete:0x414747, light_gray_concrete:0x8c8c8c,
    cyan_concrete:0x237d86, purple_concrete:0x6b2f9e, blue_concrete:0x2e3596,
    brown_concrete:0x5d3822, green_concrete:0x3a6b28, red_concrete:0x8f2723,
    black_concrete:0x14161a,
    white_concrete_powder:0xeceeee, orange_concrete_powder:0xe89a55,
    light_blue_concrete_powder:0x8bbfe0, yellow_concrete_powder:0xf0d477,
    coal_ore:0x3a3a3a, iron_ore:0xa88a6a, gold_ore:0xd0a63a, diamond_ore:0x4fd6cf,
    redstone_ore:0xb3352e, emerald_ore:0x3fbf6a, lapis_ore:0x2f5396,
    copper_ore:0xb8734a, nether_gold_ore:0xdba63a, nether_quartz_ore:0xd8c8b8,
    ancient_debris:0x6b4b3a, coal_block:0x1c1c1c, iron_block:0xd8d8d8,
    gold_block:0xe8c04a, diamond_block:0x5ce0d5, emerald_block:0x3fd06f,
    redstone_block:0xc03228, lapis_block:0x2a4a9c, copper_block:0xc17a52,
    netherite_block:0x443a3c, quartz_block:0xe8e4dc,
    sea_lantern:0xc8e6e0, lantern:0xe8c46a, soul_lantern:0x5aa8c4,
    torch:0xe8c46a, soul_torch:0x5ac0d8, campfire:0xc9762e,
    beacon:0x8ce0dc, end_portal_frame:0x3f7a62, spawner:0x2f4a48,
    chest:0x9a7038, trapped_chest:0x9a7038, ender_chest:0x2f4a48,
    barrel:0x8a6036, crafting_table:0x8a6036, furnace:0x6a6a6a,
    blast_furnace:0x6a6a6a, smoker:0x6a6a6a, smithing_table:0x4a4a52,
    anvil:0x4a4a52, grindstone:0x5a5a5a, lectern:0x8a6036,
    bookshelf:0x8a6036, chiseled_bookshelf:0x8a6036,
    ladder:0xb4905a, oak_door:0xa8804a, iron_door:0xb0b4b8,
    oak_trapdoor:0xa8804a, iron_trapdoor:0xb0b4b8,
    oak_fence:0xb4905a, spruce_fence:0x8a6238, birch_fence:0xd7c48c,
    dark_oak_fence:0x4d3018, nether_brick_fence:0x39252b,
    cobblestone_wall:0x707070, mossy_cobblestone_wall:0x5f6f52,
    stone_slab:0x8a8a8a, oak_slab:0xb4905a, stone_stairs:0x808080,
    oak_stairs:0xb4905a, cobblestone_stairs:0x707070,
    cobweb:0xe0e4e4, vine:0x3f8f2f, glow_lichen:0x7fa86a,
    grass:0x4f9a35, fern:0x4f9a35, dead_bush:0x7a5a30,
    dandelion:0xe8d23c, poppy:0xc93a32, blue_orchid:0x4a90c0,
    allium:0xb06ac0, azure_bluet:0xd8e0d8, red_tulip:0xc93a32,
    orange_tulip:0xe08a3c, white_tulip:0xe8ecec, pink_tulip:0xe0a0b0,
    oxeye_daisy:0xe8e8d8, cornflower:0x3f6ac0, lily_of_the_valley:0xe8ecec,
    sunflower:0xe8c83c, lilac:0xb080c0, rose_bush:0xc03a32, peony:0xe08aa8,
    bamboo:0x7fa84a, cactus:0x3f7a35, sugar_cane:0x7fb84a,
    pumpkin:0xd08020, carved_pumpkin:0xd08020, jack_o_lantern:0xe8a030,
    melon:0x6fa83a, hay_block:0xc9a83a, slime_block:0x6fc44a,
    honey_block:0xe0a83a, honeycomb_block:0xd8a030, sponge:0xd8d05a,
    wet_sponge:0x9ac04a, bone_block:0xe0dcc8, amethyst_block:0x9a6ac0,
    calcite:0xd8d8d0, dripstone_block:0x7a6050, moss_block:0x4f7a35,
    azalea:0x4f8a3c, flowering_azalea:0x8a6aa8, rooted_dirt:0x6b4a2f,
    mud:0x5c4a3a, packed_mud:0x6b543f, mud_bricks:0x7a6048,
    scaffolding:0xd8c23a, candle:0xe8dca8, white_candle:0xe8ecec,
    redstone_wire:0xc03228, redstone_torch:0xc03228, repeater:0xb0b4b8,
    comparator:0xb0b4b8, piston:0x8a8a8a, sticky_piston:0x8a8a8a,
    observer:0x6a6a6a, dispenser:0x6a6a6a, dropper:0x6a6a6a,
    hopper:0x4a4a4a, rail:0x8a7a5a, powered_rail:0xc8a03a,
    activator_rail:0xa85a3a, detector_rail:0x8a7a5a,
    command_block:0xa06a4a, structure_block:0x5a5a68, jigsaw:0x6a5a8a,
    light:0xffffff, barrier:0xff3b30, structure_void:0x2b2b2b,
    air:0x000000, cave_air:0x000000, void_air:0x000000,
    mud_brick_slab:0x7a6048, cut_copper:0xc17a52, waxed_copper:0xc17a52,
    oxidized_copper:0x3f9a86, weathered_copper:0x5a8a72, exposed_copper:0x9a7a62,
    mud_brick_stairs:0x7a6048, polished_blackstone:0x2f2a33,
    gilded_blackstone:0x4a3a2c, crying_obsidian_alt:0x2b1b46,
    respawn_anchor:0x5a3a8a, lodestone:0x8a8a94, crying:0x2b1b46,
    budding_amethyst:0x8a5ab0, large_amethyst_bud:0xa878c8,
    amethyst_cluster:0xb088d0, pointed_dripstone:0x7a6050,
    sculk:0x183a3c, sculk_catalyst:0x2a5a5c, sculk_shrieker:0x2a5a5c,
    sculk_sensor:0x2a5a5c, deepslate_tiles:0x3f4045,
    cherry_sapling:0xe59bb0, mangrove_propagule:0x4b8a3a,
    torchflower:0xe8b03c, pitcher_plant:0x3f8a6a, sniffer_egg:0x8a6a4a,
    suspicious_sand:0xcdbf90, suspicious_gravel:0x88807a,
    decorated_pot:0x9a5c43, bamboo_block:0xc4b06a, stripped_bamboo_block:0xd8ca8a,
    chiseled_tuff:0x6b6b63, tuff_bricks:0x6b6b63
  };

   
  var DYE = {
    white:0xe4e7e7, orange:0xe06a1a, magenta:0xa63c9a, light_blue:0x3b8fc4,
    yellow:0xe8b92c, lime:0x59b52c, pink:0xd96a95, gray:0x414747,
    light_gray:0x8c8c8c, cyan:0x237d86, purple:0x6b2f9e, blue:0x2e3596,
    brown:0x5d3822, green:0x3a6b28, red:0x8f2723, black:0x14161a
  };
  var BASE = {
    terracotta:0x9a5c43, glazed_terracotta:0xa06a4a, concrete:0x8f8f8f,
    concrete_powder:0xa0a0a0, wool:0xdcdcdc, stained_glass:0xb9d8e0,
    carpet:0xc8c8c8, candle:0xe8dca8, bed:0xc8c8c8, banner:0xc8c8c8,
    shulker_box:0x8a5a9a, coral_block:0xd06a6a, leaves:0x3f8f2f,
    planks:0xb4905a, log:0x6b4f2a, wood:0x6b4f2a, hyphae:0x6b4f2a,
    slab:0x8a8a8a, stairs:0x8a8a8a, wall:0x808080, fence:0xb4905a,
    fence_gate:0xb4905a, door:0xa8804a, trapdoor:0xa8804a,
    button:0xa0a0a0, pressure_plate:0xa0a0a0, ore:0x8a8a8a,
    block:0xa0a0a0, bricks:0x965c4b, sandstone:0xd8c98c,
    copper:0xc17a52, deepslate:0x4a4b50, tuff:0x6b6b63
  };

  function hash32(s) {
    var h = 2166136261 >>> 0;
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
    return h >>> 0;
  }

   
  function colorOf(blockId) {
    var id = String(blockId || '').toLowerCase();
    var name = id.indexOf(':') >= 0 ? id.substring(id.indexOf(':') + 1) : id;
    var hex = C[name];
    if (hex !== undefined) return [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255];

     
    for (var d in DYE) {
      if (name.indexOf(d) === 0) {
        var rest = name.substring(d.length).replace(/^_/, '');
        var b = BASE[rest];
        if (b !== undefined) {
          var dc = DYE[d];
           
          return [
            Math.round((((dc >> 16) & 255) * 0.72 + (((b >> 16) & 255)) * 0.28)),
            Math.round((((dc >> 8) & 255) * 0.72 + (((b >> 8) & 255)) * 0.28)),
            Math.round(((dc & 255) * 0.72 + ((b & 255)) * 0.28))
          ];
        }
      }
    }
     
    for (var k in BASE) {
      if (name.indexOf(k) >= 0) {
        var b2 = BASE[k];
        return [(b2 >> 16) & 255, (b2 >> 8) & 255, b2 & 255];
      }
    }
     
    var h = hash32(id);
    var hue = (h % 360) / 360;
    var sat = 0.34 + ((h >>> 9) % 22) / 100;
    var lit = 0.50 + ((h >>> 17) % 20) / 100;
    return hsl2rgb(hue, sat, lit);
  }

  function hsl2rgb(h, s, l) {
    function f(n) {
      var k = (n + h * 12) % 12;
      var a = s * Math.min(l, 1 - l);
      return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))));
    }
    return [f(0), f(8), f(4)];
  }

   
  function paletteColors(palette) {
    var out = new Uint8Array(palette.length * 3);
    for (var i = 0; i < palette.length; i++) {
      var c = colorOf(palette[i]);
      out[i * 3] = c[0]; out[i * 3 + 1] = c[1]; out[i * 3 + 2] = c[2];
    }
    return out;
  }

  global.Blocks = { colorOf: colorOf, paletteColors: paletteColors, TABLE: C };
  if (typeof module === 'object' && module.exports) module.exports = global.Blocks;
})(typeof globalThis !== 'undefined' ? globalThis : this);
