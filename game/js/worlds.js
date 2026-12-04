/* Nacre Wake — site definitions, world constants, deterministic starfield.
   Original work: every name, place and number here was written for this game. */
var NW = NW || {};
(function () {
  'use strict';

  NW.WORLD = { width: 1700, height: 820 };
  NW.MISSION_CLOCK = 480; // seconds of mission time per run
  NW.FUEL_MAX = 100;
  NW.FINDINGS_NEEDED = 3;
  NW.SCAN_RANGE = 46; // extra reach beyond a site's radius for scanning
  NW.DOCK_RANGE = 78; // reach for docking at Latch Buoy

  NW.STAR = { x: 850, y: 410, r: 46, name: 'Ember' };

  // One top-down system. Each site can be scanned once; some findings change the map.
  NW.SITES = [
    { id: 'latch', name: 'Latch Buoy', x: 180, y: 410, r: 34, kind: 'home',
      color: '#e8b34b', value: 0, finding: null,
      blurb: 'Home buoy. Refuels once; dock here with three findings to finish the survey.' },
    { id: 'glasslow', name: 'Glasslow', x: 430, y: 210, r: 40, kind: 'moon',
      color: '#c98f5f', value: 20, finding: 'Glass fuel cells',
      blurb: 'Scorched moon. Recovered glass fuel cells: +25 fuel.' },
    { id: 'eider', name: 'Eider', x: 470, y: 620, r: 42, kind: 'ice',
      color: '#a8d8e8', value: 30, finding: 'Ice-core charts',
      blurb: 'Ice moon. Its cores chart a hidden shelf and a low-cost route.' },
    { id: 'needle', name: 'Needle Orchard', x: 820, y: 180, r: 52, kind: 'debris',
      color: '#9aa4b0', value: 35, finding: 'Salvage cache',
      blurb: 'Debris field. Valuable alloys among the needles — mind the hull.' },
    { id: 'reedwake', name: 'Reedwake', x: 1080, y: 560, r: 58, kind: 'giant',
      color: '#7fb069', value: 30, finding: 'Tidal current mapped',
      blurb: 'Gas giant. Its tidal current makes outer routes cheaper.' },
    { id: 'crown', name: 'Quiet Crown', x: 1500, y: 230, r: 36, kind: 'signal',
      color: '#b79ce0', value: 50, finding: 'Archive record',
      blurb: 'Distant signal site. A high-value archive record sleeps here.' },
    { id: 'wisp', name: 'Wisp Shelf', x: 1480, y: 650, r: 38, kind: 'shelf', hidden: true,
      color: '#e8e0b0', value: 45, finding: 'Shelf relics',
      blurb: 'Hidden outer shelf. Rare pre-collapse artifacts; a risky detour.' }
  ];

  NW.siteById = function (id) {
    for (var i = 0; i < NW.SITES.length; i++) {
      if (NW.SITES[i].id === id) return NW.SITES[i];
    }
    return null;
  };

  NW.visibleSites = function (state) {
    var out = [];
    for (var i = 0; i < NW.SITES.length; i++) {
      var s = NW.SITES[i];
      if (s.hidden && !state.revealed.wisp) continue;
      out.push(s);
    }
    return out;
  };

  // Deterministic pseudo-random generator (mulberry32) so the starfield is identical
  // on every load and every screenshot.
  NW.mulberry32 = function (seed) {
    var a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };

  NW.STARS = (function () {
    var rnd = NW.mulberry32(20261204);
    var arr = [];
    for (var i = 0; i < 240; i++) {
      arr.push({
        x: rnd() * NW.WORLD.width,
        y: rnd() * NW.WORLD.height,
        r: 0.6 + rnd() * 1.5,
        tw: rnd() * 6.283,
        warm: rnd() > 0.72
      });
    }
    return arr;
  })();

  // Faint star lanes: ellipses around Ember that the map draws.
  NW.LANES = [
    { rx: 330, ry: 260 },
    { rx: 560, ry: 420 },
    { rx: 760, ry: 560 }
  ];
})();
