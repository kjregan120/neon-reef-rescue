// Pinchwell, the gunked-up hermit crab guarding the Glowing Grotto.
// Moves: hop at Pip, throw a claw that comes back, roll in its shell (shots bounce off), spray bubbles, walk.
import { T } from './config.js';
import { moveBody } from './level.js';

export class Boss {
  constructor(g, at, hp) {
    this.name = 'Pinchwell';
    this.w = 32; this.h = 26;
    this.x = at.tx * T + T / 2 - this.w / 2;
    this.y = g.camY + T + 2;   // just under the arena ceiling, then it drops in
    this.vx = 0; this.vy = 0; this.face = -1;
    this.hp = hp; this.maxHp = hp;
    this.st = 'drop'; this.t = 0; this.anim = 0;
    this.flash = 0; this.inv = 0; this.clean = 0; this.angle = 0;
    this.last = ''; this.claw = null; this.bounces = 0; this.onGround = false;
  }
  set(st) { this.st = st; this.t = 0; }
  // Tucked in its shell: shots bounce off.
  armored() { return (this.st === 'roll' && this.t >= 14) || (this.st === 'unroll' && this.t < 10); }
  tucked() { return (this.st === 'roll' && this.t >= 10) || (this.st === 'unroll' && this.t < 14); }

  update(g) {
    this.t++; this.anim++;
    if (this.flash) this.flash--;
    if (this.inv) this.inv--;
    const p = g.p, cx = this.x + this.w / 2, pcx = p.x + p.w / 2;
    const fall = () => { this.vy = Math.min(this.vy + 0.28, 6); return moveBody(g.lv, this, this.vx, this.vy); };
    const lookAtPip = () => { this.face = pcx < cx ? -1 : 1; };

    switch (this.st) {
      case 'drop':
        this.vx = 0; fall();
        if (this.onGround) { g.shake = 12; g.ev('thud'); g.burst(cx, this.y + this.h, 'dust', 10); this.set('pose'); }
        break;
      case 'pose':
        this.vx = 0; fall(); lookAtPip();
        if (this.t > 50) this.set('idle');
        break;
      case 'idle':
        this.vx = 0; fall(); lookAtPip();
        if (g.mode === 'play' && this.t > 34 * g.diff.bossPause) this.pick(g);
        break;
      case 'walk': {
        this.vx = this.face * 0.9;
        const r = fall();
        if (r.wall || this.t > 50 || Math.abs(pcx - cx) < 24) this.set('idle');
        break;
      }
      case 'hop':
        if (this.t === 1) {
          lookAtPip();
          this.vy = -5.4;
          this.vx = Math.max(-2.2, Math.min(2.2, (pcx - cx) / 48));
          g.ev('bjump');
        }
        if (fall().wall) this.vx = 0;
        if (this.t > 2 && this.onGround) {
          this.vx = 0; g.shake = 8; g.ev('thud'); g.burst(cx, this.y + this.h, 'dust', 8); this.set('idle');
        }
        break;
      case 'throw':
        this.vx = 0; fall();
        if (this.t === 22) {
          this.claw = { kind: 'claw', x: cx + this.face * 16 - 6, y: this.y + 8, w: 12, h: 10, vx: this.face * 3.2, t: 0, dmg: 3, boss: this, spin: 0 };
          g.eshots.push(this.claw);
          g.ev('throw');
        }
        if (this.t > 22 && (!this.claw || this.claw.dead)) { this.claw = null; this.set('idle'); }
        break;
      case 'roll':
        if (this.t < 30) { this.vx = 0; fall(); }
        else {
          if (this.t === 30) { lookAtPip(); this.vx = this.face * g.diff.bossRoll; this.bounces = 0; g.ev('roll'); }
          const r = fall();
          this.angle += this.vx * 0.13;
          if (r.wall) {
            this.vx = -this.vx; this.bounces++; g.shake = 6; g.ev('thud');
            if (this.bounces >= 2) { this.vx = 0; this.set('unroll'); }
          }
        }
        break;
      case 'unroll':
        this.vx = 0; fall();
        if (this.t > 26) this.set('idle');
        break;
      case 'spray':
        this.vx = 0; fall();
        if (this.t === 18 || this.t === 40) {
          for (const k of [-1, 0, 1]) {
            g.eshots.push({ kind: 'bubble', x: cx - 3, y: this.y, w: 6, h: 6, vx: this.face * (1.3 + k * 0.55), vy: -3 + k * 0.3, grav: 0.08, t: 0, dmg: 2 });
          }
          g.ev('ebubble');
        }
        if (this.t > 58) this.set('idle');
        break;
      case 'down':
        // Getting cleaned: gunk flies off, colours come back, then a happy hop.
        this.vx = 0; fall();
        this.clean = Math.min(1, this.t / 130);
        if (this.t < 130 && this.t % 5 === 0) g.burst(cx + (Math.random() - 0.5) * 30, this.y + Math.random() * 20, 'goo', 3);
        if (this.t % 9 === 0 && this.t < 150) g.burst(cx + (Math.random() - 0.5) * 36, this.y + Math.random() * 24, 'spark', 2);
        if (this.t === 150 || this.t === 185) { this.vy = -3.4; g.ev('bjump'); }
        break;
    }
  }

  pick(g) {
    const opts = [['hop', 3], ['throw', 3], ['roll', 2], ['spray', 2], ['walk', 1]].filter(([n]) => n !== this.last);
    let r = Math.random() * opts.reduce((s, o) => s + o[1], 0);
    let pick = opts[0][0];
    for (const [n, w] of opts) { if ((r -= w) < 0) { pick = n; break; } }
    this.last = pick;
    this.set(pick);
  }
}
