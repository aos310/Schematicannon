

















(function (global) {
  'use strict';

  var W = 0.3;           
  var H = 1.8;
  var EYE = 1.62;
  var WALK = 4.317, SPRINT = 5.612, SNEAK = 1.31, FLY = 10.89, FLY_V = 7.5;
  var GRAV = 32, JUMP = 8.95, TERM = 60;    
  var STEP = 0.6;        

  




  var FRICTION = 12.0;     
  var ACCEL = 6.5;         
  var AIR_ACCEL = 1.3;     
  var FLY_ACCEL = 7.0;     
  var FLY_FRICTION = 3.2;  
  var STOP_SPEED = 0.55;

  var st = {
    on: false,
    fly: true,
    feet: [0, 0, 0],
    vel: [0, 0, 0],
    onGround: false,
    inWater: false,
    sprint: false,
    sneak: false,
    model: null,
    R: null,
    spawn: [0, 0, 0],
    walkDist: 0,
    stepT: 0,
    lastBob: 0,
    airCap: 0
  };

  var PASSABLE = {
    'minecraft:air': 1, 'minecraft:cave_air': 1, 'minecraft:void_air': 1,
    'minecraft:water': 1, 'minecraft:flowing_water': 1, 'minecraft:lava': 1,
    'minecraft:flowing_lava': 1, 'minecraft:short_grass': 1, 'minecraft:grass': 1,
    'minecraft:tall_grass': 1, 'minecraft:fern': 1, 'minecraft:large_fern': 1,
    'minecraft:dead_bush': 1, 'minecraft:torch': 1, 'minecraft:wall_torch': 1,
    'minecraft:soul_torch': 1, 'minecraft:soul_wall_torch': 1,
    'minecraft:redstone_torch': 1, 'minecraft:redstone_wall_torch': 1,
    'minecraft:redstone_wire': 1, 'minecraft:tripwire': 1, 'minecraft:rail': 1,
    'minecraft:powered_rail': 1, 'minecraft:activator_rail': 1,
    'minecraft:detector_rail': 1, 'minecraft:vine': 1, 'minecraft:glow_lichen': 1,
    'minecraft:sculk_vein': 1, 'minecraft:ladder': 1, 'minecraft:snow': 1,
    'minecraft:fire': 1, 'minecraft:soul_fire': 1, 'minecraft:structure_void': 1,
    'minecraft:barrier': 1, 'minecraft:light': 1, 'minecraft:seagrass': 1,
    'minecraft:tall_seagrass': 1, 'minecraft:kelp': 1, 'minecraft:kelp_plant': 1,
    'minecraft:sugar_cane': 1, 'minecraft:nether_sprouts': 1,
    'minecraft:warped_roots': 1, 'minecraft:crimson_roots': 1,
    'minecraft:hanging_roots': 1, 'minecraft:big_dripleaf_stem': 1,
    'minecraft:cave_vines': 1, 'minecraft:cave_vines_plant': 1,
    'minecraft:weeping_vines': 1, 'minecraft:weeping_vines_plant': 1,
    'minecraft:twisting_vines': 1, 'minecraft:twisting_vines_plant': 1,
    'minecraft:glow_berries': 1, 'minecraft:sweet_berry_bush': 1,
    'minecraft:lightning_rod': 1, 'minecraft:flower_pot': 1,
    'minecraft:cocoa': 1, 'minecraft:nether_wart': 1, 'minecraft:wheat': 1,
    'minecraft:carrots': 1, 'minecraft:potatoes': 1, 'minecraft:beetroots': 1,
    'minecraft:pumpkin_stem': 1, 'minecraft:melon_stem': 1,
    'minecraft:attached_pumpkin_stem': 1, 'minecraft:attached_melon_stem': 1,
    'minecraft:torchflower_crop': 1, 'minecraft:pitcher_crop': 1
  };

  function $(id) { return document.getElementById(id); }
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function M() { return st.model; }

   
  function keyAt(x, y, z) {
    var m = M(); if (!m) return -1;
    var s = m.size;
    if (x < 0 || y < 0 || z < 0 || x >= s[0] || y >= s[1] || z >= s[2]) return -1;
    var V = st.R && st.R._vox;
    var k = (y * s[2] + z) * s[0] + x;
    if (V) { var v = V[k]; return v ? v - 1 : -1; }
    var p = m.voxels.get(k);
    return p === undefined ? -1 : p;
  }

  function fluidAt(x, y, z) {
    var pid = keyAt(x, y, z);
    if (pid < 0) return 0;
    var m = M();
    var id = String(m.palette[pid] || '');
    if (/water/.test(id)) return 1;
    if (/lava/.test(id)) return 2;
    return 0;
  }

  var boxCache = {};       
  function boxesOf(pid) {
    if (boxCache.hasOwnProperty(pid)) return boxCache[pid];
    var R = st.R, out = null;
    var els = R && R.geoms ? R.geoms[pid] : null;
    if (els && els.length) {
      out = [];
      for (var i = 0; i < els.length; i++) {
        var e = els[i];
        if (!e) continue;
        var x0 = e[0] / 16, y0 = e[1] / 16, z0 = e[2] / 16;
        var x1 = e[3] / 16, y1 = e[4] / 16, z1 = e[5] / 16;
        var vx = x1 - x0, vy = y1 - y0, vz = z1 - z0;
        

        if (vx * vy * vz < 0.004) continue;
        out.push([x0, y0, z0, x1, y1, z1]);
      }
      if (!out.length) out = null;
    }
    boxCache[pid] = out;
    return out;
  }

  function isSolidAt(x, y, z) {
    var pid = keyAt(x, y, z);
    if (pid < 0) return false;
    var m = M();
    var id = String(m.palette[pid] || '');
    if (PASSABLE[id]) return false;
    return !!boxesOf(pid);
  }

   
  function collides(px, py, pz) {
    var x0 = px - W, x1 = px + W, y0 = py, y1 = py + H, z0 = pz - W, z1 = pz + W;
    var ix0 = Math.floor(x0), ix1 = Math.floor(x1 - 1e-7);
    var iy0 = Math.floor(y0), iy1 = Math.floor(y1 - 1e-7);
    var iz0 = Math.floor(z0), iz1 = Math.floor(z1 - 1e-7);
    for (var y = iy0; y <= iy1; y++) {
      for (var z = iz0; z <= iz1; z++) {
        for (var x = ix0; x <= ix1; x++) {
          var pid = keyAt(x, y, z);
          if (pid < 0) continue;
          var m = M();
          if (PASSABLE[String(m.palette[pid] || '')]) continue;
          var boxes = boxesOf(pid);
          if (!boxes) continue;
          for (var i = 0; i < boxes.length; i++) {
            var b = boxes[i];
            if (x1 <= x + b[0] + 1e-6 || x0 >= x + b[3] - 1e-6) continue;
            if (y1 <= y + b[1] + 1e-6 || y0 >= y + b[4] - 1e-6) continue;
            if (z1 <= z + b[2] + 1e-6 || z0 >= z + b[5] - 1e-6) continue;
            return b;
          }
        }
      }
    }
    return null;
  }

   
  function findSpawn() {
    var m = M(); if (!m) return [0, 2, 0];
    var sx = m.size[0], sy = m.size[1], sz = m.size[2];
    var cx = Math.floor(sx / 2), cz = Math.floor(sz / 2);
    for (var y = sy - 1; y >= 0; y--) {
      if (isSolidAt(cx, y, cz)) return [cx + 0.5, y + 1.02, cz + 0.5];
    }
     
    for (var r = 1; r < Math.max(sx, sz); r++) {
      for (var dx = -r; dx <= r; dx++) {
        for (var dz = -r; dz <= r; dz++) {
          if (Math.abs(dx) !== r && Math.abs(dz) !== r) continue;
          var x = cx + dx, z = cz + dz;
          if (x < 0 || z < 0 || x >= sx || z >= sz) continue;
          for (var y2 = sy - 1; y2 >= 0; y2--) {
            if (isSolidAt(x, y2, z)) return [x + 0.5, y2 + 1.02, z + 0.5];
          }
        }
      }
    }
    return [sx / 2, sy + 2, sz / 2];
  }

   
  function activate(model, renderer, opts) {
    st.model = model;
    st.R = renderer;
    boxCache = {};
    st.on = true;
    st.fly = true;                     
    st.vel = [0, 0, 0];
    st.onGround = false;
    st.walkDist = 0;
    var f = global.LiteFreecam && LiteFreecam.state ? LiteFreecam.state() : null;
    if (opts && opts.pos) {
      st.feet = opts.pos.slice();
      st.fly = !!opts.fly;
      st.spawn = opts.spawn ? opts.spawn.slice() : st.feet.slice();
    } else if (f && f.on) {
       
      st.feet = toLocal(f.pos[0], f.pos[1] - EYE, f.pos[2]);
      st.spawn = findSpawn();
       
      var m0 = M(), sz0 = m0 ? m0.size : [0, 0, 0];
      var out = st.feet[0] < 0 || st.feet[2] < 0 ||
                st.feet[0] > sz0[0] || st.feet[1] > sz0[1] || st.feet[2] > sz0[2];
      if (out || collides(st.feet[0], st.feet[1], st.feet[2])) {
        st.feet = st.spawn.slice();
        st.fly = true;
      }
    } else {
      st.spawn = findSpawn();
      st.feet = st.spawn.slice();
      st.fly = true;
    }
    syncCam(true);
  }

  function deactivate() {
    st.on = false;
    st.vel = [0, 0, 0];
    boxCache = {};
  }

  function respawn() {
    st.feet = st.spawn.slice();
    st.vel = [0, 0, 0];
    st.fly = true;
    syncCam(true);
  }

  function toggleFly() {
    st.fly = !st.fly;
    st.vel[1] = 0;
    if (global.LiteInv && LiteInv.zh) {   }
    if (global.MCApp && MCApp.toast) {
      MCApp.toast(st.fly ? '飞行模式开启（双击空格关闭）' : '飞行模式关闭', 'ok');
    }
    return st.fly;
  }

   
   
  function toWorld(x, y, z) {
    var r = st.R;
    if (r && r.localToWorld) return r.localToWorld(x, y, z);
    return [x, y, z];
  }
  function toLocal(x, y, z) {
    var r = st.R;
    if (r && r.worldToLocal) return r.worldToLocal(x, y, z);
    return [x, y, z];
  }

  function syncCam(draw) {
    var f = global.LiteFreecam;
    if (!f) return;
    var w = toWorld(st.feet[0], st.feet[1], st.feet[2]);
    var eye = [w[0], w[1] + EYE, w[2]];
    if (f.setPosNoDraw) f.setPosNoDraw(eye[0], eye[1], eye[2], draw);
    else if (f.teleport) f.teleport(eye[0], eye[1], eye[2]);
  }

   
  function tryMove(dx, dy, dz) {
    var p = st.feet, hit = null;
    if (dx) {
      var nx = p[0] + dx;
      if (!collides(nx, p[1], p[2])) p[0] = nx;
      else hit = 'x';
    }
    if (dz) {
      var nz = p[2] + dz;
      if (!collides(p[0], p[1], nz)) p[2] = nz;
      else hit = hit || 'z';
    }
    if (dy) {
      var ny = p[1] + dy;
      if (!collides(p[0], ny, p[2])) { p[1] = ny; st.onGround = false; }
      else {
        if (dy < 0) st.onGround = true;
        st.vel[1] = 0;
      }
    }
    return hit;
  }

   
  function stepUp(dx, dz) {
    if (!st.onGround) return false;
    var p = st.feet;
    for (var h = 0.55; h <= STEP + 0.01; h += 0.05) {
      var ny = p[1] + h;
      if (collides(p[0], ny, p[2])) return false;
      if (!collides(p[0] + dx, ny, p[2] + dz)) {
        p[1] = ny;
        p[0] += dx; p[2] += dz;
        return true;
      }
    }
    return false;
  }

  

  function moveVert(dy) {
    var p = st.feet;
    if (!dy) return;
    var steps = Math.max(1, Math.ceil(Math.abs(dy) / 0.18));
    var s2 = dy / steps;
    for (var i = 0; i < steps; i++) {
      var ny = p[1] + s2;
      if (!collides(p[0], ny, p[2])) {
        p[1] = ny;
        if (s2 < 0) st.onGround = false;
      } else {
        if (s2 < 0) { st.onGround = true; st.airCap = 0; }
        st.vel[1] = 0;
        return;
      }
    }
  }

  function moveHoriz(dx, dz) {
     
    var dist = Math.hypot(dx, dz);
    var steps = Math.max(1, Math.ceil(dist / 0.18));
    var sx = dx / steps, sz = dz / steps, blocked = false;
    for (var i = 0; i < steps; i++) {
      var hit = tryMove(sx, 0, sz);
      if (hit) { blocked = true; break; }
    }
    if (blocked && (dx || dz)) stepUp(dx, dz);
  }

  







  function accelerate(wx, wz, wishSpeed, rate, dt) {
    var k = 1 - Math.exp(-rate * dt);
    st.vel[0] += (wx * wishSpeed - st.vel[0]) * k;
    st.vel[2] += (wz * wishSpeed - st.vel[2]) * k;
  }

  function playStep() {
    var S = global.LiteSfx;
    if (!S || !S.play) return;
    var p = st.feet;
    var pid = keyAt(Math.floor(p[0]), Math.floor(p[1] - 0.1), Math.floor(p[2]));
    var id = pid >= 0 ? String(M().palette[pid] || '') : '';
    S.play('step', id);
  }

   
  function step(dt, input) {
    if (!st.on) return false;
    var f = global.LiteFreecam;
    if (!f || !f.state || !f.state().on) return false;
    dt = Math.min(dt, 0.06);
    if (dt <= 0) return false;

    var k = input || {};
    var fw = k.fw || 0, sd = k.sd || 0, ud = k.ud || 0;
    var sprint = !!k.sprint, sneak = !!k.sneak;
    st.sprint = sprint; st.sneak = sneak;

     
    var yaw = f.state().yaw;
    var sinY = Math.sin(yaw), cosY = Math.cos(yaw);
    var dirX = sinY, dirZ = -cosY;
    var rightX = cosY, rightZ = sinY;
    var len = Math.hypot(fw, sd);
    if (len > 1) { fw /= len; sd /= len; }
    var wx = dirX * fw + rightX * sd;
    var wz = dirZ * fw + rightZ * sd;

    var feetB = keyAt(Math.floor(st.feet[0]), Math.floor(st.feet[1] + 0.2), Math.floor(st.feet[2]));
    var headB = keyAt(Math.floor(st.feet[0]), Math.floor(st.feet[1] + EYE), Math.floor(st.feet[2]));
    var f1 = feetB >= 0 ? fluidAt(Math.floor(st.feet[0]), Math.floor(st.feet[1] + 0.2), Math.floor(st.feet[2])) : 0;
    var f2 = headB >= 0 ? fluidAt(Math.floor(st.feet[0]), Math.floor(st.feet[1] + EYE), Math.floor(st.feet[2])) : 0;
    st.inWater = !!(f1 === 1 || f2 === 1);
    var inLava = (f1 === 2 || f2 === 2);

    if (st.fly) {
      var sp = FLY * (sprint ? 2 : 1);
       
      accelerate(wx, wz, sp, (wx || wz) ? 9 : 4, dt);
      st.vel[1] = ud * FLY_V * (sprint ? 2 : 1);
       
      moveHoriz(st.vel[0] * dt, st.vel[2] * dt);
      moveVert(st.vel[1] * dt);
      if (k.jump && !k.jumpHeld) {   }
    } else {
      var spd = sneak ? SNEAK : (sprint ? SPRINT : WALK);
      if (st.inWater) spd *= 0.55;
      if (inLava) spd *= 0.35;

      var moving = !!(wx || wz);
      if (st.onGround) {
         
        accelerate(wx, wz, spd, st.inWater ? (moving ? 7 : 9) : (moving ? 11 : 13), dt);
      } else {
        accelerate(wx, wz, spd, moving ? (st.inWater ? 1.2 : 1.6) : 0.4, dt);
         
        var airSp = Math.hypot(st.vel[0], st.vel[2]);
        var cap = Math.max(st.airCap || 0, spd);
        if (airSp > cap && airSp > 0) {
          var rr = cap / airSp;
          st.vel[0] *= rr; st.vel[2] *= rr;
        }
      }

      if (st.inWater) {
        st.vel[1] -= GRAV * 0.28 * dt;
        st.vel[1] = Math.max(st.vel[1], -6);
        if (k.jump) st.vel[1] = Math.min(st.vel[1] + 26 * dt, 4.2);
        if (sneak) st.vel[1] -= 8 * dt;
      } else {
        st.vel[1] -= GRAV * dt;
        if (st.vel[1] < -TERM) st.vel[1] = -TERM;
        if (k.jump && st.onGround) {
          st.vel[1] = JUMP;
          st.onGround = false;
          st.airCap = Math.max(Math.hypot(st.vel[0], st.vel[2]), spd);
        }
      }

      var beforeY = st.feet[1];
      moveHoriz(st.vel[0] * dt, st.vel[2] * dt);
      moveVert(st.vel[1] * dt);

       
      var moved2 = Math.hypot(st.vel[0] * dt, st.vel[2] * dt);
      if (st.onGround && moved2 > 0.0005) {
        st.walkDist += moved2;
        if (st.walkDist > (sprint ? 1.55 : 1.9)) { st.walkDist = 0; playStep(); }
      }
    }

     
    if (st.feet[1] < -8) {
      respawn();
      if (global.MCApp && MCApp.toast) MCApp.toast('掉出投影范围，已回到出生点', 'err');
    }

    syncCam(false);
    return true;
  }

   
  global.LitePlayerDebug = {
    collides: function (x, y, z) { return !!collides(x, y, z); },
    keyAt: keyAt,
    feet: function () { return st.feet.slice(); },
    setVel: function (v) { st.vel = v.slice(); },
    state: function () { return st; }
  };

  global.LitePlayer = {
    activate: activate, deactivate: deactivate,
    step: step, toggleFly: toggleFly, respawn: respawn,
    active: function () { return st.on; },
    flying: function () { return st.fly; },
    setFly: function (v) { st.fly = !!v; st.vel[1] = 0; },
     
     
    setFeetLocal: function (x, y, z, yaw, pitch) {
      var r = st.R;
      st.feet = [x, y, z]; st.vel = [0, 0, 0]; st.onGround = false; st.airCap = 0;
      var f = global.LiteFreecam;
      if (r && r.localToWorld) {
        var w = r.localToWorld(x, y, z);
        if (f && f.setPosNoDraw) f.setPosNoDraw(w[0], w[1] + EYE, w[2], true);
      }
      if (yaw !== undefined && f && f.teleport) {
        var w2 = r && r.localToWorld ? r.localToWorld(x, y, z) : [x, y, z];
        f.teleport(w2[0], w2[1] + EYE, w2[2], yaw, pitch || 0);
      }
    },
     
    setFeet: function (x, y, z) {
      var l = toLocal(x, y, z);
      st.feet = [l[0], l[1], l[2]]; st.vel = [0, 0, 0]; st.onGround = false; st.airCap = 0;
       
      for (var i = 0; i < 40 && collides(st.feet[0], st.feet[1], st.feet[2]); i++) {
        st.feet[1] += 0.25;
      }
      syncCam(true);
    },
    feet: function () { return st.feet.slice(); },
    eye: function () { return [st.feet[0], st.feet[1] + EYE, st.feet[2]]; },
    onGround: function () { return st.onGround; },
    inWater: function () { return st.inWater; },
    spawn: function () { return st.spawn.slice(); },
    state: function () {
      return { on: st.on, fly: st.fly, feet: st.feet.slice(), vel: st.vel.slice(),
               onGround: st.onGround, inWater: st.inWater };
    }
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
