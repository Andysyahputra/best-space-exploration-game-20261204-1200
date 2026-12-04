/* Nacre Wake — synthesized sound only (Web Audio, created after first input).
   No audio files, no network: a quiet drone, thrust ticks, scan tones, a finding chime. */
var NW = NW || {};
(function () {
  'use strict';

  var ctx = null;
  var master = null;
  var droneOsc = null;
  var droneOsc2 = null;
  var thrustGain = null;
  var thrustSrc = null;
  var muted = false;
  var started = false;

  function ensureContext() {
    if (started) return;
    started = true;
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : 0.5;
      master.connect(ctx.destination);
      // Quiet two-voice drone.
      droneOsc = ctx.createOscillator();
      droneOsc.type = 'sine';
      droneOsc.frequency.value = 55;
      droneOsc2 = ctx.createOscillator();
      droneOsc2.type = 'sine';
      droneOsc2.frequency.value = 82.5;
      var dg = ctx.createGain();
      dg.gain.value = 0.05;
      droneOsc.connect(dg);
      droneOsc2.connect(dg);
      dg.connect(master);
      droneOsc.start();
      droneOsc2.start();
      // Looping filtered noise for thrust, silent until thrusting.
      var len = ctx.sampleRate;
      var buf = ctx.createBuffer(1, len, ctx.sampleRate);
      var data = buf.getChannelData(0);
      for (var i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      thrustSrc = ctx.createBufferSource();
      thrustSrc.buffer = buf;
      thrustSrc.loop = true;
      var filt = ctx.createBiquadFilter();
      filt.type = 'lowpass';
      filt.frequency.value = 420;
      thrustGain = ctx.createGain();
      thrustGain.gain.value = 0;
      thrustSrc.connect(filt);
      filt.connect(thrustGain);
      thrustGain.connect(master);
      thrustSrc.start();
    } catch (e) {
      ctx = null;
    }
  }

  function tone(freq, dur, vol, when, type) {
    if (!ctx || !master) return;
    var t0 = ctx.currentTime + (when || 0);
    var o = ctx.createOscillator();
    o.type = type || 'sine';
    o.frequency.value = freq;
    var g = ctx.createGain();
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(vol, t0 + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g);
    g.connect(master);
    o.start(t0);
    o.stop(t0 + dur + 0.05);
  }

  NW.audio = {
    unlock: function () { ensureContext(); if (ctx && ctx.state === 'suspended') ctx.resume(); },
    setMuted: function (m) {
      muted = !!m;
      if (master && ctx) master.gain.setTargetAtTime(muted ? 0 : 0.5, ctx.currentTime, 0.05);
    },
    isMuted: function () { return muted; },
    setThrust: function (on, boost) {
      if (!ctx || !thrustGain) return;
      thrustGain.gain.setTargetAtTime(on ? (boost ? 0.16 : 0.08) : 0, ctx.currentTime, 0.08);
    },
    scanTick: function () { tone(660, 0.12, 0.12, 0, 'triangle'); },
    scanDone: function () {
      tone(523.25, 0.18, 0.14, 0, 'sine');
      tone(659.25, 0.18, 0.14, 0.09, 'sine');
      tone(783.99, 0.3, 0.14, 0.18, 'sine');
    },
    finding: function () {
      tone(880, 0.22, 0.12, 0, 'sine');
      tone(1174.66, 0.34, 0.12, 0.1, 'sine');
    },
    scrape: function () { tone(140, 0.25, 0.18, 0, 'sawtooth'); },
    dock: function () {
      tone(392, 0.2, 0.13, 0, 'sine');
      tone(523.25, 0.2, 0.13, 0.12, 'sine');
      tone(659.25, 0.4, 0.13, 0.24, 'sine');
    },
    denied: function () { tone(220, 0.15, 0.12, 0, 'square'); }
  };
})();
