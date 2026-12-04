/* Nacre Wake — expedition rules: fuel, clock, scanning, findings, return and rating.
   A run is won by recording three findings and docking at Latch Buoy before the
   clock runs out; farther sites pay more, and discoveries change later travel. */
var NW = NW || {};
(function () {
  'use strict';

  var SCAN_DUR = 2.5; // seconds a scan takes
  var SCAN_FUEL = 4; // fuel a scan costs
  var SCAN_CLOCK = 8; // extra mission seconds a scan consumes
  var REFUEL_ONCE = 25; // fuel recovered at Latch Buoy, once per run

  NW.newState = function () {
    return {
      phase: 'fly', // 'fly' | 'debrief'
      failed: false,
      paused: false,
      frozen: false, // deterministic screenshot states do not advance
      muted: false,
      time: 0, // elapsed wall time in the run
      fuel: NW.FUEL_MAX,
      clock: NW.MISSION_CLOCK,
      skiff: { x: 180, y: 410, vx: 0, vy: 0, angle: -0.5 },
      findings: [], // site ids, in scan order
      scanned: {},
      revealed: { wisp: false },
      reedwakeMapped: false,
      glasslowRefueled: false,
      hazardHit: {},
      selected: null,
      scan: null, // { siteId, t, dur }
      scanFlash: 0,
      scanFlashSite: null,
      trail: [],
      trailTimer: 0,
      log: [],
      docked: false,
      rating: null, // { grade, title, score, detail }
      flash: 0,
      thrusting: false,
      boosting: false,
      scanTickLast: -1
    };
  };

  NW.elapsed = function (state) {
    return NW.MISSION_CLOCK - state.clock;
  };

  NW.formatClock = function (seconds) {
    var s = Math.max(0, Math.ceil(seconds));
    var m = Math.floor(s / 60);
    var r = s % 60;
    return (m < 10 ? '0' : '') + m + ':' + (r < 10 ? '0' : '') + r;
  };

  NW.addLog = function (state, text) {
    var stamp = 'T+' + NW.formatClock(NW.elapsed(state));
    state.log.push(stamp + ' — ' + text);
    if (state.log.length > 40) state.log.shift();
  };

  NW.togglePause = function () {
    var st = NW.state;
    if (!st || st.phase !== 'fly' || st.frozen) return;
    st.paused = !st.paused;
  };

  NW.toggleMute = function () {
    var st = NW.state;
    if (!st) return;
    st.muted = !st.muted;
    NW.audio.setMuted(st.muted);
  };

  // Nearest scannable site in range, or null.
  NW.scanTarget = function (state) {
    var sk = state.skiff;
    var sites = NW.visibleSites(state);
    for (var i = 0; i < sites.length; i++) {
      var s = sites[i];
      if (s.kind === 'home' || state.scanned[s.id]) continue;
      if (Math.hypot(sk.x - s.x, sk.y - s.y) < s.r + NW.SCAN_RANGE) return s;
    }
    return null;
  };

  NW.tryScan = function (state) {
    if (state.phase !== 'fly' || state.paused || state.frozen || state.scan) return;
    var target = NW.scanTarget(state);
    if (!target) return;
    if (state.fuel < SCAN_FUEL) {
      NW.addLog(state, 'Not enough fuel to scan ' + target.name + '.');
      NW.audio.denied();
      return;
    }
    state.scan = { siteId: target.id, t: 0, dur: SCAN_DUR };
    state.fuel = Math.max(0, state.fuel - SCAN_FUEL);
    state.clock = Math.max(0, state.clock - SCAN_CLOCK);
    state.scanTickLast = -1;
    NW.addLog(state, 'Scanning ' + target.name + '…');
  };

  NW.completeScan = function (state) {
    var site = NW.siteById(state.scan.siteId);
    state.scan = null;
    if (!site) return;
    state.scanned[site.id] = true;
    state.findings.push(site.id);
    state.scanFlash = 1;
    state.scanFlashSite = site.id;
    NW.addLog(state, site.name + ': ' + site.finding + ' (+' + site.value + ').');
    NW.audio.scanDone();
    NW.audio.finding();
    if (site.id === 'eider') {
      state.revealed.wisp = true;
      NW.addLog(state, 'Ice cores chart the Wisp Shelf — a hidden site appears, with a cheap route.');
    }
    if (site.id === 'reedwake') {
      state.reedwakeMapped = true;
      NW.addLog(state, 'Tidal current mapped — outer routes via Reedwake now cost less fuel.');
    }
    if (site.id === 'glasslow') {
      state.glasslowRefueled = true;
      state.fuel = Math.min(NW.FUEL_MAX, state.fuel + REFUEL_ONCE);
      NW.addLog(state, 'Glass fuel cells loaded: +' + REFUEL_ONCE + ' fuel.');
    }
  };

  // Docking at Latch Buoy: refuels once; with three findings it ends the survey.
  NW.tryDock = function (state) {
    if (state.phase !== 'fly' || state.paused || state.frozen) return;
    var home = NW.siteById('latch');
    var sk = state.skiff;
    if (Math.hypot(sk.x - home.x, sk.y - home.y) > NW.DOCK_RANGE) return;
    if (state.findings.length < NW.FINDINGS_NEEDED) {
      NW.addLog(state, 'Latch Buoy: survey needs ' + NW.FINDINGS_NEEDED +
        ' findings before docking (' + state.findings.length + ' recorded).');
      NW.audio.denied();
      return;
    }
    state.docked = true;
    state.phase = 'debrief';
    state.rating = NW.computeRating(state, false);
    NW.audio.dock();
    NW.addLog(state, 'Docked at Latch Buoy — survey complete.');
  };

  NW.computeRating = function (state, failed) {
    var values = 0;
    for (var i = 0; i < state.findings.length; i++) {
      values += NW.siteById(state.findings[i]).value;
    }
    var fuelBonus = Math.round(state.fuel * 0.5);
    var timeBonus = Math.round(state.clock * 0.2);
    var extraBonus = Math.max(0, state.findings.length - NW.FINDINGS_NEEDED) * 10;
    var score = values + fuelBonus + timeBonus + extraBonus;
    var grade;
    var title;
    if (failed) {
      grade = '—';
      title = 'Survey failed';
    } else if (score >= 230) { grade = 'S'; title = 'Exemplary survey'; }
    else if (score >= 175) { grade = 'A'; title = 'Fine survey'; }
    else if (score >= 120) { grade = 'B'; title = 'Adequate survey'; }
    else { grade = 'C'; title = 'Thin survey'; }
    return {
      grade: grade,
      title: title,
      score: score,
      values: values,
      fuelBonus: fuelBonus,
      timeBonus: timeBonus,
      extraBonus: extraBonus,
      failed: failed
    };
  };

  NW.refuelAtBuoy = function (state, dt) {
    // A slow trickle refuel while parked at the buoy, once per run.
    if (state.glasslowRefueled) return;
    var home = NW.siteById('latch');
    var sk = state.skiff;
    if (Math.hypot(sk.x - home.x, sk.y - home.y) < NW.DOCK_RANGE &&
        Math.hypot(sk.vx, sk.vy) < 20) {
      state.fuel = Math.min(NW.FUEL_MAX, state.fuel + REFUEL_ONCE * dt / 4);
      if (state.fuel >= NW.FUEL_MAX) {
        state.glasslowRefueled = true;
        NW.addLog(state, 'Latch Buoy refuel complete.');
      }
    }
  };

  NW.updateExpedition = function (state, dt) {
    if (state.phase !== 'fly' || state.paused || state.frozen) return;
    state.time += dt;
    state.clock -= dt;
    if (state.scanFlash > 0) state.scanFlash = Math.max(0, state.scanFlash - dt * 0.9);
    if (state.flash > 0) state.flash = Math.max(0, state.flash - dt * 1.4);

    if (state.scan) {
      state.scan.t += dt;
      var tick = Math.floor(state.scan.t * 2);
      if (tick !== state.scanTickLast) {
        state.scanTickLast = tick;
        NW.audio.scanTick();
      }
      if (state.scan.t >= state.scan.dur) NW.completeScan(state);
    }

    NW.refuelAtBuoy(state, dt);

    if (state.clock <= 0) {
      state.clock = 0;
      state.phase = 'debrief';
      state.failed = true;
      state.rating = NW.computeRating(state, true);
      NW.addLog(state, 'Mission clock expired — the survey failed.');
    }
  };

  // ---- deterministic screenshot states -------------------------------------

  function seedTrail(state, fromX, fromY) {
    state.trail = [];
    for (var i = 0; i < 30; i++) {
      var t = i / 29;
      state.trail.push({
        x: fromX + (state.skiff.x - fromX) * t + Math.sin(t * 9) * 18,
        y: fromY + (state.skiff.y - fromY) * t + Math.cos(t * 7) * 12,
        age: 2.2 * (1 - t)
      });
    }
  }

  function logFinding(state, siteId, stampSeconds) {
    var site = NW.siteById(siteId);
    var stamp = 'T+' + NW.formatClock(stampSeconds);
    state.log.push(stamp + ' — ' + site.name + ': ' + site.finding + ' (+' + site.value + ').');
  }

  // Sets a frozen, fully-determined state for one screenshot. The game keeps
  // rendering the same frame, so the capture is reproducible.
  NW.applyShot = function (state, shot) {
    state.frozen = true;
    state.paused = false;
    state.time = 123.4; // fixed starfield twinkle phase
    if (shot === 'map') {
      // Early run: whole system, route forecast to Eider, Wisp Shelf still hidden.
      // The skiff has just pushed off the buoy, so the prompt reads as a route
      // prompt rather than the dock prompt.
      state.skiff = { x: 250, y: 330, vx: 0, vy: 0, angle: 0.92 };
      state.fuel = 100;
      state.clock = 480;
      state.selected = 'eider';
      seedTrail(state, 180, 410);
      state.log = ['T+00:00 — Survey started. Record 3 findings, then return to Latch Buoy.',
        'T+00:04 — Route set: Eider (est. 13 fuel, 6s). Pick a site, fly, scan.'];
      return;
    }
    if (shot === 'cover') {
      // Mid-run: two findings in the log, Wisp Shelf revealed, route set to Quiet Crown.
      state.skiff = { x: 1010, y: 390, vx: 62, vy: -18, angle: -0.32 };
      state.thrusting = true;
      state.fuel = 58;
      state.clock = 262;
      state.scanned = { glasslow: true, eider: true };
      state.findings = ['glasslow', 'eider'];
      state.revealed.wisp = true;
      state.glasslowRefueled = true;
      state.selected = 'crown';
      seedTrail(state, 700, 440);
      state.log = [
        'T+00:41 — Glasslow: Glass fuel cells (+20).',
        'T+00:44 — Glass fuel cells loaded: +25 fuel.',
        'T+02:05 — Eider: Ice-core charts (+30).',
        'T+02:06 — Ice cores chart the Wisp Shelf — a hidden site appears, with a cheap route.',
        'T+03:12 — Route set: Quiet Crown (est. 19 fuel, 9s).'
      ];
      return;
    }
    if (shot === 'scan') {
      // Scan of Eider just completed: rings still expanding, Wisp Shelf revealed,
      // new finding in the log, route re-set to the shelf.
      state.skiff = { x: 528, y: 620, vx: 0, vy: 0, angle: Math.PI };
      state.fuel = 81;
      state.clock = 350;
      state.scanned = { glasslow: true, eider: true };
      state.findings = ['glasslow', 'eider'];
      state.revealed.wisp = true;
      state.glasslowRefueled = true;
      state.scanFlash = 1;
      state.scanFlashSite = 'eider';
      state.selected = 'wisp';
      state.log = [
        'T+00:41 — Glasslow: Glass fuel cells (+20).',
        'T+02:05 — Eider: Ice-core charts (+30).',
        'T+02:06 — Ice cores chart the Wisp Shelf — a hidden site appears, with a cheap route.'
      ];
      return;
    }
    if (shot === 'return') {
      // Docked at Latch Buoy with four findings: the debrief panel and rating.
      state.skiff = { x: 180, y: 410, vx: 0, vy: 0, angle: -0.5 };
      state.fuel = 34;
      state.clock = 96;
      state.scanned = { glasslow: true, eider: true, crown: true, wisp: true };
      state.findings = ['glasslow', 'eider', 'crown', 'wisp'];
      state.revealed.wisp = true;
      state.reedwakeMapped = true;
      state.glasslowRefueled = true;
      state.docked = true;
      state.phase = 'debrief';
      state.rating = NW.computeRating(state, false);
      seedTrail(state, 900, 500);
      state.log = [
        'T+00:41 — Glasslow: Glass fuel cells (+20).',
        'T+02:05 — Eider: Ice-core charts (+30).',
        'T+04:10 — Quiet Crown: Archive record (+50).',
        'T+05:22 — Wisp Shelf: Shelf relics (+45).',
        'T+06:24 — Docked at Latch Buoy — survey complete.'
      ];
      return;
    }
  };
})();
