'use strict';
// Nibling Bounce. The files load in order and share one set of names. This one has power-ups, difficulty, storms, spawning and the update loop.

// ---------- Power-ups ----------
// weight: how often it turns up. time: seconds it lasts (the shield lasts until it pops).
const POWERS = {
  burger:   { weight: 14, time: 7, say: 'BIG & SLOW!',   col: '#ffcc33' },
  broccoli: { weight: 14, time: 7, say: 'TINY & FAST!',  col: '#5fe07a' },
  shield:   { weight: 10, time: 0, say: 'SHIELD!',       col: '#7fd3ff' },
  magnet:   { weight: 10, time: 8, say: 'COIN MAGNET!',  col: '#ff6b6b' },
  chilli:   { weight: 9,  time: 4, say: 'HOT HOT HOT! x2 POINTS', col: '#ff7a1a' },
  icecream: { weight: 9,  time: 5, say: 'BRAIN FREEZE! FLIPPED!', col: '#9fe4ff' },
  feather:  { weight: 9,  time: 6, say: 'FLOATY!',       col: '#ffffff' },
  anvil:    { weight: 8,  time: 5, say: 'HEAVY!',        col: '#b0b0c0' },
  ghost:    { weight: 5,  time: 4, say: 'GHOST MODE!',   col: '#e0e0ff' },
  heart:    { weight: 6,  time: 0, say: '+1 HEART!',     col: '#ff6b8a' },
};
// Eating the same thing again while it's still working stacks it, up to 3 times:
// two burgers make you extra big, three make you huge. Each ice cream flips you over again, and ghost lasts longer instead.
const MAX_STACK = 3;
const STACK_SAY = {
  burger:   ['BIG & SLOW!', 'BIGGER & SLOWER!', 'MEGA HUGE!'],
  broccoli: ['TINY & FAST!', 'TINIER & FASTER!', 'TEENY WEENY!'],
  chilli:   ['HOT HOT HOT! x2 POINTS', 'HOTTER! x3 POINTS', 'VOLCANO! x4 POINTS'],
  feather:  ['FLOATY!', 'FLOATIER!', 'SUPER FLOATY!'],
  anvil:    ['HEAVY!', 'HEAVIER!', 'MEGA HEAVY!'],
  magnet:   ['COIN MAGNET!', 'SUPER MAGNET!', 'MEGA MAGNET!'],
  icecream: ['BRAIN FREEZE! FLIPPED!', 'DOUBLE FREEZE! RIGHT WAY UP!', 'TRIPLE FREEZE! FLIPPED!'],
  ghost:    ['GHOST MODE!', 'MORE GHOST!', 'SUPER GHOST!'],
  shield:   ['SHIELD!', 'DOUBLE SHIELD!', 'TRIPLE SHIELD!'],
};
const EXTENDS = { ghost: true };
let stacks = {};
// Each one you eat has its own timer, so a stack wears off one at a time. Seconds left, soonest to run out first.
// Shields have no timer, and ghost just lasts longer.
const noLayers = () => ({ burger: [], broccoli: [], magnet: [], chilli: [], feather: [], anvil: [], icecream: [] });
let layers = noLayers();
function updateLayers(dt) {
  const iced = layers.icecream.length;
  for (const k in layers) {
    layers[k] = layers[k].map(s => s - dt).filter(s => s > 0);
    stacks[k] = layers[k].length;
    fx[k] = layers[k][stacks[k] - 1] || 0;
  }
  // An ice cream running out while another still works flips you over again, so say so
  const left = layers.icecream.length;
  if (state === 'play' && left && left < iced) popup(flipped() ? 'FLIPPED AGAIN!' : 'RIGHT WAY UP!', POWERS.icecream.col, 14);
}
// How many of a power-up are working right now (0 when it has run out)
const n = k => k === 'shield' ? (stacks.shield || 0) : fx[k] > 0 ? (stacks[k] || 1) : 0;
// Picks the value for the current stack: pick('burger', [normal, 1 burger, 2 burgers, 3 burgers])
const pick = (k, vals) => vals[Math.min(n(k), vals.length - 1)];

const OPPOSITES = { burger: 'broccoli', broccoli: 'burger', feather: 'anvil', anvil: 'feather' };

function randomPower() {
  const total = Object.values(POWERS).reduce((a, p) => a + p.weight, 0);
  let r = Math.random() * total;
  for (const [k, p] of Object.entries(POWERS)) { r -= p.weight; if (r <= 0) return k; }
  return 'burger';
}

// ---------- Game state ----------
// Flappy-style: each tap flaps you up a bit, gravity pulls you down quickly.
// Each difficulty sets the physics, how wide the gaps are, how fast it speeds up,
// how many hearts you get and how much every point is worth.
//   gap0 / gapMin: gap size at the start / at its tightest, reached after rampDist of flying
//   space: extra distance between columns   twoGap: chance a column has a second, tighter gap
//   gearUp: how much faster the game gets at each coin cloud (0.08 is 8% faster each time)
//   creep: the same, once it's 1.9 times the starting speed. It's much smaller, but it never stops
//   moveAfter: seconds of play before new columns start sliding up and down (0 is never)
//   moveMax: how far they end up sliding each way, once fully built up
//   calm: shortest and longest wait between storms, in seconds   gust: how fast storms blow you up or down, in game pixels a second
//   sway: how far they blow you left or right, in game pixels
//   grow: how much windier storms get in the end (0.5 is half as windy again)   longer: how many seconds longer they get in the end
const DIFFS = {
  easy:   { name: 'Easy',   hearts: 4, mult: 1, gravity: 850,  flap: -275, maxFall: 340, speed0: 100, gearUp: 0.06, creep: 0.01,
            gap0: 138, gapMin: 112, rampDist: 14000, space: 165, twoGap: 0.35, moveAfter: 0, moveMax: 0,
            calm: [45, 70], gust: 45, sway: 24, grow: 0.3, longer: 5 },
  medium: { name: 'Medium', hearts: 3, mult: 2, gravity: 1000, flap: -290, maxFall: 400, speed0: 108, gearUp: 0.08, creep: 0.012,
            gap0: 120, gapMin: 94,  rampDist: 11000, space: 140, twoGap: 0.3, moveAfter: 120, moveMax: 26,
            calm: [35, 55], gust: 60, sway: 32, grow: 0.5, longer: 8 },
  hard:   { name: 'Hard',   hearts: 2, mult: 3, gravity: 1100, flap: -300, maxFall: 430, speed0: 115, gearUp: 0.065, creep: 0.014,
            gap0: 108, gapMin: 80,  rampDist: 17000, space: 125, twoGap: 0.2, moveAfter: 60, moveMax: 34,
            calm: [25, 40], gust: 66, sway: 36, grow: 0.6, longer: 10 },
};
// gear counts the coin clouds passed. Each one makes the game, the scenery and the music faster.
// The speed climbs to 1.9 times where it started, then keeps creeping up for as long as you last.
let gear = 0, baseSpeed = 100;
const BUILD_TOP = 1.9;
const gearFactor = () => {
  const g = (BUILD_TOP - 1) / D.gearUp;   // how many clouds the main build-up takes
  return 1 + D.gearUp * Math.min(gear, g) + D.creep * Math.max(0, gear - g);
};
let diff = DIFFS[store.get('nibling-bounce-diff')] ? store.get('nibling-bounce-diff') : 'easy';
let D = DIFFS[diff];

// ---------- Moving columns ----------
// Switched off for now while the idea gets more thought. Set this to true to bring it back.
const MOVING_COLUMNS = false;
// Columns start with a small, slow slide, then go further and faster over the next two minutes.
const MOVE_BUILD = 120, MOVE_MIN = 6, MOVE_SLOW = 1.2, MOVE_FAST = 2.2;   // seconds, game pixels, and radians per second
let playT = 0, movingYet = false;
// For testing: http://localhost:8765/?clock=55 starts every game with 55 seconds already played. Only works on localhost.
const CLOCK_START = location.hostname === 'localhost' ? +new URLSearchParams(location.search).get('clock') || 0 : 0;
// How far through the build-up the game is, from 0 to 1, or -1 when columns keep still
const moveLevel = () => MOVING_COLUMNS && D.moveAfter && playT >= D.moveAfter ? Math.min(1, (playT - D.moveAfter) / MOVE_BUILD) : -1;

// Slides each moving column, along with the coins and snacks in its gaps
function moveColumns(dt) {
  for (const c of columns) {
    if (!c.slide) continue;
    c.phase += c.rate * dt;
    const off = Math.sin(c.phase) * c.slide, dy = off - c.off;
    c.off = off;
    for (const s of c.solid) { s[0] += dy; s[1] += dy; }
    for (const o of c.riders) { if ('base' in o) o.base += dy; else o.y += dy; }
  }
}

const COL_W = 32, MAX_HEARTS = 5;
const BREATHER_EVERY = 9;   // every 9th column is swapped for open sky full of coins
let state = 'menu', t = 0, scroll = 0;
let speed = 115, speedMul = 1, dist = 0, bonus = 0, coinCount = 0, hearts = 3;
let spawnIn = 200, columns = [], coins = [], items = [], particles = [], popups = [];
let deadT = 0, shake = 0, lastMilestone = 0, newBest = false, lastGapY = 120, colCount = 0;
let fx = {}, invuln = 0;

// hero.y is the centre of the face. size: 1 normal, bigger after burgers, smaller after broccoli.
// squish is the body's wobble: above 0 it squashes flat, below 0 it stretches tall.
const hero = { x: 110, y: 120, vy: 0, size: 1, squish: 0, squishV: 0, dead: false, rot: 0, mouth: 0, flapT: 0 };

const PALETTES = [
  { f: '#d9822b', h: '#f2a85a', s: '#7a3e10' },   // crate
  { f: '#9a9aaa', h: '#c8c8d6', s: '#4e4e60' },   // stone
  { f: '#e0566a', h: '#ff8a9a', s: '#7a1e2c' },   // red brick
];

// Spread over the widest screen; on narrower ones the scroll wraps them round
const clouds = Array.from({ length: 15 }, (_, i) => ({ x: i * 100 + Math.random() * 40, y: 18 + Math.random() * 60, s: 1 + Math.random() }));

function clearFx() {
  fx = { burger: 0, broccoli: 0, shield: false, magnet: 0, chilli: 0, icecream: 0, feather: 0, anvil: 0, ghost: 0 };
  stacks = {};
  layers = noLayers();
}

// Coins in a row climb up a scale that fits the music, then stay on the top note.
// Flying COIN_BREAK game pixels without a coin starts again from the bottom.
// That's enough to miss one coin in a line, but not to pass a column.
const COIN_SCALE = [79, 81, 84, 86, 88, 91, 93, 96, 98, 100];   // G5 up to E7, as MIDI notes
const COIN_TOP = COIN_SCALE.length - 3, COIN_BREAK = 60;
let coinRun = 0, lastCoinDist = 0;
function coinSound() {
  coinRun = dist - lastCoinDist > COIN_BREAK ? 0 : coinRun + 1;
  lastCoinDist = dist;
  coinDing(coinRun, keyShift());
}
// The sound of one coin in a run: its own note, then one two steps higher
function coinDing(run, key = 0) {
  const i = Math.min(run, COIN_TOP);
  tone(mtof(COIN_SCALE[i] + key), 0.05, 'square', 0.06);
  tone(mtof(COIN_SCALE[i + 2] + key), 0.09, 'square', 0.06, null, 0.05);
}

// Hearts at the start of a game, from 1 (small on Hard) to 5 (large on Easy). Small has one fewer, large has one more.
// Any bought in the Extras tab for the next game go on top.
const startHearts = () => Math.max(1, Math.min(MAX_HEARTS, D.hearts + lookSize().hearts)) + extraCount('hearts');
const startShields = () => extraCount('shields');

// Small bodies are quick, big ones and big wings are slower
const lookSpeed = () => lookSize().speed * lookWings().speed;
const startSpeed = () => D.speed0 * lookSpeed();
// The speed on the speedometer. It follows the real one smoothly, and drops to nothing after a crash.
let dialSpeed = 0;
let heartLimit = MAX_HEARTS;   // the most hearts you can have this game: any bought for it raise the limit

// Each time a brain freeze flips the controls the character spins half a turn, so it's upside down while they're flipped.
// It always turns the same way. With reduced motion it swaps straight over.
const SPIN_TIME = 0.45;
function spinHero(dt) {
  if (hero.upside !== flipped()) {
    hero.upside = flipped();
    hero.spinFrom = hero.spin; hero.spinTo += Math.PI; hero.spinLeft = SPIN_TIME;
  }
  hero.spinLeft = calm() ? 0 : Math.max(0, hero.spinLeft - dt);
  const k = 1 - hero.spinLeft / SPIN_TIME;
  hero.spin = hero.spinFrom + (hero.spinTo - hero.spinFrom) * k * k * (3 - 2 * k);
}

// Coins spin three times as fast in a storm. It builds up and dies down, so they never jump.
let coinTurn = 0, coinRate = 5;
function spinCoins(dt) {
  coinRate += ((storm > 0 && !calm() ? 15 : 5) - coinRate) * Math.min(1, dt * 2);
  coinTurn += coinRate * dt;
}

// At the start of a game the character flies from where it was on the start screen. It carries on if you take off early.
const GLIDE_TIME = 0.9;
let glide = { x: 0, y: 0, left: 0 };
const glideEase = () => { const k = glide.left / GLIDE_TIME; return k * k * (3 - 2 * k); };
const glideX = () => glide.x * glideEase(), glideY = () => glide.y * glideEase();

const HERO_X = 110;   // where you fly, apart from when a storm blows you about
function reset() {
  speed = baseSpeed = startSpeed(); gear = 0; speedMul = 1; dist = 0; bonus = 0; coinCount = 0;
  hearts = startHearts(); heartLimit = MAX_HEARTS + extraCount('hearts');
  spawnIn = 200; columns = []; coins = []; items = []; particles = []; popups = [];
  storm = stormCount = 0; stormIn = STORM_TEST || between(STORM_FIRST); stormWarned = false; flash = 0;
  gust = null; gustIn = 0; windX = windY = sway = 0;
  umbrella = umbrellaOwned(); umbrellaStorms = 0; lostUmbrella = null;
  lastMilestone = 0; newBest = false; shake = 0; lastGapY = 120; colCount = 0; invuln = 0;
  smoke = [];
  coinRun = 0; lastCoinDist = -COIN_BREAK * 2;
  clearFx();
  stacks.shield = startShields(); fx.shield = stacks.shield > 0;
  playT = CLOCK_START; movingYet = false;
  flapCount = 0;
  glide.left = 0;
  Object.assign(hero, { x: HERO_X, y: 120, vy: 0, size: lookSize().scale, dead: false, rot: 0, squish: 0, squishV: 0, mouth: 0, flapT: 0,
    upside: false, spin: 0, spinFrom: 0, spinTo: 0, spinLeft: 0 });
}

// Medium counts every point twice and Hard three times, coins included.
const score = () => Math.floor(dist / 10) * D.mult + bonus;

function setDiff(k) {
  diff = k; D = DIFFS[k];
  store.set('nibling-bounce-diff', k);
  best = playerBest();
  loadRivals();
  document.querySelectorAll('[data-diff]').forEach(b => setOn(b, b.dataset.diff === k));
  reset();
}

function start() {
  if (recording || view !== 'menu') return;
  ensureAudio();
  showScreen(null);
  const from = { x: hero.x, y: hero.y };
  reset();
  if (!calm()) {
    glide = { x: from.x - HERO_X, y: from.y - hero.y - Math.sin(t * 4) * 6, left: GLIDE_TIME };   // the last part is the hover
    hero.x = from.x; hero.y = from.y;
  }
  state = 'ready';
  wearPrize();
  startRace();
  loadRivals();   // if they weren't ready yet, they can still arrive before the first flap
  startMusic();
}

// After a crash the results show where you came on the leaderboard,
// then the game goes back to the start screen so the next player can get ready.
let menuT = 0;
function toMenu() {
  showScreen('menu');
  reset();
  state = 'menu'; menuT = 0;
  loadRivals();
  if (actx) startMusic();
}
// On the start screen the character hovers in the space left of the centred menu
const menuHeroX = () => Math.max(50, (menuCentre() - menuHalf) / 2);

const flipped = () => n('icecream') % 2 === 1;   // a second ice cream turns you the right way up, a third flips you again

// ---------- Storm ----------
// The first storm comes 30 to 45 seconds into a game, and the rest after a random calm spell (shorter on harder levels).
// Each lasts 10 to 20 seconds, and later ones a bit longer: dark sky, rain, lightning, wild music, a snack in every gap, and gusts that push you about.
// The sky darkens a few seconds before, and flying through to the end earns bonus coins.
const STORM_FIRST = [30, 45], STORM_TIME = [10, 20], STORM_WARN = 3, STORM_COINS = 5;
const between = ([a, b]) => a + Math.random() * (b - a);
// For testing: http://localhost:8765/?storm=5 brings the first storm after 5 seconds. Only works on localhost.
const STORM_TEST = location.hostname === 'localhost' ? +new URLSearchParams(location.search).get('storm') || 0 : 0;
// Every storm is a bit windier and longer than the last. The first few grow the most, so they never get impossible.
let stormCount = 0;
const stormGrowth = () => 1 - Math.exp(-Math.max(0, stormCount - 1) / 5);   // 0 in the first storm, heading for 1
let storm = 0, stormIn = 30, stormWarned = false, stormV = 0, flash = 0, boltX = 0, nextBolt = 0;

// Gusts blow in any direction, building and fading over about a second, with a short lull between them.
let gust = null, gustIn = 0;
let windX = 0, windY = 0;   // the wind now, from -1 to 1 each way: right and down are positive
let sway = 0;               // how far it has blown you left or right
function updateGusts(dt) {
  if (storm <= 0) gust = null;
  else if (gust) { gust.t += dt; if (gust.t >= gust.time) { gust = null; gustIn = between([0.2, 0.6]); } }
  else if ((gustIn -= dt) <= 0) {
    const a = Math.random() * Math.PI * 2, push = between([0.75, 1]);
    gust = { t: 0, time: between([0.8, 1.4]), x: Math.cos(a) * push, y: Math.sin(a) * push };
    whoosh(gust.time);
  }
  const blow = gust ? Math.sin(Math.PI * gust.t / gust.time) : 0;
  windX = gust ? gust.x * blow : 0; windY = gust ? gust.y * blow : 0;
}
// How much the wind moves you. Wings change it, and an anvil blocks it.
const windHold = () => fx.anvil > 0 ? 0 : lookWings().gusts * (umbrella ? UMBRELLAS[umbrella].wind : 1);

// An umbrella bought for this game softens the gusts, until the wind takes it at the end of a storm.
//   wind: how much of each gust still gets through
//   storms: how many storms it's sure to last. After that, away is the chance of losing it at the end of each storm.
const UMBRELLAS = {
  cheap:  { label: 'Cheap',  cost: 250, wind: 0.5, storms: 1, away: 1, r: 17, cols: ['#ff8ac2', '#fff6d8'],
    desc: 'Halves the wind in the first storm, then blows away.' },
  sturdy: { label: 'Sturdy', cost: 500, wind: 0.5, storms: 2, away: 0.5, r: 20, cols: ['#2f6fe0', '#ffcc33'],
    desc: 'Halves the wind for at least two storms. After that, it might blow away.' },
};
let umbrella = null, umbrellaStorms = 0, lostUmbrella = null;
function testUmbrella() {
  if (!umbrella) return;
  const u = UMBRELLAS[umbrella];
  umbrellaStorms++;
  if (umbrellaStorms < u.storms || Math.random() >= u.away) {
    popups.push({ text: 'UMBRELLA HELD ON!', x: W / 2, y: 120, life: 1.8, color: '#7fd3ff', size: 12 });
    return;
  }
  // It leaves from wherever it is now, which is below you in a brain freeze
  const c = Math.cos(hero.spin), s = Math.sin(hero.spin), k = hero.size;
  lostUmbrella = { kind: umbrella, x: hero.x + (8 * c + 18 * s - 8) * k, y: hero.y + (8 * s - 18 * c + 18) * k, size: k, vx: 30, vy: -50, rot: hero.rot + hero.spin, t: 0 };
  umbrella = null;
  whoosh(1.2);
  popups.push({ text: 'THERE GOES YOUR UMBRELLA!', x: W / 2, y: 120, life: 2, color: '#ff8ac2', size: 12 });
}
// It tumbles up and away, faster and faster
function updateLostUmbrella(dt) {
  const u = lostUmbrella;
  if (!u) return;
  u.t += dt;
  u.vx += 150 * dt; u.vy -= 40 * dt;
  u.x += u.vx * dt; u.y += (u.vy + Math.sin(u.t * 6) * 40) * dt;
  u.rot += (calm() ? 0.8 : 4) * dt;
  if (u.x > W + 60 || u.y < -60) lostUmbrella = null;
}
// The wind moves you directly, not through your falling speed, because every flap resets that and would cancel it
function blowHero(dt) {
  hero.y += windY * D.gust * (1 + D.grow * stormGrowth()) * windHold() * dt;
  sway += (windX * D.sway * (1 + D.grow * stormGrowth()) * windHold() - sway) * Math.min(1, dt * 6);
  hero.x = HERO_X + sway + glideX();
}

const raindrops = Array.from({ length: 90 }, () => ({ x: Math.random() * MAX_W, y: Math.random() * 270, v: 260 + Math.random() * 120 }));

function startStorm() {
  stormCount++;
  storm = between(STORM_TIME) + D.longer * stormGrowth(); nextBolt = 0.6; gust = null; gustIn = 0.8;
  popups.push({ text: 'STORM!', x: W / 2, y: 70, life: 1.6, color: '#c9d6ff', size: 26 });
  thunder(0.5);
}

function endStorm() {
  storm = 0; stormIn = between(D.calm); stormWarned = false;
  const won = STORM_COINS * D.mult;
  coinCount += won;
  popups.push({ text: 'STORM SURVIVED!', x: W / 2, y: 80, life: 1.8, color: '#ffcc33', size: 18 });
  popups.push({ text: '+' + won + ' COINS TO SPEND', x: W / 2, y: 100, life: 1.8, color: '#ffffff', size: 12 });
  [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.12, 'square', 0.08, null, i * 0.09));
  testUmbrella();
}

// The sound of a gust
function whoosh(time) {
  if (!actx) return;
  const now = actx.currentTime;
  const s = actx.createBufferSource(), f = actx.createBiquadFilter(), g = actx.createGain();
  s.buffer = noiseBuf; s.loop = true;
  f.type = 'bandpass'; f.Q.value = 1.5;
  f.frequency.setValueAtTime(300, now); f.frequency.linearRampToValueAtTime(900, now + time / 2); f.frequency.linearRampToValueAtTime(300, now + time);
  g.gain.setValueAtTime(0.0001, now); g.gain.linearRampToValueAtTime(0.12, now + time / 2); g.gain.linearRampToValueAtTime(0.0001, now + time);
  s.connect(f); f.connect(g); g.connect(sfxGain);
  s.start(now); s.stop(now + time + 0.05);
}

function thunder(vol) {
  if (!actx) return;
  const now = actx.currentTime;
  const s = actx.createBufferSource(), f = actx.createBiquadFilter(), g = actx.createGain();
  s.buffer = noiseBuf; s.loop = true;
  f.type = 'lowpass'; f.frequency.setValueAtTime(900, now); f.frequency.exponentialRampToValueAtTime(120, now + 1.4);
  g.gain.setValueAtTime(0.0001, now); g.gain.linearRampToValueAtTime(vol, now + 0.05);
  g.gain.exponentialRampToValueAtTime(0.0001, now + 1.8);
  s.connect(f); f.connect(g); g.connect(sfxGain);
  s.start(now); s.stop(now + 1.9);
}

function updateStorm(dt) {
  if (state === 'play') {
    if (storm > 0) { storm -= dt; if (storm <= 0) endStorm(); }
    else {
      stormIn -= dt;
      if (stormIn <= STORM_WARN && !stormWarned) {
        stormWarned = true;
        popups.push({ text: 'STORM COMING!', x: W / 2, y: 70, life: 1.8, color: '#c9d6ff', size: 18 });
        thunder(0.25);
      }
      if (stormIn <= 0) startStorm();
    }
    updateGusts(dt);
  } else if (state !== 'dead') storm = 0;
  // Fade the darkness in and out, starting with a half-dark sky as a warning
  const dark = storm > 0 ? 1 : state === 'play' && stormWarned ? 0.5 : 0;
  stormV += (dark - stormV) * Math.min(1, dt * 2);
  flash = Math.max(0, flash - dt * 3);
  if (storm > 0.5 && state === 'play') {
    nextBolt -= dt;
    if (nextBolt <= 0) {
      flash = 1; boltX = 40 + Math.random() * (W - 80);
      nextBolt = 1.2 + Math.random() * 1.8;
      setTimeout(() => thunder(0.35 + Math.random() * 0.2), 120 + Math.random() * 250);
    }
  }
  for (const d of raindrops) {
    d.y += d.v * dt; d.x -= (d.v * 0.35 + speed * 0.5) * dt;
    if (d.y > H) { d.y -= H + 10; d.x = Math.random() * (W + 60); }
    if (d.x < -10) d.x += W + 20;
  }
}

function drawStorm() {
  if (stormV < 0.01) return;
  // Dark sky over everything except the HUD
  ctx.globalAlpha = 0.62 * stormV; ctx.fillStyle = '#161a36'; ctx.fillRect(0, 0, W, H);
  ctx.globalAlpha = 1;
  if (flash > 0) {
    if (!calm()) { ctx.globalAlpha = flash * 0.55; ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, W, H); }
    ctx.globalAlpha = Math.min(1, flash * 1.5);
    ctx.strokeStyle = '#fff7b0'; ctx.lineWidth = 2.5; ctx.beginPath();
    let x = boltX, y = 0; ctx.moveTo(x, y);
    const r = Math.sin(boltX) * 1000;   // the same zigzag for the whole flash
    for (let i = 1; i <= 6; i++) { y = i * 28; x = boltX + (((r * i) % 1 + 1) % 1 - 0.5) * 34; ctx.lineTo(x, y); }
    ctx.stroke(); ctx.globalAlpha = 1;
  }
  ctx.globalAlpha = 0.55 * stormV; ctx.strokeStyle = '#b8c8ff'; ctx.lineWidth = 1; ctx.beginPath();
  for (const d of raindrops) { if (d.x > W + 10) continue; ctx.moveTo(d.x, d.y); ctx.lineTo(d.x - 3, d.y + 9); }
  ctx.stroke(); ctx.globalAlpha = 1;
  drawWind();
}

// Arrows rush along with each gust, so you can see which way it's pushing
function drawWind() {
  const power = Math.hypot(windX, windY);
  if (power < 0.05) return;
  const dx = windX / power, dy = windY / power, len = 16 + 22 * power, go = gust.t * 330;
  const w = W + 80, h = GROUND + 80, wrap = (v, m) => ((v % m) + m) % m - 40;
  ctx.globalAlpha = Math.min(0.85, power * 1.1); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.5; ctx.beginPath();
  for (let bx = 20, i = 0; bx < w; bx += 46, i++) {
    const x = wrap(bx + dx * go, w), y = wrap(i * 97 + dy * go, h);
    ctx.moveTo(x - dx * len, y - dy * len); ctx.lineTo(x, y);
    ctx.moveTo(x - dx * 5 - dy * 4, y - dy * 5 + dx * 4); ctx.lineTo(x, y); ctx.lineTo(x - dx * 5 + dy * 4, y - dy * 5 - dx * 4);
  }
  ctx.stroke(); ctx.globalAlpha = 1;
}
let flapCount = 0;

function flap() {
  const dir = flipped() ? -1 : 1;
  const mul = pick('feather', [1, 0.8, 0.7, 0.62]) * pick('anvil', [1, 1.15, 1.25, 1.35]) * lookWings().lift;
  hero.vy = D.flap * mul * dir;
  hero.flapT = 0.25;
  hero.squishV -= 10;
  // The shout comes on the first flap and every 5th after it, or every flap with a chilli
  const turn = flapCount++ % voice().every === 0;
  if (turn && !(fx.chilli > 0)) playShout(FLAP_SHOUT);   // the chilli has its own non-stop shout
  if (look.costume === 'dragon') for (let i = 0; i < 4; i++) {
    // Puffs of smoke from the dragon's mouth
    const s = (3 + Math.random() * 3) * hero.size;
    particles.push({ x: hero.x + R * hero.size, y: hero.y + (4 + Math.random() * 4) * hero.size * Math.cos(hero.spin), vx: 20 + Math.random() * 40, vy: -12 - Math.random() * 20,
      g: -30, life: 0.7, max: 0.9, c: Math.random() < 0.5 ? '#8a8a98' : '#c4c4d0', s, shape: 'puff' });
  }
  for (let i = 0; i < 3; i++) {
    particles.push({ x: hero.x - R + Math.random() * 2 * R, y: hero.y + 6 * dir, vx: -30 - Math.random() * 40, vy: (30 + Math.random() * 40) * dir,
      g: 60 * dir, life: 0.5, max: 0.5, c: '#ffffff', s: 2 });
  }
}

function burst(x, y, colours, n, power = 260) {
  for (let i = 0; i < n; i++) {
    particles.push({ x, y, vx: (Math.random() - .5) * power, vy: -Math.random() * power,
      g: 500, life: 1, max: 1, c: colours[i % colours.length], s: 3 });
  }
}

function die() {
  state = 'dead';
  deadT = 0;
  hero.dead = true;
  hero.vy = -200;
  hero.squishV += 30;
  shake = 9;
  burst(hero.x, hero.y, ['#ffcc33', '#5fe07a', '#ff6b6b', '#2fb4ff', '#ffffff'], 20, 280);
  stopMusic();
  // A sad little tune
  tone(520, 0.45, 'square', 0.12, 90);
  tone(392, 0.2, 'triangle', 0.15, null, 0.5);
  tone(330, 0.2, 'triangle', 0.15, null, 0.72);
  tone(262, 0.5, 'triangle', 0.15, null, 0.94);
  if (score() > best) { best = score(); newBest = true; }
  gameOver(score(), coinCount, newBest);   // saves the score and coins, and gets the results ready
}

// A crash: the shield takes it first, then a heart. The last heart ends the game.
// After losing a heart you flash and can fly through blocks for a moment.
function hurt(onGround) {
  if (fx.shield) popShield();
  else if (hearts > 1) {
    hearts--;
    invuln = 1.6;
    shake = 7;
    hero.squishV += 25;
    burst(hero.x, hero.y, ['#ff4d6d', '#ffffff'], 12, 220);
    tone(300, 0.25, 'square', 0.12, 120);
    popup(hearts === 1 ? 'LAST HEART!' : 'OUCH! ' + hearts + ' HEARTS LEFT', '#ff6b6b', 13);
  } else { die(); return; }
  if (onGround) { hero.y = GROUND - R * hero.size + 2; hero.vy = D.flap * 1.2; }
}

function popShield() {
  stacks.shield = Math.max(0, (stacks.shield || 0) - 1);
  fx.shield = stacks.shield > 0;
  invuln = 1.3;
  shake = 5;
  burst(hero.x, hero.y, ['#7fd3ff', '#ffffff'], 14, 220);
  tone(900, 0.15, 'square', 0.1, 300);
  popup('POP!', '#7fd3ff');
}

// Messages stack up so two pick-ups at once don't print on top of each other.
function popup(text, color = '#ffcc33', size = 16) {
  const stacked = popups.filter(p => p.big && p.life > 0.5).length;
  const y = Math.max(70, Math.min(GROUND - 20, hero.y - R * hero.size - 10)) - stacked * 16;
  popups.push({ text, x: Math.min(W - 110, Math.max(110, hero.x + 60)), y, life: 1.1, color, size, big: true });
}

function eat(kind) {
  const p = POWERS[kind];
  if (OPPOSITES[kind]) { fx[OPPOSITES[kind]] = 0; stacks[OPPOSITES[kind]] = 0; layers[OPPOSITES[kind]] = []; }
  let say = p.say;
  if (kind === 'heart') hearts = Math.min(heartLimit, hearts + 1);
  else {
    const was = n(kind);
    stacks[kind] = Math.min(MAX_STACK, was + 1);
    if (kind === 'shield') fx.shield = true;
    else fx[kind] = EXTENDS[kind] && was ? Math.min(p.time * MAX_STACK, fx[kind] + p.time) : p.time;
    if (layers[kind]) layers[kind] = [...layers[kind], p.time].slice(-MAX_STACK);   // a fourth replaces the oldest
    say = STACK_SAY[kind][stacks[kind] - 1];
    if (kind === 'anvil' && storm > 0) say += ' NO WIND!';
  }
  popup(say, p.col, 14);
  burst(hero.x, hero.y, [p.col, '#ffffff'], 10, 180);
  const good = ['shield', 'magnet', 'broccoli', 'feather', 'ghost', 'chilli', 'heart'].includes(kind);
  if (good) { tone(660, 0.08, 'square', 0.08); tone(990, 0.08, 'square', 0.08, null, 0.07); tone(1320, 0.15, 'square', 0.08, null, 0.14); }
  else { tone(330, 0.12, 'square', 0.09, 200); tone(220, 0.2, 'square', 0.09, 120, 0.1); }
}

// A column of blocks with one or two gaps to fly through.
// A two-gap column has a wide safe gap and a tight one with a line of coins in it.
// Coins sometimes trail between columns, power-ups float in some of the gaps,
// and every so often a breather of open sky full of coins replaces a column.
function spawn() {
  const level = Math.min(1, dist / D.rampDist);
  colCount++;
  const prev = columns[columns.length - 1];

  if (colCount > 3 && colCount % BREATHER_EVERY === 0) {
    const n = 12, x0 = W + 20;
    for (let i = 0; i < n; i++) {
      coins.push({ x: x0 + i * 22, y: lastGapY + Math.sin(i / (n - 1) * Math.PI * 2) * 40 });
    }
    if (Math.random() < (storm > 0 ? 1 : 0.6)) items.push({ x: x0 + n * 22 + 20, base: lastGapY, kind: randomPower(), ph: 0 });
    gear++;
    popups.push({ text: 'COIN CLOUD!', x: W / 2, y: 60, life: 1.4, color: '#ffcc33', size: 16 });
    popups.push({ text: 'SPEED UP!', x: W / 2, y: 80, life: 1.4, color: '#ff6b6b', size: 14 });
    tone(523, 0.08, 'square', 0.08); tone(659, 0.08, 'square', 0.08, null, 0.08); tone(784, 0.15, 'square', 0.08, null, 0.16);
    spawnIn = n * 22 + 120 + D.space;
    return;
  }

  const gap = D.gap0 - (D.gap0 - D.gapMin) * level;
  let y, gaps, bonusGap = null;
  // A moving column's gap keeps closer to the last one, so the slide never puts it out of reach
  const lv = moveLevel(), slideWant = lv < 0 ? 0 : MOVE_MIN + (D.moveMax - MOVE_MIN) * lv, step = 85 - slideWant;

  // Sometimes: a safe gap plus a tight bonus gap, with a wall of a block and a half between.
  // The safe gap shrinks a little so both fit, and it stays within reach of the last one.
  if (colCount > 2 && Math.random() < D.twoGap) {
    const EDGE = 16, WALL = 24, room = GROUND - 2 * EDGE;
    const tight = Math.max(52, Math.min(60, gap * 0.5));
    const safe = Math.min(gap, room - WALL - tight);
    const free = room - safe - WALL - tight;
    const orders = Math.random() < 0.5 ? ['above', 'below'] : ['below', 'above'];
    for (const order of orders) {
      // Where the safe gap's centre can be for this order, before checking it is reachable
      const lo = EDGE + (order === 'above' ? tight + WALL : 0) + safe / 2;
      const a = Math.max(lo, lastGapY - step), b = Math.min(lo + free, lastGapY + step);
      if (a > b) continue;
      y = a + Math.random() * (b - a);
      const s = { top: y - safe / 2, bot: y + safe / 2 };
      bonusGap = order === 'above' ? { top: s.top - WALL - tight, bot: s.top - WALL } : { top: s.bot + WALL, bot: s.bot + WALL + tight };
      gaps = [s, bonusGap].sort((p, q) => p.top - q.top);
      break;
    }
  }
  if (!gaps) {
    const margin = 22 + gap / 2 + slideWant;
    y = margin + Math.random() * (GROUND - 2 * margin);
    y = Math.max(lastGapY - step, Math.min(lastGapY + step, y));   // never a move too big to make
    gaps = [{ top: y - gap / 2, bot: y + gap / 2 }];
  }

  // The solid parts of the column are whatever isn't a gap
  const solid = [];
  let from = -100;
  for (const g of gaps) { solid.push([from, g.top]); from = g.bot; }
  solid.push([from, GROUND + 100]);

  const col = { x: W + 10, solid, p: PALETTES[(Math.random() * PALETTES.length) | 0] };
  if (slideWant) {
    // Slide no further than the room above and below the gaps
    col.slide = Math.max(0, Math.min(slideWant, gaps[0].top - 16, GROUND - 16 - gaps[gaps.length - 1].bot));
    col.rate = MOVE_SLOW + (MOVE_FAST - MOVE_SLOW) * lv;
    col.phase = Math.random() < 0.5 ? 0 : Math.PI;   // starts in the middle, heading either way
    col.off = 0; col.riders = [];
    if (!movingYet) {
      movingYet = true;
      popups.push({ text: 'MOVING BLOCKS!', x: W / 2, y: 100, life: 1.6, color: '#7fd3ff', size: 16 });
    }
  }
  columns.push(col);

  if (bonusGap) {
    const cy = (bonusGap.top + bonusGap.bot) / 2;
    for (let i = -1; i <= 1; i++) {
      const c = { x: col.x + COL_W / 2 + i * 18, y: cy };
      coins.push(c);
      if (col.riders) col.riders.push(c);
    }
  }
  if (prev && Math.random() < (storm > 0 ? 1 : 0.7)) {
    const x1 = prev.x + COL_W + 16, x2 = col.x - 16, n = 3 + ((Math.random() * 3) | 0);
    for (let i = 0; i < n; i++) {
      const f = (i + 0.5) / n;
      coins.push({ x: x1 + (x2 - x1) * f, y: lastGapY + (y - lastGapY) * f - Math.sin(f * Math.PI) * 14 });
    }
  }
  // In a storm there's a snack in every gap
  if (colCount > 2 && (storm > 0 || Math.random() < 0.32)) {
    const it = { x: col.x + COL_W / 2, base: y, kind: randomPower(), ph: Math.random() * 6 };
    items.push(it);
    if (col.riders) col.riders.push(it);
  }
  lastGapY = y;
  spawnIn = COL_W + D.space - level * 25 + Math.random() * 40;
}

function circleHitsRect(cx, cy, r, x1, y1, x2, y2) {
  const nx = Math.max(x1, Math.min(cx, x2)), ny = Math.max(y1, Math.min(cy, y2));
  return (cx - nx) ** 2 + (cy - ny) ** 2 < r * r;
}

function hits(c) {
  const r = R * hero.size - 3;   // a little smaller than the face, to be kind
  return c.solid.some(([y1, y2]) => circleHitsRect(hero.x, hero.y, r, c.x + 1, y1 + 1, c.x + COL_W - 1, y2 - 1));
}

// ---------- Update ----------
function update(dt) {
  t += dt;

  // Power-up timers and what they do
  for (const k of Object.keys(fx)) if (typeof fx[k] === 'number') fx[k] = Math.max(0, fx[k] - dt);
  updateLayers(dt);
  invuln = Math.max(0, invuln - dt);
  updateChilliShout(dt);
  updateSmoke(dt);
  updateStorm(dt);
  updateLostUmbrella(dt);
  countOwed(dt);
  spinCoins(dt);
  const sizeWant = pick('burger', [1, 1.45, 1.7, 1.9]) * pick('broccoli', [1, 0.62, 0.48, 0.38]) * lookSize().scale;
  const speedWant = pick('burger', [1, 0.72, 0.62, 0.55]) * pick('broccoli', [1, 1.35, 1.55, 1.75]) * pick('chilli', [1, 1.6, 1.85, 2.1]);
  hero.size += (sizeWant - hero.size) * Math.min(1, dt * 6);
  speedMul += (speedWant - speedMul) * Math.min(1, dt * 3);
  const r = R * hero.size;
  const dialWant = state === 'menu' ? startSpeed() : state === 'dead' ? 0 : speed;
  dialSpeed += (dialWant - dialSpeed) * Math.min(1, dt * 5);

  if (state === 'play' || state === 'ready') {
    glide.left = Math.max(0, glide.left - dt);
    baseSpeed += (startSpeed() * gearFactor() - baseSpeed) * Math.min(1, dt * 1.5);   // ease into each new gear
    speed = baseSpeed * speedMul;
    scroll += speed * dt;
  } else if (state === 'menu') {
    scroll += dialSpeed * dt;   // the scenery shows how fast you'll start
    menuT += dt;
    hero.x = menuHeroX();
    emitTrail(dt, hero.x, hero.y, R * hero.size, dialSpeed);
  }

  if (state === 'menu' || state === 'ready') {
    // Hover and flutter while waiting
    // While customising it hovers almost still, so a face accessory is easy to drag
    hero.y = (state === 'menu' ? 135 : 120) + Math.sin(t * 4) * (view === 'custom' ? 1.5 : 6);
    hero.vy = Math.cos(t * 4) * 24;
    if (state === 'ready') {
      hero.x = HERO_X + glideX(); hero.y += glideY();
      if (glide.left > 0 && hero.flapT <= 0) hero.flapT = 0.25;   // busy wings on the way
    }
    if (state === 'menu' && Math.sin(t * 4) > 0.97 && hero.flapT <= 0) hero.flapT = 0.25;
  } else if (state === 'play') {
    playT += dt;
    dist += speed * dt;
    spawnIn -= speed * dt;
    if (spawnIn <= 0) spawn();
    for (const c of columns) c.x -= speed * dt;
    columns = columns.filter(c => c.x + COL_W > -20);
    moveColumns(dt);

    // Gravity: a feather makes it gentle, an anvil makes it brutal, a brain freeze turns it upside down
    const dir = flipped() ? -1 : 1;
    const g = D.gravity * pick('feather', [1, 0.45, 0.33, 0.24]) * pick('anvil', [1, 1.8, 2.3, 2.8]) * lookWings().gravity;
    const maxFall = fx.feather > 0 ? pick('feather', [0, 220, 170, 130]) : fx.anvil > 0 ? pick('anvil', [0, 650, 760, 860]) : D.maxFall * lookWings().fall;
    hero.vy += g * dir * dt;
    hero.vy = Math.max(-maxFall, Math.min(maxFall, hero.vy));
    if (!flipped()) hero.vy = Math.max(hero.vy, -420);
    hero.y += hero.vy * dt;
    blowHero(dt);
    if (hero.y < r) { hero.y = r; if (hero.vy < 0) hero.vy = 0; }

    if (hero.y + r - 3 >= GROUND) {
      if (invuln > 0) { hero.y = GROUND - r + 2; hero.vy = D.flap * 1.2; }
      else hurt(true);
    } else if (!fx.ghost && invuln <= 0) {
      for (const c of columns) if (hits(c)) { hurt(false); break; }
    }

    // Coins
    for (const c of coins) {
      c.x -= speed * dt;
      const dx = hero.x - c.x, dy = hero.y - c.y, d = Math.hypot(dx, dy);
      // A magnet pulls coins in from afar; a large body grabs ones that come close
      const reach = Math.max(pick('magnet', [0, 150, 230, 320]), lookSize().reach), pull = pick('magnet', [200, 320, 400, 480]);
      if (d < reach) { c.x += dx / d * pull * dt; c.y += dy / d * pull * dt; }
      if (d < r + 7) {
        c.taken = true;
        const worth = 10 * D.mult * (1 + n('chilli'));   // points: a chilli makes it x2, x3 or x4
        bonus += worth;
        coinCount += D.mult;   // coins to spend: 1 each on Easy, 2 on Medium, 3 on Hard
        coinSound();
        popups.push({ text: '+' + worth, x: c.x, y: c.y - 6, life: 0.6, color: '#ffcc33', size: 10 });
      }
    }
    coins = coins.filter(c => !c.taken && c.x > -20);

    // Power-ups
    for (const it of items) {
      it.x -= speed * dt;
      it.y = it.base + Math.sin(t * 3 + it.ph) * 6;
      if (Math.hypot(hero.x - it.x, hero.y - it.y) < r + 9) { it.taken = true; eat(it.kind); }
    }
    items = items.filter(it => !it.taken && it.x > -20);

    if (state === 'play') {
      updateRace(dt);
      const m = Math.floor(score() / 100);
      if (m > lastMilestone) {
        lastMilestone = m;
        tone(880, 0.08, 'square', 0.08);
        tone(1320, 0.14, 'square', 0.08, null, 0.08);
        popups.push({ text: m * 100 + '!', x: W / 2, y: 60, life: 1, color: '#ffcc33', size: 22 });
      }
    }

    emitTrail(dt, hero.x, hero.y, r, speed);

    // Effect sparkle
    if (fx.chilli > 0 && Math.random() < 0.8) {
      particles.push({ x: hero.x - r, y: hero.y + (Math.random() - .5) * r, vx: -120 - Math.random() * 80, vy: (Math.random() - .5) * 30,
        g: -40, life: 0.35, max: 0.35, c: ['#ff3b1a', '#ff9a1a', '#ffe066'][(Math.random() * 3) | 0], s: 3 });
    }
    if (fx.icecream > 0 && Math.random() < 0.3) {
      particles.push({ x: hero.x + (Math.random() - .5) * r * 2, y: hero.y - r, vx: -20, vy: 20,
        g: 0, life: 0.8, max: 0.8, c: '#ffffff', s: 2 });
    }
  } else if (state === 'dead') {
    deadT += dt;
    hero.vy += D.gravity * dt;
    hero.y += hero.vy * dt;
    hero.rot += dt * 7;
    if (deadT > 0.9 && view !== 'results') showResults();
  }

  hero.flapT -= dt;
  if (!hero.dead) spinHero(dt);
  if (!hero.dead) hero.rot = Math.max(-0.35, Math.min(0.5, hero.vy / 800));
  // The wind tips you over and shakes you
  if (state === 'play') hero.rot += (windX * 0.45 + (calm() ? 0 : Math.sin(t * 38) * 0.12 * Math.hypot(windX, windY))) * windHold();

  // Wobbly spring: stretches on a flap, squashes on a crash, then jiggles back.
  hero.squishV += ((0 - hero.squish) * 280 - hero.squishV * 6.5) * dt;
  hero.squish += hero.squishV * dt;
  hero.squish = Math.max(-1, Math.min(1.2, hero.squish));

  // The top of the head flips open while the shout plays, wider on the loud bits.
  const level = shoutLevel();
  const want = hero.dead ? 0.6 : (level > 0 ? 0.15 + level * 0.6 : 0);
  hero.mouth += (want - hero.mouth) * Math.min(1, dt * (want > hero.mouth ? 30 : 14));

  for (const p of particles) { p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; }
  particles = particles.filter(p => p.life > 0);
  for (const p of popups) { p.y -= 20 * dt; p.life -= dt; }
  popups = popups.filter(p => p.life > 0);
  shake *= 0.88;
}
