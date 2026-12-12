/* Makarya — ses: dosya yok, her şey anında sentezlenir (lisans ve boyut derdi yok). Açma/kapama kayıtlıdır. */
var Snd = (function () {
  var ac = null, master = null, muted = false;
  try { muted = localStorage.getItem("makarya-ses") === "0"; } catch (e) {}
  function ctx() {
    try {
      if (!ac) {
        ac = new (window.AudioContext || window.webkitAudioContext)();
        master = ac.createGain(); master.gain.value = 0.9; master.connect(ac.destination);
      }
      if (ac.state === "suspended") ac.resume();
    } catch (e) { ac = null; }
    return ac;
  }
  function tone(f, d, type, g, delay, slide) {
    if (muted) return; var a = ctx(); if (!a) return;
    try {
      var t0 = a.currentTime + (delay || 0), o = a.createOscillator(), v = a.createGain();
      o.type = type || "sine"; o.frequency.setValueAtTime(f, t0);
      if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, slide), t0 + d);
      v.gain.setValueAtTime(0.0001, t0); v.gain.linearRampToValueAtTime(g || 0.15, t0 + 0.01);
      v.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
      o.connect(v); v.connect(master); o.start(t0); o.stop(t0 + d + 0.03);
    } catch (e) {}
  }
  function noise(d, g, delay, fc) {
    if (muted) return; var a = ctx(); if (!a) return;
    try {
      var t0 = a.currentTime + (delay || 0), n = Math.floor(a.sampleRate * d), buf = a.createBuffer(1, n, a.sampleRate), ch = buf.getChannelData(0);
      for (var i = 0; i < n; i++) ch[i] = (Math.random() * 2 - 1) * (1 - i / n);
      var s = a.createBufferSource(), f = a.createBiquadFilter(), v = a.createGain();
      f.type = "bandpass"; f.frequency.value = fc || 2400; v.gain.value = g || 0.12;
      s.buffer = buf; s.connect(f); f.connect(v); v.connect(master); s.start(t0);
    } catch (e) {}
  }
  var API = {
    isMuted: function () { return muted; },
    toggle: function () { muted = !muted; try { localStorage.setItem("makarya-ses", muted ? "0" : "1"); } catch (e) {} if (!muted) API.tap(); return !muted; },
    /* iOS'ta sessiz anahtarı açıksa çalmaz; bu normaldir. Ses bağlamı ilk dokunuşta açılır. */
    unlock: function () { if (!muted) ctx(); },
    tone: tone,
    tap: function () { tone(620, 0.06, "triangle", 0.09); },
    page: function () { tone(330, 0.05, "sine", 0.05); },
    tick: function () { tone(900 + Math.random() * 500, 0.03, "square", 0.04); noise(0.03, 0.05, 0, 3500); },
    roll: function () { for (var i = 0; i < 9; i++) { noise(0.04, 0.07, i * 0.07 + Math.random() * 0.02, 1800 + Math.random() * 2500); tone(260 + Math.random() * 300, 0.04, "square", 0.025, i * 0.07); } },
    outcome: function (o) {
      if (o === "crit") { [523, 659, 784, 1047].forEach(function (f, i) { tone(f, 0.28, "triangle", 0.15, i * 0.09); }); tone(1568, 0.5, "sine", 0.08, 0.36); }
      else if (o === "win") { tone(523, 0.16, "triangle", 0.14); tone(784, 0.3, "triangle", 0.14, 0.1); }
      else if (o === "mid") { tone(440, 0.18, "triangle", 0.11); tone(392, 0.28, "triangle", 0.1, 0.12); }
      else if (o === "fail") { tone(300, 0.2, "sawtooth", 0.09, 0, 200); tone(220, 0.3, "sawtooth", 0.08, 0.14, 150); }
      else if (o === "bad") { tone(180, 0.5, "sawtooth", 0.13, 0, 70); noise(0.4, 0.1, 0, 300); tone(90, 0.6, "sine", 0.14, 0.1); }
      else { API.page(); }
    },
    kavsak: function () { tone(196, 0.5, "triangle", 0.12); tone(294, 0.6, "triangle", 0.1, 0.12); tone(392, 0.9, "sine", 0.09, 0.28); },
    chapter: function () { [392, 494, 587, 784].forEach(function (f, i) { tone(f, 0.45, "sine", 0.1, i * 0.14); }); },
    toll: function () { for (var i = 0; i < 3; i++) { tone(110, 1.6, "sine", 0.2, i * 1.3); tone(220, 1.2, "sine", 0.07, i * 1.3); } },
    life: function () { [523, 659, 784, 659, 784, 1047].forEach(function (f, i) { tone(f, 0.3, "triangle", 0.12, i * 0.11); }); }
  };
  document.addEventListener("pointerdown", API.unlock, { once: true, passive: true });
  try { if (navigator.audioSession) navigator.audioSession.type = "ambient"; } catch (e) {}
  return API;
})();
