'use strict';
// Nibling Bounce. The files load in order and share one set of names. This one has keys, taps, phone flicks, buttons and full screen.

// ---------- Input ----------
function press() {
  if (upright) return;
  ensureAudio();
  if (state === 'ready') { state = 'play'; useExtras(); flap(); }
  else if (state === 'play') flap();
  else if (state === 'dead' && view === 'results' && deadT > 1.6) toMenu();   // a short pause so mashing doesn't skip the results
}

addEventListener('keydown', e => {
  if (e.target.tagName === 'INPUT') return;
  if (e.code === 'KeyM' && !e.repeat) { setMusic(!musicOn); return; }
  if (e.code === 'KeyS' && !e.repeat) { setSfx(!sfxOn); return; }
  // Escape goes back to the start screen from the other screens
  if (e.code === 'Escape' && (view === 'custom' || view === 'board')) { showScreen('menu'); return; }
  if (!['Space', 'ArrowUp', 'KeyW', 'Enter'].includes(e.code)) return;
  if (e.target.tagName === 'BUTTON' && (e.code === 'Space' || e.code === 'Enter')) return;
  if (e.target.tagName === 'INPUT') return;
  e.preventDefault();
  if (e.repeat) return;   // holding a key down doesn't count: tap it!
  if (state === 'menu') { if (menuT > 0.8 && view === 'menu') start(); } else press();
});

cv.addEventListener('pointerdown', e => { e.preventDefault(); press(); });

// Phone flick: a sharp upward jerk of the phone flaps.
// "Up" is worked out from gravity, so it works whichever way the phone is held.
let ctrl = 'tap', grav = null, lastFlick = 0, lastMotionAt = 0;
const FLICK = 4.5;   // metres per second squared of upward jerk
addEventListener('devicemotion', e => {
  const g = e.accelerationIncludingGravity;
  if (!g || g.x == null) return;
  lastMotionAt = performance.now();
  if (!grav) { grav = { x: g.x, y: g.y, z: g.z }; return; }
  grav.x += (g.x - grav.x) * 0.08; grav.y += (g.y - grav.y) * 0.08; grav.z += (g.z - grav.z) * 0.08;
  if (ctrl !== 'flick' || (state !== 'play' && state !== 'ready')) return;
  const m = Math.hypot(grav.x, grav.y, grav.z) || 1;
  const up = ((g.x - grav.x) * grav.x + (g.y - grav.y) * grav.y + (g.z - grav.z) * grav.z) / m;
  const now = performance.now();
  if (up > FLICK && now - lastFlick > 220) {
    lastFlick = now;
    press();
  }
});

// The flying tip on the start screen
function showHowTo() {
  $('howTo').textContent = ctrl === 'flick' ? 'Flick to fly.' : isTouch ? 'Tap to fly.' : 'Fly with Space or the Up arrow.';
}
showHowTo();

function setCtrl(mode) {
  ctrl = mode;
  store.set('nibling-bounce-ctrl', mode);
  ctrlBtn.textContent = mode === 'flick' ? 'Controls: Flick' : 'Controls: Tap';
  showHowTo();
  placeBtns();
}

// iPhones only send motion after this is asked during a tap, so it is asked on taps while in flick mode.
function askIosMotion() {
  if (typeof DeviceMotionEvent !== 'undefined' && typeof DeviceMotionEvent.requestPermission === 'function') {
    return DeviceMotionEvent.requestPermission().catch(() => 'denied');
  }
  return Promise.resolve('granted');
}

// If no motion arrives within a second or so, this phone or app can't do flick: go back to tap.
function checkMotion() {
  const asked = performance.now();
  setTimeout(() => {
    if (ctrl === 'flick' && lastMotionAt < asked) {
      setCtrl('tap');
      toast("Flick doesn't work here, so it stays on Tap. Open the game in the phone's web browser to flick.");
    }
  }, 1500);
}

// When the game is hosted on claude.ai, the page has to ask for motion first. Allowing it reloads the page,
// so flick mode is saved before asking.
let perms = null;
try { const p = window.claude && window.claude.use && window.claude.use('permissions'); if (p && p.then) p.then(x => { perms = x; }, () => {}); } catch (e) {}

if (isTouch && 'DeviceMotionEvent' in window) {
  ctrlBtn.classList.remove('hidden');
  placeBtns();
  if (store.get('nibling-bounce-ctrl') === 'flick') setCtrl('flick');
}

ctrlBtn.addEventListener('click', async () => {
  ctrlBtn.blur();
  if (ctrl === 'flick') { setCtrl('tap'); return; }
  setCtrl('flick');
  const ios = askIosMotion();
  if (perms && perms.request) { try { await perms.request(['motion']); } catch (e) {} }
  if (await ios !== 'granted') { setCtrl('tap'); toast('Motion is not allowed, so it stays on Tap.'); return; }
  checkMotion();
});

// Back in flick mode after a reload: ask again on the first tap and check motion arrives.
let motionAsked = false;
function flickGesture() {
  if (ctrl !== 'flick' || motionAsked) return;
  motionAsked = true;
  askIosMotion();
  checkMotion();
}
playBtn.addEventListener('click', flickGesture);
cv.addEventListener('pointerdown', flickGesture);

function tap(btn, fn) { btn.addEventListener('click', () => { btn.blur(); fn(); }); }
tap(playBtn, start);

// Start screen
tap($('customBtn'), () => openCustom('me'));
tap($('boardBtn'), openBoard);

// Customise
document.querySelectorAll('#custom .tabs button').forEach(b => tap(b, () => setTab(b.dataset.tab)));
tap($('takeBtn'), takePhoto);
tap($('chooseBtn'), () => $('fileIn').click());
tap($('recBtn'), record);
tap($('hearBtn'), previewShout);
tap($('delBtn'), deletePlayer);
tap($('custBack'), () => stepTab(-1));
tap($('custNext'), () => stepTab(1));
tap($('custDone'), () => { if (!recording) showScreen('menu'); });

// Camera and crop: both go back to the customise screen
tap($('camCancel'), () => openCustom('me'));
tap($('camSnap'), snap);
tap($('cropCancel'), () => openCustom('me'));
tap($('cropDone'), () => { setPlayerFace(cropFace()); openCustom('me'); say('Looking good!'); });

// Leaderboard and results
document.querySelectorAll('[data-bdiff]').forEach(b => tap(b, () => { boardLevel = b.dataset.bdiff; renderBoardTab(); }));
tap($('boardBack'), () => showScreen('menu'));
tap($('resOk'), toMenu);
tap(muteBtn, () => { ensureAudio(); setMusic(!musicOn); });
tap($('sfxBtn'), () => { ensureAudio(); setSfx(!sfxOn); });

// ---------- Full screen ----------
// iPhones can't put a web page in full screen, so there the button explains the home-screen trick instead.
const fsBtn = $('fsBtn'), root = document.documentElement, toastEl = $('toast');
const canFs = !!(root.requestFullscreen || root.webkitRequestFullscreen);
const isIPhone = /iPhone|iPod/.test(navigator.userAgent);
const fsOn = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
let toastTimer = null;

function toast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.add('hidden'), 6000);
}

function toggleFullscreen() {
  if (fsOn()) { (document.exitFullscreen || document.webkitExitFullscreen).call(document); return; }
  if (!canFs) {
    toast(isIPhone
      ? 'iPhones can\'t do full screen for web pages. Tap Share, then "Add to Home Screen", and open the game from there.'
      : 'Full screen isn\'t available in this browser.');
    return;
  }
  try {
    const p = (root.requestFullscreen || root.webkitRequestFullscreen).call(root);
    Promise.resolve(p).then(() => {
      // Phones that allow it stay sideways while in full screen
      try { const l = screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape'); if (l && l.catch) l.catch(() => {}); } catch (e) {}
    }, () => toast('Full screen isn\'t allowed here. Try opening the game in its own browser tab.'));
  } catch (e) { toast('Full screen isn\'t allowed here. Try opening the game in its own browser tab.'); }
  // Some embedded views neither allow nor refuse: say so if nothing has happened after a moment
  setTimeout(() => { if (!fsOn()) toast('Full screen didn\'t start. Try opening the game in its own browser tab.'); }, 1500);
}

function updateFs() {
  const label = fsOn() ? 'Exit full screen' : 'Full screen';
  fsBtn.innerHTML = '&#x26F6; ' + label;
  setTimeout(fit, 100);
}
document.addEventListener('fullscreenchange', updateFs);
document.addEventListener('webkitfullscreenchange', updateFs);
if (navigator.standalone) fsBtn.classList.add('hidden');   // already opened from the home screen
updateFs();
tap(fsBtn, toggleFullscreen);
addEventListener('keydown', e => {
  if (e.code === 'KeyF' && !e.repeat && e.target.tagName !== 'INPUT') toggleFullscreen();
});
document.querySelectorAll('[data-diff]').forEach(b => tap(b, () => setDiff(b.dataset.diff)));
setDiff(diff);

// ---------- Loop ----------
let last = performance.now(), paused = false, frames = 0;
function frame(now) {
  const dt = Math.min(1 / 30, (now - last) / 1000);
  last = now;
  // Turning a phone upright pauses the game. Turning it back gives a moment to get going again.
  if (upright !== paused) {
    paused = upright;
    if (actx) paused ? actx.suspend() : actx.resume();
    if (!paused && state === 'play') invuln = Math.max(invuln, 1.6);
  }
  if (!paused) update(dt);
  if (view !== null && ++frames % 10 === 0) markMore();
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
loadProfiles();
