// Gunked-up reef critters. Cleaning one (hp to 0) frees it: it swims away happy.
import { T } from './config.js';
import { moveBody } from './level.js';

// anchor 'ground': spawn stands on the tile; 'mid': spawn is centred in the tile.
export const FOES = {
  crab: { w: 14, h: 10, hp: 2, dmg: 3, anchor: 'ground' },
  jelly: { w: 12, h: 13, hp: 1, dmg: 3, anchor: 'mid' },
  puffer: { w: 12, h: 12, hp: 3, dmg: 3, anchor: 'mid' },
  anemone: { w: 14, h: 11, hp: 3, dmg: 3, anchor: 'ground' },
  fish: { w: 12, h: 8, hp: 1, dmg: 2, anchor: 'mid' },
};

export function spawnFoe(s, g) {
  const d = FOES[s.type];
  const cx = s.tx * T + T / 2;
  const e = {
    type: s.type, spawn: s, w: d.w, h: d.h, hp: d.hp, dmg: d.dmg,
    x: cx - d.w / 2, y: d.anchor === 'ground' ? (s.ty + 1) * T - d.h : s.ty * T + T / 2 - d.h / 2,
    vx: 0, vy: 0, t: 0, flash: 0, dead: false, onGround: false, timer: 0,
  };
  const pcx = g.p.x + g.p.w / 2;
  e.face = pcx < cx ? -1 : 1;
  e.by = e.y;
  if (s.type === 'crab') e.vx = 0.5 * e.face;
  if (s.type === 'fish') e.vx = 1.1 * e.face;
  if (s.type === 'anemone') e.timer = 70;
  if (s.type === 'puffer') { e.st = 'idle'; e.timer = 30; }
  return e;
}

export function updateFoe(e, g) {
  e.t++;
  if (e.flash) e.flash--;
  const p = g.p, lv = g.lv;
  const pcx = p.x + p.w / 2, pcy = p.y + p.h / 2, cx = e.x + e.w / 2, cy = e.y + e.h / 2;
  switch (e.type) {
    case 'crab': {
      e.vy = Math.min(e.vy + 0.25, 5);
      const r = moveBody(lv, e, e.vx, e.vy);
      if (r.wall) e.vx = -e.vx;
      else if (e.onGround) {
        const fx = e.vx > 0 ? e.x + e.w + 1 : e.x - 1;
        if (!lv.standable(Math.floor(fx / T), Math.floor((e.y + e.h + 2) / T))) e.vx = -e.vx;
      }
      // Scuttle a little faster when Pip is close and on the same level.
      const near = Math.abs(pcx - cx) < 70 && Math.abs(pcy - cy) < 24;
      e.vx = Math.sign(e.vx) * (near ? 0.8 : 0.5);
      e.face = Math.sign(e.vx);
      break;
    }
    case 'jelly':
      e.y = e.by + Math.sin(e.t * 0.045) * 12;
      e.x += Math.max(-1, Math.min(1, (pcx - cx) / 40)) * 0.25;
      break;
    case 'fish':
      e.x += e.vx;
      e.y = e.by + Math.sin(e.t * 0.09) * 5;
      e.face = Math.sign(e.vx);
      break;
    case 'puffer': {
      e.face = pcx < cx ? -1 : 1;
      if (e.st === 'idle') {
        e.y = e.by + Math.sin(e.t * 0.06) * 3;
        if (e.timer > 0) e.timer--;
        else if (Math.abs(pcx - cx) < 90 && Math.abs(pcy - cy) < 70) {
          e.st = 'puff'; e.timer = 110; resize(e, 18); g.ev('puff');
        }
      } else {
        const dx = pcx - cx, dy = pcy - cy, d = Math.hypot(dx, dy) || 1;
        e.x += (dx / d) * 0.45; e.y += (dy / d) * 0.45;
        if (--e.timer <= 0) { e.st = 'idle'; e.timer = 90; resize(e, 12); e.by = e.y; }
      }
      break;
    }
    case 'anemone': {
      e.face = pcx < cx ? -1 : 1;
      if (--e.timer <= 0) {
        e.timer = 130;
        if (Math.abs(pcx - cx) < 200) {
          for (const k of [-1, 0, 1]) {
            g.eshots.push({ kind: 'bubble', x: cx - 3, y: e.y - 4, w: 6, h: 6, vx: k * 0.7 + e.face * 0.25, vy: -2.3, grav: 0.05, t: 0, dmg: 2 });
          }
          g.ev('ebubble');
        }
      }
      e.open = e.timer < 26 || e.timer > 118;
      break;
    }
  }
}

function resize(e, s) {
  const cx = e.x + e.w / 2, cy = e.y + e.h / 2;
  e.w = e.h = s; e.x = cx - s / 2; e.y = cy - s / 2;
}
