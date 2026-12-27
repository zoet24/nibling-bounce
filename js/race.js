'use strict';
// Nibling Bounce. The files load in order and share one set of names. This one has the race up the leaderboard during a game:
// your place on the level you're playing and the next person to beat, in the top right.

// ---------- Who to chase ----------
// Fetched on the start screen, so a slow connection never interrupts a game. Until they arrive, or without a connection,
// you race the scores saved on this device.
const RIVALS_FRESH = 60000;   // milliseconds before asking again
const rivalsFor = {};   // the latest for each player and level: { at, data }
const rivalsComing = new Set();
const rivalsKey = () => profile.id + ' ' + diff;
let rivalsRound = 0;   // goes up when a game ends, as anything fetched before that is out of date
async function loadRivals() {
  if (!profile || !ONLINE_URL) return;
  const p = profile, level = diff, k = rivalsKey(), had = rivalsFor[k], round = rivalsRound;
  if (had && Date.now() - had.at < RIVALS_FRESH || rivalsComing.has(k)) return;
  rivalsComing.add(k);
  let data = null;
  if (await syncOnline()) try { data = await postOnline('/rivals', { level, key: p.onlineKey || undefined }); } catch (e) {}
  rivalsComing.delete(k);
  if (!data) return;
  rivalsFor[k] = { at: round === rivalsRound ? Date.now() : 0, data };
  if (state === 'ready' && p === profile && level === diff) startRace();
}
function rivalsOutOfDate() {
  rivalsRound++;
  for (const r of Object.values(rivalsFor)) r.at = 0;
}

// The same thing from this device's scores: every score on the level, each other player's best, and the best of all
function rivalsHere() {
  const list = scoresFor(diff), seen = new Set(), rivals = [];
  const asRival = e => ({ name: e.name, score: e.score, level: e.level || diff, me: e.pid === profile.id,
    thumb: ((e.pid && profiles.find(p => p.id === e.pid)) || e).thumb });
  for (const e of list) {
    const who = e.pid || e.name;
    if (e.pid === profile.id || seen.has(who)) continue;
    seen.add(who);
    rivals.push(asRival(e));
  }
  const top = scoresFor('all')[0];
  return { scores: list.map(e => e.score), total: list.length, rivals, champ: top ? asRival(top) : null };
}

// ---------- The race ----------
let race = null;
function startRace() {
  if (!profile) { race = null; return; }
  const got = rivalsFor[rivalsKey()], { scores, total, rivals, champ } = got ? got.data : rivalsHere();
  // Everyone to beat, lowest first. Your own best is one of them, and once you're top of the level there's the All time champion.
  const targets = rivals.map(r => ({ ...r, says: 'OVERTOOK ' + r.name.toUpperCase() + '!' }));
  if (best > 0) targets.push({ name: 'YOUR BEST', score: best, me: true, says: 'NEW BEST!' });
  targets.sort((a, b) => a.score - b.score);
  const high = targets.length ? targets[targets.length - 1].score : 0;
  if (champ && !champ.me && champ.score >= high) {
    if (champ.level === diff && champ.score === high) targets[targets.length - 1].champ = true;
    else targets.push({ ...champ, champ: true });
  }
  for (const r of targets) if (!r.me) { r.img = new Image(); r.img.src = r.thumb || defaultThumb; }
  race = { scores, total, targets, next: 0, passed: null, move: 1, say: '', sayT: 0, quiet: 0, place: 0 };
  race.place = placeNow();
  // The scores to beat for first place, for saying how much you won by. This device's own scores might not be everyone's.
  race.toBeat = got ? { [diff]: rivals.length ? rivals[0].score : 0, all: champ && !champ.me ? champ.score : 0 } : {};
}

// How far ahead of everyone else the game finished, kept until the reward for it arrives: { hard: 536, all: 120 }
let wonBy = {};
function noteLead(sc) {
  for (const [board, was] of Object.entries((race && race.toBeat) || {})) if (was > 0 && sc > was) wonBy[board] = sc - was;
}

// Where this score would come on the level's leaderboard. A tie goes to whoever got there first.
// 0 means it's lower than every score that was sent, when there were too many to send.
function placeNow() {
  const sc = score(), i = race.scores.findIndex(s => s < sc);
  return i >= 0 ? i + 1 : race.total > race.scores.length ? 0 : race.total + 1;
}

const RACE_MOVE = 0.8, RACE_SAY = 1.8;   // seconds for the rows to swap, and for the message
function updateRace(dt) {
  if (!race) return;
  race.move = Math.min(1, race.move + dt / RACE_MOVE);
  race.sayT -= dt; race.quiet -= dt;
  const was = race.place, sc = score();
  race.place = placeNow();
  let passed = null;
  while (race.next < race.targets.length && sc > race.targets[race.next].score) passed = race.targets[race.next++];
  if (!passed) return;
  // Passing several at once only shows the last
  race.passed = passed;
  if (race.move >= 1) race.move = calm() ? 1 : 0;
  const top = race.place === 1 && was !== 1 && !passed.me;
  race.say = passed.champ ? 'ALL TIME CHAMPION!' : top ? 'TOP OF ' + D.name.toUpperCase() + '!' : passed.says;
  race.sayT = RACE_SAY;
  const big = passed.champ || top || passed.me;
  if (race.quiet > 0 && !big) return;
  race.quiet = 0.7;
  // Rounder than the coin dings, so you can tell them apart. Bigger moments get more notes.
  (big ? [392, 523, 659, 784] : [392, 587]).forEach((f, i) => tone(f, 0.14, 'triangle', 0.16, null, i * 0.08));
}

function placeText(n) {
  const end = n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th';
  return n + end;
}

// ---------- Drawing it ----------
const RACE_TOP = 15, RACE_GAP = 18;
function raceFace(img, x, y) {
  const r = 7;
  ctx.save();
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.clip();
  if (img && (img.width || img.naturalWidth)) ctx.drawImage(img, x - r, y - r, r * 2, r * 2);
  ctx.restore();
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.lineWidth = 1.2; ctx.strokeStyle = OUT; ctx.stroke();
}
const textWidth = (str, size) => { ctx.font = `bold ${size}px "Courier New", Courier, monospace`; return ctx.measureText(str).width; };

function drawRace() {
  if (!race) { text('SCORE ' + String(score()).padStart(5, '0'), W - 8, 14, 13, '#ffffff', 'right'); return; }
  const target = race.targets[race.next], sc = score(), first = race.place === 1, m = race.move;
  const ease = v => { v = Math.max(0, Math.min(1, v)); return v * v * (3 - 2 * v); };
  const up = ease(m * 2), down = ease(m * 2 - 1);   // first you climb past them, then the next one comes in above you

  // The columns are as wide as they need to be for the names showing
  const shown = [target, m < 1 && race.passed].filter(Boolean);
  const scoreX = W - 8, nameX = scoreX - Math.max(40, ...[sc, ...shown.map(r => r.score)].map(s => textWidth(String(s), 13))) - 8;
  const faceX = nameX - Math.max(textWidth('YOU', 13), ...shown.map(r => textWidth(r.name, 11))) - 11;
  const label = r => r.champ ? 'ALL TIME' : r.me ? '' : placeText(race.scores.filter(s => s > r.score).length + 1);
  const placeW = Math.max(race.place ? textWidth(placeText(race.place), 12) : 0, target ? textWidth(label(target), 10) : 0);

  // A soft dark strip behind the rows, so they show up over the sun and clouds. It glides to its new size.
  const wide = W - faceX + 18 + placeW, tall = target ? RACE_GAP * 2 : m < 1 ? RACE_GAP * (2 - up) : RACE_GAP;
  race.wide = race.wide && !calm() ? race.wide + (wide - race.wide) * 0.15 : wide;
  ctx.fillStyle = 'rgba(27,27,47,.5)';
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(W - race.wide, RACE_TOP - 9, race.wide + 6, tall, 5);
  else ctx.rect(W - race.wide, RACE_TOP - 9, race.wide + 6, tall);   // older iPads
  ctx.fill();

  const row = (y, alpha, place, img, name, points, size, color, shift = 0) => {
    if (alpha <= 0.01) return;
    ctx.save();
    ctx.globalAlpha *= alpha; ctx.translate(shift, 0);
    if (place) text(place, faceX - 12, y, size === 13 ? 12 : 10, color, 'right');
    raceFace(img, faceX, y);
    text(name, nameX, y, size, color, 'right');
    text(String(points), scoreX, y, size, color, 'right');
    ctx.restore();
  };
  const low = RACE_TOP + RACE_GAP, mineY = target ? low - RACE_GAP * up + RACE_GAP * down : m < 1 ? low - RACE_GAP * up : RACE_TOP;
  const faceOf = r => r.me ? face : r.img;
  if (m < 1 && race.passed) row(RACE_TOP + RACE_GAP * up, 1 - ease(m * 2 - 0.4), '', faceOf(race.passed), race.passed.name, race.passed.score, 11, '#c9d6ff');
  if (target) row(RACE_TOP, m < 1 ? down : 1, label(target), faceOf(target), target.name, target.score, 11, target.champ ? '#ff8ac2' : '#c9d6ff', m < 1 ? (1 - down) * 40 : 0);
  row(mineY, 1, race.place ? placeText(race.place) : '', face, 'YOU', sc, 13, first ? '#ffcc33' : '#ffffff');

  const under = low + (target ? 17 : 0);
  if (race.sayT > 0) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, race.sayT * 2);
    text(race.say, scoreX, under + (target || m >= 1 ? 0 : 17), 11, '#5fe07a', 'right');
    ctx.restore();
  }
}
