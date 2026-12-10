// Draws a Game onto a 320x192 canvas: background, reef tiles, critters, Pip, effects and the health bars.
import { W, H, T, PLAYER, WEAPONS } from '../core/config.js';
import { rng } from '../core/rng.js';
import { OUT, canvas, disc, ellipse, rect, buildPlayerSprites, buildFoeSprites, buildBossPainter, heart, ring } from './art.js';

export class Renderer {
  constructor(cv) {
    cv.width = W; cv.height = H;
    this.c = cv.getContext('2d');
    this.c.imageSmoothingEnabled = false;
    this.pl = buildPlayerSprites();
    this.fo = buildFoeSprites();
    this.bossPaint = buildBossPainter();
    this.bg = buildBackground();
    const R = rng(3);
    this.amb = Array.from({ length: 28 }, () => ({ x: R() * W, y: R() * H, r: R() < 0.3 ? 2 : 1, s: 0.15 + R() * 0.4, k: 0.3 + R() * 0.6 }));
    this.dots = Array.from({ length: 40 }, () => ({ x: R() * 640, y: R() * H, p: R() * 6, c: ['#ff7ce0', '#5dfcff', '#ffe14d', '#9dff6a'][Math.floor(R() * 4)] }));
    this.tiles = null;
  }

  setLevel(lv) { this.tiles = buildTiles(lv); }

  drawIdle(frame) {
    this.drawBg(frame * 0.6, 0, frame);
  }

  draw(g) {
    const c = this.c;
    const sh = g.shake > 0 ? (g.frame % 4 < 2 ? 2 : -2) * Math.min(1, g.shake / 6) : 0;
    const ox = Math.round(g.camX + sh), oy = Math.round(g.camY);
    this.drawBg(ox, oy, g.frame);
    c.drawImage(this.tiles, ox, oy, W, H, 0, 0, W, H);
    this.drawDoor(g, ox, oy);
    for (const pl of g.plats) this.drawRaft(pl, ox, oy, g.frame);
    for (const ck of g.checks) this.drawCheck(ck, ox, oy, g.frame);
    for (const it of g.items) if (!it.got) this.drawItem(it, ox, oy, g.frame);
    for (const e of g.foes) this.drawFoe(e, ox, oy);
    if (g.boss) this.drawBoss(g, ox, oy);
    this.drawPlayer(g, ox, oy);
    for (const s of g.shots) this.drawShot(s, ox, oy, g.frame);
    for (const s of g.eshots) this.drawEShot(s, ox, oy, g.frame);
    this.drawParts(g, ox, oy);
    this.drawHud(g);
    if (g.mode === 'dying' && g.dieT > 70) {
      c.globalAlpha = Math.min(1, (g.dieT - 70) / 40);
      rect(c, 0, 0, W, H, '#0b1650');
      c.globalAlpha = 1;
    }
  }

  drawBg(ox, oy, frame) {
    const c = this.c;
    c.drawImage(this.bg.grad, 0, 0);
    const lay = (img, k, y) => {
      const x = -Math.floor((ox * k) % img.width);
      c.drawImage(img, x, y); c.drawImage(img, x + img.width, y);
    };
    lay(this.bg.far, 0.15, Math.round(-oy * 0.04));
    // light rays from the surface
    c.globalAlpha = 0.07;
    c.fillStyle = '#d8fbff';
    for (let i = 0; i < 4; i++) {
      const x = ((i * 113 - ox * 0.1 + Math.sin(frame * 0.01 + i) * 10) % 420 + 420) % 420 - 50;
      c.beginPath(); c.moveTo(x, 0); c.lineTo(x + 22, 0); c.lineTo(x + 76, H); c.lineTo(x + 38, H); c.fill();
    }
    c.globalAlpha = 1;
    for (const d of this.dots) {
      const x = ((d.x - ox * 0.3) % 640 + 640) % 640;
      if (x > W) continue;
      if (Math.sin(frame * 0.05 + d.p) > 0.2) rect(c, Math.round(x), Math.round(d.y), 1, 1, d.c);
    }
    lay(this.bg.mid, 0.4, Math.round(-oy * 0.08));
    for (const b of this.amb) {
      b.y -= b.s;
      if (b.y < -4) { b.y = H + 4; b.x = Math.random() * W; }
      const x = ((b.x - ox * b.k) % W + W) % W;
      ring(c, Math.round(x + Math.sin(frame * 0.03 + b.x) * 2), Math.round(b.y), b.r, 'rgba(200,250,255,0.55)');
    }
  }

  drawDoor(g, ox, oy) {
    const d = g.def.door;
    if (!d) return;
    const c = this.c, x = d.tx * T - ox, y0 = d.ty0 * T - oy, full = (d.ty1 - d.ty0 + 1) * T;
    const h = Math.round(full * (1 - g.doorAnim));
    rect(c, x, y0 - 3, T, 3, '#ffe14d');
    if (h <= 0) return;
    rect(c, x + 1, y0, T - 2, h, '#ff4fa3');
    for (let yy = 2; yy < h; yy += 5) { rect(c, x + 1, y0 + yy, T - 2, 1, '#b8156a'); rect(c, x + 3, y0 + yy + 1, T - 6, 1, '#ffd1ea'); }
    rect(c, x, y0, 1, h, OUT); rect(c, x + T - 1, y0, 1, h, OUT);
    rect(c, x + 6, y0 + Math.min(h - 6, full / 2 - 4), 4, 6, '#ffe14d');
  }

  drawRaft(pl, ox, oy, frame) {
    const c = this.c, x = Math.round(pl.x - ox), y = Math.round(pl.y - oy);
    rect(c, x, y, pl.w, pl.h, OUT);
    rect(c, x + 1, y + 1, pl.w - 2, pl.h - 2, '#ffe14d');
    rect(c, x + 1, y + 1, pl.w - 2, 1, '#fff6b0');
    for (let i = 3; i < pl.w - 2; i += 6) rect(c, x + i, y + 2, 2, pl.h - 3, '#ff9f1c');
    if (frame % 20 < 10) rect(c, x + 6 + (frame % 40 < 20 ? 0 : 16), y + pl.h + 1, 1, 1, '#c8faff');
  }

  drawCheck(ck, ox, oy, frame) {
    const c = this.c, x = Math.round(ck.x - ox), y = Math.round(ck.y - oy);
    if (x < -20 || x > W + 20) return;
    rect(c, x - 1, y - 14, 3, 14, OUT); rect(c, x, y - 13, 1, 13, '#7a3cff');
    rect(c, x - 3, y - 2, 7, 2, OUT);
    if (ck.on) {
      const r = 6 + (Math.sin(frame * 0.1) > 0 ? 1 : 0);
      c.globalAlpha = 0.35; disc(c, x, y - 18, r + 2, '#fff3a0'); c.globalAlpha = 1;
      disc(c, x, y - 18, 4, OUT); disc(c, x, y - 18, 3, '#ffe14d'); rect(c, x - 1, y - 20, 1, 1, '#ffffff');
    } else {
      disc(c, x, y - 18, 4, OUT); disc(c, x, y - 18, 3, '#4a63c8'); rect(c, x - 1, y - 20, 1, 1, '#9fb4ff');
    }
  }

  drawItem(it, ox, oy, frame) {
    if (!it.fixed && it.life < 120 && frame % 8 < 4) return;
    const c = this.c, x = Math.round(it.x - ox), y = Math.round(it.y - oy);
    if (x < -16 || x > W + 16) return;
    if (it.type === 'pearl') {
      const by = y + Math.round(Math.sin(frame * 0.08 + it.x) * 1.5);
      c.globalAlpha = 0.3; disc(c, x + 4, by + 4, 5, '#ffd1f0'); c.globalAlpha = 1;
      disc(c, x + 4, by + 4, 3, '#c47ab0'); disc(c, x + 4, by + 4, 2, '#fff0fb'); rect(c, x + 3, by + 3, 1, 1, '#ffffff');
    } else if (it.type === 'energy') {
      disc(c, x + 4, y + 4, 4, OUT); disc(c, x + 4, y + 4, 3, '#ffa21f'); rect(c, x + 3, y + 2, 2, 4, '#fff3c4');
    } else heart(c, x, y, it.type === 'bighp');
  }

  drawFoe(e, ox, oy) {
    const c = this.c, f = Math.floor(e.t / 10) % 2;
    let spr;
    if (e.type === 'puffer') spr = e.flash ? this.fo.white.puffer[e.st === 'puff' ? 1 : 0] : this.fo.puffer[0][e.st === 'puff' ? 1 : 0][f];
    else if (e.type === 'anemone') spr = e.flash ? this.fo.white.anemone : this.fo.anemone[0][e.open ? 1 : 0][f];
    else spr = e.flash ? this.fo.white[e.type] : this.fo[e.type][0][f];
    const ground = e.type === 'crab' || e.type === 'anemone';
    const x = Math.round(e.x + e.w / 2 - spr.width / 2 - ox);
    const y = Math.round(ground ? e.y + e.h - spr.height + 1 - oy : e.y + e.h / 2 - spr.height / 2 - oy);
    flipDraw(c, spr, x, y, e.face < 0 && e.type !== 'jelly');
  }

  drawBoss(g, ox, oy) {
    const b = g.boss;
    const white = b.flash > 0 && g.frame % 4 < 2;
    const img = this.bossPaint(b, g.frame, white);
    const cx = b.x + b.w / 2, x = Math.round(cx - ox - (b.face < 0 ? 52 - 28 : 28)), y = Math.round(b.y + b.h - 42 - oy);
    flipDraw(this.c, img, x, y, b.face < 0);
  }

  drawPlayer(g, ox, oy) {
    const p = g.p;
    if (g.mode === 'dying') return;
    if (p.invuln > 0 && p.hurt <= 0 && g.mode === 'play' && (g.frame >> 2) % 2 === 0) return;
    const set = this.pl[g.weapon().id];
    const sh = p.shootT > 0;
    let key;
    if (p.hurt > 0) key = 'hurt';
    else if (p.state === 'ladder') key = sh ? 'jumpS' : 'climb';
    else if (p.state !== 'ground') key = sh ? 'jumpS' : 'jump';
    else if (p.runT > 0) key = (Math.floor(p.runT / 7) % 2 ? 'run2' : 'run1') + (sh ? 'S' : '');
    else key = sh ? 'standS' : (p.t % 200 > 192 ? 'blink' : 'stand');
    let flip = p.face < 0;
    if (p.state === 'ladder' && !sh) flip = Math.floor(p.climb / 10) % 2 === 1;
    const spr = p.hurt > 0 && g.frame % 4 < 2 ? set.white : set[key];
    const x = Math.round(p.x + p.w / 2 - (flip ? 12 : 11) - ox), y = Math.round(p.y + p.h - 22 - oy + (p.landT > 3 ? 1 : 0));
    flipDraw(this.c, spr, x, y, flip);
  }

  drawShot(s, ox, oy, frame) {
    const c = this.c, x = Math.round(s.x - ox), y = Math.round(s.y - oy);
    if (s.kind === 'bubble') {
      disc(c, x + 3, y + 3, 3, '#3dd6ff'); disc(c, x + 3, y + 3, 2, '#bff9ff'); rect(c, x + 2, y + 1, 2, 1, '#ffffff');
    } else {
      const a = s.t * 0.45;
      disc(c, x + 6, y + 6, 6, OUT); disc(c, x + 6, y + 6, 5, '#ffa21f');
      for (let k = 0; k < 3; k++) rect(c, Math.round(x + 5 + Math.cos(a + k * 2.1) * 3), Math.round(y + 5 + Math.sin(a + k * 2.1) * 3), 2, 2, '#fff3c4');
    }
  }

  drawEShot(s, ox, oy, frame) {
    const c = this.c, x = Math.round(s.x - ox), y = Math.round(s.y - oy);
    if (s.kind === 'claw') {
      const a = s.spin;
      disc(c, x + 6, y + 5, 6, OUT); disc(c, x + 6, y + 5, 5, '#ff8a3d');
      rect(c, Math.round(x + 5 + Math.cos(a) * 4), Math.round(y + 4 + Math.sin(a) * 4), 3, 3, OUT);
      rect(c, Math.round(x + 5 - Math.cos(a) * 2), Math.round(y + 4 - Math.sin(a) * 2), 2, 2, '#ffc9a0');
    } else {
      disc(c, x + 3, y + 3, 3, '#7a2fc9'); disc(c, x + 3, y + 3, 2, '#d9a3ff'); rect(c, x + 2, y + 1, 1, 1, '#ffffff');
    }
  }

  drawParts(g, ox, oy) {
    const c = this.c;
    for (const q of g.parts) {
      const x = Math.round(q.x - ox), y = Math.round(q.y - oy);
      const a = q.life / q.max;
      if (q.type === 'spark') {
        const col = ['#ffffff', '#ffe14d', '#5dfcff', '#ff7ce0'][Math.floor(q.x + q.y) & 3];
        rect(c, x, y - 1, 1, 3, col); rect(c, x - 1, y, 3, 1, col);
      } else if (q.type === 'bubble') ring(c, x, y, q.size + (a < 0.3 ? 1 : 0), 'rgba(210,250,255,0.85)');
      else if (q.type === 'goo') rect(c, x, y, 2, 2, Math.floor(q.max) % 2 ? '#3b2558' : '#9be15d');
      else if (q.type === 'dust') { c.globalAlpha = a; rect(c, x, y, 2, 2, '#c8faff'); c.globalAlpha = 1; }
      else if (q.type === 'freed') {
        const set = this.fo[q.kind];
        const spr = q.kind === 'puffer' || q.kind === 'anemone' ? set[1][0][Math.floor(q.life / 8) % 2] : set[1][Math.floor(q.life / 8) % 2];
        c.globalAlpha = Math.min(1, a * 1.6);
        flipDraw(c, spr, Math.round(x - spr.width / 2), Math.round(y - spr.height / 2), q.face < 0 && q.kind !== 'jelly');
        if (q.life % 10 < 5) rect(c, x + 6, y - 8, 1, 1, '#ffffff');
        c.globalAlpha = 1;
      }
    }
  }

  drawHud(g) {
    const c = this.c, p = g.p;
    bar(c, 8, 8, p.hp, PLAYER.maxHp, '#ffe14d', '#fff8c8');
    const w = g.weapon();
    if (w.cost) bar(c, 18, 8, g.energy[w.id], PLAYER.maxEnergy, w.bar, '#fff3d6');
    if (g.boss) bar(c, 28, 8, g.mode === 'intro' ? g.bossFill : g.boss.hp, g.boss.maxHp, '#ff5fa8', '#ffd1ea');
  }
}

function bar(c, x, y, val, max, col, hi) {
  rect(c, x, y, 8, max * 2 + 3, OUT);
  for (let i = 0; i < max; i++) {
    const yy = y + max * 2 - i * 2;
    rect(c, x + 1, yy, 6, 1, i < val ? col : '#3a2f6e');
    if (i < val) rect(c, x + 3, yy, 2, 1, hi);
  }
}

function flipDraw(c, img, x, y, flip) {
  if (!flip) { c.drawImage(img, x, y); return; }
  c.save();
  c.translate(x + img.width, y);
  c.scale(-1, 1);
  c.drawImage(img, 0, 0);
  c.restore();
}

/* ---------- Background ---------- */

function buildBackground() {
  const grad = canvas(W, H), gc = grad.getContext('2d');
  const gr = gc.createLinearGradient(0, 0, 0, H);
  gr.addColorStop(0, '#1d63d8'); gr.addColorStop(0.55, '#3a2bb0'); gr.addColorStop(1, '#2a1170');
  gc.fillStyle = gr; gc.fillRect(0, 0, W, H);

  const R = rng(11);
  const far = canvas(512, H), fc = far.getContext('2d');
  for (let i = 0; i < 10; i++) {
    const x = i * 54 + R() * 20, h = 30 + R() * 60;
    ellipse(fc, x, H, 22 + R() * 18, h, '#3346c0');
    if (R() < 0.6) {
      const bx = x + (R() - 0.5) * 20;
      for (let k = 0; k < 4; k++) rect(fc, Math.round(bx + (k - 1.5) * 7), Math.round(H - h - 10 - R() * 24), 3, 60, '#3346c0');
    }
  }
  const mid = canvas(512, H), mc = mid.getContext('2d');
  const tips = ['#ff4fd8', '#3dfcff', '#ffe14d', '#9dff6a'];
  for (let i = 0; i < 9; i++) {
    const x = Math.round(i * 58 + R() * 24), base = H - 8 - R() * 20, tall = 20 + R() * 34, col = tips[i % 4];
    // a branching coral fan
    rect(mc, x, Math.round(base - tall), 3, Math.round(tall + 30), '#4d26a6');
    for (let k = 0; k < 3; k++) {
      const by = Math.round(base - tall * (0.3 + k * 0.25)), len = 6 + Math.round(R() * 8), dir = k % 2 ? 1 : -1;
      rect(mc, dir > 0 ? x + 3 : x - len, by, len, 2, '#4d26a6');
      rect(mc, dir > 0 ? x + 3 + len - 2 : x - len, by - 6, 2, 6, '#4d26a6');
      disc(mc, dir > 0 ? x + 3 + len - 1 : x - len + 1, by - 7, 2, col);
    }
    disc(mc, x + 1, Math.round(base - tall), 2, col);
    ellipse(mc, x + 20, H, 16, 10 + R() * 8, '#4d26a6');
  }
  return { grad, far, mid };
}

/* ---------- Reef tiles, drawn once per level ---------- */

function buildTiles(lv) {
  const cv = canvas(lv.w * T, lv.h * T), c = cv.getContext('2d');
  const R = rng(5);
  const rock = (x, y) => lv.at(x, y) === '#' || (y >= lv.h);
  const depth = (tx, ty) => {
    for (let r = 1; r <= 2; r++) {
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if (!rock(tx + dx, ty + dy)) return r;
    }
    return 3;
  };
  const base = ['', '#5a2aa8', '#43208a', '#2c1566'];
  const speck = ['', '#6d3cc4', '#512a9e', '#361b78'];
  for (let ty = 0; ty < lv.h; ty++) {
    for (let tx = 0; tx < lv.w; tx++) {
      const ch = lv.at(tx, ty), x = tx * T, y = ty * T;
      if (ch === '#') {
        const d = depth(tx, ty);
        rect(c, x, y, T, T, base[d]);
        for (let i = 0; i < 5; i++) rect(c, x + Math.floor(R() * 15), y + Math.floor(R() * 15), 2, 1, speck[d]);
        if (R() < 0.3) rect(c, x + Math.floor(R() * 12), y + Math.floor(R() * 12), 3, 3, base[Math.min(3, d + 1)]);
        if (!rock(tx - 1, ty)) { rect(c, x, y, 2, T, '#8a4dff'); rect(c, x, y, 1, T, '#b98cff'); }
        if (!rock(tx + 1, ty)) { rect(c, x + T - 2, y, 2, T, '#8a4dff'); rect(c, x + T - 1, y, 1, T, '#b98cff'); }
        if (!rock(tx, ty + 1)) {
          rect(c, x, y + T - 2, T, 2, '#1e0b4a');
          if (R() < 0.4) rect(c, x + 3 + Math.floor(R() * 10), y + T, 2, 2 + Math.floor(R() * 3), '#2c1566');
        }
        if (!rock(tx, ty - 1)) {
          rect(c, x, y, T, 3, '#22e8d6');
          rect(c, x, y, T, 1, '#c6fff8');
          for (let i = 0; i < T; i++) if (R() < 0.35) rect(c, x + i, y + 3, 1, 1 + Math.floor(R() * 2), '#17b5c4');
        }
      } else if (ch === '=') {
        rect(c, x, y, T, 7, '#1b1446');
        rect(c, x, y + 1, T, 5, '#ff4fa3');
        rect(c, x, y + 1, T, 1, '#ffd1ea');
        rect(c, x, y + 5, T, 1, '#b8156a');
        for (let i = 0; i < 3; i++) rect(c, x + 2 + Math.floor(R() * 12), y + 3, 1, 1, '#ffe14d');
        if (R() < 0.6) rect(c, x + 4 + Math.floor(R() * 8), y + 7, 1, 2 + Math.floor(R() * 3), '#ff4fa3');
      } else if (ch === 'H') {
        rect(c, x + 3, y, 2, T, '#1a9e52'); rect(c, x + 11, y, 2, T, '#1a9e52');
        rect(c, x + 4, y, 1, T, '#3dff8a'); rect(c, x + 12, y, 1, T, '#3dff8a');
        for (let i = 1; i < T; i += 5) { rect(c, x + 5, y + i, 6, 2, '#b6ff5a'); rect(c, x + 5, y + i + 2, 6, 1, '#1a9e52'); }
        if (ty % 2 === 0) { rect(c, x + 1, y + 6, 2, 1, '#3dff8a'); rect(c, x + 13, y + 11, 2, 1, '#3dff8a'); }
        if (lv.ladderTop(tx, ty)) { disc(c, x + 4, y - 1, 2, '#3dff8a'); disc(c, x + 12, y - 1, 2, '#3dff8a'); }
      } else if (ch === '^') {
        for (const ux of [4, 12]) {
          const cx = x + ux, cy = y + 12;
          for (let a = 0; a < 9; a++) {
            const ang = Math.PI + (a / 8) * Math.PI;
            for (let r = 3; r <= 6; r++) rect(c, Math.round(cx + Math.cos(ang) * r), Math.round(cy + Math.sin(ang) * r), 1, 1, r === 6 ? '#ffd6ff' : '#ff4fe0');
          }
          disc(c, cx, cy, 3, '#5b1a8a'); disc(c, cx, cy + 1, 3, '#5b1a8a'); rect(c, cx - 1, cy - 2, 1, 1, '#c77dff');
        }
      }
    }
  }
  // Decorations growing on top of the rock.
  const decoCols = ['#ff5fa8', '#ffe14d', '#3dfcff', '#ff8a3d', '#9dff6a'];
  for (let ty = 1; ty < lv.h; ty++) {
    for (let tx = 0; tx < lv.w; tx++) {
      if (lv.at(tx, ty) !== '#' || lv.at(tx, ty - 1) !== '.' || lv.at(tx, ty - 2) !== '.') continue;
      if (R() > 0.42) continue;
      const x = tx * T + 2 + Math.floor(R() * 10), y = ty * T, kind = Math.floor(R() * 5), col = decoCols[Math.floor(R() * 5)];
      if (kind === 0) {
        for (let b = 0; b < 3; b++) {
          const h = 4 + Math.floor(R() * 6);
          for (let k = 0; k < h; k++) rect(c, x + b * 2 + (k % 4 < 2 ? 0 : 1), y - 1 - k, 1, 1, k > h - 2 ? '#b6ff5a' : '#3dff8a');
        }
      } else if (kind === 1) {
        rect(c, x + 2, y - 7, 2, 7, col);
        rect(c, x, y - 6, 2, 1, col); rect(c, x, y - 9, 1, 3, col);
        rect(c, x + 4, y - 4, 2, 1, col); rect(c, x + 5, y - 7, 1, 3, col);
        rect(c, x + 2, y - 8, 2, 1, '#ffffff');
      } else if (kind === 2) {
        for (let k = 0; k < 3; k++) { const h = 3 + k * 2; rect(c, x + k * 3, y - h, 2, h, '#ffa21f'); rect(c, x + k * 3, y - h, 2, 1, '#fff3c4'); }
      } else if (kind === 3) {
        rect(c, x + 2, y - 3, 1, 3, '#2fbfb0');
        disc(c, x + 2, y - 5, 2, col); rect(c, x + 1, y - 6, 1, 1, '#ffffff');
      } else {
        const sc = '#ff7a3d';
        rect(c, x + 2, y - 3, 1, 3, sc); rect(c, x, y - 2, 5, 1, sc); rect(c, x + 1, y - 1, 1, 1, sc); rect(c, x + 3, y - 1, 1, 1, sc);
      }
    }
  }
  return cv;
}
