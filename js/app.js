'use strict';
// Nibling Bounce. The files load in order and share one set of names. This one has everything for playing as an app:
// opening without internet, and the page that explains it.

// ---------- Opening without internet ----------
if ('serviceWorker' in navigator) addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));

const isIOS = isIPhone || /iPad/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
const inApp = !!navigator.standalone || matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches;
// Asks the browser not to clear saved players when the device is short of space
if (inApp && navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});

// ---------- The Play offline page ----------
// It opens from the button beside Music and Sounds, and says how to get back to the game without internet on this kind of device.
let installAsk = null;   // Android's own "Install" question, if the browser offers one
addEventListener('beforeinstallprompt', e => { if (isTouch) { e.preventDefault(); installAsk = e; showOffline(); } });
addEventListener('appinstalled', () => { installAsk = null; showOffline(); });

const SENT_LATER = "Coins are saved here, and your scores get sent when you're back online.";
const OFFLINE_STEPS = inApp ? ['Open the game from its icon, with or without internet.', SENT_LATER]
  // iPhone and iPad home screen apps can't see the players from Safari
  : isIOS ? ['Just open this page, even offline.', SENT_LATER, 'For full screen, tap Share, then "Add to Home Screen". The app starts with a new player.']
  : isTouch ? ['Open your browser\'s menu and tap "Add to Home screen" or "Install app".', 'Open the game from its new icon, with or without internet.', SENT_LATER]
  : ['Bookmark this page.', 'Open it in this browser, with or without internet.', SENT_LATER];
$('offSteps').replaceChildren(...OFFLINE_STEPS.map(s => Object.assign(document.createElement('li'), { textContent: s })));

async function showOffline() {
  $('offInstall').classList.toggle('hidden', !installAsk);
  const say = $('offReady');
  if (!('serviceWorker' in navigator)) { say.textContent = "This browser can't save the game to play offline."; return; }
  const saved = await caches.match(new URL('./', location).href).catch(() => null);
  say.textContent = saved ? 'The game is saved on this device!' : 'Saving the game on this device...';
  if (!saved && view === 'offline') setTimeout(showOffline, 1000);
}
function openOffline() { showScreen('offline'); showOffline(); }
tap($('offBtn'), () => { if (view === 'offline') showScreen('menu'); else if (!recording) openOffline(); });
tap($('offBack'), () => showScreen('menu'));
tap($('offInstall'), () => { if (installAsk) { const ask = installAsk; installAsk = null; ask.prompt(); showOffline(); } });
placeBtns();
