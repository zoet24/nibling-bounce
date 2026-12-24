'use strict';
// Nibling Bounce. The files load in order and share one set of names. This one has the face: default smiley, saved photo and the crop screen.

// ---------- The face ----------
const FACE = 192;
let face = makeDefaultFace();

function makeDefaultFace() {
  const c = document.createElement('canvas');
  c.width = c.height = FACE;
  const g = c.getContext('2d'), m = FACE / 2;
  g.fillStyle = '#ffd166';
  g.beginPath(); g.arc(m, m, m, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#ff9eb0';
  g.beginPath(); g.ellipse(m - 52, m + 22, 16, 10, 0, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.ellipse(m + 52, m + 22, 16, 10, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = OUT;
  g.beginPath(); g.ellipse(m - 30, m - 18, 11, 16, 0, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.ellipse(m + 30, m - 18, 11, 16, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#fff';
  g.beginPath(); g.arc(m - 26, m - 24, 4.5, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.arc(m + 34, m - 24, 4.5, 0, Math.PI * 2); g.fill();
  g.strokeStyle = OUT; g.lineWidth = 9; g.lineCap = 'round';
  g.beginPath(); g.arc(m, m + 12, 34, 0.2 * Math.PI, 0.8 * Math.PI); g.stroke();
  return c;
}

function drawFacePreview() {
  const p = $('facePrev'), g = p.getContext('2d'), s = p.width;
  g.clearRect(0, 0, s, s);
  g.drawImage(face, 6, 6, s - 12, s - 12);
  g.strokeStyle = OUT; g.lineWidth = 6;
  g.beginPath(); g.arc(s / 2, s / 2, s / 2 - 6, 0, Math.PI * 2); g.stroke();
}
drawFacePreview();

// The cropped face is remembered in this browser, so it is still there next time
// and after the page reloads when someone allows the microphone.
let faceURL = null;
function loadFace(url) {
  if (!url || typeof url !== 'string' || !url.startsWith('data:image/')) return;
  const img = new Image();
  img.onload = () => {
    const c = document.createElement('canvas');
    c.width = c.height = FACE;
    const g = c.getContext('2d');
    g.beginPath(); g.arc(FACE / 2, FACE / 2, FACE / 2, 0, Math.PI * 2); g.clip();
    g.drawImage(img, 0, 0, FACE, FACE);
    face = c; faceURL = url;
    drawFacePreview();
  };
  img.src = url;
}
loadFace(store.get('nibling-bounce-face'));
const hot = window.claude && window.claude.hot;
if (hot && hot.snapshot) hot.snapshot(() => ({ face: faceURL }));
if (hot && hot.ready) hot.ready(d => { if (d && d.face && !faceURL) loadFace(d.face); });

// ---------- Photo crop ----------
const cropCv = $('cropCv'), cg = cropCv.getContext('2d'), CS = cropCv.width, zoomIn = $('zoom');
let photo = null, px = 0, py = 0, pz = 1;

$('photoBtn').addEventListener('click', () => { $('photoBtn').blur(); $('fileIn').click(); });
$('fileIn').addEventListener('change', e => {
  const file = e.target.files && e.target.files[0];
  e.target.value = '';
  if (!file) return;
  const url = URL.createObjectURL(file);
  const img = new Image();
  img.onload = () => {
    photo = img; px = 0; py = 0; pz = 1; zoomIn.value = 1;
    menu.classList.add('hidden');
    crop.classList.remove('hidden');
    drawCrop();
  };
  img.onerror = () => { say("That picture didn't open. Try another one!"); URL.revokeObjectURL(url); };
  img.src = url;
});

// Size of the photo on the crop canvas: big enough to fill the circle, times the zoom.
function photoSize() {
  const base = Math.max(CS / photo.naturalWidth, CS / photo.naturalHeight) * pz;
  return [photo.naturalWidth * base, photo.naturalHeight * base];
}

function clampPan() {
  const [w, h] = photoSize();
  px = Math.max(-(w - CS) / 2, Math.min((w - CS) / 2, px));
  py = Math.max(-(h - CS) / 2, Math.min((h - CS) / 2, py));
}

function drawPhoto(g, size) {
  const [w, h] = photoSize(), k = size / CS;
  g.drawImage(photo, (CS / 2 - w / 2 + px) * k, (CS / 2 - h / 2 + py) * k, w * k, h * k);
}

function drawCrop() {
  cg.clearRect(0, 0, CS, CS);
  drawPhoto(cg, CS);
  cg.fillStyle = 'rgba(20, 20, 35, .7)';
  cg.beginPath();
  cg.rect(0, 0, CS, CS);
  cg.arc(CS / 2, CS / 2, CS / 2 - 8, 0, Math.PI * 2, true);
  cg.fill();
  cg.strokeStyle = '#ffcc33'; cg.lineWidth = 4;
  cg.beginPath(); cg.arc(CS / 2, CS / 2, CS / 2 - 8, 0, Math.PI * 2); cg.stroke();
}

let dragId = null, dragX = 0, dragY = 0;
cropCv.addEventListener('pointerdown', e => {
  dragId = e.pointerId; dragX = e.clientX; dragY = e.clientY;
  cropCv.setPointerCapture(e.pointerId);
});
cropCv.addEventListener('pointermove', e => {
  if (e.pointerId !== dragId || !photo) return;
  const k = CS / cropCv.getBoundingClientRect().width;
  px += (e.clientX - dragX) * k; py += (e.clientY - dragY) * k;
  dragX = e.clientX; dragY = e.clientY;
  clampPan(); drawCrop();
});
cropCv.addEventListener('pointerup', () => { dragId = null; });
cropCv.addEventListener('pointercancel', () => { dragId = null; });
cropCv.addEventListener('wheel', e => {
  e.preventDefault();
  pz = Math.max(1, Math.min(4, pz * (e.deltaY < 0 ? 1.08 : 1 / 1.08)));
  zoomIn.value = pz; clampPan(); drawCrop();
}, { passive: false });
zoomIn.addEventListener('input', () => { pz = +zoomIn.value; clampPan(); drawCrop(); });

$('cropCancel').addEventListener('click', () => { crop.classList.add('hidden'); menu.classList.remove('hidden'); });
$('cropDone').addEventListener('click', () => {
  const c = document.createElement('canvas');
  c.width = c.height = FACE;
  const g = c.getContext('2d');
  // The circle on the crop screen sits 8px in from the edge; keep exactly that part.
  const inner = CS - 16, k = FACE / inner;
  g.beginPath(); g.arc(FACE / 2, FACE / 2, FACE / 2, 0, Math.PI * 2); g.clip();
  g.translate(-8 * k, -8 * k);
  drawPhoto(g, CS * k);
  face = c;
  faceURL = c.toDataURL('image/jpeg', 0.85);
  store.set('nibling-bounce-face', faceURL);
  drawFacePreview();
  crop.classList.add('hidden');
  menu.classList.remove('hidden');
});
