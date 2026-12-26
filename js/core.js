'use strict';
// Nibling Bounce. The files load in order and share one set of names. This one has screen size, shared helpers and saved settings.

// ---------- Setup ----------
// The world is 480 x 270 game pixels, drawn 3x so photos stay sharp.
// The height is always 270 game pixels. The width stretches to match the screen's shape,
// so the game fills the screen: wider screens just see more sky ahead.
const H = 270, SCALE = 3, GROUND = 226, MIN_W = 360, MAX_W = 1400;
let W = 480;
const R = 18;                 // radius of the face circle at normal size
const OUT = '#2b1d14';
const $ = id => document.getElementById(id);
const cv = $('game');
const ctx = cv.getContext('2d');
cv.height = H * SCALE;
const stage = $('stage');
const playBtn = $('playBtn'), statusEl = $('status');
const muteBtn = $('muteBtn'), ctrlBtn = $('ctrlBtn');
const isTouch = matchMedia('(pointer: coarse)').matches;

function fit() {
  const hint = $('rotate').offsetHeight ? $('rotate').offsetHeight + 16 : 0;
  const vw = innerWidth, vh = innerHeight - hint;
  W = Math.round(Math.max(MIN_W, Math.min(MAX_W, H * vw / vh)));
  if (cv.width !== W * SCALE) cv.width = W * SCALE;
  const s = Math.min(vw / W, vh / H);
  stage.style.width = W * s + 'px';
  stage.style.height = H * s + 'px';
  stage.style.fontSize = (H * s / 24) + 'px';
  $('menu').style.left = $('gameBtns').style.left = menuCentre() / W * 100 + '%';
}

// The start menu box is about 252 game pixels wide. On narrow screens it slides right,
// so the character beside it always has room to show off its wings, cape and hat.
const MENU_HALF = 126, HERO_ROOM = 108;
const menuCentre = () => Math.max(W / 2, HERO_ROOM + MENU_HALF);
addEventListener('resize', fit);
addEventListener('orientationchange', () => setTimeout(fit, 200));
fit();

// The last part of the how-to line on the start screen
const TIP = 'Fly through the gaps and grab coins to spend on hats and capes!';
$('howTo').textContent = (isTouch ? 'Tap anywhere to flap. ' : 'Flap with Space or the Up arrow. ') + TIP;

const store = {
  get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} },
};
let best = 0;   // per difficulty: set once the difficulty is known
