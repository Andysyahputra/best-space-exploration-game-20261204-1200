/* Nacre Wake — flight: thrust, drift, gravity, collisions, drift trail.
   The skiff is a small survey craft: slow to turn, quick to drift, and Ember's
   gravity well always tugs at it. */
var NW = NW || {};
(function () {
  'use strict';

  var THRUST_ACCEL = 90; // px/s^2, economical burn
  var BOOST_ACCEL = 260; // px/s^2, steep fuel cost
  var TURN_RATE = 2.6; // rad/s
  var BRAKE_RATE = 2.4; // 1/s velocity damping while braking
  var DRAG = 0.12; // 1/s passive drag
  var MAX_SPEED = 150;
  var MAX_BOOST_SPEED = 300;
  var GRAVITY_K = 1800000; // Ember's pull, px^3/s^2
  var GRAVITY_CAP = 120; // px/s^2
  var THRUST_FUEL = 2.0; // fuel per second of normal thrust
  var BOOST_FUEL = 8.0; // fuel per second of boost
  var BRAKE_FUEL = 0.5; // fuel per second of braking pulse

  NW.stepFlight = function (state, dt, input) {
    var sk = state.skiff;
    var burning = false;
    var boosting = false;

    if (state.phase !== 'fly' || state.paused || state.frozen) {
      state.thrusting = false;
      state.boosting = false;
      return;
    }
    if (state.scan) {
      // Scanning holds the skiff nearly still: damp hard, no thrust.
      sk.vx *= Math.exp(-3 * dt);
      sk.vy *= Math.exp(-3 * dt);
      state.thrusting = false;
      state.boosting = false;
      return;
    }

    if (input.left) sk.angle -= TURN_RATE * dt;
    if (input.right) sk.angle += TURN_RATE * dt;

    if (input.brake) {
      var damp = Math.exp(-BRAKE_RATE * dt);
      sk.vx *= damp;
      sk.vy *= damp;
      if (state.fuel > 0) state.fuel = Math.max(0, state.fuel - BRAKE_FUEL * dt);
    }

    if (input.thrust && state.fuel > 0) {
      boosting = input.boost && state.fuel > 0;
      var accel = boosting ? BOOST_ACCEL : THRUST_ACCEL;
      sk.vx += Math.cos(sk.angle) * accel * dt;
      sk.vy += Math.sin(sk.angle) * accel * dt;
      state.fuel = Math.max(0, state.fuel - (boosting ? BOOST_FUEL : THRUST_FUEL) * dt);
      burning = true;
    }

    // Ember's gravity well.
    var dx = NW.STAR.x - sk.x;
    var dy = NW.STAR.y - sk.y;
    var r2 = dx * dx + dy * dy;
    var r = Math.sqrt(r2) || 1;
    var g = Math.min(GRAVITY_CAP, GRAVITY_K / r2);
    sk.vx += (dx / r) * g * dt;
    sk.vy += (dy / r) * g * dt;

    // Passive drag and soft speed cap.
    var drag = Math.exp(-DRAG * dt);
    sk.vx *= drag;
    sk.vy *= drag;
    var speed = Math.hypot(sk.vx, sk.vy);
    var cap = boosting ? MAX_BOOST_SPEED : MAX_SPEED;
    if (speed > cap) {
      sk.vx = (sk.vx / speed) * cap;
      sk.vy = (sk.vy / speed) * cap;
    }

    sk.x += sk.vx * dt;
    sk.y += sk.vy * dt;

    // World bounds: soft bounce off the system edge.
    var m = 30;
    if (sk.x < m) { sk.x = m; sk.vx = Math.abs(sk.vx) * 0.5; }
    if (sk.x > NW.WORLD.width - m) { sk.x = NW.WORLD.width - m; sk.vx = -Math.abs(sk.vx) * 0.5; }
    if (sk.y < m) { sk.y = m; sk.vy = Math.abs(sk.vy) * 0.5; }
    if (sk.y > NW.WORLD.height - m) { sk.y = NW.WORLD.height - m; sk.vy = -Math.abs(sk.vy) * 0.5; }

    state.thrusting = burning;
    state.boosting = boosting;

    NW.collide(state);
    NW.updateTrail(state, dt);
  };

  // Bounce off Ember and the solid sites; the Needle Orchard scrapes the hull once.
  NW.collide = function (state) {
    var sk = state.skiff;
    var hit = NW.STAR;
    var dx = sk.x - hit.x;
    var dy = sk.y - hit.y;
    var d = Math.hypot(dx, dy);
    var minD = hit.r + 14;
    if (d < minD && d > 0.001) {
      sk.x = hit.x + (dx / d) * minD;
      sk.y = hit.y + (dy / d) * minD;
      var vn = (sk.vx * dx + sk.vy * dy) / d;
      if (vn < 0) {
        sk.vx -= 1.6 * vn * (dx / d);
        sk.vy -= 1.6 * vn * (dy / d);
      }
      if (state.fuel > 0) {
        state.fuel = Math.max(0, state.fuel - 6);
        NW.addLog(state, 'Heat warning — brushed Ember\'s corona (-6 fuel).');
        NW.audio.scrape();
      }
      state.flash = 0.6;
    }

    var sites = NW.visibleSites(state);
    for (var i = 0; i < sites.length; i++) {
      var s = sites[i];
      if (s.kind === 'home') continue;
      dx = sk.x - s.x;
      dy = sk.y - s.y;
      d = Math.hypot(dx, dy);
      minD = s.r + 10;
      if (d < minD && d > 0.001) {
        sk.x = s.x + (dx / d) * minD;
        sk.y = s.y + (dy / d) * minD;
        vn = (sk.vx * dx + sk.vy * dy) / d;
        if (vn < 0) {
          sk.vx -= 1.5 * vn * (dx / d);
          sk.vy -= 1.5 * vn * (dy / d);
        }
        if (s.kind === 'debris' && !state.hazardHit[s.id]) {
          state.hazardHit[s.id] = true;
          state.fuel = Math.max(0, state.fuel - 4);
          state.flash = 0.6;
          NW.addLog(state, 'Hull scrape in the Needle Orchard (-4 fuel).');
          NW.audio.scrape();
        }
      }
    }
  };

  // Fading wake behind the skiff so drift stays legible.
  NW.updateTrail = function (state, dt) {
    state.trailTimer -= dt;
    var sk = state.skiff;
    var speed = Math.hypot(sk.vx, sk.vy);
    if (state.trailTimer <= 0 && speed > 12) {
      state.trailTimer = 0.06;
      state.trail.push({ x: sk.x, y: sk.y });
      if (state.trail.length > 46) state.trail.shift();
    }
    for (var i = state.trail.length - 1; i >= 0; i--) {
      state.trail[i].age = (state.trail[i].age || 0) + dt;
      if (state.trail[i].age > 2.2) state.trail.splice(i, 1);
    }
  };

  NW.speed = function (state) {
    return Math.hypot(state.skiff.vx, state.skiff.vy);
  };
})();
