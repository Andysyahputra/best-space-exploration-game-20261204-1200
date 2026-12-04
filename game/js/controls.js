/* Nacre Wake — keyboard and pointer input.
   W/A/D thrust and rotate, S braking pulse, Shift+W boost, Space scan, E dock,
   Esc pause, M mute, R restart. Mouse click selects a destination. */
var NW = NW || {};
(function () {
  'use strict';

  NW.keys = {};
  NW.pointer = { x: 0, y: 0, clicked: false };
  NW.requestScan = false;
  NW.requestDock = false;
  NW.requestRestart = false;

  // Deterministic screenshot hook: ?shot=cover|map|scan|return (read once at startup).
  NW.shot = null;
  try {
    var q = new URLSearchParams(window.location.search);
    var s = q.get('shot');
    if (s === 'cover' || s === 'map' || s === 'scan' || s === 'return') NW.shot = s;
  } catch (e) {
    NW.shot = null;
  }

  function isGameKey(code) {
    return code === 'KeyW' || code === 'KeyA' || code === 'KeyD' || code === 'KeyS' ||
      code === 'Space' || code === 'KeyE' || code === 'KeyM' || code === 'KeyR' ||
      code === 'Escape' || code === 'ShiftLeft' || code === 'ShiftRight' || code === 'ArrowUp' ||
      code === 'ArrowLeft' || code === 'ArrowRight' || code === 'ArrowDown';
  }

  window.addEventListener('keydown', function (ev) {
    NW.audio.unlock();
    if (isGameKey(ev.code)) ev.preventDefault();
    if (ev.repeat) return;
    NW.keys[ev.code] = true;
    if (ev.code === 'Space') NW.requestScan = true;
    if (ev.code === 'KeyE') NW.requestDock = true;
    if (ev.code === 'KeyR') NW.requestRestart = true;
    if (ev.code === 'KeyM') NW.toggleMute();
    if (ev.code === 'Escape') NW.togglePause();
  });

  window.addEventListener('keyup', function (ev) {
    NW.keys[ev.code] = false;
  });

  window.addEventListener('blur', function () {
    for (var k in NW.keys) NW.keys[k] = false;
  });

  window.addEventListener('pointerdown', function (ev) {
    NW.audio.unlock();
    NW.pointer.x = ev.clientX;
    NW.pointer.y = ev.clientY;
    NW.pointer.clicked = true;
  });

  // Read the held keys as one input snapshot for this frame.
  NW.readInput = function () {
    var k = NW.keys;
    return {
      thrust: !!(k.KeyW || k.ArrowUp),
      left: !!(k.KeyA || k.ArrowLeft),
      right: !!(k.KeyD || k.ArrowRight),
      brake: !!k.KeyS || !!k.ArrowDown,
      boost: !!((k.ShiftLeft || k.ShiftRight) && (k.KeyW || k.ArrowUp))
    };
  };
})();
