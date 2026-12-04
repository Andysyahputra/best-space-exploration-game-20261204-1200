/* Nacre Wake — the system map: view transform, route forecasts, and all drawing
   of the starfield, Ember, sites, route line, skiff and scan waves. */
var NW = NW || {};
(function () {
  'use strict';

  var CANVAS_W = 1280;
  var CANVAS_H = 720;
  var TOP_BAR = 56;
  var LOG_STRIP = 72;

  // The map area is the canvas between the top bar and the log strip.
  NW.viewFor = function () {
    var availW = CANVAS_W;
    var availH = CANVAS_H - TOP_BAR - LOG_STRIP;
    var scale = Math.min(availW / NW.WORLD.width, availH / NW.WORLD.height);
    var w = NW.WORLD.width * scale;
    var h = NW.WORLD.height * scale;
    return { scale: scale, ox: (availW - w) / 2, oy: TOP_BAR + (availH - h) / 2, w: w, h: h };
  };

  NW.worldToScreen = function (view, x, y) {
    return { x: view.ox + x * view.scale, y: view.oy + y * view.scale };
  };

  NW.screenToWorld = function (view, x, y) {
    return { x: (x - view.ox) / view.scale, y: (y - view.oy) / view.scale };
  };

  function distToSegment(px, py, x1, y1, x2, y2) {
    var dx = x2 - x1;
    var dy = y2 - y1;
    var len2 = dx * dx + dy * dy;
    var t = len2 === 0 ? 0 : ((px - x1) * dx + (py - y1) * dy) / len2;
    t = Math.max(0, Math.min(1, t));
    var cx = x1 + t * dx;
    var cy = y1 + t * dy;
    return Math.hypot(px - cx, py - cy);
  }

  // Route forecast: estimated fuel and time from the skiff to a site.
  // Reedwake's tidal current (once mapped) makes outer routes cheaper but slower;
  // the charted route to the Wisp Shelf (once Eider is scanned) costs less.
  NW.forecast = function (state, site) {
    var sk = state.skiff;
    var dist = Math.hypot(site.x - sk.x, site.y - sk.y);
    var time = dist / 60;
    var fuel = time * 2.2;
    var viaCurrent = false;
    var charted = false;
    if (state.reedwakeMapped && site.x > 1200 &&
        distToSegment(NW.SITES[4].x, NW.SITES[4].y, sk.x, sk.y, site.x, site.y) < 220) {
      viaCurrent = true;
      fuel *= 0.55;
      time *= 1.3;
    }
    if (site.id === 'wisp' && state.scanned.eider) {
      charted = true;
      fuel *= 0.8;
    }
    return {
      dist: Math.round(dist),
      time: Math.max(1, Math.round(time)),
      fuel: Math.max(1, Math.round(fuel)),
      viaCurrent: viaCurrent,
      charted: charted
    };
  };

  // Nearest visible site within its radius + a generous click margin.
  NW.siteAt = function (state, view, sx, sy) {
    var w = NW.screenToWorld(view, sx, sy);
    var best = null;
    var bestD = Infinity;
    var sites = NW.visibleSites(state);
    for (var i = 0; i < sites.length; i++) {
      var s = sites[i];
      var d = Math.hypot(w.x - s.x, w.y - s.y) - s.r;
      if (d < 26 && d < bestD) { best = s; bestD = d; }
    }
    return best;
  };

  function drawStarfield(ctx, view, time) {
    for (var i = 0; i < NW.STARS.length; i++) {
      var s = NW.STARS[i];
      var p = NW.worldToScreen(view, s.x, s.y);
      var a = 0.35 + 0.45 * (0.5 + 0.5 * Math.sin(time * 0.9 + s.tw));
      ctx.globalAlpha = a;
      ctx.fillStyle = s.warm ? '#ffd9a0' : '#cfe0ff';
      ctx.beginPath();
      ctx.arc(p.x, p.y, s.r, 0, 6.2832);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawEmber(ctx, view, time) {
    var p = NW.worldToScreen(view, NW.STAR.x, NW.STAR.y);
    var r = NW.STAR.r * view.scale;
    var glow = ctx.createRadialGradient(p.x, p.y, r * 0.2, p.x, p.y, r * 3.2);
    glow.addColorStop(0, 'rgba(255, 176, 66, 0.55)');
    glow.addColorStop(0.4, 'rgba(255, 120, 40, 0.18)');
    glow.addColorStop(1, 'rgba(255, 120, 40, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r * 3.2, 0, 6.2832);
    ctx.fill();
    var body = ctx.createRadialGradient(p.x - r * 0.3, p.y - r * 0.3, r * 0.1, p.x, p.y, r);
    body.addColorStop(0, '#ffe9b0');
    body.addColorStop(0.55, '#ffb042');
    body.addColorStop(1, '#e86a1e');
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, 6.2832);
    ctx.fill();
    // Slow flare flicker.
    ctx.globalAlpha = 0.5 + 0.2 * Math.sin(time * 1.7);
    ctx.strokeStyle = '#ffcf7d';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r * 1.25, time * 0.2, time * 0.2 + 1.1);
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#ffd9a0';
    ctx.font = '600 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Ember', p.x, p.y + r + 18);
  }

  function drawLanes(ctx, view) {
    ctx.save();
    ctx.strokeStyle = 'rgba(150, 180, 255, 0.10)';
    ctx.lineWidth = 1;
    for (var i = 0; i < NW.LANES.length; i++) {
      var L = NW.LANES[i];
      var c = NW.worldToScreen(view, NW.STAR.x, NW.STAR.y);
      ctx.beginPath();
      ctx.ellipse(c.x, c.y, L.rx * view.scale, L.ry * view.scale, 0, 0, 6.2832);
      ctx.stroke();
    }
    ctx.restore();
  }

  // The tidal current: a dashed lane from Reedwake toward the outer system.
  function drawCurrent(ctx, view, state) {
    var rw = NW.siteById('reedwake');
    var a = NW.worldToScreen(view, rw.x, rw.y);
    var b = NW.worldToScreen(view, 1520, 300);
    var c = NW.worldToScreen(view, 1420, 660);
    ctx.save();
    ctx.setLineDash([7, 9]);
    ctx.strokeStyle = state.reedwakeMapped ? 'rgba(127, 176, 105, 0.75)' : 'rgba(127, 176, 105, 0.28)';
    ctx.lineWidth = state.reedwakeMapped ? 2.5 : 1.5;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.quadraticCurveTo(b.x, b.y, c.x, c.y);
    ctx.stroke();
    ctx.setLineDash([]);
    if (state.reedwakeMapped) {
      ctx.fillStyle = '#a8d89a';
      ctx.font = '600 12px system-ui, sans-serif';
      ctx.textAlign = 'left';
      var mid = NW.worldToScreen(view, 1330, 470);
      ctx.fillText('tidal current — cheap outer route', mid.x, mid.y);
    }
    ctx.restore();
  }

  function drawSite(ctx, view, state, s, time) {
    var p = NW.worldToScreen(view, s.x, s.y);
    var r = s.r * view.scale;
    var scanned = !!state.scanned[s.id];
    ctx.save();
    if (s.kind === 'home') {
      // Latch Buoy: ring station with spokes and a blinking beacon.
      ctx.strokeStyle = s.color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, 6.2832);
      ctx.stroke();
      ctx.lineWidth = 1.5;
      for (var i = 0; i < 4; i++) {
        var a = (i * Math.PI) / 2 + 0.4;
        ctx.beginPath();
        ctx.moveTo(p.x + Math.cos(a) * r * 0.35, p.y + Math.sin(a) * r * 0.35);
        ctx.lineTo(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r);
        ctx.stroke();
      }
      ctx.fillStyle = s.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r * 0.3, 0, 6.2832);
      ctx.fill();
      var blink = 0.5 + 0.5 * Math.sin(time * 3);
      ctx.globalAlpha = blink;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(p.x, p.y - r - 6, 3, 0, 6.2832);
      ctx.fill();
      ctx.globalAlpha = 1;
    } else if (s.kind === 'moon') {
      // Glasslow: scorched moon, cracked ochre surface.
      var g = ctx.createRadialGradient(p.x - r * 0.3, p.y - r * 0.3, r * 0.1, p.x, p.y, r);
      g.addColorStop(0, '#e8b083');
      g.addColorStop(1, '#8a5a34');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, 6.2832);
      ctx.fill();
      ctx.strokeStyle = 'rgba(60, 30, 10, 0.7)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(p.x - r * 0.6, p.y - r * 0.1);
      ctx.lineTo(p.x - r * 0.1, p.y + r * 0.3);
      ctx.lineTo(p.x + r * 0.5, p.y - r * 0.2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(p.x - r * 0.2, p.y - r * 0.6);
      ctx.lineTo(p.x + r * 0.1, p.y - r * 0.2);
      ctx.stroke();
    } else if (s.kind === 'ice') {
      // Eider: pale ice moon with craters.
      var ig = ctx.createRadialGradient(p.x - r * 0.3, p.y - r * 0.3, r * 0.1, p.x, p.y, r);
      ig.addColorStop(0, '#eef8ff');
      ig.addColorStop(1, '#7fb8cc');
      ctx.fillStyle = ig;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, 6.2832);
      ctx.fill();
      ctx.fillStyle = 'rgba(90, 140, 170, 0.55)';
      ctx.beginPath(); ctx.arc(p.x - r * 0.3, p.y + r * 0.2, r * 0.22, 0, 6.2832); ctx.fill();
      ctx.beginPath(); ctx.arc(p.x + r * 0.35, p.y - r * 0.25, r * 0.16, 0, 6.2832); ctx.fill();
      ctx.beginPath(); ctx.arc(p.x + r * 0.1, p.y + r * 0.45, r * 0.12, 0, 6.2832); ctx.fill();
    } else if (s.kind === 'debris') {
      // Needle Orchard: a loose field of sharp shards.
      var rnd = NW.mulberry32(77);
      ctx.fillStyle = '#8b96a3';
      for (var j = 0; j < 26; j++) {
        var ang = rnd() * 6.283;
        var dist = rnd() * r;
        var sx = p.x + Math.cos(ang) * dist;
        var sy = p.y + Math.sin(ang) * dist;
        var sz = 2 + rnd() * 5;
        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(rnd() * 6.283);
        ctx.beginPath();
        ctx.moveTo(0, -sz);
        ctx.lineTo(sz * 0.6, sz * 0.7);
        ctx.lineTo(-sz * 0.6, sz * 0.7);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      ctx.strokeStyle = 'rgba(154, 164, 176, 0.5)';
      ctx.setLineDash([3, 5]);
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, 6.2832);
      ctx.stroke();
      ctx.setLineDash([]);
    } else if (s.kind === 'giant') {
      // Reedwake: banded gas giant with a ring.
      var bands = ['#8fb573', '#c9d68a', '#7fae6d', '#d8c98a', '#6d9e5f'];
      ctx.save();
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, 6.2832);
      ctx.clip();
      for (var b = 0; b < bands.length; b++) {
        ctx.fillStyle = bands[b];
        var by = p.y - r + (b * 2 * r) / bands.length;
        ctx.fillRect(p.x - r, by, 2 * r, (2 * r) / bands.length + 1);
      }
      ctx.fillStyle = 'rgba(220, 90, 60, 0.75)';
      ctx.beginPath();
      ctx.ellipse(p.x + r * 0.25, p.y + r * 0.3, r * 0.22, r * 0.12, 0, 0, 6.2832);
      ctx.fill();
      ctx.restore();
      ctx.strokeStyle = 'rgba(216, 201, 138, 0.8)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, r * 1.45, r * 0.38, -0.25, 0, 6.2832);
      ctx.stroke();
    } else if (s.kind === 'signal') {
      // Quiet Crown: small dark body, signal arcs above it.
      var sg = ctx.createRadialGradient(p.x - r * 0.3, p.y - r * 0.3, r * 0.1, p.x, p.y, r);
      sg.addColorStop(0, '#cbb8ec');
      sg.addColorStop(1, '#5a4a7a');
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, 6.2832);
      ctx.fill();
      ctx.strokeStyle = 'rgba(183, 156, 224, 0.9)';
      ctx.lineWidth = 1.5;
      for (var k = 1; k <= 3; k++) {
        ctx.globalAlpha = 1 - k * 0.22;
        ctx.beginPath();
        ctx.arc(p.x, p.y, r + k * 9, -2.4 + Math.sin(time * 0.8) * 0.08, -0.7);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    } else if (s.kind === 'shelf') {
      // Wisp Shelf: a faint glowing shelf, dotted outline.
      ctx.strokeStyle = 'rgba(232, 224, 176, 0.9)';
      ctx.setLineDash([2, 6]);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, 6.2832);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(232, 224, 176, 0.16)';
      ctx.beginPath();
      ctx.arc(p.x, p.y, r * 0.85, 0, 6.2832);
      ctx.fill();
      var wrnd = NW.mulberry32(913);
      ctx.fillStyle = '#e8e0b0';
      for (var w = 0; w < 7; w++) {
        var wa = wrnd() * 6.283;
        var wd = wrnd() * r * 0.7;
        ctx.beginPath();
        ctx.arc(p.x + Math.cos(wa) * wd, p.y + Math.sin(wa) * wd, 2.2, 0, 6.2832);
        ctx.fill();
      }
    }

    // Selection ring.
    if (state.selected === s.id) {
      ctx.strokeStyle = '#ffd166';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r + 7, 0, 6.2832);
      ctx.stroke();
    }
    // Scanned checkmark.
    if (scanned) {
      ctx.fillStyle = '#8be28b';
      ctx.font = '700 15px system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('✓', p.x + r - 4, p.y - r + 4);
    }
    // Name label.
    ctx.font = (s.kind === 'home' ? '700 14px' : '600 13px') + ' system-ui, sans-serif';
    ctx.textAlign = 'center';
    var label = s.name;
    if (s.hidden) label += '  NEW';
    var lw = ctx.measureText(label).width;
    ctx.fillStyle = 'rgba(5, 8, 18, 0.72)';
    ctx.fillRect(p.x - lw / 2 - 5, p.y + r + 4, lw + 10, 19);
    ctx.fillStyle = s.hidden ? '#ffe9a0' : '#e8ecf5';
    ctx.fillText(label, p.x, p.y + r + 18);
  }

  function drawRoute(ctx, view, state) {
    if (!state.selected) return;
    var site = NW.siteById(state.selected);
    if (!site) return;
    var from = NW.worldToScreen(view, state.skiff.x, state.skiff.y);
    var to = NW.worldToScreen(view, site.x, site.y);
    var fc = NW.forecast(state, site);
    ctx.save();
    ctx.setLineDash([8, 7]);
    ctx.strokeStyle = 'rgba(255, 209, 102, 0.9)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    // Gentle curve so the projected path reads as a flight path, not a ruler line.
    var mx = (from.x + to.x) / 2;
    var my = (from.y + to.y) / 2 - 26;
    ctx.quadraticCurveTo(mx, my, to.x, to.y);
    ctx.stroke();
    ctx.setLineDash([]);
    // Forecast tag above the destination site, so it never covers the
    // departure site's label (it used to sit on the curve midpoint).
    var lines = [
      site.name + ' — ~' + fc.fuel + ' fuel · ~' + fc.time + 's',
      fc.viaCurrent ? 'via tidal current (cheap, slower)' : (fc.charted ? 'charted route (cheap)' : 'direct burn')
    ];
    ctx.font = '600 12px system-ui, sans-serif';
    var w0 = Math.max(ctx.measureText(lines[0]).width, ctx.measureText(lines[1]).width);
    var bx = Math.max(8, Math.min(1280 - w0 - 16, to.x - w0 / 2));
    var by = Math.max(64, to.y - site.r * view.scale - 52);
    ctx.fillStyle = 'rgba(5, 8, 18, 0.85)';
    ctx.fillRect(bx - 6, by - 2, w0 + 12, 36);
    ctx.strokeStyle = 'rgba(255, 209, 102, 0.5)';
    ctx.strokeRect(bx - 6, by - 2, w0 + 12, 36);
    ctx.fillStyle = '#ffe9a0';
    ctx.textAlign = 'left';
    ctx.fillText(lines[0], bx, by + 12);
    ctx.fillStyle = '#cfe0ff';
    ctx.fillText(lines[1], bx, by + 28);
    ctx.restore();
  }

  function drawTrail(ctx, view, state) {
    var pts = state.trail;
    if (pts.length < 2) return;
    ctx.save();
    ctx.lineWidth = 2;
    for (var i = 1; i < pts.length; i++) {
      var a = pts[i];
      var b = pts[i - 1];
      var fade = 1 - (a.age || 0) / 2.2;
      if (fade <= 0) continue;
      var pa = NW.worldToScreen(view, a.x, a.y);
      var pb = NW.worldToScreen(view, b.x, b.y);
      ctx.strokeStyle = 'rgba(232, 179, 75, ' + (fade * 0.55).toFixed(3) + ')';
      ctx.beginPath();
      ctx.moveTo(pb.x, pb.y);
      ctx.lineTo(pa.x, pa.y);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawSkiff(ctx, view, state, time) {
    var sk = state.skiff;
    var p = NW.worldToScreen(view, sk.x, sk.y);
    var s = view.scale;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(sk.angle);
    // Engine flame while thrusting.
    if (state.thrusting) {
      var fl = (state.boosting ? 26 : 16) * (0.8 + 0.4 * Math.sin(time * 31));
      var fg = ctx.createLinearGradient(-14 * s, 0, (-14 - fl) * s, 0);
      fg.addColorStop(0, 'rgba(255, 220, 130, 0.95)');
      fg.addColorStop(1, 'rgba(255, 110, 40, 0)');
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.moveTo(-12 * s, -4 * s);
      ctx.lineTo((-12 - fl) * s, 0);
      ctx.lineTo(-12 * s, 4 * s);
      ctx.closePath();
      ctx.fill();
    }
    // Paired radiator fins.
    ctx.fillStyle = '#5a6b7d';
    ctx.fillRect(-6 * s, -13 * s, 12 * s, 4 * s);
    ctx.fillRect(-6 * s, 9 * s, 12 * s, 4 * s);
    // Hull: a slim survey dart.
    ctx.fillStyle = '#dfe6ee';
    ctx.beginPath();
    ctx.moveTo(20 * s, 0);
    ctx.lineTo(-12 * s, -8 * s);
    ctx.lineTo(-6 * s, 0);
    ctx.lineTo(-12 * s, 8 * s);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#8b96a3';
    ctx.lineWidth = 1;
    ctx.stroke();
    // Amber cabin.
    ctx.fillStyle = '#e8b34b';
    ctx.beginPath();
    ctx.arc(6 * s, 0, 4.2 * s, 0, 6.2832);
    ctx.fill();
    ctx.restore();
  }

  function drawScanWaves(ctx, view, state) {
    var site = null;
    var progress = 0;
    if (state.scan) {
      site = NW.siteById(state.scan.siteId);
      progress = state.scan.t / state.scan.dur;
    } else if (state.scanFlash > 0) {
      site = NW.siteById(state.scanFlashSite);
      progress = 1 - state.scanFlash;
    }
    if (!site) return;
    var p = NW.worldToScreen(view, site.x, site.y);
    var base = site.r * view.scale;
    ctx.save();
    for (var i = 0; i < 3; i++) {
      var ph = (progress + i / 3) % 1;
      ctx.globalAlpha = (1 - ph) * 0.85;
      ctx.strokeStyle = '#8be28b';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(p.x, p.y, base + ph * 46, 0, 6.2832);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    if (state.scan) {
      ctx.fillStyle = '#8be28b';
      ctx.font = '700 13px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('SCANNING ' + site.name.toUpperCase() + '… ' + Math.round(progress * 100) + '%',
        p.x, p.y - base - 14);
    }
    ctx.restore();
  }

  NW.drawSystem = function (ctx, state, view, time) {
    // Deep-space backdrop over the whole canvas.
    var bg = ctx.createLinearGradient(0, 0, 0, 720);
    bg.addColorStop(0, '#070b18');
    bg.addColorStop(1, '#0a1226');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 1280, 720);
    drawStarfield(ctx, view, time);
    drawLanes(ctx, view);
    drawCurrent(ctx, view, state);
    drawEmber(ctx, view, time);
    var sites = NW.visibleSites(state);
    for (var i = 0; i < sites.length; i++) drawSite(ctx, view, state, sites[i], time);
    drawRoute(ctx, view, state);
    drawTrail(ctx, view, state);
    drawScanWaves(ctx, view, state);
    drawSkiff(ctx, view, state, time);
    // Heat flash on a scrape.
    if (state.flash > 0) {
      ctx.fillStyle = 'rgba(255, 80, 40, ' + (state.flash * 0.25).toFixed(3) + ')';
      ctx.fillRect(0, 0, 1280, 720);
    }
  };
})();
