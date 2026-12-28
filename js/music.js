'use strict';
// Nibling Bounce. The files load in order and share one set of names. This one has the chiptune background music.

// ---------- Music ----------
// A chiptune loop. It gets faster and wilder the further you fly:
// the tempo climbs, the key creeps up and notes start to go random.
// In a storm they jump octaves, the drums fill in and a squealing arpeggio joins.
const MUSIC_VOL = 0.42;
let musicOn = store.get('nibling-bounce-music') !== 'off';
let musicPlaying = false, nextNote = 0, step = 0, musicTimer = null;

const CHORDS = [
  { root: 0, tones: [0, 4, 7, 12, 16] },    // C
  { root: -3, tones: [0, 3, 7, 12, 15] },   // A minor
  { root: -7, tones: [0, 4, 7, 12, 16] },   // F
  { root: -5, tones: [0, 4, 7, 12, 16] },   // G
];
const MOTIF_A = [0, -1, 2, -1, 1, -1, 2, 3, -1, 2, 1, -1, 0, -1, 1, -1];
const MOTIF_B = [3, -1, 2, 1, -1, 2, -1, 0, 4, -1, 3, -1, 2, 1, 0, -1];

const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
// Both step up at each coin cloud along with the game's speed
// A storm pushes both right up while it lasts. Without one the wildness stops at 0.4, so it always calms down again after.
// The speed-up stops at BUILD_TOP for the same reason, though the game keeps getting faster.
const chaos = () => Math.min(0.4, gear * 0.06) + (storm > 0 ? 0.6 : 0);
const bpm = () => Math.min(280, 118 * Math.min(BUILD_TOP, gearFactor()) * speedMul * (storm > 0 ? 1.25 : 1));

// How many semitones the key has crept up
const keyShift = () => Math.floor(chaos() * 4);

function mNote(m, time, dur, type, vol, detune = 0) {
  const o = actx.createOscillator(), g = actx.createGain();
  o.type = type; o.frequency.value = mtof(m); o.detune.value = detune;
  g.gain.setValueAtTime(0.0001, time);
  g.gain.linearRampToValueAtTime(vol, time + 0.005);
  g.gain.exponentialRampToValueAtTime(0.0001, time + dur);
  o.connect(g); g.connect(musicGain);
  o.start(time); o.stop(time + dur + 0.02);
}

function mNoise(time, dur, vol, cutoff) {
  const s = actx.createBufferSource(), f = actx.createBiquadFilter(), g = actx.createGain();
  s.buffer = noiseBuf;
  f.type = 'highpass'; f.frequency.value = cutoff;
  g.gain.setValueAtTime(vol, time);
  g.gain.exponentialRampToValueAtTime(0.0001, time + dur);
  s.connect(f); f.connect(g); g.connect(musicGain);
  s.start(time, Math.random() * 0.5); s.stop(time + dur + 0.02);
}

function mKick(time) {
  const o = actx.createOscillator(), g = actx.createGain();
  o.frequency.setValueAtTime(150, time);
  o.frequency.exponentialRampToValueAtTime(45, time + 0.12);
  g.gain.setValueAtTime(0.5, time);
  g.gain.exponentialRampToValueAtTime(0.0001, time + 0.15);
  o.connect(g); g.connect(musicGain);
  o.start(time); o.stop(time + 0.17);
}

function playStep(s, time) {
  const c = chaos(), bar = Math.floor(s / 16) % 4, i = s % 16, ch = CHORDS[bar];
  const key = 60 + keyShift() + ch.root;
  const len = 60 / bpm() / 4;

  if (i % 8 === 0) mKick(time);
  if (i % 8 === 4) mNoise(time, 0.12, 0.25, 1500);
  if (i % 2 === 0 || c > 0.3) mNoise(time, 0.03, 0.07 + c * 0.05, 7000);
  if (c > 0.55 && Math.random() < c * 0.25) mNoise(time, 0.06, 0.2, 2500);

  if (i % 4 === 0 || (c > 0.4 && i % 2 === 0)) {
    mNote(key - 24 + (c > 0.6 && Math.random() < 0.3 ? 12 : 0), time, len * 1.8, 'triangle', 0.35);
  }

  let idx = (bar % 2 ? MOTIF_B : MOTIF_A)[i];
  if (idx < 0 && Math.random() < c * 0.6) idx = (Math.random() * 5) | 0;
  if (idx >= 0) {
    if (Math.random() < c * 0.5) idx = (Math.random() * 5) | 0;
    let m = key + ch.tones[idx];
    if (Math.random() < c * 0.35) m += Math.random() < 0.5 ? 12 : -12;
    mNote(m, time, len * 0.9, 'square', 0.1, (Math.random() - 0.5) * c * 80);
  }

  if (c > 0.7 && i % 2 === 1) mNote(key + 12 + ch.tones[(s * 3) % 5], time, len * 0.5, 'sawtooth', 0.04 * c);
}

function scheduler() {
  if (!musicPlaying || !actx || document.hidden) return;   // quiet while you're in another tab or app
  if (nextNote < actx.currentTime - 0.2) nextNote = actx.currentTime + 0.05;   // tab was asleep
  while (nextNote < actx.currentTime + 0.12) {
    playStep(step, nextNote);
    nextNote += 60 / bpm() / 4;
    step = (step + 1) % 64;
  }
}

function startMusic() {
  if (!ensureAudio()) return;
  musicPlaying = true;
  step = 0;
  nextNote = actx.currentTime + 0.05;
  setMusicLevel();
  if (!musicTimer) musicTimer = setInterval(scheduler, 25);
}

function stopMusic() { musicPlaying = false; }

// It also plays, a bit softer, on the start screen, Customise and the leaderboard. Recording a shout pauses it.
const MENU_VOL = 0.6;   // compared with during a game
const musicLevel = () => musicOn && !recording ? MUSIC_VOL * (state === 'menu' ? MENU_VOL : 1) : 0;
function setMusicLevel() {
  if (musicGain) musicGain.gain.setTargetAtTime(musicLevel(), actx.currentTime, 0.05);
}

// Browsers only allow sound after the first tap or key press, so the start screen's music waits for that
function menuMusic() {
  if (state !== 'menu') return;
  if (musicPlaying) ensureAudio(); else startMusic();
}
addEventListener('click', menuMusic, true);
addEventListener('keydown', menuMusic, true);

function setMusic(on) {
  musicOn = on;
  store.set('nibling-bounce-music', on ? 'on' : 'off');
  muteBtn.innerHTML = on ? '&#9835;&nbsp;Music on' : '&#9835;&nbsp;Music off';
  muteBtn.classList.toggle('off', !on);
  setMusicLevel();
}
setMusic(musicOn);
