// The online leaderboard for Nibling Bounce: a Cloudflare Worker with a D1 database.
// It keeps each player's name, small photo and scores (with the level, date, size, wings and outfit), and the
// rewards they've won for reaching the top of a leaderboard. Nothing else.
//
// Every request is a POST with JSON in the body:
//   /scores  { key, name, thumb, scores: [{ id, level, score, secs, date, size, wings, outfit }] }   adds scores
//   /player  { key, name, thumb }   updates a player's name and photo
//   /delete  { key }                removes a player and all their scores
//   /board   { key, level, id }     the top 10, plus where you rank (or where the score with that id does)
//            level can also be all, or today, which starts at midnight in the UK
//   /rivals  { key, level }         every score on a level and each other player's best, to race against during a game
//   /prizes  { key, after }         the rewards won since number after, and whether you're top of Today and All time now
// key is a secret made on the player's device. Whoever has it can change that player, so it's never sent back.

const ORIGINS = ['https://zoet24.github.io', 'http://localhost:8765'];
const LEVELS = ['easy', 'medium', 'hard'], KIT = ['small', 'medium', 'large'];
const MAX_RIVALS = 100, MAX_RACE = 1000;   // the most players and scores sent for a race
const TOP = 10, MAX_BODY = 40000, MAX_THUMB = 8000, MAX_SCORES = 20;
// The most points a game could really earn. The best test bot managed about 550 a second.
const MAX_PER_SEC = 1200, MAX_SCORE = 1000000;

class Bad extends Error {}
const check = (ok, why) => { if (!ok) throw new Bad(why); };

async function pidOf(key) {
  check(typeof key === 'string' && /^[0-9a-f]{32}$/.test(key), 'key');
  const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(key));
  return [...new Uint8Array(h)].map(b => b.toString(16).padStart(2, '0')).join('');
}

function cleanName(name) {
  const s = typeof name === 'string' ? name.replace(/[\p{C}\p{Zl}\p{Zp}]/gu, '').trim() : '';
  return [...s].slice(0, 12).join('').trim() || 'Player';
}

// Only small JPEGs, which is what the game makes
const cleanThumb = t => typeof t === 'string' && t.length <= MAX_THUMB && /^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+={0,2}$/.test(t) ? t : null;

const savePlayer = (db, pid, b) => db.prepare(
  'INSERT INTO players (pid, name, thumb) VALUES (?1, ?2, ?3) ON CONFLICT (pid) DO UPDATE SET name = ?2, thumb = ?3')
  .bind(pid, cleanName(b.name), cleanThumb(b.thumb));

// Days start at midnight in the UK, wherever the player is. The clocks only ever change after midnight.
const ukDay = ms => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/London', year: 'numeric', month: '2-digit', day: '2-digit' }).format(ms);
function ukMidnight(ms) {
  const day = ukDay(ms), utc = Date.parse(day + 'T00:00:00Z');
  return ukDay(utc - 3600000) === day ? utc - 3600000 : utc;   // summer time starts the day an hour early
}

// Gives the daily reward for every finished day that hasn't been settled yet. It happens whenever someone next plays or looks,
// so nothing has to run at midnight. The table allows one winner a day, even if two people arrive at once.
async function settleDays(db, now) {
  const today = ukMidnight(now);
  const row = await db.prepare('SELECT upto FROM settled WHERE one = 1').first();
  // The first day to count is the day this went live
  if (!row) { await db.prepare('INSERT OR IGNORE INTO settled (one, upto) VALUES (1, ?)').bind(today).run(); return; }
  if (row.upto >= today) return;
  const { results } = await db.prepare('SELECT pid, date FROM scores WHERE date >= ? AND date < ? ORDER BY score DESC, date').bind(row.upto, today).all();
  const winners = new Map();
  for (const s of results) if (!winners.has(ukDay(s.date))) winners.set(ukDay(s.date), s.pid);
  await db.batch([
    ...[...winners].sort().map(([day, pid]) => db.prepare("INSERT OR IGNORE INTO prizes (pid, kind, day) VALUES (?, 'today', ?)").bind(pid, day)),
    db.prepare('UPDATE settled SET upto = MAX(upto, ?) WHERE one = 1').bind(today),
  ]);
}

const cleanKit = k => KIT.includes(k) ? k : null;

// The outfit is only used to pick things to draw, so short plain words, a colour and two small numbers are all it can hold
const word = w => typeof w === 'string' && /^[a-z]{1,16}$/.test(w) ? w : 'none';
const spot = n => typeof n === 'number' && Math.abs(n) <= 1.5 ? Math.round(n * 100) / 100 : 0;
const cleanOutfit = o => o && typeof o === 'object' ? JSON.stringify({ hat: word(o.hat), face: word(o.face), faceX: spot(o.faceX), faceY: spot(o.faceY),
  cape: word(o.cape), wingCol: /^#[0-9a-f]{6}$/.test(o.wingCol) ? o.wingCol : '#ffffff', costume: word(o.costume) }) : null;

const goodScore = s => s && typeof s.id === 'string' && /^[a-z0-9]{6,24}$/.test(s.id) && LEVELS.includes(s.level)
  && Number.isInteger(s.score) && s.score > 0 && s.score <= MAX_SCORE && s.secs > 0 && s.score <= s.secs * MAX_PER_SEC + 100;

const actions = {
  async '/scores'(db, b) {
    const pid = await pidOf(b.key);
    check(Array.isArray(b.scores) && b.scores.length <= MAX_SCORES, 'scores');
    const good = b.scores.filter(goodScore), now = Date.now();
    if (!good.length) return { added: 0 };
    await settleDays(db, now);
    // Who was top before and after. Taking first place wins a reward, but beating your own best doesn't.
    const boards = [...new Set(good.map(s => s.level)), 'all'];
    const leaders = boards.map(k => k === 'all' ? db.prepare('SELECT pid FROM scores ORDER BY score DESC, date LIMIT 1')
      : db.prepare('SELECT pid FROM scores WHERE level = ? ORDER BY score DESC, date LIMIT 1').bind(k));
    const done = await db.batch([...leaders, savePlayer(db, pid, b), ...good.map(s => db.prepare(
      'INSERT INTO scores (id, pid, level, score, date, size, wings, outfit) VALUES (?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT (id) DO NOTHING')
      .bind(s.id, pid, s.level, s.score, Number.isInteger(s.date) && s.date > 0 ? Math.min(s.date, now) : now, cleanKit(s.size), cleanKit(s.wings), cleanOutfit(s.outfit))), ...leaders]);
    const topOf = (from, i) => (done[from + i].results[0] || {}).pid;
    const won = boards.filter((k, i) => topOf(done.length - boards.length, i) === pid && topOf(0, i) !== pid);
    if (won.length) await db.batch(won.map(k => db.prepare('INSERT INTO prizes (pid, kind) VALUES (?, ?)').bind(pid, k)));
    return { added: good.length };
  },

  async '/player'(db, b) {
    const pid = await pidOf(b.key);
    await db.prepare('UPDATE players SET name = ?2, thumb = ?3 WHERE pid = ?1').bind(pid, cleanName(b.name), cleanThumb(b.thumb)).run();
    return {};
  },

  async '/delete'(db, b) {
    const pid = await pidOf(b.key);
    await db.batch([
      db.prepare('DELETE FROM scores WHERE pid = ?').bind(pid),
      db.prepare('DELETE FROM prizes WHERE pid = ?').bind(pid),
      db.prepare('DELETE FROM players WHERE pid = ?').bind(pid),
    ]);
    return {};
  },

  async '/board'(db, b) {
    check(['all', 'today'].includes(b.level) || LEVELS.includes(b.level), 'level');
    const today = b.level === 'today', now = Date.now();
    const pid = b.key ? await pidOf(b.key) : '';
    // One level, everything since midnight, or everything. ?1 is what to match.
    const match = today ? ukMidnight(now) : b.level;
    const cols = 'SELECT s.id, s.score, s.level, s.date, s.size, s.wings, s.outfit, p.name, p.thumb FROM scores s JOIN players p ON p.pid = s.pid WHERE ';
    const order = ' ORDER BY s.score DESC, s.date LIMIT ';
    const lv = today ? 's.date >= ?1' : b.level === 'all' ? '?1 = ?1' : 's.level = ?1';
    const [top, mine] = await db.batch([
      db.prepare(cols + lv + order + TOP).bind(match),
      typeof b.id === 'string'
        ? db.prepare(cols + lv + ' AND s.pid = ?2 AND s.id = ?3' + order + 1).bind(match, pid, b.id)
        : db.prepare(cols + lv + ' AND s.pid = ?2' + order + 1).bind(match, pid),
    ]);
    const row = (r, rank) => ({ id: r.id, name: r.name, thumb: r.thumb, score: r.score, level: r.level, size: r.size, wings: r.wings,
      outfit: r.outfit ? JSON.parse(r.outfit) : null, rank });
    const rows = top.results.map((r, i) => row(r, i + 1));
    let me = null;
    const m = mine.results[0];
    if (m) {
      me = rows.find(r => r.id === m.id);
      if (!me) {
        const above = await db.prepare('SELECT COUNT(*) AS n FROM scores s WHERE ' + lv + ' AND (s.score > ?2 OR (s.score = ?2 AND s.date < ?3))')
          .bind(match, m.score, m.date).first('n');
        me = row(m, Math.max(above, rows.length) + 1);
      }
    }
    return { rows, me };
  },

  async '/rivals'(db, b) {
    check(LEVELS.includes(b.level), 'level');
    const pid = b.key ? await pidOf(b.key) : '';
    const [all, count, others, top] = await db.batch([
      db.prepare('SELECT score FROM scores WHERE level = ? ORDER BY score DESC LIMIT ' + MAX_RACE).bind(b.level),
      db.prepare('SELECT COUNT(*) AS n FROM scores WHERE level = ?').bind(b.level),
      db.prepare('SELECT p.name, p.thumb, MAX(s.score) AS score FROM scores s JOIN players p ON p.pid = s.pid WHERE s.level = ? AND s.pid <> ? GROUP BY s.pid ORDER BY score DESC LIMIT ' + MAX_RIVALS).bind(b.level, pid),
      db.prepare('SELECT s.pid, s.score, s.level, p.name, p.thumb FROM scores s JOIN players p ON p.pid = s.pid ORDER BY s.score DESC, s.date LIMIT 1'),
    ]);
    const c = top.results[0];
    return { scores: all.results.map(r => r.score), total: count.results[0].n, rivals: others.results,
      champ: c ? { name: c.name, thumb: c.thumb, score: c.score, level: c.level, me: c.pid === pid } : null };
  },

  async '/prizes'(db, b) {
    const pid = await pidOf(b.key), now = Date.now();
    const after = Number.isInteger(b.after) && b.after > 0 ? b.after : 0;
    await settleDays(db, now);
    const [won, all, today] = await db.batch([
      db.prepare('SELECT n, kind, day FROM prizes WHERE pid = ? AND n > ? ORDER BY n LIMIT 50').bind(pid, after),
      db.prepare('SELECT pid FROM scores ORDER BY score DESC, date LIMIT 1'),
      db.prepare('SELECT pid FROM scores WHERE date >= ? ORDER BY score DESC, date LIMIT 1').bind(ukMidnight(now)),
    ]);
    const isMe = r => r.results.length > 0 && r.results[0].pid === pid;
    return { prizes: won.results, top: { today: isMe(today), all: isMe(all) } };
  },
};

export default {
  async fetch(req, env) {
    const origin = req.headers.get('Origin');
    const headers = { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', Vary: 'Origin' };
    if (ORIGINS.includes(origin)) headers['Access-Control-Allow-Origin'] = origin;
    const reply = (status, body) => new Response(JSON.stringify(body), { status, headers });

    const { protocol, hostname, pathname } = new URL(req.url);
    if (protocol === 'http:' && hostname.endsWith('.workers.dev')) return reply(403, { error: 'https only' });
    const act = Object.hasOwn(actions, pathname) && actions[pathname];
    if (!act) return reply(404, { error: 'not found' });
    if (req.method !== 'POST') return reply(405, { error: 'POST only' });
    if (!ORIGINS.includes(origin)) return reply(403, { error: 'origin' });
    // Counts requests by address to stop floods. The address isn't saved.
    const who = { key: req.headers.get('CF-Connecting-IP') || 'local' };
    if (!(await env.LIMIT.limit(who)).success) return reply(429, { error: 'slow down' });
    if (!['/board', '/rivals', '/prizes'].includes(pathname) && !(await env.WRITES.limit(who)).success) return reply(429, { error: 'slow down' });
    if (+req.headers.get('Content-Length') > MAX_BODY) return reply(413, { error: 'too big' });
    try {
      const text = await req.text();
      check(text.length <= MAX_BODY, 'too big');
      let b;
      try { b = JSON.parse(text); } catch (e) { throw new Bad('json'); }
      check(b && typeof b === 'object', 'json');
      return reply(200, await act(env.DB, b));
    } catch (e) {
      if (e instanceof Bad) return reply(400, { error: e.message });
      console.error(e);
      return reply(500, { error: 'server' });
    }
  },
};
