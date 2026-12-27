'use strict';
// Nibling Bounce. The files load in order and share one set of names. This one has the saved players:
// each has a name, face, flap shout, look, best scores, coins to spend, the items they've bought and any extras for their next game.
// They live in this browser's own database (IndexedDB), which has room for photos and recordings.

// ---------- The database ----------
// If the browser has no database (some private modes), players still work but are forgotten on reload.
const profileDb = (() => {
  let dbp = null;
  const open = () => dbp || (dbp = new Promise((res, rej) => {
    if (!window.indexedDB) { rej(new Error('no database')); return; }
    const req = indexedDB.open('nibling-bounce', 1);
    req.onupgradeneeded = () => req.result.createObjectStore('profiles', { keyPath: 'id' });
    req.onsuccess = () => res(req.result);
    req.onerror = () => rej(req.error);
  }));
  const run = (mode, fn) => open().then(db => new Promise((res, rej) => {
    const tx = db.transaction('profiles', mode), st = tx.objectStore('profiles');
    const req = fn(st);
    tx.oncomplete = () => res(req && req.result);
    tx.onerror = () => rej(tx.error);
  }));
  return {
    all: () => run('readonly', st => st.getAll()),
    put: p => run('readwrite', st => st.put(p)),
    del: id => run('readwrite', st => st.delete(id)),
  };
})();
let dbWorks = true;

// ---------- Players ----------
let profiles = [], profile = null;
const CURRENT_KEY = 'nibling-bounce-player';

function newProfileData(name) {
  return {
    id: Date.now().toString(36) + Math.random().toString(36).slice(2, 7),
    name, faceURL: null, thumb: null, shout: null,
    look: { ...LOOK_DEFAULT }, best: { easy: 0, medium: 0, hard: 0 }, coins: 0, owned: [], extras: { hearts: 0, shields: 0 }, created: Date.now(),
  };
}

function saveProfile(p = profile) {
  if (!p || !dbWorks) return Promise.resolve();
  return profileDb.put(p).catch(() => {
    dbWorks = false;
    toast("Players can't be saved in this browser, so they'll be forgotten when the page closes.");
  });
}

const playerBest = () => (profile && profile.best && profile.best[diff]) || 0;

// Makes a player the one playing: their face, sounds, look and best score.
let switching = 0;
async function selectProfile(p) {
  const my = ++switching;
  buying = null;
  profile = p;
  store.set(CURRENT_KEY, p.id);
  look = { ...LOOK_DEFAULT, ...(p.look || {}) };
  if (!p.owned) {
    // Players from before the shop keep anything they're already wearing
    p.owned = ['hat', 'face', 'cape', 'trail'].filter(k => LOOK_OPTS[k][look[k]].cost).map(k => k + ':' + look[k]);
    saveProfile();
  }
  shout = dataToSound(p.shout);
  best = playerBest();
  hero.size = lookSize().scale;
  const f = await faceFromURL(p.faceURL);
  if (my !== switching) return;   // someone picked another player while this face was loading
  face = f;
  renderPlayers();
  refreshCustom();
  closePrize(true);
  wonBy = {};
  owed = countLeft = 0;
  checkPrizes();
  loadRivals();
}

async function addPlayer() {
  const p = newProfileData('Player ' + (profiles.length + 1));
  profiles.push(p);
  await saveProfile(p);
  await selectProfile(p);
  return p;
}

async function deletePlayer() {
  if (profiles.length < 2 || !profile) return;
  if (!confirm('Delete ' + profile.name + '? Their photo, sounds and look go too. '
    + (ONLINE_URL ? 'Their scores come off the online leaderboard, but stay on this device.' : 'Their leaderboard scores stay.'))) return;
  const gone = profile;
  queueDelete(gone);
  profiles = profiles.filter(p => p !== gone);
  if (dbWorks) await profileDb.del(gone.id).catch(() => {});
  await selectProfile(profiles[0]);
  syncOnline();
}

// Called when a recording is finished: keep it with the current player
function saveSound(kind, buf) {
  if (!profile) return;
  profile[kind] = soundToData(buf);
  saveProfile();
}

// Called when a photo is cropped: keep it with the current player
function setPlayerFace(c) {
  face = c;
  if (!profile) return;
  profile.faceURL = c.toDataURL('image/jpeg', 0.85);
  profile.thumb = faceThumb(c);
  saveProfile();
  renderPlayers();
}

// Saves the score, best and coins at the end of a game, and adds it to the leaderboard
let lastResult = null;
function gameOver(sc, coinsGot, isBest) {
  const level = diff;
  lastResult = { score: sc, coins: coinsGot, newBest: isBest, level, rank: 0, id: null };
  if (profile) {
    profile.coins = (profile.coins || 0) + coinsGot;
    profile.best = profile.best || {};
    if (sc > (profile.best[level] || 0)) profile.best[level] = sc;
  }
  if (sc <= 0) { saveProfile(); return; }
  const entry = {
    id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
    pid: profile ? profile.id : null, name: profile ? profile.name : 'Player',
    thumb: profile && profile.thumb, score: sc, coins: coinsGot, date: Date.now(),
    size: look.size, wings: look.wings, outfit: outfitOf(look),
  };
  lastResult.id = entry.id;
  lastResult.rank = addScore(level, entry);
  queueScore(profile, entry, level, playT);
  rivalsOutOfDate();
  noteLead(sc);
  saveProfile();
  lastResult.online = onlineBoard(level, entry.id);   // sends the score, then finds where it came
  lastResult.online.then(checkPrizes);
}

// ---------- Who's playing: the chips on the start screen ----------
const playersEl = $('players');
function renderPlayers() {
  playersEl.textContent = '';
  for (const p of profiles) {
    const b = document.createElement('button');
    b.className = p === profile ? 'on' : '';
    const img = document.createElement('img');
    img.alt = '';
    img.src = p.thumb || defaultThumb;
    const nm = document.createElement('span');
    nm.textContent = p.name;
    b.append(img, nm);
    b.addEventListener('click', () => { b.blur(); if (p !== profile) selectProfile(p); });
    playersEl.appendChild(b);
  }
  const add = document.createElement('button');
  add.innerHTML = '<span class="add">+</span><span>New</span>';
  add.title = 'Add a new player';
  add.addEventListener('click', async () => { add.blur(); await addPlayer(); openCustom('me', true); });
  playersEl.appendChild(add);
  const on = playersEl.querySelector('.on');
  if (on && on.scrollIntoView) on.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}
const defaultThumb = faceThumb(DEFAULT_FACE);

// ---------- Loading at the start ----------
// The first time, the face and best scores from before profiles existed become "Player 1".
async function loadProfiles() {
  try { profiles = (await profileDb.all()) || []; } catch (e) { dbWorks = false; profiles = []; }
  profiles.sort((a, b) => a.created - b.created);
  if (!profiles.length) {
    const p = newProfileData('Player 1');
    const oldFace = store.get('nibling-bounce-face');
    if (oldFace && oldFace.startsWith('data:image/')) {
      p.faceURL = oldFace;
      p.thumb = faceThumb(await faceFromURL(oldFace));
    }
    for (const k of Object.keys(DIFFS)) p.best[k] = +store.get('nibling-bounce-best-' + k) || 0;
    profiles.push(p);
    await saveProfile(p);
  }
  addMissingBests();
  const current = profiles.find(p => p.id === store.get(CURRENT_KEY)) || profiles[0];
  await selectProfile(current);
  syncOnline();
}
