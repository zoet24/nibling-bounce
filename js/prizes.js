'use strict';
// Nibling Bounce. The files load in order and share one set of names. This one has the rewards for reaching the top of a
// leaderboard: coins, and a costume for as long as you're top of Today or All time. The online service decides who has won.
// It also has the daily streak: a few coins for coming back day after day. That only needs this device.

const PRIZES = {
  easy:   { coins: 100, text: 'Top of Easy' },
  medium: { coins: 200, text: 'Top of Medium' },
  hard:   { coins: 300, text: 'Top of Hard' },
  all:    { coins: 500, text: 'All time best' },
  today:  { coins: 250, text: 'You won the day' },
};

// For testing: http://localhost:8765/?prize=hard,all pretends to win those boards, and unlocks both costumes.
// No coins are really added. Only works on localhost.
let prizeTest = location.hostname === 'localhost' ? (new URLSearchParams(location.search).get('prize') || '').split(',').filter(k => PRIZES[k]) : [];
const PRIZE_TEST = prizeTest.length > 0;

// Whether a player is top of Today or All time, as far as this device knows. Today runs out at midnight, even offline.
const isTop = (board, p = profile) => PRIZE_TEST || !!p && !!p.top && (board === 'today' ? p.top.today === ukDay(Date.now()) : !!p.top.all);

// ---------- The daily streak ----------
// Each player has their own. The first day starts it, then every day in a row after that pays a few coins. Days change at UK midnight.
const STREAK_MIN = 5, STREAK_MAX = 25;
const dayBefore = day => new Date(Date.parse(day + 'T00:00:00Z') - 86400000).toISOString().slice(0, 10);
// The streak after being here on a day, or null if that day already counts. A clock that has gone backwards changes nothing.
function nextStreak(old, day) {
  if (old && old.day >= day) return null;
  return { day, days: old && old.day === dayBefore(day) ? old.days + 1 : 1 };
}
// For testing: http://localhost:8765/?streak=3 pretends it's the third day in a row. No coins are really added.
let streakTest = location.hostname === 'localhost' ? +new URLSearchParams(location.search).get('streak') || 0 : 0;
function checkStreak() {
  const p = profile;
  if (!p) return;
  const coins = STREAK_MIN + Math.floor(Math.random() * (STREAK_MAX - STREAK_MIN + 1));
  const next = nextStreak(p.streak, ukDay(Date.now()));
  if (next) {
    p.streak = next;
    if (next.days > 1) {
      p.coins = (p.coins || 0) + coins;
      p.news = [...(p.news || []), 'streak:' + next.days + ':' + coins];
    }
    saveProfile(p);
    if (view === 'custom' && !buying) refreshCustom();
  }
  if (streakTest > 1) p.news = [...(p.news || []), 'streak:' + streakTest + ':' + coins];
  streakTest = 0;
}
// Phones often keep the page open in the background, so coming back to it on a new day counts as opening it again.
// The message waits for the first tap there too.
document.addEventListener('visibilitychange', () => {
  if (document.hidden || state !== 'menu' || !profile || !nextStreak(profile.streak, ukDay(Date.now()))) return;
  awake = false;
  checkPrizes();
});

// The coins and words for a piece of news, or null if it's not about coins
function prizeOf(news) {
  const [kind, num, coins] = news.split(':');   // streak:days:coins, or a leaderboard and how much you won by, if that's known
  if (kind === 'streak') return { coins: +coins, text: num + ' days in a row!' };
  return PRIZES[kind] ? { coins: PRIZES[kind].coins, text: PRIZES[kind].text + (num ? ' by ' + num : '') + '!' } : null;
}

// ---------- Leaderboard rewards ----------
// Asks the service what the player has won and whether they're still top. Coins go in straight away, and prizeSeen
// remembers which rewards have been paid, so none is ever paid twice. The news waits until they're not mid-game.
let prizesChecked = 0;
async function checkPrizes() {
  const p = profile;
  checkStreak();
  if (p && p.onlineKey && ONLINE_URL && await syncOnline()) {
    let r = null;
    try { r = await postOnline('/prizes', { key: p.onlineKey, after: p.prizeSeen || 0 }); } catch (e) {}
    if (r && profiles.includes(p)) {
      prizesChecked = Date.now();   // only when it worked, so a failed check is tried again on the start screen
      const fresh = r.prizes.filter(x => x.n > (p.prizeSeen || 0) && PRIZES[x.kind]), before = p.top || {};
      if (r.prizes.length) p.prizeSeen = Math.max(p.prizeSeen || 0, ...r.prizes.map(x => x.n));
      p.top = { today: r.top.today ? ukDay(Date.now()) : '', all: r.top.all };
      p.coins = (p.coins || 0) + fresh.reduce((sum, x) => sum + PRIZES[x.kind].coins, 0);
      p.news = [...(p.news || []), ...fresh.map(x => x.kind + (wonBy[x.kind] ? ':' + wonBy[x.kind] : ''))];
      wonBy = {};
      // A new costume goes on by itself, the next time the character is on the start screen. The Dragon comes first.
      if (p.top.today && p.top.today !== before.today) {
        p.news.push('unicorn');
        if (!p.look || p.look.costume !== 'dragon') p.wear = 'unicorn';
      }
      if (p.top.all && !before.all) { p.news.push('dragon'); p.wear = 'dragon'; }
      saveProfile(p);
      if (p === profile && view === 'custom' && !buying) refreshCustom();
    }
  }
  if (prizeTest.length && profile) {
    profile.news = [...(profile.news || []), ...prizeTest.map(k => k === 'today' ? k : k + ':536'), 'dragon', 'unicorn'];
    profile.wear = prizeTest.includes('all') ? 'dragon' : 'unicorn';
    prizeTest = [];
  }
  tellNews();
}
// Someone may have beaten you, or a new day started, since the last look
function checkPrizesAgain() { if (Date.now() - prizesChecked > 60000) checkPrizes(); else tellNews(); }
window.addEventListener('online', checkPrizes);

// ---------- Telling the player ----------
let owed = 0;   // coins still to be counted into the purse on screen
let prizeTimer = 0;
const READ_TIME = 5000, READ_MORE = 3000;   // milliseconds the box stays up for one message, and for each extra one
const canTell = () => !!profile && (state === 'menu' || view === 'results');
// Browsers stay silent until the first tap or key press. The news waits for that too, so it arrives with the music and its own sound.
// If that first tap starts a game, it waits until the game is over.
let awake = false;
function wakeUp() {
  if (awake) return;
  awake = true;
  setTimeout(tellNews);
}
addEventListener('click', wakeUp, true);
addEventListener('keydown', wakeUp, true);
// Coins that have been won but not yet counted into the purse on screen
const uncounted = () => owed + ((profile && profile.news) || []).reduce((sum, k) => sum + (prizeOf(k) ? prizeOf(k).coins : 0), 0);

// Closes the box, shrinking it away unless it has to go at once
const LEAVE_TIME = 350;   // milliseconds, the same as the animation in style.css
function closePrize(now = calm()) {
  const box = $('prize');
  clearTimeout(prizeTimer);
  if (box.classList.contains('hidden')) return;
  box.classList.toggle('leaving', !now);
  if (now) { box.classList.add('hidden'); setTimeout(tellNews); }   // there may be more to say
  else prizeTimer = setTimeout(() => closePrize(true), LEAVE_TIME);
}

function tellNews() {
  if (!canTell()) return;
  const gone = dropCostume(), news = profile.news || [];
  if (gone) { profile.news = [...news, 'lost-' + gone]; saveProfile(); tellNews(); return; }
  if (!awake) return;
  if (!news.length) { wearPrize(); return; }
  if (!$('prize').classList.contains('hidden')) return;   // let them finish reading first
  const lines = [], coins = news.map(prizeOf).filter(Boolean);
  for (const c of coins) lines.push(['+' + c.coins + ' coins', c.text]);
  const unlocked = ['dragon', 'unicorn'].filter(k => news.includes(k) && isTop(COSTUMES[k].top)).map(k => COSTUMES[k]);
  if (news.includes('unicorn') && isTop('today')) lines.push(['Top of Today!', 'Stay there to win ' + PRIZES.today.coins + '!']);
  if (unlocked.length === 1) lines.push([unlocked[0].label + ' unlocked!', unlocked[0].why]);
  else if (unlocked.length) lines.push([unlocked.map(c => c.label).join(' & '), 'Unlocked for being top!']);
  for (const k of ['dragon', 'unicorn']) if (news.includes('lost-' + k) && !isTop(COSTUMES[k].top)) lines.push([COSTUMES[k].label + ' lost', k === 'dragon' ? 'Someone beat your score. Win it back!' : 'Be top of Today to win it back!']);
  profile.news = [];
  saveProfile();
  if (!lines.length) return;
  told = { p: profile, news, at: performance.now(), long: lines.length > 2 };
  const box = $('prize');
  box.textContent = '';
  for (const [big, small] of lines) {
    const b = document.createElement('b'), s = document.createElement('span');
    b.textContent = big; s.textContent = small;
    box.append(b, s);
  }
  box.classList.remove('hidden', 'leaving');
  clearTimeout(prizeTimer);
  prizeTimer = setTimeout(closePrize, READ_TIME + (lines.length - 1) * READ_MORE);
  owed += coins.reduce((sum, c) => sum + c.coins, 0);
  if (coins.length) { kerching(); startCount(); }
  else if (unlocked.length) [523, 659, 784, 1047].forEach((f, i) => tone(f, i === 3 ? 0.35 : 0.12, 'square', 0.08, null, i * 0.1));
  wearPrize();
}

// Starting another game straight away closes the message. If there was hardly time to read it, it comes back after that game.
const READ_LEAST = 2500;
let told = null;
function keepNews() {
  if (!told || told.p !== profile || $('prize').classList.contains('hidden') || performance.now() - told.at > READ_LEAST) return;
  profile.news = [...told.news, ...(profile.news || [])];
  told = null;
  owed = countLeft = 0;   // the coins count up again with the message
  saveProfile();
}
$('prize').addEventListener('click', () => closePrize());

// After the kerching, the reward goes into the purse in steps. Each step dings like a coin picked up in a game,
// climbing up the same notes. Bigger rewards take more steps.
const COUNT_WAIT = 0.5, COUNT_GAP = 0.11;   // seconds before the first ding, and between them
let countLeft = 0, countDone = 0, countIn = 0;
function startCount() {
  if (owed <= 0) return;
  countLeft = Math.min(owed, Math.max(8, Math.min(16, Math.round(owed / 50) + 6)));   // at least a coin for each ding
  countDone = 0; countIn = COUNT_WAIT;
}
function countOwed(dt) {
  if (!countLeft || (countIn -= dt) > 0) return;
  coinDing(countDone++);
  owed -= Math.ceil(owed / countLeft--);
  countIn = COUNT_GAP;
}

// An old shop till: the clunk of the keys, then a bright bell
function kerching() {
  tone(190, 0.05, 'square', 0.12, 90);
  tone(320, 0.05, 'square', 0.1, 140, 0.07);
  for (const [f, v] of [[2093, 0.12], [2637, 0.1], [4186, 0.05]]) tone(f, 0.6, 'sine', v, null, 0.16);
  tone(2093, 0.12, 'square', 0.05, null, 0.16);
}

// ---------- Costumes ----------
// Puts on a costume that's just been won, in a puff of smoke. It waits until the character is there to see.
function wearPrize() {
  const p = profile, k = p && p.wear, c = COSTUMES[k];
  if (!k || buying || !(state === 'ready' || state === 'menu' && (view === 'menu' || view === 'custom'))) return;
  if (state === 'menu' && told && told.long && !$('prize').classList.contains('hidden')) return;   // a long message covers them on a phone
  delete p.wear;
  saveProfile();
  if (!c || !isTop(c.top) || look.costume === k) return;
  changeInSmoke(() => { if (!buying && isTop(c.top)) setLook({ costume: k }); });
}

// Every costume goes on in a puff of smoke. The change happens once the smoke has covered them.
// Picking something else straight away replaces it. With reduced motion there's no smoke.
let changing = 0;
function changeInSmoke(change) {
  const p = profile;
  clearTimeout(changing);
  if (calm()) { change(); return; }
  poof();
  changing = setTimeout(() => { if (profile === p) change(); }, 160);
}

function poof() {
  const size = R * hero.size, any = n => (Math.random() - 0.5) * n;
  for (let i = 0; i < 34; i++) {
    const a = Math.random() * Math.PI * 2, far = Math.random() * size * 1.5, life = 0.7 + Math.random() * 0.6;
    particles.push({ x: hero.x + Math.cos(a) * far, y: hero.y + Math.sin(a) * far - 3, vx: Math.cos(a) * 34, vy: Math.sin(a) * 26 - 10, g: -20,
      life, max: life * 0.8, c: ['#ffffff', '#e4e4ee', '#c4c4d0'][i % 3], s: size * (0.45 + Math.random() * 0.4), shape: 'puff', front: true });
  }
  for (let i = 0; i < 16; i++) particles.push({ x: hero.x + any(size), y: hero.y + any(size), vx: any(260), vy: any(220) - 30, g: 120,
    life: 1.1, max: 1.1, c: ['#ffcc33', '#ff8ac2', '#7fd3ff', '#5fe07a'][i % 4], s: 3, shape: 'star', front: true });
  tone(150, 0.3, 'triangle', 0.22, 50);
  [1319, 1568, 2093, 2637].forEach((f, i) => tone(f, 0.16, 'sine', 0.07, null, 0.16 + i * 0.07));
}

// Takes the costume off once its place at the top has gone, which puts back what the player wore before. Returns the one lost.
function dropCostume() {
  const worn = profile.look && profile.look.costume, c = COSTUMES[worn];
  if (!c || !c.top || isTop(c.top)) return null;
  profile.look.costume = 'none';
  if (!buying) look.costume = 'none';
  saveProfile();
  if (view === 'custom') refreshCustom();
  return worn;
}

// The costumes on the Style tab. They can't be bought: they're greyed out until you're top, but anyone can try them on.
function renderCostumes() {
  const box = document.querySelector('.choices[data-opt="costume"]'), slid = box.scrollLeft;
  box.textContent = '';
  for (const [k, c] of Object.entries(COSTUMES)) {
    const b = document.createElement('button'), shut = !!c.top && !isTop(c.top), id = 'costume:' + k;
    b.textContent = c.label + (shut ? ' \u{1F512} ' + c.how : '');
    b.title = shut ? 'Be ' + c.how + ' to wear this' : c.label;
    b.classList.toggle('shut', shut);
    setOn(b, look.costume === k);
    b.addEventListener('click', () => {
      b.blur();
      const was = look.costume;
      stopTryOn();
      clearTimeout(changing);
      const smoke = k !== 'none' && k !== was;
      if (!shut) {
        const wear = () => { if (!buying) setLook({ costume: k }); };
        if (smoke) changeInSmoke(wear); else wear();
        return;
      }
      buying = id;
      const tryIt = () => {
        if (buying !== id) return;   // they've already moved on
        look.costume = k;
        refreshCustom();
        shopSay('costume', 'Be ' + c.how + ' to wear the ' + c.label + ' in a game!');
      };
      if (smoke) changeInSmoke(tryIt); else tryIt();
    });
    box.appendChild(b);
  }
  box.scrollLeft = slid;
}
