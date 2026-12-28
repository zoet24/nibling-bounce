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
  stage.dataset.view = name || 'play';
  placeBtns();
  // The start menu, customise, the leaderboard and Play offline share one box: only its contents change
  const panes = { menu: 'home', custom: 'custom', board: 'board', offline: 'offline' };
  $('menu').classList.toggle('hidden', !(name in panes));
  for (const [v, id] of Object.entries(panes)) $(id).classList.toggle('hidden', v !== name);
  for (const s of SCREENS) $(s).classList.toggle('hidden', s !== name);
  if (name !== 'cam') stopCamera();
  if (name === null) { keepNews(); closePrize(); }   // never in the way of a game
  if (name === 'menu') syncOnline();   // sends a changed name or photo
  if (name === 'menu' && profile) setTimeout(checkPrizesAgain);   // once the game has gone back to the start
}


// Messages on the customise screen, under the record buttons
function say(msg) { statusEl.textContent = msg; showHint(statusEl); }
// Phone menus scroll, so make sure a new message is in view
function showHint(el) { if (phone && el.textContent) el.scrollIntoView({ block: 'nearest' }); }

// ---------- Customise ----------
const nameIn = $('nameIn');
const CUST_TABS = ['me', 'body', 'style', 'extras'];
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
  document.querySelectorAll('#custom .tabs button').forEach(b => setOn(b, b.dataset.tab === tab));
  for (const k of CUST_TABS) $('tab-' + k).classList.toggle('hidden', k !== tab);
  $('tab-' + tab).scrollTop = 0;
  $('custBack').disabled = tab === CUST_TABS[0];
  $('custNext').disabled = tab === CUST_TABS[CUST_TABS.length - 1];
}
// Back and Next, beside Done, step through the tabs in order
const stepTab = by => setTab(CUST_TABS[CUST_TABS.indexOf(custTab) + by] || custTab);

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
// Costumes cover the hat, cape and trail, so choosing one of those takes the costume off.
const COVERED = ['hat', 'cape', 'trail'];
const wearing = (key, k) => COVERED.includes(key) ? { [key]: k, costume: 'none' } : key === 'face' && FACES[k].x != null ? { face: k, faceX: FACES[k].x, faceY: FACES[k].y } : { [key]: k };
// Messages about an item go right under its row
function shopSay(key, msg) {
  const el = $('shopHint');
  document.querySelector('.choices[data-opt="' + key + '"]').parentNode.after(el);
  el.textContent = msg;
  showHint(el);
}
// What to call an item in a message: 'crown', 'eye patch', 'gold cape', 'rainbow trail'
const itemName = (key, o) => (o.name || o.label).toLowerCase() + (key === 'cape' || key === 'trail' ? ' ' + key : '');

// Builds the choice buttons for one option, marking the chosen one and any still locked
function renderChoices(key) {
  const box = document.querySelector('.choices[data-opt="' + key + '"]');
  const slid = box.scrollLeft;   // rows can slide sideways on phones: keep the place
  box.textContent = '';
  if (key === 'wingCol') {
    for (const col of WING_COLS) {
      const b = document.createElement('button');
      b.style.background = col;
      b.title = WING_COL_NAMES[WING_COLS.indexOf(col)];
      b.setAttribute('aria-label', b.title);
      setOn(b, look.wingCol === col);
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
    setOn(b, look[key] === k && !(COVERED.includes(key) && look.costume !== 'none'));
    b.addEventListener('click', () => {
      b.blur();
      if (forSale && !(trying && afford)) {
        if (!trying) {
          stopTryOn();
          buying = id;
          Object.assign(look, wearing(key, k));
          refreshCustom();
        }
        shopSay(key, 'Trying on the ' + itemName(key, o) + '. ' + (afford ? 'Tap again to buy it for ' + o.cost + ' coins.'
          : 'It costs ' + o.cost + ' coins, so you need ' + (o.cost - coinsHave()) + ' more!'));
        return;
      }
      if (forSale) {
        // Keep the item just as it was tried on, including where a face accessory was dragged to
        profile.coins -= o.cost;
        profile.owned.push(id);
        buying = null;
        setLook({});
        shopSay(key, 'You bought the ' + itemName(key, o) + '! ' + coinsHave() + ' coins left.');
        return;
      }
      stopTryOn();
      setLook(wearing(key, k));
    });
    box.appendChild(b);
  }
  box.scrollLeft = slid;
  // "Buy now?" is wider than the price, so make sure all of it shows
  const buy = box.querySelector('.buy');
  if (buy) box.scrollLeft = Math.max(box.scrollLeft, buy.offsetLeft - box.offsetLeft + buy.offsetWidth + 6 - box.clientWidth);
}

// ---------- Extras: hearts and shields for the next game ----------
// They're bought in order and each one costs more than the last. They only last one game, then the prices start again.
const EXTRAS = {
  hearts:  { one: 'heart',  icon: '\u2764\uFE0F' },
  shields: { one: 'shield', icon: '\u{1F6E1}\uFE0F' },
};
const EXTRA_COSTS = [100, 200, 300];
const extrasOwned = k => (profile && profile.extras && profile.extras[k]) || 0;
// Counts the one being tried out too, so it shows beside the menu before it's bought
const extraCount = k => extrasOwned(k) + (buying === 'extra:' + k ? 1 : 0);
// The first flap of a game uses them up. The game already has its hearts and shields by then.
function useExtras() {
  if (!extrasOwned('hearts') && !extrasOwned('shields') && !umbrellaOwned()) return;
  profile.extras = { hearts: 0, shields: 0, umbrella: null };
  saveProfile();
}
const extraSay = msg => { $('extraHint').textContent = msg; };

function renderExtras(k) {
  const box = document.querySelector('.choices[data-extra="' + k + '"]'), { one, icon } = EXTRAS[k];
  const have = extrasOwned(k), id = 'extra:' + k;
  box.textContent = '';
  EXTRA_COSTS.forEach((cost, i) => {
    const b = document.createElement('button');
    const trying = i === have && buying === id, afford = coinsHave() >= cost;
    b.textContent = i < have ? icon + ' \u2713' : trying && afford ? 'Buy now? \u{1FA99}' + cost : icon + ' \u{1FA99}' + cost;
    b.title = i < have ? 'Ready for your next game' : 'Extra ' + one + ': ' + cost + ' coins';
    b.classList.add(i < have ? 'on' : !afford ? 'locked' : trying ? 'buy' : 'forSale');
    b.disabled = i !== have;
    if (i < have) b.classList.add('owned');
    b.addEventListener('click', () => {
      b.blur();
      if (trying && afford) {
        profile.coins -= cost;
        profile.extras = { ...profile.extras, [k]: have + 1 };
        buying = null;
        saveProfile();
        refreshCustom();
        extraSay('You bought an extra ' + one + ' for your next game! ' + coinsHave() + ' coins left.');
        return;
      }
      if (!trying) { stopTryOn(); buying = id; refreshCustom(); }
      extraSay(afford ? 'Tap again to buy this for your next game. It costs ' + cost + ' coins.'
        : 'It costs ' + cost + ' coins, so you need ' + (cost - coinsHave()) + ' more!');
    });
    box.appendChild(b);
  });
}

// Umbrellas for the next game: one at a time, either cheap or sturdy
const umbrellaOwned = () => (profile && profile.extras && profile.extras.umbrella) || null;
// The one to show beside the menu, which might only be being tried out
const umbrellaShown = () => Object.keys(UMBRELLAS).find(k => buying === 'umbrella:' + k) || umbrellaOwned();

function renderUmbrellas() {
  const box = $('umbrellas'), have = umbrellaOwned();
  box.textContent = '';
  for (const [k, u] of Object.entries(UMBRELLAS)) {
    const b = document.createElement('button');
    const id = 'umbrella:' + k, name = u.label.toLowerCase() + ' umbrella', trying = buying === id, afford = coinsHave() >= u.cost;
    b.textContent = have === k ? u.label + ' \u2713' : trying && afford ? 'Buy now? \u{1FA99}' + u.cost : u.label + ' \u{1FA99}' + u.cost;
    b.title = have === k ? 'Ready for your next game' : have ? 'You can only carry one umbrella' : 'A ' + name + ': ' + u.cost + ' coins';
    b.classList.add(have === k ? 'on' : !afford ? 'locked' : trying ? 'buy' : 'forSale');
    if (have === k) b.classList.add('owned');
    b.disabled = !!have;
    b.addEventListener('click', () => {
      b.blur();
      if (trying && afford) {
        profile.coins -= u.cost;
        profile.extras = { ...profile.extras, umbrella: k };
        buying = null;
        saveProfile();
        refreshCustom();
        extraSay('You bought a ' + name + ' for your next game! ' + coinsHave() + ' coins left.');
        $('extraHint').scrollIntoView({ block: 'nearest' });
        return;
      }
      if (!trying) { stopTryOn(); buying = id; refreshCustom(); }
      extraSay(u.desc + ' ' + (afford ? 'Tap again to buy it for ' + u.cost + ' coins.'
        : 'It costs ' + u.cost + ' coins, so you need ' + (u.cost - coinsHave()) + ' more!'));
      $('extraHint').scrollIntoView({ block: 'nearest' });   // on phones it's below the buttons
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
  renderCostumes();
  for (const k of Object.keys(EXTRAS)) renderExtras(k);
  renderUmbrellas();
  extraSay('Get a boost for your next game. Extras only last one game!');
  $('desc-size').textContent = lookSize().desc;
  $('desc-wings').textContent = lookWings().desc;
  $('coinsLine').textContent = '\u{1FA99} ' + coinsHave() + ' coins to spend';
  $('shopHint').textContent = '';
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
let boardTurn = 0;
async function renderBoardTab() {
  document.querySelectorAll('[data-bdiff]').forEach(b => setOn(b, b.dataset.bdiff === boardLevel));
  const el = $('boardList'), level = boardLevel, turn = ++boardTurn;
  if (ONLINE_URL) {
    el.textContent = '';
    boardSays(el, 'Loading scores...');
    const board = await onlineBoard(level);
    if (turn !== boardTurn) return;   // another tab was picked while this one loaded
    if (board) { renderOnline(el, board, level); return; }
  }
  renderBoard(el, level, myBestId(level));
  if (ONLINE_URL) boardSays(el, navigator.onLine === false
    ? "No internet, so these are this device's scores. New ones get sent when you're back online."
    : "Can't reach the online leaderboard. Here are this device's scores.");
}

// ---------- Results at the end of a game ----------
async function showResults() {
  const r = lastResult || { score: score(), rank: 0, level: diff };
  showScreen('results');
  $('resTitle').textContent = 'You scored ' + r.score + '!' + (r.newBest ? ' New best!' : '');
  const el = $('resList');
  tellNews();   // if the rewards came back before this screen did
  const sayRank = rank => {
    $('resRank').textContent = rank === 1 ? '\u{1F3C6} Top of the ' + DIFFS[r.level].name + ' leaderboard!'
      : rank && rank <= BOARD_SIZE ? 'Number ' + rank + ' on ' + DIFFS[r.level].name + '!'
      : 'Not in the top ' + BOARD_SIZE + ' this time. Have another go!';
  };
  if (r.online && ONLINE_URL) {
    $('resRank').textContent = 'Checking the leaderboard...';
    el.textContent = '';
    const board = await r.online;
    if (r !== lastResult || view !== 'results') return;   // already playing again
    if (board && board.me) { sayRank(board.me.rank); renderOnline(el, board, r.level, 5); return; }
  }
  sayRank(r.rank);
  renderBoard(el, r.level, r.id, 5);
}
