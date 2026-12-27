'use strict';
// Nibling Bounce. The files load in order and share one set of names. This one has the leaderboard:
// the scores for each level, today's, and all of them together. It shows the top 10, plus where you rank. Kept on this device,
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

// Today starts at midnight in the UK, wherever you are, so everyone shares the same day. The online service works it out the same way.
const ukDay = ms => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/London', year: 'numeric', month: '2-digit', day: '2-digit' }).format(ms);
function startOfToday() {
  const day = ukDay(Date.now()), utc = Date.parse(day + 'T00:00:00Z');
  return ukDay(utc - 3600000) === day ? utc - 3600000 : utc;   // summer time starts the day an hour early
}
function scoresFor(level) {
  if (level === 'today') { const from = startOfToday(); return allTime().filter(e => e.date >= from); }
  return level === 'all' ? allTime() : loadBoard()[level];
}

// The id of the current player's best score on a level (or today, or all), if they have one
function myBestId(level) {
  const list = scoresFor(level);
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

// What to save about an outfit, to draw it on the leaderboard
const outfitOf = L => ({ hat: L.hat, face: L.face, faceX: L.faceX, faceY: L.faceY, cape: L.cape, wingCol: L.wingCol, costume: L.costume });

// A small picture of a player in what they wore for a score. Scores from before outfits were saved just show the face.
// The part of the character to show, with the face's centre at 0, 0. It's as tall below as above, so the face lines up with the text.
const MINI = { x: -42, y: -43, w: 80, h: 86, scale: 3 };
function miniCharacter(photo, e) {
  const c = document.createElement('canvas'), img = new Image();
  c.className = 'mini';
  c.width = MINI.w * MINI.scale; c.height = MINI.h * MINI.scale;
  c.setAttribute('aria-hidden', 'true');
  img.onload = () => {
    const L = dressed({ ...LOOK_DEFAULT, ...(e.outfit || {}), wings: e.wings || 'medium' });
    const game = ctx, now = t;
    ctx = c.getContext('2d'); t = 0;   // the drawing code all uses these
    try {
      ctx.scale(MINI.scale, MINI.scale); ctx.translate(-MINI.x, -MINI.y);
      if (e.outfit) {
        drawCape(L, 0);
        drawWing(-0.25, L);
        ctx.save(); ctx.scale(-1, 1); drawWing(-0.25, L); ctx.restore();
      }
      ctx.save();
      ctx.beginPath(); ctx.arc(0, 0, R, 0, Math.PI * 2); ctx.clip();
      ctx.drawImage(img, -R, -R, 2 * R, 2 * R);
      ctx.restore();
      ctx.beginPath(); ctx.arc(0, 0, R, 0, Math.PI * 2);
      ctx.lineWidth = 2; ctx.strokeStyle = OUT; ctx.stroke();
      if (L.face !== 'none') drawFaceThing(L);
      if (L.hat !== 'none') drawHat(L);
    } finally { ctx = game; t = now; }
  };
  img.src = photo;
  return c;
}

// What the player flew with, shown small next to their name: S, M or L for size and wings
const kitText = e => (e.size ? 'Size ' + e.size[0].toUpperCase() : '') + (e.wings ? ' · Wings ' + e.wings[0].toUpperCase() : '');

// Fills a list with rows. level is easy, medium, hard, today or all. The last two also show each score's level.
// highlight marks one entry (your best, or the game just played); limit shows only the top few.
function renderBoard(el, level, highlight, limit = BOARD_SIZE) {
  const list = scoresFor(level);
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
  if (!shown.length) { boardSays(el, level === 'today' ? 'No scores yet today. Be the first!' : 'No scores yet. Be the first!'); return; }
  for (const [e, rank] of shown) {
    const row = document.createElement('div');
    row.className = 'line' + (e.id === highlight ? ' me' : '') + (rank > limit ? ' far' : '');
    const rk = document.createElement('span'); rk.className = 'rank'; rk.textContent = rank + '.';
    const img = miniCharacter(e.thumb || (e.id === highlight && profile && profile.thumb) || defaultThumb, e);
    const nm = document.createElement('span'); nm.className = 'nm'; nm.textContent = e.name || 'Player';
    const kit = document.createElement('span'); kit.className = 'kit'; kit.textContent = kitText(e);
    const sc = document.createElement('span'); sc.className = 'sc'; sc.textContent = e.score;
    const who = document.createElement('span'); who.className = 'who'; who.append(nm, kit);
    row.append(rk, img, who, sc);
    if (level === 'all' || level === 'today') {
      const lv = document.createElement('span'); lv.className = 'lv ' + e.level; lv.textContent = DIFFS[e.level].name;
      if (kit.textContent) kit.classList.add('dot');
      sc.before(lv);
    }
    el.appendChild(row);
  }
}
