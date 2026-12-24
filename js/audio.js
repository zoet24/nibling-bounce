'use strict';
// Nibling Bounce. The files load in order and share one set of names. This one has sound effects, the recorded shout and the power-up voices.

// ---------- Sound ----------
let actx = null, master = null, analyser = null, shoutGain = null, musicGain = null, noiseBuf = null;
let shout = null, shoutSrc = null, shoutUntil = 0, levelBuf = null;

function ensureAudio() {
  if (!actx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    actx = new AC();
    master = actx.createGain();
    master.gain.value = 0.9;
    master.connect(actx.destination);
    analyser = actx.createAnalyser();
    analyser.fftSize = 512;
    analyser.connect(master);
    levelBuf = new Uint8Array(analyser.fftSize);
    shoutGain = actx.createGain();
    shoutGain.connect(analyser);
    musicGain = actx.createGain();
    musicGain.gain.value = musicOn ? MUSIC_VOL : 0;
    musicGain.connect(master);
    noiseBuf = actx.createBuffer(1, actx.sampleRate, actx.sampleRate);
    const nd = noiseBuf.getChannelData(0);
    for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
  }
  if (actx.state === 'suspended') actx.resume();
  return actx;
}

function tone(freq, dur, type = 'square', vol = 0.12, slideTo = null, delay = 0) {
  if (!ensureAudio()) return;
  const t0 = actx.currentTime + delay;
  const o = actx.createOscillator(), g = actx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t0);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  g.gain.setValueAtTime(vol, t0);
  g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  o.connect(g); g.connect(master);
  o.start(t0); o.stop(t0 + dur + 0.02);
}

// Keyboards and touch screens can't tell how hard you press, so loudness comes from
// how fast you tap: one calm tap is quiet, frantic flapping is a big shout.
// In flick mode, a harder flick of the phone is louder instead.
let taps = [];
function tapLoudness() {
  const now = performance.now();
  taps = taps.filter(x => now - x < 800);
  taps.push(now);
  return Math.min(1, 0.3 + 0.14 * (taps.length - 1));
}

// Plays the recorded word, sped up for a squeaky chipmunk voice.
// With no recording, a "boing" plays instead.
// If the word is still playing, it keeps going and just gets louder.
const SHOUT_VOL = 0.65;   // the shout sits a little under the music

// The voice changes with the power-up you have. rate: speed and pitch together (1 is the real voice).
// cut: plays only the start of the word. wobble: a shiver in the pitch (times a second, how far).
// echo: a spooky repeat. every: how many flaps between shouts.
const VOICES = {
  normal:   { rate: 1.6,  every: 5 },
  chilli:   { rate: 2.3,  every: 5 },
  ghost:    { rate: 1.15, every: 5, echo: true, wobble: [3, 40] },
  anvil:    { rate: 0.6,  every: 5 },
  burger:   { rate: 0.8,  every: 5 },
  broccoli: { rate: 2.4,  every: 5 },
  feather:  { rate: 1.9,  every: 5, wobble: [2, 60] },
  icecream: { rate: 1.5,  every: 5, wobble: [14, 70] },
};
// With more than one power-up, the first in this list sets the voice
const VOICE_ORDER = ['chilli', 'ghost', 'anvil', 'burger', 'broccoli', 'feather', 'icecream'];
// More of the same power-up pushes the voice further: deeper for burgers and anvils, higher for the rest
const STACK_PITCH = { burger: 0.85, anvil: 0.85, broccoli: 1.15, feather: 1.12, chilli: 1.12 };
const voice = () => {
  const k = VOICE_ORDER.find(k => fx[k] > 0) || 'normal', v = VOICES[k];
  return STACK_PITCH[k] ? { ...v, rate: v.rate * Math.pow(STACK_PITCH[k], n(k) - 1) } : v;
};

// While the chilli lasts, the word plays over and over, short and high, without stopping.
let chilliSrc = null, chilliBoingT = 0;
function updateChilliShout(dt) {
  const on = state === 'play' && fx.chilli > 0;
  if (!actx) return;
  const now = actx.currentTime;
  if (on && shout) {
    if (!chilliSrc) {
      if (shoutSrc) { try { shoutSrc.stop(); } catch (e) {} }
      shoutGain.gain.cancelScheduledValues(now);
      shoutGain.gain.setValueAtTime(SHOUT_VOL * 0.85, now);
      chilliSrc = actx.createBufferSource();
      chilliSrc.buffer = shout;
      chilliSrc.loop = true;
      chilliSrc.connect(shoutGain);
      chilliSrc.start();
    }
    chilliSrc.playbackRate.value = voice().rate;
    shoutUntil = now + 0.1;
  } else if (on) {
    // No recording: a rapid stream of boings instead
    chilliBoingT -= dt;
    if (chilliBoingT <= 0) {
      chilliBoingT = 0.16;
      tone(380 * voice().rate / 1.6, 0.1, 'square', 0.1 * SHOUT_VOL, 1100 * voice().rate / 1.6);
      shoutUntil = now + 0.12; boingVol = 0.8;
    }
  }
  if (!on && chilliSrc) {
    try { chilliSrc.stop(); } catch (e) {}
    chilliSrc = null;
    shoutUntil = now;
  }
}

let boingVol = 1;
function playShout(vol = 1) {
  if (!ensureAudio()) return;
  const now = actx.currentTime, v = voice();
  if (!shout) {
    tone(240 * v.rate / 1.6, v.cut ? 0.1 : 0.2 / Math.min(1, v.rate / 1.6), 'square', 0.12 * vol * SHOUT_VOL, 760 * v.rate / 1.6);
    shoutUntil = now + 0.22;
    boingVol = vol;
    return;
  }
  shoutGain.gain.cancelScheduledValues(now);
  if (shoutSrc && now < shoutUntil && !v.cut) {
    shoutGain.gain.setTargetAtTime(Math.max(vol * SHOUT_VOL, shoutGain.gain.value), now, 0.03);
    return;
  }
  if (shoutSrc && now < shoutUntil) { try { shoutSrc.stop(); } catch (e) {} }   // chilli: each shout cuts off the last
  shoutGain.gain.setValueAtTime(vol * SHOUT_VOL, now);
  const s = actx.createBufferSource();
  s.buffer = shout;
  s.playbackRate.value = v.rate;
  if (v.wobble && s.detune) {
    const lfo = actx.createOscillator(), depth = actx.createGain();
    lfo.frequency.value = v.wobble[0]; depth.gain.value = v.wobble[1] * 10;
    lfo.connect(depth); depth.connect(s.detune);
    lfo.start(now); lfo.stop(now + shout.duration / v.rate + 0.1);
  }
  s.connect(shoutGain);
  if (v.echo) {
    const d = actx.createDelay(1), fb = actx.createGain();
    d.delayTime.value = 0.22; fb.gain.value = 0.45;
    s.connect(d); d.connect(fb); fb.connect(d); d.connect(shoutGain);
  }
  const len = v.cut ? Math.min(v.cut, shout.duration) : shout.duration;
  s.start(now, 0, len);
  shoutSrc = s;
  shoutUntil = now + len / v.rate + (v.echo ? 0.5 : 0);
}

// How loud the shout is right now, 0 to 1. The head opens wider for louder bits.
function shoutLevel() {
  if (!actx || actx.currentTime > shoutUntil) return 0;
  if (!shout) return boingVol;
  analyser.getByteTimeDomainData(levelBuf);
  let sum = 0;
  for (const v of levelBuf) { const x = (v - 128) / 128; sum += x * x; }
  return Math.min(1, Math.sqrt(sum / levelBuf.length) * 4);
}

// Cuts the silence off both ends of the recording and makes it nice and loud.
function tidy(buf) {
  const chans = [];
  for (let c = 0; c < buf.numberOfChannels; c++) chans.push(buf.getChannelData(c));
  const n = buf.length, mono = new Float32Array(n);
  for (const ch of chans) for (let i = 0; i < n; i++) mono[i] += ch[i] / chans.length;
  let peak = 0;
  for (let i = 0; i < n; i++) peak = Math.max(peak, Math.abs(mono[i]));
  if (peak < 0.01) return null;
  const th = peak * 0.08;
  let s = 0, e = n - 1;
  while (s < e && Math.abs(mono[s]) < th) s++;
  while (e > s && Math.abs(mono[e]) < th) e--;
  const pad = Math.floor(buf.sampleRate * 0.04);
  s = Math.max(0, s - pad); e = Math.min(n, e + pad);
  const len = e - s;
  const out = actx.createBuffer(1, len, buf.sampleRate), o = out.getChannelData(0);
  const gain = 0.95 / peak, fade = Math.min(len >> 1, Math.floor(buf.sampleRate * 0.01));
  for (let i = 0; i < len; i++) o[i] = mono[s + i] * gain;
  for (let i = 0; i < fade; i++) { o[i] *= i / fade; o[len - 1 - i] *= i / fade; }
  return out;
}

function decode(ab) {
  return new Promise((res, rej) => {
    const p = actx.decodeAudioData(ab, res, rej);
    if (p && p.then) p.then(res, rej);
  });
}


// Two recordings per player: the shout when you flap, and a sound when you crash.
// Each is saved with the player, so it's still there next time.
let recording = false;
const REC_BTNS = {
  shout: { rec: $('recBtn'), hear: $('hearBtn'), done: 'Got it! You shout that when you flap.' },
  crash: { rec: $('recCrashBtn'), hear: $('hearCrashBtn'), done: 'Got it! That plays when you crash.' },
};

async function record(kind) {
  if (recording) return;
  const btns = REC_BTNS[kind];
  ensureAudio();
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || !window.MediaRecorder) {
    say("This browser can't record here. You'll go BOING instead!");
    return;
  }
  let stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
  } catch (e) {
    say("If you were asked, allow the microphone and press Record again. If not, it doesn't work here: open the game in a web browser, or just play and go BOING!");
    return;
  }
  recording = true;
  Object.values(REC_BTNS).forEach(b => { b.rec.disabled = true; });
  const chunks = [];
  const rec = new MediaRecorder(stream);
  rec.ondataavailable = e => { if (e.data && e.data.size) chunks.push(e.data); };
  rec.onstop = async () => {
    stream.getTracks().forEach(tr => tr.stop());
    recording = false;
    Object.values(REC_BTNS).forEach(b => { b.rec.disabled = false; });
    btns.rec.innerHTML = '&#9679; Again';
    try {
      const ab = await new Blob(chunks, { type: rec.mimeType || 'audio/webm' }).arrayBuffer();
      const cleaned = tidy(await decode(ab));
      if (!cleaned) { say("I didn't hear anything. Try shouting louder!"); return; }
      if (kind === 'shout') { shout = cleaned; playShout(); }
      else { crashSound = cleaned; playCrash(); }
      btns.hear.disabled = false;
      say(btns.done);
      saveSound(kind, cleaned);
    } catch (e) {
      say("Hmm, that didn't work. Try again!");
    }
  };
  rec.start();
  let left = 3;
  btns.rec.textContent = 'Recording ' + left;
  say(kind === 'shout' ? 'Shout your word NOW!' : 'Make your crash sound NOW!');
  const iv = setInterval(() => {
    left--;
    if (left > 0) btns.rec.textContent = 'Recording ' + left;
    else { clearInterval(iv); rec.stop(); }
  }, 1000);
}

// The crash sound plays in the player's own voice, a touch higher
let crashSound = null;
function playCrash() {
  if (!crashSound || !ensureAudio()) return false;
  const s = actx.createBufferSource(), g = actx.createGain();
  s.buffer = crashSound;
  s.playbackRate.value = 1.15;
  g.gain.value = SHOUT_VOL;
  s.connect(g); g.connect(master);
  s.start();
  return true;
}

// Recordings are saved as plain numbers, and turned back into sound when a player is loaded.
function soundToData(buf) { return { rate: buf.sampleRate, data: buf.getChannelData(0).slice() }; }
function dataToSound(d) {
  if (!d || !d.data || !d.data.length) return null;
  try {
    let b;
    if (typeof AudioBuffer === 'function') {
      try { b = new AudioBuffer({ length: d.data.length, sampleRate: d.rate, numberOfChannels: 1 }); } catch (e) {}
    }
    if (!b) { if (!ensureAudio()) return null; b = actx.createBuffer(1, d.data.length, d.rate); }
    b.getChannelData(0).set(d.data);
    return b;
  } catch (e) { return null; }
}
