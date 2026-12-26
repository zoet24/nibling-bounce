'use strict';
// Nibling Bounce. The files load in order and share one set of names. This one has the screens
// over the game: start, customise, camera, crop, leaderboard and results.

// ---------- Switching screens ----------
const SCREENS = ['cam', 'crop', 'results'];
let view = 'menu';   // which screen is showing (null while playing)
function showScreen(name) {
  view = name;
  if (name !== 'custom') stopTryOn();
  stage.classList.toggle('playing', name === null);
  // The start menu, customise and the leaderboard share one box: only its contents change
  const panes = { menu: 'home', custom: 'custom', board: 'board' };
  $('menu').classList.toggle('hidden', !(name in panes));
  for (const [v, id] of Object.entries(panes)) $(id).classList.toggle('hidden', v !== name);
  for (const s of SCREENS) $(s).classList.toggle('hidden', s !== name);
  if (name !== 'cam') stopCamera();
}


// Messages on the customise screen, under the record buttons
function say(msg) { statusEl.textContent = msg; }

// ---------- Customise ----------
const nameIn = $('nameIn');
let custTab = 'me';

function openCustom(tab = custTab, focusName = false) {
  showScreen('custom');
  setTab(tab);
  refreshCustom();
  if (focusName) { nameIn.focus(); nameIn.select(); }
}

function setTab(tab) {
  custTab = tab;
  if (buying) { stopTryOn(); refreshCustom(); }
  document.querySelectorAll('#custom .tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === tab));
  for (const k of ['me', 'body', 'style']) $('tab-' + k).classList.toggle('hidden', k !== tab);
}

const coinsHave = () => (profile && profile.coins) || 0;
// Items with a price are bought one by one with coins. A first tap tries the item on, a second tap buys it.
// While trying on, the item is only in look, which is what gets drawn. The player's saved look stays as it was.
const owns = (key, k) => !LOOK_OPTS[key][k].cost || (profile && profile.owned || []).includes(key + ':' + k);
let buying = null;   // the item being tried on, as 'hat:crown'
function stopTryOn() {
  if (!buying) return;
  buying = null;
  look = { ...LOOK_DEFAULT, ...(profile && profile.look) };
}
// What choosing an item changes. A new face accessory starts in its usual spot.
const wearing = (key, k) => key === 'face' && FACES[k].x != null ? { face: k, faceX: FACES[k].x, faceY: FACES[k].y } : { [key]: k };
const shopSay = msg => { $('dragHint').textContent = msg; };
// What to call an item in a message: 'crown', 'eye patch', 'gold cape', 'rainbow trail'
const itemName = (key, o) => (o.name || o.label).toLowerCase() + (key === 'cape' || key === 'trail' ? ' ' + key : '');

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
    const id = key + ':' + k, forSale = !owns(key, k), trying = buying === id, afford = coinsHave() >= o.cost;
    b.textContent = !forSale ? o.label : trying && afford ? 'Buy now? \u{1FA99}' + o.cost : o.label + ' \u{1FA99}' + o.cost;
    b.title = forSale ? o.label + ': ' + o.cost + ' coins' : o.label;
    if (forSale) b.classList.add(!afford ? 'locked' : trying ? 'buy' : 'forSale');
    if (look[key] === k) b.classList.add('on');
    b.addEventListener('click', () => {
      b.blur();
      if (forSale && !(trying && afford)) {
        if (!trying) {
          stopTryOn();
          buying = id;
          Object.assign(look, wearing(key, k));
          refreshCustom();
        }
        shopSay('Trying on the ' + itemName(key, o) + '. ' + (afford ? 'Tap again to buy it for ' + o.cost + ' coins.'
          : 'It costs ' + o.cost + ' coins, so you need ' + (o.cost - coinsHave()) + ' more!'));
        return;
      }
      if (forSale) {
        // Keep the item just as it was tried on, including where a face accessory was dragged to
        profile.coins -= o.cost;
        profile.owned.push(id);
        buying = null;
        setLook({});
        shopSay('You bought the ' + itemName(key, o) + '! ' + coinsHave() + ' coins left.');
        return;
      }
      stopTryOn();
      setLook(wearing(key, k));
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
  $('recBtn').innerHTML = shout ? '&#9679; Again' : '&#9679; Record';
  for (const k of ['size', 'wings', 'wingCol', 'hat', 'face', 'cape', 'trail']) renderChoices(k);
  $('desc-size').textContent = lookSize().desc;
  $('desc-wings').textContent = lookWings().desc;
  $('coinsLine').textContent = '\u{1FA99} ' + coinsHave() + ' coins to spend';
  $('dragHint').textContent = look.face !== 'none' ? 'Drag the ' + FACES[look.face].label.toLowerCase() + ' on your character to move it.' : '';
}

nameIn.addEventListener('input', () => {
  if (!profile) return;
  profile.name = nameIn.value.replace(/\s+/g, ' ').slice(0, 12) || 'Player';
  renderPlayers();
});
nameIn.addEventListener('change', () => { if (profile) { profile.name = profile.name.trim() || 'Player'; saveProfile(); renderPlayers(); } });
nameIn.addEventListener('keydown', e => { if (e.key === 'Enter') nameIn.blur(); });

// Dragging a face accessory on the character beside the menu moves it around the face
let faceDrag = null;
function canvasToFace(e) {
  const r = cv.getBoundingClientRect();
  const x = (e.clientX - r.left) / r.width * W, y = (e.clientY - r.top) / r.height * H;
  const s = R * hero.size;
  return [(x - hero.x) / s, (y - hero.y) / s];
}
cv.addEventListener('pointerdown', e => {
  if (view !== 'custom' || look.face === 'none') return;
  const [x, y] = canvasToFace(e);
  if (Math.hypot(x, y) > 1.3) return;   // only a press on the face picks it up
  faceDrag = e.pointerId;
  cv.setPointerCapture(e.pointerId);
  Object.assign(look, { faceX: clampFace(x), faceY: clampFace(y) });
});
cv.addEventListener('pointermove', e => {
  if (e.pointerId !== faceDrag) return;
  const [x, y] = canvasToFace(e);
  Object.assign(look, { faceX: clampFace(x), faceY: clampFace(y) });
});
const endFaceDrag = () => {
  if (faceDrag === null) return;
  faceDrag = null;
  if (!buying) { setLook({}); return; }
  // While trying something on, only save the move if it's the player's own accessory
  if (profile && !buying.startsWith('face:')) { Object.assign(profile.look, { faceX: look.faceX, faceY: look.faceY }); saveProfile(); }
};
cv.addEventListener('pointerup', endFaceDrag);
cv.addEventListener('pointercancel', endFaceDrag);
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
  renderBoard($('boardList'), boardLevel, myBestId(boardLevel));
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
