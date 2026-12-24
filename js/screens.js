'use strict';
// Nibling Bounce. The files load in order and share one set of names. This one has the screens
// over the game: start, customise, camera, crop, leaderboard and results.

// ---------- Switching screens ----------
const SCREENS = ['menu', 'custom', 'cam', 'crop', 'board', 'results'];
let view = 'menu';   // which screen is showing (null while playing)
function showScreen(name) {
  view = name;
  for (const s of SCREENS) $(s).classList.toggle('hidden', s !== name);
  if (name !== 'cam') stopCamera();
}


// Messages on the customise screen, under the record buttons
function say(msg) { statusEl.textContent = msg; }

// ---------- Customise ----------
const previewCv = $('previewCv'), pctx = previewCv.getContext('2d');
const nameIn = $('nameIn');
let custTab = 'me';
// The character on the preview flaps on its own, and opens its head while its shout plays
const preview = { x: 0, y: 0, vy: 0, size: 1, squish: 0, squishV: 0, dead: false, rot: 0, mouth: 0, flapT: 0, next: 0.4 };

function openCustom(tab = custTab, focusName = false) {
  showScreen('custom');
  setTab(tab);
  refreshCustom();
  if (focusName) { nameIn.focus(); nameIn.select(); }
}

function setTab(tab) {
  custTab = tab;
  document.querySelectorAll('#custom .tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === tab));
  for (const k of ['me', 'body', 'style']) $('tab-' + k).classList.toggle('hidden', k !== tab);
}

const coinsHave = () => (profile && profile.coins) || 0;

// Builds the choice buttons for one option, marking the chosen one and any still locked
function renderChoices(key) {
  const box = document.querySelector('.choices[data-opt="' + key + '"]');
  box.textContent = '';
  if (key === 'wingCol') {
    for (const col of WING_COLS) {
      const b = document.createElement('button');
      b.style.background = col;
      b.title = col;
      if (look.wingCol === col) b.classList.add('on');
      b.addEventListener('click', () => { b.blur(); setLook({ wingCol: col }); });
      box.appendChild(b);
    }
    return;
  }
  for (const [k, o] of Object.entries(LOOK_OPTS[key])) {
    const b = document.createElement('button');
    const locked = o.cost && coinsHave() < o.cost;
    b.textContent = locked ? o.label + ' \u{1F512}' + o.cost : o.label;
    b.title = locked ? o.label + ': collect ' + o.cost + ' coins to unlock' : o.label;
    if (locked) b.classList.add('locked');
    if (look[key] === k) b.classList.add('on');
    b.addEventListener('click', () => {
      b.blur();
      if (locked) { say(o.label + ' unlocks when you have collected ' + o.cost + ' coins. You have ' + coinsHave() + '.'); setTab('me'); return; }
      const change = { [key]: k };
      // A new face accessory starts in its usual spot
      if (key === 'face' && FACES[k].x != null) { change.faceX = FACES[k].x; change.faceY = FACES[k].y; }
      setLook(change);
    });
    box.appendChild(b);
  }
}

function setLook(change) {
  Object.assign(look, change);
  if (profile) { profile.look = { ...look }; saveProfile(); }
  hero.size = lookSize().scale;
  refreshCustom();
}

function refreshCustom() {
  if (!profile) return;
  if (document.activeElement !== nameIn) nameIn.value = profile.name;
  $('delBtn').disabled = profiles.length < 2;
  $('hearBtn').disabled = !shout;
  $('hearCrashBtn').disabled = !crashSound;
  $('recBtn').innerHTML = shout ? '&#9679; Again' : '&#9679; Record';
  $('recCrashBtn').innerHTML = crashSound ? '&#9679; Again' : '&#9679; Record';
  for (const k of ['size', 'wings', 'wingCol', 'hat', 'face', 'cape', 'trail']) renderChoices(k);
  $('desc-size').textContent = lookSize().desc;
  $('desc-wings').textContent = lookWings().desc;
  $('coinsLine').textContent = '\u{1FA99} ' + coinsHave() + ' coins collected';
  $('dragHint').textContent = look.face !== 'none' ? 'Drag the ' + FACES[look.face].label.toLowerCase() + ' to move it' : '';
}

nameIn.addEventListener('input', () => {
  if (!profile) return;
  profile.name = nameIn.value.replace(/\s+/g, ' ').slice(0, 12) || 'Player';
  renderPlayers();
});
nameIn.addEventListener('change', () => { if (profile) { profile.name = profile.name.trim() || 'Player'; saveProfile(); renderPlayers(); } });
nameIn.addEventListener('keydown', e => { if (e.key === 'Enter') nameIn.blur(); });

// The preview is the character drawn big, using the same drawing as the game
// Game pixels to preview pixels, and where the character's centre sits on the preview
const PREVIEW_K = 2.55, PREVIEW_X = 0.58, PREVIEW_Y = 0.56;
function drawPreview(dt) {
  const p = preview;
  p.next -= dt;
  if (p.next <= 0) { p.flapT = 0.25; p.next = 0.75; p.squishV -= 10; }
  p.flapT -= dt;
  p.squishV += ((0 - p.squish) * 280 - p.squishV * 6.5) * dt;
  p.squish = Math.max(-1, Math.min(1.2, p.squish + p.squishV * dt));
  const level = shoutLevel();
  const want = level > 0 ? 0.15 + level * 0.6 : 0;
  p.mouth += (want - p.mouth) * Math.min(1, dt * (want > p.mouth ? 30 : 14));
  p.size += (lookSize().scale - p.size) * Math.min(1, dt * 6);

  const saved = ctx;
  ctx = pctx;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, previewCv.width, previewCv.height);
  ctx.setTransform(PREVIEW_K, 0, 0, PREVIEW_K, previewCv.width * PREVIEW_X, previewCv.height * PREVIEW_Y);
  ctx.imageSmoothingEnabled = true;
  drawHero(p, look);
  ctx = saved;
}

// Dragging a face accessory on the preview moves it around the face
let faceDrag = null;
function previewToFace(e) {
  const r = previewCv.getBoundingClientRect();
  const k = previewCv.width / r.width, s = PREVIEW_K * preview.size;
  const x = ((e.clientX - r.left) * k - previewCv.width * PREVIEW_X) / s / R;
  const y = ((e.clientY - r.top) * k - previewCv.height * PREVIEW_Y) / s / R;
  return [x, y];
}
previewCv.addEventListener('pointerdown', e => {
  if (look.face === 'none') return;
  faceDrag = e.pointerId;
  previewCv.setPointerCapture(e.pointerId);
  const [x, y] = previewToFace(e);
  Object.assign(look, { faceX: clampFace(x), faceY: clampFace(y) });
});
previewCv.addEventListener('pointermove', e => {
  if (e.pointerId !== faceDrag) return;
  const [x, y] = previewToFace(e);
  Object.assign(look, { faceX: clampFace(x), faceY: clampFace(y) });
});
const endFaceDrag = () => { if (faceDrag === null) return; faceDrag = null; setLook({}); };
previewCv.addEventListener('pointerup', endFaceDrag);
previewCv.addEventListener('pointercancel', endFaceDrag);
const clampFace = v => Math.max(-0.75, Math.min(0.75, v));

// ---------- Leaderboard ----------
let boardLevel = 'easy';
function openBoard() {
  boardLevel = diff;
  showScreen('board');
  renderBoardTab();
}
function renderBoardTab() {
  document.querySelectorAll('[data-bdiff]').forEach(b => b.classList.toggle('on', b.dataset.bdiff === boardLevel));
  renderBoard($('boardList'), boardLevel, null);
}

// ---------- Results at the end of a game ----------
function showResults() {
  const r = lastResult || { score: score(), rank: 0, level: diff };
  showScreen('results');
  $('resTitle').textContent = 'You scored ' + r.score + '!' + (r.newBest ? ' New best!' : '');
  $('resRank').textContent = r.rank === 1 ? '\u{1F3C6} Top of the ' + DIFFS[r.level].name + ' leaderboard!'
    : r.rank ? 'Number ' + r.rank + ' on ' + DIFFS[r.level].name + '!'
    : 'Not in the top ' + BOARD_SIZE + ' this time. Have another go!';
  renderBoard($('resList'), r.level, r.id, 5);
}
