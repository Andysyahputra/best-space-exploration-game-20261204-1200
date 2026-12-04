/* Nacre Wake — state setup and animation loop.
   Classic scripts, dependency order: worlds, audio, controls, flight, map,
   expedition, hud, then this file. The whole game renders on one canvas. */
var NW = NW || {};
(function () {
  'use strict';

  var canvas = document.getElementById('game');
  var ctx = canvas.getContext('2d');
  var statusEl = document.getElementById('status');
  var view = NW.viewFor();
  var last = 0;
  var statusTimer = 0;

  NW.state = NW.newState();
  NW.state.log = ['T+00:00 — Survey started. Record 3 findings, then return to Latch Buoy.'];
  if (NW.shot) NW.applyShot(NW.state, NW.shot);

  function restart() {
    var muted = NW.state.muted;
    NW.state = NW.newState();
    NW.state.muted = muted;
    NW.state.log = ['T+00:00 — Survey started. Record 3 findings, then return to Latch Buoy.'];
    NW.audio.setMuted(muted);
  }

  function handleClick() {
    if (!NW.pointer.clicked) return;
    NW.pointer.clicked = false;
    var st = NW.state;
    if (st.phase !== 'fly' || st.paused || st.frozen) return;
    // Canvas is stretched by CSS; map client pixels back to canvas pixels.
    var rect = canvas.getBoundingClientRect();
    var sx = (NW.pointer.x - rect.left) * (canvas.width / rect.width);
    var sy = (NW.pointer.y - rect.top) * (canvas.height / rect.height);
    var site = NW.siteAt(st, view, sx, sy);
    if (site) {
      st.selected = site.id;
      var fc = NW.forecast(st, site);
      NW.addLog(st, 'Route set: ' + site.name + ' (est. ' + fc.fuel + ' fuel, ' + fc.time + 's).');
    } else {
      st.selected = null;
    }
  }

  function updateStatusLine() {
    if (!statusEl) return;
    var st = NW.state;
    statusEl.textContent = 'Nacre Wake: fuel ' + Math.round(st.fuel) + ', clock ' +
      NW.formatClock(st.clock) + ', ' + st.findings.length + ' of ' + NW.FINDINGS_NEEDED +
      ' findings' + (st.phase === 'debrief' ? ', survey ' + (st.failed ? 'failed' : 'complete') : '') + '.';
  }

  function frame(now) {
    requestAnimationFrame(frame);
    var dt = last === 0 ? 0.016 : Math.min(0.05, (now - last) / 1000);
    last = now;
    var st = NW.state;

    if (NW.requestRestart) {
      NW.requestRestart = false;
      restart();
      st = NW.state;
    }

    handleClick();

    if (!st.frozen && !st.paused) {
      var input = NW.readInput();
      NW.stepFlight(st, dt, input);
      NW.updateExpedition(st, dt);
      if (NW.requestScan) NW.tryScan(st);
      if (NW.requestDock) NW.tryDock(st);
      NW.audio.setThrust(st.thrusting, st.boosting);
    }
    NW.requestScan = false;
    NW.requestDock = false;

    NW.drawSystem(ctx, st, view, st.time);
    NW.drawHUD(ctx, st);

    statusTimer += dt;
    if (statusTimer > 1) {
      statusTimer = 0;
      updateStatusLine();
    }
  }

  updateStatusLine();
  requestAnimationFrame(frame);
})();
