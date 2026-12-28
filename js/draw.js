'use strict';
// Nibling Bounce. The files load in order and share one set of names. This one has drawing the world, the character and the HUD.

// ---------- Drawing ----------
function ell(x, y, rx, ry, fill, stroke) {
  ctx.beginPath();
  ctx.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), 0, 0, Math.PI * 2);
  ctx.fillStyle = fill; ctx.fill();
  if (stroke) { ctx.lineWidth = 1.5; ctx.strokeStyle = stroke; ctx.stroke(); }
}

function poly(pts, fill) {
  ctx.beginPath();
  ctx.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
  ctx.closePath();
  ctx.fillStyle = fill; ctx.fill();
  ctx.lineWidth = 1.5; ctx.strokeStyle = OUT; ctx.stroke();
}

function text(str, x, y, size, color = '#fff', align = 'center') {
  ctx.font = `bold ${size}px "Courier New", Courier, monospace`;
  ctx.textAlign = align; ctx.textBaseline = 'middle';
  const o = Math.max(1, Math.round(size / 9));
  ctx.fillStyle = OUT;
  for (const [dx, dy] of [[-o, 0], [o, 0], [0, -o], [0, o], [o, o], [o * 1.5, o * 1.5]]) ctx.fillText(str, x + dx, y + dy);
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

const wrap = (v, m) => ((v % m) + m) % m;

function drawBackground() {
  const bands = ['#79c7f2', '#8ad0f5', '#9cd9f7', '#afe2f9', '#c3eafb'];
  bands.forEach((c, i) => { ctx.fillStyle = c; ctx.fillRect(0, i * 34, W, 34); });
  ctx.fillStyle = '#c3eafb'; ctx.fillRect(0, 170, W, 10);

  ell(W - 70, 48, 20, 20, '#ffe066');
  ell(W - 70, 48, 14, 14, '#fff3a8');

  for (const c of clouds) {
    const x = wrap(c.x - scroll * 0.12, MAX_W + 100) - 50, s = c.s;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x, c.y, 34 * s, 8 * s);
    ctx.fillRect(x + 6 * s, c.y - 6 * s, 16 * s, 8 * s);
    ctx.fillRect(x + 16 * s, c.y - 9 * s, 12 * s, 9 * s);
  }

  // Repeating scenery: enough copies to cover the screen, however wide it is
  const islands = Math.ceil((W + 160) / 190);
  for (let i = 0; i < islands; i++) {
    const x = wrap(i * 190 - scroll * 0.2, islands * 190) - 80;
    ctx.fillStyle = '#5f9e6e';
    ctx.fillRect(x, 168, 70, 10); ctx.fillRect(x + 12, 160, 44, 10); ctx.fillRect(x + 24, 153, 18, 8);
  }

  ctx.fillStyle = '#2f86c9'; ctx.fillRect(0, 176, W, GROUND - 176);
  ctx.fillStyle = '#5aaee6';
  for (let row = 0; row < 4; row++) {
    const y = 182 + row * 11, off = scroll * (0.3 + row * 0.1) + row * 17;
    const waves = Math.ceil((W + 46) / 46);
    for (let i = 0; i < waves; i++) ctx.fillRect(wrap(i * 46 - off, waves * 46) - 23, y, 12, 2);
  }
}

function drawSand() {
  ctx.fillStyle = '#c99b4a'; ctx.fillRect(0, GROUND, W, 3);
  ctx.fillStyle = '#f0d58c'; ctx.fillRect(0, GROUND + 3, W, H - GROUND - 3);
  ctx.fillStyle = '#d8b56a';
  const pebbles = Math.ceil((W + 40) / 41);
  for (let i = 0; i < pebbles; i++) {
    const x = wrap(i * 41 - scroll, pebbles * 41) - 20;
    ctx.fillRect(x, GROUND + 10 + (i % 3) * 10, 4, 2);
    ctx.fillRect(x + 18, GROUND + 22 + (i % 2) * 12, 2, 2);
  }
}

function drawBlock(x, y, p) {
  ctx.fillStyle = p.s; ctx.fillRect(x, y, 16, 16);
  ctx.fillStyle = p.f; ctx.fillRect(x + 1, y + 1, 14, 14);
  ctx.fillStyle = p.h; ctx.fillRect(x + 1, y + 1, 14, 2); ctx.fillRect(x + 1, y + 1, 2, 14);
  ctx.fillStyle = p.s; ctx.fillRect(x + 4, y + 7, 8, 2); ctx.fillRect(x + 7, y + 4, 2, 8);
}

function drawColumns() {
  for (const c of columns) {
    // In a storm the blocks rattle (only how they look: the gaps stay where they are)
    const q = stormV * 1.6, k = c.x * 0.37;
    const x = Math.round(c.x + Math.sin(t * 31 + k) * q);
    ctx.save();
    ctx.translate(0, Math.round(Math.sin(t * 27 + k * 1.7) * q));
    // The top part stacks up from its gap edge; the others stack down from theirs, trimmed to fit
    c.solid.forEach(([y1, y2], i) => {
      ctx.save();
      ctx.beginPath(); ctx.rect(x, Math.max(0, y1), COL_W, Math.min(GROUND, y2) - Math.max(0, y1)); ctx.clip();
      if (i === 0) for (let y = y2 - 16; y > -16; y -= 16) { drawBlock(x, Math.round(y), c.p); drawBlock(x + 16, Math.round(y), c.p); }
      else for (let y = y1; y < Math.min(GROUND, y2); y += 16) { drawBlock(x, Math.round(y), c.p); drawBlock(x + 16, Math.round(y), c.p); }
      ctx.restore();
    });
    ctx.restore();
  }
}

function drawCoin(x, y) {
  const w = Math.abs(Math.cos(coinTurn + x * 0.05)) * 6 + 1;
  ell(x, y, w, 7, '#ffcc33', OUT);
  if (w > 3) { ctx.fillStyle = '#fff3a0'; ctx.fillRect(x - 1, y - 4, 2, 8); }
}

// Each power-up drawn about 18 game pixels across, centred on (0, 0).
const ICONS = {
  burger() {
    ell(0, 5, 8, 2.5, '#e3a04a', OUT);
    ell(0, 2, 8.5, 2.5, '#6b3b1a', OUT);
    ell(0, -0.5, 9, 1.6, '#5fc04a');
    ctx.beginPath(); ctx.ellipse(0, -1, 8, 7, 0, Math.PI, 2 * Math.PI); ctx.closePath();
    ctx.fillStyle = '#f0b050'; ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = OUT; ctx.stroke();
    ctx.fillStyle = '#fff6d8'; ctx.fillRect(-4, -5, 1.5, 1); ctx.fillRect(0, -6.5, 1.5, 1); ctx.fillRect(3.5, -4.5, 1.5, 1);
  },
  broccoli() {
    ctx.fillStyle = '#9ad16b'; ctx.fillRect(-2, 0, 4, 8);
    ctx.lineWidth = 1.2; ctx.strokeStyle = OUT; ctx.strokeRect(-2, 0, 4, 8);
    ell(-4.5, -1.5, 4.5, 4.5, '#2e8b3a', OUT);
    ell(4.5, -1.5, 4.5, 4.5, '#2e8b3a', OUT);
    ell(0, -5, 5, 5, '#3aa04a', OUT);
  },
  shield() {
    ctx.globalAlpha *= 0.6; ell(0, 0, 8, 8, '#7fd3ff'); ctx.globalAlpha /= 0.6;
    ctx.lineWidth = 1.5; ctx.strokeStyle = '#ffffff'; ctx.beginPath(); ctx.arc(0, 0, 8, 0, Math.PI * 2); ctx.stroke();
    ell(-3, -3, 2.2, 1.5, '#ffffff');
  },
  magnet() {
    ctx.lineCap = 'butt';
    for (const [w, c] of [[6, OUT], [3.5, '#e53935']]) {
      ctx.lineWidth = w; ctx.strokeStyle = c;
      ctx.beginPath(); ctx.moveTo(-5, -7); ctx.lineTo(-5, 0); ctx.arc(0, 0, 5, Math.PI, 0, true); ctx.lineTo(5, -7); ctx.stroke();
    }
    ctx.fillStyle = '#d0d0d8'; ctx.fillRect(-6.7, -9, 3.4, 3); ctx.fillRect(3.3, -9, 3.4, 3);
  },
  chilli() {
    ctx.save(); ctx.rotate(0.6); ell(0, 1, 3.5, 8, '#e53935', OUT); ell(-1, -2, 1, 3, '#ff8a80'); ctx.restore();
    ctx.fillStyle = '#3aa04a'; ctx.fillRect(3, -10, 4, 3);
  },
  icecream() {
    poly([-5, 0, 5, 0, 0, 10], '#e0a860');
    ell(0, -2, 6, 5, '#ff9ec7', OUT);
    ell(0, -6, 4.5, 4, '#ffffff', OUT);
    ell(0, -10, 1.6, 1.6, '#e53935');
  },
  feather() {
    ctx.save(); ctx.rotate(-0.6);
    ell(0, -1, 3.5, 8.5, '#ffffff', OUT);
    ctx.strokeStyle = '#9090a8'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(0, -8); ctx.lineTo(0, 10); ctx.stroke();
    ctx.restore();
  },
  anvil() {
    poly([-9, -6, 8, -6, 8, -2, 3, -2, 3, 2, 7, 2, 7, 6, -7, 6, -7, 2, -3, 2, -3, -2, -6, -2], '#55556a');
    ctx.fillStyle = '#8a8aa0'; ctx.fillRect(-8, -5, 15, 1.2);
  },
  heart() {
    ctx.beginPath();
    ctx.moveTo(0, 7);
    ctx.bezierCurveTo(-11, 0, -8, -10, 0, -4);
    ctx.bezierCurveTo(8, -10, 11, 0, 0, 7);
    ctx.closePath();
    ctx.fillStyle = '#ff4d6d'; ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = OUT; ctx.stroke();
    ell(-3.5, -3, 1.8, 1.2, '#ffb3c1');
  },
  ghost() {
    ctx.beginPath();
    ctx.moveTo(-7, 7); ctx.lineTo(-7, -1); ctx.arc(0, -1, 7, Math.PI, 0); ctx.lineTo(7, 7);
    ctx.lineTo(4.5, 4.5); ctx.lineTo(2.3, 7); ctx.lineTo(0, 4.5); ctx.lineTo(-2.3, 7); ctx.lineTo(-4.5, 4.5);
    ctx.closePath();
    ctx.fillStyle = '#ffffff'; ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = OUT; ctx.stroke();
    ell(-2.5, -1, 1.3, 2, OUT); ell(2.5, -1, 1.3, 2, OUT);
  },
};

function drawIcon(kind, x, y, s = 1) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s); ICONS[kind](); ctx.restore();
}

function drawItems() {
  for (const it of items) {
    ctx.globalAlpha = 0.35 + Math.sin(t * 6 + it.ph) * 0.1;
    ell(it.x, it.y, 12, 12, POWERS[it.kind].col);
    ctx.globalAlpha = 1;
    drawIcon(it.kind, it.x, it.y);
  }
  for (const c of coins) drawCoin(c.x, c.y);
}

// A small cartoon wing on the right side of the face. Mirror it for the left.
// Its size and colour come from the player's chosen wings.
function drawWing(angle, L) {
  if (L.costume === 'dragon') { drawDragonWing(angle, L); return; }
  const w = WINGS[L.wings] || WINGS.medium;
  ctx.save();
  ctx.translate(R - 4, -1);
  ctx.rotate(angle);
  ctx.scale(w.draw, w.draw);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(6, -13, 17, -11);
  ctx.quadraticCurveTo(15, -7, 17, -5);
  ctx.quadraticCurveTo(13, -2, 14, 1);
  ctx.quadraticCurveTo(8, 3, 0, 4);
  ctx.closePath();
  ctx.fillStyle = L.wingCol || '#ffffff'; ctx.fill();
  ctx.lineWidth = 1.5 / w.draw; ctx.strokeStyle = OUT; ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(5, -4); ctx.quadraticCurveTo(9, -7, 13, -7);
  ctx.lineWidth = 1; ctx.stroke();
  ctx.restore();
}

// The head splits at mouth level, a little below the middle of the circle.
const CUT = R * 0.3, CUT_A = Math.asin(CUT / R), HINGE_X = -Math.sqrt(R * R - CUT * CUT);

// One part of the face circle: the top (above the cut) or the bottom.
// The hat goes on the top part, and the face accessory on whichever part it sits on,
// so they fly open with the head when it shouts.
function faceHalf(top, h, L) {
  ctx.save();
  ctx.beginPath();
  if (top) ctx.rect(-R - 2, -R - 2, 2 * R + 4, R + 2 + CUT);
  else ctx.rect(-R - 2, CUT, 2 * R + 4, R + 2 - CUT);
  ctx.clip();
  ctx.drawImage(face, -R, -R, 2 * R, 2 * R);
  if (fx.icecream > 0) { ctx.globalAlpha *= 0.4; ell(0, 0, R, R, '#7fc8ff'); ctx.globalAlpha /= 0.4; }
  ctx.lineWidth = 1.5; ctx.strokeStyle = OUT;
  ctx.beginPath();
  if (h.mouth > 0.02) {
    // Draw the part as a closed shape so the cut edge gets a clean line too
    ctx.arc(0, 0, R, CUT_A, Math.PI - CUT_A, top);
    ctx.closePath();
  } else {
    ctx.arc(0, 0, R, 0, Math.PI * 2);
  }
  ctx.stroke();
  ctx.restore();
  if (L.face !== 'none' && faceOnTop(L) === top) drawFaceThing(L);
  if (top && L.hat !== 'none') drawHat(L);
}

// An umbrella held low over the head, covering the top of the hat. It's only for show: it can't bump into the blocks.
// The stick goes behind the head and the top in front of the hat, so they're drawn one at a time.
const UMBRELLA_Y = { none: -21, bow: -21, crown: -27, tophat: -30, party: -31, unicorn: -33, dragon: -28 };   // the bottom edge of the top
function drawUmbrella(kind, part, hat) {
  const { r, cols } = UMBRELLAS[kind], sturdy = kind === 'sturdy', top = UMBRELLA_Y[hat];
  ctx.save();
  ctx.translate(16, 4);
  if (!calm()) ctx.rotate(windX * 0.2 + (storm > 0 ? Math.sin(t * 30) * 0.04 : Math.sin(t * 3) * 0.03));
  ctx.translate(-16, -4);
  // The stick, with a hooked handle
  ctx.lineCap = 'round';
  if (part === 'stick') for (const [w, col] of [[sturdy ? 4.5 : 3.5, OUT], [sturdy ? 2.5 : 1.5, sturdy ? '#a8683a' : '#d8d8e4']]) {
    ctx.lineWidth = w; ctx.strokeStyle = col;
    ctx.beginPath(); ctx.moveTo(5, top - r * 0.8); ctx.lineTo(18, 4); ctx.arc(21, 4, 3, Math.PI, 0, true); ctx.stroke();
  }
  if (part === 'stick') { ctx.restore(); return; }
  // The top, in four stripes with a scalloped edge
  ctx.translate(5, top);
  const dome = () => {
    ctx.beginPath(); ctx.ellipse(0, 0, r, r * 0.75, 0, Math.PI, 0);
    for (let i = 0; i < 4; i++) ctx.quadraticCurveTo(r - (i + 0.5) * r / 2, -4, r - (i + 1) * r / 2, 0);
    ctx.closePath();
  };
  dome(); ctx.fillStyle = cols[0]; ctx.fill();
  ctx.save(); dome(); ctx.clip();
  ctx.fillStyle = cols[1];
  for (const s of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(0, -r * 0.75); ctx.quadraticCurveTo(s * r * 0.45, -r * 0.6, s * r / 2, 2); ctx.lineTo(s === 1 ? 0 : -r, 2);
    if (s === -1) ctx.quadraticCurveTo(-r, -r * 0.75, 0, -r * 0.75);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();
  if (!sturdy) {   // the cheap one has already been patched up
    ctx.fillStyle = '#7fd3ff'; ctx.fillRect(6, -8, 5, 4);
    ctx.lineWidth = 0.8; ctx.strokeStyle = OUT; ctx.strokeRect(6, -8, 5, 4);
  }
  dome(); ctx.lineWidth = 1.5; ctx.strokeStyle = OUT; ctx.stroke();
  ctx.restore();
}

// One that's been whisked away. It spins around its middle.
function drawLostUmbrella() {
  const u = lostUmbrella;
  if (!u) return;
  ctx.save();
  ctx.translate(u.x + 8 * u.size, u.y - 18 * u.size); ctx.rotate(u.rot); ctx.scale(u.size, u.size); ctx.translate(-8, 18);
  drawUmbrella(u.kind, 'stick', 'crown');
  drawUmbrella(u.kind, 'top', 'crown');
  ctx.restore();
}

function drawHero(h = hero, L = look) {
  L = dressed(L);
  const d = h.squish, a = h.mouth;
  ctx.save();
  ctx.translate(h.x, h.y);
  if (fx.ghost > 0) ctx.globalAlpha = 0.45;
  if (invuln > 0 && (calm() || Math.floor(t * 12) % 2)) ctx.globalAlpha = calm() ? 0.55 : 0.35;

  if (state === 'menu' ? startShields() > 0 : fx.shield) {
    const sr = R * h.size + 7 + Math.sin(t * 5);
    ctx.globalAlpha *= 0.3; ell(0, 0, sr, sr, '#7fd3ff'); ctx.globalAlpha /= 0.3;
    ctx.lineWidth = 1.5; ctx.strokeStyle = '#ffffff'; ctx.beginPath(); ctx.arc(0, 0, sr, 0, Math.PI * 2); ctx.stroke();
  }

  const spin = h.spin || 0;
  ctx.rotate(h.rot + spin);
  ctx.scale(h.size * (1 + d * 0.14), h.size * (1 - d * 0.16));

  // Wings beat hard for a moment after each flap, and flutter gently otherwise.
  const wing = h.flapT > 0
    ? -0.9 + Math.cos((1 - h.flapT / 0.25) * Math.PI * 2) * 0.9
    : -0.25 + Math.sin(t * (fx.feather > 0 ? 5 : 9)) * 0.25;
  // The cape swings across as you spin, so it still trails behind you when you're upside down
  ctx.save(); ctx.scale(Math.cos(spin), 1); drawCape(L, h.flapT); ctx.restore();
  const brolly = state === 'menu' ? umbrellaShown() : umbrella;
  if (brolly) drawUmbrella(brolly, 'stick', L.hat);
  drawWing(wing, L);
  ctx.save(); ctx.scale(-1, 1); drawWing(wing, L); ctx.restore();

  // The bottom half stays put. The top half flips up, hinged at the back of the head,
  // with nothing drawn in the gap.
  faceHalf(false, h, L);
  if (a > 0.02) {
    ctx.save(); ctx.translate(HINGE_X, CUT); ctx.rotate(-a); ctx.translate(-HINGE_X, -CUT); faceHalf(true, h, L); ctx.restore();
  } else {
    faceHalf(true, h, L);
  }
  if (brolly) drawUmbrella(brolly, 'top', L.hat);
  ctx.restore();
}

// Coins and hearts are always in the top left corner, on the start screen and during a game.
// The top right has the best score on the start screen, and the race up the leaderboard (race.js) during a game.
// The coins are all the player has to spend, so they go up as you collect more. After a crash they've already been added.
function drawCounter(count) {
  const purse = String(Math.max(0, coinsHave() - uncounted()) + (state === 'ready' || state === 'play' ? coinCount : 0));
  drawCoin(14, 14);
  text(purse, 25, 14, 13, '#ffcc33', 'left');
  const x = 39 + Math.max(3, purse.length) * 8;
  for (let i = 0; i < count; i++) drawIcon('heart', x + i * 13, 14, 0.62);
}

// A speedometer on the sand in the bottom left corner. The mph is made up from the game's real speed.
// It starts at 15 to 30, depending on your settings, and climbs faster the faster you go, so the exciting numbers come later.
const mphOf = v => 20.5 * Math.pow(Math.max(0, v) / 100, 1.7);
const DIAL_MAX = 160, DIAL_ZONES = [[0, 60, '#5fe07a'], [60, 100, '#ffcc33'], [100, 160, '#ff5a5a']];
const DIAL_X = 30, DIAL_Y = 264, DIAL_SIZE = 0.75;
const SHAKE_FROM = 65, SHAKE_FULL = 150;   // mph where the dial starts to shake, and where it shakes the most
let smoke = [], smokeT = 0;

// A chilli makes the dial smoke. Eating more of them makes more smoke.
function updateSmoke(dt) {
  for (const p of smoke) { p.x += p.vx * dt; p.y += p.vy * dt; p.s += 7 * dt; p.life -= dt; }
  smoke = smoke.filter(p => p.life > 0);
  if (state !== 'play' || !(fx.chilli > 0)) return;
  smokeT -= dt;
  if (smokeT > 0) return;
  smokeT = 0.09 / n('chilli');
  smoke.push({ x: DIAL_X + (Math.random() - 0.5) * 30, y: DIAL_Y - 12, vx: -4 - Math.random() * 10, vy: -26 - Math.random() * 16,
    s: 3 + Math.random() * 2, life: 1.1, c: Math.random() < 0.5 ? '#6e6e7c' : '#a4a4b0' });
}

function drawSpeedo() {
  for (const p of smoke) {
    ctx.globalAlpha = Math.min(0.75, p.life);
    ell(p.x, p.y, p.s, p.s, p.c);
  }
  ctx.globalAlpha = 1;
  const x = 0, y = 0, r = 29, real = mphOf(dialSpeed), red = real >= DIAL_ZONES[2][0];
  ctx.save();
  ctx.translate(DIAL_X, DIAL_Y); ctx.scale(DIAL_SIZE, DIAL_SIZE);
  if (real > SHAKE_FROM && !calm()) {
    const k = 0.25 + 0.75 * Math.min(1, (real - SHAKE_FROM) / (SHAKE_FULL - SHAKE_FROM));
    ctx.translate((Math.random() - 0.5) * 7 * k, (Math.random() - 0.5) * 5 * k);
    ctx.rotate((Math.random() - 0.5) * 0.16 * k);
  }
  // It never sits quite still, unless you've stopped
  const mph = Math.max(0, real + (Math.sin(t * 3.1) * 0.8 + Math.sin(t * 7.3) * 0.5) * Math.min(1, real / 20));
  const angle = v => Math.PI * (1 + Math.min(1, v / DIAL_MAX));
  ctx.beginPath(); ctx.arc(x, y, r, Math.PI, 0); ctx.lineTo(x + r, y + 4); ctx.lineTo(x - r, y + 4); ctx.closePath();
  ctx.fillStyle = '#1b1b2f'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = OUT; ctx.stroke();
  ctx.lineWidth = 4;
  for (const [a, b, col] of DIAL_ZONES) {
    ctx.beginPath(); ctx.arc(x, y, r - 4, angle(a), angle(b)); ctx.strokeStyle = col; ctx.stroke();
  }
  ctx.lineWidth = 1; ctx.strokeStyle = '#ffffff';
  for (let v = 0; v <= DIAL_MAX; v += 20) {
    const c = Math.cos(angle(v)), s = Math.sin(angle(v));
    ctx.beginPath(); ctx.moveTo(x + c * (r - 9), y + s * (r - 9)); ctx.lineTo(x + c * (r - 6), y + s * (r - 6)); ctx.stroke();
  }
  // In the red the needle rattles
  const a = angle(mph) + (red && !calm() ? Math.sin(t * 47) * 0.05 - 0.05 : 0);
  ctx.lineWidth = 2; ctx.strokeStyle = '#ffffff';
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * (r - 7), y + Math.sin(a) * (r - 7)); ctx.stroke();
  ell(x, y, 3, 3, '#ff5a5a', OUT);
  text(String(Math.round(mph)), x + r + 6, y - 14, 17, red ? '#ff6b6b' : '#ffffff', 'left');
  text('mph', x + r + 6, y - 1, 10, '#ffe27a', 'left');
  ctx.restore();
}

// A power-up's picture under the coins, with how many you have
function drawPower(k, x, count) {
  drawIcon(k, x, 36, 0.8);
  if (count > 1) text('x' + count, x + 9, 30, 8, '#ffffff', 'left');
}

function drawHud() {
  drawCounter(hearts);
  drawRace();
  drawSpeedo();

  // Active power-ups with a bar showing how long is left
  let x = 16;
  for (const k of Object.keys(POWERS)) {
    if (k === 'heart') continue;
    if (!n(k)) continue;
    // In a stack, the bar is for the next one to wear off
    const left = k === 'shield' ? 1 : layers[k] ? layers[k][0] / POWERS[k].time : fx[k] / (POWERS[k].time * (EXTENDS[k] ? n(k) : 1));
    drawPower(k, x, n(k));
    if (k !== 'shield') {
      ctx.fillStyle = OUT; ctx.fillRect(x - 9, 47, 18, 4);
      ctx.fillStyle = POWERS[k].col; ctx.fillRect(x - 8, 48, 16 * left, 2);
    }
    x += 24;
  }
}

// Most particles go behind the character. The smoke when a costume appears goes in front, to hide the change.
function drawParticles(front) {
  for (const p of particles) {
    if (!!p.front !== front) continue;
    ctx.globalAlpha = Math.max(0, p.life / p.max);
    if (p.shape === 'star') {
      ctx.fillStyle = p.c;
      ctx.fillRect(p.x - p.s, p.y - 0.5, p.s * 2, 1); ctx.fillRect(p.x - 0.5, p.y - p.s, 1, p.s * 2);
    } else if (p.shape === 'puff') {
      ell(p.x, p.y, p.s, p.s, p.c);
    } else if (p.shape === 'bubble') {
      ctx.strokeStyle = p.c; ctx.lineWidth = 0.8;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.s, 0, Math.PI * 2); ctx.stroke();
    } else {
      ctx.fillStyle = p.c; ctx.fillRect(p.x, p.y, p.w || p.s, p.s);
    }
  }
}

function draw() {
  ctx.setTransform(SCALE, 0, 0, SCALE, 0, 0);
  ctx.imageSmoothingEnabled = true;
  ctx.save();
  if (shake > 0.3 && !calm()) ctx.translate((Math.random() - .5) * shake, (Math.random() - .5) * shake);
  drawBackground();
  drawColumns();
  drawSand();
  drawItems();
  drawParticles(false);
  ctx.globalAlpha = 1;
  drawHero();
  drawParticles(true);
  ctx.globalAlpha = 1;
  ctx.restore();
  drawStorm();

  if (state === 'menu') {
    const title = 'NIBLING BOUNCE';
    const cw = 20;
    const x0 = W / 2 - (title.length - 1) * cw / 2;   // always in the middle of the screen
    [...title].forEach((ch, i) => {
      text(ch, x0 + i * cw, 42 + Math.sin(t * 5 + i * 0.6) * 4, 32, i < 7 ? '#ffcc33' : '#5fe07a');
    });
    text('BEST ' + String(best).padStart(5, '0'), W - 8, 14, 13, '#ffe27a', 'right');
    drawCounter(startHearts());   // changes as you pick a player, level or size
    if (startShields() > 0) drawPower('shield', 16, startShields());   // same place as in a game
    drawSpeedo();
  } else {
    drawHud();
    for (const p of popups) {
      ctx.globalAlpha = Math.min(1, p.life * 2);
      text(p.text, p.x, p.y, p.size, p.color);
      ctx.globalAlpha = 1;
    }
    drawLostUmbrella();   // in front of the messages, so you see it go
    if (state === 'ready') {
      // In the middle, on short lines so it stays clear of the character. In a narrow window there's no room beside
      // the character, so the big words go above it and the small ones below.
      const narrow = W < 470;
      const how = ctrl === 'flick' ? ['Flick up to fly!'] : isTouch ? ['Tap to fly!'] : ['Press Space or Up', 'to fly!'];
      let y = narrow ? 64 : 78;
      for (const line of how) { text(line, W / 2, y, 20, '#ffffff'); y += 23; }
      if (narrow) y = 174;
      for (const line of ['Fly through the gaps.', 'Grab coins and snacks!']) { text(line, W / 2, y, 11, '#ffe27a'); y += 15; }
    }
    if (state === 'play' && flipped() && Math.floor(t * 4) % 2) text('UPSIDE DOWN!', W / 2, 44, 13, '#9fe4ff');
    if (state === 'dead') {
      text('OUCH!', W / 2, 46, 36, '#ff6b6b');
    }
  }
}
