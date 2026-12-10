// The game state and its fixed 60 fps step. No drawing and no DOM here, so another renderer can be added later.
// Sounds and screen messages leave through this.events, which main.js reads after each step.
import { W, H, T, ROOM_H, PHYS, PLAYER, DIFFS, WEAPONS } from './config.js';
import { Level, moveBody, overlap } from './level.js';
import { newPlayer, updatePlayer, hurtPlayer, hurtBox } from './player.js';
import { FOES, spawnFoe, updateFoe } from './enemies.js';
import { Boss } from './boss.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export class Game {
  constructor() {
    this.events = [];
    this.mode = 'idle';
    this.frame = 0;
    this.shake = 0;
    this.parts = [];
  }
  ev(name, extra) { this.events.push(Object.assign({ name }, extra)); }
  weapon() { return WEAPONS[this.owned[this.wi]]; }

  start(def, opts) {
    this.def = def;
    this.diff = DIFFS[opts.diff] || DIFFS.easy;
    this.owned = opts.owned.slice();
    this.wi = 0;
    this.energy = {};
    for (const id of this.owned) this.energy[id] = PLAYER.maxEnergy;
    this.lv = new Level(def);
    const at = (e, dy) => ({ x: e.tx * T + T / 2, y: (e.ty + 1) * T - (dy || 0) });
    this.checks = def.ents.filter(e => e.type === 'check').map(e => ({ ...at(e), on: false }));
    this.items = def.ents.filter(e => ['pearl', 'hp', 'bighp'].includes(e.type)).map(e => {
      const s = e.type === 'bighp' ? 10 : 8, c = at(e);
      return { type: e.type, x: c.x - s / 2, y: e.type === 'pearl' ? e.ty * T + 4 : c.y - s, w: s, h: s, got: false, fixed: true };
    });
    this.pearlTotal = this.items.filter(i => i.type === 'pearl').length;
    this.pearls = 0;
    this.plats = def.ents.filter(e => e.type === 'plat').map(e => ({
      x: e.tx * T, y: e.ty * T, w: 32, h: 6, x0: e.tx * T, x1: (e.tx + e.range) * T, vx: 0.6, dx: 0,
    }));
    this.spawns = def.ents.filter(e => FOES[e.type]).map(e => ({ ...e, x: e.tx * T + T / 2, y: e.ty * T + T / 2, active: null, armed: true }));
    this.check = this.checks[0];
    this.check.on = true;
    this.bossDone = false;
    this.respawn();
    this.ev('music', { song: 'stage' });
    this.ev('start');
  }

  respawn() {
    const c = this.check;
    this.p = newPlayer(c.x, c.y);
    this.foes = []; this.shots = []; this.eshots = []; this.parts = [];
    this.items = this.items.filter(i => i.fixed);
    for (const s of this.spawns) { s.active = null; s.armed = true; }
    this.boss = null; this.bossStarted = false; this.lock = null;
    this.lv.doorOpen = false; this.doorAnim = 0;
    for (const w of Object.keys(this.energy)) this.energy[w] = Math.max(this.energy[w], PLAYER.maxEnergy / 2);
    this.mode = 'play';
    this.updateCamera(true);
  }

  die() {
    this.mode = 'dying';
    this.dieT = 0;
    const p = this.p;
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      this.parts.push({ type: 'bubble', x: p.x + p.w / 2, y: p.y + p.h / 2, vx: Math.cos(a) * 1.6, vy: Math.sin(a) * 1.6, life: 90, max: 90, size: 3 });
    }
    this.ev('die');
    this.ev('music', { song: null });
  }

  swap() {
    if (this.owned.length < 2) return;
    this.wi = (this.wi + 1) % this.owned.length;
    this.ev('swap', { weapon: this.weapon() });
  }

  update(inp) {
    this.frame++;
    if (this.shake > 0) this.shake--;
    switch (this.mode) {
      case 'play': this.stepPlay(inp); break;
      case 'door': this.stepDoor(); break;
      case 'intro': this.stepIntro(); break;
      case 'dying':
        if (++this.dieT === 120) { this.respawn(); this.ev('music', { song: 'stage' }); this.ev('respawn'); }
        break;
      case 'win': this.stepWin(); break;
    }
    this.stepParts();
  }

  stepPlay(inp) {
    if (inp.swapPressed) this.swap();
    for (const pl of this.plats) {
      const ox = pl.x;
      pl.x += pl.vx;
      if (pl.x <= pl.x0 || pl.x >= pl.x1) { pl.x = clamp(pl.x, pl.x0, pl.x1); pl.vx = -pl.vx; }
      pl.dx = pl.x - ox;
    }
    updatePlayer(this, inp);
    if (this.mode !== 'play') return;
    this.stepShots();
    this.stepSpawns();
    for (const e of this.foes) updateFoe(e, this);
    if (this.boss) this.boss.update(this);
    this.stepEShots();
    this.collide();
    this.stepItems();
    this.foes = this.foes.filter(e => !e.dead);
    this.updateCamera();
    this.touchChecks();
    this.touchDoor();
  }

  stepShots() {
    const lv = this.lv, p = this.p;
    for (const s of this.shots) {
      s.t++;
      if (s.kind === 'bubble') {
        s.x += s.vx; s.y += s.vy;
        if (s.deflected) s.vy += 0.2;
        if (!s.deflected && lv.solid(Math.floor((s.x + 3) / T), Math.floor((s.y + 3) / T))) { s.dead = true; this.burst(s.x + 3, s.y + 3, 'spark', 3); }
      } else if (s.kind === 'shell') {
        if (s.t < 26) s.x += s.vx * (1 - s.t / 30);
        else {
          const dx = p.x + p.w / 2 - (s.x + 6), dy = p.y + 10 - (s.y + 6), d = Math.hypot(dx, dy) || 1;
          const sp = Math.min(4.2, (s.t - 26) * 0.25);
          s.x += (dx / d) * sp; s.y += (dy / d) * sp;
          if (d < 10 || s.t > 240) s.dead = true;
        }
      }
      if (s.x < this.camX - 24 || s.x > this.camX + W + 24 || s.y < this.camY - 24 || s.y > this.camY + H + 24) s.dead = true;
    }
    this.shots = this.shots.filter(s => !s.dead);
  }

  stepEShots() {
    const lv = this.lv;
    for (const s of this.eshots) {
      s.t++;
      if (s.kind === 'claw') {
        s.spin += 0.3;
        const b = s.boss;
        if (s.t < 36) s.x += s.vx * (1 - s.t / 40);
        else {
          const dx = b.x + b.w / 2 - (s.x + 6), dy = b.y + 10 - (s.y + 5), d = Math.hypot(dx, dy) || 1;
          const sp = Math.min(3.6, (s.t - 36) * 0.2);
          s.x += (dx / d) * sp; s.y += (dy / d) * sp;
          if (d < 12 || b.st === 'down') s.dead = true;
        }
      } else {
        s.vy += s.grav || 0;
        s.x += s.vx; s.y += s.vy;
        if (lv.solid(Math.floor((s.x + 3) / T), Math.floor((s.y + 3) / T)) || s.t > 300) { s.dead = true; this.burst(s.x + 3, s.y + 3, 'bubble', 2); }
      }
    }
    this.eshots = this.eshots.filter(s => !s.dead);
  }

  // Critters appear when their spot scrolls into view and come back after it scrolls away and returns.
  stepSpawns() {
    if (this.lock != null) return;
    const vx0 = this.camX - 20, vx1 = this.camX + W + 20, vy0 = this.camY - 8, vy1 = this.camY + H + 8;
    for (const s of this.spawns) {
      const inView = s.x >= vx0 && s.x <= vx1 && s.y >= vy0 && s.y <= vy1;
      const far = s.x < vx0 - 24 || s.x > vx1 + 24 || s.y < vy0 || s.y > vy1;
      if (inView && s.armed && !s.active) {
        s.active = spawnFoe(s, this);
        this.foes.push(s.active);
        s.armed = false;
      } else if (far && !s.active) s.armed = true;
    }
    for (const e of this.foes) {
      if (e.x + e.w < this.camX - 64 || e.x > this.camX + W + 64 || e.y > this.camY + H + 48 || e.y + e.h < this.camY - 48) {
        e.dead = true; e.spawn.active = null;
      }
    }
  }

  collide() {
    const p = this.p, hb = hurtBox(p), b = this.boss;
    for (const s of this.shots) {
      if (s.deflected) continue;
      for (const e of this.foes) {
        if (e.dead || !overlap(s, e)) continue;
        if (s.pierce) {
          if (e.lastShell === s && this.frame - e.hitAt < 14) continue;
          e.lastShell = s; e.hitAt = this.frame;
        }
        this.hitFoe(e, s.kind === 'shell' ? 2 : 1);
        if (!s.pierce) { s.dead = true; break; }
      }
      if (s.dead || !b || b.st === 'down' || !overlap(s, b)) continue;
      if (b.armored()) {
        s.deflected = true; s.vx = -s.vx * 0.7; s.vy = -2.2;
        if (s.kind === 'shell') s.t = Math.max(s.t, 26);
        this.ev('tink');
      } else if (b.inv > 0) {
        if (!s.pierce) s.dead = true;
      } else {
        b.hp = Math.max(0, b.hp - this.diff.bossHit);
        b.inv = 14; b.flash = 10;
        if (!s.pierce) s.dead = true;
        this.burst(s.x + s.w / 2, s.y + s.h / 2, 'spark', 4);
        this.ev('bosshit');
        if (b.hp <= 0) this.bossDown();
      }
    }
    this.shots = this.shots.filter(s => !s.dead);
    if (this.mode !== 'play') return;
    for (const e of this.foes) if (!e.dead && overlap(hb, e)) hurtPlayer(this, e.dmg);
    for (const s of this.eshots) {
      if (overlap(hb, s)) { hurtPlayer(this, s.dmg); if (s.kind !== 'claw') { s.dead = true; this.burst(s.x + 3, s.y + 3, 'bubble', 3); } }
    }
    if (b && b.st !== 'down' && overlap(hb, { x: b.x + 2, y: b.y + 2, w: b.w - 4, h: b.h - 2 })) hurtPlayer(this, 4);
  }

  hitFoe(e, dmg) {
    e.hp -= dmg;
    e.flash = 6;
    if (e.hp > 0) { this.ev('hit'); return; }
    e.dead = true;
    e.spawn.active = null;
    const cx = e.x + e.w / 2, cy = e.y + e.h / 2;
    this.burst(cx, cy, 'spark', 8);
    this.burst(cx, cy, 'goo', 5);
    this.parts.push({ type: 'freed', kind: e.type, x: cx, y: cy, vx: 0, vy: -0.5, life: 70, max: 70, face: e.face });
    this.ev('pop');
    if (Math.random() < this.diff.dropChance) {
      const shellLow = this.owned.includes('shell') && this.energy.shell < PLAYER.maxEnergy;
      const r = Math.random();
      const type = shellLow && r < 0.3 ? 'energy' : r > 0.86 ? 'bighp' : 'hp';
      const s = type === 'bighp' ? 10 : 8;
      this.items.push({ type, x: cx - s / 2, y: cy - s / 2, w: s, h: s, vy: -2, life: 480, fixed: false, got: false });
    }
  }

  stepItems() {
    const p = this.p;
    for (const it of this.items) {
      if (it.got) continue;
      if (!it.fixed) {
        it.vy = Math.min((it.vy || 0) + 0.15, 4);
        moveBody(this.lv, it, 0, it.vy);
        if (--it.life <= 0 || it.y > this.lv.h * T) { it.got = true; continue; }
      }
      if (!overlap(p, it)) continue;
      it.got = true;
      if (it.type === 'pearl') { this.pearls++; this.ev('pearl', { count: this.pearls }); }
      else if (it.type === 'energy') { this.energy.shell = Math.min(PLAYER.maxEnergy, this.energy.shell + 8); this.ev('energy'); }
      else { p.hp = Math.min(PLAYER.maxHp, p.hp + (it.type === 'bighp' ? 16 : 6)); this.ev('heal'); }
      this.burst(it.x + it.w / 2, it.y + it.h / 2, 'spark', 5);
    }
    this.items = this.items.filter(i => i.fixed || !i.got);
  }

  touchChecks() {
    const p = this.p, px = p.x + p.w / 2, py = p.y + p.h;
    for (const c of this.checks) {
      if (c.on || Math.abs(px - c.x) > 10 || Math.abs(py - c.y) > 20) continue;
      for (const o of this.checks) o.on = false;
      c.on = true;
      this.check = c;
      this.burst(c.x, c.y - 18, 'spark', 10);
      this.ev('check');
    }
  }

  touchDoor() {
    const d = this.def.door, p = this.p;
    if (this.bossStarted || this.bossDone || !d) return;
    if (p.x + p.w >= d.tx * T - 0.5 && p.y + p.h > d.ty0 * T && p.state !== 'ladder') {
      this.mode = 'door'; this.doorPhase = 'open'; this.doorAnim = 0;
      this.shots = []; this.eshots = [];
      this.ev('door');
      this.ev('music', { song: null });
    }
  }

  stepDoor() {
    const d = this.def.door, p = this.p, lv = this.lv;
    p.vy = Math.min(p.vy + PHYS.grav, PHYS.maxFall);
    if (this.doorPhase === 'open') {
      moveBody(lv, p, 0, p.vy); p.runT = 0;
      this.doorAnim = Math.min(1, this.doorAnim + 1 / 22);
      if (this.doorAnim >= 1) { lv.doorOpen = true; this.doorPhase = 'walk'; this.lock = this.def.arenaCam; this.bossStarted = true; }
    } else if (this.doorPhase === 'walk') {
      p.face = 1; p.vx = 1;
      moveBody(lv, p, 1, p.vy); p.runT++; p.state = 'ground';
      if (p.x >= (d.tx + 1) * T + 14) { this.doorPhase = 'close'; p.vx = 0; p.runT = 0; this.ev('door'); }
    } else {
      moveBody(lv, p, 0, p.vy);
      this.doorAnim = Math.max(0, this.doorAnim - 1 / 22);
      if (this.doorAnim <= 0) lv.doorOpen = false;
      if (this.doorAnim <= 0 && Math.abs(this.camX - this.lock) < 1) this.startBoss();
    }
    this.updateCamera();
  }

  startBoss() {
    this.boss = new Boss(this, this.def.bossAt, 28);
    this.bossFill = 0;
    this.mode = 'intro';
    this.ev('music', { song: 'boss' });
    this.ev('bossname', { who: this.boss.name });
  }

  stepIntro() {
    const p = this.p;
    p.vy = Math.min(p.vy + PHYS.grav, PHYS.maxFall);
    moveBody(this.lv, p, 0, p.vy);
    p.vx = 0; p.runT = 0;
    if (p.invuln > 0) p.invuln--;
    this.boss.update(this);
    if (this.boss.st === 'idle' && this.frame % 2 === 0) {
      this.bossFill++;
      if (this.bossFill % 2 === 0) this.ev('fill');
      if (this.bossFill >= this.boss.maxHp) { this.mode = 'play'; this.ev('fight'); }
    }
  }

  bossDown() {
    this.mode = 'win';
    this.winT = 0;
    this.boss.set('down');
    this.boss.flash = 0;
    this.shots = []; this.eshots = [];
    this.bossDone = true;
    this.ev('bossdown');
    this.ev('music', { song: null });
  }

  stepWin() {
    const p = this.p;
    p.vy = Math.min(p.vy + PHYS.grav, PHYS.maxFall);
    moveBody(this.lv, p, 0, p.vy);
    p.vx = 0; p.runT = 0; p.shootT = 0;
    if (p.invuln > 0) p.invuln--;
    this.boss.update(this);
    if (++this.winT === 230) { this.mode = 'done'; this.ev('clear', { pearls: this.pearls, total: this.pearlTotal }); }
  }

  updateCamera(snap) {
    const p = this.p, lv = this.lv;
    let maxX = lv.w * T - W;
    if (!this.bossStarted && this.def.door) maxX = Math.min(maxX, (this.def.door.tx + 1) * T - W);
    const tx = this.lock != null ? this.lock : clamp(p.x + p.w / 2 - W / 2, 0, maxX);
    const ty = clamp(Math.floor((p.y + p.h / 2) / ROOM_H) * ROOM_H, 0, lv.h * T - H);
    if (snap) { this.camX = tx; this.camY = ty; return; }
    this.camX = this.lock != null ? this.camX + clamp(tx - this.camX, -3, 3) : tx;
    this.camY += clamp(ty - this.camY, -8, 8);
  }

  burst(x, y, type, n) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, s = 0.4 + Math.random() * (type === 'dust' ? 1 : 1.6);
      const life = 24 + Math.random() * 24;
      this.parts.push({
        type, x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - (type === 'goo' ? 1.2 : 0),
        life, max: life, size: type === 'bubble' ? 1 + Math.floor(Math.random() * 3) : 1,
      });
    }
  }

  stepParts() {
    for (const q of this.parts) {
      q.life--;
      q.x += q.vx; q.y += q.vy;
      if (q.type === 'goo') q.vy += 0.12;
      else if (q.type === 'bubble') { q.vx *= 0.96; q.vy = q.vy * 0.96 - 0.03; }
      else if (q.type === 'freed') q.x += Math.sin(q.life * 0.2) * 0.4;
      else { q.vx *= 0.92; q.vy *= 0.92; }
    }
    this.parts = this.parts.filter(q => q.life > 0);
  }
}
