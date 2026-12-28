'use strict';
// Nibling Bounce. The files load in order and share one set of names. This one has the online leaderboard:
// it sends names, small photos and scores to the service in server/, and fetches everyone's best.
// Everything else about a player stays on this device. Without a connection, the game shows this device's own scores.

// Where the service lives. Local testing uses a copy running on this computer.
const LIVE_URL = 'https://nibling-bounce.nibling-games.workers.dev';
const ONLINE_URL = location.hostname === 'localhost' ? 'http://localhost:8787' : LIVE_URL;
const ONLINE_WAIT = 6000;   // milliseconds before giving up and showing this device's scores
$('onlineNote').classList.toggle('hidden', !ONLINE_URL);

async function postOnline(path, body) {
  if (navigator.onLine === false) throw new Error('no internet');   // don't keep anyone waiting
  const stop = new AbortController(), timer = setTimeout(() => stop.abort(), ONLINE_WAIT);
  try {
    // Sent as plain text, so the browser doesn't need to ask permission with an extra request
    const r = await fetch(ONLINE_URL + path, { method: 'POST', body: JSON.stringify(body), signal: stop.signal });
    // A 400 means it will never be accepted, so there's no point trying again
    if (!r.ok && r.status !== 400) throw new Error('leaderboard ' + r.status);
    return r.ok ? await r.json() : null;
  } finally { clearTimeout(timer); }
}

// Each player has a secret key, made the first time they score. It proves their scores are theirs, so it's never shown.
function onlineKey(p) {
  if (!p.onlineKey) p.onlineKey = [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join('');
  return p.onlineKey;
}

// Scores wait with the player until they've been sent, so ones from offline games go up later
function queueScore(p, entry, level, secs) {
  if (!ONLINE_URL || !p) return;
  onlineKey(p);
  p.unsent = [...(p.unsent || []), { id: entry.id, level, score: entry.score, secs: Math.ceil(secs), date: entry.date,
    size: entry.size, wings: entry.wings, outfit: entry.outfit }];
}

// Players deleted here still have to be removed online, even if that has to wait for a connection
const GONE_KEY = 'nibling-bounce-gone';
function goneKeys() { try { return JSON.parse(store.get(GONE_KEY)) || []; } catch (e) { return []; } }
function queueDelete(p) {
  if (p.onlineKey) store.set(GONE_KEY, JSON.stringify([...goneKeys(), p.onlineKey]));
}

// Sends whatever is waiting: deleted players, new scores, then changed names and photos.
// Resolves to whether it all went. One at a time, so a player's delete can never be overtaken by their last score.
let syncing = Promise.resolve(true);
function syncOnline() {
  if (!ONLINE_URL) return syncing;
  return syncing = syncing.then(sendWaiting).then(() => true, () => false);   // no connection: try again next time
}
async function sendWaiting() {
  for (const p of [...profiles]) {
    while (p.unsent && p.unsent.length && profiles.includes(p)) {
      const some = p.unsent.slice(0, 20), name = p.name, thumb = p.thumb;
      await postOnline('/scores', { key: p.onlineKey, name, thumb, scores: some });
      p.unsent = p.unsent.filter(s => !some.includes(s));
      p.sentAs = { name, thumb };
      if (profiles.includes(p)) await saveProfile(p);
    }
    if (p.sentAs && profiles.includes(p) && (p.sentAs.name !== p.name || p.sentAs.thumb !== p.thumb)) {
      const name = p.name, thumb = p.thumb;
      await postOnline('/player', { key: p.onlineKey, name, thumb });
      p.sentAs = { name, thumb };
      if (profiles.includes(p)) await saveProfile(p);
    }
  }
  for (const key of goneKeys()) {
    await postOnline('/delete', { key });
    store.set(GONE_KEY, JSON.stringify(goneKeys().filter(k => k !== key)));
  }
}
window.addEventListener('online', syncOnline);

// Everyone's top 10 for a level (or today, or all), plus your row: your best, or the score with this id. Null if it can't be reached.
async function onlineBoard(level, id) {
  if (!ONLINE_URL) return null;
  const p = profile;
  if (!await syncOnline()) return null;   // your latest score has to be there first
  try { return await postOnline('/board', { level, id: id || undefined, key: (p && p.onlineKey) || undefined }); } catch (e) { return null; }
}
