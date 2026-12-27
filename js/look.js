"use strict";
// Nibling Bounce. The files load in order and share one set of names. This one has the character
// customisation: size, wings, wing colour, hats, face accessories, capes and trails.

// The look of the current player. Profiles save and load it.
const LOOK_DEFAULT = {
  size: "medium",
  wings: "medium",
  wingCol: "#ffffff",
  hat: "none",
  face: "none",
  faceX: 0,
  faceY: 0.3,
  cape: "none",
  trail: "none",
};
let look = { ...LOOK_DEFAULT };

// Size changes the game as well as the look.
//   scale: how big you are   speed: how fast the world scrolls   hearts: extra or fewer hearts
//   reach: grabs coins from this far away, like a small magnet
const SIZES = {
  small: {
    label: "Small",
    scale: 0.8,
    speed: 1.1,
    hearts: -1,
    reach: 0,
    desc: "Fast and tiny, so you fit through gaps easily. One fewer heart.",
  },
  medium: {
    label: "Medium",
    scale: 1,
    speed: 1,
    hearts: 0,
    reach: 0,
    desc: "A good all-rounder.",
  },
  large: {
    label: "Large",
    scale: 1.2,
    speed: 0.9,
    hearts: 1,
    reach: 45,
    desc: "Big and slow. One extra heart.",
  },
};

// Wings change how you fly.
//   lift: how hard each flap pushes   gravity and fall: how fast you drop   speed: wind drag   draw: how big they look
//   gusts: how much storms push you about
const WINGS = {
  small: {
    label: "Small",
    lift: 0.78,
    gravity: 0.72,
    fall: 0.8,
    speed: 1,
    draw: 0.72,
    gusts: 1.4,
    desc: "Gentle hops for tight gaps, but storms toss you about.",
  },
  medium: {
    label: "Medium",
    lift: 1,
    gravity: 1,
    fall: 1,
    speed: 1,
    draw: 1,
    gusts: 1,
    desc: "A good all-rounder.",
  },
  large: {
    label: "Big",
    lift: 1,
    gravity: 1.15,
    fall: 1.15,
    speed: 0.93,
    draw: 1.35,
    gusts: 0.5,
    desc: "Steady in storms, but harder to steer.",
  },
};

// What the wing colours are called, in the same order
const WING_COL_NAMES = ["White", "Yellow", "Pink", "Light blue", "Green", "Purple", "Red", "Dark grey"];
const WING_COLS = [
  "#ffffff",
  "#ffcc33",
  "#ff8ac2",
  "#7fd3ff",
  "#5fe07a",
  "#b48cff",
  "#ff6b6b",
  "#3b3b4f",
];

// The first item in each row is free. Players buy the rest with the coins they collect.
const HATS = {
  none: { label: "None" },
  tophat: { label: "Top hat" },
  party: { label: "Party hat", cost: 150 },
  bow: { label: "Bow", cost: 250 },
  crown: { label: "Crown", cost: 600 },
};
// Face accessories can be dragged around on the character. x and y are where they start, in face radii.
const FACES = {
  none: { label: "None" },
  moustache: { label: "Moustache", x: 0, y: 0.3 },
  sunglasses: { label: "Sunglasses", x: 0, y: -0.2, cost: 150 },
  eyepatch: { label: "Eye patch", x: 0.33, y: -0.2, cost: 300 },
};
const CAPES = {
  none: { label: "None" },
  red: { label: "Red", col: "#e0384a", lining: "#ffcc33" },
  blue: { label: "Blue", col: "#2f6fe0", lining: "#ff6b6b", cost: 150 },
  purple: { label: "Purple", col: "#8a4fd8", lining: "#5fe07a", cost: 250 },
  gold: { label: "Gold", col: "#f2b632", lining: "#e0384a", cost: 1000 },
};
const TRAILS = {
  none: { label: "None" },
  sparkles: { label: "Sparkles" },
  bubbles: { label: "Bubbles", name: "Bubble", cost: 200 },
  rainbow: { label: "Rainbow", cost: 800 },
};
const LOOK_OPTS = {
  size: SIZES,
  wings: WINGS,
  hat: HATS,
  face: FACES,
  cape: CAPES,
  trail: TRAILS,
};

const lookSize = () => SIZES[look.size] || SIZES.medium;
const lookWings = () => WINGS[look.wings] || WINGS.medium;

// ---------- Drawing the extras ----------
// All of these draw in the face's own coordinates: the centre of the face is 0, 0 and its radius is R.

function drawCape(L, flapT) {
  const c = CAPES[L.cape];
  if (!c || !c.col) return;
  // The cape streams out behind, rippling as you fly
  const w1 = Math.sin(t * 9) * 3,
    w2 = Math.sin(t * 9 + 1.6) * 4;
  const lift = flapT > 0 ? -4 : 0;
  ctx.beginPath();
  ctx.moveTo(-R * 0.55, R * 0.45);
  ctx.quadraticCurveTo(
    -R * 1.4,
    R * 0.5 + w1 + lift,
    -R * 2.3,
    R * 0.15 + w2 + lift
  );
  ctx.lineTo(-R * 2.15, R * 1.05 + w2 + lift);
  ctx.quadraticCurveTo(-R * 1.3, R * 1.25 + w1, -R * 0.1, R * 0.95);
  ctx.closePath();
  ctx.fillStyle = c.col;
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = OUT;
  ctx.stroke();
  // A strip of lining along the bottom edge
  ctx.beginPath();
  ctx.moveTo(-R * 2.15, R * 1.05 + w2 + lift);
  ctx.quadraticCurveTo(-R * 1.3, R * 1.25 + w1, -R * 0.1, R * 0.95);
  ctx.lineWidth = 2;
  ctx.strokeStyle = c.lining;
  ctx.stroke();
}

function drawHat(L) {
  const y = -R;
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = OUT;
  if (L.hat === "tophat") {
    ctx.fillStyle = "#26232e";
    ctx.fillRect(-9, y - 17, 18, 17);
    ctx.strokeRect(-9, y - 17, 18, 17);
    ctx.fillStyle = "#e0384a";
    ctx.fillRect(-9, y - 5, 18, 3);
    ctx.fillStyle = "#26232e";
    ctx.fillRect(-15, y - 2, 30, 4);
    ctx.strokeRect(-15, y - 2, 30, 4);
  } else if (L.hat === "party") {
    ctx.beginPath();
    ctx.moveTo(-10, y + 3);
    ctx.lineTo(10, y + 3);
    ctx.lineTo(3, y - 19);
    ctx.closePath();
    ctx.fillStyle = "#ff8ac2";
    ctx.fill();
    ctx.stroke();
    ctx.save();
    ctx.clip();
    ctx.fillStyle = "#7fd3ff";
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(-12, y - 2 - i * 6);
      ctx.lineTo(12, y - 6 - i * 6);
      ctx.lineTo(12, y - 3 - i * 6);
      ctx.lineTo(-12, y + 1 - i * 6);
      ctx.fill();
    }
    ctx.restore();
    ell(3, y - 20, 3.5, 3.5, "#ffcc33", OUT);
  } else if (L.hat === "crown") {
    ctx.beginPath();
    ctx.moveTo(-12, y + 3);
    ctx.lineTo(-12, y - 10);
    ctx.lineTo(-6, y - 4);
    ctx.lineTo(0, y - 13);
    ctx.lineTo(6, y - 4);
    ctx.lineTo(12, y - 10);
    ctx.lineTo(12, y + 3);
    ctx.closePath();
    ctx.fillStyle = "#ffcc33";
    ctx.fill();
    ctx.stroke();
    ell(0, y - 2, 2.5, 2.5, "#e0384a");
    ell(-7, y - 1, 1.8, 1.8, "#2f86c9");
    ell(7, y - 1, 1.8, 1.8, "#5fe07a");
  } else if (L.hat === "bow") {
    ctx.save();
    ctx.translate(9, y + 4);
    ctx.rotate(0.35);
    ctx.fillStyle = "#ff4d8d";
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-10, -7);
    ctx.lineTo(-10, 7);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(10, -7);
    ctx.lineTo(10, 7);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ell(0, 0, 3.2, 3.2, "#ff8ac2", OUT);
    ctx.restore();
  }
}

// Which half of the split head the face accessory sits on, so it opens with the head when you shout
const faceOnTop = (L) => L.faceY * R < R * 0.3;

function drawFaceThing(L) {
  const x = L.faceX * R,
    y = L.faceY * R;
  ctx.lineWidth = 1.2;
  ctx.strokeStyle = OUT;
  if (L.face === "moustache") {
    ctx.fillStyle = "#4a2c17";
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(x, y - 1);
      ctx.quadraticCurveTo(x + s * 5, y - 5, x + s * 10, y - 1);
      ctx.quadraticCurveTo(x + s * 13, y - 3, x + s * 13, y - 6);
      ctx.quadraticCurveTo(x + s * 15, y + 1, x + s * 9, y + 2);
      ctx.quadraticCurveTo(x + s * 4, y + 2, x, y + 1.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  } else if (L.face === "sunglasses") {
    ctx.fillStyle = "#16161f";
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(x + s * 7, y, 6.5, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "rgba(255,255,255,.35)";
      ctx.fillRect(x + s * 7 - 3, y - 3, 2.5, 1.5);
      ctx.fillStyle = "#16161f";
    }
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x - 1.5, y - 1);
    ctx.lineTo(x + 1.5, y - 1);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x - 13, y - 1);
    ctx.lineTo(x - 17, y - 3);
    ctx.moveTo(x + 13, y - 1);
    ctx.lineTo(x + 17, y - 3);
    ctx.stroke();
  } else if (L.face === "eyepatch") {
    ctx.strokeStyle = "#16161f";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(x - R * 1.1, y - 9);
    ctx.lineTo(x + R * 0.6, y + 5);
    ctx.stroke();
    ctx.fillStyle = "#16161f";
    ctx.beginPath();
    ctx.ellipse(x, y, 5.5, 4.8, 0.3, 0, Math.PI * 2);
    ctx.fill();
  }
}

// ---------- Trails ----------
const RAINBOW = [
  "#ff4d4d",
  "#ff9a1a",
  "#ffe066",
  "#5fe07a",
  "#2fb4ff",
  "#b48cff",
];
let trailT = 0;

function emitTrail(dt, x, y, r, drift) {
  if (look.trail === "none") return;
  trailT -= dt;
  if (look.trail === "rainbow") {
    // A ribbon of six colour stripes, refreshed every frame
    const h = (r * 1.1) / 6;
    for (let i = 0; i < 6; i++) {
      particles.push({
        x: x - r * 0.6,
        y: y - r * 0.55 + i * h,
        vx: -drift,
        vy: 0,
        g: 0,
        life: 0.45,
        max: 0.45,
        c: RAINBOW[i],
        s: h + 0.5,
        w: 4,
      });
    }
    return;
  }
  if (trailT > 0) return;
  if (look.trail === "sparkles") {
    trailT = 0.05;
    particles.push({
      x: x - r * 0.7,
      y: y + (Math.random() - 0.5) * r * 1.4,
      vx: -drift - 20,
      vy: (Math.random() - 0.5) * 30,
      g: 0,
      life: 0.6,
      max: 0.6,
      c: Math.random() < 0.5 ? "#fff3a8" : "#ffffff",
      s: 2 + Math.random() * 2,
      shape: "star",
    });
  } else if (look.trail === "bubbles") {
    trailT = 0.11;
    particles.push({
      x: x - r * 0.7,
      y: y + (Math.random() - 0.5) * r,
      vx: -drift - 10,
      vy: -15 - Math.random() * 20,
      g: -10,
      life: 1,
      max: 1,
      c: "#e8f6ff",
      s: 2 + Math.random() * 3,
      shape: "bubble",
    });
  }
}
