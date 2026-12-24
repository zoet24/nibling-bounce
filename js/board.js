'use strict';
// Nibling Bounce. The files load in order and share one set of names. This one has the leaderboard:
// the top 10 scores for each level, kept on this device only.

const BOARD_KEY = 'nibling-bounce-board', BOARD_SIZE = 10;

function loadBoard() {
  let b = null;
  try { b = JSON.parse(store.get(BOARD_KEY)); } catch (e) {}
  if (!b || typeof b !== 'object') b = {};
  for (const k of Object.keys(DIFFS)) if (!Array.isArray(b[k])) b[k] = [];
  return b;
}

// Adds a score and returns where it came, from 1 to 10, or 0 if it didn't make the top 10.
function addScore(level, entry) {
  const b = loadBoard(), list = b[level];
  list.push(entry);
  list.sort((x, y) => y.score - x.score || x.date - y.date);
  const rank = list.indexOf(entry) + 1;
  b[level] = list.slice(0, BOARD_SIZE);
  store.set(BOARD_KEY, JSON.stringify(b));
  return rank <= BOARD_SIZE ? rank : 0;
}

function clearBoard(level) {
  const b = loadBoard();
  b[level] = [];
  store.set(BOARD_KEY, JSON.stringify(b));
}

// What the player flew with, shown small next to their name: S, M or L for size and wings
const kitText = e => (e.size ? 'Size ' + e.size[0].toUpperCase() : '') + (e.wings ? ' · Wings ' + e.wings[0].toUpperCase() : '');

// Fills a list with rows. highlight marks one entry (the game just played); limit shows only the top few.
function renderBoard(el, level, highlight, limit = BOARD_SIZE) {
  const list = loadBoard()[level];
  el.textContent = '';
  if (!list.length) {
    const p = document.createElement('div');
    p.className = 'empty';
    p.textContent = 'No scores yet. Be the first!';
    el.appendChild(p);
    return;
  }
  const shown = list.slice(0, limit).map((e, i) => [e, i + 1]);
  // If your score made the board but is below the cut, show it at the bottom anyway
  const mine = list.findIndex(e => e.id === highlight);
  if (mine >= limit) shown.push([list[mine], mine + 1]);
  for (const [e, rank] of shown) {
    const row = document.createElement('div');
    row.className = 'line' + (e.id === highlight ? ' me' : '');
    const rk = document.createElement('span'); rk.className = 'rank'; rk.textContent = rank + '.';
    const img = document.createElement('img'); img.alt = ''; if (e.thumb) img.src = e.thumb;
    const nm = document.createElement('span'); nm.className = 'nm'; nm.textContent = e.name || 'Player';
    const kit = document.createElement('span'); kit.className = 'kit'; kit.textContent = kitText(e);
    const sc = document.createElement('span'); sc.className = 'sc'; sc.textContent = e.score;
    row.append(rk, img, nm, kit, sc);
    el.appendChild(row);
  }
}
