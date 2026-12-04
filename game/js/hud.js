/* Nacre Wake — HUD: fuel and clock bar, findings count, discovery log, prompts,
   pause overlay and the debrief panel. Everything is drawn on the canvas so the
   screenshots carry the whole interface. */
var NW = NW || {};
(function () {
  'use strict';

  var TOP_BAR = 56;
  var LOG_STRIP = 72;

  function drawTopBar(ctx, state) {
    ctx.fillStyle = 'rgba(4, 7, 16, 0.92)';
    ctx.fillRect(0, 0, 1280, TOP_BAR);
    ctx.fillStyle = 'rgba(255, 209, 102, 0.25)';
    ctx.fillRect(0, TOP_BAR - 1, 1280, 1);

    // Title.
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffe9a0';
    ctx.font = '700 19px system-ui, sans-serif';
    ctx.fillText('NACRE WAKE', 18, 24);
    ctx.fillStyle = '#8fa3c8';
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillText('survey skiff · Ember system', 18, 42);

    // Fuel bar.
    var fx = 250;
    var fw = 230;
    ctx.fillStyle = '#cfe0ff';
    ctx.font = '600 13px system-ui, sans-serif';
    ctx.fillText('FUEL', fx, 24);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.fillRect(fx + 48, 12, fw, 16);
    var frac = Math.max(0, state.fuel / NW.FUEL_MAX);
    ctx.fillStyle = frac > 0.5 ? '#8be28b' : (frac > 0.25 ? '#ffd166' : '#ff6b4a');
    ctx.fillRect(fx + 48, 12, fw * frac, 16);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.lineWidth = 1;
    ctx.strokeRect(fx + 48, 12, fw, 16);
    ctx.fillStyle = '#e8ecf5';
    ctx.font = '700 13px system-ui, sans-serif';
    ctx.fillText(Math.round(state.fuel) + '', fx + 48 + fw + 8, 25);

    // Clock.
    var cx = 640;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#cfe0ff';
    ctx.font = '600 13px system-ui, sans-serif';
    ctx.fillText('CLOCK', cx, 24);
    ctx.fillStyle = state.clock < 60 ? '#ff6b4a' : '#ffffff';
    ctx.font = '700 24px system-ui, sans-serif';
    ctx.fillText(NW.formatClock(state.clock), cx, 48);

    // Findings count.
    var rx = 1280 - 18;
    ctx.textAlign = 'right';
    ctx.fillStyle = '#cfe0ff';
    ctx.font = '600 13px system-ui, sans-serif';
    ctx.fillText('FINDINGS', rx, 24);
    ctx.fillStyle = '#8be28b';
    ctx.font = '700 24px system-ui, sans-serif';
    ctx.fillText(state.findings.length + ' / ' + NW.FINDINGS_NEEDED + '+', rx, 48);

    // Objective line, right of the fuel bar.
    ctx.textAlign = 'left';
    ctx.fillStyle = '#8fa3c8';
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillText('Record ' + NW.FINDINGS_NEEDED + ' findings, then dock at Latch Buoy', fx, 46);

    if (state.muted) {
      ctx.textAlign = 'right';
      ctx.fillStyle = '#8fa3c8';
      ctx.font = '600 12px system-ui, sans-serif';
      ctx.fillText('MUTED (M)', 1280 - 150, 24);
    }
  }

  function drawLogStrip(ctx, state) {
    var y0 = 720 - LOG_STRIP;
    ctx.fillStyle = 'rgba(4, 7, 16, 0.92)';
    ctx.fillRect(0, y0, 1280, LOG_STRIP);
    ctx.fillStyle = 'rgba(255, 209, 102, 0.25)';
    ctx.fillRect(0, y0, 1280, 1);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#8fa3c8';
    ctx.font = '700 11px system-ui, sans-serif';
    ctx.fillText('DISCOVERY LOG', 18, y0 + 16);
    ctx.font = '13px system-ui, sans-serif';
    var lines = state.log.slice(-3);
    for (var i = 0; i < lines.length; i++) {
      ctx.fillStyle = i === lines.length - 1 ? '#e8ecf5' : '#9fb0cc';
      ctx.fillText(lines[i], 18, y0 + 34 + i * 17);
    }
  }

  function currentPrompt(state) {
    if (state.phase !== 'fly') return '';
    if (state.scan) return 'Scanning… hold position.';
    var target = NW.scanTarget(state);
    if (target) return 'SPACE — scan ' + target.name + '  ·  ' + target.blurb;
    var home = NW.siteById('latch');
    var sk = state.skiff;
    if (Math.hypot(sk.x - home.x, sk.y - home.y) < NW.DOCK_RANGE) {
      if (state.findings.length >= NW.FINDINGS_NEEDED) return 'E — dock at Latch Buoy and finish the survey';
      return 'Latch Buoy — refuelling… record ' + (NW.FINDINGS_NEEDED - state.findings.length) +
        ' more finding' + (NW.FINDINGS_NEEDED - state.findings.length > 1 ? 's' : '') + ' first (E to dock)';
    }
    if (state.selected) {
      var site = NW.siteById(state.selected);
      var fc = NW.forecast(state, site);
      return 'W thrust · A/D steer · S brake · Shift+W boost — fly to ' + site.name +
        ' (~' + fc.fuel + ' fuel, ~' + fc.time + 's)';
    }
    return 'Click a site to see its route forecast — W thrust · A/D steer · S brake · Shift+W boost · Space scan';
  }

  function drawPrompt(ctx, state) {
    if (state.phase !== 'fly') return;
    var text = currentPrompt(state);
    if (!text) return;
    ctx.font = '600 13px system-ui, sans-serif';
    var w = ctx.measureText(text).width;
    var x = (1280 - w) / 2;
    var y = 720 - LOG_STRIP - 26;
    ctx.fillStyle = 'rgba(5, 8, 18, 0.82)';
    ctx.fillRect(x - 10, y - 16, w + 20, 24);
    ctx.strokeStyle = 'rgba(255, 209, 102, 0.45)';
    ctx.strokeRect(x - 10, y - 16, w + 20, 24);
    ctx.fillStyle = '#ffe9a0';
    ctx.textAlign = 'left';
    ctx.fillText(text, x, y + 1);
  }

  function drawPause(ctx) {
    ctx.fillStyle = 'rgba(4, 7, 16, 0.72)';
    ctx.fillRect(0, 0, 1280, 720);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffe9a0';
    ctx.font = '700 44px system-ui, sans-serif';
    ctx.fillText('PAUSED', 640, 340);
    ctx.fillStyle = '#cfe0ff';
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillText('Esc to resume · M mute · R restart', 640, 380);
  }

  function drawDebrief(ctx, state) {
    var r = state.rating;
    ctx.fillStyle = 'rgba(4, 7, 16, 0.78)';
    ctx.fillRect(0, 0, 1280, 720);
    var pw = 600;
    var ph = 470;
    var px = (1280 - pw) / 2;
    var py = (720 - ph) / 2;
    ctx.fillStyle = '#0b1224';
    ctx.fillRect(px, py, pw, ph);
    ctx.strokeStyle = r.failed ? '#ff6b4a' : '#ffd166';
    ctx.lineWidth = 2;
    ctx.strokeRect(px, py, pw, ph);

    ctx.textAlign = 'center';
    ctx.fillStyle = r.failed ? '#ff6b4a' : '#ffe9a0';
    ctx.font = '700 30px system-ui, sans-serif';
    ctx.fillText(state.failed ? 'SURVEY FAILED' : 'SURVEY COMPLETE', 640, py + 52);
    ctx.fillStyle = r.failed ? '#ff9d8a' : '#8be28b';
    ctx.font = '700 84px system-ui, sans-serif';
    ctx.fillText(r.grade, 640, py + 150);
    ctx.fillStyle = '#e8ecf5';
    ctx.font = '600 18px system-ui, sans-serif';
    ctx.fillText(r.title + ' — ' + r.score + ' points', 640, py + 186);

    // Findings list.
    ctx.textAlign = 'left';
    ctx.font = '600 15px system-ui, sans-serif';
    var ly = py + 224;
    ctx.fillStyle = '#8fa3c8';
    ctx.fillText('FINDINGS RETURNED', px + 36, ly);
    ly += 26;
    if (state.findings.length === 0) {
      ctx.fillStyle = '#9fb0cc';
      ctx.fillText('None — the log came back empty.', px + 36, ly);
      ly += 24;
    }
    for (var i = 0; i < state.findings.length; i++) {
      var site = NW.siteById(state.findings[i]);
      ctx.fillStyle = '#e8ecf5';
      ctx.fillText('✓  ' + site.name + ' — ' + site.finding, px + 36, ly);
      ctx.textAlign = 'right';
      ctx.fillStyle = '#8be28b';
      ctx.fillText('+' + site.value, px + pw - 36, ly);
      ctx.textAlign = 'left';
      ly += 24;
    }
    ly += 8;
    ctx.fillStyle = '#8fa3c8';
    ctx.fillText('Fuel left +' + r.fuelBonus + '   ·   Time left +' + r.timeBonus +
      (r.extraBonus > 0 ? '   ·   Extra findings +' + r.extraBonus : ''), px + 36, ly);
    ly += 30;
    ctx.fillStyle = '#cfe0ff';
    ctx.font = '14px system-ui, sans-serif';
    ctx.fillText('Fuel ' + Math.round(state.fuel) + '  ·  Clock ' + NW.formatClock(state.clock) +
      '  ·  ' + state.findings.length + ' finding' + (state.findings.length === 1 ? '' : 's'),
      px + 36, ly);
    ly += 44;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#8fa3c8';
    ctx.font = '600 14px system-ui, sans-serif';
    ctx.fillText('Press R to fly another survey', 640, ly);
  }

  NW.drawHUD = function (ctx, state) {
    drawTopBar(ctx, state);
    drawLogStrip(ctx, state);
    drawPrompt(ctx, state);
    if (state.paused) drawPause(ctx);
    if (state.phase === 'debrief') drawDebrief(ctx, state);
  };
})();
