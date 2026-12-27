'use strict';
// Nibling Bounce. The files load in order and share one set of names. This one has the rewards for reaching the top of a
// leaderboard: coins, and a costume for as long as you're top of Today or All time. The online service decides who has won.

const PRIZES = {
  easy:   { coins: 100, text: 'Top of Easy!' },
  medium: { coins: 200, text: 'Top of Medium!' },
  hard:   { coins: 300, text: 'Top of Hard!' },
  all:    { coins: 500, text: 'All time champion!' },
  today:  { coins: 250, text: 'You won the day!' },
};

// For testing: http://localhost:8765/?prize=hard,all pretends to win those boards, and unlocks both costumes.
// No coins are really added. Only works on localhost.
let prizeTest = location.hostname === 'localhost' ? (new URLSearchParams(location.search).get('prize') || '').split(',').filter(k => PRIZES[k]) : [];
const PRIZE_TEST = prizeTest.length > 0;

// Whether a player is top of Today or All time, as far as this device knows. Today runs out at midnight, even offline.
const isTop = (board, p = profile) => PRIZE_TEST || !!p && !!p.top && (board === 'today' ? p.top.today === ukDay(Date.now()) : !!p.top.all);

// Asks the service what the player has won and whether they're still top. Coins go in straight away, and prizeSeen
// remembers which rewards have been paid, so none is ever paid twice. The news waits until they're not mid-game.
let prizesChecked = 0;
async function checkPrizes() {
  const p = profile;
  prizesChecked = Date.now();
  if (p && p.onlineKey && ONLINE_URL && await syncOnline()) {
    let r = null;
    try { r = await postOnline('/prizes', { key: p.onlineKey, after: p.prizeSeen || 0 }); } catch (e) {}
    if (r && profiles.includes(p)) {
      const fresh = r.prizes.filter(x => x.n > (p.prizeSeen || 0) && PRIZES[x.kind]), before = p.top || {};
      if (r.prizes.length) p.prizeSeen = Math.max(p.prizeSeen || 0, ...r.prizes.map(x => x.n));
      p.top = { today: r.top.today ? ukDay(Date.now()) : '', all: r.top.all };
      p.coins = (p.coins || 0) + fresh.reduce((sum, x) => sum + PRIZES[x.kind].coins, 0);
      p.news = [...(p.news || []), ...fresh.map(x => x.kind)];
      if (p.top.all && !before.all) p.news.push('dragon');
      if (p.top.today && p.top.today !== before.today) p.news.push('unicorn');
      saveProfile(p);
      if (p === profile && view === 'custom' && !buying) refreshCustom();
    }
  }
  if (prizeTest.length && profile) {
    profile.news = [...(profile.news || []), ...prizeTest, 'dragon', 'unicorn'];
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
const READ_TIME = 2000;   // milliseconds the box stays up for each message in it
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
const uncounted = () => owed + ((profile && profile.news) || []).reduce((sum, k) => sum + (PRIZES[k] ? PRIZES[k].coins : 0), 0);

// Closes the box, shrinking it away unless it has to go at once
const LEAVE_TIME = 350;   // milliseconds, the same as the animation in style.css
function closePrize(now = calm()) {
  const box = $('prize');
  clearTimeout(prizeTimer);
  if (box.classList.contains('hidden')) return;
  box.classList.toggle('leaving', !now);
  if (now) box.classList.add('hidden');
  else prizeTimer = setTimeout(() => closePrize(true), LEAVE_TIME);
}

function tellNews() {
  if (!canTell()) return;
  const gone = dropCostume(), news = profile.news || [];
  if (gone) { profile.news = [...news, 'lost-' + gone]; saveProfile(); tellNews(); return; }
  if (!awake || !news.length) return;
  const lines = [], coins = news.filter(k => PRIZES[k]);
  for (const k of coins) lines.push(['+' + PRIZES[k].coins + ' coins', PRIZES[k].text]);
  const unlocked = ['dragon', 'unicorn'].filter(k => news.includes(k) && isTop(COSTUMES[k].top)).map(k => COSTUMES[k].label);
  if (unlocked.length) lines.push([unlocked.join(' & '), 'Unlocked in Style!']);
  for (const k of ['dragon', 'unicorn']) if (news.includes('lost-' + k) && !isTop(COSTUMES[k].top)) lines.push([COSTUMES[k].label + ' lost', k === 'dragon' ? 'Someone beat your score. Win it back!' : 'Be top of Today to win it back!']);
  profile.news = [];
  saveProfile();
  if (!lines.length) return;
  const box = $('prize');
  box.textContent = '';
  for (const [big, small] of lines) {
    const b = document.createElement('b'), s = document.createElement('span');
    b.textContent = big; s.textContent = small;
    box.append(b, s);
  }
  box.classList.remove('hidden', 'leaving');
  clearTimeout(prizeTimer);
  prizeTimer = setTimeout(closePrize, lines.length * READ_TIME);
  owed += coins.reduce((sum, k) => sum + PRIZES[k].coins, 0);
  if (coins.length) { kerching(); startCount(); }
}
$('prize').addEventListener('click', () => closePrize());

// After the kerching, the reward goes into the purse in steps. Each step dings like a coin picked up in a game,
// climbing up the same notes. Bigger rewards take more steps.
const COUNT_WAIT = 0.5, COUNT_GAP = 0.11;   // seconds before the first ding, and between them
let countLeft = 0, countDone = 0, countIn = 0;
function startCount() {
  if (owed <= 0) return;
  countLeft = Math.max(8, Math.min(16, Math.round(owed / 50) + 6));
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
      stopTryOn();
      if (!shut) { setLook({ costume: k }); return; }
      buying = id;
      look.costume = k;
      refreshCustom();
      shopSay('costume', 'Be ' + c.how + ' to wear the ' + c.label + ' in a game!');
    });
    box.appendChild(b);
  }
  box.scrollLeft = slid;
}
