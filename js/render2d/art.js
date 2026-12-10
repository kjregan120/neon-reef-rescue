// All the pictures, drawn in code: Pip from pixel strings, critters and the boss from crisp pixel shapes.
import { WEAPONS } from '../core/config.js';

export const OUT = '#1b1446';
export const GOO = '#3b2558', GOO_HI = '#7d5fa6', GOO_GREEN = '#9be15d';

export function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const x = c.getContext('2d');
  x.imageSmoothingEnabled = false;
  return c;
}

// Filled pixel disc and ellipse with hard edges (no anti-aliasing), so they stay crisp when scaled up.
export function disc(c, cx, cy, r, col) { ellipse(c, cx, cy, r, r, col); }
export function ellipse(c, cx, cy, rx, ry, col) {
  c.fillStyle = col;
  for (let y = -ry; y <= ry; y++) {
    const w = Math.round(rx * Math.sqrt(Math.max(0, 1 - (y * y) / (ry * ry + 0.5))));
    c.fillRect(Math.round(cx - w), Math.round(cy + y), w * 2 + 1, 1);
  }
}
export function rect(c, x, y, w, h, col) { c.fillStyle = col; c.fillRect(x, y, w, h); }

// A white copy of a sprite, shown for a frame or two when something is hit.
export function silhouette(src, col = '#ffffff') {
  const c = canvas(src.width, src.height), x = c.getContext('2d');
  x.drawImage(src, 0, 0);
  x.globalCompositeOperation = 'source-in';
  x.fillStyle = col;
  x.fillRect(0, 0, c.width, c.height);
  return c;
}

/* ---------- Pip ---------- */

const HEAD = [
  '.....oooooo.....',
  '...oohhhhhhoo...',
  '..ohHHhhhhhhho..',
  '.ohHaaaaaaaakho.',
  '.ohHaakkkekkeho.',
  '.ohhakkkkekkeho.',
  '.ohhkkpkkkkkkho.',
  '.ohhhkkkkkmmkho.',
  '..ohhhkkkkkkho..',
  '...oohhhhhhoo...',
  '.....oooooo.....',
];
const TORSO = [
  '....ooyyyyoo....',
  '...osssssssso...',
  '...oSssssssSo...',
  '...oSssyyssSo...',
  '...oSssssssSo...',
  '...ooyyyyyyoo...',
  '....osssssso....',
];
const LEGS = {
  stand: ['....oso..oso....', '....oso..oso....', '...ottto.ottto..', '...ooooo.ooooo..'],
  run1: ['...oso....oso...', '..oso......oso..', '.ottto.....ottto', '.ooooo.....ooooo'],
  run2: ['....osso.oso....', '....oso..ottto..', '...ottto.ooooo..', '...ooooo........'],
  jump: ['...oso....oso...', '..ottto..ottto..', '..ooooo..ooooo..', '................'],
};
const ARM_DOWN = ['oso', 'oso', 'oso', 'oko', '.o.'];
const ARM_SHOOT = ['oooooo..', 'osssbbbo', 'osssbbbo', 'oooooo..'];
const ARM_UP = ['oko', 'oso', 'oso', 'oso', 'oso', 'oso'];

function paint(c, rows, ox, oy, pal) {
  rows.forEach((r, y) => {
    for (let x = 0; x < r.length; x++) {
      const ch = r[x];
      if (ch === '.') continue;
      c.fillStyle = pal[ch];
      c.fillRect(ox + x, oy + y, 1, 1);
    }
  });
}

// Each frame is 24x22 with Pip's middle at x=11 and feet on the bottom row.
export function buildPlayerSprites() {
  const out = {};
  for (const w of Object.values(WEAPONS)) {
    const pal = {
      o: OUT, h: '#8ff8ff', H: '#ffffff', k: '#ffd2a8', a: '#7b3cff', e: OUT, p: '#ff8fb0', m: '#c2185b',
      y: '#ffe14d', t: '#19e3c3', b: '#19e3c3', s: w.suit[0], S: w.suit[1],
    };
    const make = (legs, arm, headRows) => {
      const cv = canvas(24, 22), c = cv.getContext('2d');
      if (arm === 'up') paint(c, ARM_UP, 17, 4, pal);
      paint(c, headRows || HEAD, 3, 0, pal);
      paint(c, TORSO, 3, 11, pal);
      paint(c, LEGS[legs], 3, 18, pal);
      if (arm === 'down') paint(c, ARM_DOWN, 13, 12, pal);
      if (arm === 'shoot') paint(c, ARM_SHOOT, 12, 13, pal);
      return cv;
    };
    const blink = HEAD.map((r, i) => (i === 4 ? r.replace(/e/g, 'k') : i === 5 ? r.replace(/e/g, 'o') : r));
    const ouch = HEAD.map((r, i) => (i === 4 ? r.replace(/e/g, 'o') : i === 5 ? r.replace(/e/g, 'k') : i === 7 ? r.replace(/mm/, 'oo') : r));
    const set = {
      stand: make('stand', 'down'), blink: make('stand', 'down', blink), standS: make('stand', 'shoot'),
      run1: make('run1', 'down'), run1S: make('run1', 'shoot'), run2: make('run2', 'down'), run2S: make('run2', 'shoot'),
      jump: make('jump', 'down'), jumpS: make('jump', 'shoot'), climb: make('jump', 'up'), hurt: make('jump', 'up', ouch),
    };
    set.white = silhouette(set.stand);
    out[w.id] = set;
  }
  return out;
}

/* ---------- Critters ---------- */

const CLEAN = {
  crab: { b: '#ff6b3d', d: '#c2410c', l: '#ffc9a0' },
  jelly: { b: '#ff7ce0', d: '#c23fae', l: '#ffd2f6' },
  puffer: { b: '#ffd23d', d: '#e08a00', l: '#fff3b0' },
  anemone: { b: '#ff4d6d', d: '#b3203f', l: '#5dfcff' },
  fish: { b: '#3dffb0', d: '#14b37a', l: '#d2fff0' },
};
const GUNK = {
  crab: { b: '#9a6680', d: '#5e3556', l: '#c08fa8' },
  jelly: { b: '#9a7aa8', d: '#5e4a72', l: '#c6b0d2' },
  puffer: { b: '#a49a6a', d: '#6b6040', l: '#c8c09a' },
  anemone: { b: '#8f5f78', d: '#5a3550', l: '#8fae96' },
  fish: { b: '#6f9a8a', d: '#456b5e', l: '#a8c6ba' },
};

function goo(c, blobs) {
  for (const [x, y, r] of blobs) {
    disc(c, x, y, r, GOO);
    rect(c, x - 1, y - r + 1, 1, 1, GOO_HI);
    rect(c, x + 1, y + r, 1, 2, GOO);
  }
  rect(c, blobs[0][0] + 1, blobs[0][1] - 1, 1, 1, GOO_GREEN);
}

function eye(c, x, y) { rect(c, x - 1, y - 1, 3, 3, '#ffffff'); rect(c, x, y, 1, 1, OUT); }

function crab(c, f, P, clean) {
  for (let i = 0; i < 3; i++) {
    const lift = (f + i) % 2;
    rect(c, 5 + i * 5, 11 + lift, 2, 4 - lift, OUT);
  }
  ellipse(c, 11, 9, 8, 5, OUT);
  ellipse(c, 11, 9, 7, 4, P.b);
  rect(c, 6, 6, 10, 1, P.l);
  rect(c, 5, 12, 12, 1, P.d);
  rect(c, 8, 2, 1, 5, OUT); rect(c, 14, 2, 1, 5, OUT);
  eye(c, 8, 2); eye(c, 14, 2);
  disc(c, 2, 6 - f, 3, OUT); disc(c, 2, 6 - f, 2, P.b); rect(c, 0, 5 - f, 2, 1, OUT);
  disc(c, 20, 5 + f, 3, OUT); disc(c, 20, 5 + f, 2, P.b); rect(c, 20, 4 + f, 2, 1, OUT);
  if (clean) rect(c, 10, 10, 3, 1, OUT);
  else goo(c, [[9, 6, 3], [15, 8, 2]]);
}

function jelly(c, f, P, clean) {
  ellipse(c, 9, 8, 8, 7, OUT);
  ellipse(c, 9, 8, 7, 6, P.b);
  c.clearRect(0, 9, 18, 7);
  rect(c, 2, 8, 15, 2, OUT);
  rect(c, 3, 8, 13, 1, P.d);
  ellipse(c, 7, 5, 3, 2, P.l);
  for (let i = 0; i < 4; i++) {
    const x = 4 + i * 3, wob = (f + i) % 2;
    rect(c, x + wob, 10, 1, 3, P.b); rect(c, x + 1 - wob, 13, 1, 3, P.b);
  }
  eye(c, 6, 6); eye(c, 12, 6);
  if (!clean) goo(c, [[11, 3, 2], [5, 4, 1]]);
}

function puffer(c, f, P, clean, big) {
  const r = big ? 9 : 6, cx = big ? 11 : 8, cy = big ? 11 : 8;
  if (big) {
    for (let a = 0; a < 12; a++) {
      const ang = (a / 12) * Math.PI * 2 + f * 0.13;
      rect(c, Math.round(cx + Math.cos(ang) * (r + 1.5)), Math.round(cy + Math.sin(ang) * (r + 1.5)), 1, 1, P.d);
    }
  }
  disc(c, cx, cy, r, OUT);
  disc(c, cx, cy, r - 1, P.b);
  ellipse(c, cx, cy + Math.ceil(r / 2), r - 2, Math.floor(r / 3), P.l);
  rect(c, cx - 2, cy - r + 2, 3, 1, P.l);
  eye(c, cx + 3, cy - 2);
  rect(c, cx - r - 1, cy - 1 + f, 2, 3, P.d);
  rect(c, cx + r - 1, cy + 1, 1, 2, OUT);
  if (!clean) goo(c, [[cx - 2, cy - 3, big ? 3 : 2], [cx + 1, cy + 3, 1]]);
}

function anemone(c, f, P, clean, open) {
  ellipse(c, 9, 13, 8, 4, OUT);
  ellipse(c, 9, 13, 7, 3, P.b);
  rect(c, 3, 15, 13, 2, P.d);
  const n = 6;
  for (let i = 0; i < n; i++) {
    const x = 3 + i * 2.4, lean = open ? (i - 2.5) * 0.9 : Math.sin(f * 2 + i) * 0.6;
    for (let k = 0; k < 6; k++) {
      rect(c, Math.round(x + lean * k * 0.4), 10 - k, 2, 1, k > 3 ? '#ffffff' : P.l);
    }
  }
  if (!clean) goo(c, [[7, 12, 2], [12, 13, 2]]);
}

function fish(c, f, P, clean) {
  ellipse(c, 8, 5, 6, 4, OUT);
  ellipse(c, 8, 5, 5, 3, P.b);
  rect(c, 4, 7, 8, 1, P.d);
  rect(c, 0, 2 + f, 2, 6 - f * 2, OUT); rect(c, 1, 3 + f, 2, 4 - f * 2, P.d);
  rect(c, 7, 1, 3, 1, P.l);
  eye(c, 11, 4);
  if (!clean) goo(c, [[7, 3, 2]]);
}

// sprites[type][clean 0|1] = [frame0, frame1] (+ white copies); puffer and anemone get extra poses.
export function buildFoeSprites() {
  const spec = {
    crab: [22, 16, crab], jelly: [18, 16, jelly], fish: [16, 10, fish],
  };
  const out = {};
  for (const [type, [w, h, fn]] of Object.entries(spec)) {
    out[type] = [0, 1].map(clean => [0, 1].map(f => { const cv = canvas(w, h); fn(cv.getContext('2d'), f, clean ? CLEAN[type] : GUNK[type], clean); return cv; }));
  }
  out.puffer = [0, 1].map(clean => [false, true].map(big => [0, 1].map(f => {
    const cv = canvas(big ? 23 : 17, big ? 23 : 17); puffer(cv.getContext('2d'), f, clean ? CLEAN.puffer : GUNK.puffer, clean, big); return cv;
  })));
  out.anemone = [0, 1].map(clean => [false, true].map(open => [0, 1].map(f => {
    const cv = canvas(18, 17); anemone(cv.getContext('2d'), f, clean ? CLEAN.anemone : GUNK.anemone, clean, open); return cv;
  })));
  out.white = {};
  for (const type of Object.keys(spec)) out.white[type] = silhouette(out[type][0][0]);
  out.white.puffer = [silhouette(out.puffer[0][0][0]), silhouette(out.puffer[0][1][0])];
  out.white.anemone = silhouette(out.anemone[0][0][0]);
  return out;
}

/* ---------- Pinchwell ---------- */

const BOSS_CLEAN = { shell: '#ff5fa8', shellD: '#b8156a', swirl: '#ffd1ea', spike: '#ffe14d', body: '#ff8a3d', bodyD: '#c8590b', bodyL: '#ffc9a0' };
const BOSS_GUNK = { shell: '#6e4f86', shellD: '#43305a', swirl: '#9a82b0', spike: '#8a8060', body: '#8a6a6a', bodyD: '#5a4048', bodyL: '#b09090' };

// Draws Pinchwell facing right into a 52x42 canvas, feet on the bottom row.
export function paintBoss(c, b, pal, gunky, frame) {
  const tucked = b.tucked();
  const rolling = b.st === 'roll' && b.t >= 30;
  const shake = (b.st === 'roll' && b.t < 30) || b.st === 'down' && b.t < 120 ? (frame % 4 < 2 ? 1 : -1) : 0;
  const sx = 20 + shake, sy = 25;
  const ang = rolling ? b.angle : 0;
  // legs and body (hidden while tucked into the shell)
  if (!tucked) {
    for (let i = 0; i < 3; i++) rect(c, 28 + i * 5, 34 + ((frame >> 3) + i) % 2, 2, 8 - ((frame >> 3) + i) % 2, OUT);
    ellipse(c, 36, 30, 11, 8, OUT);
    ellipse(c, 36, 30, 10, 7, pal.body);
    rect(c, 29, 25, 13, 2, pal.bodyL);
    rect(c, 29, 35, 14, 1, pal.bodyD);
    rect(c, 37, 14, 1, 10, OUT); rect(c, 43, 15, 1, 9, OUT);
    disc(c, 37, 13, 2, '#ffffff'); disc(c, 43, 14, 2, '#ffffff');
    rect(c, 38, 13, 1, 2, OUT); rect(c, 44, 14, 1, 2, OUT);
    if (b.st === 'down' && b.t > 130) { rect(c, 34, 32, 6, 1, OUT); rect(c, 33, 31, 1, 1, OUT); rect(c, 40, 31, 1, 1, OUT); }
    // big claw (missing while thrown)
    if (!b.claw) {
      const raise = b.st === 'throw' && b.t < 22 ? -4 : b.st === 'pose' ? -3 + (frame >> 3) % 2 : 0;
      disc(c, 46, 27 + raise, 6, OUT);
      disc(c, 46, 27 + raise, 5, pal.body);
      rect(c, 46, 25 + raise, 6, 2, OUT);
      rect(c, 43, 24 + raise, 3, 1, pal.bodyL);
    } else rect(c, 44, 28, 3, 3, pal.bodyD);
    disc(c, 32, 36, 3, OUT); disc(c, 32, 36, 2, pal.body);
  }
  // shell with a turning spiral
  disc(c, sx, sy, 16, OUT);
  disc(c, sx, sy, 15, pal.shell);
  ellipse(c, sx, sy + 9, 12, 4, pal.shellD);
  for (let a = 0; a < 11; a += 0.22) {
    const r = 13 - a * 1.1;
    if (r < 1) break;
    rect(c, Math.round(sx + Math.cos(a + ang) * r), Math.round(sy + Math.sin(a + ang) * r), 2, 2, pal.swirl);
  }
  for (let i = 0; i < 4; i++) {
    const a = -2.6 + i * 0.55 + ang;
    const x = Math.round(sx + Math.cos(a) * 16), y = Math.round(sy + Math.sin(a) * 16);
    rect(c, x - 1, y - 1, 3, 3, OUT); rect(c, x, y - 2, 1, 2, pal.spike); rect(c, x, y, 1, 1, pal.spike);
  }
  if (gunky) {
    goo(c, [[14 + shake, 15, 4], [26 + shake, 20, 3], [17 + shake, 30, 3]]);
    if (!tucked) goo(c, [[34, 27, 3], [44, 30, 2]]);
    rect(c, 22 + shake, 37, 2, 4, GOO); rect(c, 10 + shake, 33, 2, 3, GOO);
  }
}

export function buildBossPainter() {
  const cv = canvas(52, 42), c = cv.getContext('2d');
  const tmp = canvas(52, 42), t = tmp.getContext('2d');
  return (b, frame, white) => {
    c.clearRect(0, 0, 52, 42);
    paintBoss(c, b, BOSS_GUNK, b.clean < 1, frame);
    if (b.clean > 0) {
      t.clearRect(0, 0, 52, 42);
      paintBoss(t, b, BOSS_CLEAN, false, frame);
      c.globalAlpha = b.clean;
      c.drawImage(tmp, 0, 0);
      c.globalAlpha = 1;
    }
    if (white) {
      c.globalCompositeOperation = 'source-atop';
      c.fillStyle = 'rgba(255,255,255,0.85)';
      c.fillRect(0, 0, 52, 42);
      c.globalCompositeOperation = 'source-over';
    }
    return cv;
  };
}

// Portrait of Pinchwell for the stage select card.
export function bossPortrait(clean) {
  const cv = canvas(52, 42);
  const fake = { st: 'pose', t: 0, angle: 0, claw: null, tucked: () => false };
  paintBoss(cv.getContext('2d'), fake, clean ? BOSS_CLEAN : BOSS_GUNK, !clean, 0);
  return cv;
}

/* ---------- Small things ---------- */

export function heart(c, x, y, big, col = '#ff3d6e') {
  const rows = big
    ? ['.oo...oo.', 'ollo.oxxo', 'olxxoxxxo', 'oxxxxxxxo', '.oxxxxxo.', '..oxxxo..', '...oxo...', '....o....']
    : ['.o.o.', 'olxxo', 'oxxxo', '.oxo.', '..o..'];
  paint(c, rows, x, y, { o: OUT, x: col, l: '#ffd1dc' });
}

export function ring(c, cx, cy, r, col) {
  c.fillStyle = col;
  if (r <= 1) { c.fillRect(cx, cy, 1, 1); return; }
  for (let a = 0; a < 16; a++) {
    const t = (a / 16) * Math.PI * 2;
    c.fillRect(Math.round(cx + Math.cos(t) * r), Math.round(cy + Math.sin(t) * r), 1, 1);
  }
  c.fillRect(Math.round(cx - r / 2), Math.round(cy - r / 2), 1, 1);
}
