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

// People can ask their device for less motion. Then nothing shakes or flashes.
const calmQuery = matchMedia('(prefers-reduced-motion: reduce)');
const calm = () => calmQuery.matches;

// Phones held sideways get a bigger menu with bigger buttons. Held upright there's no room for a readable
// menu, so the page asks for a turn and the game waits.
const PHONE_MAX = 500;   // the short side of a phone's screen, in CSS pixels
let phone = false, upright = false;

function fit() {
  upright = isTouch && innerHeight > innerWidth && innerWidth < PHONE_MAX;
  phone = isTouch && !upright && innerHeight < PHONE_MAX;
  document.body.classList.toggle('upright', upright);
  stage.classList.toggle('phone', phone);
  const turnHint = $('rotate').offsetHeight ? $('rotate').offsetHeight + 16 : 0;
  const vw = innerWidth, vh = innerHeight - turnHint;
  W = Math.round(Math.max(MIN_W, Math.min(MAX_W, H * vw / vh)));
  if (cv.width !== W * SCALE) cv.width = W * SCALE;
  const s = Math.min(vw / W, vh / H);
  stage.style.width = W * s + 'px';
  stage.style.height = H * s + 'px';
  stage.style.fontSize = (H * s / 24) + 'px';
  // On phones the menu is as wide as it can be while staying in the middle, but at least 400 CSS pixels
  menuHalf = phone ? Math.max(Math.min(W / 2 - HERO_ROOM, 310 / s), Math.min(W - HERO_ROOM - 6, 400 / s) / 2) : MENU_HALF;
  $('menu').style.width = phone ? menuHalf * 2 * s + 'px' : '';
  $('menu').style.left = menuCentre() / W * 100 + '%';
  placeBtns();
}

// Music, Sounds and the rest line up with the menu, or with the results, which are always in the middle.
// They move right if they'd cover the speedometer.
function placeBtns() {
  const b = $('gameBtns'), w = stage.clientWidth, centre = stage.dataset.view === 'results' ? 0.5 : menuCentre() / W;
  b.style.left = Math.max(centre * w, 92 / W * w + b.offsetWidth / 2) + 'px';
}

// The start menu box is about 252 game pixels wide. On narrow screens it slides right,
// so the character beside it always has room to show off its wings, cape and hat.
const MENU_HALF = 126, HERO_ROOM = 108;
let menuHalf = MENU_HALF;   // set by fit() on phones
const menuCentre = () => Math.max(W / 2, HERO_ROOM + menuHalf);
addEventListener('resize', fit);
addEventListener('orientationchange', () => setTimeout(fit, 200));
fit();

// On phones, fades the edge of anything that scrolls while there's more to see
function markMore() {
  for (const el of document.querySelectorAll('.tab, .choices, .players')) {
    el.classList.toggle('moreDown', phone && el.scrollHeight - el.clientHeight - el.scrollTop > 3);
    el.classList.toggle('moreRight', phone && el.scrollWidth - el.clientWidth - el.scrollLeft > 3);
  }
}

// Marks a button as the chosen one, for eyes and for screen readers
function setOn(b, on) { b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }

// Touch screens don't need the keyboard tip
$('howTo').classList.toggle('hidden', isTouch);

const store = {
  get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} },
};
let best = 0;   // per difficulty: set once the difficulty is known
