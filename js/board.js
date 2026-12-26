'use strict';
// Nibling Bounce. The files load in order and share one set of names. This one has the leaderboard:
// the scores for each level, and all three together. It shows the top 10, plus where you rank. Kept on this device,
// and shown when the online leaderboard can't be reached.

const BOARD_KEY = 'nibling-bounce-board', BOARD_SIZE = 10, BOARD_KEEP = 500;   // rows shown, and scores remembered for each level

function loadBoard() {
  let b = null;
  try { b = JSON.parse(store.get(BOARD_KEY)); } catch (e) {}
  if (!b || typeof b !== 'object') b = {};
  for (const k of Object.keys(DIFFS)) if (!Array.isArray(b[k])) b[k] = [];
  return b;
}

// The best scores from every level in one list, each marked with the level it was played on.
function allTime() {
  const b = loadBoard();
  return Object.keys(DIFFS).flatMap(k => b[k].map(e => ({ ...e, level: k })))
    .sort(byScore);
}

// Sorts one level's scores and trims them to save. Below the top 10 the photo is dropped to save room:
// only your own row can show down there, and it uses your current photo.
const byScore = (x, y) => y.score - x.score || x.date - y.date;
const tidyScores = list => list.sort(byScore).slice(0, BOARD_KEEP).map((e, i) => i < BOARD_SIZE ? e : { ...e, thumb: null });

// Only the top 10 used to be kept, so a player's best score may be missing. This puts it back, so they still get a rank.
// What they flew with wasn't saved, so it shows the size and wings they have now.
function addMissingBests() {
  if (!dbWorks) return;
  const b = loadBoard();
  let added = false;
  for (const p of profiles) for (const k of Object.keys(DIFFS)) {
    const sc = (p.best && p.best[k]) || 0;
    if (!sc || b[k].some(e => e.pid === p.id && e.score >= sc)) continue;
    const kit = { ...LOOK_DEFAULT, ...(p.look || {}) };
    b[k].push({ id: 'best-' + p.id + '-' + k, pid: p.id, name: p.name, thumb: p.thumb, score: sc, date: p.created,
      size: kit.size, wings: kit.wings });
    added = true;
  }
  if (!added) return;
  for (const k of Object.keys(DIFFS)) b[k] = tidyScores(b[k]);
  store.set(BOARD_KEY, JSON.stringify(b));
}

// The id of the current player's best score on a level (or on all), if they have one
function myBestId(level) {
  const list = level === 'all' ? allTime() : loadBoard()[level];
  const e = profile && list.find(e => e.pid === profile.id);
  return e ? e.id : null;
}

// Adds a score and returns where it came, from 1 to 10, or 0 if it didn't make the top 10.
function addScore(level, entry) {
  const b = loadBoard(), list = b[level];
  list.push(entry);
  list.sort(byScore);
  const rank = list.indexOf(entry) + 1;
  b[level] = tidyScores(list);
  store.set(BOARD_KEY, JSON.stringify(b));
  return rank <= BOARD_SIZE ? rank : 0;
}

// What the player flew with, shown small next to their name: S, M or L for size and wings
const kitText = e => (e.size ? 'Size ' + e.size[0].toUpperCase() : '') + (e.wings ? ' · Wings ' + e.wings[0].toUpperCase() : '');

// Fills a list with rows. level is easy, medium, hard or all, where all also shows each score's level.
// highlight marks one entry (your best, or the game just played); limit shows only the top few.
function renderBoard(el, level, highlight, limit = BOARD_SIZE) {
  const list = level === 'all' ? allTime() : loadBoard()[level];
  const shown = list.slice(0, limit).map((e, i) => [e, i + 1]);
  // If your score is below the cut, show it at the bottom anyway
  const mine = list.findIndex(e => e.id === highlight);
  if (mine >= limit) shown.push([list[mine], mine + 1]);
  boardRows(el, shown, level, highlight, limit);
}

// The same, but with everyone's scores from the online leaderboard
function renderOnline(el, board, level, limit = BOARD_SIZE) {
  const me = board.me, shown = board.rows.slice(0, limit).map(e => [e, e.rank]);
  if (me && me.rank > limit) shown.push([me, me.rank]);
  boardRows(el, shown, level, me && me.id, limit);
}

function boardSays(el, msg) {
  const p = document.createElement('div');
  p.className = 'empty';
  p.textContent = msg;
  el.prepend(p);
}

function boardRows(el, shown, level, highlight, limit) {
  el.textContent = '';
  if (!shown.length) { boardSays(el, 'No scores yet. Be the first!'); return; }
  for (const [e, rank] of shown) {
    const row = document.createElement('div');
    row.className = 'line' + (e.id === highlight ? ' me' : '') + (rank > limit ? ' far' : '');
    const rk = document.createElement('span'); rk.className = 'rank'; rk.textContent = rank + '.';
    const img = document.createElement('img'); img.alt = '';
    img.src = e.thumb || (e.id === highlight && profile && profile.thumb) || defaultThumb;
    const nm = document.createElement('span'); nm.className = 'nm'; nm.textContent = e.name || 'Player';
    const kit = document.createElement('span'); kit.className = 'kit'; kit.textContent = kitText(e);
    const sc = document.createElement('span'); sc.className = 'sc'; sc.textContent = e.score;
    row.append(rk, img, nm, kit, sc);
    if (level === 'all') {
      const lv = document.createElement('span'); lv.className = 'lv ' + e.level; lv.textContent = DIFFS[e.level].name;
      sc.before(lv);
    }
    el.appendChild(row);
  }
}
