'use strict';
// Nibling Bounce. The files load in order and share one set of names. This one has the face:
// the default smiley, loading a saved face, taking or choosing a photo, and the crop screen.

// ---------- The face ----------
const FACE = 192;
const DEFAULT_FACE = makeDefaultFace();
let face = DEFAULT_FACE;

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

// Turns a saved face picture back into a round face. No picture gives the smiley.
function faceFromURL(url) {
  return new Promise(res => {
    if (!url || typeof url !== 'string' || !url.startsWith('data:image/')) { res(DEFAULT_FACE); return; }
    const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas');
      c.width = c.height = FACE;
      const g = c.getContext('2d');
      g.beginPath(); g.arc(FACE / 2, FACE / 2, FACE / 2, 0, Math.PI * 2); g.clip();
      g.drawImage(img, 0, 0, FACE, FACE);
      res(c);
    };
    img.onerror = () => res(DEFAULT_FACE);
    img.src = url;
  });
}

// A small picture of a face for the player chips and the leaderboard
function faceThumb(c, size = 48) {
  const t = document.createElement('canvas');
  t.width = t.height = size;
  const g = t.getContext('2d');
  g.fillStyle = '#ffd166'; g.fillRect(0, 0, size, size);
  g.drawImage(c, 0, 0, size, size);
  return t.toDataURL('image/jpeg', 0.75);
}

// ---------- Getting a photo ----------
// "Take" opens a live camera view with a Snap button. If the browser can't do that,
// it falls back to the phone's own camera app, or a file picker on a computer.
let camStream = null;
const camVideo = $('camVideo');

async function takePhoto() {
  if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
    try {
      camStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 960 }, height: { ideal: 720 } }, audio: false });
      camVideo.srcObject = camStream;
      showScreen('cam');
      try { await camVideo.play(); } catch (e) {}
      return;
    } catch (e) {
      // No camera, or not allowed: try the phone's camera app instead
    }
  }
  $('camIn').click();
}

function stopCamera() {
  if (camStream) camStream.getTracks().forEach(tr => tr.stop());
  camStream = null;
  camVideo.srcObject = null;
}

function snap() {
  const w = camVideo.videoWidth, h = camVideo.videoHeight;
  if (!w || !h) { say("The camera isn't ready yet. Try again in a second!"); return; }
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  // Mirror it, so the photo matches what you saw on screen
  g.translate(w, 0); g.scale(-1, 1);
  g.drawImage(camVideo, 0, 0, w, h);
  stopCamera();
  const img = new Image();
  img.onload = () => openCrop(img);
  img.src = c.toDataURL('image/jpeg', 0.9);
}

function openFile(e) {
  const file = e.target.files && e.target.files[0];
  e.target.value = '';
  if (!file) return;
  const url = URL.createObjectURL(file);
  const img = new Image();
  img.onload = () => openCrop(img);
  img.onerror = () => { say("That picture didn't open. Try another one!"); URL.revokeObjectURL(url); };
  img.src = url;
}
$('fileIn').addEventListener('change', openFile);
$('camIn').addEventListener('change', openFile);

// ---------- Photo crop ----------
const cropCv = $('cropCv'), cg = cropCv.getContext('2d'), CS = cropCv.width, zoomIn = $('zoom');
let photo = null, px = 0, py = 0, pz = 1;

function openCrop(img) {
  photo = img; px = 0; py = 0; pz = 1; zoomIn.value = 1;
  showScreen('crop');
  drawCrop();
}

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

// Done: cut out exactly the part inside the circle and give it to the current player
function cropFace() {
  const c = document.createElement('canvas');
  c.width = c.height = FACE;
  const g = c.getContext('2d');
  // The circle on the crop screen sits 8px in from the edge; keep exactly that part.
  const inner = CS - 16, k = FACE / inner;
  g.beginPath(); g.arc(FACE / 2, FACE / 2, FACE / 2, 0, Math.PI * 2); g.clip();
  g.translate(-8 * k, -8 * k);
  drawPhoto(g, CS * k);
  return c;
}
