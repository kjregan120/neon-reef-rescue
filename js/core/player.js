// Pip: running, jumping, climbing kelp, shooting, getting hurt and falling into pits.
import { T, PHYS, PLAYER } from './config.js';
import { moveBody } from './level.js';

export function newPlayer(cx, bottom) {
  const x = cx - PLAYER.w / 2, y = bottom - PLAYER.h;
  return {
    x, y, w: PLAYER.w, h: PLAYER.h, vx: 0, vy: 0, face: 1, state: 'air', onGround: false,
    hp: PLAYER.maxHp, invuln: 60, hurt: 0, cool: 0, shootT: 0, coyote: 0, jbuf: 0, jumping: false,
    plat: null, safe: { x, y }, t: 0, climb: 0, runT: 0, landT: 0,
  };
}

export function hurtBox(p) { return { x: p.x + 1, y: p.y + 3, w: p.w - 2, h: p.h - 4 }; }

export function hurtPlayer(g, amount) {
  const p = g.p;
  if (p.invuln > 0 || g.mode !== 'play') return;
  p.hp = Math.max(0, p.hp - Math.max(1, Math.round(amount * g.diff.dmg)));
  g.ev('hurt');
  if (p.hp <= 0) { g.die(); return; }
  p.hurt = PLAYER.hurtT;
  p.invuln = PLAYER.invulnT;
  p.vy = p.state === 'ladder' ? 0 : -1.2;
  p.jumping = false;
  p.state = 'air';
  p.plat = null;
}

export function updatePlayer(g, inp) {
  const p = g.p, lv = g.lv;
  p.t++;
  if (p.invuln > 0) p.invuln--;
  if (p.cool > 0) p.cool--;
  if (p.shootT > 0) p.shootT--;
  if (p.landT > 0) p.landT--;
  const wasGround = p.onGround;

  if (p.hurt > 0) {
    p.hurt--;
    p.vy = Math.min(p.vy + PHYS.grav, PHYS.maxFall);
    step(g, p, -p.face * 0.6);
  } else if (p.state === 'ladder') {
    climb(g, p, inp);
  } else {
    const dir = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
    if (dir) p.face = dir;
    p.vx = dir * PHYS.run;
    if (inp.jumpPressed) p.jbuf = PHYS.buffer; else if (p.jbuf > 0) p.jbuf--;
    if (p.onGround) p.coyote = PHYS.coyote; else if (p.coyote > 0) p.coyote--;
    if (p.jbuf > 0 && p.coyote > 0) {
      p.vy = PHYS.jumpV; p.jbuf = 0; p.coyote = 0; p.jumping = true; p.plat = null;
      g.ev('jump');
    }
    if (p.jumping && !inp.jump && p.vy < PHYS.jumpCut) p.vy = PHYS.jumpCut;
    if (p.vy >= 0) p.jumping = false;
    p.vy = Math.min(p.vy + PHYS.grav, PHYS.maxFall);
    if (!tryLadder(g, p, inp)) {
      step(g, p, p.vx);
      if (p.onGround && !wasGround) { p.landT = 6; g.ev('land'); }
    }
  }
  if (p.state !== 'ladder') p.state = p.onGround ? 'ground' : 'air';
  p.runT = p.state === 'ground' && p.vx !== 0 && p.hurt <= 0 ? p.runT + 1 : 0;

  shoot(g, p, inp);

  // Remember the last firm footing, so a fall into a pit puts Pip back there.
  const hz = touchHazard(lv, p);
  if (p.onGround && !p.plat && p.hurt <= 0 && !hz) {
    const ty = Math.floor((p.y + p.h + 1) / T);
    if (lv.standable(Math.floor((p.x - 2) / T), ty) && lv.standable(Math.floor((p.x + p.w + 2) / T), ty)) p.safe = { x: p.x, y: p.y };
  }
  if (hz) hurtPlayer(g, 4);
  if (p.y > lv.h * T + 8 && g.mode === 'play') {
    p.x = p.safe.x; p.y = p.safe.y; p.vx = 0; p.vy = 0; p.hurt = 0; p.state = 'ground'; p.plat = null;
    p.hp = Math.max(0, p.hp - g.diff.pitDmg);
    g.ev('pit');
    g.burst(p.x + p.w / 2, p.y + p.h / 2, 'bubble', 10);
    if (p.hp <= 0) g.die(); else p.invuln = PLAYER.invulnT;
  }
}

// Moves Pip horizontally by dx with gravity, riding and landing on moving rafts.
function step(g, p, dx) {
  if (p.plat) moveBody(g.lv, p, p.plat.dx, 0);
  const prevBottom = p.y + p.h;
  const r = moveBody(g.lv, p, dx, p.vy);
  if (r.ceil) p.jumping = false;
  p.plat = null;
  if (!p.onGround && p.vy >= 0) {
    for (const pl of g.plats) {
      if (p.x + p.w > pl.x && p.x < pl.x + pl.w && prevBottom <= pl.y + 0.5 && p.y + p.h >= pl.y) {
        p.y = pl.y - p.h; p.vy = 0; p.onGround = true; p.plat = pl; break;
      }
    }
  }
}

function tryLadder(g, p, inp) {
  const lv = g.lv, tx = Math.floor((p.x + p.w / 2) / T);
  if (inp.up) {
    const mid = Math.floor((p.y + p.h / 2) / T), feet = Math.floor((p.y + p.h - 1) / T);
    if (lv.ladder(tx, mid) || lv.ladder(tx, feet)) { grab(p, tx); return true; }
  }
  if (inp.down && p.onGround) {
    if (lv.ladderTop(tx, Math.floor((p.y + p.h + 1) / T))) { grab(p, tx); p.y += 6; return true; }
  }
  return false;
}

function grab(p, tx) {
  p.state = 'ladder'; p.x = tx * T + T / 2 - p.w / 2;
  p.vx = 0; p.vy = 0; p.jumping = false; p.plat = null; p.onGround = false;
}

function climb(g, p, inp) {
  const lv = g.lv, tx = Math.floor((p.x + p.w / 2) / T);
  if (inp.left) p.face = -1; else if (inp.right) p.face = 1;
  if (inp.jumpPressed) { p.state = 'air'; p.vy = 0; return; }
  const dir = (inp.down ? 1 : 0) - (inp.up ? 1 : 0);
  const dy = dir * PHYS.ladder;   // climbing still works while Shoot is held
  p.vx = 0;
  if (dy) p.climb += Math.abs(dy);
  if (dy < 0) {
    p.y += dy;
    const feet = Math.floor((p.y + p.h - 1) / T);
    if (!lv.ladder(tx, feet)) { p.y = (feet + 1) * T - p.h; p.state = 'ground'; p.onGround = true; p.vy = 0; }
  } else if (dy > 0) {
    moveBody(lv, p, 0, dy, true);
    if (p.onGround) { p.state = 'ground'; return; }
    const mid = Math.floor((p.y + p.h / 2) / T), feet = Math.floor((p.y + p.h - 1) / T);
    if (!lv.ladder(tx, mid) && !lv.ladder(tx, feet)) p.state = 'air';
  }
}

function shoot(g, p, inp) {
  const w = g.weapon();
  const want = (inp.shootPressed && p.cool <= 3) || (inp.shoot && p.cool <= 0);
  if (!want || p.hurt > 0) return;
  const fx = p.x + p.w / 2 + p.face * 9, fy = p.y + 12;
  if (w.id === 'bubble') {
    if (g.shots.filter(s => s.kind === 'bubble').length >= PLAYER.maxShots) return;
    g.shots.push({ kind: 'bubble', x: fx - 3, y: fy - 3, w: 6, h: 6, vx: p.face * PLAYER.shotSpeed, vy: 0, t: 0 });
    g.ev('shoot');
  } else {
    if (g.shots.some(s => s.kind === 'shell')) return;
    if (g.energy[w.id] < w.cost) { if (inp.shootPressed) g.ev('empty'); return; }
    g.energy[w.id] -= w.cost;
    g.shots.push({ kind: 'shell', x: fx - 6, y: fy - 6, w: 12, h: 12, vx: p.face * 3.6, vy: 0, t: 0, pierce: true });
    g.ev('shell');
  }
  p.cool = PLAYER.shotCool;
  p.shootT = 18;
}

function touchHazard(lv, p) {
  const x0 = Math.floor((p.x + 2) / T), x1 = Math.floor((p.x + p.w - 3) / T);
  const y0 = Math.floor((p.y + 4) / T), y1 = Math.floor((p.y + p.h - 1) / T);
  for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) if (lv.hazard(tx, ty)) return true;
  return false;
}
