








(function (global) {
  'use strict';

  var GROUND = 64;    

  function generate(world, opt) {
    opt = opt || {};
    var sx = world.sx, sy = world.sy, sz = world.sz;
    var sea = -1;                  
    var P = {};
    function pid(state) {
      if (!P[state]) P[state] = world.internState(state);
      return P[state];
    }
    var AIR = 0;
    var STONE = pid('minecraft:stone');
    var DIRT = pid('minecraft:dirt');
    var GRASS = pid('minecraft:grass_block[snowy=false]');
    var BEDROCK = pid('minecraft:bedrock');

    var heights = new Int16Array(sx * sz);
    var x, z, y, col;

    

    world.vox.fill(AIR, GROUND * sx * sz);

     
    for (z = 0; z < sz; z++) {
      for (x = 0; x < sx; x++) {
        col = z * sx + x;
        heights[col] = GROUND;
        world.vox[col] = BEDROCK;                                     
        for (y = 1; y < GROUND - 5; y++) world.vox[(y * sz + z) * sx + x] = STONE;
        for (; y < GROUND - 1; y++)        world.vox[(y * sz + z) * sx + x] = DIRT;
        world.vox[((GROUND - 1) * sz + z) * sx + x] = GRASS;           
      }
    }

    world.changed = true;
    return { ground: GROUND, sea: sea, heights: heights };
  }

  global.LiteWorldGen = { generate: generate, GROUND: GROUND };
})(typeof globalThis !== 'undefined' ? globalThis : this);
