// The tile map and the box-against-tiles movement used by the player, enemies and the boss.
import { T } from './config.js';

// Tiles: '#' rock, '=' coral ledge (stand on it from above), 'H' kelp ladder, '^' urchins (hurt), 'D' boss gate, '.' water.
export class Level {
  constructor(def) {
    this.rows = def.rows.map(r => r.split(''));
    this.h = this.rows.length;
    this.w = this.rows[0].length;
    this.doorOpen = false;
  }
  at(tx, ty) {
    if (tx < 0 || tx >= this.w) return '#';
    if (ty < 0 || ty >= this.h) return '.';
    return this.rows[ty][tx];
  }
  solid(tx, ty) { const c = this.at(tx, ty); return c === '#' || (c === 'D' && !this.doorOpen); }
  ladder(tx, ty) { return this.at(tx, ty) === 'H'; }
  ladderTop(tx, ty) { return this.ladder(tx, ty) && !this.ladder(tx, ty - 1); }
  oneway(tx, ty) { return this.at(tx, ty) === '=' || this.ladderTop(tx, ty); }
  standable(tx, ty) { return this.solid(tx, ty) || this.oneway(tx, ty); }
  hazard(tx, ty) { return this.at(tx, ty) === '^'; }
}

export function overlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

// Moves a box {x, y, w, h, vy} by dx then dy, stopping at solid tiles. Sets b.onGround.
export function moveBody(lv, b, dx, dy, noOneway) {
  let wall = false, ceil = false;
  if (dx) {
    b.x += dx;
    const y0 = Math.floor(b.y / T), y1 = Math.floor((b.y + b.h - 0.01) / T);
    const tx = dx > 0 ? Math.floor((b.x + b.w - 0.01) / T) : Math.floor(b.x / T);
    for (let ty = y0; ty <= y1; ty++) {
      if (lv.solid(tx, ty)) { b.x = dx > 0 ? tx * T - b.w : (tx + 1) * T; wall = true; break; }
    }
  }
  b.onGround = false;
  if (dy) {
    const prevBottom = b.y + b.h;
    b.y += dy;
    const x0 = Math.floor(b.x / T), x1 = Math.floor((b.x + b.w - 0.01) / T);
    if (dy > 0) {
      const ty = Math.floor((b.y + b.h - 0.01) / T);
      for (let tx = x0; tx <= x1; tx++) {
        if (lv.solid(tx, ty) || (!noOneway && lv.oneway(tx, ty) && prevBottom <= ty * T + 0.01)) {
          b.y = ty * T - b.h; b.vy = 0; b.onGround = true; break;
        }
      }
    } else {
      const ty = Math.floor(b.y / T);
      for (let tx = x0; tx <= x1; tx++) {
        if (lv.solid(tx, ty)) { b.y = (ty + 1) * T; b.vy = 0; ceil = true; break; }
      }
    }
  }
  return { wall, ceil };
}
